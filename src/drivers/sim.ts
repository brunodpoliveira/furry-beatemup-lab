// Runs a scenario headless: the driver sends commands, the core steps.
// Pure, except for the optional `now` timer that tools pass in to measure step time.

import {
  createGame, hashState, runFinished, runStarted, step,
  type GameConfig, type GameEvent, type GameState, type StepContext, type TimedCommand,
} from '../core/index.ts';
import type { Scenario } from './scenarios.ts';
import { withOpponent } from './signature.ts';

export interface SimResult {
  readonly scenario: string;
  readonly seed: number;
  readonly ticks: number;
  readonly finalState: GameState;
  readonly hash: string;
  readonly events: readonly GameEvent[];
  readonly inputs: readonly TimedCommand[];
  /** Step times in ms. Empty when no `now` was given. */
  readonly stepMs: readonly number[];
}

/** The two fighters of a run, as ids of fighters.json. A missing one is the default of `createGame`. */
export type FighterChoice = Pick<GameConfig, 'playerFighter' | 'dummyFighter'>;

export interface SimOptions extends FighterChoice {
  /** The checked content. Tools load it from content/ (drivers never read files). */
  readonly ctx: StepContext;
  readonly now?: () => number;
  /** Replay these commands instead of asking the driver. */
  readonly replay?: readonly TimedCommand[];
}

export function runScenario(scenario: Scenario, seed: number, options: SimOptions): SimResult {
  const { playerFighter, dummyFighter } = { ...scenario.fighters, ...options };
  const config: GameConfig = { seed, ...(playerFighter ? { playerFighter } : {}), ...(dummyFighter ? { dummyFighter } : {}) };
  let state = createGame(scenario.opponent ? withOpponent(config, options.ctx) : config, options.ctx);
  const events: GameEvent[] = [runStarted(state, scenario.name)];
  const inputs: TimedCommand[] = [];
  const stepMs: number[] = [];
  const byTick = new Map<number, TimedCommand[]>();
  for (const tc of options.replay ?? []) {
    const list = byTick.get(tc.tick) ?? [];
    list.push(tc);
    byTick.set(tc.tick, list);
  }

  const driver = scenario.makeDriver ? scenario.makeDriver(seed) : scenario.driver;
  for (let i = 0; i < scenario.ticks; i++) {
    const commands = options.replay
      ? (byTick.get(state.tick) ?? []).map((tc) => tc.command)
      : driver.commands(state, options.ctx, events);
    for (const command of commands) inputs.push({ tick: state.tick, command });
    const t0 = options.now?.();
    const result = step(state, commands, options.ctx);
    if (t0 !== undefined && options.now) stepMs.push(options.now() - t0);
    state = result.state;
    events.push(...result.events);
  }

  const hash = hashState(state);
  events.push(runFinished(state, { hash, ticks: state.tick }));
  return { scenario: scenario.name, seed, ticks: state.tick, finalState: state, hash, events, inputs, stepMs };
}
