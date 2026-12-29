// The ampersand of the pixel font: the title uses it. The arrows: the key names and the motion inputs use them.
import { describe, expect, it } from 'vitest';
import { GLYPH_HEIGHT, GLYPH_WIDTH, hasGlyph, textPath, textWidth } from '../src/shell/arcade/pixel-font.ts';
import { keyLabel, LAYOUTS } from '../src/shell/input.ts';

const ARROWS = [...'↑↓←→↖↗↙↘'];

/** The dots of one character, as rows of # and points. */
function dots(char: string): string[] {
  const rows = Array.from({ length: GLYPH_HEIGHT }, () => Array<string>(GLYPH_WIDTH).fill('.'));
  for (const [, x, y, width] of textPath(char).matchAll(/M(\d+) (\d+)h(\d+)/g)) rows[Number(y)]?.fill('#', Number(x), Number(x) + Number(width));
  return rows.map((row) => row.join(''));
}
const mirror = (rows: string[]): string[] => rows.map((row) => [...row].toReversed().join(''));

describe('the ampersand of the pixel font', () => {
  it('is as wide as a letter, and it is not the question mark', () => {
    expect(hasGlyph('&')).toBe(true);
    expect(textWidth('&')).toBe(GLYPH_WIDTH);
    expect(dots('&')).not.toEqual(dots('?'));
    expect(dots('&')).toEqual(['.##..', '#..#.', '#.#..', '.#...', '#.#.#', '#..#.', '.##.#']);
  });
});

describe('the arrows of the pixel font', () => {
  it.each(ARROWS)('has the glyph %s, as wide as a letter', (arrow) => {
    expect(hasGlyph(arrow)).toBe(true);
    expect(textWidth(arrow)).toBe(GLYPH_WIDTH);
  });

  it('has eight different arrows, and none is the question mark', () => {
    expect(new Set([...ARROWS, '?'].map((char) => textPath(char))).size).toBe(9);
  });

  it('points each arrow the right way', () => {
    expect(dots('↑')).toEqual(['..#..', '.###.', '#.#.#', '..#..', '..#..', '..#..', '..#..']);
    expect(dots('←')).toEqual(['.....', '..#..', '.#...', '#####', '.#...', '..#..', '.....']);
    expect(dots('↖')).toEqual(['.....', '####.', '##...', '#.#..', '#..#.', '....#', '.....']);
    expect(dots('↓')).toEqual(dots('↑').toReversed());
    expect(dots('→')).toEqual(mirror(dots('←')));
    expect(dots('↗')).toEqual(mirror(dots('↖')));
    expect(dots('↙')).toEqual(dots('↖').toReversed());
    expect(dots('↘')).toEqual(mirror(dots('↙')));
  });

  it.each(Object.entries(LAYOUTS))('has each character of the key names of the layout %s', (_, layout) => {
    for (const code of Object.keys(layout)) expect([...keyLabel(code)].every(hasGlyph), code).toBe(true);
  });
});
