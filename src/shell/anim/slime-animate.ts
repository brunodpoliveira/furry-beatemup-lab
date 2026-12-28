// The pose of a slime fighter for a core state. Pure: the same state always gives the same pose.

import type { FighterState, StepContext } from '../../core/index.ts';
import { BODIES } from '../rig/skeleton.ts';
import { sampleSlime, type SlimePose, type SlimeSample } from '../rig/slime-sampler.ts';
import { planFrame, type MotionFrame } from './animate.ts';
import { SLIME_CLIPS } from './slime-statuses.ts';

/** The motion and the frame that a slime shows now. Its moves have no clips yet: they show the clip of the status. */
export const slimeMotionFrame = (f: FighterState, ctx: StepContext): MotionFrame<SlimePose> => planFrame(f, ctx, SLIME_CLIPS);

export function slimePoseOf(f: FighterState, ctx: StepContext): SlimeSample {
  const { motion, frame } = slimeMotionFrame(f, ctx);
  return sampleSlime(motion, frame, BODIES[f.bodyType]);
}
