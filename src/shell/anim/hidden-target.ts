// The target that a grab hides (`grab.hide`), as its attacker holds it. Pure. The rule is general: it knows no move and no fighter.

import { hasBody, holdOf, hurtBox, type FighterState, type GameState, type StepContext } from '../../core/index.ts';

/** Core lengths are tenths of a millimetre. The poses use metres. */
const M = 1 / 10000;

export interface HiddenTarget {
  /** The place of the target from the place of the attacker, in metres. x goes along the facing of the attacker. */
  readonly x: number;
  readonly y: number;
  /** The radius of a ball that has the volume of the standing body box, in metres of the figure. */
  readonly radius: number;
  /** 0 on the tick that takes the target, and 1 when the pull is complete. */
  readonly pulled: number;
}

// Proposal, not confirmed by Bruno: the target keeps its size in a body that grows.
/**
 * The hidden target in the hold of this fighter, or null. The scene shows the figure of the attacker `scale` times as large as its pose.
 * The view divides the places in `state` by that scale. The radius comes from the content, so this function divides it.
 */
export function hiddenTarget(attacker: FighterState, state: Pick<GameState, 'fighters'>, ctx: StepContext, scale = 1): HiddenTarget | null {
  const target = state.fighters.find((t) => t.heldBy === attacker.id && !hasBody(t, ctx));
  const grab = target && holdOf(target, ctx)?.grab;
  if (!target || !grab) return null;
  const box = hurtBox({ ...target, grounded: true }, ctx);
  const volume = (box.x1 - box.x0) * M * (box.y1 - box.y0) * M * (box.z1 - box.z0) * M;
  const ticks = grab.pull?.ticks ?? 0;
  return {
    x: (target.pos.x - attacker.pos.x) * attacker.facing * M,
    y: (target.pos.y - attacker.pos.y) * M,
    radius: Math.cbrt((3 * volume) / (4 * Math.PI)) / scale,
    pulled: ticks > 0 ? Math.min(1, (grab.holdTicks - target.ticksLeft) / ticks) : 1,
  };
}
