// The spike (GDD, section 7): a hit that sends a target in the air down to the floor, and the one bounce of a combo.
// The first blocks use the small test bundle. The last block plays the full air combo with the real content.
import { describe, expect, it } from 'vitest';
import type { Button, Hit, Move } from '../src/content/schema.ts';
import {
  BUTTON_ORDER, createGame, DUMMY, hashState, PLAYER, step,
  type Command, type Facing, type FighterState, type GameEvent, type GameState, type Sign, type StepContext,
} from '../src/core/index.ts';
import { loadContext } from '../tools/content.ts';
import { testContext, testHit, testMove, testMoves } from './helpers/bundle.ts';

const SPIKE = { vx: 40, speedDown: 1500, bounceSpeed: 1400 };

/** The test bundle, where the heavy air normal (HP) has this spike. */
function spikeContext(spike: Hit['spike'] = SPIKE, more: readonly Move[] = []): StepContext {
  const moves = testMoves().map((m) => (m.id === 't-air-heavy' && spike ? { ...m, hits: m.hits.map((h) => ({ ...h, spike })) } : m));
  return testContext({ moves: [...moves, ...more] });
}

const ctx = spikeContext();
const { movement, hit: hitRules } = ctx.content.rules;
const HEAVY_STOP = hitRules.hitStop.heavy;
/** The fall speed of a target after `airHits` hits in the air. */
const fallOf = (airHits: number): number => Math.trunc((movement.gravity * (1000 + airHits * hitRules.gravityStepPermille)) / 1000);

const mask = (buttons: readonly Button[]): number => buttons.reduce((m, b) => m | (1 << BUTTON_ORDER.indexOf(b)), 0);

/** Plays real inputs through `step`. The player stands `gap` in front of the dummy. */
class Sim {
  state: GameState;
  readonly events: GameEvent[] = [];
  readonly ctx: StepContext;

  constructor(options: { context?: StepContext; gap?: number; facing?: Facing } = {}) {
    const { context = ctx, gap = 5500, facing = 1 } = options;
    this.ctx = context;
    this.state = createGame({ seed: 1 }, context);
    this.f.pos.x = 60000;
    this.f.facing = facing;
    this.dummy.pos.x = 60000 + facing * gap;
    this.dummy.facing = facing === 1 ? -1 : 1;
  }

  get f(): FighterState {
    return this.state.fighters[PLAYER]!;
  }

  get dummy(): FighterState {
    return this.state.fighters[DUMMY]!;
  }

  tick(count = 1, commands: Command[] = []): void {
    for (let i = 0; i < count; i++) {
      const result = step(this.state, i === 0 ? commands : [], this.ctx);
      this.state = result.state;
      this.events.push(...result.events);
    }
  }

  hold(fwd: Sign, ...buttons: Button[]): void {
    this.tick(1, [{ kind: 'input', fighter: PLAYER, x: (fwd * this.f.facing || 0) as Sign, z: 0, buttons: mask(buttons) }]);
  }

  tap(...buttons: Button[]): void {
    this.hold(0, ...buttons);
    this.hold(0);
  }

  until(done: () => boolean, what: string): this {
    for (let i = 0; !done(); i++) {
      if (i > 200) throw new Error(`${what} did not come`);
      this.tick();
    }
    return this;
  }

  all(name: GameEvent['name']): GameEvent[] {
    return this.events.filter((e) => e.name === name);
  }

  untilCount(name: GameEvent['name'], count = 1): this {
    return this.until(() => this.all(name).length >= count, `${name} number ${count}`);
  }

  /** Puts a fighter in the air at this height, free and with no speed. */
  lift(f: FighterState, y: number): void {
    Object.assign(f, { status: 'air', grounded: false, move: null, hitStop: 0, pos: { ...f.pos, y }, vel: { x: 0, y: 0, z: 0 } });
  }

  /** Both fighters are in the air, and the heavy air normal of the player hits. */
  spike(y = 9000): this {
    this.lift(this.f, y);
    this.lift(this.dummy, y);
    this.tap('hp');
    return this.untilCount('hit');
  }

  /** The player stands free on the ground at the x of now. */
  land(): this {
    Object.assign(this.f, { status: 'neutral', grounded: true, move: null, hitStop: 0, vel: { x: 0, y: 0, z: 0 }, pos: { ...this.f.pos, y: 0 } });
    return this;
  }
}

describe('a spike on a target in the air', () => {
  it.each([1, -1] as const)('sends the target down with the speeds of the data, facing %i', (facing) => {
    const sim = new Sim({ facing }).spike();
    expect(sim.dummy).toMatchObject({
      status: 'launched', grounded: false, vel: { x: facing * SPIKE.vx, y: -SPIKE.speedDown, z: 0 },
      bounceSpeed: SPIKE.bounceSpeed, bounceBy: PLAYER, spikesTaken: 1, knockdownOnLanding: true,
    });
    expect(sim.all('launched').map((e) => e.detail)).toEqual([{ target: DUMMY, vx: facing * SPIKE.vx, vy: -SPIKE.speedDown }]);
    expect(() => hashState(sim.state)).not.toThrow();
  });

  it('counts as a hit in the air: the damage, the hit stop, the combo and the gravity step', () => {
    const sim = new Sim().spike();
    expect(sim.all('hit')[0]!.detail).toMatchObject({ damage: 75, comboHits: 1, hitStop: HEAVY_STOP, advantage: null });
    expect(sim.dummy).toMatchObject({ health: 925, hitStop: HEAVY_STOP, combo: { hits: 1, gravityPermille: 1000 + hitRules.gravityStepPermille } });
  });

  it('gives the attacker no hang: it stops its rise and falls straight down with the full gravity', () => {
    const sim = new Sim();
    sim.lift(sim.f, 20000);
    sim.lift(sim.dummy, 20000);
    sim.f.vel = { x: 300, y: 1000, z: 0 };
    sim.dummy.vel = { x: 300, y: 1000, z: 0 };
    // An earlier hit gave a hang. The spike ends it.
    sim.f.hangTicks = 40;
    sim.tap('hp');
    sim.untilCount('hit');
    expect(sim.f).toMatchObject({ status: 'move', hangTicks: 0, vel: { x: 0, y: 0, z: 0 } });
    const { x, y } = sim.f.pos;
    sim.tick(HEAVY_STOP);
    expect(sim.f.pos).toMatchObject({ x, y });
    sim.tick(10);
    expect(sim.f.vel.y).toBe(-10 * movement.gravity);
    expect(sim.f.pos.x).toBe(x);
  });

  it('keeps the fall speed of an attacker that falls already', () => {
    const sim = new Sim();
    sim.lift(sim.f, 20000);
    sim.lift(sim.dummy, 20000);
    sim.tap('hp');
    sim.untilCount('hit');
    // Frame 9 is the first active frame, so 9 ticks of gravity came before the hit.
    expect(sim.f.vel.y).toBe(-9 * movement.gravity);
  });

  it('works for a projectile too, with its owner in the event', () => {
    const shot = testMoves().find((m) => m.id === 't-shot')!;
    const spikeShot = testContext({ moves: [{ ...shot, projectile: { ...shot.projectile!, hit: { ...shot.projectile!.hit, spike: SPIKE } } }] });
    const sim = new Sim({ context: spikeShot, gap: 12000 });
    sim.lift(sim.dummy, 7000);
    sim.dummy.vel.y = 800;
    sim.state.projectiles = [{ id: 1, owner: PLAYER, moveId: 't-shot', pos: { x: 70000, y: 10000, z: sim.dummy.pos.z }, facing: 1, ticksLeft: 60 }];
    sim.untilCount('hit').untilCount('bounced');
    expect(sim.all('bounced')[0]!.detail).toEqual({ fighter: DUMMY, by: PLAYER, speed: SPIKE.bounceSpeed });
    expect(sim.f).toMatchObject({ status: 'neutral', grounded: true, vel: { x: 0, y: 0, z: 0 } });
  });
});

describe('the bounce', () => {
  it('comes at the floor, one time, with its event, and the target stays launched', () => {
    const sim = new Sim().spike().untilCount('bounced');
    expect(sim.all('bounced').map((e) => e.detail)).toEqual([{ fighter: DUMMY, by: PLAYER, speed: SPIKE.bounceSpeed }]);
    expect(sim.dummy).toMatchObject({
      status: 'launched', grounded: false, pos: { y: 0 }, vel: { x: SPIKE.vx, y: SPIKE.bounceSpeed }, bounceSpeed: 0, bounceBy: -1, spikesTaken: 1,
    });
    const landed = sim.all('landed').filter((e) => e.detail.fighter === DUMMY);
    expect([...landed, ...sim.all('knocked_down'), ...sim.all('combo_ended')]).toEqual([]);
  });

  it('goes up and down with the gravity of the combo, and then the target is knocked down', () => {
    const sim = new Sim().spike().untilCount('bounced');
    const { time } = sim.all('bounced')[0]!;
    const fall = fallOf(1);
    let [y, vy, ticks] = [0, SPIKE.bounceSpeed, 0];
    do {
      y += vy - (fall >> 1);
      vy -= fall;
      ticks += 1;
      sim.tick();
      expect(sim.dummy.pos.y).toBe(Math.max(y, 0));
    } while (y > 0);
    const landed = sim.all('landed').filter((e) => e.detail.fighter === DUMMY);
    expect(landed.map((e) => e.time)).toEqual([time + ticks]);
    sim.untilCount('knocked_down');
    expect(sim.all('knocked_down').map((e) => e.time)).toEqual([time + ticks + 1]);
    expect(sim.all('combo_ended').map((e) => e.detail)).toEqual([{ target: DUMMY, hits: 1, damage: 75 }]);
    expect(sim.dummy).toMatchObject({ status: 'knockdown', grounded: true, spikesTaken: 0, knockdownOnLanding: false, vel: { x: 0, y: 0, z: 0 } });
    sim.untilCount('got_up');
    expect(sim.all('bounced')).toHaveLength(1);
  });

  it('is not there when the data has the bounce speed 0', () => {
    const sim = new Sim({ context: spikeContext({ ...SPIKE, bounceSpeed: 0 }) }).spike().untilCount('knocked_down');
    expect(sim.all('bounced')).toEqual([]);
    expect(sim.all('landed').filter((e) => e.detail.fighter === DUMMY).at(0)!.time).toBe(sim.all('knocked_down')[0]!.time - 1);
  });

  it('is not there for an air hit with no spike', () => {
    const sim = new Sim({ context: testContext() }).spike().untilCount('knocked_down');
    expect(sim.all('bounced')).toEqual([]);
    expect(sim.dummy.spikesTaken).toBe(0);
  });

  it('takes a hit in the same combo, and the next landing is a knockdown', () => {
    const sim = new Sim().spike().untilCount('bounced').land();
    sim.until(() => sim.dummy.vel.y < 0 && sim.dummy.pos.y < 9000, 'the way down');
    sim.tap('lp');
    sim.untilCount('hit', 2);
    expect(sim.all('hit')[1]!.detail).toMatchObject({ moveId: 't-jab', comboHits: 2 });
    expect(sim.dummy).toMatchObject({ status: 'launched', vel: { x: 150, y: hitRules.airHitSpeedY }, bounceSpeed: 0, spikesTaken: 1 });
    sim.untilCount('knocked_down');
    expect(sim.all('bounced')).toHaveLength(1);
    expect(sim.all('combo_ended').map((e) => e.detail.hits)).toEqual([2]);
  });

  it('can take a hit on its first tick', () => {
    const probe = new Sim().spike().untilCount('bounced');
    // The jab hits on the tick 4 after its press.
    const press = probe.all('bounced')[0]!.time - 4;
    const jab = testMoves().map((m) => (m.id === 't-jab' ? { ...m, hits: [testHit({ box: { x: 0, y: 0, w: 9000, h: 3000, depth: 3000, reach: 0 } })] } : m));
    const moves = jab.map((m) => (m.id === 't-air-heavy' ? { ...m, hits: m.hits.map((h) => ({ ...h, spike: SPIKE })) } : m));
    const sim = new Sim({ context: testContext({ moves }) }).spike().land();
    sim.until(() => sim.state.tick === press, 'the press');
    sim.tap('lp');
    sim.untilCount('hit', 2);
    expect(sim.all('hit')[1]!.time).toBe(sim.all('bounced')[0]!.time);
    expect(sim.dummy.vel.y).toBe(hitRules.airHitSpeedY);
  });
});

describe('one bounce for each combo', () => {
  /** After the bounce of the first spike, the player spikes the target again. */
  function second(): Sim {
    const sim = new Sim().spike().untilCount('bounced');
    sim.until(() => sim.dummy.vel.y < 300, 'the top of the bounce');
    sim.lift(sim.f, sim.dummy.pos.y);
    sim.f.chainUsed = [];
    sim.tap('hp');
    return sim.untilCount('hit', 2);
  }

  it('a second spike sends the target down, and it is knocked down at once on landing', () => {
    const sim = second();
    expect(sim.dummy).toMatchObject({ vel: { y: -SPIKE.speedDown }, bounceSpeed: 0, bounceBy: -1, spikesTaken: 2 });
    sim.untilCount('knocked_down');
    expect(sim.all('bounced')).toHaveLength(1);
    expect(sim.all('landed').filter((e) => e.detail.fighter === DUMMY).at(-1)!.time).toBe(sim.all('knocked_down')[0]!.time - 1);
    expect(sim.all('combo_ended').map((e) => e.detail.hits)).toEqual([2]);
  });

  it('the next combo has a bounce again', () => {
    const sim = second().untilCount('got_up');
    expect(sim.dummy.spikesTaken).toBe(0);
    sim.land();
    sim.f.pos.x = sim.dummy.pos.x - 5500;
    sim.lift(sim.f, 9000);
    sim.lift(sim.dummy, 9000);
    sim.tap('hp');
    sim.untilCount('hit', 3).untilCount('bounced', 2);
    expect(sim.all('hit')[2]!.detail.comboHits).toBe(1);
  });

  it('a hit before the floor takes the bounce away: the last hit decides the motion', () => {
    const sim = new Sim().spike(25000);
    sim.lift(sim.f, sim.dummy.pos.y - 5000);
    sim.tap('lp');
    sim.untilCount('hit', 2);
    expect(sim.all('bounced')).toEqual([]);
    expect(sim.dummy).toMatchObject({ vel: { y: hitRules.airHitSpeedY }, bounceSpeed: 0, bounceBy: -1, spikesTaken: 1 });
    sim.untilCount('knocked_down');
    expect(sim.all('bounced')).toEqual([]);
  });

  it('the reset of the room clears the spike', () => {
    const sim = new Sim().spike();
    sim.tick(1, [{ kind: 'training-reset', dummyPlace: 'center' }]);
    expect(sim.dummy).toMatchObject({ status: 'neutral', bounceSpeed: 0, bounceBy: -1, spikesTaken: 0 });
    sim.tick(60);
    expect(sim.all('bounced')).toEqual([]);
  });
});

describe('a spike on a target on the ground', () => {
  /** The player falls from a jump on the standing dummy. */
  function fromJump(context: StepContext, guard = false): Sim {
    const sim = new Sim({ context });
    if (guard) sim.tick(1, [{ kind: 'set-dummy-mode', mode: 'guard-all' }]);
    sim.lift(sim.f, 10000);
    sim.f.vel.y = -300;
    sim.tap('hp');
    return sim;
  }

  it('is the same hit as one with no spike: a knockdown, and no bounce', () => {
    const [spiked, plain] = [ctx, testContext()].map((context) => {
      const sim = fromJump(context).untilCount('got_up');
      return { events: sim.events, state: sim.state };
    });
    expect(spiked!.events).toEqual(plain!.events);
    expect(spiked!.state).toEqual(plain!.state);
    const names = spiked!.events.map((e) => e.name);
    expect(names).toContain('knocked_down');
    expect(names).not.toContain('launched');
    expect(names).not.toContain('bounced');
  });

  it('gives hit stun when the hit has no knockdown', () => {
    const moves = testMoves().map((m) => (m.id === 't-air-heavy' ? { ...m, hits: m.hits.map((h) => ({ ...h, knockdown: false, spike: SPIKE })) } : m));
    const sim = fromJump(testContext({ moves })).untilCount('hit');
    expect(sim.dummy).toMatchObject({ status: 'hitstun', grounded: true, vel: { x: 150, y: 0 }, spikesTaken: 0, bounceSpeed: 0 });
  });

  it('can be guarded, and the speed of the attacker stays', () => {
    const sim = fromJump(ctx, true).untilCount('guarded');
    expect(sim.dummy).toMatchObject({ status: 'blockstun', grounded: true, spikesTaken: 0 });
    expect(sim.f.vel.y).toBeLessThan(-300);
  });

  it('gives the launch of a hit that has a launch too', () => {
    const both = testMove({
      id: 't-both', input: { motion: 'none', buttons: ['mk'] }, chainStep: 4, cancels: [],
      hits: [testHit({ launch: { vx: 80, vy: 1300 }, spike: SPIKE })],
    });
    const sim = new Sim({ context: spikeContext(SPIKE, [both]) });
    sim.tap('mk');
    sim.untilCount('hit');
    expect(sim.dummy).toMatchObject({ status: 'launched', vel: { x: 80, y: 1300 }, bounceSpeed: 0, spikesTaken: 0 });
  });
});

describe('the air finisher with the real content', () => {
  const real = loadContext();
  const FIRST: readonly Button[] = ['lp', 'lk', 'mp', 'mk'];
  const PAIRS: readonly (readonly [Button, Button])[] = [['lp', 'lk'], ['lp', 'mp'], ['lp', 'mk'], ['lk', 'mp'], ['lk', 'mk'], ['mp', 'mk']];

  interface Plan {
    /** Ticks after the first possible tick, for each press of the air combo. */
    readonly late: number;
    readonly pair: readonly [Button, Button];
    readonly finisher: Button;
    readonly gap?: number;
    readonly stick?: Sign;
    readonly facing?: Facing;
  }

  /** The launcher, the follow jump, four air normals, the double jump, two air normals and the spike, until the player is free on the ground. */
  function untilLanded({ late, pair, finisher, gap = 5500, stick = 0, facing = 1 }: Plan): Sim {
    const sim = new Sim({ context: real, gap, facing });
    const press = (button: Button, x: Sign = 0): void => {
      sim.tick(late);
      sim.hold(x, button);
    };
    const strike = (button: Button): void => {
      const count = sim.all('hit').length + 1;
      press(button);
      sim.untilCount('hit', count).until(() => sim.f.hitStop === 0, 'the end of the hit stop');
    };
    sim.hold(1, 'hp');
    sim.hold(0);
    sim.until(() => (sim.f.move?.frame ?? 0) >= 14 && sim.f.hitStop === 0, 'the jump cancel');
    press('jump');
    FIRST.forEach(strike);
    press('jump', stick);
    [...pair, finisher].forEach(strike);
    sim.hold(0);
    return sim.until(() => sim.f.grounded && sim.f.status === 'neutral', 'the landing of the player');
  }

  /** The hits of the combo when a jab comes `wait` ticks after the landing recovery. */
  function jabAfter(sim: Sim, wait: number): number {
    const start = sim.state;
    const count = sim.events.length;
    sim.tick(wait);
    sim.tap('lp');
    sim.tick(8);
    const hit = sim.events.slice(count).find((e) => e.name === 'hit');
    sim.state = start;
    sim.events.length = count;
    return Number(hit?.detail.comboHits ?? 0);
  }

  it.each([0, 3])('a jab in the bounce is hit 9, for each pair and each finisher, with presses %i ticks late', (late) => {
    const misses: string[] = [];
    for (const [i, pair] of PAIRS.entries()) {
      for (const finisher of ['hp', 'hk'] as const) {
        const sim = untilLanded({ late, pair, finisher, gap: 4500 + (i % 3) * 1000, stick: i % 2 === 0 ? 0 : 1 });
        expect(sim.all('bounced')).toHaveLength(1);
        for (const wait of [0, 3, 5]) if (jabAfter(sim, wait) !== 9) misses.push(`${pair.join(' ')} ${finisher}, wait ${wait}`);
      }
    }
    expect(misses).toEqual([]);
  });

  it.each([1, -1] as const)('the player lands near the body, with the body in front, facing %i', (facing) => {
    const sim = untilLanded({ late: 1, pair: ['lp', 'mk'], finisher: 'hp', facing });
    const ahead = facing * (sim.dummy.pos.x - sim.f.pos.x);
    expect(ahead).toBeGreaterThan(0);
    expect(ahead).toBeLessThan(10000);
  });

  it('a spike straight from the follow jump leaves the body in front of the player too', () => {
    const sim = new Sim({ context: real });
    sim.hold(1, 'hp');
    sim.hold(0);
    sim.until(() => (sim.f.move?.frame ?? 0) >= 14 && sim.f.hitStop === 0, 'the jump cancel');
    sim.tap('jump');
    sim.tap('hp');
    sim.untilCount('hit', 2).until(() => sim.f.grounded && sim.f.status === 'neutral', 'the landing of the player');
    expect(sim.all('bounced')).toHaveLength(1);
    expect(sim.dummy).toMatchObject({ status: 'launched', grounded: false });
    expect(sim.dummy.pos.x).toBeGreaterThan(sim.f.pos.x);
    expect(sim.dummy.pos.x - sim.f.pos.x).toBeLessThan(10000);
  });
});
