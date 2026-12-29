// The three planes of the stage: the fixed depths 0 (back), 1 (middle) and 2 (front).
// Proposal, not confirmed by Bruno. Each function is pure: it reads `rules.planes` and no state.

import type { StepContext } from './contracts/types.ts';

/** The z of the plane `n`. */
export function planeZ(n: number, ctx: StepContext): number {
  const z = ctx.content.rules.planes.zTmm[n];
  if (z === undefined) throw new Error(`unknown plane ${n}`);
  return z;
}

/** The number of the plane that is nearest to `z`. A tie gives the lower number. */
export function planeOf(z: number, ctx: StepContext): number {
  const count = ctx.content.rules.planes.zTmm.length;
  let nearest = 0;
  for (let n = 1; n < count; n++) {
    if (Math.abs(z - planeZ(n, ctx)) < Math.abs(z - planeZ(nearest, ctx))) nearest = n;
  }
  return nearest;
}

/** The distance between two planes that are next to each other. The content check makes the two gaps equal. */
export function planeGap(ctx: StepContext): number {
  return planeZ(1, ctx) - planeZ(0, ctx);
}

/** The half width in z of a hit. `reach` is the number of planes that it touches past its own plane: 0, 1 or 2. */
export function reachHalf(reach: number, ctx: StepContext): number {
  return ctx.content.rules.planes.hitBandTmm + reach * planeGap(ctx);
}

/** True: a hit of reach 0 at one z touches a body at the other z. */
export function samePlane(za: number, zb: number, ctx: StepContext): boolean {
  const { bodyBandTmm, hitBandTmm } = ctx.content.rules.planes;
  return Math.abs(za - zb) < bodyBandTmm + hitBandTmm;
}
