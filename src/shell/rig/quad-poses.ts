// The standing pose of the quadruped. Pure data. The other poses are in `src/shell/anim/quad-statuses.ts`.

import type { LegName } from './quad-skeleton.ts';
import type { PawTarget, QuadMotion, QuadPose } from './quad-sampler.ts';

/** A paw on the floor, or above it: metres from its place under the body. */
export const paw = (x: number, y = 0, tilt = 0): PawTarget => ({ x, y, tilt });

/** The stand: the far legs are a little in front of the near legs, so the camera sees all four. */
export const STAND_LEGS: Readonly<Record<LegName, PawTarget>> = {
  frontL: paw(0.05), frontR: paw(-0.02), rearL: paw(0.03), rearR: paw(-0.05),
};

export const QUAD_STANCE: QuadPose = {
  neck: [['x', 3]], head: [['x', 2]],
  legs: STAND_LEGS,
  tail: { root: { d: [0, 0.25, -1] }, tip: { d: [0, -0.35, -1] }, sway: 9 },
};

/** The body turns a little to the camera. */
export const QUAD_YAW = 72;

/** The one standing pose. The model gets its size from this pose. */
export const QUAD_STAND: QuadMotion = {
  name: 'quad stand',
  keys: [{ f: 0, root: { x: 0, y: 0, yaw: QUAD_YAW }, pose: QUAD_STANCE }],
};
