// Vectors and quaternions for the skeleton and the sampler. Pure: no DOM and no Three.js.
// The formulas give the same values as Three.js, which the lab used. Each function returns a new value.

export interface Vec {
  readonly x: number;
  readonly y: number;
  readonly z: number;
}

export interface Quat extends Vec {
  readonly w: number;
}

export type Axis = 'x' | 'y' | 'z';
/** A vector as data: x, y, z. */
export type Triple = readonly [number, number, number];

export const IDENTITY: Quat = { x: 0, y: 0, z: 0, w: 1 };

export const vec = (t: Triple): Vec => ({ x: t[0], y: t[1], z: t[2] });
export const add = (a: Vec, b: Vec): Vec => ({ x: a.x + b.x, y: a.y + b.y, z: a.z + b.z });
export const sub = (a: Vec, b: Vec): Vec => ({ x: a.x - b.x, y: a.y - b.y, z: a.z - b.z });
export const scale = (a: Vec, k: number): Vec => ({ x: a.x * k, y: a.y * k, z: a.z * k });
export const length = (a: Vec): number => Math.hypot(a.x, a.y, a.z);
export const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;

/** A vector of length 1. A zero vector stays zero. */
export function normalize(a: Vec): Vec {
  return scale(a, 1 / (length(a) || 1));
}

function normalizeQuat(q: Quat): Quat {
  const n = Math.hypot(q.x, q.y, q.z, q.w);
  return n === 0 ? IDENTITY : { x: q.x / n, y: q.y / n, z: q.z / n, w: q.w / n };
}

/** The rotation b, then the rotation a. */
export function multiply(a: Quat, b: Quat): Quat {
  return {
    x: a.x * b.w + a.w * b.x + a.y * b.z - a.z * b.y,
    y: a.y * b.w + a.w * b.y + a.z * b.x - a.x * b.z,
    z: a.z * b.w + a.w * b.z + a.x * b.y - a.y * b.x,
    w: a.w * b.w - a.x * b.x - a.y * b.y - a.z * b.z,
  };
}

/** The inverse of a unit quaternion. */
export const invert = (q: Quat): Quat => ({ x: -q.x, y: -q.y, z: -q.z, w: q.w });

export function rotate(v: Vec, q: Quat): Vec {
  const tx = 2 * (q.y * v.z - q.z * v.y);
  const ty = 2 * (q.z * v.x - q.x * v.z);
  const tz = 2 * (q.x * v.y - q.y * v.x);
  return {
    x: v.x + q.w * tx + q.y * tz - q.z * ty,
    y: v.y + q.w * ty + q.z * tx - q.x * tz,
    z: v.z + q.w * tz + q.x * ty - q.y * tx,
  };
}

export function axisAngle(axis: Axis, degrees: number): Quat {
  const half = (degrees * Math.PI) / 360;
  const s = Math.sin(half);
  return { x: axis === 'x' ? s : 0, y: axis === 'y' ? s : 0, z: axis === 'z' ? s : 0, w: Math.cos(half) };
}

/** The shortest rotation from one unit vector to another. */
export function between(from: Vec, to: Vec): Quat {
  const r = from.x * to.x + from.y * to.y + from.z * to.z + 1;
  if (r < 1e-8) {
    // Opposite directions: a half turn about any axis at a right angle.
    return normalizeQuat(Math.abs(from.x) > Math.abs(from.z)
      ? { x: -from.y, y: from.x, z: 0, w: 0 }
      : { x: 0, y: -from.z, z: from.y, w: 0 });
  }
  return normalizeQuat({
    x: from.y * to.z - from.z * to.y,
    y: from.z * to.x - from.x * to.z,
    z: from.x * to.y - from.y * to.x,
    w: r,
  });
}

export function slerp(a: Quat, b: Quat, t: number): Quat {
  const raw = a.x * b.x + a.y * b.y + a.z * b.z + a.w * b.w;
  const sign = raw < 0 ? -1 : 1;
  const dot = raw * sign;
  let ka = 1 - t;
  let kb = t;
  if (dot < 0.9995) {
    const theta = Math.acos(dot);
    const sin = Math.sin(theta);
    ka = Math.sin(ka * theta) / sin;
    kb = Math.sin(kb * theta) / sin;
  }
  kb *= sign;
  return normalizeQuat({ x: a.x * ka + b.x * kb, y: a.y * ka + b.y * kb, z: a.z * ka + b.z * kb, w: a.w * ka + b.w * kb });
}
