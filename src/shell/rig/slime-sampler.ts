// The pose sampler of the slime. Pure: no DOM and no Three.js. The same frame always gives the same pose.
// Pose frame: x = the way that the fighter faces on the stage, y = up, z = toward the camera. The floor is y = 0.

import { solveChain, type ChainPose, type HipsAt } from './chain.ts';
import { add, axisAngle, lerp, multiply, rotate, slerp, type Quat, type Vec } from './math.ts';
import { keysAt, turns, type Key, type Motion, type Turns } from './sampler.ts';
import { bodyLength, type Body } from './skeleton.ts';
import { samplePod, type PodSample, type SlimePod } from './slime-pod.ts';
import { SLIME_BASE, SLIME_BODY, SLIME_HEIGHT } from './slime-skeleton.ts';

export interface SlimePose {
  /** The way of the body from the base to the top. */
  readonly body: ChainPose;
  /** The turn of the whole body about its middle, for a body in the air. */
  readonly turn?: Turns;
  /** The factor of the height. Below 1 is a squash, above 1 is a stretch. Default 1. */
  readonly grow?: number;
  /** The factor of the width. Default: the width that keeps the volume. */
  readonly fat?: number;
  /** The factor of the width of the base. Default: `fat`. */
  readonly base?: number;
  /** The factor of the width at the top, on `fat`. Below 1, the body is a drop. Default 1. */
  readonly top?: number;
  /** The height of the lowest part over the floor, for a fighter on the ground. Default 0. */
  readonly lift?: number;
  /** The part that the body pushes out. Default: none. */
  readonly pod?: SlimePod;
}
/** The root y moves the body in the air only. On the ground, the lowest part is `lift` over the floor. */
export type SlimeKey = Key<SlimePose>;
export type SlimeMotion = Motion<SlimePose>;

export interface SlimeSample {
  /** The points of the body, from the top of the base to the top of the head. */
  readonly points: readonly Vec[];
  /** The rotation of the base. */
  readonly rot: Quat;
  /** The metres along the body for one metre of the skeleton. */
  readonly long: number;
  /** The metres across the body for one metre of the skeleton, at each point. */
  readonly wide: readonly number[];
  readonly lift: number;
  /** Null: nothing comes out of the body. */
  readonly pod: PodSample | null;
}

/** The body sways one time in this number of frames. The length of a loop must be a multiple of it, or its sway must be 0. */
export const SLIME_SWAY_FRAMES = 60;

/** The factors of a pose, with their default values. */
function shapeOf(pose: SlimePose): { grow: number; fat: number; base: number; top: number } {
  const grow = pose.grow ?? 1;
  const fat = pose.fat ?? 1 / Math.sqrt(grow);
  return { grow, fat, base: pose.base ?? fat, top: pose.top ?? 1 };
}

/** The top of the base. The body turns about its middle. */
function rootOf(motion: SlimeMotion, f: number, body: Body): HipsAt {
  const { a, b, e } = keysAt(motion, f);
  const size = bodyLength(body, 'torso');
  const long = lerp(shapeOf(a.pose).grow, shapeOf(b.pose).grow, e) * size;
  const rot = multiply(axisAngle('y', lerp(a.root.yaw, b.root.yaw, e)), slerp(turns(a.pose.turn), turns(b.pose.turn), e));
  const middle = { x: lerp(a.root.x, b.root.x, e) * size, y: lerp(a.root.y, b.root.y, e) * size + (SLIME_HEIGHT * long) / 2, z: 0 };
  return { pos: add(middle, rotate({ x: 0, y: (SLIME_BASE - SLIME_HEIGHT / 2) * long, z: 0 }, rot)), rot };
}

/** The body at frame `f`. `f` can be a fraction. */
export function sampleSlime(motion: SlimeMotion, f: number, body: Body): SlimeSample {
  const { a, b, e } = keysAt(motion, f);
  const [from, to] = [shapeOf(a.pose), shapeOf(b.pose)];
  const size = bodyLength(body, 'torso');
  const long = lerp(from.grow, to.grow, e) * size;
  const root = rootOf(motion, f, body);
  const points = solveChain(SLIME_BODY, {
    a: a.pose.body, b: b.pose.body, e, parent: root, swayPhase: f / SLIME_SWAY_FRAMES, lengthScale: long,
    hipsBefore: (frames) => {
      const before = Math.max(0, f - frames);
      return { hips: rootOf(motion, before, body), frames: f - before };
    },
  });
  const across = size * Math.sqrt(body.thick);
  const [fat, base, top] = [lerp(from.fat, to.fat, e), lerp(from.base, to.base, e), lerp(from.top, to.top, e)];
  const wide = points.map((_, k) => across * (k === 0 ? base : fat * lerp(1, top, k / SLIME_BODY.segments)));
  return {
    points, rot: root.rot, long, wide, lift: lerp(a.pose.lift ?? 0, b.pose.lift ?? 0, e) * size,
    pod: samplePod(a.pose.pod, b.pose.pod, e, f, size),
  };
}
