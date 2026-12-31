// The page GAME SETTINGS of the service menu, and the game after a change (docs/ARCADE.md, section 23).
import { describe, expect, it } from 'vitest';
import {
  checkSettings, createCabinet, effectiveContext, EMPTY_SETTINGS, ROW_SETTINGS, stepCabinet,
  type ArcadeContext, type CabinetEvent, type CabinetEventDetails, type CabinetEventName, type CabinetInput, type CabinetState, type ChoiceRow,
  type Phase, type ScreenOf, type SettingsRecord,
} from '../src/arcade/index.ts';
import { DUMMY, PLAYER, type GameState } from '../src/core/index.ts';
import { buttonBit, LAYOUTS, RESERVED_KEYS } from '../src/shell/input.ts';
import { loadArcadeContext } from './helpers/arcade-context.ts';

const ctx = loadArcadeContext();
const { data, core } = ctx;
const FIGHTERS = core.content.fighters.map((f) => f.id);

type Input = Partial<CabinetInput>;
const NOTHING: CabinetInput = { x: 0, z: 0, buttons: 0, start: false, coin: false, service: false, demo: [], key: null };
const START: Input = { start: true };
const SERVICE: Input = { service: true };
const TAKE: Input = { buttons: buttonBit('lp') };
const UP: Input = { z: -1 };
const DOWN: Input = { z: 1 };
const LEFT: Input = { x: -1 };
const RIGHT: Input = { x: 1 };

class Player {
  state: CabinetState;
  events: CabinetEvent[] = [];
  readonly on: ArcadeContext;

  constructor(settings: SettingsRecord = EMPTY_SETTINGS, on = ctx) {
    this.on = on;
    this.state = createCabinet(on, null, settings);
  }

  hold(input: Input = {}, ticks = 1): this {
    for (let i = 0; i < ticks; i++) {
      const result = stepCabinet(this.state, { ...NOTHING, ...input }, this.on);
      this.state = result.state;
      this.events.push(...result.events);
    }
    return this;
  }

  press(...inputs: Input[]): this {
    for (const input of inputs) this.hold(input).hold();
    return this;
  }

  /** From the page or the power-on to this row of the page GAME SETTINGS. */
  toRow(id: string): this {
    if (this.state.screen.phase === 'logo') this.press(START, SERVICE, DOWN, TAKE);
    expect(this.screen('service').open).toBe('game-settings');
    const index = data.words.service.settings.rows.findIndex((r) => r.id === id);
    while (this.screen('service').row !== index) this.press(DOWN);
    this.events = [];
    return this;
  }

  /** From the page to the first state of a game with the first fighter of the select screen. */
  toGame(): this {
    this.press(SERVICE, SERVICE, START, START, START).hold(START);
    expect(this.screen('playing').ticks).toBe(0);
    return this;
  }

  screen<P extends Phase>(phase: P): ScreenOf<P> {
    expect(this.state.screen.phase).toBe(phase);
    return this.state.screen as ScreenOf<P>;
  }

  named<N extends CabinetEventName>(name: N): CabinetEventDetails[N][] {
    return this.events.filter((e) => e.name === name).map((e) => e.detail as CabinetEventDetails[N]);
  }

  /** The value of the row in the data that the next game uses. */
  now(row: ChoiceRow): unknown {
    return ROW_SETTINGS[row].now(effectiveContext(this.state, this.on).data);
  }
}

/** The choices of the design, in their order, and the value of the data file. */
const speedTicks = [66, 72, 75, 78, 84, 90, 96];
const ROWS: Record<ChoiceRow, { choices: readonly unknown[]; first: unknown }> = {
  'input-mode': { choices: ['easy', 'manual'], first: 'easy' },
  'game-speed': { choices: ['normal', 'turbo', 'turbo2'], first: 'normal' },
  'mode-select': { choices: [true, false], first: true },
  'turbo-ticks': { choices: speedTicks, first: 72 },
  'turbo2-ticks': { choices: speedTicks, first: 84 },
  'game-time': { choices: [1800, 3600, 5400, 7200, 10800], first: 3600 },
  opponent: { choices: FIGHTERS, first: 'dummy' },
  'opponent-action': { choices: ['stand', 'jump', 'guard-all', 'guard-after-first'], first: 'stand' },
  'meter-at-start': { choices: [0, 1, 2, 3], first: 0 },
  'meter-mode': { choices: ['normal', 'refill'], first: 'normal' },
  'dot-size': { choices: [1, 2, 3], first: 2 },
  'poses-on-twos': { choices: [true, false], first: true },
  'large-flashes': { choices: [true, false], first: true },
};
const rows = Object.entries(ROWS).map(([row, rest]) => ({ row: row as ChoiceRow, ...rest }));

const changed: SettingsRecord = {
  version: 1,
  keys: { layout: 'classic', custom: LAYOUTS.classic },
  play: { inputMode: 'manual', speed: 'turbo', setup: false, turboTicks: 75, turbo2Ticks: 96 },
  game: { ticks: 1800, opponent: 'quad', opponentMode: 'jump', meterBars: 2, meterMode: 'refill' },
  look: { dot: 3, twos: false, flashes: false },
};

describe('the rows of GAME SETTINGS', () => {
  it('have the order of the design', () => {
    expect(data.words.service.settings.rows.map((r) => r.id)).toEqual([...Object.keys(ROWS), 'factory-settings']);
  });

  it('move the cursor with the stick up and down, and it goes round', () => {
    const p = new Player().toRow('input-mode').press(UP, UP, DOWN, DOWN, DOWN);
    expect(p.named('cursor_moved').map((d) => `${d.where} ${d.index}`)).toEqual(['settings 13', 'settings 12', 'settings 13','settings 0', 'settings 1']);
    expect(p.screen('service')).toMatchObject({ open: 'game-settings', cursor: 1, row: 1 });
    expect(p.state.settings).toBe(EMPTY_SETTINGS);
  });

  const ways = [
    { name: 'stick right', input: RIGHT, move: 1 }, { name: 'stick left', input: LEFT, move: -1 }, { name: 'an attack button', input: TAKE, move: 1 },
  ];
  it.each(rows.flatMap((row) => ways.map((way) => ({ ...row, ...way }))))('$row: $name goes through each choice', ({ row, choices, first, input, move }) => {
    const p = new Player().toRow(row);
    expect(p.now(row)).toBe(first);
    const from = choices.indexOf(first);
    const wanted = choices.map((_, i) => choices[(from + move * (i + 1) + 2 * choices.length) % choices.length]);
    const seen = choices.map(() => {
      p.press(input);
      // The store accepts each choice after a new load.
      expect(checkSettings(JSON.parse(JSON.stringify(p.state.settings)), { data, fighterIds: FIGHTERS, reservedKeys: RESERVED_KEYS })).toEqual(p.state.settings);
      return p.now(row);
    });
    expect(seen).toEqual(wanted);
    expect(new Set(seen).size).toBe(choices.length);
    // Each change gives the two events.
    const part = ROW_SETTINGS[row].key.split('.')[0];
    expect(p.events.map((e) => e.name)).toEqual(choices.flatMap(() => ['service_row', 'settings_changed']));
    expect(p.named('service_row')).toEqual(wanted.map((value) => ({ row, value: String(value) })));
    expect(p.named('settings_changed').map((d) => d.part)).toEqual(choices.map(() => part));
    expect(p.named('settings_changed').at(-1)?.settings).toEqual(p.state.settings);
  });

  it('change one setting only, one time for a held stick', () => {
    const p = new Player(changed).toRow('game-time').hold(RIGHT, 30).hold();
    expect(p.state.settings).toEqual({ ...changed, game: { ...changed.game, ticks: 3600 } });
  });

  it('read only left or right when the stick goes two ways on one tick', () => {
    const p = new Player().toRow('game-speed').press({ x: 1, z: 1 });
    expect(p.screen('service').row).toBe(1);
    expect(p.now('game-speed')).toBe('turbo');
  });

  it('do not change a setting that a URL option gave', () => {
    const p = new Player(EMPTY_SETTINGS, { ...ctx, locked: ['game.ticks'] }).toRow('game-time').press(RIGHT, LEFT, TAKE);
    expect(p.events).toEqual([]);
    expect(p.state.settings).toBe(EMPTY_SETTINGS);
  });
});

describe('FACTORY SETTINGS', () => {
  it('needs two presses, then empties `play`, `game` and `look`, and keeps `keys`', () => {
    const p = new Player(changed).toRow('factory-settings').press(TAKE);
    expect(p.state.settings).toEqual(changed);
    expect(p.screen('service').clear).toBe('confirm');
    p.press(TAKE);
    expect(p.state.settings).toEqual({ ...EMPTY_SETTINGS, keys: changed.keys, look: { dot: null, twos: null, flashes: null } });
    expect(p.named('service_row')).toEqual([{ row: 'factory-settings', value: 'confirm' }, { row: 'factory-settings', value: 'cleared' }]);
    expect(p.named('settings_changed').map((d) => d.part)).toEqual(['play', 'game', 'look']);
  });

  it('does nothing for stick left and right', () => {
    const p = new Player(changed).toRow('factory-settings').press(LEFT, RIGHT, RIGHT);
    expect(p.events).toEqual([]);
    expect(p.state.settings).toEqual(changed);
  });

  it('forgets the first press when the cursor moves and when the page closes', () => {
    const p = new Player(changed).toRow('factory-settings').press(TAKE, UP, DOWN, TAKE);
    expect(p.screen('service').clear).toBe('confirm');
    p.press(SERVICE);
    expect(p.screen('service')).toMatchObject({ open: null, clear: 'idle' });
    p.press(TAKE).toRow('factory-settings').press(TAKE);
    expect(p.state.settings).toEqual(changed);
  });
});

describe('the way out', () => {
  it('SERVICE closes the page, and the settings stay', () => {
    const p = new Player().toRow('game-speed').press(RIGHT, SERVICE);
    expect(p.screen('service')).toMatchObject({ open: null, cursor: 1 });
    expect(p.named('service_row').at(-1)).toEqual({ row: 'game-settings', value: 'closed' });
    expect(p.state.settings.play.speed).toBe('turbo');
  });

  it('CLEAR DATA keeps the settings', () => {
    const p = new Player().toRow('game-speed').press(RIGHT, SERVICE);
    const { settings } = p.state;
    while (data.words.service.rows[p.screen('service').cursor]?.id !== 'clear-data') p.press(DOWN);
    p.press(TAKE, TAKE);
    expect(p.named('service_row').at(-1)).toEqual({ row: 'clear-data', value: 'cleared' });
    expect(p.state.settings).toBe(settings);
  });
});

describe('the game after a change', () => {
  const values = ({ fighters, training }: GameState) => ({
    opponent: fighters[DUMMY]?.fighterId, inputMode: fighters[PLAYER]?.inputMode, meter: fighters[PLAYER]?.meter,
    dummyMode: training.dummyMode, meterMode: training.meterMode,
  });

  it('has the values of the data file with no change', () => {
    const p = new Player().toRow('input-mode').toGame();
    const wanted = { opponent: 'dummy', inputMode: 'easy', meter: 0, dummyMode: 'stand', meterMode: 'normal' };
    expect(values(p.screen('playing').fight)).toEqual(wanted);
    expect(values(p.hold().screen('playing').fight)).toEqual(wanted);
  });

  it('has the chosen opponent, input mode, meter and speed in its first state, and the two modes after its first tick', () => {
    const p = new Player().toRow('input-mode').press(RIGHT);
    p.toRow('game-speed').press(LEFT);
    p.toRow('opponent').press(RIGHT);
    p.toRow('opponent-action').press(RIGHT, RIGHT);
    p.toRow('meter-at-start').press(RIGHT, RIGHT);
    p.toGame();
    const opponent = FIGHTERS[(FIGHTERS.indexOf('dummy') + 1) % FIGHTERS.length];
    expect(p.screen('playing').speed).toBe('turbo2');
    expect(values(p.screen('playing').fight)).toMatchObject({ opponent, inputMode: 'manual', meter: 2 * core.content.rules.meter.barPoints });
    expect(values(p.hold().screen('playing').fight)).toMatchObject({ opponent, dummyMode: 'guard-all', meterMode: 'normal' });
  });

  it('has a full meter after its first tick with METER MODE on REFILL', () => {
    const p = new Player().toRow('meter-mode').press(RIGHT).toGame().hold();
    const { bars, barPoints } = core.content.rules.meter;
    expect(values(p.screen('playing').fight)).toMatchObject({ meterMode: 'refill', meter: bars * barPoints });
  });

  it('ends at the chosen time', () => {
    const p = new Player().toRow('game-time').press(LEFT).toGame().hold({}, 1799);
    expect(p.screen('playing').timeUp).toBe(false);
    expect(p.hold().screen('playing')).toMatchObject({ timeUp: true, ticks: 1800 });
  });

  it('is not the demo: the demo keeps `demo.opponent`, the manual inputs, an empty meter and the modes of the core', () => {
    const p = new Player(changed).press(START).hold({}, 480);
    expect(p.screen('attract').page).toBe('demo');
    const wanted = { opponent: data.demo.opponent, inputMode: 'manual', meter: 0, dummyMode: 'stand', meterMode: 'normal' };
    const { fight } = p.screen('attract');
    if (!fight) throw new Error('no demo');
    expect(values(fight)).toEqual(wanted);
    const later = p.hold({}, 5).screen('attract').fight;
    expect(later && values(later)).toMatchObject({ opponent: data.demo.opponent, dummyMode: 'stand', meterMode: 'normal' });
  });

  it.each(FIGHTERS)('the demo keeps its opponent with the setting %s', (opponent) => {
    const p = new Player({ ...changed, game: { ...changed.game, opponent } }).press(START).hold({}, 480);
    expect(p.screen('attract').fight?.fighters[DUMMY]?.fighterId).toBe(data.demo.opponent);
  });
});
