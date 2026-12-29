// The pose of a quadruped fighter for a core state. Pure: the same state always gives the same pose.

import type { FighterState, StepContext } from '../../core/index.ts';
import { sampleQuad, type QuadPose, type QuadSample } from '../rig/quad-sampler.ts';
import { BODIES } from '../rig/skeleton.ts';
import { moveFrames, planFrame, sampleLow, type MotionFrame } from './animate.ts';
import { QUAD_MOVE_CLIPS } from './quad-moves.ts';
import { QUAD_CLIPS } from './quad-statuses.ts';

/** The frame map of the moves of the quadruped. */
export const quadMoveFrame = moveFrames(QUAD_MOVE_CLIPS);

/** The motion and the frame that a quadruped shows now. */
export const quadMotionFrame = (f: FighterState, ctx: StepContext): MotionFrame<QuadPose> => planFrame(f, ctx, QUAD_CLIPS, quadMoveFrame);

export function quadPoseOf(f: FighterState, ctx: StepContext): QuadSample {
  return sampleLow(f, ctx, QUAD_CLIPS, quadMotionFrame(f, ctx), (motion, frame) => sampleQuad(motion, frame, BODIES[f.bodyType]));
}
