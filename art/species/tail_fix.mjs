// Tail fix for a rigged GLB from the RFab rig stage. The rig has no tail bone, and the rig stage binds a tail to the
// nearest bones: a thigh, and for a long tail a foot. The tail then swings with one leg and tears in a kick.
// This script binds the tail to the Hips bone, the way the tail of the lab fox is bound. With --wings it also binds
// the parts that stand out behind the upper back (small wings) to Spine2 in place of the arm bones.
//
// It changes only the values of JOINTS_0 and WEIGHTS_0 for the selected vertices. Every other byte of the file stays
// the same: the same mesh, the same textures, the same bones.
//
// Usage: node tail_fix.mjs <in.glb> <out.glb> [--d0 N] [--tilt DEG] [--blend 0.03] [--wings] [--wing-d0 0.07] [--wing-blend 0.03]
//        node tail_fix.mjs <in.glb> --scan        (prints the numbers that the rules use, writes nothing)
//
// How it finds the tail:
//   d = how far a vertex is behind the Hips joint (the model faces the direction from the foot to the toe).
//   d0 = how far the back of the calves is behind the Hips joint (the value that 90 % of the shin vertices are in front of).
//   The set "d > d0, below the Hips joint + 0.10" has one part that holds the rearmost vertex of the model.
//   That part is the tail and the rump that it grows from: all that stands out behind the back of the legs.
//   A vertex of that part gets the share t = smoothstep(d0, d0 + blend, d) of the Hips bone, and keeps 1 - t of its old
//   weights. So the tail follows the Hips bone only, and the change starts gently at the rump.
//   The best blend is not the same for each model. tail_fix_all.sh holds the value of each character: the value with
//   the fewest poses that have a torn edge (an edge over 4x) in the 209 key poses of the game. blend_sweep.sh measures
//   this with game_pose_check.mjs, and blend_sweep.txt holds the numbers.
//   A plane nearer to the tail (the thin place where the tail joins the body) gives a worse result: the fur at the
//   tail root stays with the thigh, and it tears away from the tail in a kick (measured with pose_test.py).
//   --d0 sets the distance by hand. --tilt turns the plane down by an angle, for a model where the plane must not be upright.
//   A model whose rearmost point is less than 0.15 behind the Hips joint has a short ball tail or no tail: the script
//   does not change it, because the rig stage binds a ball tail mostly to the Hips bone already.
// How it finds the wings (--wings): the parts of the set "more than wing-d0 behind the Hips joint, above the Hips joint,
//   not owned by the head, not the tail" that reach 0.03 or more behind that distance and that arm bones own for 20 % or more.
//   Their shoulder, arm and hand weights move to Spine2 with the same kind of blend.
import fs from 'node:fs';

const argv = process.argv.slice(2);
const VALUE_OPTS = ['--d0', '--tilt', '--blend', '--wing-d0', '--wing-blend'];
const flag = (n) => argv.includes(`--${n}`);
const opt = (n, def) => { const i = argv.indexOf(`--${n}`); return i >= 0 ? Number(argv[i + 1]) : def; };
const files = argv.filter((a, i) => !a.startsWith('--') && !(i > 0 && VALUE_OPTS.includes(argv[i - 1])));
const [inFile, outFile] = files;
const scanOnly = flag('scan');
if (!inFile || (!outFile && !scanOnly)) { console.error('usage: node tail_fix.mjs <in.glb> <out.glb> [--d0 N --tilt DEG] [--blend N] [--wings] [--wing-d0 N] [--wing-blend N] | <in.glb> --scan'); process.exit(2); }

const buf = fs.readFileSync(inFile);
if (buf.readUInt32LE(0) !== 0x46546c67) throw new Error('not a GLB file');
const jsonLen = buf.readUInt32LE(12);
const g = JSON.parse(buf.subarray(20, 20 + jsonLen).toString('utf8'));
const binStart = 20 + jsonLen + 8;
const COMP = { 5121: [1, 'readUInt8'], 5123: [2, 'readUInt16LE'], 5125: [4, 'readUInt32LE'], 5126: [4, 'readFloatLE'] };
const NUM = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 };
function layout(i) {
  const a = g.accessors[i]; const bv = g.bufferViews[a.bufferView];
  const [size, fn] = COMP[a.componentType]; const n = NUM[a.type];
  return { a, size, fn, n, stride: bv.byteStride || size * n, base: binStart + (bv.byteOffset || 0) + (a.byteOffset || 0) };
}
function readAcc(i) {
  const L = layout(i); const out = new Array(L.a.count);
  for (let k = 0; k < L.a.count; k++) { const row = new Array(L.n); for (let e = 0; e < L.n; e++) row[e] = buf[L.fn](L.base + k * L.stride + e * L.size); out[k] = row; }
  return out;
}
if (g.meshes.length !== 1 || g.meshes[0].primitives.length !== 1) throw new Error('this script handles a file with one mesh and one primitive');
const prim = g.meshes[0].primitives[0];
const LJ = layout(prim.attributes.JOINTS_0); const LW = layout(prim.attributes.WEIGHTS_0);
if (LJ.a.componentType !== 5121 || LW.a.componentType !== 5126) throw new Error('this script handles JOINTS_0 as unsigned bytes and WEIGHTS_0 as floats');
const pos = readAcc(prim.attributes.POSITION); const J = readAcc(prim.attributes.JOINTS_0); const W = readAcc(prim.attributes.WEIGHTS_0);
const idx = readAcc(prim.indices).map((r) => r[0]);
const N = pos.length;
const skin = g.skins[0];
const names = skin.joints.map((j) => g.nodes[j].name.replace('mixamorig:', ''));
const joint = (n) => { const k = names.indexOf(n); if (k < 0) throw new Error(`the file has no bone "${n}"`); return k; };
const ibm = readAcc(skin.inverseBindMatrices);
const jointPos = (n) => { const m = ibm[joint(n)]; const t = [m[12], m[13], m[14]]; return [-(m[0] * t[0] + m[1] * t[1] + m[2] * t[2]), -(m[4] * t[0] + m[5] * t[1] + m[6] * t[2]), -(m[8] * t[0] + m[9] * t[1] + m[10] * t[2])]; };
const hips = jointPos('Hips');
const fwd = Math.sign(jointPos('LeftToeBase')[0] - jointPos('LeftFoot')[0]) || 1;
/** How far a point is behind the Hips joint. */
const d = (q) => (hips[0] - q[0]) * fwd;
/** How far a point is behind the plane through the Hips joint with a normal that is tilted down by `deg` degrees. */
const behind = (q, deg) => { const a = (deg * Math.PI) / 180; return Math.cos(a) * d(q) + Math.sin(a) * (hips[1] - q[1]); };
const TOP = hips[1] + 0.10; // the tail is below this height

// Join the vertices that a UV seam splits, so that the mesh is one connected surface again.
const byKey = new Map(); const wid = new Int32Array(N); let U = 0;
for (let v = 0; v < N; v++) { const k = pos[v].map((c) => Math.round(c * 1e5)).join(','); let u = byKey.get(k); if (u === undefined) { u = U++; byKey.set(k, u); } wid[v] = u; }
const adj = Array.from({ length: U }, () => new Set());
for (let t = 0; t < idx.length; t += 3) { const a = wid[idx[t]]; const b = wid[idx[t + 1]]; const c = wid[idx[t + 2]]; adj[a].add(b); adj[a].add(c); adj[b].add(a); adj[b].add(c); adj[c].add(a); adj[c].add(b); }
const upos = new Array(U); for (let v = 0; v < N; v++) upos[wid[v]] = pos[v];
const headShare = new Float32Array(U); // the weight of the head and the neck: horns, ears and a mane stay with the head
const armShare = new Float32Array(U); // the weight of the shoulder, arm and hand bones
for (let v = 0; v < N; v++) {
  let h = 0; let a = 0;
  for (let e = 0; e < 4; e++) { const n = names[J[v][e]]; if (/Head|Neck/.test(n)) h += W[v][e]; if (/Shoulder|Arm|Hand/.test(n)) a += W[v][e]; }
  headShare[wid[v]] = Math.max(headShare[wid[v]], h); armShare[wid[v]] = Math.max(armShare[wid[v]], a);
}
/** The connected part of the set `ok` that holds the vertex `start`. */
function partWith(start, ok) {
  const seen = new Uint8Array(U); const members = []; const stack = [start]; seen[start] = 1;
  while (stack.length) { const v = stack.pop(); members.push(v); for (const w of adj[v]) if (!seen[w] && ok(w)) { seen[w] = 1; stack.push(w); } }
  return members;
}
function components(ok) {
  const id = new Int32Array(U).fill(-1); const list = [];
  for (let s = 0; s < U; s++) {
    if (id[s] !== -1 || !ok(s)) continue;
    const c = list.length; const members = []; const stack = [s]; id[s] = c;
    while (stack.length) { const v = stack.pop(); members.push(v); for (const w of adj[v]) if (id[w] === -1 && ok(w)) { id[w] = c; stack.push(w); } }
    list.push(members);
  }
  return list;
}
const cutEdges = (members, inSet) => { let n = 0; for (const u of members) for (const w of adj[u]) if (!inSet(w)) n++; return n; };
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const r3 = (x) => +x.toFixed(3);

// ---- the tail
let rear = -1;
for (let u = 0; u < U; u++) if (upos[u][1] < TOP && (rear < 0 || d(upos[u]) > d(upos[rear]))) rear = u;
const reach = d(upos[rear]);
function tailAt(tilt, d0) {
  const inSet = (u) => behind(upos[u], tilt) > d0 && upos[u][1] < TOP;
  if (!inSet(rear)) return null;
  const members = partWith(rear, inSet);
  return { tilt, d0, members, cut: cutEdges(members, inSet) };
}
// The back of the calves: 90 % of the vertices that the two shin bones own are in front of this distance.
const shinD = [];
for (let v = 0; v < N; v++) { let s = 0; for (let e = 0; e < 4; e++) if (/^(Left|Right)Leg$/.test(names[J[v][e]])) s += W[v][e]; if (s >= 0.8) shinD.push(d(pos[v])); }
shinD.sort((a, b) => a - b);
const calfBack = shinD.length ? shinD[Math.floor(shinD.length * 0.9)] : 0.055;
const LONG_TAIL = 0.15;
let tail = null;
if (reach < LONG_TAIL) console.log(`no long tail: the rearmost point below the hips is only ${r3(reach)} behind the Hips joint (the limit is ${LONG_TAIL})`);
else tail = tailAt(opt('tilt', 0), opt('d0', calfBack));

// ---- the wings: the parts that stand out behind the back above the Hips joint, that the head does not own,
// and that are not the tail
const wingD0 = opt('wing-d0', 0.07);
const tailSet = new Uint8Array(U); if (tail) for (const u of tail.members) tailSet[u] = 1;
function wingsAt(d0) {
  const inSet = (u) => d(upos[u]) > d0 && upos[u][1] >= hips[1] && headShare[u] < 0.5 && !tailSet[u];
  return components(inSet).map((members) => {
    let far = 0; let zmin = 9; let zmax = -9; let ymin = 9; let ymax = -9; let arm = 0;
    for (const u of members) { far = Math.max(far, d(upos[u])); zmin = Math.min(zmin, upos[u][2]); zmax = Math.max(zmax, upos[u][2]); ymin = Math.min(ymin, upos[u][1]); ymax = Math.max(ymax, upos[u][1]); arm += armShare[u]; }
    return { d0, members, far, zmin, zmax, ymin, ymax, armPct: +(100 * arm / members.length).toFixed(1), cut: cutEdges(members, inSet) };
  });
}

if (scanOnly) {
  console.log(`file ${inFile}`);
  console.log(`hips joint ${hips.map(r3)} | forward ${fwd > 0 ? '+X' : '-X'} | the tail is below height ${r3(TOP)} | rearmost point below it: ${r3(reach)} behind the hips`);
  console.log(`  back of the calves: ${r3(calfBack)} behind the hips (${shinD.length} shin vertices)`);
  for (let d0 = 0.03; d0 <= Math.min(0.12, reach - 0.03) + 1e-9; d0 += 0.005) { const t = tailAt(0, d0); if (t) console.log(`  plane at ${d0.toFixed(3)}: ${String(t.members.length).padStart(5)} verts behind it, ${String(t.cut).padStart(4)} edges across it`); }
  if (tail) console.log(`  chosen: tilt ${tail.tilt}, d0 ${tail.d0.toFixed(3)}, ${tail.members.length} verts, ${tail.cut} edges across the plane`);
  for (const d0 of [0.05, 0.06, 0.07, 0.08, 0.09, 0.10]) for (const w of wingsAt(d0)) if (w.members.length >= 5) console.log(`  upper d0 ${d0.toFixed(2)}  verts ${String(w.members.length).padStart(5)}  reach ${r3(w.far)}  y ${r3(w.ymin)}..${r3(w.ymax)}  z ${r3(w.zmin)}..${r3(w.zmax)}  arm bones ${w.armPct} %  edges across ${w.cut}`);
  process.exit(0);
}

// ---- move weights
const HIPS = joint('Hips'); const CHEST = joint('Spine2');
const isArm = names.map((n) => /Shoulder|Arm|Hand/.test(n));
/** Moves the share t of the weights that `from` selects to the bone `target`. */
function move(v, from, target, t) {
  if (t <= 0) return false;
  const j = J[v]; const w = W[v];
  let moved = 0;
  for (let e = 0; e < 4; e++) if (w[e] > 0 && j[e] !== target && from(j[e])) { moved += w[e] * t; w[e] *= 1 - t; }
  if (moved <= 0) return false;
  let slot = -1;
  for (let e = 0; e < 4; e++) if (w[e] > 0 && j[e] === target) slot = e;
  if (slot < 0) for (let e = 0; e < 4; e++) if (w[e] <= 1e-6) { slot = e; w[e] = 0; break; }
  if (slot < 0) { slot = 0; for (let e = 1; e < 4; e++) if (w[e] < w[slot]) slot = e; w[slot] = 0; } // four other bones: the smallest one goes
  j[slot] = target; w[slot] += moved;
  let sum = 0;
  for (let e = 0; e < 4; e++) { if (w[e] < 1e-6) { w[e] = 0; j[e] = 0; } sum += w[e]; }
  for (let e = 0; e < 4; e++) w[e] /= sum;
  return true;
}
const share = (verts, test) => { let a = 0; let all = 0; for (const v of verts) for (let e = 0; e < 4; e++) { all += W[v][e]; if (test(names[J[v][e]])) a += W[v][e]; } return all ? +(100 * a / all).toFixed(1) : 0; };
const report = { file: inFile, out: outFile };
let changed = 0;

if (tail) {
  const tip = behind(upos[rear], tail.tilt);
  const blend = opt('blend', Math.min(0.03, (tip - tail.d0) / 2));
  const verts = []; for (let v = 0; v < N; v++) if (tailSet[wid[v]]) verts.push(v);
  const before = { hips: share(verts, (n) => n === 'Hips'), legs: share(verts, (n) => /Leg|Foot|Toe/.test(n)) };
  let n = 0;
  for (const v of verts) if (move(v, () => true, HIPS, smooth(tail.d0, tail.d0 + blend, behind(pos[v], tail.tilt)))) n++;
  changed += n;
  report.tail = { tilt: tail.tilt, d0: +tail.d0.toFixed(4), calfBack: r3(calfBack), blend: +blend.toFixed(4), edgesAcross: tail.cut, verts: verts.length, changed: n, reach: r3(reach), hipsShareBefore: before.hips, legShareBefore: before.legs, hipsShareAfter: share(verts, (x) => x === 'Hips'), legShareAfter: share(verts, (x) => /Leg|Foot|Toe/.test(x)) };
}
if (flag('wings')) {
  const blend = opt('wing-blend', 0.03);
  // a wing stands out: it reaches 0.03 or more behind the plane, and arm bones own 20 % or more of it
  const parts = wingsAt(wingD0).filter((w) => w.far >= wingD0 + 0.03 && w.armPct >= 20);
  const inWing = new Uint8Array(U); for (const w of parts) for (const u of w.members) inWing[u] = 1;
  const verts = []; for (let v = 0; v < N; v++) if (inWing[wid[v]]) verts.push(v);
  const before = { arms: share(verts, (n) => /Shoulder|Arm|Hand/.test(n)), chest: share(verts, (n) => n === 'Spine2') };
  let n = 0;
  for (const v of verts) if (move(v, (k) => isArm[k], CHEST, smooth(wingD0, wingD0 + blend, d(pos[v])))) n++;
  changed += n;
  report.wings = { d0: wingD0, blend, parts: parts.map((w) => ({ verts: w.members.length, reach: r3(w.far), z: [r3(w.zmin), r3(w.zmax)], y: [r3(w.ymin), r3(w.ymax)], armPct: w.armPct })), verts: verts.length, changed: n, armShareBefore: before.arms, chestShareBefore: before.chest, armShareAfter: share(verts, (x) => /Shoulder|Arm|Hand/.test(x)), chestShareAfter: share(verts, (x) => x === 'Spine2') };
}

// ---- write: the same file, with new bytes only in the two skin attributes
const out = Buffer.from(buf);
let worst = 0;
for (let v = 0; v < N; v++) {
  let sum = 0;
  for (let e = 0; e < 4; e++) { out.writeUInt8(J[v][e], LJ.base + v * LJ.stride + e); out.writeFloatLE(W[v][e], LW.base + v * LW.stride + e * 4); sum += Math.fround(W[v][e]); }
  worst = Math.max(worst, Math.abs(sum - 1));
}
let diffBytes = 0; for (let i = 0; i < buf.length; i++) if (buf[i] !== out[i]) diffBytes++;
report.vertsChanged = changed; report.worstWeightSumError = +worst.toExponential(2); report.bytes = out.length; report.bytesChanged = diffBytes;
fs.writeFileSync(outFile, out);
console.log(JSON.stringify(report, null, 1));
