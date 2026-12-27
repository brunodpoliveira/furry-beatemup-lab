// The key poses of the biped. Pure data. Task 0202 adds the poses of each status and move.

import type { Direction, Motion, Pose } from './sampler.ts';

const d = (x: number, y: number, z: number): Direction => ({ d: [x, y, z] });

/** The fighting stance of the lab. The left foot is in front. */
export const STANCE: Pose = {
  spine: [['x', 6]], chest: [['x', 6]], neck: [['x', -6]], head: [['y', 28]],
  upperArmL: d(0.1, -0.8, 0.55), forearmL: d(0.35, 0.7, 0.6),
  upperArmR: d(-0.3, -0.9, 0.15), forearmR: d(0.3, 0.85, 0.45),
  thighL: d(0.25, -0.9, 0.33), shinL: d(0.05, -1, -0.12), footL: d(0.57, -0.12, 0.82),
  thighR: d(-0.22, -0.93, -0.15), shinR: d(-0.12, -0.9, -0.4), footR: d(-0.35, -0.15, 0.9),
  tail1: d(0, -0.3, -1), tail2: d(0, 0.25, -1),
};

/** The one standing pose. The model gets its size and its floor height from this pose. */
export const STAND: Motion = {
  name: 'stand',
  keys: [{ f: 0, root: { x: 0, y: -0.06, yaw: 55 }, pose: STANCE }],
};
