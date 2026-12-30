// The clip of each move of the tentacle creature (style `tendril`). Pure data. Task 0411 wrote these poses for this game.
// Forms of a special with the same reach share one clip. Their frame data makes them different.
// A limb that strikes has a place for its tip (`to`), in metres from the place of the fighter:
// x goes to the target, y goes up, z goes to the camera. The other limbs hold the floor or hang.

import type { Triple } from '../rig/math.ts';
import { TENTACLE_STANCE, TENTACLE_YAW } from '../rig/tentacle-poses.ts';
import type { ReachPose } from '../rig/tentacle-reach.ts';
import type { FreePose, TentaclePose } from '../rig/tentacle-sampler.ts';
import type { ChainName } from '../rig/tentacle-skeleton.ts';
import type { FreeKey, HoldClip, MoveClip, MoveClips, Part, PartKey } from './clip.ts';
import { free, R, stance, step, T, tilt, type Arms, type Legs } from './tentacle-pose.ts';

type Clip = MoveClip<TentaclePose>;
type At = PartKey<TentaclePose>;

/** A loose limb with no lag: the pose of a blow is exact on its tick. */
const limb = (root: Triple, tip: Triple, grow = 1): FreePose => ({ ...free(root, tip, grow), lag: 0 });
const to = (tip: Triple, near: Triple = [0, 0, 0], far: Triple = near): ReachPose => ({ to: tip, bend: [near, far] });
/** The same, and the end of the limb closes around a held target. */
const grip = (side: 1 | -1, lift: number, tip: Triple, near: Triple, far: Triple = near): ReachPose => ({ ...to(tip, near, far), grip: { side, lift } });

/** The arms of the stand, with no sway. */
const CALM: Arms = {
  armL: { ...TENTACLE_STANCE.armL, sway: 0, lag: 0 },
  armR: { ...TENTACLE_STANCE.armR, sway: 0, lag: 0 },
};
const S = (over: Partial<TentaclePose> = {}): TentaclePose => T({ ...CALM, ...over });
/** The stand that each ground move starts from and ends in. */
export const TENTACLE_CALM = S();

/** The stand at the start (`at: 0`) or at the end (`at: 1`) of a move. */
const stand = (at: number): At => ({ at, root: R(), pose: S() });

/** The legs in the air: an open umbrella. */
const OPEN: Legs = {
  legFL: limb([0.8, -0.1, -0.6], [0.2, -1, -0.1]), legFR: limb([0.7, -0.15, 0.8], [0.15, -1, 0.1]),
  legBL: limb([-0.8, -0.15, -0.6], [-0.3, -1, -0.1]), legBR: limb([-0.7, -0.2, 0.8], [-0.2, -1, 0.1]),
};
const A = (over: Partial<TentaclePose> = {}): TentaclePose => S({ ...OPEN, ...over });
/** The body in the air before an air move and after it. */
const float = (at: number): At => ({ at, root: R(0, -0.05), pose: A({ grow: 0.96 }) });
/** The core sinks between its tips at a landing. */
const land = (at: number, low = -0.2): At => ({ at, e: 'out', root: R(0, low), pose: S({ ...stance(1.15), grow: 0.86 }) });

// --- ground normals ---------------------------------------------------------------------------------------------

/** The near limb rolls up over the core, and its tip flicks forward. */
const FEELER_FLICK: Clip = {
  startup: [
    stand(0),
    { at: 0.55, root: R(-0.05), pose: S({ hips: tilt(-5), armR: limb([-0.35, 1, 0.3], [1, 0.1, 0.1], 0.86) }) },
  ],
  active: [
    { at: 0, e: 'in', root: R(0.05), pose: S({ hips: tilt(7), armR: to([1.03, 0.76, 0.06], [0, 0.2, 0.05], [0, 0.14, 0]) }) },
    { at: 1, root: R(0.05), pose: S({ hips: tilt(8), armR: to([1, 0.62, 0.06], [0, 0.22, 0.05], [0, 0.2, 0]) }) },
  ],
  recovery: [
    { at: 0.5, root: R(0.02), pose: S({ hips: tilt(3), armR: limb([0.5, 0.8, 0.35], [0.6, -1, 0.1], 0.95) }) },
    stand(1),
  ],
};

/** The near front leg pulls in, and its tip snaps out along the floor. */
const TOE_LASH: Clip = {
  startup: [
    stand(0),
    { at: 0.55, root: R(-0.06, -0.06), pose: S({ hips: tilt(-6), legFR: to([0.3, 0.12, 0.42], [0.25, 0.3, 0.15], [0.25, 0.1, 0.1]) }) },
  ],
  active: [
    { at: 0, e: 'in', root: R(0.03, -0.1), pose: S({ hips: tilt(-4), legFR: to([1.12, 0.1, 0.1], [0, -0.1, 0.1], [0, -0.15, 0.05]) }) },
    { at: 1, root: R(0.03, -0.1), pose: S({ hips: tilt(-4), legFR: to([1.13, 0.03, 0.1], [0, -0.04, 0.1], [0, -0.14, 0.05]) }) },
  ],
  recovery: [
    { at: 0.5, root: R(0, -0.05), pose: S({ hips: tilt(-2), legFR: to([0.78, 0.04, 0.3], [0.1, 0.18, 0.1], [0.05, 0, 0]) }) },
    stand(1),
  ],
};

/** The far limb folds back. Then it is one stiff pole from the core to its tip. */
const LONG_SPAR: Clip = {
  startup: [
    stand(0),
    { at: 0.6, root: R(-0.12), pose: S({ hips: tilt(-10), armL: to([0.12, 1.02, -0.3], [-0.35, 0.1, -0.2], [-0.3, 0.35, -0.1]) }) },
  ],
  active: [
    { at: 0, e: 'in', root: R(0.12, -0.04), pose: S({ hips: tilt(16), armL: to([1.29, 0.74, 0]), armR: limb([-0.7, 0.7, 0.4], [-0.8, -0.3, 0.2], 0.9) }) },
    { at: 1, root: R(0.14, -0.05), pose: S({ hips: tilt(18), armL: to([1.27, 0.71, 0]), armR: limb([-0.75, 0.65, 0.4], [-0.8, -0.4, 0.2], 0.9) }) },
  ],
  recovery: [
    { at: 0.45, root: R(0.05), pose: S({ hips: tilt(4), armL: to([0.85, 0.68, -0.1], [0, 0.25, 0], [0, 0.32, 0]) }) },
    stand(1),
  ],
};

/** The near front leg lifts with a knee. Then it goes straight and pushes low, with the weight of the core behind it. */
const KEEL_PROD: Clip = {
  startup: [
    stand(0),
    { at: 0.6, root: R(-0.12, -0.03), pose: S({ hips: tilt(-10), legFR: to([0.4, 0.34, 0.3], [0.25, 0.4, 0.15], [0.35, 0.2, 0.1]) }) },
  ],
  active: [
    { at: 0, e: 'in', root: R(0.13, -0.06), pose: S({ hips: tilt(-12), legFR: to([1.36, 0.34, 0.08]), armL: limb([-0.5, 0.8, -0.4], [-0.9, 0.1, -0.2]) }) },
    { at: 1, root: R(0.16, -0.08), pose: S({ hips: tilt(-14), legFR: to([1.38, 0.3, 0.08]), armL: limb([-0.55, 0.8, -0.4], [-0.9, 0, -0.2]) }) },
  ],
  recovery: [
    { at: 0.45, root: R(0.05, -0.05), pose: S({ hips: tilt(-5), legFR: to([0.85, 0.14, 0.25], [0.1, 0.25, 0.05], [0.1, 0.15, 0]) }) },
    stand(1),
  ],
};

/** The far front leg stands wide in front of a core that leans over it. */
const FORE = to([0.72, 0.01, -0.45], [0.12, 0.32, -0.2], [0.15, 0.22, -0.15]);
/** The two free limbs open far to the sides. The core falls into them, and they whip across each other. */
const CROSS_LASH: Clip = {
  startup: [
    stand(0),
    { at: 0.6, root: R(-0.12, 0.02), pose: S({ hips: tilt(-16), grow: 1.05, armL: limb([-0.2, 0.7, -0.9], [-0.7, 0.4, -0.6]), armR: limb([-0.4, 0.6, 0.9], [-0.8, 0.5, 0.5]) }) },
  ],
  active: [
    { at: 0, e: 'in', root: R(0.16, -0.08), pose: S({ ...stance(1.15, 0.15), legFL: FORE,hips: tilt(20), armL: to([1.34, 0.92, -0.24], [0.1, 0.12, -0.3], [0.1, 0.1, -0.25]), armR: to([1.4, 0.6, 0.26], [0.1, 0, 0.3], [0.1, 0, 0.25]) }) },
    { at: 1, root: R(0.2, -0.12), pose: S({ ...stance(1.15, 0.2), legFL: FORE,hips: tilt(26), armL: to([1.3, 0.46, 0.3], [0, 0.1, -0.2], [0.15, 0.05, -0.05]), armR: to([1.28, 0.88, -0.3], [0, 0, 0.2], [0.15, 0.05, 0.05]) }) },
  ],
  recovery: [
    { at: 0.4, root: R(0.12, -0.12), pose: S({ hips: tilt(18), grow: 0.95, armL: to([0.72, 0.2, 0.4], [0.15, 0.1, 0], [0.15, 0, 0]), armR: to([0.75, 0.42, -0.4], [0.2, 0.15, 0.1], [0.2, 0.1, 0]) }) },
    { at: 0.72, root: R(-0.02), pose: S({ hips: tilt(-4), grow: 1.03 }) },
    stand(1),
  ],
};

/** The near back leg goes far behind. Then it swings around on the side of the camera and sweeps the floor in front. */
const FATHOM_SWEEP: Clip = {
  startup: [
    stand(0),
    { at: 0.45, root: R(-0.1, -0.08), pose: S({ hips: tilt(-8), legBR: to([-0.95, 0.12, 0.45], [0, 0.2, 0.1], [0, 0.1, 0.1]) }) },
    { at: 0.8, root: R(0, -0.16), pose: S({ hips: tilt(6), legBR: to([-0.2, 0.06, 1.05], [-0.2, 0, 0.1], [-0.25, 0, 0]) }) },
  ],
  active: [
    { at: 0, root: R(0.16, -0.2), pose: S({ ...stance(1.3, 0.16), legFL: FORE,hips: tilt(18), legBR: to([1.36, 0.05, 0.38], [0.1, 0, 0.35], [0, -0.05, 0.35]), armL: limb([-0.4, 0.8, -0.5], [-0.9, 0, -0.3]), armR: limb([-0.7, 0.7, 0.3], [-0.9, 0, 0]) }) },
    { at: 1, root: R(0.18, -0.2), pose: S({ ...stance(1.3, 0.16), legFL: FORE,hips: tilt(20), legBR: to([1.42, 0.04, -0.3], [0.1, 0, 0.3], [0.1, -0.05, 0.25]), armL: limb([-0.4, 0.8, -0.5], [-0.9, 0.2, -0.3]), armR: limb([-0.7, 0.7, 0.3], [-0.9, 0.2, 0]) }) },
  ],
  recovery: [
    { at: 0.5, root: R(0.06, -0.12), pose: S({ hips: tilt(4), legBR: to([0.35, 0.05, 0.7], [0, 0.15, 0.1], [0.05, 0, 0.1]) }) },
    stand(1),
  ],
};

// --- air normals ------------------------------------------------------------------------------------------------

/** The near limb pokes level in front of the core. */
const DRIFT_JAB: Clip = {
  startup: [
    float(0),
    { at: 0.55, root: R(-0.03, -0.02), pose: A({ hips: tilt(-8), armR: to([0.25, 0.9, 0.35], [-0.25, 0.2, 0.15], [-0.1, 0.25, 0.1]) }) },
  ],
  active: [
    { at: 0, e: 'in', root: R(0.03, -0.05), pose: A({ hips: tilt(10), armR: to([0.98, 0.64, 0.05]) }) },
    { at: 1, root: R(0.03, -0.05), pose: A({ hips: tilt(10), armR: to([0.96, 0.6, 0.05], [0, 0.04, 0]) }) },
  ],
  fall: [float(1)],
  recovery: [land(0.4), stand(1)],
};

/** A front leg hangs down under the core, and its end curls forward and up. */
const HANGING_COIL: Clip = {
  startup: [
    float(0),
    { at: 0.6, root: R(-0.02, 0), pose: A({ hips: tilt(6), legFR: to([-0.25, 0.1, 0.25], [0.05, -0.1, 0.1], [0.1, -0.15, 0.1]) }) },
  ],
  active: [
    { at: 0, e: 'in', root: R(0.02, 0), pose: A({ hips: tilt(-8), legFR: to([0.86, 0.12, 0.08], [-0.15, -0.35, 0], [0, -0.45, 0]) }) },
    { at: 1, root: R(0.02, 0), pose: A({ hips: tilt(-10), legFR: to([0.84, 0.26, 0.08], [-0.1, -0.35, 0], [0.12, -0.5, 0]) }) },
  ],
  fall: [float(1)],
  recovery: [land(0.4), stand(1)],
};

/** The two free limbs go up behind the core, and they slap forward together. */
const SWELL_SLAP: Clip = {
  startup: [
    float(0),
    { at: 0.6, root: R(-0.05, 0), pose: A({ hips: tilt(-18), grow: 1.05, armL: limb([-0.6, 0.9, -0.3], [-0.5, 1, -0.2], 0.95), armR: limb([-0.7, 0.8, 0.35], [-0.7, 0.9, 0.2], 0.95) }) },
  ],
  active: [
    { at: 0, e: 'in', root: R(0.06, -0.04), pose: A({ hips: tilt(18), armL: to([1.04, 0.76, -0.14], [0, 0.3, 0], [0.05, 0.25, 0]), armR: to([1.06, 0.7, 0.16], [0, 0.3, 0], [0.05, 0.25, 0]) }) },
    { at: 1, root: R(0.08, -0.05), pose: A({ hips: tilt(24), armL: to([0.98, 0.4, -0.14], [0.05, 0.25, 0], [0.15, 0.25, 0]), armR: to([1, 0.34, 0.16], [0.05, 0.25, 0], [0.15, 0.25, 0]) }) },
  ],
  fall: [float(1)],
  recovery: [land(0.4), stand(1)],
};

/** The core tilts back, and the two back legs whip forward under it. */
const TRAILING_LASH: Clip = {
  startup: [
    float(0),
    { at: 0.55, root: R(0.02, 0), pose: A({ hips: tilt(16), legBL: limb([-1, 0.1, -0.3], [-1, 0.3, -0.1]), legBR: limb([-1, -0.05, 0.4], [-1, 0.25, 0.15]) }) },
  ],
  active: [
    { at: 0, e: 'in', root: R(-0.02, 0), pose: A({ hips: tilt(-28), legBL: to([1.12, 0.24, -0.14], [0, -0.2, 0], [0, -0.2, 0]), legBR: to([1.16, 0.34, 0.16], [0, -0.2, 0], [0, -0.2, 0]) }) },
    { at: 1, root: R(-0.03, 0), pose: A({ hips: tilt(-36), legBL: to([1.08, 0.42, -0.14], [0, -0.2, 0], [0.1, -0.25, 0]), legBR: to([1.12, 0.52, 0.16], [0, -0.2, 0], [0.1, -0.25, 0]) }) },
  ],
  fall: [float(1)],
  recovery: [land(0.4), stand(1)],
};

/** The two free limbs join high over the core, and they come down as one weight. */
const ANCHOR_DROP: Clip = {
  startup: [
    float(0),
    { at: 0.65, root: R(-0.05, 0.03), pose: A({ hips: tilt(-22), grow: 1.1, armL: to([-0.3, 1.75, -0.04], [-0.05, 0.1, -0.2], [0, 0.1, -0.12]), armR: to([-0.3, 1.75, 0.04], [-0.05, 0.1, 0.2], [0, 0.1, 0.12]) }) },
  ],
  active: [
    { at: 0, e: 'in', root: R(0.08, -0.02), pose: A({ hips: tilt(20), armL: to([1, 0.92, -0.05], [0.1, 0.45, -0.15], [0.15, 0.4, -0.08]), armR: to([1, 0.92, 0.05], [0.1, 0.45, 0.15], [0.15, 0.4, 0.08]) }) },
    { at: 1, e: 'out', root: R(0.12, -0.08), pose: A({ hips: tilt(36), grow: 0.94, armL: to([0.88, 0.14, -0.05], [0.2, 0.3, -0.12], [0.3, 0.2, -0.06]), armR: to([0.88, 0.14, 0.05], [0.2, 0.3, 0.12], [0.3, 0.2, 0.06]) }) },
  ],
  fall: [float(1)],
  recovery: [land(0.4, -0.28), stand(1)],
};

/** All six limbs in one bundle under the core: `y` is the height of the tips, and `wide` is the factor of the circle of the tips. */
const bundle = (y: number, wide: number): Legs & Arms => {
  const tip = (x: number, z: number, out: Triple): ReachPose => to([0.2 + x * wide, y, z * wide], out, [out[0] * 0.6, 0, out[2] * 0.6]);
  return {
    legFL: tip(0.3, -0.12, [0.12, 0, -0.1]), legFR: tip(0.36, 0.14, [0.14, 0, 0.12]),
    legBL: tip(-0.38, -0.12, [-0.12, 0, -0.1]), legBR: tip(-0.34, 0.14, [-0.1, 0, 0.12]),
    armL: tip(0.1, -0.2, [0.3, 0.1, -0.35]), armR: tip(-0.05, 0.22, [0.25, 0.1, 0.4]),
  };
};
/** All six limbs pull in under the core. Then they push down together. */
const SIX_HEEL_STAMP: Clip = {
  startup: [
    float(0),
    { at: 0.65, root: R(0, 0.12), pose: A({ grow: 0.84, ...bundle(0.42, 0.75) }) },
  ],
  active: [
    { at: 0, e: 'in', root: R(0.08, 0.1), pose: A({ grow: 1.12, ...bundle(-0.22, 1.12) }) },
    { at: 1, root: R(0.08, 0.06), pose: A({ grow: 1.06, ...bundle(-0.27, 1.2) }) },
  ],
  fall: [float(1)],
  recovery: [land(0.35, -0.32), stand(1)],
};

// --- command normals --------------------------------------------------------------------------------------------

/** The core drops, and the two free limbs scoop from the floor up over the head of the target. */
const BUOY_TOSS: Clip = {
  startup: [
    stand(0),
    { at: 0.65, root: R(-0.04, -0.28), pose: S({ ...stance(1.15), hips: tilt(14), grow: 0.86, armL: to([0.5, 0.06, -0.24], [0.1, -0.05, -0.2], [0.1, -0.1, -0.1]), armR: to([0.55, 0.06, 0.26], [0.1, -0.05, 0.2], [0.1, -0.1, 0.1]) }) },
  ],
  active: [
    { at: 0, e: 'in', root: R(0.06, -0.12), pose: S({ ...stance(1.15), hips: tilt(4), armL: to([1, 0.62, -0.14], [0.05, -0.25, -0.1], [0.15, -0.25, 0]), armR: to([1.02, 0.56, 0.16], [0.05, -0.25, 0.1], [0.15, -0.25, 0]) }) },
    { at: 1, e: 'out', root: R(0.04, 0.06), pose: S({ ...stance(1.15), hips: tilt(-12), grow: 1.1, armL: to([0.78, 1.56, -0.14], [0.2, -0.05, -0.05], [0.3, -0.05, 0]), armR: to([0.82, 1.5, 0.16], [0.2, -0.05, 0.05], [0.3, -0.05, 0]) }) },
  ],
  recovery: [
    { at: 0.35, root: R(-0.02, 0.02), pose: S({ hips: tilt(-14), grow: 1.04, armL: limb([0.2, 1, -0.3], [-0.5, 0.9, -0.2]), armR: limb([0.1, 1, 0.35], [-0.6, 0.8, 0.2]) }) },
    { at: 0.7, root: R(0, -0.08), pose: S({ hips: tilt(3), grow: 0.95 }) },
    stand(1),
  ],
};

/** The two free limbs stand on the floor beside the core, while the front legs strike. */
const PROPS: Arms = { armL: to([0.1, 0.01, -0.6], [0.05, 0.3, -0.3], [0.05, 0.25, -0.25]), armR: to([-0.12, 0.01, 0.65], [-0.05, 0.3, 0.3], [-0.05, 0.25, 0.25]) };
/** The core turns low on its free limbs. The two front legs cut across the floor, from the two sides to the middle and on. */
const SEABED_SCYTHE: Clip = {
  startup: [
    stand(0),
    {
      at: 0.65, root: R(-0.08, -0.26, TENTACLE_YAW - 24), pose: S({
        grow: 0.88, legFL: to([0.3, 0.06, -1], [0.1, 0.1, -0.1]), legFR: to([0.2, 0.06, 1.05], [0.1, 0.1, 0.1]),
        ...PROPS,
      }),
    },
  ],
  active: [
    {
      at: 0, e: 'in', root: R(0.05, -0.32, TENTACLE_YAW), pose: S({
        hips: tilt(10), grow: 0.86, legFL: to([1.24, 0.05, -0.62], [0.05, 0, -0.25], [0.1, -0.05, -0.2]), legFR: to([1.2, 0.05, 0.66], [0.05, 0, 0.25], [0.1, -0.05, 0.2]),
        ...PROPS,
      }),
    },
    {
      at: 1, root: R(0.07, -0.34, TENTACLE_YAW + 20), pose: S({
        hips: tilt(12), grow: 0.84, legFL: to([1.34, 0.05, 0.3], [0.05, 0, -0.3], [0.2, -0.05, -0.15]), legFR: to([1.36, 0.05, -0.26], [0.05, 0, 0.3], [0.2, -0.05, 0.15]),
        ...PROPS,
      }),
    },
  ],
  recovery: [
    { at: 0.5, root: R(0.02, -0.18, TENTACLE_YAW + 8), pose: S({ hips: tilt(4), grow: 0.94, legFL: to([0.7, 0.05, -0.05], [0, 0.15, -0.2], [0.05, 0, -0.1]), legFR: to([0.75, 0.05, 0.15], [0, 0.15, 0.2], [0.05, 0, 0.1]) }) },
    stand(1),
  ],
};

// --- the grab at range ------------------------------------------------------------------------------------------

/** The near limb winds up behind the core like a rope. The front legs brace. */
const WIND_UP: readonly [At, At] = [
  stand(0),
  { at: 0.6, root: R(-0.16, -0.06), pose: S({ ...stance(1.12), hips: tilt(-16), armL: limb([0.8, 0.5, -0.3], [0.9, 0.1, 0]), armR: to([-0.55, 1.1, 0.35], [-0.25, -0.25, 0.25], [-0.35, 0.3, 0.2]) }) },
];
/** The limb is out at its full reach. */
const line = (reach: number): FreeKey<TentaclePose> => ({
  root: R(0.12, -0.08), pose: S({ ...stance(1.12), hips: tilt(20), armL: limb([-0.6, 0.7, -0.4], [-0.9, 0.1, -0.2]), armR: grip(1, 0.05, [reach, 0.66, 0.04], [0, 0.12, 0.02], [0, 0.06, 0]) }),
});
/** The core throws its weight back and pulls on the line. */
const HAUL: At = {
  at: 0.45, e: 'out', root: R(-0.2, -0.16), pose: S({ ...stance(1.15), hips: tilt(-24), armL: limb([-0.4, 0.8, -0.4], [-0.6, -0.4, -0.2]), armR: grip(1, 0.05, [1.2, 0.66, 0.04], [0, 0.2, 0.05], [0, 0.2, 0]) }),
};

/** The parts of the line that differ: the reach, the end of the hold, and the recovery after it. */
const undertow = (reach: number, end: Part<TentaclePose>, after: Part<TentaclePose>): Clip => ({
  startup: WIND_UP,
  active: [{ at: 0, e: 'in', ...line(reach) }],
  hold: { grip: [{ at: 0, ...line(reach) }], hits: [], end: [HAUL, ...end], after },
  recovery: [
    { at: 0.3, root: R(0.08, -0.08), pose: S({ hips: tilt(12), armR: to([reach * 0.62, 0.12, 0.15], [0, 0.05, 0.1], [0, -0.1, 0.05]) }) },
    { at: 0.65, root: R(-0.04, -0.03), pose: S({ hips: tilt(-6), armR: to([0.6, 0.4, 0.3], [0.1, 0.3, 0.15], [0.15, 0.3, 0.05]) }) },
    stand(1),
  ],
});

/** Light: the target comes to close range, and the limb lets it go. */
const UNDERTOW_PULL = undertow(2.36, [
  { at: 0.8, root: R(-0.12, -0.08), pose: S({ hips: tilt(-10), armR: grip(1, 0.05, [0.8, 0.62, 0.1], [0, 0.35, 0.1], [0, 0.3, 0]) }) },
  { at: 1, root: R(-0.05, -0.04), pose: S({ hips: tilt(-2), armR: grip(1, 0.05, [0.8, 0.62, 0.1], [0, 0.35, 0.1], [0, 0.3, 0]) }) },
], [
  { at: 0.4, root: R(0, -0.03), pose: S({ hips: tilt(3), armR: limb([0.2, 1, 0.45], [0.8, 0.3, 0.1]) }) },
  stand(1),
]);

/** Medium: the core stretches up and lifts the target. Then it falls forward, and the limb slams the target on the floor. */
const UNDERTOW_SLAM = undertow(2.76, [
  { at: 0.8, root: R(-0.12, 0.1), pose: S({ hips: tilt(-20), grow: 1.16, armR: grip(1, 0.05, [0.9, 1.7, 0.1], [-0.05, 0.4, 0.15], [0, 0.35, 0.05]) }) },
  { at: 1, e: 'in', root: R(0, 0.04), pose: S({ hips: tilt(-4), grow: 1.1, armR: grip(1, 0.05, [0.9, 1.7, 0.1], [-0.05, 0.45, 0.15], [0, 0.4, 0.05]) }) },
], [
  { at: 0.18, e: 'lin', root: R(0.16, -0.22), pose: S({ ...stance(1.12), hips: tilt(30), grow: 0.86, armR: to([0.98, 0.06, 0.12], [0.15, 0.4, 0.1], [0.3, 0.3, 0]) }) },
  { at: 0.5, root: R(0.08, -0.12), pose: S({ hips: tilt(12), grow: 0.95, armR: to([0.8, 0.12, 0.25], [0.1, 0.3, 0.1], [0.2, 0.15, 0]) }) },
  stand(1),
]);

/** Heavy: the core turns away and swings back, and the limb throws the target far. */
const UNDERTOW_THROW = undertow(3.16, [
  { at: 0.8, root: R(-0.2, -0.1, TENTACLE_YAW + 34), pose: S({ ...stance(1.15), hips: tilt(-22), armR: grip(1, 0.05, [0.75, 1.15, 0.1], [-0.1, 0.35, 0.2], [0, 0.3, 0]) }) },
  { at: 1, e: 'in', root: R(0.02, -0.04, TENTACLE_YAW + 8), pose: S({ ...stance(1.15), hips: tilt(6), armR: grip(1, 0.05, [0.75, 1.15, 0.1], [0, 0.35, 0.15], [0, 0.3, 0]) }) },
], [
  { at: 0.15, e: 'lin', root: R(0.18, -0.02, TENTACLE_YAW - 10), pose: S({ ...stance(1.12), hips: tilt(26), grow: 1.06, armR: to([1.85, 1.5, 0.04], [0, 0.1, 0.05], [0, 0.2, 0]) }) },
  { at: 0.5, root: R(0.08, -0.08), pose: S({ hips: tilt(12), armR: to([1.05, 0.5, 0.15], [0.05, 0.35, 0.05], [0.1, 0.35, 0]) }) },
  stand(1),
]);

// --- the other specials -----------------------------------------------------------------------------------------

/** The two free limbs lie flat together. They fold in front of the core, and they push out as one beam. */
const shove = (reach: number): Clip => ({
  startup: [
    stand(0),
    { at: 0.65, root: R(-0.2, -0.1), pose: S({ ...stance(1.15), hips: tilt(-14), grow: 0.92, armL: to([0.4, 0.66, -0.07], [-0.05, 0.4, -0.3], [0.1, 0.3, -0.15]), armR: to([0.4, 0.62, 0.09], [-0.05, 0.4, 0.3], [0.1, 0.3, 0.15]) }) },
  ],
  active: [
    { at: 0, e: 'in', root: R(0.16, -0.1), pose: S({ ...stance(1.15), hips: tilt(18), grow: 1.06, armL: to([reach - 0.08, 0.63, -0.05]), armR: to([reach - 0.08, 0.63, 0.08]) }) },
    { at: 1, e: 'out', root: R(0.22, -0.12), pose: S({ ...stance(1.15), hips: tilt(22), grow: 1.04, armL: to([reach, 0.6, -0.05]), armR: to([reach, 0.6, 0.08]) }) },
  ],
  recovery: [
    { at: 0.4, root: R(0.1, -0.08), pose: S({ hips: tilt(10), armL: to([0.95, 0.34, -0.15], [0, 0.25, -0.1], [0.05, 0.2, 0]), armR: to([1, 0.28, 0.2], [0, 0.25, 0.1], [0.05, 0.2, 0]) }) },
    { at: 0.72, root: R(-0.03, -0.02), pose: S({ hips: tilt(-5) }) },
    stand(1),
  ],
});

/** A limb on the side `around` of the body, in degrees from its front. It turns with the core. `twist` turns the end of the limb on. */
const spoke = (around: number, rise: number, tipRise: number, twist: number, grow: number): FreePose => {
  const way = (degrees: number, y: number): FreePose['root'] => ({ d: [Math.sin((degrees * Math.PI) / 180), y, Math.cos((degrees * Math.PI) / 180)] });
  return { root: way(around, rise), tip: way(around + twist, tipRise), grow, lag: 0 };
};
/** The six limbs around the core, 60 degrees from one to the next. */
const wheel = (legs: readonly [number, number], arms: readonly [number, number], twist: number, grow: number): Legs & Arms => ({
  legFL: spoke(30, ...legs, twist, grow), legFR: spoke(-30, ...legs, twist, grow),
  legBL: spoke(150, ...legs, twist, grow), legBR: spoke(-150, ...legs, twist, grow),
  armL: spoke(90, ...arms, twist, grow), armR: spoke(-90, ...arms, twist, grow),
});

/** The limbs wind around the core. Then the body turns as a screw and goes up: two limbs over it, and four under it as a skirt. */
const KELP_HELIX: Clip = {
  startup: [
    stand(0),
    { at: 0.6, root: R(0, -0.26, TENTACLE_YAW - 50), pose: S({ ...stance(0.8), grow: 0.82, armL: spoke(90, 0.2, -0.3, 150, 0.8), armR: spoke(-90, 0.2, -0.3, 150, 0.8) }) },
  ],
  active: [
    { at: 0, e: 'in', root: R(0.12, 0.08, TENTACLE_YAW + 30), pose: S({ ...wheel([-0.1, -0.7], [0.9, 1.5], -110, 0.87), grow: 1.2 }) },
    { at: 1, e: 'lin', root: R(0.12, 0.12, TENTACLE_YAW + 480), pose: S({ ...wheel([0, -0.5], [0.8, 1.7], -120, 0.87), grow: 1.24 }) },
  ],
  fall: [{ at: 1, e: 'out', root: R(0, 0, TENTACLE_YAW + 720), pose: A({ grow: 0.98 }) }],
  // The legs do not turn back at the landing: the turn is complete.
  recovery: [
    { at: 0.25, e: 'out', root: R(0, -0.3, TENTACLE_YAW + 720), pose: S({ ...stance(1.2), grow: 0.8 }) },
    { at: 0.65, root: R(0, 0.02, TENTACLE_YAW + 720), pose: S({ grow: 1.05 }) },
    { at: 1, root: R(0, 0, TENTACLE_YAW + 720), pose: S() },
  ],
};

/** The core winds up low. Then it spins with all six limbs out, just over the floor. */
const EDDY_WHEEL: Clip = {
  startup: [
    stand(0),
    { at: 0.6, root: R(0, -0.2, TENTACLE_YAW - 60), pose: S({ ...stance(0.85), grow: 0.88, armL: spoke(90, 0.3, 0, 130, 0.85), armR: spoke(-90, 0.3, 0, 130, 0.85) }) },
  ],
  active: [
    { at: 0, e: 'in', root: R(0, -0.22, TENTACLE_YAW + 40), pose: S({ ...wheel([-0.12, -0.3], [-0.3, -0.45], -36, 1.2), grow: 0.92 }) },
    { at: 1, e: 'lin', root: R(0, -0.22, TENTACLE_YAW + 240), pose: S({ ...wheel([-0.12, -0.3], [-0.3, -0.45], -40, 1.2), grow: 0.92 }) },
  ],
  recovery: [
    { at: 0.4, e: 'out', root: R(0, -0.2, TENTACLE_YAW + 345), pose: S({ ...stance(1.3), grow: 0.9, armL: spoke(90, 0.4, -0.3, -80, 1), armR: spoke(-90, 0.4, -0.3, -80, 1) }) },
    { at: 1, root: R(0, 0, TENTACLE_YAW + 360), pose: S() },
  ],
};

// --- the throw --------------------------------------------------------------------------------------------------

/** The two free limbs around the target, one from each side. `y` is the height of the tips when they hold nothing. */
const hug = (bow: number, y = 0.7): Arms => ({
  armL: grip(-1, 0.14, [0.84, y + 0.08, -0.1], [0, bow, -0.2], [0, bow, -0.1]),
  armR: grip(1, -0.08, [0.86, y - 0.08, 0.12], [0, bow, 0.2], [0, bow, 0.1]),
});
/** Two limbs close around the target, press it on each hit and heave it away. */
const COIL_HEAVE: Clip = {
  startup: [
    stand(0),
    { at: 0.6, root: R(-0.06, -0.04), pose: S({ hips: tilt(-8), armL: limb([0.4, 0.5, -0.9], [0.9, 0.1, -0.3]), armR: limb([0.3, 0.5, 0.9], [0.9, 0.1, 0.4]) }) },
  ],
  active: [{ at: 0, e: 'in', root: R(0.12, -0.05), pose: S({ hips: tilt(14), ...hug(0.05) }) }],
  hold: {
    grip: [{ at: 0, root: R(0.12, -0.05), pose: S({ hips: tilt(14), ...hug(0.05) }) }],
    hits: [{
      back: { root: R(-0.08, 0.02), pose: S({ ...stance(1.1), hips: tilt(-8), grow: 1.08, ...hug(0.3) }) },
      strike: { e: 'in', root: R(0.1, -0.12), pose: S({ ...stance(1.1), hips: tilt(12), grow: 0.84, ...hug(0.05) }) },
    }],
    end: [
      { at: 0.55, root: R(-0.18, -0.12), pose: S({ ...stance(1.15), hips: tilt(-22), grow: 0.95, ...hug(0.3) }) },
      { at: 1, e: 'in', root: R(0.08, 0), pose: S({ ...stance(1.15), hips: tilt(8), grow: 1.06, ...hug(0.25, 1.1) }) },
    ],
    after: [
      { at: 0.15, e: 'lin', root: R(0.16, 0.04), pose: S({ ...stance(1.15), hips: tilt(20), grow: 1.1, armL: to([1.15, 1.35, -0.25], [0, 0, -0.1], [0, 0.05, 0]), armR: to([1.2, 1.25, 0.3], [0, 0, 0.1], [0, 0.05, 0]) }) },
      { at: 0.55, root: R(0.04, -0.05), pose: S({ hips: tilt(4), armL: limb([0.7, 0.7, -0.4], [0.7, -0.8, -0.1]), armR: limb([0.6, 0.7, 0.5], [0.7, -0.8, 0.1]) }) },
      stand(1),
    ],
  },
  recovery: [
    { at: 0.35, root: R(0.08, -0.08), pose: S({ hips: tilt(16), armL: to([0.65, 0.42, 0.2], [0.1, 0.1, -0.15], [0.2, 0, -0.1]), armR: to([0.6, 0.5, -0.2], [0.15, 0.1, 0.2], [0.25, 0, 0.15]) }) },
    { at: 0.7, root: R(-0.02), pose: S({ hips: tilt(-4) }) },
    stand(1),
  ],
};

// --- the hypers -------------------------------------------------------------------------------------------------

/** The order of the limbs in the storm, with the height and the depth of the tip of each one. An arm and a leg go in turns. */
const STORM: readonly (readonly [ChainName, number, number])[] = [
  ['armR', 0.8, 0.12], ['legFL', 0.42, -0.34], ['armL', 1.02, -0.2], ['legBR', 0.2, 0.42], ['legFR', 0.62, 0.3], ['legBL', 0.3, -0.45],
];
const cocked = (name: ChainName): TentaclePose[ChainName] => {
  if (name === 'armL') return limb([-0.7, 0.8, -0.4], [-0.2, 1, -0.1]);
  if (name === 'armR') return limb([-0.8, 0.7, 0.4], [-0.3, 1, 0.1]);
  return step(name, 0);
};
/** One limb at a number of beats after its blow. */
function lash(name: ChainName, y: number, z: number, beats: number): TentaclePose[ChainName] {
  switch (beats) {
    case 0: return to([3.96, y, z], [0, 0.06, 0], [0, 0.04, 0]);
    case 1: return to([2.7, y * 0.6 + 0.05, z * 1.2], [0, 0.2, 0], [0.2, 0.3, 0]);
    case 2: return to([1.1, y * 0.6 + 0.1, z * 1.2], [0, 0.3, z * 0.4], [0.1, 0.25, 0]);
    // It is on its way out again.
    case 5: return to([1.6, y + 0.2, z], [-0.1, 0.25, z * 0.4], [0, 0.25, 0]);
    default: return cocked(name);
  }
}
/** The pose of one beat. On each beat, the next limb is out at its full reach. */
function beat(k: number): At {
  const limbs = Object.fromEntries(STORM.map(([name, y, z], i) => [name, lash(name, y, z, (k - i + STORM.length) % STORM.length)])) as unknown as Legs & Arms;
  const side = k % 2 === 0 ? 1 : -1;
  return { at: k / STORM.length, e: k === 0 ? 'in' : 'lin', root: R(0.06, -0.14, TENTACLE_YAW + 8 * side), pose: S({ ...limbs, hips: tilt(12 + 3 * side), grow: 0.95 }) };
}

/** The core braces low with its limbs drawn back. Then all six limbs whip forward one after the other, again and again. */
const SIX_LINE_SQUALL: Clip = {
  startup: [
    { at: 0, root: R(-0.2, -0.22), pose: S({ ...stance(1.3), hips: tilt(-18), grow: 0.88, armL: cocked('armL'), armR: cocked('armR') }) },
  ],
  round: 24,
  active: [beat(0), beat(1), beat(2), beat(3), beat(4), beat(5)],
  recovery: [stand(1)],
};

// The next two clips are first clips. A later task makes the real ones.
/** The two free limbs run low to the target, one from each side. `reach` is the distance of the tips. */
const mooring = (reach: number): FreeKey<TentaclePose> => ({
  root: R(0.1, -0.14), pose: S({
    ...stance(1.15), hips: tilt(18), armL: grip(-1, 0.1, [reach, 0.6, -0.1], [0, 0, -0.2], [0, 0, -0.12]), armR: grip(1, -0.06, [reach, 0.5, 0.12], [0, 0, 0.2], [0, 0, 0.12]),
  }),
});
/** One squeeze of the knot. `turn` turns the core, so two squeezes are not the same. */
const knot = (turn: number): HoldClip<TentaclePose>['hits'][number] => ({
  back: { root: R(-0.06, 0.04, TENTACLE_YAW + turn), pose: S({ ...stance(1.1), hips: tilt(-10), grow: 1.1, ...hug(0.3, 1) }) },
  strike: { e: 'in', root: R(0.04, -0.08, TENTACLE_YAW - turn), pose: S({ ...stance(1.15), hips: tilt(6), grow: 0.88, ...hug(0.1, 1) }) },
});
/** Two limbs take the target from far, pull it in, tie it over the floor and squeeze it. Then they slam it down. */
const MOORING_KNOT: Clip = {
  // The first key holds in the freeze: the core is low, and the two limbs lie back on the floor.
  startup: [
    { at: 0, root: R(-0.16, -0.18), pose: S({ ...stance(1.2), hips: tilt(-14), grow: 0.9, armL: to([-0.6, 0.12, -0.5], [-0.1, 0.3, -0.2], [-0.1, 0.1, -0.1]), armR: to([-0.6, 0.12, 0.55], [-0.1, 0.3, 0.2], [-0.1, 0.1, 0.1]) }) },
  ],
  active: [{ at: 0, e: 'in', ...mooring(3.3) }],
  hold: {
    grip: [
      { at: 0, ...mooring(3.3) },
      { at: 0.6, e: 'out', root: R(-0.18, -0.12), pose: S({ ...stance(1.2), hips: tilt(-20), ...hug(0.2, 0.9) }) },
    ],
    hits: [knot(8), knot(-8)],
    end: [
      { at: 0.6, root: R(-0.12, 0.08), pose: S({ ...stance(1.15), hips: tilt(-18), grow: 1.16, ...hug(0.35, 1.1) }) },
      { at: 1, e: 'in', root: R(0, 0.02), pose: S({ ...stance(1.15), hips: tilt(-2), grow: 1.08, ...hug(0.35, 1.1) }) },
    ],
    after: [
      { at: 0.16, e: 'lin', root: R(0.14, -0.24), pose: S({ ...stance(1.2), hips: tilt(28), grow: 0.86, armL: to([0.95, 0.08, -0.15], [0.15, 0.4, -0.15], [0.25, 0.3, -0.05]), armR: to([0.98, 0.06, 0.16], [0.15, 0.4, 0.15], [0.25, 0.3, 0.05]) }) },
      { at: 0.55, root: R(0.06, -0.1), pose: S({ hips: tilt(10), grow: 0.95, armL: to([0.75, 0.2, -0.3], [0.1, 0.3, -0.1], [0.15, 0.15, 0]), armR: to([0.8, 0.15, 0.3], [0.1, 0.3, 0.1], [0.15, 0.15, 0]) }) },
      stand(1),
    ],
  },
  // A miss: the two limbs close on nothing and slide back over the floor.
  recovery: [
    { at: 0.3, root: R(0.08, -0.12), pose: S({ ...stance(1.1), hips: tilt(14), armL: to([2, 0.12, 0.1], [0, 0.1, -0.15], [0, 0, -0.1]), armR: to([2, 0.12, -0.05], [0, 0.1, 0.15], [0, 0, 0.1]) }) },
    { at: 0.68, root: R(-0.03, -0.04), pose: S({ hips: tilt(-5), armL: to([0.7, 0.3, -0.35], [0.1, 0.3, -0.1], [0.15, 0.2, 0]), armR: to([0.65, 0.35, 0.35], [0.1, 0.3, 0.1], [0.15, 0.2, 0]) }) },
    stand(1),
  ],
};

/** The free limbs behind the core. They wait for their lash, and a front leg stands under the lean. */
const REEL_BACK: Arms & Pick<Legs, 'legFL'> = { legFL: FORE, armL: limb([-0.6, 0.8, -0.5], [-0.4, 0.9, -0.2]), armR: limb([-0.7, 0.7, 0.5], [-0.4, 0.9, 0.2]) };
/** The two front legs and the two free limbs wind around one line to the front. `side` changes the limbs that are on top. */
const twine = (side: 1 | -1): Partial<TentaclePose> => ({
  armL: to([2.45, 0.85 + 0.25 * side, -0.14 * side], [0, 0.18 * side, -0.25], [0, -0.18 * side, 0.2]),
  armR: to([2.45, 0.85 - 0.25 * side, 0.14 * side], [0, -0.18 * side, 0.25], [0, 0.18 * side, -0.2]),
  legFL: to([2.05, 0.6 - 0.15 * side, -0.2 * side], [0, 0.1, -0.2], [0, 0.1, 0.15]),
  legFR: to([2.05, 0.6 + 0.15 * side, 0.2 * side], [0, 0.1, 0.2], [0, 0.1, -0.15]),
});
/** A lash from the far side, one from the near side and one from above. Then the limbs go out together as one screw. */
const RIPTIDE_REEL: Clip = {
  startup: [
    { at: 0, root: R(-0.18, -0.16, TENTACLE_YAW + 20), pose: S({ ...stance(1.2), hips: tilt(-16), grow: 0.92, ...REEL_BACK }) },
  ],
  active: [
    { at: 0, e: 'in', root: R(0.1, -0.1, TENTACLE_YAW - 12), pose: S({ ...stance(1.15), ...REEL_BACK, hips: tilt(18), armL: to([2.48, 0.86, -0.18], [0, 0.1, -0.25], [0, 0.08, -0.15]) }) },
    { at: 1, root: R(0.12, -0.12, TENTACLE_YAW - 18), pose: S({ ...stance(1.15), ...REEL_BACK, hips: tilt(20), armL: to([2.4, 0.74, 0.22], [0, 0.1, -0.2], [0, 0.08, -0.05]) }) },
  ],
  more: [
    [
      { at: 0, e: 'in', root: R(0.1, -0.1, TENTACLE_YAW + 12), pose: S({ ...stance(1.15), ...REEL_BACK, hips: tilt(18), armR: to([2.48, 0.86, 0.18], [0, 0.1, 0.25], [0, 0.08, 0.15]) }) },
      { at: 1, root: R(0.12, -0.12, TENTACLE_YAW + 18), pose: S({ ...stance(1.15), ...REEL_BACK, hips: tilt(20), armR: to([2.4, 0.74, -0.22], [0, 0.1, 0.2], [0, 0.08, 0.05]) }) },
    ],
    [
      { at: 0, e: 'in', root: R(0.12, -0.04), pose: S({ ...stance(1.15), legFL: FORE, hips: tilt(20), grow: 1.04, armL: to([2.4, 1.2, -0.12], [0, 0.4, -0.1], [0.05, 0.4, 0]), armR: to([2.45, 1.1, 0.14], [0, 0.4, 0.1], [0.05, 0.4, 0]) }) },
      { at: 1, root: R(0.14, -0.14), pose: S({ ...stance(1.15), legFL: FORE, hips: tilt(28), grow: 0.94, armL: to([2.35, 0.4, -0.12], [0, 0.4, -0.1], [0.1, 0.35, 0]), armR: to([2.4, 0.34, 0.14], [0, 0.4, 0.1], [0.1, 0.35, 0]) }) },
    ],
  ],
  last: [
    { at: 0, e: 'in', root: R(0.1, -0.06), pose: S({ ...stance(1.2), hips: tilt(16), grow: 1.02, ...twine(1) }) },
    { at: 1, e: 'lin', root: R(0.14, -0.08), pose: S({ ...stance(1.2), hips: tilt(20), ...twine(-1) }) },
  ],
  recovery: [
    { at: 0.35, root: R(0.08, -0.1), pose: S({ hips: tilt(12), armL: to([1.1, 0.3, -0.2], [0, 0.3, -0.1], [0.05, 0.25, 0]), armR: to([1.15, 0.25, 0.22], [0, 0.3, 0.1], [0.05, 0.25, 0]) }) },
    { at: 0.7, root: R(-0.03, -0.02), pose: S({ hips: tilt(-5) }) },
    stand(1),
  ],
};

/** By move id. */
export const TENTACLE_MOVE_CLIPS: MoveClips<TentaclePose> = {
  'feeler-flick': FEELER_FLICK,
  'toe-lash': TOE_LASH,
  'long-spar': LONG_SPAR,
  'keel-prod': KEEL_PROD,
  'cross-lash': CROSS_LASH,
  'fathom-sweep': FATHOM_SWEEP,
  'drift-jab': DRIFT_JAB,
  'hanging-coil': HANGING_COIL,
  'swell-slap': SWELL_SLAP,
  'trailing-lash': TRAILING_LASH,
  'anchor-drop': ANCHOR_DROP,
  'six-heel-stamp': SIX_HEEL_STAMP,
  'buoy-toss': BUOY_TOSS,
  'seabed-scythe': SEABED_SCYTHE,
  'undertow-line-l': UNDERTOW_PULL,
  'undertow-line-m': UNDERTOW_SLAM,
  'undertow-line-h': UNDERTOW_THROW,
  'bulkhead-shove-l': shove(1.68),
  'bulkhead-shove-m': shove(1.98),
  'bulkhead-shove-h': shove(2.28),
  'kelp-helix-l': KELP_HELIX,
  'kelp-helix-m': KELP_HELIX,
  'kelp-helix-h': KELP_HELIX,
  'eddy-wheel-l': EDDY_WHEEL,
  'eddy-wheel-m': EDDY_WHEEL,
  'eddy-wheel-h': EDDY_WHEEL,
  'coil-heave': COIL_HEAVE,
  'six-line-squall': SIX_LINE_SQUALL,
  'mooring-knot': MOORING_KNOT,
  'riptide-reel': RIPTIDE_REEL,
};
