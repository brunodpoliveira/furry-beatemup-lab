// The numbers of the first stage: the city (the look rules R15, W2 and W3, and section 5.4 of the look study).
// Proposal, not confirmed by Bruno: each color, each shape and each number of this file.
// Pure: it has only data. `stage.ts` makes the flat shapes from it. Colors are colors of the screen (sRGB).
// The stage is paler than the fighters. Each deep tone has a hue: there is no grey and no black.

import type { Rgb, StageTones } from '../rig/tones.ts';

/** Every color of the stage. */
export const CITY_COLORS = {
  // The sky at the evening of the attack, from high to low.
  skyHigh: 0x4a3aa8, skyViolet: 0x8a48c0, skyRose: 0xe0528c, skyEmber: 0xff7048, skyOrange: 0xff9c38, skyGold: 0xffc858,
  // The fire behind the roofs, from the edge to the core, and its smoke.
  fireEdge: 0xff6a24, fireMiddle: 0xffb030, fireCore: 0xfff0a8, smoke: 0x7a4a9c, smokeLight: 0xb0649c,
  // The far roofs and the clock tower. The cabinet shows its white time over the clock, so the face of the clock is deep.
  farDeep: 0x8048b8, farLight: 0xd0709c, towerLight: 0xe8b8a8, towerShade: 0x9a78b8, clockFace: 0x3a2070, clockMark: 0xffe8a0,
  // The houses.
  plasterBlue: 0xa8b0e0, plasterRose: 0xd0a8cc, plasterSand: 0xe0c0b8, houseShade: 0x5e48c0, beam: 0x5a4490,
  roofLight: 0xe85a78, roofShade: 0x7038a8, windowLit: 0xffd860, windowDeep: 0x22083c, houseFoot: 0x4c3a88,
  // Pipes and masts.
  steelLight: 0xd0e0f8, steel: 0x8ca4d4, steelShade: 0x4a5ca0, deviceLight: 0x4ae3ff, deviceCore: 0xffffff,
  // The church owns gold, ember and soot violet.
  churchGold: 0xffc81a, churchGoldShade: 0xa04a10, churchEmber: 0xff5a1a, churchCloth: 0x40305e, churchClothDeep: 0x1e0a27,
  // The wall behind the belt, and the posts at its two ends.
  wallCap: 0xe4d8f4, wallLight: 0xb8acdc, wallShade: 0x8c80c4, wallJoint: 0x7468b0, wallFoot: 0x5438a8,
  // The floor: the belt, its two edges, and the street before it.
  // The stones and their joints are near to each other, so a person sees the bands of the planes before the stones.
  // No color here is near to the color of the player: that color marks the edges of the lit band.
  stoneLight: 0xe0d4ec, stoneMiddle: 0xd8cce8, stoneWarm: 0xe8d4e0, stoneJoint: 0xbcacdc,
  edgeLight: 0xfff0d8, edgeShade: 0xb48cd8, gutter: 0x1c0826,
  streetLight: 0xa094cc, streetMiddle: 0x9084c4, streetJoint: 0x6644b4,
} as const;
export type StageColor = keyof typeof CITY_COLORS;

/**
 * The stones of one band of the belt. Each plane has a band (`planes.ts` gives its place and its tone).
 * These are the colors of the middle band while the player is on another plane.
 */
export interface FloorBand {
  readonly rows: number;
  readonly stones: readonly StageColor[];
  readonly joint: StageColor;
}

/** One house: its width, the height where the roof starts, the height of the roof, its plaster, and what stands on it. In metres. */
export interface House {
  readonly wide: number;
  readonly eave: number;
  readonly roof: number;
  readonly plaster: StageColor;
  readonly top: 'pipe' | 'mast' | 'none';
  /** The space to the next house. */
  readonly gap: number;
}

interface CityTable {
  /** The colors of the light and of the shade (rule W3). The tones of each fighter go toward them. */
  readonly light: number;
  readonly shade: number;
  readonly sky: {
    readonly z: number;
    readonly reach: number;
    readonly top: number;
    /** Each band goes from its height up to the next band. */
    readonly bands: readonly { readonly from: number; readonly color: StageColor }[];
    /** Long flat clouds. Their pattern starts again after `every`. */
    readonly clouds: readonly { readonly x: number; readonly y: number; readonly wide: number; readonly tall: number; readonly color: StageColor }[];
    readonly every: number;
  };
  readonly fire: {
    readonly z: number;
    /** The middle, the width and the height of each fire. */
    readonly places: readonly { readonly x: number; readonly wide: number; readonly tall: number }[];
    /** The tips of a fire: the place as a part of its width, and the height as a part of its height. */
    readonly tips: readonly (readonly [at: number, high: number])[];
    /** From the edge to the core: the size as a part of the first one. */
    readonly sizes: readonly { readonly size: number; readonly color: StageColor }[];
    /** The puffs of the smoke of a fire of 7 m: the place from its middle, and the radius. */
    readonly smoke: readonly (readonly [x: number, y: number, radius: number])[];
  };
  readonly far: {
    readonly z: number;
    readonly reach: number;
    readonly foot: number;
    /** The far roofs: the width, the height of the wall and the height of the tip. They start again at the end of the list. */
    readonly roofs: readonly (readonly [wide: number, eave: number, tip: number])[];
  };
  /** The clock tower. `middle` is the height of the middle of the clock. */
  readonly clock: Readonly<Record<'x' | 'z' | 'wide' | 'eave' | 'tip' | 'middle' | 'radius' | 'marks' | 'hour', number>>;
  readonly houses: {
    readonly z: number;
    readonly from: number;
    readonly to: number;
    readonly foot: number;
    /** The base goes up to this height. So a high camera sees no gap between two houses under it. */
    readonly base: number;
    readonly row: readonly House[];
  };
  readonly wall: {
    /** The wall is this far behind the belt, so a body at the far edge does not go into it. */
    readonly z: number;
    readonly from: number;
    readonly to: number;
    readonly tall: number;
    readonly stone: number;
    /** The banners of the church: the first pole, the space between two, and the heights. */
    readonly banner: Readonly<Record<'from' | 'every' | 'pole' | 'top' | 'low' | 'wide', number>>;
    /** The pipe along the wall. Each second ring has a device light. */
    readonly pipe: Readonly<Record<'y' | 'thick' | 'ring', number>>;
  };
  /** The two ends of the room: a high post at the wall, and a low wall over the depth of the belt. */
  readonly ends: Readonly<Record<'wide' | 'tall' | 'cap' | 'low' | 'thick', number>>;
  readonly floor: {
    readonly band: FloorBand;
    readonly stone: number;
    /** Half of a joint along the stage and in the depth, and the cut corner of a stone. */
    readonly joint: Readonly<Record<'x' | 'z' | 'cut', number>>;
    /** The light line and the deep line of the two edges of the belt. */
    readonly edge: Readonly<Record<'light' | 'deep', number>>;
    /** The street before the belt. It is deep enough for the camera that goes back in an air combo. */
    readonly street: { readonly deep: number; readonly row: number; readonly stone: number; readonly stones: readonly StageColor[] };
  };
}

/** Lengths are metres. The belt goes from z 0 to the camera, so each thing behind it has a z below 0. */
export const CITY: CityTable = {
  light: 0xff8a3a,
  shade: 0x3a2a9a,
  sky: {
    z: -60, reach: 120, top: 150,
    bands: [
      { from: -60, color: 'skyGold' }, { from: 4.4, color: 'skyOrange' }, { from: 6.4, color: 'skyEmber' },
      { from: 8.4, color: 'skyRose' }, { from: 10.6, color: 'skyViolet' }, { from: 16, color: 'skyHigh' },
    ],
    clouds: [
      { x: 3, y: 10.4, wide: 11, tall: 0.55, color: 'skyRose' }, { x: 17, y: 8.5, wide: 13, tall: 0.6, color: 'skyEmber' },
      { x: 9, y: 6.6, wide: 8, tall: 0.45, color: 'skyOrange' }, { x: 26, y: 10.9, wide: 9, tall: 0.5, color: 'skyRose' },
    ],
    every: 31,
  },
  fire: {
    z: -40,
    places: [{ x: -34, wide: 11, tall: 8 }, { x: -14, wide: 12, tall: 7.6 }, { x: 0.5, wide: 12, tall: 8.8 }, { x: 14, wide: 12, tall: 8 }, { x: 30, wide: 12, tall: 8.6 }, { x: 47, wide: 11, tall: 7.6 }],
    tips: [[-0.42, 0.45], [-0.26, 0.8], [-0.08, 0.62], [0.08, 1], [0.24, 0.66], [0.42, 0.5]],
    sizes: [{ size: 1, color: 'fireEdge' }, { size: 0.72, color: 'fireMiddle' }, { size: 0.42, color: 'fireCore' }],
    smoke: [[0.6, 5.6, 0.9], [1.4, 6.5, 1.1], [2.6, 7.2, 1.3], [4, 7.9, 1.5], [5.8, 8.8, 1.8], [7.8, 10, 2.2], [10, 11.8, 2.7], [12.6, 14.2, 3.4]],
  },
  far: {
    z: -28, reach: 60, foot: -30,
    roofs: [[2.6, 1.9, 3.8], [2.2, 2.5, 4.5], [3.2, 1.5, 3.3], [2, 2.8, 5], [2.8, 2, 3.8], [2.4, 1.7, 3.9], [2.1, 2.9, 4.6], [3, 1.8, 3.6]],
  },
  // The city has 24 hours, so its clock has 24 marks.
  clock: { x: 6, z: -24, wide: 3.4, eave: 5.5, tip: 9.4, middle: 3.75, radius: 1.35, marks: 24, hour: 19 },
  houses: {
    // One round of the row is 13.2 m, and the wide gap at its end is at the clock tower (x 6).
    z: -6, from: -19.4, to: 33, foot: -6, base: 0.5,
    row: [
      { wide: 2.1, eave: 1.75, roof: 1.5, plaster: 'plasterRose', top: 'pipe', gap: 0.35 },
      { wide: 1.5, eave: 2.05, roof: 1.5, plaster: 'plasterBlue', top: 'none', gap: 0.35 },
      { wide: 2.3, eave: 1.35, roof: 1.35, plaster: 'plasterSand', top: 'mast', gap: 0.3 },
      { wide: 1.7, eave: 1.9, roof: 1.6, plaster: 'plasterRose', top: 'none', gap: 0.7 },
      { wide: 1.9, eave: 1.55, roof: 1.4, plaster: 'plasterBlue', top: 'pipe', gap: 2 },
    ],
  },
  wall: {
    z: -0.35, from: -24, to: 36, tall: 0.95, stone: 1.1,
    banner: { from: 3.15, every: 5.25, pole: 3.05, top: 2.8, low: 1.25, wide: 0.78 },
    pipe: { y: 0.6, thick: 0.13, ring: 1.75 },
  },
  ends: { wide: 1, tall: 2.5, cap: 0.9, low: 0.42, thick: 0.2 },
  floor: {
    // One row of long stones in each band. So each joint along the stage is the limit of a band.
    band: { rows: 1, stones: ['stoneLight', 'stoneMiddle', 'stoneLight', 'stoneWarm', 'stoneMiddle'], joint: 'stoneJoint' },
    stone: 1.3,
    joint: { x: 0.03, z: 0.04, cut: 0.1 },
    edge: { light: 0.09, deep: 0.26 },
    street: { deep: 16, row: 0.85, stone: 1.3, stones: ['streetLight', 'streetMiddle', 'streetMiddle'] },
  },
};

const rgbOf = (color: number): Rgb => ({ r: (color >> 16) / 255, g: ((color >> 8) & 255) / 255, b: (color & 255) / 255 });

/** The two colors of the city for the tones of the fighters. */
export const CITY_TONES: StageTones = { light: rgbOf(CITY.light), shade: rgbOf(CITY.shade) };

/**
 * The flat shadow of a fighter on the floor (rule L12). `wide` is its width as a part of the width of the body.
 * It is as deep as it is wide, but not deeper than `deepest`, in metres. So the shadow of a long body stays in the band of its plane.
 */
export const SHADOW = { color: 0x35173f, wide: 1.45, deepest: 0.92 } as const;
