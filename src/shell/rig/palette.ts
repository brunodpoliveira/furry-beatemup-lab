// The base colors of a model (task 0814): at most 8 colors that stand for its whole texture, and the second color set (the look rule L13).
// Pure: no three, no DOM, no random source. The same surface always gives the same colors.
// A palette is data, one table for each model. A later task can replace a `shown` color, and no color is in the shader text.
// Proposal, not confirmed by Bruno: each number of `PALETTE_RULE` and `COLOR_SETS`.

import { glslNumber, textureBase, toHsv, type Rgb } from './tones.ts';

/** A color, and how much of the surface has it. The unit of the weight has no meaning. */
export interface SurfaceColor {
  readonly color: Rgb;
  readonly weight: number;
}

/** One base color. */
export interface BaseColor {
  /** The color that finds the parts of the texture. It is a base color of `textureBase`. */
  readonly found: Rgb;
  /** The color that the parts show, before the tones. */
  readonly shown: Rgb;
}

/** From the largest part of the surface to the smallest one. */
export type Palette = readonly BaseColor[];

export const PALETTE_RULE = {
  /** The most base colors of one model. */
  most: 8,
  /**
   * The weight of the value in a distance, for a full hue and for a grey. The hue and the saturation have the weight 1.
   * So a soft shade stays with its color, and a grey still differs from a white.
   */
  value: 0.6,
  greyValue: 1.3,
  /** Below this value, a color loses its hue in a distance, because the hue of a near black is noise. */
  dark: 0.35,
  /** Two base colors have this distance or more. */
  apart: 0.32,
  /** A grey and a color can be nearer than `apart`, for example a white eye and a cream horn. They split if a color is free. */
  greyApart: 0.16,
  /** A smaller part of the surface gets no base color of its own. */
  least: 0.0006,
  /** How many times the base colors move to the middle of their parts, after each new one. */
  rounds: 3,
  /** A base color with less saturation shows with none. If not, the tones give a black body a colored shade. */
  grey: 0.12,
} as const;

export interface ColorSet {
  /** Each hue of the model turns by this angle, in degrees. */
  readonly turn: number;
  /** The main color of a grey model has no hue to turn. Below the saturation `below`, it takes this hue and this saturation. */
  readonly greyMain?: { readonly below: number; readonly hue: number; readonly sat: number };
}

/** The set 0 is the model as it is. */
export const COLOR_SETS: readonly ColorSet[] = [{ turn: 0 }, { turn: 187, greyMain: { below: 0.2, hue: 350, sat: 0.65 } }];

const SQRT3_2 = Math.sqrt(3) / 2;

/** The place of a color for a distance: its value, and its hue and saturation as a point of the color circle. */
export function paletteKey({ r, g, b }: Rgb): [value: number, x: number, y: number] {
  const v = Math.max(r, g, b);
  const strong = Math.max(v, PALETTE_RULE.dark);
  const { value, greyValue } = PALETTE_RULE;
  return [v * (greyValue + ((value - greyValue) * (v - Math.min(r, g, b))) / strong), (r - 0.5 * (g + b)) / strong, (SQRT3_2 * (g - b)) / strong];
}

/** Many colors as flat arrays, because the search reads them many times. */
interface Parts {
  readonly count: number;
  /** r, g, b of each part. */
  readonly colors: Float64Array;
  /** The three numbers of `paletteKey` of each part. */
  readonly keys: Float64Array;
  readonly weights: Float64Array;
}

/** One kind of array only: a read of many kinds is slow. */
const at = (list: Float64Array, i: number): number => list[i] ?? 0;

function partsOf(list: readonly SurfaceColor[]): Parts {
  const parts: Parts = { count: list.length, colors: new Float64Array(list.length * 3), keys: new Float64Array(list.length * 3), weights: new Float64Array(list.length) };
  list.forEach(({ color, weight }, i) => {
    parts.colors[i * 3] = color.r;
    parts.colors[i * 3 + 1] = color.g;
    parts.colors[i * 3 + 2] = color.b;
    parts.keys.set(paletteKey(color), i * 3);
    parts.weights[i] = weight;
  });
  return parts;
}

/** The square of the distance of two keys. */
function square(a: Float64Array, i: number, b: Float64Array, j: number): number {
  const x = at(a, i * 3) - at(b, j * 3);
  const y = at(a, i * 3 + 1) - at(b, j * 3 + 1);
  const z = at(a, i * 3 + 2) - at(b, j * 3 + 2);
  return x * x + y * y + z * z;
}

/** The nearest center of a part, and the square of its distance. The first one wins a draw, as in the shader. */
function nearest(parts: Parts, i: number, centers: Parts): { index: number; far: number } {
  let index = 0;
  let far = Infinity;
  for (let k = 0; k < centers.count; k++) {
    const d = square(parts.keys, i, centers.keys, k);
    if (d < far) {
      index = k;
      far = d;
    }
  }
  return { index, far };
}

/** A sum of colors with their weights: r, g, b and the weight, four numbers for each cell. */
function addTo(sums: Float64Array, cell: number, r: number, g: number, b: number, weight: number): void {
  sums[cell * 4] = at(sums, cell * 4) + r * weight;
  sums[cell * 4 + 1] = at(sums, cell * 4 + 1) + g * weight;
  sums[cell * 4 + 2] = at(sums, cell * 4 + 2) + b * weight;
  sums[cell * 4 + 3] = at(sums, cell * 4 + 3) + weight;
}

/** The mean color of each cell that has a weight. */
function means(sums: Float64Array): SurfaceColor[] {
  const out: SurfaceColor[] = [];
  for (let i = 0; i < sums.length; i += 4) {
    const weight = at(sums, i + 3);
    if (weight > 0) out.push({ color: { r: at(sums, i) / weight, g: at(sums, i + 1) / weight, b: at(sums, i + 2) / weight }, weight });
  }
  return out;
}

/** The number of cells on each side of the color cube, for the search. */
const SEARCH_CELLS = 10;

/** Puts near colors together: one mean color for each cell of the color cube. */
function gather(colors: readonly SurfaceColor[]): SurfaceColor[] {
  const sums = new Float64Array(SEARCH_CELLS ** 3 * 4);
  const cell = (c: number): number => Math.min(SEARCH_CELLS - 1, Math.floor(c * SEARCH_CELLS));
  for (const { color: { r, g, b }, weight } of colors) addTo(sums, (cell(r) * SEARCH_CELLS + cell(g)) * SEARCH_CELLS + cell(b), r, g, b, weight);
  return means(sums);
}

/** Moves each center to the mean color of the parts that are nearest to it. A center with no part goes away. */
function settle(start: readonly SurfaceColor[], parts: Parts): SurfaceColor[] {
  let centers = [...start];
  for (let round = 0; round < PALETTE_RULE.rounds; round++) {
    const from = partsOf(centers);
    const sums = new Float64Array(centers.length * 4);
    for (let i = 0; i < parts.count; i++) {
      addTo(sums, nearest(parts, i, from).index, at(parts.colors, i * 3), at(parts.colors, i * 3 + 1), at(parts.colors, i * 3 + 2), at(parts.weights, i));
    }
    centers = means(sums);
  }
  return centers;
}

/** The two nearest centers become one, while two of them are too near. */
function joinNear(start: readonly SurfaceColor[]): SurfaceColor[] {
  const centers = [...start];
  for (;;) {
    const { keys, count } = partsOf(centers);
    let best = { far: PALETTE_RULE.apart ** 2, a: -1, b: -1 };
    for (let a = 0; a < count; a++) {
      for (let b = a + 1; b < count; b++) {
        const far = square(keys, a, keys, b);
        if (far < best.far) best = { far, a, b };
      }
    }
    const [p, q] = [centers[best.a], centers[best.b]];
    if (!p || !q) return centers;
    const sum = new Float64Array(4);
    for (const { color, weight } of [p, q]) addTo(sum, 0, color.r, color.g, color.b, weight);
    centers.splice(best.b, 1);
    centers.splice(best.a, 1, ...means(sum));
  }
}

/** Some of the parts, as a list of their own. */
function some(parts: Parts, wanted: readonly number[]): Parts {
  return partsOf(wanted.map((i) => {
    const [r, g, b] = parts.colors.subarray(i * 3, i * 3 + 3);
    return { color: { r: r ?? 0, g: g ?? 0, b: b ?? 0 }, weight: at(parts.weights, i) };
  }));
}

/**
 * One center can be in the middle of two groups, for example a grey back and a cream belly, and then no part is far from it.
 * So each center tries to be two, from the largest one. The two stay if they are large enough, and far enough from each other center.
 */
function splitWide(centers: readonly SurfaceColor[], parts: Parts, least: number): SurfaceColor[] {
  const from = partsOf(centers);
  const members = centers.map((): number[] => []);
  for (let i = 0; i < parts.count; i++) members[nearest(parts, i, from).index]?.push(i);
  let out = [...centers];
  const order = [...centers.keys()].sort((a, b) => at(from.weights, b) - at(from.weights, a) || a - b);
  for (const k of order) {
    const center = centers[k];
    if (out.length >= PALETTE_RULE.most || !center) continue;
    const own = some(parts, members[k] ?? []);
    let best = { index: 0, score: 0 };
    for (let i = 0; i < own.count; i++) {
      const score = at(own.weights, i) * Math.sqrt(square(own.keys, i, from.keys, k));
      if (score > best.score) best = { index: i, score };
    }
    const seed = some(own, [best.index]);
    const halves = settle([center, { color: { r: at(seed.colors, 0), g: at(seed.colors, 1), b: at(seed.colors, 2) }, weight: 1 }], own);
    const next = out.flatMap((c) => (c === center ? halves : [c]));
    if (halves.length === 2 && halves.every(({ weight }) => weight >= least) && (joinNear(next).length === next.length || greyAndColor(halves))) out = next;
  }
  return out;
}

/** True for a grey and a color that are `greyApart` from each other. */
function greyAndColor(halves: readonly SurfaceColor[]): boolean {
  const greys = halves.filter(({ color }) => toHsv(color).s < PALETTE_RULE.grey).length;
  const { keys } = partsOf(halves);
  return greys === 1 && square(keys, 0, keys, 1) >= PALETTE_RULE.greyApart ** 2;
}

/** Only the largest far parts can be the next base color. It keeps the search short. */
const CANDIDATES = 24;

/** The part for the next base color: it has much of the surface near it, and it is far from the centers. Null: no large part is far. */
function nextColor(parts: Parts, centers: Parts, least: number): SurfaceColor | null {
  const apart = PALETTE_RULE.apart ** 2;
  const open: { readonly i: number; readonly far: number }[] = [];
  for (let i = 0; i < parts.count; i++) {
    const far = Math.min(4, nearest(parts, i, centers).far);
    if (far > apart) open.push({ i, far });
  }
  open.sort((a, b) => at(parts.weights, b.i) - at(parts.weights, a.i) || a.i - b.i);
  let best = { index: -1, score: 0 };
  for (const { i, far } of open.slice(0, CANDIDATES)) {
    let near = 0;
    for (let k = 0; k < open.length; k++) {
      const j = open[k]?.i ?? 0;
      if (square(parts.keys, i, parts.keys, j) < apart) near += at(parts.weights, j);
    }
    const score = near * Math.sqrt(far);
    if (near >= least && score > best.score) best = { index: i, score };
  }
  if (best.index < 0) return null;
  const [r, g, b] = [0, 1, 2].map((k) => at(parts.colors, best.index * 3 + k)) as [number, number, number];
  return { color: { r, g, b }, weight: 1 };
}

/**
 * The base colors of a surface, from the largest part to the smallest one. The colors of the surface are base colors too (`textureBase`).
 * Each new color stands for a large part that is far from the colors before it. So a small part with a strong hue gets a color of its own.
 */
export function findBaseColors(surface: readonly SurfaceColor[]): Rgb[] {
  const parts = partsOf(gather(surface));
  const least = parts.weights.reduce((sum, weight) => sum + weight, 0) * PALETTE_RULE.least;
  let centers: SurfaceColor[] = [];
  while (centers.length < PALETTE_RULE.most) {
    const next = nextColor(parts, partsOf(centers), least);
    if (!next) break;
    const count = centers.length;
    centers = settle([...centers, next], parts);
    if (centers.length <= count) break;
  }
  return splitWide(joinNear(centers), parts, least).sort((a, b) => b.weight - a.weight).map(({ color }) => color);
}

/** The palette of the colors of a texture, as the texture has them. Each base color shows as itself, and a near grey shows as grey. */
export function findPalette(texture: readonly SurfaceColor[]): Palette {
  return findBaseColors(texture.map(({ color, weight }) => ({ color: textureBase(color), weight }))).map((found) => {
    const { s, v } = toHsv(found);
    return { found, shown: s < PALETTE_RULE.grey ? { r: v, g: v, b: v } : found };
  });
}

/** The base color of a texture color after `textureBase`: the function `paletteBase` of the shader. */
export function paletteColor(palette: Palette, base: Rgb): Rgb {
  const [part, centers] = [[base], palette.map(({ found }) => found)].map((list) => partsOf(list.map((color) => ({ color, weight: 1 }))));
  return part && centers ? (palette[nearest(part, 0, centers).index]?.shown ?? base) : base;
}

/** A color from its hue in degrees, its saturation and its value. */
function hsvColor(hue: number, s: number, v: number): Rgb {
  const channel = (offset: number): number => {
    const x = hue / 360 + offset;
    return v * (1 - s * (1 - Math.min(1, Math.max(0, Math.abs((x - Math.floor(x)) * 6 - 3) - 1))));
  };
  return { r: channel(1), g: channel(2 / 3), b: channel(1 / 3) };
}

/** The palette in a color set. The parts of the texture stay the same, and each one shows another color. */
export function inColorSet(palette: Palette, set: number): Palette {
  const { turn, greyMain } = COLOR_SETS[set] ?? { turn: 0 };
  return palette.map(({ found, shown }, i) => {
    const { h, s, v } = toHsv(shown);
    if (i === 0 && greyMain && s < greyMain.below) return { found, shown: hsvColor(greyMain.hue, greyMain.sat, v) };
    return { found, shown: turn === 0 ? shown : hsvColor(h * 360 + turn, s, v) };
  });
}

/** A mesh with a texture, as numbers. */
export interface TexturedSurface {
  /** x, y, z of each vertex. */
  readonly points: ArrayLike<number>;
  /** u, v of each vertex. v goes down in the picture. */
  readonly uv: ArrayLike<number>;
  /** The three vertices of each triangle. */
  readonly triangles: ArrayLike<number>;
  /** r, g, b, a of each pixel, from 0 to 255, row by row from the top. */
  readonly pixels: ArrayLike<number>;
  readonly width: number;
  readonly height: number;
}

/** The number of cells on each side of the color cube, for a texture. Each cell has 16 of the 256 steps of a channel. */
const TEXTURE_CELLS = 16;

/** The pixel of a place in the texture, along one side. The texture repeats. */
const pixelAt = (x: number, size: number): number => Math.min(size - 1, Math.floor((x - Math.floor(x)) * size));

/**
 * The colors that the mesh shows, each with its area. The parts of the picture that no triangle uses do not count.
 * Each triangle counts at three places, one near each corner. A model has 10000 triangles and its first picture waits, so the loop makes no lists.
 */
export function surfaceColors({ points, uv, triangles, pixels, width, height }: TexturedSurface): SurfaceColor[] {
  const sums = new Float64Array(TEXTURE_CELLS ** 3 * 4);
  for (let t = 0; t + 2 < triangles.length; t += 3) {
    const a = triangles[t] ?? 0;
    const b = triangles[t + 1] ?? 0;
    const c = triangles[t + 2] ?? 0;
    const x = points[a * 3] ?? 0;
    const y = points[a * 3 + 1] ?? 0;
    const z = points[a * 3 + 2] ?? 0;
    const px = (points[b * 3] ?? 0) - x;
    const py = (points[b * 3 + 1] ?? 0) - y;
    const pz = (points[b * 3 + 2] ?? 0) - z;
    const qx = (points[c * 3] ?? 0) - x;
    const qy = (points[c * 3 + 1] ?? 0) - y;
    const qz = (points[c * 3 + 2] ?? 0) - z;
    const nx = py * qz - pz * qy;
    const ny = pz * qx - px * qz;
    const nz = px * qy - py * qx;
    const area = Math.sqrt(nx * nx + ny * ny + nz * nz);
    if (!(area > 0)) continue;
    // A channel of the picture goes to 255.
    const share = area / 255;
    const u = (uv[a * 2] ?? 0) + (uv[b * 2] ?? 0) + (uv[c * 2] ?? 0);
    const v = (uv[a * 2 + 1] ?? 0) + (uv[b * 2 + 1] ?? 0) + (uv[c * 2 + 1] ?? 0);
    for (let corner = 0; corner < 3; corner++) {
      // The weight of this corner is 2/3, and the weight of the other two is 1/6.
      const near = triangles[t + corner] ?? 0;
      const column = pixelAt(u / 6 + (uv[near * 2] ?? 0) / 2, width);
      const row = pixelAt(v / 6 + (uv[near * 2 + 1] ?? 0) / 2, height);
      const from = (row * width + column) * 4;
      const red = pixels[from] ?? 0;
      const green = pixels[from + 1] ?? 0;
      const blue = pixels[from + 2] ?? 0;
      const cell = (((red >> 4) * TEXTURE_CELLS + (green >> 4)) * TEXTURE_CELLS + (blue >> 4)) * 4;
      sums[cell] = (sums[cell] ?? 0) + red * share;
      sums[cell + 1] = (sums[cell + 1] ?? 0) + green * share;
      sums[cell + 2] = (sums[cell + 2] ?? 0) + blue * share;
      sums[cell + 3] = (sums[cell + 3] ?? 0) + area;
    }
  }
  return means(sums);
}

/**
 * The function `paletteBase( color )` of the shader: `paletteColor` for the palette in the two uniforms.
 * `paletteKeys` has the keys of the `found` colors, and `paletteShown` has the `shown` colors. A short palette repeats its last color.
 * A test runs this text as JavaScript, so it uses only the parts of GLSL that `tonesGlsl` uses, `distance` and one loop.
 */
export const PALETTE_GLSL = `
uniform vec3 paletteKeys[ ${PALETTE_RULE.most} ];
uniform vec3 paletteShown[ ${PALETTE_RULE.most} ];
vec3 paletteKey( vec3 c ) {
  float v = max( c.r, max( c.g, c.b ) );
  float strong = max( v, ${glslNumber(PALETTE_RULE.dark)} );
  float range = v - min( c.r, min( c.g, c.b ) );
  float weight = ${glslNumber(PALETTE_RULE.greyValue)} + ${glslNumber(PALETTE_RULE.value - PALETTE_RULE.greyValue)} * range / strong;
  return vec3( v * weight, ( c.r - 0.5 * ( c.g + c.b ) ) / strong, ${glslNumber(SQRT3_2)} * ( c.g - c.b ) / strong );
}
vec3 paletteBase( vec3 c ) {
  vec3 key = paletteKey( c );
  vec3 best = c;
  float least = 1000.0;
  for ( int i = 0; i < ${PALETTE_RULE.most}; i ++ ) {
    float far = distance( key, paletteKeys[ i ] );
    if ( far < least ) { least = far; best = paletteShown[ i ]; }
  }
  return best;
}
`;
