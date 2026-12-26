// 3D renderer. Mode "mannequin" builds the body from primitives. Mode "model" drives a rigged GLB.
import * as THREE from 'three';

const V3 = THREE.Vector3;
const Y = new V3(0, 1, 0);
export const VIEW_H = 2.5; // meters of world shown from top to bottom

export function makeCamera() {
  const h = VIEW_H;
  const cam = new THREE.OrthographicCamera(-h / 2, h / 2, h / 2, -h / 2, 0.1, 50);
  cam.position.set(0.25, 1.0 + 0.9, 5);
  cam.lookAt(0.25, 1.0, 0);
  cam.updateMatrixWorld();
  cam.updateProjectionMatrix();
  return cam;
}

const COL = { fur: 0xd9772b, cream: 0xf3e2c2, shorts: 0x2b4a8a, dark: 0x4a2c1a, white: 0xffffff, slime: 0x4fc26a, slimeLight: 0xb6f5bd, tent: 0x8a5cc2, tentLight: 0xe0c2f5 };
const SEG = [
  ['neck', 'head', 0.055, 'fur'], ['tail1', 'tail2', 0.05, 'fur'], ['tail2', 'tailEnd', 0.065, 'cream'],
];
for (const s of ['L', 'R']) {
  SEG.push(['upperArm' + s, 'forearm' + s, 0.052, 'fur'], ['forearm' + s, 'hand' + s, 0.045, 'fur'], ['hand' + s, 'handEnd' + s, 0.05, 'dark']);
  SEG.push(['thigh' + s, 'shin' + s, 0.078, 'shorts'], ['shin' + s, 'foot' + s, 0.056, 'fur'], ['foot' + s, 'toe' + s, 0.048, 'dark']);
}

export function makeView3D(canvas, cam) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
  renderer.setPixelRatio(1);
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x9fb2c0);
  scene.add(new THREE.AmbientLight(0xffffff, 1.5));
  const sun = new THREE.DirectionalLight(0xffffff, 2.2);
  sun.position.set(-2, 4, 5);
  scene.add(sun);
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(20, 6), new THREE.MeshBasicMaterial({ color: 0x7d919f }));
  ground.rotation.x = -Math.PI / 2;
  scene.add(ground);

  const grad = new THREE.DataTexture(new Uint8Array([110, 110, 110, 255, 190, 190, 190, 255, 255, 255, 255, 255]), 3, 1, THREE.RGBAFormat);
  grad.minFilter = grad.magFilter = THREE.NearestFilter;
  grad.needsUpdate = true;
  const mats = {};
  for (const [k, c] of Object.entries(COL)) mats[k] = new THREE.MeshToonMaterial({ color: c, gradientMap: grad });
  const lineMat = new THREE.MeshBasicMaterial({ color: 0x1a1208, side: THREE.BackSide });
  const T = 0.012; // outline thickness in meters

  const man = new THREE.Group();
  scene.add(man);
  const cylG = new THREE.CylinderGeometry(1, 1, 1, 14);
  const sphG = new THREE.SphereGeometry(1, 18, 12);
  const coneG = new THREE.ConeGeometry(1, 1, 12);
  function part(geo, mat, group = man) {
    const m = new THREE.Mesh(geo, mats[mat]);
    const o = new THREE.Mesh(geo, lineMat);
    m.add(o);
    m.userData.o = o;
    group.add(m);
    return m;
  }
  function setScale(m, x, y, z) {
    m.scale.set(x, y, z);
    m.userData.o.scale.set(1 + T / x, 1 + T / y, 1 + T / z);
  }
  const segs = SEG.map(([a, b, r, mat]) => ({ a, b, r, cyl: part(cylG, mat), s0: part(sphG, mat), s1: part(sphG, mat) }));
  const pelvis = part(sphG, 'shorts');
  const belly = part(sphG, 'fur');
  const chest = part(sphG, 'fur');
  const bib = part(sphG, 'cream');
  const skull = part(sphG, 'fur');
  const muzzle = part(sphG, 'cream');
  const nose = part(sphG, 'dark');
  const earL = part(coneG, 'fur');
  const earR = part(coneG, 'fur');
  const eyeL = part(sphG, 'dark');
  const eyeR = part(sphG, 'dark');

  const beam = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1, 16), new THREE.MeshBasicMaterial({ color: 0x8fe9ff }));
  const beamCore = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1, 16), new THREE.MeshBasicMaterial({ color: 0xffffff }));
  scene.add(beam, beamCore);

  let model = null; // { root, apply(state, body) }

  function place(m, st, joint, local, sx, sy, sz) {
    m.position.copy(new V3(...local).applyQuaternion(st.rot[joint]).add(st.pos[joint]));
    m.quaternion.copy(st.rot[joint]);
    setScale(m, sx, sy, sz);
  }

  function drawMannequin(st, body) {
    const k = body.thick;
    for (const s of segs) {
      const a = st.pos[s.a];
      const b = st.pos[s.b];
      const dir = b.clone().sub(a);
      const len = Math.max(dir.length(), 1e-4);
      const r = s.r * k;
      s.cyl.position.copy(a).addScaledVector(dir, 0.5);
      s.cyl.quaternion.setFromUnitVectors(Y, dir.clone().normalize());
      setScale(s.cyl, r, len, r);
      s.s0.position.copy(a);
      setScale(s.s0, r, r, r);
      s.s1.position.copy(b);
      setScale(s.s1, r, r, r);
    }
    const tl = body.len.torso ?? 1;
    const sw = body.len.shoulder ?? tl;
    const hw = body.len.hipw ?? tl;
    place(pelvis, st, 'hips', [0, 0.02 * tl, 0], 0.17 * hw * Math.sqrt(k), 0.13 * tl, 0.12 * k);
    place(belly, st, 'spine', [0, 0.08 * tl, 0.01], 0.15 * hw * Math.sqrt(k), 0.15 * tl, 0.115 * k);
    place(chest, st, 'chest', [0, 0.11 * tl, 0], 0.21 * sw, 0.17 * tl, 0.125 * k);
    place(bib, st, 'chest', [0, 0.08 * tl, 0.06 * k], 0.12 * sw, 0.13 * tl, 0.085 * k);
    const hs = body.headScale;
    place(skull, st, 'head', [0, 0.12 * hs, 0], 0.125 * hs, 0.125 * hs, 0.13 * hs);
    place(muzzle, st, 'head', [0, 0.08 * hs, 0.13 * hs], 0.055 * hs, 0.05 * hs, 0.09 * hs);
    place(nose, st, 'head', [0, 0.1 * hs, 0.215 * hs], 0.022 * hs, 0.018 * hs, 0.02 * hs);
    place(earL, st, 'head', [0.075 * hs, 0.26 * hs, -0.01], 0.045 * hs, 0.12 * hs, 0.03 * hs);
    place(earR, st, 'head', [-0.075 * hs, 0.26 * hs, -0.01], 0.045 * hs, 0.12 * hs, 0.03 * hs);
    place(eyeL, st, 'head', [0.05 * hs, 0.15 * hs, 0.11 * hs], 0.018 * hs, 0.022 * hs, 0.012 * hs);
    place(eyeR, st, 'head', [-0.05 * hs, 0.15 * hs, 0.11 * hs], 0.018 * hs, 0.022 * hs, 0.012 * hs);
  }

  // ---- placeholder for any other body plan: its segments, its blobs and its chains ----
  const pools = {};
  function capsule(c, a, b, r0, r1) {
    const dir = b.clone().sub(a);
    const len = Math.max(dir.length(), 1e-4);
    c.cyl.position.copy(a).addScaledVector(dir, 0.5);
    c.cyl.quaternion.setFromUnitVectors(Y, dir.normalize());
    const rc = c.taper ? r0 : (r0 + r1) / 2; // a tapered piece has its own cone shape: its wide end sets the size
    setScale(c.cyl, rc, len, rc);
    c.s1.position.copy(b);
    setScale(c.s1, r1, r1, r1);
  }
  const skins = {}; // plan name -> AI art that replaces the placeholder pieces it covers
  function drawPlan(st, body, skin) {
    const plan = st.plan;
    if (!pools[plan.name]) {
      const g = new THREE.Group();
      scene.add(g);
      const cap = (mat, ratio = 1) => ({ taper: ratio !== 1, cyl: part(ratio === 1 ? cylG : new THREE.CylinderGeometry(ratio, 1, 1, 16), mat, g), s1: part(sphG, mat, g) });
      const rAt = (c, i) => c.r0 + (c.r1 - c.r0) * Math.pow(i / c.n, c.pow || 1);
      pools[plan.name] = {
        g,
        segs: plan.draw.segs.map(([a, b, r, mat]) => ({ a, b, r, s0: part(sphG, mat, g), ...cap(mat) })),
        blobs: plan.draw.blobs.map(([joint, at, size, mat, grp, shape]) => ({ joint, at, size, grp, m: part(shape === 'cone' ? coneG : sphG, mat, g) })),
        chains: plan.chains.map((c) => ({ name: c.name, s0: part(sphG, c.mat, g), caps: Array.from({ length: c.n }, (_, i) => cap(i === c.n - 1 && c.tip ? c.tip : c.mat, rAt(c, i + 1) / rAt(c, i))) })),
      };
    }
    const pool = pools[plan.name];
    const k = body.thick;
    const cov = skin ? skin.covers : { chains: new Set() };
    for (const s of pool.segs) {
      s.s0.visible = s.cyl.visible = s.s1.visible = !cov.segs;
      const r = s.r * k;
      s.s0.position.copy(st.pos[s.a]);
      setScale(s.s0, r, r, r);
      capsule(s, st.pos[s.a], st.pos[s.b], r, r);
    }
    for (const b of pool.blobs) {
      const L = body.len[b.grp] ?? 1;
      const w = L * Math.sqrt(k);
      b.m.visible = !cov.blobs;
      place(b.m, st, b.joint, [b.at[0] * w, b.at[1] * L, b.at[2] * w], b.size[0] * w, b.size[1] * L, b.size[2] * w);
    }
    for (const c of pool.chains) {
      const ch = st.chains[c.name];
      const show = !ch.hidden && !cov.chains.has(c.name);
      c.s0.visible = show;
      c.s0.position.copy(ch.pts[0]);
      setScale(c.s0, ch.r[0], ch.r[0], ch.r[0]);
      c.caps.forEach((cp, i) => {
        cp.cyl.visible = cp.s1.visible = show;
        capsule(cp, ch.pts[i], ch.pts[i + 1], ch.r[i], ch.r[i + 1]);
      });
    }
  }

  function drawBeam(st, move) {
    const on = move.beamFrom !== undefined && st.frame >= move.beamFrom && st.frame <= move.beamTo;
    beam.visible = beamCore.visible = on;
    if (!on) return;
    const h = st.pos.handEndL.clone().add(st.pos.handEndR).multiplyScalar(0.5);
    const len = 3;
    const r = 0.13 + 0.02 * Math.sin(st.frame * 2.1);
    for (const [m, rr] of [[beam, r], [beamCore, r * 0.5]]) {
      m.position.set(h.x + len / 2, h.y, h.z);
      m.rotation.set(0, 0, Math.PI / 2);
      m.scale.set(rr, len, rr);
    }
    beamCore.position.z += 0.2;
  }

  return {
    setModel(m) {
      model = m;
      if (m) scene.add(m.root);
    },
    hasModel: () => !!model,
    setSkin(planName, skin) {
      skins[planName] = skin;
      scene.add(skin.group);
    },
    draw(st, body, move, mode) {
      const generic = !!st.plan.draw; // a body plan with its own drawing list
      const useModel = !generic && mode === 'model' && model;
      man.visible = !useModel && !generic;
      for (const [name, pool] of Object.entries(pools)) pool.g.visible = generic && name === st.plan.name;
      const skin = generic && mode === 'model' ? skins[st.plan.name] : null;
      for (const sk of Object.values(skins)) sk.group.visible = sk === skin;
      if (skin) skin.apply(st, body);
      if (model) model.root.visible = !!useModel;
      if (useModel) model.apply(st, body);
      else if (generic) drawPlan(st, body, skin);
      else drawMannequin(st, body);
      drawBeam(st, move);
      renderer.render(scene, cam);
    },
  };
}
