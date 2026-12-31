// The parts of a screen record: the texts, the shapes and their places. The models of the screens build on them. Pure.
// The picture is 320 x 240 dots. x goes right and y goes down.

import type { KeyLayout } from '../input.ts';
import { DRAWING_TICKS } from '../look/fx-shapes.ts';
import { BOLD_HEIGHT, BOLD_OUTLINE, BOLD_SHADE, BOLD_STEP, BOLD_WIDTH, boldTextWidth, GLYPH_HEIGHT, GLYPH_STEP, textWidth, wrapText } from './pixel-font.ts';

export const FRAME_WIDTH = 320;
export const FRAME_HEIGHT = 240;
/** No text is nearer to the edge than this. */
export const MARGIN = 8;
export const MIDDLE = FRAME_WIDTH / 2;
export const TEXT_WIDTH = FRAME_WIDTH - 2 * MARGIN;
/** The place of the last line of a screen. */
export const LAST_LINE_Y = 222;

/** `church`: three flat bands of church gold with an ember shade, only for the bold font. */
export type Color = 'white' | 'gold' | 'orange' | 'green' | 'red' | 'dim' | 'church';
/** The full colours of the screen test, from bright to dark. */
export const BAR_COLORS = ['bar-white', 'bar-yellow', 'bar-cyan', 'bar-green', 'bar-magenta', 'bar-red', 'bar-blue', 'bar-black'] as const;
/** The flat tones of the bars of a fight. The three bands of a bar go from the top down. */
export const HUD_COLORS = [
  'hud-dark', 'hud-light', 'life-top', 'life-middle', 'life-low', 'life-lost',
  'meter-top', 'meter-middle', 'meter-low', 'level-top', 'level-middle', 'level-low', 'meter-empty',
] as const;
/** The cells of the select screen: a cell, and the cell under the cursor. */
export const CELL_COLORS = ['cell', 'cell-here'] as const;
export type BoxColor = Color | (typeof CELL_COLORS)[number] |(typeof BAR_COLORS)[number] | (typeof HUD_COLORS)[number];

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

/** The start of a text in the bold font at size 1, in a place of this width. */
export function cutBoldText(text: string, width: number): string {
  let most = text.length;
  while (most > 0 && boldTextWidth(text.slice(0, most)) > width) most -= 1;
  return text.slice(0, most).trimEnd();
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

/** The place of a large text: its width, the sizes from the largest one down, and the most lines. */
export interface BoldPlace {
  readonly width: number;
  readonly sizes: readonly number[];
  readonly most: number;
}

/** A text in the bold font, in the largest size that fits in its place. The last size is for each other text. */
export function boldBlock(id: string, text: string, y: number, look: Look, { width, sizes, most }: BoldPlace): Line[] {
  // The outline and the shade of the last letter.
  const extra = BOLD_WIDTH + 2 * BOLD_OUTLINE + BOLD_SHADE - BOLD_STEP;
  const partsAt = (size: number): string[] => wrapText(text, Math.floor((width / size - extra) / BOLD_STEP));
  const fits = (size: number): boolean => partsAt(size).length <= most && partsAt(size).every((part) => boldTextWidth(part) * size <= width);
  const size = sizes.find(fits) ?? sizes.at(-1) ?? 1;
  const step = (BOLD_HEIGHT + 2 * BOLD_OUTLINE + BOLD_SHADE) * size + 1;
  return partsAt(size).map((part, i) => line(`${id}-${i}`, part, y + i * step, { ...look, size, bold: true }));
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

/** One segment for each level. Two segments share the lines of the frame between them. `empty` is the color of the part with no points. */
export function meterBar(
  id: string, x: number, y: number, meter: number, { bars, barPoints }: { readonly bars: number; readonly barPoints: number }, empty: BoxColor = 'meter-empty',
): Box[] {
  return Array.from({ length: bars }, (_, i) => {
    const points = meter - i * barPoints;
    const bands = points >= barPoints ? LEVEL_BANDS : METER_BANDS;
    return bar(`${id}-${i}`, x + i * (METER_BAR.width + BAR_FRAME), y, barDots(points, barPoints, METER_BAR.width), { size: METER_BAR, bands, empty });
  }).flat();
}

// The backdrop of the title, the select screen and the end screen: slow rays, and flat shapes over them (rule R30 and section 5.5 of the
// look study). Proposal, not confirmed by Bruno: each color, each shape and each number from here down.
// The page draws it dot by dot, so it is on the same grid as the letters.

/** Each color of a backdrop. `clear` is a hole: the fight behind the layer shows there. No color is grey or black (rule W2). */
export const BACK_COLORS = {
  clear: 0x000000,
  // The rays: three sets, from dark to light.
  violetDeep: 0x2a0f6a, violet: 0x5a1fc0, ember: 0xe8401c,
  blueDeep: 0x24126e, blue: 0x3f28c8, blueLight: 0x1f78f0,
  wineDeep: 0x3c0a40, wine: 0x7a0f3a, blood: 0xc8242c,
  // The fire behind the city, from its edge to its core.
  fireEdge: 0xff7a24, fire: 0xffb428, fireCore: 0xfff0a0,
  // The city and the cathedral: the side in the light, the side in the shade, and the windows.
  cityLight: 0x5a48d8, cityShade: 0x281a80, cityFar: 0x7a30b8, window: 0xffd84a, glassBlue: 0x4ae3ff, glassRose: 0xff4a8a,
  // The grave earth.
  earthLight: 0xc98a5a, earth: 0x9a5a3a, earthShade: 0x6a3a3a, earthDeep: 0x40243a,
  // The four, with the light of the fire on their edges.
  hero: 0x1e0a38, heroEdge: 0xff8a2a, eyeGold: 0xffe23a, eyeCyan: 0x4ae3ff, eyeGreen: 0x7aff5a, eyeRose: 0xff6ac8,
  // The panels.
  panel: 0xc81e3c, panelEdge: 0xffd21a, panelDeep: 0x1c0f2e,
} as const;
export type BackColor = keyof typeof BACK_COLORS;
const BACK_NAMES = Object.keys(BACK_COLORS) as BackColor[];

type Point = readonly [x: number, y: number];
type Polygon = readonly Point[];

/** Some polygons with one flat color. */
export interface Shape {
  readonly id: string;
  readonly color: BackColor;
  readonly parts: readonly Polygon[];
  /** The same polygons in another color under the shape, moved by these dots: a light edge. */
  readonly edge?: { readonly color: BackColor; readonly moves: readonly Point[] };
}

export interface Backdrop {
  /** The rays come from this point. */
  readonly center: Point;
  /** The tones of the rays, from dark to light. */
  readonly tones: readonly [BackColor, BackColor, BackColor];
  /** Each shape covers the shapes before it. */
  readonly shapes: readonly Shape[];
}

/**
 * The rays: the width of each one in slots of the circle, and its tone. `turn` is the slots of one tick.
 * Rule L17: a point changes its tone at most 3 times in one second. A ray has 2 slots or more, and they turn by 2.4 slots in one second.
 */
export const RAYS = {
  widths: [
    [3, 0], [2, 1], [2, 2], [3, 1], [4, 0], [2, 2], [3, 0], [2, 1], [2, 0], [4, 2], [3, 0], [3, 1], [2, 0], [2, 2], [4, 1], [3, 0],
    [2, 1], [3, 2], [2, 1], [3, 0], [2, 2], [4, 0], [3, 1], [2, 2], [2, 0], [2, 1], [3, 0], [2, 2], [2, 1],
  ] as readonly (readonly [slots: number, tone: 0 | 1 | 2])[],
  turn: 0.04,
} as const;
const RAY_SLOTS = RAYS.widths.flatMap(([slots, tone]) => Array.from({ length: slots }, () => tone));

/** Where a dot is on the circle around the center of the rays, from 0 to 1. */
export function rayPart([cx, cy]: Point, x: number, y: number): number {
  return Math.atan2(y + 0.5 - cy, x + 0.5 - cx) / (2 * Math.PI) + 0.5;
}

/** The tone of the rays at a part of the circle: 0 is dark and 2 is light. It changes on each second tick only (rule L15). */
export function rayTone(part: number, tick: number): 0 | 1 | 2 {
  const slot = Math.floor(part * RAY_SLOTS.length + (tick - (tick % DRAWING_TICKS)) * RAYS.turn);
  return RAY_SLOTS[slot % RAY_SLOTS.length] ?? 0;
}

/** The color of each dot of the picture that a shape covers, row by row. Null: the rays show there. */
export function backdropDots({ shapes }: Pick<Backdrop, 'shapes'>): (BackColor | null)[] {
  const dots = new Int8Array(FRAME_WIDTH * FRAME_HEIGHT).fill(-1);
  for (const { color, parts, edge } of shapes) {
    for (const [dx, dy] of edge?.moves ?? []) {
      for (const part of parts) fillPolygon(dots, part.map(([x, y]) => [x + dx, y + dy]), BACK_NAMES.indexOf(edge?.color ?? color));
    }
    for (const part of parts) fillPolygon(dots, part, BACK_NAMES.indexOf(color));
  }
  return Array.from(dots, (index) => BACK_NAMES[index] ?? null);
}

/** Fills each dot that has its middle in the polygon. */
function fillPolygon(dots: Int8Array, points: Polygon, value: number): void {
  const heights = points.map(([, y]) => y);
  const last = Math.min(FRAME_HEIGHT, Math.ceil(Math.max(...heights)));
  for (let y = Math.max(0, Math.floor(Math.min(...heights))); y < last; y++) {
    const at = y + 0.5;
    const cuts = points.flatMap(([x0, y0], i) => {
      const [x1, y1] = points[(i + 1) % points.length] ?? [x0, y0];
      return y0 <= at !== y1 <= at ? [x0 + ((at - y0) * (x1 - x0)) / (y1 - y0)] : [];
    }).sort((a, b) => a - b);
    for (let i = 0; i + 1 < cuts.length; i += 2) {
      const [from = 0, to = 0] = [cuts[i], cuts[i + 1]].map((x) => Math.min(FRAME_WIDTH, Math.max(0, Math.ceil((x ?? 0) - 0.5))));
      if (to > from) dots.fill(value, y * FRAME_WIDTH + from, y * FRAME_WIDTH + to);
    }
  }
}

// --- the drawing tools ---

const slab = (x: number, y: number, width: number, height: number): Polygon => [[x, y], [x + width, y], [x + width, y + height], [x, y + height]];

function disc(cx: number, cy: number, radius: number, tall = radius): Polygon {
  return Array.from({ length: 16 }, (_, i) => [cx + radius * Math.cos((i * Math.PI) / 8), cy + tall * Math.sin((i * Math.PI) / 8)] as const);
}

/** A limb through some points, with a radius at each one. */
function limb(...joints: readonly (readonly [x: number, y: number, radius: number])[]): Polygon[] {
  const parts: Polygon[] = joints.map(([x, y, radius]) => disc(x, y, radius));
  joints.slice(1).forEach(([x1, y1, r1], i) => {
    const [x0, y0, r0] = joints[i] ?? [x1, y1, r1];
    const long = Math.hypot(x1 - x0, y1 - y0) || 1;
    const [nx, ny] = [(y0 - y1) / long, (x1 - x0) / long];
    parts.push([[x0 + nx * r0, y0 + ny * r0], [x1 + nx * r1, y1 + ny * r1], [x1 - nx * r1, y1 - ny * r1], [x0 - nx * r0, y0 - ny * r0]]);
  });
  return parts;
}

/** Polygons that count from the middle of the feet, at their place in the picture. */
const standAt = (x: number, y: number, parts: readonly Polygon[]): Polygon[] => parts.map((part) => part.map(([px, py]) => [x + px, y + py] as const));

// --- the city ---

/** The line where the city stands. The earth covers it. */
const CITY_FOOT = 206;
type Building = readonly [x: number, wide: number, eave: number, tip: number];
/** The houses: the left side, the width, the height where the roof starts, and the tip of the roof. */
const HOUSES: readonly Building[] = [
  [-8, 30, 150, 122], [54, 26, 156, 128], [78, 20, 146, 116], [96, 28, 160, 136], [122, 22, 152, 126], [178, 24, 154, 128], [200, 28, 160, 134],
  [226, 22, 148, 120], [304, 28, 152, 124],
];
/** The clock tower at the left, and the three towers of the cathedral at the right. */
const TOWERS: readonly Building[] = [[22, 30, 84, 38], [244, 18, 92, 48], [286, 18, 92, 48], [260, 28, 74, 20]];

/** Each building has a side in the light, which looks to the fire in the middle, and a side in the shade. */
function buildings(id: string, rows: readonly Building[]): Shape[] {
  const half = ([x, wide, eave, tip]: Building, light: boolean): Polygon => {
    const middle = x + wide / 2;
    const right = middle < MIDDLE === light;
    const wall = right ? x + wide : x;
    return [[middle, tip], [wall + (right ? 2 : -2), eave], [wall, eave], [wall, CITY_FOOT], [middle, CITY_FOOT]];
  };
  return [
    { id: `${id}-shade`, color: 'cityShade', parts: rows.map((row) => half(row, false)) },
    { id: `${id}-light`, color: 'cityLight', parts: rows.map((row) => half(row, true)) },
  ];
}

/** A tall window with a tip. */
const lancet = (x: number, y: number, wide: number, tall: number): Polygon => [[x + wide / 2, y - wide], [x + wide, y], [x + wide, y + tall], [x, y + tall], [x, y]];

/** The middle of the round window of the cathedral, and of the clock. On the title, the panel is under them. */
const [ROSE_X, ROSE_Y] = [274, 83];
const [CLOCK_X, CLOCK_Y] = [37, 90];
function rosePetal(turn: number): Polygon {
  const at = (degrees: number): Point => [ROSE_X + 11 * Math.cos((degrees * Math.PI) / 180), ROSE_Y + 11 * Math.sin((degrees * Math.PI) / 180)];
  return [[ROSE_X, ROSE_Y], at(turn - 22), at(turn + 22)];
}

const CITY: readonly Shape[] = [
  { id: 'city-far', color: 'cityFar', parts: [[
    [0, 206], [0, 140], [14, 126], [28, 146], [44, 132], [60, 144], [72, 120], [84, 142], [104, 150], [118, 168], [140, 172], [152, 164], [164, 176],
    [182, 168], [200, 160], [214, 126], [228, 142], [244, 124], [320, 134], [320, 206],
  ]] },
  ...buildings('houses', HOUSES),
  ...buildings('towers', TOWERS),
  { id: 'windows', color: 'window', parts: [
    ...HOUSES.flatMap(([x, wide, eave]) => [slab(x + wide / 2 - 7, eave + 6, 4, 6), slab(x + wide / 2 + 3, eave + 6, 4, 6)]),
    disc(CLOCK_X, CLOCK_Y, 10), lancet(34, 128, 6, 14), lancet(251, 112, 4, 14), lancet(293, 112, 4, 14), disc(ROSE_X, ROSE_Y, 13),
  ] },
  // The clock of the 24 hours, and the round window of the cathedral in its colors.
  { id: 'clock', color: 'cityShade', parts: [disc(CLOCK_X, CLOCK_Y, 7), disc(ROSE_X, ROSE_Y, 11)] },
  { id: 'clock-hands', color: 'window', parts: [slab(CLOCK_X - 1, CLOCK_Y - 6, 2, 7), slab(CLOCK_X - 1, CLOCK_Y - 1, 6, 2)] },
  { id: 'glass-rose', color: 'glassRose', parts: [45, 135, 225, 315].map(rosePetal) },
  { id: 'glass-blue', color: 'glassBlue', parts: [...[0, 90, 180, 270].map(rosePetal), lancet(263, 128, 5, 18), lancet(272, 124, 5, 22), lancet(281, 128, 5, 18)] },
];

/** The fire behind the city. The rays of the title come from its middle. */
const FIRE_AT: Point = [160, 166];
const FIRE: readonly Shape[] = [
  { id: 'fire-edge', color: 'fireEdge', parts: [disc(...FIRE_AT, 84, 70)] },
  { id: 'fire', color: 'fire', parts: [disc(...FIRE_AT, 68, 56)] },
  { id: 'fire-core', color: 'fireCore', parts: [disc(...FIRE_AT, 48, 40)] },
];

// --- the four and the grave ---

/** The feet of the four. The earth covers them. */
const GROUND = 204;
/** The fire is behind them, so its light is on the upper edge and on the two sides. */
const LIT: Shape['edge'] = { color: 'heroEdge', moves: [[-1, 0], [1, 0], [0, -1], [-1, -1], [1, -1], [0, -2]] };

interface Hero {
  readonly id: string;
  readonly x: number;
  readonly parts: readonly Polygon[];
  readonly eyes: BackColor;
  readonly eyeParts: readonly Polygon[];
}
/** One dark shape for each body plan of the game, and not one fighter: a quadruped, a biped, a slime and a tentacle creature. */
const FOUR: readonly Hero[] = [
  {
    id: 'quadruped', x: 52, eyes: 'eyeGold', eyeParts: [[[17, -57], [24, -54], [18, -52]]],
    parts: [
      ...limb([-26, 4, 15], [-14, -20, 15], [6, -34, 13], [14, -48, 9]),
      // The head with its ears and its open jaws.
      [[5, -50], [4, -74], [13, -65], [18, -76], [22, -63], [34, -56], [42, -52], [41, -48], [27, -48], [38, -41], [35, -38], [20, -39], [8, -40]],
      ...limb([10, -30, 7], [32, -30, 5], [42, -18, 4]), [[38, -20], [48, -21], [51, -13], [46, -16], [45, -10], [41, -15], [38, -10]],
      ...limb([2, -26, 7], [12, -10, 5], [14, 4, 5]),
      ...limb([-32, -4, 6], [-44, -20, 7], [-42, -40, 6], [-34, -52, 2]),
    ],
  },
  {
    id: 'biped', x: 122, eyes: 'eyeCyan', eyeParts: [[[-9, -55], [-2, -51], [-8, -50]], [[9, -55], [2, -51], [8, -50]]],
    parts: [
      [[-13, -53], [-16, -76], [-5, -64], [5, -64], [16, -76], [13, -53], [5, -42], [0, -39], [-5, -42]],
      [[-7, -46], [7, -46], [10, -40], [23, -38], [22, -24], [15, -12], [17, 6], [-17, 6], [-15, -12], [-22, -24], [-23, -38], [-10, -40]],
      // One fist goes up, and one hand is on the earth.
      ...limb([19, -33, 7], [33, -42, 6], [30, -60, 5]), slab(23, -74, 15, 14),
      ...limb([-19, -32, 7], [-34, -18, 6], [-30, 2, 5]),
    ],
  },
  {
    id: 'slime', x: 198, eyes: 'eyeGreen', eyeParts: [disc(-9, -34, 4, 5), disc(7, -34, 4, 5)],
    parts: [
      ...limb([0, 6, 29], [-2, -16, 25], [-1, -34, 20]),
      ...limb([14, -30, 10], [28, -46, 7], [25, -62, 6]), disc(25, -67, 9),
      ...limb([-18, -20, 9], [-30, -34, 6], [-32, -46, 5]), disc(-31, -58, 4), disc(8, -61, 4), disc(-6, -68, 3),
    ],
  },
  {
    id: 'tentacle', x: 268, eyes: 'eyeRose', eyeParts: [[[-11, -46], [-2, -41], [-10, -39]], [[11, -46], [2, -41], [10, -39]]],
    parts: [
      ...limb([0, 6, 18], [0, -22, 13], [0, -44, 16], [3, -62, 13], [9, -76, 5]),
      ...limb([-10, -16, 8], [-28, -26, 6], [-36, -46, 5], [-27, -60, 4], [-20, -52, 2]),
      ...limb([10, -16, 8], [28, -24, 6], [38, -44, 5], [33, -64, 4], [24, -62, 2]),
      ...limb([-12, -4, 8], [-32, -6, 6], [-42, -22, 4], [-38, -32, 2]), ...limb([12, -4, 8], [34, -4, 6], [44, -18, 4], [48, -30, 2]),
    ],
  },
];
/** The ids of the four dark shapes. */
export const HERO_IDS = FOUR.map(({ id }) => `hero-${id}`);
const HEROES: readonly Shape[] = FOUR.flatMap(({ id, x, parts, eyes, eyeParts }): Shape[] => [
  { id: `hero-${id}`, color: 'hero', parts: standAt(x, GROUND, parts), edge: LIT },
  { id: `eyes-${id}`, color: eyes, parts: standAt(x, GROUND, eyeParts) },
]);

/** The earth that flies up when the four come out. */
const CLODS: Shape = { id: 'clods', color: 'earthLight', parts: [
  slab(88, 170, 6, 5), slab(97, 156, 4, 4), slab(158, 178, 6, 5), slab(164, 160, 4, 4), slab(233, 172, 6, 5), slab(7, 174, 6, 5), slab(309, 168, 5, 4),
] };
const EARTH: readonly Shape[] = [
  { id: 'earth-light', color: 'earthLight', parts: [[
    [0, 240], [0, 196], [16, 190], [34, 197], [52, 188], [74, 196], [92, 191], [106, 198], [124, 189], [146, 197], [160, 192], [178, 199],
    [198, 190], [222, 197], [238, 191], [254, 197], [270, 188], [292, 196], [306, 190], [320, 195], [320, 240],
  ]] },
  { id: 'earth', color: 'earth', parts: [[
    [0, 240], [0, 202], [22, 198], [44, 204], [66, 197], [90, 203], [112, 200], [134, 205], [156, 199], [184, 206], [208, 199], [230, 204], [250, 200],
    [276, 205], [298, 199], [320, 203], [320, 240],
  ]] },
  { id: 'earth-shade', color: 'earthShade', parts: [[[0, 240], [0, 212], [30, 208], [58, 214], [96, 208], [130, 214], [170, 209], [204, 215], [244, 209], [282, 214], [320, 209], [320, 240]]] },
  { id: 'earth-deep', color: 'earthDeep', parts: [[[0, 240], [0, 221], [40, 217], [82, 222], [128, 217], [176, 222], [226, 217], [270, 222], [320, 218], [320, 240]]] },
];

// --- the three backdrops ---

/** A panel across the picture behind a text, from `top` to `bottom`. Its right end is higher by `lean`. */
function band(top: number, bottom: number, lean: number): Shape[] {
  const strip = (by: number): Polygon => [
    [0, top - by + lean / 2], [FRAME_WIDTH, top - by - lean / 2], [FRAME_WIDTH, bottom + by - lean / 2], [0, bottom + by + lean / 2],
  ];
  return [
    { id: 'band-deep', color: 'panelDeep', parts: [strip(4)] }, { id: 'band-edge', color: 'panelEdge', parts: [strip(3)] },
    { id: 'band', color: 'panel', parts: [strip(0)] },
  ];
}

/** The title: the four come out of the grave, with the city and the cathedral behind them. The panel is behind the subtitle. */
export function titleBackdrop(subtitle: Line): Backdrop {
  const { y0, y1 } = lineArea(subtitle);
  return { center: FIRE_AT, tones: ['violetDeep', 'violet', 'ember'], shapes: [...FIRE, ...CITY, ...band(y0 - 4, y1 + 4, 6), ...HEROES, CLODS, ...EARTH] };
}

/** The end: the same city and the same grave, with nobody there. The panel is behind the large words. */
export function endBackdrop(words: readonly Line[]): Backdrop {
  const top = Math.min(...words.map((l) => lineArea(l).y0));
  return { center: FIRE_AT, tones: ['wineDeep', 'wine', 'blood'], shapes: [...CITY, ...band(top - 5, belowOf(words) + 5, 16), ...EARTH] };
}

/** The places of the panels of the select screen: the plate of the name, the plate of the count, and the top of the grid. */
export interface SelectPlaces {
  readonly nameRight: number;
  readonly nameBottom: number;
  readonly countLeft: number;
  readonly countBottom: number;
  readonly gridTop: number;
}
/** The select screen: the rays are on the panels, and the fighter shows through the hole between them. */
export function selectBackdrop({ nameRight, nameBottom, countLeft, countBottom, gridTop }: SelectPlaces): Backdrop {
  /** The hole, smaller by `by` dots on each side. Its edges lean as the letters do. */
  const hole = (by: number): Polygon => [
    [0, nameBottom + 2 + by], [nameRight + by, nameBottom - 2 + by], [nameRight + 12 + by, 27 + by], [countLeft - 14 - by, 25 + by],
    [countLeft - 4 - by, countBottom + by], [FRAME_WIDTH, countBottom - 2 + by], [FRAME_WIDTH, gridTop - 8 - by], [0, gridTop - 2 - by],
  ];
  return {
    center: [MIDDLE, 130], tones: ['blueDeep', 'blue', 'blueLight'],
    shapes: [{ id: 'hole-edge', color: 'panelEdge', parts: [hole(0)] }, { id: 'hole-deep', color: 'panelDeep', parts: [hole(2)] }, { id: 'hole', color: 'clear', parts: [hole(3)] }],
  };
}
