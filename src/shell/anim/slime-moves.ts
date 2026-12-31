// The clip of each move of the slime (style `ooze`). Pure data. Task 0410 wrote these poses for this game.
// The light, the medium and the heavy form of a special share one clip. Their frame data makes them different.
// The body has no limbs. It hits with a pseudopod (`pod`), or with its own weight when it goes wide, high or forward.
// A pod is in metres from the place of the fighter: x goes to the target, y goes up, z goes to the camera.

import type { Triple } from '../rig/math.ts';
import { SLIME_STANCE, SLIME_YAW } from '../rig/slime-poses.ts';
import type { Turns } from '../rig/sampler.ts';
import type { SlimePod } from '../rig/slime-pod.ts';
import type { SlimeKey, SlimePose } from '../rig/slime-sampler.ts';
import type { FreeKey, HoldClip, MoveClip, MoveClips, PartKey } from './clip.ts';
import { w } from './pose.ts';

type Clip = MoveClip<SlimePose>;
type At = PartKey<SlimePose>;

const S = (over: Partial<SlimePose> = {}): SlimePose => ({ ...SLIME_STANCE, ...over });
/** The middle of the base, in metres from the place of the fighter. In the air, y moves the body too. */
const R = (x = 0, y = 0, yaw = SLIME_YAW): SlimeKey['root'] => ({ x, y, yaw });
/** The body leans: the part forward for one part up, at the base and at the top. The top trails behind a slide of the base. */
const lean = (root: number, tip = root): SlimePose['body'] => ({ root: w(root, 1, 0), tip: w(tip, 1, 0) });
/** The same, with a stiff body: the pose of a blow is exact on its tick. */
const hard = (root: number, tip = root): SlimePose['body'] => ({ ...lean(root, tip), lag: 0 });
const pod = (from: Triple, to: Triple, thick: Triple, over: Partial<SlimePod> = {}): SlimePod => ({ from, to, thick, ...over });

/** The stand at the start (`at: 0`) or at the end (`at: 1`) of a move. */
const stance = (at: number): At => ({ at, root: R(), pose: S({ body: hard(0) }) });
/** The body in the air before an air move and after it. */
const float = (at: number): At => ({ at, root: R(), pose: S({ body: hard(0.02, 0.05), grow: 0.95, base: 0.86 }) });
/** The splash of a landing. */
const splash = (at: number, grow: number, base: number): At => ({ at, e: 'out', root: R(), pose: S({ grow, base }) });

// --- ground normals ---------------------------------------------------------------------------------------------

/** A short blunt arm pushes straight forward, and it goes back in at once. */
const GOO_PROD: Clip = {
  startup: [
    stance(0),
    { at: 0.55, root: R(-0.05), pose: S({ body: lean(-0.15, -0.35), grow: 0.94, pod: pod([0.05, 0.22, 0], [0.26, 0.24, 0], [0.16, 0.15, 0.16]) }) },
  ],
  active: [
    { at: 0, e: 'out', root: R(0.04), pose: S({ body: hard(-0.1, -0.25), grow: 1.06, pod: pod([0.1, 0.2, 0], [0.82, 0.42, 0], [0.18, 0.12, 0.16], { bow: [0, -0.02, 0] }) }) },
    { at: 1, root: R(0.05), pose: S({ body: hard(-0.08, -0.2), grow: 1.05, pod: pod([0.1, 0.2, 0], [0.86, 0.4, 0], [0.18, 0.11, 0.15], { bow: [0, -0.02, 0] }) }) },
  ],
  recovery: [
    { at: 0.5, root: R(0.02), pose: S({ body: lean(0.05, 0.1), grow: 0.95, pod: pod([0.08, 0.2, 0], [0.4, 0.24, 0], [0.16, 0.13, 0.13]) }) },
    stance(1),
  ],
};

/** The front edge of the base runs across the floor as a tongue, and back. */
const PUDDLE_LAP: Clip = {
  startup: [
    stance(0),
    { at: 0.6, root: R(-0.08), pose: S({ body: lean(-0.1, -0.3), grow: 0.84, base: 1.06 }) },
  ],
  active: [
    { at: 0, e: 'out', root: R(0.03), pose: S({ body: hard(-0.12, -0.2), grow: 0.8, base: 1.08, pod: pod([0.1, 0.09, 0], [0.86, 0.1, 0], [0.12, 0.08, 0.1], { flat: 2.6 }) }) },
    { at: 1, root: R(0.04), pose: S({ body: hard(-0.12, -0.1), grow: 0.82, base: 1.08, pod: pod([0.1, 0.09, 0], [0.9, 0.09, 0], [0.12, 0.07, 0.09], { flat: 2.8 }) }) },
  ],
  recovery: [
    { at: 0.5, root: R(0.02), pose: S({ body: lean(0, 0.1), grow: 0.92, base: 1.04, pod: pod([0.1, 0.09, 0], [0.46, 0.08, 0], [0.12, 0.08, 0.08], { flat: 2.4 }) }) },
    stance(1),
  ],
};

/** A thin arm shoots far out with a drop at its end. It hangs in the middle, and it snaps back. */
const TAFFY_REACH: Clip = {
  startup: [
    stance(0),
    { at: 0.6, root: R(-0.1), pose: S({ body: lean(-0.3, -0.75), grow: 0.95, pod: pod([0, 0.22, 0], [0.24, 0.26, 0], [0.18, 0.17, 0.17]) }) },
  ],
  active: [
    { at: 0, e: 'out', root: R(0.06), pose: S({ body: hard(0.02, 0.3), grow: 1.14, pod: pod([0.12, 0.2, 0], [1.1, 0.52, 0], [0.17, 0.065, 0.13], { bow: [0, 0.02, 0] }) }) },
    { at: 1, root: R(0.08), pose: S({ body: hard(0.04, 0.35), grow: 1.12, pod: pod([0.12, 0.2, 0], [1.14, 0.45, 0], [0.17, 0.05, 0.12], { bow: [0, -0.06, 0] }) }) },
  ],
  recovery: [
    { at: 0.35, root: R(0.05), pose: S({ body: lean(0.05, -0.2), grow: 0.94, pod: pod([0.1, 0.2, 0], [0.74, 0.34, 0], [0.15, 0.08, 0.13], { bow: [0, -0.08, 0] }) }) },
    { at: 0.65, root: R(-0.02), pose: S({ body: lean(-0.08, -0.22), grow: 1.05 }) },
    stance(1),
  ],
};

/** It draws itself in, and then the front swells to a round belly that pushes the target away. */
const BELLY_BULGE: Clip = {
  startup: [
    stance(0),
    { at: 0.65, root: R(-0.12), pose: S({ body: lean(0.15, 0.5), grow: 1.12, fat: 0.82, base: 0.92 }) },
  ],
  active: [
    { at: 0, e: 'out', root: R(0.08), pose: S({ body: hard(-0.3, -0.85), grow: 1.08, base: 1.02, pod: pod([0.08, 0.32, -0.06], [0.66, 0.37, -0.06], [0.28, 0.32, 0.34]) }) },
    { at: 1, root: R(0.1), pose: S({ body: hard(-0.34, -1), grow: 1.04, base: 1.04, pod: pod([0.08, 0.32, -0.06], [0.7, 0.35, -0.06], [0.28, 0.33, 0.36]) }) },
  ],
  recovery: [
    { at: 0.4, root: R(0.04), pose: S({ body: lean(0.1, 0.3), grow: 0.88, base: 1.06, pod: pod([0.08, 0.3, -0.06], [0.36, 0.3, -0.06], [0.26, 0.27, 0.27]) }) },
    { at: 0.7, root: R(), pose: S({ body: lean(-0.05, -0.1), grow: 1.05 }) },
    stance(1),
  ],
};

/** A thick arm goes back on the far side. Then it swings level through the front, from the far side to the camera. */
const SYRUP_LASH: Clip = {
  startup: [
    stance(0),
    { at: 0.4, root: R(-0.05, 0, SLIME_YAW + 14), pose: S({ body: lean(-0.1, -0.3), grow: 0.92, pod: pod([0, 0.4, -0.05], [-0.3, 0.5, -0.45], [0.17, 0.15, 0.19]) }) },
    { at: 0.75, root: R(-0.08, 0, SLIME_YAW + 30), pose: S({ body: lean(-0.25, -0.7), grow: 0.9, pod: pod([0, 0.4, -0.05], [-0.25, 0.56, -0.95], [0.18, 0.13, 0.21], { bow: [-0.2, 0, 0] }) }) },
  ],
  active: [
    { at: 0, e: 'out', root: R(0.06, 0, SLIME_YAW + 6), pose: S({ body: hard(-0.05, -0.15), grow: 1.1, pod: pod([0.1, 0.22, 0], [1.22, 0.48, -0.25], [0.2, 0.13, 0.2], { bow: [0.05, 0, -0.16] }) }) },
    { at: 1, root: R(0.08, 0, SLIME_YAW - 22), pose: S({ body: hard(0, 0.05), grow: 1.06, pod: pod([0.1, 0.22, 0], [1.18, 0.44, 0.4], [0.2, 0.13, 0.2], { bow: [0.1, 0, -0.06] }) }) },
  ],
  recovery: [
    { at: 0.4, root: R(0.04, 0, SLIME_YAW - 20), pose: S({ body: lean(0.1, 0.1), grow: 0.92, pod: pod([0.08, 0.2, 0.05], [0.6, 0.2, 0.6], [0.17, 0.12, 0.17], { bow: [0.08, -0.04, 0] }) }) },
    { at: 0.72, root: R(0, 0, SLIME_YAW - 6), pose: S({ body: lean(-0.04, -0.12), grow: 1.04 }) },
    stance(1),
  ],
};

/** The whole body rises as a wave, falls forward and lies along the floor. */
const TIDAL_SLUMP: Clip = {
  startup: [
    stance(0),
    { at: 0.35, root: R(-0.08), pose: S({ body: lean(-0.1, -0.2), grow: 0.72, base: 1.1 }) },
    { at: 0.78, root: R(-0.04), pose: S({ body: lean(-0.12, 0.3), grow: 1.55, fat: 0.88, base: 1, top: 1.2 }) },
  ],
  active: [
    { at: 0, e: 'in', root: R(0.3), pose: S({ body: hard(0.5, 1), grow: 1.02, fat: 1.05, base: 1.15, pod: pod([0.3, 0.2, -0.05], [1.36, 0.22, -0.05], [0.26, 0.19, 0.25], { flat: 1.5 }) }) },
    { at: 1, e: 'out', root: R(0.34), pose: S({ body: hard(0.6, 1.4), grow: 0.82, fat: 1.12, base: 1.2, pod: pod([0.3, 0.15, -0.05], [1.48, 0.14, -0.05], [0.2, 0.13, 0.16], { flat: 2.1 }) }) },
  ],
  recovery: [
    { at: 0.35, root: R(0.24), pose: S({ body: lean(0.7, 2), grow: 0.75, base: 1.14, pod: pod([0.2, 0.16, 0], [1, 0.13, 0], [0.2, 0.15, 0.14], { flat: 2 }) }) },
    { at: 0.7, root: R(0.08), pose: S({ body: lean(0.15, 0.3), grow: 0.78, base: 1.08 }) },
    stance(1),
  ],
};

// --- air normals ------------------------------------------------------------------------------------------------

/** A round lump pops out of the front. */
const SIDE_BLOT: Clip = {
  startup: [
    float(0),
    { at: 0.5, root: R(-0.06), pose: S({ body: lean(-0.1, -0.2), grow: 0.88, base: 0.85 }) },
  ],
  active: [
    { at: 0, e: 'out', root: R(-0.02), pose: S({ body: hard(-0.08, -0.15), grow: 0.95, base: 0.8, pod: pod([0.05, 0.24, 0], [0.62, 0.38, 0], [0.18, 0.15, 0.23]) }) },
    { at: 1, root: R(-0.02), pose: S({ body: hard(-0.06, -0.1), grow: 0.95, base: 0.82, pod: pod([0.05, 0.24, 0], [0.64, 0.37, 0], [0.18, 0.14, 0.21]) }) },
  ],
  fall: [float(1)],
  recovery: [splash(0.4, 0.78, 1.12), stance(1)],
};

/** The base stretches down and forward in a thick drop. */
const LOW_DRIP: Clip = {
  startup: [
    float(0),
    { at: 0.5, root: R(-0.03, 0.05), pose: S({ body: lean(0.05, 0.15), grow: 0.84, base: 0.95 }) },
  ],
  active: [
    { at: 0, e: 'out', root: R(-0.04, 0.05), pose: S({ body: hard(-0.12, -0.2), grow: 1, base: 0.78, pod: pod([0.05, 0.26, 0], [0.55, 0.02, 0], [0.24, 0.15, 0.19]) }) },
    { at: 1, root: R(-0.04, 0.05), pose: S({ body: hard(-0.14, -0.24), grow: 1.02, base: 0.76, pod: pod([0.05, 0.26, 0], [0.57, -0.03, 0], [0.24, 0.13, 0.18]) }) },
  ],
  fall: [float(1)],
  recovery: [splash(0.4, 0.76, 1.14), stance(1)],
};

/** An arm with a wide end starts under the body and swings up in front of it. */
const SKY_LADLE: Clip = {
  startup: [
    float(0),
    { at: 0.6, root: R(-0.04), pose: S({ body: lean(0.1, 0.3), grow: 0.92, base: 0.85, pod: pod([0, 0.24, 0], [0.16, -0.24, 0], [0.18, 0.12, 0.17], { flat: 1.3 }) }) },
  ],
  active: [
    { at: 0, e: 'in', root: R(-0.04), pose: S({ body: hard(-0.05, 0), grow: 0.98, base: 0.8, pod: pod([0.05, 0.26, 0], [0.8, 0.26, 0], [0.17, 0.1, 0.2], { flat: 1.4, bow: [0.02, -0.12, 0] }) }) },
    { at: 1, e: 'out', root: R(-0.04), pose: S({ body: hard(-0.2, -0.45), grow: 1.08, base: 0.76, pod: pod([0.05, 0.3, 0], [0.8, 0.7, 0], [0.17, 0.1, 0.2], { flat: 1.4, bow: [0.1, -0.12, 0] }) }) },
  ],
  fall: [float(1)],
  recovery: [splash(0.4, 0.76, 1.14), stance(1)],
};

/** The base opens into a wide flat ring, and the head goes down between it. */
const SKIRT_FLARE: Clip = {
  startup: [
    float(0),
    { at: 0.6, root: R(), pose: S({ body: lean(0), grow: 1.25, fat: 0.8, base: 0.62 }) },
  ],
  active: [
    { at: 0, e: 'out', root: R(0.15, 0.06, SLIME_YAW + 10), pose: S({ body: hard(-0.12, -0.12), grow: 0.72, fat: 1.1, base: 1.82 }) },
    { at: 1, root: R(0.15, 0.06, SLIME_YAW + 25), pose: S({ body: hard(-0.12, -0.12), grow: 0.66, fat: 1.14, base: 1.9 }) },
  ],
  fall: [float(1)],
  recovery: [splash(0.4, 0.66, 1.24), stance(1)],
};

/** The top becomes one heavy lump. It goes back over the body, and it comes down in front. */
const GOB_HAMMER: Clip = {
  startup: [
    float(0),
    { at: 0.65, root: R(-0.02), pose: S({ body: lean(-0.15, -0.5), grow: 1.1, base: 0.82, top: 0.8, pod: pod([-0.04, 0.5, 0], [-0.26, 1.08, 0], [0.22, 0.17, 0.28], { bow: [-0.04, 0, 0] }) }) },
  ],
  active: [
    { at: 0, e: 'in', root: R(-0.02), pose: S({ body: hard(0.1, 0.35), grow: 1.02, base: 0.82, top: 0.85, pod: pod([0, 0.5, 0], [0.66, 0.72, 0], [0.22, 0.15, 0.31], { bow: [0, 0.14, 0] }) }) },
    { at: 1, e: 'out', root: R(-0.02), pose: S({ body: hard(0.2, 0.7), grow: 0.95, base: 0.84, top: 0.85, pod: pod([0.02, 0.45, 0], [0.68, 0.32, 0], [0.22, 0.14, 0.31], { bow: [0.06, 0.16, 0] }) }) },
  ],
  fall: [float(1)],
  recovery: [splash(0.4, 0.68, 1.2), stance(1)],
};

/** The body stretches up, goes wide and flat, and pushes the target down under it. */
const SPLAT_DROP: Clip = {
  startup: [
    float(0),
    { at: 0.6, root: R(0.02, 0.1), pose: S({ body: lean(0.05, 0.1), grow: 1.32, fat: 0.82, base: 0.7 }) },
  ],
  active: [
    { at: 0, e: 'out', root: R(0.2, 0.02), pose: S({ body: hard(0), grow: 0.46, fat: 1.55, base: 1.55, top: 0.9 }) },
    { at: 1, root: R(0.2, -0.03), pose: S({ body: hard(0), grow: 0.4, fat: 1.62, base: 1.6, top: 0.85 }) },
  ],
  recovery: [
    { at: 0.25, e: 'out', root: R(0.12), pose: S({ grow: 0.26, fat: 1.5, base: 1.6 }) },
    { at: 0.65, root: R(0.03), pose: S({ grow: 1.1, base: 0.96 }) },
    stance(1),
  ],
};

// --- command normals --------------------------------------------------------------------------------------------

/** The front of the base goes out as a pool, and a column comes up from it. */
const GEYSER_HOIST: Clip = {
  startup: [
    stance(0),
    { at: 0.6, root: R(-0.06), pose: S({ body: lean(-0.05, 0.1), grow: 0.66, base: 1.12, pod: pod([0.1, 0.1, 0], [0.55, 0.12, 0], [0.12, 0.12, 0.16], { flat: 1.8 }) }) },
  ],
  active: [
    { at: 0, e: 'out', root: R(-0.03), pose: S({ body: hard(-0.18, -0.4), grow: 0.84, base: 1.06, pod: pod([0.12, 0.14, 0], [0.62, 1.1, 0], [0.22, 0.2, 0.24], { bow: [0.18, -0.16, 0] }) }) },
    { at: 1, root: R(-0.03), pose: S({ body: hard(-0.22, -0.5), grow: 0.88, base: 1.04, pod: pod([0.12, 0.14, 0], [0.64, 1.16, 0], [0.22, 0.15, 0.22], { bow: [0.2, -0.16, 0] }) }) },
  ],
  recovery: [
    { at: 0.3, root: R(-0.02), pose: S({ body: lean(-0.08, -0.15), grow: 0.86, base: 1.06, pod: pod([0.12, 0.14, 0], [0.62, 0.55, 0], [0.22, 0.2, 0.22], { bow: [0.14, -0.1, 0] }) }) },
    { at: 0.62, root: R(), pose: S({ body: lean(0.05, 0.1), grow: 0.82, base: 1.08, pod: pod([0.1, 0.1, 0], [0.45, 0.1, 0], [0.14, 0.12, 0.12], { flat: 1.8 }) }) },
    stance(1),
  ],
};

/** The body pours itself out as a wide thin sheet over the floor. */
const SLICK_SPILL: Clip = {
  startup: [
    stance(0),
    { at: 0.6, root: R(-0.1), pose: S({ body: lean(-0.15, -0.35), grow: 1.15, base: 0.95 }) },
  ],
  active: [
    { at: 0, e: 'out', root: R(0.04), pose: S({ body: hard(0.12, 0.3), grow: 0.66, base: 1.2, pod: pod([0.1, 0.07, 0], [1.24, 0.07, 0], [0.09, 0.07, 0.06], { flat: 9 }) }) },
    { at: 1, root: R(0.05), pose: S({ body: hard(0.12, 0.3), grow: 0.6, base: 1.24, pod: pod([0.1, 0.06, 0], [1.32, 0.05, 0], [0.08, 0.055, 0.05], { flat: 11 }) }) },
  ],
  recovery: [
    { at: 0.45, root: R(0.03), pose: S({ body: lean(0.05, 0.1), grow: 0.68, base: 1.14, pod: pod([0.1, 0.06, 0], [0.62, 0.05, 0], [0.08, 0.055, 0.05], { flat: 8 }) }) },
    { at: 0.75, root: R(), pose: S({ grow: 1.06 }) },
    stance(1),
  ],
};

// --- the devour -------------------------------------------------------------------------------------------------

/** The front is open: a hood reaches over the target, and the rim of the base is under it. */
const MAW: FreeKey<SlimePose> = {
  root: R(0.18), pose: S({ body: hard(0.35, 1.1), grow: 1.16, base: 1.16, top: 1.1, pod: pod([0.1, 0.52, 0], [0.76, 0.5, 0], [0.3, 0.24, 0.17], { flat: 1.6, bow: [0, 0.2, 0] }) }),
};
/** The hood goes farther down and forward. The target comes out here too. */
const MAW_SHUT: FreeKey<SlimePose> = {
  root: R(0.2), pose: S({ body: hard(0.45, 1.3), grow: 1.1, base: 1.18, top: 1.1, pod: pod([0.1, 0.48, 0], [0.8, 0.34, 0], [0.3, 0.26, 0.2], { flat: 1.6, bow: [0.02, 0.24, 0] }) }),
};

/** The body presses the target inside, one time from the top and one time from the sides. */
const CHURN: HoldClip<SlimePose>['hits'] = [
  { back: { root: R(0.02), pose: S({ body: lean(-0.08, -0.2), grow: 1.08, base: 1.02 }) }, strike: { e: 'in', root: R(0.02), pose: S({ body: hard(0.05, 0.15), grow: 0.78, base: 1.16 }) } },
  { back: { root: R(-0.02), pose: S({ body: lean(0.08, 0.2), grow: 0.94, base: 1.06 }) }, strike: { e: 'in', root: R(-0.02), pose: S({ body: hard(-0.05, -0.15), grow: 1.2, fat: 0.84, base: 0.98 }) } },
];
/** It closes, presses the target on each hit, leans back and throws it out of the front. */
const DEVOUR: HoldClip<SlimePose> = {
  grip: [{ at: 0, ...MAW }],
  hits: CHURN,
  end: [
    { at: 0.6, root: R(-0.1), pose: S({ body: lean(-0.25, -0.6), grow: 0.92, base: 1.08 }) },
    { at: 1, e: 'in', ...MAW_SHUT },
  ],
};

/** The front opens, and the body slides over the target. */
const GULP_LUNGE: Clip = {
  startup: [
    stance(0),
    { at: 0.45, root: R(-0.14), pose: S({ body: lean(-0.3, -0.7), grow: 0.8, base: 1.08 }) },
  ],
  active: [
    { at: 0, e: 'out', ...MAW },
    { at: 1, ...MAW_SHUT },
  ],
  hold: DEVOUR,
  recovery: [
    { at: 0.35, root: R(0.12), pose: S({ body: lean(0.25, 0.7), grow: 0.72, base: 1.14, pod: pod([0.08, 0.34, 0], [0.42, 0.24, 0], [0.24, 0.2, 0.18], { flat: 1.4 }) }) },
    { at: 0.7, root: R(0.02), pose: S({ body: lean(-0.06, -0.15), grow: 1.06 }) },
    stance(1),
  ],
};

/** The devour from a stand: the body rises high, and it closes over the target from the top. */
const SWALLOW_WHOLE: Clip = {
  startup: [
    stance(0),
    { at: 0.55, root: R(-0.02), pose: S({ body: lean(-0.1, -0.1), grow: 1.35, fat: 0.95, base: 0.98, top: 1.2 }) },
  ],
  active: [{ at: 0, e: 'in', ...MAW_SHUT }],
  hold: { ...DEVOUR, grip: [{ at: 0, ...MAW_SHUT }] },
  recovery: [
    { at: 0.3, root: R(0.14), pose: S({ body: lean(0.4, 1), grow: 0.7, base: 1.14, pod: pod([0.08, 0.3, 0], [0.5, 0.18, 0], [0.24, 0.18, 0.16], { flat: 1.6 }) }) },
    { at: 0.65, root: R(0.02), pose: S({ body: lean(-0.05, -0.12), grow: 1.08 }) },
    stance(1),
  ],
};

// --- specials ---------------------------------------------------------------------------------------------------

/** A hop as a long drop. Then the body is one flat slab, and its whole weight comes down. */
const SLAB_DROP: Clip = {
  startup: [
    stance(0),
    { at: 0.32, root: R(-0.04), pose: S({ body: lean(0.02, 0.1), grow: 0.55, base: 1.12 }) },
    { at: 0.6, e: 'out', root: R(0.02), pose: S({ body: lean(0.2, 0.4), grow: 1.38, fat: 0.82, base: 0.72 }) },
  ],
  active: [
    { at: 0, root: R(0.22, 0.04), pose: S({ body: hard(0.05), grow: 0.56, fat: 1.42, base: 1.32, top: 1.12 }) },
    { at: 1, root: R(0.22), pose: S({ body: hard(0.05), grow: 0.5, fat: 1.5, base: 1.36, top: 1.12 }) },
  ],
  recovery: [
    { at: 0.2, e: 'out', root: R(0.14), pose: S({ grow: 0.24, fat: 1.45, base: 1.55 }) },
    { at: 0.6, root: R(0.04), pose: S({ body: lean(0.03, 0.08), grow: 1.12, base: 0.95 }) },
    stance(1),
  ],
};

/** The body falls together, and it shoots up as a jet: wide at the base, thin at the top, and bent to the target. */
const CELLAR_SPOUT: Clip = {
  startup: [
    stance(0),
    { at: 0.6, root: R(0.04), pose: S({ body: lean(0.05, 0.1), grow: 0.42, base: 1.18 }) },
  ],
  active: [
    { at: 0, e: 'out', root: R(0.22), pose: S({ body: hard(-0.12, 0.5), grow: 1.85, fat: 1.08, base: 1, top: 0.36 }) },
    { at: 1, root: R(0.22), pose: S({ body: hard(-0.16, 0.8), grow: 1.78, fat: 1.02, base: 0.92, top: 0.32 }) },
  ],
  fall: [{ at: 1, root: R(0.1), pose: S({ body: lean(-0.05, 0.3), grow: 1.15, fat: 1, base: 0.9, top: 0.7 }) }],
  recovery: [
    { at: 0.25, e: 'out', root: R(0.04), pose: S({ grow: 0.4, fat: 1.25, base: 1.35 }) },
    { at: 0.65, root: R(), pose: S({ grow: 1.08, base: 0.98 }) },
    stance(1),
  ],
};

/** The body falls flat at once, and its rim runs out along the floor on all sides. */
const PUDDLE_RING: Clip = {
  startup: [
    stance(0),
    { at: 0.35, root: R(), pose: S({ body: lean(0), grow: 1.28, base: 0.9 }) },
    { at: 0.75, e: 'in', root: R(), pose: S({ body: hard(0), grow: 0.32, fat: 1.15, base: 1.2 }) },
  ],
  active: [
    { at: 0, e: 'out', root: R(), pose: S({ body: hard(0), grow: 0.3, fat: 1.35, base: 2.5, top: 0.95 }) },
    { at: 1, root: R(), pose: S({ body: hard(0), grow: 0.25, fat: 1.4, base: 2.72, top: 0.95 }) },
  ],
  recovery: [
    { at: 0.4, root: R(), pose: S({ grow: 0.36, fat: 1.25, base: 1.5 }) },
    { at: 0.75, root: R(), pose: S({ grow: 1.1, base: 0.94 }) },
    stance(1),
  ],
};

// Proposal, not confirmed by Bruno: the poses of the two moves that need mass.

/**
 * The body draws its back in, and the front swells. Then a short spout throws the lump out, and the body jerks back.
 * The figure grows with the mass, but the start of the shot does not. So the spout is low and short: its end is in the box of the shot at each step.
 */
const CURD_SPIT: Clip = {
  startup: [
    stance(0),
    { at: 0.4, root: R(-0.06), pose: S({ body: lean(-0.2, -0.5), grow: 1.12, base: 1.05 }) },
    { at: 0.8, root: R(-0.1), pose: S({ body: lean(-0.15, -0.35), grow: 0.86, base: 1.1, pod: pod([0.05, 0.32, 0], [0.24, 0.34, 0], [0.24, 0.24, 0.26]) }) },
  ],
  active: [
    { at: 0, e: 'out', root: R(0.05), pose: S({ body: hard(0.1, 0.3), grow: 1.06, base: 1.04, pod: pod([0.08, 0.32, 0], [0.46, 0.35, 0], [0.24, 0.15, 0.19]) }) },
  ],
  recovery: [
    { at: 0.25, root: R(-0.06), pose: S({ body: lean(-0.2, -0.45), grow: 0.84, base: 1.08, pod: pod([0.05, 0.34, 0], [0.32, 0.36, 0], [0.2, 0.16, 0.16]) }) },
    { at: 0.6, root: R(-0.01), pose: S({ body: lean(0.04, 0.1), grow: 1.06 }) },
    stance(1),
  ],
};

/** The whole body turns to the front about its middle, toward the way that it faces on the stage. */
const roll = (degrees: number): Turns => [['y', 90 - SLIME_YAW], ['x', degrees], ['y', SLIME_YAW - 90]];
/** The body as a round wheel that fills its hit box. Its way from the base to the top turns with it. */
const ball = (degrees: number): FreeKey<SlimePose> => ({
  e: 'lin', root: R(0.27), pose: S({ turn: roll(degrees), body: { ...SLIME_STANCE.body, lag: 0 }, grow: 1.06, fat: 1.5, base: 0.42, top: 0.98 }),
});
/** The body falls together, and it rolls over the target as a ball: one turn for each hit window. */
const ROLLING_BOIL: Clip = {
  startup: [
    stance(0),
    { at: 0.45, root: R(-0.14), pose: S({ body: lean(-0.25, -0.5), grow: 0.66, base: 1.14 }) },
    { at: 0.8, root: R(0.02), pose: S({ body: lean(0.2, 0.5), grow: 1.1, base: 0.94 }) },
  ],
  // The wheel is in its turn on the first tick. It is upright on the last tick of a window, and the next window goes on with no stop.
  active: [{ at: 0, ...ball(45) }, { at: 0.5, ...ball(202.5) }, { at: 1, ...ball(360) }],
  recovery: [
    { at: 0.3, e: 'out', root: R(0.06), pose: S({ body: lean(0.2, 0.6), grow: 0.62, fat: 1.2, base: 1.3 }) },
    { at: 0.7, root: R(), pose: S({ body: lean(-0.05, -0.12), grow: 1.08 }) },
    stance(1),
  ],
};

// --- the hyper --------------------------------------------------------------------------------------------------

/** The body rises for the freeze. Then it melts, and a wave runs from it along the floor. */
const HIGH_TIDE: Clip = {
  startup: [
    { at: 0, root: R(-0.1), pose: S({ body: hard(-0.15, 0.25), grow: 1.5, fat: 1, base: 1.1, top: 1.25 }) },
    { at: 0.5, root: R(-0.12), pose: S({ body: lean(-0.3, -0.5), grow: 1.3, fat: 1.05, base: 1.12, top: 1.2, pod: pod([0, 0.3, 0], [0.3, 0.3, 0], [0.3, 0.3, 0.3], { flat: 1.3 }) }) },
  ],
  active: [
    { at: 0, e: 'out', root: R(0.05), pose: S({ body: hard(0, 0.15), grow: 0.95, base: 1.25, pod: pod([0.12, 0.16, 0], [4.5, 0.32, 0], [0.16, 0.27, 0.33], { flat: 2.1 }) }) },
    { at: 0.15, root: R(0.05), pose: S({ body: hard(0, 0.1), grow: 0.9, base: 1.27, pod: pod([0.12, 0.16, 0], [4.5, 0.3, 0], [0.16, 0.26, 0.32], { flat: 2.1, ripple: 0.18 }) }) },
    { at: 1, e: 'lin', root: R(0.05), pose: S({ body: hard(0, 0.1), grow: 0.78, base: 1.3, pod: pod([0.12, 0.14, 0], [4.55, 0.26, 0], [0.14, 0.23, 0.28], { flat: 2.4, ripple: 0.2 }) }) },
  ],
  recovery: [
    { at: 0.45, root: R(0.03), pose: S({ body: lean(0.1, 0.2), grow: 0.5, base: 1.25, pod: pod([0.1, 0.12, 0], [1.6, 0.08, 0], [0.16, 0.1, 0.08], { flat: 3 }) }) },
    { at: 0.75, root: R(), pose: S({ grow: 0.75, base: 1.1 }) },
    stance(1),
  ],
};

// --- hyper 2 and hyper 3 ----------------------------------------------------------------------------------------
// First clips from the key poses above. A later task makes the poses of the design.

/** The arm goes along the floor and comes up in column `i`, 0.7 m farther for each one. `up` is the height of its end. */
const well = (i: number, up: number): SlimePose => {
  const x = 0.72 + 0.7 * i;
  return S({ body: hard(-0.05, -0.1), grow: 0.55, base: 1.3, pod: pod([0.12, 0.12, 0], [x, up, 0], [0.16, 0.12, 0.19], { bow: [0.3 * x, -0.42 * up, 0], flat: 1.2 }) });
};
const wellPart = (i: number): MoveClip<SlimePose>['active'] => [{ at: 0, e: 'out', root: R(0.02), pose: well(i, 1.05) }, { at: 1, root: R(0.02), pose: well(i, 1.2) }];
/** The body sinks flat, and one arm goes into the floor. It comes up five times, from near to far. */
const FIVE_WELLS: Clip = {
  startup: [
    { at: 0, root: R(-0.04), pose: S({ body: hard(-0.05, 0.1), grow: 1.4, fat: 0.95, base: 1.05, top: 1.15 }) },
    { at: 0.5, root: R(), pose: S({ body: lean(0, 0.1), grow: 0.6, base: 1.24 }) },
    { at: 0.8, root: R(0.01), pose: S({ body: lean(0.05, 0.15), grow: 0.52, base: 1.3, pod: pod([0.12, 0.1, 0], [0.5, 0.08, 0], [0.14, 0.1, 0.1], { flat: 1.8 }) }) },
  ],
  active: wellPart(0),
  more: [wellPart(1), wellPart(2), wellPart(3), wellPart(4)],
  recovery: [
    { at: 0.4, root: R(0.02), pose: S({ body: lean(0.05, 0.1), grow: 0.6, base: 1.22, pod: pod([0.1, 0.1, 0], [1.1, 0.08, 0], [0.14, 0.1, 0.08], { flat: 2.2 }) }) },
    { at: 0.75, root: R(), pose: S({ grow: 0.85, base: 1.08 }) },
    stance(1),
  ],
};

/** The body lies wide and low, and its front lip is up. */
const SINKHOLE_OPEN: FreeKey<SlimePose> = {
  root: R(0.2), pose: S({ body: hard(0.2, 0.5), grow: 0.6, fat: 1.15, base: 1.5, top: 1.1, pod: pod([0.1, 0.24, 0], [1.05, 0.4, 0], [0.24, 0.17, 0.15], { flat: 2.2, bow: [0.1, -0.12, 0] }) }),
};
/** The lip closes over the target. The target comes out here too. */
const SINKHOLE_SHUT: FreeKey<SlimePose> = {
  root: R(0.24), pose: S({ body: hard(0.4, 1.2), grow: 1, base: 1.3, top: 1.15, pod: pod([0.1, 0.46, 0], [0.95, 0.32, 0], [0.3, 0.26, 0.22], { flat: 1.8, bow: [0.04, 0.28, 0] }) }),
};
/** The body runs low along the floor and closes over the target. It is large and round in the hold, and it pulses on each hit. */
const SINKHOLE_FEAST: Clip = {
  startup: [
    { at: 0, root: R(-0.08), pose: S({ body: hard(-0.1, 0.1), grow: 1.45, fat: 1.05, base: 1.12, top: 1.3 }) },
    { at: 0.6, root: R(-0.06), pose: S({ body: lean(-0.1, -0.2), grow: 0.5, base: 1.4 }) },
  ],
  active: [
    { at: 0, e: 'out', ...SINKHOLE_OPEN },
    { at: 1, ...SINKHOLE_SHUT },
  ],
  hold: {
    grip: [{ at: 0, ...SINKHOLE_SHUT }],
    hits: [
      { back: { root: R(), pose: S({ body: lean(0, 0.05), grow: 0.95, fat: 1.05, base: 1.08 }) }, strike: { e: 'in', root: R(), pose: S({ body: hard(0), grow: 1.2, fat: 1.18, base: 1.16, top: 1.12 }) } },
      { back: { root: R(), pose: S({ body: lean(0, -0.05), grow: 0.92, fat: 1.05, base: 1.1 }) }, strike: { e: 'in', root: R(), pose: S({ body: hard(0), grow: 1.08, fat: 1.24, base: 1.22, top: 1.08 }) } },
    ],
    end: [
      { at: 0.6, root: R(-0.12), pose: S({ body: lean(-0.3, -0.7), grow: 1, base: 1.14 }) },
      { at: 1, e: 'in', ...SINKHOLE_SHUT },
    ],
  },
  recovery: [
    { at: 0.35, root: R(0.14), pose: S({ body: lean(0.3, 0.8), grow: 0.64, base: 1.22, pod: pod([0.08, 0.3, 0], [0.5, 0.2, 0], [0.24, 0.18, 0.15], { flat: 1.6 }) }) },
    { at: 0.7, root: R(0.02), pose: S({ body: lean(-0.05, -0.12), grow: 1.08 }) },
    stance(1),
  ],
};

/** By move id. */
export const SLIME_MOVE_CLIPS: MoveClips<SlimePose> = {
  'goo-prod': GOO_PROD,
  'puddle-lap': PUDDLE_LAP,
  'taffy-reach': TAFFY_REACH,
  'belly-bulge': BELLY_BULGE,
  'syrup-lash': SYRUP_LASH,
  'tidal-slump': TIDAL_SLUMP,
  'side-blot': SIDE_BLOT,
  'low-drip': LOW_DRIP,
  'sky-ladle': SKY_LADLE,
  'skirt-flare': SKIRT_FLARE,
  'gob-hammer': GOB_HAMMER,
  'splat-drop': SPLAT_DROP,
  'geyser-hoist': GEYSER_HOIST,
  'slick-spill': SLICK_SPILL,
  'gulp-lunge-l': GULP_LUNGE,
  'gulp-lunge-m': GULP_LUNGE,
  'gulp-lunge-h': GULP_LUNGE,
  'slab-drop-l': SLAB_DROP,
  'slab-drop-m': SLAB_DROP,
  'slab-drop-h': SLAB_DROP,
  'cellar-spout-l': CELLAR_SPOUT,
  'cellar-spout-m': CELLAR_SPOUT,
  'cellar-spout-h': CELLAR_SPOUT,
  'puddle-ring-l': PUDDLE_RING,
  'puddle-ring-m': PUDDLE_RING,
  'puddle-ring-h': PUDDLE_RING,
  'curd-spit-l': CURD_SPIT,
  'curd-spit-m': CURD_SPIT,
  'curd-spit-h': CURD_SPIT,
  'rolling-boil-l': ROLLING_BOIL,
  'rolling-boil-m': ROLLING_BOIL,
  'rolling-boil-h': ROLLING_BOIL,
  'swallow-whole': SWALLOW_WHOLE,
  'high-tide': HIGH_TIDE,
  'five-wells': FIVE_WELLS,
  'sinkhole-feast': SINKHOLE_FEAST,
};
