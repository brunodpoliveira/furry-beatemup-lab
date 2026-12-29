// The one way to change the status of a fighter. Lead-owned (M2 contract).

import type { GameEvent } from './contracts/events.ts';
import type { FighterState, FighterStatus, GameState } from './contracts/types.ts';
import { emit } from './emit.ts';

/** Sets the status and its timer, and emits `status_changed` when the status is new. */
export function setStatus(state: GameState, f: FighterState, status: FighterStatus, ticksLeft: number, events: GameEvent[]): void {
  const from = f.status;
  f.status = status;
  f.ticksLeft = ticksLeft;
  if (from !== status) {
    f.statusTicks = 0;
    emit(state, events, 'status_changed', { fighter: f.id, from, to: status });
  }
}

/** True: the fighter can start a move, a jump, a dash or the guard from its status alone. */
export function isFree(f: FighterState): boolean {
  return f.status === 'neutral' || f.status === 'air' || f.status === 'guard' || f.status === 'dash' || f.status === 'crouch';
}
