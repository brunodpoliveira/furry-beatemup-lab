// The stick press that turns a fighter reads as forward (GDD, section 5, "Facing"). The tests play the real content through `step`.
import { describe, expect, it } from 'vitest';
import type { Button, Motion, Move } from '../src/content/schema.ts';
import {
  BUTTON_ORDER, createGame, DUMMY, flightOf, hashState, PLAYER, step,
  type Command, type Facing, type FighterState, type GameEvent, type GameState, type InputSample, type Sign,
} from '../src/core/index.ts';
import { loadContext } from '../tools/content.ts';

const ctx = loadContext();
const { rules } = ctx.content;
const { chargeTicks, motionStepTicks } = rules.input;
const { dashTapTicks } = rules.movement;
const HOLD = 30;
/** No wait of a test lasts longer. */
const MAX_WAIT = 200;

/** `side` is 1 for the side that the fighter looks to at the start, and -1 for the side behind it. */
type Place = readonly [side: Sign, z: Sign];
const REST: Place = [0, 0];
const DOWN: Place = [0, 1];
const AHEAD: Place = [1, 0];
const BEHIND: Place = [-1, 0];
const DOWN_BEHIND: Place = [-1, 1];

const mask = (buttons: readonly Button[]): number => buttons.reduce((m, b) => m | (1 << BUTTON_ORDER.indexOf(b)), 0);

/** The player of a style stands in the middle of the room, and the dummy stands at a wall. */
class Sim {
  state: GameState;
  readonly look: Facing;
  readonly events: GameEvent[] = [];
  readonly hashes: string[] = [];

  constructor(styleId: string, look: Facing = 1) {
    const fighter = ctx.content.fighters.find((f) => f.styleId === styleId);
    if (!fighter) throw new Error(`no fighter has the style ${styleId}`);
    this.state = createGame({ seed: 1, playerFighter: fighter.id }, ctx);
    this.look = look;
    this.f.pos.x = rules.room.lengthTmm / 2;
    this.f.facing = look;
    this.state.fighters[DUMMY]!.pos.x = look === 1 ? 5000 : rules.room.lengthTmm - 5000;
  }

  get f(): FighterState {
    return this.state.fighters[PLAYER]!;
  }

  get newest(): InputSample {
    return this.f.input.history.at(-1)!;
  }

  /** `fwd` of each sample, the oldest first. */
  get fwds(): readonly Sign[] {
    return this.f.input.history.map((s) => s.fwd);
  }

  tick(commands: readonly Command[] = []): readonly GameEvent[] {
    const result = step(this.state, commands, ctx);
    this.state = result.state;
    this.events.push(...result.events);
    this.hashes.push(hashState(this.state));
    return result.events;
  }

  /** Holds the stick and the buttons for `ticks` ticks. */
  hold([side, z]: Place, buttons: readonly Button[] = [], ticks = 2): this {
    this.tick([{ kind: 'input', fighter: PLAYER, x: (side * this.look || 0) as Sign, z, buttons: mask(buttons) }]);
    for (let i = 1; i < ticks; i++) this.tick();
    return this;
  }

  /** Plays ticks with no new input until `done`. */
  until(done: () => boolean): this {
    for (let i = 0; !done(); i++) {
      if (i === MAX_WAIT) throw new Error('the wait is too long');
      this.tick();
    }
    return this;
  }

  private of(name: GameEvent['name']): GameEvent[] {
    return this.events.filter((e) => e.name === name && e.detail.fighter === PLAYER);
  }

  get started(): unknown[] {
    return this.of('move_started').map((e) => e.detail.moveId);
  }

  /** Each new facing: -1 is the side behind the first one. */
  get turns(): number[] {
    return this.of('facing_changed').map((e) => Number(e.detail.facing) * this.look);
  }

  /** `back` of each dash. */
  get dashes(): unknown[] {
    return this.of('dash_started').map((e) => e.detail.back);
  }
}

type Case = [styleId: string, moveId: string, move: Move];

/** One case for each move on the ground with this motion. No move needs a run or meter. */
function casesOf(motion: Motion, group: Move['group']): Case[] {
  return ctx.content.styles.flatMap(({ id }) => ctx.movesByStyle.get(id)!
    .filter((m) => m.group === group && m.stance === 'ground' && m.input.motion === motion && !m.onlyFrom && m.meterCost === 0)
    .map((m): Case => [id, m.id, m]));
}

const RISES = casesOf('rise', 'special');
const QCFS = casesOf('qcf', 'special');
const CHARGES = casesOf('charge', 'special');
const COMMANDS = casesOf('forward', 'command');
const STYLES = ctx.content.styles.map((s) => s.id);
const only = <T>(value: T | undefined, what: string): T => {
  if (value === undefined) throw new Error(`the content has no ${what}`);
  return value;
};

describe('a motion that starts with the turn', () => {
  it('has cases of each kind, and the long hold is longer than a step of a motion', () => {
    for (const list of [RISES, QCFS, CHARGES, COMMANDS]) expect(list.length).toBeGreaterThan(0);
    expect(HOLD).toBeGreaterThan(motionStepTicks);
  });

  it.each(RISES)('tests 1 and 2, %s: a walk to the other side, down, down-forward with the button starts %s', (styleId, moveId, move) => {
    for (const look of [1, -1] as const) {
      for (const ticks of [HOLD, 2]) {
        const sim = new Sim(styleId, look).hold(BEHIND, [], ticks).hold(DOWN).hold(DOWN_BEHIND, move.input.buttons);
        expect(sim.started, `looks to ${look}, a hold of ${ticks} ticks`).toEqual([moveId]);
        expect(sim.turns).toEqual([-1]);
        expect(sim.f.facing).toBe(-look);
      }
    }
  });

  it.each(QCFS)('test 3, %s: a quarter turn to the other side with the button starts %s', (styleId, moveId, move) => {
    for (const look of [1, -1] as const) {
      const sim = new Sim(styleId, look).hold(DOWN).hold(DOWN_BEHIND).hold(BEHIND, move.input.buttons);
      expect(sim.started, `looks to ${look}`).toEqual([moveId]);
      expect(sim.turns).toEqual([-1]);
      expect(sim.f.facing).toBe(-look);
    }
  });

  it.each(COMMANDS)('test 4, %s: a walk to the other side and the button starts the command normal %s', (styleId, moveId, move) => {
    const sim = new Sim(styleId).hold(BEHIND, [], HOLD).hold(BEHIND, move.input.buttons);
    expect(sim.started).toEqual([moveId]);
    expect(sim.turns).toEqual([-1]);
  });

  it.each(RISES)('test 8, %s: a turn after the recovery of a move, then down, down-forward with the button starts %s', (styleId, moveId, move) => {
    const normal = only(ctx.movesByStyle.get(styleId)!.find((m) => m.group === 'normal' && m.stance === 'ground'), 'ground normal');
    const sim = new Sim(styleId).hold(REST, normal.input.buttons, 1).hold(REST, [], 1);
    sim.until(() => (sim.f.move?.frame ?? 0) > normal.startup + normal.active);
    sim.hold(BEHIND, [], 1);
    expect([sim.f.status, sim.f.facing, sim.newest.fwd]).toEqual(['move', 1, -1]);
    sim.until(() => sim.f.status !== 'move');
    expect([sim.f.facing, sim.newest.fwd]).toEqual([1, -1]);
    sim.tick(); // The first free tick.
    expect([sim.f.facing, sim.newest.fwd]).toEqual([-1, 1]);
    sim.hold(DOWN).hold(DOWN_BEHIND, move.input.buttons);
    expect(sim.started).toEqual([normal.id, moveId]);
  });
});

describe('the samples', () => {
  it('a turn changes `fwd` of the newest sample only, and no other field', () => {
    const sim = new Sim(STYLES[0]!).hold(AHEAD).hold(BEHIND, ['guard']).hold(DOWN);
    expect(sim.fwds).toEqual([1, -1, 0]);
    const before = structuredClone(sim.f.input.history);
    const { tick } = sim.state;
    sim.hold(DOWN_BEHIND, [], 1);
    expect(sim.turns).toEqual([-1]);
    expect(sim.f.input.history).toEqual([...before, { x: -1, z: 1, buttons: 0, tick, fwd: 1, stopTicks: 0 }]);
  });

  it('test 9: a warp with a turn changes no `fwd`', () => {
    const [styleId, moveId, move] = only(RISES.find(([, , m]) => m.warp?.turn), 'rise special with a turn in its warp');
    const sim = new Sim(styleId).hold(AHEAD).hold(DOWN).hold([1, 1], move.input.buttons, 1).hold(BEHIND, [], 1);
    expect(sim.started).toEqual([moveId]);
    const before = structuredClone(sim.f.input.history);
    expect(before.at(-1)).toMatchObject({ x: -1, fwd: -1 });
    sim.until(() => sim.turns.length > 0);
    expect(sim.events.some((e) => e.name === 'warped')).toBe(true);
    // The fighter looks to the side of the newest sample now, but the stick did not turn it.
    expect(sim.f.facing).toBe(-1);
    expect(sim.f.input.history).toEqual(before);
  });

  it('the reset of the training room changes no `fwd`', () => {
    const sim = new Sim(STYLES[0]!).hold(BEHIND).hold(AHEAD, ['guard']);
    expect(sim.f.facing).toBe(-1);
    const before = structuredClone(sim.f.input.history);
    expect(before.at(-1)).toMatchObject({ x: 1, fwd: -1 });
    sim.tick([{ kind: 'training-reset', dummyPlace: 'center' }]);
    expect(sim.f.facing).toBe(1);
    expect(sim.f.input.history).toEqual(before);
  });
});

describe('the two taps of a dash', () => {
  /** Two taps of 1 tick. The second press comes `gap` ticks after the first one. */
  const taps = (sim: Sim, first: Place, second: Place, gap: number, buttons: readonly Button[] = []): Sim =>
    sim.hold(first, buttons, 1).hold(REST, buttons, gap - 1).hold(second, buttons, 1);

  it.each(STYLES)('test 5, %s: two taps to the other side turn the fighter and start a dash', (styleId) => {
    for (const look of [1, -1] as const) {
      for (const gap of [2, dashTapTicks]) {
        const sim = new Sim(styleId, look).hold(BEHIND, [], 1);
        expect([sim.turns, sim.dashes]).toEqual([[-1], []]);
        sim.hold(REST, [], gap - 1).hold(BEHIND, [], 1);
        expect([sim.turns, sim.dashes], `looks to ${look}, ${gap} ticks`).toEqual([[-1], [false]]);
        expect(sim.f.vel.x * -look).toBeGreaterThan(0);
      }
      expect(taps(new Sim(styleId, look), BEHIND, BEHIND, dashTapTicks + 1).dashes).toEqual([]);
    }
  });

  it.each(STYLES)('test 6, %s: a tap to each side starts no dash', (styleId) => {
    for (const look of [1, -1] as const) {
      const twoTurns = taps(new Sim(styleId, look), BEHIND, AHEAD, 3);
      expect([twoTurns.turns, twoTurns.dashes]).toEqual([[-1, 1], []]);
      const oneTurn = taps(new Sim(styleId, look), AHEAD, BEHIND, 3);
      expect([oneTurn.turns, oneTurn.dashes]).toEqual([[-1], []]);
    }
  });

  it('two taps to the other side in flight turn the fighter and start a dash in the air', () => {
    const [styleId, moveId, move] = only(RISES.find(([, , m]) => m.buff?.flight), 'rise special with flight');
    const sim = new Sim(styleId).hold(AHEAD).hold(DOWN).hold([1, 1], move.input.buttons).hold(REST);
    expect(sim.started).toEqual([moveId]);
    sim.until(() => sim.f.status === 'air' && flightOf(sim.f, ctx) !== undefined);
    taps(sim, BEHIND, BEHIND, 3);
    expect([sim.turns, sim.dashes]).toEqual([[-1], [false]]);
    expect(sim.f.airDashTicks).toBeGreaterThan(0);
    expect(sim.f.vel.x).toBeLessThan(0);
  });
});

describe('with GRD held', () => {
  const LOCK: readonly Button[] = ['guard'];

  it.each(RISES)('test 7, %s: the inputs of test 1 turn nobody and do not start %s', (styleId, moveId, move) => {
    const sim = new Sim(styleId).hold(BEHIND, LOCK, HOLD).hold(DOWN, LOCK).hold(DOWN_BEHIND, [...LOCK, ...move.input.buttons]);
    expect(sim.turns).toEqual([]);
    expect(sim.fwds).toEqual([-1, 0, -1]);
    expect(sim.started).not.toContain(moveId);
  });

  it.each(QCFS)('test 7, %s: the inputs of test 3 turn nobody and do not start %s', (styleId, moveId, move) => {
    const sim = new Sim(styleId).hold(DOWN, LOCK).hold(DOWN_BEHIND, LOCK).hold(BEHIND, [...LOCK, ...move.input.buttons]);
    expect(sim.turns).toEqual([]);
    expect(sim.fwds).toEqual([0, -1, -1]);
    expect(sim.started).not.toContain(moveId);
  });

  it.each(STYLES)('test 7, %s: the inputs of test 5 turn nobody and start a back dash', (styleId) => {
    const sim = new Sim(styleId).hold(BEHIND, LOCK, 1).hold(REST, LOCK).hold(BEHIND, LOCK, 1);
    expect([sim.turns, sim.dashes]).toEqual([[], [true]]);
  });

  it.each(CHARGES)('test 10, %s: back held, then forward with the button starts %s', (styleId, moveId, move) => {
    for (const lock of [LOCK, []]) {
      const sim = new Sim(styleId).hold(BEHIND, LOCK, chargeTicks).hold(AHEAD, [...lock, ...move.input.buttons]);
      expect(sim.started).toEqual([moveId]);
      expect(sim.turns).toEqual([]);
    }
  });
});

describe('determinism', () => {
  it('test 11: two runs with the same inputs give the same hash on each tick', () => {
    const [styleId, moveId, move] = RISES[0]!;
    const run = (): Sim => new Sim(styleId).hold(BEHIND).hold(REST).hold(BEHIND, [], HOLD).hold(AHEAD).hold(DOWN)
      .hold([1, 1], move.input.buttons).hold(REST, [], 60);
    const [one, two] = [run(), run()];
    expect(one.started).toEqual([moveId]);
    expect(one.turns).toEqual([-1, 1]);
    expect(one.hashes).toEqual(two.hashes);
  });
});
