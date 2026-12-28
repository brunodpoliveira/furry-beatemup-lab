// The standing pose of the slime. Pure data. The other poses are in `src/shell/anim/slime-statuses.ts`.

import type { SlimeMotion, SlimePose } from './slime-sampler.ts';

export const SLIME_STANCE: SlimePose = { body: { root: { d: [0, 1, 0] }, tip: { d: [0, 1, 0] } } };

/** The face is between the camera and the way that the fighter faces, so the camera sees both eyes. */
export const SLIME_YAW = 48;

/** The one standing pose. The model gets its size from this pose. */
export const SLIME_STAND: SlimeMotion = {
  name: 'slime stand',
  keys: [{ f: 0, root: { x: 0, y: 0, yaw: SLIME_YAW }, pose: SLIME_STANCE }],
};
