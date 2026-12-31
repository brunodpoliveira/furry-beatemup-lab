// The page MOVE LIST in a game: START opens it, and the game stands (docs/ARCADE.md, section 26).
import { describe, expect, it } from 'vitest';
import {
  checkArcade, checkArcadeRun, checkPhaseTimes, createCabinet, effectiveContext, EMPTY_SETTINGS, runArcade, stepCabinet, tickLimit,
  type ArcadeContext, type CabinetEvent, type CabinetInput, type CabinetState, type ScreenOf,
} from '../src/arcade/index.ts';
import { PLAYER, type GameEvent } from '../src/core/index.ts';
import { clockStood } from '../src/shell/arcade/cabinet-sounds.ts';
import { loopTicks } from '../src/shell/arcade/loop-speed.ts';
import { buttonBit } from '../src/shell/input.ts';
import { loadArcadeContext } from './helpers/arcade-context.ts';

const ctx = loadArcadeContext();
const { data } = ctx;
const { listTicks } = data.game;
const withGame = (game: Partial<typeof data.game>): ArcadeContext => ({ ...ctx, data: { ...data, game: { ...data.game, ...game } } });

type Input = Partial<CabinetInput>;
const NOTHING: CabinetInput = { x: 0, z: 0, buttons: 0, start: false, coin: false, service: false, demo: [], key: null };
const START: Input = { start: true };
const LP: Input = { buttons: buttonBit('lp') };

class Player {
  state: CabinetState;
  readonly on: ArcadeContext;
  readonly events: CabinetEvent[] = [];
  readonly coreEvents: GameEvent[] = [];

  /** On the first tick of a game. The speed is turbo. */
  constructor(on = ctx) {
    this.on = on;
    this.state = createCabinet(on, null, { ...EMPTY_SETTINGS, play: { ...EMPTY_SETTINGS.play, setup: false, speed: 'turbo' } });
    this.press(START, START).hold(START);
    expect(this.game).toMatchObject({ ticks: 0, list: false, listLeft: on.data.game.listTicks });
  }

  hold(input: Input = {}, ticks = 1): this {
    for (let i = 0; i < ticks; i++) {
      const step = stepCabinet(this.state, { ...NOTHING, ...input }, this.on);
      this.state = step.state;
      this.events.push(...step.events);
      this.coreEvents.push(...step.coreEvents);
    }
    return this;
  }

  press(...inputs: Input[]): this {
    for (const input of inputs) this.hold(input).hold();
    return this;
  }

  get game(): ScreenOf<'playing'> {
    const { screen } = this.state;
    if (screen.phase !== 'playing') throw new Error(`the phase is ${screen.phase}`);
    return screen;
  }

  get speed(): number {
    return loopTicks(this.state, effectiveContext(this.state, this.on).data);
  }

  get lists(): unknown[] {
    return this.events.filter((e) => e.name === 'list_changed').map((e) => e.detail);
  }

  /** The number of moves that started. */
  get moves(): number {
    return this.coreEvents.filter((e) => e.name === 'move_started').length;
  }
}

describe('the page MOVE LIST', () => {
  it('opens with START, and the fight, the clock and the score stand while it shows', () => {
    const p = new Player().hold({ x: 1 }, 40).hold(LP, 5);
    const { fight, ticks, score } = p.game;
    p.hold(START);
    expect(p.game).toMatchObject({ list: true, ticks, score });
    const seen = p.coreEvents.length;
    p.hold(START, 50).hold({ x: -1, z: 1 }, 50).hold({ service: true }, 5);
    expect(p.game).toMatchObject({ list: true, ticks, score, listLeft: listTicks - 106 });
    expect(p.game.fight).toBe(fight);
    expect(p.coreEvents).toHaveLength(seen);
  });

  it('steps at 60 ticks in one second, and the game at its own speed', () => {
    const p = new Player().hold({}, 10);
    expect(p.speed).toBe(72);
    expect(p.press(START).speed).toBe(60);
    expect(p.press(START).speed).toBe(72);
  });

  it('closes with START, and the game goes on from the same tick', () => {
    const p = new Player().hold({}, 30);
    const { ticks } = p.game;
    p.press(START).hold(START);
    expect(p.game).toMatchObject({ list: false, ticks });
    p.hold({}, 10);
    expect(p.game.ticks).toBe(ticks + 10);
    expect(p.game.fight.tick).toBe(ticks + 10);
    expect(p.lists).toEqual([{ open: true, left: listTicks - 1 }, { open: false, left: listTicks - 3 }]);
  });

  it.each(['lp', 'mp', 'hp', 'lk', 'mk', 'hk'] as const)('closes with %s, and that button starts no move until its release', (button) => {
    const press = { buttons: buttonBit(button) };
    const p = new Player().hold({}, 5).press(START).hold(press, 40);
    expect(p.game.list).toBe(false);
    expect(p.moves).toBe(0);
    p.hold().hold(press, 5);
    expect(p.moves).toBe(1);
  });

  it('does not close with jump and guard, and a held jump does nothing in the game until its release', () => {
    const jump = buttonBit('jump');
    const p = new Player().hold({}, 5).press(START, { buttons: jump }, { buttons: buttonBit('guard') });
    expect(p.game.list).toBe(true);
    p.hold({ buttons: jump }).hold({ buttons: jump, start: true }).hold({ buttons: jump }, 20);
    expect(p.game).toMatchObject({ list: false });
    expect(p.game.fight.fighters[PLAYER]?.grounded).toBe(true);
    p.hold().hold({ buttons: jump }, 15);
    expect(p.game.fight.fighters[PLAYER]?.grounded).toBe(false);
  });

  it('closes when its time is over, and START does not open it again', () => {
    const p = new Player().hold({}, 5).hold(START).hold({}, listTicks - 2);
    expect(p.game).toMatchObject({ list: true, listLeft: 1, ticks: 5 });
    p.hold();
    expect(p.game).toMatchObject({ list: false, listLeft: 0, ticks: 5 });
    p.press(START, START);
    expect(p.game).toMatchObject({ list: false, ticks: 9 });
    expect(p.lists).toEqual([{ open: true, left: listTicks - 1 }, { open: false, left: 0 }]);
  });

  it('has one budget for a game, and the next game has a full one', () => {
    const p = new Player(withGame({ listTicks: 100, ticks: 20, timeUpTicks: 2, gameoverTicks: 2 }));
    p.hold().press(START).hold({}, 40).press(START, START).hold({}, 40);
    expect(p.game).toMatchObject({ list: true, listLeft: 15 });
    p.hold({}, 15);
    expect(p.game).toMatchObject({ list: false, listLeft: 0 });
    while (p.state.screen.phase !== 'attract') p.hold();
    p.press(START, START);
    expect(p.game.listLeft).toBe(100);
  });

  it('does not open while TIME UP shows', () => {
    const p = new Player(withGame({ ticks: 20 })).hold({}, 20);
    expect(p.game.timeUp).toBe(true);
    p.press(START, START, START);
    expect(p.game).toMatchObject({ timeUp: true, list: false, listLeft: listTicks, ticks: 26 });
    expect(p.lists).toEqual([]);
  });

  it('opens on the last tick before TIME UP, and TIME UP comes after it', () => {
    const p = new Player(withGame({ ticks: 20 })).hold({}, 19).press(START);
    expect(p.game).toMatchObject({ list: true, timeUp: false, ticks: 19 });
    expect(p.hold(START).hold().game).toMatchObject({ list: false, timeUp: true, ticks: 20 });
  });

  it('opens before the first tick of the fight, and the game still gets its settings', () => {
    const p = new Player(withGame({ meterMode: 'refill' })).hold().press(START);
    expect(p.game.fight.training.meterMode).toBe('refill');
    const first = new Player(withGame({ meterMode: 'refill' }));
    // START goes up on a tick of the game, so the test sets the held input.
    first.state = { ...first.state, held: { ...first.state.held, start: false } };
    first.hold(START).hold().hold(START);
    expect(first.game).toMatchObject({ list: false, ticks: 0 });
    expect(first.hold().game.fight.training.meterMode).toBe('refill');
  });

  it('stops the sound of the clock for each tick that the clock stands', () => {
    const p = new Player().hold({}, 10);
    const stood = [START, {}, {}, START, {}].map((input: Input) => {
      const before = p.state;
      return clockStood(before, p.hold(input).state);
    });
    expect(stood).toEqual([true, true, true, true, false]);
  });
});

describe('the headless run', () => {
  it('has the budget of the list in its tick limit and in the limit of a game', () => {
    const more = withGame({ listTicks: listTicks + 500 });
    expect(tickLimit(more, 2) - tickLimit(ctx, 2)).toBe(1000);
    const short = withGame({ ticks: 5, timeUpTicks: 2, listTicks: 90 });
    const run = runArcade({ seed: 1, games: 1 }, short);
    const late = (ticks: number) => ({
      ...run, events: run.events.map((e) => (e.name === 'phase_changed' && e.detail.to === 'gameover' ? { ...e, time: e.time + ticks } : e)),
    });
    const stuck = (ticks: number): string[] => checkPhaseTimes(late(ticks), short).filter((text) => text.includes('playing'));
    expect(run.events.some((e) => e.name === 'list_changed')).toBe(false);
    expect(stuck(90)).toEqual([]);
    expect(stuck(91).join()).toMatch(/stuck: playing lasted 98 ticks from tick \d+, the limit is 97/);
  });

  it('opens the list in some of the seeds 1 to 6, and each run is good', () => {
    // A game of 10 seconds, so the test is fast.
    const short = withGame({ ticks: 600 });
    const runs = [1, 2, 3, 4, 5, 6].map((seed) => runArcade({ seed, games: 1 }, short));
    for (const run of runs) expect(checkArcadeRun(run, short)).toEqual([]);
    const opened = runs.map((run) => run.events.filter((e) => e.name === 'list_changed' && e.detail.open).length);
    expect(Math.max(...opened)).toBe(1);
    expect(Math.min(...opened)).toBe(0);
  });
});

describe('the data', () => {
  it('must have a word for each kind of a move', () => {
    const { strike: _, ...kinds } = data.words.moves.kinds;
    const { problems } = checkArcade({ ...data, words: { ...data.words, moves: { ...data.words.moves, kinds } } }, ctx.core.content);
    expect(problems.join()).toContain('strike');
  });
});
