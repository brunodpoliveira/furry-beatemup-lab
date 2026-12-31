// The clip of each move of the gunslinger, and the poses of its three forms. Pure data. Task 0765 wrote these poses for this game.
// Proposal, not confirmed by Bruno. The brief is the column "What the body does" in `docs/styles/gunslinger.md`, section 3.
// The three strengths of Long report share one clip. Their frame data makes them different. Each Promenade has a clip of its own.
// The left pistol is the lead pistol. The barrel goes along the forearm, so the forearm of a shot points in the direction of the shot.
// The poses use only the parts that each biped has. No key moves the tail: it follows the hips.

import type { Motion, Pose } from '../rig/sampler.ts';
import { loop, type FreeKey, type HoldClip, type MoveClip, type MoveClips, type PartKey } from './clip.ts';
import { d, P, R, w } from './pose.ts';

/** The stance at the start (`at: 0`) or at the end (`at: 1`) of a move. */
const stance = (at: number): PartKey => ({ at, root: R(), pose: P() });

// --- parts that many poses use ----------------------------------------------------------------------------------

/** The feet are one step apart along the stage. */
const STEP: Partial<Pose> = {
  thighL: w(0.46, -0.88, -0.08), shinL: w(-0.06, -1, 0), footL: w(1, -0.28, 0.1), thighR: w(-0.38, -0.92, 0.12), shinR: w(-0.42, -0.9, 0), footR: w(0.75, -0.45, 0.45),
};
/** The front knee is deep, and the rear leg is long. */
const LUNGE: Partial<Pose> = {
  thighL: w(0.84, -0.54, -0.08), shinL: w(-0.06, -1, 0), footL: w(1, -0.28, 0), thighR: w(-0.68, -0.72, 0.12), shinR: w(-0.76, -0.64, 0), footR: w(0.45, -0.88, 0.15),
};
/** The feet are close, and the body is tall. */
const TALL: Partial<Pose> = {
  thighL: w(0.16, -0.98, 0.1), shinL: w(-0.12, -0.99, 0), footL: w(0.85, -0.28, 0.45), thighR: w(-0.08, -0.99, -0.04), shinR: w(-0.12, -0.99, 0), footR: w(0.45, -0.28, 0.85),
};
/** The body is side-on, and the two feet are wide along the stage. */
const WIDE: Partial<Pose> = {
  thighL: w(0.55, -0.83, 0.1), shinL: w(0.14, -0.99, 0), footL: w(0.9, -0.28, 0.4), thighR: w(-0.55, -0.83, 0.1), shinR: w(-0.16, -0.98, 0), footR: w(-0.4, -0.28, 0.85),
};
/** One knee is near the floor, and the front thigh is level. */
const KNEEL: Partial<Pose> = {
  thighL: w(0.97, 0.06, -0.12), shinL: w(-0.2, -0.98, 0), footL: w(1, -0.28, 0), thighR: w(-0.5, -0.86, 0.1), shinR: w(-0.99, -0.08, 0.05), footR: w(-0.7, -0.7, 0),
};
/** The legs hang bent in the air. */
const HANG: Partial<Pose> = {
  thighL: w(0.82, -0.52, -0.14), shinL: w(-0.42, -0.9, 0), footL: w(0.5, -0.86, 0), thighR: w(0.25, -0.94, 0.2), shinR: w(-0.86, -0.5, 0.05), footR: w(-0.1, -0.99, 0),
};

/** A pistol points up beside its shoulder. */
const READY_L: Partial<Pose> = { upperArmL: d(0.55, -0.75, 0.3), forearmL: d(0.2, 0.92, 0.35) };
const READY_R: Partial<Pose> = { upperArmR: d(-0.55, -0.75, 0.3), forearmR: d(-0.2, 0.92, 0.35) };
/** A pistol points to the front, and the arm is straight. */
const AIM_L: Partial<Pose> = { upperArmL: w(0.98, -0.12, -0.08), forearmL: w(1, 0.02, 0) };
const AIM_R: Partial<Pose> = { upperArmR: w(0.98, -0.12, 0.08), forearmR: w(1, 0.02, 0) };
/** A pistol points to the back, and the arm is straight. */
const BACK_R: Partial<Pose> = { upperArmR: w(-0.98, -0.08, 0.08), forearmR: w(-1, 0.02, 0) };
/** The kick of a shot bends the elbow, and the barrel goes up a little. */
const KICK_L: Partial<Pose> = { upperArmL: w(0.82, -0.52, -0.2), forearmL: w(0.92, 0.38, 0) };
const KICK_R: Partial<Pose> = { upperArmR: w(0.82, -0.52, 0.2), forearmR: w(0.92, 0.38, 0) };
/** The two arms are out for the balance of a kick. */
const ARMS_OUT: Partial<Pose> = { upperArmL: d(0.85, -0.3, 0.3), forearmL: d(0.7, 0.45, 0.5), upperArmR: d(-0.85, -0.3, -0.05), forearmR: d(-0.8, 0.4, 0.3) };
/** The two pistols lie side by side in front of the chest. */
const TWIN_AIM: Partial<Pose> = { upperArmL: w(0.86, -0.46, 0.05), forearmL: w(0.97, 0.05, 0.22), upperArmR: w(0.86, -0.46, -0.05), forearmR: w(0.97, 0.05, -0.22) };

// --- the three forms --------------------------------------------------------------------------------------------

/** Bow: low. One knee is near the floor, the lead pistol points to the front at the hip, and the rear arm goes back. */
const BOW: FreeKey = {
  root: R(0, 0, 62), pose: P({
    ...KNEEL, hips: [['x', 10]], spine: [['x', 20]], chest: [['x', 14]], neck: [['x', -12]], head: [['x', -18], ['y', 20]],
    upperArmL: w(0.4, -0.9, -0.12), forearmL: w(0.98, -0.16, 0), upperArmR: w(-0.76, -0.4, 0.5), forearmR: w(-0.88, 0.36, 0.3),
  }),
};
const BOW_SWAY: FreeKey = { root: R(0.012, 0, 64), pose: P({ ...BOW.pose, spine: [['x', 23]], forearmR: w(-0.86, 0.42, 0.3) }) };

/** Fold: closed. The body is tall, and the two arms cross in front of the chest. */
const FOLD: FreeKey = {
  root: R(0, 0, 38), pose: P({
    ...TALL, spine: [['x', 2]], chest: [['x', 4]], neck: [['x', 2]], head: [['x', 6], ['y', 42]],
    upperArmL: d(0.12, -0.72, 0.62), forearmL: d(-0.9, 0.42, 0.12), upperArmR: d(-0.12, -0.66, 0.76), forearmR: d(0.9, 0.36, 0.2),
  }),
};
const FOLD_SWAY: FreeKey = { root: R(-0.012, 0, 35), pose: P({ ...FOLD.pose, chest: [['x', 1]], head: [['x', 5], ['y', 45]] }) };

/** Span: wide. The chest turns to the camera, and one arm goes to the front and one to the back. */
const SPAN: FreeKey = {
  root: R(0, 0, 4), pose: P({
    ...WIDE, spine: [['x', 0]], chest: [['x', -2]], neck: [['y', 14]], head: [['y', 62]], upperArmL: w(0.99, 0.02, 0.1), forearmL: w(1, 0.04, 0), upperArmR: w(-0.99, 0.02, 0.1), forearmR: w(-1, 0.04, 0),
  }),
};
const SPAN_SWAY: FreeKey = { root: R(0.012, 0, 6), pose: P({ ...SPAN.pose, forearmL: w(0.995, 0.1, 0), forearmR: w(-0.995, -0.02, 0) }) };

/** The ticks of one sway of a form. */
const SWAY_TICKS = 24;
/** The motion of a form. It starts and ends in the pose of the form, so it can go on for each form time. */
const formMotion = (name: string, pose: FreeKey, sway: FreeKey): Motion =>
  loop(name, [{ ...pose, f: 0 }, { ...sway, f: SWAY_TICKS / 2 }, { ...pose, f: SWAY_TICKS }]);

/** By form id. */
export const GUNSLINGER_FORMS: Readonly<Partial<Record<string, Motion>>> = {
  bow: formMotion('bow', BOW, BOW_SWAY),
  fold: formMotion('fold', FOLD, FOLD_SWAY),
  span: formMotion('span', SPAN, SPAN_SWAY),
};

/** A follow move starts from the pose of its form. */
const from = (form: FreeKey): PartKey => ({ ...form, at: 0 });
/** The part of the recovery before the form frame, in each move that gives a form: 6 of 18 ticks. */
const FORM_AT = 1 / 3;
/** The pose on the form frame is on the way to the form. The move goes from here to the form, or back to the stance. */
const toBow: PartKey = {
  at: FORM_AT, root: R(0.02, 0, 60), pose: P({
    ...LUNGE, spine: [['x', 16]], chest: [['x', 8]], head: [['x', -4], ['y', 20]], upperArmL: w(0.45, -0.88, -0.15), forearmL: w(0.92, -0.35, 0.1), upperArmR: w(-0.6, -0.65, 0.45), forearmR: w(-0.72, -0.25, 0.6),
  }),
};
const toFold: PartKey = {
  at: FORM_AT, root: R(0.02, 0, 48), pose: P({
    ...TALL, thighL: w(0.3, -0.95, 0.02), spine: [['x', 6]], chest: [['x', 6]], head: [['x', 2], ['y', 34]],
    upperArmL: d(0.3, -0.74, 0.6), forearmL: d(-0.6, 0.5, 0.62), upperArmR: d(-0.3, -0.7, 0.65), forearmR: d(0.6, 0.45, 0.66),
  }),
};
const toSpan: PartKey = {
  at: FORM_AT, root: R(0.01, 0, 22), pose: P({
    ...WIDE, spine: [['x', 2]], chest: [['x', 0]], neck: [['y', 8]], head: [['y', 50]], upperArmL: w(0.92, -0.36, 0.15), forearmL: w(0.95, 0.3, 0.1), upperArmR: w(-0.9, -0.38, 0.2), forearmR: w(-0.93, 0.3, 0.2),
  }),
};
/** The body comes back to the stance with the pistols low. */
const RELAX = P({ ...STEP, spine: [['x', 9]], chest: [['x', 6]], head: [['y', 26]], upperArmL: d(0.35, -0.85, 0.4), forearmL: d(0.2, 0.3, 0.93), upperArmR: d(-0.4, -0.88, 0.1), forearmR: d(-0.05, 0.4, 0.9) });
const relax = (at: number, x = 0.01): PartKey => ({ at, root: R(x, 0, 56), pose: RELAX });

// --- ground normals ---------------------------------------------------------------------------------------------

/** The lead pistol goes up from the thigh to the chest. The rear pistol stays beside the shoulder. */
const SNAP_SHOT: MoveClip = {
  startup: [
    stance(0),
    { at: 0.5, root: R(-0.02, 0, 58), pose: P({ ...STEP, ...READY_R, spine: [['x', 6]], chest: [['x', 4], ['y', 6]], head: [['y', 20]], upperArmL: w(-0.05, -0.98, -0.15), forearmL: w(0.7, -0.7, 0.1) }) },
  ],
  active: [
    { at: 0, e: 'in', root: R(0.03, 0, 60), pose: P({ ...STEP, ...READY_R, chest: [['x', 4], ['y', -12]], head: [['y', 38]], upperArmL: w(0.88, -0.42, -0.1), forearmL: w(1, 0, 0) }) },
    { at: 1, root: R(0.02, 0, 60), pose: P({ ...STEP, ...READY_R, chest: [['x', 2], ['y', -8]], head: [['y', 36]], upperArmL: w(0.74, -0.65, -0.15), forearmL: w(0.96, 0.26, 0) }) },
  ],
  recovery: [relax(0.5), stance(1)],
};

/** The lead foot scrapes along the floor, and the arms hang out as in a dance step. */
const SCUFF_BODY: Partial<Pose> = {
  hips: [['x', -8]], spine: [['x', 4]], chest: [['x', 8]], head: [['x', 10], ['y', 14]], upperArmL: d(0.75, -0.6, 0.1), forearmL: d(0.6, -0.1, 0.8), upperArmR: d(-0.75, -0.6, 0), forearmR: d(-0.65, -0.1, 0.75),
  thighR: w(0.12, -0.99, 0.06), shinR: w(-0.38, -0.92, 0), footR: w(0.8, -0.28, 0.5),
};
const DUST_SCUFF: MoveClip = {
  startup: [
    stance(0),
    { at: 0.55, root: R(-0.03, 0, 64), pose: P({ ...SCUFF_BODY, thighL: w(-0.25, -0.96, -0.05), shinL: w(-0.72, -0.69, 0), footL: w(0.35, -0.93, 0) }) },
  ],
  active: [
    { at: 0, e: 'out', root: R(0.05, 0, 72), pose: P({ ...SCUFF_BODY, thighL: w(0.66, -0.75, -0.02), shinL: w(0.74, -0.67, 0), footL: w(0.95, 0.3, 0) }) },
    { at: 1, root: R(0.07, 0, 75), pose: P({ ...SCUFF_BODY, thighL: w(0.74, -0.67, 0), shinL: w(0.82, -0.57, 0), footL: w(0.85, 0.52, 0) }) },
  ],
  recovery: [relax(0.5, 0.03), stance(1)],
};

/** The rear hip comes to the front with the pistol on it. The lead pistol goes back over the shoulder. */
const HIP_SHOT: MoveClip = {
  startup: [
    stance(0),
    { at: 0.55, root: R(-0.03, 0, 40), pose: P({ ...STEP, ...READY_L, spine: [['x', 6], ['y', -10]], chest: [['x', 4], ['y', -14]], head: [['y', 58]], upperArmR: w(-0.65, -0.72, 0.25), forearmR: w(0.2, -0.95, 0.2) }) },
  ],
  active: [
    { at: 0, e: 'in', root: R(0.06, 0, 92), pose: P({ ...LUNGE, spine: [['x', -2], ['y', 8]], chest: [['x', -4], ['y', 18]], head: [['y', -22]], ...READY_L, upperArmR: w(0.1, -0.99, 0.12), forearmR: w(1, 0, 0) }) },
    { at: 1, root: R(0.04, 0, 90), pose: P({ ...LUNGE, spine: [['x', -4], ['y', 8]], chest: [['x', -6], ['y', 16]], head: [['y', -20]], ...READY_L, upperArmR: w(-0.2, -0.97, 0.15), forearmR: w(0.95, 0.3, 0) }) },
  ],
  recovery: [
    { at: 0.3, root: R(0.04, 0, 80), pose: P({ ...STEP, spine: [['x', 2]], chest: [['x', 2], ['y', 8]], head: [['y', -6]], upperArmL: d(0.45, -0.85, 0.25), forearmL: d(0.2, 0.7, 0.7), upperArmR: w(-0.3, -0.95, 0.15), forearmR: w(0.75, 0.65, 0.1) }) },
    relax(0.65), stance(1),
  ],
};

/** A small hop on the lead foot. The rear leg is one line at the height of the waist. */
const JIG_KICK: MoveClip = {
  startup: [
    stance(0),
    {
      at: 0.6, root: R(0.03, 0.07, 66), pose: P({
        ...READY_L, ...READY_R, spine: [['x', 12]], chest: [['x', 8]], head: [['y', 12]], thighL: w(0.1, -0.99, 0), shinL: w(-0.35, -0.93, 0), footL: w(0.6, -0.8, 0), thighR: w(0.85, -0.2, 0.2), shinR: w(-0.5, -0.86, 0), footR: w(0.3, -0.95, 0),
      }),
    },
  ],
  active: [
    { at: 0, e: 'out', root: R(0.1, 0.03, 84), pose: P({ ...ARMS_OUT, hips: [['x', -14]], spine: [['x', 2]], chest: [['x', 8]], head: [['x', 8], ['y', 6]], thighL: w(0.06, -0.99, -0.03), shinL: w(-0.2, -0.98, 0), footL: w(0.85, -0.5, 0.2), thighR: w(0.99, 0.02, 0.05), shinR: w(0.99, 0.05, 0), footR: w(0.35, 0.93, 0) }) },
    { at: 1, root: R(0.12, 0, 87), pose: P({ ...ARMS_OUT, hips: [['x', -17]], spine: [['x', 0]], chest: [['x', 8]], head: [['x', 10], ['y', 2]], thighL: w(0.02, -1, -0.03), shinL: w(-0.14, -0.99, 0), footL: w(0.9, -0.28, 0.25), thighR: w(0.99, 0.06, 0.03), shinR: w(0.99, 0.09, 0), footR: w(0.3, 0.95, 0) }) },
  ],
  recovery: [
    { at: 0.3, root: R(0.08, 0, 76), pose: P({ ...READY_L, ...READY_R, spine: [['x', 12]], chest: [['x', 6]], head: [['y', 6]], thighL: w(0.08, -0.99, 0), shinL: w(-0.25, -0.97, 0), footL: w(0.9, -0.28, 0.2), thighR: w(0.7, -0.68, 0.15), shinR: w(-0.55, -0.83, 0), footR: w(0.6, -0.8, 0) }) },
    relax(0.65, 0.03), stance(1),
  ],
};

/** The two pistols meet at the chest and fire as one. Then the arms fold. */
const BOTH_BARRELS: MoveClip = {
  startup: [
    stance(0),
    { at: 0.6, root: R(-0.06, 0, 60), pose: P({ ...STEP, spine: [['x', -4]], chest: [['x', -6]], head: [['x', 6], ['y', 22]], upperArmL: d(0.85, -0.35, -0.3), forearmL: d(-0.1, 0.75, 0.65), upperArmR: d(-0.85, -0.35, -0.3), forearmR: d(0.1, 0.75, 0.65) }) },
  ],
  active: [
    { at: 0, e: 'in', root: R(0.08, 0, 82), pose: P({ ...LUNGE, thighL: w(0.7, -0.7, -0.08), ...TWIN_AIM, spine: [['x', 4]], chest: [['x', 2]], head: [['y', 4]] }) },
    { at: 1, e: 'out', root: R(0.04, 0, 80), pose: P({ ...LUNGE, thighL: w(0.66, -0.74, -0.08), spine: [['x', -4]], chest: [['x', -6]], head: [['x', 6], ['y', 6]], upperArmL: w(0.7, -0.68, -0.1), forearmL: w(0.9, 0.38, 0.2), upperArmR: w(0.7, -0.68, 0.1), forearmR: w(0.9, 0.38, -0.2) }) },
  ],
  recovery: [toFold, relax(0.7), stance(1)],
};

/** The body drops and turns, and the long rear leg goes round at the height of the knee. It ends in a deep bow. */
const CURTSY_BODY: Partial<Pose> = {
  hips: [['x', -10]], spine: [['x', 12]], chest: [['x', 12]], head: [['x', 4], ['y', 6]], thighL: w(0.7, -0.7, -0.1), shinL: w(-0.62, -0.78, 0), footL: w(0.95, -0.28, 0.1),
  upperArmL: w(-0.2, -0.3, -0.93), forearmL: w(0.2, 0.3, -0.93), upperArmR: w(-0.75, -0.2, 0.6), forearmR: w(-0.8, 0.3, 0.5),
};
const DEEP_CURTSY: MoveClip = {
  startup: [
    stance(0),
    { at: 0.6, root: R(0, 0, 30), pose: P({ ...CURTSY_BODY, hips: [], spine: [['x', 20]], head: [['y', 50]], thighR: w(-0.7, -0.6, 0.4), shinR: w(-0.75, -0.62, 0.2), footR: w(-0.2, -0.95, 0.2) }) },
  ],
  active: [
    { at: 0, e: 'in', root: R(0.08, 0, 80), pose: P({ ...CURTSY_BODY, thighR: w(0.95, -0.2, 0.24), shinR: w(0.98, -0.14, 0.12), footR: w(0.7, 0.5, 0.5) }) },
    { at: 1, e: 'lin', root: R(0.1, 0, 112), pose: P({ ...CURTSY_BODY, head: [['x', 4], ['y', -24]], thighR: w(0.92, -0.26, -0.28), shinR: w(0.93, -0.2, -0.3), footR: w(0.7, 0.45, -0.55) }) },
  ],
  recovery: [toBow, relax(0.7, 0.03), stance(1)],
};

// --- air normals ------------------------------------------------------------------------------------------------

const airStart: PartKey = { at: 0, root: R(0, -0.14, 62), pose: P({ ...HANG, ...READY_L, ...READY_R, spine: [['x', 10]] }) };
/** The feet look for the floor, and the pistols are out to the sides. */
const FALLING: PartKey = {
  at: 1, root: R(0, -0.06, 60), pose: P({
    ...ARMS_OUT, spine: [['x', 10]], chest: [['x', 6]], head: [['x', 6], ['y', 24]], thighL: w(0.42, -0.9, -0.1), shinL: w(-0.2, -0.98, 0), footL: w(0.7, -0.7, 0), thighR: w(-0.12, -0.98, 0.12), shinR: w(-0.45, -0.89, 0), footR: w(0.4, -0.9, 0.1),
  }),
};
const LAND: MoveClip['recovery'] = [
  { at: 0.35, e: 'out', root: R(0, 0, 60), pose: P({ ...LUNGE, ...ARMS_OUT, spine: [['x', 20]], chest: [['x', 10]], neck: [['x', -8]], head: [['x', -4], ['y', 20]] }) },
  stance(1),
];

const AIR_SNAP: MoveClip = {
  startup: [airStart, { at: 0.55, root: R(-0.02, -0.2, 56), pose: P({ ...HANG, ...READY_R, spine: [['x', 12]], chest: [['x', 6], ['y', 8]], head: [['y', 20]], upperArmL: w(-0.35, -0.92, -0.2), forearmL: w(0.75, -0.6, 0.1) }) }],
  active: [
    { at: 0, e: 'out', root: R(0.04, -0.26, 66), pose: P({ ...HANG, ...READY_R, spine: [['x', 14]], chest: [['x', 8], ['y', -10]], head: [['y', 24]], upperArmL: w(0.72, -0.68, -0.12), forearmL: w(1, -0.04, 0) }) },
    { at: 1, root: R(0.03, -0.24, 64), pose: P({ ...HANG, ...READY_R, spine: [['x', 11]], chest: [['x', 6], ['y', -8]], head: [['y', 26]], upperArmL: w(0.58, -0.8, -0.15), forearmL: w(0.96, 0.24, 0) }) },
  ],
  fall: [FALLING],
  recovery: LAND,
};

const KNEE_POSE: Partial<Pose> = {
  ...ARMS_OUT, spine: [['x', 2]], chest: [['x', 8]], head: [['x', 8], ['y', 10]], thighL: w(0.99, -0.08, 0), shinL: w(-0.35, -0.94, 0), footL: w(0.2, -0.98, 0), thighR: w(-0.3, -0.95, 0.1), shinR: w(-0.7, -0.71, 0), footR: w(-0.3, -0.95, 0),
};
const HOP_KNEE: MoveClip = {
  startup: [airStart, { at: 0.55, root: R(-0.03, -0.1, 64), pose: P({ ...HANG, ...ARMS_OUT, spine: [['x', 18]], thighL: w(0.1, -0.99, 0), shinL: w(-0.7, -0.71, 0) }) }],
  active: [
    { at: 0, e: 'out', root: R(0.12, -0.2, 78), pose: P(KNEE_POSE) },
    { at: 1, root: R(0.16, -0.2, 80), pose: P({ ...KNEE_POSE, spine: [['x', -4]], thighL: w(1, 0, 0) }) },
  ],
  fall: [FALLING],
  recovery: LAND,
};

/** The rear pistol follows its target from low to the front, and the body turns with it. */
const SKEET_SHOT: MoveClip = {
  startup: [
    airStart,
    { at: 0.6, root: R(-0.04, -0.16, 48), pose: P({ ...HANG, ...READY_L, spine: [['x', 8], ['y', -8]], chest: [['x', 6], ['y', -14]], head: [['y', 52]], upperArmR: w(0.1, -0.92, 0.38), forearmR: w(0.72, -0.68, 0.15) }) },
  ],
  active: [
    { at: 0, e: 'in', root: R(0.05, -0.36, 88), pose: P({ ...HANG, ...READY_L, spine: [['x', 10]], chest: [['x', 6], ['y', 22]], head: [['y', -20]], upperArmR: w(0.93, -0.36, 0.08), forearmR: w(1, 0, 0) }) },
    { at: 1, root: R(0.02, -0.34, 86), pose: P({ ...HANG, ...READY_L, spine: [['x', 4]], chest: [['x', 2], ['y', 20]], head: [['y', -18]], upperArmR: w(0.76, -0.62, 0.15), forearmR: w(0.95, 0.3, 0) }) },
  ],
  fall: [FALLING],
  recovery: LAND,
};

/** The body stays tall, and one leg goes out and down as on a high stair. */
const STAIR_BODY: Partial<Pose> = {
  ...ARMS_OUT, hips: [['x', -8]], spine: [['x', 6]], chest: [['x', 8]], head: [['x', 8], ['y', 8]], thighL: w(0.2, -0.97, -0.1), shinL: w(-0.8, -0.6, 0), footL: w(-0.2, -0.98, 0),
};
const HIGH_STEP: MoveClip = {
  startup: [airStart, { at: 0.6, root: R(0, -0.12, 74), pose: P({ ...STAIR_BODY, thighR: w(0.88, 0.42, 0.15), shinR: w(-0.1, -0.99, 0), footR: w(0.8, -0.6, 0) }) }],
  active: [
    { at: 0, e: 'out', root: R(0.08, -0.16, 82), pose: P({ ...STAIR_BODY, thighR: w(0.9, -0.42, 0.05), shinR: w(0.88, -0.47, 0), footR: w(0.75, 0.65, 0) }) },
    { at: 1, root: R(0.1, -0.16, 84), pose: P({ ...STAIR_BODY, hips: [['x', -12]], thighR: w(0.87, -0.49, 0.03), shinR: w(0.84, -0.54, 0), footR: w(0.78, 0.62, 0) }) },
  ],
  fall: [FALLING],
  recovery: LAND,
};

/** The body bends over the pistol, and the pistol points at the floor. */
const PLUMB_SHOT: MoveClip = {
  startup: [
    airStart,
    { at: 0.6, root: R(-0.03, -0.06, 60), pose: P({ ...HANG, ...READY_L, spine: [['x', -4]], chest: [['x', -4]], head: [['x', 14], ['y', 24]], upperArmR: w(0.3, 0.75, 0.5), forearmR: w(-0.3, 0.94, 0) }) },
  ],
  active: [
    { at: 0, e: 'in', root: R(-0.02, -0.02, 84), pose: P({ ...HANG, ...READY_L, spine: [['x', 28]], chest: [['x', 16], ['y', 14]], head: [['x', 14], ['y', -6]], upperArmR: w(0.55, -0.83, 0.05), forearmR: w(0.06, -1, 0) }) },
    { at: 1, root: R(-0.02, 0.06, 84), pose: P({ ...HANG, ...READY_L, spine: [['x', 24]], chest: [['x', 12], ['y', 12]], head: [['x', 18], ['y', -4]], upperArmR: w(0.86, -0.5, 0.1), forearmR: w(0.25, -0.97, 0) }) },
  ],
  fall: [FALLING],
  recovery: LAND,
};

/** The two knees go up, and the two heels stamp down together. */
const HOEDOWN: MoveClip = {
  startup: [
    airStart,
    {
      at: 0.65, root: R(0, -0.02, 78), pose: P({
        ...ARMS_OUT, spine: [['x', 22]], chest: [['x', 14]], head: [['x', 4], ['y', 6]], thighL: w(0.88, 0.45, -0.12), shinL: w(-0.05, -1, 0), footL: w(0.98, 0.2, 0), thighR: w(0.88, 0.42, 0.14), shinR: w(-0.1, -0.99, 0), footR: w(0.98, 0.2, 0),
      }),
    },
  ],
  active: [
    {
      at: 0, e: 'in', root: R(0.04, -0.1, 84), pose: P({
        hips: [['x', -16]], spine: [['x', 8]], chest: [['x', 12]], neck: [['x', 6]], head: [['x', 10]], upperArmL: d(0.85, 0.35, 0), forearmL: d(0.7, 0.7, 0.1), upperArmR: d(-0.85, 0.35, 0), forearmR: d(-0.7, 0.7, 0.1),
        thighL: w(0.62, -0.78, -0.08), shinL: w(0.55, -0.83, 0), footL: w(0.9, 0.43, 0), thighR: w(0.56, -0.82, 0.1), shinR: w(0.5, -0.87, 0), footR: w(0.9, 0.43, 0),
      }),
    },
    {
      at: 1, root: R(0.06, -0.06, 84), pose: P({
        hips: [['x', -18]], spine: [['x', 4]], chest: [['x', 12]], neck: [['x', 8]], head: [['x', 12]], upperArmL: d(0.85, 0.5, 0), forearmL: d(0.6, 0.8, 0.1), upperArmR: d(-0.85, 0.5, 0), forearmR: d(-0.6, 0.8, 0.1),
        thighL: w(0.56, -0.82, -0.08), shinL: w(0.48, -0.87, 0), footL: w(0.95, 0.3, 0), thighR: w(0.5, -0.86, 0.1), shinR: w(0.42, -0.9, 0), footR: w(0.95, 0.3, 0),
      }),
    },
  ],
  fall: [FALLING],
  recovery: LAND,
};

// --- command normals --------------------------------------------------------------------------------------------

/** The rear pistol goes from the hip past the chin of the target to the sky. */
const HIGH_SALUTE: MoveClip = {
  startup: [
    stance(0),
    { at: 0.6, root: R(-0.02, 0, 56), pose: P({ ...LUNGE, spine: [['x', 20], ['y', -8]], chest: [['x', 10], ['y', -12]], head: [['x', -8], ['y', 38]], ...READY_L, upperArmR: w(-0.5, -0.84, 0.2), forearmR: w(0.3, -0.95, 0.1) }) },
  ],
  active: [
    { at: 0, e: 'in', root: R(0.08, 0, 78), pose: P({ ...STEP, spine: [['x', 4], ['y', 6]], chest: [['x', 2], ['y', 16]], head: [['x', -6], ['y', -10]], upperArmL: w(-0.5, -0.8, -0.35), forearmL: w(-0.3, -0.9, -0.3), upperArmR: w(0.86, 0.1, 0.1), forearmR: w(0.12, 0.99, 0) }) },
    { at: 1, e: 'out', root: R(0.08, 0.02, 82), pose: P({ ...TALL, spine: [['x', -4], ['y', 6]], chest: [['x', -6], ['y', 18]], head: [['x', -12], ['y', -12]], upperArmL: w(-0.6, -0.75, -0.3), forearmL: w(-0.5, -0.8, -0.3), upperArmR: w(0.45, 0.88, 0.1), forearmR: w(0.05, 1, 0) }) },
  ],
  recovery: [
    { at: 0.35, root: R(0.05, 0, 76), pose: P({ ...TALL, spine: [['x', 0]], chest: [['x', -2], ['y', 12]], head: [['x', -4], ['y', -4]], upperArmL: w(-0.3, -0.92, -0.3), forearmL: w(0.2, -0.9, -0.2), upperArmR: w(0.4, 0.5, 0.6), forearmR: w(-0.3, 0.92, 0.2) }) },
    relax(0.7), stance(1),
  ],
};

/** One paw is on the floor behind the body, and the long leg goes round just over the floor. */
const SWEEP_BODY: Partial<Pose> = {
  hips: [['x', -26]], spine: [['x', 6]], chest: [['x', 10]], neck: [['x', 10]], head: [['x', 14], ['y', 6]], thighL: w(0.92, 0.12, -0.35), shinL: w(-0.72, -0.69, 0), footL: w(0.9, -0.28, -0.3),
  upperArmL: w(0.2, -0.1, -0.97), forearmL: w(0.4, 0.45, -0.8), upperArmR: w(-0.62, -0.75, 0.2), forearmR: w(-0.25, -0.96, 0.1),
};
const SAWDUST_SWEEP: MoveClip = {
  startup: [
    stance(0),
    { at: 0.55, root: R(-0.02, 0, 40), pose: P({ ...SWEEP_BODY, hips: [['x', 4]], spine: [['x', 26]], head: [['x', -6], ['y', 44]], thighR: w(-0.72, -0.4, 0.55), shinR: w(-0.7, -0.6, 0.35), footR: w(-0.2, -0.7, 0.7) }) },
  ],
  active: [
    { at: 0, e: 'in', root: R(0.06, 0, 78), pose: P({ ...SWEEP_BODY, thighR: w(0.92, -0.3, 0.26), shinR: w(0.96, -0.2, 0.16), footR: w(0.6, 0.4, 0.7) }) },
    { at: 1, e: 'lin', root: R(0.06, 0, 122), pose: P({ ...SWEEP_BODY, head: [['x', 14], ['y', -34]], thighR: w(0.88, -0.3, -0.36), shinR: w(0.92, -0.2, -0.34), footR: w(0.6, 0.35, -0.7) }) },
  ],
  recovery: [
    { at: 0.35, root: R(0.04, 0, 112), pose: P({ ...KNEEL, spine: [['x', 24]], chest: [['x', 12]], head: [['x', -4], ['y', -24]], upperArmL: w(0.4, -0.8, -0.4), forearmL: w(0.7, -0.55, -0.4), upperArmR: w(-0.3, -0.92, 0.2), forearmR: w(0.1, -0.99, 0.1) }) },
    relax(0.72), stance(1),
  ],
};

// --- the follow moves -------------------------------------------------------------------------------------------

/** The chest goes down to the front knee, and the lead pistol fires along the floor. */
const SKIM_SHOT: MoveClip = {
  startup: [
    from(BOW),
    { at: 0.55, root: R(-0.05, 0, 60), pose: P({ ...KNEEL, spine: [['x', 20]], chest: [['x', 14]], neck: [['x', -10]], head: [['x', -12], ['y', 24]], upperArmL: w(-0.35, -0.93, -0.1), forearmL: w(0.85, -0.52, 0), upperArmR: w(-0.7, -0.1, 0.7), forearmR: w(-0.6, 0.75, 0.3) }) },
  ],
  active: [
    { at: 0, e: 'in', root: R(-0.02, 0, 70), pose: P({ ...KNEEL, hips: [['x', 24]], spine: [['x', 32]], chest: [['x', 24]], neck: [['x', -26]], head: [['x', -34], ['y', 8]], upperArmL: w(0.25, -0.96, -0.12), forearmL: w(0.99, -0.12, 0), upperArmR: w(-0.85, 0.1, 0.5), forearmR: w(-0.85, 0.45, 0.25) }) },
    { at: 1, root: R(-0.03, 0, 70), pose: P({ ...KNEEL, hips: [['x', 22]], spine: [['x', 29]], chest: [['x', 22]], neck: [['x', -24]], head: [['x', -32], ['y', 8]], upperArmL: w(0.1, -0.98, -0.12), forearmL: w(0.98, 0.16, 0), upperArmR: w(-0.85, 0.15, 0.5), forearmR: w(-0.8, 0.55, 0.25) }) },
  ],
  recovery: [toFold, relax(0.7), stance(1)],
};

/** The body springs up behind a high knee kick, and the arms open. */
const UPBEAT: MoveClip = {
  startup: [
    from(BOW),
    { at: 0.6, root: R(0.02, 0, 64), pose: P({ ...KNEEL, thighL: w(0.7, -0.7, -0.1), spine: [['x', 14]], chest: [['x', 8]], head: [['x', -8], ['y', 18]], ...READY_L, ...READY_R, thighR: w(0.35, -0.92, 0.12), shinR: w(-0.85, -0.52, 0), footR: w(0, -1, 0) }) },
  ],
  active: [
    { at: 0, e: 'out', root: R(0.1, 0.02, 82), pose: P({ ...ARMS_OUT, hips: [['x', -16]], spine: [['x', -2]], chest: [['x', 4]], head: [['x', 8], ['y', 4]], thighL: w(0.05, -0.99, -0.04), shinL: w(-0.12, -0.99, 0), footL: w(0.8, -0.6, 0), thighR: w(0.92, 0.36, 0.08), shinR: w(0.9, 0.42, 0), footR: w(0.2, 0.98, 0) }) },
    { at: 1, root: R(0.08, 0.05, 78), pose: P({ ...ARMS_OUT, hips: [['x', -22]], spine: [['x', -4]], chest: [['x', 4]], head: [['x', 12], ['y', 8]], thighL: w(0.02, -1, -0.04), shinL: w(-0.05, -1, 0), footL: w(0.7, -0.72, 0), thighR: w(0.8, 0.58, 0.1), shinR: w(0.72, 0.68, 0), footR: w(-0.1, 0.99, 0) }) },
  ],
  recovery: [toSpan, relax(0.7), stance(1)],
};

/** A low slide on the front foot, and then the two pistols go straight up. */
const RAFTER_SHOT: MoveClip = {
  startup: [
    from(BOW),
    { at: 0.5, root: R(-0.04, 0, 72), pose: P({ ...LUNGE, thighL: w(0.96, -0.26, -0.08), shinL: w(0.35, -0.94, 0), footL: w(0.95, 0.2, 0), hips: [['x', -8]], spine: [['x', 18]], chest: [['x', 12]], head: [['x', -12], ['y', 10]], upperArmL: w(0.2, -0.95, -0.2), forearmL: w(0.7, -0.7, 0.1), upperArmR: w(0.2, -0.95, 0.2), forearmR: w(0.7, -0.7, -0.1) }) },
  ],
  active: [
    { at: 0, e: 'in', root: R(0.08, 0, 82), pose: P({ ...STEP, spine: [['x', 2]], chest: [['x', -2]], neck: [['x', -10]], head: [['x', -18], ['y', 4]], upperArmL: w(0.5, 0.85, -0.12), forearmL: w(0.1, 0.99, 0.06), upperArmR: w(0.5, 0.85, 0.12), forearmR: w(0.1, 0.99, -0.06) }) },
    { at: 1, root: R(0.08, 0, 82), pose: P({ ...STEP, spine: [['x', 0]], chest: [['x', -4]], neck: [['x', -10]], head: [['x', -20], ['y', 4]], upperArmL: w(0.62, 0.72, -0.3), forearmL: w(-0.05, 0.99, 0.1), upperArmR: w(0.62, 0.72, 0.3), forearmR: w(-0.05, 0.99, -0.1) }) },
  ],
  recovery: [
    { at: 0.35, root: R(0.05, 0, 76), pose: P({ ...STEP, spine: [['x', 6]], chest: [['x', 2]], head: [['x', -8], ['y', 10]], upperArmL: w(0.6, 0.2, -0.75), forearmL: w(0.3, 0.92, -0.2), upperArmR: w(0.4, 0.2, 0.88), forearmR: w(0.2, 0.92, 0.3) }) },
    relax(0.7), stance(1),
  ],
};

/** The crossed arms open one after the other. The lead pistol fires first, and then the rear one. */
const UNFOLD: MoveClip = {
  startup: [
    from(FOLD),
    { at: 0.5, root: R(-0.02, 0, 32), pose: P({ ...FOLD.pose, spine: [['x', 4], ['y', -8]], chest: [['x', 6], ['y', -10]], head: [['y', 58]] }) },
  ],
  active: [
    { at: 0, e: 'in', root: R(0.03, 0, 46), pose: P({ ...STEP, ...AIM_L, upperArmL: w(0.95, -0.28, -0.05), spine: [['x', 2]], chest: [['x', 2]], head: [['y', 40]], upperArmR: FOLD.pose.upperArmR, forearmR: FOLD.pose.forearmR }) },
    { at: 1, root: R(0.02, 0, 48), pose: P({ ...STEP, ...KICK_L, spine: [['x', 0]], chest: [['x', 0]], head: [['y', 38]], upperArmR: FOLD.pose.upperArmR, forearmR: FOLD.pose.forearmR }) },
  ],
  last: [
    { at: 0, e: 'in', root: R(0.06, 0, 92), pose: P({ ...STEP, ...AIM_R, upperArmR: w(0.95, -0.28, 0.05), spine: [['x', 2]], chest: [['x', 2], ['y', 14]], head: [['y', -18]], ...READY_L }) },
    { at: 1, root: R(0.05, 0, 88), pose: P({ ...STEP, ...KICK_R, spine: [['x', 0]], chest: [['x', 0], ['y', 12]], head: [['y', -14]], ...READY_L }) },
  ],
  recovery: [toSpan, stance(1)],
};

/** One full turn on the lead foot with the long rear leg at the waist. The body then sinks. */
const WIND_BODY: Partial<Pose> = {
  hips: [['x', -12]], spine: [['x', 6]], chest: [['x', 10]], head: [['x', 6], ['y', 10]], thighL: w(0.25, -0.96, -0.08), shinL: w(-0.35, -0.93, 0), footL: w(0.9, -0.28, 0.2),
  upperArmL: d(0.5, -0.6, 0.6), forearmL: d(-0.5, 0.4, 0.75), upperArmR: d(-0.9, -0.3, -0.2), forearmR: d(-0.9, 0.2, 0.3),
};
const WIND_DOWN: MoveClip = {
  startup: [
    from(FOLD),
    { at: 0.55, root: R(0, 0, 18), pose: P({ ...WIND_BODY, hips: [], spine: [['x', 10], ['y', -14]], chest: [['x', 8], ['y', -12]], head: [['y', 70]], thighR: w(-0.35, -0.8, 0.5), shinR: w(-0.75, -0.6, 0.25), footR: w(-0.3, -0.9, 0.3) }) },
  ],
  active: [
    { at: 0, e: 'in', root: R(0.06, 0, 76), pose: P({ ...WIND_BODY, thighR: w(0.93, -0.12, 0.34), shinR: w(0.97, -0.06, 0.2), footR: w(0.7, 0.4, 0.6) }) },
    { at: 1, e: 'lin', root: R(0.08, 0, 118), pose: P({ ...WIND_BODY, head: [['x', 6], ['y', -30]], thighR: w(0.92, -0.24, -0.32), shinR: w(0.92, -0.2, -0.32), footR: w(0.65, 0.35, -0.65) }) },
  ],
  recovery: [toBow, relax(0.7), stance(1)],
};

/** The crossed arms close around the target. Two shots come from between the bodies, and then the arms open and push. */
const CLOSED_GRIP: Partial<Pose> = {
  ...STEP, spine: [['x', 12]], chest: [['x', 8]], head: [['x', -4], ['y', 14]], upperArmL: w(0.78, -0.5, -0.38), forearmL: w(0.9, 0.1, 0.42), upperArmR: w(0.78, -0.45, 0.42), forearmR: w(0.9, 0.02, -0.42),
};
const CLOSED_SHOT = P({ ...CLOSED_GRIP, spine: [['x', 2]], chest: [['x', 0]], head: [['x', 4], ['y', 16]], upperArmL: w(0.6, -0.74, -0.3), forearmL: w(0.9, 0.3, 0.32), upperArmR: w(0.6, -0.7, 0.35), forearmR: w(0.9, 0.25, -0.35) });
const CLOSED_HOLD: MoveClip = {
  startup: [
    from(FOLD),
    { at: 0.6, root: R(0.04, 0, 56), pose: P({ ...STEP, spine: [['x', 10]], chest: [['x', 4]], head: [['y', 26]], upperArmL: w(0.55, -0.4, -0.73), forearmL: w(0.95, 0.15, -0.25), upperArmR: w(0.4, -0.4, 0.82), forearmR: w(0.9, 0.15, 0.4) }) },
  ],
  active: [{ at: 0, e: 'out', root: R(0.1, 0, 72), pose: P(CLOSED_GRIP) }],
  // The core hits on the ticks 8 and 16 of the hold, and the throw comes at tick 24. The recovery has 26 ticks.
  recovery: [
    { at: 8 / 26, e: 'in', root: R(0.04, 0, 68), pose: CLOSED_SHOT },
    { at: 12 / 26, root: R(0.08, 0, 70), pose: P({ ...CLOSED_GRIP, spine: [['x', 14]] }) },
    { at: 16 / 26, e: 'in', root: R(0.02, 0, 66), pose: { ...CLOSED_SHOT, spine: [['x', -2]] } },
    { at: 23 / 26, e: 'in', root: R(0.14, 0, 80), pose: P({ ...LUNGE, ...AIM_L, ...AIM_R, spine: [['x', 12]], chest: [['x', 6]], head: [['y', 6]] }) },
    stance(1),
  ],
};

/** The arms fly open like two doors. One pistol fires to the front, and one to the back. */
const SWING_DOORS: MoveClip = {
  startup: [
    from(FOLD),
    { at: 0.65, root: R(0, 0, 24), pose: P({ ...FOLD.pose, ...STEP, spine: [['x', 16]], chest: [['x', 12]], neck: [['x', 4]], head: [['x', 8], ['y', 40]] }) },
  ],
  active: [
    { at: 0, e: 'in', root: R(0, 0, 2), pose: P({ ...WIDE, ...AIM_L, ...BACK_R, spine: [['x', -4]], chest: [['x', -6]], neck: [['y', 14]], head: [['x', 4], ['y', 60]] }) },
    { at: 1, root: R(0, 0, 0), pose: P({ ...WIDE, spine: [['x', -8]], chest: [['x', -10]], neck: [['y', 14]], head: [['x', 6], ['y', 60]], upperArmL: w(0.9, -0.38, 0.1), forearmL: w(0.93, 0.36, 0), upperArmR: w(-0.9, -0.38, 0.1), forearmR: w(-0.93, 0.36, 0) }) },
  ],
  recovery: [
    { at: 0.35, root: R(0, 0, 14), pose: P({ ...WIDE, spine: [['x', 4]], chest: [['x', 2]], neck: [['y', 8]], head: [['y', 52]], upperArmL: w(0.6, -0.75, 0.2), forearmL: w(0.75, -0.6, 0.2), upperArmR: w(-0.65, -0.72, 0.2), forearmR: w(-0.7, -0.62, 0.3) }) },
    relax(0.7), stance(1),
  ],
};

/** The rear pistol comes up beside the head, and the front arm fires along its line. */
const SIGHT_LINE: MoveClip = {
  startup: [
    from(SPAN),
    { at: 0.6, root: R(-0.03, 0, 14), pose: P({ ...WIDE, spine: [['x', 2]], chest: [['x', 0], ['y', 4]], neck: [['y', 14]], head: [['x', 6], ['y', 52]], upperArmL: w(0.85, -0.5, 0.1), forearmL: w(0.75, 0.66, 0), upperArmR: w(-0.8, 0.1, 0.55), forearmR: w(0.1, 0.99, 0.1) }) },
  ],
  active: [
    { at: 0, e: 'in', root: R(0.06, 0, 12), pose: P({ ...WIDE, spine: [['x', 0]], chest: [['x', 0]], neck: [['y', 14]], head: [['x', 6], ['y', 56]], upperArmL: w(1, -0.04, 0.05), forearmL: w(1, 0, 0), upperArmR: w(-0.8, 0.1, 0.55), forearmR: w(0.1, 0.99, 0.1) }) },
    { at: 1, root: R(0.03, 0, 12), pose: P({ ...WIDE, spine: [['x', 0]], chest: [['x', -2]], neck: [['y', 14]], head: [['x', 6], ['y', 56]], upperArmL: w(0.94, -0.3, 0.08), forearmL: w(0.95, 0.3, 0), upperArmR: w(-0.85, 0, 0.5), forearmR: w(-0.05, 0.99, 0.1) }) },
  ],
  recovery: [toBow, relax(0.7), stance(1)],
};

/** The body glides side-on, and the lead leg kicks to the side. */
const SASHAY_BODY: Partial<Pose> = {
  hips: [['z', 14]], spine: [['z', 6]], chest: [['x', 2]], neck: [['y', 12]], head: [['y', 58]], upperArmL: d(0.75, -0.5, 0.4), forearmL: d(-0.3, 0.6, 0.72), upperArmR: d(-0.8, -0.45, 0.3), forearmR: d(-0.5, 0.65, 0.55),
  thighR: w(0.05, -0.99, 0.06), shinR: w(-0.2, -0.98, 0), footR: w(-0.1, -0.28, 0.95),
};
const SASHAY: MoveClip = {
  startup: [
    from(SPAN),
    { at: 0.6, root: R(0.02, 0, 10), pose: P({ ...SASHAY_BODY, hips: [['z', 4]], thighL: w(0.72, -0.2, 0.62), shinL: w(-0.35, -0.9, 0.2), footL: w(0.4, -0.5, 0.75) }) },
  ],
  active: [
    { at: 0, e: 'out', root: R(0.08, 0, 8), pose: P({ ...SASHAY_BODY, thighL: w(0.99, 0.02, 0.1), shinL: w(0.99, 0.02, 0), footL: w(0.35, 0.3, 0.9) }) },
    { at: 1, root: R(0.1, 0, 8), pose: P({ ...SASHAY_BODY, hips: [['z', 17]], thighL: w(0.99, 0.05, 0.06), shinL: w(0.99, 0.06, 0), footL: w(0.3, 0.35, 0.9) }) },
  ],
  recovery: [toFold, relax(0.7), stance(1)],
};

/** The front pistol fires two times. Then the rear pistol comes beside it, and the two fire together. */
const CLOSING_BODY: Partial<Pose> = { ...WIDE, spine: [['x', 0]], chest: [['x', 0]], neck: [['y', 12]], head: [['x', 4], ['y', 54]], upperArmR: w(-0.55, -0.8, 0.25), forearmR: w(-0.35, -0.9, 0.3) };
const CLOSING_TIME: MoveClip = {
  startup: [
    from(SPAN),
    { at: 0.6, root: R(-0.03, 0, 16), pose: P({ ...CLOSING_BODY, upperArmL: w(0.7, -0.7, 0.1), forearmL: w(0.7, 0.71, 0) }) },
  ],
  active: [
    { at: 0, e: 'in', root: R(0.04, 0, 14), pose: P({ ...CLOSING_BODY, upperArmL: w(1, -0.06, 0.05), forearmL: w(1, 0, 0) }) },
  ],
  between: [{ at: 0.4, root: R(0, 0, 16), pose: P({ ...CLOSING_BODY, chest: [['x', -4]], upperArmL: w(0.88, -0.46, 0.1), forearmL: w(0.88, 0.47, 0) }) }],
  last: [
    { at: 0, e: 'in', root: R(0.08, 0, 80), pose: P({ ...LUNGE, thighL: w(0.7, -0.7, -0.08), ...TWIN_AIM, upperArmL: w(0.95, -0.2, 0.05), upperArmR: w(0.95, -0.2, -0.05), spine: [['x', 6]], chest: [['x', 2]], head: [['y', 4]] }) },
  ],
  recovery: [
    { at: 0.25, e: 'out', root: R(0.02, 0, 74), pose: P({ ...STEP, spine: [['x', -6]], chest: [['x', -8]], head: [['x', 8], ['y', 10]], upperArmL: w(0.65, -0.72, -0.2), forearmL: w(0.65, 0.75, 0.1), upperArmR: w(0.65, -0.72, 0.2), forearmR: w(0.65, 0.75, -0.1) }) },
    relax(0.65), stance(1),
  ],
};

// --- specials ---------------------------------------------------------------------------------------------------

/** The body is tall and side-on. One arm is straight, and the other pistol rests on the hip. */
const REPORT_BODY: Partial<Pose> = {
  ...TALL, thighL: w(0.3, -0.95, 0.05), shinL: w(-0.02, -1, 0), thighR: w(-0.28, -0.96, 0.05), shinR: w(-0.12, -0.99, 0),
  neck: [['y', 14]], head: [['x', 6], ['y', 54]], upperArmR: d(-0.8, -0.55, -0.25), forearmR: d(0.6, -0.75, 0.3),
};
const LONG_REPORT: MoveClip = {
  startup: [
    stance(0),
    { at: 0.45, root: R(-0.04, 0, 22), pose: P({ ...REPORT_BODY, upperArmL: w(0.35, 0.6, 0.35), forearmL: w(0.1, 0.99, 0) }) },
    { at: 0.8, e: 'out', root: R(-0.02, 0, 10), pose: P({ ...REPORT_BODY, upperArmL: w(0.94, 0.3, 0.1), forearmL: w(0.92, 0.38, 0) }) },
  ],
  active: [
    { at: 0, e: 'in', root: R(0.02, 0, 8), pose: P({ ...REPORT_BODY, upperArmL: w(1, -0.05, 0.05), forearmL: w(1, 0, 0) }) },
    { at: 1, root: R(-0.03, 0, 8), pose: P({ ...REPORT_BODY, chest: [['z', 4]], upperArmL: w(0.92, 0.28, 0.08), forearmL: w(0.8, 0.6, 0) }) },
  ],
  recovery: [
    { at: 0.35, root: R(-0.02, 0, 16), pose: P({ ...REPORT_BODY, upperArmL: w(0.85, 0.1, 0.2), forearmL: w(0.5, 0.86, 0.1) }) },
    relax(0.7), stance(1),
  ],
};

/** The run of a dance step: the rear foot closes to the lead foot, and the body goes low or tall with the strength. */
const GLIDE: PartKey = {
  at: 0.5, root: R(0.02, 0, 60), pose: P({
    ...READY_L, ...READY_R, spine: [['x', 12]], chest: [['x', 6]], head: [['y', 20]], thighL: w(0.4, -0.91, -0.06), shinL: w(-0.35, -0.93, 0), footL: w(0.8, -0.6, 0), thighR: w(0.2, -0.97, 0.12), shinR: w(-0.65, -0.76, 0), footR: w(0.2, -0.97, 0),
  }),
};
const PROMENADE_LOW: MoveClip = {
  startup: [stance(0), GLIDE],
  active: [
    { at: 0, e: 'out', root: R(0.06, 0, 76), pose: P({ ...ARMS_OUT, hips: [['x', -12]], spine: [['x', 14]], chest: [['x', 10]], head: [['x', 2], ['y', 10]], thighL: w(0.6, -0.8, -0.1), shinL: w(-0.65, -0.76, 0), footL: w(0.95, -0.28, 0), thighR: w(0.86, -0.5, 0.08), shinR: w(0.92, -0.4, 0), footR: w(0.8, 0.6, 0) }) },
    { at: 1, root: R(0.08, 0, 80), pose: P({ ...ARMS_OUT, hips: [['x', -15]], spine: [['x', 14]], chest: [['x', 10]], head: [['x', 4], ['y', 6]], thighL: w(0.64, -0.77, -0.1), shinL: w(-0.68, -0.73, 0), footL: w(0.95, -0.28, 0), thighR: w(0.88, -0.46, 0.05), shinR: w(0.93, -0.37, 0), footR: w(0.75, 0.66, 0) }) },
  ],
  recovery: [toBow, relax(0.7), stance(1)],
};
/** The crossed forearms go to the front as one gate. */
const GATE: Partial<Pose> = { ...LUNGE, spine: [['x', 12]], chest: [['x', 6]], head: [['x', -4], ['y', 6]], upperArmL: w(0.88, -0.3, -0.35), forearmL: w(0.62, 0.36, 0.7), upperArmR: w(0.88, -0.25, 0.4), forearmR: w(0.66, 0.28, -0.7) };
const PROMENADE_GATE: MoveClip = {
  startup: [stance(0), { ...GLIDE, pose: P({ ...GLIDE.pose, upperArmL: d(0.2, -0.7, 0.5), forearmL: d(-0.7, 0.6, 0.35), upperArmR: d(-0.2, -0.65, 0.6), forearmR: d(0.7, 0.55, 0.4) }) }],
  active: [
    { at: 0, e: 'out', root: R(0.14, 0, 80), pose: P(GATE) },
    { at: 1, root: R(0.18, 0, 82), pose: P({ ...GATE, spine: [['x', 16]], upperArmL: w(0.92, -0.2, -0.3), upperArmR: w(0.92, -0.15, 0.34) }) },
  ],
  recovery: [toFold, relax(0.7), stance(1)],
};
/** The long side kick opens the body, so it ends in Span. */
const PROMENADE_LONG: MoveClip = {
  startup: [stance(0), GLIDE, { at: 0.75, root: R(0.04, 0, 26), pose: P({ ...SASHAY_BODY, hips: [['z', 6]], thighL: w(0.8, 0.05, 0.5), shinL: w(-0.3, -0.92, 0.2), footL: w(0.4, -0.5, 0.75) }) }],
  active: [
    { at: 0, e: 'out', root: R(0.12, 0, 6), pose: P({ ...SASHAY_BODY, hips: [['z', 20]], spine: [['z', 12]], thighL: w(0.99, 0.1, 0.06), shinL: w(0.99, 0.1, 0), footL: w(0.3, 0.4, 0.86), upperArmR: w(-0.95, -0.25, 0.2), forearmR: w(-0.98, 0.1, 0.1) }) },
    { at: 1, root: R(0.15, 0, 4), pose: P({ ...SASHAY_BODY, hips: [['z', 23]], spine: [['z', 13]], thighL: w(0.99, 0.13, 0.04), shinL: w(0.99, 0.13, 0), footL: w(0.25, 0.42, 0.87), upperArmR: w(-0.97, -0.15, 0.2), forearmR: w(-0.98, 0.15, 0.1) }) },
  ],
  recovery: [toSpan, stance(1)],
};

// --- throw and hypers -------------------------------------------------------------------------------------------

/** The paws take the target, one arm leads it round over the head, and one shot sends it away. */
const TWIRL_OUT: MoveClip = {
  startup: [
    stance(0),
    { at: 0.5, root: R(0.02, 0, 60), pose: P({ ...STEP, spine: [['x', 10]], chest: [['x', 4]], head: [['y', 22]], upperArmL: w(0.6, -0.6, -0.5), forearmL: w(0.92, 0.25, -0.2), upperArmR: w(0.35, -0.65, 0.65), forearmR: w(0.9, 0.2, 0.3) }) },
  ],
  active: [{ at: 0, e: 'out', root: R(0.06, 0, 72), pose: P({ ...STEP, spine: [['x', 12]], chest: [['x', 6]], head: [['y', 12]], upperArmL: w(0.76, -0.5, -0.35), forearmL: w(0.95, 0.2, 0.15), upperArmR: w(0.76, -0.55, 0.35), forearmR: w(0.95, 0.05, -0.15) }) }],
  // The shot of the hold is on tick 12, and the target flies at tick 20. The recovery has 24 ticks.
  recovery: [
    { at: 6 / 24, root: R(0.02, 0, 40), pose: P({ ...TALL, spine: [['x', -2]], chest: [['x', -4]], head: [['x', -4], ['y', 36]], upperArmL: w(0.75, 0.62, 0.1), forearmL: w(0.55, 0.83, 0.05), upperArmR: w(0.55, -0.7, 0.45), forearmR: w(0.95, 0.05, 0.2) }) },
    { at: 12 / 24, e: 'in', root: R(0.06, 0, 84), pose: P({ ...STEP, spine: [['x', 6]], chest: [['x', 4], ['y', 14]], head: [['y', -8]], upperArmL: w(0.5, 0.35, -0.75), forearmL: w(0.45, 0.88, 0), upperArmR: w(0.7, -0.7, 0.1), forearmR: w(1, 0, 0) }) },
    { at: 19 / 24, root: R(0.1, 0, 88), pose: P({ ...LUNGE, ...AIM_R, spine: [['x', 8]], chest: [['x', 4], ['y', 16]], head: [['y', -14]], ...READY_L }) },
    stance(1),
  ],
};

/** The dance through the three forms. Each shot has its own pose, and the last shot is from the two pistols. */
const POWDER_REEL: MoveClip = {
  // The first key holds in the freeze: a deep bow of the head with the two pistols out to the sides.
  startup: [
    {
      at: 0, root: R(-0.04, 0, 34), pose: P({
        ...KNEEL, spine: [['x', 26]], chest: [['x', 16]], neck: [['x', 10]], head: [['x', 14], ['y', 20]], upperArmL: w(0.7, 0.1, -0.7), forearmL: w(0.6, 0.75, -0.25), upperArmR: w(-0.8, 0.15, 0.55), forearmR: w(-0.5, 0.85, 0.2),
      }),
    },
  ],
  // Shot 1, in Bow: along the floor.
  active: [{ at: 0, e: 'in', root: R(0, 0, 66), pose: P({ ...BOW.pose, hips: [['x', 18]], spine: [['x', 28]], chest: [['x', 20]], neck: [['x', -22]], head: [['x', -26], ['y', 14]], upperArmL: w(0.35, -0.93, -0.12), forearmL: w(0.99, -0.12, 0) }) }],
  more: [
    // Shot 2, in Bow: the rear pistol over the front knee.
    [{ at: 0, e: 'in', root: R(0.04, 0, 88), pose: P({ ...LUNGE, spine: [['x', 6]], chest: [['x', 4], ['y', 16]], head: [['y', -14]], ...AIM_R, upperArmR: w(0.92, -0.3, 0.1), upperArmL: w(-0.6, -0.6, -0.5), forearmL: w(-0.85, 0.2, -0.4) }) }],
    // Shot 3 goes to the front and to the back at one time, from the crossed arms of Fold. The two windows have one pose.
    [{ at: 0, e: 'in', root: R(0, 0, 0), pose: P({ ...TALL, spine: [['x', -2]], chest: [['x', -4]], neck: [['y', 12]], head: [['y', 56]], upperArmL: w(0.72, -0.66, 0.2), forearmL: w(1, 0.02, 0), upperArmR: w(-0.72, -0.66, 0.2), forearmR: w(-1, 0.02, 0) }) }],
    [{ at: 0, root: R(0, 0, 0), pose: P({ ...TALL, spine: [['x', -2]], chest: [['x', -4]], neck: [['y', 12]], head: [['y', 56]], upperArmL: w(0.72, -0.66, 0.2), forearmL: w(1, 0.02, 0), upperArmR: w(-0.72, -0.66, 0.2), forearmR: w(-1, 0.02, 0) }) }],
    // Shot 4, in Span: to the front.
    [{ at: 0, e: 'in', root: R(0.06, 0, 8), pose: P({ ...SPAN.pose, upperArmL: w(1, -0.06, 0.05), forearmL: w(1, 0, 0), upperArmR: w(-0.85, 0.35, 0.3), forearmR: w(-0.7, 0.7, 0.1) }) }],
    // Shot 5, in Span: to the back. The head turns with it.
    [{ at: 0, e: 'in', root: R(-0.06, 0, -8), pose: P({ ...SPAN.pose, neck: [['y', -14]], head: [['y', -56]], upperArmL: w(0.85, 0.35, 0.3), forearmL: w(0.7, 0.7, 0.1), upperArmR: w(-1, -0.06, 0.05), forearmR: w(-1, 0, 0) }) }],
    // Shot 6, in Span: to the front again, from a deep step.
    [{ at: 0, e: 'in', root: R(0.1, 0, 14), pose: P({ ...SPAN.pose, thighL: w(0.72, -0.68, 0.1), shinL: w(-0.05, -1, 0), upperArmL: w(1, 0.02, 0.05), forearmL: w(1, 0, 0), upperArmR: w(-0.6, -0.75, 0.25), forearmR: w(-0.7, -0.65, 0.3) }) }],
  ],
  last: [
    { at: 0, e: 'in', root: R(0.12, 0, 84), pose: P({ ...LUNGE, ...TWIN_AIM, spine: [['x', 10]], chest: [['x', 4]], neck: [['x', -6]], head: [['x', -4], ['y', 2]] }) },
    { at: 1, e: 'out', root: R(0.02, 0, 80), pose: P({ ...LUNGE, spine: [['x', -4]], chest: [['x', -8]], head: [['x', 8], ['y', 6]], upperArmL: w(0.7, -0.62, -0.15), forearmL: w(0.85, 0.5, 0.15), upperArmR: w(0.7, -0.62, 0.15), forearmR: w(0.85, 0.5, -0.15) }) },
  ],
  recovery: [
    { at: 0.35, root: R(0, 0, 40), pose: P({ ...toFold.pose, spine: [['x', 12]], head: [['x', 12], ['y', 36]] }) },
    relax(0.72, 0), stance(1),
  ],
};

/** One leg is in front in a long, low run. The two poses take turns. */
const RUN_FAR: Partial<Pose> = { thighL: w(0.86, -0.5, -0.06), shinL: w(-0.05, -1, 0), footL: w(1, -0.15, 0), thighR: w(-0.62, -0.78, 0.06), shinR: w(-0.86, -0.5, 0), footR: w(0.2, -0.98, 0) };
const RUN_NEAR: Partial<Pose> = { thighR: w(0.86, -0.5, 0.06), shinR: w(-0.05, -1, 0), footR: w(1, -0.15, 0), thighL: w(-0.62, -0.78, -0.06), shinL: w(-0.86, -0.5, 0), footL: w(0.2, -0.98, 0) };
/** The shoulder goes first, and the two pistols are low in front of the hips. */
const RUN_BODY: Partial<Pose> = {
  hips: [['x', 18]], spine: [['x', 20]], chest: [['x', 8]], neck: [['x', -16]], head: [['x', -18], ['y', 6]], upperArmL: w(0.62, -0.78, -0.1), forearmL: w(0.93, 0, 0.3), upperArmR: w(0.45, -0.88, 0.1), forearmR: w(0.95, -0.1, -0.25),
};
/** One blow of the hold: the pose before it, and the pose on its tick. */
const blow = (x: number, yaw: number, pose: Partial<Pose>, windUp: Partial<Pose>): HoldClip['hits'][number] => ({
  back: { root: R(x / 2, 0, yaw - 10), pose: P({ ...pose, ...windUp }) },
  strike: { e: 'in', root: R(x, 0, yaw), pose: P(pose) },
});
const BRASS_HAIL: MoveClip = {
  // The first key holds in the freeze: the body is low, and one pistol points at the target.
  startup: [
    {
      at: 0, root: R(-0.08, 0, 66), pose: P({
        ...LUNGE, spine: [['x', 20]], chest: [['x', 8]], neck: [['x', -10]], head: [['x', -10], ['y', 14]], ...AIM_L, upperArmR: w(-0.75, 0.2, 0.6), forearmR: w(-0.2, 0.95, 0.2),
      }),
    },
    { at: 0.6, root: R(-0.02, 0, 74), pose: P({ ...RUN_BODY, ...RUN_NEAR, upperArmL: w(-0.3, -0.92, -0.2), forearmL: w(0.4, -0.9, 0), upperArmR: w(-0.6, -0.78, 0.2), forearmR: w(-0.2, -0.97, 0.1) }) },
  ],
  active: [
    { at: 0, e: 'lin', root: R(0.06, 0, 80), pose: P({ ...RUN_BODY, ...RUN_FAR }) },
    { at: 0.5, e: 'lin', root: R(0.06, 0, 80), pose: P({ ...RUN_BODY, ...RUN_NEAR }) },
  ],
  round: 12,
  hold: {
    grip: [{ at: 0, root: R(0.08, 0, 78), pose: P({ ...RUN_BODY, ...LUNGE }) }],
    // A shot, a kick, a shot to the head, a knee, a shot from the hip and a high kick.
    hits: [
      blow(0.02, 64, { ...STEP, ...READY_R, chest: [['x', 4]], head: [['y', 26]], upperArmL: w(0.6, -0.8, -0.1), forearmL: w(1, 0.02, 0) }, { upperArmL: w(-0.2, -0.95, -0.2), forearmL: w(0.8, -0.6, 0) }),
      blow(0, 82, { ...ARMS_OUT, hips: [['x', -14]], chest: [['x', 8]], head: [['y', 8]], thighL: w(0.05, -0.99, 0), shinL: w(-0.2, -0.98, 0), footL: w(0.9, -0.28, 0.2), thighR: w(0.96, -0.2, 0.05), shinR: w(0.95, -0.25, 0), footR: w(0.5, 0.86, 0) }, { hips: [], thighR: w(0.7, -0.5, 0.2), shinR: w(-0.7, -0.7, 0), footR: w(0.2, -0.98, 0) }),
      blow(0, 90, { ...STEP, ...READY_L, chest: [['x', 2], ['y', 16]], head: [['y', -16]], upperArmR: w(0.72, -0.2, 0.1), forearmR: w(0.95, 0.3, 0) }, { upperArmR: w(-0.3, -0.5, 0.8), forearmR: w(0.3, 0.9, 0.2) }),
      blow(0.1, 76, { ...ARMS_OUT, spine: [['x', 0]], head: [['x', 8], ['y', 8]], thighL: w(0.96, 0.24, 0), shinL: w(-0.3, -0.95, 0), footL: w(0.3, -0.95, 0), thighR: w(-0.1, -0.99, 0.05), shinR: w(-0.3, -0.95, 0), footR: w(0.6, -0.8, 0) }, { spine: [['x', 14]], thighL: w(0.2, -0.97, 0), shinL: w(-0.7, -0.7, 0) }),
      blow(0.04, 88, { ...LUNGE, ...READY_L, chest: [['x', 0], ['y', 16]], head: [['y', -16]], upperArmR: w(0.35, -0.93, 0.1), forearmR: w(1, 0.05, 0) }, { upperArmR: w(-0.6, -0.78, 0.2), forearmR: w(0.7, -0.7, 0) }),
      blow(0.02, 12, { ...SASHAY_BODY, hips: [['z', 22]], spine: [['z', 12]], thighL: w(0.95, 0.3, 0.05), shinL: w(0.93, 0.36, 0), footL: w(0.2, 0.5, 0.84) }, { hips: [['z', 4]], thighL: w(0.75, 0.1, 0.6), shinL: w(-0.4, -0.9, 0.1) }),
    ],
    // The last shot: the two pistols at the chest of the target.
    end: [{ at: 1, e: 'in', root: R(0.06, 0, 82), pose: P({ ...LUNGE, ...TWIN_AIM, spine: [['x', 8]], chest: [['x', 4]], head: [['y', 4]] }) }],
    after: [
      { at: 0.15, e: 'out', root: R(-0.02, 0, 78), pose: P({ ...LUNGE, spine: [['x', -4]], chest: [['x', -8]], head: [['x', 8], ['y', 8]], upperArmL: w(0.6, -0.6, -0.3), forearmL: w(0.5, 0.86, 0.1), upperArmR: w(0.6, -0.6, 0.3), forearmR: w(0.5, 0.86, -0.1) }) },
      relax(0.6), stance(1),
    ],
  },
  // After a guard or a miss: the run goes on until the last active frame, and then the front heel stops it.
  recovery: [
    { at: 0, e: 'lin', root: R(0.06, 0, 80), pose: P({ ...RUN_BODY, ...RUN_FAR }) },
    { at: 0.3, e: 'out', root: R(-0.04, 0, 64), pose: P({ ...ARMS_OUT, hips: [['x', -10]], spine: [['x', 16]], chest: [['x', 8]], head: [['y', 16]], thighL: w(0.75, -0.65, -0.1), shinL: w(0.4, -0.92, 0), footL: w(0.9, 0.4, 0), thighR: w(0.1, -0.98, 0.18), shinR: w(-0.68, -0.73, 0), footR: w(0.6, -0.78, 0.15) }) },
    relax(0.7), stance(1),
  ],
};

/** The two pistols lock side by side, and the body leans into the shot. */
const BROADSIDE = (lean: number, x: number, elbow: number): Omit<PartKey, 'at'> => ({
  root: R(x, 0, 84), pose: P({
    ...LUNGE, spine: [['x', lean]], chest: [['x', 6]], neck: [['x', -8]], head: [['x', -6], ['y', 2]], upperArmL: w(0.6, elbow, 0.05), forearmL: w(0.98, 0.06, 0.18), upperArmR: w(0.6, elbow, -0.05), forearmR: w(0.98, 0.06, -0.18),
  }),
});
const FULL_BROADSIDE: MoveClip = {
  // The first key holds in the freeze: the two pistols point to the sky over the head.
  startup: [
    {
      at: 0, root: R(-0.04, 0, 62), pose: P({
        ...STEP, spine: [['x', -4]], chest: [['x', -8]], head: [['x', 10], ['y', 22]], upperArmL: w(0.3, 0.9, -0.3), forearmL: w(0, 0.98, 0.2), upperArmR: w(0.2, 0.9, 0.35), forearmR: w(0, 0.98, -0.2),
      }),
    },
    { at: 0.65, root: R(-0.08, 0, 78), pose: P({ ...LUNGE, spine: [['x', 4]], chest: [['x', 0]], head: [['y', 8]], upperArmL: w(0.35, -0.9, -0.1), forearmL: w(0.85, 0.45, 0.25), upperArmR: w(0.35, -0.9, 0.1), forearmR: w(0.85, 0.45, -0.25) }) },
  ],
  // The recoil shakes the arms while the flash stays.
  active: [
    { at: 0, e: 'lin', ...BROADSIDE(12, 0.04, -0.75) },
    { at: 0.5, e: 'lin', ...BROADSIDE(8, -0.01, -0.95) },
  ],
  round: 6,
  recovery: [
    // The pistols stay on the line until the last active frame.
    { at: 0, e: 'lin', ...BROADSIDE(12, 0.04, -0.75) },
    { at: 0.3, e: 'out', root: R(-0.02, 0, 76), pose: P({ ...STEP, spine: [['x', -4]], chest: [['x', -6]], head: [['x', 6], ['y', 10]], upperArmL: w(0.6, -0.7, -0.3), forearmL: w(0.4, 0.9, 0), upperArmR: w(0.55, -0.7, 0.35), forearmR: w(0.4, 0.9, 0) }) },
    relax(0.7, 0), stance(1),
  ],
};

/** By move id. */
export const GUNSLINGER_MOVE_CLIPS: MoveClips = {
  'snap-shot': SNAP_SHOT,
  'dust-scuff': DUST_SCUFF,
  'hip-shot': HIP_SHOT,
  'jig-kick': JIG_KICK,
  'both-barrels': BOTH_BARRELS,
  'deep-curtsy': DEEP_CURTSY,
  'air-snap': AIR_SNAP,
  'hop-knee': HOP_KNEE,
  'skeet-shot': SKEET_SHOT,
  'high-step': HIGH_STEP,
  'plumb-shot': PLUMB_SHOT,
  hoedown: HOEDOWN,
  'high-salute': HIGH_SALUTE,
  'sawdust-sweep': SAWDUST_SWEEP,
  'skim-shot': SKIM_SHOT,
  upbeat: UPBEAT,
  'rafter-shot': RAFTER_SHOT,
  unfold: UNFOLD,
  'wind-down': WIND_DOWN,
  'closed-hold': CLOSED_HOLD,
  'swing-doors': SWING_DOORS,
  'sight-line': SIGHT_LINE,
  sashay: SASHAY,
  'closing-time': CLOSING_TIME,
  'long-report-l': LONG_REPORT,
  'long-report-m': LONG_REPORT,
  'long-report-h': LONG_REPORT,
  'promenade-l': PROMENADE_LOW,
  'promenade-m': PROMENADE_GATE,
  'promenade-h': PROMENADE_LONG,
  'twirl-out': TWIRL_OUT,
  'powder-reel': POWDER_REEL,
  'brass-hail': BRASS_HAIL,
  'full-broadside': FULL_BROADSIDE,
};
