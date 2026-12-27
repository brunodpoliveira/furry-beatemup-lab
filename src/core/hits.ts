// Hits: strikes against hurt boxes, guard, hit stop, stun, launch, knockdown, the combo, the damage scale, meter gain, grabs
// (GDD, sections 6 and 7). Task 0104 fills this file in. The signatures are part of the M2 contract.

import type { Hit, Move } from '../content/schema.ts';
import type { GameEvent } from './contracts/events.ts';
import type { FighterState, GameState, StepContext } from './contracts/types.ts';

/** The hit data that every move type shares. A strike window, a projectile and a beam all give one. */
export type HitData = Omit<Hit, 'fromFrame' | 'toFrame' | 'box'>;

export type HitResult = 'hit' | 'guard' | 'miss';

/**
 * Applies one hit of `move` by `attacker` to `target`. The caller found the box overlap.
 * It handles the safe frames, the guard, damage with the scale, chip, stun, push, launch, knockdown, hit stop,
 * the combo counter and meter gain. `from.x` is the x of the thing that hit: the push goes away from it.
 * `from.attackerStops` is true for a strike: the attacker gets the hit stop too. A projectile and a beam give false.
 */
export function applyHit(
  _state: GameState, _attacker: FighterState, _target: FighterState, _move: Move, _hit: HitData,
  _from: { x: number; attackerStops: boolean }, _ctx: StepContext, _events: GameEvent[],
): HitResult {
  return 'miss'; // Task 0104.
}

/** The timers of hitstun, blockstun, knockdown, getup and thrown of one fighter, the landing of a launched fighter, and the end of the combo on it. */
export function stunTick(_state: GameState, _f: FighterState, _ctx: StepContext, _events: GameEvent[]): void {
  // Task 0104.
}

/** After movement: the active hit windows of strikes and rushes against the hurt boxes, and the grabs at their first active frame. */
export function hitsTick(_state: GameState, _ctx: StepContext, _events: GameEvent[]): void {
  // Task 0104 (strikes) and task 0105 (grabs).
}
