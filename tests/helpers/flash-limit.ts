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
export const GRID = { step: 0.1, low: -2.6, high: 2.9 } as const;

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
  let [x0, y0] = points[points.length - 1] ?? [0, 0];
  for (const [x1, y1] of points) {
    if (y0 > y !== y1 > y) xs.push(x0 + ((y - y0) / (y1 - y0)) * (x1 - x0));
    [x0, y0] = [x1, y1];
  }
  return xs.sort((a, b) => a - b);
}

/** True when the x is in the shape whose edges on this line are `edges`: an odd number of them is at its right side. */
export function insideRow(edges: readonly number[], x: number): boolean {
  let odd = false;
  for (const edge of edges) if (x < edge) odd = !odd;
  return odd;
}

export const inside = (points: readonly Point[], x: number, y: number): boolean => insideRow(edgesAt(points, y), x);

/** The points of the grid of one picture: the first column in metres, and the counts of the columns and of the rows. */
export interface Grid {
  readonly from: number;
  readonly wide: number;
  readonly tall: number;
}
export const gridOf = (from: number, to: number): Grid =>
  ({ from, wide: Math.floor((to - from) / GRID.step + 1e-6) + 1, tall: Math.floor((GRID.high - GRID.low) / GRID.step + 1e-6) + 1 });

const lights = new Map<number, number>();
/** The luminance of a color of a part. */
export function lightOf(color: number): number {
  const light = lights.get(color) ?? luminance(rgbOf(color));
  lights.set(color, light);
  return light;
}

/** The light at each point of a grid, row by row from the lowest one. */
export type Picture = Float64Array;

/** The points of the grid in a part: a row, its first column and its last column, one after the other. A grid cuts the columns at its width. */
interface Spans {
  readonly from: number;
  readonly tall: number;
  readonly cells: readonly number[];
}
/** A part never changes, so a row of pictures measures it one time. */
const known = new WeakMap<FxPart, Spans>();

function spansOf(part: FxPart, { from, tall }: Grid): Spans {
  const old = known.get(part);
  if (old?.from === from && old.tall === tall) return old;
  const { step, low } = GRID;
  const points = corners(part);
  const cells: number[] = [];
  let [least, most] = [Infinity, -Infinity];
  for (const [, y] of points) {
    if (y < least) least = y;
    if (y > most) most = y;
  }
  const first = Math.max(0, Math.ceil((least - low) / step));
  const top = Math.min(tall - 1, Math.floor((most - low) / step));
  // Where the edges cross each line of the grid. This asks each edge only for the lines near it, and it gives the numbers of `edgesAt`.
  const rows: number[][] = [];
  let [x0, y0] = points[points.length - 1]!;
  for (const [x1, y1] of points) {
    const end = Math.min(top, Math.floor((Math.max(y0, y1) - low) / step) + 1);
    for (let j = Math.max(first, Math.ceil((Math.min(y0, y1) - low) / step) - 1); j <= end; j++) {
      const y = low + j * step;
      if (y0 > y !== y1 > y) (rows[j - first] ??= []).push(x0 + ((y - y0) / (y1 - y0)) * (x1 - x0));
    }
    [x0, y0] = [x1, y1];
  }
  for (let j = first; j <= top; j++) {
    // A line of the grid is in the shape from its first edge to its second one, and so on.
    const edges = rows[j - first]?.sort((a, b) => a - b) ?? [];
    for (let e = 0; e + 1 < edges.length; e += 2) {
      const right = edges[e + 1]!;
      const start = Math.max(0, Math.ceil((edges[e]! - from) / step));
      let end = start;
      while (from + end * step < right) end++;
      if (end > start) cells.push(j, start, end - 1);
    }
  }
  const spans = { from, tall, cells };
  known.set(part, spans);
  return spans;
}

/** Gives the light to each point of the grid that is in the part. */
function fillPart(picture: Picture, part: FxPart, grid: Grid, light: number): void {
  const { cells } = spansOf(part, grid);
  const { wide } = grid;
  for (let s = 0; s < cells.length; s += 3) {
    const row = cells[s]! * wide;
    picture.fill(light, row + Math.min(wide, cells[s + 1]!), row + Math.min(wide, cells[s + 2]! + 1));
  }
}

/**
 * The picture of a drawing: a list of flat parts, in the order in which the painter gets them. `back` is the picture behind them. With no
 * `back`, the room is dark.
 */
export function drawPicture(parts: readonly FxPart[], grid: Grid, back?: Picture): Picture {
  const picture = back ? back.slice() : new Float64Array(grid.wide * grid.tall);
  // A later part covers an earlier one.
  const sorted = parts.map((part) => ({ part, order: drawOrder(part) })).sort((a, b) => a.order - b.order);
  for (const { part } of sorted) fillPart(picture, part, grid, lightOf(part.color));
  return picture;
}

/** The part of a 4:3 picture that changes between light and dark more than 3 times in `perSecond` pictures, from 0 to 1. */
export function flashOf(pictures: readonly Picture[], { wide, tall }: Grid, height: number, perSecond: number): number {
  const { step } = GRID;
  const cells = wide * tall;
  // For each point: its light after its last change, the way of that change, the number of its changes and the pictures of the last ones.
  const last = new Float64Array(cells);
  const way = new Int8Array(cells);
  const count = new Uint32Array(cells);
  const times = new Int32Array(cells * MOST_CHANGES);
  const flashes = new Uint8Array(cells);

  for (let at = 0; at < pictures.length; at++) {
    const picture = pictures[at]!;
    // The same picture again changes no point.
    if (picture === pictures[at - 1]) continue;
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
  }

  const columns = Array.from({ length: wide }, (_, i) => {
    let sum = 0;
    for (let j = 0; j < tall; j++) sum += flashes[j * wide + i]!;
    return sum;
  });
  const shown = Math.ceil((height * (4 / 3)) / step);
  const worst = Math.max(...columns.map((_, i) => columns.slice(i, i + shown).reduce((sum, n) => sum + n, 0)));
  return (worst * step * step) / (height ** 2 * (4 / 3));
}

/** True when two drawings have the same parts in the same order, so they give one picture. One drawing lasts 2 ticks. */
const sameDrawing = (a: readonly FxPart[], b: readonly FxPart[]): boolean => a.length === b.length && a.every((p, i) => {
  const q = b[i]!;
  return p.outline === q.outline && p.color === q.color && p.plane === q.plane && p.layer === q.layer
    && p.x === q.x && p.y === q.y && p.turn === q.turn && p.scaleX === q.scaleX && p.scaleY === q.scaleY;
});

export interface FlashOptions {
  /** The height of the 4:3 picture in metres. */
  readonly height: number;
  /** The first and the last column of the grid, in metres. A row that is wider than the picture gives the worst picture in it. */
  readonly from?: number;
  readonly to?: number;
  /** The drawings in one second: 30, because one drawing lasts 2 ticks. With one drawing for each tick, it is 60. */
  readonly perSecond?: number;
}

/** The same measure as `flashOf` for a row of drawings in a dark room. */
export function flashPart(drawings: readonly (readonly FxPart[])[], { height, from = -2.6, to = 2.6, perSecond = 30 }: FlashOptions): number {
  const grid = gridOf(from, to);
  const pictures: Picture[] = [];
  drawings.forEach((parts, at) => {
    const before = drawings[at - 1];
    pictures.push(before && sameDrawing(parts, before) ? pictures[at - 1]! : drawPicture(parts, grid));
  });
  return flashOf(pictures, grid, height, perSecond);
}
