// The plain clip of a biped for a move that has no clip of its own. Pure data.
// A borrow can lend a move of another body plan (`docs/styles/leech.md`, section 5.3), and no biped has a clip for it.
// The clip stretches over the frame data of each move, as every move clip does. It names no move.

import type { MoveClip, PartKey } from './clip.ts';
import { d, P, R, w } from './pose.ts';

const stance = (at: number): PartKey => ({ at, root: R(), pose: P() });

/** The body gets low and pulls the paws back. */
const GATHER = P({
  spine: [['x', 16]], chest: [['x', 12], ['y', -10]], neck: [['x', -8]], head: [['x', -12], ['y', 22]],
  upperArmL: d(0.4, -0.75, -0.5), forearmL: d(0.1, -0.1, 1), upperArmR: d(-0.4, -0.75, -0.5), forearmR: d(-0.1, -0.1, 1),
  thighL: w(0.8, -0.58, -0.12), shinL: w(-0.38, -0.92, 0), footL: w(1, -0.28, 0), thighR: w(-0.1, -0.95, 0.24), shinR: w(-0.85, -0.5, 0), footR: w(0.5, -0.85, 0.15),
});

/** The shoulders go to the front with both paws in front of the chest, and the rear leg is long. */
const push = (reach: number): MoveClip['active'][0]['pose'] => P({
  spine: [['x', 24]], chest: [['x', 10], ['y', 8]], neck: [['x', -14]], head: [['x', -14], ['y', 6]],
  upperArmL: w(0.86 * reach, -0.4, -0.3), forearmL: w(0.95, 0.12, 0.1), upperArmR: w(0.86 * reach, -0.4, 0.3), forearmR: w(0.95, 0.12, -0.1),
  thighL: w(0.76, -0.62, -0.1), shinL: w(-0.1, -1, 0), footL: w(1, -0.28, 0), thighR: w(-0.6, -0.79, 0.12), shinR: w(-0.74, -0.66, 0), footR: w(0.5, -0.85, 0.15),
});

export const PLAIN_MOVE: MoveClip = {
  startup: [stance(0), { at: 0.6, root: R(-0.05, 0, 52), pose: GATHER }],
  active: [
    { at: 0, e: 'out', root: R(0.1, 0, 74), pose: push(1) },
    { at: 1, root: R(0.12, 0, 76), pose: push(0.85) },
  ],
  recovery: [{ at: 0.45, root: R(0.02, 0, 62), pose: GATHER }, stance(1)],
};
