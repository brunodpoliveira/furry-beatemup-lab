// The clip of each fighter status. Pure data. Task 0202 wrote these poses for this game.

import type { FighterStatus } from '../../core/index.ts';
import type { Direction, Key, Pose, Turns } from '../rig/sampler.ts';
import { loop, reversed, type FlightClips, type StatusClip } from './clip.ts';
import { d, P, R, w } from './pose.ts';

// --- idle and walk ----------------------------------------------------------------------------------------------

const IDLE: StatusClip = {
  clock: 'loop',
  motion: loop('idle', [
    { f: 0, root: R(), pose: P() },
    {
      f: 26, root: R(0.015), pose: P({
        spine: [['x', 9]], chest: [['x', 8]], forearmL: d(0.35, 0.6, 0.68), forearmR: d(0.3, 0.78, 0.54),
        thighL: d(0.26, -0.86, 0.42), shinL: d(0.05, -1, -0.2), thighR: d(-0.24, -0.93, -0.08), shinR: d(-0.12, -0.88, -0.46), tail2: d(0.3, 0.1, -1),
      }),
    },
    { f: 52, root: R(), pose: P() },
  ]),
};

/** The arms swing against the legs. `s` is 1 when the left leg is in front. */
const stride = (s: 1 | -1, reach: number): Pose => {
  const front = { thigh: w(0.5 * reach, -0.9, 0), shin: w(0.12 * reach, -1, 0), foot: w(1, 0.2, 0.05) };
  const back = { thigh: w(-0.36 * reach, -0.93, 0), shin: w(-0.75 * reach, -0.75, 0), foot: w(0.7, -0.7, 0.05) };
  const [l, r] = s === 1 ? [front, back] : [back, front];
  return P({
    hips: [['y', -7 * s * reach]], chest: [['x', 5], ['y', 12 * s * reach]], head: [['y', 18]],
    upperArmL: d(0.25, -0.95, 0.1 - 0.3 * s * reach), forearmL: d(0.3, 0.4 - 0.2 * s * reach, 0.8),
    upperArmR: d(-0.3, -0.95, 0.05 + 0.3 * s * reach), forearmR: d(0.25, 0.5 + 0.2 * s * reach, 0.7),
    thighL: l.thigh, shinL: l.shin, footL: l.foot, thighR: r.thigh, shinR: r.shin, footR: r.foot, tail2: d(0.35 * s, 0.1, -1),
  });
};
/** One leg stands straight, and the other passes it with a bent knee. `s` is 1 when the left leg stands. */
const passing = (s: 1 | -1, reach: number): Pose => {
  const stands = { thigh: w(0.04, -1, 0), shin: w(-0.05, -1, 0), foot: w(1, -0.28, 0.05) };
  const swings = { thigh: w(0.42 * reach, -0.9, 0), shin: w(-0.7 * reach, -0.8, 0), foot: w(0.85, -0.5, 0.05) };
  const [l, r] = s === 1 ? [stands, swings] : [swings, stands];
  return P({
    chest: [['x', 5]], head: [['y', 18]],
    upperArmL: d(0.25, -0.95, 0.1), forearmL: d(0.3, 0.4, 0.8), upperArmR: d(-0.3, -0.95, 0.05), forearmR: d(0.25, 0.5, 0.7),
    thighL: l.thigh, shinL: l.shin, footL: l.foot, thighR: r.thigh, shinR: r.shin, footR: r.foot,
  });
};

/** 32 ticks for two steps. At the walk speed that is 1.28 m. */
export const WALK: StatusClip = {
  clock: 'loop',
  motion: loop('walk', [
    { f: 0, root: R(0, 0, 70), pose: stride(1, 1) },
    { f: 8, e: 'lin', root: R(0, 0, 70), pose: passing(1, 1) },
    { f: 16, e: 'lin', root: R(0, 0, 70), pose: stride(-1, 1) },
    { f: 24, e: 'lin', root: R(0, 0, 70), pose: passing(-1, 1) },
    { f: 32, e: 'lin', root: R(0, 0, 70), pose: stride(1, 1) },
  ]),
};

// --- guard ------------------------------------------------------------------------------------------------------

/** Both forearms stand in front of the muzzle, and the tail wraps to the front. */
const GUARD_ARMS: Partial<Pose> = {
  spine: [['x', 12]], chest: [['x', 10], ['y', 6]], neck: [['x', 4]], head: [['x', 8], ['y', 22]],
  upperArmL: w(0.75, -0.55, -0.3), forearmL: w(0.25, 0.95, 0.12), upperArmR: w(0.6, -0.65, 0.3), forearmR: w(0.4, 0.9, -0.2),
};
const GUARD_LEGS: Partial<Pose> = {
  thighL: w(0.6, -0.78, -0.05), shinL: w(-0.22, -0.97, -0.08), footL: w(1, -0.28, 0),
  thighR: w(-0.15, -0.96, 0.12), shinR: w(-0.65, -0.76, -0.05), footR: w(0.65, -0.35, 0.6),
};
const GUARD_POSE = P({ ...GUARD_ARMS, ...GUARD_LEGS, tail2: d(0.7, 0.1, -0.7) });

const GUARD: StatusClip = {
  clock: 'loop',
  motion: loop('guard', [
    { f: 0, root: R(0, 0, 62), pose: GUARD_POSE },
    { f: 24, root: R(0.01, 0, 62), pose: { ...GUARD_POSE, spine: [['x', 14]] } },
    { f: 48, root: R(0, 0, 62), pose: GUARD_POSE },
  ]),
};

const guardStep = (pose: Pose): Pose => ({ ...pose, ...GUARD_ARMS });
/** The steps are short: the walk with the lock has 60% of the speed. */
export const GUARD_WALK: StatusClip = {
  clock: 'loop',
  motion: loop('guard walk', [
    { f: 0, root: R(0, 0, 62), pose: guardStep(stride(1, 0.65)) },
    { f: 8, e: 'lin', root: R(0, 0, 62), pose: guardStep(passing(1, 0.8)) },
    { f: 16, e: 'lin', root: R(0, 0, 62), pose: guardStep(stride(-1, 0.65)) },
    { f: 24, e: 'lin', root: R(0, 0, 62), pose: guardStep(passing(-1, 0.8)) },
    { f: 32, e: 'lin', root: R(0, 0, 62), pose: guardStep(stride(1, 0.65)) },
  ]),
};
export const GUARD_WALK_BACK: StatusClip = { clock: 'loop', motion: reversed('guard walk back', GUARD_WALK.motion) };

// --- dash, back dash and jump -----------------------------------------------------------------------------------

/** A low run on a long stride, with the arms swept back and the muzzle first. */
const DASH_REACH = P({
  spine: [['x', 28]], chest: [['x', 14]], neck: [['x', -20]], head: [['x', -14], ['y', 8]],
  upperArmL: w(-0.6, -0.65, -0.35), forearmL: w(-0.9, -0.2, -0.2), upperArmR: w(-0.7, -0.6, 0.35), forearmR: w(-0.95, -0.1, 0.2),
  thighL: w(0.9, -0.42, 0), shinL: w(0.1, -1, 0), footL: w(1, 0.05, 0),
  thighR: w(-0.6, -0.8, 0), shinR: w(-0.95, -0.35, 0), footR: w(0.2, -1, 0), tail1: d(0, 0.2, -1), tail2: d(0, 0.4, -1),
});
const DASH: StatusClip = {
  clock: 'span',
  motion: {
    name: 'dash',
    keys: [
      { f: 0, root: R(0, 0, 65), pose: P({ ...GUARD_LEGS, spine: [['x', 20]], head: [['y', 15]] }) },
      { f: 3, e: 'out', root: R(0.12, 0.03, 80), pose: DASH_REACH },
      {
        f: 9, e: 'lin', root: R(0.12, 0.05, 82), pose: {
          ...DASH_REACH, thighL: w(-0.1, -1, 0), shinL: w(-0.8, -0.6, 0), footL: w(0.5, -0.85, 0), thighR: w(0.55, -0.8, 0), shinR: w(-0.7, -0.7, 0), footR: w(0.9, -0.4, 0),
        },
      },
      {
        f: 14, e: 'lin', root: R(0.1, 0, 80), pose: {
          ...DASH_REACH, spine: [['x', 16]], thighL: w(-0.55, -0.82, 0), shinL: w(-0.9, -0.45, 0), footL: w(0.3, -0.95, 0),
          thighR: w(0.75, -0.65, 0), shinR: w(0.15, -1, 0), footR: w(1, 0.1, 0),
        },
      },
      { f: 18, root: R(0.03, 0, 62), pose: P({ ...GUARD_LEGS }) },
    ],
  },
};

const BACKDASH: StatusClip = {
  clock: 'span',
  motion: {
    name: 'back dash',
    keys: [
      { f: 0, root: R(0, 0, 60), pose: P({ ...GUARD_LEGS, spine: [['x', 16]] }) },
      {
        f: 3, e: 'out', root: R(-0.05, 0.12, 58), pose: P({
          hips: [['x', -14]], spine: [['x', 14]], chest: [['x', 16]], head: [['y', 24]],
          upperArmL: w(0.9, -0.2, -0.3), forearmL: w(0.8, 0.5, 0), upperArmR: w(0.6, -0.5, 0.5), forearmR: w(0.85, 0.4, 0),
          thighL: w(0.85, -0.5, 0), shinL: w(0.45, -0.9, 0), footL: w(0.9, 0.3, 0), thighR: w(0.35, -0.92, 0.1), shinR: w(-0.55, -0.83, 0), footR: w(0.6, -0.8, 0.1),
        }),
      },
      {
        f: 9, e: 'lin', root: R(-0.04, 0.09, 58), pose: P({
          hips: [['x', -8]], spine: [['x', 14]], chest: [['x', 12]],
          upperArmL: w(0.8, -0.45, -0.3), forearmL: w(0.7, 0.65, 0), upperArmR: w(0.4, -0.7, 0.5), forearmR: w(0.8, 0.5, 0),
          thighL: w(0.6, -0.78, 0), shinL: w(0.1, -1, 0), footL: w(1, -0.1, 0), thighR: w(-0.2, -0.97, 0.1), shinR: w(-0.3, -0.95, 0), footR: w(0.7, -0.7, 0.1),
        }),
      },
      { f: 14, root: R(0, 0, 58), pose: P({ ...GUARD_LEGS }) },
    ],
  },
};

/** The pose of a fighter that is free in the air and starts to fall. A dash in the air and a move that ends in the air go back to it. */
export const DRIFT = P({
  spine: [['x', 18]], upperArmL: w(0.6, -0.1, -0.75), forearmL: w(0.85, 0.35, -0.2), upperArmR: w(-0.3, -0.2, 0.9), forearmR: w(0.5, 0.2, 0.8),
  thighL: w(0.92, -0.35, -0.05), shinL: w(-0.35, -0.93, 0), footL: w(0.7, -0.7, 0), thighR: w(0.6, -0.8, 0.1), shinR: w(-0.75, -0.65, 0), footR: w(0.2, -0.98, 0),
});
export const DRIFT_ROOT = R(0, -0.25, 62);

/** The apex is at the middle of the frames (`flight` clock). */
const AIR: StatusClip = {
  clock: 'flight',
  motion: {
    name: 'air',
    keys: [
      {
        f: 0, root: R(0, 0, 62), pose: P({
          spine: [['x', 2]], chest: [['x', -4]], upperArmL: w(0.6, 0.6, -0.4), forearmL: w(0.4, 0.9, 0), upperArmR: w(0.1, 0.8, 0.5), forearmR: w(0.3, 0.95, 0),
          thighL: w(0.35, -0.94, 0), shinL: w(-0.4, -0.92, 0), footL: w(0.6, -0.8, 0), thighR: w(-0.25, -0.97, 0), shinR: w(-0.35, -0.94, 0), footR: w(0.3, -0.95, 0),
        }),
      },
      {
        f: 12, root: R(0, -0.2, 62), pose: P({
          spine: [['x', 14]], upperArmL: w(0.7, -0.3, -0.5), forearmL: w(0.75, 0.6, 0.2), upperArmR: w(-0.1, -0.6, 0.75), forearmR: w(0.7, 0.4, 0.4),
          thighL: w(0.88, -0.45, -0.05), shinL: w(-0.45, -0.9, 0), footL: w(0.6, -0.8, 0), thighR: w(0.4, -0.9, 0.1), shinR: w(-0.8, -0.6, 0), footR: w(0.1, -1, 0),
        }),
      },
      { f: 24, root: DRIFT_ROOT, pose: DRIFT },
      {
        f: 44, root: R(0, 0, 60), pose: P({
          spine: [['x', 10]], upperArmL: w(0.5, 0.25, -0.8), forearmL: w(0.7, 0.6, -0.3), upperArmR: w(-0.3, 0.2, 0.9), forearmR: w(0.2, 0.7, 0.6),
          thighL: w(0.4, -0.9, 0), shinL: w(-0.05, -1, 0), footL: w(0.9, -0.45, 0), thighR: w(-0.1, -1, 0.05), shinR: w(-0.35, -0.93, 0), footR: w(0.6, -0.8, 0.1),
        }),
      },
    ],
  },
};

/** The body lies on the air as a dart: the head goes first, and the arms and the legs trail. */
const DART = P({
  hips: [['x', 58]], spine: [['x', 6]], chest: [['x', 4]], neck: [['x', -26]], head: [['x', -26], ['y', 6]],
  upperArmL: w(-0.8, 0.05, -0.5), forearmL: w(-0.97, 0.1, -0.2), upperArmR: w(-0.85, 0.1, 0.5), forearmR: w(-0.97, 0.15, 0.2),
  thighL: w(-0.35, -0.9, -0.05), shinL: w(-0.97, -0.1, 0), footL: w(-0.95, -0.3, 0), thighR: w(-0.85, -0.5, 0.05), shinR: w(-1, -0.02, 0), footR: w(-1, -0.1, 0),
});
/** The dash in the air has no step and no floor, so it is not the dash of the ground. */
export const AIR_DASH: StatusClip = {
  clock: 'span',
  motion: {
    name: 'air dash',
    keys: [
      {
        f: 0, root: R(-0.04, -0.2, 66), pose: P({
          hips: [['x', 18]], spine: [['x', 26]], chest: [['x', 12]], head: [['x', -14], ['y', 12]],
          upperArmL: w(0.5, -0.6, -0.6), forearmL: w(0.4, 0.6, -0.4), upperArmR: w(0.3, -0.7, 0.6), forearmR: w(0.4, 0.6, 0.4),
          thighL: w(0.85, -0.5, -0.05), shinL: w(-0.75, -0.65, 0), footL: w(0, -1, 0), thighR: w(0.6, -0.8, 0.1), shinR: w(-0.9, -0.4, 0), footR: w(-0.3, -0.95, 0),
        }),
      },
      { f: 2, e: 'out', root: R(0.1, -0.16, 84), pose: DART },
      { f: 6.5, e: 'lin', root: R(0.12, -0.16, 84), pose: { ...DART, hips: [['x', 52]], thighL: w(-0.15, -0.95, -0.05), shinL: w(-0.9, -0.4, 0) } },
      { f: 9, root: DRIFT_ROOT, pose: DRIFT },
    ],
  },
};
/** The body leans back and pushes the air away in front, with the knees up. */
const RECOIL = P({
  hips: [['x', -30]], spine: [['x', 16]], chest: [['x', 14]], neck: [['x', 6]], head: [['x', 10], ['y', 14]],
  upperArmL: w(0.9, 0.1, -0.35), forearmL: w(0.95, 0.3, 0.05), handL: w(0.5, 0.85, 0), upperArmR: w(0.85, -0.2, 0.4), forearmR: w(0.95, 0.2, 0), handR: w(0.5, 0.85, 0),
  thighL: w(0.95, 0.15, -0.08), shinL: w(0.35, -0.93, 0), footL: w(0.9, 0.3, 0), thighR: w(0.9, -0.35, 0.12), shinR: w(-0.1, -0.99, 0), footR: w(0.8, -0.5, 0),
});
export const AIR_DASH_BACK: StatusClip = {
  clock: 'span',
  motion: {
    name: 'air dash back',
    keys: [
      { f: 0, root: R(0.04, -0.2, 60), pose: { ...DRIFT, spine: [['x', 26]], chest: [['x', 14]] } },
      { f: 2, e: 'out', root: R(-0.06, -0.24, 60), pose: RECOIL },
      { f: 6.5, e: 'lin', root: R(-0.08, -0.24, 60), pose: { ...RECOIL, hips: [['x', -24]], shinL: w(0.1, -0.99, 0) } },
      { f: 9, root: DRIFT_ROOT, pose: DRIFT },
    ],
  },
};

/**
 * A fighter that flies. `ahead` and `up` are the way that it moves: 1, 0 or -1. The legs and the arms trail behind the motion.
 * `lift` is the part of the slow rise and fall of the body, from 0 to 1.
 */
function flying(ahead: number, up: number, lift: number): Omit<Key, 'f'> {
  const lean = ahead > 0 ? 38 : ahead < 0 ? -16 : 6;
  const drag = ahead > 0 ? -0.6 : ahead < 0 ? 0.4 : 0;
  // The knees are straight on the way up. They fold on the way down.
  const fold = 0.28 - 0.26 * up + 0.05 * lift;
  const arms = up > 0
    ? { upper: [-0.2, -0.88, 0.42], fore: [-0.12, -0.97, 0.22] } as const
    : up < 0
      ? { upper: [0, 0.3, 0.95], fore: [0.15, 0.8, 0.58] } as const
      : { upper: [0.12, -0.34, 0.92], fore: [0.5, 0, 0.86] } as const;
  const arm = ([x, y, z]: readonly [number, number, number], side: 1 | -1): Direction => w(x + drag, y - 0.06 * lift, z * side);
  return {
    root: R(0, DRIFT_ROOT.y + 0.05 + 0.03 * lift, ahead > 0 ? 76 : 62),
    pose: P({
      hips: [['x', lean]], spine: [['x', 6 + 2 * lift]], chest: [['x', 2]], neck: [['x', -lean * 0.4]], head: [['x', -lean * 0.4 - 4 * up], ['y', ahead > 0 ? 10 : 22]],
      upperArmL: arm(arms.upper, -1), forearmL: arm(arms.fore, -1), upperArmR: arm(arms.upper, 1), forearmR: arm(arms.fore, 1),
      thighL: w(0.35 + fold + drag, -0.9, -0.06), shinL: w(-0.15 - fold + drag, -0.9, 0), footL: w(drag - fold * 0.5, -1, 0),
      thighR: w(-0.02 + fold * 0.6 + drag, -1, 0.07), shinR: w(-0.2 - fold + drag, -0.92, 0), footR: w(-0.1 + drag - fold * 0.5, -1, 0),
    }),
  };
}
const flightClip = (ahead: number, up: number): StatusClip => ({
  clock: 'loop',
  motion: loop(`flight ${ahead} ${up}`, [{ f: 0, ...flying(ahead, up, 0) }, { f: 22, ...flying(ahead, up, 1) }, { f: 44, ...flying(ahead, up, 0) }]),
});
/** The pose of a flight that starts, or that stays at its place. */
export const HOVER = flying(0, 0, 0);
export const FLIGHT: FlightClips = {
  back: { down: flightClip(-1, -1), level: flightClip(-1, 0), up: flightClip(-1, 1) },
  still: { down: flightClip(0, -1), level: flightClip(0, 0), up: flightClip(0, 1) },
  ahead: { down: flightClip(1, -1), level: flightClip(1, 0), up: flightClip(1, 1) },
};

// --- the crouch and the plane change ------------------------------------------------------------------------------
// Proposal, not confirmed by Bruno. `animate.ts` brings the body from the stand to the crouch, and from the crouch to the next status.

/** A deep squat on a wide base: the near hand is at the floor in front, the far arm goes back as a wing, and the muzzle points at the opponent. */
const CROUCH_POSE = P({
  hips: [['x', 26]], spine: [['x', 26]], chest: [['x', 22], ['y', -10]], neck: [['x', -30]], head: [['x', -28], ['y', 24]],
  upperArmL: w(-0.75, 0.55, -0.4), forearmL: w(-0.8, 0.6, -0.1), upperArmR: w(0.3, -0.92, 0.25), forearmR: w(0.12, -0.99, 0.05), handR: w(0.7, -0.7, 0.1),
  thighL: w(0.94, 0.06, -0.2), shinL: w(-0.2, -0.97, 0), footL: w(1, -0.28, 0),
  // The model has its tail on the hips and on this thigh. So the thigh stays near the line of the hips, or the tail goes under the floor.
  thighR: w(-0.05, -0.8, 0.4), shinR: w(-1, 0.02, 0), footR: w(-0.9, -0.4, 0.1), tail1: w(-1, 0.1, 0.1), tail2: w(-0.9, 0.5, 0.1),
});
/** On the ground, the floor rule sets the height of the hips. In the air, the root y keeps the start of a jump at that height. */
const CROUCH_ROOT = R(-0.04, -0.5, 60);
const CROUCH: StatusClip = {
  clock: 'loop',
  motion: loop('crouch', [
    { f: 0, root: CROUCH_ROOT, pose: CROUCH_POSE },
    { f: 24, root: R(-0.03, -0.5, 60), pose: { ...CROUCH_POSE, spine: [['x', 29]], upperArmL: w(-0.75, 0.62, -0.4), tail2: w(-0.9, 0.3, 0.3) } },
    { f: 48, root: CROUCH_ROOT, pose: CROUCH_POSE },
  ]),
};

/** The hips lean in degrees. Above 0, `depth` leans the top to the camera, and `ahead` leans it to the way that the fighter faces. */
const leanTo = (depth: number, yaw: number, ahead: number): Turns => [['y', -yaw], ['x', depth], ['y', 90], ['x', ahead], ['y', yaw - 90]];

type Leg = readonly [thigh: Direction, shin: Direction, foot: Direction];
/**
 * A side step with a turn of the body. `side` is 1 to the front plane and -1 to the back plane, and the leg of that side leads.
 * To the front, the chest opens to the camera. To the back, the back turns to it.
 * The startup of the rules is the frames 0 to 3, the travel is 3 to 11, and the recovery is 11 to 17.
 */
function planeStep(side: 1 | -1): StatusClip {
  const front = side === 1;
  const legs = (lead: Leg, trail: Leg): Pick<Pose, 'thighL' | 'shinL' | 'footL' | 'thighR' | 'shinR' | 'footR'> => {
    const [l, r] = front ? [trail, lead] : [lead, trail];
    return { thighL: l[0], shinL: l[1], footL: l[2], thighR: r[0], shinR: r[1], footR: r[2] };
  };
  const [windYaw, openYaw, landYaw] = front ? [86, 8, 24] : [28, 136, 112];
  return {
    clock: 'span',
    motion: {
      name: `plane change to the ${front ? 'front' : 'back'}`,
      keys: [
        { f: 0, root: R(), pose: P() },
        {
          // It coils away from the new plane, with both fists at the hip.
          f: 3, e: 'out', root: R(-0.03, 0, windYaw), pose: P({
            hips: leanTo(-14 * side, windYaw, 10), spine: [['x', 14]], chest: [['x', 12], ['y', -14 * side]], head: [['x', -10], ['y', -30 * side]],
            upperArmL: w(-0.45, -0.8, -0.4 * side), forearmL: w(0.55, -0.15, -0.8 * side), upperArmR: w(-0.2, -0.85, -0.45 * side), forearmR: w(0.7, 0.1, -0.7 * side),
            ...legs([w(0.62, -0.75, 0.15 * side), w(-0.6, -0.8, 0), w(0.8, -0.5, 0.2 * side)], [w(0.5, -0.8, -0.3 * side), w(-0.7, -0.7, 0), w(0.9, -0.35, 0)]),
          }),
        },
        {
          // One long stride through the depth: the arms open wide, and the rear leg is one straight line.
          f: 7, e: 'out', root: R(0.02, 0.07, openYaw), pose: P({
            hips: leanTo(24 * side, openYaw, 6), spine: [['x', -6]], chest: [['x', -8]], neck: [['x', 4]], head: [['x', 4], ['y', front ? 22 : -34]],
            ...(front
              ? { upperArmL: w(0.9, 0.3, 0.2), forearmL: w(0.8, 0.6, 0.2), upperArmR: w(-0.95, 0.25, 0.1), forearmR: w(-0.9, -0.3, 0.2) }
              : { upperArmL: w(0.9, 0.3, -0.3), forearmL: w(0.75, 0.65, -0.2), upperArmR: w(-0.9, 0.3, 0.1), forearmR: w(-0.95, -0.25, 0.1) }),
            ...legs(
              [w(0.55, -0.62, 0.65 * side), w(0.2, -0.95, 0.25 * side), w(0.8, 0.1, 0.5 * side)],
              [w(-0.55, -0.75, -0.55 * side), w(-0.7, -0.62, -0.45 * side), w(-0.1, -1, -0.2 * side)],
            ),
          }),
        },
        {
          // The lead foot takes the floor, and the body sinks on it.
          f: 11, root: R(0.02, 0, landYaw), pose: P({
            hips: leanTo(12 * side, landYaw, 12), spine: [['x', 16]], chest: [['x', 10]], head: [['x', -10], ['y', 20 * side]],
            upperArmL: w(0.5, -0.6, -0.55), forearmL: w(0.85, 0.15, -0.3), upperArmR: w(-0.55, -0.55, 0.6), forearmR: w(0.2, -0.6, 0.75),
            ...legs([w(0.7, -0.62, 0.25 * side), w(-0.45, -0.9, 0), w(1, -0.28, 0.1 * side)], [w(-0.3, -0.85, -0.4 * side), w(-0.75, -0.6, -0.2 * side), w(0.5, -0.85, 0)]),
          }),
        },
        { f: 14, root: R(0.01, 0, 58), pose: P({ hips: leanTo(-6 * side, 58, 4), ...GUARD_LEGS, spine: [['x', 12]] }) },
        { f: 17, root: R(), pose: P() },
      ],
    },
  };
}
export const PLANE_BACK = planeStep(-1);

// --- hits -------------------------------------------------------------------------------------------------------

/** The head snaps back and the arms open. Each new hit starts it again, because the clock is `left`. */
const HITSTUN: StatusClip = {
  clock: 'left',
  motion: {
    name: 'hitstun',
    keys: [
      {
        f: 0, root: R(-0.12, 0, 48), pose: P({
          hips: [['x', -12]], spine: [['x', -20]], chest: [['x', -18], ['y', -10]], neck: [['x', -18]], head: [['x', -26], ['y', 18], ['z', 10]],
          upperArmL: w(0.65, -0.35, -0.65), forearmL: w(0.8, 0.45, -0.4), upperArmR: w(-0.2, -0.55, 0.8), forearmR: w(0.55, -0.1, 0.8),
          thighL: w(0.55, -0.83, 0), shinL: w(0.15, -1, 0), footL: w(0.95, 0.15, 0), thighR: w(-0.1, -0.97, 0.12), shinR: w(-0.7, -0.72, 0), footR: w(0.6, -0.4, 0.6),
        }),
      },
      {
        f: 7, root: R(-0.08, 0, 50), pose: P({
          spine: [['x', 20]], chest: [['x', 16], ['y', -4]], neck: [['x', 6]], head: [['x', 14], ['y', 22]],
          upperArmL: w(0.45, -0.85, -0.2), forearmL: w(0.7, -0.1, 0.5), upperArmR: w(0.2, -0.95, 0.3), forearmR: w(0.85, 0.05, -0.1),
          ...GUARD_LEGS,
        }),
      },
      { f: 12, root: R(), pose: P() },
    ],
  },
};

const BLOCKSTUN: StatusClip = {
  clock: 'left',
  motion: {
    name: 'blockstun',
    keys: [
      {
        f: 0, root: R(-0.1, 0, 60), pose: {
          ...GUARD_POSE, hips: [['x', -10]], spine: [['x', 20]], chest: [['x', 18], ['y', 6]], head: [['x', 14], ['y', 22]],
          upperArmL: w(0.6, -0.7, -0.3), forearmL: w(-0.1, 0.98, 0.12), upperArmR: w(0.45, -0.8, 0.3), forearmR: w(0.1, 0.98, -0.2),
          thighL: w(0.75, -0.65, -0.05), shinL: w(0.12, -1, 0), thighR: w(0.05, -1, 0.12), shinR: w(-0.7, -0.7, -0.05),
        },
      },
      { f: 8, root: R(0, 0, 62), pose: GUARD_POSE },
    ],
  },
};

const LIMP: Partial<Pose> = { neck: [['x', -10]], head: [['x', -14], ['y', 12]] };
/** It flies on its back, away from the front. */
const LAUNCHED: StatusClip = {
  clock: 'flight',
  motion: {
    name: 'launched',
    keys: [
      {
        f: 0, root: R(-0.05, 0.02, 60), pose: P({
          ...LIMP, hips: [['x', -30]], spine: [['x', -14]], chest: [['x', -16]],
          upperArmL: w(0.4, 0.75, -0.5), forearmL: w(0.7, 0.6, -0.2), upperArmR: w(-0.1, 0.8, 0.6), forearmR: w(0.4, 0.85, 0.3),
          thighL: w(0.6, -0.8, 0), shinL: w(0.2, -0.98, 0), footL: w(0.6, -0.8, 0), thighR: w(0.2, -0.97, 0.1), shinR: w(-0.3, -0.95, 0), footR: w(0.3, -0.95, 0),
        }),
      },
      {
        f: 20, root: R(-0.05, -0.3, 68), pose: P({
          ...LIMP, hips: [['x', -72]], spine: [['x', 6]], chest: [['x', 4]],
          upperArmL: w(0.35, 0.75, -0.55), forearmL: w(0.65, 0.7, 0), upperArmR: w(0.05, 0.6, 0.8), forearmR: w(0.4, 0.85, 0.2),
          thighL: w(0.75, 0.6, -0.1), shinL: w(0.9, -0.4, 0), footL: w(0.9, 0.3, 0), thighR: w(0.9, 0.2, 0.15), shinR: w(0.55, -0.8, 0), footR: w(0.8, -0.3, 0),
        }),
      },
      {
        f: 44, root: R(-0.05, -0.62, 72), pose: P({
          ...LIMP, hips: [['x', -92]], spine: [['x', 8]], chest: [['x', 6]],
          upperArmL: w(-0.4, 0.6, -0.7), forearmL: w(-0.2, 0.95, 0), upperArmR: w(-0.5, 0.35, 0.8), forearmR: w(-0.2, 0.9, 0.4),
          thighL: w(0.7, 0.7, -0.1), shinL: w(0.95, 0.1, 0), footL: w(0.6, 0.8, 0), thighR: w(0.85, 0.5, 0.15), shinR: w(0.85, -0.45, 0), footR: w(0.8, 0.5, 0),
        }),
      },
    ],
  },
};

/** Flat on the back. */
const LYING = P({
  hips: [['x', -90]], spine: [['x', 0]], chest: [['x', 2]], neck: [['x', 0]], head: [['x', 6], ['y', 20]],
  upperArmL: w(-0.3, 0.05, -0.95), forearmL: w(-0.8, -0.05, -0.6), upperArmR: w(0.25, -0.12, 0.95), forearmR: w(0.75, -0.05, 0.6),
  thighL: w(0.8, 0.6, -0.1), shinL: w(0.6, -0.8, 0), footL: w(0.95, -0.2, 0), thighR: w(1, 0.02, 0.15), shinR: w(1, -0.05, 0.05), footR: w(0.6, 0.6, 0.5),
});
const KNOCKDOWN: StatusClip = {
  clock: 'span',
  motion: {
    name: 'knockdown',
    keys: [
      {
        f: 0, root: R(-0.05, 0.14, 72), pose: {
          ...LYING, hips: [['x', -74]], spine: [['x', 14]], chest: [['x', 10]], upperArmL: w(-0.2, 0.75, -0.65), forearmL: w(0.1, 0.95, 0), upperArmR: w(0, 0.6, 0.8), forearmR: w(0.2, 0.9, 0.3),
          thighL: w(0.7, 0.7, -0.1), shinL: w(0.9, 0.2, 0), thighR: w(0.8, 0.55, 0.15), shinR: w(0.9, -0.3, 0),
        },
      },
      { f: 5, e: 'in', root: R(-0.1, 0, 74), pose: { ...LYING, head: [['x', -8], ['y', 20]], thighL: w(0.75, 0.65, -0.1), shinL: w(0.95, 0.3, 0), thighR: w(0.85, 0.5, 0.15), shinR: w(0.95, 0.25, 0) } },
      { f: 9, e: 'out', root: R(-0.12, 0.05, 74), pose: { ...LYING, spine: [['x', 10]], thighL: w(0.8, 0.55, -0.1), shinL: w(0.8, -0.5, 0) } },
      { f: 14, e: 'in', root: R(-0.14, 0, 74), pose: LYING },
      { f: 30, root: R(-0.14, 0, 74), pose: LYING },
    ],
  },
};

const GETUP: StatusClip = {
  clock: 'span',
  motion: {
    name: 'getup',
    keys: [
      { f: 0, root: R(-0.14, 0, 74), pose: LYING },
      {
        // It sits up on the near hand, with one foot under the body.
        f: 7, root: R(-0.1, 0, 66), pose: P({
          hips: [['x', -34]], spine: [['x', 26]], chest: [['x', 20]], neck: [['x', 8]], head: [['x', 6], ['y', 20]],
          upperArmL: w(0.75, -0.3, -0.5), forearmL: w(0.9, 0.2, 0), upperArmR: w(-0.55, -0.75, 0.35), forearmR: w(-0.2, -0.97, 0.1),
          thighL: w(0.75, 0.62, -0.1), shinL: w(0.15, -1, 0), footL: w(1, -0.25, 0), thighR: w(0.92, 0.2, 0.3), shinR: w(-0.3, -0.75, 0.5), footR: w(0.6, -0.6, 0.5),
        }),
      },
      {
        f: 14, root: R(0, 0, 62), pose: P({
          spine: [['x', 32]], chest: [['x', 18]], neck: [['x', -10]], head: [['x', -8], ['y', 20]],
          upperArmL: w(0.6, -0.75, -0.2), forearmL: w(0.75, 0.4, 0.3), upperArmR: w(0.15, -0.95, 0.3), forearmR: w(0.75, -0.3, 0.2),
          thighL: w(0.9, -0.42, -0.05), shinL: w(-0.4, -0.92, 0), footL: w(1, -0.28, 0), thighR: w(0.35, -0.93, 0.15), shinR: w(-0.93, -0.38, 0), footR: w(0.5, -0.85, 0.2),
        }),
      },
      { f: 20, root: R(), pose: P() },
    ],
  },
};

/**
 * The attacker holds it by the scruff: it hangs with its chin down, then it goes up. The trunk stays near upright.
 * A hold place is 0.6 m from the attacker, so a trunk that folds forward goes into the body of the attacker.
 */
const THROWN: StatusClip = {
  clock: 'elapsed',
  motion: {
    name: 'thrown',
    keys: [
      {
        f: 0, root: R(0, 0, 62), pose: P({
          spine: [['x', 4]], chest: [['x', 4]], neck: [['x', 6]], head: [['x', 6], ['y', 16]],
          upperArmL: w(0.2, -0.85, -0.45), forearmL: w(0.4, -0.85, 0), upperArmR: w(0.1, -0.85, 0.5), forearmR: w(0.3, -0.9, 0.2), ...GUARD_LEGS,
        }),
      },
      {
        f: 7, root: R(0, 0.05, 74), pose: P({
          hips: [['x', -6]], spine: [['x', 2]], chest: [['x', 4]], neck: [['x', 10]], head: [['x', 12], ['y', 8]],
          upperArmL: w(0.35, -0.92, -0.2), forearmL: w(0.15, -1, 0), upperArmR: w(0.3, -0.92, 0.25), forearmR: w(0.05, -1, 0),
          thighL: w(0.35, -0.93, -0.05), shinL: w(-0.4, -0.9, 0), footL: w(0.3, -0.95, 0), thighR: w(0.05, -1, 0.1), shinR: w(-0.45, -0.88, 0), footR: w(0.1, -1, 0),
        }),
      },
      {
        f: 19, e: 'in', root: R(-0.05, 0.3, 66), pose: P({
          ...LIMP, hips: [['x', -24]], spine: [['x', -6]], chest: [['x', -8]],
          upperArmL: w(0.5, 0.6, -0.6), forearmL: w(0.7, 0.6, -0.2), upperArmR: w(0, 0.7, 0.7), forearmR: w(0.5, 0.8, 0.3),
          thighL: w(0.65, -0.75, 0), shinL: w(0.15, -1, 0), footL: w(0.5, -0.85, 0), thighR: w(0.3, -0.95, 0.1), shinR: w(-0.3, -0.95, 0), footR: w(0.3, -0.95, 0),
        }),
      },
    ],
  },
};

/** `move` shows only for a move that has no clip of its own. A test proves that no move of the content needs it. */
export const STATUS_CLIPS: Readonly<Record<FighterStatus, StatusClip>> = {
  neutral: IDLE,
  dash: DASH,
  backdash: BACKDASH,
  air: AIR,
  guard: GUARD,
  move: { clock: 'elapsed', motion: { name: 'move', keys: [{ f: 0, root: R(), pose: P() }] } },
  hitstun: HITSTUN,
  blockstun: BLOCKSTUN,
  launched: LAUNCHED,
  knockdown: KNOCKDOWN,
  getup: GETUP,
  thrown: THROWN,
  plane: planeStep(1),
  // It has no pose of its own yet.
  jumpstart: IDLE,
  crouch: CROUCH,
};
