// The posture of a fighter: which body is low, and which form of the guard stops which level. Pure: it reads the state of the
// fighter only.
// Proposal, not confirmed by Bruno.

import type { HitLevel } from '../content/schema.ts';
import type { FighterState } from './contracts/types.ts';

/** The level that beats each form of the guard. No other level beats it. */
const BEATS_GUARD = { stand: 'low', crouch: 'over' } as const satisfies Record<string, HitLevel>;

/**
 * True: the fighter has the low body, so its body box on the ground is the box `crouch` of its data. That is the crouch, and a guard
 * or a guard stun with the stick at Down (the crouch guard). No other code decides this. The stick of now decides: nothing stores the form.
 */
export function isLow(f: Pick<FighterState, 'status' | 'input'>): boolean {
  return f.status === 'crouch' || ((f.status === 'guard' || f.status === 'blockstun') && f.input.held.z === 1);
}

/** True: the guard that this fighter holds now stops a hit of this level. The caller checks that the fighter guards. */
export function guardStops(f: Pick<FighterState, 'status' | 'input'>, level: HitLevel): boolean {
  return level !== BEATS_GUARD[isLow(f) ? 'crouch' : 'stand'];
}
