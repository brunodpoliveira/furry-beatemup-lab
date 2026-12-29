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
