// Loads a rigged GLB with Mixamo bone names and drives it with the shared skeleton state.
// Retarget rule for each bone: world rotation = (rotation of our joint) x (swing from the model rest direction
// to our rest direction) x (model rest rotation). Body types change the bone inverse matrices, so a scale
// on one bone does not pass to its children.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { boneSegs, findNeckY, classify, boundary, cappedSubset, midVertex, rebind, recolour, tailRig, skinTail } from './parts3d.js';
import { SKEL } from './core.js';

const V3 = THREE.Vector3;
const Q = THREE.Quaternion;
const M4 = THREE.Matrix4;

const MAP = [
  ['hips', 'Hips'], ['spine', 'Spine'], ['chest', 'Spine2'], ['neck', 'Neck'], ['head', 'Head'],
  ['upperArmL', 'LeftArm'], ['forearmL', 'LeftForeArm'], ['handL', 'LeftHand'],
  ['upperArmR', 'RightArm'], ['forearmR', 'RightForeArm'], ['handR', 'RightHand'],
  ['thighL', 'LeftUpLeg'], ['shinL', 'LeftLeg'], ['footL', 'LeftFoot'],
  ['thighR', 'RightUpLeg'], ['shinR', 'RightLeg'], ['footR', 'RightFoot'],
];
// model bone: [bone that gives the rest direction (from, to), our rest direction]
const LIMB = {};
for (const [s, sx] of [['Left', 1], ['Right', -1]]) {
  LIMB[s + 'Arm'] = [s + 'Arm', s + 'ForeArm', [sx, 0, 0]];
  LIMB[s + 'ForeArm'] = [s + 'ForeArm', s + 'Hand', [sx, 0, 0]];
  LIMB[s + 'Hand'] = [s + 'ForeArm', s + 'Hand', [sx, 0, 0]];
  LIMB[s + 'UpLeg'] = [s + 'UpLeg', s + 'Leg', [0, -1, 0]];
  LIMB[s + 'Leg'] = [s + 'Leg', s + 'Foot', [0, -1, 0]];
  LIMB[s + 'Foot'] = [s + 'Foot', s + 'ToeBase', [0, -0.05, 0.17]];
}

// Scale of each bone for a body type. "w" bones scale on the world axes of the rest pose (x width, y length, z depth).
// The other bones scale on their own axes: y is along the bone.
function bodyScales(body) {
  const L = (g) => body.len[g] ?? 1;
  const t = body.thick;
  const torso = { w: true, s: [L('shoulder') * 0.5 + L('hipw') * 0.5, L('torso'), t] };
  const out = {
    Hips: { w: true, s: [L('hipw'), L('torso'), t] }, Spine: torso, Spine1: torso,
    Spine2: { w: true, s: [L('shoulder'), L('torso'), t] },
    Neck: { w: true, s: [L('neck'), L('neck'), L('neck')] },
    Head: { w: true, s: [body.headScale, body.headScale, body.headScale] },
  };
  for (const s of ['Left', 'Right']) {
    out[s + 'Shoulder'] = { s: [1, L('shoulder'), 1] };
    out[s + 'Arm'] = out[s + 'ForeArm'] = { s: [t, L('arm'), t] };
    out[s + 'Hand'] = { s: [L('hand'), L('hand'), L('hand')] };
    out[s + 'UpLeg'] = out[s + 'Leg'] = { s: [t, L('leg'), t] };
    out[s + 'Foot'] = out[s + 'ToeBase'] = { s: [L('foot'), L('foot'), L('foot')] };
  }
  return out;
}

export async function loadModel(url) {
  const gltf = await new GLTFLoader().loadAsync(url);
  const root = gltf.scene;
  let mesh = null;
  root.traverse((o) => { if (o.isSkinnedMesh) mesh = o; });
  if (!mesh) throw new Error('no skinned mesh in ' + url);
  mesh.frustumCulled = false;
  const sk = mesh.skeleton;
  const bones = {};
  sk.bones.forEach((b, i) => { b.userData.i = i; bones[b.name.replace(/^mixamorig:?/, '')] = b; });
  root.updateMatrixWorld(true);
  const wp = (n) => bones[n].getWorldPosition(new V3());
  // Turn the model so that it faces +z: forward = left x up, and left comes from the two hip joints.
  const left = wp('LeftUpLeg').sub(wp('RightUpLeg')).setY(0).normalize();
  const fwd = left.clone().cross(new V3(0, 1, 0));
  root.rotation.y = -Math.atan2(fwd.x, fwd.z);
  root.updateMatrixWorld(true);
  const toes = wp('LeftToeBase').sub(wp('LeftFoot')).add(wp('RightToeBase').sub(wp('RightFoot')));
  const info = { leftArmX: +wp('LeftArm').x.toFixed(3), toesZ: +toes.z.toFixed(3) };

  const legLen = (s) => wp(s + 'UpLeg').distanceTo(wp(s + 'Leg')) + wp(s + 'Leg').distanceTo(wp(s + 'Foot'));
  const scale = 0.85 / ((legLen('Left') + legLen('Right')) / 2);
  root.scale.setScalar(scale);
  root.updateMatrixWorld(true);
  info.scale = +scale.toFixed(3);

  const rest = {};
  for (const [name, b] of Object.entries(bones)) {
    rest[name] = { q: b.getWorldQuaternion(new Q()), p: b.position.clone(), inv: sk.boneInverses[b.userData.i].clone() };
  }
  const swing = {};
  for (const [name, [from, to, dir]] of Object.entries(LIMB)) {
    const rm = wp(to).sub(wp(from)).normalize();
    swing[name] = new Q().setFromUnitVectors(rm, new V3(...dir).normalize());
  }

  // toon look: keep the texture, replace the shading
  const grad = new THREE.DataTexture(new Uint8Array([150, 150, 150, 255, 215, 215, 215, 255, 255, 255, 255, 255]), 3, 1, THREE.RGBAFormat);
  grad.minFilter = grad.magFilter = THREE.NearestFilter;
  grad.needsUpdate = true;
  const map = mesh.material.map;
  const toon = (m) => new THREE.MeshToonMaterial({ map: m, gradientMap: grad });
  const hullMat = new THREE.MeshBasicMaterial({ color: 0x1a1208, side: THREE.BackSide });
  hullMat.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n transformed += normalize( normal ) * 0.0032;');
  };
  // A piece is one skinned mesh and its outline. All pieces use the same skeleton.
  const pieces = {};
  function addPiece(name, geom, mat) {
    const a = new THREE.SkinnedMesh(geom, mat);
    const h = new THREE.SkinnedMesh(geom, hullMat);
    for (const m of [a, h]) {
      m.frustumCulled = false;
      m.position.copy(mesh.position); m.quaternion.copy(mesh.quaternion); m.scale.copy(mesh.scale);
      mesh.parent.add(m);
      m.bind(sk, mesh.bindMatrix);
    }
    pieces[name] = { a, h, show(v) { a.visible = h.visible = v; } };
    return pieces[name];
  }
  mesh.visible = false;
  addPiece('whole', mesh.geometry, toon(map));

  // ---- part swap ----
  // Template: the bone positions of this model in its bind space. A donor model made on the same body uses it too.
  const bindInv = mesh.bindMatrix.clone().invert();
  const bp = {};
  for (const [name, b] of Object.entries(bones)) bp[name] = new V3().setFromMatrixPosition(rest[name].inv.clone().invert().premultiply(bindInv));
  const tpl = { hips: bp.Hips, neck: bp.Neck, headY: bp.Head.y, segs: boneSegs(bp) };
  tpl.fwd = bp.LeftUpLeg.clone().sub(bp.RightUpLeg).setY(0).normalize().cross(new V3(0, 1, 0));
  // Middle of the bounds of a thin horizontal slice. The mean of the vertices depends on the vertex density.
  const slabCentre = (pos, y) => {
    const box = new THREE.Box3(); const p = new V3();
    for (let i = 0; i < pos.count; i++) if (Math.abs(pos.getY(i) - y) < 0.008) box.expandByPoint(p.fromBufferAttribute(pos, i));
    return box.getCenter(new V3());
  };
  // Depth of the torso middle, measured where no arm, tail or snout is: a slice above the hips, near the body axis.
  const leftB = bp.LeftUpLeg.clone().sub(bp.RightUpLeg).setY(0).normalize();
  const torsoDepth = (pos) => {
    let mn = 1e9; let mx = -1e9; const p = new V3();
    for (let i = 0; i < pos.count; i++) {
      p.fromBufferAttribute(pos, i);
      if (p.y < tpl.hips.y + 0.1 || p.y > tpl.hips.y + 0.2 || Math.abs(p.clone().sub(tpl.hips).dot(leftB)) > 0.09) continue;
      const d = p.dot(tpl.fwd);
      if (d < mn) mn = d;
      if (d > mx) mx = d;
    }
    return (mn + mx) / 2;
  };
  const FUR = {
    // orange fur (hue 23 to 45 degrees) becomes light grey. The red-orange shorts (hue below 22) stay.
    grey(r, g, b) {
      const mx = Math.max(r, g, b); const mn = Math.min(r, g, b);
      if (mx < 60 || (mx - mn) / mx < 0.3 || r !== mx || g < b) return null;
      const hue = 60 * (g - b) / (mx - mn);
      const w = Math.min(1, Math.max(0, (hue - 20.5) / 3));
      if (w <= 0 || hue > 45) return null;
      const v = mx / 232;
      return [r + (176 * v - r) * w, g + (184 * v - g) * w, b + (194 * v - b) * w];
    },
  };
  // ---- tail bones ----
  // A new bone at a point of the bind space. Its rest rotation is the rest rotation of its parent.
  function addBone(name, parentName, pBind) {
    const b = new THREE.Bone();
    b.name = name;
    const B = mesh.bindMatrix.clone().multiply(new M4().makeTranslation(pBind.x, pBind.y, pBind.z));
    const local = rest[parentName].inv.clone().multiply(B); // (parent at bind) inverse x (bone at bind)
    local.decompose(b.position, b.quaternion, b.scale);
    bones[parentName].add(b);
    b.userData.i = sk.bones.length;
    sk.bones.push(b);
    sk.boneInverses.push(B.clone().invert());
    bones[name] = b;
    rest[name] = { q: rest[parentName].q.clone().multiply(b.quaternion), p: b.position.clone(), inv: B.clone().invert() };
    return b.userData.i;
  }
  const tailMap = [];
  const tailInfo = {};
  // Four bones for one tail piece. The piece gets weights along its length.
  // The motion has two tail joints: each bone takes a blend of their two rotations, from tail1 at the root to tail2 at the tip.
  function rigTail(name, geom) {
    const anchor = bp.Hips.clone().addScaledVector(tpl.fwd, -0.09);
    const rig = tailRig(geom, anchor, 4);
    root.updateMatrixWorld(true);
    const dir = (a, b) => mesh.localToWorld(b.clone()).sub(mesh.localToWorld(a.clone())).normalize();
    const r1 = new V3(...SKEL.tail2.o).normalize();
    const r2 = new V3(...SKEL.tailEnd.o).normalize();
    const idx = [];
    for (let k = 0; k < rig.bonesN; k++) {
      const bn = `Tail${k + 1}:${name}`;
      idx.push(addBone(bn, k ? `Tail${k}:${name}` : 'Hips', rig.joints[k]));
      const t = k / (rig.bonesN - 1);
      swing[bn] = new Q().setFromUnitVectors(dir(rig.joints[k], rig.joints[k + 1]), r1.clone().lerp(r2, t).normalize());
      tailMap.push([bn, t]);
    }
    skinTail(geom, rig, bones.Hips.userData.i, idx);
    sk.boneMatrices = new Float32Array(sk.bones.length * 16);
    if (sk.boneTexture) { sk.boneTexture.dispose(); sk.boneTexture = null; }
    lastBody = null;
    const r3 = (v) => v.toArray().map((x) => +x.toFixed(3));
    tailInfo[name] = { joints: rig.joints.map(r3), length: +rig.dmax.toFixed(3) };
  }

  let parts = null;
  const donors = {};
  const furMaps = { fox: map };
  async function addDonor(name, url, overlap = 0.012) {
    const dg0 = await new GLTFLoader().loadAsync(url);
    let dm = null;
    dg0.scene.traverse((o) => { if (o.isMesh) dm = o; });
    dg0.scene.updateMatrixWorld(true);
    const dg = dm.geometry.clone().applyMatrix4(dm.matrixWorld);
    dg.computeBoundingBox();
    dg.translate(0, -dg.boundingBox.min.y, 0); // feet on y = 0, as in the base model
    const g = mesh.geometry;
    if (!parts) {
      const neck = findNeckY(g.attributes.position, tpl);
      const c = classify(g.attributes.position, g.index, tpl, neck.y);
      const loopsH = boundary(g.attributes.position, g.index, c.cls, c.weldId, 1);
      const loopsT = boundary(g.attributes.position, g.index, c.cls, c.weldId, 2);
      parts = { neck, c, sockHead: slabCentre(g.attributes.position, neck.y), sockTail: loopsT[0].centre.clone(), holes: loopsH.length + loopsT.length };
      const bodyMat = toon(map);
      addPiece('body', cappedSubset(g, (f) => c.cls[f] === 0, [...loopsH, ...loopsT], true), bodyMat);
      for (const [kind, k, loops] of [['head', 1, loopsH], ['tail', 2, loopsT]]) {
        const keep = (f) => c.cls[f] === k;
        const pg = cappedSubset(g, keep, loops, false, midVertex(g, keep));
        if (kind === 'tail') rigTail('fox', pg);
        addPiece(kind + ':fox', pg, pieces.whole.a.material);
      }
    }
    // Put the donor body on the base body: same torso depth, then same neck height, then same torso depth again.
    const dpos = dg.attributes.position;
    const depthBase = torsoDepth(g.attributes.position);
    const shift = () => { const d = depthBase - torsoDepth(dpos); dg.translate(tpl.fwd.x * d, 0, tpl.fwd.z * d); return d; };
    const shift1 = shift();
    const s = parts.neck.y / findNeckY(dpos, tpl).y;
    dg.scale(s, s, s);
    shift();
    const neckD = { y: parts.neck.y };
    const cD = classify(dpos, dg.index, tpl, neckD.y - overlap);
    const sockH = slabCentre(dpos, neckD.y);
    const sockT = boundary(dpos, dg.index, cD.cls, cD.weldId, 2)[0].centre;
    const dMat = toon(dm.material.map);
    const mapTo = (from, to, push) => (p) => p.sub(from).add(to).addScaledVector(tpl.fwd, push);
    const part = (k, map, bone) => {
      const keep = (f) => cD.cls[f] === k;
      const loops = boundary(dpos, dg.index, cD.cls, cD.weldId, k);
      return rebind(cappedSubset(dg, keep, loops, false, midVertex(dg, keep)), map, bone);
    };
    addPiece('head:' + name, part(1, mapTo(sockH, parts.sockHead, 0), bones.Head.userData.i), dMat);
    // The tail keeps its place on the aligned body. The centre of its cut is not a good socket:
    // a tail that touches the legs has a long cut.
    const tg = part(2, mapTo(sockT, sockT, overlap), bones.Hips.userData.i);
    rigTail(name, tg);
    addPiece('tail:' + name, tg, dMat);
    const off = (a, b) => b.clone().sub(a).toArray().map((v) => +v.toFixed(3));
    donors[name] = { scale: +s.toFixed(3), depthShift: +shift1.toFixed(3), headOffset: off(sockH, parts.sockHead), tailOffset: off(sockT, parts.sockTail), tailTris: cD.tailTris, radius: cD.radius, tails: tailInfo };
    setParts(current);
    return { base: { neckY: +parts.neck.y.toFixed(3), tailTris: parts.c.tailTris, radius: parts.c.radius, holes: parts.holes, profile: parts.neck.profile }, donor: donors[name] };
  }
  let lastBody = null;
  let current = { head: 'fox', tail: 'fox', fur: 'fox' };
  function setParts(sel) {
    current = { ...current, ...sel };
    for (const [name, pc] of Object.entries(pieces)) {
      const [kind, who] = name.split(':');
      pc.show(!parts ? name === 'whole' : name === 'body' || (kind !== 'whole' && current[kind] === who));
    }
    if (parts) {
      if (!furMaps[current.fur]) furMaps[current.fur] = recolour(map, FUR[current.fur]);
      pieces.body.a.material.map = furMaps[current.fur];
    }
    return current;
  }

  function setBody(body) {
    if (body === lastBody) return;
    lastBody = body;
    const S = bodyScales(body);
    const tl = body.len.tail ?? 1;
    const mats = {};
    for (const [name, b] of Object.entries(bones)) {
      const d = S[name] || (name.startsWith('Tail') ? { w: true, s: [tl, tl, tl] } : null);
      const m = new M4();
      if (d) {
        m.makeScale(...d.s);
        if (d.w) {
          const r = new M4().makeRotationFromQuaternion(rest[name].q);
          m.premultiply(r.clone().invert()).multiply(r); // world-axis scale, written in the bone frame
        }
      }
      mats[name] = m;
      sk.boneInverses[b.userData.i].copy(rest[name].inv).premultiply(m);
    }
    for (const [name, b] of Object.entries(bones)) {
      const pn = b.parent && b.parent.isBone ? b.parent.name.replace(/^mixamorig:?/, '') : null;
      b.position.copy(rest[name].p);
      if (pn && mats[pn]) b.position.applyMatrix4(mats[pn]);
    }
  }

  const tq = new Q();
  const pq = new Q();
  const tailQ = new Q();
  function apply(st, body) {
    setBody(body);
    const jobs = [...MAP.map(([j, name]) => [name, st.rot[j]]), ...tailMap.map(([name, t]) => [name, tailQ.copy(st.rot.tail1).slerp(st.rot.tail2, t).clone()])];
    for (const [name, want] of jobs) {
      const b = bones[name];
      tq.copy(want);
      if (swing[name]) tq.multiply(swing[name]);
      tq.multiply(rest[name].q);
      b.parent.updateWorldMatrix(true, false);
      b.parent.getWorldQuaternion(pq);
      b.quaternion.copy(pq.invert().multiply(tq));
      if (name === 'Hips') {
        const mid = st.pos.thighL.clone().add(st.pos.thighR).multiplyScalar(0.5);
        b.position.copy(b.parent.worldToLocal(mid));
      }
    }
  }
  return { root, apply, info, bones, addDonor, setParts, pieces };
}
