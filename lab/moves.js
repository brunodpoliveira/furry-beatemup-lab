// Four test moves as key poses. Frame numbers are at 60 frames a second.
// d = direction in the body frame (x left, y up, z forward). w = direction in the world (x screen right).
const d = (x, y, z) => ({ d: [x, y, z] });
const w = (x, y, z) => ({ w: [x, y, z] });

const STANCE = {
  hips: [], spine: [['x', 6]], chest: [['x', 6]], neck: [['x', -6]], head: [['y', 28]],
  upperArmL: d(0.1, -0.8, 0.55), forearmL: d(0.35, 0.7, 0.6),
  upperArmR: d(-0.3, -0.9, 0.15), forearmR: d(0.3, 0.85, 0.45),
  thighL: d(0.25, -0.9, 0.33), shinL: d(0.05, -1, -0.12), footL: d(0.57, -0.12, 0.82),
  thighR: d(-0.22, -0.93, -0.15), shinR: d(-0.12, -0.9, -0.4), footR: d(-0.35, -0.15, 0.9),
  tail1: d(0, -0.3, -1), tail2: d(0, 0.25, -1),
};
const P = (over = {}) => ({ ...STANCE, ...over });
const R = (x = 0, y = -0.06, yaw = 55) => ({ x, y, yaw });

const idle = {
  name: 'idle', length: 60, loop: true,
  keys: [
    { f: 0, root: R(), pose: P() },
    { f: 30, root: R(0, -0.09), pose: P({ spine: [['x', 9]], forearmL: d(0.35, 0.62, 0.66), forearmR: d(0.3, 0.8, 0.52), tail2: d(0.25, 0.1, -1) }) },
    { f: 60, root: R(), pose: P() },
  ],
};

const jab = P({ upperArmL: w(1, 0.05, 0.1), forearmL: w(1, 0.02, 0), chest: [['x', 6], ['y', -18]] });
const cross = P({
  upperArmR: w(1, 0.08, 0), forearmR: w(1, 0.03, 0), chest: [['x', 8], ['y', 38]], hips: [['y', 18]],
  upperArmL: d(0.15, -0.85, 0.3), forearmL: d(0.2, 0.85, 0.4), shinR: d(-0.1, -0.8, -0.6),
});
const chamber = P({
  thighR: w(0.7, 0.35, 0.6), shinR: w(-0.5, -0.6, 0.6), footR: w(-0.2, -0.9, 0.3), hips: [['y', 25]], spine: [['x', -5]],
  thighL: d(0.05, -1, 0.05), shinL: d(0, -1, 0),
});
const kick = P({
  thighR: w(0.95, 0.45, 0.15), shinR: w(0.98, 0.5, 0), footR: w(0.9, 0.5, 0), hips: [['y', 50]], spine: [['x', -12]], chest: [['x', -6], ['y', 20]],
  upperArmR: d(-0.5, -0.7, -0.4), forearmR: d(-0.4, -0.6, -0.5), thighL: d(0.05, -1, 0.05), shinL: d(0, -1, 0), tail2: d(-0.3, 0.4, -1),
});
const combo = {
  name: 'combo', length: 64, loop: true,
  keys: [
    { f: 0, root: R(), pose: P() },
    { f: 5, e: 'out', root: R(0.05), pose: jab },
    { f: 12, root: R(0.05), pose: P() },
    { f: 18, e: 'out', root: R(0.12), pose: cross },
    { f: 26, root: R(0.12), pose: P() },
    { f: 31, root: R(0.14, -0.02), pose: chamber },
    { f: 36, e: 'out', root: R(0.14, 0), pose: kick },
    { f: 42, e: 'lin', root: R(0.14, 0), pose: kick },
    { f: 50, root: R(0.14, -0.02), pose: chamber },
    { f: 64, root: R(0.12), pose: P() },
  ],
};

const spinKick = P({
  thighR: w(0.95, 0.25, 0), shinR: w(1, 0.3, 0), footR: w(0.2, -0.95, 0), spine: [['x', 30]], chest: [['x', 10]], head: [['y', -80]],
  upperArmL: d(0.6, -0.6, 0.3), forearmL: d(0.5, -0.3, 0.6), upperArmR: d(-0.5, -0.7, -0.3), forearmR: d(-0.4, -0.7, -0.4),
  thighL: d(0, -1, 0), shinL: d(0, -1, 0), tail2: d(0.4, 0.3, -1),
});
const spin = {
  name: 'spin', length: 54, loop: true,
  keys: [
    { f: 0, root: R(), pose: P() },
    { f: 8, root: R(0.02, -0.12, 20), pose: P({ chest: [['x', 10], ['y', -20]] }) },
    {
      f: 16, e: 'in', root: R(0.08, -0.08, 150), pose: P({
        thighR: d(-0.2, -0.5, 0.6), shinR: d(0, -0.9, -0.4), thighL: d(0, -1, 0.05), shinL: d(0, -1, -0.05), head: [['y', -60]],
        upperArmL: d(0.2, -0.9, 0.3), forearmL: d(0.2, 0.8, 0.5),
      }),
    },
    { f: 22, e: 'out', root: R(0.14, -0.04, 235), pose: spinKick },
    { f: 27, e: 'lin', root: R(0.15, -0.04, 250), pose: spinKick },
    { f: 38, root: R(0.18, -0.06, 360), pose: P({ thighR: d(-0.15, -0.7, 0.5), shinR: d(0, -1, -0.2), spine: [['x', 10]], head: [['y', 60]] }) },
    { f: 54, root: R(0.2, -0.06, 415), pose: P() },
  ],
};

const gather = P({
  chest: [['x', 12], ['y', -25]], spine: [['x', 8]], head: [['y', 40]],
  upperArmR: d(-0.35, -0.85, -0.35), forearmR: d(0.15, -0.35, 0.9),
  upperArmL: d(-0.45, -0.6, 0.66), forearmL: d(-0.88, -0.47, 0.07),
  thighL: d(0.35, -0.8, 0.45), shinL: d(0, -1, -0.25), thighR: d(-0.3, -0.85, -0.2), shinR: d(-0.1, -0.85, -0.5),
});
const fire = P({
  chest: [['x', 14], ['y', 10]], spine: [['x', 10]], head: [['y', 22]],
  upperArmL: w(1, 0, -0.15), forearmL: w(1, 0.05, 0.1), upperArmR: w(1, -0.05, 0.15), forearmR: w(1, 0.05, -0.1),
  thighL: d(0.4, -0.75, 0.5), shinL: d(0, -1, -0.3), thighR: d(-0.3, -0.85, -0.25), shinR: d(-0.15, -0.85, -0.5), tail2: d(0, 0.5, -1),
});
const beam = {
  name: 'beam', length: 96, loop: true, beamFrom: 45, beamTo: 80,
  keys: [
    { f: 0, root: R(), pose: P() },
    { f: 14, root: R(-0.02, -0.14), pose: gather },
    { f: 40, e: 'lin', root: R(-0.03, -0.16), pose: gather },
    { f: 45, e: 'out', root: R(0.1, -0.12), pose: fire },
    { f: 80, e: 'lin', root: R(0.1, -0.12), pose: fire },
    { f: 96, root: R(), pose: P() },
  ],
};

export const MOVES = { idle, combo, spin, beam };
