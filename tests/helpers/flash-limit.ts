// The measure of the flash limit (rule L17): how much of a picture changes between light and dark more than 3 times in one second.
// Pure: it reads the flat parts of the drawings, and it needs no browser.

import { drawOrder } from '../../src/shell/effects.ts';
import type { FxPart } from '../../src/shell/look/fx-shapes.ts';
import { luminance } from '../../src/shell/look/hyper-back.ts';

type Point = readonly [x: number, y: number];

/**
 * WCAG 2.3.1 counts a flash only when it is larger than one quarter of a field of 341 x 256 pixels, on a screen of 1024 x 768.
 * That is 2.8 percent of the picture. The picture of the cabinet is 4 wide and 3 high.
 */
export const SMALL_PART = (341 * 256) / 4 / (1024 * 768);
/** A change of the luminance counts from this size (WCAG 2.3.1). */
const CHANGE = 0.1;
/** At most this many changes in one second are no flash. */
const MOST_CHANGES = 3;
/** The grid: its step and its lowest and highest line, in metres from the place of the effect. Never make it coarser. */
const GRID = { step: 0.1, low: -2.6, high: 2.9 } as const;

export const rgbOf = (color: number): { r: number; g: number; b: number } =>
  ({ r: (color >> 16) / 255, g: ((color >> 8) & 255) / 255, b: (color & 255) / 255 });

/** The corners of a part after its scale, its turn and its place. */
export function corners(p: FxPart): Point[] {
  const [c, s] = [Math.cos(p.turn), Math.sin(p.turn)];
  return p.outline.map(([x, y]) => {
    const [sx, sy] = [x * p.scaleX, y * p.scaleY];
    return [p.x + sx * c - sy * s, p.y + sx * s + sy * c] as const;
  });
}

/** Where the edges of a shape cross a horizontal line, from left to right. */
export function edgesAt(points: readonly Point[], y: number): number[] {
  const xs: number[] = [];
  points.forEach(([x0, y0], i) => {
    const [x1, y1] = points[(i + 1) % points.length] ?? [0, 0];
    if (y0 > y !== y1 > y) xs.push(x0 + ((y - y0) / (y1 - y0)) * (x1 - x0));
  });
  return xs.sort((a, b) => a - b);
}

/** True when the x is in the shape whose edges on this line are `edges`: an odd number of them is at its right side. */
export function insideRow(edges: readonly number[], x: number): boolean {
  let odd = false;
  for (const edge of edges) if (x < edge) odd = !odd;
  return odd;
}

export const inside = (points: readonly Point[], x: number, y: number): boolean => insideRow(edgesAt(points, y), x);

export interface FlashOptions {
  /** The height of the 4:3 picture in metres. */
  readonly height: number;
  /** The first and the last column of the grid, in metres. A row that is wider than the picture gives the worst picture in it. */
  readonly from?: number;
  readonly to?: number;
  /** The drawings in one second: 30, because one drawing lasts 2 ticks. With one drawing for each tick, it is 60. */
  readonly perSecond?: number;
}

/**
 * The part of a 4:3 picture that changes between light and dark more than 3 times in one second, from 0 to 1. Each drawing is a list
 * of flat parts, in the order in which the painter gets them. The room behind the parts is dark.
 */
export function flashPart(drawings: readonly (readonly FxPart[])[], { height, from = -2.6, to = 2.6, perSecond = 30 }: FlashOptions): number {
  const { step, low, high } = GRID;
  const wide = Math.floor((to - from) / step + 1e-6) + 1;
  const tall = Math.floor((high - low) / step + 1e-6) + 1;
  const lights = new Map<number, number>();
  const lightOf = (color: number): number => {
    const light = lights.get(color) ?? luminance(rgbOf(color));
    lights.set(color, light);
    return light;
  };
  const cells = wide * tall;
  /** The light at each point of the grid in the drawing of now, row by row: a later part covers an earlier one. */
  const picture = new Float64Array(cells);
  // For each point: its light after its last change, the way of that change, the number of its changes and the drawings of the last ones.
  const last = new Float64Array(cells);
  const way = new Int8Array(cells);
  const count = new Uint32Array(cells);
  const times = new Int32Array(cells * MOST_CHANGES);
  const flashes = new Uint8Array(cells);

  drawings.forEach((parts, at) => {
    picture.fill(0);
    for (const p of [...parts].sort((a, b) => drawOrder(a) - drawOrder(b))) {
      const points = corners(p);
      const light = lightOf(p.color);
      let [least, most] = [Infinity, -Infinity];
      for (const [, y] of points) [least, most] = [Math.min(least, y), Math.max(most, y)];
      const top = Math.min(tall - 1, Math.floor((most - low) / step));
      for (let j = Math.max(0, Math.ceil((least - low) / step)); j <= top; j++) {
        // A line of the grid is in the part from its first edge to its second one, and so on.
        const edges = edgesAt(points, low + j * step);
        for (let e = 0; e + 1 < edges.length; e += 2) {
          const [left = 0, right = 0] = [edges[e], edges[e + 1]];
          for (let i = Math.max(0, Math.ceil((left - from) / step)); i < wide && from + i * step < right; i++) picture[j * wide + i] = light;
        }
      }
    }
    for (let cell = 0; cell < cells; cell++) {
      const change = picture[cell]! - last[cell]!;
      if (Math.abs(change) < CHANGE) continue;
      last[cell] = picture[cell]!;
      const now = Math.sign(change);
      if (now === way[cell]) continue;
      way[cell] = now;
      // The slot of this change holds the change that came `MOST_CHANGES` before it.
      const slot = cell * MOST_CHANGES + (count[cell]! % MOST_CHANGES);
      if (count[cell]! >= MOST_CHANGES && at - times[slot]! < perSecond) flashes[cell] = 1;
      times[slot] = at;
      count[cell]! += 1;
    }
  });

  const columns = Array.from({ length: wide }, (_, i) => {
    let sum = 0;
    for (let j = 0; j < tall; j++) sum += flashes[j * wide + i]!;
    return sum;
  });
  const shown = Math.ceil((height * (4 / 3)) / step);
  const worst = Math.max(...columns.map((_, i) => columns.slice(i, i + shown).reduce((sum, n) => sum + n, 0)));
  return (worst * step * step) / (height ** 2 * (4 / 3));
}
