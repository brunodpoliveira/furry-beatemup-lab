// The cabinet: the state machine of the arcade loop (docs/ARCADE.md, section 3).
// `stepCabinet` never changes the state that it gets. Each part of a state is a value that nothing writes again.
// A screen with a time of n ticks shows for n steps. The step number n puts the next screen in place.

import {
  ATTACK_BUTTONS, BUTTON_ORDER, createGame, DUMMY, PLAYER, step,
  type Command, type GameEvent, type GameState,
} from '../core/index.ts';
import {
  checkStored, firstRecord, INPUT_MODES, setupTicks, SPEEDS, type AttractPage, type Counts, type ServiceRow, type StoredRecord,
} from './data.ts';
import { effectiveContext, holdsTitle, isPaid, layoutOf } from './readout.ts';
import { moveCursor, rosterOf, selectCount } from './roster.ts';
import {
  EMPTY_SETTINGS, factorySettings, LAYOUT_INPUTS, layoutAfter, remapKeys, ROW_SETTINGS, withChoice,
  type ChoiceRow, type LayoutInput, type SettingsPart, type SettingsRecord,
} from './settings.ts';
import type {
  ArcadeContext, CabinetEvent, CabinetEventDetails, CabinetEventName, CabinetInput, CabinetState, CabinetStep, GameChoice, Screen, ScreenOf,
  TrailEntry,
} from './types.ts';

const ATTACK_MASK = ATTACK_BUTTONS.reduce((mask, button) => mask | (1 << BUTTON_ORDER.indexOf(button)), 0);

/** The work of one step. `next` starts as a copy of the state before. */
interface Tick {
  readonly input: CabinetInput;
  readonly press: Presses;
  /** Its data has the settings of the player. */
  readonly ctx: ArcadeContext;
  readonly next: { -readonly [K in keyof CabinetState]: CabinetState[K] };
  readonly events: CabinetEvent[];
  readonly coreEvents: GameEvent[];
}

/** The new presses of this tick. A stick direction counts as a button. */
interface Presses {
  readonly x: -1 | 0 | 1;
  readonly z: -1 | 0 | 1;
  readonly attack: boolean;
  readonly start: boolean;
  readonly coin: boolean;
  readonly service: boolean;
}

/**
 * A cabinet at its power-on. `record` is the raw stored record. No record or a broken one gives a new cabinet.
 * `settings` is a record that `checkSettings` gave.
 */
export function createCabinet(ctx: ArcadeContext, record: unknown = null, settings: SettingsRecord = EMPTY_SETTINGS): CabinetState {
  const stored = checkStored(record, ctx.data).value;
  return {
    version: 2,
    tick: 0,
    screen: { phase: 'logo', ticks: 0 },
    held: { x: 0, z: 0, buttons: 0, start: false, coin: false, service: false },
    record: stored ?? firstRecord(ctx.data),
    settings,
    hasStored: stored !== null,
    credits: 0,
    halves: 0,
    demos: 0,
    trail: ['logo'],
  };
}

/** Advances the cabinet one tick. It is the one way to change the cabinet. */
export function stepCabinet(state: CabinetState, input: CabinetInput, ctx: ArcadeContext): CabinetStep {
  const t: Tick = {
    input, press: pressesOf(state, input), ctx: effectiveContext(state, ctx), next: { ...state }, events: [], coreEvents: [],
  };
  if (t.press.coin && state.screen.phase !== 'service') insertCoin(t);
  screenStep(t, state.screen);
  const { settings } = t.next;
  for (const part of changedParts(state.settings, settings)) emit(t, 'settings_changed', { part, settings });
  if (t.next.record !== state.record) {
    t.next.hasStored = true;
    emit(t, 'data_changed', { data: t.next.record });
  }
  const { x, z, buttons, start, coin, service } = input;
  t.next.held = { x, z, buttons, start, coin, service };
  t.next.tick += 1;
  return { state: t.next, events: t.events, coreEvents: t.coreEvents };
}

const SETTINGS_PARTS = ['keys', 'play', 'game', 'look'] as const satisfies readonly SettingsPart[];

/** The parts of the settings that are not the same object as before. */
export function changedParts(before: SettingsRecord, now: SettingsRecord): SettingsPart[] {
  return SETTINGS_PARTS.filter((part) => before[part] !== now[part]);
}

function pressesOf({ held, screen }: CabinetState, input: CabinetInput): Presses {
  const stale = isStale(screen, input);
  return {
    x: stale || input.x === held.x ? 0 : input.x,
    z: stale || input.z === held.z ? 0 : input.z,
    attack: !stale && (input.buttons & ~held.buttons & ATTACK_MASK) !== 0,
    start: input.start && !held.start,
    coin: input.coin && !held.coin,
    service: input.service && !held.service,
  };
}

/** True: the layout changed, and the player still holds an input. START, COIN and SERVICE have fixed keys, so they do not count. */
function isStale(screen: Screen, { x, z, buttons }: CabinetInput): boolean {
  return screen.phase === 'service' && screen.stale && (x !== 0 || z !== 0 || buttons !== 0);
}

function screenStep(t: Tick, screen: Screen): void {
  switch (screen.phase) {
    case 'logo':
    case 'selftest':
    case 'notice': return powerOnStep(t, screen);
    case 'attract': return attractStep(t, screen);
    case 'select': return selectStep(t, screen);
    case 'setup': return setupStep(t, screen);
    case 'playing': return playingStep(t, screen);
    case 'gameover': return gameoverStep(t, screen);
    case 'initials': return initialsStep(t, screen);
    case 'service': return serviceStep(t, screen);
  }
}

// --- shared parts -----------------------------------------------------------------------------------------------

function emit<N extends CabinetEventName>(t: Tick, name: N, detail: CabinetEventDetails[N]): void {
  t.events.push({ time: t.next.tick, name, detail } as CabinetEvent);
}

function addToTrail(t: Tick, entry: TrailEntry): void {
  t.next.trail = [...t.next.trail, entry].slice(-t.ctx.data.trailMax);
}

/** Changes the phase. `showPage` puts the page of the attract mode in place. */
function enter(t: Tick, screen: Exclude<Screen, { phase: 'attract' }>): void {
  emit(t, 'phase_changed', { from: t.next.screen.phase, to: screen.phase });
  t.next.screen = screen;
  addToTrail(t, screen.phase);
}

function enterAttract(t: Tick, page: AttractPage): void {
  emit(t, 'phase_changed', { from: t.next.screen.phase, to: 'attract' });
  showPage(t, page);
}

function count(t: Tick, add: Partial<Counts>): void {
  const { record } = t.next;
  const counts = { ...record.counts };
  for (const key of Object.keys(add) as (keyof Counts)[]) counts[key] += add[key] ?? 0;
  t.next.record = { ...record, counts };
}

/** `index` plus `move`, round the ends of a list. */
function around(index: number, move: number, length: number): number {
  return (index + move + length) % length;
}

/** The entry of a list from the data. The schema gives at least one entry, and `around` and `%` keep the index inside. */
function at<T>(list: readonly T[], index: number): T {
  const item = list[index];
  if (item === undefined) throw new Error(`no entry ${index} in a list of ${list.length}`);
  return item;
}

/** The choice after this one, or the one before, round the ends of the list. */
function nextOf<T>(list: readonly T[], now: T, move: -1 | 1): T {
  return at(list, around(list.indexOf(now), move, list.length));
}

/** A fight with no setting of the player: the demo, and the model of the select screen. */
function newFight(playerFighter: string, dummyFighter: string, seed: number, ctx: ArcadeContext): GameState {
  return createGame({ seed, playerFighter, dummyFighter }, ctx.core);
}

/** The fight of the select screen. The screen shows no opponent, so the opponent of the settings does not count here. */
function modelFight(playerFighter: string, ctx: ArcadeContext): GameState {
  return newFight(playerFighter, ctx.data.demo.opponent, ctx.data.game.seed, ctx);
}

function stepFight(t: Tick, fight: GameState, commands: readonly Command[]): GameState {
  const result = step(fight, commands, t.ctx.core);
  t.coreEvents.push(...result.events);
  return result.state;
}

// --- coins ------------------------------------------------------------------------------------------------------

function insertCoin(t: Tick): void {
  const { next, ctx } = t;
  const { creditLimit, modes } = ctx.data.coins;
  count(t, { coinsIn: 1 });
  const price = modes.find((m) => m.id === next.record.coinMode)?.coinsPerCredit ?? 0;
  if (price > 0 && next.credits < creditLimit) {
    next.halves += 1;
    if (next.halves >= price) {
      next.halves = 0;
      next.credits += 1;
    }
  }
  emit(t, 'coin_in', { coins: next.record.counts.coinsIn, credits: next.credits, halves: next.halves });
}

/** Takes the price of one game. False: the cabinet has no credit for it. */
function payGame(t: Tick): boolean {
  if (!isPaid(t.next, t.ctx.data)) return true;
  if (t.next.credits === 0) return false;
  t.next.credits -= 1;
  count(t, { creditsUsed: 1 });
  emit(t, 'credit_used', { credits: t.next.credits });
  return true;
}

// --- power-on and attract mode ----------------------------------------------------------------------------------

/** The power-on after the service menu. The credits go, and the stored data stays. */
function powerOn(t: Tick): void {
  t.next.credits = 0;
  t.next.halves = 0;
  t.next.demos = 0;
  enter(t, { phase: 'logo', ticks: 0 });
}

function powerOnStep(t: Tick, screen: ScreenOf<'logo' | 'selftest' | 'notice'>): void {
  if (t.press.start) return enterAttract(t, 'title');
  const { logoTicks, selftestTicks, noticeTicks } = t.ctx.data.powerOn;
  const ticks = screen.ticks + 1;
  switch (screen.phase) {
    case 'logo':
      if (ticks >= logoTicks) return enter(t, { phase: 'selftest', ticks: 0, rows: [] });
      break;
    case 'selftest':
      t.next.screen = { ...screen, ticks, rows: selftestRows(t, screen.rows, ticks) };
      if (ticks >= selftestTicks) enter(t, { phase: 'notice', ticks: 0 });
      return;
    case 'notice':
      if (ticks >= noticeTicks) return enterAttract(t, 'title');
      break;
  }
  t.next.screen = { ...screen, ticks };
}

/** Adds the result of the row that ends on this tick. */
function selftestRows(t: Tick, done: readonly string[], ticks: number): readonly string[] {
  const { rows, ok, new: isNew } = t.ctx.data.words.selftest;
  const row = rows[done.length];
  if (!row || ticks < (done.length + 1) * t.ctx.data.powerOn.selftestRowTicks) return done;
  const text = row.id === 'backup-data' && !t.next.hasStored ? isNew : ok;
  emit(t, 'selftest_row', { row: row.id, text });
  return [...done, text];
}

function showPage(t: Tick, page: AttractPage): void {
  const { next, ctx } = t;
  emit(t, 'page_changed', { page });
  addToTrail(t, page);
  let fight: GameState | null = null;
  if (page === 'demo') {
    const { fighters, opponent } = ctx.data.demo;
    const { id: fighterId, seeds } = at(fighters, next.demos % fighters.length);
    const seed = at(seeds, Math.floor(next.demos / fighters.length) % seeds.length);
    fight = newFight(fighterId, opponent, seed, ctx);
    next.demos += 1;
    emit(t, 'demo_started', { fighterId, seed });
  }
  next.screen = { phase: 'attract', ticks: 0, page, fight };
}

function attractStep(t: Tick, screen: ScreenOf<'attract'>): void {
  const { press, ctx, next } = t;
  if (press.service) {
    return enter(t, { phase: 'service', ticks: 0, cursor: 0, open: null, row: 0, clear: 'idle', sound: null, remap: 'idle', stale: false });
  }
  if (press.start && payGame(t)) {
    const first = modelFight(at(rosterOf(ctx), 0), ctx);
    return enter(t, { phase: 'select', ticks: 0, cursor: 0, fight: first });
  }
  const hold = holdsTitle(next, ctx.data);
  if (hold && press.coin && screen.page !== 'title') return showPage(t, 'title');

  const ticks = screen.ticks + 1;
  next.screen = { ...screen, ticks, fight: screen.fight && stepFight(t, screen.fight, t.input.demo) };
  if (hold && screen.page === 'title') return;
  const { pages } = ctx.data.attract;
  const index = pages.findIndex((p) => p.page === screen.page);
  if (ticks >= at(pages, index).ticks) showPage(t, hold ? 'title' : at(pages, around(index, 1, pages.length)).page);
}

// --- select and game --------------------------------------------------------------------------------------------

function selectStep(t: Tick, screen: ScreenOf<'select'>): void {
  const { press, ctx } = t;
  const { grid, countTicks } = ctx.data.select;
  const roster = rosterOf(ctx);
  const ticks = screen.ticks + 1;
  const cursor = moveCursor(screen.cursor, press, roster.length, grid);
  let { fight } = screen;
  if (cursor !== screen.cursor) {
    fight = modelFight(at(roster, cursor), ctx);
    emit(t, 'cursor_moved', { where: 'select', index: cursor });
  } else {
    fight = stepFight(t, fight, []);
  }
  t.next.screen = { ...screen, ticks, cursor, fight };
  if (press.attack || press.start || ticks >= selectCount(ctx) * countTicks) takeFighter(t, at(roster, cursor), fight);
}

/** The setup step comes next. When the settings turn it off, the game starts with the two values of the settings. */
function takeFighter(t: Tick, fighterId: string, fight: GameState): void {
  const { inputMode, speed, setup } = t.ctx.data.play;
  emit(t, 'fighter_taken', { fighterId });
  if (setup) enter(t, { phase: 'setup', ticks: 0, fighterId, row: 0, inputMode, speed, fight });
  else startGame(t, fighterId, { inputMode, speed });
}

/** The rows MODE and SPEED. When the stick goes two ways on one tick, only left or right counts, as on the select screen. */
function setupStep(t: Tick, screen: ScreenOf<'setup'>): void {
  const { press, ctx: { data } } = t;
  const { rows } = data.words.setup;
  const ticks = screen.ticks + 1;
  let { row, inputMode, speed } = screen;
  if (press.x !== 0) {
    const { id } = at(rows, row);
    if (id === 'mode') inputMode = nextOf(INPUT_MODES, inputMode, press.x);
    else speed = nextOf(SPEEDS, speed, press.x);
    emit(t, 'setup_changed', { row: id, value: id === 'mode' ? inputMode : speed });
  } else if (press.z !== 0) {
    row = around(row, press.z, rows.length);
    emit(t, 'cursor_moved', { where: 'setup', index: row });
  }
  t.next.screen = { ...screen, ticks, row, inputMode, speed, fight: stepFight(t, screen.fight, []) };
  if (press.attack || press.start || ticks >= setupTicks(data)) startGame(t, screen.fighterId, { inputMode, speed });
}

function startGame(t: Tick, fighterId: string, { inputMode, speed }: GameChoice): void {
  const { core, data: { game } } = t.ctx;
  const fight = createGame({
    seed: game.seed, playerFighter: fighterId, dummyFighter: game.opponent,
    playerInputMode: inputMode, playerMeter: game.meterBars * core.content.rules.meter.barPoints,
  }, core);
  enter(t, {
    phase: 'playing', ticks: 0, fighterId, score: 0, fight, inputMode, speed, timeUp: false, list: false, listLeft: game.listTicks,
    staleButtons: t.input.buttons & ATTACK_MASK,
  });
  count(t, { gamesStarted: 1 });
  emit(t, 'game_started', { fighterId, inputMode, speed });
}

function playingStep(t: Tick, screen: ScreenOf<'playing'>): void {
  const { game } = t.ctx.data;
  const ticks = screen.ticks + 1;
  if (screen.timeUp) {
    if (ticks >= game.ticks + game.timeUpTicks) return finishGame(t, screen);
    t.next.screen = { ...screen, ticks };
    return;
  }
  if (screen.list || (t.press.start && screen.listLeft > 0)) return listStep(t, screen);
  const staleButtons = screen.staleButtons & t.input.buttons;
  const modes = screen.ticks === 0 ? modeCommands(screen.fight, game) : [];
  const fight = stepFight(t, screen.fight, [...modes, ...playerCommands(t.input, staleButtons, screen.fight)]);
  const score = screen.score + t.coreEvents.reduce((sum, e) => sum + hitPoints(e, t.ctx), 0);
  const timeUp = ticks >= game.ticks;
  t.next.screen = { ...screen, ticks, fight, score, staleButtons, timeUp };
  if (timeUp) emit(t, 'time_up', { score });
}

/**
 * A tick of the page MOVE LIST, with the one that opens it and the one that closes it. The fight and the clock of the game stand.
 * Each such tick uses one tick of the budget, so a game has a longest time.
 */
function listStep(t: Tick, screen: ScreenOf<'playing'>): void {
  const { press, input } = t;
  const listLeft = screen.listLeft - 1;
  const list = listLeft > 0 && !(screen.list && (press.start || press.attack));
  // When the game goes on, it does not read a button that is down now until its release.
  t.next.screen = { ...screen, list, listLeft, staleButtons: input.buttons };
  if (list !== screen.list) emit(t, 'list_changed', { open: list, left: listLeft });
}

/** The commands of the first tick. The game config has no dummy mode and no meter mode. */
function modeCommands({ training }: GameState, { opponentMode, meterMode }: ArcadeContext['data']['game']): Command[] {
  const commands: Command[] = [];
  if (opponentMode !== training.dummyMode) commands.push({ kind: 'set-dummy-mode', mode: opponentMode });
  if (meterMode !== training.meterMode) commands.push({ kind: 'set-meter-mode', mode: meterMode });
  return commands;
}

/** The core `input` command of the player, when the held input is not the one that the core knows. */
function playerCommands(input: CabinetInput, staleButtons: number, fight: GameState): Command[] {
  const known = fight.fighters[PLAYER]?.input.held;
  const buttons = input.buttons & ~staleButtons;
  if (known?.x === input.x && known.z === input.z && known.buttons === buttons) return [];
  return [{ kind: 'input', fighter: PLAYER, x: input.x, z: input.z, buttons }];
}

/** The points of one core event: 0, except for a hit of the player on the opponent. */
export function hitPoints({ name, detail }: GameEvent, ctx: ArcadeContext): number {
  if (name !== 'hit' || detail.attacker !== PLAYER || detail.target !== DUMMY) return 0;
  const { comboBase, comboMax } = ctx.data.score;
  return Number(detail.damage) * (comboBase + Math.min(Number(detail.comboHits), comboMax));
}

/** The place of a score in the table, from 1, or 0 when it is not in the table. An equal score goes under the old one. */
export function rankOf(score: number, table: StoredRecord['table']): number {
  return table.findIndex((row) => score > row.score) + 1;
}

function finishGame(t: Tick, { fighterId, score }: ScreenOf<'playing'>): void {
  const { counts, table } = t.next.record;
  const rank = rankOf(score, table);
  count(t, { gamesFinished: 1, playTicks: t.ctx.data.game.ticks, bestScore: Math.max(score - counts.bestScore, 0) });
  emit(t, 'game_finished', { score, rank });
  enter(t, { phase: 'gameover', ticks: 0, fighterId, score, rank });
}

// --- game over and name entry -----------------------------------------------------------------------------------

function gameoverStep(t: Tick, screen: ScreenOf<'gameover'>): void {
  const ticks = screen.ticks + 1;
  if (!t.press.start && ticks < t.ctx.data.game.gameoverTicks) {
    t.next.screen = { ...screen, ticks };
    return;
  }
  const { fighterId, score, rank } = screen;
  if (rank > 0) enter(t, { phase: 'initials', ticks: 0, fighterId, score, rank, name: '', letter: 0 });
  else enterAttract(t, 'title');
}

function initialsStep(t: Tick, screen: ScreenOf<'initials'>): void {
  const { press } = t;
  const { letters, length, ticks: limit } = t.ctx.data.initials;
  const ticks = screen.ticks + 1;
  let { name, letter } = screen;
  if (press.z !== 0) {
    // Stick up (z = -1) gives the next letter.
    letter = around(letter, -press.z, letters.length);
    emit(t, 'cursor_moved', { where: 'initials', index: letter });
  } else if (press.x < 0 && name.length > 0) {
    letter = letters.indexOf(name.slice(-1));
    name = name.slice(0, -1);
    emit(t, 'cursor_moved', { where: 'initials', index: letter });
  }
  const take = (): void => {
    emit(t, 'initial_taken', { index: name.length, letter: letters.charAt(letter) });
    name += letters.charAt(letter);
  };
  if (press.attack) take();
  if (ticks >= limit) while (name.length < length) take();
  t.next.screen = { ...screen, ticks, name, letter };
  if (name.length >= length) enterName(t, name, screen);
}

function enterName(t: Tick, name: string, { rank, score, fighterId }: ScreenOf<'initials'>): void {
  const { record } = t.next;
  const table = record.table.toSpliced(rank - 1, 0, { name, score, fighterId }).slice(0, record.table.length);
  t.next.record = { ...record, table };
  emit(t, 'table_changed', { rank, name, score });
  enterAttract(t, 'scores');
}

// --- service menu -----------------------------------------------------------------------------------------------

function serviceStep(t: Tick, before: ScreenOf<'service'>): void {
  const { press } = t;
  let screen: ScreenOf<'service'> = { ...before, ticks: before.ticks + 1, stale: isStale(before, t.input) };
  if (screen.remap !== 'idle') return waitStep(t, screen);
  if (press.service) {
    if (!screen.open) return powerOn(t);
    emit(t, 'service_row', { row: screen.open, value: 'closed' });
    screen = { ...screen, open: null, clear: 'idle' };
  } else if (screen.open === 'game-settings') {
    return settingsStep(t, screen);
  } else if (screen.open === 'controls') {
    return controlsStep(t, screen);
  } else if (!screen.open) {
    const { rows } = t.ctx.data.words.service;
    if (press.z !== 0) {
      screen = { ...screen, cursor: around(screen.cursor, press.z, rows.length), clear: 'idle' };
      emit(t, 'cursor_moved', { where: 'service', index: screen.cursor });
    }
    if (press.attack) return takeRow(t, screen, at(rows, screen.cursor).id);
  }
  t.next.screen = screen;
}

function takeRow(t: Tick, screen: ScreenOf<'service'>, row: ServiceRow): void {
  const { next, ctx } = t;
  next.screen = screen;
  switch (row) {
    case 'coin-mode': {
      const { modes } = ctx.data.coins;
      const index = modes.findIndex((m) => m.id === next.record.coinMode);
      const coinMode = at(modes, around(index, 1, modes.length)).id;
      next.record = { ...next.record, coinMode };
      emit(t, 'service_row', { row, value: coinMode });
      return;
    }
    case 'game-settings':
    case 'controls':
    case 'bookkeeping':
    case 'input-test':
    case 'screen-test':
      next.screen = { ...screen, open: row, row: 0 };
      emit(t, 'service_row', { row, value: 'open' });
      return;
    case 'sound-test': {
      const { sounds } = ctx;
      const index = screen.sound === null ? 0 : around(sounds.indexOf(screen.sound), 1, sounds.length);
      const sound = at(sounds, index);
      next.screen = { ...screen, sound };
      emit(t, 'service_row', { row, value: sound });
      emit(t, 'sound_test', { name: sound });
      return;
    }
    case 'clear-data': {
      const clear = screen.clear === 'confirm' ? 'cleared' : 'confirm';
      if (clear === 'cleared') next.record = { ...firstRecord(ctx.data), coinMode: next.record.coinMode };
      next.screen = { ...screen, clear };
      emit(t, 'service_row', { row, value: clear });
      return;
    }
    case 'exit':
      emit(t, 'service_row', { row, value: 'power-on' });
      return powerOn(t);
  }
}

/** The page GAME SETTINGS. When the stick goes two ways on one tick, only left or right counts, as on the select screen. */
function settingsStep(t: Tick, before: ScreenOf<'service'>): void {
  const { press } = t;
  const { rows } = t.ctx.data.words.service.settings;
  let screen = before;
  if (press.z !== 0 && press.x === 0) {
    screen = { ...screen, row: around(screen.row, press.z, rows.length), clear: 'idle' };
    emit(t, 'cursor_moved', { where: 'settings', index: screen.row });
  }
  t.next.screen = screen;
  const row = at(rows, screen.row).id;
  if (row === 'factory-settings') {
    if (press.attack) takeFactory(t, screen);
  } else if (press.x !== 0 || press.attack) {
    changeSetting(t, row, press.x || 1);
  }
}

/** Gives the setting its next choice, or the one before. A setting that a URL option gave does not change. */
function changeSetting(t: Tick, row: ChoiceRow, move: -1 | 1): void {
  const { next, ctx: { data, core, locked } } = t;
  const { key, now, choices } = ROW_SETTINGS[row];
  if (locked.includes(key)) return;
  const list = choices(data, core.content.fighters.map((f) => f.id));
  const choice = nextOf(list, now(data), move);
  next.settings = withChoice(next.settings, row, choice);
  emit(t, 'service_row', { row, value: String(choice) });
}

/** The second press takes away each choice for the game and for the look. */
function takeFactory(t: Tick, screen: ScreenOf<'service'>): void {
  const clear = screen.clear === 'confirm' ? 'cleared' : 'confirm';
  if (clear === 'cleared') t.next.settings = factorySettings(t.next.settings);
  t.next.screen = { ...screen, clear };
  emit(t, 'service_row', { row: 'factory-settings', value: clear });
}

/** The page CONTROLS while it waits for no key. An attack button on an input starts the wait. */
function controlsStep(t: Tick, before: ScreenOf<'service'>): void {
  const { press, next, ctx } = t;
  let screen = before;
  if (press.z !== 0 && press.x === 0) {
    screen = { ...screen, row: around(screen.row, press.z, LAYOUT_INPUTS.length + 1) };
    emit(t, 'cursor_moved', { where: 'controls', index: screen.row });
  }
  next.screen = screen;
  if (screen.row > 0) {
    if (!press.attack) return;
    next.screen = { ...screen, remap: 'wait' };
    emit(t, 'service_row', { row: inputOf(screen), value: 'wait' });
  } else if (press.x !== 0 || press.attack) {
    const { keys } = next.settings;
    const layout = layoutAfter(keys.layout ?? ctx.keys.defaultLayout, keys, press.x || 1);
    next.settings = { ...next.settings, keys: { ...keys, layout } };
    next.screen = { ...screen, stale: true };
    emit(t, 'service_row', { row: 'layout', value: layout });
  }
}

function inputOf({ row }: ScreenOf<'service'>): LayoutInput {
  return at(LAYOUT_INPUTS, row - 1);
}

/**
 * The page CONTROLS while it waits for a key. It reads only SERVICE and the raw key, and no press of the stick or of a button.
 * A raw key cannot be a false press, so it also counts while the player still holds the key before it.
 */
function waitStep(t: Tick, screen: ScreenOf<'service'>): void {
  const { next, ctx, input: { key } } = t;
  const input = inputOf(screen);
  next.screen = screen;
  if (t.press.service) {
    next.screen = { ...screen, remap: 'idle' };
    emit(t, 'service_row', { row: input, value: 'stopped' });
    return;
  }
  if (key === null) return;
  const { settings } = next;
  const keys = remapKeys(settings.keys, layoutOf(next, ctx), input, key, ctx.keys.reserved);
  if (!keys) {
    next.screen = { ...screen, remap: 'refused' };
    emit(t, 'service_row', { row: input, value: 'refused' });
    return;
  }
  emit(t, 'service_row', { row: input, value: key });
  const changed = keys !== settings.keys;
  if (changed) next.settings = { ...settings, keys };
  const last = screen.row === LAYOUT_INPUTS.length;
  const row = last ? screen.row : screen.row + 1;
  next.screen = { ...screen, row, remap: last ? 'idle' : 'wait', stale: screen.stale || changed };
  if (!last) emit(t, 'cursor_moved', { where: 'controls', index: row });
}
