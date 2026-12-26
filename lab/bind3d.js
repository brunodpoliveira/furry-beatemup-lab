// Binder for a quadruped model that has no rig.
// It reads the shape of a standing model (four leg columns, belly, back, head, tail), puts the joints of the
// quadruped body plan in it, and gives each vertex its bone weights. Then the motion state drives the bones.
// The bones are flat (no parent). The code computes each bone position from its parent, so a scale stays in its bone.
import * as THREE from 'three';
import { toon, hullMaterial } from './soft3d.js';

const V3 = THREE.Vector3;
const Q = THREE.Quaternion;
const M4 = THREE.Matrix4;
const sstep = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const LEGS = [
  { key: 'frontL', side: 1, front: true, j: ['upperArmL', 'forearmL', 'handL', 'handEndL'], parent: 'chest', g: ['arm', 'hand'] },
  { key: 'frontR', side: -1, front: true, j: ['upperArmR', 'forearmR', 'handR', 'handEndR'], parent: 'chest', g: ['arm', 'hand'] },
  { key: 'rearL', side: 1, front: false, j: ['thighL', 'shinL', 'footL', 'toeL'], parent: 'hips', g: ['leg', 'foot'] },
  { key: 'rearR', side: -1, front: false, j: ['thighR', 'shinR', 'footR', 'toeR'], parent: 'hips', g: ['leg', 'foot'] },
];

// Measure the model. The geometry faces +z and stands on y = 0.
export function fitQuad(geom, plan) {
  const pos = geom.attributes.position;
  const n = pos.count;
  const P = (i) => new V3().fromBufferAttribute(pos, i);
  geom.computeBoundingBox();
  const H = geom.boundingBox.max.y;
  // Leg columns: the vertices near the floor. The largest gap along z divides front from rear.
  const low = [];
  for (let i = 0; i < n; i++) if (pos.getY(i) < 0.12 * H) low.push(P(i));
  const zs = low.map((p) => p.z).sort((a, b) => a - b);
  let gap = 0;
  let zSplit = 0;
  for (let i = 1; i < zs.length; i++) if (zs[i] - zs[i - 1] > gap) { gap = zs[i] - zs[i - 1]; zSplit = (zs[i] + zs[i - 1]) / 2; }
  const x0 = (Math.min(...low.map((p) => p.x)) + Math.max(...low.map((p) => p.x))) / 2;
  const col = {};
  for (const L of LEGS) {
    const box = new THREE.Box3();
    for (const p of low) if ((p.z > zSplit) === L.front && (p.x - x0) * L.side > 0) box.expandByPoint(p);
    const c = box.getCenter(new V3());
    col[L.key] = { cx: c.x, cz: c.z, hx: (box.max.x - box.min.x) / 2, hz: (box.max.z - box.min.z) / 2, box };
  }
  const rearMaxZ = Math.max(col.rearL.box.max.z, col.rearR.box.max.z);
  const rearMinZ = Math.min(col.rearL.box.min.z, col.rearR.box.min.z);
  const frontMinZ = Math.min(col.frontL.box.min.z, col.frontR.box.min.z);
  const frontMaxZ = Math.max(col.frontL.box.max.z, col.frontR.box.max.z);
  // Belly: the lowest height that has vertices between the rear legs and the front legs. Back: the top there.
  const g0 = rearMaxZ + 0.15 * (frontMinZ - rearMaxZ);
  const g1 = frontMinZ - 0.15 * (frontMinZ - rearMaxZ);
  let bellyY = H;
  let backY = 0;
  for (let i = 0; i < n; i++) {
    const z = pos.getZ(i);
    if (z < g0 || z > g1) continue;
    bellyY = Math.min(bellyY, pos.getY(i));
    backY = Math.max(backY, pos.getY(i));
  }
  const spineY = bellyY + 0.6 * (backY - bellyY);
  const hipY = bellyY + 0.35 * (backY - bellyY);
  const rearZ = (col.rearL.cz + col.rearR.cz) / 2;
  const frontZ = (col.frontL.cz + col.frontR.cz) / 2;
  const J = {};
  J.hips = new V3(x0, spineY, rearZ);
  J.chest = new V3(x0, spineY, frontZ);
  J.spine = J.hips.clone().lerp(J.chest, 0.5);
  for (const L of LEGS) {
    const c = col[L.key];
    J[L.j[0]] = new V3(c.cx, hipY, c.cz);
    J[L.j[1]] = new V3(c.cx, hipY * 0.55, c.cz);
    J[L.j[2]] = new V3(c.cx, hipY * 0.14, c.cz);
    J[L.j[3]] = J[L.j[2]].clone().addScaledVector(new V3(...plan.skel[L.j[3]].o).normalize(), hipY * 0.14); // same direction as the plan
  }
  // Head: the vertices in front of the front legs and above the back line. Snout end: the most forward vertices.
  const headC = new V3();
  let headN = 0;
  let snoutZ = -1e9;
  for (let i = 0; i < n; i++) if (pos.getZ(i) > frontMaxZ && pos.getY(i) > backY) { headC.add(P(i)); headN++; snoutZ = Math.max(snoutZ, pos.getZ(i)); }
  headC.multiplyScalar(1 / Math.max(1, headN));
  const snout = new V3();
  let snoutN = 0;
  for (let i = 0; i < n; i++) if (pos.getZ(i) > snoutZ - 0.03 * H) { snout.add(P(i)); snoutN++; }
  snout.multiplyScalar(1 / snoutN);
  J.head = new V3(x0, headC.y - 0.1 * (H - backY), headC.z - 0.25 * (snoutZ - frontMaxZ));
  J.neck = J.chest.clone().lerp(J.head, 0.5);
  J.headTop = new V3(x0, snout.y, snout.z);
  // Tail: the vertices behind the rear legs. Its axis goes from the rump to the mean of the farthest vertices.
  let tailMinZ = 1e9;
  for (let i = 0; i < n; i++) tailMinZ = Math.min(tailMinZ, pos.getZ(i));
  const tip = new V3();
  let tipN = 0;
  const rootBox = new THREE.Box3();
  for (let i = 0; i < n; i++) {
    const p = P(i);
    if (p.z < tailMinZ + 0.04 * H) { tip.add(p); tipN++; }
    if (p.y > bellyY && Math.abs(p.z - (rearMinZ - 0.02 * H)) < 0.02 * H) rootBox.expandByPoint(p);
  }
  tip.multiplyScalar(1 / tipN);
  const tailRoot = new V3(x0, rootBox.isEmpty() ? spineY : rootBox.getCenter(new V3()).y, rearMinZ);
  const tail = { root: tailRoot, axis: tip.clone().sub(tailRoot).setX(0), len: 0 };
  tail.len = tail.axis.length();
  tail.axis.normalize();
  return { J, col, H, bellyY, backY, hipY, spineY, tail, x0, rearMinZ, frontMaxZ, zSplit };
}

// Weights: each vertex gets up to four bones. names = the bone list.
export function quadWeights(geom, fit, names, tailN) {
  const pos = geom.attributes.position;
  const n = pos.count;
  const idx = Object.fromEntries(names.map((nm, i) => [nm, i]));
  const { J, col, H, bellyY, backY, hipY, tail } = fit;
  const si = new Uint16Array(n * 4);
  const sw = new Float32Array(n * 4);
  const neckDir = J.head.clone().sub(J.chest);
  const neckLen = neckDir.length();
  neckDir.normalize();
  const p = new V3();
  const stats = {};
  for (let i = 0; i < n; i++) {
    p.fromBufferAttribute(pos, i);
    const w = {};
    const add = (name, v) => { if (v > 1e-4) w[name] = (w[name] || 0) + v; };
    // Tail
    const u = p.clone().sub(tail.root).dot(tail.axis) / tail.len;
    const tailW = p.z < fit.rearMinZ + 0.04 * H && p.y > bellyY * 0.8 ? sstep(-0.1, 0.12, u) : 0;
    if (tailW > 0) {
      const uu = Math.min(0.9999, Math.max(0, u)) * tailN;
      const k = Math.floor(uu);
      const e = sstep(0, 1, uu - k);
      add('tail' + k, tailW * (1 - e));
      add('tail' + (k + 1), tailW * e);
    }
    // Legs: under the belly a vertex is all leg. Over the belly the leg weight goes to zero at the back line.
    let legW = 0;
    let leg = null;
    let best = 1e9;
    for (const L of LEGS) {
      const c = col[L.key];
      const d = Math.max(Math.abs(p.x - c.cx) / c.hx, Math.abs(p.z - c.cz) / c.hz);
      if (d < best) { best = d; leg = L; }
    }
    const inLegZone = p.z > fit.rearMinZ - 0.02 * H && p.z < fit.frontMaxZ + 0.02 * H;
    if (inLegZone) {
      const up = 1 - sstep(bellyY - 0.03 * H, hipY + 0.5 * (backY - hipY), p.y);
      const side = p.y < bellyY ? 1 : 1 - sstep(1.1, 2.0, best);
      legW = up * side * (1 - tailW);
    }
    if (legW > 0) {
      const band = 0.12 * hipY;
      const a = sstep(hipY * 0.55 + band, hipY * 0.55 - band, p.y); // 0 over the knee, 1 under it
      const b = sstep(hipY * 0.14 + band * 0.6, hipY * 0.14 - band * 0.6, p.y); // 1 under the ankle
      add(leg.j[0], legW * (1 - a));
      add(leg.j[1], legW * a * (1 - b));
      add(leg.j[2], legW * a * b);
    }
    // Torso, neck and head share the rest.
    const rem = (1 - tailW) * (1 - legW);
    if (rem > 0) {
      const t = (p.z - J.hips.z) / (J.chest.z - J.hips.z);
      const wh = 1 - sstep(0.15, 0.5, t);
      const wc = sstep(0.5, 0.85, t);
      const un = p.clone().sub(J.chest).dot(neckDir) / neckLen;
      const nW = p.z > J.chest.z ? sstep(0.1, 0.5, un) : 0;
      const hW = sstep(0.7, 1.0, un);
      add('hips', rem * wh);
      add('spine', rem * (1 - wh - wc));
      add('chest', rem * wc * (1 - nW));
      add('neck', rem * wc * nW * (1 - hW));
      add('head', rem * wc * nW * hW);
    }
    const top = Object.entries(w).sort((x, y) => y[1] - x[1]).slice(0, 4);
    const sum = top.reduce((s, e) => s + e[1], 0);
    top.forEach(([name, v], k) => { si[i * 4 + k] = idx[name]; sw[i * 4 + k] = v / sum; stats[name] = (stats[name] || 0) + v / sum; });
  }
  geom.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4));
  geom.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4));
  return stats;
}

// The skin: geometry that faces +z, its texture, and the quadruped plan.
export function quadSkin(src, map, plan, opts = {}) {
  const geom = src.clone();
  geom.rotateY(THREE.MathUtils.degToRad(opts.yaw ?? -90));
  geom.computeBoundingBox();
  geom.translate(0, -geom.boundingBox.min.y, 0);
  // Size: the hip joint of the model goes to the height of the hip joint of the plan.
  const fit0 = fitQuad(geom, plan);
  const normal = { len: {}, thick: 1, headScale: 1 };
  const planHip = plan.rootY(normal) + plan.skel.thighL.o[1];
  const s = planHip / fit0.hipY;
  geom.translate(-fit0.x0, 0, 0);
  geom.scale(s, s, s);
  const fit = fitQuad(geom, plan);
  const J = fit.J;
  const chain = plan.chains.find((c) => c.name === 'tail');
  const tailN = chain.n;
  for (let k = 0; k <= tailN; k++) J['tail' + k] = fit.tail.root.clone().addScaledVector(fit.tail.axis, (fit.tail.len * k) / tailN);
  const names = ['hips', 'spine', 'chest', 'neck', 'head', ...LEGS.flatMap((L) => L.j.slice(0, 3)), ...Array.from({ length: tailN + 1 }, (_, k) => 'tail' + k)];
  const stats = quadWeights(geom, fit, names, tailN);

  const group = new THREE.Group();
  const bones = {};
  const list = [];
  const inv = [];
  for (const nm of names) {
    const b = new THREE.Bone();
    b.name = nm;
    group.add(b);
    bones[nm] = b;
    list.push(b);
    inv.push(new M4().makeTranslation(-J[nm].x, -J[nm].y, -J[nm].z));
  }
  const sk = new THREE.Skeleton(list, inv);
  for (const mat of [toon(map), hullMaterial(opts.hull ?? 0.004)]) {
    const m = new THREE.SkinnedMesh(geom, mat);
    m.frustumCulled = false;
    group.add(m);
    m.bind(sk, new M4());
  }
  // For each joint: its parent, and the child that gives its direction. swing = model rest direction -> plan rest direction.
  const TREE = [['hips', null, 'spine'], ['spine', 'hips', 'chest'], ['chest', 'spine', 'neck'], ['neck', 'chest', 'head'], ['head', 'neck', 'headTop']];
  for (const L of LEGS) TREE.push([L.j[0], L.parent, L.j[1]], [L.j[1], L.j[0], L.j[2]], [L.j[2], L.j[1], L.j[3]]);
  const swing = {};
  for (const [j, , c] of TREE) {
    const m = J[c].clone().sub(J[j]).normalize();
    swing[j] = new Q().setFromUnitVectors(m, new V3(...plan.skel[c].o).normalize());
  }
  const pawRest = LEGS.map((L) => ({ j: L.j[2], p: new V3(J[L.j[2]].x, 0, J[L.j[2]].z) }));

  function scales(body) {
    const L = (g) => body.len[g] ?? 1;
    const t = body.thick;
    const S = {
      hips: [L('hipw'), t, L('torso')], spine: [(L('hipw') + L('shoulder')) / 2, t, L('torso')], chest: [L('shoulder'), t, L('torso')],
      neck: [L('neck'), L('neck'), L('neck')], head: [body.headScale, body.headScale, body.headScale],
    };
    for (const Lg of LEGS) {
      S[Lg.j[0]] = S[Lg.j[1]] = [t, L(Lg.g[0]), t];
      S[Lg.j[2]] = [L(Lg.g[1]), L(Lg.g[1]), L(Lg.g[1])];
    }
    return S;
  }
  const R = {};
  const P = {};
  const tan = new V3();
  const prev = new V3();
  const q = new Q();
  const sw2 = new Q();
  const v = new V3();
  function apply(st, body) {
    const S = scales(body);
    P.hips = st.pos.hips.clone();
    for (const [j, parent] of TREE) {
      R[j] = st.rot[j].clone().multiply(swing[j]);
      if (parent) P[j] = v.copy(J[j]).sub(J[parent]).multiply(new V3(...S[parent])).applyQuaternion(R[parent]).add(P[parent]).clone();
    }
    // Floor rule of the model: no paw goes under the ground.
    let lowY = 0;
    for (const pw of pawRest) lowY = Math.min(lowY, v.copy(pw.p).sub(J[pw.j]).multiply(new V3(...S[pw.j])).applyQuaternion(R[pw.j]).add(P[pw.j]).y);
    for (const [j] of TREE) {
      bones[j].position.copy(P[j]).y -= lowY;
      bones[j].quaternion.copy(R[j]);
      bones[j].scale.set(...S[j]);
    }
    // Tail: the chain of the motion data gives the directions. The model keeps its own tail length.
    const ch = st.chains.tail;
    const tl = body.len.tail ?? 1;
    const seg = (fit.tail.len / tailN) * tl;
    const pt = v.copy(fit.tail.root).sub(J.hips).multiply(new V3(...S.hips)).applyQuaternion(R.hips).add(P.hips).clone();
    pt.y -= lowY;
    for (let k = 0; k <= tailN; k++) {
      tan.copy(ch.pts[Math.min(tailN, k + 1)]).sub(ch.pts[Math.max(0, k - 1)]).normalize();
      if (k === 0) { q.copy(R.hips); prev.copy(fit.tail.axis).applyQuaternion(R.hips); }
      q.premultiply(sw2.setFromUnitVectors(prev, tan));
      prev.copy(tan);
      const b = bones['tail' + k];
      b.position.copy(pt);
      b.quaternion.copy(q);
      b.scale.set(tl, tl, tl);
      tan.copy(ch.pts[Math.min(tailN, k + 1)]).sub(ch.pts[Math.min(tailN - 1, k)]).normalize();
      pt.addScaledVector(tan, seg);
    }
  }
  const r3 = (p) => p.toArray().map((x) => +x.toFixed(3));
  return {
    group, apply, covers: { segs: true, blobs: true, chains: new Set(['tail']) },
    info: { scale: +s.toFixed(3), H: +fit.H.toFixed(3), bellyY: +fit.bellyY.toFixed(3), backY: +fit.backY.toFixed(3), hipY: +fit.hipY.toFixed(3), tailLen: +fit.tail.len.toFixed(3), joints: Object.fromEntries(Object.entries(J).map(([k, p]) => [k, r3(p)])), weights: Object.fromEntries(Object.entries(stats).map(([k, x]) => [k, Math.round(x)])) },
  };
}
