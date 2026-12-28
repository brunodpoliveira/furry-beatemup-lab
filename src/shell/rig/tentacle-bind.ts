// Puts the two models of the tentacle creature on its body plan: the weights of the one tentacle model, and the place of each bone.
// Pure: no DOM and no Three.js. The files have no rig, so a row of bones goes along the tentacle.

import { between, length, multiply, normalize, rotate, scale, sub, vec, type Quat, type Triple, type Vec } from './math.ts';
import type { TentacleSample } from './tentacle-sampler.ts';
import { CORE, eachChain, TENTACLE_CHAINS, TENTACLE_SEGMENTS, type ChainName } from './tentacle-skeleton.ts';

export interface BonePlace {
  readonly pos: Vec;
  readonly rot: Quat;
  readonly scale: Triple;
}

export interface PartBind {
  readonly points: Float32Array;
  readonly index: Uint16Array;
  readonly weight: Float32Array;
  /** The place of each bone in the rest pose. */
  readonly rest: readonly Vec[];
}

interface Bounds {
  readonly min: Triple;
  readonly max: Triple;
}

/** The box of the vertices whose height `counts` takes. */
function boundsOf(positions: ArrayLike<number>, counts: (y: number) => boolean = () => true): Bounds {
  const min: [number, number, number] = [Infinity, Infinity, Infinity];
  const max: [number, number, number] = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i + 2 < positions.length; i += 3) {
    if (!counts(positions[i + 1] ?? 0)) continue;
    for (const axis of [0, 1, 2] as const) {
      const v = positions[i + axis] ?? 0;
      min[axis] = Math.min(min[axis], v);
      max[axis] = Math.max(max[axis], v);
    }
  }
  return { min, max };
}

function heightOf({ min, max }: Bounds, name: string): number {
  const height = max[1] - min[1];
  if (!(height > 0)) throw new Error(`the ${name} model has no height`);
  return height;
}

/** True when the thick end of an upright tentacle model is at its top. The thick end is the root, so the model must turn over. */
export function thickEndIsUp(positions: ArrayLike<number>): boolean {
  const all = boundsOf(positions);
  const quarter = heightOf(all, 'tentacle') / 4;
  const widthOf = ({ min, max }: Bounds): number => max[0] - min[0] + max[2] - min[2];
  return widthOf(boundsOf(positions, (y) => y > all.max[1] - quarter)) > widthOf(boundsOf(positions, (y) => y < all.min[1] + quarter));
}

/** Binds a straight tentacle with its root at the bottom. The result has the length 1 and goes up from y = 0 through x = z = 0. */
export function bindTentacle(positions: ArrayLike<number>): PartBind {
  const all = boundsOf(positions);
  const height = heightOf(all, 'tentacle');
  // The middle of the root quarter is the axis.
  const root = boundsOf(positions, (y) => y < all.min[1] + height / 4);
  const [cx, cz] = [(root.min[0] + root.max[0]) / 2, (root.min[2] + root.max[2]) / 2];
  const count = Math.floor(positions.length / 3);
  const points = new Float32Array(count * 3);
  const index = new Uint16Array(count * 4);
  const weight = new Float32Array(count * 4);
  for (let i = 0; i < count; i++) {
    const y = ((positions[i * 3 + 1] ?? 0) - all.min[1]) / height;
    points.set([((positions[i * 3] ?? 0) - cx) / height, y, ((positions[i * 3 + 2] ?? 0) - cz) / height], i * 3);
    // A smooth blend between the two bones around the vertex.
    const k = Math.min(TENTACLE_SEGMENTS - 1, Math.floor(y * TENTACLE_SEGMENTS));
    const t = Math.min(1, y * TENTACLE_SEGMENTS - k);
    const blend = t * t * (3 - 2 * t);
    index.set([k, k + 1], i * 4);
    weight.set([1 - blend, blend], i * 4);
  }
  return { points, index, weight, rest: Array.from({ length: TENTACLE_SEGMENTS + 1 }, (_, k) => ({ x: 0, y: k / TENTACLE_SEGMENTS, z: 0 })) };
}

/** Puts the core on one bone at its middle, in the size of the plan. */
export function bindCore(positions: ArrayLike<number>): PartBind {
  const { min, max } = boundsOf(positions);
  const size = CORE.height / heightOf({ min, max }, 'core');
  const count = Math.floor(positions.length / 3);
  const points = new Float32Array(count * 3);
  for (let i = 0; i < points.length; i++) {
    const axis = (i % 3) as 0 | 1 | 2;
    points[i] = ((positions[i] ?? 0) - (min[axis] + max[axis]) / 2) * size;
  }
  const weight = new Float32Array(count * 4).map((_, i) => (i % 4 === 0 ? 1 : 0));
  return { points, index: new Uint16Array(count * 4), weight, rest: [{ x: 0, y: 0, z: 0 }] };
}

const UP: Vec = { x: 0, y: 1, z: 0 };
const dot = (a: Vec, b: Vec): number => a.x * b.x + a.y * b.y + a.z * b.z;
const cross = (a: Vec, b: Vec): Vec => ({ x: a.y * b.z - a.z * b.y, y: a.z * b.x - a.x * b.z, z: a.x * b.y - a.y * b.x });

/** For each chain in the body frame: the root direction of the rest shape, and the rotation that puts the model on it. */
const RESTS = eachChain((name) => {
  const { rest, suckers } = TENTACLE_CHAINS[name];
  const way = normalize(vec(rest.root.d));
  const swing = between(UP, way);
  const side = (v: Vec): Vec => normalize(sub(v, scale(way, dot(v, way))));
  // The suckers are on the +x side of the model file. The model rolls about its axis until they face the wanted side.
  const [have, want] = [side(rotate({ x: 1, y: 0, z: 0 }, swing)), side(vec(suckers))];
  const half = Math.atan2(dot(cross(have, want), way), dot(have, want)) / 2;
  return { way, rot: multiply({ ...scale(way, Math.sin(half)), w: Math.cos(half) }, swing) };
});

/** The bones of one tentacle for a pose, from the root to the tip. */
export function placeTentacle(name: ChainName, sample: TentacleSample): BonePlace[] {
  const { points, long, wide } = sample.chains[name];
  const last = points.length - 1;
  let rot = multiply(sample.rot, RESTS[name].rot);
  let axis = rotate(RESTS[name].way, sample.rot);
  return points.map((pos, k) => {
    const chord = sub(points[Math.min(last, k + 1)] ?? pos, points[Math.max(0, k - 1)] ?? pos);
    // Each bone turns on from the bone before it, so the tentacle does not twist.
    const way = length(chord) > 0 ? normalize(chord) : axis;
    rot = multiply(between(axis, way), rot);
    axis = way;
    return { pos, rot, scale: [wide, long, wide] };
  });
}

export const placeCore = ({ core, rot, coreScale }: TentacleSample): BonePlace[] => [{ pos: core, rot, scale: coreScale }];
