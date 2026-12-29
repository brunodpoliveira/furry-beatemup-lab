// The one way to change the status of a fighter. Lead-owned (M2 contract).

import type { GameEvent } from './contracts/events.ts';
import type { FighterState, FighterStatus, GameState } from './contracts/types.ts';
import { emit } from './emit.ts';

/**
 * Sets the status and its timer. When the status is new, it keeps the status before it for the poses, and it emits `status_changed`.
 * One step can set two statuses: with the stick from Down to Up, `neutral` and then `jumpstart`. The first one ends with 0 ticks,
 * so it does not count, and `crouch` is the status before the jump.
 */
export function setStatus(state: GameState, f: FighterState, status: FighterStatus, ticksLeft: number, events: GameEvent[]): void {
  const from = f.status;
  f.status = status;
  f.ticksLeft = ticksLeft;
  if (from !== status) {
    if (f.statusTicks > 0) {
      f.statusBefore = from;
      f.ticksBefore = f.statusTicks;
    }
    f.statusTicks = 0;
    emit(state, events, 'status_changed', { fighter: f.id, from, to: status });
  }
}

/** True: the fighter can start a move, a jump, a dash or the guard from its status alone. */
export function isFree(f: FighterState): boolean {
  return f.status === 'neutral' || f.status === 'air' || f.status === 'guard' || f.status === 'dash' || f.status === 'crouch';
}
