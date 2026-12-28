// The standing pose of the tentacle creature. Pure data. The other poses are in `src/shell/anim/tentacle-statuses.ts`.

import type { Triple } from './math.ts';
import type { TentacleMotion, TentaclePose } from './tentacle-sampler.ts';
import type { LegChain } from './tentacle-skeleton.ts';

/** The place of each leg tip on the floor in the stand: x the way that the fighter faces, y up, z toward the camera. */
export const STAND_TIPS: Readonly<Record<LegChain, Triple>> = {
  legFL: [0.42, 0, -0.34], legFR: [0.5, 0, 0.36], legBL: [-0.42, 0, -0.32], legBR: [-0.34, 0, 0.38],
};

export const TENTACLE_STANCE: TentaclePose = {
  legFL: { plant: STAND_TIPS.legFL },
  legFR: { plant: STAND_TIPS.legFR },
  legBL: { plant: STAND_TIPS.legBL },
  legBR: { plant: STAND_TIPS.legBR },
  // The near arm goes up behind the face, so the camera sees both eyes. These directions are on the stage.
  armL: { root: { w: [0.55, 0.8, -0.3] }, tip: { w: [0.9, -0.6, 0] }, sway: 14 },
  armR: { root: { w: [-0.45, 0.85, 0.35] }, tip: { w: [0.9, 0.15, 0.25] }, sway: 14 },
};

/** The face is between the camera and the way that the fighter faces, so the camera sees both eyes. */
export const TENTACLE_YAW = 58;

/** The one standing pose. The model gets its size from this pose. */
export const TENTACLE_STAND: TentacleMotion = {
  name: 'tentacle stand',
  keys: [{ f: 0, root: { x: 0, y: 0, yaw: TENTACLE_YAW }, pose: TENTACLE_STANCE }],
};
