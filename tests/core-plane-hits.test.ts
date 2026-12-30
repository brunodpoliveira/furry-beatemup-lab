// A hit and a grab on a fighter in a plane change, on each of its 17 ticks (docs/CONTRACT.md, "The plane change").
// Proposal, not confirmed by Bruno: the rules P17 to P20 of the design text. Each test plays real inputs through `step`.
import { describe, expect, it } from 'vitest';
import type { Box, Button, Grab, Hit, Move } from '../src/content/schema.ts';
import {
  BUTTON_ORDER, createGame, DUMMY, makeContext, PLAYER, step,
  type Command, type FighterState, type GameEvent, type GameState, type StepContext,
} from '../src/core/index.ts';
import { testBundle, testFighter, testHit, testMove, testMoves } from './helpers/bundle.ts';
import { refuseFloats } from './helpers/state-check.ts';

type Reach = Box['reach'];
const PLANE_Z = [5000, 15000, 25000] as const;
const TICKS = Array.from({ length: 17 }, (_, i) => i + 1);
const STARTUP = 4;
/** The tick of the game that is tick 1 of the plane change. The attack for that tick starts on the first tick of the game. */
const START = STARTUP + 1;
const SHOT = testMoves().find((m) => m.id === 't-shot')!;

/** One attack on the button LP, with one active frame: the frame `STARTUP + 1`. */
function attackContext(attack: Partial<Move>, large = false): StepContext {
  const move = testMove({ startup: STARTUP, active: 1, recovery: 7, cancels: [], hits: [], ...attack });
  const bodyType = large ? 'large' : 'normal';
  return makeContext(testBundle({ moves: [move], fighters: [testFighter('fox', { bodyType }), testFighter('dummy', { bodyType })] }));
}

function strikeOf(reach: Reach, hit: Partial<Hit> = {}): Partial<Move> {
  const base = testHit({ fromFrame: STARTUP + 1, toFrame: STARTUP + 1, ...hit });
  return { hits: [{ ...base, box: { ...base.box, reach } }] };
}

function shotOf(reach: Reach): Partial<Move> {
  const data = SHOT.projectile!;
  return { type: 'projectile', projectile: { ...data, offset: { x: 3000, y: 10000 }, hit: { ...data.hit, box: { ...data.hit.box, reach } } } };
}

const PULL: Partial<Grab> = { attackerWaits: true, pull: { ticks: 4, x: 5000, y: 0 } };
const grabOf = (grab: Partial<Grab> = {}): Partial<Move> => ({
  type: 'grab', group: 'throw', chainStep: null, recovery: 24,
  grab: { rangeTmm: 7000, damage: 100, holdTicks: 20, throw: { vx: 500, vy: 700 }, ...grab },
});

function input(fighter: number, ...buttons: Button[]): Command {
  return { kind: 'input', fighter, x: 0, z: 0, buttons: buttons.reduce((m, b) => m | (1 << BUTTON_ORDER.indexOf(b)), 0) };
}

interface Plan {
  readonly from?: number;
  readonly to?: number;
  /** The plane of the attacker. */
  readonly at: number;
  /** The tick of the plane change on which the attack is active. */
  readonly tick: number;
  /** The place of the fighter in the change. The attacker has the other place. */
  readonly target?: number;
  readonly guard?: boolean;
}

class Sim {
  state: GameState;
  readonly events: GameEvent[] = [];

  constructor(readonly context: StepContext, readonly target = PLAYER) {
    this.state = createGame({ seed: 1, dummyControl: 'player' }, context);
    this.attacker.pos.x = this.f.pos.x + (target === PLAYER ? 6000 : -6000);
  }

  /** The fighter in the plane change. */
  get f(): FighterState {
    return this.state.fighters[this.target]!;
  }

  get attacker(): FighterState {
    return this.state.fighters[this.target === PLAYER ? DUMMY : PLAYER]!;
  }

  send(...commands: Command[]): this {
    const result = step(this.state, commands, this.context);
    this.state = result.state;
    this.events.push(...result.events);
    return this;
  }

  wait(ticks: number): this {
    for (let i = 0; i < ticks; i++) this.send();
    return this;
  }

  named(name: GameEvent['name']): GameEvent[] {
    return this.events.filter((e) => e.name === name);
  }

  /** The events with this name: the tick of the plane change, and the detail. */
  when(name: GameEvent['name']): [tick: number, detail: GameEvent['detail']][] {
    return this.named(name).map((e) => [e.time + 1 - START + 1, e.detail]);
  }
}

/** Plays up to the tick `tick` of the plane change, with the active frame of the attack on that tick. */
function attack(context: StepContext, { from = 1, to = 2, at, tick, target = PLAYER, guard = false }: Plan): Sim {
  const sim = new Sim(context, target);
  sim.f.pos.z = PLANE_Z[from]!;
  sim.attacker.pos.z = PLANE_Z[at]!;
  const held: Button[] = guard ? ['guard'] : [];
  const end = START + tick - 1;
  for (let now = 1; now <= end; now++) {
    sim.send(
      input(target, ...held, ...(now === START ? [to > from ? 'plane-front' as const : 'plane-back' as const] : [])),
      input(sim.attacker.id, ...(now === end - STARTUP ? ['lp' as const] : [])),
    );
  }
  expect(sim.attacker.move?.frame).toBe(STARTUP + 1);
  refuseFloats(sim.state); // It refuses a float.
  return sim;
}

/** The ticks of the plane change on which this attack from the plane `at` gives the event. */
function ticksOf(name: GameEvent['name'], context: StepContext, plan: Omit<Plan, 'tick'>): number[] {
  return TICKS.filter((tick) => attack(context, { ...plan, tick }).when(name).some(([t]) => t === tick));
}

const thin = attackContext(strikeOf(0));
const wide = attackContext(strikeOf(1));

describe('the ticks on which a hit touches a fighter in a plane change', () => {
  // The change goes to the front and to the back, and the fighter in the change is in each place of `state.fighters`.
  describe.each([[1, 2, PLAYER], [1, 0, PLAYER], [2, 1, DUMMY], [0, 1, DUMMY]])('from the plane %i to the plane %i, for the fighter %i', (from, to, target) => {
    it('is 1 to 6 for a reach of 0 from the old plane', () => {
      expect(ticksOf('hit', thin, { from, to, at: from, target })).toEqual([1, 2, 3, 4, 5, 6]);
    });

    it('is 8 to 17 for a reach of 0 from the new plane', () => {
      expect(ticksOf('hit', thin, { from, to, at: to, target })).toEqual([8, 9, 10, 11, 12, 13, 14, 15, 16, 17]);
    });

    it('is each tick for a reach of 1 from each of the two planes', () => {
      expect(ticksOf('hit', wide, { from, to, at: from, target })).toEqual(TICKS);
      expect(ticksOf('hit', wide, { from, to, at: to, target })).toEqual(TICKS);
    });
  });

  it('does not stop the change when the hit misses', () => {
    const sim = attack(thin, { at: 1, tick: 7 }).wait(11);
    expect(sim.f).toMatchObject({ status: 'neutral', planeTo: -1, pos: { z: 25000 } });
    expect(sim.when('plane_change_ended')).toEqual([[17, { fighter: PLAYER, plane: 2, reason: 'done' }]]);
  });
});

describe('a hit in a plane change', () => {
  it('is not guarded with the guard button held, on each tick', () => {
    for (const tick of TICKS) {
      const sim = attack(wide, { at: 1, tick, guard: true });
      expect(sim.when('hit').map(([t]) => t), `tick ${tick}`).toEqual([tick]);
      expect(sim.named('guarded')).toEqual([]);
      expect(sim.f.status).toBe('hitstun');
    }
  });

  it.each([[1, 2], [1, 0], [2, 1], [0, 1]])('ends the change from %i to %i on the nearer plane, and on tick 7 on the target plane', (from, to) => {
    for (const at of [from, to]) {
      for (const tick of TICKS) {
        const sim = attack(wide, { from, to, at, tick });
        const plane = tick < 7 ? from : to;
        const z = PLANE_Z[plane];
        expect(sim.f, `tick ${tick}`).toMatchObject({ status: 'hitstun', planeTo: -1, pos: { z }, vel: { z: 0 } });
        // The last tick of the change told its end before the hit came. One change has one end.
        const reason = tick === 17 ? 'done' : 'hit';
        expect(sim.when('plane_change_ended')).toEqual([[tick, { fighter: PLAYER, plane, reason }]]);
        expect(sim.when('plane_changed')).toEqual(tick < 7 ? [] : [[7, { fighter: PLAYER, from, to }]]);
        sim.wait(40);
        expect(sim.f).toMatchObject({ status: 'neutral', planeTo: -1, pos: { z } });
        expect(sim.named('plane_change_ended')).toHaveLength(1);
      }
    }
  });

  it.each<[string, Partial<Move>, FighterState['status']]>([
    ['a launch', strikeOf(1, { launch: { vx: 80, vy: 1300 } }), 'launched'],
    ['a knockdown', strikeOf(1, { knockdown: true }), 'knockdown'],
    ['a projectile', shotOf(1), 'hitstun'],
  ])('ends the change with %s too', (_, move, status) => {
    for (const [tick, plane] of [[5, 1], [9, 2]] as const) {
      const sim = attack(attackContext(move), { at: 1, tick });
      expect(sim.f).toMatchObject({ status, planeTo: -1, pos: { z: PLANE_Z[plane] } });
      expect(sim.when('plane_change_ended')).toEqual([[tick, { fighter: PLAYER, plane, reason: 'hit' }]]);
      sim.wait(150);
      expect(sim.f).toMatchObject({ status: 'neutral', pos: { z: PLANE_Z[plane] } });
    }
  });

  it('does not end the change when armor takes it: the change waits for the hit stop and goes on', () => {
    const sim = attack(attackContext(strikeOf(0), true), { at: 1, tick: 5 });
    expect(sim.when('hit')).toMatchObject([[5, { armor: true }]]);
    expect(sim.f).toMatchObject({ status: 'plane', planeTo: 2, pos: { z: 17500 } });
    const { light } = sim.context.content.rules.hit.hitStop;
    sim.wait(light + 13);
    expect(sim.f).toMatchObject({ status: 'neutral', planeTo: -1, pos: { z: 25000 } });
    expect(sim.when('plane_change_ended')).toEqual([[17 + light, { fighter: PLAYER, plane: 2, reason: 'done' }]]);
  });
});

describe('a grab in a plane change', () => {
  const near = attackContext(grabOf(PULL));
  const far = attackContext(grabOf({ ...PULL, reach: 2 }));

  it('takes the fighter by the band of its reach', () => {
    expect(ticksOf('grab_connected', near, { at: 1 })).toEqual([1, 2, 3, 4, 5, 6]);
    expect(ticksOf('grab_connected', near, { at: 2 })).toEqual([8, 9, 10, 11, 12, 13, 14, 15, 16, 17]);
    for (const at of [0, 1, 2]) expect(ticksOf('grab_connected', far, { at })).toEqual(TICKS);
  });

  it.each([['with a pull', near], ['with no pull', attackContext(grabOf())]])('of no reach takes the fighter on tick 5 to the plane of the attacker, %s', (_, context) => {
    const sim = attack(context, { at: 1, tick: 5, guard: true });
    expect(sim.f).toMatchObject({ status: 'thrown', planeTo: -1, pos: { z: 15000 } });
    expect(sim.when('plane_change_ended')).toEqual([[5, { fighter: PLAYER, plane: 1, reason: 'grab' }]]);
    sim.send(input(PLAYER)).wait(200);
    expect(sim.f).toMatchObject({ status: 'neutral', planeTo: -1, pos: { z: 15000 } });
    expect(sim.named('grab_ended')).toMatchObject([{ detail: { end: 'throw' } }]);
    expect(sim.named('plane_change_ended')).toHaveLength(1);
  });

  it('of no reach misses from the old plane on tick 9, and the change goes on', () => {
    const sim = attack(near, { at: 1, tick: 9 });
    expect(sim.when('grab_missed').map(([tick]) => tick)).toEqual([9]);
    expect(sim.named('grab_connected')).toEqual([]);
    expect(sim.f).toMatchObject({ status: 'plane', planeTo: 2, pos: { z: 22500 } });
    sim.wait(9);
    expect(sim.f).toMatchObject({ status: 'neutral', pos: { z: 25000 } });
  });

  it('of reach 2 takes the fighter on tick 9, and the pull brings it to the plane of the attacker', () => {
    const sim = attack(far, { at: 1, tick: 9 });
    expect(sim.when('plane_change_ended')).toEqual([[9, { fighter: PLAYER, plane: 2, reason: 'grab' }]]);
    expect(sim.f).toMatchObject({ status: 'thrown', planeTo: -1 });
    sim.wait(PULL.pull!.ticks);
    expect(sim.f).toMatchObject({ status: 'thrown', pos: { z: 15000 } });
    sim.wait(200);
    expect(sim.f).toMatchObject({ status: 'neutral', pos: { z: 15000 } });
  });

  it('ends the change one time when a strike starts the hold', () => {
    const context = attackContext({ ...strikeOf(1, { grabs: true }), type: 'rush', grab: { damage: 0, holdTicks: 20, ...PULL, throw: { vx: 500, vy: 700 } } });
    const sim = attack(context, { at: 1, tick: 9 });
    expect(sim.f.status).toBe('thrown');
    expect(sim.when('plane_change_ended')).toEqual([[9, { fighter: PLAYER, plane: 2, reason: 'hit' }]]);
    // The strike has a hit stop, and the pull comes after it.
    sim.wait(sim.f.hitStop + PULL.pull!.ticks);
    expect(sim.f).toMatchObject({ status: 'thrown', pos: { z: 15000 } });
  });
});

describe('an attack of a fighter that changes its plane', () => {
  it('leaves its projectile on the z where it started', () => {
    const sim = new Sim(attackContext(shotOf(0)));
    sim.attacker.pos.x = sim.f.pos.x + 40000;
    sim.send(input(PLAYER, 'lp')).send(input(PLAYER)).wait(12);
    expect(sim.f.status).toBe('neutral');
    sim.send(input(PLAYER, 'plane-front'));
    for (let i = 0; i < 17; i++) {
      expect(sim.state.projectiles.map((p) => p.pos.z)).toEqual([15000]);
      sim.send(input(PLAYER));
    }
    expect(sim.f.pos.z).toBe(25000);
    expect(sim.state.projectiles.map((p) => p.pos.z)).toEqual([15000]);
    sim.wait(60);
    expect(sim.named('hit')).toMatchObject([{ detail: { attacker: PLAYER, target: DUMMY } }]);
  });

  it.each([[2, 1], [1, 0]])('that starts on tick 12 gives, to a target on the plane %i, this number of hits: %i', (plane, hits) => {
    const sim = new Sim(thin);
    sim.attacker.pos.z = PLANE_Z[plane]!;
    sim.send(input(PLAYER, 'plane-front')).send(input(PLAYER)).wait(9).send(input(PLAYER, 'lp'));
    expect(sim.named('move_started').map((e) => e.time + 1)).toEqual([12]);
    sim.wait(20);
    expect(sim.named('hit').map((e) => [e.time + 1, e.detail.target])).toEqual(Array(hits).fill([12 + STARTUP, DUMMY]));
  });
});
