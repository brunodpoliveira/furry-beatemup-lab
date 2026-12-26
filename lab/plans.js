// Three more body plans for the same sampler: a quadruped, a slime and a tentacle creature.
// Each plan is data only: joints, limbs, chains, a drawing list for the placeholder, and its moves.
// Body frame: x = left, y = up, z = forward. World frame: x = screen right, z = toward the camera.
import { makePlan } from './core.js';

const d = (x, y, z) => ({ d: [x, y, z] });
const w = (x, y, z) => ({ w: [x, y, z] });
const R = (x = 0, y = 0, yaw = 70) => ({ x, y, yaw });
const sides = (fn) => { for (const [s, sx] of [['L', 1], ['R', -1]]) fn(s, sx); };

// ---------------- quadruped ----------------
// The spine lies along z. The front legs hang from the chest and the rear legs from the hips.
// The leg joints keep the biped names (upperArm, forearm, hand / thigh, shin, foot), so the same tools read them.
const qSkel = {
  hips: { p: null, o: [0, 0, 0] },
  spine: { p: 'hips', o: [0, 0.02, 0.22], g: 'torso' },
  chest: { p: 'spine', o: [0, 0, 0.24], g: 'torso' },
  neck: { p: 'chest', o: [0, 0.1, 0.14], g: 'torso' },
  head: { p: 'neck', o: [0, 0.12, 0.12], g: 'neck' },
  headTop: { p: 'head', o: [0, -0.03, 0.22], g: 'head' },
};
sides((s, sx) => {
  qSkel['upperArm' + s] = { p: 'chest', o: [0.09 * sx, -0.06, 0.04], g: 'torso', gx: 'shoulder' };
  qSkel['forearm' + s] = { p: 'upperArm' + s, o: [0, -0.24, -0.03], g: 'arm' };
  qSkel['hand' + s] = { p: 'forearm' + s, o: [0, -0.22, 0.02], g: 'arm' };
  qSkel['handEnd' + s] = { p: 'hand' + s, o: [0, -0.06, 0.05], g: 'hand' };
  qSkel['thigh' + s] = { p: 'hips', o: [0.09 * sx, -0.04, -0.02], g: 'torso', gx: 'hipw' };
  qSkel['shin' + s] = { p: 'thigh' + s, o: [0, -0.24, 0.06], g: 'leg' };
  qSkel['foot' + s] = { p: 'shin' + s, o: [0, -0.22, -0.08], g: 'leg' };
  qSkel['toe' + s] = { p: 'foot' + s, o: [0, -0.07, 0.06], g: 'foot' };
});
const qLimbs = [];
const qEnds = ['headTop'];
const qSeg = [['chest', 'neck', 0.075, 'fur'], ['neck', 'head', 0.065, 'fur'], ['head', 'headTop', 0.05, 'cream']];
sides((s) => {
  qLimbs.push({ j: 'upperArm' + s, ref: 'chest', child: 'forearm' + s }, { j: 'forearm' + s, ref: 'chest', child: 'hand' + s }, { j: 'hand' + s, ref: 'chest', child: 'handEnd' + s });
  qLimbs.push({ j: 'thigh' + s, ref: 'hips', child: 'shin' + s }, { j: 'shin' + s, ref: 'hips', child: 'foot' + s }, { j: 'foot' + s, ref: 'hips', child: 'toe' + s });
  qEnds.push('handEnd' + s, 'toe' + s);
  qSeg.push(['upperArm' + s, 'forearm' + s, 0.06, 'fur'], ['forearm' + s, 'hand' + s, 0.042, 'fur'], ['hand' + s, 'handEnd' + s, 0.04, 'dark']);
  qSeg.push(['thigh' + s, 'shin' + s, 0.07, 'fur'], ['shin' + s, 'foot' + s, 0.045, 'fur'], ['foot' + s, 'toe' + s, 0.04, 'dark']);
});
export const QUAD = makePlan({
  name: 'quad', skel: qSkel, torso: ['hips', 'spine', 'chest', 'neck', 'head'], limbs: qLimbs, ends: qEnds,
  rootY: (b) => 0.56 * (b.len.leg ?? 1) + 0.04 * (b.len.torso ?? 1),
  floor: ['handEndL', 'handEndR', 'toeL', 'toeR'], floorR: 0.035,
  chains: [{ name: 'tail', parent: 'hips', at: [0, 0.05, -0.08], n: 5, len: 0.5, g: 'tail', r0: 0.05, r1: 0.075, lag: 2, mat: 'fur', tip: 'cream', rest: { a: [0, 0.3, -1], b: [0, -0.4, -1], wave: [10, 1, 2] } }],
  draw: {
    segs: qSeg,
    blobs: [
      ['hips', [0, 0.02, 0.02], [0.14, 0.15, 0.2], 'fur', 'torso'], ['spine', [0, 0, 0.1], [0.14, 0.15, 0.22], 'fur', 'torso'],
      ['chest', [0, -0.01, 0.02], [0.155, 0.17, 0.2], 'fur', 'torso'], ['chest', [0, -0.08, 0.1], [0.1, 0.1, 0.12], 'cream', 'torso'],
      ['head', [0, 0.02, 0.04], [0.1, 0.095, 0.11], 'fur', 'head'], ['head', [0, -0.03, 0.24], [0.022, 0.02, 0.022], 'dark', 'head'],
      ['head', [0.06, 0.12, -0.01], [0.035, 0.09, 0.025], 'fur', 'head', 'cone'], ['head', [-0.06, 0.12, -0.01], [0.035, 0.09, 0.025], 'fur', 'head', 'cone'],
      ['head', [0.05, 0.05, 0.1], [0.016, 0.02, 0.012], 'dark', 'head'], ['head', [-0.05, 0.05, 0.1], [0.016, 0.02, 0.012], 'dark', 'head'],
    ],
  },
});

const qStand = {
  hips: [], spine: [], chest: [], neck: [['x', -8]], head: [['x', 22]],
  tail: { a: [0, 0.3, -1], b: [0, -0.4, -1], wave: [10, 1, 2] },
};
sides((s, sx) => {
  Object.assign(qStand, {
    ['upperArm' + s]: d(0.02 * sx, -1, -0.12), ['forearm' + s]: d(0, -1, 0.09), ['hand' + s]: d(0, -0.76, 0.65),
    ['thigh' + s]: d(0.02 * sx, -1, 0.25), ['shin' + s]: d(0, -1, -0.36), ['foot' + s]: d(0, -0.76, 0.65),
  });
});
const both = (o) => { const out = {}; for (const [k, v] of Object.entries(o)) sides((s) => { out[k + s] = v; }); return out; };
const QP = (over = {}) => ({ ...qStand, ...over });

const gather = QP({
  hips: [['x', -10]], spine: [['x', 12]], chest: [['x', 8]], neck: [['x', -20]], head: [['x', 20]],
  ...both({ thigh: d(0, -0.75, 0.66), shin: d(0, -0.92, -0.4), foot: d(0, -0.55, 0.84), upperArm: d(0, -0.72, -0.7), forearm: d(0, -0.62, -0.78), hand: d(0, -0.5, -0.87) }),
  tail: { a: [0, 0.1, -1], b: [0, -0.5, -1], wave: [8, 1, 1] },
});
const extend = QP({
  hips: [['x', 4]], spine: [['x', -8]], chest: [['x', -6]], neck: [['x', -4]], head: [['x', 14]],
  ...both({ thigh: d(0, -0.5, -0.87), shin: d(0, -0.55, -0.84), foot: d(0, -0.25, -0.97), upperArm: d(0, -0.42, 0.9), forearm: d(0, -0.36, 0.93), hand: d(0, -0.3, 0.95) }),
  tail: { a: [0, 0.35, -1], b: [0, 0.2, -1], wave: [8, 1, 1] },
});
const frontDown = QP({
  hips: [['x', 10]], spine: [['x', -2]], chest: [['x', 4]], neck: [['x', -18]], head: [['x', 18]],
  ...both({ upperArm: d(0, -1, 0.12), forearm: d(0, -1, 0.02), hand: d(0, -0.8, 0.6), thigh: d(0, -0.62, -0.78), shin: d(0, -0.2, -0.98), foot: d(0, 0.25, -0.97) }),
  tail: { a: [0, 0.5, -1], b: [0, 0.1, -1], wave: [8, 1, 1] },
});
const rearIn = QP({
  hips: [['x', -4]], spine: [['x', 8]], chest: [['x', 6]], neck: [['x', -20]], head: [['x', 20]],
  ...both({ upperArm: d(0, -0.86, -0.5), forearm: d(0, -0.92, -0.4), hand: d(0, -0.7, 0.2), thigh: d(0, -0.9, 0.43), shin: d(0, -0.95, -0.3), foot: d(0, -0.7, 0.7) }),
  tail: { a: [0, 0.3, -1], b: [0, -0.3, -1], wave: [8, 1, 1] },
});
const qRun = {
  name: 'quad run', plan: QUAD, length: 28, loop: true,
  keys: [
    { f: 0, e: 'lin', root: R(0, -0.1), pose: gather },
    { f: 7, e: 'out', root: R(0, 0.1), pose: extend },
    { f: 14, e: 'lin', root: R(0, -0.02), pose: frontDown },
    { f: 21, e: 'lin', root: R(0, -0.07), pose: rearIn },
    { f: 28, e: 'lin', root: R(0, -0.1), pose: gather },
  ],
};
const crouch = QP({
  hips: [['x', -14]], spine: [['x', 6]], chest: [['x', 10]], neck: [['x', -6]], head: [['x', 10]],
  ...both({ thigh: d(0, -0.6, 0.8), shin: d(0, -0.7, -0.7), foot: d(0, -0.6, 0.8), upperArm: d(0, -0.75, -0.66), forearm: d(0, -0.7, 0.7), hand: d(0, -0.5, 0.87) }),
  tail: { a: [0, -0.1, -1], b: [0, -0.2, -1], wave: [20, 1.5, 4] },
});
const leap = QP({
  hips: [['x', -16]], spine: [['x', -6]], chest: [['x', -4]], neck: [['x', 4]], head: [['x', 6]],
  ...both({ thigh: d(0, -0.45, -0.9), shin: d(0, -0.5, -0.87), foot: d(0, -0.2, -0.98), upperArm: d(0, -0.25, 0.97), forearm: d(0, -0.1, 1), hand: d(0, -0.5, 0.87) }),
  tail: { a: [0, 0.2, -1], b: [0, 0.3, -1] },
});
const bite = QP({
  hips: [['x', 12]], spine: [['x', 2]], chest: [['x', 8]], neck: [['x', 10]], head: [['x', 16]],
  ...both({ upperArm: d(0, -0.95, 0.3), forearm: d(0, -1, 0.05), hand: d(0, -0.76, 0.65), thigh: d(0, -0.8, -0.6), shin: d(0, -0.9, -0.44), foot: d(0, -0.5, 0.5) }),
  tail: { a: [0, 0.6, -1], b: [0, 0.4, -1] },
});
const qPounce = {
  name: 'quad pounce', plan: QUAD, length: 60, loop: true,
  keys: [
    { f: 0, root: R(-0.35, 0), pose: QP() },
    { f: 14, root: R(-0.42, -0.17), pose: crouch },
    { f: 20, e: 'lin', root: R(-0.42, -0.19), pose: crouch },
    { f: 27, e: 'out', root: R(0.05, 0.18), pose: leap },
    { f: 34, e: 'in', root: R(0.4, 0.0), pose: bite },
    { f: 42, e: 'lin', root: R(0.4, -0.02), pose: bite },
    { f: 60, root: R(0.4, 0), pose: QP() },
  ],
};

// ---------------- slime ----------------
// No skeleton. The body is one soft chain that points up. A squash makes it short and wide, with the same volume.
// A pseudopod is a chain with length 0 that grows for an attack.
const squash = (s, o = {}) => ({ a: [0, 1, 0], b: [0, 1, 0], grow: s, fat: 1 / Math.sqrt(s), wave: [5, 0.5, 1], ...o });
export const SLIME = makePlan({
  name: 'slime', skel: { hips: { p: null, o: [0, 0, 0] } }, torso: ['hips'], limbs: [],
  rootY: (b) => 0.14 * (b.len.torso ?? 1),
  chains: [
    { name: 'body', parent: 'hips', at: [0, 0.02, 0], n: 4, len: 0.62, g: 'torso', r0: 0.37, r1: 0.16, pow: 2, soft: true, lag: 2, mat: 'slime', rest: squash(1) },
    { name: 'pod', parent: 'body2', at: [0, 0, 0.12], n: 6, len: 0.9, g: 'torso', r0: 0.11, r1: 0.1, soft: true, lag: 1, mat: 'slime', tip: 'slimeLight', rest: { a: [0, 0, 1], b: [0, 0, 1], grow: 0 } },
  ],
  draw: {
    segs: [],
    blobs: [
      ['hips', [0, 0, 0], [0.46, 0.15, 0.46], 'slime', 'torso'],
      ['body2', [0.11, 0.07, 0.3], [0.05, 0.075, 0.03], 'white', 'torso'], ['body2', [-0.11, 0.07, 0.3], [0.05, 0.075, 0.03], 'white', 'torso'],
      ['body2', [0.11, 0.07, 0.325], [0.024, 0.045, 0.015], 'dark', 'torso'], ['body2', [-0.11, 0.07, 0.325], [0.024, 0.045, 0.015], 'dark', 'torso'],
      ['body4', [0.05, 0.07, 0.06], [0.05, 0.03, 0.04], 'slimeLight', 'torso'],
    ],
  },
});
const SP = (body, pod = { a: [0, 0, 1], b: [0, 0, 1], grow: 0 }) => ({ hips: [], body, pod });
const sIdle = {
  name: 'slime idle', plan: SLIME, length: 60, loop: true,
  keys: [
    { f: 0, root: R(0, 0, 38), pose: SP(squash(1)) },
    { f: 15, root: R(0, 0, 38), pose: SP(squash(0.84)) },
    { f: 30, root: R(0, 0, 38), pose: SP(squash(1)) },
    { f: 45, root: R(0, 0, 38), pose: SP(squash(1.14)) },
    { f: 60, root: R(0, 0, 38), pose: SP(squash(1)) },
  ],
};
const sLunge = {
  name: 'slime lunge', plan: SLIME, length: 64, loop: true,
  keys: [
    { f: 0, root: R(-0.2, 0, 38), pose: SP(squash(1)) },
    { f: 12, root: R(-0.28, 0, 38), pose: SP(squash(0.6, { a: [-0.3, 1, 0], b: [-0.6, 1, 0], w: true })) },
    { f: 18, e: 'lin', root: R(-0.3, 0, 38), pose: SP(squash(0.56, { a: [-0.3, 1, 0], b: [-0.7, 1, 0], w: true })) },
    { f: 24, e: 'out', root: R(0.1, 0, 38), pose: SP(squash(1.45, { a: [0.4, 1, 0], b: [1, 0.35, 0], w: true }), { a: [1, 0.15, 0], b: [1, -0.05, 0], w: true, grow: 1 }) },
    { f: 32, e: 'lin', root: R(0.12, 0, 38), pose: SP(squash(1.3, { a: [0.35, 1, 0], b: [0.9, 0.4, 0], w: true }), { a: [1, 0.1, 0], b: [1, -0.1, 0], w: true, grow: 1, wave: [8, 1, 3] }) },
    { f: 44, root: R(0.0, 0, 38), pose: SP(squash(0.8)) },
    { f: 54, root: R(-0.15, 0, 38), pose: SP(squash(1.1)) },
    { f: 64, root: R(-0.2, 0, 38), pose: SP(squash(1)) },
  ],
};

// ---------------- tentacle creature ----------------
// One core and six chains. Four chains stand on the ground: a pin holds each tip on a fixed point,
// so the core can move and the tips stay. Two chains are the arms that attack.
const legPins = { legFL: [0.42, 0, -0.34], legFR: [0.5, 0, 0.36], legBL: [-0.42, 0, -0.32], legBR: [-0.34, 0, 0.38] };
const legAt = { legFL: [0.12, -0.12, 0.1], legFR: [-0.12, -0.12, 0.1], legBL: [0.12, -0.12, -0.1], legBR: [-0.12, -0.12, -0.1] };
const tChains = [];
const tRest = {};
for (const [name, at] of Object.entries(legAt)) {
  const out = [Math.sign(at[0]) * 0.7, 0.25, Math.sign(at[2]) * 0.7];
  tRest[name] = { a: out, b: [out[0] * 0.6, -1, out[2] * 0.6], pin: legPins[name] };
  tChains.push({ name, parent: 'hips', at, n: 7, len: 1.12, g: 'leg', r0: 0.075, r1: 0.03, mat: 'tent', tip: 'tentLight', rest: tRest[name] });
}
sides((s, sx) => {
  tRest['arm' + s] = { a: [0.6 * sx, 0.75, 0.25], b: [0.3 * sx, -0.5, 0.8], wave: [16, 1, 1] };
  tChains.push({ name: 'arm' + s, parent: 'hips', at: [0.15 * sx, 0.1, 0.06], n: 8, len: 1.15, g: 'arm', r0: 0.065, r1: 0.022, lag: 1, axis: [0, 0, 1], mat: 'tent', tip: 'tentLight', rest: tRest['arm' + s] });
});
export const TENT = makePlan({
  name: 'tentacle', skel: { hips: { p: null, o: [0, 0, 0] } }, torso: ['hips'], limbs: [],
  rootY: (b) => 0.72 * (b.len.leg ?? 1),
  chains: tChains,
  draw: {
    segs: [],
    blobs: [
      ['hips', [0, 0.02, 0], [0.23, 0.22, 0.23], 'tent', 'torso'], ['hips', [0, 0.27, -0.05], [0.19, 0.27, 0.2], 'tent', 'torso'],
      ['hips', [0.09, 0.1, 0.19], [0.05, 0.065, 0.03], 'white', 'torso'], ['hips', [-0.09, 0.1, 0.19], [0.05, 0.065, 0.03], 'white', 'torso'],
      ['hips', [0.09, 0.1, 0.215], [0.022, 0.04, 0.015], 'dark', 'torso'], ['hips', [-0.09, 0.1, 0.215], [0.022, 0.04, 0.015], 'dark', 'torso'],
    ],
  },
});
const TP = (hips, over = {}) => ({ hips, ...tRest, ...over });
const tIdle = {
  name: 'tentacle idle', plan: TENT, length: 80, loop: true,
  keys: [
    { f: 0, root: R(0, 0, 70), pose: TP([]) },
    { f: 20, root: R(0.05, -0.08, 70), pose: TP([['z', 5]]) },
    { f: 40, root: R(0, 0, 70), pose: TP([]) },
    { f: 60, root: R(-0.05, -0.08, 70), pose: TP([['z', -5]]) },
    { f: 80, root: R(0, 0, 70), pose: TP([]) },
  ],
};
const armIdleR = tRest.armR;
const tWhip = {
  name: 'tentacle whip', plan: TENT, length: 66, loop: true,
  keys: [
    { f: 0, root: R(0, 0, 70), pose: TP([]) },
    { f: 14, root: R(-0.14, -0.1, 55), pose: TP([['x', -12]], { armL: { a: [-0.5, 0.85, 0], b: [-1, -0.3, 0], w: true }, armR: armIdleR }) },
    { f: 20, e: 'lin', root: R(-0.16, -0.12, 52), pose: TP([['x', -14]], { armL: { a: [-0.6, 0.8, 0], b: [-1, -0.5, 0], w: true }, armR: armIdleR }) },
    { f: 26, e: 'out', root: R(0.18, -0.04, 85), pose: TP([['x', 14]], { armL: { a: [0.85, 0.5, 0], b: [1, -0.1, 0], w: true, grow: 1.25 }, armR: armIdleR }) },
    { f: 34, e: 'lin', root: R(0.2, -0.05, 85), pose: TP([['x', 14]], { armL: { a: [0.9, 0.3, 0], b: [1, -0.25, 0], w: true, grow: 1.25, wave: [10, 1.5, 4] }, armR: armIdleR }) },
    { f: 50, root: R(0.05, -0.06, 72), pose: TP([['x', 4]]) },
    { f: 66, root: R(0, 0, 70), pose: TP([]) },
  ],
};

export const PLAN_MOVES = { 'quad run': qRun, 'quad pounce': qPounce, 'slime idle': sIdle, 'slime lunge': sLunge, 'tentacle idle': tIdle, 'tentacle whip': tWhip };
