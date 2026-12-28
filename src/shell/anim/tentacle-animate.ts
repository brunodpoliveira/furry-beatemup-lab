// The pose of a tentacle fighter for a core state. Pure: the same state always gives the same pose.

import { hurtBox, type FighterState, type StepContext } from '../../core/index.ts';
import { BODIES } from '../rig/skeleton.ts';
import { sampleTentacle, type TentacleMotion, type TentacleSample } from '../rig/tentacle-sampler.ts';
import { tentacleHeight } from '../rig/tentacle-skeleton.ts';
import { clockFrame, statusClip } from './animate.ts';
import { TENTACLE_CLIPS } from './tentacle-statuses.ts';

/** The motion and the frame that a tentacle creature shows now. Its moves have no clips yet: they show the clip of the status. */
export function tentacleMotionFrame(f: FighterState, ctx: StepContext): { motion: TentacleMotion; frame: number } {
  const clip = statusClip(f, TENTACLE_CLIPS);
  return { motion: clip.motion, frame: clockFrame(clip, f, ctx) };
}

/** The height of the floor in the pose frame. The model has the size of the standing box, so this height has the same scale. */
function floorOf(f: FighterState, ctx: StepContext): number {
  if (f.grounded) return 0;
  const box = hurtBox({ ...f, grounded: true }, ctx);
  return (-f.pos.y * tentacleHeight(BODIES[f.bodyType])) / (box.y1 - box.y0);
}

export function tentaclePoseOf(f: FighterState, ctx: StepContext): TentacleSample {
  const { motion, frame } = tentacleMotionFrame(f, ctx);
  return sampleTentacle(motion, frame, BODIES[f.bodyType], floorOf(f, ctx));
}
