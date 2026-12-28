// Small helpers for the pose data. Pure.
// The left foot is in front. The right side is near the camera when the fighter faces right.

import { STANCE } from '../rig/poses.ts';
import type { Direction, Key, Pose } from '../rig/sampler.ts';

/** A direction in the body frame: x left, y up, z forward. */
export const d = (x: number, y: number, z: number): Direction => ({ d: [x, y, z] });
/** A direction on the stage: x the way that the fighter faces, y up, z toward the camera. */
export const w = (x: number, y: number, z: number): Direction => ({ w: [x, y, z] });

/** The stance with changes. */
export const P = (over: Partial<Pose> = {}): Pose => ({ ...STANCE, ...over });

/**
 * The hips. On the ground, `y` is the height of the lowest part above the floor.
 * In the air, `y` moves the hips from the height of straight legs.
 */
export const R = (x = 0, y = 0, yaw = 55): Key['root'] => ({ x, y, yaw });
/** The hips of a body on the ground that is `sink` metres in the floor. */
export const inFloor = (sink: number, x = 0, yaw = 55): Key['root'] => ({ x, y: 0, yaw, sink });
