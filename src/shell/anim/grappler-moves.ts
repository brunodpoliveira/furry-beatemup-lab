// The clip of each move of the grappler. Pure data. Task 0607 wrote these poses for this game.
// The brief is the column "What the body does" in `docs/styles/grappler.md`, section 3.
// The light, the medium and the heavy form of a special share one clip. Their frame data makes them different.
// The poses use only the parts that each biped has. No key moves the tail: it follows the hips.
// In a hold, the paws stay where the core puts the target. Each hold has a pull, so that place is always the same.

import type { Pose } from '../rig/sampler.ts';
import type { FreeKey, HoldClip, MoveClip, MoveClips, PartKey } from './clip.ts';
import { d, P, R, w } from './pose.ts';

/** The stance at the start (`at: 0`) or at the end (`at: 1`) of a move. */
const stance = (at: number): PartKey => ({ at, root: R(), pose: P() });

// --- parts that more than one move uses -------------------------------------------------------------------------

/** The feet stand wide and flat, with the knees soft. */
const ROOTED: Partial<Pose> = {
  thighL: w(0.58, -0.8, -0.16), shinL: w(-0.1, -0.99, 0), footL: w(1, -0.28, 0),
  thighR: w(-0.42, -0.88, 0.22), shinR: w(-0.3, -0.95, 0.04), footR: w(0.8, -0.28, 0.5),
};
/** The hips go down between the knees. */
const CROUCH: Partial<Pose> = {
  thighL: w(0.86, -0.42, -0.3), shinL: w(-0.3, -0.95, 0), footL: w(1, -0.28, 0),
  thighR: w(-0.25, -0.6, 0.76), shinR: w(-0.4, -0.9, -0.05), footR: w(0.7, -0.28, 0.65),
};
/** A long step on the front leg. The rear leg pushes. */
const STEP_IN: Partial<Pose> = {
  thighL: w(0.8, -0.58, -0.12), shinL: w(-0.05, -1, 0), footL: w(1, -0.28, 0),
  thighR: w(-0.6, -0.78, 0.15), shinR: w(-0.7, -0.7, 0.03), footR: w(0.65, -0.7, 0.3),
};
/** The two paws hang open in front of the belly. */
const PAWS_OPEN: Partial<Pose> = {
  upperArmL: d(0.6, -0.72, 0.3), forearmL: d(0.15, 0.05, 1), upperArmR: d(-0.6, -0.72, 0.3), forearmR: d(-0.15, 0.05, 1),
};
const FAR_PAW_HOME: Partial<Pose> = { upperArmL: d(0.55, -0.8, 0.2), forearmL: d(0, 0.35, 0.95) };
const NEAR_PAW_HOME: Partial<Pose> = { upperArmR: d(-0.55, -0.8, 0.2), forearmR: d(0, 0.35, 0.95) };

/** The two arms go around a body in front: the elbows are out past its sides, and the paws close behind it. `up` tilts the arms. */
const hug = (up: number, close = 0.55): Partial<Pose> => ({
  upperArmL: w(0.45, up - 0.4, -0.7), forearmL: w(0.75, up, close), upperArmR: w(0.45, up - 0.4, 0.7), forearmR: w(0.75, up, -close),
});

// --- ground normals ---------------------------------------------------------------------------------------------

/** A flat slap from the far side to the middle. The body does not lean into it. */
const CUFF: MoveClip = {
  startup: [
    stance(0),
    { at: 0.55, root: R(-0.03, 0, 46), pose: P({ ...ROOTED, ...NEAR_PAW_HOME, chest: [['x', 4], ['y', -14]], head: [['y', 38]], upperArmL: w(0.35, -0.1, -0.95), forearmL: w(0.1, 0.75, -0.65), handL: w(-0.3, 0.9, -0.3) }) },
  ],
  active: [
    { at: 0, e: 'out', root: R(0.02, 0, 68), pose: P({ ...ROOTED, ...NEAR_PAW_HOME, chest: [['x', 6], ['y', -10]], head: [['y', 22]], upperArmL: w(0.88, -0.35, -0.3), forearmL: w(0.95, 0.1, 0.25), handL: w(0.75, 0.1, 0.65) }) },
    { at: 1, root: R(0.04, 0, 62), pose: P({ ...ROOTED, ...NEAR_PAW_HOME, chest: [['x', 7], ['y', -20]], head: [['y', 34]], upperArmL: w(0.88, -0.42, 0), forearmL: w(0.8, 0, 0.6), handL: w(0.3, 0, 0.95) }) },
  ],
  recovery: [
    { at: 0.45, root: R(0.02, 0, 56), pose: P({ ...ROOTED, ...PAWS_OPEN, chest: [['x', 6]] }) },
    stance(1),
  ],
};

/** The toes go out low, as if the foot pushes a root from the path. */
const ROOT_BODY: Partial<Pose> = {
  hips: [['x', -8]], spine: [['x', 6]], chest: [['x', 12]], head: [['x', 16], ['y', 8]],
  upperArmL: w(0.35, -0.7, -0.65), forearmL: w(0.7, -0.1, -0.7), upperArmR: w(-0.15, -0.7, 0.7), forearmR: w(0.4, -0.1, 0.9),
  thighR: w(0.12, -0.99, 0.1), shinR: w(-0.3, -0.95, 0), footR: w(0.8, -0.28, 0.5),
};
const ROOT_KICK: MoveClip = {
  startup: [
    stance(0),
    { at: 0.55, root: R(-0.04, 0, 60), pose: P({ ...ROOT_BODY, thighL: w(0.45, -0.88, -0.1), shinL: w(-0.7, -0.7, 0), footL: w(0.8, -0.6, 0) }) },
  ],
  active: [
    { at: 0, e: 'out', root: R(0.02, 0, 70), pose: P({ ...ROOT_BODY, thighL: w(0.68, -0.73, -0.05), shinL: w(0.62, -0.78, 0), footL: w(0.98, 0.1, 0.1) }) },
    { at: 1, root: R(0.05, 0, 72), pose: P({ ...ROOT_BODY, hips: [['x', -11]], thighL: w(0.72, -0.69, 0.02), shinL: w(0.68, -0.73, 0.05), footL: w(0.9, 0.35, 0.2) }) },
  ],
  recovery: [
    { at: 0.4, root: R(0.04, 0, 64), pose: P({ ...ROOTED, ...PAWS_OPEN, spine: [['x', 10]], thighL: w(0.7, -0.7, -0.1), shinL: w(-0.15, -0.98, 0) }) },
    stance(1),
  ],
};

/** The paw starts at the hip and pushes the chest of the target away. The far paw stays open for the next grip. */
const HEAVY_MITT: MoveClip = {
  startup: [
    stance(0),
    { at: 0.6, root: R(-0.1, 0, 38), pose: P({ ...CROUCH, spine: [['x', 10]], chest: [['x', 4], ['y', -24]], head: [['y', 56]], upperArmL: w(0.75, -0.35, -0.55), forearmL: w(0.85, 0.5, 0), upperArmR: w(-0.8, -0.55, 0.25), forearmR: w(0.75, -0.3, 0.6), handR: w(0.5, 0.85, 0.2) }) },
  ],
  active: [
    { at: 0, e: 'in', root: R(0.1, 0, 84), pose: P({ ...STEP_IN, ...FAR_PAW_HOME, spine: [['x', 12], ['y', 8]], chest: [['x', 6], ['y', 24]], head: [['x', 4], ['y', -22]], upperArmR: w(0.95, -0.28, 0.12), forearmR: w(0.98, -0.05, 0), handR: w(0.35, 0.93, 0) }) },
    { at: 1, root: R(0.16, 0, 88), pose: P({ ...STEP_IN, ...FAR_PAW_HOME, spine: [['x', 17], ['y', 9]], chest: [['x', 8], ['y', 28]], head: [['x', 0], ['y', -27]], upperArmR: w(0.95, -0.3, 0.08), forearmR: w(0.99, -0.08, 0), handR: w(0.3, 0.95, 0) }) },
  ],
  recovery: [
    { at: 0.3, root: R(0.14, 0, 84), pose: P({ ...STEP_IN, ...FAR_PAW_HOME, spine: [['x', 20], ['y', 6]], chest: [['x', 8], ['y', 20]], head: [['y', -16]], upperArmR: w(0.7, -0.68, 0.25), forearmR: w(0.95, 0.1, 0.1), handR: w(0.75, 0.6, 0) }) },
    { at: 0.65, root: R(0.05, 0, 64), pose: P({ ...ROOTED, ...PAWS_OPEN, spine: [['x', 14]] }) },
    stance(1),
  ],
};

/** The paws take the target by the neck, and the near knee goes up between them. */
const KNEE_BODY: Partial<Pose> = {
  thighL: w(0.12, -0.99, 0), shinL: w(-0.16, -0.98, 0), footL: w(0.95, -0.28, 0.1),
};
const TRUNK_KNEE: MoveClip = {
  startup: [
    stance(0),
    { at: 0.55, root: R(0.02, 0, 72), pose: P({ ...KNEE_BODY, spine: [['x', 18]], chest: [['x', 8]], head: [['y', 6]], upperArmL: w(0.9, 0.05, -0.4), forearmL: w(0.95, 0.25, 0.1), upperArmR: w(0.85, 0.05, 0.5), forearmR: w(0.95, 0.25, -0.1), thighR: w(-0.35, -0.93, 0.1), shinR: w(-0.75, -0.65, 0), footR: w(0.3, -0.95, 0) }) },
  ],
  active: [
    { at: 0, e: 'in', root: R(0.18, 0, 84), pose: P({ ...KNEE_BODY, hips: [['x', -10]], spine: [['x', 14]], chest: [['x', 14]], neck: [['x', 6]], head: [['x', 6]], upperArmL: w(0.85, -0.35, -0.4), forearmL: w(0.85, 0.1, 0.35), upperArmR: w(0.85, -0.35, 0.42), forearmR: w(0.85, 0.1, -0.35), thighR: w(0.98, 0.02, 0.05), shinR: w(-0.3, -0.95, 0), footR: w(0.45, -0.9, 0) }) },
    { at: 1, root: R(0.22, 0, 86), pose: P({ ...KNEE_BODY, hips: [['x', -14]], spine: [['x', 16]], chest: [['x', 18]], neck: [['x', 8]], head: [['x', 8]], upperArmL: w(0.75, -0.55, -0.35), forearmL: w(0.88, -0.05, 0.4), upperArmR: w(0.75, -0.55, 0.38), forearmR: w(0.88, -0.05, -0.4), thighR: w(0.98, 0.16, 0.04), shinR: w(-0.38, -0.92, 0), footR: w(0.35, -0.94, 0) }) },
  ],
  recovery: [
    { at: 0.35, root: R(0.16, 0, 78), pose: P({ ...KNEE_BODY, ...PAWS_OPEN, spine: [['x', 14]], chest: [['x', 8]], thighR: w(0.72, -0.68, 0.12), shinR: w(-0.35, -0.94, 0), footR: w(0.8, -0.55, 0) }) },
    { at: 0.68, root: R(0.06, 0, 64), pose: P({ ...ROOTED, ...PAWS_OPEN, spine: [['x', 10]] }) },
    stance(1),
  ],
};

/** The two arms are one straight log across the shoulders. The hips and the back swing it, so the arms stay in the body frame. */
const LOG_ARMS: Partial<Pose> = {
  upperArmL: d(1, -0.06, -0.05), forearmL: d(1, 0.02, 0.05), upperArmR: d(-1, -0.16, 0.05), forearmR: d(-1, -0.12, 0.1),
};
const LOG_SWING: MoveClip = {
  startup: [
    stance(0),
    { at: 0.6, root: R(-0.08, 0, 22), pose: P({ ...CROUCH, ...LOG_ARMS, spine: [['x', 6], ['y', -16]], chest: [['x', 2], ['y', -26]], head: [['y', 66]] }) },
  ],
  active: [
    { at: 0, e: 'in', root: R(0.14, 0, 104), pose: P({ ...ROOTED, ...LOG_ARMS, spine: [['x', 4], ['y', 18]], chest: [['x', 2], ['y', 32]], head: [['y', -56]] }) },
    { at: 1, e: 'lin', root: R(0.18, 0, 124), pose: P({ ...ROOTED, ...LOG_ARMS, spine: [['x', 5], ['y', 26]], chest: [['x', 2], ['y', 46]], head: [['y', -70]] }) },
  ],
  recovery: [
    { at: 0.25, e: 'out', root: R(0.16, 0, 132), pose: P({ ...CROUCH, spine: [['x', 14], ['y', 24]], chest: [['x', 8], ['y', 44]], head: [['y', -66]], upperArmL: d(0.9, -0.4, -0.1), forearmL: d(0.85, -0.2, 0.4), upperArmR: d(-0.8, -0.5, 0.3), forearmR: d(-0.4, -0.35, 0.85) }) },
    { at: 0.65, root: R(0.06, 0, 74), pose: P({ ...ROOTED, ...PAWS_OPEN, spine: [['x', 14]], chest: [['x', 6]], head: [['y', 8]] }) },
    stance(1),
  ],
};

/** The back turns to the camera, and the near leg goes out from the hip with the sole first. */
const FELLING_BODY: Partial<Pose> = {
  upperArmL: d(0.75, -0.4, 0.45), forearmL: d(0.1, 0.4, 0.9), upperArmR: d(-0.7, -0.6, 0.2), forearmR: d(-0.6, -0.1, 0.8),
  thighL: w(0.05, -1, -0.05), shinL: w(-0.12, -0.99, 0), footL: w(-0.25, -0.28, -0.95),
};
const FELLING_KICK: MoveClip = {
  startup: [
    stance(0),
    { at: 0.4, root: R(-0.02, 0, 100), pose: P({ ...CROUCH, ...PAWS_OPEN, spine: [['x', 16]], chest: [['x', 6], ['y', 14]], head: [['y', -30]] }) },
    { at: 0.72, root: R(0.02, 0, 150), pose: P({ ...FELLING_BODY, spine: [['x', 14]], head: [['y', -56]], thighR: w(0.6, -0.4, -0.7), shinR: w(-0.2, -0.95, 0.2), footR: w(0.4, -0.1, -0.9) }) },
  ],
  active: [
    { at: 0, e: 'in', root: R(0.14, 0, 172), pose: P({ ...FELLING_BODY, hips: [['z', -20]], spine: [['z', -10]], chest: [['x', 6]], head: [['y', -66], ['z', 14]], thighR: w(0.86, -0.52, -0.05), shinR: w(0.87, -0.5, 0), footR: w(0.45, 0.2, -0.87) }) },
    { at: 1, e: 'out', root: R(0.2, 0, 176), pose: P({ ...FELLING_BODY, hips: [['z', -24]], spine: [['z', -12]], chest: [['x', 6]], head: [['y', -68], ['z', 16]], thighR: w(0.89, -0.46, 0), shinR: w(0.9, -0.44, 0), footR: w(0.45, 0.25, -0.85) }) },
  ],
  recovery: [
    { at: 0.28, root: R(0.16, 0, 150), pose: P({ ...FELLING_BODY, spine: [['x', 12]], head: [['y', -50]], thighR: w(0.75, -0.6, -0.2), shinR: w(0, -1, 0), footR: w(0.6, -0.28, -0.75) }) },
    { at: 0.64, root: R(0.08, 0, 88), pose: P({ ...CROUCH, ...PAWS_OPEN, spine: [['x', 18]], chest: [['x', 8]], head: [['y', -10]] }) },
    stance(1),
  ],
};

// --- air normals ------------------------------------------------------------------------------------------------

/** The short, heavy legs hang under the body. */
const DANGLE: Partial<Pose> = {
  thighL: w(0.78, -0.55, -0.3), shinL: w(-0.55, -0.83, 0), footL: w(0.5, -0.86, 0), thighR: w(0.35, -0.88, 0.32), shinR: w(-0.75, -0.65, 0), footR: w(0.1, -0.99, 0),
};
const airStart: PartKey = { at: 0, root: R(0, -0.16, 62), pose: P({ ...DANGLE, ...PAWS_OPEN, spine: [['x', 12]] }) };
/** The feet look for the floor, and the arms are out for the balance. */
const FALL_POSE = P({
  spine: [['x', 12]], chest: [['x', 8]], head: [['x', 10], ['y', 14]],
  upperArmL: w(0.2, 0.1, -0.97), forearmL: w(0.45, 0.5, -0.75), upperArmR: w(-0.2, 0.05, 0.97), forearmR: w(0.15, 0.5, 0.85),
  thighL: w(0.5, -0.85, -0.18), shinL: w(-0.18, -0.98, 0), footL: w(0.85, -0.5, 0), thighR: w(0.02, -0.98, 0.22), shinR: w(-0.4, -0.92, 0), footR: w(0.65, -0.72, 0.2),
});
const FALLING: PartKey = { at: 1, root: R(0, -0.08, 64), pose: FALL_POSE };
const LAND: MoveClip['recovery'] = [
  {
    at: 0.35, e: 'out', root: R(0, 0, 64), pose: P({
      ...CROUCH, spine: [['x', 28]], chest: [['x', 12]], neck: [['x', -12]], head: [['x', -8], ['y', 14]],
      upperArmL: w(0.25, -0.75, -0.65), forearmL: w(0.75, -0.55, -0.3), upperArmR: w(0, -0.75, 0.68), forearmR: w(0.6, -0.55, 0.5),
    }),
  },
  stance(1),
];

const AIR_CUFF: MoveClip = {
  startup: [airStart, { at: 0.55, root: R(-0.02, -0.26, 52), pose: P({ ...DANGLE, ...NEAR_PAW_HOME, spine: [['x', 12]], chest: [['x', 6], ['y', -14]], head: [['y', 36]], upperArmL: w(0.25, 0.3, -0.92), forearmL: w(0.05, 0.9, -0.4) }) }],
  active: [
    { at: 0, e: 'out', root: R(0.04, -0.4, 74), pose: P({ ...DANGLE, ...NEAR_PAW_HOME, spine: [['x', 18]], chest: [['x', 8], ['y', -14]], head: [['x', -6], ['y', 16]], upperArmL: w(0.9, -0.35, -0.2), forearmL: w(0.95, -0.25, 0.15), handL: w(0.9, 0.1, 0.4) }) },
    { at: 1, root: R(0.06, -0.4, 70), pose: P({ ...DANGLE, ...NEAR_PAW_HOME, spine: [['x', 20]], chest: [['x', 10], ['y', -22]], head: [['x', -8], ['y', 26]], upperArmL: w(0.85, -0.5, 0), forearmL: w(0.85, -0.35, 0.4), handL: w(0.55, -0.3, 0.8) }) },
  ],
  fall: [FALLING],
  recovery: LAND,
};

/** The knee is a knot under the belly: the body closes over it. */
const KNOT_POSE = P({
  spine: [['x', 24]], chest: [['x', 18]], neck: [['x', -8]], head: [['x', -4], ['y', 4]],
  upperArmL: w(0.35, -0.5, -0.8), forearmL: w(0.8, 0.2, -0.55), upperArmR: w(0.1, -0.5, 0.85), forearmR: w(0.7, 0.2, 0.65),
  thighR: w(0.96, -0.24, 0.05), shinR: w(-0.7, -0.7, 0), footR: w(-0.3, -0.95, 0), thighL: w(-0.05, -0.98, -0.15), shinL: w(-0.9, -0.42, 0), footL: w(-0.5, -0.86, 0),
});
const KNOT_KNEE: MoveClip = {
  startup: [airStart, { at: 0.55, root: R(-0.04, -0.12, 60), pose: P({ ...PAWS_OPEN, spine: [['x', 6]], chest: [['x', 6]], thighR: w(-0.2, -0.97, 0.12), shinR: w(-0.92, -0.4, 0), footR: w(-0.5, -0.86, 0), thighL: w(0.5, -0.86, -0.1), shinL: w(-0.5, -0.86, 0), footL: w(0.5, -0.86, 0) }) }],
  active: [
    { at: 0, e: 'out', root: R(0.14, -0.24, 78), pose: KNOT_POSE },
    { at: 1, root: R(0.18, -0.26, 80), pose: { ...KNOT_POSE, spine: [['x', 28]], thighR: w(0.98, -0.16, 0.05) } },
  ],
  fall: [FALLING],
  recovery: LAND,
};

/** The near arm is a branch that breaks: from high behind the ear, down and to the front. */
const BRANCH_SWAT: MoveClip = {
  startup: [
    airStart,
    { at: 0.6, root: R(-0.04, -0.18, 40), pose: P({ ...DANGLE, ...FAR_PAW_HOME, spine: [['x', 0], ['y', -8]], chest: [['x', -4], ['y', -24]], head: [['x', 6], ['y', 58]], upperArmR: w(-0.7, 0.6, 0.4), forearmR: w(-0.2, 0.97, 0), handR: w(0.2, 0.9, 0) }) },
  ],
  active: [
    { at: 0, e: 'in', root: R(0.08, -0.36, 78), pose: P({ ...DANGLE, ...FAR_PAW_HOME, spine: [['x', 16], ['y', 8]], chest: [['x', 10], ['y', 20]], head: [['x', -4], ['y', -20]], upperArmR: w(0.93, -0.2, 0.25), forearmR: w(0.95, -0.22, 0.05), handR: w(0.85, -0.5, 0) }) },
    { at: 1, e: 'out', root: R(0.12, -0.32, 92), pose: P({ ...DANGLE, ...FAR_PAW_HOME, spine: [['x', 26], ['y', 12]], chest: [['x', 14], ['y', 30]], head: [['x', -12], ['y', -36]], upperArmR: w(0.72, -0.68, 0), forearmR: w(0.72, -0.68, -0.15), handR: w(0.4, -0.9, -0.2) }) },
  ],
  fall: [FALLING],
  recovery: LAND,
};

/** The body lies flat in the air, and the belly is the lowest part. */
const PRESS_POSE = P({
  hips: [['x', 80]], spine: [['x', -4]], chest: [['x', -6]], neck: [['x', -22]], head: [['x', -26]],
  upperArmL: d(0.9, 0.42, 0.05), forearmL: d(0.7, 0.7, 0.12), upperArmR: d(-0.9, 0.42, 0.05), forearmR: d(-0.7, 0.7, 0.12),
  thighL: d(0.5, -0.85, 0), shinL: d(0.35, -0.9, -0.25), footL: d(0.3, -0.75, -0.6), thighR: d(-0.5, -0.85, 0), shinR: d(-0.35, -0.9, -0.25), footR: d(-0.3, -0.75, -0.6),
});
const BELLY_PRESS: MoveClip = {
  startup: [
    airStart,
    { at: 0.55, root: R(-0.06, -0.24, 78), pose: P({ hips: [['x', 34]], spine: [['x', 26]], chest: [['x', 18]], neck: [['x', -18]], head: [['x', -20]], ...hug(-0.3), thighL: w(0.7, -0.5, -0.3), shinL: w(-0.7, -0.7, 0), footL: w(-0.2, -0.97, 0), thighR: w(0.6, -0.6, 0.35), shinR: w(-0.75, -0.65, 0), footR: w(-0.2, -0.97, 0) }) },
  ],
  active: [
    { at: 0, e: 'out', root: R(0.06, -0.72, 90), pose: PRESS_POSE },
    { at: 1, root: R(0.06, -0.78, 90), pose: { ...PRESS_POSE, hips: [['x', 88]], chest: [['x', -10]], head: [['x', -32]] } },
  ],
  fall: [FALLING],
  recovery: LAND,
};

/** The fingers lock over the head. The two arms and the back come down as one hammer. */
const DOUBLE_MITT: MoveClip = {
  startup: [
    airStart,
    { at: 0.62, root: R(-0.06, -0.08, 80), pose: P({ hips: [['x', -14]], spine: [['x', -14]], chest: [['x', -14]], neck: [['x', 12]], head: [['x', 18]], upperArmL: w(-0.25, 0.92, -0.3), forearmL: w(-0.35, 0.85, 0.4), upperArmR: w(-0.25, 0.92, 0.3), forearmR: w(-0.35, 0.85, -0.4), thighL: w(0.1, -0.98, -0.15), shinL: w(-0.8, -0.6, 0), footL: w(-0.4, -0.9, 0), thighR: w(-0.1, -0.98, 0.15), shinR: w(-0.85, -0.5, 0), footR: w(-0.5, -0.86, 0) }) },
  ],
  active: [
    { at: 0, e: 'in', root: R(0.06, -0.38, 88), pose: P({ ...DANGLE, hips: [['x', 6]], spine: [['x', 18]], chest: [['x', 14]], neck: [['x', -8]], head: [['x', -6]], upperArmL: w(0.93, -0.05, -0.2), forearmL: w(0.9, -0.12, 0.4), upperArmR: w(0.93, -0.05, 0.2), forearmR: w(0.9, -0.12, -0.4) }) },
    { at: 1, e: 'out', root: R(0.08, -0.26, 88), pose: P({ hips: [['x', 26]], spine: [['x', 32]], chest: [['x', 22]], neck: [['x', -18]], head: [['x', -18]], upperArmL: w(0.45, -0.86, -0.2), forearmL: w(0.35, -0.86, 0.38), upperArmR: w(0.45, -0.86, 0.2), forearmR: w(0.35, -0.86, -0.38), thighL: w(0.55, -0.8, -0.2), shinL: w(-0.8, -0.6, 0), footL: w(-0.3, -0.95, 0), thighR: w(0.4, -0.88, 0.25), shinR: w(-0.85, -0.5, 0), footR: w(-0.4, -0.9, 0) }) },
  ],
  fall: [FALLING],
  recovery: LAND,
};

/** The body sits down on the target. The knees are up at the chest, and the paws are out of the way. */
const SIT_POSE = P({
  hips: [['x', -22]], spine: [['x', 16]], chest: [['x', 12]], neck: [['x', 6]], head: [['x', 14], ['y', 6]],
  upperArmL: w(-0.1, 0.35, -0.93), forearmL: w(0.35, 0.88, -0.3), upperArmR: w(-0.3, 0.3, 0.9), forearmR: w(0.1, 0.92, 0.35),
  thighL: w(0.92, 0.3, -0.25), shinL: w(0.55, -0.83, 0), footL: w(0.95, 0.3, 0), thighR: w(0.88, 0.28, 0.38), shinR: w(0.5, -0.86, 0), footR: w(0.95, 0.3, 0.1),
});
const DEN_DROP: MoveClip = {
  startup: [
    airStart,
    { at: 0.6, root: R(-0.02, -0.02, 74), pose: P({ spine: [['x', 34]], chest: [['x', 22]], head: [['x', -4]], upperArmL: d(0.6, -0.5, 0.6), forearmL: d(-0.3, -0.5, 0.8), upperArmR: d(-0.6, -0.5, 0.6), forearmR: d(0.3, -0.5, 0.8), thighL: w(0.85, 0.5, -0.15), shinL: w(-0.35, -0.93, 0), footL: w(0.8, -0.6, 0), thighR: w(0.85, 0.48, 0.2), shinR: w(-0.4, -0.92, 0), footR: w(0.8, -0.6, 0) }) },
  ],
  active: [
    { at: 0, e: 'in', root: R(0, -0.66, 80), pose: SIT_POSE },
    { at: 1, root: R(0.02, -0.74, 80), pose: { ...SIT_POSE, hips: [['x', -28]], spine: [['x', 24]], thighL: w(0.86, 0.44, -0.25), thighR: w(0.82, 0.42, 0.38) } },
  ],
  fall: [FALLING],
  recovery: LAND,
};

// --- command normals --------------------------------------------------------------------------------------------

/** The near shoulder goes in low under the target. Then the legs push it up, and the arm throws it over. */
const SHOULDER_HOIST: MoveClip = {
  startup: [
    stance(0),
    { at: 0.6, root: R(0, 0, 96), pose: P({ ...CROUCH, spine: [['x', 40]], chest: [['x', 20], ['y', 20]], neck: [['x', -18]], head: [['x', -16], ['y', -14]], ...FAR_PAW_HOME, upperArmR: w(0.5, -0.8, 0.3), forearmR: w(0.75, -0.6, -0.1) }) },
  ],
  active: [
    { at: 0, e: 'in', root: R(0.2, 0, 118), pose: P({ ...STEP_IN, ...FAR_PAW_HOME, spine: [['x', 22]], chest: [['x', 12], ['y', 26]], neck: [['x', -8]], head: [['x', -8], ['y', -44]], upperArmR: w(0.88, 0.05, 0.3), forearmR: w(0.35, 0.9, -0.1) }) },
    { at: 1, e: 'out', root: R(0.22, 0, 126), pose: P({ spine: [['x', -6]], chest: [['x', -8], ['y', 24]], neck: [['x', -8]], head: [['x', -16], ['y', -50]], upperArmR: w(0.62, 0.76, 0.12), forearmR: w(0.1, 0.99, -0.05), upperArmL: w(0.2, 0.6, -0.75), forearmL: w(0.35, 0.9, -0.1), thighL: w(0.36, -0.93, -0.08), shinL: w(-0.02, -1, 0), footL: w(1, -0.28, 0), thighR: w(-0.3, -0.95, 0.08), shinR: w(-0.4, -0.9, 0), footR: w(0.5, -0.82, 0.2) }) },
  ],
  recovery: [
    { at: 0.3, root: R(0.18, 0, 116), pose: P({ ...ROOTED, spine: [['x', -4]], chest: [['x', -4], ['y', 18]], head: [['x', -18], ['y', -40]], upperArmR: w(0.45, 0.85, 0.3), forearmR: w(-0.1, 0.98, 0.1), upperArmL: w(0.1, 0.35, -0.93), forearmL: w(0.3, 0.9, -0.2) }) },
    { at: 0.65, root: R(0.07, 0, 78), pose: P({ ...ROOTED, ...PAWS_OPEN, spine: [['x', 14]], chest: [['x', 6]], head: [['x', -8], ['y', 4]] }) },
    stance(1),
  ],
};

/** A ball: the head is under the chest, and the paws hold the shins. */
const CURL: Partial<Pose> = {
  spine: [['x', 40]], chest: [['x', 32]], neck: [['x', 26]], head: [['x', 22]],
  upperArmL: d(0.4, -0.45, 0.8), forearmL: d(-0.1, -0.85, 0.5), upperArmR: d(-0.4, -0.45, 0.8), forearmR: d(0.1, -0.85, 0.5),
  thighL: d(0.22, 0.3, 0.93), shinL: d(0, -0.92, -0.38), footL: d(0, -0.5, 0.86), thighR: d(-0.22, 0.3, 0.93), shinR: d(0, -0.92, -0.38), footR: d(0, -0.5, 0.86),
};
/** The roll goes over the shoulders one time, from the paws to the back. The heels come over and hit at the floor. */
const ROLLING_LOG: MoveClip = {
  startup: [
    stance(0),
    { at: 0.35, root: R(0, 0, 84), pose: P({ ...CROUCH, hips: [['x', 44]], spine: [['x', 34]], chest: [['x', 18]], neck: [['x', 6]], head: [['x', 8]], upperArmL: w(0.75, -0.62, -0.25), forearmL: w(0.35, -0.93, 0), upperArmR: w(0.75, -0.62, 0.25), forearmR: w(0.35, -0.93, 0) }) },
    { at: 0.68, e: 'lin', root: R(0.02, 0, 90), pose: P({ ...CURL, hips: [['x', 150]] }) },
  ],
  active: [
    { at: 0, e: 'lin', root: R(0.04, 0, 90), pose: P({ ...CURL, hips: [['x', 262]], neck: [['x', 20]], thighL: w(0.92, 0.38, -0.12), shinL: w(0.96, -0.12, 0), footL: w(0.45, 0.88, 0), thighR: w(0.9, 0.42, 0.14), shinR: w(0.96, -0.1, 0), footR: w(0.45, 0.88, 0.1) }) },
    { at: 1, e: 'out', root: R(0.1, 0, 90), pose: P({ ...CURL, hips: [['x', 284]], spine: [['x', 34]], neck: [['x', 14]], head: [['x', 14]], thighL: w(0.98, 0.16, -0.14), shinL: w(0.97, -0.22, 0), footL: w(0.5, 0.86, 0), thighR: w(0.97, 0.18, 0.16), shinR: w(0.97, -0.2, 0), footR: w(0.5, 0.86, 0.1), upperArmL: w(0.3, -0.5, -0.8), forearmL: w(0.5, -0.75, -0.4), upperArmR: w(0.3, -0.5, 0.8), forearmR: w(0.5, -0.75, 0.4) }) },
  ],
  recovery: [
    // It sits, gets its feet under the body and stands up.
    { at: 0.42, root: R(0.08, 0, 80), pose: P({ ...CROUCH, hips: [['x', 376]], spine: [['x', 32]], chest: [['x', 14]], neck: [['x', -10]], head: [['x', -10], ['y', 8]], thighL: w(0.94, 0.05, -0.3), upperArmL: w(0.5, -0.82, -0.25), forearmL: w(0.4, -0.9, 0), upperArmR: w(0.4, -0.85, 0.35), forearmR: w(0.3, -0.95, 0) }) },
    { at: 1, root: R(), pose: P({ hips: [['x', 360]] }) },
  ],
};

// --- the ground grabs -------------------------------------------------------------------------------------------

/** The arms close around the target at the ribs. */
const DEADFALL_GRIP: FreeKey = {
  root: R(-0.03, 0, 82), pose: P({ ...STEP_IN, spine: [['x', 20]], chest: [['x', 10]], neck: [['x', -4]], head: [['x', -4], ['y', 6]], ...hug(-0.12) }),
};
const DEADFALL_HOLD: HoldClip = {
  // The damage comes on the first tick of the hold, so it is a part of the grip.
  grip: [{ at: 0, ...DEADFALL_GRIP }],
  hits: [],
  end: [
    { at: 0.16, root: R(-0.05, 0, 86), pose: P({ ...CROUCH, spine: [['x', 26]], chest: [['x', 12]], neck: [['x', -10]], head: [['x', -10], ['y', 6]], ...hug(0, 0.7) }) },
    { at: 0.5, root: R(0.16, 0, 88), pose: P({ ...ROOTED, hips: [['x', -6]], spine: [['x', 0]], chest: [['x', 0]], neck: [['x', 2]], head: [['x', 2]], ...hug(0.08, 0.7) }) },
    // It stands tall for a moment, and then the whole weight goes forward.
    { at: 0.82, root: R(0.18, 0.01, 88), pose: P({ ...ROOTED, hips: [['x', -9]], spine: [['x', -3]], chest: [['x', -2]], neck: [['x', 2]], head: [['x', 4]], ...hug(0.18, 0.7) }) },
    { at: 1, e: 'in', root: R(0.08, 0, 88), pose: P({ ...STEP_IN, spine: [['x', 24]], chest: [['x', 14]], neck: [['x', -6]], head: [['x', -4]], ...hug(-0.25, 0.45) }) },
  ],
  after: [
    { at: 0.14, e: 'out', root: R(0.26, 0, 88), pose: P({ ...CROUCH, hips: [['x', 26]], spine: [['x', 34]], chest: [['x', 20]], neck: [['x', -20]], head: [['x', -20]], upperArmL: w(0.65, -0.72, -0.25), forearmL: w(0.65, -0.75, 0), upperArmR: w(0.65, -0.72, 0.25), forearmR: w(0.65, -0.75, 0) }) },
    { at: 0.5, root: R(0.16, 0, 78), pose: P({ ...CROUCH, ...PAWS_OPEN, spine: [['x', 26]], chest: [['x', 12]], neck: [['x', -10]], head: [['x', -8], ['y', 8]] }) },
    stance(1),
  ],
};
const DEADFALL_DROP: MoveClip = {
  startup: [
    stance(0),
    { at: 0.5, root: R(-0.06, 0, 72), pose: P({ ...ROOTED, spine: [['x', 4]], chest: [['x', 2]], head: [['x', 6], ['y', 10]], upperArmL: w(0.35, 0.1, -0.93), forearmL: w(0.85, 0.3, -0.4), upperArmR: w(0.1, 0.05, 0.98), forearmR: w(0.75, 0.3, 0.6) }) },
  ],
  active: [{ at: 0, e: 'in', ...DEADFALL_GRIP }],
  hold: DEADFALL_HOLD,
  // A miss: the arms close on nothing, and the weight pulls the body forward.
  recovery: [
    { at: 0.22, root: R(0.18, 0, 84), pose: P({ ...STEP_IN, spine: [['x', 32]], chest: [['x', 18]], head: [['x', 4]], upperArmL: w(0.65, -0.65, -0.1), forearmL: w(0.4, -0.2, 0.9), upperArmR: w(0.65, -0.65, 0.1), forearmR: w(0.4, -0.1, -0.9) }) },
    { at: 0.62, root: R(0.08, 0, 68), pose: P({ ...ROOTED, ...PAWS_OPEN, spine: [['x', 20]], chest: [['x', 10]] }) },
    stance(1),
  ],
};

/** One long step with the near paw as a hook. */
const HAUL_LUNGE: FreeKey = {
  root: R(0.12, 0, 104), pose: P({ ...STEP_IN, hips: [['x', 12]], spine: [['x', 18]], chest: [['x', 8], ['y', 20]], neck: [['x', -12]], head: [['x', -12], ['y', -26]], upperArmR: w(0.95, -0.12, 0.25), forearmR: w(0.98, -0.05, 0.05), handR: w(0.7, -0.5, -0.5), upperArmL: w(-0.35, -0.5, -0.8), forearmL: w(0.45, -0.2, -0.87) }),
};
const LONG_HAUL: MoveClip = {
  startup: [
    stance(0),
    { at: 0.38, root: R(-0.1, 0, 48), pose: P({ ...CROUCH, spine: [['x', 20]], chest: [['x', 10], ['y', -18]], head: [['x', -8], ['y', 44]], upperArmR: w(-0.85, -0.2, 0.5), forearmR: w(-0.2, 0.3, 0.93), upperArmL: w(0.8, -0.45, -0.4), forearmL: w(0.9, 0.3, 0.1) }) },
    { at: 0.72, e: 'lin', root: R(0, 0, 80), pose: P({ hips: [['x', 14]], spine: [['x', 20]], chest: [['x', 10]], neck: [['x', -14]], head: [['x', -14], ['y', -2]], upperArmR: w(0.1, -0.15, 0.98), forearmR: w(0.7, 0.1, 0.7), upperArmL: w(0.6, -0.6, -0.5), forearmL: w(0.8, 0.1, -0.5), thighR: w(0.75, -0.66, 0.08), shinR: w(-0.3, -0.95, 0), footR: w(0.95, -0.28, 0), thighL: w(-0.35, -0.93, -0.05), shinL: w(-0.85, -0.52, 0), footL: w(0.3, -0.95, 0) }) },
  ],
  active: [
    { at: 0, e: 'lin', ...HAUL_LUNGE },
    { at: 1, e: 'lin', ...HAUL_LUNGE, root: R(0.18, 0, 108) },
  ],
  hold: {
    grip: [{ at: 0, ...HAUL_LUNGE }],
    // Between two squeezes the arms open a little. On the squeeze, the chest and the paws close.
    hits: [{
      back: { root: R(0.02, 0, 84), pose: P({ ...ROOTED, hips: [['x', -8]], spine: [['x', 2]], chest: [['x', 2]], neck: [['x', 2]], head: [['x', 4], ['y', 4]], ...hug(0.02, 0.35) }) },
      strike: { e: 'in', root: R(0.08, 0, 86), pose: P({ ...CROUCH, spine: [['x', 22]], chest: [['x', 16]], neck: [['x', 2]], head: [['x', 6], ['y', 4]], ...hug(-0.05, 0.85) }) },
    }],
    end: [
      { at: 0.5, root: R(0.05, 0, 76), pose: P({ ...ROOTED, hips: [['x', -8]], spine: [['x', -2]], chest: [['x', -2], ['y', 10]], neck: [['x', 6]], head: [['x', 8]], ...hug(0.12, 0.5) }) },
      { at: 1, e: 'in', root: R(0.16, 0, 86), pose: P({ ...STEP_IN, spine: [['x', 18]], chest: [['x', 10]], neck: [['x', -4]], head: [['x', -4]], ...hug(0.12, 0.15) }) },
    ],
    after: [
      { at: 0.12, e: 'out', root: R(0.22, 0, 90), pose: P({ ...STEP_IN, spine: [['x', 22]], chest: [['x', 10]], neck: [['x', -10]], head: [['x', -10]], upperArmL: w(0.9, 0.3, -0.3), forearmL: w(0.88, 0.45, -0.1), upperArmR: w(0.9, 0.3, 0.3), forearmR: w(0.88, 0.45, 0.1) }) },
      { at: 0.55, root: R(0.1, 0, 70), pose: P({ ...ROOTED, ...PAWS_OPEN, spine: [['x', 16]], chest: [['x', 8]] }) },
      stance(1),
    ],
  },
  recovery: [
    { at: 0.25, root: R(0.2, 0, 116), pose: P({ ...STEP_IN, spine: [['x', 28]], chest: [['x', 14], ['y', 22]], head: [['x', -8], ['y', -34]], upperArmR: w(0.75, -0.6, -0.1), forearmR: w(0.45, -0.3, -0.85), upperArmL: w(-0.3, -0.7, -0.65), forearmL: w(0.3, -0.4, -0.87) }) },
    { at: 0.64, root: R(0.08, 0, 74), pose: P({ ...ROOTED, ...PAWS_OPEN, spine: [['x', 20]], chest: [['x', 8]] }) },
    stance(1),
  ],
};

/** The four paws of the run. The back is level, and the head looks to the front. */
const ON_ALL_FOURS: Partial<Pose> = { spine: [['x', 8]], chest: [['x', 4]], neck: [['x', -34]], head: [['x', -36]] };
const GALLOP_OPEN: FreeKey = {
  root: R(-0.34, 0, 88), pose: P({ ...ON_ALL_FOURS, hips: [['x', 80]], upperArmL: w(0.75, -0.65, -0.15), forearmL: w(0.6, -0.8, 0), upperArmR: w(0.6, -0.78, 0.15), forearmR: w(0.4, -0.9, 0), thighL: w(-0.35, -0.85, -0.3), shinL: w(-0.9, -0.4, 0), footL: w(-0.3, -0.95, 0), thighR: w(-0.55, -0.75, 0.3), shinR: w(-0.95, -0.3, 0), footR: w(-0.5, -0.86, 0) }),
};
const GALLOP_CLOSED: FreeKey = {
  root: R(-0.34, 0, 88), pose: P({ ...ON_ALL_FOURS, hips: [['x', 62]], spine: [['x', 22]], chest: [['x', 14]], upperArmL: w(-0.1, -0.98, -0.12), forearmL: w(-0.4, -0.9, 0), upperArmR: w(0.05, -0.98, 0.12), forearmR: w(-0.25, -0.96, 0), thighL: w(0.88, -0.42, -0.2), shinL: w(-0.35, -0.93, 0), footL: w(0.95, -0.28, 0), thighR: w(0.8, -0.55, 0.2), shinR: w(-0.5, -0.86, 0), footR: w(0.9, -0.4, 0) }),
};
/** The paws go under the target from the two sides. */
const SCOOP_GRIP: FreeKey = {
  root: R(-0.26, 0, 86), pose: P({ ...CROUCH, hips: [['x', 36]], spine: [['x', 28]], chest: [['x', 12]], neck: [['x', -28]], head: [['x', -28]], upperArmL: w(0.45, -0.82, -0.36), forearmL: w(0.72, -0.55, 0.4), handL: w(0.85, 0.4, 0.3), upperArmR: w(0.45, -0.82, 0.36), forearmR: w(0.72, -0.55, -0.4), handR: w(0.85, 0.4, -0.3) }),
};
const SALMON_SCOOP: MoveClip = {
  // The run is two bounds. The frame data makes it short or long.
  startup: [
    stance(0),
    { at: 0.24, root: R(-0.2, 0, 84), pose: GALLOP_CLOSED.pose },
    { at: 0.44, ...GALLOP_OPEN },
    { at: 0.62, ...GALLOP_CLOSED },
    { at: 0.8, ...GALLOP_OPEN },
  ],
  active: [{ at: 0, e: 'in', ...SCOOP_GRIP }],
  hold: {
    grip: [{ at: 0, ...SCOOP_GRIP }],
    hits: [],
    end: [
      { at: 0.4, e: 'out', root: R(-0.05, 0, 86), pose: P({ ...CROUCH, spine: [['x', 16]], chest: [['x', 8]], neck: [['x', -10]], head: [['x', -10]], ...hug(-0.12, 0.6) }) },
      { at: 0.75, root: R(0.1, 0, 88), pose: P({ ...ROOTED, hips: [['x', -7]], spine: [['x', -1]], chest: [['x', -1]], neck: [['x', 0]], head: [['x', -4]], ...hug(0.1, 0.6) }) },
      { at: 1, root: R(0.12, 0, 88), pose: P({ ...ROOTED, hips: [['x', -8]], spine: [['x', 4]], chest: [['x', 2]], neck: [['x', -6]], head: [['x', -8]], ...hug(0.18, 0.35) }) },
    ],
    after: [
      { at: 0.14, e: 'out', root: R(0.16, 0.02, 88), pose: P({ ...ROOTED, hips: [['x', -10]], spine: [['x', -4]], chest: [['x', -6]], neck: [['x', -10]], head: [['x', -14]], upperArmL: w(0.6, 0.75, -0.25), forearmL: w(0.4, 0.9, 0), upperArmR: w(0.6, 0.75, 0.25), forearmR: w(0.4, 0.9, 0) }) },
      { at: 0.55, root: R(0.08, 0, 72), pose: P({ ...ROOTED, ...PAWS_OPEN, spine: [['x', 12]] }) },
      stance(1),
    ],
  },
  // A miss: the paws slide over the floor.
  recovery: [
    { at: 0.25, e: 'out', root: R(-0.12, 0, 86), pose: P({ ...CROUCH, hips: [['x', 50]], spine: [['x', 26]], chest: [['x', 10]], neck: [['x', -28]], head: [['x', -28]], upperArmL: w(0.75, -0.62, -0.2), forearmL: w(0.65, -0.75, 0.1), upperArmR: w(0.75, -0.62, 0.2), forearmR: w(0.65, -0.75, -0.1) }) },
    { at: 0.65, root: R(0, 0, 72), pose: P({ ...CROUCH, ...PAWS_OPEN, spine: [['x', 24]], chest: [['x', 12]], neck: [['x', -10]], head: [['x', -8], ['y', 10]] }) },
    stance(1),
  ],
};

// --- the grabs in the air ---------------------------------------------------------------------------------------

/** Both paws go up to the front. The body is one long line from the heels to the paws. */
const CATCH_LEGS: Partial<Pose> = {
  thighL: w(0.3, -0.95, -0.12), shinL: w(-0.04, -1, 0), footL: w(0.9, -0.42, 0), thighR: w(-0.26, -0.96, 0.12), shinR: w(-0.3, -0.95, 0), footR: w(0.55, -0.8, 0.2),
};
const CATCH_REACH: FreeKey = {
  root: R(0.1, 0, 84), pose: P({ ...CATCH_LEGS, spine: [['x', 0]], chest: [['x', -4]], neck: [['x', -14]], head: [['x', -26]], upperArmL: w(0.55, 0.82, -0.2), forearmL: w(0.5, 0.86, 0.1), upperArmR: w(0.5, 0.85, 0.2), forearmR: w(0.45, 0.88, -0.1) }),
};
const CANOPY_CATCH: MoveClip = {
  startup: [
    stance(0),
    { at: 0.55, root: R(-0.02, 0, 74), pose: P({ ...CROUCH, spine: [['x', 20]], chest: [['x', 8]], neck: [['x', -26]], head: [['x', -30], ['y', 6]], upperArmL: w(0.45, -0.75, -0.45), forearmL: w(0.65, 0.7, -0.1), upperArmR: w(0.3, -0.78, 0.5), forearmR: w(0.6, 0.75, 0.1) }) },
  ],
  active: [{ at: 0, e: 'out', ...CATCH_REACH }],
  hold: {
    grip: [{ at: 0, ...CATCH_REACH }],
    hits: [],
    end: [
      // The weight comes into the paws, and the knees give.
      { at: 0.4, root: R(0.1, 0, 86), pose: P({ ...ROOTED, spine: [['x', 0]], chest: [['x', -6]], neck: [['x', -12]], head: [['x', -26]], upperArmL: w(0.4, 0.88, -0.26), forearmL: w(0.45, 0.88, 0.16), upperArmR: w(0.4, 0.88, 0.26), forearmR: w(0.45, 0.88, -0.16) }) },
      { at: 1, root: R(0.12, 0, 88), pose: P({ ...CATCH_LEGS, hips: [['x', -6]], spine: [['x', -4]], chest: [['x', -6]], neck: [['x', -8]], head: [['x', -22]], upperArmL: w(0.45, 0.88, -0.2), forearmL: w(0.42, 0.9, 0.14), upperArmR: w(0.45, 0.88, 0.2), forearmR: w(0.42, 0.9, -0.14) }) },
    ],
    // The paws follow the target down to the floor.
    after: [
      { at: 0.12, e: 'in', root: R(0.18, 0, 88), pose: P({ ...STEP_IN, spine: [['x', 20]], chest: [['x', 12]], neck: [['x', -6]], head: [['x', -4]], upperArmL: w(0.96, 0, -0.2), forearmL: w(0.96, -0.1, 0.1), upperArmR: w(0.96, 0, 0.2), forearmR: w(0.96, -0.1, -0.1) }) },
      { at: 0.28, e: 'out', root: R(0.2, 0, 88), pose: P({ ...CROUCH, hips: [['x', 26]], spine: [['x', 34]], chest: [['x', 18]], neck: [['x', -20]], head: [['x', -16]], upperArmL: w(0.55, -0.8, -0.2), forearmL: w(0.45, -0.88, 0.1), upperArmR: w(0.55, -0.8, 0.2), forearmR: w(0.45, -0.88, -0.1) }) },
      { at: 0.65, root: R(0.08, 0, 70), pose: P({ ...ROOTED, ...PAWS_OPEN, spine: [['x', 20]], chest: [['x', 10]] }) },
      stance(1),
    ],
  },
  recovery: [
    { at: 0.25, root: R(0.1, 0, 82), pose: P({ ...CATCH_LEGS, spine: [['x', 2]], chest: [['x', 0]], neck: [['x', -10]], head: [['x', -18]], upperArmL: w(0.6, 0.65, -0.1), forearmL: w(0.1, 0.8, 0.6), upperArmR: w(0.55, 0.68, 0.1), forearmR: w(0.1, 0.8, -0.6) }) },
    { at: 0.65, root: R(0.05, 0, 68), pose: P({ ...ROOTED, ...PAWS_OPEN, spine: [['x', 14]], chest: [['x', 6]] }) },
    stance(1),
  ],
};

const BOUGH_REACH: FreeKey = {
  root: R(0.04, -0.3, 84), pose: P({ hips: [['x', 14]], spine: [['x', 16]], chest: [['x', 8]], neck: [['x', -10]], head: [['x', -10]], ...hug(-0.2), thighL: w(0.3, -0.93, -0.2), shinL: w(-0.75, -0.65, 0), footL: w(-0.2, -0.97, 0), thighR: w(0.05, -0.97, 0.22), shinR: w(-0.85, -0.5, 0), footR: w(-0.4, -0.9, 0) }),
};
/** The hips go up over the target, and the head goes down beside it. The arms stay around it for the whole turn. */
const BOUGH_BREAKER: MoveClip = {
  startup: [
    airStart,
    { at: 0.55, root: R(-0.04, -0.2, 72), pose: P({ ...DANGLE, spine: [['x', 2]], chest: [['x', 0]], head: [['x', 6], ['y', 10]], upperArmL: w(0.4, 0.2, -0.88), forearmL: w(0.85, 0.3, -0.35), upperArmR: w(0.25, 0.15, 0.95), forearmR: w(0.8, 0.3, 0.5) }) },
  ],
  active: [{ at: 0, e: 'in', ...BOUGH_REACH }],
  hold: {
    grip: [{ at: 0, ...BOUGH_REACH }],
    hits: [],
    end: [
      { at: 0.5, e: 'lin', root: R(-0.16, 0, 88), pose: P({ hips: [['x', 84]], spine: [['x', 14]], chest: [['x', 8]], neck: [['x', -10]], head: [['x', -10]], upperArmL: w(0.05, -0.8, -0.55), forearmL: w(0.1, -0.85, 0.45), upperArmR: w(0.05, -0.8, 0.55), forearmR: w(0.1, -0.85, -0.45), thighL: w(-0.75, -0.6, -0.2), shinL: w(-0.95, 0.2, 0), footL: w(-0.9, 0.4, 0), thighR: w(-0.85, -0.45, 0.2), shinR: w(-0.95, 0.25, 0), footR: w(-0.9, 0.4, 0) }) },
      { at: 1, e: 'lin', root: R(-0.12, 0.1, 90), pose: P({ hips: [['x', 146]], spine: [['x', 12]], chest: [['x', 8]], neck: [['x', -6]], head: [['x', -4]], upperArmL: w(0.5, -0.3, -0.7), forearmL: w(0.7, 0, 0.5), upperArmR: w(0.5, -0.3, 0.7), forearmR: w(0.7, 0, -0.5), thighL: w(-0.4, 0.88, -0.2), shinL: w(-0.65, 0.75, 0), footL: w(-0.2, 0.97, 0), thighR: w(-0.6, 0.76, 0.2), shinR: w(-0.75, 0.65, 0), footR: w(-0.3, 0.95, 0) }) },
    ],
    // The turn goes on, and the feet come down first.
    after: [
      { at: 0.4, e: 'lin', root: R(-0.04, -0.2, 90), pose: P({ ...CURL, hips: [['x', 262]] }) },
      { at: 1, e: 'out', root: R(0, -0.08, 64), pose: { ...FALL_POSE, hips: [['x', 360]] } },
    ],
  },
  fall: [FALLING],
  recovery: LAND,
};

// --- throw and hypers -------------------------------------------------------------------------------------------

/** The paws take the shoulders of the target. The back turns to it, the hip goes in, and the turn sends it away. */
const WINDTHROW: MoveClip = {
  startup: [
    stance(0),
    { at: 0.5, root: R(0, 0, 66), pose: P({ ...ROOTED, spine: [['x', 10]], chest: [['x', 4]], head: [['x', 4], ['y', 12]], upperArmL: w(0.6, 0.1, -0.78), forearmL: w(0.75, 0.6, -0.1), upperArmR: w(0.4, 0.1, 0.9), forearmR: w(0.75, 0.6, 0.2) }) },
  ],
  active: [
    { at: 0, e: 'in', root: R(0, 0, 80), pose: P({ ...STEP_IN, spine: [['x', 12]], chest: [['x', 8]], head: [['y', 4]], ...hug(0.05, 0.4) }) },
  ],
  // The hold takes 22 ticks of the recovery. The paws let go at its end.
  recovery: [
    { at: 0.3, root: R(0.04, 0, 116), pose: P({ ...CROUCH, spine: [['x', 12]], chest: [['x', 6]], head: [['y', -24]], upperArmL: w(0.8, -0.25, -0.5), forearmL: w(0.92, 0.05, 0.35), upperArmR: w(0.25, -0.75, 0.5), forearmR: w(0.75, 0.4, -0.3) }) },
    { at: 0.72, root: R(0.02, 0, 158), pose: P({ ...CROUCH, spine: [['x', 16]], chest: [['x', 8]], neck: [['x', 4]], head: [['x', 6], ['y', -48]], upperArmL: w(0.7, 0.1, -0.7), forearmL: w(0.95, 0.12, 0.2), upperArmR: w(0.1, -0.85, 0.25), forearmR: w(0.6, 0.75, -0.1) }) },
    { at: 0.86, e: 'in', root: R(0.16, 0, 112), pose: P({ ...STEP_IN, spine: [['x', 22]], chest: [['x', 14]], head: [['x', -4], ['y', -20]], upperArmL: w(0.9, -0.05, -0.35), forearmL: w(0.96, 0.05, -0.1), upperArmR: w(0.92, -0.05, 0.25), forearmR: w(0.98, 0.05, 0.05) }) },
    stance(1),
  ],
};

/** The arms close on the target at the ribs, and the head is on its shoulder. */
const CRUSH_GRIP: FreeKey = {
  root: R(0.14, 0, 86), pose: P({ ...STEP_IN, spine: [['x', 16]], chest: [['x', 8]], neck: [['x', 2]], head: [['x', 2]], ...hug(-0.05, 0.45) }),
};
/** `lean` turns the body to one side in the squeeze, so two squeezes are not the same. */
const squeeze = (lean: number): HoldClip['hits'][number] => ({
  back: { e: 'out', root: R(0.02, 0, 86), pose: P({ ...ROOTED, hips: [['x', -8]], spine: [['x', 0]], chest: [['x', 0], ['y', -lean]], neck: [['x', 0]], head: [['x', -4]], ...hug(0.06, 0.35) }) },
  strike: { e: 'in', root: R(0.1, 0, 88), pose: P({ ...CROUCH, spine: [['x', 20], ['y', lean]], chest: [['x', 20], ['y', lean]], neck: [['x', 10]], head: [['x', 10], ['z', lean]], ...hug(0.02, 0.9) }) },
});
const HEARTWOOD_CRUSH: MoveClip = {
  // The first key holds in the freeze: the body stands at its full height, with the arms open wide.
  startup: [
    {
      at: 0, root: R(-0.06, 0, 62), pose: P({
        hips: [['x', -8]], spine: [['x', -8]], chest: [['x', -14]], neck: [['x', 2]], head: [['x', 4], ['y', 22]],
        upperArmL: w(0.4, 0.42, -0.82), forearmL: w(0.6, 0.72, -0.35), upperArmR: w(-0.15, 0.4, 0.9), forearmR: w(0.2, 0.75, 0.62),
        thighL: w(0.42, -0.9, -0.12), shinL: w(-0.06, -1, 0), footL: w(1, -0.28, 0), thighR: w(-0.34, -0.92, 0.18), shinR: w(-0.2, -0.98, 0), footR: w(0.8, -0.28, 0.5),
      }),
    },
    { at: 0.6, root: R(0.04, 0, 78), pose: P({ ...STEP_IN, spine: [['x', 8]], chest: [['x', 2]], head: [['y', 8]], upperArmL: w(0.7, 0, -0.7), forearmL: w(0.95, 0.15, -0.2), upperArmR: w(0.6, 0, 0.8), forearmR: w(0.95, 0.15, 0.2) }) },
  ],
  active: [{ at: 0, e: 'in', ...CRUSH_GRIP }],
  hold: {
    grip: [{ at: 0, ...CRUSH_GRIP }],
    hits: [squeeze(7), squeeze(-7)],
    end: [
      // The body stands still for a moment, as a tree does after the last cut. Then it tips.
      { at: 0.5, root: R(0.02, 0, 88), pose: P({ ...ROOTED, hips: [['x', -14]], spine: [['x', -6]], chest: [['x', -6]], neck: [['x', 0]], head: [['x', -6]], ...hug(0.16, 0.7) }) },
      { at: 1, e: 'in', root: R(0.04, 0, 90), pose: P({ hips: [['x', 26]], spine: [['x', 4]], chest: [['x', 4]], neck: [['x', -6]], head: [['x', -6]], ...hug(-0.25, 0.6), thighL: w(-0.3, -0.95, -0.12), shinL: w(-0.42, -0.9, 0), footL: w(0.75, -0.66, 0), thighR: w(-0.38, -0.92, 0.12), shinR: w(-0.46, -0.88, 0), footR: w(0.72, -0.7, 0.05) }) },
    ],
    after: [
      { at: 0.12, e: 'in', root: R(-0.1, 0, 90), pose: P({ hips: [['x', 86]], spine: [['x', 0]], chest: [['x', -2]], neck: [['x', -16]], head: [['x', -18]], upperArmL: d(0.75, 0.6, 0.25), forearmL: d(0, 0.98, 0.2), upperArmR: d(-0.75, 0.6, 0.25), forearmR: d(0, 0.98, 0.2), thighL: d(0.18, -0.98, 0), shinL: d(0.06, -1, -0.04), footL: d(0, -0.95, 0.3), thighR: d(-0.18, -0.98, 0), shinR: d(-0.06, -1, -0.04), footR: d(0, -0.95, 0.3) }) },
      { at: 0.4, root: R(-0.1, 0, 90), pose: P({ hips: [['x', 88]], spine: [['x', -2]], chest: [['x', -6]], neck: [['x', -22]], head: [['x', -26]], upperArmL: d(0.85, 0.35, 0.3), forearmL: d(-0.1, 0.95, 0.2), upperArmR: d(-0.85, 0.35, 0.3), forearmR: d(0.1, 0.95, 0.2), thighL: d(0.2, -0.98, 0.02), shinL: d(0.08, -1, -0.04), footL: d(0, -0.95, 0.3), thighR: d(-0.2, -0.98, 0.02), shinR: d(-0.08, -1, -0.04), footR: d(0, -0.95, 0.3) }) },
      // The paws push the body up, and one foot comes under it.
      { at: 0.7, root: R(0, 0, 80), pose: P({ ...CROUCH, hips: [['x', 34]], spine: [['x', 32]], chest: [['x', 16]], neck: [['x', -18]], head: [['x', -18]], upperArmL: w(0.4, -0.88, -0.25), forearmL: w(0.2, -0.98, 0), upperArmR: w(0.35, -0.88, 0.3), forearmR: w(0.15, -0.98, 0) }) },
      stance(1),
    ],
  },
  recovery: [
    { at: 0.2, root: R(0.22, 0, 88), pose: P({ ...STEP_IN, spine: [['x', 32]], chest: [['x', 20]], neck: [['x', 4]], head: [['x', 8]], upperArmL: w(0.65, -0.6, 0), forearmL: w(0.3, -0.1, 0.95), upperArmR: w(0.65, -0.6, 0), forearmR: w(0.3, 0, -0.95) }) },
    { at: 0.6, root: R(0.1, 0, 72), pose: P({ ...CROUCH, ...PAWS_OPEN, spine: [['x', 28]], chest: [['x', 14]], head: [['x', 4], ['y', 10]] }) },
    stance(1),
  ],
};

// The next two clips are first clips. A later task makes the real ones.
/** The arms go straight out to the sides, and the legs turn with the body. `front` is the leg that steps: 1 is the far leg. */
const sawBody = (front: 1 | -1): Pose => P({
  ...LOG_ARMS, spine: [['x', 10]], chest: [['x', 6]], neck: [['x', -6]], head: [['x', -6]],
  thighL: d(0.3, -0.92, 0.28 * front), shinL: d(0.08, -0.98, -0.2), footL: d(0.15, -0.28, 0.95), thighR: d(-0.3, -0.92, -0.28 * front), shinR: d(-0.08, -0.98, -0.2), footR: d(-0.15, -0.28, 0.95),
});
/** The two turns of the hyper, in degrees. The stance after them is the same stance, two turns on. */
const TURNS = 720;
/** Two turns with the arms out while the body walks. Then both arms come up from below. */
const SAWMILL_SPIN: MoveClip = {
  startup: [
    {
      at: 0, root: R(-0.04, 0, 20), pose: P({
        ...CROUCH, spine: [['x', 12], ['y', -14]], chest: [['x', 6], ['y', -20]], head: [['y', 40]],
        upperArmL: d(0.95, -0.25, 0.2), forearmL: d(0.9, 0, 0.4), upperArmR: d(-0.95, -0.25, -0.1), forearmR: d(-0.95, -0.1, 0.2),
      }),
    },
  ],
  // At a yaw of 180 degrees, the near arm points to the front.
  active: [
    { at: 0, e: 'lin', root: R(0.02, 0, 160), pose: sawBody(1) },
    { at: 1, e: 'lin', root: R(0.03, 0, 215), pose: sawBody(1) },
  ],
  more: [
    [
      { at: 0, e: 'lin', root: R(0.05, 0, 520), pose: sawBody(-1) },
      { at: 1, e: 'lin', root: R(0.06, 0, 575), pose: sawBody(-1) },
    ],
  ],
  last: [
    {
      at: 0, e: 'in', root: R(0.12, 0, 84 + TURNS), pose: P({
        ...STEP_IN, spine: [['x', 20]], chest: [['x', 12]], neck: [['x', -10]], head: [['x', -10]],
        upperArmL: w(0.75, -0.6, -0.3), forearmL: w(0.95, -0.2, 0.1), upperArmR: w(0.75, -0.6, 0.3), forearmR: w(0.95, -0.2, -0.1),
      }),
    },
    {
      at: 1, e: 'out', root: R(0.16, 0, 88 + TURNS), pose: P({
        ...ROOTED, spine: [['x', -2]], chest: [['x', -4]], neck: [['x', -6]], head: [['x', -8]],
        upperArmL: w(0.95, 0.05, -0.25), forearmL: w(0.95, 0.25, 0.1), upperArmR: w(0.95, 0.05, 0.25), forearmR: w(0.95, 0.25, -0.1),
      }),
    },
  ],
  recovery: [
    { at: 0.35, root: R(0.12, 0, 78 + TURNS), pose: P({ ...ROOTED, spine: [['x', -4]], chest: [['x', -4]], head: [['x', -4]], upperArmL: w(0.5, 0.75, -0.4), forearmL: w(0.2, 0.95, 0), upperArmR: w(0.45, 0.75, 0.45), forearmR: w(0.15, 0.95, 0) }) },
    { at: 0.7, root: R(0.05, 0, 66 + TURNS), pose: P({ ...ROOTED, ...PAWS_OPEN, spine: [['x', 16]], chest: [['x', 8]] }) },
    { at: 1, root: R(0, 0, 55 + TURNS), pose: P() },
  ],
};

/** The arms are open wide in front of the run. `front` is the leg that is in front: 1 is the far leg. */
const stackRun = (front: 1 | -1): Pose => {
  const [fore, foreShin, rear, rearShin] = [w(0.8, -0.58, 0), w(-0.15, -0.98, 0), w(-0.45, -0.88, 0), w(-0.85, -0.5, 0)];
  const legs: Partial<Pose> = front > 0 ? { thighL: fore, shinL: foreShin, thighR: rear, shinR: rearShin } : { thighR: fore, shinR: foreShin, thighL: rear, shinL: rearShin };
  return P({
    ...legs, spine: [['x', 20]], chest: [['x', 8]], neck: [['x', -12]], head: [['x', -12]],
    upperArmL: w(0.55, -0.1, -0.82), forearmL: w(0.9, 0.2, -0.35), upperArmR: w(0.5, -0.1, 0.85), forearmR: w(0.9, 0.2, 0.4),
  });
};
const STACK_GRIP: FreeKey = {
  root: R(0.04, 0, 86), pose: P({ ...STEP_IN, spine: [['x', 20]], chest: [['x', 8]], neck: [['x', -6]], head: [['x', -6]], ...hug(-0.1, 0.5) }),
};
/** The arms lift the target. Then the back and the knees slam it down to one side. */
const slam = (side: number): HoldClip['hits'][number] => ({
  back: { e: 'out', root: R(0.04, 0, 86), pose: P({ ...ROOTED, hips: [['x', -8]], spine: [['x', -4]], chest: [['x', -4], ['y', -side]], neck: [['x', 0]], head: [['x', -4]], ...hug(0.4, 0.3) }) },
  strike: { e: 'in', root: R(0, 0, 86), pose: P({ ...CROUCH, spine: [['x', 26], ['y', side]], chest: [['x', 14], ['y', side]], neck: [['x', -10]], head: [['x', -8]], ...hug(-0.35, 0.4) }) },
});
/** A heavy run with open arms, a lift, and one slam after the other to the two sides. The last slam comes with a jump. */
const CORDWOOD_STACK: MoveClip = {
  startup: [
    {
      at: 0, root: R(-0.08, 0, 68), pose: P({
        ...CROUCH, spine: [['x', 22]], chest: [['x', 8]], neck: [['x', -12]], head: [['x', -12], ['y', 10]],
        upperArmL: w(0.1, -0.35, -0.93), forearmL: w(0.65, 0.35, -0.65), upperArmR: w(-0.2, -0.35, 0.9), forearmR: w(0.55, 0.35, 0.75),
      }),
    },
  ],
  active: [
    { at: 0, e: 'lin', root: R(0.02, 0, 84), pose: stackRun(1) },
    { at: 0.5, e: 'lin', root: R(0.02, 0, 84), pose: stackRun(-1) },
    { at: 1, e: 'lin', root: R(0.02, 0, 84), pose: stackRun(1) },
  ],
  hold: {
    grip: [{ at: 0, ...STACK_GRIP }],
    hits: [slam(12), slam(-12)],
    end: [
      {
        at: 0.55, e: 'out', root: R(0, 0.22, 88), pose: P({
          hips: [['x', -8]], spine: [['x', -4]], chest: [['x', -4]], neck: [['x', 0]], head: [['x', -6]], ...hug(0, 0.3),
          thighL: w(0.6, -0.78, -0.2), shinL: w(-0.6, -0.8, 0), footL: w(0.1, -1, 0), thighR: w(0.35, -0.9, 0.22), shinR: w(-0.7, -0.7, 0), footR: w(-0.1, -1, 0),
        }),
      },
      { at: 1, e: 'in', root: R(0, 0, 88), pose: P({ ...CROUCH, spine: [['x', 28]], chest: [['x', 16]], neck: [['x', -10]], head: [['x', -10]], ...hug(-0.4, 0.4) }) },
    ],
    after: [
      { at: 0.12, e: 'out', root: R(0.08, 0, 88), pose: P({ ...CROUCH, hips: [['x', 26]], spine: [['x', 34]], chest: [['x', 20]], neck: [['x', -20]], head: [['x', -20]], upperArmL: w(0.6, -0.76, -0.25), forearmL: w(0.55, -0.82, 0), upperArmR: w(0.6, -0.76, 0.25), forearmR: w(0.55, -0.82, 0) }) },
      { at: 0.55, root: R(0.06, 0, 74), pose: P({ ...CROUCH, ...PAWS_OPEN, spine: [['x', 26]], chest: [['x', 12]], neck: [['x', -10]], head: [['x', -8], ['y', 8]] }) },
      stance(1),
    ],
  },
  recovery: [
    { at: 0.22, root: R(0.16, 0, 86), pose: P({ ...STEP_IN, spine: [['x', 32]], chest: [['x', 16]], head: [['x', 4]], upperArmL: w(0.65, -0.6, -0.1), forearmL: w(0.4, -0.2, 0.9), upperArmR: w(0.65, -0.6, 0.1), forearmR: w(0.4, -0.1, -0.9) }) },
    { at: 0.62, root: R(0.08, 0, 70), pose: P({ ...CROUCH, ...PAWS_OPEN, spine: [['x', 24]], chest: [['x', 12]] }) },
    stance(1),
  ],
};

/** By move id. */
export const GRAPPLER_MOVE_CLIPS: MoveClips = {
  'cuff': CUFF,
  'root-kick': ROOT_KICK,
  'heavy-mitt': HEAVY_MITT,
  'trunk-knee': TRUNK_KNEE,
  'log-swing': LOG_SWING,
  'felling-kick': FELLING_KICK,
  'air-cuff': AIR_CUFF,
  'knot-knee': KNOT_KNEE,
  'branch-swat': BRANCH_SWAT,
  'belly-press': BELLY_PRESS,
  'double-mitt': DOUBLE_MITT,
  'den-drop': DEN_DROP,
  'shoulder-hoist': SHOULDER_HOIST,
  'rolling-log': ROLLING_LOG,
  'deadfall-drop-l': DEADFALL_DROP,
  'deadfall-drop-m': DEADFALL_DROP,
  'deadfall-drop-h': DEADFALL_DROP,
  'long-haul-l': LONG_HAUL,
  'long-haul-m': LONG_HAUL,
  'long-haul-h': LONG_HAUL,
  'salmon-scoop-l': SALMON_SCOOP,
  'salmon-scoop-m': SALMON_SCOOP,
  'salmon-scoop-h': SALMON_SCOOP,
  'canopy-catch-l': CANOPY_CATCH,
  'canopy-catch-m': CANOPY_CATCH,
  'canopy-catch-h': CANOPY_CATCH,
  'bough-breaker-l': BOUGH_BREAKER,
  'bough-breaker-m': BOUGH_BREAKER,
  'bough-breaker-h': BOUGH_BREAKER,
  'windthrow': WINDTHROW,
  'heartwood-crush': HEARTWOOD_CRUSH,
  'sawmill-spin': SAWMILL_SPIN,
  'cordwood-stack': CORDWOOD_STACK,
};
