// The settings of the look, and the grid of dots of the 3D picture (the look rule L10). Pure.

/** The sizes that a dot can have. The URL option `dot` takes one of them. */
export const DOTS = [1, 2, 3] as const;
export type Dot = (typeof DOTS)[number];

/**
 * `dot`: the size of a dot in pixels of the screen, for a picture with `lines` lines of pixels. Bruno chose 2 (docs/RULINGS.md, round 15).
 * `lines` is a proposal, not confirmed by Bruno.
 * `twos`: a body shows a new pose on each second tick only (the look rule L21, `anim/pose-clock.ts`). False: on each tick.
 * It is a proposal, not confirmed by Bruno. The URL option `twos` replaces it.
 */
export const LOOK: { readonly dot: Dot; readonly lines: number; readonly twos: boolean } = { dot: 2, lines: 720, twos: true };

export interface DotGrid {
  /** The size of the small picture, in dots. */
  readonly columns: number;
  readonly rows: number;
  /** The width and the height of one dot, in pixels of the screen. */
  readonly pixels: number;
}

/**
 * The grid of dots that covers a picture of `width` x `height` pixels of the screen.
 * A dot is a whole number of pixels, so all dots have the same size. It grows with the height of the picture and is never below `dot`.
 * The last column and the last row can go past the picture by a part of a dot.
 */
export function dotGrid(width: number, height: number, dot: Dot): DotGrid {
  const pixels = Math.max(dot, Math.floor((height * dot) / LOOK.lines));
  return { columns: Math.max(1, Math.ceil(width / pixels)), rows: Math.max(1, Math.ceil(height / pixels)), pixels };
}
