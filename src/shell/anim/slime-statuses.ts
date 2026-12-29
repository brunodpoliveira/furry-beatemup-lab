// The clip of each fighter status for the slime. Pure data. Task 0404 wrote these poses for this game.
// The body has no legs. It holds the floor with its base, and it moves by a squash and a stretch.

import type { Turns } from '../rig/sampler.ts';
import { SLIME_STANCE, SLIME_YAW } from '../rig/slime-poses.ts';
import type { SlimeKey, SlimePose } from '../rig/slime-sampler.ts';
import { loop, reversed, type ClipSet, type StatusClip } from './clip.ts';
import { d, w } from './pose.ts';

type Clip = StatusClip<SlimePose>;

const S = (over: Partial<SlimePose> = {}): SlimePose => ({ ...SLIME_STANCE, ...over });
/** The middle of the base, in metres from the place of the fighter. */
const R = (x = 0, y = 0, yaw = SLIME_YAW): SlimeKey['root'] => ({ x, y, yaw });
/** The body leans: the part forward for one part up, at the base and at the top. Below 0, it leans back. */
const lean = (root: number, tip = root): SlimePose['body'] => ({ root: w(root, 1, 0), tip: w(tip, 1, 0) });
/** The bend of a body that turns in the air. It goes with the body: above 0, the top bends to the face. */
const bend = (root: number, tip: number): SlimePose['body'] => ({ root: d(0, 1, root), tip: d(0, 1, tip) });
/** The whole body turns back about its middle, away from the way that it faces on the stage. */
const tumble = (degrees: number): Turns => [['y', 90 - SLIME_YAW], ['x', -degrees], ['y', SLIME_YAW - 90]];

// --- the crawl --------------------------------------------------------------------------------------------------

interface Crawl {
  /** The ticks of one round. In the first half, the base holds the floor. */
  readonly ticks: number;
  /** The base goes from `reach` in front of the body to `reach` behind it while it holds the floor, in metres. */
  readonly reach: number;
  /** The body. `pull` is 1 when the top is the farthest in front of its base, and -1 when the base is under it again. */
  body(pull: number): SlimePose;
}

/** One round: the body stretches to the front over a base that holds the floor. Then the base slides after it, and the body is low. */
function crawl(name: string, { ticks, reach, body }: Crawl): Clip {
  const keyAt = (f: number): SlimeKey => {
    const part = (f % ticks) / ticks;
    const slide = Math.max(0, part * 2 - 1);
    const x = part < 0.5 ? reach * (1 - 4 * part) : reach * (2 * slide * slide * (3 - 2 * slide) - 1);
    return { f, e: 'lin', root: R(x), pose: body(Math.cos(2 * Math.PI * (part - 0.45))) };
  };
  return { clock: 'loop', motion: loop(name, [keyAt(0), ...Array.from({ length: ticks / 2 }, (_, i) => keyAt((i + 1) * 2))]) };
}

/** At the walk speed, one round is 0.52 m. */
const WALK = crawl('slime walk', {
  ticks: 20, reach: 0.13,
  body: (pull) => S({ body: lean(0.1 + 0.16 * pull, 0.16 + 0.34 * pull), grow: 1 + 0.17 * pull, base: 1 - 0.07 * pull }),
});

// --- idle and guard ---------------------------------------------------------------------------------------------

const SWAY: SlimePose['body'] = { ...SLIME_STANCE.body, sway: 4 };
/** It breathes, and its top sways a little. */
const IDLE: Clip = {
  clock: 'loop',
  motion: loop('slime idle', [
    { f: 0, root: R(), pose: S({ body: SWAY }) },
    { f: 16, root: R(), pose: S({ body: SWAY, grow: 0.93, base: 1.02 }) },
    { f: 44, root: R(), pose: S({ body: SWAY, grow: 1.05, base: 0.99 }) },
    { f: 60, root: R(), pose: S({ body: SWAY }) },
  ]),
};

/** It pulls itself down to a hard, wide dome behind a thick rim. The top goes back from the attacker. */
const GUARD_POSE = S({ body: lean(-0.12, -0.42), grow: 0.72, fat: 1.2, base: 1.1, top: 1.25 });
const GUARD: Clip = {
  clock: 'loop',
  motion: loop('slime guard', [
    { f: 0, root: R(-0.03), pose: GUARD_POSE },
    { f: 24, root: R(-0.03), pose: { ...GUARD_POSE, grow: 0.69, fat: 1.22 } },
    { f: 48, root: R(-0.03), pose: GUARD_POSE },
  ]),
};
/** At the speed of the locked walk, one round is 0.37 m. */
const GUARD_WALK = crawl('slime guard walk', {
  ticks: 24, reach: 0.0936,
  body: (pull) => ({ ...GUARD_POSE, body: lean(-0.04 + 0.12 * pull, -0.3 + 0.16 * pull), grow: 0.74 + 0.05 * pull, fat: 1.18 - 0.04 * pull }),
});

// --- the dashes and the jump ------------------------------------------------------------------------------------

/** It throws its top forward and slides after it as a long, low wave. At the end, it swings back up. */
const DASH: Clip = {
  clock: 'span',
  motion: {
    name: 'slime dash',
    keys: [
      { f: 0, root: R(-0.04), pose: S({ body: lean(-0.25, -0.5), grow: 0.7, base: 1.08 }) },
      { f: 4, e: 'out', root: R(-0.12), pose: S({ body: lean(0.75, 2.2), grow: 1.22, fat: 0.88, base: 0.86, top: 0.95 }) },
      { f: 13, e: 'lin', root: R(-0.1), pose: S({ body: lean(0.6, 2.6), grow: 1.12, fat: 0.92, base: 0.9 }) },
      { f: 17, root: R(0.02), pose: S({ body: lean(-0.1, -0.25), grow: 0.8, base: 1.08 }) },
      { f: 20, root: R(), pose: S() },
    ],
  },
};

/** The top falls back, and the base snaps after it in one low skip. */
const BACKDASH: Clip = {
  clock: 'span',
  motion: {
    name: 'slime back dash',
    keys: [
      { f: 0, root: R(0.05), pose: S({ body: lean(0.2, 0.3), grow: 0.72, base: 1.05 }) },
      { f: 3, e: 'out', root: R(0.12), pose: S({ body: lean(-0.6, -1.3), grow: 1.18, base: 0.88 }) },
      { f: 8, root: R(0.02), pose: S({ body: lean(-0.2, 0.25), base: 0.72, lift: 0.09 }) },
      { f: 12, e: 'in', root: R(-0.03), pose: S({ body: lean(-0.05, 0.1), grow: 0.72, base: 1.12 }) },
      { f: 16, root: R(), pose: S() },
    ],
  },
};

/** It leaves the floor as a long drop, is a round ball at the apex, and comes down with an open base. */
const AIR: Clip = {
  clock: 'flight',
  motion: {
    name: 'slime air',
    keys: [
      { f: 0, root: R(), pose: S({ body: lean(0.06, 0.16), grow: 1.42, fat: 0.82, base: 0.76, top: 1.06 }) },
      { f: 12, root: R(), pose: S({ body: lean(0.04, 0.1), grow: 1.16, fat: 0.92, base: 0.76, top: 1.08 }) },
      { f: 22, root: R(), pose: S({ grow: 0.88, fat: 1.08, base: 0.84, top: 1.06 }) },
      { f: 34, root: R(), pose: S({ body: lean(-0.04, -0.1), grow: 1.08, fat: 0.95, base: 0.92, top: 0.92 }) },
      { f: 44, root: R(), pose: S({ body: lean(-0.06, -0.16), grow: 1.22, fat: 0.88, base: 1.02, top: 0.75 }) },
    ],
  },
};

// --- the crouch and the plane change ------------------------------------------------------------------------------
// Proposal, not confirmed by Bruno. `animate.ts` brings the body from the stand to the crouch, and from the crouch to the next status.

/** A flat, wide drop with a thick rim on the floor. The top pushes forward a little, so the face looks at the opponent. */
const CROUCH_POSE = S({ body: lean(0.06, 0.2), grow: 0.6, fat: 1.24, base: 1.34, top: 0.92 });
const CROUCH: Clip = {
  clock: 'loop',
  motion: loop('slime crouch', [
    { f: 0, root: R(), pose: CROUCH_POSE },
    { f: 18, root: R(), pose: { ...CROUCH_POSE, grow: 0.575, fat: 1.27, base: 1.37 } },
    { f: 36, root: R(), pose: CROUCH_POSE },
  ]),
};

/**
 * It throws its top to the new plane, and then it pulls its mass after it. `side` is 1 to the front plane and -1 to the back plane.
 * The startup of the rules is the frames 0 to 3, the travel is 3 to 11, and the recovery is 11 to 17.
 */
function planePull(side: 1 | -1): Clip {
  /** The body leans in the depth: the part to the new plane for one part up, at the base and at the top. */
  const reach = (root: number, tip: number): SlimePose['body'] => ({ root: w(0.1, 1, root * side), tip: w(0.1, 1, tip * side) });
  const yaw = (degrees: number): number => SLIME_YAW - degrees * side;
  return {
    clock: 'span',
    motion: {
      name: `slime plane change to the ${side === 1 ? 'front' : 'back'}`,
      keys: [
        { f: 0, root: R(), pose: S() },
        { f: 3, e: 'out', root: R(0, 0, yaw(-14)), pose: S({ body: reach(-0.3, -0.7), grow: 0.62, base: 1.26 }) },
        { f: 7, e: 'out', root: R(0, 0, yaw(34)), pose: S({ body: reach(0.6, 1.1), grow: 1.62, fat: 0.8, base: 1, top: 1.2 }) },
        { f: 11, root: R(0, 0, yaw(24)), pose: S({ body: reach(0.35, 1.5), grow: 0.86, fat: 1.14, base: 0.72, top: 1.25 }) },
        { f: 14, root: R(0, 0, yaw(6)), pose: S({ body: reach(-0.1, -0.3), grow: 0.74, base: 1.2 }) },
        { f: 17, root: R(), pose: S() },
      ],
    },
  };
}

// --- hits -------------------------------------------------------------------------------------------------------

/** The blow bends the body far back over a base that holds the floor. The body swings to the front, and then it stands. */
const HITSTUN: Clip = {
  clock: 'left',
  motion: {
    name: 'slime hitstun',
    keys: [
      { f: 0, root: R(-0.05, 0, SLIME_YAW - 14), pose: S({ body: lean(-0.35, -2.4), grow: 1.08, fat: 0.94, base: 1.03, top: 1.12 }) },
      { f: 6, root: R(-0.02), pose: S({ body: lean(0.18, 0.7), grow: 0.84, base: 1.05 }) },
      { f: 10, root: R(), pose: S({ body: lean(-0.05, -0.18), grow: 1.06 }) },
      { f: 13, root: R(), pose: S() },
    ],
  },
};

/** The dome goes flat under the blow, and it rises to the guard again. */
const BLOCKSTUN: Clip = {
  clock: 'left',
  motion: {
    name: 'slime blockstun',
    keys: [
      { f: 0, root: R(-0.1), pose: { ...GUARD_POSE, body: lean(-0.3, -0.9), grow: 0.55, fat: 1.32, base: 1.16 } },
      { f: 8, root: R(-0.03), pose: GUARD_POSE },
    ],
  },
};

/** It flies as a torn drop with its base in front, and turns back over its middle. It comes down on its top. */
const LAUNCHED: Clip = {
  clock: 'flight',
  motion: {
    name: 'slime launched',
    keys: [
      { f: 0, root: R(), pose: S({ turn: tumble(38), body: bend(-0.2, 0.5), grow: 1.26, fat: 0.86, base: 0.68, top: 1.1 }) },
      { f: 20, root: R(), pose: S({ turn: tumble(92), body: bend(0.15, 0.7), grow: 1.02, base: 0.6, top: 1.05 }) },
      { f: 44, root: R(), pose: S({ turn: tumble(158), body: bend(0, -0.35), grow: 1.12, base: 0.72, top: 0.95 }) },
    ],
  },
};

/** A flat puddle. */
const PUDDLE = S({ body: lean(-0.15, -0.5), grow: 0.3, fat: 1.28, base: 1.3 });
/** The splash: it goes wide and flat at once, one wave goes back up, and the puddle comes to rest. */
const KNOCKDOWN: Clip = {
  clock: 'span',
  motion: {
    name: 'slime knockdown',
    keys: [
      { f: 0, root: R(), pose: S({ body: lean(-0.4, -1), grow: 0.62, base: 1.1 }) },
      { f: 4, e: 'out', root: R(), pose: { ...PUDDLE, grow: 0.2, fat: 1.42, base: 1.45 } },
      { f: 10, root: R(), pose: { ...PUDDLE, grow: 0.42, fat: 1.16, base: 1.22 } },
      { f: 16, root: R(), pose: { ...PUDDLE, grow: 0.26, fat: 1.32, base: 1.34 } },
      { f: 22, root: R(), pose: PUDDLE },
      { f: 30, root: R(), pose: PUDDLE },
    ],
  },
};

/** The puddle pulls itself together, shoots up too high, and settles. */
const GETUP: Clip = {
  clock: 'span',
  motion: {
    name: 'slime getup',
    keys: [
      { f: 0, root: R(), pose: PUDDLE },
      { f: 5, root: R(), pose: S({ body: lean(0, 0.1), grow: 0.36, fat: 1.2, base: 1.05 }) },
      { f: 12, e: 'out', root: R(), pose: S({ body: lean(0.04, 0.1), grow: 1.24, base: 0.84 }) },
      { f: 16, root: R(), pose: S({ grow: 0.88, base: 1.04 }) },
      { f: 20, root: R(), pose: S() },
    ],
  },
};

/** The attacker lifts it by the top: it hangs as a long drop with a small base. Then it flies. */
const THROWN: Clip = {
  clock: 'elapsed',
  motion: {
    name: 'slime thrown',
    keys: [
      { f: 0, root: R(), pose: S({ body: lean(-0.1, 0.4), grow: 0.85, base: 0.95 }) },
      { f: 7, root: R(0.02), pose: S({ body: lean(0.1, 0.3), grow: 1.4, fat: 0.82, base: 0.6, top: 0.8, lift: 0.08 }) },
      { f: 19, e: 'in', root: R(-0.05), pose: S({ turn: tumble(70), body: bend(0.1, 0.6), grow: 1.12, base: 0.65, lift: 0.3 }) },
    ],
  },
};

/** `move` shows only for a move with no clip. The clips of the moves are in `slime-moves.ts`. */
export const SLIME_CLIPS: ClipSet<SlimePose> & { readonly planeBack: Clip } = {
  status: {
    neutral: IDLE,
    dash: DASH,
    backdash: BACKDASH,
    air: AIR,
    guard: GUARD,
    move: { clock: 'elapsed', motion: { name: 'slime move', keys: [{ f: 0, root: R(), pose: S() }] } },
    hitstun: HITSTUN,
    blockstun: BLOCKSTUN,
    launched: LAUNCHED,
    knockdown: KNOCKDOWN,
    getup: GETUP,
    thrown: THROWN,
    plane: planePull(1),
    // It has no pose of its own yet.
    jumpstart: IDLE,
    crouch: CROUCH,
  },
  planeBack: planePull(-1),
  walk: WALK,
  guardWalk: GUARD_WALK,
  guardWalkBack: { clock: 'loop', motion: reversed('slime guard walk back', GUARD_WALK.motion) },
};
