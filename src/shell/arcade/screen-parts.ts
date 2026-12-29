// The parts of a screen record: the texts, the shapes and their places. The models of the screens build on them. Pure.
// The picture is 320 x 240 dots. x goes right and y goes down.

import type { KeyLayout } from '../input.ts';
import { GLYPH_HEIGHT, GLYPH_STEP, textWidth, wrapText } from './pixel-font.ts';

export const FRAME_WIDTH = 320;
export const FRAME_HEIGHT = 240;
/** No text is nearer to the edge than this. */
export const MARGIN = 8;
export const MIDDLE = FRAME_WIDTH / 2;
export const TEXT_WIDTH = FRAME_WIDTH - 2 * MARGIN;
/** The place of the last line of a screen. */
export const LAST_LINE_Y = 222;

export type Color = 'white' | 'gold' | 'orange' | 'green' | 'red' | 'dim';
/** The full colours of the screen test, from bright to dark. */
export const BAR_COLORS = ['bar-white', 'bar-yellow', 'bar-cyan', 'bar-green', 'bar-magenta', 'bar-red', 'bar-blue', 'bar-black'] as const;
export type BoxColor = Color | (typeof BAR_COLORS)[number];

export interface Line {
  readonly id: string;
  readonly text: string;
  /** The left end, the middle or the right end of the text, by `align`. */
  readonly x: number;
  readonly y: number;
  readonly align: 'left' | 'center' | 'right';
  /** The size of one dot of a letter. */
  readonly size: number;
  readonly color: Color;
  /** False: the text blinks, and it is off on this tick. It keeps its place. */
  readonly on: boolean;
}

/** A plain shape behind the text: a frame, or a full bar. */
export interface Box {
  readonly id: string;
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
  readonly color: BoxColor;
  readonly full: boolean;
  readonly on: boolean;
  /** True: the ends of the shape are round. */
  readonly round?: boolean;
}

/** What the page gives to a screen, next to the state of the cabinet. */
export interface PageInfo {
  /** The size of the 4:3 frame in pixels of the screen. */
  readonly width: number;
  readonly height: number;
  /** True: a controller plays, so the texts show its names. */
  readonly pad: boolean;
  /** The keys that play. The texts show their names while no controller plays. */
  readonly layout: KeyLayout;
}

/** The place of a text in the picture. */
export function lineArea({ text, x, y, align, size }: Line): { x0: number; y0: number; x1: number; y1: number } {
  const width = textWidth(text) * size;
  const x0 = align === 'left' ? x : align === 'right' ? x - width : x - Math.floor(width / 2);
  return { x0, y0: y, x1: x0 + width, y1: y + GLYPH_HEIGHT * size };
}

export type Look = Partial<Omit<Line, 'id' | 'text' | 'y'>>;

export function line(id: string, text: string, y: number, look: Look = {}): Line {
  return { id, text, y, x: MIDDLE, align: 'center', size: 1, color: 'white', on: true, ...look };
}

export function box(id: string, x: number, y: number, width: number, height: number, look: Partial<Pick<Box, 'color' | 'full' | 'on' | 'round'>> = {}): Box {
  return { id, x, y, width, height, color: 'dim', full: true, on: true, ...look };
}

const lettersIn = (width: number, size: number): number => Math.floor((width + size) / (GLYPH_STEP * size));

/** The start of a text, in a place of this width in dots of the picture. A text that fits stays whole. */
export function cutText(text: string, width: number, size = 1): string {
  return text.slice(0, Math.max(0, lettersIn(width, size))).trimEnd();
}

/** A text in as many lines as it needs, from `y` down. The lines have about the same length, so no word stands alone. */
export function block(id: string, text: string, y: number, look: Look = {}): Line[] {
  const size = look.size ?? 1;
  let most = lettersIn(TEXT_WIDTH, size);
  const { length } = wrapText(text, most);
  const longestWord = Math.max(...text.split(' ').map((word) => word.length));
  while (most > longestWord && wrapText(text, most - 1).length === length) most -= 1;
  return wrapText(text, most).map((part, i) => line(`${id}-${i}`, part, y + i * (GLYPH_HEIGHT + 2) * size, look));
}

/** A text in the largest size that needs `most` lines or fewer. */
export function bigBlock(id: string, text: string, y: number, look: Look = {}, most = 1): Line[] {
  const fits = (size: number): boolean => {
    const parts = wrapText(text, lettersIn(TEXT_WIDTH, size));
    return parts.length <= most && parts.every((part) => textWidth(part) * size <= TEXT_WIDTH);
  };
  return block(id, text, y, { ...look, size: [5, 4, 3, 2].find(fits) ?? 1 });
}

export const belowOf = (lines: readonly Line[]): number => Math.max(0, ...lines.map((l) => lineArea(l).y1));
