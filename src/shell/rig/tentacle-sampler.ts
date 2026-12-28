// The pose sampler of the tentacle creature. Pure: no DOM and no Three.js. The same frame always gives the same pose.
// Pose frame: x = the way that the fighter faces on the stage, y = up, z = toward the camera. The floor is y = 0.

import { solveChain, type ChainPose, type HipsAt } from './chain.ts';
import { add, axisAngle, length, lerp, multiply, normalize, rotate, scale, slerp, sub, vec, type Quat, type Triple, type Vec } from './math.ts';
import { keysAt, turns, type Key, type Motion, type Turns } from './sampler.ts';
import { bodyLength, type Body } from './skeleton.ts';
import { mixReach, mixVec, reachShape, type ChainShape, type HeldBody, type ReachPose } from './tentacle-reach.ts';
import {
  CHAIN_NAMES, CORE, eachChain, TENTACLE_CHAINS, TENTACLE_HIPS, TENTACLE_SEGMENTS, tentacleRadius, type ChainName,
} from './tentacle-skeleton.ts';

/** The tip holds a place in the pose frame, in metres of the normal body. The chain bends between the core and that place. */
export interface PlantedPose {
  readonly plant: Triple;
}
/** A chain that holds nothing. */
export interface FreePose extends ChainPose {
  /** The factor of the length. Default 1. */
  readonly grow?: number;
}
type BentPose = PlantedPose | FreePose;
export type LimbPose = BentPose | ReachPose;

export interface TentaclePose extends Readonly<Record<ChainName, LimbPose>> {
  /** The turn of the core about the hips. */
  readonly hips?: Turns;
  /** The factor of the height of the core. The width keeps the volume. Default 1. */
  readonly grow?: number;
}
/** The root y moves the hips from their height in the stand. No part goes through the floor. */
export type TentacleKey = Key<TentaclePose>;
export type TentacleMotion = Motion<TentaclePose>;

export interface ChainSample {
  /** From the root to the tip. */
  readonly points: readonly Vec[];
  /** The length of the chain, in metres. */
  readonly long: number;
  /** The metres across the chain for one metre of a tentacle with the length 1. */
  readonly wide: number;
}

export interface TentacleSample {
  /** The rotation of the core. */
  readonly rot: Quat;
  /** The middle of the core. */
  readonly core: Vec;
  /** The factors of the size of the core. */
  readonly coreScale: Triple;
  readonly chains: Readonly<Record<ChainName, ChainSample>>;
}

/** An arm sways one time in this number of frames. The length of a loop must be a multiple of it, or its sway must be 0. */
export const TENTACLE_SWAY_FRAMES = 60;

const UP: Vec = { x: 0, y: 1, z: 0 };
const ZERO: Triple = [0, 0, 0];

function hipsOf(motion: TentacleMotion, f: number, body: Body): HipsAt {
  const { a, b, e } = keysAt(motion, f);
  const leg = bodyLength(body, 'leg');
  return {
    pos: { x: lerp(a.root.x, b.root.x, e) * leg, y: (TENTACLE_HIPS + lerp(a.root.y, b.root.y, e)) * leg, z: 0 },
    rot: multiply(axisAngle('y', lerp(a.root.yaw, b.root.yaw, e)), slerp(turns(a.pose.hips), turns(b.pose.hips), e)),
  };
}

const flat = (v: Vec): Vec => ({ x: v.x, y: 0, z: v.z });

/** Pulls the tip to a target (the FABRIK method of the lab). The root stays, and the segments keep their length. */
function reach(points: readonly Vec[], goal: Vec, segment: number, lowest: readonly number[]): Vec[] {
  const out = [...points];
  const last = out.length - 1;
  const root = out[0] ?? goal;
  const way = sub(goal, root);
  const limit = segment * last * 0.999;
  const target = length(way) > limit ? add(root, scale(normalize(way), limit)) : goal;
  const pull = (i: number, from: number): Vec => {
    const [p, q] = [out[i] ?? root, out[from] ?? root];
    return add(q, scale(normalize(sub(p, q)), segment));
  };
  for (let round = 0; round < 8; round++) {
    out[last] = target;
    for (let i = last - 1; i > 0; i--) {
      const p = pull(i, i + 1);
      out[i] = { ...p, y: Math.max(p.y, lowest[i] ?? 0) };
    }
    for (let i = 1; i <= last; i++) out[i] = pull(i, i - 1);
  }
  return out;
}

/** Lays the parts that are under the floor along the floor. The segments keep their length. `away` goes from the core to the root. */
function layDown(points: readonly Vec[], segment: number, lowest: readonly number[], away: Vec): Vec[] {
  const out: Vec[] = points.slice(0, 1);
  for (let i = 1; i < points.length; i++) {
    const before = out[i - 1] ?? away;
    const dir = normalize(sub(points[i] ?? before, points[i - 1] ?? before));
    const next = add(before, scale(dir, segment));
    const low = lowest[i] ?? 0;
    if (next.y >= low) {
      out.push(next);
      continue;
    }
    const rise = Math.max(-segment, Math.min(segment, low - before.y));
    // A chain that points straight down has no way along the floor, so it goes away from the core.
    const along = normalize(add(flat(dir), scale(away, 0.15)));
    out.push(add(before, { ...scale(along, Math.sqrt(segment * segment - rise * rise)), y: rise }));
  }
  return out;
}

/**
 * The body at frame `f`. `f` can be a fraction. `floor` is the height of the floor in the pose frame: below 0 for a fighter in the air.
 * `held` is the body that the creature holds now. Only a pose with a grip uses it.
 */
export function sampleTentacle(motion: TentacleMotion, f: number, body: Body, floor = 0, held: HeldBody | null = null): TentacleSample {
  const { a, b, e } = keysAt(motion, f);
  const hips = hipsOf(motion, f, body);
  const { rot } = hips;
  const torso = bodyLength(body, 'torso');
  const grow = lerp(a.pose.grow ?? 1, b.pose.grow ?? 1, e);
  const up = torso * grow;
  const across = torso * Math.sqrt(body.thick / grow);
  const onCore = ([x, y, z]: Triple): Vec => add(hips.pos, rotate({ x: x * across, y: y * up, z: z * across }, rot));
  const wideOf = (name: ChainName): number => TENTACLE_CHAINS[name].length * body.thick;

  // The floor rule for the core: the whole body goes up until the core and the roots of the chains are above the floor.
  const core = onCore([0, CORE.at, 0]);
  const upright = rotate(UP, rot).y;
  const half = Math.hypot((CORE.height / 2) * up * upright, CORE.radius * across * Math.sqrt(Math.max(0, 1 - upright * upright)));
  const roots = CHAIN_NAMES.map((name) => onCore(TENTACLE_CHAINS[name].at).y - tentacleRadius(0) * wideOf(name));
  const rise = { x: 0, y: Math.max(0, floor - Math.min(core.y - half, ...roots)), z: 0 };

  const hipsBefore = (frames: number): { hips: HipsAt; frames: number } => {
    const before = Math.max(0, f - frames);
    return { hips: hipsOf(motion, before, body), frames: f - before };
  };
  const chains = eachChain((name): ChainSample => {
    const def = TENTACLE_CHAINS[name];
    const [from, to] = [a.pose[name], b.pose[name]];
    const size = bodyLength(body, def.group);
    const wide = wideOf(name);
    const root = add(onCore(def.at), rise);
    const lows = Array.from({ length: TENTACLE_SEGMENTS + 1 }, (_, i) => floor + tentacleRadius(i / TENTACLE_SEGMENTS) * wide);

    /** The shape between two poses that do not reach. */
    const bent = (first: BentPose, second: BentPose, part: number): ChainShape => {
      // A planted chain bends from its rest shape.
      const shapeOf = (limb: BentPose): FreePose => ('plant' in limb ? def.rest : limb);
      const [shapeA, shapeB] = [shapeOf(first), shapeOf(second)];
      const lengthScale = size * lerp(shapeA.grow ?? 1, shapeB.grow ?? 1, part);
      const long = def.length * lengthScale;
      // The root is already in its place, because the length of a chain does not move it.
      const points = solveChain({ at: ZERO, segments: TENTACLE_SEGMENTS, length: def.length, lag: def.lag }, {
        a: shapeA, b: shapeB, e: part, parent: { pos: root, rot }, lengthScale, hipsBefore, swayPhase: f / TENTACLE_SWAY_FRAMES + def.swayAt,
      });
      const [plantA, plantB] = ['plant' in first ? first.plant : null, 'plant' in second ? second.plant : null];
      const hold = lerp(plantA ? 1 : 0, plantB ? 1 : 0, part);
      if (hold === 0) return { points, long };
      const place = scale(mixVec(vec(plantA ?? plantB ?? ZERO), vec(plantB ?? plantA ?? ZERO), part), size);
      const planted = reach(points, { ...place, y: Math.max(place.y, lows.at(-1) ?? 0) }, long / TENTACLE_SEGMENTS, lows);
      return { points: points.map((p, i) => mixVec(p, planted[i] ?? p, hold)), long };
    };
    const single = (limb: LimbPose): ChainShape => ('to' in limb ? reachShape(root, limb, size, held) : bent(limb, limb, 0));
    const shapeNow = (): ChainShape => {
      if (!('to' in from) && !('to' in to)) return bent(from, to, e);
      const between = 'to' in from && 'to' in to ? mixReach(from, to, e) : null;
      if (between) return reachShape(root, between, size, held);
      const [first, second] = [single(from), single(to)];
      return { points: first.points.map((p, i) => mixVec(p, second.points[i] ?? p, e)), long: lerp(first.long, second.long, e) };
    };
    const { points, long } = shapeNow();
    return { points: layDown(points, long / TENTACLE_SEGMENTS, lows, normalize(flat(sub(root, add(hips.pos, rise))))), long, wide };
  });
  return { rot, core: add(core, rise), coreScale: [across, up, across], chains };
}
