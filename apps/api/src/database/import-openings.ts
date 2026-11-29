import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import { Chess } from 'chess.js';
import postgres from 'postgres';

// Source: https://github.com/lichess-org/chess-openings (CC0). Columns: eco, name, pgn.
const VOLUMES = ['a', 'b', 'c', 'd', 'e'];
const BATCH = 500;
/** 5 moves each side: shorter lines stop before the opening has set up a position. */
export const MIN_OPENING_PLY = 10;
const TRAP_NAME = /\bTrap\b/;
const dryRun = process.argv.includes('--dry-run');
const root = resolve(
  fileURLToPath(new URL('../../../../', import.meta.url)),
  'database/content/openings',
);

interface Line {
  eco: string;
  kind?: 'opening' | 'trap';
  trap_idea?: string;
  trap_rank?: number;
  family: string;
  name: string;
  pgn: string;
  ply_count: number;
  side: 'black' | 'white';
  uci: string;
}

/** Defenses are studied from Black's side, everything else from White's. */
export function sideOf(name: string): 'black' | 'white' {
  return /\bDefen[cs]e\b/.test(name) ? 'black' : 'white';
}

export function parseLine(eco: string, name: string, pgn: string): Line | null {
  const chess = new Chess();
  const uci: string[] = [];
  try {
    for (const token of pgn.split(/\s+/)) {
      if (!token || /^\d+\.+$/.test(token)) continue;
      const move = chess.move(token.replace(/^\d+\.+/, ''));
      uci.push(`${move.from}${move.to}${move.promotion ?? ''}`);
    }
  } catch {
    return null;
  }
  if (uci.length === 0) return null;
  return {
    eco,
    family: name.split(':')[0]!.trim(),
    name,
    pgn,
    ply_count: uci.length,
    side: sideOf(name),
    uci: uci.join(' '),
  };
}

/**
 * Keeps only openings worth studying: at least MIN_OPENING_PLY, one line per named variation
 * ("Family: Variation", sub-variations after the comma fold into it), and no "Trap" lines (traps
 * have their own catalog). The variation's own line wins; else its shortest deep sub-variation.
 */
export function pickOpenings(lines: Line[]): Line[] {
  const best = new Map<string, Line>();
  const rank = (line: Line, key: string) => [line.name === key ? 0 : 1, line.ply_count] as const;
  for (const line of lines) {
    if (line.ply_count < MIN_OPENING_PLY || TRAP_NAME.test(line.name)) continue;
    const key = line.name.split(',')[0]!.trim();
    const current = best.get(key);
    if (!current) {
      best.set(key, line);
      continue;
    }
    const [a, b] = [rank(line, key), rank(current, key)];
    if (
      a[0] < b[0] ||
      (a[0] === b[0] && (a[1] < b[1] || (a[1] === b[1] && line.name < current.name)))
    ) {
      best.set(key, line);
    }
  }
  return [...best.values()];
}

/**
 * Traps: our own catalog (`database/content/traps/armadilhas.tsv`: name, trapper's side, PGN, idea).
 * Rows go from the most effective trap (fastest finish) to the least: the order sets `trap_rank`.
 * Every line was checked with Stockfish: at its end the trapper has mated, won material or has a
 * clear attack (never equal).
 */
export function parseTraps(text: string): Line[] {
  const traps: Line[] = [];
  for (const row of text.split(/\r?\n/).slice(1)) {
    const [name, side, pgn, idea] = row.split('\t');
    if (!name || !pgn || !idea || (side !== 'white' && side !== 'black')) continue;
    const line = parseLine('TRP', name, pgn);
    if (!line) continue;
    // The file is sorted best first: the row order is the ranking.
    traps.push({
      ...line,
      family: name,
      kind: 'trap',
      side,
      trap_idea: idea,
      trap_rank: traps.length + 1,
    });
  }
  return traps;
}

if (process.argv[1]?.endsWith('import-openings.ts')) {
  const all: Line[] = [];
  for (const volume of VOLUMES) {
    const text = await readFile(resolve(root, `${volume}.tsv`), 'utf8');
    for (const row of text.split(/\r?\n/).slice(1)) {
      const [eco, name, pgn] = row.split('\t');
      if (!eco || !name || !pgn) continue;
      const line = parseLine(eco, name, pgn);
      if (line) all.push(line);
    }
  }
  const lines = pickOpenings(all);
  // The import deletes what is not in the catalog: never run it on a broken read of the files.
  if (lines.length < 100) throw new Error(`Only ${lines.length} openings parsed; aborting`);
  const traps = parseTraps(await readFile(resolve(root, '../traps/armadilhas.tsv'), 'utf8'));
  if (dryRun) {
    process.stdout.write(`${JSON.stringify({ total: lines.length, traps: traps.length })}\n`);
  } else {
    const databaseUrl = process.env.DATABASE_URL;
    if (!databaseUrl) throw new Error('DATABASE_URL is required unless --dry-run is used');
    const sql = postgres(databaseUrl, { max: 1, prepare: false });
    try {
      // Lines left out of the catalog go away (with their lessons and review progress).
      const keep = [...lines, ...traps].map((line) => line.uci);
      const removed = await sql`
        DELETE FROM opening_lines
         WHERE NOT (uci = ANY(${keep}::text[]))
            OR (kind = 'trap' AND NOT (uci = ANY(${traps.map((trap) => trap.uci)}::text[])))
      `;
      let inserted = 0;
      for (let i = 0; i < lines.length; i += BATCH) {
        const result = await sql`
          INSERT INTO opening_lines ${sql(lines.slice(i, i + BATCH))} ON CONFLICT (uci) DO NOTHING
        `;
        inserted += result.count;
      }
      // A trap wins over a plain opening line with the same moves (e.g. "Fool's Mate").
      for (const trap of traps) {
        await sql`
          INSERT INTO opening_lines ${sql(trap, 'eco', 'family', 'name', 'pgn', 'ply_count', 'side', 'uci', 'kind', 'trap_idea', 'trap_rank')}
          ON CONFLICT (uci) DO UPDATE SET
            family = EXCLUDED.family, name = EXCLUDED.name, pgn = EXCLUDED.pgn, side = EXCLUDED.side,
            kind = 'trap', trap_idea = EXCLUDED.trap_idea, trap_rank = EXCLUDED.trap_rank
        `;
      }
      // How often each line is played, stored so the lists don't scan the library on every request.
      // shortcut: games shared into the library later count only from the next deploy's import.
      await sql`
        WITH played AS (
          SELECT opening_name AS name, count(*)::int AS n FROM library_games
           WHERE opening_name IS NOT NULL GROUP BY opening_name
        ), totals AS (
          SELECT l.id, COALESCE(sum(p.n), 0)::int AS games
            FROM opening_lines l
            LEFT JOIN played p ON p.name = l.name
              OR starts_with(p.name, l.name || ':') OR starts_with(p.name, l.name || ',')
           GROUP BY l.id
        )
        UPDATE opening_lines o SET games = t.games FROM totals t
         WHERE t.id = o.id AND o.games IS DISTINCT FROM t.games
      `;
      process.stdout.write(
        `${JSON.stringify({ inserted, removed: removed.count, total: lines.length, traps: traps.length })}\n`,
      );
    } finally {
      await sql.end({ timeout: 5 });
    }
  }
}
