// The pose of a slime fighter for a core state. Pure: the same state always gives the same pose.

import type { FighterState, StepContext } from '../../core/index.ts';
import { BODIES } from '../rig/skeleton.ts';
import { sampleSlime, type SlimePose, type SlimeSample } from '../rig/slime-sampler.ts';
import { swell, type Swallowed } from '../rig/slime-swell.ts';
import { moveFrames, planFrame, sampleLow, type MotionFrame } from './animate.ts';
import { SLIME_MOVE_CLIPS } from './slime-moves.ts';
import { SLIME_CLIPS } from './slime-statuses.ts';

/** The frame map of the moves of the slime. */
export const slimeMoveFrame = moveFrames(SLIME_MOVE_CLIPS);

/** The motion and the frame that a slime shows now. */
export const slimeMotionFrame = (f: FighterState, ctx: StepContext): MotionFrame<SlimePose> => planFrame(f, ctx, SLIME_CLIPS, slimeMoveFrame);

/** `inside` is the target that the slime holds in its body, or null. */
export function slimePoseOf(f: FighterState, ctx: StepContext, inside: Swallowed | null = null): SlimeSample {
  const s = sampleLow(f, ctx, SLIME_CLIPS, slimeMotionFrame(f, ctx), (motion, frame) => sampleSlime(motion, frame, BODIES[f.bodyType]));
  return inside ? swell(s, inside) : s;
}
