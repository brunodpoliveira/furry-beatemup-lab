// The clip of each fighter status for the quadruped. Pure data. Task 0403 wrote these poses for this game.
// `quad-pose.ts` explains the turns, the paw targets and the leg directions.

import { paw, QUAD_YAW, STAND_LEGS } from '../rig/quad-poses.ts';
import type { LegDirections, PawTarget, QuadKey, QuadPose } from '../rig/quad-sampler.ts';
import type { LegName } from '../rig/quad-skeleton.ts';
import { loop, reversed, type ClipSet, type StatusClip } from './clip.ts';
import { d, w } from './pose.ts';
import { legs, pitch, Q, R, type Legs } from './quad-pose.ts';

type Clip = StatusClip<QuadPose>;

// --- the gaits --------------------------------------------------------------------------------------------------

interface Gait {
  /** The ticks of one round. */
  readonly ticks: number;
  /** The part of the round that a paw stands on the floor. */
  readonly stance: number;
  /** The part of the round at which each paw touches the floor. */
  readonly touch: Readonly<Record<LegName, number>>;
  /** A paw stands from `front` to `-back`, in metres. */
  readonly front: number;
  readonly back: number;
  /** The height of a paw at the middle of its swing. */
  readonly height: number;
  /** The body at a part of the round, from 0 to 1. */
  body(part: number): { root: QuadKey['root']; pose: Omit<QuadPose, 'legs' | 'lift'> };
}

/** The paw at a part of its own round. It stands first, and then it swings to the front. */
function pawAt({ stance, front, back, height }: Gait, part: number): PawTarget {
  if (part < stance) {
    const t = part / stance;
    return paw(front - (front + back) * t, 0, 28 * Math.max(0, t - 0.6) / 0.4);
  }
  const t = (part - stance) / (1 - stance);
  const ease = t * t * (3 - 2 * t);
  return paw(-back + (front + back) * ease, height * Math.sin(Math.PI * t), 28 + 50 * Math.sin(Math.PI * Math.min(1, t * 1.2)) - 28 * t);
}

const wrap = (v: number): number => v - Math.floor(v);

/** One round of a gait, with a key on every second tick. All paws in the air lift the body. */
function gait(name: string, g: Gait): Clip {
  const keyAt = (f: number): QuadKey => {
    const part = wrap(f / g.ticks);
    const { root, pose } = g.body(part);
    const at = (leg: LegName): PawTarget => pawAt(g, wrap(part - g.touch[leg]));
    const paws = { frontL: at('frontL'), frontR: at('frontR'), rearL: at('rearL'), rearR: at('rearR') };
    return { f, e: 'lin', root, pose: { ...pose, legs: paws, lift: Math.min(...Object.values(paws).map((p) => p.y)) } };
  };
  const rest = Array.from({ length: g.ticks / 2 }, (_, i) => keyAt((i + 1) * 2));
  return { clock: 'loop', motion: loop(name, [keyAt(0), ...rest]) };
}

/** A wave with the value 1 at `top`. */
const wave = (part: number, top: number): number => Math.cos(2 * Math.PI * (part - top));

/** The trot: a front leg and the rear leg of the other side go together. At the walk speed, one round is 1 m. */
const WALK = gait('quad walk', {
  ticks: 20, stance: 0.5, touch: { frontL: 0, rearR: 0.03, frontR: 0.5, rearL: 0.53 }, front: 0.24, back: 0.24, height: 0.13,
  body: (part) => ({
    root: R(0, -0.045 - 0.018 * wave(2 * part, 0.4)),
    pose: {
      hips: pitch(1.5 * wave(2 * part, 0.2)), spine: pitch(2), neck: pitch(20 - 3 * wave(2 * part, 0.3)), head: pitch(-12 + 2 * wave(2 * part, 0.3)),
      tail: { root: d(0, 0.25 + 0.1 * wave(2 * part, 0), -1), tip: d(0, -0.2 - 0.15 * wave(2 * part, 0.25), -1) },
    },
  }),
});

/** The gallop: the rear paws land and push, then the front paws. The back bends and stretches with it. One round is 2 m. */
const RUN = gait('quad run', {
  ticks: 18, stance: 0.24, touch: { rearR: 0.1, rearL: 0.18, frontR: 0.56, frontL: 0.65 }, front: 0.27, back: 0.24, height: 0.17,
  body: (part) => {
    // 1 when the body is short, with the four paws under it. -1 when it is long.
    const short = wave(part, 0.02);
    // 1 when the rear legs push and the front goes up. -1 when the front legs carry the body.
    const rise = wave(part, 0.36);
    return {
      root: R(0.05, -0.1 + 0.03 * wave(part, 0.45)),
      pose: {
        hips: pitch(-11 * short - 9 * rise + 2), spine: pitch(4 + 15 * short), chest: pitch(2 + 9 * short),
        neck: pitch(34 - 6 * short + 6 * rise), head: pitch(-24 - 8 * short + 3 * rise),
        tail: { root: d(0, 0.18 - 0.2 * short, -1), tip: d(0, 0.1 - 0.35 * rise, -1) },
      },
    };
  },
});

// --- idle and guard ---------------------------------------------------------------------------------------------

const IDLE: Clip = {
  clock: 'loop',
  motion: loop('quad idle', [
    { f: 0, root: R(), pose: Q() },
    { f: 28, root: R(-0.012, -0.025), pose: Q({ hips: pitch(1), spine: pitch(2), chest: pitch(1), neck: pitch(9), head: pitch(-3) }) },
    { f: 60, root: R(), pose: Q() },
  ]),
};

/** The head goes low behind the front legs, the hips go back, and the tail comes over the back as a shield. */
const GUARD_BODY = {
  hips: pitch(1), spine: pitch(4), chest: pitch(3), neck: pitch(50), head: pitch(6),
  tail: { root: d(0, 1, -0.45), tip: d(0, 0.5, 1) },
} satisfies Partial<QuadPose>;
const GUARD_LEGS = legs(paw(0.13), paw(0.06), paw(0.08), paw(-0.03));
const GUARD_POSE = Q({ ...GUARD_BODY, legs: GUARD_LEGS });
const GUARD_ROOT = R(-0.06, -0.1);

const GUARD: Clip = {
  clock: 'loop',
  motion: loop('quad guard', [
    { f: 0, root: GUARD_ROOT, pose: GUARD_POSE },
    { f: 24, root: R(-0.065, -0.115), pose: { ...GUARD_POSE, neck: pitch(51), tail: { root: d(0, 1, -0.4), tip: d(0, 0.4, 1) } } },
    { f: 48, root: GUARD_ROOT, pose: GUARD_POSE },
  ]),
};

/** Four beats, with two or three paws on the floor at all times. At the speed of the locked walk, one round is 0.72 m. */
const GUARD_WALK = gait('quad guard walk', {
  ticks: 24, stance: 0.64, touch: { rearL: 0, frontL: 0.25, rearR: 0.5, frontR: 0.75 }, front: 0.25, back: 0.21, height: 0.08,
  body: (part) => ({ root: R(-0.03, -0.1 - 0.01 * wave(2 * part, 0.1)), pose: { ...GUARD_BODY, spine: pitch(5 + 1.5 * wave(2 * part, 0)) } }),
});

// --- back dash and jump -----------------------------------------------------------------------------------------

/** The front paws push the body back. It hops low, and the rear paws land first. */
const BACKDASH: Clip = {
  clock: 'span',
  motion: {
    name: 'quad back dash',
    keys: [
      { f: 0, root: R(0.04, -0.12), pose: Q({ hips: pitch(8), neck: pitch(6), legs: legs(paw(0.1), paw(0.04), paw(0.04), paw(-0.04)) }) },
      {
        f: 3, e: 'out', root: R(-0.06, -0.06), pose: Q({
          hips: pitch(-20), spine: pitch(4), chest: pitch(4), neck: pitch(18), head: pitch(14), lift: 0.1,
          legs: legs(paw(0.3, 0.2, 35), paw(0.24, 0.15, 40), paw(0.1, 0.02, 25), paw(0.02, 0, 30)),
          tail: { root: d(0, 0.5, -1), tip: d(0, 0.9, -0.6) },
        }),
      },
      {
        f: 9, e: 'lin', root: R(-0.05, -0.1), pose: Q({
          hips: pitch(-13), spine: pitch(6), chest: pitch(4), neck: pitch(16), head: pitch(12), lift: 0.03,
          legs: legs(paw(0.26, 0.14, 25), paw(0.2, 0.1, 25), paw(-0.1, 0, 5), paw(-0.16, 0, 5)),
          tail: { root: d(0, 0.6, -1), tip: d(0, 0.8, -0.8) },
        }),
      },
      { f: 14, root: R(-0.02, -0.1), pose: Q({ spine: pitch(6), neck: pitch(8), legs: legs(paw(0.1), paw(0.04), paw(0), paw(-0.07)) }) },
    ],
  },
};

// The legs of a jump go with the body, so they are directions. The sides differ a little, so the camera sees four legs.
// The hips go lower than in the stand, because the body box of a jump starts at the folded paws.
const reachForward: LegDirections = [d(0, -0.55, 0.85), d(0, -0.75, 0.65), d(0, -0.6, 0.8)];
const tuckFront: LegDirections = [d(0, -0.75, 0.65), d(0, -0.45, -0.9), d(0, -0.9, -0.45)];
const tuckRear: LegDirections = [d(0, -0.55, 0.85), d(0, -0.6, -0.8), d(0, -0.75, 0.3)];
const pushBack: LegDirections = [d(0, -0.6, -0.8), d(0, -0.72, -0.7), d(0, -0.8, -0.6)];

/** It leaps nose first, folds its legs at the apex, and reaches down with the front paws. */
const AIR: Clip = {
  clock: 'flight',
  motion: {
    name: 'quad air',
    keys: [
      {
        f: 0, root: R(0, 0), pose: Q({
          hips: pitch(-30), spine: pitch(-4), chest: pitch(-4), neck: pitch(12), head: pitch(12),
          legs: legs(reachForward, tuckFront, pushBack, [d(0, -0.75, -0.66), d(0, -0.8, -0.6), d(0, -0.9, -0.45)]),
          tail: { root: d(0, -0.1, -1), tip: d(0, -0.4, -1) },
        }),
      },
      {
        f: 14, root: R(0, -0.16), pose: Q({
          hips: pitch(-14), spine: pitch(8), chest: pitch(4), neck: pitch(6), head: pitch(10),
          legs: legs([d(0, -0.5, 0.87), d(0, -0.7, -0.7), d(0, -0.9, -0.3)], tuckFront, tuckRear, [d(0, -0.75, 0.6), d(0, -0.5, -0.87), d(0, -0.8, -0.3)]),
          tail: { root: d(0, 0.15, -1), tip: d(0, -0.1, -1) },
        }),
      },
      {
        f: 24, root: R(0, -0.2), pose: Q({
          hips: pitch(-2), spine: pitch(12), chest: pitch(8), neck: pitch(4), head: pitch(8),
          legs: legs([d(0, -0.6, 0.8), d(0, -0.8, -0.6), d(0, -0.9, 0.1)], tuckFront, tuckRear, [d(0, -0.7, 0.7), d(0, -0.5, -0.87), d(0, -0.8, -0.3)]),
          tail: { root: d(0, 0.4, -1), tip: d(0, 0.4, -1) },
        }),
      },
      {
        f: 44, root: R(0, 0), pose: Q({
          hips: pitch(16), spine: pitch(2), chest: pitch(0), neck: pitch(-14), head: pitch(6),
          legs: legs([d(0, -0.85, 0.5), d(0, -0.95, 0.3), d(0, -0.7, 0.7)], [d(0, -0.95, 0.3), d(0, -0.98, 0.15), d(0, -0.75, 0.65)], tuckRear, [d(0, -0.85, 0.5), d(0, -0.7, -0.7), d(0, -0.8, 0.2)]),
          tail: { root: d(0, 0.7, -1), tip: d(0, 0.6, -1) },
        }),
      },
    ],
  },
};

// --- the crouch and the plane change ------------------------------------------------------------------------------
// Proposal, not confirmed by Bruno. `animate.ts` brings the body from the stand to the crouch, and from the crouch to the next status.

/** The chest is on the floor between two long front legs. The hind legs stay bent under the high hips, ready to spring. */
const CROUCH_POSE = Q({
  hips: pitch(17), spine: pitch(4), chest: pitch(-8), neck: pitch(26), head: pitch(-32),
  legs: legs(paw(0.3), paw(0.2), paw(0.12), paw(0.02)), tail: { root: d(0, 0.25, -1), tip: d(0, 0.2, -1) },
});
const CROUCH: Clip = {
  clock: 'loop',
  motion: loop('quad crouch', [
    { f: 0, root: R(-0.05, -0.24), pose: CROUCH_POSE },
    { f: 20, root: R(-0.06, -0.225), pose: { ...CROUCH_POSE, hips: pitch(19), neck: pitch(24), tail: { root: d(0.45, 0.2, -1), tip: d(0.7, 0.1, -1) } } },
    { f: 40, root: R(-0.05, -0.24), pose: CROUCH_POSE },
  ]),
};

/**
 * One bound to the side. `side` is 1 to the front plane and -1 to the back plane: the nose goes to the new plane, and the body banks into it.
 * The startup of the rules is the frames 0 to 3, the travel is 3 to 11, and the recovery is 11 to 17.
 */
function planeBound(side: 1 | -1): Clip {
  const yaw = (degrees: number): number => QUAD_YAW - degrees * side;
  return {
    clock: 'span',
    motion: {
      name: `quad plane change to the ${side === 1 ? 'front' : 'back'}`,
      keys: [
        { f: 0, root: R(), pose: Q() },
        {
          // It folds down over its hind legs and looks at the new plane.
          f: 3, e: 'out', root: R(-0.08, -0.2, yaw(-10)), pose: Q({
            hips: [['x', -10], ['z', 10 * side]], spine: pitch(14), chest: pitch(8), neck: pitch(8), head: [['x', 4], ['y', -30 * side]],
            legs: legs(paw(0.06), paw(-0.02), paw(0.2), paw(0.12)), tail: { root: d(0, 0.1, -1), tip: d(0, 0.6, -0.8) },
          }),
        },
        {
          // The body is one long line: the front legs reach out, and the hind legs trail.
          f: 7, e: 'out', root: R(0.06, 0.02, yaw(40)), pose: Q({
            hips: [['x', -8], ['z', -20 * side]], spine: pitch(-6), chest: pitch(-6), neck: pitch(26), head: pitch(-8), lift: 0.2,
            legs: legs(
              [d(0, -0.35, 1), d(0, -0.15, 1), d(0, -0.2, 1)], [d(0, -0.55, 0.9), d(0, -0.3, 1), d(0, -0.3, 1)],
              [d(0, -0.45, -1), d(0, -0.3, -1), d(0, -0.6, -0.8)], [d(0, -0.65, -0.9), d(0, -0.45, -1), d(0, -0.7, -0.7)],
            ),
            tail: { root: d(0, 0.15, -1), tip: d(0, 0.1, -1) },
          }),
        },
        {
          // The front paws take the floor, and the hind legs swing in under the belly.
          f: 11, root: R(0.02, -0.14, yaw(22)), pose: Q({
            hips: [['x', 12], ['z', -8 * side]], spine: pitch(12), chest: pitch(4), neck: pitch(4), head: pitch(-6),
            legs: legs(paw(0.12), paw(0.04), paw(0.16, 0.1, 30), paw(0.08, 0.06, 30)), tail: { root: d(0, 0.8, -0.8), tip: d(0, 0.6, -1) },
          }),
        },
        {
          f: 14, root: R(-0.02, -0.12, yaw(4)), pose: Q({
            hips: [['x', -4], ['z', 5 * side]], spine: pitch(8), neck: pitch(12), head: pitch(-4), tail: { root: d(0, 0.3, -1), tip: d(0, -0.4, -1) },
          }),
        },
        { f: 17, root: R(), pose: Q() },
      ],
    },
  };
}

// --- hits -------------------------------------------------------------------------------------------------------

/** The head snaps up and to the side, and the front paws leave the floor. Then the body drops low and stands again. */
const HITSTUN: Clip = {
  clock: 'left',
  motion: {
    name: 'quad hitstun',
    keys: [
      {
        f: 0, root: R(-0.13, -0.09), pose: Q({
          hips: pitch(-15), spine: pitch(-3), chest: pitch(-6), neck: [['x', -26], ['z', 8]], head: [['x', -16], ['y', -26], ['z', 14]],
          legs: legs(paw(0.16, 0.12, 40), paw(0.02, 0.05, 45), paw(0.07), paw(-0.06)),
          tail: { root: d(0, -0.5, -1), tip: d(0, -0.4, -1) },
        }),
      },
      {
        f: 7, root: R(-0.09, -0.15), pose: Q({
          hips: pitch(5), spine: pitch(7), chest: pitch(5), neck: [['x', 42]], head: [['x', 14], ['y', -10]],
          legs: legs(paw(0.12), paw(0), paw(0.05), paw(-0.07)),
          tail: { root: d(0, 0.1, -1), tip: d(0, -0.7, -1) },
        }),
      },
      { f: 12, root: R(), pose: Q() },
    ],
  },
};

/** The guard goes back and down, and the paws stay. */
const BLOCKSTUN: Clip = {
  clock: 'left',
  motion: {
    name: 'quad blockstun',
    keys: [
      {
        f: 0, root: R(-0.15, -0.16), pose: {
          ...GUARD_POSE, hips: pitch(-3), spine: pitch(7), chest: pitch(6), neck: pitch(56), head: pitch(14),
          legs: legs(paw(0.1), paw(0.02), paw(0.02), paw(-0.1)), tail: { root: d(0, 1, -0.1), tip: d(0, 0, 1) },
        },
      },
      { f: 8, root: GUARD_ROOT, pose: GUARD_POSE },
    ],
  },
};

/** Limp legs on a body that lies on its left side. The belly shows to the camera. */
const limp = (front: number, rear: number): Legs => legs(
  [d(0, -0.7, front), d(0, -0.85, front * 0.6), d(0, -0.75, front * 0.3)],
  [d(-0.25, -0.75, front * 0.5), d(-0.1, -0.7, -0.6 * front), d(0, -0.95, 0)],
  [d(0, -0.7, -rear), d(0, -0.8, -rear * 0.9), d(0, -0.85, -0.2)],
  [d(-0.25, -0.75, -rear * 0.3), d(-0.1, -0.7, -rear), d(0, -0.9, 0)],
);

/** The hit throws the front up. The body turns on its side in the air, with the belly to the camera. */
const LAUNCHED: Clip = {
  clock: 'flight',
  motion: {
    name: 'quad launched',
    keys: [
      {
        f: 0, root: R(-0.1, 0.02), pose: Q({
          hips: pitch(-46), spine: pitch(-8), chest: pitch(-8), neck: pitch(-22), head: pitch(-18),
          legs: legs(reachForward, [d(0, -0.2, 1), d(0, -0.8, 0.6), d(0, -0.9, -0.3)], [d(0, -0.9, 0.4), d(0, -0.9, -0.3), d(0, -0.8, 0.4)], pushBack),
          tail: { root: d(0, -0.5, -1), tip: d(0, -0.2, -1) },
        }),
      },
      {
        f: 20, root: R(-0.08, -0.14), pose: Q({
          hips: [['x', -34], ['z', -58]], spine: pitch(8), chest: pitch(6), neck: pitch(-14), head: pitch(-14),
          legs: limp(0.9, 0.8), tail: { root: d(0, -0.4, -1), tip: d(0, -0.8, -0.6) },
        }),
      },
      {
        f: 44, root: R(-0.06, -0.34), pose: Q({
          hips: [['x', 6], ['z', -84]], spine: pitch(10), chest: pitch(8), neck: pitch(-8), head: pitch(-10),
          legs: limp(0.7, 0.9), tail: { root: d(0, 0.2, -1), tip: d(-0.4, 0.5, -0.8) },
        }),
      },
    ],
  },
};

/** Flat on its left side. */
const LYING = Q({
  hips: [['z', -86]], spine: pitch(4), chest: pitch(4), neck: pitch(4), head: [['x', 10], ['z', 6]],
  legs: limp(0.75, 0.75), tail: { root: d(0, -0.1, -1), tip: d(0, -0.6, -0.9) },
});
const KNOCKDOWN: Clip = {
  clock: 'span',
  motion: {
    name: 'quad knockdown',
    keys: [
      { f: 0, root: R(-0.06, -0.34), pose: { ...LYING, hips: [['x', 8], ['z', -80]], neck: pitch(-10), legs: limp(0.7, 0.9), lift: 0.1 } },
      { f: 5, e: 'in', root: R(-0.08, -0.4), pose: { ...LYING, hips: [['x', 3], ['z', -86]], neck: pitch(-6), legs: limp(0.5, 0.5) } },
      { f: 9, e: 'out', root: R(-0.1, -0.4), pose: { ...LYING, hips: [['x', -3], ['z', -78]], legs: limp(1, 1), lift: 0.05 } },
      { f: 14, e: 'in', root: R(-0.12, -0.4), pose: LYING },
      { f: 30, root: R(-0.12, -0.4), pose: LYING },
    ],
  },
};

/** It rolls onto its chest, puts the front paws down, and pushes itself up with the rear legs last. */
const GETUP: Clip = {
  clock: 'span',
  motion: {
    name: 'quad getup',
    keys: [
      { f: 0, root: R(-0.12, -0.4), pose: LYING },
      {
        f: 6, root: R(-0.1, -0.34), pose: Q({
          hips: [['x', -6], ['z', -34]], spine: [['x', 2], ['z', 14]], chest: [['x', -2], ['z', 12]], neck: pitch(-10), head: pitch(16),
          legs: legs(paw(0.2), paw(0.12, 0.04, 20), [d(0.2, -0.5, 0.85), d(0.1, -0.35, -0.95), d(0, -0.6, 0.6)], [d(-0.2, -0.6, 0.8), d(0, -0.4, -0.9), d(0, -0.7, 0.5)]),
          tail: { root: d(0, 0, -1), tip: d(0, -0.2, -1) },
        }),
      },
      {
        f: 13, root: R(-0.05, -0.22), pose: Q({
          hips: pitch(-14), spine: pitch(6), chest: pitch(2), neck: pitch(4), head: pitch(12),
          legs: legs(paw(0.1), paw(0.02), paw(0.12), paw(0.02)),
          tail: { root: d(0, 0.2, -1), tip: d(0, 0.2, -1) },
        }),
      },
      { f: 20, root: R(), pose: Q() },
    ],
  },
};

const DANGLE = legs(
  [w(0.25, -1, 0), w(-0.15, -1, 0), w(0.1, -1, 0)], [w(0.1, -1, 0), w(-0.35, -0.9, 0), w(-0.1, -1, 0)],
  [w(0.35, -0.9, 0), w(-0.3, -0.95, 0), w(0.2, -1, 0)], [w(0.15, -1, 0), w(-0.45, -0.9, 0), w(0.1, -1, 0)],
);
/** The attacker holds it by the scruff: the front goes up with limp paws and the tail tucks in. Then it flies. */
const THROWN: Clip = {
  clock: 'elapsed',
  motion: {
    name: 'quad thrown',
    keys: [
      { f: 0, root: R(0, -0.1), pose: Q({ spine: pitch(8), chest: pitch(6), neck: pitch(16), head: pitch(14), tail: { root: d(0, -0.7, -1), tip: d(0, -1, 0) } }) },
      {
        f: 7, root: R(0.02, -0.06), pose: Q({
          hips: pitch(-38), spine: pitch(10), chest: pitch(8), neck: pitch(24), head: pitch(18), legs: DANGLE, lift: 0.04,
          tail: { root: d(0, -1, -0.5), tip: d(0, -0.8, 0.7) },
        }),
      },
      {
        f: 19, e: 'in', root: R(-0.06, 0), pose: Q({
          hips: [['x', -30], ['z', -40]], spine: pitch(-4), chest: pitch(-4), neck: pitch(-14), head: pitch(-10), legs: limp(0.9, 0.8), lift: 0.3,
          tail: { root: d(0, -0.4, -1), tip: d(0, -0.5, -1) },
        }),
      },
    ],
  },
};

/** `move` shows only for a move that has no clip in `quad-moves.ts`. */
export const QUAD_CLIPS: ClipSet<QuadPose> & { readonly planeBack: Clip } = {
  status: {
    neutral: IDLE,
    dash: RUN,
    backdash: BACKDASH,
    air: AIR,
    guard: GUARD,
    move: { clock: 'elapsed', motion: { name: 'quad move', keys: [{ f: 0, root: R(), pose: Q({ legs: STAND_LEGS }) }] } },
    hitstun: HITSTUN,
    blockstun: BLOCKSTUN,
    launched: LAUNCHED,
    knockdown: KNOCKDOWN,
    getup: GETUP,
    thrown: THROWN,
    plane: planeBound(1),
    // It has no pose of its own yet.
    jumpstart: IDLE,
    crouch: CROUCH,
  },
  planeBack: planeBound(-1),
  walk: WALK,
  guardWalk: GUARD_WALK,
  guardWalkBack: { clock: 'loop', motion: reversed('quad guard walk back', GUARD_WALK.motion) },
};
