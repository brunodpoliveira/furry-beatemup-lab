// The flat pattern that replaces the stage in a hyper. Proposal, not confirmed by Bruno: each number of the tables.
// The rules are L17, L19 and L20 of the look study: rays from the fighter in the freeze, then lines of speed while the move plays.
// The pattern has four flat tones, and its hue is opposite to the hue that the fighter shows.
// Pure: `hyperPattern` reads the state, and `hyperTone` gives the tone at a point. `HYPER_BACK_GLSL` is the same function for the
// graphics card, from the same tables. `view.ts` draws it.

import { currentMove, type Facing, type FighterState, type GameState, type StepContext } from '../../core/index.ts';
import { COLOR_SETS } from '../rig/palette.ts';
import { glslNumber, type Rgb } from '../rig/tones.ts';
import { DRAWING_TICKS } from './fx-shapes.ts';

// --- which pattern --------------------------------------------------------------------------------------------------

export type HyperPattern =
  | { readonly kind: 'none' }
  /** `tick`: the age of the freeze for the rays, and the tick of the state for the lines. */
  | { readonly kind: 'rays' | 'lines'; readonly fighter: number; readonly tick: number };

const NONE: HyperPattern = { kind: 'none' };

/**
 * The pattern of a state. A hyper of each type acts while its move plays, and the hold of a grab is a part of the move.
 * A recovery also counts. So the stage does not come back a moment after the rays when a hyper misses (rule L17).
 * With two hypers, the one that started last has the stage. With `flashes` false, a hyper keeps the stage: the pattern is a large change
 * between dark and light (the setting of the large flashes in `settings.ts`).
 */
export function hyperPattern(state: GameState, ctx: StepContext, flashes = true): HyperPattern {
  if (!flashes) return NONE;
  let last: { readonly f: FighterState; readonly frame: number; readonly freezeTicks: number } | null = null;
  for (const f of state.fighters) {
    const move = currentMove(f, ctx);
    if (move?.group !== 'hyper' || !f.move) continue;
    if (!last || f.move.frame < last.frame) last = { f, frame: f.move.frame, freezeTicks: move.freezeTicks };
  }
  if (!last) return NONE;
  if (state.freeze > 0) return { kind: 'rays', fighter: last.f.id, tick: Math.max(0, last.freezeTicks - state.freeze) };
  return { kind: 'lines', fighter: last.f.id, tick: state.tick };
}

// --- the tones ------------------------------------------------------------------------------------------------------

/** The main hue of a fighter in degrees. `grey`: its main color has no hue, so this is the hue of its strongest other color. */
interface MainHue {
  readonly hue: number;
  readonly grey?: true;
}

/** The main hues by fighter id, from the base colors that `rig/palette.ts` finds in each model. */
export const MAIN_HUES: Readonly<Partial<Record<string, MainHue>>> = {
  fox: { hue: 28 },
  dummy: { hue: 28 },
  quad: { hue: 30 },
  slime: { hue: 106 },
  tentacle: { hue: 280 },
  protogen: { hue: 207, grey: true },
  wolf: { hue: 190, grey: true },
  dragon: { hue: 159 },
  sergal: { hue: 205 },
  bear: { hue: 20 },
  tiger: { hue: 28, grey: true },
  rabbit: { hue: 31 },
  'quad-wolf': { hue: 37, grey: true },
  'quad-panther': { hue: 48, grey: true },
  'slime-cat': { hue: 343 },
  'slime-dragon': { hue: 190 },
  'tent-kraken': { hue: 270 },
  // The hare has the model of the rabbit until it gets its own one.
  hare: { hue: 31 },
};
/** The main hue of a fighter with no row. */
export const DEFAULT_HUE: MainHue = { hue: 30 };

const turned = (hue: number): number => ((hue % 360) + 360) % 360;

/** The hue that a fighter shows in a color set of `COLOR_SETS`. */
export function shownHue(fighterId: string, set: number): number {
  const { hue, grey } = MAIN_HUES[fighterId] ?? DEFAULT_HUE;
  const { turn, greyMain } = COLOR_SETS[set] ?? { turn: 0 };
  return grey && greyMain ? greyMain.hue : turned(hue + turn);
}

/**
 * The four tones, from dark to light. `light` is the relative luminance (WCAG 2.3.1), and it is the same for each hue.
 * So the two dark tones differ by less than 0.1, and a change between them is no flash. A dark tone goes `turn` degrees toward violet.
 */
export const PATTERN_TONES = [
  { light: 0.015, turn: 30 }, { light: 0.08, turn: 15 }, { light: 0.27, turn: 0 }, { light: 0.72, turn: 0 },
] as const;
const VIOLET = 260;

/** The relative luminance of a color of the screen. */
export function luminance({ r, g, b }: Rgb): number {
  const linear = (c: number): number => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
  return 0.2126 * linear(r) + 0.7152 * linear(g) + 0.0722 * linear(b);
}

/** The color of a hue on the way from black (0) through the full color (1) to white (2). Its luminance goes up all the way. */
function onWay(hue: number, way: number): Rgb {
  const channel = (offset: number): number => {
    const full = Math.min(1, Math.max(0, Math.abs((turned(hue + offset) / 60) - 3) - 1));
    return way <= 1 ? full * way : full + (1 - full) * (way - 1);
  };
  return { r: channel(0), g: channel(240), b: channel(120) };
}

/** The four tones of the pattern for a fighter that shows this hue, from dark to light (rule L20). */
export function patternTones(fighterHue: number): readonly Rgb[] {
  const hue = turned(fighterHue + 180);
  const away = turned(VIOLET - hue + 180) - 180;
  return PATTERN_TONES.map(({ light, turn }) => {
    const own = hue + Math.sign(away) * Math.min(Math.abs(away), turn);
    let [low, high] = [0, 2];
    for (let i = 0; i < 24; i++) {
      const middle = (low + high) / 2;
      if (luminance(onWay(own, middle)) < light) low = middle;
      else high = middle;
    }
    return onWay(own, low);
  });
}

// --- the shapes -----------------------------------------------------------------------------------------------------

/** The index of a tone in `PATTERN_TONES`. */
type ToneIndex = 0 | 1 | 2 | 3;

/** Lengths are parts of half of the picture height. */
export const HYPER_BACK = {
  rays: {
    /**
     * The light rays go over the dark ones. Each entry has the width in slots of the circle and the tone, and 0 is a gap.
     * They stand still: when they turn, too much of the picture changes between light and dark (rule L17).
     * None is near the horizontal, because one row of the lines would then flash along its whole length.
     */
    light: [
      [4, 0], [4, 2], [4, 0], [1, 3], [5, 0], [2, 2], [5, 0], [1, 2], [3, 0], [2, 3], [8, 0], [3, 2], [5, 0], [1, 2], [4, 0], [1, 3], [4, 0],
      [4, 2], [5, 0], [1, 2], [2, 0],
    ] as readonly (readonly [slots: number, tone: ToneIndex])[],
    /** The dark rays, and the slots that they turn in one tick. A change between these two tones is no flash. */
    dark: [
      [3, 0], [2, 1], [2, 0], [3, 1], [4, 0], [2, 1], [3, 0], [4, 1], [2, 0], [2, 1], [4, 0], [3, 1], [2, 0], [2, 1], [3, 0], [4, 1], [4, 0],
      [2, 1], [2, 0], [3, 1], [3, 0], [2, 1], [4, 0], [3, 1],
    ] as readonly (readonly [slots: number, tone: ToneIndex])[],
    turn: 0.05,
    /**
     * The strong rays shoot out over the deep tone: their length at the start, and their growth in one tick.
     * The light rays are there at once. If they grow, a pale stage gives one more change between light and dark (rule L17).
     */
    start: 0.6,
    growth: 0.14,
    /** The disc behind the fighter, and the band round it. */
    core: 0.24,
    band: 0.31,
  },
  lines: {
    /** The heights of the rows, again and again, in slots of the picture height. */
    heights: [1, 2, 1, 3, 1, 1, 2, 1],
    slots: 60,
    /**
     * The ticks that each tone stays at one point: deep, strong, light, pale. The sum is one round, and a row then starts again.
     * A short pale part breaks rule L17: the disc of the rays, a light line, a pale line and a dark one then come in one second.
     * The round is slow, because a beam and the marks of its hits also change the picture. A fast round leaves no changes for them.
     */
    ticks: [120, 84, 24, 132],
    /** The length of one round along the stage, from the slowest row to the fastest one. */
    length: [12, 26],
    /** One row of this many has no light. */
    quiet: 4,
    seed: 7,
  },
} as const;

/** The ticks of one round of the lines. */
export const LINE_ROUND = HYPER_BACK.lines.ticks.reduce((sum, t) => sum + t, 0);

/** The tone of each slot of the circle. */
const slotsOf = (row: readonly (readonly [slots: number, tone: ToneIndex])[]): readonly number[] =>
  row.flatMap(([slots, tone]) => Array.from({ length: slots }, () => tone));
const LIGHT_RAYS = slotsOf(HYPER_BACK.rays.light);
const DARK_RAYS = slotsOf(HYPER_BACK.rays.dark);

/** For each slot of the height: the start of its row as a part of a round, and its length. A quiet row has the length 0, and its start is its tone. */
const LINE_SLOTS: readonly (readonly [start: number, length: number])[] = (() => {
  const { heights, slots, length: [least, most], quiet, seed } = HYPER_BACK.lines;
  let s = seed;
  const next = (): number => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 2 ** 32;
  };
  const out: (readonly [number, number])[] = [];
  for (let row = 0; out.length < slots; row++) {
    const line = row % quiet === quiet - 1 ? [Math.floor(row / quiet) % 2, 0] as const : [next(), least + (most - least) * next()] as const;
    for (let i = 0; i < (heights[row % heights.length] ?? 1); i++) out.push(line);
  }
  return out.slice(0, slots);
})();

/** The parts of a round where the tones strong, light and pale start. */
const LINE_STARTS = [0, 1, 2].map((i) => HYPER_BACK.lines.ticks.slice(0, i + 1).reduce((sum, t) => sum + t, 0) / LINE_ROUND);

/** A point of the picture: (0, 0) is the middle, y goes from -1 to 1, and x has the same unit. */
export interface PicturePoint {
  readonly x: number;
  readonly y: number;
}

/** The tick of the drawing that shows (rule L15). The lines give the same picture after each round, so the number stays small. */
export function drawingTick(kind: 'rays' | 'lines', tick: number): number {
  const now = kind === 'lines' ? tick % LINE_ROUND : tick;
  return now - (now % DRAWING_TICKS);
}

const fract = (v: number): number => v - Math.floor(v);

/** The tone of the rays, as an index of `PATTERN_TONES`. The point counts from the place of the fighter. */
function rayTone(x: number, y: number, tick: number): number {
  const { turn, start, growth, core, band } = HYPER_BACK.rays;
  const far = Math.sqrt(x * x + y * y);
  const circle = Math.atan2(y, x) / (2 * Math.PI) + 0.5;
  const slot = (rays: readonly number[], part: number): number => rays[Math.min(rays.length - 1, Math.floor(fract(part) * rays.length))] ?? 0;
  const light = slot(LIGHT_RAYS, circle);
  const dark = slot(DARK_RAYS, circle + (tick * turn) / DARK_RAYS.length);
  return far < core ? 3 : far < band ? 2 : light > 0 ? light : far < start + tick * growth ? dark : 0;
}

/** The tone of the lines. They fly against the way that the fighter looks. */
function lineTone(x: number, y: number, tick: number): number {
  const slot = Math.min(LINE_SLOTS.length - 1, Math.max(0, Math.floor((y * 0.5 + 0.5) * LINE_SLOTS.length)));
  const [start, length] = LINE_SLOTS[slot] ?? [0, 0];
  if (length <= 0) return start;
  const part = fract(start + x / length + tick / LINE_ROUND);
  const [strong = 1, light = 1, pale = 1] = LINE_STARTS;
  return part < strong ? 0 : part < light ? 1 : part < pale ? 2 : 3;
}

/** The tone of the pattern at a point and a tick, as an index of `PATTERN_TONES`. `center` is the place of the fighter in the picture. */
export function hyperTone(kind: 'rays' | 'lines', { x, y }: PicturePoint, tick: number, center: PicturePoint, facing: Facing): number {
  const now = drawingTick(kind, tick);
  return kind === 'rays' ? rayTone(x - center.x, y - center.y, now) : lineTone(x * facing, y, now);
}

const list = (name: string, values: readonly number[]): string =>
  `const float ${name}[ ${values.length} ] = float[ ${values.length} ]( ${values.map(glslNumber).join(', ')} );`;

/**
 * The functions `rayTone` and `lineTone` for the graphics card. A test runs this text as JavaScript, so it uses only numbers, lists,
 * `?:` and the functions `atan clamp floor fract int min sqrt`.
 */
export const HYPER_BACK_GLSL = ((): string => {
  const n = glslNumber;
  const { rays } = HYPER_BACK;
  const [strong = 1, light = 1, pale = 1] = LINE_STARTS;
  const rows = LINE_SLOTS.length;
  const slot = (name: string, count: number, part: string): string => `${name}[ int( min( ${n(count - 1)}, floor( fract( ${part} ) * ${n(count)} ) ) ) ]`;
  return `
${list('lightRays', LIGHT_RAYS)}
${list('darkRays', DARK_RAYS)}
${list('lineStarts', LINE_SLOTS.map(([start]) => start))}
${list('lineLengths', LINE_SLOTS.map(([, length]) => length))}
float rayTone( float x, float y, float tick ) {
  float far = sqrt( x * x + y * y );
  float circle = atan( y, x ) / ${n(2 * Math.PI)} + 0.5;
  float light = ${slot('lightRays', LIGHT_RAYS.length, 'circle')};
  float dark = ${slot('darkRays', DARK_RAYS.length, `circle + tick * ${n(rays.turn)} / ${n(DARK_RAYS.length)}`)};
  return far < ${n(rays.core)} ? 3.0 : far < ${n(rays.band)} ? 2.0 : light > 0.0 ? light : far < ${n(rays.start)} + tick * ${n(rays.growth)} ? dark : 0.0;
}
float lineTone( float x, float y, float tick ) {
  int slot = int( clamp( floor( ( y * 0.5 + 0.5 ) * ${n(rows)} ), 0.0, ${n(rows - 1)} ) );
  float start = lineStarts[ slot ];
  float size = lineLengths[ slot ];
  float part = size > 0.0 ? fract( start + x / size + tick / ${n(LINE_ROUND)} ) : 0.0;
  return size <= 0.0 ? start : part < ${n(strong)} ? 0.0 : part < ${n(light)} ? 1.0 : part < ${n(pale)} ? 2.0 : 3.0;
}
`;
})();

/** The shaders of a sheet from (-1, -1) to (1, 1) that covers the picture. The tones are colors of the screen, so nothing changes them. */
export const HYPER_BACK_SHADERS = {
  vertexShader: 'varying vec2 at;\nvoid main() { at = position.xy; gl_Position = vec4( position.xy, 0.0, 1.0 ); }',
  fragmentShader: `
varying vec2 at;
uniform bool isRays;
uniform float aspect;
uniform float tick;
uniform float facing;
uniform vec2 center;
uniform vec3 tones[ ${PATTERN_TONES.length} ];
${HYPER_BACK_GLSL}
void main() {
  float x = at.x * aspect;
  float tone = isRays ? rayTone( x - center.x, at.y - center.y, tick ) : lineTone( x * facing, at.y, tick );
  gl_FragColor = vec4( tones[ int( tone ) ], 1.0 );
}`,
} as const;
