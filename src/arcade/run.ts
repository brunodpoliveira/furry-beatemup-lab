// One headless run of the whole arcade loop, and its replay (docs/ARCADE.md, section 18). Pure: a tool writes the files.

import { hashState } from '../core/index.ts';
import { createCabinet, stepCabinet } from './cabinet.ts';
import { firstRecord, setupTicks, type CoinMode } from './data.ts';
import { makeDemoPilot } from './pilot.ts';
import { makeCabinetPlayer } from './player.ts';
import { effectiveContext } from './readout.ts';
import { selectCount } from './roster.ts';
import { EMPTY_SETTINGS, type SettingsRecord } from './settings.ts';
import type { ArcadeContext, CabinetEvent, CabinetInput, CabinetState, HeldInput, TrailEntry } from './types.ts';

export const DEFAULT_GAMES = 2;

export interface ArcadeRunOptions {
  readonly seed: number;
  /** The coin mode of the cabinet at its power-on. Default: the one of the data. */
  readonly coinMode?: CoinMode;
  /** The settings of the cabinet at its power-on. Default: the empty record. */
  readonly settings?: SettingsRecord;
  /** The fighter of each game. Default: the seed picks one for each game. */
  readonly fighterId?: string;
  /** The run ends in the attract mode after this number of games. */
  readonly games?: number;
  /** A run that is not at its end by this tick stops. Default: `tickLimit`. */
  readonly maxTicks?: number;
}

/** The input of the cabinet from one tick on. The held part stays until the next record. The demo commands and the key count on this tick only. */
export interface InputRecord extends CabinetInput {
  readonly tick: number;
}

export interface ArcadeRun {
  readonly seed: number;
  readonly coinMode: CoinMode;
  /** The settings at the power-on. */
  readonly settings: SettingsRecord;
  /** The number of games that the caller wants. */
  readonly games: number;
  /** The letters of the bot player. */
  readonly name: string;
  readonly ticks: number;
  /** False: the tick limit stopped the run. */
  readonly finished: boolean;
  readonly state: CabinetState;
  readonly hash: string;
  /** Each phase and each attract page of the run. The trail of the cabinet keeps only the newest ones. */
  readonly trail: readonly TrailEntry[];
  readonly events: readonly CabinetEvent[];
  readonly inputs: readonly InputRecord[];
  /** The lowest and the highest number of credits of all ticks. */
  readonly credits: { readonly min: number; readonly max: number };
}

/** The longest time of a good run: the full power-on, and for each game the attract loop and each phase to its limit. The data of `ctx` has the settings. */
export function tickLimit(ctx: ArcadeContext, games: number): number {
  const { powerOn, attract, select, play, game, initials } = ctx.data;
  const loop = attract.pages.reduce((sum, page) => sum + page.ticks, 0);
  const setup = play.setup ? setupTicks(ctx.data) : 0;
  const oneGame = loop + selectCount(ctx) * select.countTicks + setup + game.ticks + game.listTicks + game.timeUpTicks + game.gameoverTicks
    + initials.ticks;
  return powerOn.logoTicks + powerOn.selftestTicks + powerOn.noticeTicks + games * oneGame;
}

/** The place that an event gives in the trail, or null. */
export function trailEntryOf(event: CabinetEvent): TrailEntry | null {
  if (event.name === 'page_changed') return event.detail.page;
  return event.name === 'phase_changed' && event.detail.to !== 'attract' ? event.detail.to : null;
}

/** A run starts at a power-on. The default coin mode gives a new cabinet with no stored record. */
function powerOn(coinMode: CoinMode, settings: SettingsRecord, ctx: ArcadeContext): CabinetState {
  return createCabinet(ctx, coinMode === ctx.data.coins.defaultMode ? null : { ...firstRecord(ctx.data), coinMode }, settings);
}

export function runArcade(options: ArcadeRunOptions, ctx: ArcadeContext): ArcadeRun {
  const { seed, fighterId, coinMode = ctx.data.coins.defaultMode, settings = EMPTY_SETTINGS, games = DEFAULT_GAMES } = options;
  const { maxTicks = tickLimit(effectiveContext({ settings }, ctx), games) } = options;
  const player = makeCabinetPlayer(seed, ctx, fighterId);
  const pilot = makeDemoPilot(ctx.core);
  let state = powerOn(coinMode, settings, ctx);
  const events: CabinetEvent[] = [];
  const inputs: InputRecord[] = [];
  const credits = { min: state.credits, max: state.credits };
  let gamesDone = 0;
  let finished = false;
  while (!finished && state.tick < maxTicks) {
    const input: CabinetInput = { ...player.next(state), demo: pilot.commands(state), key: null };
    if (input.demo.length > 0 || !sameHeld(input, state.held)) inputs.push({ tick: state.tick, ...input });
    const result = stepCabinet(state, input, ctx);
    pilot.note(result.events);
    state = result.state;
    events.push(...result.events);
    credits.min = Math.min(credits.min, state.credits);
    credits.max = Math.max(credits.max, state.credits);
    gamesDone += result.events.filter((e) => e.name === 'game_finished').length;
    finished = gamesDone >= games && state.screen.phase === 'attract';
  }
  const trail: TrailEntry[] = ['logo', ...events.map(trailEntryOf).filter((entry) => entry !== null)];
  return { seed, coinMode, settings, games, name: player.name, ticks: state.tick, finished, state, hash: hashState(state), trail, events, inputs, credits };
}

function sameHeld(a: HeldInput, b: HeldInput): boolean {
  return a.x === b.x && a.z === b.z && a.buttons === b.buttons && a.start === b.start && a.coin === b.coin && a.service === b.service;
}

/** What a replay reads. `fb arcade` has no option for the settings, so its files have none. Those runs had the empty record. */
export type StoredRun = Pick<ArcadeRun, 'coinMode' | 'ticks' | 'inputs'> & Partial<Pick<ArcadeRun, 'settings'>>;

/** Plays the stored inputs on a new cabinet, with no bot and no pilot. Returns the hash of the final state. */
export function replayArcade({ coinMode, settings = EMPTY_SETTINGS, ticks, inputs }: StoredRun, ctx: ArcadeContext): string {
  let state = powerOn(coinMode, settings, ctx);
  let next = 0;
  while (state.tick < ticks) {
    const record = inputs[next];
    let input: CabinetInput = { ...state.held, demo: [], key: null };
    if (record?.tick === state.tick) {
      const { tick: _tick, ...now } = record;
      input = now;
      next += 1;
    }
    state = stepCabinet(state, input, ctx).state;
  }
  return hashState(state);
}
