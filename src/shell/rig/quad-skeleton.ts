// The quadruped body plan of the lab: its joints, its legs and its tail. Pure data: no DOM and no Three.js.
// Body frame: x = left of the character, y = up, z = forward. Lengths are metres.
// The spine lies along z. The front legs hang from the chest, and the rear legs hang from the hips.

import type { ChainDef } from './chain.ts';
import type { Triple, Vec } from './math.ts';
import { bodyLength, type Body, type LengthGroup, type TorsoJoint } from './skeleton.ts';

type Side = 'L' | 'R';
export type QuadTorsoJoint = TorsoJoint;
/** The leg joints keep the names of the biped: the front leg is its arm. */
export type QuadLimbJoint = `${'upperArm' | 'forearm' | 'hand' | 'thigh' | 'shin' | 'foot'}${Side}`;
export type QuadEndJoint = 'headTop' | `${'handEnd' | 'toe'}${Side}`;
export type QuadRotJoint = QuadTorsoJoint | QuadLimbJoint;
export type QuadJoint = QuadRotJoint | QuadEndJoint;

export interface QuadJointDef {
  readonly parent: QuadRotJoint | null;
  /** The offset from the parent, in the frame of the parent. */
  readonly offset: Triple;
  readonly group?: LengthGroup;
  /** The group of the x part of the offset, when it is not `group`. */
  readonly widthGroup?: LengthGroup;
}

type SidedJoint = 'upperArm' | 'forearm' | 'hand' | 'handEnd' | 'thigh' | 'shin' | 'foot' | 'toe';

function sided(side: Side): Record<`${SidedJoint}${Side}`, QuadJointDef> {
  const x = side === 'L' ? 1 : -1;
  const defs: Record<SidedJoint, QuadJointDef> = {
    upperArm: { parent: 'chest', offset: [0.09 * x, -0.06, 0.04], group: 'torso', widthGroup: 'shoulder' },
    forearm: { parent: `upperArm${side}`, offset: [0, -0.24, -0.03], group: 'arm' },
    hand: { parent: `forearm${side}`, offset: [0, -0.22, 0.02], group: 'arm' },
    handEnd: { parent: `hand${side}`, offset: [0, -0.06, 0.05], group: 'hand' },
    thigh: { parent: 'hips', offset: [0.09 * x, -0.04, -0.02], group: 'torso', widthGroup: 'hipw' },
    shin: { parent: `thigh${side}`, offset: [0, -0.24, 0.06], group: 'leg' },
    foot: { parent: `shin${side}`, offset: [0, -0.22, -0.08], group: 'leg' },
    toe: { parent: `foot${side}`, offset: [0, -0.07, 0.06], group: 'foot' },
  };
  return Object.fromEntries(Object.entries(defs).map(([name, def]) => [name + side, def])) as Record<`${SidedJoint}${Side}`, QuadJointDef>;
}

export const QUAD_SKELETON: Readonly<Record<QuadJoint, QuadJointDef>> = {
  hips: { parent: null, offset: [0, 0, 0] },
  spine: { parent: 'hips', offset: [0, 0.02, 0.22], group: 'torso' },
  chest: { parent: 'spine', offset: [0, 0, 0.24], group: 'torso' },
  neck: { parent: 'chest', offset: [0, 0.1, 0.14], group: 'torso' },
  head: { parent: 'neck', offset: [0, 0.12, 0.12], group: 'neck' },
  headTop: { parent: 'head', offset: [0, -0.03, 0.22], group: 'head' },
  ...sided('L'),
  ...sided('R'),
};

export const QUAD_TORSO: readonly QuadTorsoJoint[] = ['hips', 'spine', 'chest', 'neck', 'head'];

export type LegName = 'frontL' | 'frontR' | 'rearL' | 'rearR';
export interface LegDef {
  readonly name: LegName;
  readonly front: boolean;
  /** 1 for the left side, -1 for the right side. */
  readonly side: 1 | -1;
  /** The torso joint that holds the leg. */
  readonly ref: 'chest' | 'hips';
  /** The upper bone, the lower bone and the paw. */
  readonly joints: readonly [QuadLimbJoint, QuadLimbJoint, QuadLimbJoint];
  readonly end: QuadEndJoint;
  readonly lengthGroup: LengthGroup;
  readonly pawGroup: LengthGroup;
}
const legsOf = (s: Side): LegDef[] => {
  const side = s === 'L' ? 1 : -1;
  return [
    { name: `front${s}`, front: true, side, ref: 'chest', joints: [`upperArm${s}`, `forearm${s}`, `hand${s}`], end: `handEnd${s}`, lengthGroup: 'arm', pawGroup: 'hand' },
    { name: `rear${s}`, front: false, side, ref: 'hips', joints: [`thigh${s}`, `shin${s}`, `foot${s}`], end: `toe${s}`, lengthGroup: 'leg', pawGroup: 'foot' },
  ];
};
export const QUAD_LEGS: readonly LegDef[] = [...legsOf('L'), ...legsOf('R')];

export const QUAD_TAIL: ChainDef = { at: [0, 0.05, -0.08], segments: 5, length: 0.5, lag: 2 };

export function quadOffset(joint: QuadJoint, body: Body): Vec {
  const { offset, group, widthGroup } = QUAD_SKELETON[joint];
  const l = group ? bodyLength(body, group) : 1;
  const w = widthGroup ? bodyLength(body, widthGroup) : l;
  return { x: offset[0] * w, y: offset[1] * l, z: offset[2] * l };
}

/** The height of the hips when the four legs stand. */
export const quadHipsHeight = (body: Body): number => 0.56 * bodyLength(body, 'leg') + 0.04 * bodyLength(body, 'torso');
