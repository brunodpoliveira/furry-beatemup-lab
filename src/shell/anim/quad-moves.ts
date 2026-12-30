// The clip of each move of the quadruped (style `feral`). Pure data. Task 0409 wrote these poses for this game.
// The light, the medium and the heavy form of a special share one clip. Their frame data makes them different.
// `quad-pose.ts` explains the turns, the paw targets and the leg directions.

import { paw, QUAD_YAW } from '../rig/quad-poses.ts';
import type { LegDirections, PawTarget, QuadKey, QuadPose } from '../rig/quad-sampler.ts';
import type { FreeKey, HoldClip, MoveClip, MoveClips, Part, PartKey } from './clip.ts';
import { d, w } from './pose.ts';
import { legs, pitch, Q, R, type Legs } from './quad-pose.ts';

type Clip = MoveClip<QuadPose>;
type At = PartKey<QuadPose>;

/** The stand at the start (`at: 0`) or at the end (`at: 1`) of a move. */
const stance = (at: number): At => ({ at, root: R(), pose: Q() });

// --- a turn of the whole body -----------------------------------------------------------------------------------

/** The distance from the hips to the middle of the body, in metres. */
const MIDDLE = 0.4;
/** The way that the hips go along the stage when the body turns about its middle. */
const turnX = (yaw: number): number => MIDDLE * (Math.sin((QUAD_YAW * Math.PI) / 180) - Math.sin((yaw * Math.PI) / 180));
/** The hips of a body that turned about its middle. */
const turned = (yaw: number, x = 0, y = 0): QuadKey['root'] => R(turnX(yaw) + x, y, yaw);
/** The paws that turned with it. */
const turnedPaws = (yaw: number, ...four: readonly [PawTarget, PawTarget, PawTarget, PawTarget]): Legs => {
  const [a, b, c, e] = four.map((p) => ({ ...p, x: p.x + turnX(yaw) })) as [PawTarget, PawTarget, PawTarget, PawTarget];
  return legs(a, b, c, e);
};

// --- ground normals ---------------------------------------------------------------------------------------------

/** The neck stretches, and the front teeth snap one time. */
const NIP: Clip = {
  startup: [
    stance(0),
    { at: 0.55, root: R(-0.05, -0.06), pose: Q({ spine: pitch(3), neck: pitch(-14), head: pitch(18), legs: legs(paw(0.08), paw(-0.02), paw(0.03), paw(-0.05)) }) },
  ],
  active: [
    { at: 0, e: 'out', root: R(0.1, -0.04), pose: Q({ hips: pitch(-1), spine: pitch(-2), neck: pitch(34), head: pitch(-32), legs: legs(paw(0.2), paw(0.02), paw(0.03), paw(-0.1)), tail: { root: d(0, 0.35, -1), tip: d(0, 0.1, -1) } }) },
    { at: 1, root: R(0.12, -0.05), pose: Q({ hips: pitch(0), spine: pitch(-2), neck: pitch(38), head: pitch(-22), legs: legs(paw(0.2), paw(0.02), paw(0.03), paw(-0.1)), tail: { root: d(0, 0.35, -1), tip: d(0, 0.2, -1) } }) },
  ],
  recovery: [
    { at: 0.45, root: R(0.04, -0.04), pose: Q({ neck: pitch(12), head: pitch(4), legs: legs(paw(0.14), paw(0), paw(0.03), paw(-0.07)) }) },
    stance(1),
  ],
};

/** The near front paw goes back, and it swings low across the floor. */
const PAW_SWAT: Clip = {
  startup: [
    stance(0),
    {
      at: 0.55, root: R(-0.04, -0.09), pose: Q({
        hips: [['x', 2], ['z', -5]], chest: [['y', 8]], neck: pitch(18), head: pitch(-6), legs: legs(paw(0.12), paw(-0.14, 0.15, 70), paw(0.05), paw(-0.07)),
      }),
    },
  ],
  active: [
    {
      at: 0, e: 'out', root: R(0.08, -0.12), pose: Q({
        hips: [['x', 6], ['z', 5]], chest: [['x', 3], ['y', -10]], neck: pitch(12), head: pitch(-10), legs: legs(paw(0.1), paw(0.47, 0.17, -20), paw(0.05), paw(-0.1)),
        tail: { root: d(0.3, 0.4, -1), tip: d(0.6, 0.1, -1) },
      }),
    },
    {
      at: 1, root: R(0.09, -0.13), pose: Q({
        hips: [['x', 7], ['z', 6]], chest: [['x', 4], ['y', 6]], neck: pitch(14), head: pitch(-10), legs: legs(paw(0.1), paw(0.44, 0.06, 0), paw(0.05), paw(-0.1)),
        tail: { root: d(0.3, 0.4, -1), tip: d(0.7, 0, -1) },
      }),
    },
  ],
  recovery: [
    { at: 0.4, root: R(0.04, -0.08), pose: Q({ hips: pitch(2), neck: pitch(8), legs: legs(paw(0.08), paw(0.2, 0.08, 30), paw(0.04), paw(-0.07)) }) },
    stance(1),
  ],
};

/** The front rises, and the near paw pulls its claws down through the target. */
const RAKING_CLAW: Clip = {
  startup: [
    stance(0),
    {
      at: 0.6, root: R(0, -0.12), pose: Q({
        hips: pitch(-24), spine: pitch(-6), chest: [['x', -4], ['y', 14]], neck: pitch(24), head: pitch(8),
        legs: legs(paw(0.12, 0.12, 40), [w(0.35, 0.6, 0.3), w(0.05, 1, 0.1), w(0.6, 0.7, 0)], paw(0.1), paw(-0.03)),
        tail: { root: d(0, -0.2, -1), tip: d(0, 0.2, -1) },
      }),
    },
  ],
  active: [
    {
      at: 0, e: 'out', root: R(0.14, -0.12), pose: Q({
        hips: pitch(-15), spine: pitch(-4), chest: [['x', 2], ['y', -8]], neck: pitch(20), head: pitch(4),
        legs: legs(paw(0.2, 0.04, 25), [w(1, 0.12, 0.15), w(1, 0.02, 0), w(0.75, -0.65, 0)], paw(0.12), paw(-0.06)),
        tail: { root: d(0, 0.1, -1), tip: d(0, 0.5, -1) },
      }),
    },
    {
      at: 1, root: R(0.17, -0.13), pose: Q({
        hips: pitch(-4), spine: pitch(2), chest: [['x', 6], ['y', -14]], neck: pitch(18), head: pitch(8),
        legs: legs(paw(0.2), [w(0.95, -0.5, -0.1), w(0.8, -0.65, -0.1), w(0.35, -0.95, 0)], paw(0.12), paw(-0.08)),
        tail: { root: d(0, 0.4, -1), tip: d(0, 0.6, -1) },
      }),
    },
  ],
  recovery: [
    { at: 0.35, root: R(0.12, -0.13), pose: Q({ hips: pitch(4), spine: pitch(4), neck: pitch(12), legs: legs(paw(0.18), paw(0.24, 0.02, 20), paw(0.1), paw(-0.07)) }) },
    { at: 0.7, root: R(0.04, -0.05), pose: Q({ neck: pitch(5), legs: legs(paw(0.12), paw(0.08), paw(0.05), paw(-0.06)) }) },
    stance(1),
  ],
};

/** The head turns away to the camera, and the far shoulder pushes into the target. */
const SHOULDER_BUMP: Clip = {
  startup: [
    stance(0),
    {
      at: 0.6, root: R(-0.12, -0.14), pose: Q({
        hips: pitch(-3), spine: pitch(6), neck: pitch(20), head: [['x', 2], ['y', -16]], legs: legs(paw(0.02), paw(-0.06), paw(0.04), paw(-0.05)),
        tail: { root: d(0, 0.1, -1), tip: d(0, -0.5, -1) },
      }),
    },
  ],
  active: [
    {
      at: 0, e: 'out', root: R(0.29, -0.09, 56), pose: Q({
        hips: [['x', -4], ['z', 8]], spine: [['x', -2], ['y', 8]], chest: [['x', 2], ['y', 6], ['z', 8]], neck: [['x', 34], ['y', -34]], head: [['x', 14], ['y', -34]],
        legs: legs(paw(0.34, 0.05, 20), paw(0.2), paw(0.04, 0, 20), paw(-0.1, 0, 34)), tail: { root: d(-0.2, 0.5, -1), tip: d(-0.3, 0.6, -1) },
      }),
    },
    {
      at: 1, root: R(0.32, -0.12, 52), pose: Q({
        hips: [['x', 0], ['z', 9]], spine: [['x', -1], ['y', 10]], chest: [['x', 4], ['y', 8], ['z', 8]], neck: [['x', 38], ['y', -38]], head: [['x', 16], ['y', -34]],
        legs: legs(paw(0.38), paw(0.22), paw(0.1), paw(-0.06, 0, 34)), tail: { root: d(-0.2, 0.5, -1), tip: d(-0.3, 0.8, -1) },
      }),
    },
  ],
  recovery: [
    { at: 0.4, root: R(0.18, -0.12, 62), pose: Q({ spine: pitch(4), neck: [['x', 16], ['y', -14]], head: [['x', 6], ['y', -10]], legs: legs(paw(0.26), paw(0.14), paw(0.12), paw(-0.02)) }) },
    stance(1),
  ],
};

/** The body jumps forward half a step, and the full jaw closes. */
const DEEP_BITE: Clip = {
  startup: [
    stance(0),
    {
      at: 0.55, root: R(-0.13, -0.2), pose: Q({
        hips: pitch(-3), spine: pitch(8), chest: pitch(2), neck: pitch(-6), head: pitch(12), legs: legs(paw(0.04), paw(-0.04), paw(0.05), paw(-0.04)),
        tail: { root: d(0, -0.1, -1), tip: d(0, 0.3, -1) },
      }),
    },
  ],
  active: [
    {
      at: 0, e: 'out', root: R(0.24, -0.02), pose: Q({
        hips: pitch(-7), spine: pitch(-2), chest: pitch(0), neck: pitch(40), head: pitch(-24), lift: 0.05,
        legs: legs(paw(0.46, 0.18, 10), paw(0.36, 0.12, 20), paw(0.04, 0, 40), paw(-0.06, 0, 45)), tail: { root: d(0, 0.1, -1), tip: d(0, -0.1, -1) },
      }),
    },
    {
      at: 1, e: 'in', root: R(0.3, -0.1), pose: Q({
        hips: pitch(2), spine: pitch(2), chest: pitch(2), neck: pitch(44), head: pitch(-6),
        legs: legs(paw(0.42), paw(0.32), paw(0.12, 0.03, 40), paw(0.02, 0.02, 45)), tail: { root: d(0, 0.6, -1), tip: d(0, 0.7, -1) },
      }),
    },
  ],
  recovery: [
    { at: 0.25, root: R(0.24, -0.15), pose: Q({ hips: pitch(4), spine: pitch(4), neck: [['x', 40], ['y', -22]], head: [['x', 4], ['z', 12]], legs: legs(paw(0.4), paw(0.28), paw(0.2), paw(0.08)) }) },
    { at: 0.6, root: R(0.1, -0.09), pose: Q({ neck: [['x', 14], ['y', 6]], legs: legs(paw(0.22), paw(0.12), paw(0.12), paw(0.02)) }) },
    stance(1),
  ],
};

/** The yaw of a body that turned its rump to the target. The turn shows the back of the body to the camera. */
const RUMP = QUAD_YAW + 180;

/** The body turns around on its front paws, and both rear legs kick. Then it turns back. */
const BUCK_KICK: Clip = {
  startup: [
    stance(0),
    {
      at: 0.4, root: turned(150, 0.02, -0.12), pose: Q({
        hips: pitch(6), spine: [['x', 6], ['y', 16]], neck: pitch(24), legs: turnedPaws(150, paw(0.04), paw(0), paw(0, 0.06, 40), paw(0, 0.08, 40)),
        tail: { root: d(0, 0.2, -1), tip: d(0, 0, -1), lag: 0.4 },
      }),
    },
    {
      at: 0.75, root: turned(238, 0.04, 0), pose: Q({
        hips: pitch(18), spine: pitch(10), neck: pitch(26), head: pitch(10),
        legs: legs(paw(turnX(238) + 0.02), paw(turnX(238) - 0.04), [d(0, -0.6, 0.8), d(0, -0.35, -0.9), d(0, -0.8, 0.4)], [d(0, -0.5, 0.85), d(0, -0.45, -0.9), d(0, -0.8, 0.4)]),
        tail: { root: d(0, 0.9, -0.6), tip: d(0, 1, 0), lag: 0.3 },
      }),
    },
  ],
  active: [
    {
      at: 0, e: 'out', root: turned(RUMP, 0.1, 0.02), pose: Q({
        hips: pitch(27), spine: pitch(4), chest: pitch(-4), neck: pitch(28), head: pitch(24),
        legs: legs(paw(turnX(RUMP) + 0.02), paw(turnX(RUMP) - 0.05), [w(1, 0.02, 0.05), w(1, -0.05, 0), w(0.5, 0.85, 0)], [w(1, -0.14, 0), w(1, -0.16, 0), w(0.6, 0.8, 0)]),
        tail: { root: d(0, 1, -0.3), tip: d(0, 0.7, 0.8), lag: 0 },
      }),
    },
    {
      at: 1, root: turned(RUMP, 0.13, 0), pose: Q({
        hips: pitch(22), spine: pitch(3), chest: pitch(-2), neck: pitch(24), head: pitch(26),
        legs: legs(paw(turnX(RUMP) + 0.02), paw(turnX(RUMP) - 0.05), [w(1, -0.06, 0.05), w(1, -0.16, 0), w(0.55, 0.8, 0)], [w(1, -0.24, 0), w(1, -0.34, 0), w(0.6, 0.75, 0)]),
        tail: { root: d(0, 1, -0.4), tip: d(0, 0.9, 0.4), lag: 0.2 },
      }),
    },
  ],
  recovery: [
    { at: 0.3, root: turned(RUMP, 0.05, -0.1), pose: Q({ hips: pitch(2), spine: pitch(4), neck: pitch(16), legs: turnedPaws(RUMP, paw(0.02), paw(-0.05), paw(0.1), paw(0.02)), tail: { root: d(0, 0.6, -1), tip: d(0, 0.3, -1), lag: 0.6 } }) },
    { at: 0.65, root: turned(150, 0, -0.1), pose: Q({ spine: [['x', 4], ['y', -14]], neck: pitch(10), legs: turnedPaws(150, paw(0.04, 0.06, 30), paw(0, 0.05, 30), paw(0), paw(0)), tail: { root: d(0, 0.3, -1), tip: d(0, -0.2, -1), lag: 0.5 } }) },
    stance(1),
  ],
};

// --- air normals ------------------------------------------------------------------------------------------------

const TUCK_NEAR: LegDirections = [d(0, -0.75, 0.65), d(0, -0.45, -0.9), d(0, -0.9, -0.45)];
const TUCK_FAR: LegDirections = [d(0, -0.5, 0.87), d(0, -0.7, -0.7), d(0, -0.9, -0.3)];
const TUCK_REAR_FAR: LegDirections = [d(0, -0.55, 0.85), d(0, -0.6, -0.8), d(0, -0.75, 0.3)];
const TUCK_REAR_NEAR: LegDirections = [d(0, -0.75, 0.6), d(0, -0.5, -0.87), d(0, -0.8, -0.3)];
const TUCKED = legs(TUCK_FAR, TUCK_NEAR, TUCK_REAR_FAR, TUCK_REAR_NEAR);

/** The folded body of a jump. */
const AIR_START: At = { at: 0, root: R(0, -0.18), pose: Q({ hips: pitch(-8), spine: pitch(10), chest: pitch(6), neck: pitch(5), head: pitch(9), legs: TUCKED, tail: { root: d(0, 0.25, -1), tip: d(0, 0.1, -1) } }) };
/** The front paws look for the floor. */
const DESCENT: At = {
  at: 1, root: R(0, -0.06), pose: Q({
    hips: pitch(12), spine: pitch(4), neck: pitch(-10), head: pitch(6),
    legs: legs([d(0, -0.9, 0.4), d(0, -0.95, 0.3), d(0, -0.7, 0.7)], [d(0, -0.95, 0.25), d(0, -0.98, 0.15), d(0, -0.75, 0.65)], TUCK_REAR_FAR, TUCK_REAR_NEAR),
    tail: { root: d(0, 0.7, -1), tip: d(0, 0.6, -1) },
  }),
};
/** The front paws take the weight, and then the rear paws. */
const LANDING: Part<QuadPose> = [
  { at: 0.45, root: R(0.02, -0.18), pose: Q({ hips: pitch(4), spine: pitch(7), chest: pitch(3), neck: pitch(16), head: pitch(4), legs: legs(paw(0.12), paw(0.04), paw(0.06), paw(-0.05)), tail: { root: d(0, 0.5, -1), tip: d(0, 0.1, -1) } }) },
  stance(1),
];

/** The teeth snap in front of the nose. */
const AIR_NIP: Clip = {
  startup: [
    AIR_START,
    { at: 0.55, root: R(-0.04, -0.17), pose: Q({ hips: pitch(-12), spine: pitch(10), chest: pitch(6), neck: pitch(-14), head: pitch(20), legs: TUCKED, tail: { root: d(0, 0, -1), tip: d(0, 0.2, -1) } }) },
  ],
  active: [
    { at: 0, e: 'out', root: R(0.08, -0.17), pose: Q({ hips: pitch(-4), spine: pitch(-2), chest: pitch(-2), neck: pitch(36), head: pitch(-30), legs: TUCKED, tail: { root: d(0, 0.2, -1), tip: d(0, 0.2, -1) } }) },
    { at: 1, root: R(0.07, -0.17), pose: Q({ hips: pitch(-2), spine: pitch(0), chest: pitch(0), neck: pitch(38), head: pitch(-20), legs: TUCKED, tail: { root: d(0, 0.3, -1), tip: d(0, 0.3, -1) } }) },
  ],
  fall: [DESCENT],
  recovery: LANDING,
};

/** Both front paws tap down and forward. */
const PAW_TAP: Clip = {
  startup: [
    AIR_START,
    {
      at: 0.55, root: R(-0.03, -0.14), pose: Q({
        hips: pitch(-16), spine: pitch(8), chest: pitch(6), neck: pitch(12), head: pitch(12),
        legs: legs([d(0, -0.1, 1), d(0, -0.9, -0.4), d(0, -0.9, 0.1)], [d(0, -0.3, 1), d(0, -0.95, -0.3), d(0, -0.9, 0.1)], TUCK_REAR_FAR, TUCK_REAR_NEAR),
        tail: { root: d(0, 0.1, -1), tip: d(0, 0.3, -1) },
      }),
    },
  ],
  active: [
    {
      at: 0, e: 'out', root: R(0.06, -0.14), pose: Q({
        hips: pitch(3), spine: pitch(4), chest: pitch(2), neck: pitch(2), head: pitch(16),
        legs: legs([w(0.85, -0.6, -0.05), w(0.85, -0.55, 0), w(0.9, -0.5, 0)], [w(0.65, -0.78, 0.05), w(0.75, -0.7, 0), w(0.85, -0.6, 0)], TUCK_REAR_FAR, TUCK_REAR_NEAR),
        tail: { root: d(0, 0.5, -1), tip: d(0, 0.5, -1) },
      }),
    },
    {
      at: 1, root: R(0.05, -0.14), pose: Q({
        hips: pitch(6), spine: pitch(4), chest: pitch(3), neck: pitch(4), head: pitch(18),
        legs: legs([w(0.72, -0.72, -0.05), w(0.75, -0.68, 0), w(0.8, -0.6, 0)], [w(0.52, -0.88, 0.05), w(0.62, -0.8, 0), w(0.75, -0.7, 0)], TUCK_REAR_FAR, TUCK_REAR_NEAR),
        tail: { root: d(0, 0.6, -1), tip: d(0, 0.5, -1) },
      }),
    },
  ],
  fall: [DESCENT],
  recovery: LANDING,
};

/** The body stands up in the air, and both front paws pull their claws down. */
const AIR_RAKE: Clip = {
  startup: [
    AIR_START,
    {
      at: 0.6, root: R(0.06, -0.12), pose: Q({
        hips: pitch(-34), spine: pitch(-6), chest: pitch(-4), neck: pitch(30), head: pitch(14),
        legs: legs([w(0.55, 0.8, -0.1), w(0.2, 1, 0), w(0.7, 0.7, 0)], [w(0.3, 0.9, 0.2), w(0, 1, 0.05), w(0.6, 0.7, 0)], TUCK_REAR_FAR, TUCK_REAR_NEAR),
        tail: { root: d(0, -0.3, -1), tip: d(0, 0, -1) },
      }),
    },
  ],
  active: [
    {
      at: 0, e: 'out', root: R(0.08, -0.14), pose: Q({
        hips: pitch(-16), spine: pitch(2), chest: pitch(4), neck: pitch(24), head: pitch(6),
        legs: legs([w(1, 0.2, -0.05), w(1, 0.12, 0), w(0.8, -0.6, 0)], [w(1, 0, 0.1), w(1, -0.08, 0), w(0.75, -0.65, 0)], TUCK_REAR_FAR, TUCK_REAR_NEAR),
        tail: { root: d(0, 0.1, -1), tip: d(0, 0.5, -1) },
      }),
    },
    {
      at: 1, root: R(0.08, -0.14), pose: Q({
        hips: pitch(4), spine: pitch(8), chest: pitch(8), neck: pitch(16), head: pitch(8),
        legs: legs([w(0.85, -0.6, -0.05), w(0.7, -0.75, 0), w(0.2, -1, 0)], [w(0.7, -0.75, 0.1), w(0.55, -0.85, 0), w(0.1, -1, 0)], TUCK_REAR_FAR, TUCK_REAR_NEAR),
        tail: { root: d(0, 0.6, -1), tip: d(0, 0.7, -0.8) },
      }),
    },
  ],
  fall: [DESCENT],
  recovery: LANDING,
};

/** The body rolls about its middle, and the tail whips forward past the rump. Then it turns back. */
const BRUSH_FLICK: Clip = {
  startup: [
    AIR_START,
    { at: 0.5, root: turned(140, 0, -0.16), pose: Q({ hips: [['x', -4], ['z', 24]], spine: pitch(14), chest: pitch(10), neck: pitch(18), head: pitch(12), legs: TUCKED, tail: { root: d(0, 0.1, -1), tip: d(0, 0.2, -1), lag: 0.6 } }) },
  ],
  active: [
    { at: 0, e: 'lin', root: turned(RUMP, 0.02, -0.14), pose: Q({ hips: [['x', 6], ['z', 34]], spine: pitch(12), chest: pitch(10), neck: pitch(22), head: pitch(12), legs: TUCKED, tail: { root: d(0, 0.12, -1), tip: d(0, 0.15, -1), lag: 0 } }) },
    { at: 1, root: turned(RUMP + 14, 0.02, -0.14), pose: Q({ hips: [['x', 6], ['z', 20]], spine: pitch(12), chest: pitch(10), neck: pitch(20), head: pitch(12), legs: TUCKED, tail: { root: d(0, 0.05, -1), tip: d(0, -0.35, -1), lag: 0.1 } }) },
  ],
  fall: [{ ...DESCENT, root: R(turnX(QUAD_YAW + 360), -0.06, QUAD_YAW + 360) }],
  recovery: [
    { ...LANDING[0], root: { ...LANDING[0].root, yaw: QUAD_YAW + 360 } },
    { at: 1, root: R(0, 0, QUAD_YAW + 360), pose: Q() },
  ],
};

/** The head goes high with the jaw over the target, and the whole front throws it down. */
const JAW_SLAM: Clip = {
  startup: [
    AIR_START,
    {
      at: 0.6, root: R(0, -0.1), pose: Q({
        hips: pitch(-30), spine: pitch(-6), chest: pitch(-8), neck: pitch(-10), head: pitch(26),
        legs: legs([d(0, -0.3, 1), d(0, -0.8, -0.6), d(0, -0.9, -0.2)], [d(0, -0.5, 0.9), d(0, -0.7, -0.7), d(0, -0.9, -0.3)], TUCK_REAR_FAR, TUCK_REAR_NEAR),
        tail: { root: d(0, -0.4, -1), tip: d(0, -0.1, -1) },
      }),
    },
  ],
  active: [
    {
      at: 0, e: 'out', root: R(0.1, -0.1), pose: Q({
        hips: pitch(-6), spine: pitch(6), chest: pitch(6), neck: pitch(24), head: pitch(14),
        legs: legs([d(0, -0.6, 0.8), d(0, -0.8, -0.6), d(0, -0.9, -0.2)], [d(0, -0.8, 0.6), d(0, -0.7, -0.7), d(0, -0.9, -0.3)], TUCK_REAR_FAR, TUCK_REAR_NEAR),
        tail: { root: d(0, 0.3, -1), tip: d(0, 0.6, -1) },
      }),
    },
    {
      at: 1, root: R(0.12, -0.02), pose: Q({
        hips: pitch(16), spine: pitch(12), chest: pitch(10), neck: pitch(34), head: pitch(24),
        legs: legs([d(0, -0.8, -0.5), d(0, -0.8, -0.6), d(0, -0.9, -0.2)], [d(0, -0.85, -0.3), d(0, -0.7, -0.7), d(0, -0.9, -0.3)], [d(0, -0.8, -0.6), d(0, -0.6, -0.8), d(0, -0.8, -0.5)], [d(0, -0.7, -0.75), d(0, -0.5, -0.87), d(0, -0.7, -0.6)]),
        tail: { root: d(0, 1, -0.6), tip: d(0, 1, 0.1) },
      }),
    },
  ],
  fall: [DESCENT],
  recovery: LANDING,
};

/** The back makes an arch, and all four paws push down together. */
const FOUR_PAW_STOMP: Clip = {
  startup: [
    AIR_START,
    {
      at: 0.6, root: R(0, -0.04), pose: Q({
        hips: pitch(-14), spine: pitch(18), chest: pitch(14), neck: pitch(10), head: pitch(14),
        legs: legs([d(0, 0.1, 1), d(0, -0.8, -0.6), d(0, -0.8, -0.3)], [d(0, -0.1, 1), d(0, -0.75, -0.65), d(0, -0.8, -0.3)], [d(0, -0.2, 1), d(0, -0.5, -0.8), d(0, -0.8, 0.3)], [d(0, -0.35, 0.95), d(0, -0.4, -0.9), d(0, -0.8, 0.2)]),
        tail: { root: d(0, 0.4, -1), tip: d(0, 1, -0.3) },
      }),
    },
  ],
  active: [
    {
      at: 0, e: 'out', root: R(0, -0.07), pose: Q({
        hips: pitch(-16), spine: pitch(18), chest: pitch(14), neck: pitch(14), head: pitch(22),
        legs: legs([w(0.42, -0.9, -0.1), w(0.36, -0.95, -0.05), w(0.75, -0.65, 0)], [w(0.24, -0.97, 0.1), w(0.2, -0.98, 0.05), w(0.75, -0.65, 0)], [w(0.1, -1, -0.1), w(-0.08, -1, -0.05), w(0.7, -0.7, 0)], [w(-0.08, -1, 0.1), w(-0.24, -0.97, 0.05), w(0.7, -0.7, 0)]),
        tail: { root: d(0, 1, -0.5), tip: d(0, 1, 0.4) },
      }),
    },
    {
      at: 1, root: R(0, -0.05), pose: Q({
        hips: pitch(-13), spine: pitch(15), chest: pitch(11), neck: pitch(12), head: pitch(22),
        legs: legs([w(0.42, -0.92, -0.1), w(0.32, -0.96, -0.05), w(0.8, -0.6, 0)], [w(0.24, -0.98, 0.1), w(0.16, -0.99, 0.05), w(0.8, -0.6, 0)], [w(0.1, -1, -0.1), w(-0.12, -1, -0.05), w(0.75, -0.65, 0)], [w(-0.08, -1, 0.1), w(-0.28, -0.96, 0.05), w(0.75, -0.65, 0)]),
        tail: { root: d(0, 1, -0.7), tip: d(0, 1, 0.1) },
      }),
    },
  ],
  fall: [DESCENT],
  recovery: LANDING,
};

// --- command normals --------------------------------------------------------------------------------------------

/** The head goes under the target, and the front legs push it up. */
const SNOUT_HEAVE: Clip = {
  startup: [
    stance(0),
    {
      at: 0.6, root: R(-0.02, -0.16), pose: Q({
        hips: pitch(14), spine: pitch(4), chest: pitch(4), neck: pitch(56), head: pitch(4), legs: legs(paw(0.16), paw(0.06), paw(0.05), paw(-0.05)),
        tail: { root: d(0, 0.5, -1), tip: d(0, 0.8, -1) },
      }),
    },
  ],
  active: [
    {
      at: 0, e: 'in', root: R(0.18, -0.12), pose: Q({
        hips: pitch(4), spine: pitch(0), chest: pitch(-4), neck: pitch(36), head: pitch(-24), legs: legs(paw(0.26), paw(0.16), paw(0.1), paw(-0.02)),
        tail: { root: d(0, 0.1, -1), tip: d(0, 0.1, -1) },
      }),
    },
    {
      at: 0.5, root: R(0.3, -0.1), pose: Q({
        hips: pitch(-22), spine: pitch(-6), chest: pitch(-6), neck: pitch(26), head: pitch(-34),
        legs: legs([w(0.5, -0.85, -0.05), w(0.1, -1, 0), w(0.5, -0.8, 0)], [w(0.3, -0.95, 0.05), w(-0.1, -1, 0), w(0.4, -0.9, 0)], paw(0.16), paw(0.04)),
        tail: { root: d(0, -0.4, -1), tip: d(0, 0, -1) },
      }),
    },
    {
      at: 1, root: R(0.42, -0.06), pose: Q({
        hips: pitch(-36), spine: pitch(-8), chest: pitch(-6), neck: pitch(30), head: pitch(-32),
        legs: legs([w(0.7, -0.7, -0.05), w(0.2, -0.95, 0), w(0.6, -0.7, 0)], [w(0.55, -0.85, 0.05), w(0, -1, 0), w(0.5, -0.8, 0)], paw(0.32), paw(0.2)),
        tail: { root: d(0, -0.6, -1), tip: d(0, 0.1, -1) },
      }),
    },
  ],
  recovery: [
    { at: 0.45, root: R(0.16, -0.17), pose: Q({ hips: pitch(4), spine: pitch(6), neck: pitch(24), legs: legs(paw(0.26), paw(0.16), paw(0.18), paw(0.06)), tail: { root: d(0, 0.5, -1), tip: d(0, 0.1, -1) } }) },
    stance(1),
  ],
};

/** The chest slides low on its front legs, and the jaw bites at the feet. */
const ANKLE_SNAP: Clip = {
  startup: [
    stance(0),
    {
      at: 0.5, root: R(-0.08, -0.16), pose: Q({
        hips: pitch(8), spine: pitch(6), neck: pitch(30), head: pitch(8), legs: legs(paw(0.12), paw(0), paw(0.04), paw(-0.06)), tail: { root: d(0, 0.4, -1), tip: d(0, 0.7, -1) },
      }),
    },
  ],
  active: [
    {
      at: 0, e: 'out', root: R(0.2, -0.17), pose: Q({
        hips: pitch(25), spine: pitch(2), chest: pitch(-8), neck: pitch(50), head: pitch(-34),
        legs: legs(paw(0.52), paw(0.4), paw(0.06, 0, 20), paw(-0.08, 0, 30)), tail: { root: d(0, 0.9, -0.8), tip: d(0, 1, -0.4) },
      }),
    },
    {
      at: 1, root: R(0.25, -0.19), pose: Q({
        hips: pitch(25), spine: pitch(3), chest: pitch(-8), neck: pitch(56), head: pitch(-22),
        legs: legs(paw(0.54), paw(0.42), paw(0.08, 0, 20), paw(-0.06, 0, 30)), tail: { root: d(0, 1, -0.7), tip: d(0, 1, 0) },
      }),
    },
  ],
  recovery: [
    { at: 0.35, root: R(0.2, -0.19), pose: Q({ hips: pitch(20), spine: pitch(4), neck: [['x', 40], ['y', -18]], head: [['x', -4], ['z', 10]], legs: legs(paw(0.42), paw(0.3), paw(0.12), paw(0)), tail: { root: d(0, 0.8, -1), tip: d(0, 0.6, -1) } }) },
    { at: 0.7, root: R(0.08, -0.1), pose: Q({ hips: pitch(6), neck: pitch(12), legs: legs(paw(0.2), paw(0.08), paw(0.08), paw(-0.03)) }) },
    stance(1),
  ],
};

// --- moves from the run -----------------------------------------------------------------------------------------

/** The four paws of a gallop: far apart, then together under the body. */
const RUN_LONG: Legs = legs(paw(0.36, 0.12, 5), paw(0.24, 0.06, 15), paw(-0.24, 0.1, 60), paw(-0.32, 0.06, 60));
const RUN_SHORT: Legs = legs(paw(-0.1, 0.08, 60), paw(-0.2, 0.05, 55), paw(0.24, 0.06, 20), paw(0.14, 0.02, 20));
/** A move from the run starts in a long step. */
const RUN_START: At = {
  at: 0, root: R(0.05, -0.08), pose: Q({ hips: pitch(4), spine: pitch(-4), neck: pitch(32), head: pitch(-20), legs: RUN_LONG, lift: 0.03, tail: { root: d(0, 0.2, -1), tip: d(0, 0, -1) } }),
};
/** All four paws brake in front of their places. */
const skid = (at: number): At => ({
  at, root: R(-0.04, -0.16), pose: Q({
    hips: pitch(-7), spine: pitch(5), chest: pitch(3), neck: pitch(8), head: pitch(10), legs: legs(paw(0.26, 0, -8), paw(0.18, 0, -8), paw(0.18), paw(0.08)),
    tail: { root: d(0, 0.5, -1), tip: d(0, 0.9, -0.6) },
  }),
});

/** The jaw snaps to the side at full speed. The legs keep the gallop. */
const PASSING_BITE: Clip = {
  startup: [
    RUN_START,
    { at: 0.6, root: R(0.02, -0.11), pose: Q({ hips: pitch(-4), spine: pitch(10), chest: [['x', 6], ['y', 8]], neck: [['x', 14], ['y', 34]], head: [['x', 0], ['y', 20]], legs: RUN_SHORT, tail: { root: d(0, 0, -1), tip: d(0, -0.2, -1) } }) },
  ],
  active: [
    {
      at: 0, e: 'out', root: R(0.14, -0.07), pose: Q({
        hips: [['x', -2], ['z', -8]], spine: pitch(-4), chest: [['x', -2], ['y', -6]], neck: [['x', 36], ['y', -12]], head: [['x', -30], ['y', -14], ['z', -26]],
        legs: RUN_LONG, lift: 0.04, tail: { root: d(0.3, 0.2, -1), tip: d(0.5, 0.2, -1) },
      }),
    },
    {
      at: 1, root: R(0.14, -0.1), pose: Q({
        hips: [['x', 2], ['z', -8]], spine: pitch(2), chest: [['x', 0], ['y', -14]], neck: [['x', 38], ['y', -28]], head: [['x', -20], ['y', -30], ['z', -30]],
        legs: RUN_SHORT, tail: { root: d(0.5, 0.3, -1), tip: d(0.8, 0.3, -1) },
      }),
    },
  ],
  recovery: [skid(0.45), stance(1)],
};

/** The body drops flat, and it slides into the feet of the target with its front legs out. */
const BELLY_SLIDE: Clip = {
  startup: [
    RUN_START,
    {
      at: 0.6, root: R(0.08, -0.26), pose: Q({
        hips: pitch(8), spine: pitch(0), neck: pitch(28), head: pitch(-22),
        legs: legs([w(0.9, -0.4, -0.1), w(0.9, -0.3, 0), w(1, -0.1, 0)], [w(0.7, -0.6, 0.1), w(0.9, -0.4, 0), w(1, -0.2, 0)], paw(-0.12, 0.04, 40), paw(-0.2, 0.02, 45)),
        tail: { root: d(0, 0.5, -1), tip: d(0, 0.7, -1) },
      }),
    },
  ],
  active: [
    {
      at: 0, root: R(0.16, -0.42), pose: Q({
        hips: pitch(1), spine: pitch(-2), chest: pitch(-4), neck: pitch(34), head: pitch(-34),
        legs: legs([w(1, -0.12, -0.2), w(1, -0.02, -0.05), w(1, 0.05, 0)], [w(0.95, -0.25, 0.25), w(1, -0.06, 0.1), w(1, 0.05, 0)], [w(-0.5, -0.4, -0.5), w(-0.95, -0.15, -0.1), w(-0.9, -0.1, 0)], [w(-0.3, -0.45, 0.6), w(-0.95, -0.15, 0.2), w(-0.9, -0.1, 0)]),
        tail: { root: d(0, 0.35, -1), tip: d(0, 0.2, -1) },
      }),
    },
    {
      at: 1, root: R(0.12, -0.42), pose: Q({
        hips: pitch(1), spine: pitch(-3), chest: pitch(-5), neck: pitch(30), head: pitch(-28),
        legs: legs([w(1, -0.12, -0.25), w(1, 0.04, -0.1), w(0.95, 0.25, 0)], [w(0.9, -0.25, 0.35), w(1, 0, 0.15), w(0.95, 0.2, 0)], [w(-0.6, -0.35, -0.5), w(-1, -0.1, -0.15), w(-0.9, -0.1, 0)], [w(-0.4, -0.4, 0.6), w(-1, -0.1, 0.25), w(-0.9, -0.1, 0)]),
        tail: { root: d(0, 0.6, -1), tip: d(0, 0.8, -1) },
      }),
    },
  ],
  recovery: [
    {
      at: 0.4, root: R(0.04, -0.3), pose: Q({
        hips: pitch(-4), spine: pitch(4), neck: pitch(10), head: pitch(4), legs: legs(paw(0.24), paw(0.12), paw(0.1), paw(0)), tail: { root: d(0, 0.3, -1), tip: d(0, 0, -1) },
      }),
    },
    { at: 0.7, root: R(0, -0.12), pose: Q({ spine: pitch(4), neck: pitch(10), legs: legs(paw(0.14), paw(0.04), paw(0.06), paw(-0.04)) }) },
    stance(1),
  ],
};

// --- the pounces ------------------------------------------------------------------------------------------------

/** The top of the leap comes down on the target with both front paws. */
const LEAP_DOWN: FreeKey<QuadPose> = {
  root: R(0.14, 0), pose: Q({
    hips: pitch(-4), spine: pitch(6), chest: pitch(6), neck: pitch(22), head: pitch(4), lift: 0.24,
    legs: legs([w(0.95, -0.3, -0.05), w(0.95, -0.35, 0), w(0.8, -0.6, 0)], [w(0.85, -0.55, 0.05), w(0.9, -0.5, 0), w(0.8, -0.6, 0)], [d(0, -0.8, -0.5), d(0, -0.5, -0.87), d(0, -0.7, -0.6)], [d(0, -0.6, -0.8), d(0, -0.45, -0.9), d(0, -0.6, -0.7)]),
    tail: { root: d(0, 0.4, -1), tip: d(0, 0.5, -1) },
  }),
};
/** The landing: the body is low, and the front paws press on the place in front of it. */
const POUNCE_LANDED: FreeKey<QuadPose> = {
  root: R(0.08, -0.14), pose: Q({
    hips: pitch(4), spine: pitch(6), chest: pitch(4), neck: pitch(26), head: pitch(4), legs: legs(paw(0.24), paw(0.14), paw(0.1), paw(-0.02)),
    tail: { root: d(0, 0.7, -1), tip: d(0, 0.6, -1) },
  }),
};
/** The paws on a body that lies on the floor: the front paws press on it, and the rear paws stand on the floor. */
const PIN_LEGS: Legs = legs(paw(0.16, 0.2, 8), paw(0.04, 0.22, 8), paw(-0.12), paw(-0.24));

/** The front paws hold the target on the floor. The head goes up, and the jaw goes down to the body for each bite. */
const PIN: HoldClip<QuadPose> = {
  grip: [
    { at: 0, ...LEAP_DOWN },
    { at: 0.95, e: 'in', root: R(-0.04, 0.02), pose: Q({ hips: pitch(-3), spine: pitch(8), chest: pitch(4), neck: pitch(20), head: pitch(12), legs: PIN_LEGS, tail: { root: d(0, 0.8, -1), tip: d(0, 0.9, -0.6) } }) },
  ],
  hits: [
    {
      back: { root: R(-0.06, 0.03), pose: Q({ hips: pitch(-8), spine: pitch(4), chest: pitch(2), neck: [['x', 4], ['y', -10]], head: [['x', 18], ['y', -10]], legs: PIN_LEGS, tail: { root: d(0, 0.5, -1), tip: d(0, 0.9, -0.8) } }) },
      strike: { e: 'in', root: R(-0.02, -0.03), pose: Q({ hips: pitch(8), spine: pitch(14), chest: pitch(12), neck: [['x', 66], ['y', -6]], head: [['x', 2], ['y', -10]], legs: PIN_LEGS, tail: { root: d(0, 0.9, -0.8), tip: d(0, 1, 0) } }) },
    },
    {
      back: { root: R(-0.07, 0.03), pose: Q({ hips: pitch(-8), spine: pitch(4), chest: pitch(2), neck: [['x', 6], ['y', 16]], head: [['x', 14], ['y', 12], ['z', 10]], legs: PIN_LEGS, tail: { root: d(0.3, 0.5, -1), tip: d(0.3, 0.9, -0.8) } }) },
      strike: { e: 'in', root: R(-0.03, -0.03), pose: Q({ hips: pitch(8), spine: pitch(14), chest: pitch(12), neck: [['x', 68], ['y', 10]], head: [['x', 2], ['y', 8], ['z', 12]], legs: PIN_LEGS, tail: { root: d(-0.3, 0.9, -0.8), tip: d(-0.3, 1, 0) } }) },
    },
  ],
  end: [{ at: 1, ...POUNCE_LANDED }],
};

/** A crouch, a low leap with the front paws out, and the landing on the target. */
const pounce = (first: At): Clip => ({
  startup: [
    first,
    {
      at: 0.55, root: R(-0.12, -0.24), pose: Q({
        hips: pitch(-2), spine: pitch(10), chest: pitch(2), neck: pitch(16), head: pitch(-4), legs: legs(paw(0.06), paw(-0.02), paw(0.08), paw(-0.02)),
        tail: { root: d(0, -0.1, -1), tip: d(0, 0.5, -1) },
      }),
    },
  ],
  active: [
    {
      at: 0, e: 'out', root: R(0.12, 0.02), pose: Q({
        hips: pitch(-22), spine: pitch(-4), chest: pitch(0), neck: pitch(26), head: pitch(2), lift: 0.16,
        legs: legs([w(1, 0.12, -0.05), w(1, 0.02, 0), w(0.9, -0.4, 0)], [w(1, -0.12, 0.05), w(1, -0.2, 0), w(0.9, -0.45, 0)], [d(0, -0.6, -0.8), d(0, -0.72, -0.7), d(0, -0.8, -0.6)], [d(0, -0.75, -0.66), d(0, -0.8, -0.6), d(0, -0.9, -0.45)]),
        tail: { root: d(0, -0.1, -1), tip: d(0, -0.3, -1) },
      }),
    },
    { at: 0.55, ...LEAP_DOWN },
    { at: 1, e: 'in', ...POUNCE_LANDED },
  ],
  hold: PIN,
  recovery: [
    { at: 0.4, root: R(0, -0.16), pose: Q({ hips: pitch(1), spine: pitch(6), neck: pitch(12), head: pitch(6), legs: legs(paw(0.14), paw(0.05), paw(0.06), paw(-0.05)), tail: { root: d(0, 0.5, -1), tip: d(0, 0.1, -1) } }) },
    stance(1),
  ],
});

// --- specials ---------------------------------------------------------------------------------------------------

/** The forehead is the front of the body, and the ears lie back. */
const RAM_HEAD: Partial<QuadPose> = { chest: pitch(6), neck: pitch(52), head: pitch(30) };
/** The head goes down, and the body runs into the target behind it. */
const THICKET_RAM: Clip = {
  startup: [
    stance(0),
    {
      at: 0.55, root: R(-0.14, -0.18), pose: Q({
        hips: pitch(4), spine: pitch(8), chest: pitch(4), neck: pitch(36), head: pitch(26), legs: legs(paw(0.04), paw(-0.1, 0.1, 60), paw(0.04), paw(-0.08)),
        tail: { root: d(0, 0.7, -1), tip: d(0, 1, -0.6) },
      }),
    },
  ],
  active: [
    { at: 0, root: R(0.16, -0.09), pose: Q({ ...RAM_HEAD, hips: pitch(3), spine: pitch(-2), legs: RUN_LONG, lift: 0.03, tail: { root: d(0, 0.35, -1), tip: d(0, 0.1, -1) } }) },
    { at: 0.33, root: R(0.1, -0.12), pose: Q({ ...RAM_HEAD, hips: pitch(-5), spine: pitch(10), legs: RUN_SHORT, tail: { root: d(0, 0.1, -1), tip: d(0, 0.3, -1) } }) },
    { at: 0.66, root: R(0.17, -0.09), pose: Q({ ...RAM_HEAD, hips: pitch(4), spine: pitch(-3), legs: RUN_LONG, lift: 0.04, tail: { root: d(0, 0.3, -1), tip: d(0, 0, -1) } }) },
    { at: 1, root: R(0.14, -0.13), pose: Q({ ...RAM_HEAD, hips: pitch(-3), spine: pitch(9), legs: RUN_SHORT, tail: { root: d(0, 0.2, -1), tip: d(0, 0.4, -1) } }) },
  ],
  recovery: [skid(0.4), stance(1)],
};

/** A crouch, and a steep jump with a snap of the jaw at its top. */
const TREETOP_SNAP: Clip = {
  startup: [
    stance(0),
    {
      at: 0.6, root: R(-0.02, -0.28), pose: Q({
        hips: pitch(-10), spine: pitch(8), neck: pitch(-4), head: pitch(-10), legs: legs(paw(0.06), paw(-0.02), paw(0.12), paw(0.03)),
        tail: { root: d(0, 0.1, -1), tip: d(0, -0.3, -1) },
      }),
    },
  ],
  active: [
    {
      at: 0, e: 'out', root: R(0.34, 0), pose: Q({
        hips: pitch(-50), spine: pitch(-4), chest: pitch(-2), neck: pitch(24), head: pitch(0),
        legs: legs([w(0.8, 0.1, -0.05), w(0.2, -1, 0), w(0.5, -0.8, 0)], [w(0.7, -0.3, 0.05), w(0, -1, 0), w(0.4, -0.9, 0)], [w(-0.1, -1, 0), w(-0.45, -0.9, 0), w(-0.2, -1, 0)], [w(-0.3, -1, 0), w(-0.55, -0.85, 0), w(-0.3, -1, 0)]),
        tail: { root: d(0, -0.4, -1), tip: d(0, -0.3, -1) },
      }),
    },
    {
      at: 0.6, root: R(0.4, 0), pose: Q({
        hips: pitch(-56), spine: pitch(-6), chest: pitch(-4), neck: pitch(54), head: pitch(-10),
        legs: legs([w(0.7, -0.5, -0.05), w(-0.4, -0.9, 0), w(0, -1, 0)], [w(0.5, -0.8, 0.05), w(-0.5, -0.8, 0), w(0, -1, 0)], [w(0.3, -0.95, 0), w(-0.6, -0.8, 0), w(0, -1, 0)], [w(0, -1, 0), w(-0.7, -0.7, 0), w(-0.2, -1, 0)]),
        tail: { root: d(0, -0.2, -1), tip: d(0, 0.2, -1) },
      }),
    },
    {
      at: 1, root: R(0.28, -0.04), pose: Q({
        hips: pitch(-40), spine: pitch(2), chest: pitch(2), neck: pitch(36), head: pitch(6),
        legs: legs([w(0.7, -0.6, -0.05), w(-0.5, -0.8, 0), w(-0.1, -1, 0)], [w(0.5, -0.8, 0.05), w(-0.6, -0.8, 0), w(-0.1, -1, 0)], TUCK_REAR_FAR, TUCK_REAR_NEAR),
        tail: { root: d(0, 0.1, -1), tip: d(0, 0.5, -1) },
      }),
    },
  ],
  fall: [DESCENT],
  recovery: LANDING,
};

/** The tail of the whirl is out and almost stiff. */
const WHIRL_TAIL: QuadPose['tail'] = { root: d(0, 0.15, -1), tip: d(0, 0.02, -1), lag: 0.12 };
/** The body turns one full circle with the tail out: the tail hits in front, and then it goes on to the place behind. */
const BRUSH_WHIRL: Clip = {
  startup: [
    stance(0),
    {
      at: 0.5, root: turned(46, 0, -0.17), pose: Q({
        hips: pitch(1), spine: [['x', 5], ['y', -12]], chest: [['x', 3], ['y', -12]], neck: [['x', 22], ['y', -16]], legs: turnedPaws(46, paw(0.06), paw(-0.02), paw(0.04), paw(-0.06)),
        tail: { root: d(0.6, 0.2, -1), tip: d(1, 0.2, -0.6) },
      }),
    },
    {
      at: 0.78, root: turned(150, 0, -0.12), pose: Q({
        hips: pitch(3), spine: [['x', 5], ['y', 14]], chest: [['x', 3], ['y', 12]], neck: [['x', 26], ['y', 12]], legs: turnedPaws(150, paw(0.05), paw(-0.05), paw(0, 0.07, 30), paw(0, 0.07, 30)), tail: WHIRL_TAIL,
      }),
    },
  ],
  active: [
    { at: 0, e: 'lin', root: turned(RUMP, 0, -0.13), pose: Q({ hips: pitch(5), spine: [['x', 5], ['y', 12]], chest: [['x', 3], ['y', 10]], neck: [['x', 26], ['y', 12]], legs: turnedPaws(RUMP, paw(0.05), paw(-0.05), paw(0.05, 0.05, 30), paw(-0.05, 0.05, 30)), tail: WHIRL_TAIL }) },
    { at: 0.5, e: 'lin', root: turned(RUMP + 90, 0, -0.13), pose: Q({ hips: pitch(5), spine: [['x', 5], ['y', 12]], chest: [['x', 3], ['y', 10]], neck: [['x', 26], ['y', 12]], legs: turnedPaws(RUMP + 90, paw(0.05, 0.04, 20), paw(-0.05, 0.04, 20), paw(0.05), paw(-0.05)), tail: WHIRL_TAIL }) },
    { at: 1, e: 'lin', root: turned(QUAD_YAW + 360, 0, -0.13), pose: Q({ hips: pitch(4), spine: [['x', 5], ['y', 8]], chest: [['x', 3], ['y', 8]], neck: [['x', 24], ['y', 10]], legs: legs(paw(0.12), paw(-0.02), paw(0.05), paw(-0.08)), tail: WHIRL_TAIL }) },
  ],
  recovery: [
    {
      at: 0.4, e: 'out', root: turned(QUAD_YAW + 374, -0.02, -0.17), pose: Q({
        hips: pitch(0), spine: pitch(6), chest: [['x', 3], ['y', 6]], neck: pitch(20), legs: legs(paw(0.14), paw(0.02), paw(0.06), paw(-0.08)), tail: { root: d(-0.3, 0.3, -1), tip: d(-0.6, 0.1, -1) },
      }),
    },
    { at: 1, root: R(0, 0, QUAD_YAW + 360), pose: Q() },
  ],
};

// --- the throw --------------------------------------------------------------------------------------------------

const BRACED: Legs = legs(paw(0.2), paw(0.08), paw(0.02), paw(-0.1));
/** The end of the grab, and the end of the throw: the neck is long, and the head points along the way of the target. */
const FLING_REACH: FreeKey<QuadPose> = {
  root: R(0.1, -0.08), pose: Q({ hips: pitch(-3), spine: pitch(-1), neck: pitch(30), head: pitch(-26), legs: BRACED, tail: { root: d(0, 0.4, -1), tip: d(0, 0.2, -1) } }),
};
/** The jaw takes the target, shakes it two times and throws it. */
const JAW_FLING: Clip = {
  startup: [
    stance(0),
    { at: 0.5, root: R(-0.05, -0.1), pose: Q({ spine: pitch(5), neck: pitch(0), head: [['x', 8], ['z', 14]], legs: legs(paw(0.1), paw(0), paw(0.03), paw(-0.06)) }) },
  ],
  active: [{ at: 0, e: 'out', ...FLING_REACH }],
  hold: {
    grip: [{ at: 0, ...FLING_REACH }],
    hits: [
      {
        back: { root: R(0, -0.12), pose: Q({ hips: pitch(-2), spine: pitch(4), chest: [['y', 10]], neck: [['x', 26], ['y', 30]], head: [['x', -14], ['y', 18], ['z', 16]], legs: BRACED, tail: { root: d(-0.4, 0.4, -1), tip: d(-0.7, 0.3, -1) } }) },
        strike: { root: R(0.02, -0.12), pose: Q({ hips: pitch(-2), spine: pitch(4), chest: [['y', -10]], neck: [['x', 28], ['y', -34]], head: [['x', -14], ['y', -20], ['z', -18]], legs: BRACED, tail: { root: d(0.4, 0.4, -1), tip: d(0.7, 0.3, -1) } }) },
      },
    ],
    end: [
      {
        at: 0.55, root: R(-0.1, -0.16), pose: Q({
          hips: pitch(-8), spine: pitch(8), chest: pitch(6), neck: pitch(46), head: pitch(10), legs: BRACED, tail: { root: d(0, 0.1, -1), tip: d(0, -0.4, -1) },
        }),
      },
      { at: 1, e: 'in', ...FLING_REACH },
    ],
  },
  recovery: [
    { at: 0.4, root: R(0.04, -0.09), pose: Q({ spine: pitch(3), neck: pitch(16), head: pitch(2), legs: legs(paw(0.18), paw(0.06), paw(0.03), paw(-0.08)) }) },
    stance(1),
  ],
};

// --- the hyper --------------------------------------------------------------------------------------------------

/** The end of the charge, and the end of the throw. */
const FRENZY_BRAKE: FreeKey<QuadPose> = {
  root: R(0.12, -0.13), pose: Q({
    hips: pitch(-5), spine: pitch(3), chest: pitch(2), neck: pitch(32), head: pitch(-18), legs: legs(paw(0.32), paw(0.22), paw(0.14), paw(0.02)),
    tail: { root: d(0, 0.6, -1), tip: d(0, 0.9, -0.6) },
  }),
};
const FRENZY_STAND: readonly [PawTarget, PawTarget] = [paw(0.16), paw(0.02)];
/** The front is up, and one front paw claws while the other one is back. `side` is the paw that claws. */
const claw = (side: 'L' | 'R', done: boolean): FreeKey<QuadPose> => {
  const up: LegDirections = [w(0.5, 0.6, side === 'L' ? -0.2 : 0.3), w(0.2, 1, 0), w(0.7, 0.7, 0)];
  const down: LegDirections = [w(1, -0.05, 0), w(0.95, -0.3, 0), w(0.6, -0.8, 0)];
  const rest: LegDirections = [w(0.6, -0.8, 0), w(0.1, -1, 0), w(0.4, -0.9, 0)];
  const hit = done ? down : up;
  const twist = (done ? -1 : 1) * (side === 'R' ? 14 : -14);
  return {
    e: done ? 'in' : 'out', root: R(done ? 0.16 : 0.08, -0.08), pose: Q({
      hips: pitch(done ? -22 : -30), spine: pitch(-4), chest: [['x', 0], ['y', twist]], neck: pitch(30), head: [['x', 0], ['y', -twist]],
      legs: legs(side === 'L' ? hit : rest, side === 'R' ? hit : rest, ...FRENZY_STAND),
      tail: { root: d(0, -0.2, -1), tip: d(twist / 20, 0.4, -1) },
    }),
  };
};
/** The jaw goes back, and then it bites. */
const FRENZY_BITE: HoldClip<QuadPose>['hits'][number] = {
  back: { e: 'out', root: R(0, -0.12), pose: Q({ hips: pitch(-10), spine: pitch(4), neck: pitch(-10), head: pitch(18), legs: legs(paw(0.14, 0.04, 30), paw(0.04, 0.04, 30), ...FRENZY_STAND), tail: { root: d(0, 0.1, -1), tip: d(0, 0.5, -1) } }) },
  strike: { e: 'in', root: R(0.18, -0.08), pose: Q({ hips: pitch(-8), spine: pitch(-2), neck: pitch(38), head: [['x', -26], ['z', 18]], legs: legs(paw(0.3), paw(0.2), ...FRENZY_STAND), tail: { root: d(0, 0.5, -1), tip: d(0, 0.7, -1) } }) },
};

/** The body goes low with the tail high for the freeze. Then it charges, tears at the target with claws and teeth, and throws it. */
const BRAMBLE_FRENZY: Clip = {
  startup: [
    {
      at: 0, root: R(-0.12, -0.22), pose: Q({
        hips: pitch(8), spine: pitch(10), chest: pitch(4), neck: pitch(34), head: [['x', -10], ['y', -14]], legs: legs(paw(0.16), paw(0.04), paw(0.06), paw(-0.1)),
        tail: { root: d(0, 1, -0.5), tip: d(0, 1, 0.3) },
      }),
    },
    { at: 0.5, root: R(-0.16, -0.26), pose: Q({ hips: pitch(0), spine: pitch(12), chest: pitch(4), neck: pitch(26), head: pitch(-8), legs: legs(paw(0.06), paw(-0.02), paw(0.08), paw(-0.04)), tail: { root: d(0, 0.6, -1), tip: d(0, 1, -0.4) } }) },
  ],
  active: [
    { at: 0, root: R(0.16, -0.06), pose: Q({ hips: pitch(-2), spine: pitch(-5), chest: pitch(-2), neck: pitch(36), head: pitch(-28), legs: RUN_LONG, lift: 0.05, tail: { root: d(0, 0.4, -1), tip: d(0, 0.1, -1) } }) },
    { at: 0.3, root: R(0.08, -0.12), pose: Q({ hips: pitch(-10), spine: pitch(16), chest: pitch(8), neck: pitch(26), head: pitch(-26), legs: RUN_SHORT, tail: { root: d(0, 0, -1), tip: d(0, 0.3, -1) } }) },
    { at: 0.65, root: R(0.17, -0.07), pose: Q({ hips: pitch(0), spine: pitch(-6), chest: pitch(-2), neck: pitch(36), head: pitch(-26), legs: RUN_LONG, lift: 0.05, tail: { root: d(0, 0.3, -1), tip: d(0, 0, -1) } }) },
    { at: 1, ...FRENZY_BRAKE },
  ],
  hold: {
    grip: [{ at: 0, root: R(0.16, -0.06), pose: Q({ hips: pitch(-8), spine: pitch(-3), neck: pitch(36), head: pitch(-24), legs: legs(paw(0.4, 0.2, 10), paw(0.3, 0.14, 15), paw(0.1), paw(0)), tail: { root: d(0, 0.3, -1), tip: d(0, 0.3, -1) } }) }],
    hits: [
      { back: claw('R', false), strike: claw('R', true) },
      { back: claw('L', false), strike: claw('L', true) },
      FRENZY_BITE,
    ],
    end: [{ at: 1, e: 'in', ...FRENZY_BRAKE }],
    after: [
      { at: 0.5, root: R(0.02, -0.13), pose: Q({ spine: pitch(6), neck: pitch(24), head: pitch(6), legs: legs(paw(0.18), paw(0.08), paw(0.08), paw(-0.03)), tail: { root: d(0, 0.1, -1), tip: d(0, -0.5, -1) } }) },
      stance(1),
    ],
  },
  // After a guard or a miss: all four paws brake, and the body sits back behind them.
  recovery: [skid(0.4), stance(1)],
};

// --- hyper 2 and hyper 3 ----------------------------------------------------------------------------------------
// First clips from the key poses above. A later task makes the poses of the design.

/** The front paws are on the target, and the rear paws stand behind it. */
const MAUL_LEGS: Legs = legs(paw(0.4, 0.16, 8), paw(0.28, 0.12, 12), paw(0.12), paw(0));
/** One shake of the head: `side` 1 turns it to the far side, and -1 to the camera. */
const shake = (side: 1 | -1): HoldClip<QuadPose>['hits'][number] => ({
  back: { e: 'out', root: R(0.08, -0.03), pose: Q({ hips: pitch(-10), spine: pitch(2), chest: [['y', 8 * side]], neck: [['x', 12], ['y', 22 * side]], head: [['x', 8], ['y', 14 * side], ['z', 10 * side]], legs: MAUL_LEGS, tail: { root: d(-0.3 * side, 0.6, -1), tip: d(-0.6 * side, 0.7, -1) } }) },
  strike: { e: 'in', root: R(0.14, -0.08), pose: Q({ hips: pitch(4), spine: pitch(8), chest: [['x', 6], ['y', -10 * side]], neck: [['x', 50], ['y', -26 * side]], head: [['x', -6], ['y', -18 * side], ['z', -16 * side]], legs: MAUL_LEGS, tail: { root: d(0.3 * side, 0.8, -1), tip: d(0.6 * side, 0.9, -0.6) } }) },
});
/** The jaws let the target go forward. */
const MAUL_THROW: FreeKey<QuadPose> = {
  root: R(0.16, -0.08), pose: Q({ hips: pitch(-6), spine: pitch(-2), neck: pitch(28), head: pitch(-30), legs: legs(paw(0.34), paw(0.24), paw(0.12), paw(0)), tail: { root: d(0, 0.5, -1), tip: d(0, 0.3, -1) } }),
};
/** A flat leap at the legs of the target. Then the body stands over it, bites and shakes, and the jaws throw it. */
const UNDERGROWTH_MAUL: Clip = {
  startup: [
    {
      at: 0, root: R(-0.1, -0.28), pose: Q({
        hips: pitch(-4), spine: pitch(10), chest: pitch(6), neck: pitch(40), head: [['x', -22], ['y', -10]], legs: legs(paw(0.14), paw(0.04), paw(0.08), paw(-0.04)),
        tail: { root: d(0, 0.1, -1), tip: d(0, 0.6, -1) },
      }),
    },
    { at: 0.5, root: R(-0.16, -0.3), pose: Q({ hips: pitch(-6), spine: pitch(12), chest: pitch(6), neck: pitch(34), head: pitch(-14), legs: legs(paw(0.08), paw(0), paw(0.12), paw(0.02)), tail: { root: d(0, -0.1, -1), tip: d(0, 0.2, -1) } }) },
  ],
  active: [
    {
      at: 0, e: 'out', root: R(0.18, -0.12), pose: Q({
        hips: pitch(2), spine: pitch(-3), chest: pitch(-3), neck: pitch(42), head: pitch(-34), lift: 0.06,
        legs: legs([w(1, -0.12, -0.05), w(1, -0.05, 0), w(0.95, -0.3, 0)], [w(0.95, -0.3, 0.05), w(1, -0.15, 0), w(0.95, -0.3, 0)], [w(-0.6, -0.6, -0.1), w(-0.9, -0.3, 0), w(-0.8, -0.4, 0)], [w(-0.45, -0.75, 0.1), w(-0.85, -0.4, 0), w(-0.8, -0.4, 0)]),
        tail: { root: d(0, 0.2, -1), tip: d(0, 0, -1) },
      }),
    },
    { at: 1, e: 'in', ...MAUL_THROW },
  ],
  hold: {
    grip: [{ at: 0, root: R(0.16, -0.06), pose: Q({ hips: pitch(-4), spine: pitch(0), neck: pitch(38), head: pitch(-20), legs: MAUL_LEGS, tail: { root: d(0, 0.4, -1), tip: d(0, 0.4, -1) } }) }],
    hits: [shake(1), shake(-1)],
    end: [
      { at: 0.4, root: R(0, -0.14), pose: Q({ hips: pitch(-4), spine: pitch(8), chest: pitch(6), neck: pitch(44), head: pitch(10), legs: MAUL_LEGS, tail: { root: d(0, 0.1, -1), tip: d(0, -0.3, -1) } }) },
      { at: 1, e: 'in', ...MAUL_THROW },
    ],
  },
  recovery: [skid(0.4), stance(1)],
};

/** The distance from the hips to the middle of the rolled body, in metres. */
const BALL_MIDDLE = 0.24;
/** The ball after a forward roll of `degrees`. It turns about its middle, so its middle stays over the place of the fighter. */
const ball = (degrees: number): FreeKey<QuadPose> => ({
  root: R(MIDDLE + 0.05 - BALL_MIDDLE * Math.cos((degrees * Math.PI) / 180), -0.2), pose: Q({
    hips: pitch(degrees), spine: pitch(42), chest: pitch(36), neck: pitch(52), head: pitch(34), legs: TUCKED, tail: { root: d(0, -0.9, -0.5), tip: d(0, -0.8, 0.6), lag: 0.2 },
  }),
});
/** The body folds up and rolls along the floor as a ball. */
const THORNBALL_TUMBLE: Clip = {
  startup: [
    {
      at: 0, root: R(-0.08, -0.26), pose: Q({
        hips: pitch(10), spine: pitch(16), chest: pitch(10), neck: pitch(30), head: pitch(24), legs: legs(paw(0.06), paw(-0.04), paw(0.12), paw(0.04)), tail: { root: d(0, 1, -0.6), tip: d(0, 1, 0.4) },
      }),
    },
    { at: 0.55, root: R(-0.02, -0.28), pose: Q({ hips: pitch(18), spine: pitch(26), chest: pitch(18), neck: pitch(48), head: pitch(34), legs: legs(paw(0.02), paw(-0.08), paw(0.16), paw(0.08)), tail: { root: d(0, 0.6, -1), tip: d(0, 0.2, -1) } }) },
  ],
  // One round is one full roll.
  active: [
    { at: 0, e: 'lin', ...ball(60) },
    { at: 0.25, e: 'lin', ...ball(150) },
    { at: 0.5, e: 'lin', ...ball(240) },
    { at: 0.75, e: 'lin', ...ball(330) },
  ],
  round: 16,
  recovery: [stance(1)],
};
/** The ball opens, and the body leaps with all four paws in front of it. */
const THORNBALL_POUNCE: Clip = {
  startup: [
    { at: 0, root: R(0, -0.22), pose: Q({ hips: pitch(6), spine: pitch(18), chest: pitch(12), neck: pitch(34), head: pitch(16), legs: legs(paw(0.06), paw(-0.02), paw(0.12), paw(0.02)), tail: { root: d(0, 0.4, -1), tip: d(0, 0.8, -0.6) } }) },
    { at: 0.55, root: R(-0.08, -0.26), pose: Q({ hips: pitch(-8), spine: pitch(10), chest: pitch(4), neck: pitch(18), head: pitch(0), legs: legs(paw(0.06), paw(-0.02), paw(0.12), paw(0.02)), tail: { root: d(0, 0, -1), tip: d(0, 0.5, -1) } }) },
  ],
  active: [
    {
      at: 0, e: 'out', root: R(0.08, -0.02), pose: Q({
        hips: pitch(-26), spine: pitch(8), chest: pitch(4), neck: pitch(28), head: pitch(6),
        legs: legs([w(1, 0.1, -0.1), w(1, 0.02, 0), w(0.8, 0.5, 0)], [w(1, -0.12, 0.1), w(1, -0.15, 0), w(0.8, 0.4, 0)], [w(0.85, -0.5, -0.1), w(0.8, -0.6, 0), w(0.9, 0.2, 0)], [w(0.75, -0.65, 0.1), w(0.7, -0.7, 0), w(0.9, 0.1, 0)]),
        tail: { root: d(0, -0.1, -1), tip: d(0, -0.3, -1) },
      }),
    },
    {
      at: 1, root: R(0.1, -0.04), pose: Q({
        hips: pitch(-16), spine: pitch(10), chest: pitch(6), neck: pitch(26), head: pitch(10),
        legs: legs([w(1, -0.1, -0.1), w(1, -0.15, 0), w(0.85, 0.3, 0)], [w(0.95, -0.28, 0.1), w(1, -0.25, 0), w(0.85, 0.2, 0)], [w(0.75, -0.65, -0.1), w(0.7, -0.7, 0), w(0.9, 0, 0)], [w(0.65, -0.75, 0.1), w(0.6, -0.8, 0), w(0.9, -0.1, 0)]),
        tail: { root: d(0, 0.2, -1), tip: d(0, 0.3, -1) },
      }),
    },
  ],
  fall: [DESCENT],
  recovery: LANDING,
};

const PINNING_POUNCE = pounce(stance(0));

/** By move id. */
export const QUAD_MOVE_CLIPS: MoveClips<QuadPose> = {
  'nip': NIP,
  'paw-swat': PAW_SWAT,
  'raking-claw': RAKING_CLAW,
  'shoulder-bump': SHOULDER_BUMP,
  'deep-bite': DEEP_BITE,
  'buck-kick': BUCK_KICK,
  'air-nip': AIR_NIP,
  'paw-tap': PAW_TAP,
  'air-rake': AIR_RAKE,
  'brush-flick': BRUSH_FLICK,
  'jaw-slam': JAW_SLAM,
  'four-paw-stomp': FOUR_PAW_STOMP,
  'snout-heave': SNOUT_HEAVE,
  'ankle-snap': ANKLE_SNAP,
  'passing-bite': PASSING_BITE,
  'belly-slide': BELLY_SLIDE,
  'full-tilt-pounce': pounce(RUN_START),
  'thicket-ram-l': THICKET_RAM,
  'thicket-ram-m': THICKET_RAM,
  'thicket-ram-h': THICKET_RAM,
  'pinning-pounce-l': PINNING_POUNCE,
  'pinning-pounce-m': PINNING_POUNCE,
  'pinning-pounce-h': PINNING_POUNCE,
  'treetop-snap-l': TREETOP_SNAP,
  'treetop-snap-m': TREETOP_SNAP,
  'treetop-snap-h': TREETOP_SNAP,
  'brush-whirl-l': BRUSH_WHIRL,
  'brush-whirl-m': BRUSH_WHIRL,
  'brush-whirl-h': BRUSH_WHIRL,
  'jaw-fling': JAW_FLING,
  'bramble-frenzy': BRAMBLE_FRENZY,
  'undergrowth-maul': UNDERGROWTH_MAUL,
  'thornball-tumble': THORNBALL_TUMBLE,
  'thornball-tumble-2': THORNBALL_POUNCE,
};
