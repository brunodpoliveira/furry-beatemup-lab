// The three planes on the screen (the rules S1 to S4 and S8 to S10 of the planes design): a band for each plane, the lit band of the player,
// the duller tones of a fighter on another plane, and the ring of the player.
// Proposal, not confirmed by Bruno: each number and each color of this file.
// Pure. The places come from `rules.planes`. `stage.ts` and `view.ts` draw the bands.

import { planeGap, PLAYER, planeOf, planeZ, type GameState, type StepContext } from '../../core/index.ts';
import type { Rgb } from '../rig/tones.ts';

/** The color of the player: its plain body, the two edge lines of its band, and its ring. */
export const PLAYER_COLOR = 0xe8842c;

/**
 * The tones of the bands, as factors of the value of a floor color. `own` is the tone of each plane: back, middle, front.
 * The band of the player also gets the factor `lit`. So one change of the lit band is a step of 8 percent, and it is no flash (rule L17).
 */
export const BAND_TONES = { own: [0.94, 1, 0.94], lit: 1.08 } as const;

/** The line between two bands. */
export const BAND_LINE_COLOR = 0x3a2070;

/** The floor of one plane: one gap deep, with the plane in the middle. */
export interface PlaneBand {
  readonly from: number;
  readonly to: number;
}

/** The bands of all planes, from the back to the front. `unit` is the size of a tenth of a millimetre: 1 gives core lengths. */
export function planeBands(ctx: StepContext, unit = 1): readonly PlaneBand[] {
  const half = planeGap(ctx) / 2;
  return ctx.content.rules.planes.zTmm.map((z) => ({ from: (z - half) * unit, to: (z + half) * unit }));
}

/** The number of the band at `z`. The line between two bands counts for the band behind it. */
export const bandOf = (z: number, ctx: StepContext): number => planeOf(z, ctx);

/**
 * The number of the lit band: the plane of the player. Null: there is no player.
 * In a plane change, the band changes on the tick of `plane_changed`, also when the change started between two planes.
 */
export function litBand(state: GameState, ctx: StepContext): number | null {
  const player = state.fighters[PLAYER];
  if (!player) return null;
  const { status, planeTo, pos, ticksLeft } = player;
  if (status !== 'plane' || planeTo < 0) return bandOf(pos.z, ctx);
  const { travelTicks, recoveryTicks } = ctx.content.rules.planes.change;
  const travelled = travelTicks + recoveryTicks - ticksLeft;
  // `plane_changed` comes on this tick of the travel (`planeTick` of the core).
  if (travelled >= (travelTicks + 1) >> 1) return planeTo;
  return planeTo - Math.sign(planeZ(planeTo, ctx) - pos.z);
}

/** The factor of the value of the band `plane`, while the band `lit` is the one of the player. */
export function bandTone(plane: number, lit: number | null): number {
  return (BAND_TONES.own[plane] ?? 1) * (plane === lit ? BAND_TONES.lit : 1);
}

/**
 * The tones of a fighter that is not on the plane of the player (S8 and S9). For each plane between the two, they go this part of the way
 * to the shade color of the stage. The way of one plane has `steps` equal steps.
 */
export const DULL = { perPlane: 0.15, steps: 4 } as const;

/**
 * The tone step of a fighter at `z` for a player at `playerZ`: 0 on the same plane, 4 on the next one and 8 two planes away.
 * The travel of a plane change has 8 equal parts, so the step changes on each second tick of it.
 * A step counts only when its whole way is done. So a fighter less than a quarter of a gap away has the full tone.
 */
export function dullStep(z: number, playerZ: number, ctx: StepContext): number {
  return Math.floor((Math.abs(z - playerZ) * DULL.steps) / planeGap(ctx));
}

/** The part of the way to the shade color for a tone step. */
export const dullPart = (step: number): number => (step * DULL.perPlane) / DULL.steps;

/** The width of the ring of the player, as a part of the width of the shadow (S10). It is one dot thick. */
export const RING_WIDE = 1.15;

/** A color of the screen with its value times `tone`. The hue and the saturation stay. */
export function tonedColor(color: number, tone: number): Rgb {
  const channel = (shift: number): number => Math.min(1, (((color >> shift) & 255) / 255) * tone);
  return { r: channel(16), g: channel(8), b: channel(0) };
}
