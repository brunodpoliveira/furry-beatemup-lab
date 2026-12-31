// The flat shapes of each beam, by the shape of its look. Proposal, not confirmed by Bruno.
// `ray` has three bands with teeth, a round start and a burst at its far end. The other shapes are in the second part.
// The rules are L14, L15 and L18 of the look study: no part is transparent, and the picture changes on each second tick.
// Pure: `beamParts` gives the parts, and `view.ts` draws them with the painter of `effects.ts`. Each shape is our own drawing.
// `anim/shot-looks.ts` has the tones of each beam move.

import type { BeamLook, BeamShape, Tones } from '../anim/shot-looks.ts';
import { bands as nested, CHIP, DRAWING_TICKS, FX_WHITE, LUMPS, STREAK, type FxPart, type Outline } from './fx-shapes.ts';

/** The place of a beam in metres. It goes to +x from (0, 0), the middle of the near side of its hit box. */
export interface BeamSize {
  readonly length: number;
  /** The height of the hit box. */
  readonly height: number;
  /** The place of the attacker along x. A box that goes round the attacker needs it. Default: 0. */
  readonly body?: number;
  /** The whole life of the beam in ticks. With none, the beam shows as one that started long ago. */
  readonly life?: number;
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

/** The parts of a ray. */
function rayParts(tones: Tones, { length, height }: BeamSize, ticksLeft: number): readonly FxPart[] {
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

// --- the other shapes -------------------------------------------------------------------------------------------

/** One moment of a beam. */
interface Moment {
  /** The drawings since the start, and the drawings that are left with this one. */
  readonly age: number;
  readonly left: number;
  /** The part of the size at the end: a beam ends thin, and it does not fade. */
  readonly thin: number;
}
function momentOf(ticksLeft: number, life: number): Moment {
  const left = Math.ceil(ticksLeft / DRAWING_TICKS);
  return { age: Math.max(0, Math.ceil(life / DRAWING_TICKS) - left), left, thin: LAST_HEIGHTS[Math.max(0, left - 1)] ?? 1 };
}
/** A beam with no known life is this old, in ticks. */
const LONG_AGO = 60;

/** Keeps one outline for each key, because the painter keeps one geometry for each outline object. */
function kept(key: string, make: () => Outline): Outline {
  const found = outlines.get(key) ?? make();
  outlines.set(key, found);
  return found;
}
/** Bands with an outline of their own for each width. `make` gives the outline for a part of the full width. */
function ownBands(make: (wide: number) => Outline, { core = FX_WHITE, light, strong, rim }: Tones, place: Partial<FxPart>, layer = 0): FxPart[] {
  const rows: readonly (readonly [number, number])[] = [...(rim === undefined ? [] : [[1.25, rim] as const]), [1, strong], [0.62, light], [0.28, core]];
  return rows.map(([wide, color], i) => (
    { outline: make(wide), color, layer: layer + i, x: 0, y: 0, z: 0, plane: 'near', turn: 0, scaleX: 1, scaleY: 1, ...place }));
}
const lumpAt = (i: number): Outline => LUMPS[i % LUMPS.length] ?? DISC;

/** The low places between two crests, as a part of the height. */
const CREST_LOW = 0.55;
/** The corners of one crest: [along the crest, height as a part of its highest point]. It leans over its front side. */
const CREST = [[0.4, 0.62], [0.68, 0.9], [0.86, 1], [1.04, 0.94], [1.1, 0.82], [0.93, 0.84], [0.88, 0.66]] as const;
/** The length of a crest in metres. */
const CREST_LONG = 0.85;

/** The crests of a wall of water from x 0 to 1 and y 0 to 1. */
function crests(count: number, flow: number): Outline {
  const own = Array.from({ length: count }, (_, i) => {
    const high = 0.82 + 0.18 * (TEETH[i % TEETH.length] ?? 1);
    return [[0, CREST_LOW] as const, ...CREST.map(([x, y]) => [x, y * high] as const)].map(([x, y]) => [(x + i + flow) / (count + 1), y] as const);
  }).flat();
  return [[0, 0], [0, CREST_LOW], ...own, [1, CREST_LOW], [1, 0]];
}

/** A low wall of water: it stands on the lower edge of the hit box. */
function waveParts(tones: Tones, { length, height }: BeamSize, { left, thin }: Moment): FxPart[] {
  const count = Math.max(1, Math.round(length / CREST_LONG) - 1);
  // The crests go one half of a crest in the life of the longest beam.
  const flow = 0.85 * Math.max(0, 1 - left / FLOW_DRAWINGS);
  const outline = kept(`wave ${count} ${flow.toFixed(4)}`, () => crests(count, flow));
  const drops = Array.from({ length: count }, (_, i) => nested(lumpAt(i), tones, {
    plane: 'near', x: ((i + 0.7) / (count + 1)) * length, y: height * (0.62 + 0.05 * Math.sin(left * 0.3 + i * 2)), scaleX: 0.07 * thin, scaleY: 0.07 * thin,
  })).flat();
  return [...nested(outline, tones, { plane: 'near', y: -height / 2, scaleX: length, scaleY: 1.1 * height * thin }, [0.74, 0.4], [1, 1]), ...drops];
}

/** A line that bends more and more, from x 0 to 1. It is `thick` metres thick at its start and thin at its end. */
function whip(line: number, thick: number): Outline {
  const steps = 26;
  const at = (i: number, side: 1 | -1): readonly [number, number] => {
    const x = i / steps;
    const bend = 0.17 * Math.sqrt(x) * Math.sin(x * (9 + (line % 3) * 2) + line * 1.9);
    return [x, bend + (side * thick * (1 - 0.8 * x ** 2)) / 2];
  };
  const row = Array.from({ length: steps + 1 }, (_, i) => i);
  return [...row.map((i) => at(i, 1)), ...row.reverse().map((i) => at(i, -1))];
}
/** `thick` is in metres. `swing` is the turn of a line that is 3 m long, in radians. */
const WHIPS = { count: 6, thick: 0.1, swing: 0.006 } as const;

/** Six lines that whip from the start of the beam. Each one swings as a whole, slowly (rule L17). */
function stormParts(tones: Tones, { length, height }: BeamSize, { left, thin }: Moment): FxPart[] {
  const { count, thick, swing } = WHIPS;
  return Array.from({ length: count }, (_, i) => {
    const place = i / (count - 1) - 0.5;
    const turn = (place * 0.5 * height) / Math.max(1, length) + (swing / Math.max(1, length / 3)) * Math.sin(left * 0.08 + i * 2.1);
    return ownBands((wide) => kept(`whip ${i} ${wide}`, () => whip(i, thick * wide)), tones, {
      // A line that turns must not go behind the start, so it starts a little before it.
      x: 0.02, y: place * height * 0.5, turn, scaleX: length * (0.88 + 0.02 * i), scaleY: thin,
    }, i * 4);
  }).flat();
}

/** A cone of smoke from x 0 to 1: thin at its start, with round bumps on its edge and at its wide end. */
const CONE: Outline = (() => {
  const steps = 30;
  const edge = Array.from({ length: steps + 1 }, (_, i): readonly [number, number] => {
    const x = (i / steps) * 0.88;
    return [x, 0.1 + 0.33 * x ** 0.8 + 0.07 * x * Math.abs(Math.sin((i / 6) * Math.PI))];
  });
  const end = Array.from({ length: 23 }, (_, i): readonly [number, number] => {
    const a = Math.PI / 2 - ((i + 0.5) / 23) * Math.PI;
    const far = 1 + 0.12 * Math.abs(Math.sin(a * 3.5));
    return [0.88 + 0.107 * Math.cos(a) * far, 0.4 * Math.sin(a) * far];
  });
  return [...edge, ...end, ...edge.map(([x, y]) => [x, -y] as const).reverse()];
})();

/** A breath of ash that opens to its far end, with sparks in it. The bodies stand before it, so each pose stays visible. */
function breathParts(tones: Tones, { length, height }: BeamSize, { age, left, thin }: Moment): FxPart[] {
  // It opens by a small part only: each band that goes over a point is one more change just after the freeze (rule L17).
  const open = Math.min(1, 0.92 + 0.04 * age);
  const size = 1 - 0.004 * Math.min(40, left);
  const sparks = Array.from({ length: 9 }, (_, i) => {
    const way = ((i * 0.37) % 1) * 0.7 + 0.12 + 0.001 * Math.min(age, 30);
    return nested(CHIP, tones, {
      plane: 'behind', x: way * length * open, y: height * way * 1.25 * (((i * 5) % 9) / 8 - 0.5), turn: i + 0.01 * age, scaleX: 0.09 * thin, scaleY: 0.09 * thin,
    }).map((p) => ({ ...p, layer: p.layer + 4 }));
  }).flat();
  return [...nested(CONE, tones, { plane: 'behind', scaleX: length * open * size, scaleY: 1.32 * height * thin * size }, [0.74, 0.4], [0.94, 0.8]), ...sparks];
}

/** A flat line from x 0 to 1 with a sharp far end. */
const LINE: Outline = [[0, 0.5], [0.97, 0.5], [1, 0], [0.97, -0.5], [0, -0.5]];
/**
 * In metres: the thickness of the line and of a hairline, the length of a corner, the length of a dash, the way from one dash to the next,
 * and the way of a dash in one drawing.
 */
const SCAN = { line: 0.17, hair: 0.045, corner: 0.5, dash: 0.36, gap: 0.8, flow: 0.012 } as const;

/**
 * One thin flat line of dashes in the middle of the hit box. Hairlines show the corners of the box, so the target stays visible. A full
 * line that comes and goes three times in one hyper is above the limit of rule L17. The line does not get thin at its end, because the
 * next part of the scan starts at once.
 */
function scanParts(tones: Tones, { length, height }: BeamSize, { age }: Moment): FxPart[] {
  const { line, hair, corner, dash, gap, flow } = SCAN;
  const edge = Math.min(corner, length / 3);
  const hairs = [1, -1].flatMap((side) => [0, length - edge].map((x): FxPart => ({
    outline: LINE, color: tones.strong, layer: 0, x, y: (side * height) / 2, z: 0, plane: 'near', turn: 0, scaleX: edge, scaleY: hair,
  })));
  const dashes = Array.from({ length: Math.ceil(length / gap) }, (_, i) => {
    const x = i * gap + flow * (age % 20);
    return nested(LINE, tones, { plane: 'near', x, scaleX: Math.min(dash, length - x), scaleY: line }, [0.66, 0.3], [0.96, 0.9]);
  }).flat();
  return [...hairs, ...dashes.filter((p) => p.scaleX > 0)];
}

/** The two edges of a ring as one line: the outer edge with rays, a cut at the angle 0, and the inner edge back. `wide` is the width of the band. */
function openRing(wide: number): Outline {
  const steps = 72;
  const [middle, half] = [0.89, 0.11 * wide];
  const at = (i: number, r: number): readonly [number, number] => [Math.cos((i * 2 * Math.PI) / steps) * r, Math.sin((i * 2 * Math.PI) / steps) * r];
  const row = Array.from({ length: steps + 1 }, (_, i) => i);
  // Each fourth corner of the outer edge is a ray.
  return [
    ...row.map((i) => at(i, middle + half * (i % 4 === 2 ? 1 : 0.55))),
    ...row.map((i) => at(i, middle - half * (i % 4 === 0 ? 0.8 : 0.6))).reverse(),
  ];
}
/** The size of the ring in its first drawing. Then it grows by `step` in each drawing, up to 1. A faster ring gives a flicker (rule L17). */
const RING_OPENS = { from: 0.88, step: 0.003 } as const;

/**
 * A ring round the attacker that goes out to both sides. Its middle is open, and it is behind the bodies. It does not get thin at its end:
 * it is so large that its bands, one after the other, are a flash over the light lines behind it (rule L17).
 */
function ringParts(tones: Tones, { length, height, body = 0 }: BeamSize, { age }: Moment): FxPart[] {
  const size = Math.min(1, RING_OPENS.from + RING_OPENS.step * age);
  // The wall can cut the box at its far end, but the ring stays round. So its radius is the longer side.
  const radius = Math.max(body, length - body);
  return ownBands((wide) => kept(`ring ${wide}`, () => openRing(wide)), tones, {
    plane: 'behind', x: body, scaleX: radius * size, scaleY: 0.62 * height * size,
  });
}

/** Half of the angle of a bow. */
const BOW = 1.25;
/** A bow with thin ends. It is 2 high, and its back points to +x. */
function bow(wide: number): Outline {
  const steps = 14;
  const at = (i: number, side: 1 | -1): readonly [number, number] => {
    const a = ((2 * i) / steps - 1) * BOW;
    const r = 1 + side * 0.13 * wide * Math.cos(a * 1.2);
    return [(Math.cos(a) * r - 1) * 0.62, (Math.sin(a) * r) / Math.sin(BOW)];
  };
  const row = Array.from({ length: steps + 1 }, (_, i) => i);
  return [...row.map((i) => at(i, 1)), ...row.reverse().map((i) => at(i, -1))];
}
/**
 * `gap` is the space between two bows in metres. `small` and `large` are their heights at the start and at the far end, as parts of the
 * hit box. `drift` is the way of a bow in one drawing, as a part of that space. A faster bow gives a flicker (rule L17).
 */
const HOWL = { gap: 0.95, small: 0.3, large: 1.25, drift: 0.01 } as const;

/** Bows of sound that grow as they go, and thin lines of light that come back to the body. */
function howlParts(tones: Tones, { length, height }: BeamSize, { age, thin }: Moment): FxPart[] {
  const { gap, small, large, drift } = HOWL;
  const count = Math.max(1, Math.floor(length / gap));
  const bows = Array.from({ length: count }, (_, i) => {
    const way = (i + 0.45 + Math.min(0.5, drift * age)) / count;
    const high = (height / 2) * (small + (large - small) * way) * thin;
    return ownBands((wide) => kept(`bow ${wide}`, () => bow(wide)), tones, { x: way * length, scaleX: high, scaleY: high }, 4);
  }).flat();
  const long = Math.min(0.9, length * 0.3);
  const lines = [0.32, -0.12, -0.38, 0.08].flatMap((y, i) => nested(STREAK, tones, {
    // The thin end points at the body.
    plane: 'near', x: Math.max(long * 1.02, length * (0.45 + 0.13 * i) - 0.008 * age), y: y * height * 0.8, turn: Math.PI, scaleX: long * thin, scaleY: 0.08 * thin,
  }));
  return [...bows, ...lines];
}

/**
 * The giant flash of two barrels, from x 0 to 1: a wide body with spurs that lean to the front, and two long tips. The two tips are at the
 * far end of the beam.
 */
const BLAST: Outline = [
  [0, 0.14], [0.03, 0.36], [0.1, 0.48], [0.09, 0.4], [0.24, 0.5], [0.22, 0.41], [0.42, 0.48], [0.39, 0.38], [0.6, 0.43], [0.57, 0.33],
  [0.78, 0.35], [0.76, 0.26], [1, 0.17], [0.86, 0.08], [0.8, 0],
  [0.87, -0.09], [1, -0.18], [0.74, -0.27], [0.77, -0.36], [0.54, -0.34], [0.58, -0.44], [0.36, -0.39], [0.39, -0.49], [0.19, -0.41],
  [0.21, -0.5], [0.07, -0.4], [0.08, -0.47], [0.02, -0.34], [0, -0.14],
];
/** The height of the flash and the radius of its star as parts of the hit box. The star grows slowly, as the start of a ray does. */
const BLAST_SIZE = { tall: 1.24, star: 0.72 } as const;

/** One giant flash that stays. It keeps its length, so it shows the range. A flash that comes and goes is above the limit of rule L17. */
function blastParts(tones: Tones, { length, height }: BeamSize, { left, thin }: Moment): FxPart[] {
  const swell = Math.max(SWELL.small, 1 - SWELL.step * calmOf(height) ** 2 * Math.max(0, left - LAST_HEIGHTS.length - 1));
  // A short beam gets a smaller star.
  const star = Math.min(BLAST_SIZE.star * height, length / 2) * swell * thin;
  return [
    ...nested(BLAST, tones, { plane: 'near', scaleX: length, scaleY: BLAST_SIZE.tall * height * thin }, [0.74, 0.42], [0.95, 0.86]),
    ...nested(STAR, tones, { plane: 'near', x: star, scaleX: star, scaleY: star }, [0.7, 0.38]).map((p) => ({ ...p, layer: p.layer + 4 })),
  ];
}

/** A long cloud from (0, 0) to (-1, 0): high at its front, low at its end, with round bumps on its top. */
const DUST_LINE: Outline = (() => {
  const steps = 32;
  const top = Array.from({ length: steps + 1 }, (_, i): readonly [number, number] => {
    const x = i / steps;
    return [-x, (1 - 0.8 * x) * (0.86 + 0.14 * Math.abs(Math.sin(x * 4 * Math.PI))) * Math.min(1, 0.3 + 8 * x)];
  });
  return [[0, 0], ...top, [-1, 0]];
})();
/** The dust line behind a body that is the beam itself, in metres. */
const TRAIL = { from: 0.4, long: 1.15, high: 0.22 } as const;

/**
 * No beam. A line of dust on the floor behind the body, and some leaves that turn round it. The dust is one shape, so it passes a place
 * one time. The parts of a chain show it with no gap, so it does not get thin at the end of each part (rule L17).
 */
function trailParts(tones: Tones, { height, body = 0 }: BeamSize, { age }: Moment): FxPart[] {
  const dust = nested(DUST_LINE, tones, { plane: 'behind', x: body - TRAIL.from, y: -height / 2, scaleX: TRAIL.long, scaleY: TRAIL.high }, [0.7, 0.3], [0.94, 0.8]);
  const leaves = Array.from({ length: 3 }, (_, i) => {
    const a = (i * 2 * Math.PI) / 3 + 0.6 - 0.03 * age;
    return nested(CHIP, tones, { plane: 'near', x: body + 0.72 * Math.cos(a), y: 0.6 * Math.sin(a) + 0.1, turn: a * 2, scaleX: 0.08, scaleY: 0.05 });
  }).flat();
  return [...dust, ...leaves];
}

const SHAPES: Readonly<Record<BeamShape, (tones: Tones, size: BeamSize, now: Moment, ticksLeft: number) => readonly FxPart[]>> = {
  ray: (tones, size, _, ticksLeft) => rayParts(tones, size, ticksLeft),
  wave: waveParts, storm: stormParts, breath: breathParts, scan: scanParts, ring: ringParts, howl: howlParts, blast: blastParts, none: trailParts,
};

/**
 * True for a beam with a burst at its start. A beam that goes round the attacker has none. A breath and a howl have none: they start thin at
 * the head, and a burst hides that start. A scan has none too: it is a thin line, and the burst of its first part would come between two of
 * its lines (rule L17). A blast has a star of its own.
 */
export const hasBurst = ({ shape }: BeamLook): boolean => shape === 'ray' || shape === 'wave' || shape === 'storm';

/**
 * The parts of a beam. `ticksLeft` is the life that is left, so a pause holds the picture. No part goes behind x 0, where the attacker is.
 * Only a beam with no mouth has parts on both sides of the attacker.
 */
export function beamParts({ shape, tones }: BeamLook, size: BeamSize, ticksLeft: number): readonly FxPart[] {
  if (size.length <= 0) return [];
  return SHAPES[shape](tones, size, momentOf(ticksLeft, size.life ?? ticksLeft + LONG_AGO), ticksLeft);
}
