// The reach of a tentacle: one smooth curve from its root to a place, or to a body that it holds and closes around.
// Pure: no DOM and no Three.js. The chain has the length of the curve, so a limb can stretch.

import { add, length, lerp, scale, sub, vec, type Triple, type Vec } from './math.ts';
import { TENTACLE_SEGMENTS } from './tentacle-skeleton.ts';

export interface Grip {
  /** The side of the body where the chain passes: 1 is the side of the camera. */
  readonly side: 1 | -1;
  /** The height of the coil from the middle of the body, in metres. */
  readonly lift: number;
}

/**
 * The tip is at a place in the pose frame, in metres of the normal body. The chain stretches or shrinks to the length of its curve.
 * A blow uses this pose, so its tip is exact on its tick.
 */
export interface ReachPose {
  readonly to: Triple;
  /** Moves the two control points of the curve away from the straight line, in metres. The second one is nearer to the tip. Default: straight. */
  readonly bend?: readonly [Triple, Triple];
  /** With a held body, the chain goes to that body in place of `to`, and its end closes around it. */
  readonly grip?: Grip;
}

/** The body that the creature holds, in metres of the pose frame. */
export interface HeldBody {
  /** The middle of the body. */
  readonly at: Vec;
  readonly radius: number;
}

/** The points of a chain before the floor rule, and its length. */
export interface ChainShape {
  readonly points: readonly Vec[];
  readonly long: number;
}

/** The straight parts of a curve and of a coil. They are much shorter than a segment. */
const CURVE_STEPS = 40;
const COIL_STEPS = 16;
/** The coil goes around the held body for this part of a full turn. It starts where the chain touches the body. */
const COIL = 0.45;
/** The coil presses into the body box, because the body of a fighter does not fill its box. */
const PRESS = 0.75;
const STRAIGHT: readonly [Triple, Triple] = [[0, 0, 0], [0, 0, 0]];

export const mixVec = (a: Vec, b: Vec, t: number): Vec => add(a, scale(sub(b, a), t));
const parts = (count: number): number[] => Array.from({ length: count }, (_, i) => (i + 1) / count);

/** The rounds that make the segments equal. After them, the tip is less than a few millimetres from its place. */
const EVEN_ROUNDS = 5;

/** Puts the points of a chain on a fine line of points, with segments of nearly one length. */
function spread(line: readonly Vec[], start: Vec): ChainShape {
  const at = [0];
  line.slice(1).forEach((p, i) => at.push((at[i] ?? 0) + length(sub(p, line[i] ?? p))));
  const total = at.at(-1) ?? 0;
  const pointsAt = (steps: readonly number[]): Vec[] => {
    let [k, want] = [0, 0];
    return [start, ...steps.map((step): Vec => {
      want += step;
      while (k < line.length - 2 && (at[k + 1] ?? 0) < want) k += 1;
      const [from, to] = [at[k] ?? 0, at[k + 1] ?? 0];
      const p = line[k] ?? start;
      return mixVec(p, line[k + 1] ?? p, to > from ? Math.min(1, (want - from) / (to - from)) : 0);
    })];
  };
  const chordsOf = (points: readonly Vec[]): number[] => points.slice(1).map((p, i) => length(sub(p, points[i] ?? p)));
  const sum = (values: readonly number[]): number => values.reduce((a, b) => a + b, 0);
  let steps: readonly number[] = Array.from({ length: TENTACLE_SEGMENTS }, () => total / TENTACLE_SEGMENTS);
  let points = pointsAt(steps);
  for (let round = 0; round < EVEN_ROUNDS; round++) {
    // A segment over a sharp part of the curve is shorter than its part of the line, so it gets a longer part.
    const chords = chordsOf(points);
    const next = steps.map((step, i) => step / (chords[i] || 1));
    const all = sum(next) || 1;
    steps = next.map((step) => (step * total) / all);
    points = pointsAt(steps);
  }
  return { points, long: sum(chordsOf(points)) };
}

/** The shape of a reach from the root. `size` is the factor of the body type. */
export function reachShape(root: Vec, { to, bend = STRAIGHT, grip }: ReachPose, size: number, held: HeldBody | null): ChainShape {
  const around = grip && held ? { grip, at: held.at, radius: held.radius * PRESS } : null;
  const coilAt = (part: number): Vec => {
    if (!around) return scale(vec(to), size);
    const turn = 2 * Math.PI * COIL * part;
    return add(around.at, { x: Math.sin(turn) * around.radius, y: around.grip.lift, z: around.grip.side * Math.cos(turn) * around.radius });
  };
  const end = coilAt(0);
  const way = sub(end, root);
  const [near, far] = [scale(vec(bend[0]), size), scale(vec(bend[1]), size)];
  const c1 = add(add(root, scale(way, 1 / 3)), near);
  // The curve comes to a held body along the stage, so it has no corner where the coil starts.
  const c2 = around ? add(end, { x: -Math.min(0.25, length(way) / 3), y: far.y / 2, z: 0 }) : add(add(root, scale(way, 2 / 3)), far);
  const line = parts(CURVE_STEPS).map((t): Vec => {
    const middle = mixVec(c1, c2, t);
    return mixVec(mixVec(mixVec(root, c1, t), middle, t), mixVec(middle, mixVec(c2, end, t), t), t);
  });
  return spread([root, ...line, ...(around ? parts(COIL_STEPS).map(coilAt) : [])], root);
}

const mixTriple = (p: Triple, q: Triple, e: number): Triple => [lerp(p[0], q[0], e), lerp(p[1], q[1], e), lerp(p[2], q[2], e)];

/** The reach between two reaches. Null: only one of them has a grip, or the grips have different sides, so no curve is between them. */
export function mixReach(a: ReachPose, b: ReachPose, e: number): ReachPose | null {
  if (a.grip?.side !== b.grip?.side) return null;
  const [from, to] = [a.bend ?? STRAIGHT, b.bend ?? STRAIGHT];
  const grip = a.grip && b.grip ? { grip: { side: a.grip.side, lift: lerp(a.grip.lift, b.grip.lift, e) } } : {};
  return { to: mixTriple(a.to, b.to, e), bend: [mixTriple(from[0], to[0], e), mixTriple(from[1], to[1], e)], ...grip };
}
