// The stick press that turns a fighter reads as forward (GDD, section 5, "Facing"). The tests play the real content through `step`.
import { describe, expect, it } from 'vitest';
import { PLANE_BUTTONS, type Button, type Motion, type Move } from '../src/content/schema.ts';
import {
  BUTTON_ORDER, createGame, DUMMY, flightOf, PLAYER, step,
  type Command, type Facing, type FighterState, type GameEvent, type GameState, type InputSample, type Sign,
} from '../src/core/index.ts';
import { loadContext } from './helpers/context.ts';
import { noteState, withHashes } from './helpers/state-check.ts';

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

  /** For a move that needs mass, the fighter gets the most points that it can have. */
  constructor(styleId: string, look: Facing = 1, move?: Move) {
    const fighter = ctx.content.fighters.find((f) => f.styleId === styleId);
    if (!fighter) throw new Error(`no fighter has the style ${styleId}`);
    this.state = createGame({ seed: 1, playerFighter: fighter.id }, ctx);
    if (move?.mass) this.f.mass = fighter.mass!.max;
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
    noteState(this.state, this.hashes);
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
        const sim = new Sim(styleId, look, move).hold(BEHIND, [], ticks).hold(DOWN).hold(DOWN_BEHIND, move.input.buttons);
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
    const sim = new Sim(styleId, 1, move).hold(REST, normal.input.buttons, 1).hold(REST, [], 1);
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
    const sim = new Sim(styleId, 1, move).hold(BEHIND, LOCK, HOLD).hold(DOWN, LOCK).hold(DOWN_BEHIND, [...LOCK, ...move.input.buttons]);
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

describe('an attack press with the stick on the other side', () => {
  const LOOKS: readonly Facing[] = [1, -1];
  const NORMAL_BUTTON: Button = 'lp';
  /** The move that a free fighter with no motion starts with this button. */
  const normalOf = (styleId: string): Move => only(ctx.movesByStyle.get(styleId)!.find((m) => m.group === 'normal' && m.stance === 'ground'
    && m.input.motion === 'none' && !m.onlyFrom && m.input.buttons.length === 1 && m.input.buttons[0] === NORMAL_BUTTON), 'normal with lp');
  const names = (events: readonly GameEvent[]): string[] => events
    .filter((e) => e.detail.fighter === PLAYER && (e.name === 'facing_changed' || e.name === 'move_started')).map((e) => e.name);

  it.each(STYLES)('%s: the fighter turns first, and the move goes to the side of the stick', (styleId) => {
    for (const look of LOOKS) {
      const sim = new Sim(styleId, look).hold(BEHIND, [NORMAL_BUTTON], 1);
      expect(names(sim.events)).toEqual(['facing_changed', 'move_started']);
      expect([sim.f.facing, sim.f.status, sim.newest.fwd]).toEqual([-look, 'move', 1]);
    }
  });

  it.each(COMMANDS)('%s: the stick to the other side and the button on one tick start the command normal %s', (styleId, moveId, move) => {
    for (const look of LOOKS) {
      const sim = new Sim(styleId, look).hold(BEHIND, move.input.buttons, 1);
      expect([sim.started, sim.turns, sim.f.facing]).toEqual([[moveId], [-1], -look]);
    }
  });

  it.each(STYLES)('%s: with fast presses, the fighter turns on its first free tick', (styleId) => {
    for (const look of LOOKS) {
      for (const inputMode of ['manual', 'easy'] as const) {
        for (const gap of [6, 8, 10, 12, 14]) {
          const sim = new Sim(styleId, look);
          sim.f.inputMode = inputMode;
          sim.hold(REST, [NORMAL_BUTTON], 1);
          let free = false;
          for (let i = 1; !free; i++) {
            if (i === MAX_WAIT) throw new Error('the fighter is never free');
            free = sim.f.status === 'neutral';
            expect(sim.turns).toEqual([]);
            // One press each `gap` ticks. The button is down for 2 ticks.
            sim.hold(BEHIND, i % gap < 2 ? [NORMAL_BUTTON] : [], 1);
          }
          expect([sim.turns, sim.f.facing], `looks to ${look}, ${inputMode}, a press each ${gap} ticks`).toEqual([[-1], -look]);
        }
      }
    }
  });

  it.each(STYLES)('%s: the held guard button locks the facing', (styleId) => {
    for (const look of LOOKS) {
      const sim = new Sim(styleId, look).hold(BEHIND, ['guard', NORMAL_BUTTON], 1);
      expect([sim.started, sim.turns, sim.f.facing]).toEqual([[normalOf(styleId).id], [], look]);
    }
  });

  it.each(PLANE_BUTTONS)('a press of %s is no attack press: the fighter turns in its movement, as with no press', (button) => {
    for (const look of LOOKS) {
      // The guard button goes up on the tick of the turn. The movement ends the guard first, and a turn before a move comes before that.
      // The fighter stands on the last plane of that side, so the press starts no plane change and the fighter stays free.
      const eventsWith = (buttons: readonly Button[]): string[] => {
        const sim = new Sim('brawler', look);
        sim.f.pos.z = rules.planes.zTmm.at(button === 'plane-back' ? 0 : -1)!;
        sim.hold(REST, ['guard']);
        const before = sim.events.length;
        sim.hold(BEHIND, buttons, 1);
        expect([sim.turns, sim.f.facing]).toEqual([[-1], -look]);
        return sim.events.slice(before).map((e) => e.name);
      };
      expect(eventsWith([])).toEqual(['status_changed', 'facing_changed']);
      expect(eventsWith([button])).toEqual(['plane_change_refused', ...eventsWith([])]);
      expect(eventsWith([NORMAL_BUTTON])[0]).toBe('facing_changed');
      // A press that starts a plane change makes no turn at all.
      const change = new Sim('brawler', look).hold(BEHIND, [button], 1);
      expect([change.f.status, change.turns, change.f.facing]).toEqual(['plane', [], look]);
    }
  });

  it.each(STYLES)('%s: a dash, a run and a back dash do not turn before the move', (styleId) => {
    for (const look of LOOKS) {
      const dash = new Sim(styleId, look).hold(AHEAD, [], 1).hold(REST, [], 1).hold(AHEAD, [], 1);
      expect([dash.f.status, dash.dashes]).toEqual(['dash', [false]]);
      dash.hold(BEHIND, [NORMAL_BUTTON], 1);
      expect([dash.f.status, dash.turns, dash.f.facing]).toEqual(['move', [], look]);

      const back = new Sim(styleId, look).hold(BEHIND, ['guard'], 1).hold(REST, ['guard'], 1).hold(BEHIND, ['guard'], 1);
      expect([back.f.status, back.dashes]).toEqual(['backdash', [true]]);
      back.hold(BEHIND, [NORMAL_BUTTON], 1);
      expect([back.f.status, back.turns, back.started]).toEqual(['backdash', [], []]);
    }
  });

  it.each(STYLES)('%s: a chord that replaces a normal keeps the facing', (styleId) => {
    const [first, second] = rules.easy.special;
    for (const look of LOOKS) {
      const sim = new Sim(styleId, look);
      sim.f.inputMode = 'easy';
      sim.hold(REST, [first], 1).hold(BEHIND, [first, second], 1);
      expect(sim.events.filter((e) => e.name === 'move_ended').map((e) => e.detail.reason)).toEqual(['replace']);
      expect([sim.started.length, sim.turns, sim.f.facing]).toEqual([2, [], look]);
    }
  });

  it.each(['manual', 'easy'] as const)('%s: a cancel or a step of the auto list keeps the facing', (inputMode) => {
    let cancels = 0;
    for (const look of LOOKS) {
      for (const styleId of STYLES) {
        const first = normalOf(styleId);
        const next = ctx.movesByStyle.get(styleId)!.find((m) => m.group === 'normal' && m.stance === 'ground' && m.input.buttons.length === 1
          && m.input.motion === 'none' && !m.onlyFrom && (m.chainStep ?? 0) > (first.chainStep ?? 0));
        const chain = first.cancels.find((c) => c.into === 'chain' && c.on.includes('hit'));
        if (!next || !chain) continue;
        const sim = new Sim(styleId, look);
        sim.f.inputMode = inputMode;
        sim.hold(REST, [NORMAL_BUTTON], 1).hold(REST, [], 1);
        sim.until(() => (sim.f.move?.frame ?? 0) >= chain.fromFrame);
        // The dummy is far away, so the test gives the result of the hit.
        sim.f.move!.result = 'hit';
        sim.hold(BEHIND, inputMode === 'easy' ? [NORMAL_BUTTON] : next.input.buttons, 1);
        if (sim.started.length === 1) continue; // The table of the style has no next step for this move.
        cancels += 1;
        expect(sim.events.filter((e) => e.name === 'move_started').at(-1)?.detail.cancelOf).toBe(first.id);
        expect([sim.turns, sim.f.facing], styleId).toEqual([[], look]);
      }
    }
    expect(cancels).toBeGreaterThanOrEqual(LOOKS.length * STYLES.length / 2);
  });
});

describe('determinism', () => {
  it('test 11: two runs with the same inputs give the same hash on each tick', () => {
    const [styleId, moveId, move] = RISES[0]!;
    const run = (): Sim => new Sim(styleId).hold(BEHIND).hold(REST).hold(BEHIND, [], HOLD).hold(AHEAD).hold(DOWN)
      .hold([1, 1], move.input.buttons).hold(REST, [], 60);
    const [one, two] = [withHashes(run), withHashes(run)];
    expect(one.started).toEqual([moveId]);
    expect(one.turns).toEqual([-1, 1]);
    expect(one.hashes).toEqual(two.hashes);
  });
});
