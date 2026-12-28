// The target that a grab holds in the open, as its attacker sees it. Pure. The rule is general: it knows no move and no fighter.
// `hidden-target.ts` has the target that a grab hides.

import { hasBody, holdOf } from '../../core/context.ts';
import { hurtBox, type FighterState, type GameState, type StepContext } from '../../core/index.ts';

/** Core lengths are tenths of a millimetre. The poses use metres. */
const M = 1 / 10000;

export interface HeldTarget {
  /** The middle of the standing body box from the place of the attacker, in metres. x goes along the facing of the attacker, and z to the camera. */
  readonly x: number;
  readonly y: number;
  readonly z: number;
  /** Half of the width of the body box, in metres. */
  readonly radius: number;
}

/** The target in the hold of this fighter that the view shows, or null. */
export function heldTarget(attacker: FighterState, state: Pick<GameState, 'fighters'>, ctx: StepContext): HeldTarget | null {
  const target = state.fighters.find((t) => t.heldBy === attacker.id && holdOf(t, ctx) && hasBody(t, ctx));
  if (!target) return null;
  // The model hangs at its full height, and the box in the air is lower. So the box of the stand gives the middle of the body.
  const box = hurtBox({ ...target, grounded: true }, ctx);
  return {
    x: (target.pos.x - attacker.pos.x) * attacker.facing * M,
    y: ((box.y0 + box.y1) / 2 - attacker.pos.y) * M,
    z: (target.pos.z - attacker.pos.z) * M,
    radius: ((box.x1 - box.x0) / 2) * M,
  };
}
