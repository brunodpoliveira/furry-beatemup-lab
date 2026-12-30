// The cabinet: the whole arcade loop with no screen (docs/ARCADE.md).
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  changedParts, checkArcade, coinLine, coinLineShows, countLeft, createCabinet, EMPTY_SETTINGS, hitPoints, rankOf, secondsLeft, stepCabinet,
  type ArcadeContext, type ArcadeData, type CabinetEvent, type CabinetEventDetails, type CabinetEventName, type CabinetInput, type CabinetState,
  type CoinMode, type Phase, type ScreenOf, type SettingsRecord, type StoredRecord,
} from '../src/arcade/index.ts';
import { DUMMY, makeContext, PLAYER, stableStringify, type GameEvent } from '../src/core/index.ts';
import { makeArcadeContext } from '../src/shell/arcade/cabinet-sounds.ts';
import { buttonBit } from '../src/shell/input.ts';
import { loadContext } from './helpers/context.ts';

/** The real content with four fighters on the select screen. A new fighter of the content changes no test here. */
const { content } = loadContext();
const core = makeContext({ ...content, fighters: content.fighters.filter((f) => ['fox', 'dummy', 'quad', 'slime', 'tentacle'].includes(f.id)) });
const checked = checkArcade(JSON.parse(readFileSync('content/arcade.json', 'utf8')), core.content);
if (!checked.value) throw new Error(checked.problems.join('\n'));
const data: ArcadeData = checked.value;
const ctx = makeArcadeContext(data, core);

/** The real data with a short game, for tests that do not measure the game. */
const shortGame = (ticks = 5): ArcadeContext => ({ ...ctx, data: { ...data, game: { ...data.game, ticks, timeUpTicks: 2 } } });

const LP = buttonBit('lp');
const NOTHING: CabinetInput = { x: 0, z: 0, buttons: 0, start: false, coin: false, service: false, demo: [], key: null };
type Input = Partial<CabinetInput>;
const START: Input = { start: true };
const COIN: Input = { coin: true };
const SERVICE: Input = { service: true };
const TAKE: Input = { buttons: LP };
const UP: Input = { z: -1 };
const DOWN: Input = { z: 1 };
const LEFT: Input = { x: -1 };
const RIGHT: Input = { x: 1 };

class Player {
  state: CabinetState;
  readonly events: CabinetEvent[] = [];
  readonly coreEvents: GameEvent[] = [];
  readonly on: ArcadeContext;

  constructor(on: ArcadeContext = ctx, record?: unknown, settings?: SettingsRecord) {
    this.on = on;
    this.state = createCabinet(on, record, settings);
  }

  /** Holds the input for this number of ticks. */
  hold(input: Input = {}, ticks = 1): this {
    for (let i = 0; i < ticks; i++) {
      const result = stepCabinet(this.state, { ...NOTHING, ...input }, this.on);
      this.state = result.state;
      this.events.push(...result.events);
      this.coreEvents.push(...result.coreEvents);
    }
    return this;
  }

  wait(ticks: number): this {
    return this.hold({}, ticks);
  }

  /** One tick with each input down, and one tick with nothing. */
  press(...inputs: Input[]): this {
    for (const input of inputs) this.hold(input).wait(1);
    return this;
  }

  named<N extends CabinetEventName>(name: N): CabinetEventDetails[N][] {
    return this.events.filter((e) => e.name === name).map((e) => e.detail as CabinetEventDetails[N]);
  }

  screen<P extends Phase>(phase: P): ScreenOf<P> {
    expect(this.state.screen.phase).toBe(phase);
    return this.state.screen as ScreenOf<P>;
  }

  get page(): string {
    return this.screen('attract').page;
  }

  get trail(): string {
    return this.state.trail.join(' ');
  }
}

const recordWith = (change: Partial<StoredRecord>): StoredRecord => ({ ...createCabinet(ctx).record, ...change });
const inMode = (coinMode: CoinMode, on = ctx): Player => new Player(on, recordWith({ coinMode })).press(START);
/** On the title page, after the power-on. */
const atTitle = (on = ctx, record?: unknown): Player => new Player(on, record).press(START);
const atSelect = (on = ctx): Player => atTitle(on).press(START);
const atService = (record?: unknown): Player => atTitle(ctx, record).press(SERVICE);
/** On the name entry. The test puts the score in the state. `the whole loop` below gets there with real hits. */
function atInitials(score = 25_000, record?: unknown): Player {
  const p = new Player(shortGame(), record).press(START, START, START, START);
  p.state = { ...p.state, screen: { ...p.screen('playing'), score } };
  while (p.state.screen.phase === 'playing') p.wait(1);
  return p.press(START);
}

function deepFreeze<T>(value: T): T {
  if (typeof value === 'object' && value !== null && !Object.isFrozen(value)) {
    Object.freeze(value);
    Object.values(value).forEach(deepFreeze);
  }
  return value;
}

describe('the power-on and the attract mode', () => {
  it('shows each screen in order with no input, then the title page again', () => {
    const p = new Player().wait(150 + 300 + 180 + 480 + 1200 + 480 + 480);
    expect(p.trail).toBe('logo selftest notice title demo scores howto title');
  });

  it('gives each phase and each page its ticks of the data', () => {
    const p = new Player().wait(150 + 300 + 180 + 480 + 1200 + 480 + 480);
    const starts = p.events.filter((e) => (e.name === 'phase_changed' && e.detail.to !== 'attract') || e.name === 'page_changed').map((e) => e.time + 1);
    expect(starts.map((time, i) => time - (starts[i - 1] ?? 0))).toEqual([150, 300, 180, 480, 1200, 480, 480]);
    expect(data.attract.pages.map((page) => page.ticks)).toEqual([480, 1200, 480, 480]);
  });

  it('shows the six rows of the self test one at a time, with NEW for a cabinet with no data', () => {
    const p = new Player().wait(150 + 44);
    expect(p.screen('selftest').rows).toEqual([]);
    expect(p.wait(1).screen('selftest').rows).toEqual(['OK']);
    expect(p.wait(45 * 5).screen('selftest').rows).toEqual(['OK', 'OK', 'OK', 'OK', 'OK', 'NEW']);
    expect(p.named('selftest_row').map((d) => `${d.row} ${d.text}`)).toEqual(['rom OK', 'ram OK', 'video OK', 'sound OK', 'input OK', 'backup-data NEW']);
  });

  it('says OK for BACKUP DATA with a stored record', () => {
    const p = new Player(ctx, recordWith({})).wait(450);
    expect(p.named('selftest_row').at(-1)).toEqual({ row: 'backup-data', text: 'OK' });
  });

  it.each([['logo', 10], ['selftest', 200], ['notice', 500]] as const)('START skips the power-on from %s', (phase, ticks) => {
    const p = new Player().wait(ticks);
    p.screen(phase);
    p.hold(START);
    expect(p.page).toBe('title');
    expect(p.named('phase_changed').at(-1)).toEqual({ from: phase, to: 'attract' });
  });

  it('does not start a game with the START that skips the power-on', () => {
    expect(new Player().hold(START, 100).page).toBe('title');
  });

  it('shows one notice for each power-on, also after the service menu', () => {
    const p = new Player().wait(630 + 2 * 2640);
    expect(p.state.trail.filter((x) => x === 'notice')).toHaveLength(1);
    p.press(SERVICE, SERVICE).wait(630);
    expect(p.page).toBe('title');
    expect(p.state.trail.filter((x) => x === 'notice')).toHaveLength(2);
    expect(p.trail).toMatch(/title service logo selftest notice title$/);
  });

  it('keeps 64 entries of the trail, the newest last', () => {
    const p = atTitle();
    for (let i = 0; i < 40; i++) p.press(SERVICE, SERVICE, START);
    expect(p.state.trail).toHaveLength(64);
    expect(p.state.trail.slice(-3)).toEqual(['service', 'logo', 'title']);
  });

  it('goes round the demo fighters, and each round uses the next seed of each one', () => {
    const fighters = [{ id: 'fox', seeds: [1, 2] }, { id: 'quad', seeds: [3] }, { id: 'slime', seeds: [4, 5, 6] }];
    const pages = data.attract.pages.map((p) => ({ ...p, ticks: 2 }));
    const p = atTitle({ ...ctx, data: { ...data, demo: { ...data.demo, fighters }, attract: { ...data.attract, pages } } }).wait(8 * 8);
    expect(p.named('demo_started').map((d) => `${d.fighterId} ${d.seed}`)).toEqual(['fox 1', 'quad 3', 'slime 4', 'fox 2', 'quad 3', 'slime 5', 'fox 1', 'quad 3']);
  });
});

describe('the coins', () => {
  it('starts a game with no coin in free play, and uses no credit', () => {
    const p = atSelect();
    p.screen('select');
    expect(p.named('credit_used')).toEqual([]);
    expect(p.state.record.counts.creditsUsed).toBe(0);
  });

  it('only counts a coin in free play', () => {
    const p = atTitle().press(COIN);
    expect(p.named('coin_in')).toEqual([{ coins: 1, credits: 0, halves: 0 }]);
    expect(p.state.record.counts.coinsIn).toBe(1);
  });

  it.each(['one', 'two'] as const)('START does nothing with no credit in the mode %s', (mode) => {
    const p = inMode(mode).press(START, START);
    expect(p.page).toBe('title');
    expect(p.trail).toBe('logo title');
  });

  it('gives a credit for each coin in the mode one, and a game costs one credit', () => {
    const p = inMode('one').press(COIN, COIN);
    expect(p.state.credits).toBe(2);
    p.press(START).screen('select');
    expect(p.state.credits).toBe(1);
    expect(p.named('credit_used')).toEqual([{ credits: 1 }]);
    expect(p.state.record.counts.creditsUsed).toBe(1);
  });

  it('gives a half for the first coin in the mode two', () => {
    const p = inMode('two').press(COIN);
    expect([p.state.credits, p.state.halves]).toEqual([0, 1]);
    p.press(START);
    expect(p.page).toBe('title');
    p.press(COIN);
    expect([p.state.credits, p.state.halves]).toEqual([1, 0]);
    p.press(START).screen('select');
  });

  it('holds 9 credits at most, and counts each coin', () => {
    const p = inMode('one');
    for (let i = 0; i < 12; i++) p.press(COIN);
    expect(p.state.credits).toBe(9);
    expect(p.state.record.counts.coinsIn).toBe(12);
    const two = inMode('two');
    for (let i = 0; i < 21; i++) two.press(COIN);
    expect([two.state.credits, two.state.halves]).toEqual([9, 0]);
  });

  it('counts a held coin button one time', () => {
    expect(inMode('one').hold(COIN, 50).state.credits).toBe(1);
  });

  it('stays on the title page with a credit', () => {
    const p = inMode('one').press(COIN).wait(5000);
    expect(p.trail).toBe('logo title');
  });

  it('goes to the title page from another page when a coin gives a credit', () => {
    const p = inMode('one').wait(480 + 1200 + 10);
    expect(p.page).toBe('scores');
    expect(p.press(COIN).page).toBe('title');
    const two = inMode('two').wait(500).press(COIN);
    expect(two.page).toBe('demo');
    expect(two.press(COIN).page).toBe('title');
  });

  it('does not hold the title page in free play', () => {
    expect(atTitle().press(COIN).wait(480).page).toBe('demo');
  });

  it('takes a coin during the power-on, on the select screen, on the setup step and during a game', () => {
    const p = new Player(ctx, recordWith({ coinMode: 'one' })).press(COIN, START, START, COIN, TAKE, COIN, TAKE, COIN);
    p.screen('playing');
    expect(p.state.credits).toBe(3);
  });

  it('writes the coin line of each mode, and blinks it', () => {
    const line = (coinMode: CoinMode, credits: number, halves = 0): string => coinLine({ record: recordWith({ coinMode }), credits, halves }, data);
    expect(line('free', 0)).toBe('FREE PLAY - PRESS START');
    expect(line('one', 0)).toBe('INSERT COIN');
    expect(line('one', 2)).toBe('PRESS START - CREDITS 2');
    expect(line('two', 0, 1)).toBe('INSERT COIN - CREDITS 1/2');
    expect(line('two', 2, 1)).toBe('PRESS START - CREDITS 2 1/2');
    expect([0, 29, 30, 59, 60].map((tick) => coinLineShows({ tick }, data))).toEqual([true, true, false, false, true]);
  });
});

describe('the select screen', () => {
  const fighterOf = (p: Player): string | undefined => p.screen('select').fight.fighters[PLAYER]?.fighterId;

  it('moves the cursor, and goes round both ends', () => {
    const p = atSelect();
    const seen = [fighterOf(p)];
    for (const move of [RIGHT, RIGHT, RIGHT, RIGHT, LEFT]) seen.push(fighterOf(p.press(move)));
    expect(seen).toEqual(['fox', 'quad', 'slime', 'tentacle', 'fox', 'tentacle']);
    expect(p.named('cursor_moved').map((d) => d.index)).toEqual([1, 2, 3, 0, 3]);
  });

  it('moves one time for a held stick', () => {
    expect(atSelect().hold(RIGHT, 30).screen('select').cursor).toBe(1);
  });

  it('steps the fight of the model with no input', () => {
    const fight = atSelect().wait(29).screen('select').fight;
    expect(fight.tick).toBe(30);
    expect(fight.fighters[PLAYER]?.status).toBe('neutral');
  });

  it('counts down from 20, one each 60 ticks', () => {
    const p = atTitle().hold(START);
    expect(countLeft(p.screen('select'), ctx)).toBe(20);
    expect(countLeft(p.wait(59).screen('select'), ctx)).toBe(20);
    expect(countLeft(p.wait(1).screen('select'), ctx)).toBe(19);
    expect(countLeft(p.wait(1139).screen('select'), ctx)).toBe(1);
  });

  it('takes the fighter under the cursor at 0', () => {
    const p = atTitle().hold(START).hold(RIGHT).wait(1198);
    p.screen('select');
    expect(p.wait(1).screen('setup').fighterId).toBe('quad');
  });

  it.each(['lp', 'mp', 'hp', 'lk', 'mk', 'hk'] as const)('takes the fighter with %s', (button) => {
    const p = atSelect().press(RIGHT, RIGHT, { buttons: buttonBit(button) });
    expect(p.screen('setup').fighterId).toBe('slime');
    expect(p.named('fighter_taken')).toEqual([{ fighterId: 'slime' }]);
    expect(p.press(START).screen('playing').fighterId).toBe('slime');
    expect(p.named('game_started')).toEqual([{ fighterId: 'slime', inputMode: 'easy', speed: 'normal' }]);
  });

  it('takes the fighter with START, and not with jump or guard', () => {
    const p = atSelect().press({ buttons: buttonBit('jump') }, { buttons: buttonBit('guard') });
    p.screen('select');
    expect(p.press(START).screen('setup').fighterId).toBe('fox');
  });
});

describe('the game', () => {
  /** Walks to the dummy, then taps LP. */
  const punch = (p: Player, taps: number): Player => {
    p.hold(RIGHT, 40);
    for (let i = 0; i < taps; i++) p.hold(TAKE, 3).wait(27);
    return p;
  };
  const hitsOf = (p: Player): GameEvent[] => p.coreEvents.filter((e) => e.name === 'hit' && e.detail.attacker === PLAYER);

  it('gives real hits for real inputs, and the points of the design for each hit', () => {
    const p = punch(atSelect().press(START, START), 5);
    const hits = hitsOf(p);
    expect(hits.length).toBeGreaterThanOrEqual(3);
    const points = hits.map((e) => Number(e.detail.damage) * (9 + Math.min(Number(e.detail.comboHits), 30)));
    expect(p.screen('playing').score).toBe(points.reduce((a, b) => a + b, 0));
  });

  it('counts the points of one hit: the damage, the combo, the stop at 30 and the attacker', () => {
    const hit = (detail: Record<string, unknown>, name: GameEvent['name'] = 'hit'): number =>
      hitPoints({ time: 0, name, detail: { attacker: PLAYER, target: DUMMY, damage: 20, comboHits: 1, ...detail } }, ctx);
    expect(hit({})).toBe(200);
    expect(hit({ comboHits: 5 })).toBe(280);
    expect(hit({ comboHits: 30 })).toBe(780);
    expect(hit({ comboHits: 31 })).toBe(780);
    expect(hit({ attacker: DUMMY, target: PLAYER })).toBe(0);
    expect(hit({}, 'guarded')).toBe(0);
  });

  it('does not attack with the button that started the game', () => {
    const p = atSelect().press(TAKE).hold(TAKE, 20);
    expect(p.screen('playing').ticks).toBe(19);
    expect(p.coreEvents.filter((e) => e.name === 'move_started')).toEqual([]);
    p.wait(1).hold(TAKE, 5);
    expect(p.coreEvents.filter((e) => e.name === 'move_started')).toHaveLength(1);
  });

  it('ends the game at tick 3600, and shows TIME UP for 120 ticks with a still fight', () => {
    const p = atSelect().press(START).hold(START).wait(3599);
    expect(p.screen('playing').timeUp).toBe(false);
    expect(secondsLeft(p.screen('playing'), data)).toBe(1);
    p.wait(1);
    const { timeUp, fight } = p.screen('playing');
    expect(timeUp).toBe(true);
    expect(fight.tick).toBe(3600);
    expect(p.named('time_up')).toEqual([{ score: 0 }]);
    p.hold(TAKE, 119);
    expect(p.screen('playing').fight).toBe(fight);
    p.wait(1).screen('gameover');
  });

  it('shows the seconds left, rounded up', () => {
    const p = atSelect().press(START).hold(START);
    expect(secondsLeft(p.screen('playing'), data)).toBe(60);
    expect(secondsLeft(p.wait(59).screen('playing'), data)).toBe(60);
    expect(secondsLeft(p.wait(1).screen('playing'), data)).toBe(59);
  });

  it('has no use for SERVICE, and START does not end the game', () => {
    // tests/arcade-move-list.test.ts has the page that START opens.
    expect(atSelect().press(START, START, SERVICE).screen('playing').list).toBe(false);
    atSelect().press(START, START, START, SERVICE).screen('playing');
  });
});

describe('the end of the game', () => {
  it('goes back to the title page after GAME OVER for a score that is not in the table', () => {
    const p = atSelect(shortGame()).press(START, START).wait(20);
    expect(p.screen('gameover')).toMatchObject({ score: 0, rank: 0 });
    expect(p.named('game_finished')).toEqual([{ score: 0, rank: 0 }]);
    p.press(START);
    expect(p.page).toBe('title');
    expect(p.trail).toBe('logo title select setup playing gameover title');
  });

  it('shows GAME OVER for 240 ticks', () => {
    const p = atSelect(shortGame()).press(START).hold(START).wait(7);
    p.screen('gameover');
    p.wait(239).screen('gameover');
    expect(p.wait(1).page).toBe('title');
  });

  it('asks for a name for a score in the table', () => {
    const p = atInitials();
    expect(p.screen('initials')).toMatchObject({ score: 25_000, rank: 3, name: '', letter: 0 });
  });

  it('gives the rank of a score, and an equal score goes under the old one', () => {
    const { table } = createCabinet(ctx).record;
    expect([50_000, 40_000, 39_999, 5001, 5000, 0].map((score) => rankOf(score, table))).toEqual([1, 2, 2, 5, 0, 0]);
  });

  it('changes the letter with the stick, and goes round the ends', () => {
    const p = atInitials();
    const letters = [UP, UP, DOWN, DOWN, DOWN, UP].map((move) => data.initials.letters[p.press(move).screen('initials').letter]);
    expect(letters).toEqual(['B', 'C', 'B', 'A', 'Z', 'A']);
    expect(p.named('cursor_moved').at(-2)).toEqual({ where: 'initials', index: 25 });
  });

  it('goes one step back with stick left, to the letter of that place', () => {
    const p = atInitials().press(UP, TAKE, UP, TAKE);
    expect(p.screen('initials')).toMatchObject({ name: 'BC', letter: 2 });
    expect(p.press(UP, LEFT).screen('initials')).toMatchObject({ name: 'B', letter: 2 });
    expect(p.press(LEFT).screen('initials')).toMatchObject({ name: '', letter: 1 });
    expect(p.press(LEFT).screen('initials')).toMatchObject({ name: '', letter: 1 });
  });

  it('puts the name in the table, keeps five rows in order, and shows the scores page', () => {
    const p = atInitials().press(UP, TAKE, TAKE, UP, TAKE);
    expect(p.page).toBe('scores');
    expect(p.state.record.table.map((r) => `${r.name} ${r.score}`)).toEqual(['QOV 40000', 'WEX 30000', 'BBC 25000', 'JUP 20000', 'VYK 10000']);
    expect(p.state.record.table[2]?.fighterId).toBe('fox');
    expect(p.named('initial_taken')).toEqual([{ index: 0, letter: 'B' }, { index: 1, letter: 'B' }, { index: 2, letter: 'C' }]);
    expect(p.named('table_changed')).toEqual([{ rank: 3, name: 'BBC', score: 25_000 }]);
  });

  it('fills the name at the limit of 1800 ticks', () => {
    const p = atInitials().press(UP, TAKE, UP);
    p.wait(1800 - 1 - p.screen('initials').ticks).screen('initials');
    expect(p.wait(1).page).toBe('scores');
    expect(p.state.record.table[2]?.name).toBe('BCC');
  });

  it('shows the scores page for its full time after a name, then holds the title page for a credit', () => {
    const p = atInitials(25_000, recordWith({}));
    p.state = { ...p.state, credits: 1, record: { ...p.state.record, coinMode: 'one' } };
    p.press(TAKE, TAKE).hold(TAKE).wait(479);
    expect(p.page).toBe('scores');
    expect(p.wait(1).page).toBe('title');
    expect(p.wait(1000).page).toBe('title');
  });

  it('counts the games, the play time and the best score', () => {
    const p = atInitials(25_000).press(TAKE, TAKE, TAKE);
    p.press(START, START, START).wait(20);
    expect(p.state.record.counts).toMatchObject({ gamesStarted: 2, gamesFinished: 2, playTicks: 10, bestScore: 25_000 });
  });
});

describe('the stored record', () => {
  it('comes with data_changed on each change, as the full record', () => {
    const p = atTitle();
    expect(p.named('data_changed')).toEqual([]);
    p.press(COIN);
    expect(p.named('data_changed')).toEqual([{ data: p.state.record }]);
    p.press(START, START, START);
    expect(p.named('data_changed').at(-1)?.data.counts).toMatchObject({ coinsIn: 1, gamesStarted: 1 });
    const count = p.named('data_changed').length;
    p.wait(100);
    expect(p.named('data_changed')).toHaveLength(count);
  });

  it('gives a new cabinet the table, the counts and the coin mode', () => {
    const p = atInitials().press(TAKE, TAKE, TAKE);
    const last: unknown = JSON.parse(JSON.stringify(p.named('data_changed').at(-1)?.data));
    const next = new Player(ctx, last);
    expect(next.state.record).toEqual(p.state.record);
    expect(next.state.hasStored).toBe(true);
    expect(next.state.credits).toBe(0);
  });

  it.each([
    ['text', 'x'], ['a wrong version', { ...recordWith({}), version: 2 }], ['a short table', recordWith({ table: data.table.slice(1) })],
    ['a float', recordWith({ counts: { ...recordWith({}).counts, coinsIn: 1.5 } })],
  ])('takes a broken record as no record: %s', (_, record) => {
    expect(createCabinet(ctx, record)).toEqual(createCabinet(ctx));
  });
});

describe('the service menu', () => {
  const row = (p: Player, id: string): Player => {
    const index = data.words.service.rows.findIndex((r) => r.id === id);
    while (p.screen('service').cursor !== index) p.press(DOWN);
    return p;
  };

  it('opens from the attract mode only', () => {
    new Player().press(SERVICE).screen('logo');
    atSelect().press(SERVICE).screen('select');
    atTitle().wait(600).press(SERVICE).screen('service');
  });

  it('moves the cursor over its nine rows, and goes round', () => {
    const p = atService().press(UP);
    expect(p.screen('service').cursor).toBe(8);
    expect(p.press(DOWN, DOWN).screen('service').cursor).toBe(1);
    expect(p.named('cursor_moved').map((d) => `${d.where} ${d.index}`)).toEqual(['service 8', 'service 0', 'service 1']);
  });

  it('changes the coin mode, and stores it', () => {
    const p = row(atService(), 'coin-mode');
    const modes = [TAKE, TAKE, TAKE].map((press) => p.press(press).state.record.coinMode);
    expect(modes).toEqual(['one', 'two', 'free']);
    expect(p.named('service_row').map((d) => d.value)).toEqual(modes);
    expect(p.named('data_changed').map((d) => d.data.coinMode)).toEqual(modes);
  });

  // tests/arcade-game-settings.test.ts has the page GAME SETTINGS, and tests/arcade-controls.test.ts has the page CONTROLS.
  it.each(['bookkeeping', 'input-test', 'screen-test'])('opens the page of %s, and the service button goes back', (id) => {
    const p = row(atService(), id).press(TAKE);
    expect(p.screen('service').open).toBe(id);
    const { cursor } = p.screen('service');
    p.press(DOWN, TAKE, START);
    expect(p.screen('service')).toMatchObject({ open: id, cursor });
    expect(p.press(SERVICE).screen('service').open).toBeNull();
    expect(p.named('service_row')).toEqual([{ row: id, value: 'open' }, { row: id, value: 'closed' }]);
    p.press(SERVICE).screen('logo');
  });

  it('shows the held inputs live, and counts no coin', () => {
    const p = row(atService(), 'input-test').press(TAKE).hold({ x: 1, buttons: LP, coin: true, start: true });
    expect(p.state.held).toEqual({ x: 1, z: 0, buttons: LP, start: true, coin: true, service: false });
    expect(p.state.record.counts.coinsIn).toBe(0);
  });

  it('plays the next sound for each press, and starts again after the last one', () => {
    const p = row(atService(), 'sound-test');
    for (let i = 0; i <= ctx.sounds.length; i++) p.press(TAKE);
    expect(p.named('sound_test').map((d) => d.name)).toEqual([...ctx.sounds, ctx.sounds[0]]);
    expect(p.screen('service').sound).toBe(ctx.sounds[0]);
  });

  const used = recordWith({
    coinMode: 'one', counts: { coinsIn: 5, creditsUsed: 4, gamesStarted: 4, gamesFinished: 3, playTicks: 10800, bestScore: 99_999 },
    table: [{ name: 'AAA', score: 99_999, fighterId: 'quad' }, ...data.table.slice(0, 4)],
  });

  it('clears the data only on the second press, and keeps the coin mode', () => {
    const p = row(atService(used), 'clear-data').press(TAKE);
    expect(p.state.record).toEqual(used);
    expect(p.screen('service').clear).toBe('confirm');
    p.press(TAKE);
    expect(p.state.record).toEqual(recordWith({ coinMode: 'one' }));
    expect(p.named('data_changed')).toHaveLength(1);
    expect(p.named('service_row').map((d) => d.value)).toEqual(['confirm', 'cleared']);
  });

  it('forgets the first press on CLEAR DATA when the cursor moves', () => {
    const p = row(atService(used), 'clear-data').press(TAKE, UP, DOWN, TAKE);
    expect(p.state.record).toEqual(used);
    expect(p.screen('service').clear).toBe('confirm');
  });

  it('gives a power-on with 0 credits at EXIT', () => {
    const p = inMode('one').press(COIN, SERVICE);
    row(p, 'exit').hold(TAKE);
    expect(p.screen('logo').ticks).toBe(0);
    expect(p.state.credits).toBe(0);
    expect(p.state.record.counts.coinsIn).toBe(1);
  });
});

describe('the settings', () => {
  const withGame = (game: Partial<SettingsRecord['game']>): SettingsRecord => ({ ...EMPTY_SETTINGS, game: { ...EMPTY_SETTINGS.game, ...game } });
  const opponentOf = ({ fight }: { fight: CabinetFight }): string | undefined => fight?.fighters[DUMMY]?.fighterId;
  type CabinetFight = ScreenOf<'attract'>['fight'];
  /** The tick of the game at TIME UP, for this cabinet. */
  function timeUpTick(on: ArcadeContext, settings: SettingsRecord): number {
    const p = new Player(on, undefined, settings).press(START, START, START).hold(START);
    while (!p.screen('playing').timeUp) p.wait(1);
    return p.screen('playing').ticks;
  }

  it('are empty in a cabinet that gets none, and the state has the version 2', () => {
    expect(createCabinet(ctx)).toMatchObject({ version: 2, settings: EMPTY_SETTINGS });
    expect(createCabinet(ctx, recordWith({})).settings).toEqual(EMPTY_SETTINGS);
  });

  it('end the game at the chosen time', () => {
    expect(timeUpTick(ctx, withGame({ ticks: 1800 }))).toBe(1800);
  });

  it('do not change a time that a URL option gave', () => {
    const short = shortGame(300);
    expect(timeUpTick(short, withGame({ ticks: 1800 }))).toBe(1800);
    expect(timeUpTick({ ...short, locked: ['game.ticks'] }, withGame({ ticks: 1800 }))).toBe(300);
  });

  it('count the chosen time as the play time', () => {
    const p = new Player(shortGame(300), undefined, withGame({ ticks: 20 })).press(START, START, START, START).wait(30);
    expect(p.state.record.counts).toMatchObject({ gamesFinished: 1, playTicks: 20 });
  });

  it('give the game its opponent, and not the select screen and the demo', () => {
    const p = new Player(ctx, undefined, withGame({ opponent: 'quad' })).press(START).wait(480);
    expect(p.page).toBe('demo');
    expect(opponentOf(p.screen('attract'))).toBe('dummy');
    p.press(START);
    expect(opponentOf(p.screen('select'))).toBe('dummy');
    expect(opponentOf(p.press(RIGHT).screen('select'))).toBe('dummy');
    expect(opponentOf(p.press(TAKE).screen('setup'))).toBe('dummy');
    expect(opponentOf(p.press(TAKE).screen('playing'))).toBe('quad');
  });

  it('do not decide the opponent of the demo: `demo.opponent` of the data does', () => {
    const on: ArcadeContext = { ...ctx, data: { ...data, demo: { ...data.demo, opponent: 'slime' } } };
    expect(opponentOf(atTitle(on).wait(480).screen('attract'))).toBe('slime');
    expect(opponentOf(atSelect(on).press(TAKE, TAKE).screen('playing'))).toBe('dummy');
  });

  it('stay after CLEAR DATA and after the power-on that follows', () => {
    const settings = withGame({ ticks: 1800 });
    const p = new Player(ctx, undefined, settings).press(START, SERVICE, UP, UP, TAKE, TAKE);
    expect(p.named('service_row').at(-1)).toEqual({ row: 'clear-data', value: 'cleared' });
    p.press(SERVICE).screen('logo');
    expect(p.state.settings).toEqual(settings);
    expect(p.named('settings_changed')).toEqual([]);
  });

  it('name each part that changed', () => {
    const { keys, play, game } = structuredClone(EMPTY_SETTINGS);
    expect(changedParts(EMPTY_SETTINGS, { ...EMPTY_SETTINGS })).toEqual([]);
    expect(changedParts(EMPTY_SETTINGS, { ...EMPTY_SETTINGS, play })).toEqual(['play']);
    expect(changedParts(EMPTY_SETTINGS, { version: 1, keys, play, game })).toEqual(['keys', 'play', 'game']);
    expect(changedParts(EMPTY_SETTINGS, { ...EMPTY_SETTINGS, look: { dot: 3, twos: null, flashes: null } })).toEqual(['look']);
  });
});

describe('the whole loop', () => {
  /** The whole loop with real inputs only. */
  function playLoop(): Player {
    const p = new Player().wait(630);
    // The service menu puts the cabinet in the mode `one`, and GAME SETTINGS puts the game in the manual input mode.
    // In the easy mode, repeated presses end with a jump over the dummy, and this player never turns round.
    // Then a full power-on comes.
    p.press(SERVICE, TAKE, DOWN, TAKE, RIGHT, SERVICE, SERVICE).wait(630);
    expect(p.state.settings.play.inputMode).toBe('manual');
    p.press(START); // No credit: nothing.
    p.press(COIN, START, RIGHT, TAKE, TAKE);
    p.hold(RIGHT, 40);
    while (p.state.screen.phase === 'playing') p.hold(TAKE, 3).wait(12);
    p.press(START, UP, TAKE, TAKE, DOWN, TAKE);
    return p;
  }
  const played = playLoop();

  it('plays from the power-on to the scores page with real inputs only', () => {
    expect(played.trail).toBe('logo selftest notice title service logo selftest notice title select setup playing gameover initials scores');
    const [game] = played.named('game_finished');
    expect(game?.score).toBeGreaterThan(5000);
    expect(played.state.record.table[(game?.rank ?? 0) - 1]).toEqual({ name: 'BBA', score: game?.score, fighterId: 'quad' });
    expect(played.state.record.counts).toMatchObject({ coinsIn: 1, creditsUsed: 1, gamesStarted: 1, gamesFinished: 1, playTicks: 3600, bestScore: game?.score });
    expect(played.state.credits).toBe(0);
  });

  it('gives the same state and the same events for the same inputs, with no float', () => {
    const again = playLoop();
    expect(stableStringify(again.state)).toBe(stableStringify(played.state));
    expect(stableStringify(again.events)).toBe(stableStringify(played.events));
  });

  it('never writes the state that it gets, and each state has no float', () => {
    const p = new Player();
    const inputs: Input[] = [START, COIN, START, RIGHT, TAKE, RIGHT, TAKE, START, SERVICE, TAKE, DOWN];
    for (let i = 0; i < 1500; i++) {
      deepFreeze(p.state);
      p.hold(i % 7 === 0 ? inputs[(i / 7) % inputs.length] : {});
      if (i % 50 === 0) stableStringify(p.state);
    }
    expect(p.state.tick).toBe(1500);
    expect(() => stableStringify(p.state)).not.toThrow();
  });
});
