// The clip of each move of the style `leech`. Pure data. Task 0616 wrote these poses for this game.
// The brief is the column "What the body does" in `docs/styles/leech.md`, section 3.
// The light, the medium and the heavy form of a special share one clip. Their frame data makes them different.
// The body is thin and hungry: the back is round, the head is low in front of the shoulders, and each paw comes home with something.
// The poses use only the parts that each biped has. The rig has no jaw, so a bite is a fast move of the head.
// No key moves the tail: it follows the hips. The hips stay within 0.4 m of the place of the fighter in the core.
// A turn goes on to the end of its move, so the body never turns back.

import type { Pose } from '../rig/sampler.ts';
import type { FreeKey, HoldClip, MoveClip, MoveClips, PartKey } from './clip.ts';
import { d, P, R, w } from './pose.ts';

/** The stance at the start (`at: 0`) or at the end (`at: 1`) of a move, after a number of full turns. */
const stance = (at: number, turns = 0): PartKey => ({ at, root: R(0, 0, 55 + 360 * turns), pose: P() });

// --- parts that more than one move uses -------------------------------------------------------------------------

/** Soft knees, with the weight on the front foot. */
const SLINK: Partial<Pose> = {
  thighL: w(0.62, -0.78, -0.1), shinL: w(-0.24, -0.97, 0), footL: w(1, -0.28, 0),
  thighR: w(-0.3, -0.93, 0.18), shinR: w(-0.6, -0.8, 0), footR: w(0.65, -0.72, 0.25),
};
/** A long step. The rear heel is off the floor. */
const STRIDE: Partial<Pose> = {
  thighL: w(0.82, -0.56, -0.1), shinL: w(-0.06, -1, 0), footL: w(1, -0.28, 0),
  thighR: w(-0.62, -0.77, 0.12), shinR: w(-0.78, -0.62, 0.03), footR: w(0.5, -0.85, 0.15),
};
/** The hips are near the heels, with the front knee high. */
const PROWL: Partial<Pose> = {
  thighL: w(0.92, -0.36, -0.16), shinL: w(-0.38, -0.92, 0), footL: w(1, -0.28, 0),
  thighR: w(-0.1, -0.9, 0.42), shinR: w(-0.95, -0.3, 0.05), footR: w(0.35, -0.93, 0.1),
};
/** The paw hangs in front of the ribs, with a bent wrist. */
const FAR_PAW_HANGS: Partial<Pose> = { upperArmL: d(0.35, -0.9, 0.2), forearmL: d(-0.1, 0.25, 0.95), handL: d(-0.1, -0.7, 0.7) };
const NEAR_PAW_HANGS: Partial<Pose> = { upperArmR: d(-0.35, -0.9, 0.2), forearmR: d(0.1, 0.25, 0.95), handR: d(0.1, -0.7, 0.7) };
const PAWS_HANG: Partial<Pose> = { ...FAR_PAW_HANGS, ...NEAR_PAW_HANGS };
/** The round back, with the muzzle to the front. */
const HUNCH: Partial<Pose> = { spine: [['x', 20]], chest: [['x', 16]], neck: [['x', -10]], head: [['x', -16], ['y', 22]] };

// --- ground normals ---------------------------------------------------------------------------------------------

/** The body leans in and the arm stays bent, so the reach is short. The elbow does not leave the ribs before the snap. */
const LEAN_JAB: MoveClip = {
  startup: [
    stance(0),
    { at: 0.5, root: R(-0.02, 0, 60), pose: P({ ...SLINK, ...HUNCH, ...NEAR_PAW_HANGS, upperArmL: w(-0.1, -0.95, -0.3), forearmL: w(0.35, 0.9, -0.1), handL: w(0.7, -0.6, 0) }) },
  ],
  active: [
    { at: 0, e: 'out', root: R(0.06, 0, 72), pose: P({ ...SLINK, ...HUNCH, ...NEAR_PAW_HANGS, chest: [['x', 14], ['y', -12]], head: [['x', -14], ['y', 24]], upperArmL: w(0.78, -0.58, -0.2), forearmL: w(0.96, 0.24, 0.05), handL: w(0.98, -0.15, 0) }) },
    { at: 1, root: R(0.08, 0, 73), pose: P({ ...SLINK, ...HUNCH, ...NEAR_PAW_HANGS, chest: [['x', 15], ['y', -14]], head: [['x', -14], ['y', 26]], upperArmL: w(0.74, -0.64, -0.18), forearmL: w(0.95, 0.28, 0.08), handL: w(0.6, -0.78, 0.1) }) },
  ],
  recovery: [
    { at: 0.45, root: R(0.03, 0, 62), pose: P({ ...SLINK, ...PAWS_HANG, spine: [['x', 14]], chest: [['x', 10]], head: [['x', -8], ['y', 24]] }) },
    stance(1),
  ],
};

/** The front foot goes past the heel of the target and hooks back. The paws are up and out of the way. */
const NICK_BODY: Partial<Pose> = {
  hips: [['x', -6]], spine: [['x', 16]], chest: [['x', 14]], neck: [['x', -6]], head: [['x', 0], ['y', 16]], ...PAWS_HANG,
  thighR: w(0.1, -0.98, 0.16), shinR: w(-0.5, -0.86, 0), footR: w(0.75, -0.4, 0.5),
};
const HEEL_NICK: MoveClip = {
  startup: [
    stance(0),
    { at: 0.6, root: R(-0.03, 0, 50), pose: P({ ...NICK_BODY, hips: [], thighL: w(0.4, -0.88, 0.25), shinL: w(-0.55, -0.8, 0.2), footL: w(0.6, -0.3, 0.75) }) },
  ],
  active: [
    { at: 0, e: 'out', root: R(0.02, 0, 74), pose: P({ ...NICK_BODY, thighL: w(0.68, -0.73, 0.08), shinL: w(0.66, -0.75, 0.05), footL: w(0.75, 0.1, -0.65) }) },
    { at: 1, e: 'in', root: R(0.03, 0, 80), pose: P({ ...NICK_BODY, hips: [['x', -9]], thighL: w(0.7, -0.7, -0.12), shinL: w(0.52, -0.84, -0.12), footL: w(0.45, 0.4, -0.8) }) },
  ],
  recovery: [
    { at: 0.42, root: R(0.01, 0, 68), pose: P({ ...NICK_BODY, hips: [], thighL: w(0.55, -0.83, -0.1), shinL: w(-0.5, -0.86, 0), footL: w(0.9, -0.4, 0) }) },
    stance(1),
  ],
};

/** The near arm goes out long with the palm up, as a beggar does. Then the claws close, and the arm takes its catch home. */
const HUNGRY_PAW: MoveClip = {
  startup: [
    stance(0),
    { at: 0.6, root: R(-0.05, 0, 44), pose: P({ ...SLINK, ...HUNCH, ...FAR_PAW_HANGS, chest: [['x', 12], ['y', -16]], head: [['x', -12], ['y', 52]], upperArmR: w(-0.7, -0.68, 0.2), forearmR: w(0.72, -0.1, 0.66), handR: w(0.9, 0.3, 0.2) }) },
  ],
  active: [
    { at: 0, e: 'out', root: R(0.1, 0, 82), pose: P({ ...STRIDE, ...FAR_PAW_HANGS, spine: [['x', 18]], chest: [['x', 8], ['y', 24]], neck: [['x', -8]], head: [['x', -10], ['y', -16]], upperArmR: w(0.92, -0.3, 0.2), forearmR: w(0.98, 0.1, 0.02), handR: w(0.96, 0.25, 0) }) },
    { at: 1, e: 'in', root: R(0.08, 0, 78), pose: P({ ...STRIDE, ...FAR_PAW_HANGS, spine: [['x', 14]], chest: [['x', 8], ['y', 14]], neck: [['x', -8]], head: [['x', -8], ['y', -2]], upperArmR: w(0.72, -0.62, 0.32), forearmR: w(0.98, 0.08, 0.05), handR: w(0.25, -0.95, 0.1) }) },
  ],
  recovery: [
    { at: 0.32, e: 'out', root: R(-0.02, 0, 58), pose: P({ ...SLINK, ...HUNCH, ...FAR_PAW_HANGS, chest: [['x', 18], ['y', -6]], head: [['x', 4], ['y', 32]], upperArmR: w(-0.5, -0.85, 0.2), forearmR: w(0.75, 0.55, 0.35), handR: w(-0.1, 0.5, -0.85) }) },
    { at: 0.68, root: R(0, 0, 56), pose: P({ ...SLINK, ...PAWS_HANG, spine: [['x', 12]], chest: [['x', 10]], head: [['x', -4], ['y', 28]] }) },
    stance(1),
  ],
};

/** The near leg is a thin pole at the height of the belly. The round back stays over the standing leg. */
const GAUNT_BODY: Partial<Pose> = {
  hips: [['x', -20]], spine: [['x', 18]], chest: [['x', 18]], neck: [['x', -2]], head: [['x', -4], ['y', 4]],
  upperArmL: w(0.35, -0.85, -0.4), forearmL: w(0.6, 0.45, 0.62), handL: w(0.6, -0.6, 0.5), upperArmR: w(-0.45, -0.85, 0.3), forearmR: w(0.3, -0.75, 0.6), handR: w(0.6, -0.8, 0),
  thighL: w(0.14, -0.98, -0.08), shinL: w(-0.24, -0.97, 0), footL: w(0.95, -0.28, -0.15),
};
const GAUNT_KICK: MoveClip = {
  startup: [
    stance(0),
    { at: 0.6, root: R(0.01, 0, 76), pose: P({ ...GAUNT_BODY, hips: [['x', -2]], chest: [['x', 14]], thighR: w(0.86, 0.38, 0.12), shinR: w(-0.55, -0.83, 0), footR: w(0.3, -0.95, 0) }) },
  ],
  active: [
    { at: 0, e: 'out', root: R(0.12, 0, 88), pose: P({ ...GAUNT_BODY, thighR: w(0.99, 0.02, 0.03), shinR: w(0.99, 0.02, 0), footR: w(0.35, 0.93, 0) }) },
    { at: 1, root: R(0.16, 0, 90), pose: P({ ...GAUNT_BODY, hips: [['x', -23]], thighR: w(0.99, 0.05, 0.02), shinR: w(0.99, 0.05, 0), footR: w(0.2, 0.98, 0) }) },
  ],
  recovery: [
    { at: 0.3, root: R(0.09, 0, 80), pose: P({ ...GAUNT_BODY, hips: [['x', -8]], thighR: w(0.88, 0.05, 0.12), shinR: w(-0.5, -0.86, 0), footR: w(0.4, -0.9, 0) }) },
    { at: 0.66, root: R(0.04, 0, 62), pose: P({ ...SLINK, ...PAWS_HANG, spine: [['x', 16]], chest: [['x', 10]], head: [['x', -8], ['y', 20]] }) },
    stance(1),
  ],
};

/** The near claws start behind the ear and go down across the target. The whole back goes round behind them. */
const FAMINE_CLAW: MoveClip = {
  startup: [
    stance(0),
    { at: 0.62, root: R(-0.05, 0, 30), pose: P({ ...SLINK, spine: [['x', -4], ['y', -10]], chest: [['x', -8], ['y', -24]], neck: [['x', 4]], head: [['x', 8], ['y', 78]], upperArmL: w(0.75, -0.45, -0.45), forearmL: w(0.85, 0.15, 0.45), handL: w(0.7, -0.7, 0), upperArmR: w(-0.62, 0.72, 0.3), forearmR: w(0.1, 0.95, -0.25), handR: w(0.75, 0.55, -0.3) }) },
  ],
  active: [
    { at: 0, e: 'in', root: R(0.14, 0, 82), pose: P({ ...STRIDE, ...FAR_PAW_HANGS, spine: [['x', 12], ['y', 8]], chest: [['x', 8], ['y', 22]], neck: [['x', -6]], head: [['x', -8], ['y', -22]], upperArmR: w(0.92, 0.22, 0.32), forearmR: w(0.98, 0.12, 0.05), handR: w(0.85, -0.52, 0) }) },
    { at: 1, e: 'lin', root: R(0.22, 0, 98), pose: P({ ...STRIDE, ...FAR_PAW_HANGS, spine: [['x', 28], ['y', 12]], chest: [['x', 18], ['y', 32]], neck: [['x', -14]], head: [['x', -16], ['y', -48]], upperArmR: w(0.86, -0.5, -0.05), forearmR: w(0.8, -0.52, -0.3), handR: w(0.45, -0.85, -0.3) }) },
  ],
  recovery: [
    { at: 0.25, e: 'out', root: R(0.2, 0, 102), pose: P({ ...STRIDE, ...FAR_PAW_HANGS, spine: [['x', 34], ['y', 12]], chest: [['x', 22], ['y', 34]], neck: [['x', -16]], head: [['x', -18], ['y', -52]], upperArmR: w(0.35, -0.85, -0.4), forearmR: w(-0.15, -0.8, -0.6), handR: w(-0.5, -0.5, -0.7) }) },
    { at: 0.65, root: R(0.08, 0, 68), pose: P({ ...PROWL, ...PAWS_HANG, spine: [['x', 24]], chest: [['x', 14]], neck: [['x', -8]], head: [['x', -14], ['y', 16]] }) },
    stance(1),
  ],
};

/** The far leg stands. The near leg goes around with the heel first, and the body lies away from it. */
const HEEL_BODY: Partial<Pose> = {
  hips: [['z', -26]], spine: [['z', -16], ['x', 6]], chest: [['z', -8], ['x', 8]], neck: [['z', 10]], head: [['x', 0]],
  upperArmL: d(0.75, -0.45, 0.45), forearmL: d(0.1, 0.1, 0.98), upperArmR: d(-0.45, -0.75, 0.4), forearmR: d(0.35, -0.1, 0.92),
  thighL: w(0.06, -1, 0), shinL: w(-0.12, -0.99, 0), footL: w(-0.35, -0.28, -0.9),
};
const WINTER_HEEL: MoveClip = {
  startup: [
    stance(0),
    { at: 0.34, root: R(0, 0, -20), pose: P({ ...SLINK, ...PAWS_HANG, spine: [['x', 24], ['y', -12]], chest: [['x', 14], ['y', -20]], head: [['x', -8], ['y', 50]], thighL: d(0.12, -0.9, 0.42), shinL: d(0, -0.92, -0.4), footL: d(0.1, -0.28, 1), thighR: d(-0.15, -0.95, 0.25), shinR: d(-0.05, -0.75, -0.66), footR: d(0, -0.6, 0.8) }) },
    { at: 0.72, e: 'lin', root: R(0.03, 0, -115), pose: P({ ...HEEL_BODY, hips: [['z', -10]], head: [['y', -60]], thighL: d(0.05, -0.99, 0.1), shinL: d(0, -0.97, -0.24), footL: d(0, -0.28, 1), thighR: d(-0.35, 0.1, 0.93), shinR: d(-0.4, -0.6, -0.7), footR: d(0, -0.95, 0.3) }) },
  ],
  active: [
    { at: 0, e: 'lin', root: R(0.14, 0, -172), pose: P({ ...HEEL_BODY, head: [['y', -72]], thighR: w(0.88, 0.46, -0.12), shinR: w(0.9, 0.42, -0.1), footR: w(0.3, 0.45, -0.84) }) },
    { at: 1, e: 'lin', root: R(0.18, 0, -205), pose: P({ ...HEEL_BODY, head: [['y', -55]], footL: w(0.3, -0.28, -0.9), thighR: w(0.88, 0.4, 0.26), shinR: w(0.86, 0.36, 0.36), footR: w(0.7, 0.4, -0.6) }) },
  ],
  recovery: [
    { at: 0.28, e: 'out', root: R(0.12, 0, -262), pose: P({ ...HEEL_BODY, hips: [['z', -6]], spine: [['x', 16]], head: [['y', -10]], thighL: d(0.05, -0.99, 0.1), shinL: d(0, -0.97, -0.24), footL: d(0, -0.28, 1), thighR: d(-0.35, -0.55, 0.75), shinR: d(-0.1, -0.85, -0.5), footR: d(0, -0.6, 0.8) }) },
    { at: 0.62, root: R(0.05, 0, -296), pose: P({ ...PROWL, ...PAWS_HANG, spine: [['x', 24]], chest: [['x', 12]], neck: [['x', -8]], head: [['x', -12], ['y', 22]] }) },
    stance(1, -1),
  ],
};

// --- air normals ------------------------------------------------------------------------------------------------

/** The knees are up under the belly, one higher than the other. */
const TUCK: Partial<Pose> = {
  thighL: w(0.72, -0.68, -0.12), shinL: w(-0.72, -0.69, 0), footL: w(0.1, -0.99, 0), thighR: w(0.25, -0.95, 0.15), shinR: w(-0.9, -0.42, 0), footR: w(-0.4, -0.9, 0),
};
const airStart: PartKey = { at: 0, root: R(0, -0.18, 62), pose: P({ ...TUCK, ...PAWS_HANG, spine: [['x', 16]], chest: [['x', 10]] }) };
/** The legs go long for the floor. The elbows are high, and the paws hang from them. */
const fallen = (turns = 0): PartKey => ({
  at: 1, root: R(0, -0.08, 62 + 360 * turns), pose: P({
    spine: [['x', 16]], chest: [['x', 12]], neck: [['x', -6]], head: [['x', 0], ['y', 18]],
    upperArmL: d(0.92, 0.15, 0.1), forearmL: d(0.55, -0.45, 0.7), upperArmR: d(-0.92, 0.15, 0.1), forearmR: d(-0.55, -0.45, 0.7),
    thighL: d(0.12, -0.88, 0.46), shinL: d(0.02, -0.97, -0.24), footL: d(0, -0.6, 0.8), thighR: d(-0.14, -0.97, 0.12), shinR: d(-0.05, -0.85, -0.52), footR: d(0, -0.8, 0.6),
  }),
});
/** The fighter lands on its feet and one paw. */
const land = (turns = 0): MoveClip['recovery'] => [
  {
    at: 0.35, e: 'out', root: R(0, 0, 64 + 360 * turns), pose: P({
      ...PROWL, spine: [['x', 38]], chest: [['x', 18]], neck: [['x', -18]], head: [['x', -18], ['y', 12]], ...FAR_PAW_HANGS, upperArmR: w(0.4, -0.9, 0.2), forearmR: w(0.2, -0.98, 0.1), handR: w(0.8, -0.6, 0),
    }),
  },
  stance(1, turns),
];

const SKY_NICK: MoveClip = {
  startup: [airStart, { at: 0.5, root: R(-0.02, -0.26, 56), pose: P({ ...TUCK, ...HUNCH, ...NEAR_PAW_HANGS, upperArmL: w(-0.25, -0.92, -0.3), forearmL: w(0.4, 0.85, -0.3), handL: w(0.7, -0.6, 0) }) }],
  active: [
    { at: 0, e: 'out', root: R(0.06, -0.36, 72), pose: P({ ...TUCK, ...HUNCH, ...NEAR_PAW_HANGS, chest: [['x', 16], ['y', -14]], head: [['x', -18], ['y', 28]], upperArmL: w(0.84, -0.52, -0.16), forearmL: w(0.98, -0.18, 0.05), handL: w(0.98, 0.1, 0) }) },
    { at: 1, root: R(0.07, -0.36, 72), pose: P({ ...TUCK, ...HUNCH, ...NEAR_PAW_HANGS, chest: [['x', 18], ['y', -16]], head: [['x', -18], ['y', 30]], upperArmL: w(0.8, -0.58, -0.14), forearmL: w(0.96, -0.26, 0.06), handL: w(0.6, -0.8, 0) }) },
  ],
  fall: [fallen()],
  recovery: land(),
};

/** The far knee goes forward under the body. The back is a bow over it, and the near leg hangs. */
const LEAN_KNEE_POSE = P({
  hips: [['x', -8]], spine: [['x', 24]], chest: [['x', 22]], neck: [['x', -10]], head: [['x', -18], ['y', 10]],
  upperArmL: w(-0.35, -0.7, -0.62), forearmL: w(-0.55, -0.3, -0.78), upperArmR: w(-0.45, -0.7, 0.55), forearmR: w(-0.65, -0.3, 0.7),
  thighL: w(0.97, -0.2, -0.04), shinL: w(-0.8, -0.6, 0), footL: w(-0.5, -0.86, 0), thighR: w(-0.2, -0.97, 0.1), shinR: w(-0.55, -0.83, 0), footR: w(-0.3, -0.95, 0),
});
const LEAN_KNEE: MoveClip = {
  startup: [airStart, { at: 0.55, root: R(-0.05, -0.16, 64), pose: P({ ...HUNCH, upperArmL: w(0.7, -0.4, -0.6), forearmL: w(0.8, 0.5, 0), upperArmR: w(0.6, -0.4, 0.7), forearmR: w(0.8, 0.5, 0.1), thighL: w(-0.1, -0.99, -0.08), shinL: w(-0.85, -0.5, 0), footL: w(-0.6, -0.8, 0), thighR: w(0.4, -0.9, 0.12), shinR: w(-0.6, -0.8, 0), footR: w(0, -1, 0) }) }],
  active: [
    { at: 0, e: 'out', root: R(0.13, -0.24, 82), pose: LEAN_KNEE_POSE },
    { at: 1, root: R(0.17, -0.26, 84), pose: { ...LEAN_KNEE_POSE, spine: [['x', 28]], thighL: w(0.98, -0.12, -0.04) } },
  ],
  fall: [fallen()],
  recovery: land(),
};

/** The near claws pull down and to the front, as if they open a sack. */
const HUNGRY_SWIPE: MoveClip = {
  startup: [
    airStart,
    { at: 0.6, root: R(-0.04, -0.2, 46), pose: P({ ...TUCK, ...FAR_PAW_HANGS, spine: [['x', 4], ['y', -8]], chest: [['x', 0], ['y', -22]], head: [['x', 4], ['y', 62]], upperArmR: w(-0.4, 0.55, 0.72), forearmR: w(0.35, 0.92, 0), handR: w(0.8, 0.3, -0.4) }) },
  ],
  active: [
    { at: 0, e: 'in', root: R(0.08, -0.34, 80), pose: P({ ...TUCK, ...FAR_PAW_HANGS, spine: [['x', 20], ['y', 6]], chest: [['x', 12], ['y', 20]], neck: [['x', -8]], head: [['x', -12], ['y', -16]], upperArmR: w(0.94, -0.2, 0.24), forearmR: w(0.96, -0.28, 0), handR: w(0.75, -0.66, 0) }) },
    { at: 1, e: 'lin', root: R(0.12, -0.28, 92), pose: P({ ...TUCK, ...FAR_PAW_HANGS, spine: [['x', 32], ['y', 10]], chest: [['x', 18], ['y', 30]], neck: [['x', -16]], head: [['x', -18], ['y', -42]], upperArmR: w(0.8, -0.6, -0.05), forearmR: w(0.76, -0.62, -0.2), handR: w(0.3, -0.92, -0.25) }) },
  ],
  fall: [fallen()],
  recovery: land(),
};

/** One thin leg is out to the side of the body, and the rest of the body is a small knot that turns. The leg goes around with it. */
const SPIN_POSE = P({
  hips: [['z', -14]], spine: [['x', 20]], chest: [['x', 18]], neck: [['x', -4]], head: [['x', -4], ['y', -30]],
  upperArmL: d(0.3, -0.7, 0.65), forearmL: d(-0.75, 0.1, 0.65), upperArmR: d(-0.3, -0.7, 0.65), forearmR: d(0.75, 0.1, 0.65),
  thighR: d(-0.9, -0.42, 0.1), shinR: d(-0.9, -0.42, 0.1), footR: d(-0.6, 0.1, 0.77), thighL: d(0.1, -0.3, 0.95), shinL: d(-0.1, -0.85, -0.5), footL: d(0, -0.95, 0.3),
});
/** The near side of the body faces the target at the yaw 180. The turn goes on through the fall, up to one full turn. */
const GAUNT_SPIN: MoveClip = {
  startup: [
    airStart,
    { at: 0.45, root: R(-0.02, -0.18, 40), pose: P({ ...SPIN_POSE, hips: [], thighR: d(-0.3, -0.6, 0.74), shinR: d(-0.2, -0.7, -0.68), footR: d(0, -0.95, 0.3), head: [['y', 40]] }) },
  ],
  active: [
    { at: 0, e: 'lin', root: R(0.06, -0.28, 150), pose: SPIN_POSE },
    { at: 1, e: 'lin', root: R(0.08, -0.28, 214), pose: { ...SPIN_POSE, hips: [['z', -10]] } },
  ],
  fall: [
    { at: 0.45, e: 'lin', root: R(0.05, -0.2, 320), pose: { ...SPIN_POSE, hips: [], thighR: d(-0.6, -0.7, 0.35), shinR: d(-0.35, -0.85, -0.4), footR: d(-0.2, -0.9, 0.4), head: [['y', 10]] } },
    fallen(1),
  ],
  recovery: land(1),
};

/** Both paws fall from over the head, side by side with the claws open. The head goes down behind them. */
const FAMINE_DROP: MoveClip = {
  startup: [
    airStart,
    {
      at: 0.64, root: R(-0.06, -0.1, 78), pose: P({
        hips: [['x', -10]], spine: [['x', -12]], chest: [['x', -16]], neck: [['x', 8]], head: [['x', 14], ['y', 6]], upperArmL: w(-0.35, 0.88, -0.35), forearmL: w(0.2, 0.97, -0.15), handL: w(0.85, 0.5, 0), upperArmR: w(-0.35, 0.88, 0.35), forearmR: w(0.2, 0.97, 0.15), handR: w(0.85, 0.5, 0),
        thighL: w(0.15, -0.98, -0.1), shinL: w(-0.95, -0.3, 0), footL: w(-0.7, -0.7, 0), thighR: w(-0.1, -0.99, 0.1), shinR: w(-0.98, -0.2, 0), footR: w(-0.8, -0.6, 0),
      }),
    },
  ],
  active: [
    {
      at: 0, e: 'in', root: R(0.08, -0.4, 86), pose: P({
        ...TUCK, spine: [['x', 20]], chest: [['x', 14]], neck: [['x', -10]], head: [['x', -12], ['y', 2]], upperArmL: w(0.94, 0, -0.3), forearmL: w(0.96, -0.16, -0.12), handL: w(0.8, -0.6, 0), upperArmR: w(0.94, 0, 0.3), forearmR: w(0.96, -0.16, 0.12), handR: w(0.8, -0.6, 0),
      }),
    },
    {
      at: 1, e: 'lin', root: R(0.12, -0.2, 88), pose: P({
        hips: [['x', 30]], spine: [['x', 30]], chest: [['x', 18]], neck: [['x', -14]], head: [['x', -12], ['y', 2]], upperArmL: w(0.55, -0.8, -0.25), forearmL: w(0.42, -0.88, -0.2), handL: w(-0.2, -0.95, -0.2), upperArmR: w(0.55, -0.8, 0.25), forearmR: w(0.42, -0.88, 0.2), handR: w(-0.2, -0.95, 0.2),
        thighL: w(0.35, -0.93, -0.12), shinL: w(-0.95, -0.3, 0), footL: w(-0.7, -0.7, 0), thighR: w(0.1, -0.98, 0.12), shinR: w(-0.98, -0.2, 0), footR: w(-0.8, -0.6, 0),
      }),
    },
  ],
  fall: [fallen()],
  recovery: land(),
};

/** Both feet go down side by side with flat soles. The body folds over them, with the elbows high behind the back. */
const STAMP_POSE = P({
  hips: [['x', 4]], spine: [['x', 26]], chest: [['x', 20]], neck: [['x', 2]], head: [['x', 6], ['y', 4]],
  upperArmL: w(-0.6, 0.45, -0.65), forearmL: w(-0.3, -0.75, -0.58), upperArmR: w(-0.65, 0.45, 0.6), forearmR: w(-0.35, -0.75, 0.55),
  thighL: w(0.5, -0.86, -0.12), shinL: w(0.12, -0.99, -0.02), footL: w(0.99, -0.1, 0), thighR: w(0.46, -0.88, 0.12), shinR: w(0.08, -1, 0.02), footR: w(0.99, -0.1, 0),
});
const WINTER_STAMP: MoveClip = {
  startup: [
    airStart,
    {
      at: 0.66, root: R(0.04, 0.02, 80), pose: P({
        ...STAMP_POSE, spine: [['x', 34]], chest: [['x', 24]], upperArmL: w(0.65, -0.55, -0.52), forearmL: w(0.4, -0.85, 0.3), upperArmR: w(0.6, -0.55, 0.58), forearmR: w(0.4, -0.85, -0.2),
        thighL: w(0.9, 0.42, -0.1), shinL: w(-0.25, -0.97, 0), footL: w(0.95, -0.3, 0), thighR: w(0.88, 0.46, 0.1), shinR: w(-0.25, -0.97, 0), footR: w(0.95, -0.3, 0),
      }),
    },
  ],
  active: [
    { at: 0, e: 'in', root: R(0.2, -0.02, 86), pose: STAMP_POSE },
    { at: 1, root: R(0.22, -0.08, 86), pose: { ...STAMP_POSE, spine: [['x', 32]], thighL: w(0.62, -0.78, -0.12), shinL: w(-0.06, -1, 0), thighR: w(0.58, -0.8, 0.12), shinR: w(-0.1, -0.99, 0) } },
  ],
  fall: [fallen()],
  recovery: land(),
};

// --- command normals --------------------------------------------------------------------------------------------

/** The back is a high bow with the far paw at the knee. Then the body opens, and the claws go up past the head. The near arm stays down behind. */
const HACKLE_RAISE: MoveClip = {
  startup: [
    stance(0),
    {
      at: 0.62, root: R(-0.02, 0, 96), pose: P({
        ...PROWL, hips: [['x', 14]], spine: [['x', 40]], chest: [['x', 26], ['y', 14]], neck: [['x', 4]], head: [['x', -18], ['y', -14]], upperArmL: w(0.3, -0.9, -0.3), forearmL: w(0.55, -0.8, 0.2), handL: w(0.9, 0.2, 0.3), upperArmR: w(-0.55, -0.4, 0.72), forearmR: w(-0.6, -0.75, 0.25),
      }),
    },
  ],
  active: [
    {
      at: 0, e: 'in', root: R(0.14, 0, 70), pose: P({
        ...STRIDE, spine: [['x', 14]], chest: [['x', 8], ['y', -14]], neck: [['x', -8]], head: [['x', -18], ['y', 32]], upperArmL: w(0.9, -0.32, -0.25), forearmL: w(0.85, 0.5, 0), handL: w(0.65, 0.75, 0), upperArmR: w(-0.7, -0.5, 0.5), forearmR: w(-0.7, -0.68, 0.2),
      }),
    },
    {
      at: 1, e: 'out', root: R(0.16, 0.02, 46), pose: P({
        ...STRIDE, thighL: w(0.5, -0.86, -0.08), shinL: w(-0.04, -1, 0), hips: [['x', -4]], spine: [['x', -8]], chest: [['x', -14], ['y', -18]], neck: [['x', -6]], head: [['x', -20], ['y', 50]], upperArmL: w(0.42, 0.9, -0.1), forearmL: w(0.22, 0.97, 0.05), handL: w(-0.3, 0.95, 0), upperArmR: w(-0.6, -0.72, 0.35), forearmR: w(-0.75, -0.62, 0.2),
      }),
    },
  ],
  recovery: [
    // The shoulders stay up at the ears for a moment.
    {
      at: 0.3, root: R(0.13, 0, 50), pose: P({
        ...SLINK, spine: [['x', 2]], chest: [['x', -4], ['y', -12]], neck: [['x', 10]], head: [['x', -14], ['y', 46]], upperArmL: w(0.35, 0.72, -0.6), forearmL: w(0.65, 0.7, 0.3), handL: w(0.7, -0.6, 0.4), upperArmR: w(-0.4, 0.1, 0.9), forearmR: w(-0.1, -0.95, 0.3),
      }),
    },
    { at: 0.66, root: R(0.05, 0, 56), pose: P({ ...SLINK, ...PAWS_HANG, spine: [['x', 22]], chest: [['x', 14]], neck: [['x', -8]], head: [['x', -12], ['y', 28]] }) },
    stance(1),
  ],
};

/** The belly is over the front thigh. The near claws go across the floor from the camera side to the far side. */
const HOCK_BODY: Partial<Pose> = {
  hips: [['x', 34]], spine: [['x', 26]], chest: [['x', 12]], neck: [['x', -30]], head: [['x', -28]],
  thighL: w(0.94, -0.18, -0.28), shinL: w(-0.42, -0.9, 0), footL: w(1, -0.28, 0), thighR: w(-0.72, -0.62, 0.3), shinR: w(-0.96, -0.26, 0.05), footR: w(0, -0.99, 0.1),
};
const HOCK_CUT: MoveClip = {
  startup: [
    stance(0),
    { at: 0.6, root: R(-0.08, 0, 48), pose: P({ ...PROWL, spine: [['x', 34], ['y', -8]], chest: [['x', 14], ['y', -22]], neck: [['x', -18]], head: [['x', -18], ['y', 60]], upperArmL: w(0.6, -0.75, -0.2), forearmL: w(0.8, -0.5, 0.3), upperArmR: w(-0.55, -0.1, 0.83), forearmR: w(-0.3, -0.25, 0.92), handR: w(0.3, -0.6, 0.75) }) },
  ],
  active: [
    { at: 0, e: 'in', root: R(0.06, 0, 82), pose: P({ ...HOCK_BODY, chest: [['x', 12], ['y', 14]], head: [['x', -28], ['y', -8]], upperArmL: w(-0.35, -0.55, -0.75), forearmL: w(-0.2, -0.9, -0.4), upperArmR: w(0.72, -0.64, 0.34), forearmR: w(0.78, -0.58, 0.24), handR: w(0.95, -0.2, -0.25) }) },
    { at: 1, e: 'lin', root: R(0.12, 0, 104), pose: P({ ...HOCK_BODY, chest: [['x', 12], ['y', 30]], head: [['x', -28], ['y', -46]], upperArmL: w(-0.5, -0.35, -0.8), forearmL: w(-0.4, -0.8, -0.45), upperArmR: w(0.76, -0.62, -0.1), forearmR: w(0.68, -0.56, -0.48), handR: w(0.4, -0.2, -0.9) }) },
  ],
  recovery: [
    { at: 0.25, e: 'out', root: R(0.12, 0, 108), pose: P({ ...HOCK_BODY, chest: [['x', 12], ['y', 32]], head: [['x', -28], ['y', -52]], upperArmL: w(-0.3, -0.6, -0.74), forearmL: w(0, -0.9, -0.43), upperArmR: w(0.4, -0.55, -0.73), forearmR: w(-0.1, -0.35, -0.93), handR: w(-0.4, -0.2, -0.9) }) },
    { at: 0.64, root: R(0.05, 0, 72), pose: P({ ...PROWL, ...PAWS_HANG, spine: [['x', 30]], chest: [['x', 14]], neck: [['x', -14]], head: [['x', -18], ['y', 14]] }) },
    stance(1),
  ],
};

// --- specials ---------------------------------------------------------------------------------------------------

/** The body is one long line from the rear paws to the muzzle, off the floor. The front paws reach past the jaws. */
const LEAP: Partial<Pose> = {
  thighL: w(-0.3, -0.92, -0.15), shinL: w(-0.9, -0.42, 0), footL: w(-0.85, -0.5, 0), thighR: w(-0.6, -0.78, 0.15), shinR: w(-0.95, -0.3, 0), footR: w(-0.9, -0.4, 0),
};
const HUNGER_BITE: FreeKey = {
  root: R(0.04, 0.2, 88), pose: P({
    ...LEAP, hips: [['x', 38]], spine: [['x', 14]], chest: [['x', 6]], neck: [['x', 4]], head: [['x', -30], ['y', 2]],
    upperArmL: w(0.88, -0.3, -0.36), forearmL: w(0.92, 0.12, 0.32), handL: w(0.75, -0.6, 0.2), upperArmR: w(0.88, -0.3, 0.36), forearmR: w(0.92, 0.12, -0.32), handR: w(0.75, -0.6, -0.2),
  }),
};
const HUNGER_LUNGE: MoveClip = {
  startup: [
    stance(0),
    {
      at: 0.5, root: R(-0.14, 0, 70), pose: P({
        ...PROWL, hips: [['x', 14]], spine: [['x', 34]], chest: [['x', 18]], neck: [['x', -24]], head: [['x', -24], ['y', 14]], upperArmL: w(0.35, -0.9, -0.25), forearmL: w(0.2, -0.95, 0), upperArmR: w(0.1, -0.95, 0.28), forearmR: w(0, -0.98, 0.1),
      }),
    },
  ],
  active: [{ at: 0, e: 'in', ...HUNGER_BITE }, { at: 1, ...HUNGER_BITE, root: R(0.07, 0.2, 88) }],
  // The head goes back and up, and the arms open for the next bite.
  between: [
    {
      at: 0.5, root: R(0, 0.24, 84), pose: P({
        ...LEAP, hips: [['x', 26]], spine: [['x', 4]], chest: [['x', -4]], neck: [['x', -16]], head: [['x', -26], ['y', 6]], upperArmL: w(0.65, 0.1, -0.75), forearmL: w(0.85, 0.35, -0.3), upperArmR: w(0.6, 0.1, 0.78), forearmR: w(0.85, 0.35, 0.35),
      }),
    },
  ],
  // The last bite pulls down, because the target falls.
  last: [
    { at: 0, e: 'in', ...HUNGER_BITE },
    {
      at: 1, e: 'out', root: R(0.08, 0.05, 90), pose: P({
        ...STRIDE, hips: [['x', 24]], spine: [['x', 28]], chest: [['x', 14]], neck: [['x', 0]], head: [['x', -14], ['y', 0]], upperArmL: w(0.78, -0.55, -0.3), forearmL: w(0.8, -0.45, 0.35), upperArmR: w(0.78, -0.55, 0.3), forearmR: w(0.8, -0.45, -0.35),
      }),
    },
  ],
  recovery: [
    { at: 0.25, e: 'out', root: R(0.1, 0, 84), pose: P({ ...PROWL, hips: [['x', 12]], spine: [['x', 36]], chest: [['x', 18]], neck: [['x', -14]], head: [['x', -16], ['y', 4]], upperArmL: w(0.5, -0.82, -0.25), forearmL: w(0.35, -0.92, 0), upperArmR: w(0.35, -0.88, 0.3), forearmR: w(0.2, -0.97, 0.1) }) },
    { at: 0.65, root: R(0.03, 0, 64), pose: P({ ...SLINK, ...PAWS_HANG, spine: [['x', 24]], chest: [['x', 14]], neck: [['x', -10]], head: [['x', -14], ['y', 20]] }) },
    stance(1),
  ],
};

/** The far leg folds, and the far paw is near the floor behind it. The near leg is level at the height of the knees and goes around with the hips. */
const PICKER_BODY: Partial<Pose> = {
  hips: [['z', -34]], spine: [['z', -22], ['x', 10]], chest: [['z', -10], ['x', 10]], neck: [['z', 14]],
  upperArmL: w(-0.55, -0.83, 0.1), forearmL: w(-0.35, -0.93, 0), handL: w(-0.8, -0.6, 0), upperArmR: d(-0.35, -0.6, 0.7), forearmR: d(0.6, -0.1, 0.8),
  thighL: w(0.5, -0.6, -0.62), shinL: w(-0.62, -0.72, 0.3), footL: w(-0.3, -0.28, -0.9),
};
const BONE_PICKER: MoveClip = {
  startup: [
    stance(0),
    { at: 0.42, root: R(-0.04, 0, 74), pose: P({ ...PROWL, ...PAWS_HANG, spine: [['x', 34], ['y', 10]], chest: [['x', 14], ['y', 16]], neck: [['x', -14]], head: [['x', -14], ['y', -8]] }) },
    { at: 0.74, e: 'in', root: R(0, 0, 122), pose: P({ ...PICKER_BODY, hips: [['z', -14]], spine: [['z', -10], ['x', 20]], head: [['y', -38]], thighR: w(0.3, -0.45, 0.84), shinR: w(-0.55, -0.6, 0.58), footR: w(0, -0.8, 0.6) }) },
  ],
  active: [
    { at: 0, e: 'lin', root: R(0.16, 0, 164), pose: P({ ...PICKER_BODY, head: [['y', -70]], thighR: w(0.97, -0.02, 0.2), shinR: w(0.98, 0, 0.12), footR: w(0.92, 0.1, -0.35) }) },
    { at: 1, e: 'lin', root: R(0.2, 0, 196), pose: P({ ...PICKER_BODY, head: [['y', -84]], thighR: w(0.96, 0, -0.26), shinR: w(0.93, 0.02, -0.36), footR: w(0.6, 0.15, -0.78) }) },
  ],
  recovery: [
    // The turn goes on. The leg folds and takes what it hit to the body.
    { at: 0.26, e: 'out', root: R(0.14, 0, 268), pose: P({ ...HUNCH, spine: [['x', 34]], head: [['y', 10]], upperArmL: d(0.4, -0.75, 0.5), forearmL: d(-0.5, -0.1, 0.85), upperArmR: d(-0.4, -0.75, 0.5), forearmR: d(0.5, -0.1, 0.85), thighL: d(0.18, -0.55, 0.8), shinL: d(0, -0.75, -0.65), footL: d(0, -0.28, 1), thighR: d(-0.35, -0.2, 0.9), shinR: d(-0.1, -0.8, -0.6), footR: d(0, -0.6, 0.8) }) },
    { at: 0.62, root: R(0.05, 0, 392), pose: P({ ...PROWL, ...PAWS_HANG, spine: [['x', 28]], chest: [['x', 14]], neck: [['x', -10]], head: [['x', -14], ['y', 34]] }) },
    stance(1, 1),
  ],
};

/** The near claw is the highest point, and the body hangs from it in one line. The other paw is a fist at the belly. */
const FANG_POSE = P({
  hips: [['x', -6]], spine: [['x', -4]], chest: [['x', -8], ['y', 20], ['z', 10]], neck: [['x', -6]], head: [['x', -26], ['y', -14]],
  upperArmR: w(0.32, 0.94, 0.05), forearmR: w(0.36, 0.93, 0), handR: w(0.75, 0.66, 0), ...FAR_PAW_HANGS,
  thighL: w(0.8, -0.58, -0.1), shinL: w(-0.62, -0.78, 0), footL: w(0.2, -0.98, 0), thighR: w(-0.08, -0.99, 0.06), shinR: w(-0.22, -0.97, 0), footR: w(-0.1, -0.99, 0),
});
const WHETTED_FANG: MoveClip = {
  startup: [
    stance(0),
    {
      at: 0.6, root: R(0, 0, 62), pose: P({
        ...PROWL, spine: [['x', 30], ['y', -8]], chest: [['x', 16], ['y', -14]], neck: [['x', -18]], head: [['x', -26], ['y', 44]], ...FAR_PAW_HANGS, upperArmR: w(-0.35, -0.88, 0.3), forearmR: w(0.35, -0.92, 0.15), handR: w(0.85, -0.5, 0),
      }),
    },
  ],
  active: [
    {
      at: 0, e: 'in', root: R(0.06, -0.14, 80), pose: { ...FANG_POSE, spine: [['x', 10]], chest: [['x', 4], ['y', 16]], head: [['x', -26], ['y', -6]], upperArmR: w(0.86, 0.46, 0.2), forearmR: w(0.7, 0.71, 0), handR: w(0.75, 0.66, 0) },
    },
    { at: 0.35, e: 'out', root: R(0.06, -0.14, 88), pose: FANG_POSE },
    { at: 1, root: R(0.05, -0.16, 90), pose: { ...FANG_POSE, handR: w(0.4, 0.92, 0), thighL: w(0.55, -0.83, -0.1), shinL: w(-0.75, -0.66, 0) } },
  ],
  // The fur stands up: the shoulders and the elbows go high, and the claws are open.
  fall: [
    {
      at: 0.5, root: R(0, -0.1, 74), pose: P({
        ...TUCK, spine: [['x', 16]], chest: [['x', 12]], neck: [['x', 4]], head: [['x', -10], ['y', 14]], upperArmL: w(0.15, 0.45, -0.88), forearmL: w(0.7, 0.4, -0.55), upperArmR: w(0, 0.5, 0.86), forearmR: w(0.65, 0.45, 0.6),
      }),
    },
    fallen(),
  ],
  recovery: land(),
};

/** The jaws are at the near side of the neck of the target, and the two paws hold its arms. */
const SHEEP_GRIP: FreeKey = {
  root: R(0, 0, 86), pose: P({
    ...STRIDE, hips: [['x', 4]], spine: [['x', 14]], chest: [['x', 8]], neck: [['x', 8]], head: [['x', -18], ['y', 4]],
    upperArmL: w(0.5, -0.62, -0.6), forearmL: w(0.86, 0.2, 0.46), upperArmR: w(0.5, -0.62, 0.6), forearmR: w(0.86, 0.2, -0.46),
  }),
};
/** The bite in the lunge, one long step before the hold. */
const SHEEP_BITE: FreeKey = {
  root: R(0.05, 0, 86), pose: P({
    ...STRIDE, hips: [['x', 10]], spine: [['x', 18]], chest: [['x', 8]], neck: [['x', 8]], head: [['x', -22], ['y', 4]],
    upperArmL: w(0.7, -0.45, -0.55), forearmL: w(0.92, 0.15, 0.36), upperArmR: w(0.7, -0.45, 0.55), forearmR: w(0.92, 0.15, -0.36),
  }),
};
const SHEEP_HOLD: HoldClip = {
  grip: [{ at: 0, ...SHEEP_BITE }, { at: 0.8, ...SHEEP_GRIP }],
  // It drinks: the head goes back a little, and then the teeth go in deeper.
  hits: [{
    back: {
      root: R(-0.04, 0, 84), pose: P({
        ...SHEEP_GRIP.pose, hips: [['x', 0]], spine: [['x', 10]], chest: [['x', 4]], neck: [['x', 4]], head: [['x', -8], ['y', 6]],
      }),
    },
    strike: {
      e: 'in', root: R(0.03, 0, 87), pose: P({
        ...SHEEP_GRIP.pose, hips: [['x', 6]], spine: [['x', 16]], chest: [['x', 12]], neck: [['x', 14]], head: [['x', -28], ['y', 2]],
        upperArmL: w(0.3, -0.68, -0.67), forearmL: w(0.84, 0.35, 0.42), upperArmR: w(0.3, -0.68, 0.67), forearmR: w(0.84, 0.35, -0.42),
      }),
    },
  }],
  end: [
    { at: 0.5, root: R(0.02, 0, 76), pose: P({ ...SLINK, spine: [['x', 14]], chest: [['x', 8], ['y', 8]], neck: [['x', 4]], head: [['x', -8], ['y', 6]], upperArmL: w(0.62, -0.6, -0.5), forearmL: w(0.92, 0.15, 0.35), upperArmR: w(0.6, -0.6, 0.52), forearmR: w(0.92, 0.15, -0.35) }) },
    // The paws push the empty target away.
    { at: 1, e: 'in', root: R(0.12, 0, 86), pose: P({ ...STRIDE, spine: [['x', 18]], chest: [['x', 8]], neck: [['x', -10]], head: [['x', -12], ['y', 4]], upperArmL: w(0.93, 0, -0.3), forearmL: w(0.97, 0.15, 0.05), handL: w(0.5, 0.86, 0), upperArmR: w(0.93, 0, 0.3), forearmR: w(0.97, 0.15, -0.05), handR: w(0.5, 0.86, 0) }) },
  ],
  // The body stands up full and straight, with the stolen thing in one paw at the chest.
  after: [
    { at: 0.4, e: 'out', root: R(0.02, 0, 60), pose: P({ ...SLINK, spine: [['x', -2]], chest: [['x', -6]], neck: [['x', -4]], head: [['x', -14], ['y', 26]], ...FAR_PAW_HANGS, upperArmR: d(-0.45, -0.85, 0.3), forearmR: d(0.45, 0.65, 0.6), handR: d(0.6, 0.75, -0.2) }) },
    stance(1),
  ],
};
const SHEEPSKIN: MoveClip = {
  // A meek walk: the head is down, the shoulders are small, and the paws are together under the chin. Then the teeth come.
  startup: [
    stance(0),
    {
      at: 0.4, root: R(-0.06, 0, 68), pose: P({
        thighL: w(0.3, -0.95, -0.04), shinL: w(-0.2, -0.98, 0), footL: w(1, -0.28, 0), thighR: w(-0.05, -0.99, 0.08), shinR: w(-0.35, -0.94, 0), footR: w(0.85, -0.5, 0.1),
        spine: [['x', 14]], chest: [['x', 16]], neck: [['x', 14]], head: [['x', 16], ['y', 16]], upperArmL: d(0.15, -0.92, 0.35), forearmL: d(-0.35, 0.8, 0.48), handL: d(-0.2, -0.5, 0.85), upperArmR: d(-0.15, -0.92, 0.35), forearmR: d(0.35, 0.8, 0.48), handR: d(0.2, -0.5, 0.85),
      }),
    },
    { at: 0.74, root: R(0, 0, 78), pose: P({ ...PROWL, spine: [['x', 28]], chest: [['x', 12]], neck: [['x', -14]], head: [['x', -18], ['y', 8]], upperArmL: w(0.35, -0.5, -0.8), forearmL: w(0.85, 0.2, -0.45), upperArmR: w(0.25, -0.5, 0.83), forearmR: w(0.85, 0.2, 0.45) }) },
  ],
  active: [{ at: 0, e: 'in', ...SHEEP_BITE }, { at: 1, ...SHEEP_BITE, root: R(0.16, 0, 88) }],
  hold: SHEEP_HOLD,
  // A miss: the jaws close on nothing, and the front paws go to the floor.
  recovery: [
    { at: 0.28, e: 'out', root: R(0.14, 0, 86), pose: P({ ...PROWL, hips: [['x', 22]], spine: [['x', 34]], chest: [['x', 14]], neck: [['x', -10]], head: [['x', -8], ['y', 4]], upperArmL: w(0.6, -0.76, -0.24), forearmL: w(0.45, -0.88, 0.1), upperArmR: w(0.55, -0.78, 0.28), forearmR: w(0.4, -0.9, -0.1) }) },
    stance(1),
  ],
};

// --- throw and hyper --------------------------------------------------------------------------------------------

/** The jaws have the collar, and both paws are low at the ribs of the target. */
const RAG_GRIP: FreeKey = {
  root: R(-0.02, 0, 84), pose: P({
    ...SLINK, hips: [['x', 6]], spine: [['x', 16]], chest: [['x', 8]], neck: [['x', 10]], head: [['x', -22], ['y', 6]],
    upperArmL: w(0.35, -0.8, -0.48), forearmL: w(0.92, 0, 0.4), upperArmR: w(0.35, -0.8, 0.48), forearmR: w(0.92, 0, -0.4),
  }),
};
/** One shake. The shoulders and the head go to one side, and the hips go to the other side. `side` is 1 for the far side. */
const shake = (side: 1 | -1): HoldClip['hits'][number] => ({
  back: {
    root: R(-0.03, 0, 86), pose: P({
      ...RAG_GRIP.pose, hips: [['x', 2]], spine: [['x', 10]], chest: [['x', 4], ['y', -8 * side]], neck: [['x', 4]], head: [['x', -12], ['y', 0]],
    }),
  },
  strike: {
    e: 'in', root: R(0, 0, 86 - 14 * side), pose: P({
      ...RAG_GRIP.pose, ...STRIDE, hips: [['x', 4]], spine: [['x', 12], ['y', 14 * side]], chest: [['x', 8], ['y', 16 * side], ['z', 8 * side]], neck: [['x', 10]], head: [['x', -20], ['y', 6 * side], ['z', 24 * side]],
    }),
  },
});
const RAG_SHAKE: MoveClip = {
  startup: [
    stance(0),
    { at: 0.5, root: R(-0.05, 0, 72), pose: P({ ...SLINK, spine: [['x', 12]], chest: [['x', 6]], neck: [['x', -16]], head: [['x', -20], ['y', 12]], upperArmL: w(0.45, -0.45, -0.77), forearmL: w(0.9, 0.25, -0.3), upperArmR: w(0.35, -0.45, 0.82), forearmR: w(0.9, 0.25, 0.35) }) },
  ],
  active: [{ at: 0, e: 'in', ...RAG_GRIP }],
  hold: {
    grip: [{ at: 0, ...RAG_GRIP }],
    hits: [shake(1), shake(-1)],
    // The head goes up and opens the jaws, and the target drops away.
    end: [
      { at: 0.4, root: R(0, 0, 80), pose: P({ ...RAG_GRIP.pose, thighL: w(0.8, -0.58, -0.12), shinL: w(-0.35, -0.94, 0), spine: [['x', 20]], chest: [['x', 8]], neck: [['x', 4]], head: [['x', -12], ['y', 8]] }) },
      { at: 1, e: 'in', root: R(0.14, 0, 86), pose: P({ ...STRIDE, hips: [['x', -4]], spine: [['x', 4]], chest: [['x', -4]], neck: [['x', -10]], head: [['x', -26], ['y', 4]], upperArmL: w(0.88, 0.05, -0.42), forearmL: w(0.9, 0.4, 0.05), upperArmR: w(0.88, 0.05, 0.42), forearmR: w(0.9, 0.4, -0.05) }) },
    ],
    after: [
      { at: 0.4, e: 'out', root: R(0.06, 0, 72), pose: P({ ...SLINK, ...PAWS_HANG, spine: [['x', 18]], chest: [['x', 14]], neck: [['x', -4]], head: [['x', -6], ['y', 14]] }) },
      stance(1),
    ],
  },
  recovery: [
    { at: 0.28, e: 'out', root: R(0.14, 0, 84), pose: P({ ...STRIDE, spine: [['x', 30]], chest: [['x', 16]], neck: [['x', 4]], head: [['x', 0], ['y', 4]], upperArmL: w(0.65, -0.65, -0.2), forearmL: w(0.5, -0.1, 0.86), upperArmR: w(0.65, -0.65, 0.2), forearmR: w(0.5, 0, -0.86) }) },
    { at: 0.66, root: R(0.05, 0, 66), pose: P({ ...SLINK, ...PAWS_HANG, spine: [['x', 20]], chest: [['x', 12]], neck: [['x', -8]], head: [['x', -10], ['y', 20]] }) },
    stance(1),
  ],
};

/** The run of the hyper. `RUN_FAR` has the far leg in front, and `RUN_NEAR` the near leg. */
const RUN_FAR: Partial<Pose> = {
  thighL: w(0.9, -0.42, -0.08), shinL: w(0.05, -1, 0), footL: w(1, 0.1, 0), thighR: w(-0.66, -0.74, 0.1), shinR: w(-0.95, -0.3, 0), footR: w(-0.3, -0.95, 0),
};
const RUN_NEAR: Partial<Pose> = {
  thighR: w(0.9, -0.42, 0.08), shinR: w(0.05, -1, 0), footR: w(1, 0.1, 0), thighL: w(-0.66, -0.74, -0.1), shinL: w(-0.95, -0.3, 0), footL: w(-0.3, -0.95, 0),
};
const ARMS_BACK: Partial<Pose> = {
  upperArmL: w(-0.6, -0.5, -0.62), forearmL: w(-0.7, -0.55, -0.45), upperArmR: w(-0.6, -0.5, 0.62), forearmR: w(-0.7, -0.55, 0.45),
};
/** One step of the low run, with the jaws in front of the body. */
const runStep = (at: number, yaw: number, legs: Partial<Pose>): PartKey => ({
  at, root: R(0.04, 0.03, yaw), pose: P({ ...legs, ...ARMS_BACK, hips: [['x', 24]], spine: [['x', 22]], chest: [['x', 8]], neck: [['x', 10]], head: [['x', -36], ['y', 4]] }),
});
/** The two paws hold the arms of the target through all the bites. */
const MEAL_GRIP: Partial<Pose> = {
  ...STRIDE, upperArmL: w(0.5, -0.62, -0.6), forearmL: w(0.86, 0.2, 0.46), upperArmR: w(0.5, -0.62, 0.6), forearmR: w(0.86, 0.2, -0.46),
};
/** One bite of the hold. The head goes back between two bites. */
const gnaw = (yaw: number, bite: Partial<Pose>): HoldClip['hits'][number] => ({
  back: { root: R(-0.03, 0, 84), pose: P({ ...MEAL_GRIP, hips: [['x', 0]], spine: [['x', 8]], chest: [['x', 2]], neck: [['x', 0]], head: [['x', -10], ['y', 6]] }) },
  strike: { e: 'in', root: R(0.03, 0, yaw), pose: P({ ...MEAL_GRIP, ...bite }) },
});
const LEAN_SEASON: MoveClip = {
  // The first key holds in the freeze: the belly is thin, the arms hold it, and only the head looks up.
  startup: [
    {
      at: 0, root: R(-0.12, 0, 58), pose: P({
        ...PROWL, hips: [['x', 10]], spine: [['x', 34]], chest: [['x', 28]], neck: [['x', -26]], head: [['x', -30], ['y', 28]], upperArmL: d(0.45, -0.8, 0.4), forearmL: d(-0.85, -0.35, 0.4), upperArmR: d(-0.45, -0.8, 0.4), forearmR: d(0.85, -0.2, 0.5),
      }),
    },
    { at: 0.6, root: R(-0.08, 0, 78), pose: P({ ...PROWL, ...ARMS_BACK, hips: [['x', 24]], spine: [['x', 28]], chest: [['x', 12]], neck: [['x', -26]], head: [['x', -28], ['y', 8]] }) },
  ],
  // A low run with the jaws first. At its end, or at a guard, the jaws close on nothing and both feet brake.
  active: [
    runStep(0, 84, RUN_FAR),
    runStep(0.28, 90, RUN_NEAR),
    runStep(0.56, 84, RUN_FAR),
    runStep(0.8, 90, RUN_NEAR),
    {
      at: 1, e: 'out', root: R(0.02, 0, 76), pose: P({
        hips: [['x', -16]], spine: [['x', 24]], chest: [['x', 18]], neck: [['x', 4]], head: [['x', -14], ['y', 6]],
        upperArmL: w(0.6, -0.6, -0.5), forearmL: w(0.92, 0.2, 0), handL: w(0.6, 0.75, 0), upperArmR: w(0.5, -0.65, 0.55), forearmR: w(0.92, 0.15, 0), handR: w(0.6, 0.75, 0),
        thighL: w(0.8, -0.6, -0.12), shinL: w(0.45, -0.89, 0), footL: w(0.9, 0.4, 0), thighR: w(0.2, -0.95, 0.2), shinR: w(-0.6, -0.8, 0), footR: w(0.7, -0.68, 0.2),
      }),
    },
  ],
  hold: {
    grip: [{ at: 0, ...SHEEP_BITE }],
    // Each bite comes to another place: the far side of the neck, the ribs, the near side of the neck, and the shoulder from above.
    hits: [
      gnaw(94, { hips: [['x', 6]], spine: [['x', 16]], chest: [['x', 12], ['y', 14]], neck: [['x', 14]], head: [['x', -28], ['y', 2], ['z', 22]] }),
      gnaw(86, { ...PROWL, hips: [['x', 14]], spine: [['x', 24]], chest: [['x', 14]], neck: [['x', 10]], head: [['x', -28], ['y', 2], ['z', -10]] }),
      gnaw(78, { hips: [['x', 6]], spine: [['x', 16]], chest: [['x', 12], ['y', -16]], neck: [['x', 14]], head: [['x', -28], ['y', 6], ['z', -22]] }),
      gnaw(88, { hips: [['x', 2]], spine: [['x', 10]], chest: [['x', 18]], neck: [['x', 24]], head: [['x', -10], ['y', 2]] }),
    ],
    // The last bite comes from under the target, and the jaws throw it up and away.
    end: [
      {
        at: 0.4, e: 'in', root: R(0.14, 0, 86), pose: P({
          ...STRIDE, hips: [['x', 26]], spine: [['x', 28]], chest: [['x', 12]], neck: [['x', 6]], head: [['x', -34], ['y', 2]], upperArmL: w(0.85, -0.45, -0.3), forearmL: w(0.9, 0.2, 0.3), upperArmR: w(0.85, -0.45, 0.3), forearmR: w(0.9, 0.2, -0.3),
        }),
      },
      {
        at: 1, e: 'out', root: R(0.22, 0.02, 86), pose: P({
          ...STRIDE, thighL: w(0.55, -0.83, -0.08), shinL: w(-0.02, -1, 0), hips: [['x', -8]], spine: [['x', -6]], chest: [['x', -10]], neck: [['x', -14]], head: [['x', -30], ['y', 2]], upperArmL: w(0.75, 0.55, -0.35), forearmL: w(0.6, 0.78, 0.1), upperArmR: w(0.75, 0.55, 0.35), forearmR: w(0.6, 0.78, -0.1),
        }),
      },
    ],
    after: [
      // It stands full and tall for a moment. Then it is hungry again, and the back goes round.
      { at: 0.3, root: R(0.14, 0, 74), pose: P({ ...SLINK, spine: [['x', -6]], chest: [['x', -10]], neck: [['x', -8]], head: [['x', -22], ['y', 14]], upperArmL: w(0.1, -0.85, -0.5), forearmL: w(0.35, -0.9, -0.2), upperArmR: w(-0.15, -0.85, 0.5), forearmR: w(0.15, -0.95, 0.25) }) },
      { at: 0.64, root: R(0.05, 0, 62), pose: P({ ...PROWL, ...PAWS_HANG, spine: [['x', 32]], chest: [['x', 20]], neck: [['x', 4]], head: [['x', 4], ['y', 20]] }) },
      stance(1),
    ],
  },
  // After a guard or a miss: the body folds over its empty belly, with the front paws near the floor.
  recovery: [
    { at: 0.3, e: 'out', root: R(-0.05, 0, 68), pose: P({ ...PROWL, hips: [['x', 6]], spine: [['x', 36]], chest: [['x', 22]], neck: [['x', 0]], head: [['x', 0], ['y', 10]], upperArmL: w(0.4, -0.88, -0.25), forearmL: w(0.3, -0.95, 0.1), upperArmR: w(0.3, -0.9, 0.3), forearmR: w(0.2, -0.97, -0.1) }) },
    { at: 0.68, root: R(-0.02, 0, 60), pose: P({ ...SLINK, ...PAWS_HANG, spine: [['x', 24]], chest: [['x', 14]], neck: [['x', -8]], head: [['x', -10], ['y', 20]] }) },
    stance(1),
  ],
};

// The next two clips are first clips. A later task makes the real ones.

/** The two paws are round the target, and the brow is at its neck. The body is close and almost still. */
const MARROW_GRIP: FreeKey = {
  root: R(0.02, 0, 82), pose: P({
    ...SHEEP_GRIP.pose, ...SLINK, hips: [['x', 6]], spine: [['x', 16]], chest: [['x', 10]], neck: [['x', 12]], head: [['x', -22], ['y', 4], ['z', 14]],
  }),
};
const MIDWINTER_MARROW: MoveClip = {
  // The first key holds in the freeze: the body is small and cold, with both arms round it, and the eyes are on the target.
  startup: [
    {
      at: 0, root: R(-0.1, 0, 60), pose: P({
        ...SLINK, hips: [['x', 6]], spine: [['x', 28]], chest: [['x', 24]], neck: [['x', -16]], head: [['x', -26], ['y', 24]], upperArmL: d(0.35, -0.85, 0.4), forearmL: d(-0.8, 0.45, 0.4), upperArmR: d(-0.35, -0.85, 0.4), forearmR: d(0.8, 0.3, 0.5),
      }),
    },
    { at: 0.6, root: R(0.06, 0, 76), pose: P({ ...PROWL, spine: [['x', 26]], chest: [['x', 12]], neck: [['x', -14]], head: [['x', -18], ['y', 8]], upperArmL: w(0.45, -0.4, -0.8), forearmL: w(0.88, 0.2, -0.4), upperArmR: w(0.35, -0.4, 0.84), forearmR: w(0.88, 0.2, 0.4) }) },
  ],
  // One fast step: the hips go forward with the long front leg.
  active: [{ at: 0, e: 'in', ...SHEEP_BITE, root: R(0.3, 0, 86) }],
  hold: {
    grip: [{ at: 0, ...SHEEP_BITE, root: R(0.2, 0, 86) }, { at: 0.8, ...MARROW_GRIP }],
    // It drinks slowly: only the head and the back move.
    hits: [{
      back: { root: R(0.01, 0, 82), pose: { ...MARROW_GRIP.pose, spine: [['x', 13]], neck: [['x', 9]], head: [['x', -17], ['y', 4], ['z', 14]] } },
      strike: { e: 'in', root: R(0.03, 0, 83), pose: { ...MARROW_GRIP.pose, spine: [['x', 17]], chest: [['x', 13]], neck: [['x', 14]], head: [['x', -27], ['y', 2], ['z', 14]] } },
    }],
    // The arms open, and the empty target drops.
    end: [
      { at: 1, e: 'out', root: R(0, 0, 76), pose: P({ ...SLINK, spine: [['x', 4]], chest: [['x', -2]], neck: [['x', -6]], head: [['x', -18], ['y', 8]], upperArmL: w(0.7, -0.2, -0.68), forearmL: w(0.85, 0.3, -0.42), upperArmR: w(0.65, -0.2, 0.73), forearmR: w(0.85, 0.3, 0.42) }) },
    ],
    after: [
      { at: 0.35, e: 'out', root: R(0, 0, 64), pose: P({ ...SLINK, ...PAWS_HANG, spine: [['x', -4]], chest: [['x', -8]], neck: [['x', -6]], head: [['x', -18], ['y', 22]] }) },
      stance(1),
    ],
  },
  // A miss: the arms close on nothing, and the body hugs itself again.
  recovery: [
    { at: 0.25, e: 'out', root: R(0.24, 0, 84), pose: P({ ...STRIDE, spine: [['x', 32]], chest: [['x', 18]], neck: [['x', 0]], head: [['x', -4], ['y', 6]], upperArmL: w(0.65, -0.65, -0.2), forearmL: w(0.5, -0.1, 0.86), upperArmR: w(0.65, -0.65, 0.2), forearmR: w(0.5, 0, -0.86) }) },
    { at: 0.62, root: R(0.08, 0, 66), pose: P({ ...SLINK, ...PAWS_HANG, spine: [['x', 26]], chest: [['x', 16]], neck: [['x', -8]], head: [['x', -10], ['y', 20]] }) },
    stance(1),
  ],
};

/** The feet are far from each other, and both knees bend. */
const HOWL_LEGS: Partial<Pose> = {
  thighL: w(0.8, -0.56, -0.2), shinL: w(0.04, -1, -0.04), footL: w(1, -0.28, 0), thighR: w(-0.72, -0.66, 0.24), shinR: w(-0.5, -0.86, 0.04), footR: w(0.7, -0.5, 0.45),
};
/** The neck is long and the muzzle points at the target. The arms stream back from the breath. */
const HOWL_POSE = P({
  ...HOWL_LEGS, ...ARMS_BACK, hips: [['x', 10]], spine: [['x', 20]], chest: [['x', 8]], neck: [['x', 6]], head: [['x', -40], ['y', 4]],
});
const HOLLOW_BELLY_HOWL: MoveClip = {
  // The first key holds in the freeze: the head is far back, and both paws are at the empty belly.
  startup: [
    {
      at: 0, root: R(-0.12, 0, 64), pose: P({
        ...HOWL_LEGS, hips: [['x', -8]], spine: [['x', -8]], chest: [['x', -16]], neck: [['x', -22]], head: [['x', -34], ['y', 12]], upperArmL: d(0.45, -0.8, 0.35), forearmL: d(-0.8, -0.3, 0.5), upperArmR: d(-0.45, -0.8, 0.35), forearmR: d(0.8, -0.3, 0.5),
      }),
    },
    { at: 0.65, root: R(-0.16, 0, 72), pose: P({ ...HOWL_LEGS, ...ARMS_BACK, hips: [['x', -12]], spine: [['x', -12]], chest: [['x', -20]], neck: [['x', -18]], head: [['x', -28], ['y', 8]] }) },
  ],
  active: [
    { at: 0, e: 'in', root: R(0.06, 0, 84), pose: HOWL_POSE },
    { at: 0.5, root: R(0.03, 0, 84), pose: { ...HOWL_POSE, spine: [['x', 17]], neck: [['x', 3]], head: [['x', -34], ['y', 4]] } },
  ],
  round: 8,
  recovery: [
    // No breath is left: the body folds over the belly.
    { at: 0.3, e: 'out', root: R(0, 0, 74), pose: P({ ...PROWL, hips: [['x', 8]], spine: [['x', 36]], chest: [['x', 24]], neck: [['x', 4]], head: [['x', 6], ['y', 10]], upperArmL: d(0.4, -0.8, 0.45), forearmL: d(-0.85, -0.25, 0.45), upperArmR: d(-0.4, -0.8, 0.45), forearmR: d(0.85, -0.15, 0.5) }) },
    { at: 0.68, root: R(0, 0, 60), pose: P({ ...SLINK, ...PAWS_HANG, spine: [['x', 24]], chest: [['x', 14]], neck: [['x', -8]], head: [['x', -10], ['y', 20]] }) },
    stance(1),
  ],
};

/** By move id. */
export const LEECH_MOVE_CLIPS: MoveClips = {
  'lean-jab': LEAN_JAB,
  'heel-nick': HEEL_NICK,
  'hungry-paw': HUNGRY_PAW,
  'gaunt-kick': GAUNT_KICK,
  'famine-claw': FAMINE_CLAW,
  'winter-heel': WINTER_HEEL,
  'sky-nick': SKY_NICK,
  'lean-knee': LEAN_KNEE,
  'hungry-swipe': HUNGRY_SWIPE,
  'gaunt-spin': GAUNT_SPIN,
  'famine-drop': FAMINE_DROP,
  'winter-stamp': WINTER_STAMP,
  'hackle-raise': HACKLE_RAISE,
  'hock-cut': HOCK_CUT,
  'hunger-lunge-l': HUNGER_LUNGE,
  'hunger-lunge-m': HUNGER_LUNGE,
  'hunger-lunge-h': HUNGER_LUNGE,
  'bone-picker-l': BONE_PICKER,
  'bone-picker-m': BONE_PICKER,
  'bone-picker-h': BONE_PICKER,
  'whetted-fang-l': WHETTED_FANG,
  'whetted-fang-m': WHETTED_FANG,
  'whetted-fang-h': WHETTED_FANG,
  'sheepskin-l': SHEEPSKIN,
  'sheepskin-m': SHEEPSKIN,
  'sheepskin-h': SHEEPSKIN,
  'rag-shake': RAG_SHAKE,
  'lean-season': LEAN_SEASON,
  'midwinter-marrow': MIDWINTER_MARROW,
  'hollow-belly-howl': HOLLOW_BELLY_HOWL,
};
