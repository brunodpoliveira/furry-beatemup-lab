// A move can need a step of mass, and its start can cost points (GDD, section 7: "The mass").
// Proposal, not confirmed by Bruno: each rule and each number.
import { describe, expect, it } from 'vitest';
import type { Button, Move, Style } from '../src/content/schema.ts';
import {
  BUTTON_ORDER, createGame, DUMMY, hurtBox, makeContext, PLAYER, step,
  type Command, type FighterState, type GameEvent, type GameState, type StepContext,
} from '../src/core/index.ts';
import { massBundle, seriesBundle, testFighter, testMass } from './helpers/bundle.ts';

const X = 60000;

const input = (x: -1 | 0 | 1, z: -1 | 0 | 1, ...buttons: Button[]): Command => ({
  kind: 'input', fighter: PLAYER, x, z, buttons: buttons.reduce((m, b) => m | (1 << BUTTON_ORDER.indexOf(b)), 0),
});

/** The test bundle for the mass, with other values in one move. */
const contextWith = (id: string, change: Partial<Move>): StepContext => makeContext(massBundle((m) => (m.id === id ? { ...m, ...change } : m)));

interface Options {
  context?: StepContext;
  mass?: number;
  meter?: number;
  easy?: boolean;
}

/** Plays real inputs through `step`. The player looks to the right. The dummy stands 6000 before it. */
class Sim {
  state: GameState;
  readonly events: GameEvent[] = [];
  private readonly ctx: StepContext;

  constructor({ context = makeContext(massBundle()), mass = 0, meter = 0, easy = false }: Options = {}) {
    this.ctx = context;
    this.state = createGame({ seed: 1, playerMeter: meter, playerInputMode: easy ? 'easy' : 'manual' }, context);
    this.f.pos.x = X;
    this.state.fighters[DUMMY]!.pos.x = X + 6000;
    this.f.mass = mass;
  }

  get f(): FighterState {
    return this.state.fighters[PLAYER]!;
  }

  /** The ids of the moves that started. */
  get started(): unknown[] {
    return this.all('move_started').map((d) => d.moveId);
  }

  tick(...commands: Command[]): GameEvent[] {
    const { state, events } = step(this.state, commands, this.ctx);
    this.state = state;
    this.events.push(...events);
    return events;
  }

  wait(ticks: number): this {
    for (let i = 0; i < ticks; i++) this.tick();
    return this;
  }

  /** One press of these buttons, and the release on the next tick. */
  press(...buttons: Button[]): this {
    this.tick(input(0, 0, ...buttons));
    this.tick(input(0, 0));
    return this;
  }

  /** The motion down, down-back, back with this button. The guard button holds the facing. Returns the events of the press. */
  qcb(button: Button): GameEvent[] {
    this.tick(input(0, 1, 'guard'));
    this.tick(input(-1, 1, 'guard'));
    const events = this.tick(input(-1, 0, 'guard', button));
    this.tick(input(0, 0));
    return events;
  }

  all(name: GameEvent['name']): GameEvent['detail'][] {
    return detailsOf(this.events, name);
  }
}

function detailsOf(events: readonly GameEvent[], name: GameEvent['name']): GameEvent['detail'][] {
  return events.filter((e) => e.name === name).map((e) => e.detail);
}

describe('a move with minStep', () => {
  it.each([[0, false], [1, false], [2, true], [4, true]])('at %i points: that it starts is %s, and it takes no points', (mass, starts) => {
    const sim = new Sim({ mass });
    sim.qcb('mp');
    sim.wait(30);
    expect(sim.started).toEqual(starts ? ['g-gate'] : []);
    expect([sim.f.mass, sim.all('mass_changed')]).toEqual([mass, []]);
  });

  it('starts nothing from a cancel under its step, and starts at its step', () => {
    const cancel = (mass: number): unknown[] => {
      const sim = new Sim({ mass }).press('lp').wait(5);
      expect(sim.all('hit')).toHaveLength(1);
      sim.qcb('mp');
      return sim.wait(10).started;
    };
    expect([cancel(1), cancel(2)]).toEqual([['t-jab'], ['t-jab', 'g-gate']]);
  });
});

describe('a move with a cost', () => {
  it('takes its points one time, on the tick of its start', () => {
    const sim = new Sim({ mass: 1 });
    const events = sim.qcb('hp');
    const cost = { fighter: PLAYER, from: 1, to: 0, cause: 'cost', stepFrom: 1, stepTo: 1, moveId: 'g-cost' };
    expect(detailsOf(events, 'move_started')).toMatchObject([{ moveId: 'g-cost' }]);
    expect(detailsOf(events, 'mass_changed')).toEqual([cost]);
    sim.wait(40);
    expect([sim.f.mass, sim.all('mass_changed')]).toEqual([0, [cost]]);
  });

  it('does not start with fewer points. A move with a lower priority can start from the same press', () => {
    const at = (mass: number): unknown[] => {
      const sim = new Sim({ context: contextWith('g-cost', { mass: { cost: 3 } }), mass });
      sim.qcb('hp');
      sim.wait(10);
      return [...sim.started, sim.f.mass, sim.all('mass_changed').length];
    };
    expect([at(0), at(2), at(3), at(6)]).toEqual([['t-hook', 0, 0], ['t-hook', 2, 0], ['g-cost', 0, 1], ['g-cost', 3, 1]]);
  });

  it('gives no points back when a move with more buttons replaces it', () => {
    const context = contextWith('t-beam', { input: { motion: 'qcb', buttons: ['hp', 'hk'] } });
    const sim = new Sim({ context, mass: 2, meter: 1000 });
    sim.qcb('hp');
    sim.tick(input(0, 0, 'hk'));
    expect(sim.started).toEqual(['g-cost', 't-beam']);
    expect(sim.all('move_ended')).toMatchObject([{ moveId: 'g-cost', reason: 'replace' }]);
    expect([sim.f.mass, sim.all('mass_changed').length]).toEqual([1, 1]);
  });
});

describe('a move with minStep and a cost', () => {
  it('starts at 2 points, plays to its end at step 1, and does not start again', () => {
    const context = makeContext(massBundle());
    const sim = new Sim({ context, mass: 2 });
    const width = (): number => {
      const { x0, x1 } = hurtBox(sim.f, context);
      return x1 - x0;
    };
    expect(width()).toBe(6500);
    const events = sim.qcb('hk');
    expect(detailsOf(events, 'mass_changed')).toMatchObject([{ from: 2, to: 1, cause: 'cost', stepFrom: 2, stepTo: 1, moveId: 'g-both' }]);
    expect([sim.f.status, width()]).toEqual(['move', 5000]);
    sim.wait(30);
    // Startup 4, active 3 and recovery 7.
    expect(sim.all('move_ended')).toEqual([{ fighter: PLAYER, moveId: 'g-both', frames: 14, reason: 'done' }]);
    sim.qcb('hk');
    sim.wait(30);
    expect([sim.started, sim.f.mass]).toEqual([['g-both'], 1]);
  });

  it('needs the two: with only the points or only the step, it does not start', () => {
    const at = (mass: NonNullable<Move['mass']>, points: number): unknown[] => {
      const sim = new Sim({ context: contextWith('g-both', { mass }), mass: points });
      sim.qcb('hk');
      return sim.wait(10).started;
    };
    expect([at({ minStep: 3, cost: 1 }, 3), at({ minStep: 2, cost: 4 }, 3), at({ minStep: 2, cost: 4 }, 4)]).toEqual([[], [], ['g-both']]);
  });
});

describe('the easy inputs', () => {
  const easy: Style['easy'] = {
    ground: { special: { neutral: 'g-gate' }, hyper: {}, auto: ['t-jab', 'g-cost'] }, air: { special: {}, hyper: {}, auto: [] },
  };
  const bundle = massBundle();
  const context = makeContext({ ...bundle, styles: bundle.styles.map((s) => (s.id === 'brawler' ? { ...s, easy } : s)) });
  const sim = (mass: number): Sim => new Sim({ context, mass, easy: true });

  it('of a chord start a move only at its step', () => {
    expect(sim(1).press('mp', 'hp').wait(10).started).not.toContain('g-gate');
    expect(sim(2).press('mp', 'hp').wait(10).all('move_started')).toMatchObject([{ moveId: 'g-gate', easy: 'special' }]);
  });

  it('of the auto list start a move only with its points, and it pays', () => {
    const twoPresses = (mass: number): Sim => sim(mass).press('lp').wait(5).press('lp').wait(8);
    expect(twoPresses(0).started).toEqual(['t-jab']);
    const paid = twoPresses(1);
    expect(paid.all('move_started')).toMatchObject([{ moveId: 't-jab' }, { moveId: 'g-cost', easy: 'auto' }]);
    expect(paid.all('mass_changed')).toMatchObject([{ from: 1, to: 0, cause: 'cost', moveId: 'g-cost' }]);
  });
});

describe('a hyper with mass data', () => {
  const fighters = [testFighter('fox', { mass: testMass() }), testFighter('dummy', { mass: testMass() })];
  const context = makeContext(seriesBundle((m) => (m.id === 's-chop' ? { ...m, mass: { minStep: 2, cost: 1 } } : m), fighters));
  const play = (mass: number, meter: number): Sim => {
    const sim = new Sim({ context, mass, meter });
    sim.tick(input(0, 1));
    sim.tick(input(1, 1));
    sim.tick(input(1, 0, 'lp', 'mp'));
    return sim;
  };

  it('pays the meter and the mass one time, and the later part of the series starts under the step', () => {
    const sim = play(2, 1000);
    expect(sim.all('meter_changed')).toMatchObject([{ from: 1000, to: 0, cause: 'cost' }]);
    sim.wait(110);
    expect(sim.started).toEqual(['s-chop', 's-chop-2']);
    expect(sim.all('mass_changed')).toMatchObject([{ from: 2, to: 1, cause: 'cost', stepTo: 1, moveId: 's-chop' }]);
  });

  it('gives meter_short only when the meter alone is too low', () => {
    expect(play(2, 0).all('meter_short')).toMatchObject([{ moveId: 's-chop' }]);
    for (const meter of [0, 1000]) {
      const sim = play(1, meter);
      expect(sim.all('meter_short')).toEqual([]);
      expect(sim.started).not.toContain('s-chop');
      expect([sim.f.meter, sim.f.mass]).toEqual([meter, 1]);
    }
  });
});
