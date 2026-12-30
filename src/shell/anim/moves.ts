// The clip of each move of the brawler. Pure data. Task 0202 wrote these poses for this game.
// The light, the medium and the heavy form of a special share one clip. Their frame data makes them different.

import type { Pose } from '../rig/sampler.ts';
import type { FreeKey, MoveClip, PartKey } from './clip.ts';
import { d, P, R, w } from './pose.ts';

/** The stance at the start (`at: 0`) or at the end (`at: 1`) of a move. */
const stance = (at: number): PartKey => ({ at, root: R(), pose: P() });

/** Both knees bend, and the front foot carries the weight. */
const LUNGE: Partial<Pose> = {
  thighL: w(0.72, -0.68, -0.05), shinL: w(-0.12, -0.99, 0), footL: w(1, -0.28, 0),
  thighR: w(-0.5, -0.86, 0.08), shinR: w(-0.68, -0.73, 0), footR: w(0.75, -0.6, 0.3),
};
/** The weight is on the back foot. */
const COILED: Partial<Pose> = {
  thighL: w(0.55, -0.83, -0.05), shinL: w(0.08, -1, 0), footL: w(1, -0.28, 0),
  thighR: w(-0.05, -0.99, 0.12), shinR: w(-0.62, -0.78, 0), footR: w(0.6, -0.35, 0.7),
};
const REAR_ARM_GUARDS: Partial<Pose> = { upperArmR: d(-0.25, -0.85, 0.35), forearmR: d(0.35, 0.8, 0.5) };
const LEAD_ARM_GUARDS: Partial<Pose> = { upperArmL: d(0.2, -0.85, 0.35), forearmL: d(-0.2, 0.85, 0.5) };

// --- ground normals ---------------------------------------------------------------------------------------------

const JAB: MoveClip = {
  startup: [
    stance(0),
    { at: 0.5, root: R(-0.01, 0, 50), pose: P({ ...REAR_ARM_GUARDS, chest: [['x', 6], ['y', 12]], upperArmL: d(0.4, -0.8, 0.1), forearmL: d(0.1, 0.45, 0.9) }) },
  ],
  active: [
    { at: 0, root: R(0.05, 0, 60), pose: P({ ...REAR_ARM_GUARDS, chest: [['x', 5], ['y', -26]], head: [['y', 48]], upperArmL: w(1, 0.12, -0.05), forearmL: w(1, 0.1, 0.05) }) },
    { at: 1, root: R(0.07, 0, 60), pose: P({ ...REAR_ARM_GUARDS, chest: [['x', 6], ['y', -28]], head: [['y', 50]], upperArmL: w(1, 0.1, -0.05), forearmL: w(1, 0.08, 0.05) }) },
  ],
  recovery: [
    { at: 0.45, root: R(0.03, 0, 57), pose: P({ upperArmL: d(0.25, -0.7, 0.65), forearmL: d(0.1, 0.35, 0.95) }) },
    stance(1),
  ],
};

const SHIN_KICK: MoveClip = {
  startup: [
    stance(0),
    {
      at: 0.6, root: R(-0.05, 0, 62), pose: P({
        spine: [['x', -4]], thighL: w(0.7, -0.7, -0.05), shinL: w(-0.35, -0.93, 0), footL: w(0.8, -0.6, 0),
        thighR: w(-0.2, -0.97, 0.05), shinR: w(-0.38, -0.92, 0), footR: w(0.7, -0.28, 0.6),
      }),
    },
  ],
  active: [
    {
      at: 0, root: R(-0.02, 0, 68), pose: P({
        spine: [['x', -8]], chest: [['x', 4], ['y', 14]], head: [['x', 10], ['y', 8]],
        upperArmL: d(0.45, -0.85, 0.1), forearmL: d(0.45, 0.3, 0.8), ...REAR_ARM_GUARDS,
        thighL: w(0.76, -0.68, 0), shinL: w(0.85, -0.58, 0), footL: w(0.75, 0.65, 0), thighR: w(-0.18, -0.98, 0.05), shinR: w(-0.34, -0.94, 0), footR: w(0.7, -0.28, 0.6),
      }),
    },
    {
      at: 1, root: R(0, 0, 70), pose: P({
        spine: [['x', -9]], chest: [['x', 4], ['y', 14]], head: [['x', 10], ['y', 8]],
        upperArmL: d(0.45, -0.85, 0.1), forearmL: d(0.45, 0.3, 0.8), ...REAR_ARM_GUARDS,
        thighL: w(0.78, -0.66, 0), shinL: w(0.87, -0.55, 0), footL: w(0.75, 0.65, 0), thighR: w(-0.2, -0.98, 0.05), shinR: w(-0.36, -0.93, 0), footR: w(0.7, -0.28, 0.6),
      }),
    },
  ],
  recovery: [
    {
      at: 0.4, root: R(-0.02, 0, 62), pose: P({
        thighL: w(0.65, -0.75, -0.05), shinL: w(-0.1, -1, 0), footL: w(0.95, -0.3, 0), thighR: w(-0.2, -0.97, 0.05), shinR: w(-0.38, -0.92, 0), footR: w(0.7, -0.28, 0.6),
      }),
    },
    stance(1),
  ],
};

const CROSS: MoveClip = {
  startup: [
    stance(0),
    {
      at: 0.55, root: R(-0.04, 0, 46), pose: P({
        ...LEAD_ARM_GUARDS, ...COILED, chest: [['x', 6], ['y', -22]], head: [['y', 48]], upperArmR: d(-0.6, -0.7, -0.35), forearmR: d(0.05, 0.6, 0.8),
      }),
    },
  ],
  active: [
    {
      at: 0, root: R(0.12, 0, 70), pose: P({
        ...LEAD_ARM_GUARDS, ...LUNGE, spine: [['x', 10], ['y', 12]], chest: [['x', 6], ['y', 32]], head: [['y', -22]], upperArmR: w(1, 0.28, 0.12), forearmR: w(1, 0.2, -0.03),
      }),
    },
    {
      at: 1, root: R(0.15, 0, 72), pose: P({
        ...LEAD_ARM_GUARDS, ...LUNGE, spine: [['x', 11], ['y', 14]], chest: [['x', 6], ['y', 34]], head: [['y', -26]], upperArmR: w(1, 0.26, 0.1), forearmR: w(1, 0.18, -0.03),
      }),
    },
  ],
  recovery: [
    { at: 0.25, root: R(0.13, 0, 68), pose: P({ ...LEAD_ARM_GUARDS, ...LUNGE, spine: [['x', 11], ['y', 8]], chest: [['x', 6], ['y', 24]], head: [['y', -10]], upperArmR: w(0.85, -0.4, 0.2), forearmR: w(0.9, 0.3, -0.1) }) },
    { at: 0.6, root: R(0.05), pose: P({ ...LEAD_ARM_GUARDS, chest: [['x', 8], ['y', 8]] }) },
    stance(1),
  ],
};

/** The left side turns to the target, and the body leans away from it. */
const SIDE_KICK_BODY: Partial<Pose> = {
  hips: [['z', 14]], spine: [['z', 20]], chest: [['x', 4], ['z', 14]], neck: [['z', -10]], head: [['y', 72], ['z', -6]],
  upperArmL: d(0.75, -0.5, 0.35), forearmL: d(0.35, 0.6, 0.7), upperArmR: d(-0.45, -0.75, 0.4), forearmR: d(0.4, 0.55, 0.7),
  thighR: w(-0.1, -0.99, 0.08), shinR: w(-0.12, -0.99, -0.06), footR: w(-0.1, -0.28, 1),
};
const SIDE_KICK: MoveClip = {
  startup: [
    stance(0),
    {
      at: 0.6, root: R(0.04, 0, 20), pose: P({
        ...SIDE_KICK_BODY, spine: [['z', 8]], chest: [['x', 8], ['z', 4]], thighL: w(0.72, 0.3, 0.6), shinL: w(-0.35, -0.75, 0.3), footL: w(0.55, -0.4, 0.7),
      }),
    },
  ],
  active: [
    { at: 0, e: 'out', root: R(0.14, 0, 0), pose: P({ ...SIDE_KICK_BODY, thighL: w(0.98, 0.12, 0.05), shinL: w(1, 0.14, 0), footL: w(0.35, 0.25, 0.9) }) },
    { at: 1, root: R(0.17, 0, -3), pose: P({ ...SIDE_KICK_BODY, thighL: w(0.99, 0.13, 0.04), shinL: w(1, 0.15, 0), footL: w(0.35, 0.25, 0.9) }) },
  ],
  recovery: [
    { at: 0.3, root: R(0.12, 0, 15), pose: P({ ...SIDE_KICK_BODY, spine: [['z', 10]], thighL: w(0.8, 0.1, 0.5), shinL: w(-0.2, -0.9, 0.2), footL: w(0.7, -0.5, 0.5) }) },
    { at: 0.65, root: R(0.08, 0, 42), pose: P({ ...COILED, spine: [['x', 10]] }) },
    stance(1),
  ],
};

const HOOK: MoveClip = {
  startup: [
    stance(0),
    {
      at: 0.65, root: R(-0.06, 0, 30), pose: P({
        ...LEAD_ARM_GUARDS, ...COILED, spine: [['x', 8], ['y', -14]], chest: [['x', 8], ['y', -30]], head: [['y', 72]], upperArmR: w(-0.75, 0.3, 0.6), forearmR: w(-0.15, 0.85, 0.5),
      }),
    },
  ],
  active: [
    {
      at: 0, root: R(0.24, 0, 72), pose: P({
        ...LEAD_ARM_GUARDS, ...LUNGE, spine: [['x', 12], ['y', 14]], chest: [['x', 8], ['y', 26]], head: [['y', -18]], upperArmR: w(0.72, 0.65, 0.35), forearmR: w(0.9, -0.15, -0.3),
      }),
    },
    {
      at: 1, root: R(0.3, 0, 92), pose: P({
        ...LEAD_ARM_GUARDS, ...LUNGE, spine: [['x', 14], ['y', 18]], chest: [['x', 8], ['y', 34]], head: [['y', -45]], upperArmR: w(0.85, 0.5, 0), forearmR: w(0.75, -0.25, -0.6),
      }),
    },
  ],
  recovery: [
    { at: 0.2, root: R(0.3, 0, 98), pose: P({ ...LEAD_ARM_GUARDS, ...LUNGE, spine: [['x', 16], ['y', 18]], chest: [['x', 10], ['y', 38]], head: [['y', -50]], upperArmR: w(0.75, -0.3, -0.5), forearmR: w(0.1, 0, -1) }) },
    { at: 0.6, root: R(0.12, 0, 66), pose: P({ ...COILED, spine: [['x', 12]], upperArmR: d(0.1, -0.85, 0.5), forearmR: d(0.4, 0.4, 0.8) }) },
    stance(1),
  ],
};

/** The left leg stands. The body leans back from the leg that kicks. */
const ROUNDHOUSE_BODY: Partial<Pose> = {
  hips: [['x', -14]], spine: [['x', -10]], chest: [['x', 4], ['y', 10]], upperArmL: d(0.35, -0.6, 0.6), forearmL: d(-0.1, 0.75, 0.6),
  upperArmR: w(-0.75, -0.55, 0.45), forearmR: w(-0.8, -0.3, 0.4), thighL: w(0, -1, 0), shinL: w(-0.06, -1, 0),
};
const ROUNDHOUSE: MoveClip = {
  startup: [
    stance(0),
    { at: 0.35, root: R(0.02, 0, 40), pose: P({ ...LUNGE, spine: [['x', 12]], chest: [['x', 8], ['y', -20]], head: [['y', 50]] }) },
    {
      at: 0.75, root: R(0.18, 0, 78), pose: P({
        ...ROUNDHOUSE_BODY, head: [['y', 6]], footL: w(0.7, -0.28, 0.7), thighR: w(0.35, 0.05, 0.92), shinR: w(-0.6, -0.35, 0.6), footR: w(-0.3, -0.8, 0.5),
      }),
    },
  ],
  active: [
    {
      at: 0, root: R(0.24, 0, 112), pose: P({
        ...ROUNDHOUSE_BODY, head: [['y', -34]], footL: w(0.3, -0.28, 0.9), thighR: w(0.86, 0.54, 0.24), shinR: w(0.9, 0.56, 0.16), footR: w(0.95, 0.3, 0.05),
      }),
    },
    {
      at: 1, root: R(0.26, 0, 142), pose: P({
        ...ROUNDHOUSE_BODY, head: [['y', -62]], footL: w(-0.1, -0.28, 1), thighR: w(0.86, 0.52, -0.15), shinR: w(0.89, 0.54, -0.25), footR: w(0.9, 0.3, -0.35),
      }),
    },
  ],
  recovery: [
    {
      at: 0.25, root: R(0.24, 0, 160), pose: P({
        ...ROUNDHOUSE_BODY, head: [['y', -72]], footL: w(-0.1, -0.28, 1), thighR: w(0.6, -0.4, -0.7), shinR: w(0.1, -0.9, -0.5), footR: w(0.4, -0.6, -0.7),
      }),
    },
    { at: 0.6, root: R(0.12, 0, 100), pose: P({ ...COILED, head: [['y', -10]], spine: [['x', 12]] }) },
    stance(1),
  ],
};

// --- air normals ------------------------------------------------------------------------------------------------

/** The knees are up, so the body fits in the air box. */
const TUCKED: Partial<Pose> = {
  thighL: w(0.85, -0.5, -0.1), shinL: w(-0.5, -0.86, 0), footL: w(0.5, -0.85, 0), thighR: w(0.45, -0.88, 0.1), shinR: w(-0.85, -0.5, 0), footR: w(0, -1, 0),
};
const airStart: PartKey = { at: 0, root: R(0, -0.2, 62), pose: P({ ...TUCKED, spine: [['x', 12]] }) };
/** The legs reach for the floor. */
const FALLING: PartKey = {
  at: 1, root: R(0, -0.08, 60), pose: P({
    spine: [['x', 12]], upperArmL: w(0.6, -0.1, -0.7), forearmL: w(0.7, 0.65, -0.1), upperArmR: w(-0.2, -0.2, 0.9), forearmR: w(0.4, 0.5, 0.7),
    thighL: w(0.5, -0.86, 0), shinL: w(-0.15, -0.98, 0), footL: w(0.8, -0.6, 0), thighR: w(0.05, -1, 0.05), shinR: w(-0.5, -0.86, 0), footR: w(0.5, -0.85, 0.1),
  }),
};
const LANDED: Partial<Pose> = {
  spine: [['x', 20]], chest: [['x', 12]], neck: [['x', -8]], head: [['x', -4], ['y', 24]],
  upperArmL: w(0.5, -0.75, -0.4), forearmL: w(0.8, 0.1, 0), upperArmR: w(0.05, -0.85, 0.5), forearmR: w(0.65, -0.1, 0.6),
  thighL: w(0.82, -0.57, -0.05), shinL: w(-0.42, -0.9, 0), footL: w(1, -0.28, 0), thighR: w(0.2, -0.97, 0.12), shinR: w(-0.85, -0.52, 0), footR: w(0.65, -0.7, 0.3),
};
const LAND: MoveClip['recovery'] = [{ at: 0.3, e: 'out', root: R(), pose: P(LANDED) }, stance(1)];

const AIR_JAB: MoveClip = {
  startup: [airStart, { at: 0.5, root: R(-0.02, -0.3, 50), pose: P({ ...TUCKED, spine: [['x', 14]], chest: [['x', 8], ['y', 14]], upperArmL: d(0.5, -0.6, 0.1), forearmL: d(0.1, 0.4, 0.9) }) }],
  active: [
    { at: 0, root: R(0.05, -0.36, 66), pose: P({ ...TUCKED, ...REAR_ARM_GUARDS, spine: [['x', 18]], chest: [['x', 10], ['y', -26]], head: [['y', 42]], upperArmL: w(0.96, -0.2, -0.05), forearmL: w(0.95, -0.28, 0.05) }) },
    { at: 1, root: R(0.06, -0.36, 66), pose: P({ ...TUCKED, ...REAR_ARM_GUARDS, spine: [['x', 20]], chest: [['x', 10], ['y', -28]], head: [['y', 44]], upperArmL: w(0.95, -0.25, -0.05), forearmL: w(0.94, -0.33, 0.05) }) },
  ],
  fall: [FALLING],
  recovery: LAND,
};

const AIR_KNEE_POSE = P({
  spine: [['x', -4]], chest: [['x', 8], ['y', 10]], head: [['x', 8], ['y', 4]], upperArmL: w(0.4, -0.4, -0.8), forearmL: w(0.5, 0.75, -0.2), upperArmR: w(-0.75, -0.5, 0.4), forearmR: w(-0.2, -0.75, 0.6),
  thighR: w(0.95, 0.2, 0.05), shinR: w(-0.55, -0.83, 0), footR: w(-0.2, -0.97, 0), thighL: w(-0.35, -0.93, 0), shinL: w(-0.75, -0.65, 0), footL: w(-0.1, -1, 0),
});
const AIR_KNEE: MoveClip = {
  startup: [airStart, { at: 0.5, root: R(-0.04, -0.2, 58), pose: P({ ...TUCKED, spine: [['x', 16]], thighR: w(-0.3, -0.95, 0.1), shinR: w(-0.9, -0.4, 0) }) }],
  active: [
    { at: 0, root: R(0.2, -0.32, 84), pose: AIR_KNEE_POSE },
    { at: 1, root: R(0.24, -0.32, 88), pose: { ...AIR_KNEE_POSE, spine: [['x', -8]] } },
  ],
  fall: [FALLING],
  recovery: LAND,
};

const AIR_ELBOW: MoveClip = {
  startup: [
    airStart,
    { at: 0.55, root: R(-0.04, -0.2, 40), pose: P({ ...TUCKED, chest: [['x', 0], ['y', -28]], head: [['y', 60]], upperArmR: w(-0.65, 0.35, 0.65), forearmR: w(0.3, 0.75, 0.55), upperArmL: w(0.75, -0.1, -0.5), forearmL: w(0.8, 0.5, 0) }) },
  ],
  active: [
    {
      at: 0, root: R(0.16, -0.3, 88), pose: P({
        ...TUCKED, spine: [['x', 24]], chest: [['x', 14], ['y', 36]], neck: [['x', -14]], head: [['x', -8], ['y', -34]],
        upperArmR: w(0.98, -0.12, 0.1), forearmR: w(-0.6, 0.3, -0.7), upperArmL: w(0.1, -0.7, -0.7), forearmL: w(0.6, 0.3, 0.7),
      }),
    },
    {
      at: 1, root: R(0.2, -0.32, 96), pose: P({
        ...TUCKED, spine: [['x', 30]], chest: [['x', 16], ['y', 40]], neck: [['x', -16]], head: [['x', -10], ['y', -42]],
        upperArmR: w(0.9, -0.4, 0), forearmR: w(-0.6, 0.35, -0.65), upperArmL: w(0, -0.7, -0.7), forearmL: w(0.6, 0.3, 0.7),
      }),
    },
  ],
  fall: [FALLING],
  recovery: LAND,
};

const AIR_KICK_POSE = P({
  hips: [['x', -8]], spine: [['x', 4]], chest: [['x', 12], ['y', 14]], head: [['y', -4]], upperArmL: w(0.35, -0.1, -0.9), forearmL: w(0.6, 0.6, -0.4), upperArmR: w(-0.7, -0.4, 0.6), forearmR: w(-0.6, -0.5, 0.5),
  thighR: w(0.95, -0.12, 0.05), shinR: w(0.96, -0.22, 0), footR: w(0.95, -0.2, 0), thighL: w(0.5, -0.86, 0), shinL: w(-0.9, -0.42, 0), footL: w(-0.3, -0.95, 0),
});
const AIR_KICK: MoveClip = {
  startup: [
    airStart,
    { at: 0.6, root: R(0, -0.24, 74), pose: P({ ...TUCKED, thighR: w(0.88, 0.25, 0.3), shinR: w(-0.5, -0.8, 0.1), upperArmR: w(-0.3, -0.7, 0.6), forearmR: w(0.3, -0.5, 0.7) }) },
  ],
  active: [
    { at: 0, e: 'out', root: R(0.08, -0.34, 86), pose: AIR_KICK_POSE },
    { at: 1, root: R(0.1, -0.35, 90), pose: { ...AIR_KICK_POSE, thighR: w(0.94, -0.2, 0.02), shinR: w(0.95, -0.28, 0) } },
  ],
  fall: [FALLING],
  recovery: LAND,
};

const HAMMER_FIST: MoveClip = {
  startup: [
    airStart,
    {
      at: 0.6, root: R(-0.05, -0.12, 60), pose: P({
        ...TUCKED, spine: [['x', -14]], chest: [['x', -14], ['y', -10]], neck: [['x', 10]], head: [['x', 12], ['y', 30]],
        upperArmR: w(-0.25, 0.9, 0.3), forearmR: w(-0.8, 0.5, 0), upperArmL: w(0.85, 0.2, -0.4), forearmL: w(0.85, 0.5, 0),
      }),
    },
  ],
  active: [
    {
      at: 0, root: R(0.1, -0.24, 76), pose: P({
        ...TUCKED, spine: [['x', 14]], chest: [['x', 12], ['y', 24]], head: [['x', 6], ['y', -14]],
        upperArmR: w(0.9, 0.3, 0.1), forearmR: w(0.97, 0.05, -0.05), upperArmL: w(0, -0.7, -0.7), forearmL: w(-0.3, -0.5, -0.6),
      }),
    },
    {
      at: 1, root: R(0.16, -0.32, 86), pose: P({
        ...TUCKED, spine: [['x', 34]], chest: [['x', 20], ['y', 30]], neck: [['x', -12]], head: [['x', -8], ['y', -24]],
        upperArmR: w(0.8, -0.6, 0.05), forearmR: w(0.72, -0.7, 0), upperArmL: w(-0.6, -0.3, -0.7), forearmL: w(-0.8, 0, -0.5),
      }),
    },
  ],
  fall: [FALLING],
  recovery: LAND,
};

const DROP_KICK_POSE = P({
  hips: [['x', -50]], spine: [['x', 12]], chest: [['x', 12]], neck: [['x', 16]], head: [['x', 14], ['y', 8]],
  upperArmL: w(-0.35, 0.3, -0.85), forearmL: w(-0.5, 0.6, -0.6), upperArmR: w(-0.55, 0.05, 0.8), forearmR: w(-0.6, 0.4, 0.7),
  thighL: w(0.95, -0.22, -0.06), shinL: w(0.96, -0.24, -0.02), footL: w(0.45, 0.9, 0), thighR: w(0.94, -0.3, 0.08), shinR: w(0.95, -0.3, 0.03), footR: w(0.45, 0.9, 0.05),
});
const DROP_KICK: MoveClip = {
  startup: [
    airStart,
    {
      at: 0.65, root: R(-0.05, -0.28, 74), pose: P({
        hips: [['x', -20]], spine: [['x', 26]], chest: [['x', 18]], head: [['y', 14]], upperArmL: w(0.6, -0.5, -0.5), forearmL: w(0.7, -0.4, 0.4), upperArmR: w(0.4, -0.7, 0.5), forearmR: w(0.8, -0.4, 0),
        thighL: w(0.75, 0.62, -0.1), shinL: w(-0.3, -0.95, 0), footL: w(0.5, -0.8, 0), thighR: w(0.8, 0.5, 0.15), shinR: w(-0.35, -0.93, 0), footR: w(0.5, -0.8, 0),
      }),
    },
  ],
  active: [
    { at: 0, e: 'out', root: R(0.08, -0.4, 80), pose: DROP_KICK_POSE },
    { at: 1, root: R(0.14, -0.42, 82), pose: { ...DROP_KICK_POSE, hips: [['x', -58]] } },
  ],
  fall: [FALLING],
  recovery: LAND,
};

// --- command normals --------------------------------------------------------------------------------------------

const SKY_UPPER: MoveClip = {
  startup: [
    stance(0),
    {
      at: 0.6, root: R(0.05, 0, 40), pose: P({
        ...LANDED, spine: [['x', 24], ['y', -12]], chest: [['x', 14], ['y', -24]], head: [['y', 50]], ...LEAD_ARM_GUARDS, upperArmR: w(-0.35, -0.85, 0.5), forearmR: w(0.55, -0.7, 0.4),
      }),
    },
  ],
  active: [
    {
      at: 0, root: R(0.16, 0, 72), pose: P({
        spine: [['x', 4], ['y', 12]], chest: [['x', 0], ['y', 28]], neck: [['x', -10]], head: [['x', -12], ['y', -18]],
        upperArmR: w(0.9, 0.25, 0.15), forearmR: w(0.4, 0.92, 0), upperArmL: d(0.45, -0.85, -0.2), forearmL: d(0.2, 0.2, 0.9),
        thighL: w(0.35, -0.94, -0.03), shinL: w(-0.12, -0.99, 0), footL: w(0.9, -0.5, 0), thighR: w(-0.3, -0.95, 0.05), shinR: w(-0.45, -0.9, 0), footR: w(0.6, -0.8, 0.1),
      }),
    },
    {
      at: 1, root: R(0.16, 0, 84), pose: P({
        spine: [['x', -8], ['y', 14]], chest: [['x', -10], ['y', 34]], neck: [['x', -14]], head: [['x', -22], ['y', -30]],
        upperArmR: w(0.42, 0.9, 0.08), forearmR: w(0.12, 1, 0), upperArmL: d(0.45, -0.85, -0.3), forearmL: d(0.3, -0.2, 0.9),
        thighL: w(0.16, -0.99, -0.03), shinL: w(-0.08, -1, 0), footL: w(0.6, -0.8, 0), thighR: w(-0.2, -0.98, 0.05), shinR: w(-0.3, -0.95, 0), footR: w(0.45, -0.9, 0.1),
      }),
    },
  ],
  recovery: [
    {
      at: 0.3, root: R(0.14, 0, 80), pose: P({
        spine: [['x', -4], ['y', 10]], chest: [['x', -4], ['y', 26]], head: [['x', -14], ['y', -20]], upperArmR: w(0.5, 0.8, 0.2), forearmR: w(0.3, 0.95, 0), upperArmL: d(0.4, -0.85, -0.1), forearmL: d(0.3, 0.1, 0.9),
      }),
    },
    { at: 0.65, root: R(0.06, 0, 62), pose: P({ ...COILED, spine: [['x', 12]], upperArmR: d(-0.3, -0.6, 0.7), forearmR: d(0.2, 0.6, 0.75) }) },
    stance(1),
  ],
};

/** The back is to the target. The right leg and the tail sweep the floor, and both hands hold the floor. */
const SWEEP_BODY: Partial<Pose> = {
  hips: [['x', 24]], spine: [['x', 30]], chest: [['x', 18]], neck: [['x', -14]], tail1: d(0, -0.3, -1), tail2: d(0, 0, -1),
  upperArmL: d(0.35, -0.75, 0.55), forearmL: d(0.1, -1, 0.1), upperArmR: d(-0.35, -0.75, 0.55), forearmR: d(-0.1, -1, 0.1),
  thighL: d(0.3, -0.05, 0.95), shinL: d(0, -0.75, -0.65), footL: d(0.2, -0.5, 0.85),
};
const TAIL_SWEEP: MoveClip = {
  startup: [
    stance(0),
    { at: 0.4, root: R(0.02, 0, 40), pose: P({ ...LANDED, spine: [['x', 26]], chest: [['x', 14], ['y', -20]], head: [['y', 50]] }) },
    { at: 0.75, root: R(0.1, 0, -30), pose: P({ ...SWEEP_BODY, head: [['y', 70]], thighR: d(-0.6, -0.3, 0.75), shinR: d(-0.1, -0.7, -0.7), footR: d(-0.3, -0.5, 0.8) }) },
  ],
  active: [
    { at: 0, e: 'lin', root: R(0.26, 0, -78), pose: P({ ...SWEEP_BODY, head: [['x', -10], ['y', -60]], thighR: w(0.86, -0.42, 0.3), shinR: w(0.93, -0.32, 0.2), footR: w(0.75, 0, 0.6) }) },
    { at: 1, e: 'lin', root: R(0.26, 0, -118), pose: P({ ...SWEEP_BODY, head: [['x', -10], ['y', -40]], thighR: w(0.86, -0.42, -0.3), shinR: w(0.92, -0.32, -0.25), footR: w(0.75, 0, -0.6) }) },
  ],
  recovery: [
    { at: 0.25, root: R(0.2, 0, -190), pose: P({ ...SWEEP_BODY, head: [['y', -50]], thighR: d(-0.6, -0.4, 0.4), shinR: d(-0.4, -0.85, -0.3), footR: d(-0.4, -0.4, 0.8) }) },
    { at: 0.6, root: R(0.06, 0, -296), pose: P(LANDED) },
    { at: 1, root: R(0, 0, -305), pose: P() },
  ],
};

// --- specials ---------------------------------------------------------------------------------------------------

/** The hand takes the fire from the tail and throws it from below. */
const FOX_FIRE: MoveClip = {
  startup: [
    stance(0),
    {
      at: 0.45, root: R(-0.06, 0, 38), pose: P({
        ...COILED, hips: [['x', 6]], spine: [['x', 12], ['y', -14]], chest: [['x', 8], ['y', -30]], head: [['y', 74]],
        upperArmR: w(-0.7, -0.65, 0.25), forearmR: w(-0.75, -0.6, -0.1), upperArmL: w(0.85, -0.05, -0.3), forearmL: w(0.85, 0.5, 0.1), tail1: d(-0.4, 0.1, -1), tail2: d(-0.5, 0.6, -0.6),
      }),
    },
    {
      at: 0.8, root: R(-0.05, 0, 40), pose: P({
        ...COILED, hips: [['x', 6]], spine: [['x', 14], ['y', -14]], chest: [['x', 8], ['y', -26]], head: [['y', 70]],
        upperArmR: w(-0.75, -0.6, 0.3), forearmR: w(-0.85, -0.35, 0.2), upperArmL: w(0.9, 0, -0.3), forearmL: w(0.8, 0.55, 0.1), tail1: d(-0.3, 0.1, -1), tail2: d(-0.4, 0.6, -0.7),
      }),
    },
  ],
  active: [
    {
      at: 0, e: 'in', root: R(0, 0, 72), pose: P({
        ...LUNGE, spine: [['x', 14], ['y', 12]], chest: [['x', 8], ['y', 26]], head: [['y', -14]],
        upperArmR: w(0.75, -0.65, 0.2), forearmR: w(0.95, -0.1, 0), handR: w(0.6, 0.8, 0), upperArmL: w(-0.35, -0.75, -0.5), forearmL: w(0.35, -0.4, -0.8),
      }),
    },
  ],
  recovery: [
    {
      at: 0.35, e: 'out', root: R(0.12, 0, 76), pose: P({
        ...LUNGE, spine: [['x', 14], ['y', 14]], chest: [['x', 6], ['y', 30]], head: [['y', -20]],
        upperArmR: w(0.95, 0.1, 0.1), forearmR: w(0.93, 0.35, 0), handR: w(0.7, 0.7, 0), upperArmL: w(-0.45, -0.7, -0.5), forearmL: w(0.1, -0.5, -0.8),
      }),
    },
    { at: 0.7, root: R(0.05, 0, 62), pose: P({ ...COILED, spine: [['x', 12]], upperArmR: d(-0.2, -0.75, 0.6), forearmR: d(0.2, 0.4, 0.9) }) },
    stance(1),
  ],
};

/** Both arms go up as the two teeth of a jaw, and the legs trail. */
const FANG_POSE = P({
  spine: [['x', -4]], chest: [['x', -8]], neck: [['x', -12]], head: [['x', -18], ['y', 18]],
  upperArmL: w(0.75, 0.65, -0.35), forearmL: w(0.5, 0.86, 0.15), upperArmR: w(0.55, 0.75, 0.45), forearmR: w(0.3, 0.95, -0.2),
  thighL: w(0.12, -0.99, 0), shinL: w(-0.35, -0.93, 0), footL: w(0, -1, 0), thighR: w(-0.25, -0.97, 0.05), shinR: w(-0.6, -0.8, 0), footR: w(-0.4, -0.9, 0), tail1: d(0, -1, -0.5), tail2: d(0, -1, -0.3),
});
const RISING_FANG: MoveClip = {
  startup: [
    stance(0),
    {
      at: 0.6, root: R(0.02, 0, 62), pose: P({
        ...LANDED, spine: [['x', 32]], chest: [['x', 18]], upperArmL: w(0.4, -0.88, -0.3), forearmL: w(0.65, -0.75, 0), upperArmR: w(0.05, -0.93, 0.4), forearmR: w(0.6, -0.8, 0.1),
        thighL: w(0.92, -0.35, -0.05), shinL: w(-0.5, -0.86, 0), thighR: w(0.45, -0.88, 0.15), shinR: w(-0.95, -0.3, 0), footR: w(0.5, -0.85, 0.2),
      }),
    },
  ],
  active: [
    { at: 0, e: 'out', root: R(0.1, 0, 72), pose: { ...FANG_POSE, upperArmL: w(0.92, 0.35, -0.3), forearmL: w(0.6, 0.8, 0.1), upperArmR: w(0.8, 0.45, 0.4), forearmR: w(0.45, 0.88, -0.1) } },
    { at: 0.4, root: R(0.12, 0, 74), pose: FANG_POSE },
    { at: 1, root: R(0.12, 0, 76), pose: { ...FANG_POSE, forearmL: w(0.05, 0.98, 0.2), forearmR: w(0.1, 0.98, -0.25), thighL: w(0.35, -0.93, 0), shinL: w(-0.6, -0.8, 0) } },
  ],
  fall: [FALLING],
  recovery: [
    { at: 0.15, e: 'out', root: R(), pose: P({ ...LANDED, spine: [['x', 30]], chest: [['x', 16]] }) },
    { at: 0.55, root: R(), pose: P({ ...LANDED, spine: [['x', 26]] }) },
    stance(1),
  ],
};

/** The left leg slides, and the right heel drives forward. */
const RUSH_BODY: Partial<Pose> = {
  hips: [['x', -16]], spine: [['x', 4]], chest: [['x', 10], ['y', 14]], head: [['x', 4], ['y', -8]],
  upperArmL: w(0.45, -0.5, -0.7), forearmL: w(0.6, 0.7, 0.1), upperArmR: w(-0.6, -0.6, 0.5), forearmR: w(-0.1, -0.4, 0.8),
  thighL: w(0.15, -0.97, 0), shinL: w(-0.45, -0.88, 0), footL: w(0.95, -0.28, 0.15),
};
const RUSH_CHAMBER: PartKey = {
  at: 0.5, root: R(0.08, 0, 76), pose: P({ ...RUSH_BODY, thighR: w(0.86, 0.45, 0.2), shinR: w(-0.25, -0.95, 0.1), footR: w(0.7, -0.5, 0) }),
};
const DASH_KICKS: MoveClip = {
  startup: [
    stance(0),
    { at: 0.4, root: R(0.04, 0, 66), pose: P({ ...LUNGE, spine: [['x', 22]], chest: [['x', 10]], head: [['y', 14]] }) },
    { ...RUSH_CHAMBER, at: 0.75 },
  ],
  active: [
    { at: 0, e: 'out', root: R(0.14, 0, 86), pose: P({ ...RUSH_BODY, thighR: w(0.98, 0.16, 0.05), shinR: w(0.98, 0.12, 0), footR: w(0.35, 0.94, 0) }) },
    { at: 1, root: R(0.15, 0, 88), pose: P({ ...RUSH_BODY, thighR: w(0.97, 0.2, 0.05), shinR: w(0.98, 0.16, 0), footR: w(0.35, 0.94, 0) }) },
  ],
  between: [RUSH_CHAMBER],
  last: [
    {
      at: 0, e: 'out', root: R(0.18, 0, 98), pose: P({
        ...RUSH_BODY, hips: [['x', -30]], thighL: w(0.02, -1, 0), shinL: w(-0.12, -0.99, 0), thighR: w(0.95, 0.3, 0.04), shinR: w(0.96, 0.28, 0), footR: w(0.6, 0.8, 0),
      }),
    },
  ],
  recovery: [
    { at: 0.3, root: R(0.12, 0, 80), pose: P({ ...RUSH_BODY, thighR: w(0.8, 0, 0.15), shinR: w(-0.1, -1, 0), footR: w(0.9, -0.4, 0) }) },
    { at: 0.65, root: R(0.06, 0, 62), pose: P(LANDED) },
    stance(1),
  ],
};

/** The body leans forward, so the tail flies level. The legs turn with the hips. */
const SPIN_BODY = P({
  hips: [['x', 48]], spine: [['x', -6]], chest: [['x', -4]], neck: [['x', -16]], head: [['x', -18]], tail1: d(0, -0.8, -0.65), tail2: d(0, -0.75, -0.65),
  upperArmL: d(0.95, 0.1, -0.2), forearmL: d(0.95, 0.2, -0.3), upperArmR: d(-0.95, 0.1, -0.2), forearmR: d(-0.95, 0.2, -0.3),
  thighL: d(0.12, -0.45, 0.9), shinL: d(0.05, -0.85, 0.35), footL: d(0.1, 0.45, 0.85), thighR: d(-0.12, -0.75, 0.65), shinR: d(-0.05, -0.9, -0.3), footR: d(-0.1, 0.2, 0.95),
});
const CRESCENT_TAIL: MoveClip = {
  startup: [
    stance(0),
    { at: 0.5, root: R(0, 0, 20), pose: P({ ...LANDED, chest: [['x', 12], ['y', -30]], head: [['y', 70]], upperArmL: w(0.4, -0.3, 0.8), forearmL: w(-0.4, 0, 0.9), upperArmR: w(-0.8, -0.2, 0.5), forearmR: w(-0.8, 0.2, 0.5) }) },
  ],
  // The tail points to the front at yaw 270. It makes one full turn in the active frames.
  active: [
    { at: 0, e: 'in', root: R(0, 0, 270), pose: SPIN_BODY },
    { at: 1, e: 'lin', root: R(0, 0, 630), pose: SPIN_BODY },
  ],
  recovery: [
    { at: 0.3, e: 'out', root: R(0, 0, 740), pose: P({ ...LANDED, upperArmL: w(0.4, -0.2, -0.9), upperArmR: w(-0.4, -0.2, 0.9) }) },
    { at: 0.6, root: R(0, 0, 772), pose: P(LANDED) },
    { at: 1, root: R(0, 0, 775), pose: P() },
  ],
};

// --- throw and hyper --------------------------------------------------------------------------------------------

const SCRUFF_TOSS: MoveClip = {
  startup: [
    stance(0),
    { at: 0.5, root: R(0.02, 0, 58), pose: P({ ...LUNGE, spine: [['x', 12]], upperArmR: w(0.4, 0.2, 0.85), forearmR: w(0.7, 0.6, 0.2), upperArmL: w(0.7, -0.2, -0.6), forearmL: w(0.85, 0.3, 0) }) },
  ],
  active: [
    {
      at: 0, root: R(0.16, 0, 72), pose: P({
        ...LUNGE, spine: [['x', 12]], chest: [['x', 8], ['y', 14]], head: [['y', 0]], upperArmR: w(0.88, 0.3, 0.3), forearmR: w(0.95, 0.2, -0.2), upperArmL: w(0.85, -0.2, -0.35), forearmL: w(0.95, 0.1, 0.1),
      }),
    },
  ],
  // The hold takes 20 ticks: pull, lift, then the toss.
  recovery: [
    {
      at: 0.3, root: R(-0.02, 0, 58), pose: P({
        ...COILED, spine: [['x', 10]], chest: [['x', 6], ['y', 4]], upperArmR: w(0.75, -0.3, 0.5), forearmR: w(0.9, 0.4, -0.1), upperArmL: w(0.75, -0.5, -0.4), forearmL: w(0.95, 0.1, 0),
      }),
    },
    {
      at: 0.62, root: R(0.02, 0, 60), pose: P({
        spine: [['x', -8]], chest: [['x', -8], ['y', 4]], head: [['x', -8], ['y', 20]], upperArmR: w(0.65, 0.65, 0.35), forearmR: w(0.75, 0.65, -0.1), upperArmL: w(0.75, 0.45, -0.4), forearmL: w(0.8, 0.6, 0),
      }),
    },
    {
      at: 0.84, e: 'out', root: R(0.2, 0, 76), pose: P({
        ...LUNGE, spine: [['x', 22]], chest: [['x', 14], ['y', 14]], head: [['y', -2]], upperArmR: w(0.95, 0.2, 0.2), forearmR: w(0.98, 0.1, 0), upperArmL: w(0.92, 0.1, -0.3), forearmL: w(0.98, 0, 0),
      }),
    },
    stance(1),
  ],
};

/** The fox braces low and wide. The arms and the tail go up behind it, and the light comes from the muzzle. */
const FLARE_LEGS: Partial<Pose> = {
  thighL: w(0.75, -0.6, -0.25), shinL: w(-0.05, -1, -0.05), footL: w(1, -0.28, 0), thighR: w(-0.45, -0.83, 0.3), shinR: w(-0.6, -0.78, 0.05), footR: w(0.6, -0.5, 0.6),
};
const FLARE_POSE = P({
  ...FLARE_LEGS, hips: [['x', 14]], spine: [['x', 22]], chest: [['x', 12]], neck: [['x', -18]], head: [['x', -26], ['y', 8]], tail1: d(0, 0.5, -1), tail2: d(0, 1, -0.6),
  upperArmL: w(-0.6, 0.25, -0.75), forearmL: w(-0.75, 0.6, -0.3), upperArmR: w(-0.7, 0.05, 0.7), forearmR: w(-0.85, 0.45, 0.25),
});
const NINE_TAIL_FLARE: MoveClip = {
  // The first key holds in the freeze: the body curls around the light.
  startup: [
    {
      at: 0, root: R(-0.08, 0, 50), pose: P({
        ...COILED, spine: [['x', 28]], chest: [['x', 22]], neck: [['x', 16]], head: [['x', 18], ['y', 24]], tail1: d(0.5, 0.3, -1), tail2: d(0.9, 0.5, -0.2),
        upperArmL: w(0.65, -0.55, -0.45), forearmL: w(0.15, 0.75, 0.6), upperArmR: w(0.35, -0.65, 0.65), forearmR: w(0.55, 0.75, -0.25),
      }),
    },
    {
      at: 0.6, root: R(-0.12, 0, 58), pose: P({
        ...COILED, hips: [['x', -8]], spine: [['x', -10]], chest: [['x', -16]], neck: [['x', -10]], head: [['x', -14], ['y', 24]],
        upperArmL: w(-0.1, 0.5, -0.85), forearmL: w(-0.2, 0.9, -0.3), upperArmR: w(-0.4, 0.4, 0.8), forearmR: w(-0.4, 0.85, 0.3),
      }),
    },
  ],
  active: [
    { at: 0, e: 'out', root: R(0.06, 0, 74), pose: FLARE_POSE },
    { at: 0.5, root: R(0.02, 0, 74), pose: { ...FLARE_POSE, spine: [['x', 19]], forearmL: w(-0.6, 0.75, -0.3), forearmR: w(-0.75, 0.6, 0.25), tail2: d(0.5, 1, -0.6) } },
    { at: 1, root: R(0.04, 0, 74), pose: FLARE_POSE },
  ],
  recovery: [
    { at: 0.35, root: R(0, 0, 66), pose: P({ ...FLARE_LEGS, spine: [['x', 30]], chest: [['x', 20]], neck: [['x', 8]], head: [['x', 14], ['y', 18]], upperArmL: w(0.4, -0.9, -0.2), forearmL: w(0.5, -0.8, 0), upperArmR: w(0.2, -0.93, 0.3), forearmR: w(0.45, -0.85, 0) }) },
    { at: 0.7, root: R(0, 0, 60), pose: P(LANDED) },
    stance(1),
  ],
};

// --- hyper 2 and hyper 3 ----------------------------------------------------------------------------------------
// First clips from the key poses above. A later task makes the poses of the design.

/** The crouch before a leap. `deep` is how far the back bends more, in degrees. */
const ladderCrouch = (deep: number): Pose => P({
  ...LANDED, spine: [['x', 26 + deep]], chest: [['x', 14 + deep / 2]], upperArmL: w(0.3, -0.9, -0.35), forearmL: w(0.6, -0.8, 0), upperArmR: w(-0.1, -0.93, 0.4), forearmR: w(0.5, -0.85, 0.15),
});
/** One rung of the ladder: a leap with both fangs up and one full turn of the body. `reach` is 0 for the first rung and 1 for the last one. */
const rung = (reach: number, startup: MoveClip['startup'], recovery: MoveClip['recovery']): MoveClip => ({
  startup,
  active: [
    { at: 0, e: 'out', root: R(0.1 + 0.02 * reach, 0, 72), pose: { ...FANG_POSE, upperArmL: w(0.9, 0.35 + 0.1 * reach, -0.3), forearmL: w(0.6, 0.8, 0.1), upperArmR: w(0.8, 0.45 + 0.1 * reach, 0.4), forearmR: w(0.45, 0.88, -0.1) } },
    { at: 0.5, root: R(0.12, 0, 250), pose: { ...FANG_POSE, thighR: w(0.3 + 0.3 * reach, -0.9, 0.05), shinR: w(-0.6, -0.8, 0) } },
    { at: 1, root: R(0.12, 0, 432), pose: { ...FANG_POSE, forearmL: w(0.05, 0.98, 0.2), forearmR: w(0.1, 0.98, -0.25), thighL: w(0.35 + 0.3 * reach, -0.93, 0), shinL: w(-0.6, -0.8, 0) } },
  ],
  fall: [{ ...FALLING, root: { ...FALLING.root, yaw: 420 } }],
  recovery,
});
/** The two ticks on the floor between two rungs. The next rung starts from this pose. */
const LADDER_STEP: MoveClip['recovery'] = [{ at: 1, e: 'out', root: R(0, 0, 415), pose: ladderCrouch(0) }];
const FANG_LADDER = rung(0, [
  // The first key holds in the freeze: the body is low, and the fists are at the floor.
  { at: 0, root: R(-0.04, 0, 52), pose: ladderCrouch(8) },
  { at: 0.5, root: R(0.02, 0, 62), pose: ladderCrouch(14) },
], LADDER_STEP);
const ladderNext = (reach: number, recovery: MoveClip['recovery']): MoveClip =>
  rung(reach, [{ at: 0, root: R(), pose: ladderCrouch(0) }, { at: 0.6, root: R(0.02, 0, 62), pose: ladderCrouch(10) }], recovery);
const FANG_LADDER_2 = ladderNext(0.5, LADDER_STEP);
const FANG_LADDER_3 = ladderNext(1, [
  { at: 0.3, e: 'out', root: R(0, 0, 415), pose: ladderCrouch(12) },
  { at: 1, root: R(0, 0, 415), pose: P() },
]);

/** The run is low. The front hand points at the target, and the tail flies level behind the body. */
const CHASE_BODY: Partial<Pose> = {
  hips: [['x', 14]], spine: [['x', 24]], chest: [['x', 12]], neck: [['x', -18]], head: [['x', -14], ['y', 4]], tail1: d(0, 0.35, -1), tail2: d(0, 0.1, -1),
  upperArmL: w(0.92, -0.35, -0.2), forearmL: w(0.98, 0.15, 0.1), upperArmR: w(-0.75, -0.3, 0.55), forearmR: w(-0.85, 0.3, 0.3),
};
const CHASE_LONG = P({ ...CHASE_BODY, thighL: w(0.85, -0.5, 0), shinL: w(0.3, -0.95, 0), footL: w(0.95, 0.1, 0), thighR: w(-0.65, -0.76, 0.05), shinR: w(-0.85, -0.5, 0), footR: w(-0.2, -1, 0) });
const CHASE_SHORT = P({ ...CHASE_BODY, thighL: w(-0.15, -0.98, 0), shinL: w(-0.6, -0.8, 0), footL: w(0.6, -0.8, 0), thighR: w(0.6, -0.8, 0.05), shinR: w(-0.75, -0.66, 0), footR: w(0.3, -0.95, 0) });
/** The wide kick at the end of the run and at the end of the hold. */
const CHASE_KICK: FreeKey = {
  root: R(0.2, 0, 112), pose: P({ ...ROUNDHOUSE_BODY, head: [['y', -34]], footL: w(0.3, -0.28, 0.9), thighR: w(0.95, 0.2, 0.2), shinR: w(0.97, 0.2, 0.1), footR: w(0.95, 0.3, 0.05) }),
};
const KICK_BACK: FreeKey = { root: RUSH_CHAMBER.root, pose: RUSH_CHAMBER.pose };
const WILDFIRE_CHASE: MoveClip = {
  startup: [
    { at: 0, root: R(-0.1, 0, 56), pose: P({ ...COILED, hips: [['x', 14]], spine: [['x', 30]], chest: [['x', 14]], neck: [['x', -16]], head: [['x', -16], ['y', 20]], tail1: d(0, 0.9, -0.8), tail2: d(0, 1, 0.1), upperArmL: w(0.4, -0.85, -0.3), forearmL: w(0.6, -0.75, 0), upperArmR: w(-0.6, -0.6, 0.5), forearmR: w(-0.3, -0.9, 0.2) }) },
    { at: 0.6, root: R(-0.06, 0, 62), pose: P({ ...LUNGE, spine: [['x', 32]], chest: [['x', 14]], neck: [['x', -18]], head: [['x', -16], ['y', 12]], tail1: d(0, 0.5, -1), tail2: d(0, 0.3, -1) }) },
  ],
  active: [
    { at: 0, e: 'out', root: R(0.12, 0, 74), pose: CHASE_LONG },
    { at: 0.5, root: R(0.12, 0.03, 74), pose: CHASE_SHORT },
    { at: 1, ...CHASE_KICK },
  ],
  hold: {
    grip: [{ at: 0, root: R(0.12, 0, 74), pose: CHASE_LONG }],
    // A straight kick, a strike with the tail, and a kick that goes up.
    hits: [
      { back: KICK_BACK, strike: { e: 'out', root: R(0.14, 0, 86), pose: P({ ...RUSH_BODY, thighR: w(0.98, 0.16, 0.05), shinR: w(0.98, 0.12, 0), footR: w(0.35, 0.94, 0) }) } },
      { back: { root: R(0.06, 0, 180), pose: SPIN_BODY }, strike: { e: 'lin', root: R(0.06, 0, 270), pose: SPIN_BODY } },
      { back: KICK_BACK, strike: { e: 'out', root: R(0.16, 0, 92), pose: P({ ...RUSH_BODY, hips: [['x', -28]], thighR: w(0.86, 0.5, 0.04), shinR: w(0.88, 0.48, 0), footR: w(0.5, 0.86, 0) }) } },
    ],
    end: [{ at: 0.5, ...KICK_BACK }, { at: 1, e: 'out', ...CHASE_KICK }],
  },
  recovery: [
    { at: 0.25, root: R(0.16, 0, 130), pose: P({ ...ROUNDHOUSE_BODY, head: [['y', -50]], footL: w(-0.1, -0.28, 1), thighR: w(0.6, -0.4, -0.5), shinR: w(0.1, -0.9, -0.4), footR: w(0.4, -0.6, -0.7) }) },
    { at: 0.6, root: R(0.05, 0, 66), pose: P(LANDED) },
    stance(1),
  ],
};

/** By move id. */
export const MOVE_CLIPS: Readonly<Partial<Record<string, MoveClip>>> = {
  'jab': JAB,
  'shin-kick': SHIN_KICK,
  'cross': CROSS,
  'side-kick': SIDE_KICK,
  'hook': HOOK,
  'roundhouse': ROUNDHOUSE,
  'air-jab': AIR_JAB,
  'air-knee': AIR_KNEE,
  'air-elbow': AIR_ELBOW,
  'air-kick': AIR_KICK,
  'hammer-fist': HAMMER_FIST,
  'drop-kick': DROP_KICK,
  'sky-upper': SKY_UPPER,
  'tail-sweep': TAIL_SWEEP,
  'fox-fire-l': FOX_FIRE,
  'fox-fire-m': FOX_FIRE,
  'fox-fire-h': FOX_FIRE,
  'rising-fang-l': RISING_FANG,
  'rising-fang-m': RISING_FANG,
  'rising-fang-h': RISING_FANG,
  'dash-kicks-l': DASH_KICKS,
  'dash-kicks-m': DASH_KICKS,
  'dash-kicks-h': DASH_KICKS,
  'crescent-tail-l': CRESCENT_TAIL,
  'crescent-tail-m': CRESCENT_TAIL,
  'crescent-tail-h': CRESCENT_TAIL,
  'scruff-toss': SCRUFF_TOSS,
  'nine-tail-flare': NINE_TAIL_FLARE,
  'fang-ladder': FANG_LADDER,
  'fang-ladder-2': FANG_LADDER_2,
  'fang-ladder-3': FANG_LADDER_3,
  'wildfire-chase': WILDFIRE_CHASE,
};
