// The pose of a quadruped fighter for a core state. Pure: the same state always gives the same pose.

import type { FighterState, StepContext } from '../../core/index.ts';
import { sampleQuad, type QuadPose, type QuadSample } from '../rig/quad-sampler.ts';
import type { Motion } from '../rig/sampler.ts';
import { BODIES } from '../rig/skeleton.ts';
import { clockFrame, statusClip } from './animate.ts';
import { QUAD_CLIPS } from './quad-statuses.ts';

/** The motion and the frame that a quadruped shows now. Its moves have no clips yet: they show the clip of the status. */
export function quadMotionFrame(f: FighterState, ctx: StepContext): { motion: Motion<QuadPose>; frame: number } {
  const clip = statusClip(f, QUAD_CLIPS);
  return { motion: clip.motion, frame: clockFrame(clip, f, ctx) };
}

export function quadPoseOf(f: FighterState, ctx: StepContext): QuadSample {
  const { motion, frame } = quadMotionFrame(f, ctx);
  return sampleQuad(motion, frame, BODIES[f.bodyType]);
}
