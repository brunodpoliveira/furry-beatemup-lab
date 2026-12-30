// A grab feeds its attacker, a knockdown takes mass, and the step scales the box and the hold point of a grab (GDD, section 7:
// "The mass"). Proposal, not confirmed by Bruno: each rule and each number.
import { describe, expect, it } from 'vitest';
import type { BodyType, Button, ContentBundle, FighterDef, Grab, Move } from '../src/content/schema.ts';
import {
  BUTTON_ORDER, createGame, DUMMY, hurtBox, makeContext, PLAYER, step,
  type Command, type Facing, type FighterState, type GameEvent, type GameState, type StepContext,
} from '../src/core/index.ts';
import { massBundle, testFighter, testHit, testMass } from './helpers/bundle.ts';

const X = 60000;
const MIDDLE = 15000;
const HOLD_TICKS = 20;

const setMass = (mass: number, fighter = PLAYER): Command => ({ kind: 'set-mass', fighter, mass });
const input = (fighter: number, x: -1 | 0 | 1, z: -1 | 0 | 1, ...buttons: Button[]): Command => ({
  kind: 'input', fighter, x, z, buttons: buttons.reduce((m, b) => m | (1 << BUTTON_ORDER.indexOf(b)), 0),
});

const fox = (overrides: Partial<FighterDef> = {}): FighterDef => testFighter('fox', { mass: testMass(), ...overrides });
/** The player is `fox`. The dummy has no mass data, if the test does not give another fighter. */
const contextOf = (change?: (m: Move) => Move, fighters: ContentBundle['fighters'] = [fox()]): StepContext =>
  makeContext(massBundle(change, fighters.length === 1 ? [...fighters, testFighter('dummy', { styleId: 'plain' })] : fighters));
/** The throw (LP + LK) has this grab. Its first active frame is 5 ticks after the press. */
const grabContext = (grab: Omit<Grab, 'damage' | 'holdTicks'>, fighters?: ContentBundle['fighters']): StepContext =>
  contextOf((m) => (m.id === 't-throw' ? { ...m, grab: { damage: 0, holdTicks: HOLD_TICKS, ...grab } } : m), fighters);
const THROW_TICK = 5;

/** Plays real inputs through `step`. The dummy has the control `player`, so the two fighters take inputs. */
class Sim {
  state: GameState;
  readonly events: GameEvent[] = [];
  private readonly ctx: StepContext;

  constructor(options: { context?: StepContext; gap?: number; facing?: Facing; mass?: number; dummyFighter?: string; dummyMass?: number } = {}) {
    const { context = contextOf(), gap = 6000, facing = 1, mass = 0, dummyFighter = 'dummy', dummyMass = 0 } = options;
    this.ctx = context;
    this.state = createGame({ seed: 1, dummyFighter, dummyControl: 'player' }, context);
    this.f.pos = { x: X, y: 0, z: MIDDLE };
    this.f.facing = facing;
    this.dummy.pos = { x: X + facing * gap, y: 0, z: MIDDLE };
    this.dummy.facing = facing === 1 ? -1 : 1;
    this.f.mass = mass;
    this.dummy.mass = dummyMass;
  }

  get f(): FighterState {
    return this.state.fighters[PLAYER]!;
  }

  get dummy(): FighterState {
    return this.state.fighters[DUMMY]!;
  }

  /** Plays one tick with these commands. Returns its events. */
  tick(...commands: Command[]): GameEvent[] {
    const { state, events } = step(this.state, commands, this.ctx);
    this.state = state;
    this.events.push(...events);
    return events;
  }

  wait(ticks: number): void {
    for (let i = 0; i < ticks; i++) this.tick();
  }

  /** One press of these buttons, and the release on the next tick. */
  press(fighter: number, ...buttons: Button[]): void {
    this.tick(input(fighter, 0, 0, ...buttons));
    this.tick(input(fighter, 0, 0));
  }

  /** The motion down, down-forward, forward of the player, with this button. */
  qcf(button: Button): void {
    const { facing } = this.f;
    this.tick(input(PLAYER, 0, 1));
    this.tick(input(PLAYER, facing, 1));
    this.tick(input(PLAYER, facing, 0, button));
    this.tick(input(PLAYER, 0, 0));
  }

  /** Plays until this event comes. Returns the events of its tick. */
  until(name: GameEvent['name']): GameEvent[] {
    for (let i = 0; i < 200; i++) {
      const events = this.tick();
      if (events.some((e) => e.name === name)) return events;
    }
    throw new Error(`${name} did not come`);
  }

  all(name: GameEvent['name']): GameEvent['detail'][] {
    return detailsOf(this.events, name);
  }
}

function detailsOf(events: readonly GameEvent[], name: GameEvent['name']): GameEvent['detail'][] {
  return events.filter((e) => e.name === name).map((e) => e.detail);
}

describe('the feed of a grab', () => {
  const fed = { fighter: PLAYER, from: 0, to: 1, cause: 'feed', stepFrom: 1, stepTo: 1, moveId: 'g-gulp' };

  it('gives its points one time, on the tick when the hold comes to its end', () => {
    const sim = new Sim();
    sim.qcf('mp');
    sim.until('grab_connected');
    sim.wait(HOLD_TICKS);
    expect(sim.dummy.status).toBe('thrown');
    expect([sim.f.mass, sim.all('mass_changed')]).toEqual([0, []]);
    const events = sim.tick();
    expect(detailsOf(events, 'grab_ended')).toMatchObject([{ end: 'throw' }]);
    expect(detailsOf(events, 'mass_changed')).toEqual([fed]);
    expect(sim.f.mass).toBe(1);
    sim.wait(150);
    expect(sim.all('mass_changed')).toEqual([fed]);
  });

  it('can change the step, and the body has its new size on that tick', () => {
    const context = contextOf();
    const sim = new Sim({ context, mass: 1 });
    sim.qcf('mp');
    expect(detailsOf(sim.until('grab_ended'), 'mass_changed')).toMatchObject([{ from: 1, to: 2, stepFrom: 1, stepTo: 2 }]);
    const { x0, x1, y1 } = hurtBox(sim.f, context);
    expect([x1 - x0, y1]).toEqual([6500, 22100]);
  });

  const pull = { ticks: 4, x: 6000, y: 0 };
  it.each<[string, Omit<Grab, 'damage' | 'holdTicks'>]>([
    ['throw', { throw: { vx: 300, vy: 700 } }],
    ['slam', { slam: { vx: 100, speedDown: 900, bounceSpeed: 700 } }],
    ['release', { pull, release: { stunTicks: 10 } }],
    ['pin', { pull, pin: {} }],
  ])('comes with the end %s, also when the move of the attacker does not wait', (end, data) => {
    for (const attackerWaits of [true, false]) {
      const sim = new Sim({ context: grabContext({ rangeTmm: 7000, feed: 2, attackerWaits, ...data }) });
      sim.press(PLAYER, 'lp', 'lk');
      const events = sim.until('grab_ended');
      expect(detailsOf(events, 'grab_ended')).toMatchObject([{ end }]);
      expect(detailsOf(events, 'mass_changed')).toMatchObject([{ fighter: PLAYER, from: 0, to: 2, cause: 'feed', moveId: 't-throw' }]);
    }
  });

  it('does not come when a hit on the attacker breaks the hold', () => {
    const sim = new Sim();
    sim.qcf('mp');
    sim.until('grab_connected');
    // A third fighter hits the attacker from behind.
    const other = structuredClone(sim.f);
    Object.assign(other, { id: 2, status: 'neutral', move: null, waitTicks: 0 });
    other.pos.x -= 6000;
    sim.state.fighters.push(other);
    sim.press(2, 'lp');
    expect(detailsOf(sim.until('grab_ended'), 'grab_ended')).toMatchObject([{ attacker: PLAYER, end: 'broken' }]);
    sim.wait(60);
    expect([sim.f.mass, sim.all('mass_changed')]).toEqual([0, []]);
  });

  it('comes after a rush that hits, and not after a rush that the guard stops', () => {
    const lunge = (...held: Button[]): Sim => {
      const sim = new Sim({ gap: 9000 });
      sim.tick(input(DUMMY, 0, 0, ...held));
      sim.qcf('mk');
      sim.wait(60);
      return sim;
    };
    const free = lunge();
    expect(free.all('grab_connected')).toHaveLength(1);
    expect(free.all('mass_changed')).toMatchObject([{ from: 0, to: 1, cause: 'feed', moveId: 'g-lunge' }]);
    const guarded = lunge('guard');
    expect(guarded.all('guarded')).toHaveLength(1);
    expect(guarded.all('grab_connected')).toEqual([]);
    expect([guarded.f.mass, guarded.all('mass_changed')]).toEqual([0, []]);
  });

  it('stops at the maximum, and there it gives no event', () => {
    const context = grabContext({ rangeTmm: 10000, feed: 3, throw: { vx: 300, vy: 700 } });
    const changes = (mass: number): GameEvent['detail'][] => {
      const sim = new Sim({ context, mass, gap: 8000 });
      sim.press(PLAYER, 'lp', 'lk');
      expect(detailsOf(sim.until('grab_ended'), 'grab_ended')).toMatchObject([{ end: 'throw' }]);
      expect(sim.f.mass).toBe(6);
      return sim.all('mass_changed');
    };
    expect(changes(5)).toMatchObject([{ from: 5, to: 6, cause: 'feed' }]);
    expect(changes(6)).toEqual([]);
  });

  it('does nothing for an attacker with no mass data', () => {
    const sim = new Sim({ context: contextOf(undefined, [testFighter('fox'), testFighter('dummy')]) });
    sim.qcf('mp');
    sim.until('grab_ended');
    expect([sim.f.mass, sim.all('mass_changed')]).toEqual([0, []]);
  });
});

describe('the loss of a knockdown', () => {
  /** The light punch of the two fighters has this hit. */
  const punchContext = (hit: Partial<Move['hits'][number]>, player: Partial<FighterDef> = {}): StepContext =>
    contextOf((m) => (m.id === 't-jab' ? { ...m, hits: [testHit(hit)] } : m), [fox(player), testFighter('dummy', { styleId: 'plain' })]);
  const lost = { fighter: PLAYER, from: 4, to: 3, cause: 'knockdown', stepFrom: 3, stepTo: 2, moveId: null };

  it('takes the points on the tick of the knockdown, and the body gets smaller on that tick', () => {
    const context = punchContext({ knockdown: true });
    const sim = new Sim({ context, mass: 4 });
    sim.press(DUMMY, 'lp');
    const events = sim.until('knocked_down');
    expect(events.map((e) => e.name).filter((n) => n === 'knocked_down' || n === 'mass_changed')).toEqual(['knocked_down', 'mass_changed']);
    expect(detailsOf(events, 'mass_changed')).toEqual([lost]);
    const { x0, x1 } = hurtBox(sim.f, context);
    expect(x1 - x0).toBe(6500);
    sim.until('got_up');
    expect(sim.all('mass_changed')).toEqual([lost]);
  });

  it('comes when a launched fighter lies, and not at the launch', () => {
    const sim = new Sim({ context: punchContext({ launch: { vx: 100, vy: 900 } }), mass: 4 });
    sim.press(DUMMY, 'lp');
    sim.until('launched');
    expect(sim.f.mass).toBe(4);
    expect(detailsOf(sim.until('knocked_down'), 'mass_changed')).toEqual([lost]);
    expect(sim.all('mass_changed')).toEqual([lost]);
  });

  it.each<[string, number, FighterDef['mass'], number]>([
    ['0 points', 0, testMass(), 0],
    ['fewer points than the loss', 1, testMass({ loss: { knockdown: 3 } }), 1],
    ['no loss in its data', 4, testMass({ loss: undefined }), 0],
    ['no mass data', 0, undefined, 0],
  ])('of a fighter with %s', (_what, mass, data, events) => {
    const sim = new Sim({ context: punchContext({ knockdown: true }, { mass: data }), mass });
    sim.press(DUMMY, 'lp');
    sim.until('knocked_down');
    expect(sim.all('mass_changed')).toHaveLength(events);
    expect(sim.f.mass).toBe(events ? 0 : mass);
  });

  it('does not come from a hit that armor takes, or from a hit with no knockdown', () => {
    for (const [hit, bodyType] of [[{ knockdown: true }, 'large'], [{}, 'normal']] as const) {
      const sim = new Sim({ context: punchContext(hit, { bodyType }), mass: 4, gap: 7000 });
      sim.press(DUMMY, 'lp');
      sim.until('hit');
      sim.wait(60);
      expect([sim.f.mass, sim.all('knocked_down'), sim.all('mass_changed')]).toEqual([4, [], []]);
    }
  });
});

describe('a fighter in a hold', () => {
  const holdHits = { count: 3, firstTick: 4, gapTicks: 5, damage: 10 };
  const pull = { ticks: 4, x: 6000, y: 0 };

  it.each<[string, Omit<Grab, 'damage' | 'holdTicks'>, number]>([
    ['release', { release: { stunTicks: 10 } }, 4],
    ['pin', { pin: {} }, 3],
    ['throw', { throw: { vx: 300, vy: 700 } }, 3],
  ])('keeps its points to the end %s. Only a knockdown takes one', (_end, end, after) => {
    // The two fighters have mass data, so the feed of the attacker is not a loss of the target.
    const context = grabContext({ rangeTmm: 7000, feed: 1, pull, holdHits, ...end }, [fox(), testFighter('heavy', { mass: testMass() })]);
    const sim = new Sim({ context, dummyFighter: 'heavy', dummyMass: 4 });
    sim.press(PLAYER, 'lp', 'lk');
    sim.until('grab_connected');
    for (let i = 0; i < HOLD_TICKS; i++) {
      sim.tick();
      expect([sim.dummy.status, sim.dummy.mass]).toEqual(['thrown', 4]);
    }
    expect(sim.all('hit')).toHaveLength(3);
    expect(sim.all('mass_changed')).toEqual([]);
    sim.wait(80);
    expect([sim.f.mass, sim.dummy.mass]).toEqual([1, after]);
    expect(sim.all('mass_changed').filter((d) => d.fighter === DUMMY)).toHaveLength(4 - after);
  });
});

describe('the box of a grab at a step', () => {
  const toss = { vx: 300, vy: 700 };

  /** True: the throw takes the dummy at this distance. `place` changes the dummy just before the first active frame. */
  function takes(context: StepContext, mass: number, gap: number, place: Partial<FighterState> = {}, facing: Facing = 1): boolean {
    const sim = new Sim({ context, mass, gap, facing });
    sim.press(PLAYER, 'lp', 'lk');
    sim.wait(THROW_TICK - 2);
    Object.assign(sim.dummy, place);
    sim.tick();
    const [connected, missed] = [sim.all('grab_connected').length, sim.all('grab_missed').length];
    expect(connected + missed).toBe(1);
    return connected === 1;
  }

  it.each<Facing>([1, -1])('with a range of 1.0 m and the scale 1300, takes a target at 1.25 m, facing %i', (facing) => {
    const context = grabContext({ rangeTmm: 10000, throw: toss });
    const at = (mass: number, gap: number): boolean => takes(context, mass, gap, {}, facing);
    expect([at(0, 10000), at(1, 10001), at(1, 12500), at(2, 12500)]).toEqual([true, false, false, true]);
    expect([at(2, 13000), at(2, 13001), at(4, 16000), at(4, 16001)]).toEqual([true, false, true, false]);
  });

  it('has its near edge farther away', () => {
    const context = grabContext({ nearTmm: 6000, rangeTmm: 10000, throw: toss });
    expect([takes(context, 0, 6000), takes(context, 0, 5999)]).toEqual([true, false]);
    expect([takes(context, 2, 7800), takes(context, 2, 7799)]).toEqual([true, false]);
  });

  it('has its low edge and its high edge higher', () => {
    // The body of the dummy is 17000 high. The low edge is at 14000, then at 18200.
    const above = grabContext({ rangeTmm: 10000, height: { y: 14000, h: 5000 }, throw: toss });
    expect([takes(above, 0, 8000), takes(above, 2, 8000)]).toEqual([true, false]);
    // The feet of the dummy are near 10000. The high edge is at 9000, then at 11700.
    const under = grabContext({ rangeTmm: 10000, height: { y: 1000, h: 8000 }, targets: 'air', throw: toss });
    const inAir = { pos: { x: X + 8000, y: 10000, z: MIDDLE }, grounded: false, status: 'air' } as const;
    expect([takes(under, 0, 8000, inAir), takes(under, 2, 8000, inAir)]).toEqual([false, true]);
  });

  it('does not get the scale of the body type', () => {
    for (const bodyType of ['cub', 'large'] as const) {
      const context = grabContext({ rangeTmm: 10000, throw: toss }, [fox({ bodyType })]);
      expect([takes(context, 0, 10000), takes(context, 0, 10001), takes(context, 2, 13000), takes(context, 2, 13001)], bodyType)
        .toEqual([true, false, true, false]);
    }
  });

  it('does not reach another plane at the top step', () => {
    const nextPlane = { pos: { x: X + 8000, y: 0, z: 25000 } };
    const context = (reach: 0 | 1): StepContext => grabContext({ rangeTmm: 10000, reach, throw: toss });
    expect([takes(context(0), 4, 8000, nextPlane), takes(context(1), 4, 8000, nextPlane)]).toEqual([false, true]);
  });
});

describe('the hold point of a grab at a step', () => {
  const context = (bodyType: BodyType): StepContext => grabContext(
    { rangeTmm: 10000, attackerWaits: true, pull: { ticks: 4, x: 6000, y: 5000 }, release: { stunTicks: 0 } }, [fox({ bodyType })],
  );
  /** The place of the held dummy, from the player. */
  const place = (sim: Sim): number[] => [sim.f.facing * (sim.dummy.pos.x - sim.f.pos.x), sim.dummy.pos.y, sim.dummy.pos.z - sim.f.pos.z];

  it.each<[BodyType, number, Facing, number, number]>([
    ['normal', 0, 1, 6000, 5000], ['normal', 2, 1, 7800, 6500], ['normal', 2, -1, 7800, 6500], ['normal', 4, 1, 9600, 8000],
    // The scale of the body type times the scale of the step: 975 and 1625.
    ['cub', 2, 1, 5850, 4875], ['large', 2, 1, 9750, 8125],
  ])('of a %s body with %i points, facing %i, is %i in front and %i up', (bodyType, mass, facing, x, y) => {
    const sim = new Sim({ context: context(bodyType), mass, facing, gap: 8000 });
    sim.press(PLAYER, 'lp', 'lk');
    sim.until('grab_connected');
    sim.wait(4);
    for (let i = 4; i < HOLD_TICKS; i++) {
      expect(place(sim)).toEqual([x, y, 0]);
      sim.tick();
    }
    expect(sim.dummy.status).toBe('thrown');
  });

  it('moves on the tick when the step changes in the hold', () => {
    const sim = new Sim({ context: context('normal'), gap: 8000 });
    sim.press(PLAYER, 'lp', 'lk');
    sim.until('grab_connected');
    sim.wait(6);
    expect(place(sim)).toEqual([6000, 5000, 0]);
    sim.tick(setMass(2));
    expect(place(sim)).toEqual([7800, 6500, 0]);
  });
});
