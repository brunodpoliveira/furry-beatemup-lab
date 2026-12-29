// The training room: the start points, the reset, the dummy modes and the meter mode (GDD, section 9).
// startPoint is lead-owned: createGame uses it.

import type { GameEvent } from './contracts/events.ts';
import {
  BUTTON_ORDER, DUMMY, PLAYER,
  type Command, type DummyPlace, type FighterState, type GameState, type StepContext, type Vec3,
} from './contracts/types.ts';
import { emit, reject } from './emit.ts';
import { endFollow, startGroundJump } from './movement.ts';
import { planeZ } from './planes.ts';
import { isFree, setStatus } from './status.ts';

type TrainingCommand = Exclude<Command, { kind: 'noop' } | { kind: 'input' }>;

/** The start point of a fighter, on the start plane. center: both stand around the middle of the room. wall: the dummy stands near the right wall. */
export function startPoint(fighter: number, place: DummyPlace, ctx: StepContext): Vec3 {
  const { planes, room, training } = ctx.content.rules;
  const z = planeZ(planes.startPlane, ctx);
  const half = training.startGapTmm >> 1;
  const dummyX = place === 'wall' ? room.lengthTmm - training.wallGapTmm : (room.lengthTmm >> 1) + half;
  return { x: fighter === PLAYER ? dummyX - training.startGapTmm : dummyX, y: 0, z };
}

/** The commands of the training room: the reset, the dummy mode, the meter mode, the input mode and the fighter selection. */
export function trainingCommand(state: GameState, command: TrainingCommand, ctx: StepContext, events: GameEvent[]): void {
  switch (command.kind) {
    case 'training-reset':
      return resetRoom(state, command.dummyPlace, ctx, events);
    case 'set-dummy-mode': {
      state.training.dummyMode = command.mode;
      const dummy = state.fighters[DUMMY];
      if (dummy?.control === 'dummy') dummy.input.held = { x: 0, z: 0, buttons: 0 };
      emit(state, events, 'training_setting_changed', { setting: 'dummy-mode', value: command.mode });
      return;
    }
    case 'set-meter-mode':
      state.training.meterMode = command.mode;
      emit(state, events, 'training_setting_changed', { setting: 'meter-mode', value: command.mode });
      refillMeter(state, ctx, events);
      return;
    case 'set-input-mode': {
      const f = state.fighters[command.fighter];
      if (!f) return reject(state, events, command.kind, 'no_such_fighter');
      if (f.control !== 'player') return reject(state, events, command.kind, 'not_a_player');
      f.inputMode = command.mode;
      emit(state, events, 'training_setting_changed', { setting: 'input-mode', fighter: f.id, value: command.mode });
      return;
    }
    case 'select-fighter':
      return selectFighter(state, command.fighter, command.fighterId, ctx, events);
  }
}

/** Puts another fighter in this place, then starts the room again. The held input, the modes and the dummy place stay. */
function selectFighter(state: GameState, index: number, fighterId: string, ctx: StepContext, events: GameEvent[]): void {
  const f = state.fighters[index];
  if (!f) return reject(state, events, 'select-fighter', 'no_such_fighter');
  const def = ctx.fighterById.get(fighterId);
  if (!def) return reject(state, events, 'select-fighter', 'unknown_fighter_id');
  const from = f.fighterId;
  f.fighterId = def.id;
  f.styleId = def.styleId;
  f.bodyType = def.bodyType;
  emit(state, events, 'fighter_changed', { fighter: f.id, from, to: def.id });
  resetRoom(state, state.training.dummyPlace, ctx, events);
}

/** Each tick: the dummy resets after a combo, the meter fills again in the "refill" mode, and the dummy acts by its mode. */
export function trainingTick(state: GameState, ctx: StepContext, events: GameEvent[]): void {
  const dummy = state.fighters[DUMMY];
  if (dummy?.control !== 'dummy') return;
  resetAfterCombo(state, dummy, ctx, events);
  dummyAct(state, dummy, ctx, events);
}

/** Puts the whole room back: both fighters, the objects, the freeze and the meter. The dummy mode, the meter mode and the input modes stay. */
function resetRoom(state: GameState, place: DummyPlace, ctx: StepContext, events: GameEvent[]): void {
  state.training.dummyPlace = place;
  state.training.comboEndedTick = -1;
  state.projectiles = [];
  state.beams = [];
  state.freeze = 0;
  for (const f of state.fighters) {
    toStart(f, place, ctx);
    f.facing = f.id === PLAYER ? 1 : -1;
    f.grounded = true;
    setStatus(state, f, 'neutral', 0, events);
    f.statusTicks = 0;
    f.statusBefore = 'neutral';
    f.ticksBefore = 0;
    f.hitStop = 0;
    f.recoilX = 0;
    f.meter = 0;
    f.meterShortTick = -1;
    f.move = null;
    f.moveFromRun = 0;
    f.waitTicks = 0;
    f.hangTicks = 0;
    endFollow(f);
    f.airJumpsUsed = 0;
    f.airDashesUsed = 0;
    f.airDashTicks = 0;
    f.buff = null;
    f.chainUsed = [];
    f.knockdownOnLanding = false;
    f.bounceSpeed = 0;
    f.bounceBy = -1;
    f.spikesTaken = 0;
    f.heldBy = -1;
    f.heldMove = -1;
    f.planeTo = -1;
    f.shoveTicks = 0;
    f.combo = { hits: 0, damage: 0, scalePermille: 1000, gravityPermille: 1000, lastHitTick: -1, shoves: 0 };
    // The shell sends the held input only when it changes, so `held` stays.
    // A buffered press goes: it would start a move right after the reset.
    f.input.presses = [];
  }
  emit(state, events, 'training_reset', { cause: 'command', dummyPlace: place });
  refillMeter(state, ctx, events);
}

/** The start point, speed 0 and full health. */
function toStart(f: FighterState, place: DummyPlace, ctx: StepContext): void {
  const def = ctx.fighterById.get(f.fighterId);
  if (!def) throw new Error(`unknown fighter "${f.fighterId}"`);
  f.pos = startPoint(f.id, place, ctx);
  f.vel = { x: 0, y: 0, z: 0 };
  f.health = def.health;
}

/** In the "refill" mode, the meter of the player becomes full. */
function refillMeter(state: GameState, ctx: StepContext, events: GameEvent[]): void {
  const player = state.fighters[PLAYER];
  if (!player || state.training.meterMode !== 'refill') return;
  const { bars, barPoints } = ctx.content.rules.meter;
  const from = player.meter;
  player.meter = bars * barPoints;
  if (player.meter !== from) emit(state, events, 'meter_changed', { fighter: player.id, from, to: player.meter, cause: 'refill' });
}

/**
 * Gives the dummy full health when its last combo ended `resetTicks` ago or more, and it is free on the ground.
 * The dummy stays where it is. A jump back to its start point moved the camera and pushed the player
 * (Bruno, 2026-12-27: "the main character keeps teleporting around"). Only the reset command moves a fighter.
 */
function resetAfterCombo(state: GameState, dummy: FighterState, ctx: StepContext, events: GameEvent[]): void {
  const { training } = state;
  // A new combo stops the reset. hits.ts sets the tick again when that combo ends.
  if (dummy.combo.hits > 0) training.comboEndedTick = -1;
  if (training.comboEndedTick < 0 || state.tick - training.comboEndedTick < ctx.content.rules.training.resetTicks) return;
  if (!dummy.grounded || !isFree(dummy)) return;
  const def = ctx.fighterById.get(dummy.fighterId);
  if (!def) throw new Error(`unknown fighter "${dummy.fighterId}"`);
  dummy.health = def.health;
  training.comboEndedTick = -1;
  emit(state, events, 'training_reset', { cause: 'combo_ended', dummyPlace: training.dummyPlace });
  refillMeter(state, ctx, events);
}

/** What the dummy does on this tick. */
function dummyAct(state: GameState, dummy: FighterState, ctx: StepContext, events: GameEvent[]): void {
  const { dummyJumpGapTicks, resetTicks } = ctx.content.rules.training;
  const { dummyMode, comboEndedTick } = state.training;
  switch (dummyMode) {
    case 'stand':
      // It holds nothing: `set-dummy-mode` cleared its input, and `step` refuses input commands for the dummy.
      return;
    case 'jump':
      // Nothing moves in a freeze, so no jump starts in it.
      if (state.freeze === 0 && dummy.grounded && dummy.status === 'neutral' && dummy.statusTicks >= dummyJumpGapTicks) {
        startGroundJump(state, dummy, ctx, events);
      }
      return;
    case 'guard-all':
      return holdGuard(dummy, true);
    case 'guard-after-first':
      return holdGuard(dummy, dummy.combo.hits > 0 || (comboEndedTick >= 0 && state.tick - comboEndedTick < resetTicks));
  }
}

/** movement.ts reads the held button and gives the status `guard`. */
function holdGuard(dummy: FighterState, on: boolean): void {
  dummy.input.held.buttons = on ? 1 << BUTTON_ORDER.indexOf('guard') : 0;
}
