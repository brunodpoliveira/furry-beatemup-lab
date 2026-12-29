// The spark of a hit, the mark of a guard and the dust, as large flat shapes. Proposal, not confirmed by Bruno.
// The rules are L14 to L17 of the look study: a white core, one light tone and one strong tone. No part is transparent.
// An effect is a row of drawings. Each drawing lasts 2 ticks, and the last one is small.
// Pure: `fxParts` gives the parts of an effect at an age. `effects.ts` draws them. Each shape is our own drawing.

import type { Strength } from '../../content/schema.ts';
import type { FeelCue } from '../feel.ts';

/** The corners of a flat shape. The same shape is always the same object, so a drawer can keep its geometry. */
export type Outline = readonly (readonly [x: number, y: number])[];

/** One flat part of a drawing, in metres from the place of the effect. The scale comes first, then the turn, then the place. */
export interface FxPart {
  readonly outline: Outline;
  readonly color: number;
  readonly x: number;
  readonly y: number;
  /** In radians. */
  readonly turn: number;
  /** Below 0: the mirror picture. */
  readonly scaleX: number;
  readonly scaleY: number;
  /** A part of a higher layer is over a part of a lower one. */
  readonly layer: number;
}

export type FxKind = 'hit' | 'guarded' | 'dust';
/** What the shapes read from a cue. */
export type FxCue = Pick<FeelCue, 'kind' | 'tick' | 'fighter' | 'dir' | 'strength' | 'repeat'>;

// --- the tables -------------------------------------------------------------------------------------------------

export const FX_WHITE = 0xffffff;
/** One drawing lasts this many ticks. */
export const DRAWING_TICKS = 2;

export interface Tones {
  readonly light: number;
  readonly strong: number;
}

/** The two tones of a spark with its white core, by the strength of the hit. */
export const SPARK_TONES: Readonly<Record<Strength, Tones>> = {
  light: { light: 0xffee4a, strong: 0xff9a1a },
  medium: { light: 0xffe03a, strong: 0xff6a1a },
  heavy: { light: 0xffc81a, strong: 0xff3418 },
  special: { light: 0xffd21a, strong: 0xf5204a },
  hyper: { light: 0xffd21a, strong: 0xe0187a },
};
/** A guard has cold tones, so it never reads as a hit. */
export const GUARD_TONES: Tones = { light: 0x4ae3ff, strong: 0x1c48e0 };
export const DUST_TONES: Tones = { light: 0xffdb9a, strong: 0xc47a3c };

/**
 * The size of a spark. `radius` is half of its height in metres. The picture is 5.9 m high now, so a heavy spark has 27 percent.
 * With fighters at 40 percent of the picture height, the picture is 4.25 m high, and a heavy spark has 38 percent.
 */
export const SPARK_SIZES: Readonly<Record<Strength, { readonly radius: number; readonly rays: number; readonly streaks: number }>> = {
  light: { radius: 0.55, rays: 7, streaks: 4 },
  medium: { radius: 0.68, rays: 9, streaks: 5 },
  heavy: { radius: 0.8, rays: 11, streaks: 7 },
  special: { radius: 0.88, rays: 12, streaks: 8 },
  hyper: { radius: 0.96, rays: 14, streaks: 9 },
};
/**
 * Half of the largest height of the white first drawing, in metres. It keeps the flash a small part of the picture (rule L17),
 * also when the camera shows a fighter at 40 percent of the picture height.
 */
const FLASH_RADIUS = 0.64;
/** Half of the height of the mark of a guard, in metres. */
export const GUARD_SIZES: Readonly<Record<Strength, number>> = { light: 0.5, medium: 0.58, heavy: 0.68, special: 0.74, hyper: 0.8 };
const REPEAT_STREAKS = 3;

/** The sizes of the strong band, the light band and the core in each drawing after the white one. 0: the band is gone. */
const SPARK_BANDS = [[1, 0.74, 0.46], [1, 0.66, 0.3], [0.78, 0.42, 0.14], [0.5, 0.2, 0], [0.24, 0, 0]] as const;
/** How far the streaks and the chips are on their way in the same drawings. */
const SPARK_WAY = [0, 0.3, 0.6, 0.82, 1] as const;
/** The width and the height of the mark of a guard in each drawing, and the way of its streaks. */
const GUARD_DRAWINGS = [[1.35, 1.1, 0], [1, 1, 0.35], [0.9, 0.92, 0.6], [0.65, 0.75, 0.8], [0.4, 0.5, 0.92], [0.2, 0.25, 1]] as const;
const DUST_GROWTH = [0.6, 0.88, 1, 1, 0.9, 0.74, 0.55, 0.35, 0.16] as const;

/** The life of each effect in ticks. */
export const FX_TICKS: Readonly<Record<FxKind, number>> = {
  hit: (1 + SPARK_BANDS.length) * DRAWING_TICKS,
  guarded: GUARD_DRAWINGS.length * DRAWING_TICKS,
  dust: DUST_GROWTH.length * DRAWING_TICKS,
};

// --- the outlines -----------------------------------------------------------------------------------------------

/** A row of numbers from 0 to below 1. The same seed gives the same row. */
function numbers(seed: number): () => number {
  let s = Math.imul(seed + 1, 0x9e3779b1) >>> 0;
  return () => {
    s = (Math.imul(s ^ (s >>> 15), 0x2c1b3c6d) + 0x3d4d51cb) >>> 0;
    return s / 2 ** 32;
  };
}

const polar = (a: number, r: number): [number, number] => [Math.cos(a) * r, Math.sin(a) * r];

/** A burst with unequal rays. It is 2 high, and its rays toward +x are longer. */
function burst(rays: number, inner: number, seed: number): Outline {
  const next = numbers(seed);
  const raw = Array.from({ length: rays }, (_, i) => {
    const a = ((i + 0.3 * (next() - 0.5)) * 2 * Math.PI) / rays;
    const forward = 1 + 0.4 * Math.max(0, Math.cos(a));
    return [polar(a, (0.68 + 0.32 * next()) * forward), polar(a + Math.PI / rays, inner * (0.85 + 0.3 * next()))];
  }).flat();
  const ys = raw.map(([, y]) => y);
  const fit = 2 / (Math.max(...ys) - Math.min(...ys));
  return raw.map(([x, y]) => [x * fit, y * fit] as const);
}

/** A cloud of radius 1 with round bumps of unequal width. Its dents are shallow, so it reads as smoke and not as a flower. */
function lump(seed: number): Outline {
  const next = numbers(seed);
  const steps = 6;
  const widths = [1, 0.45, 0.8, 0.35, 0.65].map((w) => w * (0.8 + 0.4 * next()));
  const all = widths.reduce((sum, w) => sum + w, 0);
  let from = next() * 2 * Math.PI;
  return widths.flatMap((w) => {
    const wide = (w / all) * 2 * Math.PI;
    const start = from;
    from += wide;
    return Array.from({ length: steps }, (_, s) => polar(start + (s / steps) * wide, 0.8 + 0.13 * wide * Math.sin((s / steps) * Math.PI)));
  });
}

/** The spark has this many different drawings, so two sparks in a row are not equal. */
const VARIANTS = 5;
const variants = (make: (seed: number) => Outline): readonly Outline[] => Array.from({ length: VARIANTS }, (_, i) => make(i));
const byStrength = (make: (rays: number, seed: number) => Outline): Readonly<Record<Strength, readonly Outline[]>> => {
  const row = (strength: Strength): readonly Outline[] => variants((i) => make(SPARK_SIZES[strength].rays, i));
  return { light: row('light'), medium: row('medium'), heavy: row('heavy'), special: row('special'), hyper: row('hyper') };
};
const BURSTS = byStrength((rays, i) => burst(rays, 0.44, rays * 10 + i));
const FLASHES = byStrength((rays, i) => burst(rays - 1, 0.36, rays * 10 + i + 500));
const LUMPS = variants(lump);
/** A thin drop from (0, 0) to (1, 0). Its thick end is at 0. */
const STREAK: Outline = [[0, 0], [0.16, 0.5], [1, 0], [0.16, -0.5]];
const CHIP: Outline = [[1, 0], [-0.6, 0.8], [-0.4, -0.7]];
/** A tall bent plate with hard corners. Its round side is at -x, toward the attacker. */
const PLATE: Outline = [[0.3, 1], [-0.12, 0.72], [-0.38, 0.26], [-0.38, -0.26], [-0.12, -0.72], [0.3, -1], [0.12, -0.4], [0.12, 0.4]];

/** Where the lumps of a dust cloud go: [along the stage, up, size]. */
const DUST_PLACES = [[-1, 0.16, 0.85], [-0.66, 0.5, 0.75], [-0.38, 0.14, 1], [0.05, 0.3, 0.7], [0.4, 0.12, 0.95], [0.7, 0.56, 0.7], [1, 0.18, 0.9]] as const;

// --- the drawings -----------------------------------------------------------------------------------------------

const LAYER = { back: 0, strong: 1, light: 2, core: 3 } as const;

function part(outline: Outline, color: number, layer: number, place: Partial<Omit<FxPart, 'outline' | 'color' | 'layer'>>): FxPart {
  return { outline, color, layer, x: 0, y: 0, turn: 0, scaleX: 1, scaleY: 1, ...place };
}
const sized = (outline: Outline, color: number, layer: number, size: number): FxPart[] =>
  size > 0 ? [part(outline, color, layer, { scaleX: size, scaleY: size })] : [];

/** The mirror picture along the stage. */
const mirror = (p: FxPart): FxPart => ({ ...p, x: -p.x, turn: -p.turn, scaleX: -p.scaleX });

function pick<T>(list: readonly T[], i: number): T {
  const found = list[i % list.length];
  if (found === undefined) throw new Error('an effect has an empty list of drawings');
  return found;
}

/** The spark of a blow to the right. The first drawing of a new blow is one white shape. */
function sparkDrawing(cue: FxCue, drawing: number): FxPart[] {
  const strength = cue.strength ?? 'medium';
  const { radius, streaks } = SPARK_SIZES[strength];
  const tones = SPARK_TONES[strength];
  const seed = cue.tick + cue.fighter * 2;
  // A beam hits each 3 ticks. A white drawing for each of these hits is a fast flicker, so only its first hit has one (rule L17).
  if (drawing === 0 && !cue.repeat) return sized(pick(FLASHES[strength], seed), FX_WHITE, LAYER.core, Math.min(radius, FLASH_RADIUS));
  const step = Math.max(0, drawing - 1);
  const [strong, light, core] = SPARK_BANDS[step] ?? [0, 0, 0];
  const way = SPARK_WAY[step] ?? 1;
  const star = pick(BURSTS[strength], seed);
  const next = numbers(seed);
  const count = cue.repeat ? REPEAT_STREAKS : streaks;
  // The streaks open in a fan, away from the attacker.
  const fan = Array.from({ length: count }, (_, i) => {
    const turn = (i / (count - 1) - 0.5) * 1.5 + (next() - 0.5) * 0.16;
    const far = 0.85 + 0.4 * next();
    const [x, y] = polar(turn, radius * (0.55 + 0.75 * way * far));
    return part(STREAK, i % 2 === 0 ? FX_WHITE : tones.light, LAYER.back, {
      x, y, turn, scaleX: radius * far * (0.95 - 0.75 * way), scaleY: radius * 0.2 * (1 - 0.6 * way),
    });
  });
  // Hard chips fly to all sides, and they fall.
  const chips = step === 0 ? [] : Array.from({ length: count }, (_, i) => {
    const a = ((i + next()) / count) * 2 * Math.PI;
    const [x, y] = polar(a, radius * (0.7 + (0.25 + 0.25 * next()) * way));
    const size = radius * (0.17 - 0.11 * way);
    return part(CHIP, i % 2 === 0 ? tones.strong : tones.light, LAYER.back, { x, y: y - radius * 0.2 * way * way, turn: a + 3 * way, scaleX: size, scaleY: size });
  });
  return [
    ...fan, ...chips,
    ...sized(star, tones.strong, LAYER.strong, radius * strong),
    ...sized(star, tones.light, LAYER.light, radius * light),
    ...sized(star, FX_WHITE, LAYER.core, radius * core),
  ];
}

/** The mark of a guard for a blow to the right: a cold plate, and streaks that go back to the attacker. */
function guardDrawing(cue: FxCue, drawing: number): FxPart[] {
  const radius = GUARD_SIZES[cue.strength ?? 'medium'] * (cue.repeat ? 0.8 : 1);
  const [wide, high, way] = pick(GUARD_DRAWINGS, drawing);
  const band = (size: number, color: number, layer: number): FxPart =>
    part(PLATE, color, layer, { x: -0.06 * radius * wide * (1 - size), scaleX: radius * wide * size, scaleY: radius * high * size });
  const back = [-0.85, -0.35, 0.35, 0.85].map((a, i) => {
    const turn = Math.PI - a;
    const [x, y] = polar(turn, radius * (0.45 + 0.6 * way));
    return part(STREAK, i % 3 === 0 ? GUARD_TONES.light : FX_WHITE, LAYER.back, { x, y, turn, scaleX: radius * (0.8 - 0.62 * way), scaleY: radius * 0.15 * (1 - 0.6 * way) });
  });
  return [...back, band(1, GUARD_TONES.strong, LAYER.strong), band(0.74, GUARD_TONES.light, LAYER.light), band(0.44, FX_WHITE, LAYER.core)];
}

/** Lumps of dust that go out along the floor. The dust of a dash stays behind the body. */
function dustDrawing(cue: FxCue, drawing: number): FxPart[] {
  const t = drawing / (DUST_GROWTH.length - 1);
  const out = 1 - (1 - t) * (1 - t); // Fast at the start, then slow.
  const growth = pick(DUST_GROWTH, drawing);
  const dash = cue.kind === 'dash' ? cue.dir : 0;
  return DUST_PLACES.flatMap(([along, up, size], i) => {
    const outline = pick(LUMPS, i + cue.tick);
    const radius = 0.34 * size * growth;
    const x = dash === 0 ? along * (0.35 + 0.75 * out) : -dash * Math.abs(along) * (0.2 + 1.2 * out);
    const y = 0.12 + up * (0.3 + 0.6 * out);
    /** A light tone sits up and to the left, on the side of the light. The strong tone shows under it. */
    const tone = (color: number, layer: number, scale: number, lift: number): FxPart =>
      part(outline, color, layer, { x: x - 0.5 * lift * radius, y: y + lift * radius, scaleX: radius * scale, scaleY: radius * scale });
    // Only the large lumps have a white core, and they lose it when they get small.
    return [
      tone(DUST_TONES.strong, LAYER.strong, 1, 0), tone(DUST_TONES.light, LAYER.light, 0.78, 0.2),
      ...(growth > 0.7 && size >= 0.85 ? [tone(FX_WHITE, LAYER.core, 0.34, 0.5)] : []),
    ];
  });
}

/** The parts of an effect at an age in ticks, for a size of 1. After the life of the effect, there are none. */
export function fxParts(kind: FxKind, cue: FxCue, age: number): readonly FxPart[] {
  if (age < 0 || age >= FX_TICKS[kind]) return [];
  const drawing = Math.floor(age / DRAWING_TICKS);
  if (kind === 'dust') return dustDrawing(cue, drawing);
  const parts = kind === 'hit' ? sparkDrawing(cue, drawing) : guardDrawing(cue, drawing);
  return cue.dir === -1 ? parts.map(mirror) : parts;
}

/** The size of the spark or of the mark of one hit. One more hit of a beam is smaller, and so is a hit that armor takes. */
export function fxSize({ repeat, armor }: Pick<FeelCue, 'repeat' | 'armor'>): number {
  return repeat ? 0.6 : armor ? 0.75 : 1;
}
