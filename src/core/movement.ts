// Movement in the belt: walk, depth, facing and lock, guard status, dash, back dash, jump, gravity, friction, walls (GDD, sections 5 and 6).
// Task 0102 fills this file in. The signatures are part of the M2 contract.

import type { GameEvent } from './contracts/events.ts';
import type { FighterState, GameState, Sign, StepContext } from './contracts/types.ts';

/**
 * One tick of movement for one fighter that is not in hit stop.
 * A free fighter reads its held input: walk, turn, guard, jump, dash. Every fighter gets gravity, friction and its speed.
 * A fighter in a move keeps the speed that moves.ts sets.
 */
export function movementTick(_state: GameState, _f: FighterState, _ctx: StepContext, _events: GameEvent[]): void {
  // Task 0102.
}

/**
 * Puts a fighter on the ground into a jump: the y speed of the rules, and `dirX` times the jump x speed.
 * movementTick uses it for the jump button. moves.ts uses it for a jump cancel. training.ts uses it for the dummy.
 */
export function startJump(_state: GameState, _f: FighterState, _dirX: Sign, _ctx: StepContext, _events: GameEvent[]): void {
  // Task 0102.
}

/** After all fighters moved: push boxes of fighters on the ground do not overlap, and every fighter stays inside the room. */
export function pushTick(_state: GameState, _ctx: StepContext, _events: GameEvent[]): void {
  // Task 0102.
}
