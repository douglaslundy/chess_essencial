import type { OpeningLine } from '@xadrez/contracts';

export const MAIN_VARIATIONS = 5;

export interface Variations {
  /** The family's own line (for example "Sicilian Defense"), the starting point of the study. */
  base: OpeningLine | null;
  /** The most played first-level variations, most played first: "Variação 1", "Variação 2"... */
  main: OpeningLine[];
  /** Everything else (sub-variations and the less played ones), most played first. */
  others: OpeningLine[];
}

/** Splits the lines of a family, already ordered from the most to the least played. */
export function pickVariations(lines: OpeningLine[]): Variations {
  // The catalog keeps one line per variation, so the family's own line exists only when it is deep.
  const base = lines.find((line) => line.name === line.family) ?? null;
  const rest = lines.filter((line) => line.id !== base?.id);
  const main = rest.slice(0, MAIN_VARIATIONS);
  const mainIds = new Set(main.map((line) => line.id));
  return { base, main, others: rest.filter((line) => !mainIds.has(line.id)) };
}
