// The pose of a tentacle fighter for a core state. Pure: the same state always gives the same pose.

import { hurtBox, type FighterState, type StepContext } from '../../core/index.ts';
import { BODIES } from '../rig/skeleton.ts';
import { sampleTentacle, type TentaclePose, type TentacleSample } from '../rig/tentacle-sampler.ts';
import { tentacleHeight } from '../rig/tentacle-skeleton.ts';
import { moveFrames, planFrame, sampleLow, type MotionFrame } from './animate.ts';
import type { HeldTarget } from './held-target.ts';
import { TENTACLE_MOVE_CLIPS } from './tentacle-moves.ts';
import { TENTACLE_CLIPS } from './tentacle-statuses.ts';

/** The frame map of the moves of the tentacle creature. */
export const tentacleMoveFrame = moveFrames(TENTACLE_MOVE_CLIPS);

/** The motion and the frame that a tentacle creature shows now. */
export const tentacleMotionFrame = (f: FighterState, ctx: StepContext): MotionFrame<TentaclePose> => planFrame(f, ctx, TENTACLE_CLIPS, tentacleMoveFrame);

/** The length in the pose frame for one metre of the room. The model has the size of the standing box. */
function poseScale(f: FighterState, ctx: StepContext): number {
  const box = hurtBox({ ...f, grounded: true, status: 'neutral' }, ctx);
  return tentacleHeight(BODIES[f.bodyType]) / ((box.y1 - box.y0) / 10000);
}

/** `held` is the target that the creature holds in a grab, or null. */
export function tentaclePoseOf(f: FighterState, ctx: StepContext, held: HeldTarget | null = null): TentacleSample {
  const k = poseScale(f, ctx);
  const floor = f.grounded ? 0 : (-f.pos.y / 10000) * k;
  const body = held && { at: { x: held.x * k, y: held.y * k, z: held.z * k }, radius: held.radius * k };
  return sampleLow(
    f, ctx, TENTACLE_CLIPS, tentacleMotionFrame(f, ctx), (motion, frame) => sampleTentacle(motion, frame, BODIES[f.bodyType], floor, body),
  );
}
