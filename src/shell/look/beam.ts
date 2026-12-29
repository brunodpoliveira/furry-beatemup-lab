// A beam as three flat bands with teeth, a round start and a burst at its far end. Proposal, not confirmed by Bruno.
// The rules are L14, L15 and L18 of the look study: no part is transparent, and the picture changes on each second tick.
// Pure: `beamParts` gives the parts, and `view.ts` draws them with the painter of `effects.ts`. Each shape is our own drawing.
// `anim/shot-looks.ts` has the tones of each beam move.

import type { BeamLook } from '../anim/shot-looks.ts';
import { DRAWING_TICKS, FX_WHITE, type FxPart, type Outline } from './fx-shapes.ts';

/** The place of a beam in metres. It goes to +x from (0, 0), the middle of the near side of its hit box. */
export interface BeamSize {
  readonly length: number;
  /** The height of the hit box. */
  readonly height: number;
}

/** One band: its height as a part of the hit box, the length of a tooth in metres, and the depth of a tooth as a part of the band. */
interface Band {
  readonly tall: number;
  readonly tooth: number;
  readonly deep: number;
}

/** From the edge to the core. The first one is the tallest part of a beam (rule L18). */
export const BEAM_BANDS: readonly [strong: Band, light: Band, core: Band] = [
  { tall: 1.32, tooth: 0.3, deep: 0.16 },
  { tall: 0.98, tooth: 0.42, deep: 0.1 },
  { tall: 0.56, tooth: 0.6, deep: 0.07 },
];
/** With a rim tone, the rim takes the place of the edge band, and the strong band goes between it and the light one. */
const STRONG_IN_RIM: Band = { tall: 1.15, tooth: 0.36, deep: 0.12 };

/** A beam with a hit box of this height in metres, or a lower one, has its full motion. */
const LOW_BEAM = 0.5;
/**
 * The part of the motion that a beam keeps. The parts of a tall beam are a large part of the picture, so they move less (rule L17).
 * The teeth of a tall beam are not deeper in metres than the teeth of a low one.
 */
const calmOf = (height: number): number => Math.min(1, LOW_BEAM / height);

/** The start: half of its width as a part of the hit box, and the size of each disc as a part of the first one. */
const START = { wide: 0.42, sizes: [1, 0.76, 0.48] } as const;
/** The burst at the far end: its largest radius as a part of the hit box, and the size of each star as a part of the first one. */
const END = { radius: 1.15, sizes: [1, 0.7, 0.38] } as const;
/**
 * The start and the burst grow slowly while the beam lives, and they have their full size near its end. `small` is their least size as
 * a part of the full one, and `step` is the change for each drawing. They do not turn and they do not pulse: a ray that comes back to
 * a place makes it light and dark again (rule L17).
 */
const SWELL = { small: 0.7, step: 0.01 } as const;
/** The height in the last drawing and in the one before it. A beam ends thin, and it does not fade. */
const LAST_HEIGHTS = [0.4, 0.75] as const;

/** The heights of the teeth. */
const TEETH = [1, 0.35, 0.8, 0.55] as const;
/** The peak of a tooth is at this part of its length, so each tooth leans to +x. */
const PEAK = 0.68;
/**
 * The teeth go along the beam by one tooth in this many drawings, so the edge flows away from the attacker. With one tooth for each
 * drawing, each place at the edge changes between light and dark 30 times in one second (rule L17).
 */
const FLOW_DRAWINGS = 60;

/** The height of the edge at a place that counts in teeth, from 0 (between two teeth) to 1. */
function toothAt(place: number): number {
  const tooth = Math.floor(place);
  const high = TEETH[((tooth % TEETH.length) + TEETH.length) % TEETH.length] ?? 1;
  const at = place - tooth;
  return high * (at < PEAK ? at / PEAK : (1 - at) / (1 - PEAK));
}

/** A band from x 0 to 1 and from y -0.5 to 0.5. The teeth are `flow` teeth after their first place. */
function toothBand(count: number, deep: number, flow: number): Outline {
  const edge = (shift: number): [number, number][] => {
    // The first tooth starts before x 0 and the last one ends after x 1, so the band has no gap when the teeth move.
    const corners = Array.from({ length: count + 1 }, (_, i) => [i, i + PEAK]).flat().map((x) => x - 1 + (flow % 1));
    const own = corners.filter((x) => x > 1e-6 && x < count - 1e-6);
    return [0, ...own, count].map((x) => [x / count, 0.5 - deep * (1 - toothAt(x + shift - flow))]);
  };
  // The two edges have different teeth at one place.
  return [...edge(0), ...edge(2).map(([x, y]): [number, number] => [x, -y]).reverse()];
}

const DISC: Outline = Array.from({ length: 24 }, (_, i) => [Math.cos((i * Math.PI) / 12), Math.sin((i * Math.PI) / 12)] as const);
/** A star with rays of unequal length. No ray is longer than 1. */
const RAYS = [1, 0.66, 0.88, 0.58, 0.96, 0.72, 0.84, 0.6, 0.92, 0.7, 0.8] as const;
const STAR: Outline = RAYS.flatMap((far, i) => {
  const at = (k: number, r: number): [number, number] => {
    const a = (k * 2 * Math.PI) / RAYS.length;
    return [Math.cos(a) * r, Math.sin(a) * r];
  };
  return [at(i, far), at(i + 0.5, 0.44)];
});

/** The painter keeps one geometry for each outline object, so equal bands share one. */
const outlines = new Map<string, Outline>();
function bandOutline({ tooth, deep }: Band, length: number, height: number, step: number): Outline {
  const count = Math.max(1, Math.round(length / tooth));
  const depth = deep * calmOf(height);
  const key = `${count} ${depth.toFixed(4)} ${step}`;
  const found = outlines.get(key) ?? toothBand(count, depth, step / FLOW_DRAWINGS);
  outlines.set(key, found);
  return found;
}

/** The parts of a beam. `ticksLeft` is the life that is left, so a pause holds the picture. No part goes behind x 0, where the attacker is. */
export function beamParts({ tones }: BeamLook, { length, height }: BeamSize, ticksLeft: number): readonly FxPart[] {
  if (length <= 0) return [];
  const drawing = Math.ceil(ticksLeft / DRAWING_TICKS);
  // The drawing before the first thin one has the full size.
  const swell = Math.max(SWELL.small, 1 - SWELL.step * calmOf(height) ** 2 * Math.max(0, drawing - LAST_HEIGHTS.length - 1));
  const high = height * (LAST_HEIGHTS[Math.max(0, drawing - 1)] ?? 1);
  const [edge, light, core] = BEAM_BANDS;
  const { core: coreTone = FX_WHITE, rim } = tones;
  const colors = [tones.strong, tones.light, coreTone];
  const part = (outline: Outline, color: number, layer: number, place: Partial<FxPart>): FxPart =>
    ({ outline, color, layer, x: 0, y: 0, z: 0, plane: 'near', turn: 0, scaleX: 1, scaleY: 1, ...place });

  // A beam that is shorter than its start gets a smaller start.
  const wide = Math.min(START.wide * height, length / 2);
  const rows: readonly (readonly [Band, number])[] = [
    ...(rim === undefined ? [[edge, tones.strong] as const] : [[edge, rim] as const, [STRONG_IN_RIM, tones.strong] as const]),
    [light, tones.light], [core, coreTone],
  ];
  // The life counts down, so the step goes up with the time. After it, the teeth are at their first place again.
  const round = TEETH.length * FLOW_DRAWINGS;
  const step = (round - (drawing % round)) % round;
  const bands = rows.map(([band, color], i) =>
    part(bandOutline(band, length - wide, height, step), color, i, { x: wide, scaleX: length - wide, scaleY: band.tall * high }));
  /** Shapes of one center, one in the other. */
  const nest = (outline: Outline, sizes: readonly number[], layer: number, place: Partial<FxPart>, rx: number, ry: number): FxPart[] =>
    sizes.map((size, i) => part(outline, colors[i] ?? coreTone, layer + i, { ...place, scaleX: rx * size, scaleY: ry * size }));
  const burst = END.radius * high * swell;
  const full = END.radius * height;
  return [
    ...bands,
    ...nest(DISC, START.sizes, rows.length, { x: wide }, wide * swell, (edge.tall / 2) * high * swell),
    // At its full size, the burst ends where the beam ends, so a wall does not cut it. Its middle stays at one place, also when it gets
    // small at the end. On a very short beam, it stays before the attacker.
    ...nest(STAR, END.sizes, rows.length + START.sizes.length, { x: Math.max(length - full, full) }, burst, burst),
  ];
}
