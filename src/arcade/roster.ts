// The roster of the select screen and its grid (docs/ARCADE.md, section 19). Pure.
// The roster comes from the content. The index of a fighter in the roster is also the place of its cell:
// the cells go from left to right, then to the next row, then to the next page.

import type { ContentBundle } from '../content/schema.ts';
import type { ArcadeData } from './data.ts';

/** The cells of one page. */
export interface Grid {
  readonly columns: number;
  readonly rows: number;
}

/** A step of the cursor, with the directions of the stick: x 1 is right, and z 1 is down. */
export interface GridStep {
  readonly x: -1 | 0 | 1;
  readonly z: -1 | 0 | 1;
}

/** The part of an `ArcadeContext` that gives the roster. The check of the data has no full context. */
export interface RosterSource {
  readonly data: Pick<ArcadeData, 'select'>;
  readonly core: { readonly content: Pick<ContentBundle, 'fighters' | 'styles'> };
}

/** The fighters of the select screen: each one with moves that the data does not hide, in the order of fighters.json. */
export function rosterOf({ data, core: { content } }: RosterSource): readonly string[] {
  const withMoves = new Set(content.styles.filter((s) => s.moves.length > 0).map((s) => s.id));
  return content.fighters.filter((f) => withMoves.has(f.styleId) && !data.select.hidden.includes(f.id)).map((f) => f.id);
}

/** The first count of the select screen. A large roster gets more time. */
export function selectCount(source: RosterSource): number {
  const { countFrom, largeRoster } = source.data.select;
  return rosterOf(source).length > largeRoster.above ? largeRoster.countFrom : countFrom;
}

export function pageCount(length: number, { columns, rows }: Grid): number {
  return Math.ceil(length / (columns * rows));
}

export function cellOf(index: number, { columns, rows }: Grid): { page: number; row: number; column: number } {
  const size = columns * rows;
  const onPage = index % size;
  return { page: Math.floor(index / size), row: Math.floor(onPage / columns), column: onPage % columns };
}

/**
 * The cell after one step of the cursor. The step keeps the row (x) or the column (z), and it jumps over empty cells.
 * At the edge of a page it goes to the next page, and from the last page to the first one. One page is its own next page.
 * When the next page has no cell in that row or column, the cursor stops on the nearest cell there.
 * The stick gives one direction for each step: x wins over z.
 */
export function moveCursor(index: number, { x, z }: GridStep, length: number, grid: Grid): number {
  const { columns, rows } = grid;
  const size = columns * rows;
  const { page, row, column } = cellOf(index, grid);
  const place = (p: number, r: number, c: number): number => p * size + r * columns + c;
  const cellsIn = (p: number, r: number): number => Math.min(Math.max(length - place(p, r, 0), 0), columns);
  const lastRow = (p: number): number => cellOf(Math.min((p + 1) * size, length) - 1, grid).row;
  const pages = pageCount(length, grid);
  const next = (page + (x || z) + pages) % pages;

  if (x !== 0) {
    if (column + x >= 0 && column + x < cellsIn(page, row)) return index + x;
    const r = Math.min(row, lastRow(next));
    return place(next, r, x > 0 ? 0 : cellsIn(next, r) - 1);
  }
  if (z === 0) return index;
  if (row + z >= 0 && row + z < rows && column < cellsIn(page, row + z)) return index + z * columns;
  let r = z > 0 ? 0 : lastRow(next);
  // The last row can be too short for this column. The row over it is full.
  if (r > 0 && column >= cellsIn(next, r)) r -= 1;
  return place(next, r, Math.min(column, cellsIn(next, r) - 1));
}

const STEPS: readonly GridStep[] = [{ x: 1, z: 0 }, { x: -1, z: 0 }, { x: 0, z: 1 }, { x: 0, z: -1 }];

/** The first step of a shortest way from one cell to another, also round the ends. Null: the cursor is there, or no way goes there. */
export function stepToward(from: number, to: number, length: number, grid: Grid): GridStep | null {
  if (from === to) return null;
  const seen = new Set([from]);
  let edge: { at: number; first: GridStep | null }[] = [{ at: from, first: null }];
  while (edge.length > 0) {
    const further: typeof edge = [];
    for (const { at, first } of edge) {
      for (const step of STEPS) {
        const next = moveCursor(at, step, length, grid);
        if (next === to) return first ?? step;
        if (seen.has(next)) continue;
        seen.add(next);
        further.push({ at: next, first: first ?? step });
      }
    }
    edge = further;
  }
  return null;
}
