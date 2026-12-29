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
function edgesAt(points: readonly Point[], y: number): number[] {
  const xs: number[] = [];
  points.forEach(([x0, y0], i) => {
    const [x1, y1] = points[(i + 1) % points.length] ?? [0, 0];
    if (y0 > y !== y1 > y) xs.push(x0 + ((y - y0) / (y1 - y0)) * (x1 - x0));
  });
  return xs.sort((a, b) => a - b);
}

export const inside = (points: readonly Point[], x: number, y: number): boolean => edgesAt(points, y).filter((edge) => x < edge).length % 2 === 1;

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
  /** The light at each point of the grid: a later part covers an earlier one. */
  const pictures = drawings.map((parts) => {
    const picture = new Float64Array(wide * tall);
    for (const p of [...parts].sort((a, b) => drawOrder(a) - drawOrder(b))) {
      const points = corners(p);
      const light = lightOf(p.color);
      const ys = points.map(([, y]) => y);
      const top = Math.min(tall - 1, Math.floor((Math.max(...ys) - low) / step));
      for (let j = Math.max(0, Math.ceil((Math.min(...ys) - low) / step)); j <= top; j++) {
        // A line of the grid is in the part from its first edge to its second one, and so on.
        const edges = edgesAt(points, low + j * step);
        for (let e = 0; e + 1 < edges.length; e += 2) {
          const [left = 0, right = 0] = [edges[e], edges[e + 1]];
          for (let i = Math.max(0, Math.ceil((left - from) / step)); i < wide && from + i * step < right; i++) picture[i * tall + j] = light;
        }
      }
    }
    return picture;
  });

  const columns = Array.from({ length: wide }, (_, i) => {
    let flashes = 0;
    for (let j = 0; j < tall; j++) {
      let [last, way] = [0, 0];
      const changes: number[] = [];
      pictures.forEach((picture, at) => {
        const light = picture[i * tall + j] ?? 0;
        if (Math.abs(light - last) < CHANGE) return;
        const now = Math.sign(light - last);
        if (now !== way) changes.push(at);
        [last, way] = [light, now];
      });
      if (changes.some((at, k) => (changes[k + MOST_CHANGES] ?? Infinity) - at < perSecond)) flashes++;
    }
    return flashes;
  });
  const shown = Math.ceil((height * (4 / 3)) / step);
  const worst = Math.max(...columns.map((_, i) => columns.slice(i, i + shown).reduce((sum, n) => sum + n, 0)));
  return (worst * step * step) / (height ** 2 * (4 / 3));
}
