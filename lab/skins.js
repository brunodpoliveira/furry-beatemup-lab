// AI art for the body plans. Each skin reads the same motion state as the placeholder.
import * as THREE from 'three';
import { quadSkin as bindQuad } from './bind3d.js';
import { loadMesh, chainSkin, rigidSkin, tubeGeometry, texColours, toon } from './soft3d.js';

// A model from the 3D service faces +x. The body frame of the motion data faces +z.
const FRONT = -90;

const chainOf = (plan, name) => plan.chains.find((c) => c.name === name);

// Slime: one model with no rig. The body chain bends and squashes it. The pseudopod is a generated tube in the colour of the model.
export async function slimeSkin(plan, url, tune = {}) {
  const { geom, map, size } = await loadMesh(url);
  const body = chainOf(plan, 'body');
  const pod = chainOf(plan, 'pod');
  const rootOffset = plan.rootY({ len: {} }) + body.at[1];
  const group = new THREE.Group();
  const skin = chainSkin(geom, map, { n: body.n, len: body.len, rootOffset, r0: body.r0, mode: 'foot', upright: true, yaw: tune.yaw ?? FRONT, hull: 0.004 });
  const colour = texColours(map).main;
  const podMat = toon(null);
  podMat.color.copy(colour);
  const podSkin = chainSkin(tubeGeometry(pod.len, pod.r0, pod.r1), null, { n: pod.n, len: pod.len, r0: pod.r0, mode: 'made', rest: pod.rest.a, material: podMat, hull: 0.004 });
  group.add(skin.group, podSkin.group);
  return {
    group, covers: { segs: true, blobs: true, chains: new Set(['body', 'pod']) }, info: { size, ...skin.info, colour: colour.getHexString() },
    apply(st) {
      skin.apply(st.chains.body, st.rot.hips);
      podSkin.apply(st.chains.pod, st.rot.hips);
    },
  };
}

// Tentacle creature: one model for the core and one model of a straight tentacle. The tentacle model makes all six chains.
export async function tentSkin(plan, coreUrl, armUrl, tune = {}) {
  const core = await loadMesh(coreUrl);
  const arm = await loadMesh(armUrl);
  const group = new THREE.Group();
  const coreSkin = rigidSkin(core.geom, core.map, { height: tune.coreHeight || 0.6, at: tune.coreAt || [0, 0.14, -0.02], yaw: tune.coreYaw ?? FRONT, hull: 0.004 });
  group.add(coreSkin.group);
  // Colour rule for a part from a second model: tint it so that its mean colour is the mean colour of the core.
  const cc = texColours(core.map).mean;
  const ac = texColours(arm.map).mean;
  const armMat = toon(arm.map);
  if (tune.tint !== false) armMat.color.setRGB(cc.r / ac.r, cc.g / ac.g, cc.b / ac.b);
  const arms = plan.chains.map((c) => {
    // The suckers are on the front of the model. A leg has them under it. An arm has them on its forward side.
    const face = c.name.startsWith('leg') ? [0, -1, 0] : [0, -0.6, 1];
    const sk = chainSkin(arm.geom, arm.map, { n: c.n, len: c.len, r0: c.r0, rest: c.rest.a, face, fit: tune.fit || 1, hull: 0.003, material: armMat });
    group.add(sk.group);
    return { name: c.name, sk };
  });
  return {
    group, covers: { segs: true, blobs: true, chains: new Set(plan.chains.map((c) => c.name)) }, info: { core: core.size, arm: arm.size, tint: armMat.color.toArray().map((v) => +v.toFixed(2)), ...arms[0].sk.info },
    apply(st, body) {
      const L = body.len.torso ?? 1;
      const w = L * Math.sqrt(body.thick);
      coreSkin.apply(st.pos.hips, st.rot.hips, [w, L, w]);
      for (const a of arms) a.sk.apply(st.chains[a.name], st.rot.hips);
    },
  };
}

// Quadruped: one model with no rig. The binder finds the joints in the shape and makes the weights.
export async function quadSkin(plan, url, tune = {}) {
  const { geom, map, size } = await loadMesh(url);
  const sk = bindQuad(geom, map, plan, { yaw: tune.yaw ?? FRONT });
  sk.info.size = size;
  return sk;
}
