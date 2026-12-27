// The biped skeleton and the body types, from the lab. Pure: no DOM and no Three.js.
// Body frame: x = left of the character, y = up, z = forward. Lengths are metres.

import type { BodyType } from '../../content/schema.ts';
import { normalize, vec, type Triple, type Vec } from './math.ts';

type Side = 'L' | 'R';
type SidedJoint = 'upperArm' | 'forearm' | 'hand' | 'handEnd' | 'thigh' | 'shin' | 'foot' | 'toe';

/** The joints that take a rotation from the pose. Each one comes after its parent. */
export type TorsoJoint = 'hips' | 'spine' | 'chest' | 'neck' | 'head';
/** The joints that take a direction from the pose. */
export type LimbJoint = 'tail1' | 'tail2' | `${'upperArm' | 'forearm' | 'hand' | 'thigh' | 'shin' | 'foot'}${Side}`;
/** The ends of the last bones. They have a position and no rotation. */
export type EndJoint = 'headTop' | 'tailEnd' | `${'handEnd' | 'toe'}${Side}`;
export type RotJoint = TorsoJoint | LimbJoint;
export type Joint = RotJoint | EndJoint;

/** The length groups of the bones. A body type scales each group. */
export type LengthGroup = 'torso' | 'neck' | 'head' | 'shoulder' | 'hipw' | 'arm' | 'hand' | 'leg' | 'foot' | 'tail';

export interface JointDef {
  readonly parent: RotJoint | null;
  /** The offset from the parent, in the frame of the parent. */
  readonly offset: Triple;
  readonly group?: LengthGroup;
  /** The group of the x part of the offset, when it is not `group`. */
  readonly widthGroup?: LengthGroup;
}

export interface Limb {
  readonly joint: LimbJoint;
  /** The torso joint that gives the frame of the direction. */
  readonly ref: TorsoJoint;
  readonly child: Joint;
}

function sided(side: Side): Record<`${SidedJoint}${Side}`, JointDef> {
  const x = side === 'L' ? 1 : -1;
  const defs: Record<SidedJoint, JointDef> = {
    upperArm: { parent: 'chest', offset: [0.18 * x, 0.18, 0], group: 'torso', widthGroup: 'shoulder' },
    forearm: { parent: `upperArm${side}`, offset: [0.27 * x, 0, 0], group: 'arm' },
    hand: { parent: `forearm${side}`, offset: [0.25 * x, 0, 0], group: 'arm' },
    handEnd: { parent: `hand${side}`, offset: [0.11 * x, 0, 0], group: 'hand' },
    thigh: { parent: 'hips', offset: [0.1 * x, -0.06, 0], group: 'torso', widthGroup: 'hipw' },
    shin: { parent: `thigh${side}`, offset: [0, -0.43, 0], group: 'leg' },
    foot: { parent: `shin${side}`, offset: [0, -0.42, 0], group: 'leg' },
    toe: { parent: `foot${side}`, offset: [0, -0.05, 0.17], group: 'foot' },
  };
  return Object.fromEntries(Object.entries(defs).map(([name, def]) => [name + side, def])) as Record<`${SidedJoint}${Side}`, JointDef>;
}

export const SKELETON: Readonly<Record<Joint, JointDef>> = {
  hips: { parent: null, offset: [0, 0, 0] },
  spine: { parent: 'hips', offset: [0, 0.12, 0], group: 'torso' },
  chest: { parent: 'spine', offset: [0, 0.16, 0], group: 'torso' },
  neck: { parent: 'chest', offset: [0, 0.24, 0], group: 'torso' },
  head: { parent: 'neck', offset: [0, 0.07, 0], group: 'neck' },
  headTop: { parent: 'head', offset: [0, 0.24, 0], group: 'head' },
  tail1: { parent: 'hips', offset: [0, 0.02, -0.1], group: 'torso' },
  tail2: { parent: 'tail1', offset: [0, -0.06, -0.26], group: 'tail' },
  tailEnd: { parent: 'tail2', offset: [0, 0.06, -0.28], group: 'tail' },
  ...sided('L'),
  ...sided('R'),
};

export const TORSO: readonly TorsoJoint[] = ['hips', 'spine', 'chest', 'neck', 'head'];

const limbsOf = (s: Side): Limb[] => [
  { joint: `upperArm${s}`, ref: 'chest', child: `forearm${s}` },
  { joint: `forearm${s}`, ref: 'chest', child: `hand${s}` },
  { joint: `hand${s}`, ref: 'chest', child: `handEnd${s}` },
  { joint: `thigh${s}`, ref: 'hips', child: `shin${s}` },
  { joint: `shin${s}`, ref: 'hips', child: `foot${s}` },
  { joint: `foot${s}`, ref: 'hips', child: `toe${s}` },
];
/** Each limb comes after its parent. */
export const LIMBS: readonly Limb[] = [
  { joint: 'tail1', ref: 'hips', child: 'tail2' },
  { joint: 'tail2', ref: 'hips', child: 'tailEnd' },
  ...limbsOf('L'),
  ...limbsOf('R'),
];
export const ENDS: readonly EndJoint[] = ['headTop', 'tailEnd', 'handEndL', 'handEndR', 'toeL', 'toeR'];

/** The scale of the bones for a body type. A group that is not in `len` has the scale 1. */
export interface Body {
  readonly len: Readonly<Partial<Record<LengthGroup, number>>>;
  readonly thick: number;
  readonly headScale: number;
}

export const BODIES: Readonly<Record<BodyType, Body>> = {
  normal: { len: {}, thick: 1, headScale: 1 },
  cub: {
    len: { torso: 0.62, neck: 0.7, head: 0.9, shoulder: 0.62, hipw: 0.65, arm: 0.58, hand: 0.72, leg: 0.55, foot: 0.68, tail: 0.6 },
    thick: 0.82, headScale: 0.9,
  },
  large: {
    len: { torso: 1.12, neck: 1, head: 1.05, shoulder: 1.32, hipw: 1.25, arm: 1.08, hand: 1.2, leg: 1.04, foot: 1.15, tail: 1.1 },
    thick: 1.42, headScale: 1.05,
  },
};

export const bodyLength = (body: Body, group: LengthGroup): number => body.len[group] ?? 1;

/** The offset of a joint from its parent for a body type. */
export function scaledOffset(joint: Joint, body: Body): Vec {
  const { offset, group, widthGroup } = SKELETON[joint];
  const l = group ? bodyLength(body, group) : 1;
  const w = widthGroup ? bodyLength(body, widthGroup) : l;
  return { x: offset[0] * w, y: offset[1] * l, z: offset[2] * l };
}

/** The direction of a limb bone when its rotation is zero. */
export function restDirection(limb: Limb): Vec {
  return normalize(vec(SKELETON[limb.child].offset));
}

/** The height of the hips when the legs are straight. */
export function hipsHeight(body: Body): number {
  return 0.045 + 0.85 * bodyLength(body, 'leg') + 0.06 * bodyLength(body, 'torso');
}
