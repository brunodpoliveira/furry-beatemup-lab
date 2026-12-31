// The clip of each move of the style `beamtech`. Pure data. Task 0613 wrote these poses for this game.
// The brief is the column "What the body does" in `docs/styles/beamtech.md`, section 3.
// The light, the medium and the heavy form of a special share one clip. Their frame data makes them different.
// The body is upright and exact, and a limb that hits makes one straight line. The other limbs are the brace.
// The poses use only the parts that each biped has. No key moves the tail: it follows the hips.
// The hips stay within 0.4 m of the place of the fighter in the core.

import type { Pose } from '../rig/sampler.ts';
import type { MoveClip, MoveClips, PartKey } from './clip.ts';
import { d, P, R, w } from './pose.ts';
import { DRIFT, DRIFT_ROOT, HOVER } from './statuses.ts';

/** The stance at the start (`at: 0`) or at the end (`at: 1`) of a move, after a number of full turns. */
const stance = (at: number, turns = 0): PartKey => ({ at, root: R(0, 0, 55 + 360 * turns), pose: P() });

// --- parts that more than one move uses -------------------------------------------------------------------------

/** The feet are under the body, and the knees are almost straight. */
const TALL: Partial<Pose> = {
  thighL: w(0.28, -0.96, -0.08), shinL: w(-0.12, -0.99, 0), footL: w(1, -0.28, 0),
  thighR: w(-0.16, -0.98, 0.12), shinR: w(-0.32, -0.95, 0), footR: w(0.8, -0.42, 0.35),
};
/** The front knee bends, and the rear leg is a straight prop behind the body. */
const PROP: Partial<Pose> = {
  thighL: w(0.68, -0.73, -0.1), shinL: w(-0.06, -1, 0), footL: w(1, -0.28, 0),
  thighR: w(-0.6, -0.8, 0.14), shinR: w(-0.64, -0.77, 0.04), footR: w(0.7, -0.62, 0.3),
};
/** The weight goes down on both legs. */
const DIP: Partial<Pose> = {
  thighL: w(0.84, -0.52, -0.12), shinL: w(-0.42, -0.9, 0), footL: w(1, -0.28, 0),
  thighR: w(0.12, -0.97, 0.22), shinR: w(-0.86, -0.5, 0.04), footR: w(0.6, -0.76, 0.2),
};
/** The rear arm is straight, down and behind, with the palm to the floor. */
const REAR_BRACE: Partial<Pose> = { upperArmR: w(-0.55, -0.72, 0.42), forearmR: w(-0.72, -0.62, 0.3), handR: w(-0.95, -0.1, 0.3) };
const LEAD_BRACE: Partial<Pose> = { upperArmL: w(-0.55, -0.7, -0.45), forearmL: w(-0.75, -0.55, -0.35), handL: w(-0.95, -0.1, -0.3) };
/** The arm folds in front of the chest. */
const LEAD_FOLD: Partial<Pose> = { upperArmL: d(0.35, -0.85, 0.3), forearmL: d(-0.45, 0.5, 0.75) };
const REAR_FOLD: Partial<Pose> = { upperArmR: d(-0.35, -0.85, 0.3), forearmR: d(0.45, 0.5, 0.75) };

// --- ground normals ---------------------------------------------------------------------------------------------

/** The elbow is at the height of the shoulder before the poke, so the paw moves on one level line. */
const SPARK_JAB: MoveClip = {
  startup: [
    stance(0),
    { at: 0.5, root: R(-0.03, 0, 40), pose: P({ ...TALL, ...REAR_BRACE, chest: [['x', 2], ['y', 18]], head: [['y', 26]], upperArmL: w(-0.35, -0.12, -0.9), forearmL: w(0.92, 0.2, 0.25), handL: w(0.6, 0.8, 0) }) },
  ],
  active: [
    { at: 0, e: 'out', root: R(0.05, 0, 44), pose: P({ ...TALL, ...REAR_BRACE, chest: [['x', 2], ['y', -22]], head: [['y', 58]], upperArmL: w(0.97, -0.2, -0.12), forearmL: w(0.99, -0.12, 0.02), handL: w(1, 0, 0) }) },
    { at: 1, root: R(0.06, 0, 44), pose: P({ ...TALL, ...REAR_BRACE, chest: [['x', 3], ['y', -24]], head: [['y', 60]], upperArmL: w(0.98, -0.18, -0.1), forearmL: w(0.99, -0.1, 0.02), handL: w(0.45, 0.88, 0) }) },
  ],
  recovery: [
    { at: 0.45, root: R(0.02, 0, 50), pose: P({ ...TALL, ...REAR_BRACE, chest: [['x', 4]], head: [['y', 36]], upperArmL: w(0.4, -0.55, -0.7), forearmL: w(0.85, 0.5, 0.1) }) },
    stance(1),
  ],
};

/** The rear leg goes past the front leg, with the heel down and the toes up. The arms go back. */
const TAP_BODY: Partial<Pose> = {
  hips: [['x', -8]], spine: [['x', -4]], chest: [['x', 8]], head: [['x', 10], ['y', -6]], ...LEAD_BRACE, ...REAR_BRACE,
  thighL: w(0.06, -0.99, -0.1), shinL: w(-0.3, -0.95, 0), footL: w(1, -0.28, 0),
};
const HEEL_TAP: MoveClip = {
  startup: [
    stance(0),
    { at: 0.6, root: R(-0.02, 0, 72), pose: P({ ...TAP_BODY, hips: [['x', 0]], thighR: w(0.35, -0.93, 0.15), shinR: w(-0.6, -0.8, 0), footR: w(0.75, 0.3, 0.1) }) },
  ],
  active: [
    { at: 0, e: 'out', root: R(0, 0, 86), pose: P({ ...TAP_BODY, thighR: w(0.7, -0.71, 0.06), shinR: w(0.72, -0.69, 0), footR: w(0.42, 0.9, 0) }) },
    { at: 1, root: R(0.02, 0, 88), pose: P({ ...TAP_BODY, hips: [['x', -11]], thighR: w(0.72, -0.69, 0.04), shinR: w(0.76, -0.65, 0), footR: w(0.36, 0.93, 0) }) },
  ],
  recovery: [
    { at: 0.45, root: R(0, 0, 74), pose: P({ ...TAP_BODY, hips: [['x', 0]], spine: [['x', 4]], thighR: w(0.3, -0.95, 0.12), shinR: w(-0.55, -0.83, 0), footR: w(0.85, -0.2, 0.15) }) },
    stance(1),
  ],
};

/** The hand stands up from the wrist, so the palm is the front. It goes in an arc from the near side to the far side. */
const ARC_PALM: MoveClip = {
  startup: [
    stance(0),
    { at: 0.6, root: R(-0.03, 0, 32), pose: P({ ...TALL, ...LEAD_FOLD, spine: [['y', -8]], chest: [['x', 2], ['y', -26]], head: [['y', 62]], upperArmR: w(-0.35, -0.3, 0.88), forearmR: w(0.3, 0.5, 0.8), handR: w(-0.3, 0.9, 0.3) }) },
  ],
  active: [
    { at: 0, e: 'in', root: R(0.12, 0, 66), pose: P({ ...PROP, ...LEAD_FOLD, spine: [['x', 6], ['y', 8]], chest: [['x', 2], ['y', 20]], head: [['y', -8]], upperArmR: w(0.86, -0.26, 0.44), forearmR: w(0.95, 0.1, 0.28), handR: w(0.35, 0.93, 0.1) }) },
    { at: 1, e: 'lin', root: R(0.15, 0, 86), pose: P({ ...PROP, ...LEAD_FOLD, spine: [['x', 7], ['y', 12]], chest: [['x', 2], ['y', 32]], head: [['y', -38]], upperArmR: w(0.9, -0.2, -0.3), forearmR: w(0.82, 0.08, -0.56), handR: w(0.2, 0.93, -0.3) }) },
  ],
  recovery: [
    { at: 0.3, e: 'out', root: R(0.12, 0, 88), pose: P({ ...PROP, ...LEAD_FOLD, spine: [['x', 8], ['y', 10]], chest: [['x', 4], ['y', 30]], head: [['y', -38]], upperArmR: w(0.55, -0.5, -0.65), forearmR: w(0.15, 0.1, -0.98), handR: w(-0.2, 0.7, -0.7) }) },
    { at: 0.65, root: R(0.04, 0, 66), pose: P({ ...TALL, spine: [['x', 8]], chest: [['x', 4], ['y', 6]], head: [['y', 12]], upperArmR: d(0, -0.85, 0.5), forearmR: d(0.35, 0.45, 0.8) }) },
    stance(1),
  ],
};

/** The rear leg stands straight. The arms are one line: one paw to the front and down, one behind. */
const COIL_BODY: Partial<Pose> = {
  hips: [['z', 10]], spine: [['z', 14]], chest: [['x', 2], ['z', 10]], neck: [['z', -12]], head: [['y', 66], ['z', -8]],
  upperArmL: w(0.45, -0.75, -0.5), forearmL: w(0.65, -0.72, -0.2), upperArmR: w(-0.85, -0.2, 0.45), forearmR: w(-0.95, -0.1, 0.25),
  thighR: w(-0.04, -0.99, 0.06), shinR: w(-0.14, -0.99, 0), footR: w(0.15, -0.28, 0.95),
};
const COIL_KICK: MoveClip = {
  startup: [
    stance(0),
    // The knee is high in front of the chest, and the foot is near the other knee.
    { at: 0.62, root: R(0, 0, 34), pose: P({ ...COIL_BODY, hips: [['z', 0]], spine: [['x', 6]], chest: [['x', 8]], neck: [], head: [['y', 40]], ...LEAD_FOLD, ...REAR_FOLD, thighL: w(0.78, 0.6, 0.1), shinL: w(-0.5, -0.85, 0.15), footL: w(0.4, -0.9, 0.2) }) },
  ],
  active: [
    { at: 0, e: 'out', root: R(0.12, 0, 6), pose: P({ ...COIL_BODY, thighL: w(0.99, 0.02, 0.04), shinL: w(1, 0.02, 0), footL: w(0.3, 0.35, 0.88) }) },
    { at: 1, root: R(0.15, 0, 2), pose: P({ ...COIL_BODY, hips: [['z', 13]], thighL: w(0.99, 0.05, 0.03), shinL: w(1, 0.05, 0), footL: w(0.3, 0.35, 0.88) }) },
  ],
  recovery: [
    { at: 0.3, root: R(0.08, 0, 24), pose: P({ ...COIL_BODY, hips: [['z', 2]], spine: [['z', 4]], chest: [['x', 6]], neck: [], head: [['y', 48]], thighL: w(0.82, 0.4, 0.2), shinL: w(-0.35, -0.92, 0.1), footL: w(0.6, -0.75, 0.2) }) },
    { at: 0.65, root: R(0.05, 0, 46), pose: P({ ...TALL, spine: [['x', 8]] }) },
    stance(1),
  ],
};

/** Both arms stay straight and draw one circle: from behind the hips, over the head, down the front and back behind the hips. */
const HALO_SWING: MoveClip = {
  startup: [
    stance(0),
    { at: 0.38, root: R(-0.03, 0, 74), pose: P({ ...DIP, spine: [['x', 18]], chest: [['x', 8]], neck: [['x', -10]], head: [['x', -10], ['y', 8]], upperArmL: w(-0.75, -0.55, -0.35), forearmL: w(-0.92, -0.3, -0.2), upperArmR: w(-0.75, -0.55, 0.35), forearmR: w(-0.92, -0.3, 0.2) }) },
    { at: 0.76, e: 'lin', root: R(-0.02, 0.02, 78), pose: P({ ...TALL, spine: [['x', -8]], chest: [['x', -10]], head: [['x', 6], ['y', 6]], upperArmL: w(-0.2, 0.92, -0.35), forearmL: w(-0.3, 0.94, -0.12), upperArmR: w(-0.2, 0.92, 0.35), forearmR: w(-0.3, 0.94, 0.12) }) },
  ],
  active: [
    { at: 0, e: 'lin', root: R(0.14, 0, 82), pose: P({ ...PROP, spine: [['x', 8]], chest: [['x', 4]], head: [['x', -2], ['y', 2]], upperArmL: w(0.93, 0.18, -0.32), forearmL: w(0.98, 0.14, -0.12), upperArmR: w(0.93, 0.18, 0.32), forearmR: w(0.98, 0.14, 0.12) }) },
    { at: 1, e: 'lin', root: R(0.19, 0, 82), pose: P({ ...PROP, spine: [['x', 16]], chest: [['x', 8]], neck: [['x', -8]], head: [['x', -8], ['y', 2]], upperArmL: w(0.9, -0.28, -0.34), forearmL: w(0.94, -0.3, -0.14), upperArmR: w(0.9, -0.28, 0.34), forearmR: w(0.94, -0.3, 0.14) }) },
  ],
  recovery: [
    { at: 0.28, e: 'out', root: R(0.16, 0, 80), pose: P({ ...PROP, spine: [['x', 26]], chest: [['x', 12]], neck: [['x', -14]], head: [['x', -14], ['y', 4]], upperArmL: w(-0.35, -0.8, -0.48), forearmL: w(-0.6, -0.72, -0.35), upperArmR: w(-0.35, -0.8, 0.48), forearmR: w(-0.6, -0.72, 0.35) }) },
    { at: 0.66, root: R(0.05, 0, 64), pose: P({ ...DIP, spine: [['x', 14]], chest: [['x', 6]] }) },
    stance(1),
  ],
};

/** The front leg stands. The rear leg goes up straight, and its heel comes down on the front. */
const COMET_BODY: Partial<Pose> = {
  hips: [['x', -14]], spine: [['x', 4]], chest: [['x', 6]], head: [['x', 6], ['y', 2]],
  upperArmL: w(-0.1, -0.45, -0.88), forearmL: w(-0.25, -0.75, -0.6), upperArmR: w(-0.35, -0.4, 0.84), forearmR: w(-0.5, -0.65, 0.55),
  thighL: w(0.02, -1, -0.04), shinL: w(-0.1, -0.99, 0), footL: w(0.95, -0.28, -0.1),
};
const COMET_HEEL: MoveClip = {
  startup: [
    stance(0),
    { at: 0.4, root: R(0.04, 0, 74), pose: P({ ...COMET_BODY, hips: [['x', 0]], spine: [['x', 14]], thighR: w(0.55, -0.82, 0.15), shinR: w(-0.7, -0.7, 0), footR: w(0.3, -0.95, 0) }) },
    { at: 0.78, e: 'out', root: R(0.1, 0.02, 84), pose: P({ ...COMET_BODY, hips: [['x', -24]], thighR: w(0.48, 0.87, 0.1), shinR: w(0.42, 0.9, 0), footR: w(-0.5, 0.86, 0) }) },
  ],
  active: [
    { at: 0, e: 'in', root: R(0.16, 0, 86), pose: P({ ...COMET_BODY, hips: [['x', -18]], thighR: w(0.86, 0.5, 0.06), shinR: w(0.87, 0.48, 0), footR: w(0, 1, 0) }) },
    { at: 1, e: 'lin', root: R(0.24, 0, 86), pose: P({ ...COMET_BODY, hips: [['x', -8]], spine: [['x', 12]], thighR: w(0.99, 0.08, 0.04), shinR: w(0.99, 0.06, 0), footR: w(0.3, 0.95, 0) }) },
  ],
  recovery: [
    { at: 0.25, e: 'in', root: R(0.26, 0, 82), pose: P({ ...COMET_BODY, hips: [['x', 0]], spine: [['x', 20]], chest: [['x', 10]], neck: [['x', -8]], thighL: w(-0.2, -0.97, -0.08), shinL: w(-0.62, -0.78, 0), thighR: w(0.72, -0.69, 0.1), shinR: w(0.2, -0.98, 0), footR: w(0.98, 0.1, 0) }) },
    // The rear leg is in front now. The body turns back over both feet.
    { at: 0.65, root: R(0.1, 0, 66), pose: P({ ...TALL, spine: [['x', 12]], chest: [['x', 6]] }) },
    stance(1),
  ],
};

// --- air normals ------------------------------------------------------------------------------------------------

/** The legs are together and trail behind the body. */
const TRAIL: Partial<Pose> = {
  thighL: w(0.3, -0.95, -0.08), shinL: w(-0.8, -0.6, 0), footL: w(-0.7, -0.7, 0), thighR: w(0.05, -0.99, 0.08), shinR: w(-0.88, -0.46, 0), footR: w(-0.8, -0.6, 0),
};
/** The arms are out to the sides and a little down, as in the hover. */
const TRIM: Partial<Pose> = { upperArmL: w(0, -0.4, -0.92), forearmL: w(0.25, -0.25, -0.93), upperArmR: w(-0.1, -0.4, 0.92), forearmR: w(0.15, -0.25, 0.95) };
const airStart: PartKey = { at: 0, root: R(0, -0.2, 62), pose: P({ ...TRAIL, ...TRIM, spine: [['x', 12]] }) };
/** The end of the air recovery. The fighter is then free in the air, so this is the pose of the fall. */
const free: PartKey = { at: 1, root: DRIFT_ROOT, pose: DRIFT };
/** The knees take the weight, and both arms go out and stop the body. */
const LAND: MoveClip['recovery'] = [
  { at: 0.35, e: 'out', root: R(0, 0, 60), pose: P({ ...DIP, ...TRIM, spine: [['x', 22]], chest: [['x', 8]], neck: [['x', -10]], head: [['x', -8], ['y', 20]] }) },
  stance(1),
];

const AIR_SPARK: MoveClip = {
  startup: [airStart, { at: 0.55, root: R(-0.04, -0.26, 44), pose: P({ ...TRAIL, spine: [['x', 16]], chest: [['x', 6], ['y', 16]], head: [['x', -4], ['y', 24]], upperArmL: w(-0.35, -0.3, -0.88), forearmL: w(0.85, 0.05, 0.4), upperArmR: w(-0.4, -0.6, 0.7), forearmR: w(-0.6, -0.6, 0.5) }) }],
  active: [
    { at: 0, e: 'out', root: R(0.05, -0.34, 56), pose: P({ ...TRAIL, ...REAR_BRACE, spine: [['x', 20]], chest: [['x', 8], ['y', -24]], head: [['x', -10], ['y', 48]], upperArmL: w(0.93, -0.36, -0.1), forearmL: w(0.94, -0.34, 0), handL: w(0.97, -0.2, 0) }) },
    { at: 1, root: R(0.06, -0.34, 56), pose: P({ ...TRAIL, ...REAR_BRACE, spine: [['x', 21]], chest: [['x', 8], ['y', -26]], head: [['x', -10], ['y', 50]], upperArmL: w(0.94, -0.34, -0.1), forearmL: w(0.95, -0.3, 0), handL: w(0.6, 0.8, 0) }) },
  ],
  fall: [free],
  recovery: LAND,
};

/** The body stays upright over the knee, and the arms push down at the sides. */
const GLIDE_KNEE_POSE = P({
  spine: [['x', -4]], chest: [['x', 4]], head: [['x', 10], ['y', 8]],
  upperArmL: w(-0.2, -0.85, -0.5), forearmL: w(-0.1, -0.95, -0.3), handL: w(0.6, -0.5, -0.6), upperArmR: w(-0.3, -0.85, 0.45), forearmR: w(-0.2, -0.95, 0.25), handR: w(0.5, -0.5, 0.7),
  thighL: w(-0.1, -0.99, -0.06), shinL: w(-0.35, -0.94, 0), footL: w(-0.1, -0.99, 0), thighR: w(0.97, -0.22, 0.05), shinR: w(-0.55, -0.83, 0), footR: w(-0.3, -0.95, 0),
});
const GLIDE_KNEE: MoveClip = {
  startup: [airStart, { at: 0.55, root: R(-0.05, -0.18, 66), pose: P({ ...TRAIL, spine: [['x', 20]], upperArmL: w(0.3, 0.35, -0.88), forearmL: w(0.5, 0.7, -0.5), upperArmR: w(0.1, 0.35, 0.93), forearmR: w(0.3, 0.7, 0.6) }) }],
  active: [
    { at: 0, e: 'out', root: R(0.13, -0.24, 82), pose: GLIDE_KNEE_POSE },
    { at: 1, root: R(0.17, -0.24, 84), pose: { ...GLIDE_KNEE_POSE, spine: [['x', -8]], thighR: w(0.98, -0.14, 0.05) } },
  ],
  fall: [free],
  recovery: LAND,
};

/** The hand is flat as a blade. It goes from over the head to the front and down. */
const AIR_ARC: MoveClip = {
  startup: [airStart, { at: 0.6, root: R(-0.03, -0.18, 58), pose: P({ ...TRAIL, spine: [['x', 0]], chest: [['x', -6], ['y', -16]], head: [['x', 6], ['y', 34]], upperArmL: w(0.65, -0.65, -0.4), forearmL: w(0.8, -0.55, -0.1), upperArmR: w(0.05, 0.96, 0.28), forearmR: w(-0.1, 0.99, 0) }) }],
  active: [
    { at: 0, e: 'in', root: R(0.07, -0.38, 74), pose: P({ ...TRAIL, ...LEAD_BRACE, spine: [['x', 16]], chest: [['x', 8], ['y', 20]], head: [['x', -6], ['y', -8]], upperArmR: w(0.96, -0.16, 0.22), forearmR: w(0.98, -0.18, 0.05), handR: w(0.95, -0.3, 0) }) },
    { at: 1, e: 'lin', root: R(0.1, -0.32, 82), pose: P({ ...TRAIL, ...LEAD_BRACE, spine: [['x', 28]], chest: [['x', 12], ['y', 28]], neck: [['x', -8]], head: [['x', -14], ['y', -22]], upperArmR: w(0.72, -0.68, 0.1), forearmR: w(0.7, -0.71, 0), handR: w(0.65, -0.76, 0) }) },
  ],
  fall: [free],
  recovery: LAND,
};

/** The body lies back on the air, and the near leg goes out. The other leg stays folded. */
const GLIDE_KICK_POSE = P({
  hips: [['x', -34]], spine: [['x', 6]], chest: [['x', 8]], neck: [['x', 8]], head: [['x', 14], ['y', 4]],
  upperArmL: w(-0.35, -0.3, -0.88), forearmL: w(-0.6, -0.5, -0.6), upperArmR: w(-0.6, -0.35, 0.72), forearmR: w(-0.75, -0.5, 0.45),
  thighR: w(0.94, -0.34, 0.04), shinR: w(0.94, -0.34, 0), footR: w(0.6, 0.8, 0), thighL: w(0.7, -0.7, -0.1), shinL: w(-0.75, -0.66, 0), footL: w(-0.2, -0.98, 0),
});
const GLIDE_KICK: MoveClip = {
  startup: [airStart, { at: 0.6, root: R(-0.02, -0.24, 72), pose: P({ ...TRIM, hips: [['x', -10]], spine: [['x', 16]], chest: [['x', 10]], head: [['y', 12]], thighR: w(0.88, 0.42, 0.08), shinR: w(-0.2, -0.98, 0), footR: w(0.7, -0.7, 0), thighL: w(0.75, -0.65, -0.1), shinL: w(-0.75, -0.66, 0), footL: w(-0.2, -0.98, 0) }) }],
  active: [
    { at: 0, e: 'out', root: R(0.05, -0.26, 84), pose: GLIDE_KICK_POSE },
    { at: 1, root: R(0.09, -0.26, 84), pose: { ...GLIDE_KICK_POSE, hips: [['x', -40]] } },
  ],
  fall: [free],
  recovery: LAND,
};

/** The palms are flat, one on the other. The straight legs go back as the arms come down. */
const ZENITH_SMASH: MoveClip = {
  startup: [
    airStart,
    {
      at: 0.66, root: R(-0.04, -0.1, 76), pose: P({
        spine: [['x', -10]], chest: [['x', -12]], head: [['x', 8], ['y', 6]], upperArmL: w(0.1, 0.96, -0.25), forearmL: w(-0.05, 0.98, 0.15), upperArmR: w(0.1, 0.96, 0.25), forearmR: w(-0.05, 0.98, -0.15),
        thighL: w(0.7, -0.7, -0.1), shinL: w(-0.6, -0.8, 0), footL: w(-0.2, -0.98, 0), thighR: w(0.6, -0.78, 0.1), shinR: w(-0.7, -0.7, 0), footR: w(-0.3, -0.95, 0),
      }),
    },
  ],
  active: [
    {
      at: 0, e: 'in', root: R(0.08, -0.36, 84), pose: P({
        ...TRAIL, spine: [['x', 18]], chest: [['x', 10]], neck: [['x', -8]], head: [['x', -8]], upperArmL: w(0.95, 0, -0.28), forearmL: w(0.97, -0.08, 0.2), upperArmR: w(0.95, 0, 0.28), forearmR: w(0.97, -0.08, -0.2),
      }),
    },
    {
      at: 1, e: 'lin', root: R(0.12, -0.16, 84), pose: P({
        hips: [['x', 26]], spine: [['x', 26]], chest: [['x', 14]], neck: [['x', -18]], head: [['x', -18]], upperArmL: w(0.5, -0.83, -0.24), forearmL: w(0.42, -0.9, 0.16), upperArmR: w(0.5, -0.83, 0.24), forearmR: w(0.42, -0.9, -0.16),
        thighL: w(-0.5, -0.86, -0.06), shinL: w(-0.8, -0.6, 0), footL: w(-0.9, -0.4, 0), thighR: w(-0.6, -0.8, 0.06), shinR: w(-0.85, -0.52, 0), footR: w(-0.92, -0.38, 0),
      }),
    },
  ],
  fall: [free],
  recovery: LAND,
};

/** Both legs are one straight line down to the target, and the flat feet hit. The arms are out for the balance. */
const NADIR_POSE = P({
  hips: [['x', -20]], spine: [['x', 12]], chest: [['x', 10]], neck: [['x', 6]], head: [['x', 14], ['y', 4]],
  upperArmL: w(-0.25, 0.3, -0.92), forearmL: w(-0.1, 0.55, -0.83), upperArmR: w(-0.35, 0.3, 0.88), forearmR: w(-0.2, 0.55, 0.8),
  thighL: w(0.52, -0.85, -0.05), shinL: w(0.46, -0.89, 0.02), footL: w(0.98, 0.1, 0), thighR: w(0.46, -0.88, 0.05), shinR: w(0.4, -0.92, -0.02), footR: w(0.98, 0.1, 0),
});
const NADIR_KICK: MoveClip = {
  startup: [
    airStart,
    {
      at: 0.66, root: R(-0.04, -0.1, 76), pose: P({
        spine: [['x', 28]], chest: [['x', 14]], neck: [['x', -4]], head: [['x', 0], ['y', 8]], upperArmL: w(0.3, -0.6, -0.74), forearmL: w(0.6, 0.2, -0.75), upperArmR: w(0.2, -0.6, 0.77), forearmR: w(0.5, 0.2, 0.83),
        thighL: w(0.86, 0.5, -0.08), shinL: w(-0.3, -0.95, 0), footL: w(0.9, -0.4, 0), thighR: w(0.88, 0.45, 0.08), shinR: w(-0.3, -0.95, 0), footR: w(0.9, -0.4, 0),
      }),
    },
  ],
  active: [
    { at: 0, e: 'in', root: R(0.05, -0.1, 84), pose: NADIR_POSE },
    { at: 1, root: R(0.08, -0.14, 84), pose: { ...NADIR_POSE, spine: [['x', 18]], upperArmL: w(-0.25, 0.55, -0.8), upperArmR: w(-0.35, 0.55, 0.76) } },
  ],
  fall: [free],
  recovery: LAND,
};

// --- command normals --------------------------------------------------------------------------------------------

/** The near paw goes from the hip to the sky, with the palm up. The other arm goes down, so the two arms make one upright line. */
const UPLINK_PALM: MoveClip = {
  startup: [
    stance(0),
    {
      at: 0.6, root: R(-0.02, 0, 60), pose: P({
        ...DIP, spine: [['x', 20], ['y', -8]], chest: [['x', 6], ['y', -18]], neck: [['x', -8]], head: [['x', -14], ['y', 34]],
        upperArmL: w(0.6, 0.35, -0.7), forearmL: w(0.5, 0.86, 0), upperArmR: w(-0.62, -0.74, 0.25), forearmR: w(0.55, -0.78, 0.3), handR: w(0.95, 0, 0.3),
      }),
    },
  ],
  active: [
    {
      at: 0, e: 'in', root: R(0.14, 0, 78), pose: P({
        ...PROP, ...LEAD_FOLD, spine: [['x', 6], ['y', 6]], chest: [['x', 0], ['y', 22]], neck: [['x', -6]], head: [['x', -10], ['y', -12]], upperArmR: w(0.93, -0.3, 0.15), forearmR: w(0.9, 0.42, 0), handR: w(0.95, 0.25, 0),
      }),
    },
    {
      at: 1, e: 'out', root: R(0.16, 0.02, 82), pose: P({
        ...TALL, spine: [['x', -6], ['y', 8]], chest: [['x', -8], ['y', 24]], neck: [['x', -10]], head: [['x', -24], ['y', -16]], upperArmL: w(-0.12, -0.97, -0.22), forearmL: w(-0.1, -0.99, -0.05), handL: w(0.8, -0.55, -0.2),
        upperArmR: w(0.3, 0.95, 0.06), forearmR: w(0.12, 0.99, 0), handR: w(0.85, 0.5, 0),
      }),
    },
  ],
  recovery: [
    {
      at: 0.32, root: R(0.14, 0, 80), pose: P({
        ...TALL, spine: [['x', -4], ['y', 6]], chest: [['x', -6], ['y', 22]], neck: [['x', -8]], head: [['x', -18], ['y', -12]], upperArmL: w(-0.05, -0.97, -0.24), forearmL: w(0.1, -0.98, -0.1),
        upperArmR: w(0.32, 0.93, 0.18), forearmR: w(0.1, 0.99, 0.1), handR: w(0.6, 0.8, 0),
      }),
    },
    { at: 0.68, root: R(0.05, 0, 64), pose: P({ ...TALL, spine: [['x', 8]], chest: [['x', 4]], upperArmR: w(0.55, -0.6, 0.58), forearmR: w(0.8, 0.45, 0.4) }) },
    stance(1),
  ],
};

/** The body sits on the near heel. The far leg is long in front, and it goes around with the body. */
const LOOP_POSE = P({
  hips: [['x', 6]], spine: [['x', 26]], chest: [['x', 10]], neck: [['x', -14]], head: [['x', -14], ['y', 6]],
  upperArmL: d(0.92, 0.1, 0.38), forearmL: d(0.95, 0.25, 0.2), upperArmR: d(-0.82, -0.55, -0.15), forearmR: d(-0.55, -0.83, -0.1), handR: d(-0.9, -0.3, 0.2),
  thighL: d(0.14, -0.28, 0.95), shinL: d(0.06, -0.22, 0.97), footL: d(0, 0.85, 0.5), thighR: d(-0.35, 0.02, 0.93), shinR: d(0.1, -0.62, -0.78), footR: d(0, -0.95, 0.3),
});
/** One full turn. The leg points to the target at the yaw -270. */
const GROUND_LOOP: MoveClip = {
  startup: [
    stance(0),
    { at: 0.3, root: R(0, 0, 40), pose: P({ ...DIP, spine: [['x', 24]], chest: [['x', 10], ['y', 24]], neck: [['x', -10]], head: [['x', -8], ['y', 14]], upperArmL: d(-0.2, -0.5, 0.85), forearmL: d(-0.85, 0, 0.5), upperArmR: d(-0.7, -0.6, -0.3), forearmR: d(-0.6, -0.7, -0.3) }) },
    { at: 0.64, e: 'in', root: R(0.05, 0, -90), pose: { ...LOOP_POSE, thighL: d(0.4, -0.2, 0.9), shinL: d(0.1, -0.75, -0.6), footL: d(0, -0.7, 0.7) } },
  ],
  active: [
    { at: 0, e: 'lin', root: R(0.12, 0, -240), pose: LOOP_POSE },
    { at: 1, e: 'lin', root: R(0.14, 0, -290), pose: LOOP_POSE },
  ],
  recovery: [
    { at: 0.28, e: 'out', root: R(0.1, 0, -318), pose: { ...LOOP_POSE, thighL: d(0.2, -0.12, 0.95), shinL: d(0.05, -0.8, 0.5), footL: d(0, 0, 1) } },
    { at: 0.65, root: R(0.04, 0, -308), pose: P({ ...DIP, spine: [['x', 20]], chest: [['x', 8]], neck: [['x', -8]] }) },
    stance(1, -1),
  ],
};

// --- specials ---------------------------------------------------------------------------------------------------

/** The body is side-on, and the two arms are one line through the shoulders. The shot leaves the front paw. */
const GLINT_BOLT: MoveClip = {
  startup: [
    stance(0),
    {
      at: 0.62, root: R(-0.05, 0, 28), pose: P({
        ...TALL, spine: [['x', 4]], chest: [['x', 2], ['y', 8]], head: [['y', 44]], upperArmL: w(0.15, 0.2, -0.95), forearmL: w(0.35, 0.93, 0), handL: w(-0.3, 0.95, 0), upperArmR: w(-0.3, -0.8, 0.5), forearmR: w(0.35, 0.3, 0.88),
      }),
    },
  ],
  active: [
    {
      at: 0, e: 'in', root: R(-0.13, 0, 14), pose: P({
        ...PROP, spine: [['x', 4], ['z', -4]], chest: [['x', 2], ['y', -8]], head: [['y', 72]], upperArmL: w(0.93, -0.36, 0), forearmL: w(0.94, -0.34, 0.05), handL: w(0.99, -0.1, 0), upperArmR: w(-0.92, -0.3, 0.25), forearmR: w(-0.95, -0.25, 0.15),
      }),
    },
  ],
  recovery: [
    // The shot pushes the arm up and the body back.
    {
      at: 0.2, e: 'out', root: R(-0.2, 0, 18), pose: P({
        ...PROP, thighL: w(0.76, -0.64, -0.1), shinL: w(0.12, -0.99, 0), spine: [['x', 0]], chest: [['x', -2], ['y', -4]], head: [['y', 66]], upperArmL: w(0.9, 0.05, -0.2), forearmL: w(0.75, 0.66, 0), handL: w(0.3, 0.95, 0), upperArmR: w(-0.9, -0.38, 0.25), forearmR: w(-0.92, -0.35, 0.15),
      }),
    },
    { at: 0.62, root: R(-0.07, 0, 40), pose: P({ ...TALL, spine: [['x', 6]], head: [['y', 42]], upperArmL: w(0.65, -0.6, -0.45), forearmL: w(0.85, 0.5, 0.1), upperArmR: w(-0.4, -0.85, 0.35), forearmR: w(0, -0.75, 0.66) }) },
    stance(1),
  ],
};

/** The paws are together in front of the chest, and the level forearms are the barrel. The body is behind it as a prop. */
const LANCE_POSE = P({
  ...PROP, spine: [['x', 12]], chest: [['x', 4]], neck: [['x', -4]], head: [['x', -4], ['y', 8]],
  upperArmL: w(0.62, -0.72, -0.28), forearmL: w(0.92, 0.02, 0.38), handL: w(0.98, 0, 0.1), upperArmR: w(0.62, -0.72, 0.28), forearmR: w(0.92, 0.02, -0.38), handR: w(0.98, 0, -0.1),
});
const LUMEN_LANCE: MoveClip = {
  startup: [
    stance(0),
    {
      at: 0.45, root: R(-0.06, 0, 74), pose: P({
        ...TALL, spine: [['x', -4]], chest: [['x', -8]], head: [['x', 4], ['y', 10]], upperArmL: w(0.05, 0.05, -0.99), forearmL: w(0.3, 0.1, -0.95), handL: w(0.5, 0.85, 0), upperArmR: w(0.05, 0.05, 0.99), forearmR: w(0.3, 0.1, 0.95), handR: w(0.5, 0.85, 0),
      }),
    },
    // The arms close in front, and the paws lock.
    { at: 0.8, e: 'in', root: R(-0.02, 0, 78), pose: { ...LANCE_POSE, upperArmL: w(0.55, -0.7, -0.45), forearmL: w(0.75, 0.3, 0.58), upperArmR: w(0.55, -0.7, 0.45), forearmR: w(0.75, 0.3, -0.58) } },
  ],
  // One round has the time between two hits of the beam, so the body shakes with each hit.
  active: [
    { at: 0, e: 'out', root: R(0.04, 0, 80), pose: LANCE_POSE },
    { at: 0.5, root: R(0, 0, 80), pose: { ...LANCE_POSE, spine: [['x', 9]], upperArmL: w(0.54, -0.78, -0.32), upperArmR: w(0.54, -0.78, 0.32) } },
  ],
  round: 4,
  recovery: [
    { at: 0.25, e: 'out', root: R(0, 0, 74), pose: P({ ...PROP, spine: [['x', 2]], chest: [['x', -4]], head: [['x', 0], ['y', 12]], upperArmL: w(0.7, 0.1, -0.7), forearmL: w(0.75, 0.6, -0.25), upperArmR: w(0.65, 0.1, 0.75), forearmR: w(0.7, 0.6, 0.35) }) },
    { at: 0.62, root: R(0, 0, 62), pose: P({ ...TALL, spine: [['x', 14]], chest: [['x', 8]], upperArmL: w(0.35, -0.9, -0.25), forearmL: w(0.75, -0.6, 0), upperArmR: w(0.1, -0.93, 0.35), forearmR: w(0.65, -0.65, 0.3) }) },
    stance(1),
  ],
};

/** One knee is on the floor, and the near paw is flat on it. The other arm goes up as the column does. */
const PILLAR_POSE = P({
  hips: [['x', 40]], spine: [['x', 34]], chest: [['x', 14], ['y', 18]], neck: [['x', -34]], head: [['x', -30], ['y', -8]],
  upperArmR: w(0.35, -0.92, 0.16), forearmR: w(0.25, -0.97, 0), handR: w(0.95, -0.3, 0), upperArmL: w(-0.75, 0.2, -0.62), forearmL: w(-0.85, 0.4, -0.3),
  thighL: w(0.96, 0.14, -0.24), shinL: w(-0.3, -0.95, 0), footL: w(1, -0.28, 0), thighR: w(-0.72, -0.66, 0.22), shinR: w(-0.99, -0.06, 0.05), footR: w(-0.4, -0.9, 0),
});
const BEACON_PILLAR: MoveClip = {
  startup: [
    stance(0),
    {
      at: 0.55, root: R(-0.03, 0.02, 70), pose: P({
        ...TALL, spine: [['x', -6]], chest: [['x', -8], ['y', -10]], head: [['x', 4], ['y', 22]], upperArmR: w(0.15, 0.96, 0.24), forearmR: w(-0.05, 0.99, 0), handR: w(0.5, 0.86, 0), upperArmL: w(0.65, -0.6, -0.45), forearmL: w(0.8, -0.55, -0.1), handL: w(0.95, 0.2, 0),
      }),
    },
  ],
  active: [
    { at: 0, e: 'in', root: R(-0.02, 0, 78), pose: PILLAR_POSE },
    { at: 1, e: 'out', root: R(-0.02, 0, 78), pose: { ...PILLAR_POSE, neck: [['x', -38]], head: [['x', -38], ['y', -8]], upperArmL: w(-0.4, 0.78, -0.48), forearmL: w(-0.3, 0.95, -0.1) } },
  ],
  recovery: [
    { at: 0.35, root: R(-0.02, 0, 76), pose: { ...PILLAR_POSE, neck: [['x', -36]], head: [['x', -34], ['y', -4]], upperArmL: w(-0.35, 0.65, -0.68), forearmL: w(-0.2, 0.9, -0.38) } },
    { at: 0.7, root: R(0.05, 0, 64), pose: P({ ...DIP, spine: [['x', 20]], chest: [['x', 8]], neck: [['x', -10]], head: [['x', -6], ['y', 20]], upperArmR: w(0.4, -0.85, 0.35), forearmR: w(0.6, -0.72, 0.3) }) },
    stance(1),
  ],
};

/** The legs are straight and near to each other, and the arms push down. The fighter leaves the floor in this pose. */
const LIFT_POSE = P({
  spine: [['x', 2]], chest: [['x', -4]], neck: [['x', -4]], head: [['x', -12], ['y', 22]],
  upperArmL: w(-0.15, -0.88, -0.45), forearmL: w(-0.05, -0.97, -0.22), handL: w(0.6, -0.4, -0.7), upperArmR: w(-0.25, -0.88, 0.42), forearmR: w(-0.15, -0.97, 0.2), handR: w(0.5, -0.4, 0.77),
  thighL: w(0.1, -0.99, -0.06), shinL: w(-0.1, -0.99, 0), footL: w(0.05, -1, 0), thighR: w(-0.08, -0.99, 0.06), shinR: w(-0.18, -0.98, 0), footR: w(-0.1, -0.99, 0),
});
const BURNER_LIFT: MoveClip = {
  startup: [
    stance(0),
    { at: 0.28, e: 'out', root: R(-0.02, -0.4, 60), pose: P({ ...DIP, spine: [['x', 26]], chest: [['x', 8]], neck: [['x', -10]], head: [['x', -10], ['y', 22]], upperArmL: w(-0.5, -0.6, -0.62), forearmL: w(-0.3, -0.9, -0.3), upperArmR: w(-0.6, -0.6, 0.53), forearmR: w(-0.4, -0.88, 0.25) }) },
    { at: 0.7, root: R(0, -0.12, 62), pose: LIFT_POSE },
  ],
  active: [{ at: 0, root: R(0, -0.1, 62), pose: { ...LIFT_POSE, spine: [['x', -4]], head: [['x', -16], ['y', 22]] } }],
  // The flight goes on after the move, so the last pose is its hover.
  recovery: [{ ...HOVER, at: 1 }],
};

/** The body leans over the target, and the legs trail. The far paw holds the near arm, and the near arm points along the way of the bolt. */
const SLANT_BOLT: MoveClip = {
  startup: [
    airStart,
    {
      at: 0.6, root: R(-0.04, -0.16, 66), pose: P({
        ...TRAIL, hips: [['x', 10]], spine: [['x', 8]], chest: [['x', 0], ['y', -12]], neck: [['x', -6]], head: [['x', 2], ['y', 30]], upperArmR: w(0.35, 0.1, 0.93), forearmR: w(0.15, 0.97, -0.15), handR: w(-0.2, 0.97, 0), upperArmL: w(0.55, -0.7, -0.45), forearmL: w(0.6, 0.45, 0.65),
      }),
    },
  ],
  active: [
    {
      at: 0, e: 'in', root: R(-0.17, -0.1, 80), pose: P({
        hips: [['x', 24]], spine: [['x', 12]], chest: [['x', 6], ['y', 14]], neck: [['x', -18]], head: [['x', -12], ['y', -8]],
        upperArmR: w(0.62, -0.77, 0.15), forearmR: w(0.64, -0.77, 0), handR: w(0.75, -0.66, 0), upperArmL: w(0.45, -0.85, -0.25), forearmL: w(0.35, -0.6, 0.72),
        thighL: w(-0.35, -0.93, -0.06), shinL: w(-0.88, -0.48, 0), footL: w(-0.95, -0.3, 0), thighR: w(-0.62, -0.78, 0.06), shinR: w(-0.9, -0.42, 0), footR: w(-0.95, -0.3, 0),
      }),
    },
  ],
  fall: [
    {
      at: 0.3, e: 'out', root: R(-0.22, -0.1, 76), pose: P({
        hips: [['x', 14]], spine: [['x', 10]], chest: [['x', 0], ['y', 8]], neck: [['x', -10]], head: [['x', -4], ['y', 4]],
        upperArmR: w(0.85, -0.3, 0.42), forearmR: w(0.8, 0.55, 0.1), handR: w(0.5, 0.86, 0), upperArmL: w(0.3, -0.7, -0.65), forearmL: w(0.7, -0.35, -0.5),
        thighL: w(0.1, -0.98, -0.06), shinL: w(-0.7, -0.7, 0), footL: w(-0.6, -0.8, 0), thighR: w(-0.2, -0.97, 0.06), shinR: w(-0.8, -0.6, 0), footR: w(-0.7, -0.7, 0),
      }),
    },
    free,
  ],
  recovery: LAND,
};

// --- throw and hyper --------------------------------------------------------------------------------------------

/** Both paws are on the target, one on each side. */
const CLAMP: Partial<Pose> = { upperArmL: w(0.82, -0.3, -0.48), forearmL: w(0.95, 0.12, 0.28), upperArmR: w(0.82, -0.3, 0.48), forearmR: w(0.95, 0.12, -0.28) };
/** The arms and the legs are stiff, and the head goes back. */
const SHOCK_POSE = P({
  ...PROP, spine: [['x', -6]], chest: [['x', -8]], neck: [['x', -8]], head: [['x', -14], ['y', 4]], upperArmL: w(0.9, 0, -0.42), forearmL: w(0.97, 0.2, 0.15), upperArmR: w(0.9, 0, 0.42), forearmR: w(0.97, 0.2, -0.15),
});
const STATIC_HURL: MoveClip = {
  startup: [
    stance(0),
    { at: 0.55, root: R(0, 0, 72), pose: P({ ...TALL, spine: [['x', 8]], chest: [['x', 2]], head: [['y', 10]], upperArmL: w(0.3, -0.35, -0.88), forearmL: w(0.85, 0.2, -0.45), handL: w(0.6, 0.8, 0), upperArmR: w(0.25, -0.35, 0.9), forearmR: w(0.85, 0.2, 0.45), handR: w(0.6, 0.8, 0) }) },
  ],
  active: [
    { at: 0, e: 'out', root: R(0.08, 0, 82), pose: P({ ...PROP, ...CLAMP, spine: [['x', 12]], chest: [['x', 6]], head: [['x', -2], ['y', 2]] }) },
  ],
  // The hold takes 24 of the 26 ticks. Its two hits come on the ticks 8 and 16, and then the arms push.
  recovery: [
    { at: 0.31, e: 'in', root: R(0.02, 0, 80), pose: SHOCK_POSE },
    { at: 0.46, e: 'out', root: R(0.06, 0, 82), pose: P({ ...PROP, ...CLAMP, spine: [['x', 16]], chest: [['x', 10]], neck: [['x', 4]], head: [['x', 8], ['y', 2]] }) },
    { at: 0.615, e: 'in', root: R(0.02, 0, 80), pose: SHOCK_POSE },
    { at: 0.78, root: R(-0.08, 0, 78), pose: P({ ...DIP, spine: [['x', 14]], chest: [['x', 4]], head: [['x', -4], ['y', 4]], upperArmL: w(0.35, -0.6, -0.72), forearmL: w(0.88, 0.35, 0.3), upperArmR: w(0.35, -0.6, 0.72), forearmR: w(0.88, 0.35, -0.3) }) },
    { at: 0.9, e: 'out', root: R(0.14, 0, 82), pose: P({ ...PROP, spine: [['x', 16]], chest: [['x', 8]], head: [['x', -6], ['y', 2]], upperArmL: w(0.95, 0.12, -0.25), forearmL: w(0.96, 0.26, 0), handL: w(0.5, 0.86, 0), upperArmR: w(0.95, 0.12, 0.25), forearmR: w(0.96, 0.26, 0), handR: w(0.5, 0.86, 0) }) },
    stance(1),
  ],
};

/** The feet are far from each other, and both knees bend. */
const WIDE: Partial<Pose> = {
  thighL: w(0.8, -0.56, -0.2), shinL: w(0.04, -1, -0.04), footL: w(1, -0.28, 0), thighR: w(-0.7, -0.68, 0.24), shinR: w(-0.5, -0.86, 0.04), footR: w(0.7, -0.5, 0.45),
};
/** One paw is over the other, with a gap between them. The light comes out of the gap. */
const FLOOD_POSE = P({
  ...WIDE, spine: [['x', 16]], chest: [['x', 6], ['y', 8]], neck: [['x', -10]], head: [['x', -8], ['y', 0]],
  upperArmL: w(0.88, 0.3, -0.12), forearmL: w(0.96, 0.06, 0.22), handL: w(0.45, 0.88, 0), upperArmR: w(0.72, -0.68, 0.1), forearmR: w(0.95, -0.22, -0.18), handR: w(0.5, -0.86, 0),
});
const PRISM_FLOOD: MoveClip = {
  // The first key holds in the freeze: the feet are wide, and both arms are straight up with the paws near to each other.
  startup: [
    {
      at: 0, root: R(-0.05, 0, 68), pose: P({
        ...WIDE, spine: [['x', -2]], chest: [['x', -6]], neck: [['x', -6]], head: [['x', -14], ['y', 14]], upperArmL: w(0.08, 0.95, -0.3), forearmL: w(0.02, 0.95, 0.3), upperArmR: w(0.08, 0.95, 0.3), forearmR: w(0.02, 0.95, -0.3),
      }),
    },
    {
      at: 0.6, root: R(-0.1, 0, 72), pose: P({
        ...WIDE, spine: [['x', -4]], chest: [['x', -6]], head: [['x', 4], ['y', 10]], upperArmL: w(0.1, 0.45, -0.88), forearmL: w(0.55, 0.8, -0.2), upperArmR: w(-0.35, -0.6, 0.72), forearmR: w(0.6, -0.3, 0.74),
      }),
    },
  ],
  // The beam pushes the body, so it shakes until the light ends.
  active: [
    { at: 0, e: 'out', root: R(0.01, 0, 80), pose: FLOOD_POSE },
    { at: 0.5, root: R(-0.03, 0, 80), pose: { ...FLOOD_POSE, spine: [['x', 12]], neck: [['x', -7]], upperArmL: w(0.86, 0.36, -0.16), upperArmR: w(0.7, -0.7, 0.14) } },
  ],
  round: 6,
  recovery: [
    // The arms open and let the heat out. Then the body hangs over the knees.
    { at: 0.22, e: 'out', root: R(-0.02, 0, 74), pose: P({ ...WIDE, spine: [['x', -4]], chest: [['x', -8]], head: [['x', -6], ['y', 8]], upperArmL: w(0.2, 0.25, -0.94), forearmL: w(0.45, 0.75, -0.48), upperArmR: w(-0.2, -0.35, 0.91), forearmR: w(0.1, -0.3, 0.95) }) },
    { at: 0.6, root: R(-0.02, 0, 68), pose: P({ ...DIP, spine: [['x', 32]], chest: [['x', 18]], neck: [['x', 8]], head: [['x', 10], ['y', 14]], upperArmL: w(0.45, -0.86, -0.22), forearmL: w(0.3, -0.95, 0), upperArmR: w(0.25, -0.92, 0.3), forearmR: w(0.2, -0.97, 0.1) }) },
    stance(1),
  ],
};

// The clips of Raster sweep and Flashover ring are first clips. A later task makes the real ones.

/** The body is side-on, and the rear arm is the balance behind it. The front arm alone is the beam. */
const RASTER_BODY: Partial<Pose> = { chest: [['x', 2], ['y', -8]], head: [['y', 70]], upperArmR: w(-0.92, -0.3, 0.25), forearmR: w(-0.95, -0.25, 0.15) };
/** The three heights of the arm: at the shins, at the belly and over the head of the target. */
const RASTER_LOW = P({
  ...RASTER_BODY, thighL: w(0.95, -0.3, -0.12), shinL: w(-0.3, -0.95, 0), footL: w(1, -0.28, 0), thighR: w(0.35, -0.88, 0.32), shinR: w(-0.93, -0.36, 0.04), footR: w(0.4, -0.9, 0.15),
  spine: [['x', 28], ['z', -18]], neck: [['x', -12]], upperArmL: w(0.45, -0.89, 0), forearmL: w(0.5, -0.86, 0.04), handL: w(0.96, -0.28, 0),
});
const RASTER_LEVEL = P({
  ...RASTER_BODY, ...PROP, spine: [['x', 6], ['z', -4]], upperArmL: w(0.9, -0.44, 0), forearmL: w(0.94, -0.34, 0.05), handL: w(0.99, 0, 0),
});
const RASTER_HIGH = P({
  ...RASTER_BODY, ...PROP, spine: [['x', -4], ['z', 6]], chest: [['x', -4], ['y', -8]], upperArmL: w(0.86, 0.5, 0), forearmL: w(0.86, 0.5, 0.05), handL: w(0.96, 0.28, 0),
});
/** The arm between two heights. One part of the sweep ends in this pose, and the next part starts from it. */
const RASTER_RISE = P({
  ...RASTER_BODY, ...PROP, spine: [['x', 14], ['z', -7]], upperArmL: w(0.78, -0.62, 0), forearmL: w(0.82, -0.56, 0.04), handL: w(0.98, -0.15, 0),
});
const RASTER_LIFT = P({
  ...RASTER_BODY, ...PROP, spine: [['x', 1], ['z', 1]], upperArmL: w(0.99, 0.02, 0), forearmL: w(0.99, 0.08, 0.05), handL: w(0.98, 0.14, 0),
});
/** The arm shakes one time for each hit of its beam. */
const raster = (pose: Pose): MoveClip['active'] => [
  { at: 0, e: 'out', root: R(-0.1, 0, 14), pose },
  { at: 0.5, root: R(-0.13, 0, 15), pose: { ...pose, chest: [['x', 0], ['y', -5]] } },
];
const RASTER_SWEEP: MoveClip = {
  // The first key holds in the freeze: the far paw is at the ear, and the near paw holds its arm.
  startup: [
    {
      at: 0, root: R(-0.05, 0, 28), pose: P({
        ...TALL, spine: [['x', 4]], chest: [['x', 2], ['y', 8]], head: [['y', 44]], upperArmL: w(0.15, 0.2, -0.95), forearmL: w(0.35, 0.93, 0), handL: w(-0.3, 0.95, 0), upperArmR: w(0.35, -0.6, 0.72), forearmR: w(0.4, 0.75, -0.5),
      }),
    },
    { at: 0.6, root: R(-0.08, 0, 20), pose: { ...RASTER_LOW, upperArmL: w(0.35, -0.5, -0.78), forearmL: w(0.75, -0.6, 0.2) } },
  ],
  active: raster(RASTER_LOW),
  round: 3,
  // The arm stays at its height until the last tick of its beam.
  recovery: [{ at: 0, root: R(-0.1, 0, 14), pose: RASTER_LOW }, { at: 0.5, root: R(-0.1, 0, 14), pose: RASTER_RISE }, stance(1)],
};
const RASTER_SWEEP_2: MoveClip = {
  startup: [{ at: 0, root: R(-0.1, 0, 14), pose: RASTER_RISE }],
  active: raster(RASTER_LEVEL),
  round: 3,
  recovery: [{ at: 0, root: R(-0.1, 0, 14), pose: RASTER_LEVEL }, { at: 0.5, root: R(-0.1, 0, 14), pose: RASTER_LIFT }, stance(1)],
};
const RASTER_SWEEP_3: MoveClip = {
  startup: [{ at: 0, root: R(-0.1, 0, 14), pose: RASTER_LIFT }],
  active: raster(RASTER_HIGH),
  round: 3,
  recovery: [
    // The arm goes on to the sky with the end of the light. Then it falls to the side.
    { at: 0.25, e: 'out', root: R(-0.1, 0, 20), pose: { ...RASTER_HIGH, upperArmL: w(0.4, 0.9, -0.1), forearmL: w(0.2, 0.97, 0), handL: w(-0.2, 0.97, 0) } },
    { at: 0.62, root: R(-0.05, 0, 40), pose: P({ ...TALL, spine: [['x', 8]], head: [['y', 40]], upperArmL: w(0.45, -0.8, -0.4), forearmL: w(0.75, -0.5, 0.3), upperArmR: w(-0.4, -0.85, 0.35), forearmR: w(0, -0.75, 0.66) }) },
    stance(1),
  ],
};

/** The body is open: the arms and the legs point to the four corners, off the floor. The light comes from all of it. */
const RING_POSE = P({
  spine: [['x', -6]], chest: [['x', -10]], neck: [['x', -4]], head: [['x', -12], ['y', 14]],
  upperArmL: w(0.72, 0.5, -0.48), forearmL: w(0.8, 0.52, -0.3), handL: w(0.6, 0.8, 0), upperArmR: w(-0.72, 0.5, 0.48), forearmR: w(-0.8, 0.52, 0.3), handR: w(-0.6, 0.8, 0),
  thighL: w(0.55, -0.82, -0.14), shinL: w(0.4, -0.91, 0), footL: w(0.8, -0.6, 0), thighR: w(-0.55, -0.82, 0.14), shinR: w(-0.5, -0.86, 0), footR: w(-0.3, -0.95, 0),
});
const FLASHOVER_RING: MoveClip = {
  // The first key holds in the freeze: the body is closed, with both arms over the chest.
  startup: [
    {
      at: 0, root: R(-0.02, 0, 62), pose: P({
        ...DIP, spine: [['x', 26]], chest: [['x', 14]], neck: [['x', 4]], head: [['x', 6], ['y', 10]], upperArmL: d(0.2, -0.75, 0.62), forearmL: d(-0.8, 0.5, 0.35), upperArmR: d(-0.2, -0.75, 0.62), forearmR: d(0.8, 0.5, 0.35),
      }),
    },
    { at: 0.7, root: R(0, 0.06, 64), pose: P({ ...TALL, spine: [['x', 8]], chest: [['x', 2]], head: [['x', -4], ['y', 14]], upperArmL: w(0.5, -0.5, -0.7), forearmL: w(0.75, 0.3, -0.5), upperArmR: w(-0.5, -0.5, 0.7), forearmR: w(-0.6, 0.3, 0.72) }) },
  ],
  active: [
    { at: 0, e: 'out', root: R(0, 0.22, 66), pose: RING_POSE },
    { at: 0.5, root: R(0, 0.26, 66), pose: { ...RING_POSE, chest: [['x', -14]], upperArmL: w(0.76, 0.42, -0.48), upperArmR: w(-0.76, 0.42, 0.48) } },
  ],
  round: 8,
  recovery: [
    // The feet come down, and the body smokes over its knees.
    { at: 0.22, e: 'in', root: R(0, 0, 66), pose: P({ ...DIP, ...TRIM, spine: [['x', 20]], chest: [['x', 8]], neck: [['x', -6]], head: [['x', -4], ['y', 14]] }) },
    { at: 0.6, root: R(0, 0, 62), pose: P({ ...DIP, spine: [['x', 34]], chest: [['x', 18]], neck: [['x', 8]], head: [['x', 10], ['y', 14]], upperArmL: w(0.45, -0.86, -0.22), forearmL: w(0.3, -0.95, 0), upperArmR: w(0.25, -0.92, 0.3), forearmR: w(0.2, -0.97, 0.1) }) },
    stance(1),
  ],
};

/** The knees bend, and both arms are level and out to the two sides. They are the spokes of the ring. */
const CROWN_POSE = P({
  ...DIP, spine: [['x', 12]], chest: [['x', 4]], neck: [['x', -6]], head: [['x', -6], ['y', 14]],
  upperArmL: w(0.7, -0.15, -0.7), forearmL: w(0.88, 0.08, -0.46), handL: w(0.6, 0.8, 0), upperArmR: w(-0.7, -0.15, 0.7), forearmR: w(-0.88, 0.08, 0.46), handR: w(-0.6, 0.8, 0),
});
const DYNAMO_CROWN: MoveClip = {
  startup: [
    stance(0),
    // The arms close over the chest, and the ring starts from there.
    {
      at: 0.6, root: R(-0.02, 0, 62), pose: P({
        ...DIP, spine: [['x', 24]], chest: [['x', 12]], neck: [['x', -4]], head: [['x', -4], ['y', 12]], upperArmL: d(0.2, -0.75, 0.62), forearmL: d(-0.8, 0.5, 0.35), upperArmR: d(-0.2, -0.75, 0.62), forearmR: d(0.8, 0.5, 0.35),
      }),
    },
  ],
  // The arms pull in a little with each hit of the ring.
  active: [
    { at: 0, e: 'out', root: R(0, 0, 66), pose: CROWN_POSE },
    { at: 1, root: R(0, 0, 66), pose: { ...CROWN_POSE, spine: [['x', 18]], upperArmL: w(0.6, -0.35, -0.72), upperArmR: w(-0.6, -0.35, 0.72) } },
  ],
  // The blast: the arms go up and out, and the feet stay on the floor.
  last: [{ at: 0, e: 'out', root: R(0, 0, 66), pose: { ...RING_POSE, ...WIDE } }],
  recovery: [
    { at: 0.3, e: 'in', root: R(0, 0, 66), pose: P({ ...DIP, ...TRIM, spine: [['x', 20]], chest: [['x', 8]], neck: [['x', -6]], head: [['x', -4], ['y', 14]] }) },
    { at: 0.65, root: R(0, 0, 60), pose: P({ ...TALL, spine: [['x', 14]], chest: [['x', 6]], upperArmL: w(0.35, -0.9, -0.25), forearmL: w(0.7, -0.7, 0), upperArmR: w(0.1, -0.93, 0.35), forearmR: w(0.6, -0.7, 0.35) }) },
    stance(1),
  ],
};

/** The body sits in the air with the knees up, and the two feet are side by side in front. The spark leaves the feet. */
const DROP_POSE = P({
  hips: [['x', -6]], spine: [['x', 20]], chest: [['x', 8]], neck: [['x', 4]], head: [['x', 14], ['y', 6]],
  upperArmL: w(-0.2, 0.1, -0.97), forearmL: w(0.1, 0.45, -0.88), upperArmR: w(-0.3, 0.1, 0.95), forearmR: w(0, 0.45, 0.89),
  thighL: w(0.86, -0.5, -0.08), shinL: w(-0.18, -0.98, 0), footL: w(0.7, -0.7, 0), thighR: w(0.82, -0.56, 0.08), shinR: w(-0.14, -0.99, 0), footR: w(0.7, -0.7, 0),
});
const VOLT_DROP: MoveClip = {
  startup: [
    airStart,
    // The knees come up to the chest, and the feet are under the body.
    {
      at: 0.6, root: R(-0.03, -0.1, 74), pose: P({
        ...TRIM, spine: [['x', 28]], chest: [['x', 12]], neck: [['x', -4]], head: [['x', 0], ['y', 8]],
        thighL: w(0.92, 0.3, -0.08), shinL: w(-0.7, -0.71, 0), footL: w(0.5, -0.86, 0), thighR: w(0.9, 0.25, 0.08), shinR: w(-0.7, -0.71, 0), footR: w(0.5, -0.86, 0),
      }),
    },
  ],
  active: [{ at: 0, e: 'in', root: R(0, -0.02, 82), pose: DROP_POSE }],
  fall: [
    // The spark pushes the body up a little, and the legs open.
    { at: 0.3, e: 'out', root: R(-0.05, 0, 78), pose: { ...DROP_POSE, spine: [['x', 10]], thighL: w(0.7, -0.7, -0.1), shinL: w(-0.5, -0.86, 0), thighR: w(0.4, -0.9, 0.1), shinR: w(-0.6, -0.8, 0) } },
    free,
  ],
  recovery: LAND,
};

/** By move id. */
export const BEAMTECH_MOVE_CLIPS: MoveClips = {
  'spark-jab': SPARK_JAB,
  'heel-tap': HEEL_TAP,
  'arc-palm': ARC_PALM,
  'coil-kick': COIL_KICK,
  'halo-swing': HALO_SWING,
  'comet-heel': COMET_HEEL,
  'air-spark': AIR_SPARK,
  'glide-knee': GLIDE_KNEE,
  'air-arc': AIR_ARC,
  'glide-kick': GLIDE_KICK,
  'zenith-smash': ZENITH_SMASH,
  'nadir-kick': NADIR_KICK,
  'uplink-palm': UPLINK_PALM,
  'ground-loop': GROUND_LOOP,
  'glint-bolt-l': GLINT_BOLT,
  'glint-bolt-m': GLINT_BOLT,
  'glint-bolt-h': GLINT_BOLT,
  'lumen-lance-l': LUMEN_LANCE,
  'lumen-lance-m': LUMEN_LANCE,
  'lumen-lance-h': LUMEN_LANCE,
  'beacon-pillar-l': BEACON_PILLAR,
  'beacon-pillar-m': BEACON_PILLAR,
  'beacon-pillar-h': BEACON_PILLAR,
  'burner-lift-l': BURNER_LIFT,
  'burner-lift-m': BURNER_LIFT,
  'burner-lift-h': BURNER_LIFT,
  'dynamo-crown-l': DYNAMO_CROWN,
  'dynamo-crown-m': DYNAMO_CROWN,
  'dynamo-crown-h': DYNAMO_CROWN,
  'slant-bolt-l': SLANT_BOLT,
  'slant-bolt-m': SLANT_BOLT,
  'slant-bolt-h': SLANT_BOLT,
  'volt-drop-l': VOLT_DROP,
  'volt-drop-m': VOLT_DROP,
  'volt-drop-h': VOLT_DROP,
  'static-hurl': STATIC_HURL,
  'prism-flood': PRISM_FLOOD,
  'raster-sweep': RASTER_SWEEP,
  'raster-sweep-2': RASTER_SWEEP_2,
  'raster-sweep-3': RASTER_SWEEP_3,
  'flashover-ring': FLASHOVER_RING,
};
