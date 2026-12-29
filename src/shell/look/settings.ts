// The settings of the look, and the grid of dots of the 3D picture (the look rule L10). Pure.

/** The sizes that a dot can have. The URL option `dot` takes one of them. */
export const DOTS = [1, 2, 3] as const;
export type Dot = (typeof DOTS)[number];

/** The settings of the look that the player changes. Their choices are in the settings record (docs/ARCADE.md, section 21). */
export interface LookSettings {
  readonly dot: Dot;
  readonly twos: boolean;
  readonly flashes: boolean;
}

/** The URL options of the look. Null: the address has no such option. */
export type LookOptions = { readonly [K in keyof LookSettings]: LookSettings[K] | null };

/**
 * `dot`: the size of a dot in pixels of the screen, for a picture with `lines` lines of pixels. Bruno chose 2 (docs/RULINGS.md, round 15).
 * `lines` is a proposal, not confirmed by Bruno.
 * `twos`: a body shows a new pose on each second tick only (the look rule L21, `anim/pose-clock.ts`). False: on each tick.
 * It is a proposal, not confirmed by Bruno.
 * `flashes`: the large flashes (the look rule L17): the white body of a blow, the white first drawing of its spark, a large dust cloud,
 * and the pattern that replaces the stage in a hyper. False: there are none. It is a proposal, not confirmed by Bruno.
 * The two pages take their values from `look` of content/arcade.json. A test keeps those equal to these.
 */
export const LOOK: LookSettings & { readonly lines: number } = { dot: 2, lines: 720, twos: true, flashes: true };

/** The settings of a page: an option of the address wins over the value of the settings. */
export function lookWith({ dot, twos, flashes }: LookSettings, options: LookOptions): LookSettings {
  return { dot: options.dot ?? dot, twos: options.twos ?? twos, flashes: options.flashes ?? flashes };
}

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
