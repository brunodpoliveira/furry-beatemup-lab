// The core entry points: create, step, snapshot.
// `step` copies the state, applies the commands of this tick, then runs the tick systems in a fixed order.
// Lead-owned skeleton (M2 contract). The tasks fill in input.ts, movement.ts, moves.ts, hits.ts, objects.ts and training.ts.

import type { GameEvent } from './contracts/events.ts';
import {
  DUMMY, PLAYER,
  type Command, type FighterState, type GameConfig, type GameState, type StepContext, type StepResult,
} from './contracts/types.ts';
import { buffTick } from './buff.ts';
import { reject } from './emit.ts';
import { clamp } from './geometry.ts';
import { hitsTick, stunTick } from './hits.ts';
import { inputCommand, inputTick, stopTick } from './input.ts';
import { startMass } from './mass.ts';
import { movementTick, pushTick } from './movement.ts';
import { isInLaunch, moveSelect, moveTick } from './moves.ts';
import { objectsTick } from './objects.ts';
import { createRng } from './rng.ts';
import { startPoint, trainingCommand, trainingTick } from './training.ts';

function createFighter(id: number, fighterId: string, control: FighterState['control'], ctx: StepContext): FighterState {
  const def = ctx.fighterById.get(fighterId);
  if (!def) throw new Error(`unknown fighter "${fighterId}"`);
  return {
    id,
    fighterId,
    styleId: def.styleId,
    bodyType: def.bodyType,
    control,
    inputMode: 'manual',
    pos: startPoint(id, 'center', ctx),
    vel: { x: 0, y: 0, z: 0 },
    recoilX: 0,
    facing: id === PLAYER ? 1 : -1,
    grounded: true,
    status: 'neutral',
    statusTicks: 0,
    statusBefore: 'neutral',
    ticksBefore: 0,
    ticksLeft: 0,
    hitStop: 0,
    health: def.health,
    meter: 0,
    meterShortTick: -1,
    mass: startMass(def),
    move: null,
    moveFromRun: 0,
    waitTicks: 0,
    form: -1,
    formTicks: 0,
    formsUsed: 0,
    hangTicks: 0,
    followTicks: 0,
    followSpeedX: 0,
    followStopX: 0,
    airJumpsUsed: 0,
    airDashesUsed: 0,
    airDashTicks: 0,
    buff: null,
    chainUsed: [],
    knockdownOnLanding: false,
    bounceSpeed: 0,
    bounceBy: -1,
    spikesTaken: 0,
    heldBy: -1,
    heldMove: -1,
    planeTo: -1,
    shoveTicks: 0,
    combo: { hits: 0, damage: 0, scalePermille: 1000, gravityPermille: 1000, lastHitTick: -1, shoves: 0 },
    input: { held: { x: 0, z: 0, buttons: 0 }, stopTicks: 0, history: [], presses: [] },
  };
}

export function createGame(config: GameConfig, ctx: StepContext): GameState {
  const { bars, barPoints } = ctx.content.rules.meter;
  const player = createFighter(PLAYER, config.playerFighter ?? 'fox', 'player', ctx);
  player.inputMode = config.playerInputMode ?? 'manual';
  player.meter = clamp(config.playerMeter ?? 0, 0, bars * barPoints);
  return {
    version: 18,
    seed: config.seed,
    tick: 0,
    rng: createRng(config.seed),
    fighters: [
      player,
      createFighter(DUMMY, config.dummyFighter ?? 'dummy', config.dummyControl ?? 'dummy', ctx),
    ],
    projectiles: [],
    beams: [],
    nextObjectId: 1,
    freeze: 0,
    training: {
      dummyMode: 'stand', dummyPlane: 'middle', dummyHeight: 'stand', dummyPlaneTicks: 0,
      meterMode: 'normal', dummyPlace: 'center', comboEndedTick: -1,
    },
  };
}

function copyFighter(f: FighterState): FighterState {
  const { input, move, buff } = f;
  return {
    ...f,
    pos: { ...f.pos },
    vel: { ...f.vel },
    move: move === null ? null : {
      ...move, hitLog: move.hitLog.map((h) => ({ ...h })), buttons: move.buttons.slice(), openGroups: move.openGroups.slice(),
    },
    buff: buff === null ? null : { ...buff },
    chainUsed: f.chainUsed.slice(),
    combo: { ...f.combo },
    input: {
      ...input,
      held: { ...input.held },
      history: input.history.map((h) => ({ ...h })),
      presses: input.presses.map((p) => ({ ...p })),
    },
  };
}

/**
 * A deep copy of the state. The caller may keep it.
 * `step` makes one copy on each tick, so this copy has a line for each object and each array of the state.
 * A spread copies the plain values of an object. That is much faster than `structuredClone`:
 * a scenario run took one sixth of the time or less (2026-12-28).
 * A new object or a new array in the state needs a line here. A new plain value needs no change.
 * `tests/core-snapshot.test.ts` fails when the copy shares an object or an array with the state.
 */
export function snapshot(state: GameState): GameState {
  return {
    ...state,
    rng: { ...state.rng },
    fighters: state.fighters.map(copyFighter),
    projectiles: state.projectiles.map((p) => ({ ...p, pos: { ...p.pos } })),
    beams: state.beams.map((b) => ({ ...b })),
    training: { ...state.training },
  };
}

function applyCommand(state: GameState, command: Command, ctx: StepContext, events: GameEvent[]): void {
  switch (command.kind) {
    case 'noop':
      return;
    case 'input': {
      const fighter = state.fighters[command.fighter];
      if (!fighter) return reject(state, events, command.kind, 'no_such_fighter');
      if (fighter.control !== 'player') return reject(state, events, command.kind, 'not_a_player');
      return inputCommand(state, fighter, command, ctx, events);
    }
    default:
      return trainingCommand(state, command, ctx, events);
  }
}

/**
 * Apply the commands of this tick, then advance one tick. Returns a new state.
 * The order of the systems is part of the contract. A task does not change it.
 */
export function step(state: GameState, commands: readonly Command[], ctx: StepContext): StepResult {
  const next = snapshot(state);
  const events: GameEvent[] = [];
  for (const command of commands) applyCommand(next, command, ctx, events);

  // 1. Inputs always count: in a freeze and in hit stop too. Those ticks do not use the life of an input (`stopTick`),
  // so a buffered press is not lost.
  for (const f of next.fighters) inputTick(next, f, ctx, events);
  // 2. The dummy acts and the room resets.
  trainingTick(next, ctx, events);

  if (next.freeze > 0) {
    next.freeze -= 1;
    for (const f of next.fighters) stopTick(f);
  } else {
    // 3. Each fighter that is not in hit stop. First all buffs count, so a hit in a hold sees the same buff of its attacker
    // in each place of `state.fighters`.
    for (const f of next.fighters) if (f.hitStop === 0) buffTick(next, f, ctx, events);
    // Then the stun timers, a new move or a cancel, movement, then the move frame.
    // A follow jump reads its target as it is here. In the loop, a target in a lower place moved, and one in a higher place did not.
    const launched = next.fighters.filter(isInLaunch).map(copyFighter);
    for (const f of next.fighters) {
      if (f.hitStop > 0) {
        f.hitStop -= 1;
        stopTick(f);
        continue;
      }
      stunTick(next, f, ctx, events);
      moveSelect(next, f, launched, ctx, events);
      movementTick(next, f, ctx, events);
      moveTick(next, f, ctx, events);
      f.statusTicks += 1;
    }
    // 4. Projectiles and beams move and hit.
    objectsTick(next, ctx, events);
    // 5. Fighters on the ground do not overlap. Walls stop them.
    pushTick(next, ctx, events);
    // 6. Strikes and grabs of the moves of this tick.
    hitsTick(next, ctx, events);
  }
  next.tick += 1;
  return { state: next, events };
}

export function runStarted(state: GameState, scenario: string): GameEvent {
  return { time: state.tick, name: 'run_started', detail: { scenario, seed: state.seed } };
}

export function runFinished(state: GameState, summary: Record<string, unknown>): GameEvent {
  return { time: state.tick, name: 'run_finished', detail: summary };
}
