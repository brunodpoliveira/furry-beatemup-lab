// The clip of each move of the style `shadow`. Pure data. Task 0610 wrote these poses for this game.
// The brief is the column "What the body does" in `docs/styles/shadow.md`, section 3.
// The light, the medium and the heavy form of a special share one clip. Their frame data makes them different.
// The poses use only the parts that each biped has. No key moves the tail: it follows the hips.
// A turn goes on to the end of its move: the last yaw is the yaw of the stance plus full turns, so the body never turns back.
// The limbs of a turn have directions in the body frame (`d`), so they go around with the body.

import type { Pose } from '../rig/sampler.ts';
import type { HoldClip, MoveClip, MoveClips, Part, PartKey } from './clip.ts';
import { d, inFloor, P, R, w } from './pose.ts';
import { DRIFT, DRIFT_ROOT } from './statuses.ts';

/** The stance at the start (`at: 0`) or at the end (`at: 1`) of a move, after a number of full turns. */
const stance = (at: number, turns = 0): PartKey => ({ at, root: R(0, 0, 55 + 360 * turns), pose: P() });

// --- parts that more than one move uses -------------------------------------------------------------------------

/** The heels are off the floor, and the feet are near to each other. */
const ON_TOES: Partial<Pose> = {
  thighL: w(0.5, -0.86, -0.08), shinL: w(-0.28, -0.96, 0), footL: w(0.85, -0.52, 0),
  thighR: w(-0.3, -0.94, 0.12), shinR: w(-0.62, -0.78, 0), footR: w(0.6, -0.78, 0.15),
};
/** The hips are almost at the heels. */
const LOW: Partial<Pose> = {
  thighL: w(0.93, -0.34, -0.12), shinL: w(-0.5, -0.86, 0), footL: w(1, -0.28, 0),
  thighR: w(0.3, -0.85, 0.42), shinR: w(-0.95, -0.28, 0.05), footR: w(0.35, -0.93, 0.1),
};
/** A long, flat step. The rear leg is straight. */
const LONG_STEP: Partial<Pose> = {
  thighL: w(0.86, -0.5, -0.1), shinL: w(-0.05, -1, 0), footL: w(1, -0.28, 0),
  thighR: w(-0.72, -0.68, 0.12), shinR: w(-0.82, -0.55, 0.04), footR: w(0.5, -0.82, 0.15),
};
const LEAD_PAW_HOME: Partial<Pose> = { upperArmL: d(0.4, -0.9, -0.05), forearmL: d(-0.05, 0.55, 0.85) };
const REAR_PAW_HOME: Partial<Pose> = { upperArmR: d(-0.4, -0.9, -0.05), forearmR: d(0.05, 0.55, 0.85) };
/** Both arms trail behind the body. */
const ARMS_TRAIL: Partial<Pose> = {
  upperArmL: w(-0.6, -0.55, -0.55), forearmL: w(-0.85, -0.15, -0.4), upperArmR: w(-0.65, -0.55, 0.5), forearmR: w(-0.9, -0.1, 0.35),
};

// --- ground normals ---------------------------------------------------------------------------------------------

/** The paw goes out from the chest with a loose wrist. The claws snap up at the end. */
const DUSK_FLICK: MoveClip = {
  startup: [
    stance(0),
    { at: 0.5, root: R(-0.02, 0, 66), pose: P({ ...ON_TOES, ...REAR_PAW_HOME, chest: [['x', 4], ['y', 10]], head: [['y', 12]], upperArmL: w(0.55, -0.55, -0.6), forearmL: w(-0.3, 0.75, 0.55), handL: w(-0.3, -0.7, 0.6) }) },
  ],
  active: [
    { at: 0, e: 'out', root: R(0.05, 0, 72), pose: P({ ...ON_TOES, ...REAR_PAW_HOME, spine: [['x', 8]], chest: [['x', 6], ['y', -26]], head: [['y', 32]], upperArmL: w(0.93, -0.28, -0.1), forearmL: w(0.99, 0.02, 0), handL: w(0.85, -0.5, 0) }) },
    { at: 1, root: R(0.05, 0, 72), pose: P({ ...ON_TOES, ...REAR_PAW_HOME, spine: [['x', 8]], chest: [['x', 6], ['y', -28]], head: [['y', 34]], upperArmL: w(0.9, -0.38, -0.1), forearmL: w(0.96, 0.22, -0.05), handL: w(0.5, 0.86, -0.1) }) },
  ],
  recovery: [
    { at: 0.45, root: R(0.01, 0, 62), pose: P({ ...ON_TOES, ...REAR_PAW_HOME, upperArmL: w(0.65, -0.7, -0.3), forearmL: w(0.45, 0.85, 0.2) }) },
    stance(1),
  ],
};

/** The knee comes up, and the foot comes down in front of the body. */
const STAMP_BODY: Partial<Pose> = {
  spine: [['x', 12]], chest: [['x', 10], ['y', 8]], head: [['x', 10], ['y', 12]],
  upperArmL: w(0.25, -0.6, -0.75), forearmL: w(0.55, 0.45, -0.7), upperArmR: w(-0.3, -0.65, 0.7), forearmR: w(0.35, 0.4, 0.85),
  thighR: w(-0.02, -1, 0.08), shinR: w(-0.32, -0.95, 0), footR: w(0.75, -0.5, 0.4),
};
const SHADE_STAMP: MoveClip = {
  startup: [
    stance(0),
    { at: 0.6, root: R(0, 0, 68), pose: P({ ...STAMP_BODY, spine: [['x', 4]], thighL: w(0.88, 0.2, -0.08), shinL: w(0.05, -0.99, 0), footL: w(0.9, 0.4, 0) }) },
  ],
  active: [
    { at: 0, e: 'in', root: R(0.1, 0, 74), pose: P({ ...STAMP_BODY, thighL: w(0.84, -0.54, -0.04), shinL: w(0.42, -0.9, 0), footL: w(0.95, 0.3, 0) }) },
    { at: 1, root: R(0.12, 0, 76), pose: P({ ...STAMP_BODY, spine: [['x', 18]], thighL: w(0.82, -0.57, -0.02), shinL: w(0.34, -0.94, 0), footL: w(1, -0.1, 0) }) },
  ],
  recovery: [
    { at: 0.45, root: R(0.06, 0, 66), pose: P({ ...ON_TOES, spine: [['x', 12]], thighL: w(0.75, -0.6, -0.05), shinL: w(-0.55, -0.82, 0), footL: w(0.8, -0.5, 0) }) },
    stance(1),
  ],
};

/** One level line from the near side to the far side. The arm stays long. */
const SLIVER_CLAW: MoveClip = {
  startup: [
    stance(0),
    { at: 0.6, root: R(-0.04, 0, 34), pose: P({ ...ON_TOES, ...LEAD_PAW_HOME, spine: [['x', 6], ['y', -8]], chest: [['x', 2], ['y', -26]], head: [['y', 60]], upperArmR: w(-0.55, 0.05, 0.85), forearmR: w(0.1, 0.35, 0.92), handR: w(-0.2, 0.7, 0.7) }) },
  ],
  active: [
    { at: 0, e: 'in', root: R(0.12, 0, 72), pose: P({ ...LONG_STEP, ...LEAD_PAW_HOME, spine: [['x', 10], ['y', 8]], chest: [['x', 4], ['y', 20]], head: [['y', -14]], upperArmR: w(0.95, -0.08, 0.28), forearmR: w(0.95, 0.04, 0.22), handR: w(0.95, 0, -0.2) }) },
    { at: 1, e: 'lin', root: R(0.14, 0, 92), pose: P({ ...LONG_STEP, ...LEAD_PAW_HOME, spine: [['x', 12], ['y', 12]], chest: [['x', 4], ['y', 32]], head: [['y', -44]], upperArmR: w(0.8, -0.1, -0.55), forearmR: w(0.66, 0, -0.75), handR: w(0.3, 0, -0.95) }) },
  ],
  recovery: [
    { at: 0.3, e: 'out', root: R(0.12, 0, 90), pose: P({ ...LONG_STEP, ...LEAD_PAW_HOME, spine: [['x', 12], ['y', 10]], chest: [['x', 6], ['y', 30]], head: [['y', -40]], upperArmR: w(0.4, -0.35, -0.85), forearmR: w(-0.15, -0.15, -0.98) }) },
    { at: 0.65, root: R(0.05, 0, 66), pose: P({ ...ON_TOES, spine: [['x', 10]], chest: [['x', 6], ['y', 8]], head: [['y', 8]], upperArmR: d(0.05, -0.75, 0.65), forearmR: d(0.4, 0.5, 0.75) }) },
    stance(1),
  ],
};

/** The back turns to the camera, and the near leg snaps out from the hip. The body leans away from it. */
const VEIL_BODY: Partial<Pose> = {
  hips: [['z', -14]], spine: [['z', -18]], chest: [['x', 4], ['z', -14]], neck: [['z', 20]], head: [['z', 16], ['y', -62], ['x', 6]],
  upperArmL: d(0.5, -0.8, 0.3), forearmL: d(-0.2, 0.5, 0.85), upperArmR: d(-0.7, -0.6, 0.35), forearmR: d(-0.35, 0.7, 0.6),
  thighL: w(-0.08, -0.99, -0.1), shinL: w(-0.14, -0.99, 0.04), footL: w(-0.15, -0.3, -0.95),
};
const VEIL_KICK: MoveClip = {
  startup: [
    stance(0),
    { at: 0.62, root: R(0.06, 0, 136), pose: P({ ...VEIL_BODY, spine: [['z', -6]], chest: [['x', 8], ['z', -4]], head: [['y', -46]], thighR: w(0.82, 0.12, 0.3), shinR: w(-0.6, -0.72, -0.2), footR: w(0.3, -0.7, -0.6) }) },
  ],
  active: [
    { at: 0, e: 'out', root: R(0.14, 0, 164), pose: P({ ...VEIL_BODY, thighR: w(0.99, 0.04, 0.05), shinR: w(1, 0.08, 0), footR: w(0.35, 0.3, -0.88) }) },
    { at: 1, root: R(0.16, 0, 168), pose: P({ ...VEIL_BODY, hips: [['z', -17]], thighR: w(0.99, 0.08, 0.05), shinR: w(1, 0.12, 0), footR: w(0.35, 0.3, -0.88) }) },
  ],
  recovery: [
    { at: 0.28, root: R(0.12, 0, 148), pose: P({ ...VEIL_BODY, spine: [['z', -8]], head: [['y', -52]], thighR: w(0.88, 0.05, 0.2), shinR: w(-0.35, -0.9, -0.1), footR: w(0.5, -0.6, -0.5) }) },
    { at: 0.62, root: R(0.08, 0, 92), pose: P({ ...ON_TOES, spine: [['x', 12]], head: [['y', -8]], thighR: w(0.25, -0.95, 0.12), shinR: w(-0.7, -0.7, 0), footR: w(0.6, -0.78, 0) }) },
    stance(1),
  ],
};

/** The palm starts at the hip and goes up in front of the chest. The hand bends back, so its base hits. */
const ECLIPSE_PALM: MoveClip = {
  startup: [
    stance(0),
    { at: 0.6, root: R(-0.02, 0, 42), pose: P({ ...LOW, spine: [['x', 20], ['y', -8]], chest: [['x', 8], ['y', -20]], neck: [['x', -10]], head: [['x', -8], ['y', 50]], upperArmL: w(0.75, -0.45, -0.4), forearmL: w(0.75, 0.6, 0.1), upperArmR: w(-0.72, -0.66, 0.25), forearmR: w(0.5, -0.8, 0.3), handR: w(0.2, -0.3, 0.9) }) },
  ],
  active: [
    { at: 0, e: 'in', root: R(0.2, 0, 78), pose: P({ ...LONG_STEP, ...LEAD_PAW_HOME, spine: [['x', 8], ['y', 10]], chest: [['x', 0], ['y', 28]], head: [['y', -22]], upperArmR: w(0.92, -0.32, 0.12), forearmR: w(0.86, 0.5, 0), handR: w(-0.1, 0.99, 0) }) },
    { at: 1, e: 'out', root: R(0.26, 0, 86), pose: P({ ...LONG_STEP, ...LEAD_PAW_HOME, spine: [['x', -2], ['y', 12]], chest: [['x', -6], ['y', 32]], head: [['x', -8], ['y', -34]], upperArmR: w(0.9, 0.25, 0.08), forearmR: w(0.72, 0.68, 0), handR: w(-0.25, 0.96, 0) }) },
  ],
  recovery: [
    { at: 0.28, root: R(0.24, 0, 84), pose: P({ ...LONG_STEP, ...LEAD_PAW_HOME, spine: [['x', 4], ['y', 10]], chest: [['x', 0], ['y', 26]], head: [['x', -4], ['y', -28]], upperArmR: w(0.85, -0.2, 0.2), forearmR: w(0.62, 0.78, 0), handR: w(0.5, 0.86, 0) }) },
    { at: 0.65, root: R(0.09, 0, 66), pose: P({ ...ON_TOES, spine: [['x', 14]], chest: [['x', 8]], head: [['y', 12]], upperArmR: d(-0.35, -0.9, 0.2), forearmR: d(0.1, 0.2, 0.97) }) },
    stance(1),
  ],
};

/** The rear leg stands, and the front leg comes around with the heel first. */
const HEEL_BODY: Partial<Pose> = {
  hips: [['z', 20]], spine: [['z', 16]], chest: [['x', 4], ['z', 10]], neck: [['z', -20]], head: [['z', -16], ['y', 58], ['x', 6]],
  upperArmL: d(0.8, -0.4, -0.35), forearmL: d(0.6, 0.35, -0.7), upperArmR: d(-0.7, -0.5, 0.4), forearmR: d(0, 0.35, 0.93),
  thighR: w(-0.1, -0.99, 0.02), shinR: w(-0.1, -0.99, 0.02), footR: w(0.1, -0.5, 0.85),
};
const MIDNIGHT_HEEL: MoveClip = {
  startup: [
    stance(0),
    { at: 0.42, root: R(0.02, 0, 168), pose: P({ ...ON_TOES, spine: [['x', 16]], chest: [['x', 10], ['y', 14]], head: [['y', 34]], upperArmL: d(0.1, -0.7, 0.7), forearmL: d(-0.6, 0.2, 0.75), upperArmR: d(-0.1, -0.7, 0.7), forearmR: d(0.6, 0.2, 0.75) }) },
    { at: 0.78, e: 'lin', root: R(0.08, 0, 286), pose: P({ ...HEEL_BODY, spine: [['z', 6]], thighL: w(-0.05, -0.55, 0.83), shinL: w(-0.7, -0.35, 0.6), footL: w(-0.2, -0.8, 0.5) }) },
  ],
  active: [
    { at: 0, e: 'lin', root: R(0.14, 0, 346), pose: P({ ...HEEL_BODY, thighL: w(0.9, 0.3, 0.28), shinL: w(0.93, 0.32, 0.12), footL: w(0.25, 0.9, 0.3) }) },
    { at: 1, e: 'lin', root: R(0.18, 0, 384), pose: P({ ...HEEL_BODY, head: [['z', -16], ['y', 34], ['x', 6]], thighL: w(0.86, 0.26, -0.42), shinL: w(0.78, 0.26, -0.56), footL: w(0.25, 0.9, -0.3) }) },
  ],
  recovery: [
    { at: 0.3, e: 'out', root: R(0.14, 0, 424), pose: P({ ...ON_TOES, spine: [['x', 14]], chest: [['x', 8], ['y', 14]], head: [['y', 4]], upperArmL: w(0.2, -0.6, -0.75), forearmL: w(0.5, 0, -0.85), thighL: w(0.55, -0.72, -0.4), shinL: w(-0.35, -0.92, -0.1), footL: w(0.85, -0.5, -0.1) }) },
    stance(1, 1),
  ],
};

// --- air normals ------------------------------------------------------------------------------------------------

/** The legs fold under the body. */
const FOLDED: Partial<Pose> = {
  thighL: w(0.88, -0.45, -0.12), shinL: w(-0.7, -0.7, 0), footL: w(0.1, -0.99, 0), thighR: w(0.6, -0.76, 0.2), shinR: w(-0.92, -0.38, 0), footR: w(-0.3, -0.95, 0),
};
const airStart: PartKey = { at: 0, root: R(0, -0.2, 62), pose: P({ ...FOLDED, ...LEAD_PAW_HOME, ...REAR_PAW_HOME, spine: [['x', 16]] }) };
/** The end of the air recovery. The fighter is then free in the air, so this is the pose of the fall. */
const free = (turns = 0): PartKey => ({ at: 1, root: { ...DRIFT_ROOT, yaw: DRIFT_ROOT.yaw + 360 * turns }, pose: DRIFT });
/** It lands on the toes and one paw. */
const land = (turns = 0): MoveClip['recovery'] => [
  {
    at: 0.35, e: 'out', root: R(0.02, 0, 60 + 360 * turns), pose: P({
      ...LOW, spine: [['x', 30]], chest: [['x', 14]], neck: [['x', -14]], head: [['x', -10], ['y', 18]],
      upperArmL: w(0.35, -0.7, -0.6), forearmL: w(0.65, -0.3, -0.6), upperArmR: w(0.35, -0.93, 0.15), forearmR: w(0.15, -0.98, 0.1),
    }),
  },
  stance(1, turns),
];

const AIR_FLICK: MoveClip = {
  startup: [airStart, { at: 0.55, root: R(-0.03, -0.3, 60), pose: P({ ...FOLDED, ...LEAD_PAW_HOME, spine: [['x', 20]], chest: [['x', 8], ['y', -12]], head: [['y', 30]], upperArmR: w(-0.25, -0.6, 0.75), forearmR: w(0.25, 0.85, 0.45), handR: w(-0.5, 0.6, 0.5) }) }],
  active: [
    { at: 0, e: 'out', root: R(0.04, -0.38, 76), pose: P({ ...FOLDED, ...LEAD_PAW_HOME, spine: [['x', 22]], chest: [['x', 8], ['y', 24]], head: [['x', -10], ['y', -10]], upperArmR: w(0.93, -0.3, 0.15), forearmR: w(0.98, -0.12, 0), handR: w(0.8, -0.6, 0) }) },
    { at: 1, root: R(0.05, -0.38, 78), pose: P({ ...FOLDED, ...LEAD_PAW_HOME, spine: [['x', 22]], chest: [['x', 8], ['y', 26]], head: [['x', -10], ['y', -12]], upperArmR: w(0.9, -0.42, 0.15), forearmR: w(0.97, 0.05, 0), handR: w(0.55, 0.83, 0) }) },
  ],
  fall: [free()],
  recovery: land(),
};

/** The body arches over the knee, and the arms go back. */
const KNEE_POSE = P({
  ...ARMS_TRAIL, hips: [['x', -10]], spine: [['x', 8]], chest: [['x', 10]], head: [['x', 8], ['y', 10]],
  thighL: w(0.9, -0.42, 0), shinL: w(-0.45, -0.89, 0), footL: w(-0.1, -0.99, 0), thighR: w(-0.55, -0.83, 0.08), shinR: w(-0.95, -0.3, 0), footR: w(-0.8, -0.6, 0),
});
const SHADE_KNEE: MoveClip = {
  startup: [airStart, { at: 0.55, root: R(-0.06, -0.2, 64), pose: P({ ...FOLDED, spine: [['x', 30]], chest: [['x', 12]], upperArmL: w(0.7, -0.2, -0.6), forearmL: w(0.8, 0.5, -0.1), upperArmR: w(0.6, -0.2, 0.7), forearmR: w(0.8, 0.5, 0.1) }) }],
  active: [
    { at: 0, e: 'out', root: R(0.12, -0.18, 82), pose: KNEE_POSE },
    { at: 1, root: R(0.16, -0.18, 82), pose: { ...KNEE_POSE, hips: [['x', -14]], thighL: w(0.93, -0.36, 0) } },
  ],
  fall: [free()],
  recovery: land(),
};

/** The claws go from over the shoulder down across the front. */
const AIR_SLIVER: MoveClip = {
  startup: [airStart, { at: 0.6, root: R(-0.04, -0.24, 44), pose: P({ ...FOLDED, ...LEAD_PAW_HOME, spine: [['x', 4]], chest: [['x', -4], ['y', -24]], head: [['y', 52]], upperArmR: w(-0.35, 0.6, 0.72), forearmR: w(-0.25, 0.95, 0.1), handR: w(-0.6, 0.75, 0) }) }],
  active: [
    { at: 0, e: 'in', root: R(0.06, -0.4, 74), pose: P({ ...FOLDED, ...LEAD_PAW_HOME, spine: [['x', 20]], chest: [['x', 8], ['y', 24]], head: [['x', -8], ['y', -14]], upperArmR: w(0.95, -0.05, 0.22), forearmR: w(0.98, -0.1, 0.05), handR: w(0.9, -0.4, 0) }) },
    { at: 1, e: 'out', root: R(0.1, -0.36, 90), pose: P({ ...FOLDED, ...LEAD_PAW_HOME, spine: [['x', 32]], chest: [['x', 14], ['y', 34]], head: [['x', -18], ['y', -40]], upperArmR: w(0.75, -0.6, -0.2), forearmR: w(0.62, -0.68, -0.35), handR: w(0.3, -0.85, -0.4) }) },
  ],
  fall: [free()],
  recovery: land(),
};

/** The rear leg is out from the hip, and it goes around with the body. */
const SPIN_POSE = P({
  hips: [['z', 8]], spine: [['x', 10]], chest: [['x', 8]], head: [['y', 24]],
  upperArmL: d(0.6, -0.55, 0.55), forearmL: d(-0.5, 0.2, 0.85), upperArmR: d(-0.75, -0.3, -0.55), forearmR: d(-0.6, 0.1, -0.8),
  thighR: d(-0.6, -0.28, 0.75), shinR: d(-0.55, -0.12, 0.82), footR: d(-0.35, 0.6, 0.72), thighL: d(0.12, -0.92, 0.36), shinL: d(0, -0.72, -0.7), footL: d(0, -0.95, -0.3),
});
const VEIL_SPIN: MoveClip = {
  startup: [airStart, { at: 0.55, root: R(-0.03, -0.22, 10), pose: P({ ...FOLDED, spine: [['x', 20], ['y', -10]], chest: [['x', 10], ['y', -26]], head: [['y', 60]], upperArmL: d(0.1, -0.6, 0.8), forearmL: d(-0.8, 0.1, 0.6), upperArmR: d(-0.1, -0.6, 0.8), forearmR: d(0.8, 0.1, 0.6) }) }],
  active: [
    { at: 0, e: 'lin', root: R(0.06, -0.2, 88), pose: SPIN_POSE },
    { at: 1, e: 'lin', root: R(0.06, -0.2, 206), pose: { ...SPIN_POSE, head: [['y', -10]] } },
  ],
  fall: [free(1)],
  recovery: land(1),
};

/** The back bends as a bow with the claws behind the head. Then the body folds over them. */
const ECLIPSE_DROP: MoveClip = {
  startup: [
    airStart,
    {
      at: 0.65, root: R(-0.04, -0.14, 78), pose: P({
        hips: [['x', 14]], spine: [['x', -20]], chest: [['x', -20]], neck: [['x', 8]], head: [['x', 14]],
        upperArmL: w(-0.35, 0.9, -0.25), forearmL: w(-0.8, 0.35, -0.3), upperArmR: w(-0.35, 0.9, 0.25), forearmR: w(-0.8, 0.35, 0.3),
        thighL: w(-0.45, -0.88, -0.1), shinL: w(-0.95, 0.05, 0), footL: w(-0.8, 0.5, 0), thighR: w(-0.55, -0.82, 0.12), shinR: w(-0.97, -0.05, 0), footR: w(-0.85, 0.4, 0),
      }),
    },
  ],
  active: [
    {
      at: 0, e: 'in', root: R(0.06, -0.38, 84), pose: P({
        ...FOLDED, spine: [['x', 20]], chest: [['x', 14]], neck: [['x', -10]], head: [['x', -8]],
        upperArmL: w(0.93, 0.15, -0.3), forearmL: w(0.98, -0.1, -0.1), handL: w(0.8, -0.6, 0), upperArmR: w(0.93, 0.15, 0.3), forearmR: w(0.98, -0.1, 0.1), handR: w(0.8, -0.6, 0),
      }),
    },
    {
      at: 1, e: 'out', root: R(0.08, -0.2, 84), pose: P({
        ...FOLDED, spine: [['x', 40]], chest: [['x', 28]], neck: [['x', -20]], head: [['x', -20]],
        upperArmL: w(0.55, -0.8, -0.25), forearmL: w(0.35, -0.93, -0.15), handL: w(0, -1, 0), upperArmR: w(0.55, -0.8, 0.25), forearmR: w(0.35, -0.93, 0.15), handR: w(0, -1, 0),
      }),
    },
  ],
  fall: [free()],
  recovery: land(),
};

/** The other leg stays under the body, and the arms are wide for the balance. */
const AXE_BODY: Partial<Pose> = {
  upperArmL: w(-0.2, -0.05, -0.98), forearmL: w(0.1, 0.45, -0.9), upperArmR: w(-0.35, -0.1, 0.95), forearmR: w(-0.1, 0.45, 0.9),
  thighL: w(-0.1, -0.99, -0.08), shinL: w(-0.75, -0.66, 0), footL: w(-0.4, -0.9, 0),
};
const MIDNIGHT_AXE: MoveClip = {
  startup: [
    airStart,
    { at: 0.68, root: R(-0.02, -0.14, 84), pose: P({ ...AXE_BODY, hips: [['x', -22]], spine: [['x', 10]], chest: [['x', 10]], head: [['x', 10], ['y', 4]], thighR: w(0.42, 0.9, 0.05), shinR: w(0.22, 0.97, 0), footR: w(-0.4, 0.9, 0) }) },
  ],
  active: [
    { at: 0, e: 'in', root: R(0.06, -0.12, 86), pose: P({ ...AXE_BODY, hips: [['x', -10]], spine: [['x', 16]], chest: [['x', 12]], head: [['x', 6], ['y', 2]], thighR: w(0.92, -0.36, 0.04), shinR: w(0.93, -0.35, 0), footR: w(0.45, 0.88, 0) }) },
    { at: 1, e: 'out', root: R(0.1, -0.12, 86), pose: P({ ...AXE_BODY, spine: [['x', 26]], chest: [['x', 16]], head: [['x', 0], ['y', 2]], thighR: w(0.42, -0.9, 0.04), shinR: w(0.36, -0.93, 0), footR: w(0.95, -0.2, 0) }) },
  ],
  fall: [free()],
  recovery: land(),
};

// --- command normals --------------------------------------------------------------------------------------------

/** The far paw goes from the floor to over the head. The body comes up from the crouch to the toes behind it. */
const MOONRISE_CLAW: MoveClip = {
  startup: [
    stance(0),
    {
      at: 0.62, root: R(0, 0, 96), pose: P({
        ...LOW, spine: [['x', 34], ['y', 10]], chest: [['x', 18], ['y', 24]], neck: [['x', -18]], head: [['x', -18], ['y', -30]],
        upperArmL: w(-0.05, -0.9, -0.4), forearmL: w(-0.2, -0.95, -0.2), handL: w(0.4, -0.9, 0), upperArmR: w(-0.5, -0.55, 0.65), forearmR: w(-0.55, 0.35, 0.75),
      }),
    },
  ],
  active: [
    {
      at: 0, e: 'in', root: R(0.1, 0, 72), pose: P({
        ...LONG_STEP, spine: [['x', 16]], chest: [['x', 8], ['y', -8]], neck: [['x', -10]], head: [['x', -10], ['y', 18]],
        upperArmL: w(0.9, -0.4, -0.15), forearmL: w(0.95, 0.2, 0), handL: w(0.75, 0.65, 0), upperArmR: w(-0.55, -0.7, 0.45), forearmR: w(-0.4, -0.5, 0.75),
      }),
    },
    {
      at: 1, e: 'out', root: R(0.12, 0.03, 40), pose: P({
        spine: [['x', -10], ['y', -8]], chest: [['x', -12], ['y', -20]], neck: [['x', -4]], head: [['x', -14], ['y', 46]],
        upperArmL: w(0.4, 0.9, -0.05), forearmL: w(0.15, 0.98, 0), handL: w(-0.25, 0.96, 0), upperArmR: w(-0.6, -0.7, 0.4), forearmR: w(-0.8, -0.5, 0.25),
        thighL: w(0.22, -0.97, -0.05), shinL: w(-0.1, -0.99, 0), footL: w(0.45, -0.9, 0), thighR: w(-0.25, -0.96, 0.1), shinR: w(-0.3, -0.95, 0), footR: w(0.3, -0.95, 0.1),
      }),
    },
  ],
  recovery: [
    {
      at: 0.3, root: R(0.1, 0, 42), pose: P({
        ...ON_TOES, spine: [['x', -4]], chest: [['x', -6], ['y', -18]], head: [['x', -10], ['y', 44]], upperArmL: w(0.1, 0.9, -0.42), forearmL: w(-0.35, 0.93, -0.1), upperArmR: w(-0.4, -0.85, 0.35), forearmR: w(0.1, -0.6, 0.8),
      }),
    },
    { at: 0.68, root: R(0.04, 0, 52), pose: P({ ...LOW, spine: [['x', 18]], chest: [['x', 8]], upperArmL: d(0.55, -0.5, 0.65), forearmL: d(0.1, 0.3, 0.95) }) },
    stance(1),
  ],
};

/** The body lies back on the near hip and the near paw. The far leg is long, with the foot first. */
const SLIDE_POSE = P({
  hips: [['x', -56]], spine: [['x', 20]], chest: [['x', 18]], neck: [['x', 10]], head: [['x', 14], ['y', 8]],
  upperArmL: w(0.25, 0.45, -0.85), forearmL: w(0.5, 0.75, -0.4), upperArmR: w(-0.72, -0.62, 0.3), forearmR: w(-0.62, -0.77, 0.15), handR: w(-0.95, -0.2, 0.2),
  thighL: w(0.98, 0.02, -0.08), shinL: w(0.99, -0.12, 0), footL: w(0.75, 0.66, 0), thighR: w(0.75, 0.42, 0.5), shinR: w(0.12, -0.95, -0.25), footR: w(0.95, -0.28, 0),
});
const DUSK_SLIDE: MoveClip = {
  startup: [
    stance(0),
    { at: 0.42, root: R(-0.04, 0, 70), pose: P({ ...LOW, ...ARMS_TRAIL, spine: [['x', 26]], chest: [['x', 12]], neck: [['x', -10]], head: [['x', -10], ['y', 10]] }) },
  ],
  active: [
    { at: 0, e: 'out', root: R(0.02, 0, 78), pose: SLIDE_POSE },
    { at: 1, root: R(0.05, 0, 78), pose: { ...SLIDE_POSE, hips: [['x', -62]], forearmL: w(0.2, 0.95, -0.2) } },
  ],
  recovery: [
    { at: 0.25, root: R(0.05, 0, 76), pose: { ...SLIDE_POSE, hips: [['x', -44]], thighL: w(0.9, 0.35, -0.1), shinL: w(0.4, -0.9, 0), footL: w(0.98, 0, 0) } },
    // The body goes up over the front foot.
    { at: 0.62, root: R(0.08, 0, 66), pose: P({ ...LOW, spine: [['x', 30]], chest: [['x', 14]], neck: [['x', -12]], head: [['x', -10], ['y', 14]], upperArmL: w(0.7, -0.55, -0.4), forearmL: w(0.8, 0.2, 0.1), upperArmR: w(-0.1, -0.97, 0.2), forearmR: w(0.1, -0.98, 0.1) }) },
    stance(1),
  ],
};

// --- specials ---------------------------------------------------------------------------------------------------

/** The paw starts at the far shoulder and snaps out with its back up. The dart leaves the claws. */
const NIGHT_NEEDLE: MoveClip = {
  startup: [
    stance(0),
    {
      at: 0.65, root: R(-0.08, 0, 100), pose: P({
        ...ON_TOES, spine: [['x', 10], ['y', 10]], chest: [['x', 6], ['y', 28]], head: [['y', -42]], upperArmL: w(-0.3, -0.75, -0.55), forearmL: w(-0.65, -0.35, -0.65),
        upperArmR: w(0.62, -0.1, -0.35), forearmR: w(-0.35, 0.5, -0.8), handR: w(-0.7, 0.5, -0.5),
      }),
    },
  ],
  active: [
    {
      at: 0, e: 'in', root: R(0.06, 0, 62), pose: P({
        ...LONG_STEP, spine: [['x', 12]], chest: [['x', 4], ['y', 4]], head: [['y', 18]], upperArmL: w(-0.55, -0.45, -0.7), forearmL: w(-0.85, 0.05, -0.5),
        upperArmR: w(0.8, -0.4, 0.35), forearmR: w(0.95, 0.12, 0.05), handR: w(0.98, 0, 0),
      }),
    },
  ],
  recovery: [
    {
      at: 0.25, e: 'out', root: R(0.1, 0, 56), pose: P({
        ...LONG_STEP, spine: [['x', 14]], chest: [['x', 4], ['y', -6]], head: [['y', 30]], upperArmL: w(-0.6, -0.4, -0.7), forearmL: w(-0.9, 0.1, -0.4),
        upperArmR: w(0.8, -0.45, 0.45), forearmR: w(0.9, -0.1, 0.4), handR: w(0.6, -0.75, 0.3),
      }),
    },
    { at: 0.65, root: R(0.03, 0, 56), pose: P({ ...ON_TOES, spine: [['x', 12]], chest: [['x', 6]], upperArmR: d(-0.5, -0.8, 0.35), forearmR: d(-0.1, 0.1, 1) }) },
    stance(1),
  ],
};

/** The arms are wings: they stay behind the body and out from it, and they tilt with each turn. */
const WINGS: Partial<Pose> = {
  upperArmL: d(0.8, -0.1, -0.6), forearmL: d(0.75, 0.15, -0.65), upperArmR: d(-0.8, -0.1, -0.6), forearmR: d(-0.75, 0.15, -0.65),
};
/** Both knees are up between two kicks. */
const HOP: Partial<Pose> = {
  thighL: w(0.88, -0.25, -0.12), shinL: w(-0.4, -0.9, 0), footL: w(0.4, -0.9, 0), thighR: w(0.82, -0.38, 0.14), shinR: w(-0.5, -0.86, 0), footR: w(0.3, -0.95, 0),
};
/** One small kick, then a hop. The feet touch the floor for a moment only. */
const flutter = (yaw: number, tilt: number, legs: Partial<Pose>): Part => {
  const body: Partial<Pose> = { ...WINGS, hips: [['x', -8], ['z', tilt]], spine: [['x', 8], ['z', tilt / 2]], chest: [['x', 12]], head: [['x', 2], ['y', 80 - yaw]] };
  return [
    { at: 0, root: R(0.02, 0.05, yaw), pose: P({ ...body, ...legs }) },
    { at: 0.67, root: R(0.04, 0.42, yaw), pose: P({ ...body, ...HOP }) },
  ];
};
const MURMURATION: MoveClip = {
  startup: [
    stance(0),
    { at: 0.5, root: R(-0.04, 0, 72), pose: P({ ...LOW, ...WINGS, spine: [['x', 30]], chest: [['x', 12]], neck: [['x', -12]], head: [['x', -12], ['y', 8]] }) },
  ],
  active: flutter(66, 6, {
    thighL: w(0.95, 0, -0.05), shinL: w(0.97, -0.05, 0), footL: w(0.6, 0.78, 0), thighR: w(-0.2, -0.97, 0.1), shinR: w(-0.45, -0.89, 0), footR: w(0.4, -0.9, 0),
  }),
  more: [
    flutter(126, -12, {
      thighR: w(0.97, 0.22, 0.05), shinR: w(0.97, 0.18, -0.1), footR: w(0.6, 0.6, -0.5), thighL: w(-0.15, -0.98, -0.1), shinL: w(-0.35, -0.93, 0), footL: w(0.4, -0.9, -0.1),
    }),
    flutter(18, 16, {
      thighL: w(0.96, 0.12, 0.1), shinL: w(0.98, 0.1, 0), footL: w(0.4, 0.3, 0.85), thighR: w(-0.25, -0.96, 0.05), shinR: w(-0.4, -0.91, 0), footR: w(0.2, -0.9, 0.35),
    }),
    flutter(98, -4, {
      thighR: w(0.96, -0.05, 0.08), shinR: w(0.98, -0.1, 0), footR: w(0.6, 0.78, 0), thighL: w(-0.3, -0.95, -0.08), shinL: w(-0.7, -0.7, 0), footL: w(0.2, -0.97, 0),
    }),
  ],
  // The last kick goes up, because the target goes up.
  last: [
    {
      at: 0, e: 'out', root: R(0.1, 0.04, 82), pose: P({
        ...WINGS, hips: [['x', -24]], spine: [['x', 4]], chest: [['x', 8]], head: [['x', 6], ['y', 2]],
        thighL: w(0.86, 0.38, -0.02), shinL: w(0.86, 0.5, 0), footL: w(0.2, 0.97, 0), thighR: w(-0.12, -0.99, 0.08), shinR: w(-0.2, -0.98, 0), footR: w(0.35, -0.93, 0),
      }),
    },
  ],
  recovery: [
    { at: 0.32, root: R(0.08, 0, 70), pose: P({ ...LOW, spine: [['x', 24]], chest: [['x', 10]], neck: [['x', -8]], upperArmL: w(0.2, -0.5, -0.85), forearmL: w(0.5, 0, -0.85), upperArmR: w(-0.2, -0.5, 0.85), forearmR: w(0.2, 0, 0.95) }) },
    { at: 0.68, root: R(0.03, 0, 60), pose: P({ ...ON_TOES, spine: [['x', 16]], chest: [['x', 8]] }) },
    stance(1),
  ],
};

/** The legs are long under the body, one a little in front, and they turn with it. */
const GYRE_LEGS: Partial<Pose> = {
  thighL: d(0.12, -0.85, 0.5), shinL: d(0, -0.82, -0.57), footL: d(0, -0.9, 0.3), thighR: d(-0.08, -0.99, 0.02), shinR: d(0, -0.98, -0.2), footR: d(0, -0.95, 0.25),
};
const GYRE_ARMS: Partial<Pose> = {
  upperArmL: d(0.95, 0.12, 0.2), forearmL: d(0.95, 0.3, 0), handL: d(0.85, 0.5, -0.2), upperArmR: d(-0.95, 0.12, 0.2), forearmR: d(-0.95, 0.3, 0), handR: d(-0.85, 0.5, -0.2),
};
/** Half a turn, with a paw in front at the start. The next half turn goes on from it. */
const gyre = (yaw: number, tilt: number): Part => {
  const pose = P({ ...GYRE_LEGS, ...GYRE_ARMS, spine: [['z', tilt]], chest: [['z', tilt]], head: [['x', -8], ['y', 20]] });
  return [{ at: 0, e: 'lin', root: R(0, 0, yaw), pose }, { at: 1, e: 'lin', root: R(0, 0, yaw + 130), pose }];
};
const SKYWARD_GYRE: MoveClip = {
  // The startup is short, so the body is coiled from its first frame.
  startup: [
    {
      at: 0.5, root: R(-0.02, 0, -50), pose: P({
        ...LOW, spine: [['x', 24], ['y', -14]], chest: [['x', 12], ['y', -30]], head: [['x', -10], ['y', 62]], upperArmL: d(0.1, -0.6, 0.8), forearmL: d(-0.85, -0.1, 0.5), upperArmR: d(-0.1, -0.6, 0.8), forearmR: d(0.85, -0.1, 0.5),
      }),
    },
  ],
  active: gyre(0, 8),
  more: [gyre(180, 8)],
  // The last cut is longer: both claws go up, and the turn becomes slower.
  last: [
    { at: 0, e: 'lin', root: R(0.02, 0.02, 200), pose: P({ ...GYRE_LEGS, ...GYRE_ARMS, chest: [['x', -6]], head: [['x', -14], ['y', 10]], upperArmL: d(0.75, 0.62, 0.1), forearmL: d(0.45, 0.88, 0), upperArmR: d(-0.9, 0.3, 0.2), forearmR: d(-0.8, 0.6, 0) }) },
    {
      at: 1, e: 'lin', root: R(0.02, 0.02, 520), pose: P({
        ...GYRE_LEGS, chest: [['x', -10]], head: [['x', -16], ['y', 10]], upperArmL: d(0.45, 0.88, 0.1), forearmL: d(0.1, 0.99, 0), upperArmR: d(-0.5, 0.85, 0.1), forearmR: d(-0.15, 0.98, 0),
      }),
    },
  ],
  fall: [free(2)],
  recovery: [
    {
      at: 0.3, e: 'out', root: R(0, 0, 780), pose: P({
        ...LOW, spine: [['x', 36]], chest: [['x', 18]], neck: [['x', -6]], head: [['x', -4], ['y', 16]], upperArmL: w(0.5, -0.8, -0.35), forearmL: w(0.4, -0.9, -0.15), upperArmR: w(0.35, -0.9, 0.25), forearmR: w(0.2, -0.97, 0.1),
      }),
    },
    stance(1, 2),
  ],
};

/** The body is a small ball on its heels, with the arms around the knees. */
const FOLD: Partial<Pose> = {
  hips: [['x', 16]], spine: [['x', 40]], chest: [['x', 26]], neck: [['x', 18]], head: [['x', 14], ['y', 8]],
  thighL: w(0.92, 0.3, -0.18), shinL: w(-0.62, -0.78, 0), footL: w(0.9, -0.4, 0), thighR: w(0.86, 0.24, 0.3), shinR: w(-0.7, -0.7, 0), footR: w(0.85, -0.5, 0),
  upperArmL: w(0.7, -0.65, -0.3), forearmL: w(0.45, -0.75, 0.45), upperArmR: w(0.65, -0.65, 0.4), forearmR: w(0.5, -0.75, -0.4),
};
/** The body goes down into its shadow. Only the ears are over the floor on the frame before the warp. */
const SINK: MoveClip['startup'] = [
  stance(0),
  { at: 0.4, root: inFloor(0.12), pose: P({ ...LOW, spine: [['x', 28]], chest: [['x', 14]], neck: [['x', 6]], head: [['x', 10], ['y', 20]], upperArmL: w(0.35, -0.85, -0.4), forearmL: w(0.5, -0.8, 0.1), upperArmR: w(0.1, -0.9, 0.42), forearmR: w(0.4, -0.88, 0.1) }) },
  { at: 0.88, e: 'in', root: inFloor(0.72), pose: P(FOLD) },
];
/** Out of the floor: the paws are first, and the body unrolls behind them. */
const EVENTIDE_STEP: MoveClip = {
  startup: SINK,
  active: [{ at: 0, root: inFloor(0.62), pose: P({ ...FOLD, upperArmL: w(0.4, 0.75, -0.5), forearmL: w(0.1, 0.99, 0), upperArmR: w(0.25, 0.75, 0.6), forearmR: w(0.05, 0.99, 0) }) }],
  recovery: [
    {
      at: 0.4, e: 'out', root: inFloor(0), pose: P({
        ...LOW, spine: [['x', 14]], chest: [['x', 4]], neck: [['x', -4]], head: [['x', -4], ['y', 22]], upperArmL: w(0.6, 0.35, -0.72), forearmL: w(0.4, 0.9, -0.1), upperArmR: w(0, 0.3, 0.95), forearmR: w(0.15, 0.95, 0.3),
      }),
    },
    { at: 0.72, root: inFloor(0), pose: P({ ...ON_TOES, spine: [['x', 12]], upperArmL: d(0.5, -0.6, 0.6), upperArmR: d(-0.6, -0.65, 0.45) }) },
    stance(1),
  ],
};
/** The same step to a place in the air. The ball opens there, and the fighter is free in its fall. */
const EVENTIDE_RISE: MoveClip = {
  startup: SINK,
  active: [{ at: 0, root: R(0, -0.42, 62), pose: P(FOLD) }],
  recovery: [
    {
      at: 0.5, e: 'out', root: R(0, -0.24, 62), pose: P({
        hips: [['x', -6]], spine: [['x', 0]], chest: [['x', -6]], head: [['x', 6], ['y', 22]], upperArmL: w(0.35, 0.6, -0.72), forearmL: w(0.45, 0.85, -0.3), upperArmR: w(-0.3, 0.55, 0.78), forearmR: w(-0.1, 0.9, 0.42),
        thighL: w(0.8, -0.55, -0.1), shinL: w(-0.65, -0.75, 0), footL: w(0.2, -0.97, 0), thighR: w(0.1, -0.98, 0.12), shinR: w(-0.85, -0.52, 0), footR: w(-0.2, -0.97, 0),
      }),
    },
    { at: 1, root: DRIFT_ROOT, pose: DRIFT },
  ],
};

/** The body tilts over the target below, and the arm points along the way of the dart. */
const FALLING_NEEDLE: MoveClip = {
  startup: [
    airStart,
    {
      at: 0.62, root: R(-0.05, -0.12, 40), pose: P({
        ...FOLDED, ...LEAD_PAW_HOME, hips: [['x', -8]], spine: [['x', 0]], chest: [['x', -8], ['y', -26]], head: [['x', 12], ['y', 54]], upperArmL: w(0.75, -0.55, -0.35), forearmL: w(0.85, -0.5, 0),
        upperArmR: w(-0.5, 0.65, 0.58), forearmR: w(0.1, 0.98, 0.15), handR: w(-0.5, 0.85, 0),
      }),
    },
  ],
  active: [
    {
      at: 0, e: 'in', root: R(0, -0.18, 80), pose: P({
        ...FOLDED, spine: [['x', 32]], chest: [['x', 18], ['y', 24]], neck: [['x', -10]], head: [['x', -6], ['y', -16]], upperArmL: w(-0.5, 0.2, -0.85), forearmL: w(-0.8, 0.45, -0.35),
        upperArmR: w(0.5, -0.8, 0.2), forearmR: w(0.55, -0.83, 0), handR: w(0.6, -0.8, 0), thighR: w(-0.2, -0.97, 0.12), shinR: w(-0.95, -0.3, 0), footR: w(-0.8, -0.6, 0),
      }),
    },
  ],
  fall: [
    {
      at: 0.35, e: 'out', root: R(-0.04, -0.2, 76), pose: P({
        ...FOLDED, spine: [['x', 24]], chest: [['x', 12], ['y', 14]], head: [['x', 0], ['y', -6]], upperArmL: w(-0.3, 0.1, -0.95), forearmL: w(-0.4, 0.6, -0.7),
        upperArmR: w(0.7, -0.6, 0.35), forearmR: w(0.85, -0.45, 0.25), handR: w(0.8, 0.3, 0.3), thighR: w(0, -0.99, 0.12), shinR: w(-0.92, -0.4, 0),
      }),
    },
    free(),
  ],
  recovery: land(),
};

// --- throw and hyper --------------------------------------------------------------------------------------------

/** Both paws are at the collar of the target. */
const COLLAR: Partial<Pose> = { upperArmL: w(0.75, -0.42, -0.45), forearmL: w(0.88, 0.35, 0.3), upperArmR: w(0.75, -0.42, 0.45), forearmR: w(0.88, 0.35, -0.3) };
/** The body falls back with one foot at the target. The foot sends it over. */
const NIGHTFALL_TOSS: MoveClip = {
  startup: [
    stance(0),
    { at: 0.55, root: R(0.02, 0, 74), pose: P({ ...ON_TOES, spine: [['x', 18]], chest: [['x', 8]], head: [['x', -8], ['y', 6]], upperArmL: w(0.4, -0.55, -0.72), forearmL: w(0.75, 0.55, -0.3), upperArmR: w(0.35, -0.55, 0.75), forearmR: w(0.75, 0.55, 0.3) }) },
  ],
  active: [
    { at: 0, e: 'out', root: R(-0.04, 0, 82), pose: P({ ...LONG_STEP, ...COLLAR, spine: [['x', 2]], chest: [['x', 2]], head: [['x', 4], ['y', 2]] }) },
  ],
  // The hold takes 18 of the 24 ticks: the drop, the foot, then the push over it.
  recovery: [
    {
      at: 0.3, e: 'in', root: R(-0.08, 0, 80), pose: P({
        hips: [['x', -34]], spine: [['x', 20]], chest: [['x', 14]], neck: [['x', 6]], head: [['x', 10], ['y', 4]], upperArmL: w(0.88, 0.15, -0.35), forearmL: w(0.88, 0.42, 0.2), upperArmR: w(0.88, 0.15, 0.35), forearmR: w(0.88, 0.42, -0.2),
        thighL: w(0.75, -0.6, -0.2), shinL: w(-0.05, -1, 0), footL: w(1, -0.28, 0), thighR: w(0.72, 0.62, 0.15), shinR: w(0.55, -0.8, 0), footR: w(0.75, 0.66, 0),
      }),
    },
    {
      at: 0.7, e: 'in', root: R(-0.06, 0, 80), pose: P({
        hips: [['x', -68]], spine: [['x', 22]], chest: [['x', 18]], neck: [['x', 14]], head: [['x', 14], ['y', 2]], upperArmL: w(0.72, 0.66, -0.25), forearmL: w(0.82, 0.55, 0.1), upperArmR: w(0.72, 0.66, 0.25), forearmR: w(0.82, 0.55, -0.1),
        thighL: w(0.85, 0.5, -0.15), shinL: w(0.1, -0.99, 0), footL: w(1, -0.28, 0), thighR: w(0.78, 0.62, 0.05), shinR: w(0.75, 0.66, 0), footR: w(0.2, 0.98, 0),
      }),
    },
    {
      at: 0.88, root: R(-0.1, 0, 70), pose: P({
        ...LOW, hips: [['x', -16]], spine: [['x', 34]], chest: [['x', 18]], head: [['x', -4], ['y', 14]], upperArmL: w(0.75, -0.3, -0.5), forearmL: w(0.85, 0.3, 0), upperArmR: w(-0.5, -0.8, 0.3), forearmR: w(-0.25, -0.95, 0.1),
      }),
    },
    stance(1),
  ],
};

/** The rear leg is in front. It takes turns with `LONG_STEP` in the dash of the hyper. */
const LONG_STEP_NEAR: Partial<Pose> = {
  thighR: w(0.86, -0.5, 0.1), shinR: w(-0.05, -1, 0), footR: w(1, -0.28, 0),
  thighL: w(-0.72, -0.68, -0.12), shinL: w(-0.82, -0.55, -0.04), footL: w(0.5, -0.82, -0.15),
};
/** The body is one low line behind the far claw. */
const LOW_DASH: Partial<Pose> = {
  hips: [['x', 22]], spine: [['x', 24]], chest: [['x', 8]], neck: [['x', -22]], head: [['x', -22], ['y', 6]],
  upperArmL: w(0.94, -0.12, -0.2), forearmL: w(0.97, 0.12, 0.05), handL: w(0.9, -0.4, 0), upperArmR: w(-0.7, -0.5, 0.45), forearmR: w(-0.92, -0.15, 0.3),
};
/** The end of the dash: the front foot brakes, the hips go back, and both claws stay up against the guard. */
const DASH_STOP: Partial<Pose> = {
  hips: [['x', -12]], spine: [['x', 20]], chest: [['x', 12]], neck: [['x', -6]], head: [['x', -4], ['y', 10]],
  upperArmL: w(0.8, -0.3, -0.45), forearmL: w(0.7, 0.68, 0.2), handL: w(0.2, 0.95, 0), upperArmR: w(0.7, -0.4, 0.55), forearmR: w(0.68, 0.7, -0.2), handR: w(0.2, 0.95, 0),
  thighL: w(0.8, -0.6, -0.1), shinL: w(0.5, -0.86, 0), footL: w(0.9, 0.4, 0), thighR: w(0.1, -0.97, 0.2), shinR: w(-0.7, -0.7, 0), footR: w(0.6, -0.78, 0.15),
};

/**
 * One cut of the hyper. The limbs have directions on the stage, so each cut goes to the target from each yaw.
 * `x` is the place of the hips. `windUp` is the limb that cuts, before the cut.
 */
const cutFrom = (x: number, yaw: number, pose: Partial<Pose>, windUp: Partial<Pose>): HoldClip['hits'][number] => ({
  back: { root: R(x / 2, 0, yaw - 16), pose: P({ ...pose, ...windUp }) },
  strike: { e: 'in', root: R(x, 0, yaw), pose: P(pose) },
});
/**
 * The place of a cut from the side, at the body of the target. The core moves the fighter by its self motion only, so a
 * pose stays within 0.4 m of the place that the core knows.
 */
const DEEP = 0.38;
const LONGEST_NIGHT: MoveClip = {
  // The first key holds in the freeze: the body is low, and the claws cross in front of the muzzle.
  startup: [
    {
      at: 0, root: R(-0.1, 0, 62), pose: P({
        ...LOW, spine: [['x', 24]], chest: [['x', 14]], neck: [['x', -10]], head: [['x', -6], ['y', 14]], upperArmL: w(0.7, -0.3, -0.5), forearmL: w(0.35, 0.75, 0.6), handL: w(0.1, 0.9, 0.4), upperArmR: w(0.55, -0.35, 0.6), forearmR: w(0.55, 0.7, -0.5), handR: w(0.3, 0.9, -0.35),
      }),
    },
    { at: 0.6, root: R(-0.06, 0, 76), pose: P({ ...LONG_STEP, ...ARMS_TRAIL, hips: [['x', 18]], spine: [['x', 28]], chest: [['x', 10]], neck: [['x', -22]], head: [['x', -22], ['y', 6]] }) },
  ],
  // A fast, low dash, and then the brake. A guard puts the fighter on the last key.
  active: [
    { at: 0, e: 'out', root: R(0.12, 0.03, 78), pose: P({ ...LONG_STEP, ...LOW_DASH }) },
    { at: 0.3, root: R(0.12, 0.03, 80), pose: P({ ...LONG_STEP_NEAR, ...LOW_DASH }) },
    { at: 0.6, root: R(0.12, 0.03, 78), pose: P({ ...LONG_STEP, ...LOW_DASH }) },
    { at: 0.8, root: R(0.12, 0.03, 80), pose: P({ ...LONG_STEP_NEAR, ...LOW_DASH }) },
    { at: 1, e: 'out', root: R(0.02, 0, 70), pose: P(DASH_STOP) },
  ],
  hold: {
    grip: [{ at: 0, root: R(0.12, 0, 78), pose: P({ ...LONG_STEP, ...LOW_DASH }) }],
    // The cuts come in turn from the front and from a side. The body shows its front, its back and its side in the deep cuts.
    hits: [
      cutFrom(0.1, 78, {
        ...LONG_STEP, ...LEAD_PAW_HOME, spine: [['x', 14]], chest: [['x', 6], ['y', 28]], head: [['y', -22]], upperArmR: w(0.95, -0.1, 0.2), forearmR: w(0.97, 0.05, -0.15), handR: w(0.8, 0, -0.6),
      }, { chest: [['x', 4], ['y', -16]], upperArmR: w(-0.5, 0.2, 0.85), forearmR: w(0.1, 0.6, 0.8), handR: w(-0.2, 0.7, 0.7) }),
      // The left side is at the target: a back-hand cut that goes up.
      cutFrom(DEEP, -8, {
        ...REAR_PAW_HOME, spine: [['z', -8]], chest: [['z', -6]], head: [['y', 60]], upperArmL: w(0.9, 0.35, 0.15), forearmL: w(0.85, 0.5, 0), handL: w(0.75, 0.6, 0.2),
        thighL: w(0.8, -0.58, 0.1), shinL: w(0, -1, 0), footL: w(0.6, -0.28, 0.75), thighR: w(-0.7, -0.7, 0.05), shinR: w(-0.75, -0.65, 0), footR: w(-0.2, -0.6, 0.75),
      }, { upperArmL: w(0.1, -0.75, 0.65), forearmL: w(-0.6, -0.5, 0.6), handL: w(-0.6, -0.7, 0.3) }),
      cutFrom(0.08, 70, {
        hips: [['x', -14]], spine: [['x', 8]], chest: [['x', 12]], head: [['y', 12]], ...ARMS_TRAIL, thighL: w(0.96, 0.05, -0.05), shinL: w(0.98, 0.08, 0), footL: w(0.5, 0.86, 0), thighR: w(-0.1, -0.99, 0.08), shinR: w(-0.25, -0.96, 0), footR: w(0.6, -0.7, 0.2),
      }, { hips: [['x', -4]], thighL: w(0.85, 0.3, -0.08), shinL: w(-0.45, -0.89, 0), footL: w(0.4, -0.9, 0) }),
      // The back is at the camera and the right side is at the target: a low rake.
      cutFrom(DEEP, 188, {
        ...LEAD_PAW_HOME, spine: [['x', 10], ['z', 16]], chest: [['z', 12]], head: [['y', -60]], upperArmR: w(0.85, -0.5, -0.2), forearmR: w(0.92, -0.38, -0.1), handR: w(0.85, -0.5, 0.1),
        thighR: w(0.86, -0.45, -0.1), shinR: w(-0.2, -0.98, 0), footR: w(0.6, -0.28, -0.75), thighL: w(-0.65, -0.74, -0.05), shinL: w(-0.85, -0.5, 0), footL: w(-0.2, -0.6, -0.75),
      }, { upperArmR: w(0.1, 0.7, -0.7), forearmR: w(-0.3, 0.9, -0.3), handR: w(-0.6, 0.75, 0) }),
      cutFrom(0.12, 58, {
        ...LONG_STEP, spine: [['x', -4]], chest: [['x', -8], ['y', -14]], head: [['x', -8], ['y', 24]], upperArmL: w(0.85, 0.42, -0.1), forearmL: w(0.68, 0.73, 0), handL: w(0.3, 0.95, 0), upperArmR: w(-0.6, -0.7, 0.4), forearmR: w(-0.8, -0.4, 0.4),
      }, { spine: [['x', 18]], chest: [['x', 8], ['y', 10]], upperArmL: w(0.1, -0.95, -0.3), forearmL: w(0.2, -0.97, 0), handL: w(0.7, -0.7, 0) }),
      // The left side is at the target again: a high side kick.
      cutFrom(DEEP, 8, {
        hips: [['z', 18]], spine: [['z', 16]], chest: [['z', 10]], neck: [['z', -8]], head: [['y', 64], ['z', -6]], upperArmL: d(0.5, -0.7, 0.4), forearmL: d(0.2, 0.7, 0.65), upperArmR: d(-0.7, -0.4, 0.4), forearmR: d(-0.4, 0.6, 0.65),
        thighL: w(0.95, 0.25, 0.05), shinL: w(0.96, 0.28, 0), footL: w(0.3, 0.4, 0.86), thighR: w(-0.1, -0.99, 0.05), shinR: w(-0.12, -0.99, 0), footR: w(-0.1, -0.35, 0.93),
      }, { thighL: w(0.75, 0.4, 0.5), shinL: w(-0.4, -0.85, 0.3), footL: w(0.4, -0.6, 0.7) }),
    ],
    // The last cut: both claws go down through the target, and the body stops low in front of it.
    end: [
      {
        at: 0.4, e: 'in', root: R(0.18, 0, 84), pose: P({
          ...LONG_STEP, spine: [['x', 6]], chest: [['x', 2]], neck: [['x', -2]], head: [['x', -2]], upperArmL: w(0.88, 0.42, -0.2), forearmL: w(0.95, 0.3, 0.05), upperArmR: w(0.88, 0.42, 0.2), forearmR: w(0.95, 0.3, -0.05),
        }),
      },
      {
        at: 1, e: 'out', root: R(0.3, 0, 84), pose: P({
          ...LONG_STEP, thighL: w(0.93, -0.35, -0.12), shinL: w(-0.3, -0.95, 0), spine: [['x', 34]], chest: [['x', 16]], neck: [['x', -18]], head: [['x', -14]], upperArmL: w(0.65, -0.65, -0.4), forearmL: w(0.6, -0.72, -0.35), upperArmR: w(0.65, -0.65, 0.4), forearmR: w(0.6, -0.72, 0.35),
        }),
      },
    ],
    after: [
      { at: 0.45, root: R(0.26, 0, 78), pose: P({ ...LOW, spine: [['x', 32]], chest: [['x', 16]], neck: [['x', -8]], head: [['x', -4], ['y', 6]], upperArmL: w(0, -0.75, -0.65), forearmL: w(-0.3, -0.75, -0.6), upperArmR: w(-0.1, -0.75, 0.65), forearmR: w(-0.4, -0.75, 0.5) }) },
      stance(1),
    ],
  },
  // After a guard or a miss: the body slides to a stop on its heels, and one paw goes to the floor for the balance.
  recovery: [
    { at: 0.3, root: R(-0.06, 0, 64), pose: P({ ...DASH_STOP, ...LOW, hips: [['x', -8]], spine: [['x', 30]], upperArmR: w(-0.2, -0.93, 0.3), forearmR: w(0.1, -0.98, 0.15) }) },
    { at: 0.65, root: R(-0.03, 0, 60), pose: P({ ...LOW, spine: [['x', 26]], chest: [['x', 12]], neck: [['x', -8]], head: [['x', -4], ['y', 16]] }) },
    stance(1),
  ],
};

// The next two clips are first clips. A later task makes the real ones.

/** The long step of the volley. The hips stay, and the two arms take turns. */
const VOLLEY_BODY: Partial<Pose> = { ...LONG_STEP, spine: [['x', 12]] };
/** The near paw throws, and the far paw is at the far shoulder with the next dart. */
const VOLLEY_NEAR = P({
  ...VOLLEY_BODY, chest: [['x', 4], ['y', 10]], head: [['y', 10]], upperArmR: w(0.8, -0.4, 0.35), forearmR: w(0.95, 0.12, 0.05), handR: w(0.98, 0, 0), upperArmL: w(-0.45, -0.3, -0.84), forearmL: w(0.1, 0.95, -0.3), handL: w(-0.4, 0.9, 0),
});
const VOLLEY_FAR = P({
  ...VOLLEY_BODY, chest: [['x', 4], ['y', -22]], head: [['y', 42]], upperArmL: w(0.45, -0.75, -0.48), forearmL: w(0.76, 0.45, 0.46), handL: w(0.98, 0, 0), upperArmR: w(-0.5, -0.25, 0.83), forearmR: w(0, 0.96, 0.28), handR: w(-0.5, 0.85, 0),
});
const OWL_LIGHT_VOLLEY: MoveClip = {
  // The first key holds in the freeze: the arms cross in front of the chest, with the darts between the claws.
  startup: [
    {
      at: 0, root: R(-0.06, 0, 70), pose: P({
        ...ON_TOES, spine: [['x', 12]], chest: [['x', 8]], head: [['x', -4], ['y', 6]], upperArmL: w(0.6, -0.55, -0.3), forearmL: w(0.3, 0.8, 0.55), handL: w(0, 0.95, 0.3), upperArmR: w(0.6, -0.55, 0.3), forearmR: w(0.35, 0.8, -0.5), handR: w(0, 0.95, -0.3),
      }),
    },
    { at: 0.6, root: R(-0.02, 0, 66), pose: P({ ...VOLLEY_BODY, chest: [['x', 2], ['y', -18]], head: [['y', 34]], upperArmL: w(-0.35, -0.4, -0.84), forearmL: w(0.3, 0.85, -0.4), upperArmR: w(-0.5, -0.1, 0.86), forearmR: w(-0.1, 0.95, 0.28), handR: w(-0.6, 0.8, 0) }) },
  ],
  // One round has the time of two darts, so each paw throws one of them.
  active: [
    { at: 0, e: 'in', root: R(0.06, 0, 62), pose: VOLLEY_NEAR },
    { at: 0.5, e: 'in', root: R(0.06, 0, 66), pose: VOLLEY_FAR },
  ],
  round: 8,
  recovery: [
    { at: 0.3, e: 'out', root: R(0.08, 0, 62), pose: P({ ...LONG_STEP, spine: [['x', 20]], chest: [['x', 8]], neck: [['x', -8]], head: [['x', -6], ['y', 16]], upperArmL: w(0.5, -0.7, -0.5), forearmL: w(0.6, -0.65, -0.4), upperArmR: w(0.4, -0.75, 0.5), forearmR: w(0.5, -0.75, 0.4) }) },
    { at: 0.66, root: R(0.02, 0, 58), pose: P({ ...ON_TOES, spine: [['x', 12]], chest: [['x', 6]] }) },
    stance(1),
  ],
};

/** The same pose for a body that faces the other way on the stage. A direction in the body frame turns with the body. */
const fromBehind = (pose: Partial<Pose>): Partial<Pose> => Object.fromEntries(Object.entries(pose).map(([joint, part]) => {
  if (!('w' in part)) return [joint, part];
  const [x, y, z] = part.w;
  return [joint, w(-x, y, -z)];
}));
/** One cut of the pin. The target is at the place of the fighter, so the cuts come in turn from behind it (-1) and from its front (1). */
const nightCut = (side: 1 | -1, pose: Partial<Pose>, windUp: Partial<Pose>): HoldClip['hits'][number] => {
  const [own, back] = side < 0 ? [pose, windUp] : [fromBehind(pose), fromBehind(windUp)];
  const yaw = side < 0 ? 78 : 258;
  return {
    back: { root: R(0.34 * side, 0, yaw - 14), pose: P({ ...own, ...back }) },
    strike: { e: 'in', root: R(0.28 * side, 0, yaw), pose: P(own) },
  };
};
const MOONLESS_HOUR: MoveClip = {
  // The first key holds in the freeze: the body is low, one paw is over the eyes, and the other one points at the target.
  startup: [
    {
      at: 0, root: R(-0.12, 0, 74), pose: P({
        ...LOW, spine: [['x', 26]], chest: [['x', 12]], neck: [['x', -12]], head: [['x', -8], ['y', 6]], upperArmL: w(0.9, -0.3, -0.2), forearmL: w(0.95, 0.05, 0), handL: w(0.9, 0.4, 0), upperArmR: w(0.45, 0.1, 0.8), forearmR: w(0.2, 0.75, -0.6), handR: w(0.1, 0.4, -0.9),
      }),
    },
    { at: 0.6, root: R(-0.06, 0, 78), pose: P({ ...LONG_STEP, ...ARMS_TRAIL, hips: [['x', 20]], spine: [['x', 28]], chest: [['x', 10]], neck: [['x', -22]], head: [['x', -22], ['y', 6]] }) },
  ],
  active: [
    { at: 0, e: 'out', root: R(0.12, 0.03, 78), pose: P({ ...LONG_STEP, ...LOW_DASH }) },
    { at: 0.45, root: R(0.12, 0.03, 80), pose: P({ ...LONG_STEP_NEAR, ...LOW_DASH }) },
    { at: 1, e: 'out', root: R(0.02, 0, 70), pose: P(DASH_STOP) },
  ],
  hold: {
    grip: [{ at: 0, root: R(0.12, 0, 78), pose: P({ ...LONG_STEP, ...LOW_DASH }) }],
    hits: [
      nightCut(-1, {
        ...LONG_STEP, ...LEAD_PAW_HOME, spine: [['x', 14]], chest: [['x', 6], ['y', 28]], head: [['y', -22]], upperArmR: w(0.95, -0.1, 0.2), forearmR: w(0.97, 0.05, -0.15), handR: w(0.8, 0, -0.6),
      }, { chest: [['x', 4], ['y', -16]], upperArmR: w(-0.5, 0.2, 0.85), forearmR: w(0.1, 0.6, 0.8), handR: w(-0.2, 0.7, 0.7) }),
      nightCut(1, {
        ...LONG_STEP, spine: [['x', -4]], chest: [['x', -8], ['y', -14]], head: [['x', -8], ['y', 24]], upperArmL: w(0.85, 0.42, -0.1), forearmL: w(0.68, 0.73, 0), handL: w(0.3, 0.95, 0), upperArmR: w(-0.6, -0.7, 0.4), forearmR: w(-0.8, -0.4, 0.4),
      }, { spine: [['x', 18]], chest: [['x', 8], ['y', 10]], upperArmL: w(0.1, -0.95, -0.3), forearmL: w(0.2, -0.97, 0), handL: w(0.7, -0.7, 0) }),
      nightCut(-1, {
        hips: [['x', -14]], spine: [['x', 8]], chest: [['x', 12]], head: [['y', 12]], ...ARMS_TRAIL, thighL: w(0.96, 0.05, -0.05), shinL: w(0.98, 0.08, 0), footL: w(0.5, 0.86, 0), thighR: w(-0.1, -0.99, 0.08), shinR: w(-0.25, -0.96, 0), footR: w(0.6, -0.7, 0.2),
      }, { hips: [['x', -4]], thighL: w(0.85, 0.3, -0.08), shinL: w(-0.45, -0.89, 0), footL: w(0.4, -0.9, 0) }),
      nightCut(1, {
        ...LONG_STEP, spine: [['x', 28]], chest: [['x', 14]], neck: [['x', -14]], head: [['x', -10]], upperArmL: w(0.75, -0.55, -0.35), forearmL: w(0.75, -0.62, -0.1), upperArmR: w(0.75, -0.55, 0.35), forearmR: w(0.75, -0.62, 0.1),
      }, { spine: [['x', 0]], chest: [['x', -4]], upperArmL: w(0.2, 0.92, -0.3), forearmL: w(-0.2, 0.97, 0), upperArmR: w(0.2, 0.92, 0.3), forearmR: w(-0.2, 0.97, 0) }),
    ],
    // The body comes back to the first side, and the target drops at its feet.
    end: [
      { at: 0.5, e: 'out', root: R(-0.2, 0, 96), pose: P({ ...ON_TOES, ...ARMS_TRAIL, spine: [['x', 6]], chest: [['x', 2]], head: [['x', 4], ['y', -10]] }) },
      { at: 1, e: 'out', root: R(-0.3, 0, 72), pose: P({ ...LOW, spine: [['x', 28]], chest: [['x', 12]], neck: [['x', -4]], head: [['x', 0], ['y', 8]], upperArmL: w(0.55, -0.75, -0.35), forearmL: w(0.5, -0.8, -0.1), upperArmR: w(-0.55, -0.6, 0.55), forearmR: w(-0.75, -0.35, 0.5) }) },
    ],
    after: [
      { at: 0.45, root: R(-0.2, 0, 64), pose: P({ ...ON_TOES, spine: [['x', 14]], chest: [['x', 6]], head: [['x', 6], ['y', 16]] }) },
      stance(1),
    ],
  },
  recovery: [
    { at: 0.3, root: R(-0.06, 0, 64), pose: P({ ...DASH_STOP, ...LOW, hips: [['x', -8]], spine: [['x', 30]], upperArmR: w(-0.2, -0.93, 0.3), forearmR: w(0.1, -0.98, 0.15) }) },
    { at: 0.65, root: R(-0.03, 0, 60), pose: P({ ...LOW, spine: [['x', 26]], chest: [['x', 12]], neck: [['x', -8]], head: [['x', -4], ['y', 16]] }) },
    stance(1),
  ],
};

/** By move id. */
export const SHADOW_MOVE_CLIPS: MoveClips = {
  'dusk-flick': DUSK_FLICK,
  'shade-stamp': SHADE_STAMP,
  'sliver-claw': SLIVER_CLAW,
  'veil-kick': VEIL_KICK,
  'eclipse-palm': ECLIPSE_PALM,
  'midnight-heel': MIDNIGHT_HEEL,
  'air-flick': AIR_FLICK,
  'shade-knee': SHADE_KNEE,
  'air-sliver': AIR_SLIVER,
  'veil-spin': VEIL_SPIN,
  'eclipse-drop': ECLIPSE_DROP,
  'midnight-axe': MIDNIGHT_AXE,
  'moonrise-claw': MOONRISE_CLAW,
  'dusk-slide': DUSK_SLIDE,
  'night-needle-l': NIGHT_NEEDLE,
  'night-needle-m': NIGHT_NEEDLE,
  'night-needle-h': NIGHT_NEEDLE,
  'murmuration-l': MURMURATION,
  'murmuration-m': MURMURATION,
  'murmuration-h': MURMURATION,
  'skyward-gyre-l': SKYWARD_GYRE,
  'skyward-gyre-m': SKYWARD_GYRE,
  'skyward-gyre-h': SKYWARD_GYRE,
  'eventide-step-l': EVENTIDE_STEP,
  'eventide-step-m': EVENTIDE_RISE,
  'eventide-step-h': EVENTIDE_RISE,
  'falling-needle-l': FALLING_NEEDLE,
  'falling-needle-m': FALLING_NEEDLE,
  'falling-needle-h': FALLING_NEEDLE,
  'nightfall-toss': NIGHTFALL_TOSS,
  'longest-night': LONGEST_NIGHT,
  'owl-light-volley': OWL_LIGHT_VOLLEY,
  'moonless-hour': MOONLESS_HOUR,
};
