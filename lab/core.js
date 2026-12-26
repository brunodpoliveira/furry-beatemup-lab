// Shared skeleton and pose sampler. Both renderers read the same output.
// Body frame: x = left of the character, y = up, z = forward.
// World frame: x = screen right, y = up, z = toward the camera.
import * as THREE from 'three';

const V3 = THREE.Vector3;
const Q = THREE.Quaternion;
const AX = { x: new V3(1, 0, 0), y: new V3(0, 1, 0), z: new V3(0, 0, 1) };

const center = {
  hips: { p: null, o: [0, 0, 0] },
  spine: { p: 'hips', o: [0, 0.12, 0], g: 'torso' },
  chest: { p: 'spine', o: [0, 0.16, 0], g: 'torso' },
  neck: { p: 'chest', o: [0, 0.24, 0], g: 'torso' },
  head: { p: 'neck', o: [0, 0.07, 0], g: 'neck' },
  headTop: { p: 'head', o: [0, 0.24, 0], g: 'head' },
  tail1: { p: 'hips', o: [0, 0.02, -0.1], g: 'torso' },
  tail2: { p: 'tail1', o: [0, -0.06, -0.26], g: 'tail' },
  tailEnd: { p: 'tail2', o: [0, 0.06, -0.28], g: 'tail' },
};
const sided = {
  upperArm: { p: 'chest', o: [0.18, 0.18, 0], g: 'torso', gx: 'shoulder' },
  forearm: { p: 'upperArm', o: [0.27, 0, 0], g: 'arm' },
  hand: { p: 'forearm', o: [0.25, 0, 0], g: 'arm' },
  handEnd: { p: 'hand', o: [0.11, 0, 0], g: 'hand' },
  thigh: { p: 'hips', o: [0.1, -0.06, 0], g: 'torso', gx: 'hipw' },
  shin: { p: 'thigh', o: [0, -0.43, 0], g: 'leg' },
  foot: { p: 'shin', o: [0, -0.42, 0], g: 'leg' },
  toe: { p: 'foot', o: [0, -0.05, 0.17], g: 'foot' },
};

export const SKEL = { ...center };
for (const s of ['L', 'R']) {
  for (const [n, d] of Object.entries(sided)) {
    const p = sided[d.p] ? d.p + s : d.p;
    const o = s === 'L' ? d.o : [-d.o[0], d.o[1], d.o[2]];
    SKEL[n + s] = { ...d, p, o };
  }
}

export const TORSO = ['hips', 'spine', 'chest', 'neck', 'head'];
const LIMB_BASE = [['upperArm', 'chest', 'forearm'], ['forearm', 'chest', 'hand'], ['hand', 'chest', 'handEnd'], ['thigh', 'hips', 'shin'], ['shin', 'hips', 'foot'], ['foot', 'hips', 'toe']];
export const LIMBS = [
  { j: 'tail1', ref: 'hips', child: 'tail2' },
  { j: 'tail2', ref: 'hips', child: 'tailEnd' },
];
for (const s of ['L', 'R']) for (const [j, ref, child] of LIMB_BASE) LIMBS.push({ j: j + s, ref, child: child + s });
const FOLLOW = { handL: 'forearmL', handR: 'forearmR' };
const ENDS = ['headTop', 'tailEnd', 'handEndL', 'handEndR', 'toeL', 'toeR'];

// A body plan is data: the joints, which joints take rotations (torso), which take directions (limbs),
// and the chains (tails, tentacles, soft bodies). The same sampler reads every plan.
// The root joint of every plan has the name "hips".
export function makePlan(def) {
  const plan = { follow: {}, ends: [], chains: [], lag: {}, ...def };
  plan.rest = {};
  for (const l of plan.limbs) plan.rest[l.j] = new V3(...plan.skel[l.child].o).normalize();
  return plan;
}

export const BODIES = {
  normal: { len: {}, thick: 1, headScale: 1 },
  cub: { len: { torso: 0.62, neck: 0.7, head: 0.9, shoulder: 0.62, hipw: 0.65, arm: 0.58, hand: 0.72, leg: 0.55, foot: 0.68, tail: 0.6 }, thick: 0.82, headScale: 0.9 },
  large: { len: { torso: 1.12, neck: 1, head: 1.05, shoulder: 1.32, hipw: 1.25, arm: 1.08, hand: 1.2, leg: 1.04, foot: 1.15, tail: 1.1 }, thick: 1.42, headScale: 1.05 },
};

export function scaledOffset(j, body, skel = SKEL) {
  const d = skel[j];
  const L = body.len[d.g] ?? 1;
  const W = body.len[d.gx] ?? L;
  return new V3(d.o[0] * W, d.o[1] * L, d.o[2] * L);
}
export function hipsY(body) {
  return 0.045 + 0.85 * (body.len.leg ?? 1) + 0.06 * (body.len.torso ?? 1);
}

function qSteps(steps) {
  const q = new Q();
  for (const [ax, deg] of steps || []) q.multiply(new Q().setFromAxisAngle(AX[ax], (deg * Math.PI) / 180));
  return q;
}
const lerp = (a, b, t) => a + (b - a) * t;
const EASE = {
  lin: (t) => t,
  io: (t) => t * t * (3 - 2 * t),
  out: (t) => 1 - Math.pow(1 - t, 3),
  in: (t) => t * t,
};

// Tail swing. Each tail joint follows the hips of some frames before, and the motion of the hips drags it.
// It is a pure function of the frame number: the same frame always gives the same tail.
export const TAIL = { lag: { tail1: 3, tail2: 7 }, drag: 5, on: true };
export const BIPED = makePlan({ name: 'biped', skel: SKEL, torso: TORSO, limbs: LIMBS, follow: FOLLOW, ends: ENDS, lag: TAIL.lag, rootY: hipsY });
function hipsAt(move, f, body) {
  const plan = move.plan || BIPED;
  const keys = move.keys;
  let i = 0;
  while (i < keys.length - 2 && f >= keys[i + 1].f) i++;
  const a = keys[i];
  const b = keys[i + 1];
  const e = EASE[b.e || 'io'](Math.min(1, Math.max(0, (f - a.f) / (b.f - a.f))));
  const legL = body.len.leg ?? 1;
  const yaw = lerp(a.root.yaw, b.root.yaw, e);
  return {
    rot: new Q().setFromAxisAngle(AX.y, (yaw * Math.PI) / 180).multiply(qSteps(a.pose.hips).slerp(qSteps(b.pose.hips), e)),
    pos: new V3(lerp(a.root.x, b.root.x, e) * legL, plan.rootY(body) + lerp(a.root.y, b.root.y, e) * legL, 0),
  };
}

// Returns world positions and world rotations for every joint at frame f, and the points of every chain.
export function sample(move, f, body) {
  const plan = move.plan || BIPED;
  const skel = plan.skel;
  const keys = move.keys;
  let i = 0;
  while (i < keys.length - 2 && f >= keys[i + 1].f) i++;
  const a = keys[i];
  const b = keys[i + 1];
  const t = Math.min(1, Math.max(0, (f - a.f) / (b.f - a.f)));
  const e = EASE[b.e || 'io'](t);
  const legL = body.len.leg ?? 1;
  const yaw = lerp(a.root.yaw, b.root.yaw, e);
  const rot = {};
  const pos = {};
  for (const j of plan.torso) {
    const q = qSteps(a.pose[j]).slerp(qSteps(b.pose[j]), e);
    if (j === 'hips') {
      rot[j] = new Q().setFromAxisAngle(AX.y, (yaw * Math.PI) / 180).multiply(q);
      pos[j] = new V3(lerp(a.root.x, b.root.x, e) * legL, plan.rootY(body) + lerp(a.root.y, b.root.y, e) * legL, 0);
    } else {
      const p = skel[j].p;
      rot[j] = rot[p].clone().multiply(q);
      pos[j] = pos[p].clone().add(scaledOffset(j, body, skel).applyQuaternion(rot[p]));
    }
  }
  for (const { j, ref } of plan.limbs) {
    const R = rot[ref];
    const inv = R.clone().invert();
    const qk = (k) => {
      const s = k.pose[j] || k.pose[plan.follow[j]];
      const d = s.w ? new V3(...s.w).normalize().applyQuaternion(inv) : new V3(...s.d).normalize();
      return new Q().setFromUnitVectors(plan.rest[j], d);
    };
    const sw = qk(a).slerp(qk(b), e);
    if (TAIL.on && plan.lag[j]) {
      const f0 = Math.max(0, f - plan.lag[j]);
      const h = hipsAt(move, f0, body);
      const d = plan.rest[j].clone().applyQuaternion(sw).applyQuaternion(h.rot); // direction in the world, with the old hips
      d.addScaledVector(pos.hips.clone().sub(h.pos), -TAIL.drag / Math.max(1, f - f0)).normalize();
      sw.setFromUnitVectors(plan.rest[j], d.applyQuaternion(inv));
    }
    rot[j] = R.clone().multiply(sw);
    const p = skel[j].p;
    pos[j] = pos[p].clone().add(scaledOffset(j, body, skel).applyQuaternion(rot[p]));
  }
  for (const j of plan.ends) {
    const p = skel[j].p;
    pos[j] = pos[p].clone().add(scaledOffset(j, body, skel).applyQuaternion(rot[p]));
  }
  const hips0 = pos.hips.clone(); // before the floor rule: the drag of a chain uses the authored motion
  // Floor rule: when a foot of the pose is under the ground, lift the whole body by that depth.
  if (plan.floor) {
    let low = 0;
    for (const j of plan.floor) low = Math.min(low, pos[j].y - (plan.floorR || 0));
    if (low < 0) for (const k of Object.keys(pos)) pos[k].y -= low;
  }
  const chains = {};
  for (const c of plan.chains) chains[c.name] = solveChain(c, move, f, body, a, b, e, rot, pos, hips0);
  return { pos, rot, yaw, frame: f, plan, chains };
}

// ---- chains ----
// A chain is a row of equal segments on a parent joint: a tail, a tentacle, a pseudopod, or the soft body of a slime.
// A key pose gives a chain: { a: direction at the root, b: direction at the tip, w: true for world directions,
//   wave: [degrees, waves along the chain, cycles in the move], grow: length factor, fat: radius factor,
//   pin: [x, y, z] a world point that holds the tip }.
// The directions bend from a to b along the chain. Each segment follows the hips of some frames before (lag),
// so a chain trails behind a turn. A pin pulls the tip to a fixed point: a tentacle that stands on the ground.
const TWO_PI = Math.PI * 2;
function chainDir(k, key, inv) {
  const v = new V3(...(k[key] || k.a)).normalize();
  return k.w ? v.applyQuaternion(inv) : v;
}
function solveChain(c, move, f, body, ka0, kb0, e, rot, pos, hips0) {
  const ka = ka0.pose[c.name] || c.rest;
  const kb = kb0.pose[c.name] || c.rest;
  const L = body.len[c.g] ?? 1;
  const R = rot[c.parent];
  const inv = R.clone().invert();
  const grow = lerp(ka.grow ?? 1, kb.grow ?? 1, e);
  const fat = lerp(ka.fat ?? 1, kb.fat ?? 1, e);
  const amp = lerp(ka.wave ? ka.wave[0] : 0, kb.wave ? kb.wave[0] : 0, e);
  const wave = kb.wave || ka.wave || [0, 1, 1];
  const dA = chainDir(ka, 'a', inv).lerp(chainDir(kb, 'a', inv), e).normalize();
  const dB = chainDir(ka, 'b', inv).lerp(chainDir(kb, 'b', inv), e).normalize();
  const bend = new Q().setFromUnitVectors(dA, dB);
  const axis = new V3(...(c.axis || [1, 0, 0]));
  const seg = (c.len * L * grow) / c.n;
  const base = pos[c.parent].clone().add(new V3(...c.at).multiplyScalar(L).applyQuaternion(R));
  const pts = [base];
  const hipsInv = rot.hips.clone().invert();
  for (let i = 0; i < c.n; i++) {
    const t = c.n > 1 ? i / (c.n - 1) : 0;
    const d = dA.clone().applyQuaternion(new Q().slerp(bend, t));
    if (amp) d.applyAxisAngle(axis, ((amp * Math.PI) / 180) * (0.3 + 0.7 * t) * Math.sin(TWO_PI * ((wave[2] * f) / move.length - wave[1] * t)));
    d.applyQuaternion(R);
    if (TAIL.on && c.lag) {
      const f0 = Math.max(0, f - c.lag * (i + 1));
      const h = hipsAt(move, f0, body);
      d.applyQuaternion(h.rot.clone().multiply(hipsInv)); // the turn of the hips that this segment did not make yet
      d.addScaledVector(hips0.clone().sub(h.pos), -TAIL.drag / Math.max(1, f - f0)).normalize();
    }
    pts.push(pts[i].clone().addScaledVector(d, seg));
  }
  const pinW = lerp(ka.pin ? 1 : 0, kb.pin ? 1 : 0, e);
  if (pinW > 0) {
    const pa = new V3(...(ka.pin || kb.pin));
    const target = pa.lerp(new V3(...(kb.pin || ka.pin)), e).multiplyScalar(L);
    const ik = fabrik(pts.map((p) => p.clone()), target, seg);
    for (let i = 1; i < pts.length; i++) pts[i].lerp(ik[i], pinW);
  }
  const k = body.thick;
  const wide = c.soft ? L * Math.sqrt(k) : k; // a soft body is as wide as the body type says, not only as thick
  const r = pts.map((_, i) => lerp(c.r0, c.r1, Math.pow(i / c.n, c.pow || 1)) * wide * fat * (c.g === 'tail' ? Math.sqrt(L) : 1));
  pts.forEach((p, i) => { pos[c.name + i] = p; rot[c.name + i] = rot.hips; });
  return { pts, r, mat: c.mat, tip: c.tip, hidden: grow < 0.05 };
}
// Pull the last point of a chain to a target and keep the first point and the segment length.
function fabrik(pts, target, seg, rounds = 8) {
  const base = pts[0].clone();
  const n = pts.length - 1;
  if (base.distanceTo(target) > seg * n) target = base.clone().addScaledVector(target.clone().sub(base).normalize(), seg * n * 0.999);
  for (let r = 0; r < rounds; r++) {
    pts[n].copy(target);
    for (let i = n - 1; i >= 0; i--) pts[i].sub(pts[i + 1]).normalize().multiplyScalar(seg).add(pts[i + 1]);
    pts[0].copy(base);
    for (let i = 1; i <= n; i++) pts[i].sub(pts[i - 1]).normalize().multiplyScalar(seg).add(pts[i - 1]);
  }
  return pts;
}

// Facing angle of a joint against the camera, in degrees.
// 0 = faces the camera, 90 = faces screen right, 180 = back to the camera, negative = faces left.
export function azimuth(q) {
  const f = new V3(0, 0, 1).applyQuaternion(q);
  return (Math.atan2(f.x, f.z) * 180) / Math.PI;
}
