// The letters of the cabinet: our own font of 5 x 7 dots. No font file. Pure.

export const GLYPH_WIDTH = 5;
export const GLYPH_HEIGHT = 7;
/** From one letter to the next one, in dots. */
export const GLYPH_STEP = GLYPH_WIDTH + 1;

/** One character for each row, from the top. It is a digit of base 32, and its five bits are the dots from left to right. */
const GLYPHS: Readonly<Record<string, string>> = {
  A: 'ehhvhhh', B: 'uhhuhhu', C: 'ehggghe', D: 'uhhhhhu', E: 'vgguggv', F: 'vgguggg', G: 'ehgnhhf', H: 'hhhvhhh', I: 'e44444e',
  J: '72222ic', K: 'hikokih', L: 'ggggggv', M: 'hrllhhh', N: 'hhpljhh', O: 'ehhhhhe', P: 'uhhuggg', Q: 'ehhhlid', R: 'uhhukih',
  S: 'fgge11u', T: 'v444444', U: 'hhhhhhe', V: 'hhhhha4', W: 'hhhllla', X: 'hha4ahh', Y: 'hha4444', Z: 'v1248gv',
  0: 'ehjlphe', 1: '4c4444e', 2: 'eh1248v', 3: 'v2421he', 4: '26aiv22', 5: 'vgu11he', 6: '68guhhe', 7: 'v124888', 8: 'ehhehhe', 9: 'ehhf12c',
  ' ': '0000000', '.': '00000cc', ',': '0000c48', '-': '000e000', '(': '2488842', ')': '8422248', '/': '01248g0', ':': '0cc0cc0',
  '>': '8421248', '!': '4444404', "'": '4480000', '?': 'eh12404', '+': '044v440', '&': 'cik8lid',
  '↑': '4el4444', '↓': '4444le4', '←': '048v840', '→': '042v240', '↖': '0uoki10', '↗': '0f359g0', '↙': '01ikou0', '↘': '0g953f0',
};

export function hasGlyph(char: string): boolean {
  return GLYPHS[char] !== undefined;
}

/** The width of a text in dots. The last letter has no gap after it. */
export function textWidth(text: string): number {
  return Math.max(0, text.length * GLYPH_STEP - 1);
}

/** The dots of a text as the path of one SVG shape. One dot is one unit. A character with no glyph shows as a question mark. */
export function textPath(text: string): string {
  let path = '';
  [...text].forEach((char, i) => {
    [...(GLYPHS[char] ?? GLYPHS['?'] ?? '')].forEach((row, y) => {
      const bits = parseInt(row, 32).toString(2).padStart(GLYPH_WIDTH, '0');
      for (const run of bits.matchAll(/1+/g)) path += `M${i * GLYPH_STEP + run.index} ${y}h${run[0].length}v1h-${run[0].length}z`;
    });
  });
  return path;
}

/** Cuts a text at its spaces, so each part has `most` letters or fewer. A word that is longer stays whole. */
export function wrapText(text: string, most: number): string[] {
  const parts: string[] = [];
  for (const word of text.split(' ')) {
    const last = parts.at(-1);
    if (last !== undefined && last.length + 1 + word.length <= most) parts[parts.length - 1] = `${last} ${word}`;
    else parts.push(word);
  }
  return parts;
}

// The bold font for the large words: rule L26 of the look study. Our own drawing. Proposal, not confirmed by Bruno.
// A letter has its heavy stroke on the left. A digit has it on the right, so 0 and O or 8 and B do not look the same.

export const BOLD_WIDTH = 9;
export const BOLD_HEIGHT = 11;
/** From one bold letter to the next one, in dots. The outlines of the two fill the space between them. */
export const BOLD_STEP = 9;
/** The outline goes this many dots around the letters. */
export const BOLD_OUTLINE = 1;
/** The block shade goes this many dots to the right and down from the outline. */
export const BOLD_SHADE = 2;

/** The lean: how many dots each row goes to the right, from the top. The wide letters M and W have less space for it. */
const LEAN: readonly number[] = [2, 2, 2, 2, 1, 1, 1, 1, 0, 0, 0];
const WIDE_LEAN: readonly number[] = [1, 1, 1, 1, 1, 1, 0, 0, 0, 0, 0];

/** The drawings with no lean, side by side in the order of the characters. One empty column is between two drawings. */
const BOLD_DRAWINGS: readonly (readonly [chars: string, lean: readonly number[], drawing: string])[] = [
  ['ABCDEFGHI', LEAN, `
..###.. ######. .#####. #####.. ####### ####### .#####. ###..## .#####.
.#####. ####### ####### ######. ####### ####### ####### ###..## .#####.
###.### ###..## ###..## ###.### ###.... ###.... ###..## ###..## ..###..
###..## ###..## ###..## ###..## ###.... ###.... ###.... ###..## ..###..
###..## ######. ###.... ###..## ######. ######. ###.... ####### ..###..
####### ######. ###.... ###..## ######. ######. ###.### ####### ..###..
####### ####### ###.... ###..## ###.... ###.... ###.### ###..## ..###..
###..## ###..## ###.... ###.### ###.... ###.... ###.### ###..## ..###..
###..## ###..## ###..## ###.### ###.... ###.... ###.### ###..## ..###..
###..## ####### ####### ####### ####### ###.... ####### ###..## .#####.
###..## ######. .#####. #####.. ####### ###.... .#####. ###..## .#####.`],
  ['JKLNOPQR', LEAN, `
....### ###..## ###.... ###..## .#####. ######. .#####. ######.
....### ###..## ###.... ###..## ####### ####### ####### #######
....### ###.### ###.... ####.## ###..## ###..## ###..## ###..##
....### ######. ###.... ####.## ###..## ###..## ###..## ###..##
....### #####.. ###.... ####### ###..## ###..## ###..## ###..##
....### ####... ###.... ####### ###..## ####### ###..## #######
....### #####.. ###.... ##.#### ###..## ######. ###..## ######.
....### ######. ###.... ##.#### ###..## ###.... ###.### ######.
##..### ###.### ###.... ##..### ###..## ###.... .###### ###.###
####### ###..## ####### ##..### ####### ###.... .###### ###..##
.#####. ###..## ####### ##..### .#####. ###.... ....### ###..##`],
  ['MW', WIDE_LEAN, `
##....## ##....##
###..### ##....##
######## ##....##
######## ##....##
##.##.## ##.##.##
##.##.## ##.##.##
##....## ##.##.##
##....## ##.##.##
##....## ########
##....## ########
##....## .##..##.`],
  ['STUVXYZ&', LEAN, `
.#####. ####### ###..## ##...## ##...## ##...## ####### .####..
####### ####### ###..## ##...## ###.### ##...## ####### ######.
###..## ..###.. ###..## ##...## ###.### ###.### ....### ##..##.
###.... ..###.. ###..## ##...## .#####. .#####. ...#### ##..##.
######. ..###.. ###..## ###.### ..###.. ..###.. ..####. .####..
####### ..###.. ###..## ###.### ..###.. ..###.. ..###.. .####..
.###### ..###.. ###..## ###.### ..###.. ..###.. .####.. #######
....### ..###.. ###..## .#####. ..###.. ..###.. ####... ##.####
##..### ..###.. ###.### ..###.. .#####. ..###.. ###.... ##..##.
####### ..###.. ####### ..###.. ###.### ..###.. ####### #######
.#####. ..###.. ..###.. ..###.. ##...## ..###.. ####### .###.##`],
  ['01234567', LEAN, `
.#####. ..###.. .#####. ######. ##..### ####### .###### #######
####### #####.. ####### ####### ##..### ####### ####### #######
##..### #####.. ##..### ....### ##..### ##..... ##..... ....###
##..### ..###.. ....### ....### ##..### ##..... ##..... ....###
##..### ..###.. ....### ..####. ##..### ######. ######. ...###.
##..### ..###.. ...#### ..####. ##..### ####### ####### ...###.
##..### ..###.. .#####. ....### ####### ....### ##..### ..###..
##..### ..###.. ####... ....### ####### ....### ##..### ..###..
##..### ..###.. ###.... ....### ....### ....### ##..### ..###..
####### ####### ####### ####### ....### ####### ####### ..###..
.#####. ####### ####### ######. ....### ######. .#####. ..###..`],
  ['89!?.-\' ', LEAN, `
.#####. .#####. ..###.. .#####. ....... ....... ..###.. .......
####### ####### ..###.. ####### ....... ....... ..###.. .......
##..### ##..### ..###.. ##..### ....... ....... ..###.. .......
##..### ##..### ..###.. ....### ....... ....... ..##... .......
.#####. ##..### ..###.. ...#### ....... .#####. ....... .......
.#####. ####### ..###.. ..####. ....... .#####. ....... .......
####### .###### ..###.. ..###.. ....... .#####. ....... .......
##..### ....### ....... ....... ....... ....... ....... .......
##..### ....### ..###.. ..###.. ..###.. ....... ....... .......
####### ####### ..###.. ..###.. ..###.. ....... ....... .......
.#####. ######. ..###.. ..###.. ..###.. ....... ....... .......`],
];

/** The places [x, y] of the dots of each bold glyph, with the lean. */
const BOLD_GLYPHS: ReadonlyMap<string, readonly (readonly [x: number, y: number])[]> = new Map(
  BOLD_DRAWINGS.flatMap(([chars, lean, drawing]) => {
    const rows = drawing.trim().split('\n').map((row) => row.split(' '));
    return [...chars].map((char, i) => {
      const dots = rows.flatMap((row, y) => [...(row[i] ?? '')].flatMap((dot, x) => (dot === '#' ? [[x + (lean[y] ?? 0), y] as const] : [])));
      return [char, dots] as const;
    });
  }),
);

export function hasBoldGlyph(char: string): boolean {
  return BOLD_GLYPHS.has(char);
}

/** The three shapes of a bold text, each one as the path of one SVG shape. One dot is one unit. */
export interface BoldText {
  /** The size of the whole picture in dots, with the outline and the shade. */
  readonly width: number;
  readonly height: number;
  readonly letters: string;
  /** The letters and the outline around them, with no hole for the letters. */
  readonly outline: string;
  /** The outline shape and its block shade, with no hole for the outline. */
  readonly shade: string;
}

/** The width of a bold text in dots, with the outline and the shade. */
export function boldTextWidth(text: string): number {
  const count = [...text].length;
  return count === 0 ? 0 : (count - 1) * BOLD_STEP + BOLD_WIDTH + 2 * BOLD_OUTLINE + BOLD_SHADE;
}

/**
 * The shapes of a text in the bold font. Draw the shade first, then the outline, then the letters: each shape covers a part of the
 * shape before it. The outline starts at 0, 0. A character with no bold glyph shows as a question mark.
 */
export function boldText(text: string): BoldText {
  const width = boldTextWidth(text);
  const height = width === 0 ? 0 : BOLD_HEIGHT + 2 * BOLD_OUTLINE + BOLD_SHADE;
  const [letters, outline, shade] = [emptyGrid(width, height), emptyGrid(width, height), emptyGrid(width, height)];
  [...text].forEach((char, i) => {
    for (const [x, y] of BOLD_GLYPHS.get(char) ?? BOLD_GLYPHS.get('?') ?? []) setDots(letters, i * BOLD_STEP + x + BOLD_OUTLINE, y + BOLD_OUTLINE);
  });
  forEachDot(letters, (x, y) => {
    for (let dy = -BOLD_OUTLINE; dy <= BOLD_OUTLINE; dy++) setDots(outline, x - BOLD_OUTLINE, y + dy, 2 * BOLD_OUTLINE + 1);
  });
  forEachDot(outline, (x, y) => {
    for (let step = 0; step <= BOLD_SHADE; step++) setDots(shade, x + step, y + step);
  });
  return { width, height, letters: gridPath(letters), outline: gridPath(outline), shade: gridPath(shade) };
}

type Grid = boolean[][];

function emptyGrid(width: number, height: number): Grid {
  return Array.from({ length: height }, () => Array<boolean>(width).fill(false));
}

function setDots(grid: Grid, x: number, y: number, count = 1): void {
  grid[y]?.fill(true, x, x + count);
}

function forEachDot(grid: Grid, use: (x: number, y: number) => void): void {
  grid.forEach((row, y) => {
    row.forEach((on, x) => {
      if (on) use(x, y);
    });
  });
}

/** One rectangle for each run of dots in a row, as in `textPath`. */
function gridPath(grid: Grid): string {
  let path = '';
  grid.forEach((row, y) => {
    const bits = row.map((on) => (on ? '1' : '0')).join('');
    for (const run of bits.matchAll(/1+/g)) path += `M${run.index} ${y}h${run[0].length}v1h-${run[0].length}z`;
  });
  return path;
}
