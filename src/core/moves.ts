// Moves: selection from inputs, the frame counter, self motion, cancels and the chain rule (GDD, section 7).
// Task 0103 fills this file in. The signatures are part of the M2 contract.

import type { Move } from '../content/schema.ts';
import type { GameEvent } from './contracts/events.ts';
import type { FighterState, GameState, StepContext } from './contracts/types.ts';

/**
 * Starts a move from the fresh presses of a fighter, when a rule permits it:
 * the fighter is free, or its move has a cancel rule that fits (target group, cause, frame range, chain step not used).
 * `ctx.movesByStyle` gives the priority. A hyper needs its meter cost, and starts the freeze.
 */
export function moveSelect(_state: GameState, _f: FighterState, _ctx: StepContext, _events: GameEvent[]): void {
  // Task 0103.
}

/**
 * Plays one frame of the move of a fighter: self motion, the events of the first active and the first recovery frame,
 * the end of the move. objects.ts reads the first active frame of a projectile and a beam. hits.ts reads the hit windows.
 */
export function moveTick(_state: GameState, _f: FighterState, _ctx: StepContext, _events: GameEvent[]): void {
  // Task 0103.
}

/** The move that plays now, or undefined. */
export function currentMove(f: FighterState, ctx: StepContext): Move | undefined {
  return f.move ? ctx.moveById.get(f.move.moveId) : undefined;
}

/** True: the move of the fighter is on an active frame on this tick. */
export function isActiveFrame(f: FighterState, ctx: StepContext): boolean {
  const m = currentMove(f, ctx);
  return m !== undefined && f.move !== null && f.move.frame > m.startup && f.move.frame <= m.startup + m.active;
}
