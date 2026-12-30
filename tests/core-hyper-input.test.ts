// The input of a hyper: one quarter circle and two buttons, and the event for a meter that is too low (GDD, section 7).
import { describe, expect, it } from 'vitest';
import { checkContent } from '../src/content/check.ts';
import type { Button } from '../src/content/schema.ts';
import {
  BUTTON_ORDER, createGame, DUMMY, makeContext, PLAYER, step,
  type ActiveMove, type Command, type Facing, type FighterState, type GameConfig, type GameEvent, type GameState, type Sign, type StepContext,
} from '../src/core/index.ts';
import { loadContext } from './helpers/context.ts';
import { hyperBundle, leechBundle, testFighter, testMove } from './helpers/bundle.ts';
import { noteState, withHashes } from './helpers/state-check.ts';

const ctx = makeContext(hyperBundle());
const { multiPressTicks } = ctx.content.rules.input;
const LATE = [1, 2, 3];

class Sim {
  state: GameState;
  readonly events: GameEvent[] = [];
  readonly hashes: string[] = [];
  private readonly ctx: StepContext;

  constructor(context: StepContext = ctx, config: Partial<GameConfig> = {}, facing: Facing = 1) {
    this.ctx = context;
    this.state = createGame({ seed: 1, playerMeter: 3000, ...config }, context);
    this.f.facing = facing;
  }

  get f(): FighterState {
    return this.state.fighters[PLAYER]!;
  }

  get move(): ActiveMove {
    if (!this.f.move) throw new Error('no move plays');
    return this.f.move;
  }

  run(...commands: Command[]): void {
    const result = step(this.state, commands, this.ctx);
    this.state = result.state;
    this.events.push(...result.events);
    noteState(this.state, this.hashes);
  }

  tick(count = 1): void {
    for (let i = 0; i < count; i++) this.run();
  }

  /** Sets the held input, then plays one tick. `fwd` is relative to the facing. */
  hold(fwd: Sign, z: Sign, ...buttons: Button[]): void {
    const mask = buttons.reduce((m, b) => m | (1 << BUTTON_ORDER.indexOf(b)), 0);
    this.run({ kind: 'input', fighter: PLAYER, x: (fwd * this.f.facing || 0) as Sign, z, buttons: mask });
  }

  press(...buttons: Button[]): void {
    this.hold(0, 0, ...buttons);
  }

  qcf(): void {
    this.hold(0, 1);
    this.hold(1, 1);
    this.hold(1, 0);
  }

  rise(): void {
    this.hold(1, 0);
    this.hold(0, 1);
    this.hold(1, 1);
  }

  /** Presses `first`, then `second` too, `late` ticks after it. */
  pair(first: Button, second: Button, late: number): void {
    if (late === 0) return this.press(first, second);
    this.press(first);
    this.tick(late - 1);
    this.press(first, second);
  }

  /** Starts the normal of this button. Then it is on a frame that can cancel, and it has a hit. */
  hitWith(button: Button): void {
    this.press(button);
    while (this.move.frame < 5) this.tick();
    this.move.result = 'hit';
  }

  all(name: GameEvent['name']): GameEvent[] {
    return this.events.filter((e) => e.name === name && e.detail.fighter === PLAYER);
  }

  started(): unknown[] {
    return this.all('move_started').map((e) => e.detail.moveId);
  }
}

it('the test content passes the content check', () => {
  expect(checkContent({ ...hyperBundle() }).problems).toEqual([]);
});

describe('one quarter circle and two buttons', () => {
  it.each([1, -1] as const)('on one tick start the hyper, facing %i', (facing) => {
    for (const [a, b, id, cost, freeze] of [['lp', 'mp', 'h-strike', 1000, 30], ['lk', 'mk', 'h-grab', 1000, 30], ['hp', 'hk', 'h-strong', 2000, 45]] as const) {
      const sim = new Sim(ctx, {}, facing);
      sim.qcf();
      sim.press(a, b);
      expect(sim.all('move_started').map((e) => e.detail)).toEqual([{ fighter: PLAYER, moveId: id, cancelOf: null }]);
      expect(sim.all('motion_read').map((e) => e.detail)).toEqual([{ fighter: PLAYER, motion: 'qcf', moveId: id }]);
      expect(sim.all('freeze_started').map((e) => e.detail)).toEqual([{ fighter: PLAYER, moveId: id, ticks: freeze }]);
      expect(sim.f.meter).toBe(3000 - cost);
    }
  });

  it.each(LATE)('start the special, and the hyper replaces it, when the second button comes %i ticks later', (late) => {
    for (const [first, second, special] of [['lp', 'mp', 't-shot'], ['mp', 'lp', 'h-palm']] as const) {
      const sim = new Sim();
      sim.qcf();
      sim.pair(first, second, late);
      const [start, hyper] = sim.all('move_started');
      expect(sim.started()).toEqual([special, 'h-strike']);
      expect(hyper!.time - start!.time).toBe(late);
      const names = ['move_started', 'move_ended'];
      expect(sim.events.filter((e) => names.includes(e.name)).map((e) => e.name)).toEqual(['move_started', 'move_ended', 'move_started']);
      expect(sim.all('move_ended').map((e) => e.detail)).toEqual([{ fighter: PLAYER, moveId: special, frames: late, reason: 'replace' }]);
      expect(sim.all('freeze_started')).toHaveLength(1);
      expect(sim.move).toMatchObject({ moveId: 'h-strike', frame: 1, buttons: ['lp', 'mp'] });
      sim.tick(100);
      expect(sim.started()).toEqual([special, 'h-strike']);
      expect(sim.f.meter).toBe(2000);
    }
  });

  it('let the special play on when the second button comes 4 ticks later', () => {
    const sim = new Sim();
    sim.qcf();
    sim.pair('lp', 'mp', multiPressTicks + 1);
    sim.tick(20);
    expect(sim.started()).toEqual(['t-shot']);
    expect(sim.move.moveId).toBe('t-shot');
    expect(sim.f.meter).toBe(3000);
  });
});

describe('the second button in a cancel', () => {
  it.each([0, ...LATE])('starts the hyper after a normal that can cancel into it, %i ticks late', (late) => {
    const sim = new Sim();
    sim.hitWith('lp');
    sim.press();
    sim.qcf();
    sim.pair('lp', 'mp', late);
    expect(sim.started()).toEqual(late === 0 ? ['t-jab', 'h-strike'] : ['t-jab', 't-shot', 'h-strike']);
    expect(sim.move.openGroups).toEqual(['command', 'special', 'hyper']);
    // The chain of the first normal stays.
    expect(sim.f.chainUsed).toEqual(['t-jab']);
  });

  it.each(LATE)('starts no hyper after a normal that can cancel into a special only, %i ticks late', (late) => {
    const sim = new Sim();
    sim.hitWith('hk');
    sim.press();
    sim.qcf();
    sim.pair('lp', 'mp', late);
    expect(sim.move).toMatchObject({ moveId: 't-shot', openGroups: ['special'] });
    sim.tick(10);
    expect(sim.started()).toEqual(['h-poke', 't-shot']);
    expect(sim.all('meter_short')).toEqual([]);
  });

  it.each(LATE)('starts a hyper of the type "grab" from a free status, and not after a cancel, %i ticks late', (late) => {
    const free = new Sim();
    free.qcf();
    free.pair('lk', 'mk', late);
    expect(free.started()).toEqual(['t-rush', 'h-grab']);

    const cancel = new Sim();
    cancel.hitWith('lp');
    cancel.press();
    cancel.qcf();
    cancel.pair('lk', 'mk', late);
    cancel.tick(5);
    expect(cancel.started()).toEqual(['t-jab', 't-rush']);
    expect(cancel.move.openGroups).toContain('hyper');
  });

  it('starts no move of the run after a cancel', () => {
    const pair = testMove({
      id: 'x-run-pair', name: 'Run pair', group: 'special', strength: 'special', onlyFrom: 'run', input: { motion: 'none', buttons: ['lp', 'mp'] }, chainStep: null, cancels: [],
    });
    const runs = makeContext(hyperBundle([pair], [testFighter('fox', { movement: { run: { jumpSpeedX: 900 } } }), testFighter('dummy')]));
    const run = (): Sim => {
      const sim = new Sim(runs);
      sim.f.pos.x = 20000;
      sim.hold(1, 0);
      sim.press();
      sim.hold(1, 0);
      sim.hold(1, 0, 'lp');
      expect(sim.f.moveFromRun).toBe(1);
      return sim;
    };
    const free = run();
    free.hold(1, 0, 'lp', 'mp');
    expect(free.started()).toEqual(['t-jab', 'x-run-pair']);

    const cancel = run();
    while (cancel.move.frame < 5) cancel.tick();
    cancel.move.result = 'hit';
    cancel.press();
    cancel.qcf();
    cancel.f.meter = 0;
    cancel.pair('lp', 'mp', 1);
    expect(cancel.started()).toEqual(['t-jab', 't-shot']);
  });
});

describe('the throw', () => {
  it.each(LATE)('replaces a light normal from a free status, %i ticks late', (late) => {
    const sim = new Sim();
    sim.pair('lp', 'lk', late);
    expect(sim.started()).toEqual(['t-jab', 't-throw']);
  });

  it('replaces no normal of a chain, and no special', () => {
    const low = testMove({ id: 'x-low', input: { motion: 'none', buttons: ['lk'] }, chainStep: 2 });
    const chain = new Sim(makeContext(hyperBundle([low])));
    chain.hitWith('lp');
    chain.press();
    chain.pair('lk', 'lp', 1);
    chain.tick(3);
    expect(chain.started()).toEqual(['t-jab', 'x-low']);

    const special = new Sim();
    special.qcf();
    special.pair('lp', 'lk', 1);
    special.tick(3);
    expect(special.started()).toEqual(['t-shot']);
  });
});

describe('the buttons of the player count, and not those in the data of the move', () => {
  it('a hyper replaces a lent move of a borrow', () => {
    const base = leechBundle();
    const hyper = testMove({
      id: 'x-hyper', name: 'Rise hyper', group: 'hyper', strength: 'hyper', input: { motion: 'rise', buttons: ['lk', 'mk'] }, chainStep: null, cancels: [], freezeTicks: 30, meterCost: 1000,
    });
    const borrow = makeContext({
      ...base, moves: [...base.moves, hyper], styles: base.styles.map((s) => (s.id === 'brawler' ? { ...s, moves: [...s.moves, hyper.id] } : s)),
    });
    const sim = new Sim(borrow);
    sim.f.buff = { move: base.moves.findIndex((m) => m.id === 'w-light'), ticksLeft: 200, style: base.styles.findIndex((s) => s.id === 'lender') };
    sim.rise();
    sim.pair('lk', 'mk', 2);
    // The input of the lent shot has `lp`, and the player pressed `lk`.
    expect(borrow.moveById.get('l-shot')!.input.buttons).toEqual(['lp']);
    expect(sim.started()).toEqual(['l-shot', 'x-hyper']);
  });
});

describe('a hyper with too little meter', () => {
  it.each([0, ...LATE])('gives one meter_short and the special, with the second button %i ticks late', (late) => {
    for (const playerMeter of [0, 999]) {
      const sim = new Sim(ctx, { playerMeter });
      sim.qcf();
      sim.pair('lp', 'mp', late);
      sim.tick(20);
      expect(sim.all('meter_short').map((e) => e.detail)).toEqual([{ fighter: PLAYER, moveId: 'h-strike', meter: playerMeter, cost: 1000 }]);
      expect(sim.all('meter_short')[0]!.time - sim.all('move_started')[0]!.time).toBe(late);
      expect(sim.all('freeze_started')).toEqual([]);
      expect(sim.all('meter_changed')).toEqual([]);
      expect(sim.started()).toEqual(['t-shot']);
    }
  });

  it('gives one event for buttons that stay down for 6 ticks', () => {
    const sim = new Sim(ctx, { playerMeter: 0 });
    sim.qcf();
    // The second press is in the buffer, and the special can still be replaced: the core reads the input again on each tick.
    sim.press('lp');
    for (let i = 0; i < 6; i++) sim.press('lp', 'mp');
    expect(sim.all('meter_short')).toHaveLength(1);
  });

  it('gives a second event for a second input 30 ticks later, with the cost of that hyper', () => {
    const sim = new Sim(ctx, { playerMeter: 1000 });
    for (let i = 0; i < 2; i++) {
      sim.qcf();
      sim.press('hp', 'hk');
      sim.press();
      sim.tick(26);
    }
    const events = sim.all('meter_short');
    const detail = { fighter: PLAYER, moveId: 'h-strong', meter: 1000, cost: 2000 };
    expect(events.map((e) => e.detail)).toEqual([detail, detail]);
    expect(events[1]!.time - events[0]!.time).toBeGreaterThanOrEqual(30);
    expect(sim.started()).toEqual(['h-quick', 'h-quick']);
  });

  it('gives no event with no motion, with one button, or with the meter that the hyper needs', () => {
    const none = new Sim(ctx, { playerMeter: 0 });
    none.press('lp', 'mp');
    const one = new Sim(ctx, { playerMeter: 0 });
    one.qcf();
    one.press('lp');
    const full = new Sim(ctx, { playerMeter: 1000 });
    full.qcf();
    full.press('lp', 'mp');
    for (const sim of [none, one, full]) {
      sim.tick(40);
      expect(sim.all('meter_short')).toEqual([]);
    }
    expect(full.started()).toEqual(['h-strike']);
  });

  it('gives one event for the chord of the easy mode', () => {
    const real = loadContext();
    const [a, b] = real.content.rules.easy.hyper;
    for (const late of [0, ...LATE]) {
      const sim = new Sim(real, { playerFighter: 'fox', playerInputMode: 'easy', playerMeter: 0 });
      sim.pair(a, b, late);
      sim.tick(20);
      const moveId = real.styleById.get('brawler')!.easy!.ground.hyper.neutral;
      expect(sim.all('meter_short').map((e) => e.detail), `${late}`).toEqual([{ fighter: PLAYER, moveId, meter: 0, cost: 1000 }]);
      expect(sim.all('freeze_started')).toEqual([]);
    }
  });

  it('starts again after a reset of the room', () => {
    const sim = new Sim(ctx, { playerMeter: 0 });
    expect(sim.f.meterShortTick).toBe(-1);
    sim.qcf();
    sim.press('lp', 'mp');
    expect(sim.f.meterShortTick).toBe(3);
    sim.run({ kind: 'training-reset', dummyPlace: 'center' });
    expect(sim.f.meterShortTick).toBe(-1);
  });
});

describe('determinism', () => {
  it.each([0, 1000, 3000])('two runs with the same inputs and a meter of %i have the same hash on each tick', (playerMeter) => {
    const play = (): Sim => {
      const sim = new Sim(ctx, { playerMeter, dummyControl: 'player' });
      sim.state.fighters[DUMMY]!.pos.x = sim.f.pos.x + 6000;
      for (const [a, b] of [['lp', 'mp'], ['lk', 'mk'], ['hp', 'hk']] as const) {
        sim.qcf();
        sim.pair(a, b, 2);
        sim.press();
        sim.tick(120);
      }
      return sim;
    };
    const first = withHashes(play);
    // The three hypers cost 4000 points, so each start meter is too low for one of them or more.
    expect(first.all('meter_short').length).toBeGreaterThan(0);
    expect(first.all('freeze_started').length > 0).toBe(playerMeter > 0);
    expect(withHashes(play).hashes).toEqual(first.hashes);
  });
});
