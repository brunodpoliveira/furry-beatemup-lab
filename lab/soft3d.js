// Skins for the body plans that have no skeleton.
// A model with no rig gets a row of bones along its long axis. A chain of the motion data drives those bones.
// The same model can make many chains: one tentacle model makes the six tentacles of the creature.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const V3 = THREE.Vector3;
const Q = THREE.Quaternion;
const M4 = THREE.Matrix4;
const Y = new V3(0, 1, 0);

const grad = new THREE.DataTexture(new Uint8Array([150, 150, 150, 255, 215, 215, 215, 255, 255, 255, 255, 255]), 3, 1, THREE.RGBAFormat);
grad.minFilter = grad.magFilter = THREE.NearestFilter;
grad.needsUpdate = true;
export const toon = (map) => new THREE.MeshToonMaterial({ map, gradientMap: grad });
export function hullMaterial(width = 0.0032) {
  const m = new THREE.MeshBasicMaterial({ color: 0x1a1208, side: THREE.BackSide });
  m.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>\n transformed += normalize( normal ) * ${width.toFixed(5)};`);
  };
  return m;
}

// One mesh of a GLB, with its transforms applied. Returns the geometry and the colour texture.
export async function loadMesh(url) {
  const gltf = await new GLTFLoader().loadAsync(url);
  let m = null;
  gltf.scene.traverse((o) => { if (o.isMesh && !m) m = o; });
  gltf.scene.updateMatrixWorld(true);
  const geom = m.geometry.clone().applyMatrix4(m.matrixWorld);
  geom.computeBoundingBox();
  return { geom, map: m.material.map, size: geom.boundingBox.getSize(new V3()).toArray().map((v) => +v.toFixed(3)) };
}

// Colours of a texture: the mean, and the main one (the most frequent). The generated pieces of a model use the main colour.
export function texColours(tex) {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d', { willReadFrequently: true });
  g.drawImage(tex.image, 0, 0, 64, 64);
  const d = g.getImageData(0, 0, 64, 64).data;
  const s = [0, 0, 0];
  let n = 0;
  const bins = new Map();
  for (let i = 0; i < d.length; i += 4) {
    if (d[i] + d[i + 1] + d[i + 2] < 90) continue; // empty texture space
    s[0] += d[i]; s[1] += d[i + 1]; s[2] += d[i + 2]; n++;
    const key = (d[i] >> 4) * 256 + (d[i + 1] >> 4) * 16 + (d[i + 2] >> 4);
    const e = bins.get(key) || [0, 0, 0, 0];
    e[0] += d[i]; e[1] += d[i + 1]; e[2] += d[i + 2]; e[3]++;
    bins.set(key, e);
  }
  const top = [...bins.values()].sort((x, y) => y[3] - x[3])[0];
  const col = (r, gg, bb, k) => new THREE.Color().setRGB(r / k / 255, gg / k / 255, bb / k / 255, THREE.SRGBColorSpace);
  return { mean: col(s[0], s[1], s[2], n), main: col(top[0], top[1], top[2], top[3]) };
}

// Put the model on the +y axis: its long axis goes up, its thick end is at y = 0, and the axis goes through x = z = 0.
// "foot" keeps the model as it is and puts its lowest point on y = 0 (a slime that sits on the floor).
function alignToAxis(geom, mode) {
  const g = geom.clone();
  g.computeBoundingBox();
  const size = g.boundingBox.getSize(new V3());
  const pos = g.attributes.position;
  if (mode !== 'foot') {
    const ax = size.x > size.y && size.x > size.z ? 'x' : size.z > size.y ? 'z' : 'y';
    if (ax === 'x') g.rotateZ(Math.PI / 2);
    if (ax === 'z') g.rotateX(-Math.PI / 2);
    g.computeBoundingBox();
    // The thick end is the root: compare the mean radius of the two end quarters.
    const b = g.boundingBox;
    const h = b.max.y - b.min.y;
    const cx = (b.min.x + b.max.x) / 2;
    const cz = (b.min.z + b.max.z) / 2;
    const r = [[0, 0], [0, 0]];
    for (let i = 0; i < pos.count; i++) {
      const t = (pos.getY(i) - b.min.y) / h;
      const k = t < 0.25 ? 0 : t > 0.75 ? 1 : -1;
      if (k < 0) continue;
      r[k][0] += Math.hypot(pos.getX(i) - cx, pos.getZ(i) - cz);
      r[k][1]++;
    }
    if (r[1][0] / r[1][1] > r[0][0] / r[0][1]) g.rotateX(Math.PI);
    g.computeBoundingBox();
  }
  // Centre the axis on the middle of the root quarter.
  const b = g.boundingBox;
  const h = b.max.y - b.min.y;
  const box = new THREE.Box3();
  const p = new V3();
  for (let i = 0; i < pos.count; i++) if (pos.getY(i) - b.min.y < h * 0.25) box.expandByPoint(p.fromBufferAttribute(pos, i));
  const c = box.getCenter(new V3());
  g.translate(-c.x, -b.min.y, -c.z);
  g.computeBoundingBox();
  return g;
}

// A skin for one chain.
// opts: n and len of the chain, rootOffset (length of model under the first chain point, for a slime that sits on the floor),
// yaw and roll in degrees (which side of the model faces forward), upright (the first bone keeps the rotation of the body),
// rest (direction of the chain root in the body frame, to keep the twist stable), r0 (radius of the chain root in the data).
export function chainSkin(src, map, opts) {
  const { n, len, rootOffset = 0, yaw = 0, roll = 0, upright = false, rest = [0, 1, 0], r0 = null, mode = 'axis', hull = 0.0032, fit = 1, material = null, face = null } = opts;
  // mode "made": the geometry is already on the +y axis with the right length.
  const g = mode === 'made' ? src.clone() : alignToAxis(src, mode);
  g.computeBoundingBox();
  const h0 = g.boundingBox.max.y;
  const s = mode === 'made' ? 1 : (len + rootOffset) / h0;
  g.scale(s * fit, s, s * fit);
  if (yaw || roll) g.rotateY(THREE.MathUtils.degToRad(yaw + roll));
  const seg = len / n;
  const pos = g.attributes.position;
  const si = new Uint16Array(pos.count * 4);
  const sw = new Float32Array(pos.count * 4);
  let rootR = 0;
  let rootN = 0;
  for (let i = 0; i < pos.count; i++) {
    const u = Math.max(0, (pos.getY(i) - rootOffset) / seg);
    const k = Math.min(n - 1, Math.floor(u));
    const t = Math.min(1, u - k);
    const e = t * t * (3 - 2 * t); // smooth blend between two bones
    si[i * 4] = k; si[i * 4 + 1] = k + 1;
    sw[i * 4] = 1 - e; sw[i * 4 + 1] = e;
    if (pos.getY(i) < rootOffset + seg) { rootR = Math.max(rootR, Math.hypot(pos.getX(i), pos.getZ(i))); rootN++; }
  }
  g.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4));
  g.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4));
  const group = new THREE.Group();
  const bones = [];
  const inv = [];
  for (let k = 0; k <= n; k++) {
    const b = new THREE.Bone();
    group.add(b);
    bones.push(b);
    inv.push(new M4().makeTranslation(0, -(rootOffset + k * seg), 0));
  }
  const sk = new THREE.Skeleton(bones, inv);
  for (const mat of [material || toon(map), hullMaterial(hull)]) {
    const m = new THREE.SkinnedMesh(g, mat);
    m.frustumCulled = false;
    group.add(m);
    m.bind(sk, new M4());
  }
  const restDir = new V3(...rest).normalize();
  const qBase = new Q().setFromUnitVectors(Y, restDir);
  if (face) {
    // Roll the model about its axis: its front (+x, where the picture looked) turns to the wanted direction of the body frame.
    const want = new V3(...face).projectOnPlane(restDir).normalize();
    const have = new V3(1, 0, 0).applyQuaternion(qBase).projectOnPlane(restDir).normalize();
    const ang = Math.atan2(have.clone().cross(want).dot(restDir), have.dot(want));
    qBase.premultiply(new Q().setFromAxisAngle(restDir, ang));
  }
  const tan = new V3();
  const prev = new V3();
  const q = new Q();
  const sw2 = new Q();
  // ch: the chain state of this frame. qBody: rotation of the body. rScale: radius now / radius in the data.
  function apply(ch, qBody) {
    group.visible = !ch.hidden;
    if (ch.hidden) return;
    const pts = ch.pts;
    const axial = pts[1].distanceTo(pts[0]) / seg;
    const radial = r0 ? ch.r[0] / r0 : 1;
    for (let k = 0; k <= n; k++) {
      tan.copy(pts[Math.min(n, k + 1)]).sub(pts[Math.max(0, k - 1)]).normalize();
      if (k === 0) {
        // First bone: start from the rest direction of the chain, then swing to the real direction.
        q.copy(qBody).multiply(qBase);
        prev.copy(restDir).applyQuaternion(qBody);
        if (upright) tan.copy(prev);
      }
      q.premultiply(sw2.setFromUnitVectors(prev, tan));
      prev.copy(tan);
      bones[k].position.copy(pts[k]);
      bones[k].quaternion.copy(q);
      // An upright first bone keeps the bottom of the model on the floor.
      const a = k === 0 && upright && rootOffset ? pts[0].y / rootOffset : axial;
      bones[k].scale.set(radial, a, radial);
    }
  }
  return { group, apply, info: { height: +h0.toFixed(3), scale: +s.toFixed(3), rootRadius: +rootR.toFixed(3), verts: pos.count } };
}

// A rigid piece that follows one joint: the core of the tentacle creature.
export function rigidSkin(src, map, opts) {
  const { height, at = [0, 0, 0], yaw = 0, hull = 0.0032 } = opts;
  const g = src.clone();
  g.computeBoundingBox();
  const c = g.boundingBox.getCenter(new V3());
  g.translate(-c.x, -c.y, -c.z);
  const s = height / (g.boundingBox.max.y - g.boundingBox.min.y);
  g.scale(s, s, s);
  if (yaw) g.rotateY(THREE.MathUtils.degToRad(yaw));
  const group = new THREE.Group();
  group.add(new THREE.Mesh(g, toon(map)), new THREE.Mesh(g, hullMaterial(hull)));
  const off = new V3();
  function apply(p, qBody, scale = [1, 1, 1]) {
    group.quaternion.copy(qBody);
    group.scale.set(...scale);
    group.position.copy(p).add(off.set(at[0] * scale[0], at[1] * scale[1], at[2] * scale[2]).applyQuaternion(qBody));
  }
  return { group, apply };
}

// A generated tube on the +y axis, for a chain that has no model (the pseudopod of the slime).
export function tubeGeometry(len, r0, r1, steps = 24) {
  const pts = [];
  for (let i = 0; i <= 6; i++) { const a = (i / 6) * Math.PI / 2; pts.push(new THREE.Vector2(Math.sin(a) * r0, r0 * 0.6 * (1 - Math.cos(a)) - r0 * 0.6)); }
  for (let i = 1; i < steps; i++) pts.push(new THREE.Vector2(r0 + (r1 - r0) * (i / steps), len * (i / steps)));
  for (let i = 0; i <= 6; i++) { const a = (i / 6) * Math.PI / 2; pts.push(new THREE.Vector2(Math.cos(a) * r1, len + Math.sin(a) * r1)); }
  const g = new THREE.LatheGeometry(pts, 20);
  g.computeVertexNormals();
  return g;
}
