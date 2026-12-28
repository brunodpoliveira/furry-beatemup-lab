// The chain of the lab: a row of equal segments on a parent joint, for a tail. Pure: no DOM and no Three.js.
// A key pose gives the direction at the root and the direction at the tip. The segments bend from one to the other.
// Each segment follows the hips of some frames before, so the chain trails behind a turn. It has no physics state.

import { add, axisAngle, between, IDENTITY, invert, multiply, normalize, rotate, scale, slerp, sub, vec, type Quat, type Triple, type Vec } from './math.ts';
import type { Direction } from './sampler.ts';

export interface ChainDef {
  /** The place of the root in the frame of the parent joint. */
  readonly at: Triple;
  readonly segments: number;
  /** The full length in metres. */
  readonly length: number;
  /** Segment i follows the hips of `lag * (i + 1)` frames before. */
  readonly lag: number;
}

export interface ChainPose {
  readonly root: Direction;
  readonly tip: Direction;
  /** The swing up and down, in degrees at the tip. Default 0. The camera sees the fighter from the side. */
  readonly sway?: number;
  /** The part of the lag that the chain keeps in this pose. 0: it turns with the hips at once, for a blow with the tail. Default 1. */
  readonly lag?: number;
}

export interface HipsAt {
  readonly pos: Vec;
  readonly rot: Quat;
}

export interface ChainState {
  readonly a: ChainPose;
  readonly b: ChainPose;
  /** The eased part of the way from `a` to `b`. */
  readonly e: number;
  readonly parent: HipsAt;
  /** The hips of a number of frames before now, and that number. It is smaller at the start of a motion. */
  hipsBefore(frames: number): { readonly hips: HipsAt; readonly frames: number };
  /** The place in the round of the sway, from 0 to 1. */
  readonly swayPhase: number;
  readonly lengthScale: number;
}

/** How strongly the motion of the hips drags the chain. The lab value. */
const DRAG = 5;

function mix(a: Direction, b: Direction, e: number, toParent: Quat): Vec {
  const local = (d: Direction): Vec => ('w' in d ? rotate(normalize(vec(d.w)), toParent) : normalize(vec(d.d)));
  return normalize(add(scale(local(a), 1 - e), scale(local(b), e)));
}

/** The points of the chain, from the root to the tip. There is one more point than segments. */
export function solveChain(def: ChainDef, { a, b, e, parent, hipsBefore, swayPhase, lengthScale }: ChainState): Vec[] {
  const toParent = invert(parent.rot);
  const root = mix(a.root, b.root, e, toParent);
  const bend = between(root, mix(a.tip, b.tip, e, toParent));
  const sway = (a.sway ?? 0) * (1 - e) + (b.sway ?? 0) * e;
  const lag = def.lag * ((a.lag ?? 1) * (1 - e) + (b.lag ?? 1) * e);
  const segment = (def.length * lengthScale) / def.segments;
  const now = hipsBefore(0).hips;
  const points = [add(parent.pos, rotate(scale(vec(def.at), lengthScale), parent.rot))];
  for (let i = 0; i < def.segments; i++) {
    const t = def.segments > 1 ? i / (def.segments - 1) : 0;
    let dir = rotate(root, slerp(IDENTITY, bend, t));
    if (sway !== 0) dir = rotate(dir, axisAngle('x', sway * (0.3 + 0.7 * t) * Math.sin(2 * Math.PI * (swayPhase - t / 2))));
    dir = rotate(dir, parent.rot);
    const { hips: old, frames } = hipsBefore(lag * (i + 1));
    // The turn of the hips that this segment did not make yet, and the drag against the motion.
    dir = rotate(dir, multiply(old.rot, invert(now.rot)));
    dir = normalize(add(dir, scale(sub(now.pos, old.pos), -DRAG / Math.max(1, frames))));
    points.push(add(points[i] ?? parent.pos, scale(dir, segment)));
  }
  return points;
}
