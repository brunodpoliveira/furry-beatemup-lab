// Small helpers for the pose data of the quadruped. Pure.
// Turns about x: above 0, the front goes down. The right side of the body is near the camera when it faces right.
// A paw target is in metres from the place of the paw in the stand. Leg directions are for a body that does not stand.

import { QUAD_STANCE, QUAD_YAW } from '../rig/quad-poses.ts';
import type { LegPose, QuadKey, QuadPose } from '../rig/quad-sampler.ts';
import type { LegName } from '../rig/quad-skeleton.ts';
import type { Turns } from '../rig/sampler.ts';

export type Legs = Readonly<Record<LegName, LegPose>>;

/** The stand with changes. */
export const Q = (over: Partial<QuadPose> = {}): QuadPose => ({ ...QUAD_STANCE, ...over });
/** The hips: metres from their place in the stand with straight legs. */
export const R = (x = 0, y = 0, yaw = QUAD_YAW): QuadKey['root'] => ({ x, y, yaw });
export const pitch = (degrees: number): Turns => [['x', degrees]];
export const legs = (frontL: LegPose, frontR: LegPose, rearL: LegPose, rearR: LegPose): Legs => ({ frontL, frontR, rearL, rearR });
