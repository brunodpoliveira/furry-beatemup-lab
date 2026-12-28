// The clip of each fighter status for the tentacle creature. Pure data. Task 0405 wrote these poses for this game.
// The four legs hold the floor with their tips, and the core hangs between them. The two arms show what the creature feels.
// `armL` is on the far side when the fighter faces right, and `armR` is near the camera.

import { STAND_TIPS, TENTACLE_STANCE, TENTACLE_YAW } from '../rig/tentacle-poses.ts';
import type { FreePose, PlantedPose, TentacleKey, TentaclePose } from '../rig/tentacle-sampler.ts';
import type { LegChain } from '../rig/tentacle-skeleton.ts';
import type { Triple } from '../rig/math.ts';
import type { Turns } from '../rig/sampler.ts';
import { loop, reversed, type ClipSet, type StatusClip } from './clip.ts';
import { w } from './pose.ts';

type Clip = StatusClip<TentaclePose>;
type Legs = Pick<TentaclePose, LegChain>;
type Arms = Pick<TentaclePose, 'armL' | 'armR'>;

const T = (over: Partial<TentaclePose> = {}): TentaclePose => ({ ...TENTACLE_STANCE, ...over });
/** The hips, in metres from their place in the stand. */
const R = (x = 0, y = 0, yaw = TENTACLE_YAW): TentacleKey['root'] => ({ x, y, yaw });
/** The core turns along the stage. Above 0, its top goes to the front. */
const tilt = (degrees: number): Turns => [['y', 90 - TENTACLE_YAW], ['x', degrees], ['y', TENTACLE_YAW - 90]];

/** A leg tip at a place from its place in the stand. */
const step = (leg: LegChain, x: number, y = 0): PlantedPose => {
  const [sx, sy, sz] = STAND_TIPS[leg];
  return { plant: [sx + x, sy + y, sz] };
};
/** The four tips on the floor. `wide` is the factor of their distance from the middle, and `x` moves all of them. */
function stance(wide = 1, x = 0): Legs {
  const tip = (leg: LegChain): PlantedPose => {
    const [sx, , sz] = STAND_TIPS[leg];
    return { plant: [sx * wide + x, 0, sz * wide] };
  };
  return { legFL: tip('legFL'), legFR: tip('legFR'), legBL: tip('legBL'), legBR: tip('legBR') };
}
/** A chain that holds nothing, from its direction at the core to its direction at the tip. The directions are on the stage. */
const free = (root: Triple, tip: Triple, grow = 1): FreePose => ({ root: w(...root), tip: w(...tip), grow });
/** The two arms in one shape. `out` moves the far arm away from the camera, and the near arm to it. */
const arms = ([rx, ry]: readonly [number, number], [tx, ty]: readonly [number, number], out = 0.3, sway = 0): Arms => ({
  armL: { root: w(rx, ry, -out), tip: w(tx, ty, -out / 2), sway },
  armR: { root: w(rx, ry, out), tip: w(tx, ty, out / 2), sway },
});

// --- the gaits --------------------------------------------------------------------------------------------------

interface Gait {
  /** The ticks of one round. */
  readonly ticks: number;
  /** The part of the round that a tip holds the floor. */
  readonly hold: number;
  /** A tip goes from `reach` in front of its place to `reach` behind it while it holds the floor, in metres. */
  readonly reach: number;
  /** The height of a tip at the middle of its swing. */
  readonly height: number;
  /** The body at a part of the round, from 0 to 1. */
  body(part: number): { root: TentacleKey['root']; pose: Omit<TentaclePose, LegChain> };
}

/** The part of the round at which each tip takes the floor. A front leg and the back leg of the other side go nearly together. */
const TOUCH: Readonly<Record<LegChain, number>> = { legFL: 0, legBR: 0.1, legFR: 0.5, legBL: 0.6 };

const wrap = (v: number): number => v - Math.floor(v);
/** A wave with the value 1 at `top`. */
const wave = (part: number, top: number): number => Math.cos(2 * Math.PI * (part - top));

function tipAt({ hold, reach, height }: Gait, leg: LegChain, part: number): PlantedPose {
  const own = wrap(part - TOUCH[leg]);
  if (own < hold) return step(leg, reach * (1 - (2 * own) / hold));
  const t = (own - hold) / (1 - hold);
  return step(leg, reach * (2 * t * t * (3 - 2 * t) - 1), height * Math.sin(Math.PI * t));
}

/** One round of a gait, with a key on every second tick. */
function gait(name: string, g: Gait): Clip {
  const keyAt = (f: number): TentacleKey => {
    const part = wrap(f / g.ticks);
    const { root, pose } = g.body(part);
    const tip = (leg: LegChain): PlantedPose => tipAt(g, leg, part);
    return { f, e: 'lin', root, pose: { ...pose, legFL: tip('legFL'), legFR: tip('legFR'), legBL: tip('legBL'), legBR: tip('legBR') } };
  };
  const rest = Array.from({ length: g.ticks / 2 }, (_, i) => keyAt((i + 1) * 2));
  return { clock: 'loop', motion: loop(name, [keyAt(0), ...rest]) };
}

/** The core rolls over the legs, and the arms feel the way in front in turns. At the walk speed, one round is 0.8 m. */
const WALK = gait('tentacle walk', {
  ticks: 20, hold: 0.6, reach: 0.24, height: 0.2,
  body: (part) => ({
    root: R(0.02, -0.05 - 0.025 * wave(2 * part, 0.1)),
    pose: {
      hips: tilt(7 + 3 * wave(2 * part, 0.3)), grow: 1 + 0.03 * wave(2 * part, 0.55),
      armL: free([0.45 + 0.25 * wave(part, 0), 0.85, -0.35], [0.9, -0.35 - 0.35 * wave(part, 0.2), -0.1]),
      armR: free([0.45 + 0.25 * wave(part, 0.5), 0.85, 0.35], [0.9, -0.35 - 0.35 * wave(part, 0.7), 0.1]),
    },
  }),
});

// --- idle and guard ---------------------------------------------------------------------------------------------

/** The core hangs and breathes. The arms sway in the air. */
const IDLE: Clip = {
  clock: 'loop',
  motion: loop('tentacle idle', [
    { f: 0, root: R(), pose: T() },
    { f: 26, root: R(0.02, -0.05), pose: T({ hips: tilt(3), grow: 0.96 }) },
    { f: 60, root: R(), pose: T() },
  ]),
};

/** The core goes low behind the two arms. The arms go down in front of the face as a curtain, and the tips roll in. */
const GUARD_ARMS: Arms = {
  armL: free([0.8, 0.75, -0.2], [-0.15, -1, 0.15], 0.9),
  armR: free([0.75, 0.5, 0.6], [0.2, -1, -0.2], 0.9),
};
const GUARD_POSE = T({ ...stance(1.12), ...GUARD_ARMS, hips: tilt(-10), grow: 0.9 });
const GUARD: Clip = {
  clock: 'loop',
  motion: loop('tentacle guard', [
    { f: 0, root: R(-0.08, -0.2), pose: GUARD_POSE },
    { f: 24, root: R(-0.085, -0.225), pose: { ...GUARD_POSE, grow: 0.88 } },
    { f: 48, root: R(-0.08, -0.2), pose: GUARD_POSE },
  ]),
};
/** At the speed of the locked walk, one round is 0.67 m. */
const GUARD_WALK = gait('tentacle guard walk', {
  ticks: 28, hold: 0.65, reach: 0.2184, height: 0.12,
  body: (part) => ({
    root: R(-0.06, -0.19 - 0.015 * wave(2 * part, 0.1)),
    pose: { ...GUARD_ARMS, hips: tilt(-8 + 2 * wave(2 * part, 0.3)), grow: 0.9 },
  }),
});

// --- the dashes and the jump ------------------------------------------------------------------------------------

/** All legs in one bundle behind the core. */
const trail = (y: number, spread: number): Legs => ({
  legFL: free([-0.35, -0.6, -spread], [-1, y, -spread / 2]),
  legFR: free([-0.2, -0.8, spread], [-1, y - 0.15, spread / 2]),
  legBL: free([-1, -0.25, -spread], [-1, y + 0.1, 0]),
  legBR: free([-1, -0.45, spread], [-1, y, 0]),
});

/** It swims over the floor: the legs close behind it with one push, and the core shoots forward. Then the legs open and brake. */
const DASH: Clip = {
  clock: 'span',
  motion: {
    name: 'tentacle dash',
    keys: [
      { f: 0, root: R(-0.08, -0.2), pose: T({ ...arms([-0.2, 1], [0.6, 0.6]), hips: tilt(-6), grow: 0.86 }) },
      { f: 4, e: 'out', root: R(0.1, -0.1), pose: T({ ...trail(-0.05, 0.35), ...arms([-0.4, 0.75], [-1, 0.1], 0.35), hips: tilt(42), grow: 1.14 }) },
      { f: 12, e: 'lin', root: R(0.08, -0.14), pose: T({ ...trail(0.1, 0.2), ...arms([-0.55, 0.6], [-1, -0.1], 0.25), hips: tilt(46), grow: 1.08 }) },
      { f: 16, root: R(0, -0.18), pose: T({ ...stance(1.1, 0.12), ...arms([0.7, 0.7], [1, 0.4]), hips: tilt(-10), grow: 0.9 }) },
      { f: 18, root: R(), pose: T() },
    ],
  },
};

/** The front legs push off, and the core pulls back behind its four tips. The arms stay between it and the opponent. */
const BACKDASH: Clip = {
  clock: 'span',
  motion: {
    name: 'tentacle back dash',
    keys: [
      { f: 0, root: R(0.08, -0.14), pose: T({ hips: tilt(8), grow: 0.92 }) },
      {
        f: 4, e: 'out', root: R(-0.12, -0.04), pose: T({
          hips: tilt(-26), grow: 1.08, ...arms([1, 0.4], [1, -0.2], 0.3),
          legFL: free([0.8, -0.3, -0.4], [0.9, -0.6, -0.1]), legFR: free([0.8, -0.4, 0.4], [0.9, -0.8, 0.1]),
          legBL: step('legBL', -0.14, 0.05), legBR: step('legBR', -0.2, 0.1),
        }),
      },
      { f: 9, root: R(-0.08, -0.2), pose: T({ ...stance(1.1, 0.06), ...arms([0.8, 0.7], [0.9, -0.5]), hips: tilt(-12), grow: 0.88 }) },
      { f: 14, root: R(), pose: T() },
    ],
  },
};

/** The legs push down in one bundle, open as an umbrella at the apex, and reach for the floor on the way down. */
const AIR: Clip = {
  clock: 'flight',
  motion: {
    name: 'tentacle air',
    keys: [
      {
        f: 0, root: R(0, 0.12), pose: T({
          ...arms([0.2, -0.1], [-0.2, -1], 0.7), hips: tilt(8), grow: 1.16,
          legFL: free([0.3, -1, -0.3], [-0.1, -1, 0]), legFR: free([0.35, -1, 0.35], [0, -1, 0.05]),
          legBL: free([-0.35, -1, -0.3], [-0.3, -1, 0]), legBR: free([-0.3, -1, 0.35], [-0.2, -1, 0]),
        }),
      },
      {
        f: 22, root: R(0, -0.1), pose: T({
          ...arms([0.4, 0.8], [0.8, -0.1], 0.6), grow: 0.92,
          legFL: free([0.9, 0.15, -0.6], [0.35, -1, -0.1]), legFR: free([0.8, 0.1, 0.8], [0.25, -1, 0.1]),
          legBL: free([-0.9, 0.1, -0.6], [-0.35, -1, -0.1]), legBR: free([-0.8, 0.05, 0.8], [-0.25, -1, 0.1]),
        }),
      },
      {
        f: 44, root: R(0, 0), pose: T({
          ...arms([0.25, 1], [-0.1, 1], 0.55), hips: tilt(-4), grow: 1.08,
          legFL: free([0.75, -0.6, -0.5], [0.4, -1, -0.3]), legFR: free([0.7, -0.7, 0.6], [0.35, -1, 0.3]),
          legBL: free([-0.75, -0.6, -0.5], [-0.4, -1, -0.3]), legBR: free([-0.7, -0.7, 0.6], [-0.3, -1, 0.3]),
        }),
      },
    ],
  },
};

// --- hits -------------------------------------------------------------------------------------------------------

/** The blow throws the core back over tips that hold the floor. The arms fly to the front, and the core swings back. */
const HITSTUN: Clip = {
  clock: 'left',
  motion: {
    name: 'tentacle hitstun',
    keys: [
      { f: 0, root: R(-0.24, -0.08, TENTACLE_YAW - 12), pose: T({ ...arms([0.6, 0.8], [1, 0.5], 0.5), hips: tilt(-34), grow: 0.9, legFR: step('legFR', 0.04, 0.14) }) },
      { f: 7, root: R(-0.06, -0.14), pose: T({ ...arms([0.3, 0.8], [0.6, -0.9], 0.4), hips: tilt(12), grow: 1.05 }) },
      { f: 13, root: R(), pose: T() },
    ],
  },
};

/** The blow pushes the curtain of the arms against the core, and the whole body goes back and down. */
const BLOCKSTUN: Clip = {
  clock: 'left',
  motion: {
    name: 'tentacle blockstun',
    keys: [
      {
        f: 0, root: R(-0.2, -0.27), pose: {
          ...GUARD_POSE, hips: tilt(-20), grow: 0.8,
          armL: free([0.45, 0.9, -0.2], [-0.35, -1, 0.1], 0.86), armR: free([0.4, 0.65, 0.65], [-0.1, -1, -0.1], 0.86),
        },
      },
      { f: 8, root: R(-0.08, -0.2), pose: GUARD_POSE },
    ],
  },
};

/** It flies back with the core in front, and all its chains are a loose tail behind it. The core turns over on the way. */
const LAUNCHED: Clip = {
  clock: 'flight',
  motion: {
    name: 'tentacle launched',
    keys: [
      {
        f: 0, root: R(0, -0.05), pose: T({
          hips: tilt(-48), grow: 1.1, ...arms([0.8, 0.3], [0.9, -0.7], 0.5),
          legFL: free([1, -0.1, -0.4], [0.7, -0.9, 0]), legFR: free([0.9, -0.3, 0.5], [0.6, -1, 0.1]),
          legBL: free([0.4, -1, -0.4], [0.3, -1, 0]), legBR: free([0.2, -1, 0.5], [0.4, -1, 0.1]),
        }),
      },
      {
        f: 22, root: R(0, -0.15), pose: T({
          hips: tilt(-86), grow: 0.98, ...arms([0.2, 1], [0.7, 0.6], 0.6),
          legFL: free([0.8, 0.8, -0.4], [1, 0.1, -0.1]), legFR: free([0.9, 0.6, 0.6], [1, -0.2, 0.2]),
          legBL: free([1, -0.2, -0.5], [0.6, -0.8, -0.1]), legBR: free([1, -0.3, 0.5], [0.5, -0.9, 0.1]),
        }),
      },
      {
        f: 44, root: R(0, -0.3), pose: T({
          hips: tilt(-112), grow: 1.04, ...arms([-0.3, 1], [0.2, 1], 0.6),
          legFL: free([0.5, 1, -0.4], [0.3, 1, -0.1]), legFR: free([0.7, 0.9, 0.5], [0.5, 1, 0.2]),
          legBL: free([1, 0.3, -0.5], [0.8, 0.9, -0.1]), legBR: free([1, 0.2, 0.5], [0.9, 0.7, 0.1]),
        }),
      },
    ],
  },
};

/** On its back, with every chain limp on the floor around it. */
const LYING = T({
  hips: tilt(-96), grow: 0.88,
  legFL: free([0.8, 0.45, -0.7], [0.8, -1, -0.4]), legFR: free([0.7, 0.4, 0.8], [0.9, -1, 0.3]),
  legBL: free([1, 0, -0.4], [1, -0.6, -0.1]), legBR: free([1, 0, 0.4], [1, -0.6, 0.15]),
  armL: free([-0.3, 0.5, -0.9], [-0.9, -1, -0.3]), armR: free([-0.4, 0.4, 0.9], [-0.9, -1, 0.25]),
});
/** The chains fly up when the core strikes the floor, and they fall one after the other. */
const KNOCKDOWN: Clip = {
  clock: 'span',
  motion: {
    name: 'tentacle knockdown',
    keys: [
      {
        f: 0, root: R(0, -0.6), pose: {
          ...LYING, hips: tilt(-108), grow: 0.78, ...arms([-0.4, 1], [-0.2, 1], 0.7),
          legFL: free([0.6, 1, -0.4], [0.5, 1, -0.2]), legFR: free([0.7, 0.9, 0.5], [0.7, 0.9, 0.2]),
          legBL: free([1, 0.6, -0.4], [0.8, 0.8, 0]), legBR: free([1, 0.5, 0.4], [0.9, 0.6, 0.1]),
        },
      },
      {
        f: 7, root: R(0, -0.6), pose: {
          ...LYING, hips: tilt(-90), grow: 1.04, armR: free([-0.5, 0.8, 0.8], [-1, 0.1, 0.4]),
          legFL: free([0.7, 0.9, -0.5], [1, 0, -0.3]), legFR: free([0.7, 0.7, 0.7], [1, -0.4, 0.3]),
        },
      },
      { f: 14, e: 'in', root: R(0, -0.6), pose: LYING },
      { f: 30, root: R(0, -0.6), pose: { ...LYING, grow: 0.9 } },
    ],
  },
};

/** The legs pull in and take the floor, the arms push, and the core swings up over the tips. */
const GETUP: Clip = {
  clock: 'span',
  motion: {
    name: 'tentacle getup',
    keys: [
      { f: 0, root: R(0, -0.6), pose: { ...LYING, grow: 0.9 } },
      {
        f: 7, root: R(-0.08, -0.45), pose: T({
          ...stance(0.95), hips: tilt(-50), grow: 0.85,
          armL: { plant: [-0.5, 0, -0.35] }, armR: { plant: [-0.55, 0, 0.35] },
        }),
      },
      { f: 14, e: 'out', root: R(0.03, 0.05), pose: T({ ...arms([0.1, 1], [0.7, 0.5], 0.4), hips: tilt(9), grow: 1.1 }) },
      { f: 20, root: R(), pose: T() },
    ],
  },
};

/** The attacker holds it up by the core: the chains hang and kick. Then it flies. */
const THROWN: Clip = {
  clock: 'elapsed',
  motion: {
    name: 'tentacle thrown',
    keys: [
      { f: 0, root: R(0, -0.05), pose: T({ ...arms([0.6, 0.6], [1, -0.4], 0.4), hips: tilt(-14), grow: 0.92 }) },
      {
        f: 7, root: R(0, 0.24), pose: T({
          ...arms([0.5, -0.4], [0.3, -1], 0.6), hips: tilt(-8), grow: 1.18,
          legFL: free([0.6, -0.8, -0.4], [0.4, -1, 0]), legFR: free([0.5, -0.9, 0.5], [-0.1, -1, 0]),
          legBL: free([-0.5, -0.9, -0.4], [0.1, -1, 0]), legBR: free([-0.4, -1, 0.5], [-0.35, -1, 0]),
        }),
      },
      {
        f: 19, e: 'in', root: R(-0.08, 0.2), pose: T({
          hips: tilt(-75), grow: 1.04, ...arms([0.4, 0.9], [1, 0.2], 0.5),
          legFL: free([0.9, 0.3, -0.4], [1, -0.4, 0]), legFR: free([0.9, 0.1, 0.5], [0.9, -0.6, 0.1]),
          legBL: free([0.8, -0.6, -0.4], [0.7, -0.8, 0]), legBR: free([0.7, -0.7, 0.5], [0.5, -1, 0.1]),
        }),
      },
    ],
  },
};

/** `move` shows for each move, until a later task adds the clips of the moves. */
export const TENTACLE_CLIPS: ClipSet<TentaclePose> = {
  status: {
    neutral: IDLE,
    dash: DASH,
    backdash: BACKDASH,
    air: AIR,
    guard: GUARD,
    move: { clock: 'elapsed', motion: { name: 'tentacle move', keys: [{ f: 0, root: R(), pose: T() }] } },
    hitstun: HITSTUN,
    blockstun: BLOCKSTUN,
    launched: LAUNCHED,
    knockdown: KNOCKDOWN,
    getup: GETUP,
    thrown: THROWN,
  },
  walk: WALK,
  guardWalk: GUARD_WALK,
  guardWalkBack: { clock: 'loop', motion: reversed('tentacle guard walk back', GUARD_WALK.motion) },
};
