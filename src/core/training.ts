// The training room: the start points, the reset, the dummy modes and the meter mode (GDD, section 9).
// Task 0106 fills in trainingCommand and trainingTick. startPoint is lead-owned: createGame uses it.

import type { GameEvent } from './contracts/events.ts';
import { PLAYER, type Command, type DummyPlace, type GameState, type StepContext, type Vec3 } from './contracts/types.ts';
import { reject } from './emit.ts';

type TrainingCommand = Exclude<Command, { kind: 'noop' } | { kind: 'input' }>;

/** The start point of a fighter. center: both stand around the middle of the room. wall: the dummy stands near the right wall. */
export function startPoint(fighter: number, place: DummyPlace, ctx: StepContext): Vec3 {
  const { room, training } = ctx.content.rules;
  const z = room.depthTmm >> 1;
  const half = training.startGapTmm >> 1;
  const dummyX = place === 'wall' ? room.lengthTmm - training.wallGapTmm : (room.lengthTmm >> 1) + half;
  return { x: fighter === PLAYER ? dummyX - training.startGapTmm : dummyX, y: 0, z };
}

/** The commands `training-reset`, `set-dummy-mode` and `set-meter-mode`. */
export function trainingCommand(state: GameState, command: TrainingCommand, _ctx: StepContext, events: GameEvent[]): void {
  reject(state, events, command.kind, 'not_built_yet'); // Task 0106.
}

/** Each tick: the dummy acts by its mode, the dummy resets after a combo, and the meter fills again in the "refill" mode. */
export function trainingTick(_state: GameState, _ctx: StepContext, _events: GameEvent[]): void {
  // Task 0106.
}
