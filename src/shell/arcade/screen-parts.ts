// The parts of a screen record: the texts, the shapes and their places. The models of the screens build on them. Pure.
// The picture is 320 x 240 dots. x goes right and y goes down.

import type { KeyLayout } from '../input.ts';
import { BOLD_HEIGHT, BOLD_OUTLINE, BOLD_SHADE, boldTextWidth, GLYPH_HEIGHT, GLYPH_STEP, textWidth, wrapText } from './pixel-font.ts';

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
/** The flat tones of the bars of a fight. The three bands of a bar go from the top down. */
export const HUD_COLORS = [
  'hud-dark', 'hud-light', 'life-top', 'life-middle', 'life-low', 'life-lost',
  'meter-top', 'meter-middle', 'meter-low', 'level-top', 'level-middle', 'level-low', 'meter-empty',
] as const;
export type BoxColor = Color | (typeof BAR_COLORS)[number] | (typeof HUD_COLORS)[number];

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
  /** True: the bold font. Its outline and its block shade are a part of the place of the text. */
  readonly bold?: boolean;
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
export function lineArea({ text, x, y, align, size, bold }: Line): { x0: number; y0: number; x1: number; y1: number } {
  const width = (bold ? boldTextWidth(text) : textWidth(text)) * size;
  const height = (bold ? BOLD_HEIGHT + 2 * BOLD_OUTLINE + BOLD_SHADE : GLYPH_HEIGHT) * size;
  const x0 = align === 'left' ? x : align === 'right' ? x - width : x - Math.floor(width / 2);
  return { x0, y0: y, x1: x0 + width, y1: y + height };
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

// The bars of a fight: rules L24, L25 and L27 of the look study. Proposal, not confirmed by Bruno.

/** The size of the inside of each bar. The frame goes around it. */
export const LIFE_BAR = { width: 166, height: 11 } as const;
export const METER_BAR = { width: 32, height: 7 } as const;
/** A frame has three lines of one dot: dark, light, dark. */
export const BAR_FRAME = 3;

type Bands = readonly (readonly [color: BoxColor, height: number])[];
const LIFE_BANDS: Bands = [['life-top', 3], ['life-middle', 5], ['life-low', 3]];
const METER_BANDS: Bands = [['meter-top', 2], ['meter-middle', 3], ['meter-low', 2]];
/** A full segment of the meter is lighter than the segment that fills now. */
const LEVEL_BANDS: Bands = [['level-top', 2], ['level-middle', 3], ['level-low', 2]];

/** The dots of a bar that `value` of `most` fills. A value above 0 shows as one dot or more. Only the full value fills the bar. */
export function barDots(value: number, most: number, width: number): number {
  if (value <= 0 || most <= 0) return 0;
  return Math.min(width, Math.max(1, Math.floor((value * width) / most)));
}

interface BarLook {
  readonly size: { readonly width: number; readonly height: number };
  readonly bands: Bands;
  /** The part of the bar with no value. */
  readonly empty: BoxColor;
}

/** A framed bar. `x` and `y` are the corner of its inside. */
function bar(id: string, x: number, y: number, dots: number, { size: { width, height }, bands, empty }: BarLook): Box[] {
  const around = (part: string, by: number, color: BoxColor): Box => box(`${id}-${part}`, x - by, y - by, width + 2 * by, height + 2 * by, { color });
  const boxes = [
    around('frame', BAR_FRAME, 'hud-dark'), around('frame-light', BAR_FRAME - 1, 'hud-light'), around('frame-in', BAR_FRAME - 2, 'hud-dark'),
    around('empty', 0, empty),
  ];
  if (dots === 0) return boxes;
  let top = y;
  bands.forEach(([color, tall], i) => {
    boxes.push(box(`${id}-fill-${i}`, x, top, dots, tall, { color }));
    top += tall;
  });
  return boxes;
}

export function lifeBar(id: string, x: number, y: number, health: number, most: number): Box[] {
  return bar(id, x, y, barDots(health, most, LIFE_BAR.width), { size: LIFE_BAR, bands: LIFE_BANDS, empty: 'life-lost' });
}

/** One segment for each level. Two segments share the lines of the frame between them. */
export function meterBar(id: string, x: number, y: number, meter: number, { bars, barPoints }: { readonly bars: number; readonly barPoints: number }): Box[] {
  return Array.from({ length: bars }, (_, i) => {
    const points = meter - i * barPoints;
    const bands = points >= barPoints ? LEVEL_BANDS : METER_BANDS;
    return bar(`${id}-${i}`, x + i * (METER_BAR.width + BAR_FRAME), y, barDots(points, barPoints, METER_BAR.width), { size: METER_BAR, bands, empty: 'meter-empty' });
  }).flat();
}
