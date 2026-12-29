// The setup step after the fighter pick: MODE and SPEED for one game (docs/ARCADE.md, section 25).
import { describe, expect, it } from 'vitest';
import {
  checkArcade, checkArcadeRun, checkOrder, checkPhaseTimes, createCabinet, effectiveContext, EMPTY_SETTINGS, gamesOf, INPUT_MODES, runArcade, SPEEDS,
  stepCabinet, tickLimit,
  type ArcadeContext, type CabinetEvent, type CabinetInput, type CabinetState, type Phase, type ScreenOf, type SettingsRecord,
} from '../src/arcade/index.ts';
import { setupCountLeft, setupTicks } from '../src/arcade/data.ts';
import { PLAYER, type GameEvent } from '../src/core/index.ts';
import { loopTicks } from '../src/shell/arcade/loop-speed.ts';
import { buttonBit } from '../src/shell/input.ts';
import { loadArcadeContext } from '../tools/arcade.ts';

const ctx = loadArcadeContext();
const { data } = ctx;

type Input = Partial<CabinetInput>;
const NOTHING: CabinetInput = { x: 0, z: 0, buttons: 0, start: false, coin: false, service: false, demo: [], key: null };
const START: Input = { start: true };
const TAKE: Input = { buttons: buttonBit('lp') };
const UP: Input = { z: -1 };
const DOWN: Input = { z: 1 };
const LEFT: Input = { x: -1 };
const RIGHT: Input = { x: 1 };

const withPlay = (play: Partial<SettingsRecord['play']>): SettingsRecord => ({ ...EMPTY_SETTINGS, play: { ...EMPTY_SETTINGS.play, ...play } });

class Player {
  state: CabinetState;
  events: CabinetEvent[] = [];
  readonly coreEvents: GameEvent[] = [];

  constructor(settings: SettingsRecord = EMPTY_SETTINGS) {
    this.state = createCabinet(ctx, null, settings);
  }

  hold(input: Input = {}, ticks = 1): this {
    for (let i = 0; i < ticks; i++) {
      const result = stepCabinet(this.state, { ...NOTHING, ...input }, ctx);
      this.state = result.state;
      this.events.push(...result.events);
      this.coreEvents.push(...result.coreEvents);
    }
    return this;
  }

  press(...inputs: Input[]): this {
    for (const input of inputs) this.hold(input).hold();
    return this;
  }

  screen<P extends Phase>(phase: P): ScreenOf<P> {
    expect(this.state.screen.phase).toBe(phase);
    return this.state.screen as ScreenOf<P>;
  }

  get modeOfFight(): string | undefined {
    return this.screen('playing').fight.fighters[PLAYER]?.inputMode;
  }

  /** The number of moves that started. */
  get moves(): number {
    return this.coreEvents.filter((e) => e.name === 'move_started').length;
  }
}

/** On the first tick of the setup step, with no event before it. */
function atSetup(settings?: SettingsRecord): Player {
  const p = new Player(settings).press(START, START).hold(START);
  expect(p.screen('setup').ticks).toBe(0);
  p.events = [];
  return p;
}

describe('the order', () => {
  it('has the step between the fighter pick and the game', () => {
    expect(atSetup().hold().press(START).state.trail).toEqual(['logo', 'title', 'select', 'setup', 'playing']);
  });

  it('has no step with MODE SELECT off, and the game has the two stored values', () => {
    const p = new Player(withPlay({ setup: false, inputMode: 'manual', speed: 'turbo' })).press(START, START, START);
    expect(p.state.trail).toEqual(['logo', 'title', 'select', 'playing']);
    expect(p.screen('playing')).toMatchObject({ inputMode: 'manual', speed: 'turbo' });
    expect(p.modeOfFight).toBe('manual');
  });
});

describe('the rows', () => {
  it('start on MODE with the values of the settings', () => {
    expect(atSetup().screen('setup')).toMatchObject({ row: 0, inputMode: 'easy', speed: 'normal' });
    expect(atSetup(withPlay({ inputMode: 'manual', speed: 'turbo2' })).screen('setup')).toMatchObject({ row: 0, inputMode: 'manual', speed: 'turbo2' });
  });

  it('change with stick up and down, round the ends, with an event for each change', () => {
    const p = atSetup().hold();
    expect([UP, UP, DOWN, DOWN].map((move) => p.press(move).screen('setup').row)).toEqual([1, 0, 1, 0]);
    expect(p.events.map((e) => [e.name, e.detail])).toEqual([1, 0, 1, 0].map((index) => ['cursor_moved', { where: 'setup', index }]));
  });

  it.each([
    { row: 'mode', down: 0, right: ['manual', 'easy'], left: ['manual', 'easy'] },
    { row: 'speed', down: 1, right: ['turbo', 'turbo2', 'normal'], left: ['turbo2', 'turbo', 'normal'] },
  ])('$row changes with stick left and right, with an event for each change', ({ row, down, right, left }) => {
    const p = atSetup().hold().press(...Array<Input>(down).fill(DOWN));
    p.events = [];
    const seen = [...right.map(() => RIGHT), ...left.map(() => LEFT)].map((move) => {
      const { inputMode, speed } = p.press(move).screen('setup');
      return row === 'mode' ? inputMode : speed;
    });
    expect(seen).toEqual([...right, ...left]);
    expect(p.events.map((e) => [e.name, e.detail])).toEqual(seen.map((value) => ['setup_changed', { row, value }]));
  });

  it('change one time for a held stick, and only the value when the stick goes two ways', () => {
    expect(atSetup().hold(RIGHT, 30).screen('setup')).toMatchObject({ row: 0, inputMode: 'manual' });
    expect(atSetup().hold({ x: 1, z: 1 }).screen('setup')).toMatchObject({ row: 0, inputMode: 'manual' });
  });

  it('do not change the settings, so the next game starts from them again', () => {
    const p = atSetup().hold().press(RIGHT, DOWN, RIGHT, START);
    expect(p.state.settings).toBe(EMPTY_SETTINGS);
    expect(p.events.filter((e) => e.name === 'settings_changed')).toEqual([]);
  });
});

describe('the start of the game', () => {
  it.each(INPUT_MODES.flatMap((mode, m) => SPEEDS.map((speed, s) => [mode, speed, m, s] as const)))('has the choices %s and %s', (inputMode, speed, m, s) => {
    const p = atSetup().hold().press(...Array<Input>(m).fill(RIGHT), DOWN, ...Array<Input>(s).fill(RIGHT)).hold(START);
    expect(p.screen('playing')).toMatchObject({ ticks: 0, inputMode, speed });
    expect(p.screen('playing').fight.tick).toBe(0);
    expect(p.modeOfFight).toBe(inputMode);
    expect(p.events.find((e) => e.name === 'game_started')?.detail).toEqual({ fighterId: 'fox', inputMode, speed });
    expect(loopTicks(p.state, effectiveContext(p.state, ctx).data)).toBe(data.play.speeds[speed]);
  });

  it.each(['lp', 'mp', 'hp', 'lk', 'mk', 'hk'] as const)('comes with %s, and that button starts no move until its release', (button) => {
    const press = { buttons: buttonBit(button) };
    const p = atSetup().hold().hold(press, 30);
    expect(p.screen('playing').ticks).toBe(29);
    expect(p.moves).toBe(0);
    p.hold().hold(press, 5);
    expect(p.moves).toBe(1);
  });

  it('does not come with the button that took the fighter, or with jump, guard and SERVICE', () => {
    const p = new Player().press(START, START).hold(TAKE, 60);
    p.screen('setup');
    p.hold().press({ buttons: buttonBit('jump') }, { buttons: buttonBit('guard') }, { service: true }).screen('setup');
    expect(p.moves).toBe(0);
  });

  it('comes at the count of 0, with the values of now', () => {
    const p = atSetup().hold(RIGHT);
    expect(setupTicks(data)).toBe(600);
    p.hold({}, 598);
    expect(setupCountLeft(p.screen('setup').ticks, data)).toBe(1);
    expect(p.hold().screen('playing')).toMatchObject({ ticks: 0, inputMode: 'manual', speed: 'normal' });
  });

  it('uses a change of the last tick', () => {
    expect(atSetup().hold().hold({ ...RIGHT, ...START }).screen('playing').inputMode).toBe('manual');
  });

  it('counts down from 10, one for each 60 ticks', () => {
    expect([0, 59, 60, 599].map((ticks) => setupCountLeft(ticks, data))).toEqual([10, 10, 9, 1]);
  });
});

describe('the demo', () => {
  it.each(INPUT_MODES.flatMap((inputMode) => SPEEDS.map((speed) => ({ inputMode, speed }))))('plays in manual mode at normal speed with $inputMode and $speed', (play) => {
    const p = new Player(withPlay(play)).press(START).hold({}, 480);
    expect(p.screen('attract')).toMatchObject({ page: 'demo' });
    expect(p.screen('attract').fight?.fighters[PLAYER]?.inputMode).toBe('manual');
    expect(loopTicks(p.state, effectiveContext(p.state, ctx).data)).toBe(60);
  });
});

describe('the headless run', () => {
  /** A game of 5 ticks, so 20 seeds are fast. The bot takes the same choices as in a full game with one game for each run. */
  const short: ArcadeContext = { ...ctx, data: { ...data, game: { ...data.game, ticks: 5, timeUpTicks: 2 } } };

  it('takes each mode and each speed in the seeds 1 to 20', () => {
    const games = Array.from({ length: 20 }, (_, i) => gamesOf(runArcade({ seed: i + 1, games: 1 }, short))).flat();
    expect(games).toHaveLength(20);
    expect(new Set(games.map((g) => g.inputMode))).toEqual(new Set(INPUT_MODES));
    expect(new Set(games.map((g) => g.speed))).toEqual(new Set(SPEEDS));
  });

  it('has the time of the step in its tick limit, only when the step is on', () => {
    const off = effectiveContext({ settings: withPlay({ setup: false }) }, ctx);
    expect(tickLimit(ctx, 2) - tickLimit(off, 2)).toBe(2 * 600);
  });

  it('passes the checks of the order and the time with the step off, and a step in that run is a problem', () => {
    const off = runArcade({ seed: 1, games: 1, settings: withPlay({ setup: false }) }, short);
    expect(off.trail).not.toContain('setup');
    expect([...checkOrder(off, short), ...checkPhaseTimes(off, short)]).toEqual([]);
    expect(checkOrder({ ...off, settings: EMPTY_SETTINGS }, short)).toContain('order: playing came after select');
    const on = runArcade({ seed: 1, games: 1 }, short);
    expect(checkOrder({ ...on, settings: withPlay({ setup: false }) }, short)).toContain('order: setup came after select');
  });

  it('finds a step that is too long', () => {
    const run = runArcade({ seed: 1, games: 1 }, short);
    const events = run.events.map((e) => (e.name === 'phase_changed' && e.detail.to === 'playing' ? { ...e, time: e.time + 1000 } : e));
    expect(checkPhaseTimes({ ...run, events }, short).join()).toMatch(/stuck: setup lasted \d+ ticks from tick \d+, the limit is 600/);
  });

  it('passes each check with a full game', () => {
    expect(checkArcadeRun(runArcade({ seed: 1, games: 1 }, ctx), ctx)).toEqual([]);
  });
});

describe('the data', () => {
  it('must have the two rows, each one time', () => {
    const rows = data.words.setup.rows.slice(1);
    const { problems } = checkArcade({ ...data, words: { ...data.words, setup: { ...data.words.setup, rows } } }, ctx.core.content);
    expect(problems.join()).toContain('the rows are mode, speed');
  });
});
