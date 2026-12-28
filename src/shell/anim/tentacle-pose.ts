// Small helpers for the pose data of the tentacle creature. Pure.
// `armL` is on the far side when the fighter faces right, and `armR` is near the camera.

import type { Triple } from '../rig/math.ts';
import type { Turns } from '../rig/sampler.ts';
import { STAND_TIPS, TENTACLE_STANCE, TENTACLE_YAW } from '../rig/tentacle-poses.ts';
import type { FreePose, PlantedPose, TentacleKey, TentaclePose } from '../rig/tentacle-sampler.ts';
import type { ArmChain, LegChain } from '../rig/tentacle-skeleton.ts';
import { w } from './pose.ts';

export type Legs = Pick<TentaclePose, LegChain>;
export type Arms = Pick<TentaclePose, ArmChain>;

/** The stand with changes. */
export const T = (over: Partial<TentaclePose> = {}): TentaclePose => ({ ...TENTACLE_STANCE, ...over });
/** The hips, in metres from their place in the stand. */
export const R = (x = 0, y = 0, yaw = TENTACLE_YAW): TentacleKey['root'] => ({ x, y, yaw });
/** The core turns along the stage. Above 0, its top goes to the front. */
export const tilt = (degrees: number): Turns => [['y', 90 - TENTACLE_YAW], ['x', degrees], ['y', TENTACLE_YAW - 90]];

/** A leg tip at a place from its place in the stand. */
export const step = (leg: LegChain, x: number, y = 0): PlantedPose => {
  const [sx, sy, sz] = STAND_TIPS[leg];
  return { plant: [sx + x, sy + y, sz] };
};
/** The four tips on the floor. `wide` is the factor of their distance from the middle, and `x` moves all of them. */
export function stance(wide = 1, x = 0): Legs {
  const tip = (leg: LegChain): PlantedPose => {
    const [sx, , sz] = STAND_TIPS[leg];
    return { plant: [sx * wide + x, 0, sz * wide] };
  };
  return { legFL: tip('legFL'), legFR: tip('legFR'), legBL: tip('legBL'), legBR: tip('legBR') };
}
/** A chain that holds nothing, from its direction at the core to its direction at the tip. The directions are on the stage. */
export const free = (root: Triple, tip: Triple, grow = 1): FreePose => ({ root: w(...root), tip: w(...tip), grow });
