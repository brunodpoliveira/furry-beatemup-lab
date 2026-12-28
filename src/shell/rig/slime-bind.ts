// Puts the slime model on its chain: the weights of the vertices, and the place of each bone for a pose.
// Pure: no DOM and no Three.js. The model file has no rig, so a row of bones goes up through its middle.

import { between, multiply, normalize, rotate, sub, type Quat, type Triple, type Vec } from './math.ts';
import type { SlimeSample } from './slime-sampler.ts';
import { SLIME_BASE, SLIME_BODY, SLIME_HEIGHT, SLIME_SEGMENT } from './slime-skeleton.ts';

export interface SlimeBonePlace {
  readonly pos: Vec;
  readonly rot: Quat;
  readonly scale: Triple;
}

export interface SlimeBind {
  /** The vertices in the frame of the skeleton: the base is on y = 0, and the chain goes through x = z = 0. */
  readonly points: Float32Array;
  readonly index: Uint16Array;
  readonly weight: Float32Array;
  /** The place of each bone in the rest pose. */
  readonly rest: readonly Vec[];
  /** Some vertices on the outside of the body, by their number. They decide how low a pose is. */
  readonly outer: readonly number[];
}

/** The directions in which `outer` has the farthest vertex of each band of the body: down, up, and four cones around the body. */
const DIRECTIONS: readonly Vec[] = [
  { x: 0, y: -1, z: 0 }, { x: 0, y: 1, z: 0 },
  ...[-60, -20, 20, 60].flatMap((degrees) => Array.from({ length: 12 }, (_, i) => {
    const [up, around] = [(degrees * Math.PI) / 180, (i * Math.PI) / 6];
    return { x: Math.cos(up) * Math.sin(around), y: Math.sin(up), z: Math.cos(up) * Math.cos(around) };
  })),
];
/** The base is one band, and each segment is two bands. */
const bandOf = (y: number): number => (y < SLIME_BASE ? 0 : 1 + Math.floor(((y - SLIME_BASE) / SLIME_SEGMENT) * 2));

function outerVertices(points: Float32Array): number[] {
  const far = new Map<number, { vertex: number; reach: number }>();
  for (let i = 0; i < points.length / 3; i++) {
    const [x, y, z] = [points[i * 3] ?? 0, points[i * 3 + 1] ?? 0, points[i * 3 + 2] ?? 0];
    const band = bandOf(y) * DIRECTIONS.length;
    DIRECTIONS.forEach((dir, k) => {
      const reach = x * dir.x + y * dir.y + z * dir.z;
      const best = far.get(band + k);
      if (!best) far.set(band + k, { vertex: i, reach });
      else if (reach > best.reach) Object.assign(best, { vertex: i, reach });
    });
  }
  return [...new Set([...far.values()].map(({ vertex }) => vertex))];
}

/** Binds the vertices of a model that stands on its base. `positions` holds x, y, z of each vertex, and the front is +z. */
export function bindSlime(positions: ArrayLike<number>): SlimeBind {
  const count = Math.floor(positions.length / 3);
  const at = (i: number, axis: 0 | 1 | 2): number => positions[i * 3 + axis] ?? 0;
  let [low, high] = [Infinity, -Infinity];
  for (let i = 0; i < count; i++) {
    low = Math.min(low, at(i, 1));
    high = Math.max(high, at(i, 1));
  }
  if (!(high > low)) throw new Error('the slime model has no height');
  // The middle of the lowest quarter is the middle of the base.
  const box = { x0: Infinity, x1: -Infinity, z0: Infinity, z1: -Infinity };
  for (let i = 0; i < count; i++) {
    if (at(i, 1) - low > (high - low) / 4) continue;
    box.x0 = Math.min(box.x0, at(i, 0));
    box.x1 = Math.max(box.x1, at(i, 0));
    box.z0 = Math.min(box.z0, at(i, 2));
    box.z1 = Math.max(box.z1, at(i, 2));
  }
  const size = SLIME_HEIGHT / (high - low);
  const { segments } = SLIME_BODY;
  const points = new Float32Array(count * 3);
  const index = new Uint16Array(count * 4);
  const weight = new Float32Array(count * 4);
  const rest = Array.from({ length: segments + 1 }, (_, k) => ({ x: 0, y: SLIME_BASE + k * SLIME_SEGMENT, z: 0 }));
  for (let i = 0; i < count; i++) {
    const x = (at(i, 0) - (box.x0 + box.x1) / 2) * size;
    const y = (at(i, 1) - low) * size;
    const z = (at(i, 2) - (box.z0 + box.z1) / 2) * size;
    points.set([x, y, z], i * 3);
    // A smooth blend between the two bones around the vertex. The base moves with the first bone only.
    const u = Math.max(0, (y - SLIME_BASE) / SLIME_SEGMENT);
    const k = Math.min(segments - 1, Math.floor(u));
    const t = Math.min(1, u - k);
    const blend = t * t * (3 - 2 * t);
    index.set([k, k + 1], i * 4);
    weight.set([1 - blend, blend], i * 4);
  }
  return { points, index, weight, rest, outer: outerVertices(points) };
}

const UP: Vec = { x: 0, y: 1, z: 0 };

/** The height of a vertex on the bones, as the renderer calculates it. */
function heightOf({ points, index, weight, rest }: SlimeBind, vertex: number, places: readonly SlimeBonePlace[]): number {
  let height = 0;
  for (const slot of [0, 1]) {
    const bone = index[vertex * 4 + slot] ?? 0;
    const place = places[bone];
    if (!place) continue;
    const [sx, sy, sz] = place.scale;
    const local = {
      x: (points[vertex * 3] ?? 0) * sx,
      y: ((points[vertex * 3 + 1] ?? 0) - (rest[bone]?.y ?? 0)) * sy,
      z: (points[vertex * 3 + 2] ?? 0) * sz,
    };
    height += (weight[vertex * 4 + slot] ?? 0) * (place.pos.y + rotate(local, place.rot).y);
  }
  return height;
}

/**
 * The bones of the model for one pose, in the order of `SLIME_BONES`.
 * `air` is null on the ground: the lowest part of the model is then `lift` above the floor.
 * In the air, it is the height of the fighter in metres: the pose keeps its place, but no part goes through the floor.
 */
export function placeSlime(bind: SlimeBind, sample: SlimeSample, air: number | null): SlimeBonePlace[] {
  const { points, long, wide } = sample;
  const last = points.length - 1;
  let rot = sample.rot;
  let axis = rotate(UP, rot);
  const places = points.map((pos, k): SlimeBonePlace => {
    // The first bone keeps the rotation of the base, so the base stays flat on the floor.
    if (k > 0) {
      const way = normalize(sub(points[Math.min(last, k + 1)] ?? pos, points[k - 1] ?? pos));
      rot = multiply(between(axis, way), rot);
      axis = way;
    }
    const across = wide[k] ?? 1;
    return { pos, rot, scale: [across, long, across] };
  });
  const lowest = Math.min(...bind.outer.map((vertex) => heightOf(bind, vertex, places)));
  const rise = air === null ? sample.lift - lowest : Math.max(0, -air - lowest);
  return places.map((place) => ({ ...place, pos: { ...place.pos, y: place.pos.y + rise } }));
}
