// The pose of a slime fighter for a core state. Pure: the same state always gives the same pose.

import type { FighterState, StepContext } from '../../core/index.ts';
import { BODIES } from '../rig/skeleton.ts';
import { sampleSlime, type SlimeMotion, type SlimeSample } from '../rig/slime-sampler.ts';
import { clockFrame, statusClip } from './animate.ts';
import { SLIME_CLIPS } from './slime-statuses.ts';

/** The motion and the frame that a slime shows now. Its moves have no clips yet: they show the clip of the status. */
export function slimeMotionFrame(f: FighterState, ctx: StepContext): { motion: SlimeMotion; frame: number } {
  const clip = statusClip(f, SLIME_CLIPS);
  return { motion: clip.motion, frame: clockFrame(clip, f, ctx) };
}

export function slimePoseOf(f: FighterState, ctx: StepContext): SlimeSample {
  const { motion, frame } = slimeMotionFrame(f, ctx);
  return sampleSlime(motion, frame, BODIES[f.bodyType]);
}
