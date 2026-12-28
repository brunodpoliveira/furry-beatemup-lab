// The pseudopod of the slime: one soft tube that comes out of the body. Pure: no DOM and no Three.js.
// It is an arm, a lump, a sheet on the floor or a wave: its three sizes and its flatness decide that.
// Pose frame: x = the way that the fighter faces on the stage, y = up, z = toward the camera. The floor is y = 0.

import { add, between, length, lerp, normalize, scale, sub, vec, type Triple, type Vec } from './math.ts';
import type { SlimeBonePlace } from './slime-bind.ts';

export interface SlimePod {
  /** The start, inside the body, in metres from the place of the fighter. */
  readonly from: Triple;
  /** The middle of the round end. */
  readonly to: Triple;
  /** How far the middle of the tube is from the straight line. Default 0. */
  readonly bow?: Triple;
  /** Half of the thickness in metres: at the start, in the middle and at the end. */
  readonly thick: Triple;
  /** The factor of the size along z. Above 1, the tube is a sheet. Default 1. */
  readonly flat?: number;
  /** The size of the waves that run along the tube, as a part of the thickness. Default 0. */
  readonly ripple?: number;
}

export interface PodSample {
  /** The points of the tube, from the start to the end. */
  readonly points: readonly Vec[];
  /** Half of the thickness at each point, in the plane of the stage. */
  readonly across: readonly number[];
  /** Half of the size along z at each point. */
  readonly deep: readonly number[];
}

export const POD_SEGMENTS = 12;
/** The rest shape of the mesh: a straight tube that points up. */
const REST_SEGMENT = 0.1;
const REST_RADIUS = 0.15;
const SIDES = 20;
/** The rows of vertices in the round end of the tube. */
const CAP_ROWS = 6;
const RIPPLE_WAVES = 2.5;
const RIPPLE_TICKS = 15;

type FullPod = Required<SlimePod>;
const ZERO: Triple = [0, 0, 0];
const full = (p: SlimePod): FullPod => ({ bow: ZERO, flat: 1, ripple: 0, ...p });
/** A pod that is inside the body and has no size. A pod grows out of it, and it goes back to it. */
const gone = (p: SlimePod): SlimePod => ({ ...p, to: p.from, bow: ZERO, thick: ZERO });
const mix = (a: Triple, b: Triple, e: number): Triple => [lerp(a[0], b[0], e), lerp(a[1], b[1], e), lerp(a[2], b[2], e)];

/** The pod between two key poses. `f` moves the ripple. `size` is the size of the body. Null: no pod. */
export function samplePod(from: SlimePod | undefined, to: SlimePod | undefined, e: number, f: number, size: number): PodSample | null {
  const [some, other] = [from ?? to, to ?? from];
  if (!some || !other || (!from && e === 0) || (!to && e === 1)) return null;
  const [a, b] = [full(from ?? gone(some)), full(to ?? gone(other))];
  const [start, end, bow, thick] = [mix(a.from, b.from, e), mix(a.to, b.to, e), mix(a.bow, b.bow, e), mix(a.thick, b.thick, e)];
  const [flat, ripple] = [lerp(a.flat, b.flat, e), lerp(a.ripple, b.ripple, e)];
  const points: Vec[] = [];
  const across: number[] = [];
  for (let k = 0; k <= POD_SEGMENTS; k++) {
    const t = k / POD_SEGMENTS;
    points.push(scale(add(vec(mix(start, end, t)), scale(vec(bow), 4 * t * (1 - t))), size));
    const half = t < 0.5 ? t * 2 : t * 2 - 1;
    const soft = half * half * (3 - 2 * half);
    const radius = t < 0.5 ? lerp(thick[0], thick[1], soft) : lerp(thick[1], thick[2], soft);
    across.push(radius * size * (1 + ripple * Math.sin(2 * Math.PI * (t * RIPPLE_WAVES - f / RIPPLE_TICKS))));
  }
  return { points, across, deep: across.map((r) => r * flat) };
}

// --- the mesh ---------------------------------------------------------------------------------------------------

/** One bone for the round start, one for each point of the tube, and one for the round end. */
export const POD_BONES: readonly string[] = ['podStart', ...Array.from({ length: POD_SEGMENTS + 1 }, (_, k) => `pod${k}`), 'podEnd'];

export interface PodMesh {
  readonly points: Float32Array;
  readonly normals: Float32Array;
  readonly index: Uint16Array;
  readonly weight: Float32Array;
  readonly triangles: readonly number[];
  readonly rest: readonly Vec[];
}

/** The mesh in its rest shape, with the weights of its bones. */
export function podMesh(): PodMesh {
  const top = POD_SEGMENTS * REST_SEGMENT;
  const last = POD_BONES.length - 1;
  interface Row { y: number; r: number; up: number; out: number; bones: [number, number]; blend: number }
  const cap = (i: number, end: 1 | -1): Row => {
    const angle = (i / CAP_ROWS) * (Math.PI / 2);
    const [up, out] = [end * Math.sin(angle), Math.cos(angle)];
    const bone = end === 1 ? last : 0;
    return { y: (end === 1 ? top : 0) + REST_RADIUS * up, r: REST_RADIUS * out, up, out, bones: [bone, bone], blend: 0 };
  };
  const capRows = Array.from({ length: CAP_ROWS }, (_, i) => i + 1);
  const rows: Row[] = [
    ...[...capRows].reverse().map((i) => cap(i, -1)),
    ...Array.from({ length: POD_SEGMENTS * 2 + 1 }, (_, i): Row => {
      const k = Math.min(POD_SEGMENTS - 1, Math.floor(i / 2));
      return { y: (i / 2) * REST_SEGMENT, r: REST_RADIUS, up: 0, out: 1, bones: [k + 1, k + 2], blend: i / 2 - k };
    }),
    ...capRows.map((i) => cap(i, 1)),
  ];
  const points: number[] = [];
  const normals: number[] = [];
  const index: number[] = [];
  const weight: number[] = [];
  const triangles: number[] = [];
  rows.forEach(({ y, r, up, out, bones, blend }, row) => {
    for (let s = 0; s < SIDES; s++) {
      const [sin, cos] = [Math.sin((2 * Math.PI * s) / SIDES), Math.cos((2 * Math.PI * s) / SIDES)];
      points.push(r * sin, y, r * cos);
      normals.push(out * sin, up, out * cos);
      index.push(...bones, 0, 0);
      weight.push(1 - blend, blend, 0, 0);
      if (row === 0) continue;
      const [a, b] = [row * SIDES + s, row * SIDES + ((s + 1) % SIDES)];
      triangles.push(a - SIDES, b - SIDES, b, a - SIDES, b, a);
    }
  });
  const at = (k: number): Vec => ({ x: 0, y: k * REST_SEGMENT, z: 0 });
  return {
    points: Float32Array.from(points), normals: Float32Array.from(normals), index: Uint16Array.from(index), weight: Float32Array.from(weight),
    triangles, rest: [at(0), ...Array.from({ length: POD_SEGMENTS + 1 }, (_, k) => at(k)), at(POD_SEGMENTS)],
  };
}

const UP: Vec = { x: 0, y: 1, z: 0 };

/** The bones of the pod, in the order of `POD_BONES`. `air` is the height of the fighter in metres. No part goes through the floor. */
export function placePod({ points: free, across, deep }: PodSample, air: number): SlimeBonePlace[] {
  const points = free.map((p, k) => ({ ...p, y: Math.max(p.y, (across[k] ?? 0) - air) }));
  const tube = points.map((pos, k): SlimeBonePlace => {
    const [before, after] = [points[Math.max(0, k - 1)] ?? pos, points[Math.min(POD_SEGMENTS, k + 1)] ?? pos];
    const way = sub(after, before);
    const steps = k === 0 || k === POD_SEGMENTS ? 1 : 2;
    return {
      pos, rot: between(UP, normalize(way)),
      scale: [(across[k] ?? 0) / REST_RADIUS, length(way) / steps / REST_SEGMENT, (deep[k] ?? 0) / REST_RADIUS],
    };
  });
  const [first, end] = [tube[0], tube.at(-1)];
  if (!first || !end) throw new Error('the pod has no points');
  // A sheet has a longer round end than its thickness, so its edge is not a straight line.
  const round = ({ pos, rot, scale: [x, , z] }: SlimeBonePlace): SlimeBonePlace => ({ pos, rot, scale: [x, Math.sqrt(x * z), z] });
  return [round(first), ...tube, round(end)];
}
