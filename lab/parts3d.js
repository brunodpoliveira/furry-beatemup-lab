// Mesh surgery for the part swap. All positions are in the bind space of the base model
// (y up, height about 1, feet at y = 0). No function here needs a rig on the mesh that it cuts:
// the bone positions of the base model are the template for every model made on the same body.
import * as THREE from 'three';

const V3 = THREE.Vector3;

// One id for all vertices at the same position. A GLB splits vertices at UV seams.
export function weld(pos) {
  const map = new Map();
  const id = new Int32Array(pos.count);
  let n = 0;
  for (let i = 0; i < pos.count; i++) {
    const k = Math.round(pos.getX(i) * 2e4) + ',' + Math.round(pos.getY(i) * 2e4) + ',' + Math.round(pos.getZ(i) * 2e4);
    let v = map.get(k);
    if (v === undefined) { v = n++; map.set(k, v); }
    id[i] = v;
  }
  return { id, n };
}

function distSeg(p, a, b, ab, t) {
  ab.subVectors(b, a);
  const u = Math.min(1, Math.max(0, t.subVectors(p, a).dot(ab) / ab.lengthSq()));
  return t.copy(a).addScaledVector(ab, u).distanceTo(p);
}

// Body bone segments of the template. bp: bone name -> position in bind space.
export function boneSegs(bp) {
  const S = (a, b) => [bp[a], bp[b]];
  const segs = [S('Hips', 'Spine2'), S('LeftUpLeg', 'RightUpLeg')];
  for (const s of ['Left', 'Right']) {
    segs.push(S(s + 'UpLeg', s + 'Leg'), S(s + 'Leg', s + 'Foot'), S(s + 'Foot', s + 'ToeBase'), S(s + 'Arm', s + 'ForeArm'), S(s + 'ForeArm', s + 'Hand'));
  }
  return segs;
}

// The height where the neck is thinnest, near the head joint of the template.
export function findNeckY(pos, tpl) {
  const lo = tpl.headY - 0.05;
  const step = 0.005;
  const n = 24;
  const r = new Float32Array(n);
  for (let i = 0; i < pos.count; i++) {
    const s = Math.floor((pos.getY(i) - lo) / step);
    if (s < 0 || s >= n) continue;
    const d = Math.hypot(pos.getX(i) - tpl.neck.x, pos.getZ(i) - tpl.neck.z);
    if (d > r[s]) r[s] = d;
  }
  let best = 0;
  for (let s = 1; s < n; s++) if (r[s] > 0 && r[s] < r[best]) best = s;
  return { y: lo + (best + 0.5) * step, profile: Array.from(r, (v) => +v.toFixed(3)) };
}

// Class of each triangle: 0 body, 1 head, 2 tail.
// Head: above the neck height. Tail: the largest connected group of triangles that is behind the body
// and farther from every body bone than the body surface is.
export function classify(pos, index, tpl, neckY, opt = {}) {
  const margin = opt.margin ?? 1.4;
  const segs = tpl.segs;
  const nSeg = segs.length;
  const p = new V3();
  const ab = new V3();
  const t = new V3();
  const near = new Int16Array(pos.count);
  const dist = new Float32Array(pos.count);
  const back = new Float32Array(pos.count);
  const front = segs.map(() => []);
  for (let i = 0; i < pos.count; i++) {
    p.fromBufferAttribute(pos, i);
    let bd = 1e9;
    let bs = 0;
    for (let s = 0; s < nSeg; s++) {
      const d = distSeg(p, segs[s][0], segs[s][1], ab, t);
      if (d < bd) { bd = d; bs = s; }
    }
    near[i] = bs;
    dist[i] = bd;
    back[i] = -t.subVectors(p, tpl.hips).dot(tpl.fwd);
    if (back[i] < 0 && p.y < neckY) front[bs].push(bd);
  }
  // radius of each body segment, measured on the front half, where no tail is
  const radius = front.map((a) => { a.sort((x, y) => x - y); return a.length ? a[Math.floor(a.length * 0.95)] : 0.05; });
  const cand = new Uint8Array(pos.count);
  for (let i = 0; i < pos.count; i++) {
    cand[i] = back[i] > 0 && pos.getY(i) < tpl.hips.y + 0.1 && dist[i] > radius[near[i]] * margin ? 1 : 0;
  }
  const w = weld(pos);
  const parent = new Int32Array(w.n).map((_, i) => i);
  const find = (a) => { while (parent[a] !== a) { parent[a] = parent[parent[a]]; a = parent[a]; } return a; };
  const nTri = index.count / 3;
  const cls = new Uint8Array(nTri);
  const isCand = new Uint8Array(nTri);
  for (let f = 0; f < nTri; f++) {
    const a = index.getX(f * 3);
    const b = index.getX(f * 3 + 1);
    const c = index.getX(f * 3 + 2);
    if ((pos.getY(a) + pos.getY(b) + pos.getY(c)) / 3 > neckY) { cls[f] = 1; continue; }
    if (cand[a] && cand[b] && cand[c]) {
      isCand[f] = 1;
      parent[find(w.id[a])] = find(w.id[b]);
      parent[find(w.id[b])] = find(w.id[c]);
    }
  }
  const count = new Map();
  for (let f = 0; f < nTri; f++) if (isCand[f]) { const r = find(w.id[index.getX(f * 3)]); count.set(r, (count.get(r) || 0) + 1); }
  let top = -1;
  let topN = 0;
  for (const [r, n] of count) if (n > topN) { top = r; topN = n; }
  for (let f = 0; f < nTri; f++) if (isCand[f] && find(w.id[index.getX(f * 3)]) === top) cls[f] = 2;
  return { cls, weldId: w.id, radius: radius.map((v) => +v.toFixed(3)), tailTris: topN };
}

// Boundary between the triangles of class c and the other triangles: the loops and their centres.
// Each edge keeps the order that it has in the triangle that is NOT of class c.
export function boundary(pos, index, cls, weldId, c) {
  const key = (a, b) => (a < b ? a * 1e7 + b : b * 1e7 + a);
  const inC = new Set();
  const nTri = index.count / 3;
  for (let f = 0; f < nTri; f++) {
    if (cls[f] !== c) continue;
    for (let e = 0; e < 3; e++) inC.add(key(weldId[index.getX(f * 3 + e)], weldId[index.getX(f * 3 + ((e + 1) % 3))]));
  }
  const edges = [];
  for (let f = 0; f < nTri; f++) {
    if (cls[f] === c) continue;
    for (let e = 0; e < 3; e++) {
      const a = index.getX(f * 3 + e);
      const b = index.getX(f * 3 + ((e + 1) % 3));
      if (inC.has(key(weldId[a], weldId[b]))) edges.push([a, b]);
    }
  }
  // group the edges into loops
  const parent = new Map();
  const find = (a) => { let r = a; while (parent.get(r) !== r) r = parent.get(r); parent.set(a, r); return r; };
  for (const [a, b] of edges) for (const v of [weldId[a], weldId[b]]) if (!parent.has(v)) parent.set(v, v);
  for (const [a, b] of edges) parent.set(find(weldId[a]), find(weldId[b]));
  const loops = new Map();
  const p = new V3();
  for (const [a, b] of edges) {
    const r = find(weldId[a]);
    if (!loops.has(r)) loops.set(r, { edges: [], centre: new V3(), n: 0 });
    const L = loops.get(r);
    L.edges.push([a, b]);
    L.centre.add(p.fromBufferAttribute(pos, a)).add(p.fromBufferAttribute(pos, b));
    L.n += 2;
  }
  const out = [...loops.values()].sort((x, y) => y.n - x.n);
  for (const L of out) L.centre.multiplyScalar(1 / L.n);
  return out;
}

// A new geometry with the triangles that pass keep(f), and with each cut hole closed by a fan of new vertices.
// Each fan has one flat colour: the texture colour at the vertex uvRef, or at a vertex of its own loop.
// bodySide: the loop edges come from the kept triangles (true) or from the removed triangles (false).
export function cappedSubset(g, keep, loops, bodySide, uvRef = -1) {
  const src = g.index.array;
  const out = [];
  for (let f = 0; f < src.length / 3; f++) if (keep(f)) out.push(src[f * 3], src[f * 3 + 1], src[f * 3 + 2]);
  const n0 = g.attributes.position.count;
  const pos = g.attributes.position;
  const extra = []; // [source vertex, loop index, is centre]
  const normals = [];
  const pa = new V3();
  const pb = new V3();
  loops.forEach((L, li) => {
    const dup = new Map();
    const get = (v) => { if (!dup.has(v)) { dup.set(v, n0 + extra.length); extra.push([v, li, false]); } return dup.get(v); };
    const centre = n0 + extra.length;
    extra.push([L.edges[0][0], li, true]);
    const nrm = new V3();
    for (const [a, b] of L.edges) {
      const [u, v] = bodySide ? [b, a] : [a, b];
      out.push(get(u), get(v), centre);
      pa.fromBufferAttribute(pos, u).sub(L.centre);
      pb.fromBufferAttribute(pos, v).sub(L.centre);
      nrm.add(pa.cross(pb));
    }
    normals.push(nrm.normalize());
  });
  const ng = new THREE.BufferGeometry();
  for (const k of Object.keys(g.attributes)) {
    const at = g.attributes[k];
    const n = at.itemSize;
    const arr = new at.array.constructor((n0 + extra.length) * n);
    arr.set(at.array);
    extra.forEach(([v, li, isCentre], i) => {
      const from = k === 'uv' ? (uvRef >= 0 ? uvRef : loops[li].edges[0][0]) : v;
      for (let c = 0; c < n; c++) arr[(n0 + i) * n + c] = at.array[from * n + c];
      if (k === 'position' && isCentre) loops[li].centre.toArray(arr, (n0 + i) * 3);
      if (k === 'normal') normals[li].toArray(arr, (n0 + i) * 3);
    });
    ng.setAttribute(k, new THREE.BufferAttribute(arr, n, at.normalized));
  }
  ng.setIndex(out);
  return ng;
}

// The vertex of the kept triangles that is nearest to their centre. Its texture colour is the colour of a cap.
export function midVertex(g, keep) {
  const src = g.index.array;
  const pos = g.attributes.position;
  const seen = new Set();
  for (let f = 0; f < src.length / 3; f++) if (keep(f)) for (let e = 0; e < 3; e++) seen.add(src[f * 3 + e]);
  const c = new V3();
  const p = new V3();
  for (const v of seen) c.add(p.fromBufferAttribute(pos, v));
  c.multiplyScalar(1 / Math.max(1, seen.size));
  let best = -1;
  let bd = 1e9;
  for (const v of seen) { const d = p.fromBufferAttribute(pos, v).distanceToSquared(c); if (d < bd) { bd = d; best = v; } }
  return best;
}

// A copy of a geometry with only its used vertices, moved by map(p) and bound to one bone.
export function rebind(g, map, bone) {
  const src = g.index.array;
  const used = new Map();
  const idx = [];
  for (let i = 0; i < src.length; i++) {
    const v = src[i];
    if (!used.has(v)) used.set(v, used.size);
    idx.push(used.get(v));
  }
  const n = used.size;
  const P = new Float32Array(n * 3);
  const N = new Float32Array(n * 3);
  const U = new Float32Array(n * 2);
  const SI = new Uint16Array(n * 4);
  const SW = new Float32Array(n * 4);
  const p = new V3();
  for (const [v, i] of used) {
    map(p.fromBufferAttribute(g.attributes.position, v)).toArray(P, i * 3);
    N.set([g.attributes.normal.getX(v), g.attributes.normal.getY(v), g.attributes.normal.getZ(v)], i * 3);
    U.set([g.attributes.uv.getX(v), g.attributes.uv.getY(v)], i * 2);
    SI[i * 4] = bone;
    SW[i * 4] = 1;
  }
  const ng = new THREE.BufferGeometry();
  ng.setAttribute('position', new THREE.BufferAttribute(P, 3));
  ng.setAttribute('normal', new THREE.BufferAttribute(N, 3));
  ng.setAttribute('uv', new THREE.BufferAttribute(U, 2));
  ng.setAttribute('skinIndex', new THREE.BufferAttribute(SI, 4));
  ng.setAttribute('skinWeight', new THREE.BufferAttribute(SW, 4));
  ng.setIndex(idx);
  return ng;
}

// Joints of a tail piece: the root (the tail vertices nearest to the anchor on the body), then one joint at each
// equal step of the length, then the tip. The measure along the tail is the distance from the root.
export function tailRig(g, anchor, bonesN = 4) {
  const pos = g.attributes.position;
  const verts = [...new Set(g.index.array)];
  const p = new V3();
  let near = null;
  let bd = 1e9;
  for (const v of verts) { const d = p.fromBufferAttribute(pos, v).distanceToSquared(anchor); if (d < bd) { bd = d; near = p.clone(); } }
  const centre = (from, test) => {
    const c = new V3();
    let n = 0;
    for (const v of verts) if (test(p.fromBufferAttribute(pos, v).distanceTo(from))) { c.add(p); n++; }
    return c.multiplyScalar(1 / Math.max(1, n));
  };
  const root = centre(near, (d) => d < 0.05);
  let dmax = 0;
  for (const v of verts) dmax = Math.max(dmax, p.fromBufferAttribute(pos, v).distanceTo(root));
  const joints = [root];
  for (let k = 1; k < bonesN; k++) joints.push(centre(root, (d) => Math.abs(d / dmax - k / bonesN) < 0.05));
  joints.push(centre(root, (d) => d > 0.93 * dmax));
  return { root, joints, dmax, verts, bonesN };
}

// Skin weights of a tail piece: the hips bone at the root, then a smooth blend from each tail bone to the next.
// idx: the skeleton index of each tail bone, from root to tip.
export function skinTail(g, rig, iHips, idx) {
  const pos = g.attributes.position;
  const si = g.attributes.skinIndex;
  const sw = g.attributes.skinWeight;
  const sm = (t) => { const c = Math.min(1, Math.max(0, t)); return c * c * (3 - 2 * c); };
  const p = new V3();
  const n = idx.length;
  for (const v of rig.verts) {
    const u = p.fromBufferAttribute(pos, v).distanceTo(rig.root) / rig.dmax;
    const x = Math.min(n - 1, Math.max(0, u * n - 0.5));
    const k = Math.min(n - 2, Math.floor(x));
    const f = sm(x - k);
    const a = sm(u / 0.1);
    si.setXYZW(v, iHips, idx[k], idx[k + 1], 0);
    sw.setXYZW(v, 1 - a, a * (1 - f), a * f, 0);
  }
  si.needsUpdate = true;
  sw.needsUpdate = true;
}

// A copy of a texture with the fur colour changed. rule(r, g, b) returns [r, g, b] or null for no change.
export function recolour(tex, rule, size = 2048) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const x = c.getContext('2d', { willReadFrequently: true });
  x.drawImage(tex.image, 0, 0, size, size);
  const d = x.getImageData(0, 0, size, size);
  const a = d.data;
  for (let i = 0; i < a.length; i += 4) {
    const o = rule(a[i], a[i + 1], a[i + 2]);
    if (o) { a[i] = o[0]; a[i + 1] = o[1]; a[i + 2] = o[2]; }
  }
  x.putImageData(d, 0, 0);
  const t = new THREE.CanvasTexture(c);
  t.flipY = tex.flipY;
  t.colorSpace = tex.colorSpace;
  t.wrapS = tex.wrapS;
  t.wrapT = tex.wrapT;
  return t;
}
