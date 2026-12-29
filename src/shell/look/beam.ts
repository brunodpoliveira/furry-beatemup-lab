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

/** The start: half of its width as a part of the hit box, and the size of each disc as a part of the first one. */
const START = { wide: 0.42, sizes: [1, 0.76, 0.48], small: 0.92 } as const;
/** The burst at the far end: its radius as a part of the hit box, and the size of each star as a part of the first one. */
const END = { radius: 1.15, sizes: [1, 0.7, 0.38], small: 0.86 } as const;
/** The height in the last drawing and in the one before it. A beam ends thin, and it does not fade. */
const LAST_HEIGHTS = [0.4, 0.75] as const;

/** The heights of the teeth. They go along the beam by one tooth for each drawing, so the edge flows away from the attacker. */
const TEETH = [1, 0.35, 0.8, 0.55] as const;

/** A band from x 0 to 1 and from y -0.5 to 0.5. Each tooth leans to +x. */
function toothBand(count: number, deep: number, phase: number): Outline {
  const edge = (shift: number): [number, number][] => Array.from({ length: count }, (_, i): [number, number][] => {
    const high = TEETH[(i + shift + TEETH.length * 2 - phase) % TEETH.length] ?? 1;
    return [[i / count, 0.5 - deep], [(i + 0.68) / count, 0.5 - deep * (1 - high)]];
  }).flat();
  const end = [[1, 0.5 - deep], [1, deep - 0.5]] as const;
  // The two edges have different teeth at one place.
  return [...edge(0), ...end, ...edge(2).map(([x, y]): [number, number] => [x, -y]).reverse()];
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
function bandOutline({ tooth, deep }: Band, length: number, phase: number): Outline {
  const count = Math.max(1, Math.round(length / tooth));
  const key = `${count} ${deep} ${phase}`;
  const found = outlines.get(key) ?? toothBand(count, deep, phase);
  outlines.set(key, found);
  return found;
}

/** The parts of a beam. `ticksLeft` is the life that is left, so a pause holds the picture. No part goes behind x 0, where the attacker is. */
export function beamParts({ tones }: BeamLook, { length, height }: BeamSize, ticksLeft: number): readonly FxPart[] {
  if (length <= 0) return [];
  const drawing = Math.ceil(ticksLeft / DRAWING_TICKS);
  const beat = drawing % 2 === 0;
  const high = height * (LAST_HEIGHTS[Math.max(0, drawing - 1)] ?? 1);
  const [edge, light, core] = BEAM_BANDS;
  const { core: coreTone = FX_WHITE, rim } = tones;
  const colors = [tones.strong, tones.light, coreTone];
  const part = (outline: Outline, color: number, layer: number, place: Partial<FxPart>): FxPart =>
    ({ outline, color, layer, x: 0, y: 0, z: 0, plane: 'near', turn: 0, scaleX: 1, scaleY: 1, ...place });

  // A beam that is shorter than its start gets a smaller start.
  const wide = Math.min(START.wide * high, length / 2);
  const rows: readonly (readonly [Band, number])[] = [
    ...(rim === undefined ? [[edge, tones.strong] as const] : [[edge, rim] as const, [STRONG_IN_RIM, tones.strong] as const]),
    [light, tones.light], [core, coreTone],
  ];
  // The life counts down, so the phase goes up with the time.
  const phase = (TEETH.length - (drawing % TEETH.length)) % TEETH.length;
  const bands = rows.map(([band, color], i) =>
    part(bandOutline(band, length - wide, phase), color, i, { x: wide, scaleX: length - wide, scaleY: band.tall * high }));
  /** Shapes of one center, one in the other. */
  const nest = (outline: Outline, sizes: readonly number[], layer: number, place: Partial<FxPart>, rx: number, ry: number): FxPart[] =>
    sizes.map((size, i) => part(outline, colors[i] ?? coreTone, layer + i, { ...place, scaleX: rx * size, scaleY: ry * size }));
  const swell = beat ? 1 : START.small;
  const burst = END.radius * high * (beat ? 1 : END.small);
  return [
    ...bands,
    ...nest(DISC, START.sizes, rows.length, { x: wide }, wide * swell, (edge.tall / 2) * high * swell),
    // The burst ends where the beam ends, so a wall does not cut it. It turns with each drawing. On a very short beam, it stays before the attacker.
    ...nest(STAR, END.sizes, rows.length + START.sizes.length, { x: Math.max(length - burst, burst), turn: (drawing % RAYS.length) * 0.4 }, burst, burst),
  ];
}
