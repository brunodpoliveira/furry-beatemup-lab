// The pose sampler of the quadruped. Pure: no DOM and no Three.js. The same frame always gives the same pose.
// Pose frame: x = the way that the fighter faces on the stage, y = up, z = toward the camera. The floor is y = 0.
// The lab gave each leg bone a direction. Here a leg can also give the place of its paw: then the sampler bends the leg.
// So a paw that stands on the floor stays there while the body moves.

import { solveChain, type ChainPose, type HipsAt } from './chain.ts';
import { add, axisAngle, between, invert, length, lerp, multiply, normalize, rotate, scale, slerp, sub, vec, type Quat, type Vec } from './math.ts';
import {
  QUAD_LEGS, QUAD_SKELETON, QUAD_TAIL, QUAD_TORSO, quadHipsHeight, quadOffset,
  type LegDef, type LegName, type QuadJoint, type QuadRotJoint, type QuadTorsoJoint,
} from './quad-skeleton.ts';
import { keysAt, turns, type Direction, type Key, type Motion, type Turns } from './sampler.ts';
import { bodyLength, type Body } from './skeleton.ts';

/** The place of the paw, in metres from its place in the stand: along the stage, and up. */
export interface PawTarget {
  readonly x: number;
  readonly y: number;
  /** The turn of the paw in degrees. 0: the sole is flat. Above 0: the toes point down, and then back. */
  readonly tilt: number;
}
/** The directions of the upper bone, the lower bone and the paw. The body frame of a leg is its shoulder or its hips. */
export type LegDirections = readonly [Direction, Direction, Direction];
export type LegPose = PawTarget | LegDirections;

export interface QuadPose extends Readonly<Partial<Record<QuadTorsoJoint, Turns>>> {
  readonly legs: Readonly<Record<LegName, LegPose>>;
  readonly tail: ChainPose;
  /** The height of the lowest part over the floor, for a fighter on the ground. Default 0. */
  readonly lift?: number;
}
export type QuadKey = Key<QuadPose>;
export type QuadMotion = Motion<QuadPose>;

export interface QuadSample {
  readonly pos: Readonly<Record<QuadJoint, Vec>>;
  readonly rot: Readonly<Record<QuadRotJoint, Quat>>;
  /** The points of the tail, from the root to the tip. */
  readonly tail: readonly Vec[];
  readonly lift: number;
}

/** The height of the ankle in the stand. The shoulders and the hips are 0.56 m high, so the legs bend a little. */
const ANKLE = 0.102;
/** The angle of a flat paw under the horizontal line, in radians. It is the direction of the paw in the skeleton. */
const FLAT = Math.atan2(-QUAD_SKELETON.handEndL.offset[1], QUAD_SKELETON.handEndL.offset[2]);
/** The tail sways one time in this number of frames. The length of a loop must be a multiple of it, or its sway must be 0. */
export const SWAY_FRAMES = 60;

const isTarget = (leg: LegPose): leg is PawTarget => 'tilt' in leg;

/** The upper joint of a leg from the hips when the torso is straight, without its height. */
function stancePlace(leg: LegDef, body: Body): Vec {
  let sum: Vec = { x: 0, y: 0, z: 0 };
  for (let j: QuadJoint | null = leg.joints[0]; j; j = QUAD_SKELETON[j].parent) sum = add(sum, quadOffset(j, body));
  return { ...sum, y: 0 };
}

/** The three directions of a leg whose paw goes to a target. Out of reach, the leg is straight and points to it. */
function bendLeg(leg: LegDef, target: PawTarget, top: Vec, yaw: Quat, body: Body): [Vec, Vec, Vec] {
  const size = bodyLength(body, leg.lengthGroup);
  const ankle = add(rotate(stancePlace(leg, body), yaw), {
    x: target.x * size, y: ANKLE * bodyLength(body, leg.pawGroup) + target.y * size, z: 0,
  });
  const forward = rotate({ x: 0, y: 0, z: 1 }, yaw);
  const upper = length(quadOffset(leg.joints[1], body));
  const lower = length(quadOffset(leg.joints[2], body));
  const way = sub(ankle, top);
  const reach = Math.min(upper + lower - 1e-4, Math.max(Math.abs(upper - lower) + 1e-4, length(way)));
  const dir = normalize(way);
  // The elbow of a front leg points back, and the knee of a rear leg points forward.
  const side = scale(forward, leg.front ? -1 : 1);
  const bend = normalize(sub(side, scale(dir, side.x * dir.x + side.y * dir.y + side.z * dir.z)));
  const cos = (upper * upper + reach * reach - lower * lower) / (2 * upper * reach);
  const upperDir = add(scale(dir, cos), scale(bend, Math.sqrt(Math.max(0, 1 - cos * cos))));
  const lowerDir = scale(sub(scale(dir, reach), scale(upperDir, upper)), 1 / lower);
  const angle = FLAT + (target.tilt * Math.PI) / 180;
  const pawDir = add(scale(forward, Math.cos(angle)), { x: 0, y: -Math.sin(angle), z: 0 });
  return [upperDir, normalize(lowerDir), pawDir];
}

function hipsOf(motion: QuadMotion, f: number, body: Body): HipsAt & { yaw: Quat } {
  const { a, b, e } = keysAt(motion, f);
  const leg = bodyLength(body, 'leg');
  const yaw = axisAngle('y', lerp(a.root.yaw, b.root.yaw, e));
  return {
    pos: { x: lerp(a.root.x, b.root.x, e) * leg, y: quadHipsHeight(body) + lerp(a.root.y, b.root.y, e) * leg, z: 0 },
    rot: multiply(yaw, slerp(turns(a.pose.hips), turns(b.pose.hips), e)),
    yaw,
  };
}

/** The position and the rotation of every joint at frame `f`. `f` can be a fraction. */
export function sampleQuad(motion: QuadMotion, f: number, body: Body): QuadSample {
  const { a, b, e } = keysAt(motion, f);
  const hips = hipsOf(motion, f, body);
  const pos: Partial<Record<QuadJoint, Vec>> = { hips: hips.pos };
  const rot: Partial<Record<QuadRotJoint, Quat>> = { hips: hips.rot };
  const posOf = (j: QuadJoint): Vec => pos[j] ?? missing(j);
  const rotOf = (j: QuadRotJoint): Quat => rot[j] ?? missing(j);
  const place = (j: QuadJoint): Vec => {
    const parent = QUAD_SKELETON[j].parent ?? missing(j);
    return add(posOf(parent), rotate(quadOffset(j, body), rotOf(parent)));
  };

  for (const j of QUAD_TORSO) {
    if (j === 'hips') continue;
    pos[j] = place(j);
    rot[j] = multiply(rotOf(QUAD_SKELETON[j].parent ?? missing(j)), slerp(turns(a.pose[j]), turns(b.pose[j]), e));
  }
  pos.headTop = place('headTop');

  for (const leg of QUAD_LEGS) {
    const [upper, lower, paw] = leg.joints;
    const top = pos[upper] = place(upper);
    const frame = rotOf(leg.ref);
    const toFrame = invert(frame);
    const children = [lower, paw, leg.end] as const;
    const swings = (pose: LegPose): Quat[] => {
      const dirs = isTarget(pose)
        ? bendLeg(leg, pose, top, hips.yaw, body).map((dir) => rotate(dir, toFrame))
        : pose.map((dir) => ('w' in dir ? rotate(normalize(vec(dir.w)), toFrame) : normalize(vec(dir.d))));
      return children.map((child, i) => between(normalize(vec(QUAD_SKELETON[child].offset)), dirs[i] ?? missing(child)));
    };
    const [from, to] = [a.pose.legs[leg.name], b.pose.legs[leg.name]];
    let now: Quat[];
    if (isTarget(from) && isTarget(to)) {
      now = swings({ x: lerp(from.x, to.x, e), y: lerp(from.y, to.y, e), tilt: lerp(from.tilt, to.tilt, e) });
    } else {
      const end = swings(to);
      now = swings(from).map((q, i) => slerp(q, end[i] ?? q, e));
    }
    leg.joints.forEach((j, i) => {
      rot[j] = multiply(frame, now[i] ?? missing(j));
      const child = children[i] ?? missing(j);
      pos[child] = place(child);
    });
  }

  const tail = solveChain(QUAD_TAIL, {
    a: a.pose.tail, b: b.pose.tail, e, parent: hips, swayPhase: f / SWAY_FRAMES, lengthScale: bodyLength(body, 'tail'),
    hipsBefore: (frames) => {
      const before = Math.max(0, f - frames);
      return { hips: hipsOf(motion, before, body), frames: f - before };
    },
  });
  return {
    pos: pos as Record<QuadJoint, Vec>, rot: rot as Record<QuadRotJoint, Quat>, tail,
    lift: lerp(a.pose.lift ?? 0, b.pose.lift ?? 0, e) * bodyLength(body, 'leg'),
  };
}

/** The tables of the skeleton list each parent before its child, so this shows an error in them. */
function missing(joint: QuadJoint): never {
  throw new Error(`the quadruped skeleton has no value for the joint "${joint}" yet`);
}
