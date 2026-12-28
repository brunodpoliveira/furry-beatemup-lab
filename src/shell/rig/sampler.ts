// The pose sampler of the lab, for the biped. Pure: no DOM and no Three.js.
// A motion is data: a list of key poses. The same frame always gives the same pose.
// Pose frame: x = the way that the fighter faces on the stage, y = up, z = toward the camera.

import { add, axisAngle, between, IDENTITY, invert, lerp, multiply, normalize, rotate, scale, slerp, sub, vec, type Axis, type Quat, type Triple, type Vec } from './math.ts';
import { bodyLength, ENDS, hipsHeight, LIMBS, restDirection, scaledOffset, SKELETON, TORSO, type Body, type Joint, type LimbJoint, type RotJoint, type TorsoJoint } from './skeleton.ts';

/** Turns in degrees, in their order. */
export type Turns = readonly (readonly [Axis, number])[];
/** A bone direction: `d` in the body frame (x left, y up, z forward), or `w` in the pose frame. */
export type Direction = { readonly d: Triple } | { readonly w: Triple };
/** A hand with no direction follows its forearm. */
type FollowJoint = 'handL' | 'handR';
export type Pose =
  & Readonly<Partial<Record<TorsoJoint, Turns>>>
  & Readonly<Record<Exclude<LimbJoint, FollowJoint>, Direction>>
  & Readonly<Partial<Record<FollowJoint, Direction>>>;

export type Ease = 'lin' | 'io' | 'out' | 'in';

/** `P` is the pose of the body plan. Default: the biped. */
export interface Key<P = Pose> {
  readonly f: number;
  /** The curve from the key before to this key. Default: `io`. */
  readonly e?: Ease;
  /** x and y move the hips, in metres of the normal body. yaw is in degrees: 0 faces the camera, 90 faces along x. */
  readonly root: {
    readonly x: number;
    readonly y: number;
    readonly yaw: number;
    /** The metres that a biped on the ground goes down into the floor, which hides that part. Default: 0. `sunk` in `anim/ground.ts` uses it. */
    readonly sink?: number;
  };
  readonly pose: P;
}

export interface Motion<P = Pose> {
  readonly name: string;
  /** At least one key, with rising frame numbers. */
  readonly keys: readonly [Key<P>, ...Key<P>[]];
}

export interface Sample {
  readonly pos: Readonly<Record<Joint, Vec>>;
  readonly rot: Readonly<Record<RotJoint, Quat>>;
}

const EASE: Readonly<Record<Ease, (t: number) => number>> = {
  lin: (t) => t,
  io: (t) => t * t * (3 - 2 * t),
  out: (t) => 1 - (1 - t) ** 3,
  in: (t) => t * t,
};

/** Each tail joint follows the hips of some frames before, and the motion of the hips drags it. */
const TAIL_LAG: Readonly<Partial<Record<LimbJoint, number>>> = { tail1: 3, tail2: 7 };
const TAIL_DRAG = 5;

const LIMB_REST = LIMBS.map((limb) => ({ ...limb, rest: restDirection(limb) }));

export const turns = (steps: Turns | undefined): Quat => (steps ?? []).reduce((q, [axis, deg]) => multiply(q, axisAngle(axis, deg)), IDENTITY);

/** The two keys around a frame, and the eased part of the way between them. */
export function keysAt<P>(motion: Motion<P>, f: number): { a: Key<P>; b: Key<P>; e: number } {
  const { keys } = motion;
  let a = keys[0];
  let b = keys[0];
  for (const key of keys.slice(1)) {
    a = b;
    b = key;
    if (f < key.f) break;
  }
  const t = b.f > a.f ? Math.min(1, Math.max(0, (f - a.f) / (b.f - a.f))) : 0;
  return { a, b, e: EASE[b.e ?? 'io'](t) };
}

function hipsOf({ a, b, e }: { a: Key; b: Key; e: number }, body: Body): { pos: Vec; rot: Quat } {
  const leg = bodyLength(body, 'leg');
  return {
    pos: { x: lerp(a.root.x, b.root.x, e) * leg, y: hipsHeight(body) + lerp(a.root.y, b.root.y, e) * leg, z: 0 },
    rot: multiply(axisAngle('y', lerp(a.root.yaw, b.root.yaw, e)), slerp(turns(a.pose.hips), turns(b.pose.hips), e)),
  };
}

function directionOf(pose: Pose, joint: LimbJoint): Direction {
  if (joint === 'handL') return pose.handL ?? pose.forearmL;
  if (joint === 'handR') return pose.handR ?? pose.forearmR;
  return pose[joint];
}

/** The position and the rotation of every joint at frame `f`. `f` can be a fraction. */
export function sample(motion: Motion, f: number, body: Body): Sample {
  const at = keysAt(motion, f);
  const { a, b, e } = at;
  const hips = hipsOf(at, body);
  const pos: Partial<Record<Joint, Vec>> = { hips: hips.pos };
  const rot: Partial<Record<RotJoint, Quat>> = { hips: hips.rot };
  const posOf = (j: Joint): Vec => pos[j] ?? missing(j);
  const rotOf = (j: RotJoint): Quat => rot[j] ?? missing(j);
  const place = (j: Joint): Vec => {
    const parent = SKELETON[j].parent ?? missing(j);
    return add(posOf(parent), rotate(scaledOffset(j, body), rotOf(parent)));
  };

  for (const j of TORSO) {
    if (j === 'hips') continue;
    pos[j] = place(j);
    rot[j] = multiply(rotOf(SKELETON[j].parent ?? missing(j)), slerp(turns(a.pose[j]), turns(b.pose[j]), e));
  }
  for (const { joint, ref, rest } of LIMB_REST) {
    const frame = rotOf(ref);
    const toFrame = invert(frame);
    const swingOf = (key: Key): Quat => {
      const dir = directionOf(key.pose, joint);
      return between(rest, 'w' in dir ? rotate(normalize(vec(dir.w)), toFrame) : normalize(vec(dir.d)));
    };
    let swing = slerp(swingOf(a), swingOf(b), e);
    const lag = TAIL_LAG[joint];
    if (lag !== undefined) {
      const before = Math.max(0, f - lag);
      const old = hipsOf(keysAt(motion, before), body);
      const drag = scale(sub(hips.pos, old.pos), -TAIL_DRAG / Math.max(1, f - before));
      const dir = normalize(add(rotate(rotate(rest, swing), old.rot), drag));
      swing = between(rest, rotate(dir, toFrame));
    }
    pos[joint] = place(joint);
    rot[joint] = multiply(frame, swing);
  }
  for (const j of ENDS) pos[j] = place(j);
  return { pos: pos as Record<Joint, Vec>, rot: rot as Record<RotJoint, Quat> };
}

/** TORSO and LIMBS list each parent before its child, so this shows an error in the skeleton table. */
function missing(joint: Joint): never {
  throw new Error(`the skeleton has no parent for the joint "${joint}" yet`);
}
