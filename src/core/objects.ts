// Projectiles and beams: the two move types with an object in the room (GDD, sections 7 and 8).
// Task 0105 fills this file in. The signatures are part of the M2 contract.

import type { GameEvent } from './contracts/events.ts';
import type { Move } from '../content/schema.ts';
import type { FighterState, GameState, StepContext } from './contracts/types.ts';

/**
 * Makes the projectile or the beam of a move. moves.ts calls it one time, when the move enters its first active frame.
 * It does nothing for the other move types.
 */
export function spawnObject(_state: GameState, _owner: FighterState, _move: Move, _ctx: StepContext, _events: GameEvent[]): void {
  // Task 0105.
}

/**
 * Each tick: projectiles fly and end at a hit, a wall or the end of their life. A beam stays with its owner,
 * hits every `hitEveryTicks`, and ends with the active frames or when its owner leaves the move.
 * Each hit goes through `applyHit` of hits.ts.
 */
export function objectsTick(_state: GameState, _ctx: StepContext, _events: GameEvent[]): void {
  // Task 0105.
}
