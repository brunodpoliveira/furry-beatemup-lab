// The three planes on the floor (the rules S1 to S4 of the planes design): a band for each plane, and the lit band of the player.
// Proposal, not confirmed by Bruno: each number and each color of this file.
// Pure. The places come from `rules.planes`. `stage.ts` and `view.ts` draw the bands.

import { planeGap, PLAYER, planeOf, planeZ, type GameState, type StepContext } from '../../core/index.ts';
import type { Rgb } from '../rig/tones.ts';

/** The color of the player: its plain body, and the two edge lines of its band. */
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

/** A color of the screen with its value times `tone`. The hue and the saturation stay. */
export function tonedColor(color: number, tone: number): Rgb {
  const channel = (shift: number): number => Math.min(1, (((color >> shift) & 255) / 255) * tone);
  return { r: channel(16), g: channel(8), b: channel(0) };
}
