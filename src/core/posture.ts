// The posture of a fighter: which body is low. Pure: it reads the state of the fighter only.
// Proposal, not confirmed by Bruno.

import type { FighterState } from './contracts/types.ts';

/** True: the fighter has the low body, so its body box is the box `crouch` of its data. No other code decides this. */
export function isLow(f: Pick<FighterState, 'status'>): boolean {
  return f.status === 'crouch';
}
