// The binder of the lab, for a quadruped model that has no rig. Pure: it reads and writes plain arrays.
// It reads the shape of a standing model (four leg columns, belly, back, head, tail), puts the joints of the body plan
// in it, and gives each vertex its bone weights. Then a sample of the skeleton places the bones.
// The bones are flat: a bone has no parent, so a scale stays in its bone.
// Known limit of the lab: the skin creases where a leg folds fully into the body.

import { add, between, IDENTITY, length, multiply, normalize, rotate, scale, sub, vec, type Quat, type Triple, type Vec } from './math.ts';
import type { QuadSample } from './quad-sampler.ts';
import {
  QUAD_LEGS, QUAD_SKELETON, QUAD_TAIL, QUAD_TORSO, quadHipsHeight,
  type LegDef, type LegName, type QuadJoint, type QuadRotJoint,
} from './quad-skeleton.ts';
import { BODIES, bodyLength, type Body } from './skeleton.ts';

/** x, y, z of each vertex. The model faces +z and stands on y = 0. */
export type Positions = ArrayLike<number> & { [i: number]: number };

const TAIL_BONES = QUAD_TAIL.segments + 1;
const TAIL_FIRST = QUAD_TORSO.length + QUAD_LEGS.length * 3;
/** The bones, in the order of the skin indices. The tail bones come last, from the root to the tip. */
const JOINT_BONES: readonly QuadRotJoint[] = [...QUAD_TORSO, ...QUAD_LEGS.flatMap((l) => l.joints)];
export const QUAD_BONES: readonly string[] = [...JOINT_BONES, ...Array.from({ length: TAIL_BONES }, (_, k) => `tail${k}`)];

export const isTailBone = (bone: number): boolean => bone >= TAIL_FIRST;

/** A smooth step from 0 at `a` to 1 at `b`. `a` can be above `b`. */
function step(a: number, b: number, x: number): number {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
}

class Range {
  min = Infinity;
  max = -Infinity;
  add(v: number): void {
    this.min = Math.min(this.min, v);
    this.max = Math.max(this.max, v);
  }
  get mid(): number {
    return (this.min + this.max) / 2;
  }
  get half(): number {
    return (this.max - this.min) / 2;
  }
}

interface Column {
  readonly x: Range;
  readonly z: Range;
}

export interface QuadFit {
  readonly joints: Readonly<Record<QuadJoint, Vec>>;
  readonly columns: Readonly<Record<LegName, Column>>;
  readonly height: number;
  readonly bellyY: number;
  readonly backY: number;
  readonly hipY: number;
  readonly middleX: number;
  readonly rearMinZ: number;
  readonly frontMaxZ: number;
  readonly tail: { readonly root: Vec; readonly axis: Vec; readonly length: number };
}

function points(p: Positions): Vec[] {
  return Array.from({ length: p.length / 3 }, (_, i) => ({ x: p[i * 3] ?? 0, y: p[i * 3 + 1] ?? 0, z: p[i * 3 + 2] ?? 0 }));
}

function mean(list: readonly Vec[], what: string): Vec {
  if (list.length === 0) throw new Error(`the binder finds no ${what} in the model`);
  return scale(list.reduce(add), 1 / list.length);
}

/** Finds the joints of the body plan in the shape of the model. */
export function fitQuad(positions: Positions): QuadFit {
  const all = points(positions);
  const height = all.reduce((h, p) => Math.max(h, p.y), 0);
  // The leg columns are the vertices near the floor. The largest gap along z divides the front legs from the rear legs.
  const low = all.filter((p) => p.y < 0.12 * height);
  const zs = low.map((p) => p.z).sort((a, b) => a - b);
  let gap = 0;
  let split = 0;
  zs.forEach((z, i) => {
    const before = zs[i - 1] ?? z;
    if (z - before > gap) [gap, split] = [z - before, (z + before) / 2];
  });
  const width = new Range();
  for (const p of low) width.add(p.x);
  const middleX = width.mid;
  const columnOf = (leg: LegDef): Column => {
    const column = { x: new Range(), z: new Range() };
    for (const p of low) {
      if (p.z > split !== leg.front || (p.x - middleX) * leg.side <= 0) continue;
      column.x.add(p.x);
      column.z.add(p.z);
    }
    if (!Number.isFinite(column.x.min)) throw new Error(`the binder finds no leg "${leg.name}" in the model`);
    return column;
  };
  const columns = Object.fromEntries(QUAD_LEGS.map((leg) => [leg.name, columnOf(leg)])) as Record<LegName, Column>;
  const { frontL, frontR, rearL, rearR } = columns;
  const rearMinZ = Math.min(rearL.z.min, rearR.z.min);
  const rearMaxZ = Math.max(rearL.z.max, rearR.z.max);
  const frontMinZ = Math.min(frontL.z.min, frontR.z.min);
  const frontMaxZ = Math.max(frontL.z.max, frontR.z.max);

  // The belly and the back: the lowest and the highest vertex between the rear legs and the front legs.
  const margin = 0.15 * (frontMinZ - rearMaxZ);
  const trunk = new Range();
  for (const p of all) if (p.z >= rearMaxZ + margin && p.z <= frontMinZ - margin) trunk.add(p.y);
  if (!Number.isFinite(trunk.min)) throw new Error('the binder finds no trunk in the model');
  const bellyY = trunk.min;
  const backY = trunk.max;
  const spineY = bellyY + 0.6 * (backY - bellyY);
  const hipY = bellyY + 0.35 * (backY - bellyY);

  const hips = { x: middleX, y: spineY, z: (rearL.z.mid + rearR.z.mid) / 2 };
  const chest = { x: middleX, y: spineY, z: (frontL.z.mid + frontR.z.mid) / 2 };
  const joints: Partial<Record<QuadJoint, Vec>> = { hips, chest, spine: scale(add(hips, chest), 0.5) };
  for (const leg of QUAD_LEGS) {
    const { x, z } = columns[leg.name];
    const paw = { x: x.mid, y: hipY * 0.14, z: z.mid };
    joints[leg.joints[0]] = { ...paw, y: hipY };
    joints[leg.joints[1]] = { ...paw, y: hipY * 0.55 };
    joints[leg.joints[2]] = paw;
    joints[leg.end] = add(paw, scale(normalize(vec(QUAD_SKELETON[leg.end].offset)), hipY * 0.14));
  }

  // The head: the vertices in front of the front legs and above the back line. Its most forward vertices are the muzzle.
  const front = all.filter((p) => p.z > frontMaxZ && p.y > backY);
  const headMiddle = mean(front, 'head');
  const muzzleZ = front.reduce((z, p) => Math.max(z, p.z), -Infinity);
  const muzzle = mean(all.filter((p) => p.z > muzzleZ - 0.03 * height), 'muzzle');
  const head = { x: middleX, y: headMiddle.y - 0.1 * (height - backY), z: headMiddle.z - 0.25 * (muzzleZ - frontMaxZ) };
  joints.head = head;
  joints.neck = scale(add(chest, head), 0.5);
  joints.headTop = { ...muzzle, x: middleX };

  // The tail: its axis goes from the rump to the mean of the farthest vertices behind the rear legs.
  const tailZ = all.reduce((z, p) => Math.min(z, p.z), Infinity);
  const tip = mean(all.filter((p) => p.z < tailZ + 0.04 * height), 'tail');
  const rump = new Range();
  for (const p of all) if (p.y > bellyY && Math.abs(p.z - (rearMinZ - 0.02 * height)) < 0.02 * height) rump.add(p.y);
  const root = { x: middleX, y: Number.isFinite(rump.min) ? rump.mid : spineY, z: rearMinZ };
  const along = { ...sub(tip, root), x: 0 };
  return {
    joints: joints as Record<QuadJoint, Vec>, columns, height, bellyY, backY, hipY, middleX, rearMinZ, frontMaxZ,
    tail: { root, axis: normalize(along), length: length(along) },
  };
}

export interface QuadWeights {
  /** Four bones for each vertex, as indices of `QUAD_BONES`. */
  readonly index: Uint16Array;
  readonly weight: Float32Array;
}

/** The bone weights of one vertex, by the bone index. */
function weigh(p: Vec, fit: QuadFit, neckDir: Vec, neckLength: number): Map<number, number> {
  const { joints, columns, height, bellyY, backY, hipY, tail } = fit;
  const out = new Map<number, number>();
  const put = (bone: number, v: number): void => {
    if (v > 1e-4) out.set(bone, (out.get(bone) ?? 0) + v);
  };
  const putJoint = (joint: QuadRotJoint, v: number): void => put(JOINT_BONES.indexOf(joint), v);
  const along = (from: Vec, axis: Vec): number => (p.x - from.x) * axis.x + (p.y - from.y) * axis.y + (p.z - from.z) * axis.z;

  const u = along(tail.root, tail.axis) / tail.length;
  const tailW = p.z < fit.rearMinZ + 0.04 * height && p.y > bellyY * 0.8 ? step(-0.1, 0.12, u) : 0;
  if (tailW > 0) {
    const at = Math.min(0.9999, Math.max(0, u)) * QUAD_TAIL.segments;
    const k = Math.floor(at);
    const e = step(0, 1, at - k);
    put(TAIL_FIRST + k, tailW * (1 - e));
    put(TAIL_FIRST + k + 1, tailW * e);
  }

  // Under the belly, a vertex is all leg. Over the belly, the leg weight goes to zero at the back line.
  let legW = 0;
  if (p.z > fit.rearMinZ - 0.02 * height && p.z < fit.frontMaxZ + 0.02 * height) {
    const far = (leg: LegDef): number => {
      const { x, z } = columns[leg.name];
      return Math.max(Math.abs(p.x - x.mid) / x.half, Math.abs(p.z - z.mid) / z.half);
    };
    const leg = QUAD_LEGS.reduce((best, l) => (far(l) < far(best) ? l : best));
    const up = 1 - step(bellyY - 0.03 * height, hipY + 0.5 * (backY - hipY), p.y);
    const side = p.y < bellyY ? 1 : 1 - step(1.1, 2, far(leg));
    legW = up * side * (1 - tailW);
    const band = 0.12 * hipY;
    const underKnee = step(hipY * 0.55 + band, hipY * 0.55 - band, p.y);
    const underAnkle = step(hipY * 0.14 + band * 0.6, hipY * 0.14 - band * 0.6, p.y);
    putJoint(leg.joints[0], legW * (1 - underKnee));
    putJoint(leg.joints[1], legW * underKnee * (1 - underAnkle));
    putJoint(leg.joints[2], legW * underKnee * underAnkle);
  }

  // The torso, the neck and the head share the rest.
  const rest = (1 - tailW) * (1 - legW);
  const t = (p.z - joints.hips.z) / (joints.chest.z - joints.hips.z);
  const hipsW = 1 - step(0.15, 0.5, t);
  const chestW = step(0.5, 0.85, t);
  const n = along(joints.chest, neckDir) / neckLength;
  const neckW = p.z > joints.chest.z ? step(0.1, 0.5, n) : 0;
  const headW = step(0.7, 1, n);
  putJoint('hips', rest * hipsW);
  putJoint('spine', rest * (1 - hipsW - chestW));
  putJoint('chest', rest * chestW * (1 - neckW));
  putJoint('neck', rest * chestW * neckW * (1 - headW));
  putJoint('head', rest * chestW * neckW * headW);
  return out;
}

export function quadWeights(positions: Positions, fit: QuadFit): QuadWeights {
  const count = positions.length / 3;
  const index = new Uint16Array(count * 4);
  const weight = new Float32Array(count * 4);
  const neck = sub(fit.joints.head, fit.joints.chest);
  points(positions).forEach((p, i) => {
    const top = [...weigh(p, fit, normalize(neck), length(neck))].sort((a, b) => b[1] - a[1]).slice(0, 4);
    const sum = top.reduce((s, [, v]) => s + v, 0);
    top.forEach(([bone, v], k) => {
      index[i * 4 + k] = bone;
      weight[i * 4 + k] = v / sum;
    });
  });
  return { index, weight };
}

/** Each bone with its parent. A bone comes after its parent. */
const TREE: readonly (readonly [QuadRotJoint, QuadRotJoint | null])[] = JOINT_BONES.map((joint) => [joint, QUAD_SKELETON[joint].parent]);

/** A vertex with this weight or more moves almost as its bone does. */
const FIRM = 0.6;

export interface QuadBind {
  readonly fit: QuadFit;
  readonly weights: QuadWeights;
  /** The place of each bone in the model at rest, in the order of `QUAD_BONES`. */
  readonly rest: readonly Vec[];
  /** For each leg bone: the turn from its direction in the model to its direction in the body plan. */
  readonly swing: ReadonlyMap<QuadRotJoint, Quat>;
  /** The outer vertices of each bone, from the place of the bone. They find the lowest point of a pose. */
  readonly outer: ReadonlyMap<QuadRotJoint, readonly Vec[]>;
}

/** Directions to all sides. The farthest vertex in each one is an outer vertex. */
const SIDES: readonly Vec[] = [-1, 0, 1].flatMap((x) => [-1, 0, 1].flatMap((y) => [-1, 0, 1].map((z) => ({ x, y, z }))))
  .filter((v) => length(v) > 0).map(normalize);

function outerVertices(all: readonly Vec[], { index, weight }: QuadWeights, rest: readonly Vec[]): Map<QuadRotJoint, Vec[]> {
  const own = JOINT_BONES.map((): Vec[] => []);
  all.forEach((p, i) => {
    const bone = index[i * 4] ?? 0;
    if ((weight[i * 4] ?? 0) >= FIRM) own[bone]?.push(sub(p, rest[bone] ?? p));
  });
  return new Map(JOINT_BONES.map((joint, bone) => {
    const list = own[bone] ?? [];
    const far = SIDES.flatMap((s) => {
      let best: Vec | undefined;
      let most = -Infinity;
      for (const p of list) {
        const d = p.x * s.x + p.y * s.y + p.z * s.z;
        if (d > most) [most, best] = [d, p];
      }
      return best ? [best] : [];
    });
    return [joint, [...new Set(far)]];
  }));
}

/** Changes the positions to the size of the body plan, and binds them. The hip joints go to the height of the plan. */
export function bindQuad(positions: Positions): QuadBind {
  const first = fitQuad(positions);
  const size = (quadHipsHeight(BODIES.normal) + QUAD_SKELETON.thighL.offset[1]) / first.hipY;
  for (let i = 0; i < positions.length; i++) positions[i] = ((positions[i] ?? 0) - (i % 3 === 0 ? first.middleX : 0)) * size;
  const fit = fitQuad(positions);
  const weights = quadWeights(positions, fit);
  const rest = [
    ...JOINT_BONES.map((j) => fit.joints[j]),
    ...Array.from({ length: TAIL_BONES }, (_, k) => add(fit.tail.root, scale(fit.tail.axis, (fit.tail.length * k) / QUAD_TAIL.segments))),
  ];
  // The lab turned the torso bones too. That bent the chest forward by 30 degrees, because the neck of the model is steep.
  // Here a torso with no turns has the shape of the model.
  const swing = new Map(QUAD_LEGS.flatMap(({ joints, end }) => joints.map((joint, i) => {
    const child = joints[i + 1] ?? end;
    const model = normalize(sub(fit.joints[child], fit.joints[joint]));
    return [joint, between(model, normalize(vec(QUAD_SKELETON[child].offset)))] as const;
  })));
  return { fit, weights, rest, swing, outer: outerVertices(points(positions), weights, rest) };
}

export interface BonePlace {
  readonly pos: Vec;
  readonly rot: Quat;
  readonly scale: Triple;
}

function boneScales(body: Body): Map<QuadRotJoint, Triple> {
  const l = (g: Parameters<typeof bodyLength>[1]): number => bodyLength(body, g);
  const t = body.thick;
  const cube = (k: number): Triple => [k, k, k];
  const out = new Map<QuadRotJoint, Triple>([
    ['hips', [l('hipw'), t, l('torso')]], ['spine', [(l('hipw') + l('shoulder')) / 2, t, l('torso')]],
    ['chest', [l('shoulder'), t, l('torso')]], ['neck', cube(l('neck'))], ['head', cube(body.headScale)],
  ]);
  for (const { joints: [upper, lower, paw], lengthGroup, pawGroup } of QUAD_LEGS) {
    out.set(upper, [t, l(lengthGroup), t]);
    out.set(lower, [t, l(lengthGroup), t]);
    out.set(paw, cube(l(pawGroup)));
  }
  return out;
}

const stretch = (v: Vec, [x, y, z]: Triple): Vec => ({ x: v.x * x, y: v.y * y, z: v.z * z });

/** Half of the thickness of the tail, in metres. No tail bone goes nearer to the floor. */
const TAIL_RADIUS = 0.05;

/**
 * The bones of the model for one pose, in the order of `QUAD_BONES`.
 * `air` is null on the ground: the lowest part of the model is then `lift` above the floor.
 * In the air, it is the height of the fighter in metres: the pose keeps its place, but no part goes through the floor.
 */
export function placeBones(bind: QuadBind, sample: QuadSample, body: Body, air: number | null): BonePlace[] {
  const { fit, swing, outer } = bind;
  const scales = boneScales(body);
  const places = new Map<QuadRotJoint, BonePlace>();
  let lowest = Infinity;
  for (const [joint, parent] of TREE) {
    const rot = multiply(sample.rot[joint], swing.get(joint) ?? IDENTITY);
    const size = scales.get(joint) ?? [1, 1, 1];
    const from = parent ? places.get(parent) : undefined;
    const pos = parent && from
      ? add(from.pos, rotate(stretch(sub(fit.joints[joint], fit.joints[parent]), from.scale), from.rot))
      : sample.pos.hips;
    places.set(joint, { pos, rot, scale: size });
    for (const p of outer.get(joint) ?? []) lowest = Math.min(lowest, pos.y + rotate(stretch(p, size), rot).y);
  }
  const floor = air === null ? 0 : -air;
  const rise = air === null ? sample.lift - lowest : Math.max(0, floor - lowest);
  const up = (v: Vec): Vec => ({ ...v, y: v.y + rise });

  const hips = places.get('hips') ?? { pos: sample.pos.hips, rot: IDENTITY, scale: [1, 1, 1] as const };
  const out = JOINT_BONES.map((joint) => {
    const place = places.get(joint) ?? hips;
    return { ...place, pos: up(place.pos) };
  });

  // The tail: the chain gives the directions. The model keeps its own tail length.
  const size = bodyLength(body, 'tail');
  const segment = (fit.tail.length / QUAD_TAIL.segments) * size;
  const minY = floor + TAIL_RADIUS * size;
  const chain = sample.tail;
  const wayAt = (from: number, to: number): Vec => normalize(sub(chain[to] ?? hips.pos, chain[from] ?? hips.pos));
  const tail: Vec[] = [up(add(hips.pos, rotate(stretch(sub(fit.tail.root, fit.joints.hips), hips.scale), hips.rot)))];
  for (let k = 0; k < QUAD_TAIL.segments; k++) {
    const next = add(tail[k] ?? hips.pos, scale(wayAt(k, k + 1), segment));
    tail.push({ ...next, y: Math.max(minY, next.y) });
  }
  let rot = hips.rot;
  let before = rotate(fit.tail.axis, hips.rot);
  tail.forEach((pos, k) => {
    const way = normalize(sub(tail[Math.min(QUAD_TAIL.segments, k + 1)] ?? pos, tail[Math.max(0, k - 1)] ?? pos));
    rot = multiply(between(before, way), rot);
    before = way;
    out.push({ pos, rot, scale: [size, size, size] });
  });
  return out;
}
