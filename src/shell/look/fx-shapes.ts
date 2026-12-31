// Each effect and each shot as large flat shapes. Proposal, not confirmed by Bruno.
// The rules are L14 to L17 of the look study: a white core, one light tone and one strong tone. No part is transparent.
// An effect is a row of drawings. Each drawing lasts 2 ticks, and the last one is small.
// The first part has the spark of a hit, the mark of a guard and the dust (`fxParts`). The second part has all other effects
// (`styleParts`), the marks of a low hit and of an overhead (`levelMarkParts`), the shots (`shotParts`) and the fire of a flight (`flameParts`).
// Pure: each function gives the parts at an age. `effects.ts` and `view.ts` draw them. Each shape is our own drawing.

import type { Strength } from '../../content/schema.ts';
import { tonesOf, type CrashShape, type ShotLook, type StrikeLook, type Tones } from '../anim/shot-looks.ts';
import type { FeelCue } from '../feel.ts';
import type { MarkLevel } from './levels.ts';

/** The corners of a flat shape. The same shape is always the same object, so a drawer can keep its geometry. */
export type Outline = readonly (readonly [x: number, y: number])[];

/**
 * over: over the bodies. near: a little before the middle of its body, so a nearer body hides it. behind: behind its body.
 * floor: flat on the floor. There, x goes along the stage and y goes away from the camera.
 */
export type FxPlane = 'over' | 'near' | 'behind' | 'floor';

/** One flat part of a drawing, in metres from the place of the effect. The scale comes first, then the turn, then the place. */
export interface FxPart {
  readonly outline: Outline;
  readonly color: number;
  readonly x: number;
  readonly y: number;
  /** Toward the camera. */
  readonly z: number;
  readonly plane: FxPlane;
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
export type FxCue = Pick<FeelCue, 'kind' | 'tick' | 'fighter' | 'dir' | 'strength' | 'repeat'> & Partial<Pick<FeelCue, 'moveId' | 'beam' | 'small' | 'calm'>>;

// --- the tables -------------------------------------------------------------------------------------------------

export const FX_WHITE = 0xffffff;
/** One drawing lasts this many ticks. */
export const DRAWING_TICKS = 2;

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
 * The size of a spark. `radius` is half of its height in metres. At the start of a fight, the picture is 4.25 m high (`VIEW` in
 * `feel.ts`), so a heavy spark has 30 percent. With its streaks, it stays below 40 percent.
 */
export const SPARK_SIZES: Readonly<Record<Strength, { readonly radius: number; readonly rays: number; readonly streaks: number }>> = {
  light: { radius: 0.44, rays: 7, streaks: 4 },
  medium: { radius: 0.54, rays: 9, streaks: 5 },
  heavy: { radius: 0.64, rays: 11, streaks: 7 },
  special: { radius: 0.7, rays: 12, streaks: 8 },
  hyper: { radius: 0.77, rays: 14, streaks: 9 },
};
/**
 * Half of the largest height of the white first drawing, in metres. It keeps the flash a small part of the picture (rule L17),
 * also when the camera shows a fighter at 40 percent of the picture height.
 */
const FLASH_RADIUS = 0.64;
/** Half of the height of the mark of a guard, in metres. */
export const GUARD_SIZES: Readonly<Record<Strength, number>> = { light: 0.5, medium: 0.58, heavy: 0.68, special: 0.74, hyper: 0.8 };
const REPEAT_STREAKS = 3;
/** The streaks and the chips of the hits of a beam keep their paths for this many ticks. Then they get new ones. */
const STEADY_TICKS = 40;
/** The size of one more hit of a beam, and of each other hit with no flash. A hit with a flash has 1. */
const REPEAT_SIZE = 0.6;
/** The plate of one more guard gets this part of its size, in addition to `REPEAT_SIZE`. */
const GUARD_REPEAT = 0.8;

/** The sizes of the strong band, the light band and the core in each drawing after the white one. 0: the band is gone. */
const SPARK_BANDS = [[1, 0.74, 0.46], [1, 0.66, 0.3], [0.78, 0.42, 0.14], [0.5, 0.2, 0], [0.24, 0, 0]] as const;
/** How far the streaks and the chips are on their way in the same drawings. */
const SPARK_WAY = [0, 0.3, 0.6, 0.82, 1] as const;
/** The width and the height of the mark of a guard in each drawing, and the way of its streaks. */
const GUARD_DRAWINGS = [[1.35, 1.1, 0], [1, 1, 0.35], [0.9, 0.92, 0.6], [0.65, 0.75, 0.8], [0.4, 0.5, 0.92], [0.2, 0.25, 1]] as const;
/** The size of the lumps of dust in each drawing. */
const DUST_GROWTH = [0.6, 0.88, 1, 1, 0.9, 0.74, 0.55, 0.35, 0.16] as const;
/** The same for the small cloud of a cue with `small`, such as a fall. After a hit, a large light cloud at once is one more flash (rule L17). */
const SMALL_GROWTH = [0.45, 0.72, 0.88, 1, 0.96, 0.8, 0.6, 0.38, 0.16] as const;

/**
 * The cloud of a fall in a hyper: it is there at once, stands still at the part `out` of its way, and ends small. A cloud that rolls over
 * the pattern sends its three tones over each point (rule L17). Proposal, not confirmed by Bruno.
 */
const CALM_DUST = { out: 0.6, growth: [0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.5, 0.16] } as const;

/** The life of each effect in ticks. */
export const FX_TICKS: Readonly<Record<FxKind, number>> = {
  hit: (1 + SPARK_BANDS.length) * DRAWING_TICKS,
  guarded: GUARD_DRAWINGS.length * DRAWING_TICKS,
  dust: DUST_GROWTH.length * DRAWING_TICKS,
};

/**
 * The star of a hyper lives this long, in ticks. A star that goes away soon after the freeze is the fourth change of one second at its
 * place, and so is each star of a hold (rule L17). The large star is behind the bodies, so they stay clear for all this time. Proposal,
 * not confirmed by Bruno.
 */
const CALM_STAR_TICKS = 26;

/** The life of a spark, of a mark of a guard or of a cloud, in ticks. The hits of a beam come so fast that each one can be short. */
export const fxTicks = (kind: FxKind, cue: Pick<FxCue, 'calm' | 'beam'>): number =>
  (kind === 'hit' && cue.calm && !cue.beam ? CALM_STAR_TICKS : FX_TICKS[kind]);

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
export const LUMPS = variants(lump);
/** A thin drop from (0, 0) to (1, 0). Its thick end is at 0. */
export const STREAK: Outline = [[0, 0], [0.16, 0.5], [1, 0], [0.16, -0.5]];
export const CHIP: Outline = [[1, 0], [-0.6, 0.8], [-0.4, -0.7]];
/** A tall bent plate with hard corners. Its round side is at -x, toward the attacker. */
const PLATE: Outline = [[0.3, 1], [-0.12, 0.72], [-0.38, 0.26], [-0.38, -0.26], [-0.12, -0.72], [0.3, -1], [0.12, -0.4], [0.12, 0.4]];

/** Where the lumps of a dust cloud go: [along the stage, up, size]. */
const DUST_PLACES = [[-1, 0.16, 0.85], [-0.66, 0.5, 0.75], [-0.38, 0.14, 1], [0.05, 0.3, 0.7], [0.4, 0.12, 0.95], [0.7, 0.56, 0.7], [1, 0.18, 0.9]] as const;

// --- the drawings -----------------------------------------------------------------------------------------------

const LAYER = { back: 0, strong: 1, light: 2, core: 3, top: 4 } as const;
/** The size of the rim band. The strong band is 1. */
const RIM = 1.18;

type Place = Partial<Omit<FxPart, 'outline' | 'color' | 'layer'>>;

function part(outline: Outline, color: number, layer: number, place: Place): FxPart {
  return { outline, color, layer, x: 0, y: 0, z: 0, plane: 'over', turn: 0, scaleX: 1, scaleY: 1, ...place };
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

/** A blow with no white first drawing. `feel.ts` decides it for each blow (`FeelCue.small`). A record with no decision goes by `repeat`. */
const isSmall = ({ repeat, small = repeat }: Pick<FxCue, 'repeat' | 'small'>): boolean => small;

/** The spark of a blow to the right. The first drawing of a blow with a flash is one white shape. */
function sparkDrawing(cue: FxCue, drawing: number): FxPart[] {
  const strength = cue.strength ?? 'medium';
  const { radius: full, streaks } = SPARK_SIZES[strength];
  const tones = tonesOf(cue.moveId, SPARK_TONES[strength]);
  const { core: coreTone = FX_WHITE, rim = FX_WHITE } = tones;
  const seed = cue.tick + cue.fighter * 2;
  // A beam hits each 3 ticks. A white drawing for each of these hits is a fast flicker, so only its first hit has one (rule L17).
  if (drawing === 0 && !isSmall(cue) && !cue.calm) return sized(pick(FLASHES[strength], seed), coreTone, LAYER.core, Math.min(full, FLASH_RADIUS));
  // After that drawing, all hits of a beam have one star with one size and one angle, so it burns while the beam hits. A new star
  // each 3 ticks gives a flicker above the limit of rule L17, and so does a first star that gets small over the core of the beam.
  const steady = cue.beam === true || cue.calm === true || (cue.repeat && isSmall(cue));
  const radius = full * (steady && !isSmall(cue) && !cue.calm ? REPEAT_SIZE : 1);
  // The star of a hyper has its full size at once, stands still, and ends small. Each tone that goes over a point is one more change.
  const last = fxTicks('hit', cue) / DRAWING_TICKS - 1;
  const step = !cue.calm ? Math.max(0, drawing - 1) : drawing < last ? 0 : SPARK_BANDS.length - 1;
  const [strong, light, core] = SPARK_BANDS[step] ?? [0, 0, 0];
  // The streaks of the next hits of a beam stand still too. When they start again each 3 ticks, they flicker over the beam.
  const way = steady && (isSmall(cue) || cue.calm) ? SPARK_WAY[1] : SPARK_WAY[step] ?? 1;
  const star = pick(BURSTS[strength], steady ? 0 : seed);
  const next = numbers(steady ? Math.floor(seed / STEADY_TICKS) : seed);
  const count = steady ? REPEAT_STREAKS : streaks;
  // The streaks open in a fan, away from the attacker.
  const fan = Array.from({ length: count }, (_, i) => {
    const turn = (i / (count - 1) - 0.5) * 1.5 + (next() - 0.5) * 0.16;
    const far = 0.85 + 0.4 * next();
    const [x, y] = polar(turn, radius * (0.55 + 0.75 * way * far));
    return part(STREAK, i % 2 === 0 ? rim : tones.light, LAYER.back, {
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
    ...(tones.rim === undefined ? [] : sized(star, rim, LAYER.back, radius * strong * RIM)),
    ...sized(star, tones.strong, LAYER.strong, radius * strong),
    ...sized(star, tones.light, LAYER.light, radius * light),
    ...sized(star, coreTone, LAYER.core, radius * core),
  ];
}

/** The mark of a guard for a blow to the right: a cold plate, and streaks that go back to the attacker. */
function guardDrawing(cue: FxCue, drawing: number): FxPart[] {
  // In a beam, only the first guard has the wide first drawing. Then all plates have one size, as the stars do (rule L17).
  const first = drawing === 0 && !isSmall(cue);
  const radius = GUARD_SIZES[cue.strength ?? 'medium'] * (isSmall(cue) ? GUARD_REPEAT : cue.beam && !first ? GUARD_REPEAT * REPEAT_SIZE : 1);
  const [wide, high, way] = pick(GUARD_DRAWINGS, cue.beam && !first ? Math.max(1, drawing) : drawing);
  const band = (size: number, color: number, layer: number): FxPart =>
    part(PLATE, color, layer, { x: -0.06 * radius * wide * (1 - size), scaleX: radius * wide * size, scaleY: radius * high * size });
  const back = [-0.85, -0.35, 0.35, 0.85].map((a, i) => {
    const turn = Math.PI - a;
    const [x, y] = polar(turn, radius * (0.45 + 0.6 * way));
    return part(STREAK, i % 3 === 0 ? GUARD_TONES.light : FX_WHITE, LAYER.back, { x, y, turn, scaleX: radius * (0.8 - 0.62 * way), scaleY: radius * 0.15 * (1 - 0.6 * way) });
  });
  return [...back, band(1, GUARD_TONES.strong, LAYER.strong), band(0.74, GUARD_TONES.light, LAYER.light), band(0.44, FX_WHITE, LAYER.core)];
}

/** Lumps of dust that go out along the floor. The dust of a dash stays behind the body, and so does the dust of a plane change. */
function dustDrawing(cue: FxCue, drawing: number): FxPart[] {
  const t = drawing / (DUST_GROWTH.length - 1);
  const out = cue.calm ? CALM_DUST.out : 1 - (1 - t) * (1 - t); // Fast at the start, then slow.
  const growth = pick(cue.calm ? CALM_DUST.growth : cue.small ? SMALL_GROWTH : DUST_GROWTH, drawing);
  const dash = cue.kind === 'dash' || cue.kind === 'plane-change' ? cue.dir : 0;
  return DUST_PLACES.flatMap(([along, up, size], i) => {
    const outline = pick(LUMPS, i + cue.tick);
    const radius = 0.34 * size * growth;
    const x = dash === 0 ? along * (0.35 + 0.75 * out) : -dash * Math.abs(along) * (0.2 + 1.2 * out);
    const y = 0.12 + up * (0.3 + 0.6 * out);
    /** A light tone sits up and to the left, on the side of the light. The strong tone shows under it. */
    const tone = (color: number, layer: number, scale: number, lift: number): FxPart =>
      part(outline, color, layer, { plane: 'near', x: x - 0.5 * lift * radius, y: y + lift * radius, scaleX: radius * scale, scaleY: radius * scale });
    // Only the large lumps have a white core, and they lose it when they get small.
    return [
      tone(DUST_TONES.strong, LAYER.strong, 1, 0), tone(DUST_TONES.light, LAYER.light, 0.78, 0.2),
      ...(growth > 0.7 && size >= 0.85 ? [tone(FX_WHITE, LAYER.core, 0.34, 0.5)] : []),
    ];
  });
}

/** The parts of an effect at an age in ticks, for a size of 1. After the life of the effect, there are none. */
export function fxParts(kind: FxKind, cue: FxCue, age: number): readonly FxPart[] {
  if (age < 0 || age >= fxTicks(kind, cue)) return [];
  const drawing = Math.floor(age / DRAWING_TICKS);
  if (kind === 'dust') return dustDrawing(cue, drawing);
  const isBehind = kind === 'hit' && cue.calm === true && !cue.beam && !isSmall(cue);
  const all = kind === 'hit' ? sparkDrawing(cue, drawing) : guardDrawing(cue, drawing);
  const parts = isBehind ? all.map((p) => ({ ...p, plane: 'behind' as const })) : all;
  return cue.dir === -1 ? parts.map(mirror) : parts;
}

/** The size of the spark or of the mark of one hit. A hit with no flash is smaller, and so is a hit that armor takes. */
export function fxSize(cue: Pick<FeelCue, 'repeat' | 'armor'> & Partial<Pick<FeelCue, 'small'>>): number {
  if (cue.armor) return cue.repeat ? REPEAT_SIZE : 0.75;
  return isSmall(cue) ? REPEAT_SIZE : 1;
}

// --- the tables of the other effects ----------------------------------------------------------------------------

/** What a buff gives. Each one has its own shape and its own tones. */
export type BuffKind = 'plain' | 'flight' | 'borrow';

interface DrainFx {
  readonly kind: 'drained';
  /** The way from the target to the attacker. */
  readonly to: { readonly x: number; readonly y: number; readonly z: number };
  readonly health: boolean;
  readonly meter: boolean;
}
interface StrikeFx {
  readonly kind: 'strike';
  readonly look: StrikeLook;
  readonly w: number;
  readonly h: number;
}
/** The burst at the start of a beam. Its place is the middle of the near side of the hit box. */
interface BeamStartFx {
  readonly kind: 'beam_started';
  readonly dir: -1 | 1;
  readonly tones: Tones;
  /** The height of the hit box. */
  readonly h: number;
}
/** The arc of a plane change. Its place is the floor under the body at the start of the change. */
interface PlaneArcFx {
  readonly kind: 'plane_arc';
  /** The side to which the arc bends. */
  readonly dir: -1 | 1;
  /** The way to the new plane. Above 0: away from the camera. */
  readonly way: number;
}
/** The word and the mark over a body whose guard failed. Its place is the middle of the two. */
interface GuardFailedFx {
  readonly kind: 'guard_failed';
  readonly level: MarkLevel;
}
/** The floor breaks. Its place is the middle of the hit box on the floor, and `w` and `h` are the size of that box. */
interface CrashFx {
  readonly kind: CrashShape;
  readonly tones: Tones;
  readonly w: number;
  readonly h: number;
}
/** Small dark shapes that turn round a held target. Its place is the floor under the target. */
interface FlockFx {
  readonly kind: 'flock';
  readonly tones: Tones;
}
/** A body gets to another step of its mass. Its place is the floor under the body, and `w` and `h` are the size of the new standing body. */
interface MassFx {
  /** shed: a lump falls off, on the side away from `dir`. */
  readonly kind: 'grown' | 'shed';
  readonly dir: -1 | 1;
  readonly tones: Tones;
  readonly w: number;
  readonly h: number;
}
/** The flash of a shot with no object. Its place is the middle of the near edge of the hit box. */
interface ShotFlashFx {
  readonly kind: 'shot_fired';
  /** The side to which a flash along the stage goes. */
  readonly dir: -1 | 1;
  readonly way: FlashWay;
  /** The length of the hit box along the way of the shot, and its size across that way. */
  readonly length: number;
  readonly wide: number;
  /** Two pistols fire together: two tongues. */
  readonly twin: boolean;
  /** The shot is one of a hyper or of a hold: a thinner flash. */
  readonly calm: boolean;
  /** The large flashes are off: one thin line that does not change. */
  readonly quiet?: boolean;
  readonly tones: Tones;
}
export type FlashWay = 'along' | 'up' | 'down';
/** A ring of lamps round a body. Its place is the middle of the ring. */
interface LampsFx {
  readonly kind: 'lamps';
  /** The side to which the body looks. The ring turns the other way for the other side. */
  readonly dir: -1 | 1;
  readonly tones: Tones;
  /** The radius of the ring in metres. */
  readonly r: number;
  /** The ages at which a hit makes the ring faster. */
  readonly hits: readonly number[];
}
/** The lamps burst. Its place is the middle of the hit box, and `w` and `h` are the size of that box. */
interface LampsOutFx {
  readonly kind: 'lamps_out';
  readonly tones: Tones;
  readonly w: number;
  readonly h: number;
}
/** What the drawings of each other effect read. Lengths are in metres. */
export type StyleFx =
  | { readonly kind: 'armor'; readonly armorLeft: number }
  | { readonly kind: 'warp_sink' | 'warp_out' | 'warp_in'; readonly inAir: boolean }
  | { readonly kind: 'air_dash' | 'air_dash_ended'; readonly dir: -1 | 1 }
  | { readonly kind: 'buff_started' | 'buff_ended'; readonly buff: BuffKind }
  | DrainFx
  | { readonly kind: 'shot_spark'; readonly dir: -1 | 1; readonly look: ShotLook }
  | { readonly kind: 'projectile_ended'; readonly look: ShotLook }
  | StrikeFx
  | BeamStartFx
  | PlaneArcFx
  | GuardFailedFx
  | CrashFx
  | FlockFx
  | MassFx
  | ShotFlashFx
  | LampsFx
  | LampsOutFx
  /** Two doors at the start place of a shot. */
  | { readonly kind: 'shutters'; readonly dir: -1 | 1; readonly tones: Tones }
  /** The glint on one weapon when a form starts. */
  | { readonly kind: 'form_started' }
  /** `big`: the longer freeze of a hyper for two bars. */
  | { readonly kind: 'freeze_started'; readonly big?: boolean }
  | { readonly kind: 'launched' | 'knocked_down' };
export type StyleKind = StyleFx['kind'];

/**
 * The life of each other effect in ticks. The data of the move can replace the life of a warp and of a strike. The rules give the life
 * of the arc of a plane change: it is the travel.
 */
export const STYLE_TICKS: Readonly<Record<StyleKind, number>> = {
  armor: 18, warp_sink: 8, warp_out: 10, warp_in: 12, air_dash: 14, air_dash_ended: 10, buff_started: 30, buff_ended: 18, drained: 26,
  shot_spark: 10, projectile_ended: 14, strike: 16, launched: 18, knocked_down: 20, beam_started: 16, freeze_started: 30,
  plane_arc: 8, guard_failed: 30, crash: 50, shock: 22, flock: 76, grown: 18, shed: 22,
  shot_fired: 6, form_started: 10, lamps: 28, lamps_out: 10, shutters: 16,
};
/** The light of a strike gets thin in these ticks after the last active frame. */
export const STRIKE_END_TICKS = 8;
/** A pillar of slime stands for these ticks after its last active frame. A pillar that goes away at once gives a flicker (rule L17). */
export const GOO_END_TICKS = 20;
/** The doors of a shot are there from this many ticks before the first active frame to this many ticks after the last one. */
export const SHUTTER_TICKS = { before: 6, after: 9 } as const;
/** A flock opens in these ticks after the end of the hold. */
export const FLOCK_END_TICKS = 10;

/** The tones of each effect that has no look of a shot or of a strike. */
export const STYLE_TONES = {
  stone: { light: 0xffc870, strong: 0xa8501a },
  night: { light: 0xc08aff, strong: 0x5a1ad0 },
  air: { light: 0xa8f0ff, strong: 0x2a9aff },
  launch: { light: 0xffe23a, strong: 0xff7a1a },
  power: { light: 0xffd21a, strong: 0xff7a1a },
  plain: { light: 0xff9a6a, strong: 0xe0183a },
  flight: { light: 0xffd21a, strong: 0xff5a1a },
  /** Wool is white, so its shade is blue (rule L5). */
  borrow: { light: 0xdce8ff, strong: 0x7a8ae0 },
  smoke: { light: 0xb4b8e8, strong: 0x5a5a9a },
  /** Health is green, as the bar in the display. Meter is yellow. */
  health: { light: 0x6aff8a, strong: 0x0aa84a },
  meter: { light: 0xffe23a, strong: 0xe08a0a },
} as const satisfies Readonly<Record<string, Tones>>;

// --- the outlines of the other effects --------------------------------------------------------------------------

/** Six corners, 2 high. */
const HEX: Outline = Array.from({ length: 6 }, (_, i) => polar((i * Math.PI) / 3 + Math.PI / 2, 1));
/** A disc with a ragged edge. */
const SPLAT: Outline = Array.from({ length: 28 }, (_, i) => polar((i * Math.PI) / 14, i % 2 === 0 ? 1 : 0.84));
/** A bent crack from (0, 0) to (1, 0). */
const CRACK: Outline = [[0, 0.08], [0.5, 0.24], [1, 0], [0.46, 0.05], [0, -0.1]];
/** Four long points. */
const GLINT: Outline = Array.from({ length: 8 }, (_, i) => polar((i * Math.PI) / 4, i % 2 === 0 ? 1 : 0.22));
/** One piece of a ring: from -1 to 1 along the ring, and 1 thick. */
const DASH: Outline = [[-1, 0], [-0.86, 0.5], [0.86, 0.5], [1, 0], [0.86, -0.5], [-0.86, -0.5]];
/** A flame that points down from (0, 0) to (0, -1). */
const FLAME: Outline = [
  [-0.5, -0.14], [-0.26, 0.06], [0, 0.12], [0.26, 0.06], [0.5, -0.14], [0.42, -0.42], [0.2, -0.66], [0, -1], [-0.2, -0.66], [-0.42, -0.42],
];
/** An arrow head that points up. `half` is half of its thickness. */
const chevron = (half: number): Outline => [[-0.5, -half], [0, 0.4 - half], [0.5, -half], [0.5, half], [0, 0.4 + half], [-0.5, half]];
const CHEVRONS = { strong: chevron(0.16), light: chevron(0.095), core: chevron(0.04) } as const;
/** A pillar of light, 1 wide and 1 high from the floor, with ragged sides. */
function columnOutline(first: 0 | 1): Outline {
  const side = Array.from({ length: 11 }, (_, i) => [(i + first) % 2 === 0 ? 0.5 : 0.42, i / 10] as const);
  return [...side, ...side.map(([x, y]) => [-x, y] as const).reverse()];
}
const COLUMNS: readonly Outline[] = [columnOutline(0), columnOutline(1)];
/** A pillar of slime, 1 wide and 1 high from the floor: a wide foot, a thin neck and a round head. */
const GOO_COLUMN: Outline = [
  [-0.5, 0], [-0.36, 0.08], [-0.27, 0.24], [-0.32, 0.44], [-0.28, 0.58], [-0.42, 0.7], [-0.46, 0.82], [-0.36, 0.94], [-0.14, 1],
  [0.12, 0.97], [0.36, 0.9], [0.5, 0.76], [0.44, 0.62], [0.26, 0.54], [0.24, 0.38], [0.31, 0.22], [0.38, 0.07], [0.5, 0],
];
/** A small night moth from above: two bent wings and a short body. `wide` is half of its width, and `up` is the height of its wings. */
const moth = (wide: number, up: number): Outline => [
  [0, 0.34], [0.22 * wide, 0.2], [0.62 * wide, up], [wide, up - 0.24], [0.72 * wide, up - 0.5], [0.34 * wide, -0.3], [0, -0.52],
  [-0.34 * wide, -0.3], [-0.72 * wide, up - 0.5], [-wide, up - 0.24], [-0.62 * wide, up], [-0.22 * wide, 0.2],
];
/** The second one has its wings half closed. */
const MOTHS: readonly Outline[] = [moth(1, 0.42), moth(0.72, 0.7)];
/** A flame that flies to +x: a round front, and a tail of three tongues. It is 1 long and 1 high. */
const FLARES: readonly Outline[] = [
  [[0.34, 0], [0.27, 0.24], [0.1, 0.42], [-0.08, 0.5], [-0.42, 0.42], [-0.24, 0.24], [-0.66, 0.04], [-0.26, -0.16], [-0.5, -0.36], [-0.08, -0.48], [0.1, -0.42], [0.27, -0.24]],
  [[0.34, 0], [0.27, 0.24], [0.1, 0.42], [-0.08, 0.48], [-0.52, 0.32], [-0.26, 0.16], [-0.6, -0.08], [-0.24, -0.22], [-0.4, -0.44], [-0.08, -0.5], [0.1, -0.42], [0.27, -0.24]],
];
/** A thin body with two sharp ends. It is 1 long and 1 high. */
const NEEDLE: Outline = [[0.5, 0], [0.12, 0.5], [-0.5, 0], [0.12, -0.5]];
/** A bent spark from (0, 0) to (1, 0) that gets thin. The other side is its other drawing. */
function zap(side: 1 | -1): Outline {
  const line = [[0, 0, 0.34], [0.24, 0.26, 0.24], [0.42, -0.2, 0.2], [0.64, 0.18, 0.15], [0.8, -0.1, 0.1]] as const;
  return [...line.map(([x, y, half]) => [x, side * y + half] as const), [1, 0], ...line.map(([x, y, half]) => [x, side * y - half] as const).reverse()];
}
const ZAPS: readonly Outline[] = [zap(1), zap(-1)];
/** One door from its hinge at (0, 0) to (1, 0). */
const DOOR: Outline = [[0, 0.5], [0.72, 0.5], [1, 0.16], [1, -0.16], [0.72, -0.5], [0, -0.5]];
/** A pointed stone, 1 wide and 1 high from the floor. */
const STONE: Outline = [[-0.5, 0], [-0.34, 0.62], [0.02, 1], [0.3, 0.66], [0.5, 0]];

// --- the tools of the other effects -----------------------------------------------------------------------------

type Inner = readonly [light: number, core: number];

/** The bands of one shape, from the edge to the core. `inner` gives the sizes of the light band and of the core. `along` is for x only. */
export function bands(outline: Outline, tones: Tones, place: Place, inner: Inner = [0.7, 0.36], along: Inner = inner): FxPart[] {
  const { scaleX = 1, scaleY = 1 } = place;
  const band = (color: number, layer: number, x: number, y: number): FxPart =>
    part(outline, color, layer, { ...place, scaleX: scaleX * x, scaleY: scaleY * y });
  return [
    ...(tones.rim === undefined ? [] : [band(tones.rim, LAYER.back, RIM, RIM)]),
    band(tones.strong, LAYER.strong, 1, 1),
    band(tones.light, LAYER.light, along[0], inner[0]),
    band(tones.core ?? FX_WHITE, LAYER.core, along[1], inner[1]),
  ];
}
const square = (size: number): Pick<FxPart, 'scaleX' | 'scaleY'> => ({ scaleX: size, scaleY: size });

interface Hoop {
  readonly x?: number;
  readonly y?: number;
  readonly z?: number;
  readonly rx: number;
  readonly ry: number;
  readonly thick: number;
  readonly count: number;
  /** The length of each piece. With 1 the ring is closed, and below 1 it is open. */
  readonly fill: number;
  /** The ring goes from this angle below the x axis to the same angle over it. Default: the whole ring. */
  readonly half?: number;
  readonly plane?: FxPlane;
}

type Spot = readonly [x: number, y: number];

/** One straight piece of a ring or of an arc, between two points. `x`, `y` and `z` are the place of the whole shape. */
function piece(
  tones: Tones, [x0, y0]: Spot, [x1, y1]: Spot,
  { thick, fill = 1, x = 0, y = 0, z = 0, plane }: Pick<Hoop, 'thick' | 'x' | 'y' | 'z'> & { readonly fill?: number; readonly plane: FxPlane },
  inner: Inner = [0.62, 0.28],
): FxPart[] {
  const place = { x: x + (x0 + x1) / 2, y: y + (y0 + y1) / 2, z, plane, turn: Math.atan2(y1 - y0, x1 - x0) };
  return bands(DASH, tones, { ...place, scaleX: Math.hypot(x1 - x0, y1 - y0) * 0.58 * fill, scaleY: thick }, inner, [1, 1]);
}

/** A ring of straight pieces. At its end, the pieces get short and thin. */
function hoop(tones: Tones, { x = 0, y = 0, z = 0, rx, ry, thick, count, fill, half = Math.PI, plane = 'over' }: Hoop): FxPart[] {
  const at = (k: number): Spot => {
    const a = ((2 * k) / count - 1) * half;
    return [Math.cos(a) * rx, Math.sin(a) * ry];
  };
  return Array.from({ length: count }, (_, i) => piece(tones, at(i), at(i + 1), { thick, fill, x, y, z, plane })).flat();
}

const clamp = (v: number): number => Math.min(1, Math.max(0, v));
/** Fast at the start, then slow. */
const ease = (t: number): number => 1 - (1 - t) * (1 - t);
/** The size at a part of the life: full until `hold`, then smaller. The last drawing is small, and no part fades (rule L15). */
const shrink = (t: number, hold = 0.4): number => (t <= hold ? 1 : 1 - (0.86 * (t - hold)) / (1 - hold));

/** One drawing: its number, the count of all drawings, and the part of the life from 0 to 1. The last drawing has 1. */
interface Moment {
  readonly d: number;
  readonly count: number;
  readonly t: number;
}

/** The drawing at an age in ticks. */
function momentOf(age: number, life: number): Moment {
  const count = Math.ceil(life / DRAWING_TICKS);
  const d = Math.floor(age / DRAWING_TICKS);
  return { d, count, t: count > 1 ? d / (count - 1) : 0 };
}

// --- the drawings of the other effects --------------------------------------------------------------------------

/** A stone plate on the side of the blow. It has more cracks when less armor is left. With none left, it breaks into shards. */
function armorDrawing(armorLeft: number, { d, t }: Moment): FxPart[] {
  const tones = STYLE_TONES.stone;
  const breaks = armorLeft <= 0;
  const first = d === 0 ? 1.12 : 1;
  const plate = breaks ? (d < 2 ? first : 0) : first * shrink(t);
  const [w, h] = [0.36 * plate, 0.56 * plate];
  const cracks = breaks ? 9 : armorLeft === 1 ? 6 : 3;
  const crack = (_: unknown, i: number): FxPart => {
    const turn = (i / cracks) * 2 * Math.PI + 0.5;
    const long = 0.86 / Math.hypot(Math.cos(turn) / w, Math.sin(turn) / h);
    return part(CRACK, tones.strong, LAYER.top, { turn, scaleX: long, scaleY: i % 2 === 0 ? long : -long });
  };
  const count = breaks ? 11 : 4;
  const shards = breaks && d === 0 ? [] : Array.from({ length: count }, (_, i) => {
    const a = (i / count) * 2 * Math.PI + 0.4;
    const [x, y] = polar(a, 0.42 + 0.72 * ease(t));
    return bands(CHIP, tones, { x, y: y - 0.5 * t * t, turn: a + 4 * t, ...square((breaks ? 0.2 : 0.15) * (1 - 0.8 * t)) });
  }).flat();
  return [
    ...(plate > 0 ? [...bands(HEX, tones, { scaleX: w, scaleY: h }, [0.8, 0.5]), ...Array.from({ length: cracks }, crack)] : []),
    ...shards,
    ...(d < 2 ? [part(GLINT, FX_WHITE, LAYER.top, square(d === 0 ? 0.5 : 0.3))] : []),
  ];
}

/** One end of a warp. On the floor it is a flat pool under the body, and in the air it is a disc behind the body. */
function poolDrawing(open: number, wisps: number, inAir: boolean, { d, t }: Moment, thin = shrink(t, 0.2)): FxPart[] {
  const tones = STYLE_TONES.night;
  const rising = Array.from({ length: wisps }, (_, i) => bands(STREAK, tones, {
    x: (i / (wisps - 1) - 0.5) * 1.2 * (0.6 + 0.5 * t), y: (inAir ? 0.4 : 0) + 0.6 * t * (1 + (i % 3) * 0.4), turn: Math.PI / 2,
    scaleX: 0.62 * thin, scaleY: 0.17 * thin,
  })).flat();
  const pool = { y: inAir ? 0.75 : 0, plane: inAir ? 'behind' : 'floor', turn: d * 0.3 } as const;
  return [...bands(SPLAT, tones, { ...pool, ...square(0.84 * open) }, [0.8, 0.46]), ...rising];
}

/** Lines of air that go with a dash to the right, and a ring at the place where it starts. */
function airDashDrawing({ t }: Moment): FxPart[] {
  const s = shrink(t);
  const streaks = [0.52, 0.24, -0.05, -0.34, -0.62].flatMap((y, i) => bands(STREAK, STYLE_TONES.air, {
    // The thick end follows the body, and the thin end points back to the start.
    x: 1.05 * ease(t) - 0.12 * (i % 3), y, turn: Math.PI, scaleX: (0.45 + 0.75 * ease(t)) * s, scaleY: 0.15 * s,
  }));
  return [...hoop(STYLE_TONES.air, { x: -0.2, rx: 0.17 + 0.12 * t, ry: 0.5 + 0.45 * ease(t), thick: 0.13 * s, count: 12, fill: s }), ...streaks];
}

/** Two short arcs of air in front of a body that goes to the right, where the dash stops. */
function airStopDrawing({ t }: Moment): FxPart[] {
  const s = shrink(t, 0.2);
  return [0.1, 0.32].flatMap((x, i) =>
    hoop(STYLE_TONES.air, { x: x + 0.16 * ease(t), rx: 0.32, ry: 0.5 + 0.18 * t - 0.08 * i, thick: 0.13 * s, count: 5, fill: s, half: 1.1 }));
}

/** A ring that lies round the body. The camera is low, so the ring is a flat ellipse. */
const beltRing = (tones: Tones, y: number, r: number, s: number, thick = 0.12): FxPart[] =>
  hoop(tones, { y, rx: r, ry: 0.26 * r, thick: thick * s, count: 14, fill: s });

function buffStartDrawing(kind: BuffKind, { t }: Moment): FxPart[] {
  const tones = STYLE_TONES[kind];
  const s = shrink(t);
  if (kind === 'flight') {
    // The feet fire down: three flames, and rings of heat on the way out.
    const flames = [-0.26, 0, 0.26].flatMap((x, i) =>
      bands(FLAME, tones, { x: x * (1 + t), y: 0.05, scaleX: 0.36 * s, scaleY: (i === 1 ? 0.92 : 0.66) * s }));
    return [...beltRing(tones, -0.12, 0.3 + 0.95 * ease(t), s), ...beltRing(tones, -0.2, 0.18 + 0.6 * ease(t), s), ...flames];
  }
  // One thick ring opens at the feet. A ring that goes up through the flames gives a flicker above the limit of rule L17.
  const rings = beltRing(tones, 0.1 + 0.2 * ease(t), 0.5 + 0.4 * ease(t), s, 0.2);
  // A plain buff: flames go up, as fur that stands. A borrow: soft balls of wool come to the body.
  const extra = kind === 'plain'
    ? Array.from({ length: 6 }, (_, i) => {
      const x = (i / 5 - 0.5) * 1.1;
      return bands(FLAME, tones, { x, y: 0.25 + (i % 3) * 0.36 + 0.5 * ease(t), turn: Math.PI - 0.5 * x, scaleX: 0.24 * s, scaleY: 0.6 * s });
    })
    : Array.from({ length: 9 }, (_, i) => {
      const [x, y] = polar((i / 9) * 2 * Math.PI, 1.05 - 0.72 * ease(t));
      return bands(pick(LUMPS, i), tones, { x: 0.8 * x, y: 0.9 + y, ...square(0.18 * shrink(t, 0.55)) });
    });
  return [...rings, ...extra.flat()];
}

function buffEndDrawing(kind: BuffKind, { t }: Moment): FxPart[] {
  const s = shrink(t);
  if (kind === 'flight') {
    // The fire goes out: one last small flame, and smoke.
    const smoke = [-0.24, 0.02, 0.26].flatMap((x, i) =>
      bands(pick(LUMPS, i), STYLE_TONES.smoke, { x: x * (1 + 0.8 * t), y: -0.08 + (0.42 + 0.14 * i) * t, ...square((0.15 + 0.1 * ease(t)) * s) }));
    return [...smoke, ...(t < 0.5 ? bands(FLAME, STYLE_TONES.flight, { scaleX: 0.26 * (1 - t), scaleY: 0.5 * (1 - t) }) : [])];
  }
  // Two rings go down the body to the floor.
  const ring = (y: number, r: number): FxPart[] => beltRing(STYLE_TONES[kind], 0.05 + y * (1 - t), r + 0.2 * t, s);
  return [...ring(1.3, 0.5), ...ring(0.8, 0.42)];
}

/** Drops that go from the target to the attacker, one after the other. The attacker takes them: a ring closes round it. */
function drainDrawing({ to, health, meter }: DrainFx, { t }: Moment): FxPart[] {
  const rows: readonly Tones[] = [...(health ? [STYLE_TONES.health] : []), ...(meter ? [STYLE_TONES.meter] : [])];
  const [first] = rows;
  if (!first) return [];
  const count = 7;
  const drops = Array.from({ length: count }, (_, i) => {
    const way = clamp(0.06 + t * 1.7 - (i / count) * 0.7);
    if (way <= 0 || way >= 1) return [];
    const wave = Math.sin(way * Math.PI) * (i % 2 === 0 ? 0.36 : -0.22);
    return bands(pick(LUMPS, i), pick(rows, i), { x: to.x * way, y: to.y * way + wave, z: to.z * way, ...square(0.16 * (1 - 0.3 * (i / count))) }, [0.74, 0.42]);
  }).flat();
  const r = 0.62 * (1.06 - t);
  return [...drops, ...(t >= 0.4 ? hoop(first, { ...to, rx: r, ry: r, thick: 0.13 * shrink(t, 0.6), count: 10, fill: 1 }) : [])];
}

/** The spark at the paw when a shot to the right starts. A shot of stone throws chips up from the floor. The rays of a drop go down. */
function shotSparkDrawing({ shape, sinks, tones }: ShotLook, { d, t }: Moment): FxPart[] {
  if (shape === 'wave') {
    return Array.from({ length: 7 }, (_, i) => {
      const x = i / 6 - 0.5;
      return bands(CHIP, tones, { x: x * (0.6 + t), y: 0.1 + (0.95 - Math.abs(x)) * ease(t) * (1 - 0.6 * t), turn: i + 5 * t, ...square(0.17 * (1 - 0.8 * t)) });
    }).flat();
  }
  const s = shrink(t, 0.2);
  const way = sinks ? -Math.PI / 2 : 0;
  const rays = [-0.6, -0.2, 0.2, 0.6].flatMap((turn, i) =>
    bands(STREAK, tones, { turn: way + turn, scaleX: (0.5 + 0.12 * (i % 2) + 0.35 * ease(t)) * s, scaleY: 0.18 * s }));
  return [...rays, ...bands(pick(BURSTS.light, 0), tones, { turn: d * 0.3, ...square(0.27 * s) })];
}

/** The end of a shot: an open ring with chips and a small burst. The spark of a hit is over it. */
function shotEndDrawing({ tones }: ShotLook, { t }: Moment): FxPart[] {
  const s = shrink(t, 0.2);
  const chips = Array.from({ length: 5 }, (_, i) => {
    const a = (i / 5) * 2 * Math.PI + 0.3;
    const [x, y] = polar(a, 0.25 + 0.7 * ease(t));
    return bands(CHIP, tones, { x, y: y - 0.25 * t * t, turn: a + 3 * t, ...square(0.11 * s) });
  }).flat();
  const r = 0.2 + 0.55 * ease(t);
  const all = [...hoop(tones, { rx: r, ry: r, thick: 0.13 * s, count: 9, fill: 0.86 * s }), ...chips, ...bands(pick(BURSTS.light, 1), tones, square(0.26 * s))];
  return all.map((p) => ({ ...p, plane: 'near' }));
}

/** The width of the pillar in its last drawings. Before them, it has the full width of the hit box. */
const STRIKE_WIDTHS = [0.78, 0.5, 0.26, 0.08] as const;

/** A pillar of light with the size of the hit box. It is full on each active frame, and then it gets thin. The bodies stand before it. */
function strikeDrawing({ look: { tones, goo }, w, h }: StrikeFx, { d, count }: Moment): FxPart[] {
  const wide = STRIKE_WIDTHS[d - (count - STRIKE_WIDTHS.length)] ?? 1;
  // Five pillars of slime come in one second. So each one keeps its shape, and it has no motes (rule L17).
  if (goo) {
    const s = endSize({ d, count });
    return [
      ...bands(SPLAT, tones, { plane: 'floor', ...square(w * 0.45 * s) }, [0.8, 0.5]),
      ...bands(GOO_COLUMN, tones, { plane: 'behind', scaleX: w * s, scaleY: h }, [0.94, 0.84], [0.72, 0.36]),
    ];
  }
  const motes = [-0.38, -0.14, 0.16, 0.4].flatMap((x, i) => bands(STREAK, tones, {
    x: x * w * wide, y: h * ((0.1 + 0.23 * i + 0.09 * d) % 0.8), plane: 'behind', turn: Math.PI / 2, scaleX: 0.5 * wide, scaleY: 0.13 * wide,
  }));
  return [
    ...bands(SPLAT, tones, { plane: 'floor', turn: d * 0.3, ...square(w * 0.8 * wide) }, [0.8, 0.5]),
    ...bands(pick(COLUMNS, d), tones, { plane: 'behind', scaleX: w * wide, scaleY: h }, [1, 1], [0.72, 0.36]),
    ...motes.map((p) => ({ ...p, layer: p.layer + LAYER.top })),
  ];
}

/**
 * The size of the burst at the start of a beam, in metres: a fixed part, and a part of the height of the hit box.
 * It stands still at the angle `turn` for its whole life, which is as long as its beam, and `last` gives its size in the last drawings.
 * A burst that turns, or that comes and goes in some ticks, gives a flicker above the limit of rule L17 over the pattern of a hyper.
 */
const BEAM_START = { size: 0.3, ofHeight: 0.5, turn: 0.12, last: [0.7, 0.3] } as const;

/**
 * The burst at the start of a beam to the right. Its rearmost ray touches x 0, the near side of the hit box, in each drawing.
 * So the body of the attacker is free, and the burst closes into the round start of the beam. It is behind the bands of the beam, and
 * its rays stand out round them. Over the white core of the beam, a burst that gets small gives a flicker (rule L17).
 */
function beamStartDrawing({ tones, h }: BeamStartFx, { d, count }: Moment): FxPart[] {
  const outline = pick(BURSTS.hyper, 0);
  const turn = BEAM_START.turn;
  const size = (BEAM_START.size + BEAM_START.ofHeight * h) * (BEAM_START.last[d - (count - BEAM_START.last.length)] ?? 1);
  const back = Math.max(...outline.map(([x, y]) => y * Math.sin(turn) - x * Math.cos(turn)));
  return bands(outline, tones, { x: back * size * (tones.rim === undefined ? 1 : RIM), turn, plane: 'near', ...square(size) })
    .map((p) => ({ ...p, layer: p.layer - LAYER.top }));
}

// Proposal, not confirmed by Bruno: the drawings of the objects of the hypers.

/** The rocks of a crash: [along the box from -1 to 1, height, width in metres, lean]. */
const ROCKS = [
  [-0.92, 0.42, 0.42, 0.5], [-0.66, 0.7, 0.5, 0.34], [-0.4, 0.92, 0.52, 0.18], [0.38, 1, 0.56, -0.16], [0.64, 0.66, 0.46, -0.36], [0.94, 0.46, 0.44, -0.52],
] as const;
/** The height of the rocks in the first drawings. After them, the rocks stand still. */
const ROCK_RISE = [0.45, 0.85, 1] as const;
/** The size of a rock, a stone or a pillar of slime: it is small in its last drawing, and before it, it stands still (rule L17). */
const endSize = ({ d, count }: Pick<Moment, 'd' | 'count'>): number => (d < count - 1 ? 1 : 0.3);

/** Rocks burst up behind the body on both sides, and the floor breaks under it. The middle stays free. */
function crashDrawing({ tones, w, h }: CrashFx, { d, count, t }: Moment): FxPart[] {
  const s = endSize({ d, count });
  const high = (ROCK_RISE[d] ?? 1) * s;
  const rocks = ROCKS.flatMap(([along, tall, wide, turn]) =>
    bands(STONE, tones, { plane: 'behind', x: (along * w) / 2, turn, scaleX: wide * s, scaleY: tall * 0.8 * h * high }, [0.72, 0.36]));
  const chips = Array.from({ length: 4 }, (_, i) => {
    const side = i % 2 === 0 ? 1 : -1;
    const x = side * w * (0.2 + 0.05 * i) * (0.6 + 0.5 * ease(t));
    return bands(CHIP, tones, { x, y: h * (0.3 + 0.08 * i) * (1.6 * t + 0.3) * (1.5 - t), turn: i + 4 * t, ...square(0.07 * (1 - 0.8 * t)) });
  }).flat();
  return [...bands(SPLAT, tones, { plane: 'floor', ...square(0.5 * w * s) }, [0.8, 0.4]), ...rocks, ...chips];
}

/**
 * The stones of each side of the shock. Lengths are in metres: the first stone, the space between two stones, the width of a stone, and
 * the way of the front in one drawing. The last stone has `low` of the height of the first one.
 */
const SHOCK_STONES = { from: 0.8, gap: 0.5, wide: 0.36, step: 0.9, low: 0.45 } as const;

/**
 * A row of stones on each side comes up from near to far, up to the ends of the hit box. A stone stays where it came up, so each place
 * changes one time and not with each stone (rule L17).
 */
function shockDrawing({ tones, w, h }: CrashFx, { d, count }: Moment): FxPart[] {
  const { from, gap, wide, step, low } = SHOCK_STONES;
  const s = endSize({ d, count });
  const end = w / 2 - wide / 2;
  const all = Math.max(1, Math.floor((end - from) / gap) + 1);
  const front = from + step * (d + 1);
  return [1, -1].flatMap((side) => Array.from({ length: all }, (_, i) => {
    const x = end - gap * (all - 1 - i);
    const tall = 1 - (1 - low) * (i / Math.max(1, all - 1));
    return x > front ? [] : bands(STONE, tones, { plane: 'near', x: side * x, turn: -side * 0.2, scaleX: wide * s, scaleY: tall * h * s });
  }).flat());
}

/** `turn` is the way of a moth round the target in one drawing, in radians. A fast flock gives a flicker (rule L17). */
const FLOCK = { count: 14, wide: 0.78, low: 0.16, high: 1.5, size: 0.14, turn: 0.016, gather: 4 } as const;

/** The moths come from all sides, turn round the target, and fly away at the end. Half of the way they are behind the body. */
function flockDrawing({ tones }: FlockFx, { d, count }: Moment): FxPart[] {
  const { count: all, wide, low, high, size, turn, gather } = FLOCK;
  const come = clamp((d + 1) / gather);
  const last = FLOCK_END_TICKS / DRAWING_TICKS;
  const gone = clamp((d - (count - 1 - last)) / last);
  const far = wide * (1 + 0.9 * (1 - come) + 1.6 * gone);
  return Array.from({ length: all }, (_, i) => {
    const a = i * 2.4 + d * turn;
    const y = low + ((high - low) * ((i * 7) % all)) / (all - 1) + 0.05 * Math.sin(d * 0.35 + i) + 0.5 * gone;
    const s = size * (0.8 + 0.1 * (i % 5)) * (0.5 + 0.5 * come) * (1 - 0.8 * gone);
    return bands(pick(MOTHS, (d >> 3) + i), tones, { plane: Math.sin(a) > 0 ? 'behind' : 'over', x: far * Math.cos(a), y, turn: 0.4 * Math.cos(a), ...square(s) }, [0.6, 0.2]);
  }).flat();
}

/**
 * The radius of the ring of a freeze at its start and at its end, in metres. The rays of the hyper are behind it (`hyper-back.ts`).
 * So it stays outside their disc and moves only a little. A longer way gives a flicker above the limit of rule L17. `closes` is the part
 * of its way that the ring makes. A ring that gets thin uncovers the rays, and the dark lines after the freeze then change them again.
 * So the ring goes away with the rays (proposal, not confirmed by Bruno).
 */
const FREEZE_RING = { from: 0.95, to: 0.85, closes: 0.1 } as const;

/** A ring with spikes that closes on the fighter at the start of a hyper. */
function freezeDrawing(now: Moment): FxPart[] {
  // It closes fast at first. A late change comes too near to the end of a short hyper (rule L17).
  const t = ease(FREEZE_RING.closes * now.t);
  const tones = STYLE_TONES.power;
  const r = FREEZE_RING.from + (FREEZE_RING.to - FREEZE_RING.from) * t;
  const spikes = Array.from({ length: 14 }, (_, i) => {
    const turn = (i / 14) * 2 * Math.PI;
    const [x, y] = polar(turn, r * 1.04);
    return bands(STREAK, tones, { x, y, turn, scaleX: (0.45 + 0.35 * (i % 2)) * (1 - 0.8 * t), scaleY: 0.17 * (1 - 0.7 * t) });
  }).flat();
  return [...hoop(tones, { rx: r, ry: r, thick: 0.2 * (1 - 0.88 * t), count: 28, fill: 1 }), ...spikes];
}

/** The larger freeze: the ring of each freeze at `size`, and a circle of long needles outside it that stands still. Lengths are in metres. */
const BIG_FREEZE = { size: 1.35, far: 1.75, needles: 18, long: 0.75 } as const;

function bigFreezeDrawing(now: Moment): FxPart[] {
  const { size, far, needles, long } = BIG_FREEZE;
  const ring = freezeDrawing(now).map((p) => ({ ...p, x: p.x * size, y: p.y * size, scaleX: p.scaleX * size, scaleY: p.scaleY * size }));
  // The needles stand still and go away with the freeze. Needles that get small uncover the rays, and the lines then change them again.
  const s = 1 - 0.15 * now.t;
  const outer = Array.from({ length: needles }, (_, i) => {
    const turn = ((i + 0.5) / needles) * 2 * Math.PI;
    const [x, y] = polar(turn, far + long);
    // The thick end is outside, so the needles point at the fighter.
    return bands(STREAK, STYLE_TONES.power, { x, y, turn: turn + Math.PI, scaleX: long * (0.7 + 0.3 * (i % 2)) * s, scaleY: 0.2 * s });
  }).flat();
  return [...ring, ...outer];
}

/** The arrows of a launch are over the pillar of light, and both are behind the bodies. */
const ARROW_LAYER = 8;

/** Three arrow heads that go up behind the body, one above the other. */
function launchDrawing({ t }: Moment): FxPart[] {
  const { light, strong } = STYLE_TONES.launch;
  return [0, 0.5, 1].flatMap((up) => {
    const place = { plane: 'behind', y: 0.3 + up + 0.8 * t, ...square(1.1 * shrink(t, 0.5)) } as const;
    return [
      part(CHEVRONS.strong, strong, ARROW_LAYER + LAYER.strong, place), part(CHEVRONS.light, light, ARROW_LAYER + LAYER.light, place),
      part(CHEVRONS.core, FX_WHITE, ARROW_LAYER + LAYER.core, place),
    ];
  });
}

/** A ring of dust that opens on the floor. */
function fallDrawing({ t }: Moment): FxPart[] {
  const r = 0.4 + 0.95 * ease(t);
  return hoop(DUST_TONES, { rx: r, ry: r, thick: 0.26 * shrink(t), count: 14, fill: shrink(t), plane: 'floor' });
}

// Proposal, not confirmed by Bruno: the arc of a plane change (the rules S12, S13 and S16 of the planes design).
/**
 * `bow` is how far the arc bends along the stage, and `thick` is its width at its front end, in metres. The camera is low, so the depth
 * of the floor is short in the picture. The bend and the width along the stage make the arc easy to see.
 * `inner` keeps the strong edge about one dot wide, because the floor is pale.
 * `drawings` has the part of the way that each drawing shows, from the old plane (0) to the new one (1), and the part of the width.
 */
const PLANE_ARC = {
  bow: 0.76, thick: 0.34, inner: [0.5, 0.2], pieces: 10,
  drawings: [[0, 0.55, 1], [0, 1, 1], [0.45, 1, 0.8], [0.86, 1, 0.45]],
} as const;

/** One flat arc on the floor. It opens from the old plane to the new one, and then its old end follows. The last drawing is small. */
function planeArcDrawing(way: number, { t }: Moment): FxPart[] {
  const { bow, thick, inner, pieces, drawings } = PLANE_ARC;
  const [from, to, wide] = pick(drawings, Math.round(t * (drawings.length - 1)));
  const at = (k: number): Spot => {
    const s = from + ((to - from) * k) / pieces;
    return [bow * Math.sin(s * Math.PI), way * s];
  };
  return Array.from({ length: pieces }, (_, i) =>
    piece(STYLE_TONES.air, at(i), at(i + 1), { thick: thick * wide * (0.35 + (0.65 * (i + 1)) / pieces), plane: 'floor' }, inner)).flat();
}

// Proposal, not confirmed by Bruno: the marks of a low hit and of an overhead, and the word of a guard that failed (the rules S24 to S31
// of the planes design). The place and the form carry the meaning, and the tone is the second sign.

/** A cold tone for a low hit, and a warm tone for an overhead. */
export const LEVEL_TONES: Readonly<Record<MarkLevel, Tones>> = {
  low: { light: 0x5ad8ff, strong: 0x2030b8 },
  over: { light: 0xffc23a, strong: 0xc8201a },
};
/** The two forms, 1 wide. The low one is an arrow head that points to +x. The other one is a full triangle that points down. */
const WEDGES: Readonly<Record<MarkLevel, Outline>> = {
  low: [[0.5, 0], [-0.5, 0.5], [-0.26, 0], [-0.5, -0.5]],
  over: [[-0.5, 0.4], [0.5, 0.4], [0, -0.6]],
};
/**
 * The sizes of a mark in metres. `deep` is the depth of the low mark on the floor. The camera is low, so a depth looks about 9 times
 * shorter than a height. The mark stays in the band of its plane, which is 1 m deep.
 */
const MARK = { wide: 0.5, high: 0.42, deep: 0.86 } as const;
/** The sizes of the light band and of the core. The two rows take turns, and the edge of the mark stands still. */
const MARK_BANDS: readonly Inner[] = [[0.7, 0.34], [0.78, 0.48]];
/** The sizes of the last drawings of a mark and of a word. Each drawing before them has the full size. */
const SIGN_END = [0.62, 0.3] as const;
const signSize = ({ d, count }: Moment): number => SIGN_END[d - (count - SIGN_END.length)] ?? 1;

/** One wedge. On the floor it has a depth, and beside a word it stands. */
function wedge(level: MarkLevel, now: Moment, plane: FxPlane, x = 0): FxPart[] {
  const size = signSize(now);
  const high = plane === 'floor' ? MARK.deep : MARK.high;
  return bands(WEDGES[level], LEVEL_TONES[level], { plane, x: x * size, scaleX: MARK.wide * size, scaleY: high * size }, pick(MARK_BANDS, now.d));
}

/** The mark of a move with a low hit or an overhead. `age` counts the frames of the move from 0, and the mark ends at `life`. */
export function levelMarkParts(level: MarkLevel, dir: -1 | 1, age: number, life: number): readonly FxPart[] {
  if (age < 0 || age >= life) return [];
  const parts = wedge(level, momentOf(age, life), level === 'low' ? 'floor' : 'over');
  return dir === -1 ? parts.map(mirror) : parts;
}

export const LEVEL_WORDS: Readonly<Record<MarkLevel, string>> = { low: 'LOW', over: 'OVERHEAD' };
type Stroke = readonly [x0: number, y0: number, x1: number, y1: number];
/** The strokes of the letters of the two words. A letter is 4 wide and 6 high. Our own drawing. */
const LETTERS: Readonly<Record<string, readonly Stroke[]>> = {
  L: [[0, 6, 0, 0], [0, 0, 4, 0]],
  O: [[0, 0, 0, 6], [4, 0, 4, 6], [0, 6, 4, 6], [0, 0, 4, 0]],
  W: [[0, 6, 1, 0], [1, 0, 2, 4], [2, 4, 3, 0], [3, 0, 4, 6]],
  V: [[0, 6, 2, 0], [2, 0, 4, 6]],
  E: [[0, 0, 0, 6], [0, 6, 4, 6], [0, 3, 3, 3], [0, 0, 4, 0]],
  R: [[0, 0, 0, 6], [0, 6, 4, 6], [4, 6, 4, 3], [0, 3, 4, 3], [1.6, 3, 4, 0]],
  H: [[0, 0, 0, 6], [4, 0, 4, 6], [0, 3, 4, 3]],
  A: [[0, 0, 2, 6], [2, 6, 4, 0], [0.8, 2, 3.2, 2]],
  D: [[0, 0, 0, 6], [0, 6, 2.8, 6], [2.8, 6, 4, 4.6], [4, 4.6, 4, 1.4], [4, 1.4, 2.8, 0], [2.8, 0, 0, 0]],
};
/**
 * `unit` is one step of the letters in metres, and `gap` is the space between the mark and the word in metres. In units, `step` is the
 * way to the next letter, `stroke` is the width of a line, and `edge` is the strong edge round it.
 */
const WORD = { unit: 0.036, gap: 0.16, letter: 4, step: 6.4, stroke: 1.3, edge: 0.8 } as const;
/** A square, 1 wide and 1 high. */
const BAR: Outline = [[-0.5, -0.5], [0.5, -0.5], [0.5, 0.5], [-0.5, 0.5]];

/** The mark, and at its right side the white word with a strong edge. The word is never a mirror picture. */
function guardFailedDrawing(level: MarkLevel, now: Moment): FxPart[] {
  const { unit, gap, letter: letterWide, step, stroke, edge } = WORD;
  const letters = [...LEVEL_WORDS[level]];
  const size = signSize(now);
  const wide = ((letters.length - 1) * step + letterWide) * unit;
  const left = (MARK.wide + gap - wide) / 2;
  const bars = letters.flatMap((letter, i) => (LETTERS[letter] ?? []).flatMap(([x0, y0, x1, y1]) => {
    const bar = (color: number, layer: number, thick: number): FxPart => part(BAR, color, layer, {
      x: (left + (i * step + (x0 + x1) / 2) * unit) * size, y: ((y0 + y1) / 2 - 3) * unit * size, turn: Math.atan2(y1 - y0, x1 - x0),
      scaleX: (Math.hypot(x1 - x0, y1 - y0) + thick) * unit * size, scaleY: thick * unit * size,
    });
    return [bar(LEVEL_TONES[level].strong, LAYER.strong, stroke + 2 * edge), bar(FX_WHITE, LAYER.core, stroke)];
  }));
  return [...wedge(level, now, 'over', -(wide + gap) / 2), ...bars];
}

// Proposal, not confirmed by Bruno: the drops and the lump of a body that gets to another step of its mass.

/** The ring starts at the edge of the body, and `out` is its way as a part of the size of the body. The other lengths are in metres. */
const DROPS = { count: 11, out: 0.32, fall: 0.22, size: 0.08, ofWidth: 0.03, low: -0.35 } as const;

/** A ring of drops flies off a body that gets larger. No drop is under the body, because the floor is there. */
function grownDrawing({ tones, w, h }: MassFx, { t }: Moment): FxPart[] {
  const { count, out, fall, size, ofWidth, low } = DROPS;
  const far = 1 + out * ease(t);
  return Array.from({ length: count }, (_, i) => {
    const [x, y] = polar(low + (i / (count - 1)) * (Math.PI - 2 * low), 0.5 * far);
    const r = (size + ofWidth * w) * (i % 2 === 0 ? 1 : 0.7) * shrink(t);
    return bands(pick(LUMPS, i), tones, { x: x * w, y: Math.max(r, h / 2 + y * h - fall * t * t), ...square(r) });
  }).flat();
}

/** The radius, the two places along the stage and the first height are parts of the size of the body. `air` is the part of the life in the air. */
const LUMP_FALL = { radius: 0.19, from: -0.4, to: -0.78, high: 0.8, air: 0.5 } as const;

/** One lump falls off the back of a body that looks to the right. On the floor it gets flat, and then it goes away. */
function shedDrawing({ tones, w, h }: MassFx, { t }: Moment): FxPart[] {
  const { radius, from, to, high, air } = LUMP_FALL;
  const way = clamp(t / air);
  const flat = clamp((t - air) / 0.2);
  const r = radius * w * shrink(t, 0.7);
  const scaleY = r * (1 - 0.5 * flat);
  return bands(pick(LUMPS, 0), tones, {
    x: w * (from + (to - from) * way), y: scaleY + high * h * (1 - way * way), scaleX: r * (1 + 0.5 * flat), scaleY,
  });
}

// Proposal, not confirmed by Bruno: the flash of a shot with no object, and the start of a form.

/**
 * A tongue of fire from x 0 to 1: a wide root with spurs that lean to the front, and one long tip. The tip is at x 1 exactly, because the
 * flash shows the range of the shot. It stays wide until its end: a needle gets thinner than one dot of the picture before the far edge.
 */
const TONGUE: Outline = [
  [0, 0.1], [0.03, 0.34], [0.12, 0.5], [0.1, 0.36], [0.24, 0.42], [0.21, 0.3], [0.42, 0.29], [0.38, 0.24], [0.72, 0.2], [0.98, 0.07], [1, 0],
  [0.98, -0.07], [0.68, -0.21], [0.34, -0.23], [0.37, -0.31], [0.18, -0.31], [0.2, -0.44], [0.08, -0.38], [0.09, -0.5], [0.02, -0.3], [0, -0.1],
];
/**
 * `widths` has the width of the tongue in each drawing, and `stars` has the size of the burst at the root. The tongue gets thin, but it
 * never gets short: each drawing shows the full range. `most` is the largest width of one tongue in metres, and `twin` is that of each
 * tongue of two pistols. `star` is the radius of the burst as a part of that width. `calm` is the largest width in a hyper: its shots cross
 * the same points many times in one second. Only thin tongues, with no smoke after them, stay below the limit of rule L17 in a long combo.
 */
const FLASH = { widths: [1, 0.45, 0.1], stars: [1, 0.5, 0.2], most: 0.17, twin: 0.24, calm: 0.08, star: 0.62 } as const;

/**
 * The flash of a shot with the large flashes off: a line from x 0 to 1 with a short point. It keeps its width almost to its end, so the
 * far edge of the box is clear. It has no white and no burst, and all its drawings are the same. `QUIET_WIDE` is its width in metres. The
 * width of a shot in a hyper is `calm`, because its flash is thin with the large flashes too.
 */
const QUIET_LINE: Outline = [[0, 0.5], [0.98, 0.5], [1, 0], [0.98, -0.5], [0, -0.5]];
const QUIET_WIDE = { most: 0.04, calm: 0.025 } as const;

/** Turns a part round the place of its effect. */
const turnedBy = (a: number) => (p: FxPart): FxPart => ({
  ...p, x: p.x * Math.cos(a) - p.y * Math.sin(a), y: p.x * Math.sin(a) + p.y * Math.cos(a), turn: p.turn + a,
});
const WAY_TURN: Readonly<Record<FlashWay, number>> = { along: 0, up: Math.PI / 2, down: -Math.PI / 2 };

/** The flash of a shot to the right, up or down. */
function shotFlashDrawing({ way, length, wide, twin, calm, quiet = false, tones }: ShotFlashFx, { d }: Moment): FxPart[] {
  /** The middle of each tongue, across the way of the shot. */
  const rows = twin ? [wide / 4, -wide / 4] : [0];
  if (quiet) {
    const line = calm ? QUIET_WIDE.calm : QUIET_WIDE.most;
    return rows.flatMap((y) => [
      part(QUIET_LINE, tones.strong, LAYER.strong, { y, scaleX: length, scaleY: line }),
      part(QUIET_LINE, tones.light, LAYER.light, { y, scaleX: length * 0.9, scaleY: line / 2 }),
    ]).map(turnedBy(WAY_TURN[way]));
  }
  const thick = Math.min(twin ? wide / 2 : wide, calm ? FLASH.calm : twin ? FLASH.twin : FLASH.most);
  const [size, starSize] = [FLASH.widths[d] ?? 0, FLASH.stars[d] ?? 0];
  // The rim is the longest band of a shape that has one.
  const rim = tones.rim === undefined ? 1 : RIM;
  const tongues = size === 0 ? [] : rows.flatMap((y) =>
    bands(TONGUE, tones, { y, scaleX: length / rim, scaleY: thick * size }, [0.62, 0.3], [0.9, 0.78]));
  const outline = pick(BURSTS.light, 2);
  const radius = Math.min(FLASH.star * thick * (twin ? 1.5 : 1), length / 3) * starSize;
  // The rearmost ray of the burst touches the near edge, so the body of the attacker stays free.
  const back = Math.max(...outline.map(([x]) => -x)) * rim;
  const star = radius === 0 ? [] : bands(outline, tones, { x: back * radius, ...square(radius) }).map((p) => ({ ...p, layer: p.layer + LAYER.top }));
  return [...tongues, ...star].map(turnedBy(WAY_TURN[way]));
}

// Proposal, not confirmed by Bruno: the ring of lamps, its burst, and the doors of a shot from the feet.

/**
 * Lengths are in metres and angles in radians. `flat` is the height of the ring as a part of its width, because the camera is low.
 * The ring turns by `turn` in one tick, and by `faster` more after each hit. Each lamp pulls a line of light, as long as its way in `trail`
 * ticks. `opens` has the size of the ring in its first drawings. In its last drawing, the ring closes to `closes`.
 * The lamps are small and the ring is slow because of rule L17: each hit shakes the picture, and then each edge of a lamp is a change.
 */
const LAMPS = { count: 6, size: 0.066, flat: 0.26, turn: 0.02, faster: 0.01, trail: 5, thick: 0.026, opens: [0.35, 0.7, 0.9], closes: 0.3 } as const;

/** Six lamps go round the body. The far half of the ring is behind the body. */
function lampsDrawing({ tones, r, hits }: LampsFx, { d, count }: Moment): FxPart[] {
  const { count: all, size, flat, turn, faster, trail, thick, opens, closes } = LAMPS;
  const open = d === count - 1 ? closes : opens[d] ?? 1;
  const tick = d * DRAWING_TICKS;
  const over = hits.filter((at) => tick >= at);
  const now = turn * tick + over.reduce((sum, at) => sum + faster * (tick - at), 0);
  const long = trail * (turn + faster * over.length);
  const at = (a: number): Spot => [Math.cos(a) * r * open, Math.sin(a) * r * flat * open];
  return Array.from({ length: all }, (_, i) => {
    const a = now + (i / all) * 2 * Math.PI;
    const isFar = Math.sin(a) > 0;
    const plane = isFar ? 'behind' : 'near';
    const [x, y] = at(a);
    const line = [1, 0.7].flatMap((wide, k) => piece(tones, at(a - (long * (k + 1)) / 2), at(a - (long * k) / 2), { thick: thick * open * wide, plane }));
    const lamp = bands(HEX, tones, { x, y, plane, ...square(size * open * (isFar ? 0.85 : 1.1)) }, [0.74, 0.44]);
    return [...line, ...lamp.map((p) => ({ ...p, layer: p.layer + LAYER.top }))];
  }).flat();
}

/** For each drawing: the size of the burst, and how far the lamps are on their way to the edge of the box. `radius` is a part of its width. */
const LAMPS_OUT = { sizes: [1, 0.8, 0.55, 0.35, 0.2], way: [0.45, 0.7, 0.85, 0.94, 1], radius: 0.12 } as const;

/** The lamps fly to the edge of the hit box and go out, and a burst is behind the body. */
function lampsOutDrawing({ tones, w, h }: LampsOutFx, { d }: Moment): FxPart[] {
  const s = LAMPS_OUT.sizes[d] ?? 0;
  const way = (LAMPS_OUT.way[d] ?? 1) / 2;
  const lamps = Array.from({ length: LAMPS.count }, (_, i) => {
    const [x, y] = polar(((i + 0.5) / LAMPS.count) * 2 * Math.PI, way);
    // The thick end is outside, and the thin end points back to the body.
    const turn = Math.atan2(y * h, x * w) + Math.PI;
    return bands(STREAK, tones, { x: x * w, y: y * h, plane: 'behind', turn, scaleX: 0.3 * s, scaleY: 0.11 * s });
  }).flat();
  return [
    ...bands(pick(BURSTS.special, 3), tones, { plane: 'behind', ...square(LAMPS_OUT.radius * w * s) }),
    ...lamps.map((p) => ({ ...p, layer: p.layer + LAYER.top })),
  ];
}

/**
 * The two doors. `x` and `y` are the way from the start place of the shot to each hinge, and `long` and `wide` are the size of a door, in
 * metres. `angles` has how far a door is open in each of the first drawings. With 0, the two doors meet in the middle. The last angle stays.
 */
const DOORS = { x: 0.2, y: 0.1, long: 0.2, wide: 0.12, angles: [0.3, 1.1, 2, 2.3] } as const;

/** Two doors swing down and out, one on each side of the shot. */
function shuttersDrawing(tones: Tones, now: Moment): FxPart[] {
  const { x, y, long, wide, angles } = DOORS;
  const size = signSize(now);
  const turn = Math.PI + (angles[now.d] ?? angles[3]);
  const door = bands(DOOR, tones, { x, y, turn, plane: 'near', scaleX: long * size, scaleY: wide * size }, pick(MARK_BANDS, now.d), [0.86, 0.62]);
  return [...door, ...door.map(mirror)];
}

/** A short glint with four points, on one weapon. */
const glintDrawing = ({ d, t }: Moment): FxPart[] => bands(GLINT, STYLE_TONES.power, { turn: 0.2 * d, ...square(0.13 * shrink(t, 0.3)) });

function styleDrawing(fx: StyleFx, now: Moment): FxPart[] {
  const { t } = now;
  switch (fx.kind) {
    case 'armor': return armorDrawing(fx.armorLeft, now);
    // The pool of the start stays open at its end, because `warp_out` closes it from there.
    case 'warp_sink': return poolDrawing(0.35 + 0.65 * t, 4, fx.inAir, now, 1 - 0.4 * t);
    case 'warp_out': return poolDrawing(shrink(t, 0), 6, fx.inAir, now);
    // The pose is out of the floor at 0.4 of its recovery. Then the pool closes.
    case 'warp_in': return poolDrawing(shrink(t, 0.45), 6, fx.inAir, now);
    case 'air_dash': return airDashDrawing(now);
    case 'air_dash_ended': return airStopDrawing(now);
    case 'buff_started': return buffStartDrawing(fx.buff, now);
    case 'buff_ended': return buffEndDrawing(fx.buff, now);
    case 'drained': return drainDrawing(fx, now);
    case 'shot_spark': return shotSparkDrawing(fx.look, now);
    case 'projectile_ended': return shotEndDrawing(fx.look, now);
    case 'strike': return strikeDrawing(fx, now);
    case 'launched': return launchDrawing(now);
    case 'knocked_down': return fallDrawing(now);
    case 'beam_started': return beamStartDrawing(fx, now);
    case 'freeze_started': return fx.big ? bigFreezeDrawing(now) : freezeDrawing(now);
    case 'crash':
    case 'shock': return fx.kind === 'crash' ? crashDrawing(fx, now) : shockDrawing(fx, now);
    case 'flock': return flockDrawing(fx, now);
    case 'grown': return grownDrawing(fx, now);
    case 'shed': return shedDrawing(fx, now);
    case 'plane_arc': return planeArcDrawing(fx.way, now);
    case 'guard_failed': return guardFailedDrawing(fx.level, now);
    case 'shot_fired': return shotFlashDrawing(fx, now);
    case 'form_started': return glintDrawing(now);
    case 'lamps': return lampsDrawing(fx, now);
    case 'lamps_out': return lampsOutDrawing(fx, now);
    case 'shutters': return shuttersDrawing(fx.tones, now);
  }
}

/** The parts of each other effect at an age in ticks, for a size of 1. `life` is its life in ticks. After it, there are none. */
export function styleParts(fx: StyleFx, age: number, life = STYLE_TICKS[fx.kind]): readonly FxPart[] {
  if (age < 0 || age >= life) return [];
  const parts = styleDrawing(fx, momentOf(age, life));
  return 'dir' in fx && fx.dir === -1 ? parts.map(mirror) : parts;
}

// --- the shots and the fire of a flight -------------------------------------------------------------------------

/** The stones of a wave: [along the path, height, width, lean]. The highest one is near the front. */
const STONES = [[-0.62, 0.4, 0.2, 0.1], [-0.34, 0.66, 0.25, -0.08], [-0.05, 0.84, 0.28, -0.16], [0.24, 1, 0.32, -0.28], [0.52, 0.55, 0.22, -0.5]] as const;

/** A round spark that sinks along +x: three small arcs jump round it, and a bent trail is behind it. Proposal, not confirmed by Bruno. */
function sinkingParts({ tones, length, height }: ShotLook, d: number): FxPart[] {
  const arcs = [0, 1, 2].flatMap((i) => {
    const turn = i * 2.1 + d * 1.3;
    const [x, y] = polar(turn, 0.36 * height);
    return bands(pick(ZAPS, d + i), tones, { plane: 'near', x, y, turn, scaleX: 0.42 * length, scaleY: 0.3 * height });
  });
  const trail = bands(pick(ZAPS, d), tones, { plane: 'near', x: -0.3 * length, turn: Math.PI, scaleX: 1.3 * length, scaleY: 0.62 * height });
  const body = bands(SPLAT, tones, { plane: 'near', turn: d * 0.7, scaleX: length / 2, scaleY: height / 2 }, [0.76, 0.46]);
  return [...trail, ...arcs, ...body.map((p) => ({ ...p, layer: p.layer + LAYER.top }))];
}

/** The parts of a shot that goes to +x. `tick` is a count of ticks from 0, for example the life that is left. So a pause holds the picture. */
export function shotParts(look: ShotLook, tick: number): readonly FxPart[] {
  const { shape, sinks, tones, length, height } = look;
  const d = Math.floor(tick / DRAWING_TICKS);
  if (sinks) return sinkingParts(look, d);
  const flip = d % 2 === 0 ? 1 : -1;
  const body = { plane: 'near', scaleX: length, scaleY: height } as const;
  /** Two short lines of speed behind the shot. */
  const tail = (back: number, y: number, long: number): FxPart[] => [1, -1].flatMap((side) =>
    bands(STREAK, tones, { plane: 'near', x: -back, y: side * y, turn: Math.PI, scaleX: long * (1 + 0.25 * flip * side), scaleY: 0.1 }));
  switch (shape) {
    case 'ball': return bands(pick(FLARES, d), tones, body);
    case 'dart': return [...tail(length * 0.34, height * 0.75, length * 0.5), ...bands(NEEDLE, tones, body, [0.62, 0.3], [0.84, 0.62])];
    case 'bolt': return [
      ...tail(length * 0.25, height * 0.18, length * 0.8),
      ...bands(pick(BURSTS.light, d % 2), tones, { ...body, scaleX: length / 2, scaleY: height / 2 }, [0.76, 0.46]),
    ];
    case 'wave': return [
      ...bands(NEEDLE, tones, { plane: 'floor', x: -length * 0.3, scaleX: length * 2, scaleY: 0.55 }),
      // The stones go up and down one after the other.
      ...STONES.flatMap(([x, h, w, lean], i) =>
        bands(STONE, tones, { plane: 'near', x: x * length, turn: lean, scaleX: w, scaleY: h * height * (0.8 + 0.2 * Math.sin(d * 1.6 + i * 1.9)) })),
    ];
  }
}

/** The flame under one foot in a flight. It points down from its place. The flicker comes from the tick. */
export function flameParts(tick: number, foot: number): readonly FxPart[] {
  const flicker = 0.85 + 0.15 * Math.sin(Math.floor(tick / DRAWING_TICKS) * 3.4 + foot * 2.1);
  return bands(FLAME, STYLE_TONES.flight, { plane: 'near', scaleX: 0.24 * (1.9 - flicker), scaleY: 0.48 * flicker }, [0.68, 0.38]);
}
