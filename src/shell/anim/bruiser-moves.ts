// The clip of each move of the bruiser. Pure data. Task 0605 wrote these poses for this game.
// The brief is the column "What the body does" in `docs/styles/bruiser.md`, section 3.
// The light, the medium and the heavy form of a special share one clip. Their frame data makes them different.
// The poses use only the parts that each biped has. No key moves the tail: it follows the hips.

import type { Pose } from '../rig/sampler.ts';
import type { MoveClip, MoveClips, PartKey } from './clip.ts';
import { d, P, R, w } from './pose.ts';

/** The stance at the start (`at: 0`) or at the end (`at: 1`) of a move. */
const stance = (at: number): PartKey => ({ at, root: R(), pose: P() });

/** Both feet stand flat and wide, and the weight is in the middle. */
const PLANTED: Partial<Pose> = {
  thighL: w(0.66, -0.74, -0.12), shinL: w(-0.06, -1, 0), footL: w(1, -0.28, 0),
  thighR: w(-0.5, -0.84, 0.2), shinR: w(-0.38, -0.92, 0.05), footR: w(0.85, -0.28, 0.45),
};
/** The hips sink between the feet. */
const SQUAT: Partial<Pose> = {
  thighL: w(0.84, -0.48, -0.25), shinL: w(-0.22, -0.97, -0.05), footL: w(1, -0.28, 0),
  thighR: w(-0.5, -0.55, 0.67), shinR: w(-0.25, -0.95, 0.1), footR: w(0.65, -0.28, 0.7),
};
const REAR_ARM_CLOSE: Partial<Pose> = { upperArmR: d(-0.35, -0.85, 0.3), forearmR: d(0.35, 0.7, 0.6) };
const LEAD_ARM_CLOSE: Partial<Pose> = { upperArmL: d(0.35, -0.85, 0.3), forearmL: d(-0.25, 0.7, 0.65) };
/** The elbows hang away from the body. */
const ARMS_LOW: Partial<Pose> = {
  upperArmL: d(0.55, -0.8, 0.15), forearmL: d(0.3, -0.35, 0.9), upperArmR: d(-0.55, -0.8, 0.1), forearmR: d(-0.25, -0.3, 0.9),
};

// --- ground normals ---------------------------------------------------------------------------------------------

/** A short push. The elbow stays bent, and the shoulder gives the force. */
const STONE_KNUCKLE: MoveClip = {
  startup: [
    stance(0),
    { at: 0.55, root: R(-0.05, 0, 58), pose: P({ ...PLANTED, ...REAR_ARM_CLOSE, spine: [['x', 10]], chest: [['x', 8], ['y', 18]], head: [['y', 10]], upperArmL: d(0.5, -0.65, -0.35), forearmL: d(0.05, 0.3, 0.95) }) },
  ],
  active: [
    { at: 0, e: 'out', root: R(0.04, 0, 62), pose: P({ ...PLANTED, ...REAR_ARM_CLOSE, spine: [['x', 14]], chest: [['x', 8], ['y', -34]], head: [['x', 6], ['y', 50]], upperArmL: w(0.55, -0.82, -0.1), forearmL: w(0.98, 0.3, 0.06) }) },
    { at: 1, root: R(0.08, 0, 62), pose: P({ ...PLANTED, ...REAR_ARM_CLOSE, spine: [['x', 16]], chest: [['x', 9], ['y', -38]], head: [['x', 6], ['y', 54]], upperArmL: w(0.62, -0.77, -0.1), forearmL: w(0.98, 0.26, 0.06) }) },
  ],
  recovery: [
    { at: 0.4, root: R(0.03, 0, 58), pose: P({ ...PLANTED, spine: [['x', 11]], upperArmL: d(0.4, -0.75, 0.4), forearmL: d(0.1, 0.3, 0.95) }) },
    stance(1),
  ],
};

/** The body stays over the kick, and the arms hang. */
const PEBBLE_BODY: Partial<Pose> = {
  ...ARMS_LOW, spine: [['x', 14]], chest: [['x', 10]], head: [['x', 10], ['y', 12]],
  thighR: w(0.02, -1, 0.08), shinR: w(-0.3, -0.95, 0), footR: w(0.85, -0.28, 0.45),
};
const PEBBLE_KICK: MoveClip = {
  startup: [
    stance(0),
    { at: 0.6, root: R(-0.02, 0, 66), pose: P({ ...PEBBLE_BODY, thighL: w(-0.05, -1, -0.05), shinL: w(-0.75, -0.66, 0), footL: w(0.7, -0.7, 0) }) },
  ],
  active: [
    { at: 0, e: 'out', root: R(0.08, 0, 74), pose: P({ ...PEBBLE_BODY, thighL: w(0.62, -0.78, 0), shinL: w(0.7, -0.71, 0), footL: w(0.95, 0.2, 0) }) },
    { at: 1, root: R(0.1, 0, 76), pose: P({ ...PEBBLE_BODY, thighL: w(0.68, -0.73, 0), shinL: w(0.75, -0.66, 0), footL: w(0.93, 0.3, 0) }) },
  ],
  recovery: [
    { at: 0.45, root: R(0.05, 0, 66), pose: P({ ...ARMS_LOW, ...PLANTED, spine: [['x', 16]], chest: [['x', 8]] }) },
    stance(1),
  ],
};

/** The open paw goes up beside the head and comes down flat. The hand bends back, so the palm hits. */
const SHALE_PALM: MoveClip = {
  startup: [
    stance(0),
    {
      at: 0.6, root: R(-0.06, 0, 44), pose: P({
        ...PLANTED, ...LEAD_ARM_CLOSE, spine: [['x', 2], ['y', -8]], chest: [['x', -4], ['y', -26]], head: [['y', 58]], upperArmR: w(-0.45, 0.6, 0.65), forearmR: w(0.2, 0.97, 0.1), handR: w(-0.4, 0.9, 0),
      }),
    },
  ],
  active: [
    {
      at: 0, e: 'in', root: R(0.14, 0, 70), pose: P({
        ...PLANTED, ...LEAD_ARM_CLOSE, spine: [['x', 14], ['y', 10]], chest: [['x', 10], ['y', 30]], head: [['y', -20]], upperArmR: w(0.96, -0.05, 0.12), forearmR: w(0.98, -0.18, -0.05), handR: w(0.45, 0.9, 0),
      }),
    },
    {
      at: 1, root: R(0.18, 0, 74), pose: P({
        ...PLANTED, ...LEAD_ARM_CLOSE, spine: [['x', 20], ['y', 10]], chest: [['x', 12], ['y', 34]], head: [['y', -26]], upperArmR: w(0.93, -0.3, 0.1), forearmR: w(0.95, -0.3, -0.05), handR: w(0.5, 0.86, 0),
      }),
    },
  ],
  recovery: [
    { at: 0.3, root: R(0.16, 0, 72), pose: P({ ...PLANTED, ...LEAD_ARM_CLOSE, spine: [['x', 22], ['y', 8]], chest: [['x', 12], ['y', 26]], head: [['y', -16]], upperArmR: w(0.7, -0.7, 0.2), forearmR: w(0.85, -0.5, 0), handR: w(0.8, -0.5, 0) }) },
    { at: 0.65, root: R(0.06, 0, 62), pose: P({ ...PLANTED, spine: [['x', 14]], upperArmR: d(-0.35, -0.85, 0.35), forearmR: d(0, 0.2, 0.95) }) },
    stance(1),
  ],
};

/** The front leg stands. The shin of the rear leg lies across the front as a bar. */
const RIDGE_BODY: Partial<Pose> = {
  hips: [['x', -8]], spine: [['x', 8]], chest: [['x', 12], ['y', 8]], head: [['y', -6]],
  upperArmL: d(0.6, -0.6, 0.5), forearmL: d(-0.1, 0.75, 0.65), upperArmR: d(-0.75, -0.6, 0.1), forearmR: d(-0.3, 0.4, 0.85),
  thighL: w(0.08, -1, 0), shinL: w(-0.12, -0.99, 0), footL: w(0.9, -0.28, 0.35),
};
const RIDGE_KICK: MoveClip = {
  startup: [
    stance(0),
    { at: 0.6, root: R(0.08, 0, 66), pose: P({ ...RIDGE_BODY, spine: [['x', 16]], thighR: w(0.45, -0.85, 0.25), shinR: w(-0.8, -0.55, 0.1), footR: w(0.1, -1, 0) }) },
  ],
  active: [
    { at: 0, e: 'out', root: R(0.2, 0, 82), pose: P({ ...RIDGE_BODY, thighR: w(0.99, 0.1, 0.1), shinR: w(0.4, -0.35, -0.85), footR: w(0.75, 0.2, -0.6) }) },
    { at: 1, root: R(0.28, 0, 86), pose: P({ ...RIDGE_BODY, hips: [['x', -12]], thighR: w(0.99, 0.14, 0.08), shinR: w(0.5, -0.3, -0.8), footR: w(0.8, 0.25, -0.5) }) },
  ],
  recovery: [
    { at: 0.3, root: R(0.22, 0, 78), pose: P({ ...RIDGE_BODY, spine: [['x', 14]], thighR: w(0.85, -0.45, 0.15), shinR: w(-0.1, -0.99, 0), footR: w(0.95, -0.3, 0) }) },
    { at: 0.65, root: R(0.1, 0, 64), pose: P({ ...PLANTED, ...ARMS_LOW, spine: [['x', 14]] }) },
    stance(1),
  ],
};

/** The two fists stay together. They go level from the near side, through the front, to the far side. */
const BOULDER_SWING: MoveClip = {
  startup: [
    stance(0),
    {
      at: 0.65, root: R(-0.08, 0, 24), pose: P({
        ...PLANTED, spine: [['x', 10], ['y', -18]], chest: [['x', 6], ['y', -38]], head: [['y', 80]],
        upperArmR: w(-0.85, -0.25, 0.45), forearmR: w(-0.85, 0.1, 0.5), upperArmL: w(-0.15, -0.3, 0.94), forearmL: w(-0.9, 0.05, 0.4),
      }),
    },
  ],
  active: [
    {
      at: 0, e: 'in', root: R(0.14, 0, 70), pose: P({
        ...PLANTED, spine: [['x', 12], ['y', 6]], chest: [['x', 6], ['y', 8]], head: [['y', 4]],
        upperArmR: w(0.92, -0.15, 0.02), forearmR: w(0.97, 0, -0.22), upperArmL: w(0.92, -0.15, 0.1), forearmL: w(0.97, 0, 0.22),
      }),
    },
    {
      at: 1, e: 'lin', root: R(0.2, 0, 100), pose: P({
        ...PLANTED, spine: [['x', 14], ['y', 14]], chest: [['x', 6], ['y', 24]], head: [['y', -44]],
        upperArmR: w(0.75, -0.12, -0.6), forearmR: w(0.72, 0.02, -0.7), upperArmL: w(0.5, -0.15, -0.85), forearmL: w(0.72, 0.02, -0.65),
      }),
    },
  ],
  recovery: [
    {
      at: 0.22, e: 'out', root: R(0.2, 0, 112), pose: P({
        ...PLANTED, spine: [['x', 18], ['y', 18]], chest: [['x', 8], ['y', 30]], head: [['y', -58]],
        upperArmR: w(0.4, -0.4, -0.85), forearmR: w(0, -0.2, -1), upperArmL: w(-0.2, -0.5, -0.85), forearmL: w(-0.1, -0.2, -1),
      }),
    },
    { at: 0.62, root: R(0.08, 0, 70), pose: P({ ...PLANTED, ...ARMS_LOW, spine: [['x', 20]], chest: [['x', 10]] }) },
    stance(1),
  ],
};

/** The body leans back from the leg, and the arms go wide to hold the balance. */
const LANDSLIP_BODY: Partial<Pose> = {
  hips: [['x', -20]], spine: [['x', -10]], chest: [['x', 6]], neck: [['x', 8]], head: [['x', 12]],
  upperArmL: w(0.25, -0.35, -0.9), forearmL: w(0.6, 0.1, -0.75), upperArmR: w(-0.6, -0.4, 0.7), forearmR: w(-0.75, -0.05, 0.65),
  thighL: w(0.42, -0.9, 0), shinL: w(-0.42, -0.9, 0), footL: w(0.9, -0.28, 0.4),
};
const LANDSLIP_KICK: MoveClip = {
  startup: [
    stance(0),
    { at: 0.4, root: R(0, 0, 36), pose: P({ ...SQUAT, ...ARMS_LOW, spine: [['x', 20]], chest: [['x', 8], ['y', -18]], head: [['y', 50]] }) },
    { at: 0.75, root: R(0.1, 0, 50), pose: P({ ...LANDSLIP_BODY, hips: [['x', -6]], head: [['x', 8], ['y', 30]], thighR: w(-0.5, -0.65, 0.6), shinR: w(-0.55, -0.6, 0.6), footR: w(0.5, -0.3, 0.8) }) },
  ],
  active: [
    { at: 0, e: 'in', root: R(0.24, 0, 84), pose: P({ ...LANDSLIP_BODY, thighR: w(0.84, -0.42, 0.36), shinR: w(0.93, -0.25, 0.28), footR: w(0.6, 0.75, 0.3) }) },
    { at: 1, e: 'lin', root: R(0.28, 0, 122), pose: P({ ...LANDSLIP_BODY, head: [['x', 12], ['y', -30]], thighR: w(0.86, -0.42, -0.3), shinR: w(0.9, -0.25, -0.38), footR: w(0.55, 0.7, -0.45) }) },
  ],
  recovery: [
    { at: 0.25, root: R(0.24, 0, 130), pose: P({ ...LANDSLIP_BODY, hips: [['x', -4]], spine: [['x', 10]], head: [['y', -40]], thighR: w(0.6, -0.72, -0.4), shinR: w(-0.05, -0.98, -0.2), footR: w(0.85, -0.3, -0.4) }) },
    { at: 0.62, root: R(0.1, 0, 80), pose: P({ ...SQUAT, ...ARMS_LOW, spine: [['x', 22]], chest: [['x', 10]], head: [['y', 4]] }) },
    stance(1),
  ],
};

// --- air normals ------------------------------------------------------------------------------------------------

/** The legs hang bent and wide under the heavy body. */
const HANGING: Partial<Pose> = {
  thighL: w(0.86, -0.42, -0.28), shinL: w(-0.4, -0.9, -0.1), footL: w(0.7, -0.7, 0), thighR: w(0.55, -0.7, 0.45), shinR: w(-0.85, -0.5, 0.1), footR: w(0.2, -0.97, 0.1),
};
const airStart: PartKey = { at: 0, root: R(0, -0.18, 64), pose: P({ ...HANGING, ...ARMS_LOW, spine: [['x', 14]] }) };
/** Both feet reach for the floor, and the arms are out. */
const FALLING: PartKey = {
  at: 1, root: R(0, -0.06, 64), pose: P({
    spine: [['x', 16]], chest: [['x', 6]], upperArmL: w(0.3, -0.25, -0.9), forearmL: w(0.65, 0.2, -0.7), upperArmR: w(-0.1, -0.25, 0.95), forearmR: w(0.4, 0.15, 0.85),
    thighL: w(0.45, -0.87, -0.15), shinL: w(-0.1, -0.99, 0), footL: w(0.9, -0.45, 0), thighR: w(-0.1, -0.96, 0.2), shinR: w(-0.3, -0.95, 0.05), footR: w(0.75, -0.6, 0.25),
  }),
};
const LANDED: Partial<Pose> = {
  ...SQUAT, spine: [['x', 26]], chest: [['x', 14]], neck: [['x', -10]], head: [['x', -8], ['y', 18]],
  upperArmL: w(0.4, -0.75, -0.5), forearmL: w(0.65, -0.65, -0.3), upperArmR: w(0.1, -0.8, 0.6), forearmR: w(0.5, -0.7, 0.45),
};
const LAND: MoveClip['recovery'] = [{ at: 0.35, e: 'out', root: R(0, 0, 62), pose: P(LANDED) }, stance(1)];

const AIR_KNUCKLE: MoveClip = {
  startup: [airStart, { at: 0.55, root: R(-0.04, -0.28, 48), pose: P({ ...HANGING, ...LEAD_ARM_CLOSE, spine: [['x', 12]], chest: [['x', 8], ['y', -18]], head: [['y', 40]], upperArmR: w(-0.8, -0.35, 0.5), forearmR: w(0.6, 0.35, 0.7) }) }],
  active: [
    { at: 0, e: 'out', root: R(0.06, -0.38, 74), pose: P({ ...HANGING, ...LEAD_ARM_CLOSE, spine: [['x', 16]], chest: [['x', 8], ['y', 30]], head: [['y', -20]], upperArmR: w(0.96, -0.22, 0.12), forearmR: w(1, -0.08, 0) }) },
    { at: 1, root: R(0.08, -0.4, 76), pose: P({ ...HANGING, ...LEAD_ARM_CLOSE, spine: [['x', 18]], chest: [['x', 9], ['y', 32]], head: [['y', -24]], upperArmR: w(0.95, -0.28, 0.12), forearmR: w(1, -0.12, 0) }) },
  ],
  fall: [FALLING],
  recovery: LAND,
};

const SCREE_POSE = P({
  spine: [['x', 10]], chest: [['x', 14]], neck: [['x', 4]], head: [['x', 6], ['y', 8]],
  upperArmL: w(-0.25, -0.7, -0.65), forearmL: w(0.7, -0.4, -0.5), upperArmR: w(-0.35, -0.7, 0.6), forearmR: w(0.6, -0.45, 0.6),
  thighL: w(0.97, -0.2, 0.05), shinL: w(-0.5, -0.86, 0), footL: w(0.2, -0.98, 0), thighR: w(-0.3, -0.92, 0.15), shinR: w(-0.85, -0.5, 0), footR: w(-0.3, -0.95, 0),
});
const SCREE_KNEE: MoveClip = {
  startup: [airStart, { at: 0.55, root: R(-0.05, -0.18, 62), pose: P({ ...HANGING, spine: [['x', 20]], upperArmL: w(0.6, 0.1, -0.75), forearmL: w(0.8, 0.5, -0.2), upperArmR: w(0.5, 0.1, 0.8), forearmR: w(0.8, 0.5, 0.2), thighL: w(0, -1, 0), shinL: w(-0.85, -0.5, 0) }) }],
  active: [
    { at: 0, e: 'out', root: R(0.18, -0.26, 78), pose: SCREE_POSE },
    { at: 1, root: R(0.24, -0.28, 80), pose: { ...SCREE_POSE, spine: [['x', 4]], thighL: w(0.98, -0.12, 0.05) } },
  ],
  fall: [FALLING],
  recovery: LAND,
};

const SHALE_CHOP: MoveClip = {
  startup: [
    airStart,
    { at: 0.6, root: R(-0.05, -0.2, 44), pose: P({ ...HANGING, ...LEAD_ARM_CLOSE, spine: [['x', 0]], chest: [['x', -6], ['y', -26]], head: [['y', 58]], upperArmR: w(-0.25, 0.85, 0.45), forearmR: w(-0.5, 0.8, -0.3), handR: w(-0.6, 0.75, -0.3) }) },
  ],
  active: [
    { at: 0, e: 'in', root: R(0.08, -0.42, 76), pose: P({ ...HANGING, ...LEAD_ARM_CLOSE, spine: [['x', 14]], chest: [['x', 10], ['y', 26]], head: [['y', -18]], upperArmR: w(0.95, 0.1, 0.15), forearmR: w(0.97, 0.12, 0), handR: w(1, 0, 0) }) },
    { at: 1, root: R(0.14, -0.38, 88), pose: P({ ...HANGING, ...LEAD_ARM_CLOSE, spine: [['x', 26]], chest: [['x', 16], ['y', 36]], head: [['x', -6], ['y', -38]], upperArmR: w(0.86, -0.5, 0.05), forearmR: w(0.86, -0.5, -0.1), handR: w(0.75, -0.65, -0.1) }) },
  ],
  fall: [FALLING],
  recovery: LAND,
};

const RIDGE_STAMP_BODY: Partial<Pose> = {
  hips: [['x', -14]], spine: [['x', 10]], chest: [['x', 12]], head: [['x', 8]],
  upperArmL: w(0.1, 0.05, -1), forearmL: w(0.5, 0.5, -0.7), upperArmR: w(-0.55, -0.05, 0.85), forearmR: w(-0.3, 0.6, 0.75),
  thighL: w(0.35, -0.9, -0.15), shinL: w(-0.85, -0.5, 0), footL: w(-0.2, -0.98, 0),
};
const RIDGE_STAMP: MoveClip = {
  startup: [
    airStart,
    { at: 0.65, root: R(0, -0.2, 76), pose: P({ ...RIDGE_STAMP_BODY, hips: [['x', -4]], thighR: w(0.72, 0.65, 0.2), shinR: w(0.1, -0.98, 0), footR: w(0.95, 0.1, 0) }) },
  ],
  active: [
    { at: 0, e: 'out', root: R(0.1, -0.24, 84), pose: P({ ...RIDGE_STAMP_BODY, thighR: w(0.86, -0.45, 0.06), shinR: w(0.82, -0.57, 0), footR: w(0.75, 0.66, 0) }) },
    { at: 1, root: R(0.14, -0.22, 86), pose: P({ ...RIDGE_STAMP_BODY, hips: [['x', -18]], thighR: w(0.82, -0.55, 0.05), shinR: w(0.78, -0.62, 0), footR: w(0.78, 0.62, 0) }) },
  ],
  fall: [FALLING],
  recovery: LAND,
};

/** The two forearms meet at the fists. */
const BOULDER_DROP: MoveClip = {
  startup: [
    airStart,
    {
      at: 0.65, root: R(-0.05, -0.12, 78), pose: P({
        ...HANGING, spine: [['x', -16]], chest: [['x', -18]], neck: [['x', 10]], head: [['x', 16]],
        upperArmL: w(-0.1, 0.95, -0.3), forearmL: w(-0.75, 0.55, 0.35), upperArmR: w(-0.1, 0.95, 0.3), forearmR: w(-0.75, 0.55, -0.35),
      }),
    },
  ],
  active: [
    {
      at: 0, e: 'in', root: R(0.08, -0.42, 86), pose: P({
        ...HANGING, spine: [['x', 16]], chest: [['x', 12]], neck: [['x', -6]], head: [['x', -4]],
        upperArmL: w(0.96, 0.1, -0.1), forearmL: w(0.94, 0.05, 0.3), upperArmR: w(0.96, 0.1, 0.1), forearmR: w(0.94, 0.05, -0.3),
      }),
    },
    {
      at: 1, e: 'out', root: R(0.14, -0.3, 88), pose: P({
        ...HANGING, spine: [['x', 34]], chest: [['x', 24]], neck: [['x', -14]], head: [['x', -12]],
        upperArmL: w(0.7, -0.7, -0.08), forearmL: w(0.6, -0.74, 0.3), upperArmR: w(0.7, -0.7, 0.08), forearmR: w(0.6, -0.74, -0.3),
      }),
    },
  ],
  fall: [FALLING],
  recovery: LAND,
};

const CRATER_POSE = P({
  hips: [['x', -12]], spine: [['x', 10]], chest: [['x', 14]], neck: [['x', 10]], head: [['x', 12]],
  upperArmL: w(0, 0.7, -0.7), forearmL: w(0.2, 0.95, -0.2), upperArmR: w(-0.1, 0.7, 0.7), forearmR: w(0.1, 0.95, 0.2),
  thighL: w(0.42, -0.9, -0.12), shinL: w(0.18, -0.98, 0), footL: w(0.98, -0.2, 0), thighR: w(0.36, -0.92, 0.16), shinR: w(0.12, -0.99, 0), footR: w(0.98, -0.2, 0.1),
});
const CRATER_STOMP: MoveClip = {
  startup: [
    airStart,
    {
      at: 0.65, root: R(0.02, -0.1, 80), pose: P({
        spine: [['x', 32]], chest: [['x', 22]], head: [['x', 6]], upperArmL: w(0.3, -0.6, -0.75), forearmL: w(0.8, -0.3, -0.4), upperArmR: w(0.2, -0.6, 0.8), forearmR: w(0.8, -0.3, 0.4),
        thighL: w(0.86, 0.48, -0.15), shinL: w(-0.15, -0.98, 0), footL: w(0.95, 0, 0), thighR: w(0.86, 0.45, 0.2), shinR: w(-0.2, -0.98, 0), footR: w(0.95, 0, 0.1),
      }),
    },
  ],
  active: [
    { at: 0, e: 'in', root: R(0.18, -0.1, 84), pose: CRATER_POSE },
    { at: 1, root: R(0.2, -0.02, 84), pose: { ...CRATER_POSE, spine: [['x', 4]], shinL: w(0.1, -0.99, 0), shinR: w(0.05, -1, 0) } },
  ],
  fall: [FALLING],
  recovery: LAND,
};

// --- command normals --------------------------------------------------------------------------------------------

/** The arm stays long, as a shovel. The fist starts at the floor behind the front foot. */
const CRUST_LIFTER: MoveClip = {
  startup: [
    stance(0),
    {
      at: 0.6, root: R(-0.02, 0, 48), pose: P({
        ...SQUAT, spine: [['x', 34], ['y', -10]], chest: [['x', 18], ['y', -20]], neck: [['x', -14]], head: [['x', -14], ['y', 36]],
        upperArmR: w(-0.3, -0.92, 0.25), forearmR: w(0.05, -1, 0.05), upperArmL: w(0.55, -0.4, -0.7), forearmL: w(0.85, -0.25, 0.1),
      }),
    },
  ],
  active: [
    {
      at: 0, e: 'in', root: R(0.12, 0, 72), pose: P({
        ...PLANTED, spine: [['x', 12], ['y', 10]], chest: [['x', 4], ['y', 24]], neck: [['x', -8]], head: [['x', -8], ['y', -16]],
        upperArmR: w(0.95, -0.2, 0.15), forearmR: w(0.92, 0.38, 0), upperArmL: w(-0.35, -0.7, -0.6), forearmL: w(0.1, -0.5, -0.85),
      }),
    },
    {
      at: 1, e: 'out', root: R(0.14, 0, 86), pose: P({
        spine: [['x', -8], ['y', 12]], chest: [['x', -10], ['y', 26]], neck: [['x', -4]], head: [['x', -12], ['y', -30]],
        upperArmR: w(0.35, 0.93, 0.1), forearmR: w(0.12, 0.99, 0), upperArmL: w(-0.6, -0.6, -0.55), forearmL: w(-0.35, -0.75, -0.55),
        thighL: w(0.3, -0.95, -0.08), shinL: w(-0.1, -0.99, 0), footL: w(1, -0.28, 0), thighR: w(-0.34, -0.93, 0.1), shinR: w(-0.36, -0.93, 0), footR: w(0.6, -0.75, 0.25),
      }),
    },
  ],
  recovery: [
    { at: 0.28, root: R(0.12, 0, 84), pose: P({ ...PLANTED, spine: [['x', -4], ['y', 10]], chest: [['x', -6], ['y', 22]], head: [['x', -8], ['y', -24]], upperArmR: w(0.2, 0.9, 0.35), forearmR: w(-0.1, 0.98, 0.1), upperArmL: w(-0.5, -0.7, -0.5), forearmL: w(0, -0.8, -0.6) }) },
    { at: 0.65, root: R(0.04, 0, 64), pose: P({ ...PLANTED, spine: [['x', 18]], chest: [['x', 10]], upperArmR: d(-0.55, -0.6, 0.55), forearmR: d(0, 0.1, 1), upperArmL: d(0.5, -0.8, 0.2), forearmL: d(0.2, 0, 1) }) },
    stance(1),
  ],
};

/** The rear foot comes to the front and stamps. Both arms push down with it. */
const TREMOR_POSE = P({
  spine: [['x', 26]], chest: [['x', 14]], neck: [['x', -8]], head: [['x', -6], ['y', -4]],
  upperArmL: w(0.1, -0.62, -0.78), forearmL: w(0.35, -0.75, -0.55), upperArmR: w(-0.05, -0.62, 0.78), forearmR: w(0.3, -0.75, 0.58),
  thighR: w(0.86, -0.5, 0.12), shinR: w(0.05, -1, 0), footR: w(1, -0.28, 0.05), thighL: w(-0.35, -0.9, -0.25), shinL: w(-0.88, -0.48, 0), footL: w(0.8, -0.6, 0),
});
const TREMOR_STOMP: MoveClip = {
  startup: [
    stance(0),
    {
      at: 0.65, root: R(0.06, 0, 80), pose: P({
        hips: [['x', -12]], spine: [['x', -4]], chest: [['x', 4]], head: [['x', 10]], upperArmL: w(0.15, 0.45, -0.9), forearmL: w(0.3, 0.95, -0.1), upperArmR: w(-0.1, 0.45, 0.9), forearmR: w(0.1, 0.98, 0.1),
        thighR: w(0.72, 0.62, 0.3), shinR: w(0.05, -1, 0), footR: w(0.98, 0.15, 0), thighL: w(0.05, -1, 0), shinL: w(-0.08, -1, 0), footL: w(0.95, -0.28, 0.2),
      }),
    },
  ],
  active: [
    { at: 0, e: 'in', root: R(0.22, 0, 86), pose: TREMOR_POSE },
    { at: 1, e: 'out', root: R(0.24, 0, 86), pose: { ...TREMOR_POSE, spine: [['x', 34]], chest: [['x', 18]], neck: [['x', -14]], thighR: w(0.92, -0.36, 0.14), shinR: w(-0.05, -1, 0), shinL: w(-0.95, -0.3, 0) } },
  ],
  recovery: [
    { at: 0.35, root: R(0.22, 0, 84), pose: { ...TREMOR_POSE, spine: [['x', 30]], forearmL: w(0.6, -0.6, -0.4), forearmR: w(0.6, -0.6, 0.4) } },
    { at: 0.7, root: R(0.08, 0, 68), pose: P({ ...PLANTED, ...ARMS_LOW, spine: [['x', 18]], chest: [['x', 8]] }) },
    stance(1),
  ],
};

// --- specials ---------------------------------------------------------------------------------------------------

/** The head is down. The forearms close in front of the chest, and the shoulders go first. */
const RUN_BODY: Partial<Pose> = {
  hips: [['x', 26]], spine: [['x', 22]], chest: [['x', 12]], neck: [['x', 14]], head: [['x', 12]],
  upperArmL: w(0.62, -0.55, -0.55), forearmL: w(0.75, 0.3, 0.58), upperArmR: w(0.62, -0.55, 0.55), forearmR: w(0.75, 0.3, -0.58),
};
const RUBBLE_RUN: MoveClip = {
  startup: [
    stance(0),
    { at: 0.32, root: R(-0.1, 0, 72), pose: P({ ...SQUAT, spine: [['x', 28]], chest: [['x', 16]], head: [['x', -10], ['y', 8]], upperArmL: w(-0.5, -0.7, -0.5), forearmL: w(0.3, -0.85, -0.4), upperArmR: w(-0.55, -0.7, 0.45), forearmR: w(0.2, -0.85, 0.45) }) },
  ],
  active: [
    {
      at: 0, e: 'lin', root: R(0.06, 0, 86), pose: P({
        ...RUN_BODY, thighL: w(0.88, -0.48, -0.05), shinL: w(0, -1, 0), footL: w(1, -0.1, 0), thighR: w(-0.55, -0.83, 0.05), shinR: w(-0.9, -0.42, 0), footR: w(0.25, -0.97, 0),
      }),
    },
  ],
  // The other leg is in front halfway between two hits.
  between: [
    {
      at: 0.5, e: 'lin', root: R(0.06, 0, 86), pose: P({
        ...RUN_BODY, thighR: w(0.88, -0.48, 0.05), shinR: w(0, -1, 0), footR: w(1, -0.1, 0), thighL: w(-0.55, -0.83, -0.05), shinL: w(-0.9, -0.42, 0), footL: w(0.25, -0.97, 0),
      }),
    },
  ],
  // The last hit: the arms open, and the chest goes through the target.
  last: [
    {
      at: 0, e: 'out', root: R(0.16, 0, 84), pose: P({
        ...PLANTED, hips: [['x', 14]], spine: [['x', 20]], chest: [['x', 6]], neck: [['x', -4]], head: [['x', -4], ['y', 4]],
        upperArmL: w(0.72, 0, -0.7), forearmL: w(0.85, 0.35, -0.4), upperArmR: w(0.66, 0, 0.75), forearmR: w(0.82, 0.35, 0.45),
      }),
    },
  ],
  recovery: [
    { at: 0.35, root: R(0.14, 0, 76), pose: P({ ...SQUAT, ...ARMS_LOW, hips: [['x', -8]], spine: [['x', 18]], chest: [['x', 10]], head: [['y', 8]] }) },
    { at: 0.7, root: R(0.05, 0, 64), pose: P({ ...PLANTED, ...ARMS_LOW, spine: [['x', 16]] }) },
    stance(1),
  ],
};

/** The arms go up slowly as one pillar. Then the pillar falls. */
const STANDING_STONE: MoveClip = {
  startup: [
    stance(0),
    { at: 0.3, root: R(-0.04, 0, 74), pose: P({ ...SQUAT, spine: [['x', 24]], chest: [['x', 14]], head: [['x', -8], ['y', 6]], upperArmL: w(0.6, -0.75, -0.25), forearmL: w(0.75, -0.4, 0.5), upperArmR: w(0.6, -0.75, 0.25), forearmR: w(0.75, -0.4, -0.5) }) },
    {
      at: 0.82, root: R(-0.04, 0, 80), pose: P({
        spine: [['x', -12]], chest: [['x', -12]], neck: [['x', 4]], head: [['x', 8]], upperArmL: w(0.05, 0.98, -0.2), forearmL: w(-0.15, 0.95, 0.27), upperArmR: w(0.05, 0.98, 0.2), forearmR: w(-0.15, 0.95, -0.27),
        thighL: w(0.36, -0.93, -0.1), shinL: w(-0.06, -1, 0), footL: w(1, -0.28, 0), thighR: w(-0.3, -0.94, 0.15), shinR: w(-0.24, -0.97, 0), footR: w(0.85, -0.28, 0.45),
      }),
    },
  ],
  active: [
    {
      at: 0, e: 'in', root: R(0.16, 0, 84), pose: P({
        ...PLANTED, spine: [['x', 14]], chest: [['x', 10]], neck: [['x', -4]], head: [['x', -4]], upperArmL: w(0.94, 0.3, -0.12), forearmL: w(0.95, 0.12, 0.28), upperArmR: w(0.94, 0.3, 0.12), forearmR: w(0.95, 0.12, -0.28),
      }),
    },
    {
      at: 1, e: 'out', root: R(0.26, 0, 86), pose: P({
        ...SQUAT, spine: [['x', 32]], chest: [['x', 20]], neck: [['x', -16]], head: [['x', -12]], upperArmL: w(0.88, -0.45, -0.1), forearmL: w(0.86, -0.42, 0.28), upperArmR: w(0.88, -0.45, 0.1), forearmR: w(0.86, -0.42, -0.28),
      }),
    },
  ],
  recovery: [
    { at: 0.35, root: R(0.24, 0, 84), pose: P({ ...SQUAT, spine: [['x', 36]], chest: [['x', 20]], neck: [['x', -12]], head: [['x', -8]], upperArmL: w(0.65, -0.75, -0.12), forearmL: w(0.65, -0.7, 0.25), upperArmR: w(0.65, -0.75, 0.12), forearmR: w(0.65, -0.7, -0.25) }) },
    { at: 0.72, root: R(0.08, 0, 66), pose: P({ ...PLANTED, ...ARMS_LOW, spine: [['x', 20]], chest: [['x', 10]] }) },
    stance(1),
  ],
};

/** The front foot stamps, and the near paw sweeps low behind the crack. */
const CREEPING_FAULT: MoveClip = {
  startup: [
    stance(0),
    {
      at: 0.7, root: R(-0.12, 0, 46), pose: P({
        spine: [['x', 6], ['y', -10]], chest: [['x', 4], ['y', -20]], head: [['x', 8], ['y', 48]], ...LEAD_ARM_CLOSE, upperArmR: w(-0.75, 0.1, 0.65), forearmR: w(-0.5, 0.8, 0.3),
        thighL: w(0.78, 0.5, -0.1), shinL: w(0.12, -0.99, 0), footL: w(0.95, 0.25, 0), thighR: w(0.2, -0.97, 0.12), shinR: w(-0.42, -0.9, 0), footR: w(0.7, -0.28, 0.65),
      }),
    },
  ],
  active: [
    {
      at: 0, e: 'in', root: R(0.12, 0, 74), pose: P({
        ...SQUAT, thighL: w(0.86, -0.5, -0.12), shinL: w(0.15, -0.99, 0), spine: [['x', 26], ['y', 8]], chest: [['x', 14], ['y', 20]], neck: [['x', -14]], head: [['x', -10], ['y', -14]],
        upperArmR: w(0.35, -0.85, 0.4), forearmR: w(0.7, -0.7, 0.1), upperArmL: w(-0.5, -0.35, -0.8), forearmL: w(-0.7, 0.1, -0.7),
      }),
    },
  ],
  recovery: [
    {
      at: 0.3, e: 'out', root: R(0.18, 0, 80), pose: P({
        ...SQUAT, thighL: w(0.86, -0.5, -0.12), shinL: w(0.1, -0.99, 0), spine: [['x', 24], ['y', 12]], chest: [['x', 12], ['y', 26]], neck: [['x', -14]], head: [['x', -10], ['y', -22]],
        upperArmR: w(0.85, -0.5, 0.15), forearmR: w(0.95, -0.2, 0), handR: w(0.9, 0.4, 0), upperArmL: w(-0.6, -0.4, -0.7), forearmL: w(-0.75, 0, -0.65),
      }),
    },
    { at: 0.68, root: R(0.06, 0, 64), pose: P({ ...PLANTED, ...ARMS_LOW, spine: [['x', 18]], chest: [['x', 8]] }) },
    stance(1),
  ],
};

/** The body rolls forward in a ball while it goes up. It opens at the apex and falls flat, chest first. */
const BALL: Partial<Pose> = {
  spine: [['x', 34]], chest: [['x', 26]], neck: [['x', 20]], head: [['x', 16]],
  upperArmL: d(0.35, -0.55, 0.8), forearmL: d(-0.2, -0.7, 0.65), upperArmR: d(-0.35, -0.55, 0.8), forearmR: d(0.2, -0.7, 0.65),
  thighL: d(0.2, 0.25, 0.95), shinL: d(0, -0.85, -0.5), footL: d(0, -0.6, 0.8), thighR: d(-0.2, 0.2, 0.95), shinR: d(0, -0.85, -0.5), footR: d(0, -0.6, 0.8),
};
const SPRAWL = P({
  hips: [['x', 82]], spine: [['x', -4]], chest: [['x', -8]], neck: [['x', -24]], head: [['x', -30]],
  upperArmL: d(0.85, 0.35, 0.3), forearmL: d(0.45, 0.8, 0.35), upperArmR: d(-0.85, 0.35, 0.3), forearmR: d(-0.45, 0.8, 0.35),
  thighL: d(0.4, -0.9, 0.12), shinL: d(0.2, -0.75, -0.65), footL: d(0.1, -0.6, -0.8), thighR: d(-0.4, -0.9, 0.12), shinR: d(-0.2, -0.75, -0.65), footR: d(-0.1, -0.6, -0.8),
});
const TUMBLING_CRAG: MoveClip = {
  startup: [
    stance(0),
    // The feet leave the floor at about a third of the startup.
    { at: 0.24, root: R(-0.02, -0.34, 74), pose: P({ ...SQUAT, spine: [['x', 36]], chest: [['x', 18]], head: [['x', -14]], upperArmL: w(-0.7, -0.55, -0.45), forearmL: w(-0.8, -0.5, -0.2), upperArmR: w(-0.75, -0.55, 0.4), forearmR: w(-0.8, -0.5, 0.2) }) },
    {
      at: 0.42, e: 'out', root: R(0.04, -0.02, 84), pose: P({
        hips: [['x', 20]], spine: [['x', 4]], chest: [['x', 0]], head: [['x', -10]], upperArmL: w(0.6, 0.75, -0.3), forearmL: w(0.65, 0.75, 0), upperArmR: w(0.55, 0.75, 0.35), forearmR: w(0.65, 0.75, 0),
        thighL: w(-0.1, -0.99, -0.08), shinL: w(-0.35, -0.93, 0), footL: w(-0.1, -1, 0), thighR: w(-0.35, -0.93, 0.1), shinR: w(-0.5, -0.86, 0), footR: w(-0.2, -0.98, 0),
      }),
    },
    { at: 0.62, e: 'lin', root: R(0.06, -0.24, 90), pose: P({ ...BALL, hips: [['x', 150]] }) },
    { at: 0.8, e: 'lin', root: R(0.06, -0.3, 90), pose: P({ ...BALL, hips: [['x', 290]] }) },
  ],
  active: [
    { at: 0, e: 'out', root: R(-0.06, -0.6, 90), pose: SPRAWL },
    { at: 1, root: R(-0.06, -0.7, 90), pose: { ...SPRAWL, hips: [['x', 90]] } },
  ],
  recovery: [
    // The paws push the body up from the floor.
    {
      at: 0.4, root: R(0.02, 0, 80), pose: P({
        ...SQUAT, hips: [['x', 30]], spine: [['x', 32]], chest: [['x', 16]], neck: [['x', -18]], head: [['x', -18]],
        upperArmL: w(0.35, -0.9, -0.25), forearmL: w(0.15, -0.98, 0), upperArmR: w(0.3, -0.9, 0.3), forearmR: w(0.1, -0.99, 0),
      }),
    },
    stance(1),
  ],
};

// --- throw and hypers -------------------------------------------------------------------------------------------

/** The near paw takes the target and lifts it alone. The far paw comes for the throw. */
const QUARRY_TOSS: MoveClip = {
  startup: [
    stance(0),
    { at: 0.5, root: R(-0.02, 0, 48), pose: P({ ...PLANTED, ...LEAD_ARM_CLOSE, spine: [['x', 10]], chest: [['x', 6], ['y', -18]], head: [['y', 40]], upperArmR: w(-0.1, -0.25, 0.95), forearmR: w(0.85, 0.2, 0.5) }) },
  ],
  active: [
    { at: 0, e: 'out', root: R(0.06, 0, 72), pose: P({ ...PLANTED, ...LEAD_ARM_CLOSE, spine: [['x', 14]], chest: [['x', 8], ['y', 16]], head: [['x', 6], ['y', -10]], upperArmR: w(0.45, -0.75, 0.48), forearmR: w(0.85, 0.4, -0.34) }) },
  ],
  // The hold takes 24 ticks of the recovery: pull, lift, then the toss.
  recovery: [
    { at: 0.25, root: R(-0.02, 0, 64), pose: P({ ...SQUAT, spine: [['x', 16]], chest: [['x', 8], ['y', 18]], head: [['y', -8]], upperArmR: w(0.8, -0.6, 0.2), forearmR: w(0.85, 0.5, -0.1), upperArmL: d(0.6, -0.75, -0.2), forearmL: d(0.4, -0.3, 0.8) }) },
    {
      at: 0.6, root: R(0, 0, 66), pose: P({
        ...PLANTED, spine: [['x', -8]], chest: [['x', -8], ['y', 20]], neck: [['x', 4]], head: [['x', 4], ['y', -12]], upperArmR: w(0.72, 0.65, 0.2), forearmR: w(0.62, 0.78, -0.05), upperArmL: w(-0.3, -0.75, -0.6), forearmL: w(0.35, -0.45, -0.8),
      }),
    },
    // The arms are long only at the end of the hold, when the core lets the target fly.
    {
      at: 0.86, e: 'in', root: R(0.2, 0, 82), pose: P({
        ...PLANTED, spine: [['x', 24]], chest: [['x', 14], ['y', 6]], head: [['y', -4]], upperArmR: w(0.95, 0.12, 0.2), forearmR: w(0.98, 0.15, 0), upperArmL: w(0.95, 0.12, -0.2), forearmL: w(0.98, 0.15, 0),
      }),
    },
    stance(1),
  ],
};

/** The deepest squat: the fists must reach the floor. */
const LOW_SQUAT: Partial<Pose> = { ...SQUAT, thighL: w(0.88, -0.24, -0.4), shinL: w(-0.12, -0.99, 0), thighR: w(-0.4, -0.28, 0.87), shinR: w(-0.12, -0.99, 0) };
/** Both fists are on the floor, and the head is low between the shoulders. */
const BREAKER_DOWN = P({
  ...LOW_SQUAT, hips: [['x', 38]], spine: [['x', 36]], chest: [['x', 18]], neck: [['x', -28]], head: [['x', -28]],
  upperArmL: w(0.42, -0.9, -0.18), forearmL: w(0.22, -0.97, 0.1), upperArmR: w(0.42, -0.9, 0.18), forearmR: w(0.22, -0.97, -0.1),
});
const BEDROCK_BREAKER: MoveClip = {
  // The first key holds in the freeze: a low, wide body with the fists together.
  startup: [
    {
      at: 0, root: R(-0.04, 0, 66), pose: P({
        ...SQUAT, spine: [['x', 14]], chest: [['x', 8]], neck: [['x', 6]], head: [['x', 8], ['y', 8]], upperArmL: w(0.35, -0.5, -0.8), forearmL: w(0.55, 0.3, 0.78), upperArmR: w(0.15, -0.5, 0.85), forearmR: w(0.6, 0.3, -0.75),
      }),
    },
    {
      at: 0.6, root: R(0, 0.04, 82), pose: P({
        spine: [['x', -16]], chest: [['x', -14]], neck: [['x', 6]], head: [['x', 12]], upperArmL: w(-0.05, 0.95, -0.35), forearmL: w(-0.35, 0.9, 0.1), upperArmR: w(-0.05, 0.95, 0.35), forearmR: w(-0.35, 0.9, -0.1),
        thighL: w(0.4, -0.9, -0.15), shinL: w(-0.1, -0.99, 0), footL: w(1, -0.28, 0), thighR: w(-0.3, -0.92, 0.25), shinR: w(-0.2, -0.98, 0), footR: w(0.8, -0.28, 0.5),
      }),
    },
  ],
  active: [
    { at: 0, e: 'in', root: R(0.08, 0, 84), pose: BREAKER_DOWN },
    { at: 1, root: R(0.08, 0, 84), pose: BREAKER_DOWN },
  ],
  // The fists go up to the head and not over it, because the next blow comes soon.
  between: [
    {
      at: 0.5, root: R(0.04, 0, 82), pose: P({
        ...SQUAT, spine: [['x', 4]], chest: [['x', 0]], neck: [['x', 0]], head: [['x', 4]], upperArmL: w(0.5, 0.8, -0.35), forearmL: w(0.1, 0.98, 0.1), upperArmR: w(0.5, 0.8, 0.35), forearmR: w(0.1, 0.98, -0.1),
      }),
    },
  ],
  last: [
    {
      at: 0, e: 'in', root: R(0.2, 0, 86), pose: {
        ...BREAKER_DOWN, hips: [['x', 48]], spine: [['x', 38]], chest: [['x', 20]], neck: [['x', -32]], head: [['x', -34]],
        upperArmL: w(0.55, -0.78, -0.35), forearmL: w(0.35, -0.9, -0.25), upperArmR: w(0.55, -0.78, 0.35), forearmR: w(0.35, -0.9, 0.25),
      },
    },
  ],
  recovery: [
    { at: 0.4, root: R(0.14, 0, 82), pose: P({ ...LOW_SQUAT, hips: [['x', 34]], spine: [['x', 36]], chest: [['x', 20]], neck: [['x', -6]], head: [['x', -4]], upperArmL: w(0.45, -0.85, -0.25), forearmL: w(0.35, -0.93, 0), upperArmR: w(0.4, -0.85, 0.35), forearmR: w(0.3, -0.95, 0) }) },
    { at: 0.72, root: R(0.05, 0, 66), pose: P({ ...PLANTED, ...ARMS_LOW, spine: [['x', 22]], chest: [['x', 12]] }) },
    stance(1),
  ],
};

// The next three clips are first clips. A later task makes the real ones.
/** The knees are deep, and the arms push back. */
const VENT_BODY: Partial<Pose> = {
  ...SQUAT, upperArmL: w(-0.45, -0.55, -0.7), forearmL: w(-0.3, -0.85, -0.4), upperArmR: w(-0.5, -0.5, 0.7), forearmR: w(-0.35, -0.85, 0.4),
};
/** The body leans back and fills its chest. Then it leans forward and breathes ash and sparks. */
const CALDERA_VENT: MoveClip = {
  startup: [
    {
      at: 0, root: R(-0.06, 0, 66), pose: P({
        ...PLANTED, spine: [['x', -4]], chest: [['x', -6]], neck: [['x', 10]], head: [['x', 14], ['y', 8]],
        upperArmL: d(0.6, -0.75, -0.2), forearmL: d(0.35, -0.7, 0.6), upperArmR: d(-0.6, -0.75, -0.2), forearmR: d(-0.35, -0.7, 0.6),
      }),
    },
    {
      at: 0.7, root: R(-0.14, 0, 74), pose: P({
        ...PLANTED, spine: [['x', -16]], chest: [['x', -20]], neck: [['x', -8]], head: [['x', -14]],
        upperArmL: w(-0.6, -0.3, -0.75), forearmL: w(-0.2, -0.7, -0.7), upperArmR: w(-0.65, -0.3, 0.7), forearmR: w(-0.25, -0.7, 0.65),
      }),
    },
  ],
  active: [
    { at: 0, e: 'in', root: R(0.08, 0, 86), pose: P({ ...VENT_BODY, spine: [['x', 26]], chest: [['x', 20]], neck: [['x', -10]], head: [['x', -22]] }) },
    { at: 0.5, root: R(0.12, 0, 88), pose: P({ ...VENT_BODY, spine: [['x', 29]], chest: [['x', 22]], neck: [['x', -13]], head: [['x', -25]] }) },
    { at: 1, root: R(0.08, 0, 86), pose: P({ ...VENT_BODY, spine: [['x', 32]], chest: [['x', 24]], neck: [['x', -14]], head: [['x', -26]] }) },
  ],
  recovery: [
    { at: 0.35, root: R(0.06, 0, 80), pose: P({ ...SQUAT, ...ARMS_LOW, spine: [['x', 34]], chest: [['x', 20]], neck: [['x', 4]], head: [['x', 6]] }) },
    { at: 0.72, root: R(0.02, 0, 66), pose: P({ ...PLANTED, ...ARMS_LOW, spine: [['x', 14]], chest: [['x', 8]] }) },
    stance(1),
  ],
};

/** Both fists are together over the head, and the legs hang under the body. */
const SUMMIT_HIGH = P({
  hips: [['x', -8]], spine: [['x', -14]], chest: [['x', -14]], neck: [['x', 10]], head: [['x', 16]],
  upperArmL: w(-0.1, 0.94, -0.35), forearmL: w(-0.35, 0.9, 0.15), upperArmR: w(-0.1, 0.94, 0.35), forearmR: w(-0.35, 0.9, -0.15),
  thighL: w(0.4, -0.9, -0.2), shinL: w(-0.6, -0.8, 0), footL: w(0.1, -1, 0), thighR: w(0.05, -0.98, 0.2), shinR: w(-0.75, -0.65, 0), footR: w(-0.2, -0.98, 0),
});
/** The moment of the landing: the knees are deep, and the fists start to come down. */
const SUMMIT_LAND: Pose = { ...SUMMIT_HIGH, ...LOW_SQUAT, hips: [['x', 0]], spine: [['x', 10]], chest: [['x', 6]] };
/** The deep bend, and the leap with one knee and both arms up. */
const SUMMIT_COLLAPSE: MoveClip = {
  startup: [
    {
      at: 0, root: R(-0.04, 0, 72), pose: P({
        ...LOW_SQUAT, spine: [['x', 34]], chest: [['x', 18]], neck: [['x', -18]], head: [['x', -20]],
        upperArmL: w(-0.65, -0.55, -0.55), forearmL: w(-0.75, -0.6, -0.2), upperArmR: w(-0.7, -0.55, 0.5), forearmR: w(-0.75, -0.6, 0.2),
      }),
    },
  ],
  active: [
    {
      at: 0, e: 'out', root: R(0.04, -0.02, 80), pose: P({
        spine: [['x', -4]], chest: [['x', -8]], neck: [['x', -8]], head: [['x', -14]], upperArmL: w(0.5, 0.75, -0.45), forearmL: w(0.4, 0.92, 0), upperArmR: w(0.5, 0.75, 0.45), forearmR: w(0.4, 0.92, 0),
        thighL: w(0.9, 0.2, -0.15), shinL: w(-0.2, -0.98, 0), footL: w(0.7, -0.7, 0), thighR: w(-0.25, -0.96, 0.12), shinR: w(-0.4, -0.9, 0), footR: w(-0.1, -1, 0),
      }),
    },
    { at: 1, root: R(0, -0.04, 82), pose: SUMMIT_HIGH },
  ],
  fall: [{ at: 1, root: R(0, -0.06, 84), pose: SUMMIT_HIGH }],
  recovery: [{ at: 1, e: 'in', root: R(0.04, 0, 84), pose: SUMMIT_LAND }],
};
/** Both fists hit the floor. The body stays low while the ring goes out. */
const SUMMIT_COLLAPSE_LANDING: MoveClip = {
  startup: [{ at: 0, root: R(0.04, 0, 84), pose: SUMMIT_LAND }],
  active: [
    { at: 0, e: 'in', root: R(0.08, 0, 84), pose: BREAKER_DOWN },
    { at: 1, root: R(0.08, 0, 84), pose: { ...BREAKER_DOWN, spine: [['x', 40]] } },
  ],
  last: [{ at: 0, root: R(0.08, 0, 84), pose: { ...BREAKER_DOWN, spine: [['x', 40]], chest: [['x', 22]] } }],
  recovery: [
    { at: 0.45, root: R(0.08, 0, 82), pose: BREAKER_DOWN },
    { at: 0.76, root: R(0.04, 0, 68), pose: P({ ...PLANTED, ...ARMS_LOW, spine: [['x', 22]], chest: [['x', 12]] }) },
    stance(1),
  ],
};

/** By move id. */
export const BRUISER_MOVE_CLIPS: MoveClips = {
  'stone-knuckle': STONE_KNUCKLE,
  'pebble-kick': PEBBLE_KICK,
  'shale-palm': SHALE_PALM,
  'ridge-kick': RIDGE_KICK,
  'boulder-swing': BOULDER_SWING,
  'landslip-kick': LANDSLIP_KICK,
  'air-knuckle': AIR_KNUCKLE,
  'scree-knee': SCREE_KNEE,
  'shale-chop': SHALE_CHOP,
  'ridge-stamp': RIDGE_STAMP,
  'boulder-drop': BOULDER_DROP,
  'crater-stomp': CRATER_STOMP,
  'crust-lifter': CRUST_LIFTER,
  'tremor-stomp': TREMOR_STOMP,
  'rubble-run-l': RUBBLE_RUN,
  'rubble-run-m': RUBBLE_RUN,
  'rubble-run-h': RUBBLE_RUN,
  'standing-stone-l': STANDING_STONE,
  'standing-stone-m': STANDING_STONE,
  'standing-stone-h': STANDING_STONE,
  'creeping-fault-l': CREEPING_FAULT,
  'creeping-fault-m': CREEPING_FAULT,
  'creeping-fault-h': CREEPING_FAULT,
  'tumbling-crag-l': TUMBLING_CRAG,
  'tumbling-crag-m': TUMBLING_CRAG,
  'tumbling-crag-h': TUMBLING_CRAG,
  'quarry-toss': QUARRY_TOSS,
  'bedrock-breaker': BEDROCK_BREAKER,
  'caldera-vent': CALDERA_VENT,
  'summit-collapse': SUMMIT_COLLAPSE,
  'summit-collapse-2': SUMMIT_COLLAPSE_LANDING,
};
