import { describe, expect, it } from 'vitest';

import { MIN_OPENING_PLY, parseLine, pickOpenings } from './import-openings.js';

const line = (name: string, pgn: string) => parseLine('B90', name, pgn)!;
const najdorf = '1. e4 c5 2. Nf3 d6 3. d4 cxd4 4. Nxd4 Nf6 5. Nc3 a6';

describe('catálogo de aberturas', () => {
  it('descarta linhas curtas e as "Trap"', () => {
    const kept = pickOpenings([
      line('Sicilian Defense', '1. e4 c5'),
      line('Sicilian Defense: Magnus Smith Trap', `${najdorf} 6. Bc4 g6`),
      line('Sicilian Defense: Najdorf Variation', najdorf),
    ]);
    expect(kept.map((item) => item.name)).toEqual(['Sicilian Defense: Najdorf Variation']);
    expect(kept.every((item) => item.ply_count >= MIN_OPENING_PLY)).toBe(true);
  });

  it('guarda uma linha por variação: a própria, senão a sub-variação mais curta', () => {
    const kept = pickOpenings([
      line('Sicilian Defense: Najdorf Variation, English Attack', `${najdorf} 6. Be3 e5`),
      line('Sicilian Defense: Najdorf Variation', `${najdorf} 6. Bg5`),
      line('Sicilian Defense: Najdorf Variation', najdorf),
      line(
        'Sicilian Defense: Dragon Variation, Yugoslav Attack',
        `${najdorf.replace('a6', 'g6')} 6. Be3 Bg7 7. f3`,
      ),
      line('Sicilian Defense: Dragon Variation, Levenfish', `${najdorf.replace('a6', 'g6')} 6. f4`),
    ]);
    expect(kept.map((item) => `${item.name} ${item.ply_count}`).sort()).toEqual([
      'Sicilian Defense: Dragon Variation, Levenfish 11',
      'Sicilian Defense: Najdorf Variation 10',
    ]);
  });
});
