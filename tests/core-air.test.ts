// The three rules of the air combo (GDD, sections 5 and 7): the hang after an air hit, the follow jump and the air jump.
// The first blocks use the small test bundle. The last block plays the full combo with the real content.
import { describe, expect, it } from 'vitest';
import type { Button, Move, Rules } from '../src/content/schema.ts';
import {
  BUTTON_ORDER, createGame, DUMMY, hashState, makeContext, PLAYER, step,
  type Command, type DummyMode, type Facing, type FighterState, type GameEvent, type GameState, type Sign, type StepContext,
} from '../src/core/index.ts';
import { loadContext } from '../tools/content.ts';
import { testContext, testHit, testMove, testMoves, testRules } from './helpers/bundle.ts';

const ctx = testContext();
const { movement, hit: hitRules } = ctx.content.rules;
const { hang } = hitRules;
const FALL = movement.gravity;
const HANG_FALL = (FALL * hang.gravityPermille) / 1000;

/** The test bundle with other rule values and more moves. */
function withRules(change: (rules: Rules) => void, moves: readonly Move[] = []): StepContext {
  const rules = testRules();
  change(rules);
  return testContext({ rules, moves: [...testMoves(), ...moves] });
}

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

  /** Sets the held input, then plays one tick. `fwd` is relative to the facing. */
  hold(fwd: Sign, ...buttons: Button[]): void {
    this.tick(1, [{ kind: 'input', fighter: PLAYER, x: (fwd * this.f.facing || 0) as Sign, z: 0, buttons: mask(buttons) }]);
  }

  until(done: () => boolean, what: string): void {
    for (let i = 0; !done(); i++) {
      if (i > 200) throw new Error(`${what} did not come`);
      this.tick();
    }
  }

  all(name: GameEvent['name']): GameEvent[] {
    return this.events.filter((e) => e.name === name);
  }

  jumps(): unknown[] {
    return this.all('jumped').filter((e) => e.detail.fighter === PLAYER).map((e) => e.detail);
  }

  kinds(): unknown[] {
    return this.all('jumped').filter((e) => e.detail.fighter === PLAYER).map((e) => e.detail.kind);
  }

  mode(mode: DummyMode): void {
    this.tick(1, [{ kind: 'set-dummy-mode', mode }]);
  }

  /** Both fighters are in the air at this height, and the player falls. The dummy is free. */
  bothInAir(y = 9000): this {
    for (const f of [this.f, this.dummy]) {
      f.status = 'air';
      f.grounded = false;
      f.pos.y = y;
      f.vel = { x: 0, y: 0, z: 0 };
    }
    this.f.vel.y = -200;
    return this;
  }

  /** An air punch until its hit. */
  airHit(): this {
    this.hold(0, 'lp');
    this.hold(0);
    this.until(() => this.all('hit').length > 0, 'the air hit');
    return this;
  }

  /** Until the hit stop of the player is over. The next tick moves the player. */
  untilMoves(): this {
    this.until(() => this.f.hitStop === 0, 'the end of the hit stop');
    return this;
  }

  /** The launcher, until the first tick that can take the jump cancel. */
  launch(): this {
    this.hold(1, 'hp');
    this.hold(0);
    this.until(() => (this.f.move?.frame ?? 0) >= 14 && this.f.hitStop === 0, 'the jump cancel');
    return this;
  }
}

/** The y of a fighter for each tick after a start height and speed, with these falls. */
function arc(y: number, vy: number, falls: readonly number[]): number[] {
  return falls.map((fall) => {
    y += vy - (fall >> 1);
    vy -= fall;
    return y;
  });
}

function heights(sim: Sim, ticks: number): number[] {
  return Array.from({ length: ticks }, () => {
    sim.tick();
    return sim.f.pos.y;
  });
}

describe('the hang after an air hit', () => {
  it('sets the y speed, takes the x speed of the target and starts the count', () => {
    const sim = new Sim().bothInAir().airHit();
    expect(sim.f).toMatchObject({ hangTicks: hang.ticks, status: 'move', vel: { x: 150, y: hang.speedY } });
    expect(sim.dummy).toMatchObject({ status: 'launched', hangTicks: 0, vel: { x: 150, y: hitRules.airHitSpeedY } });
    expect(() => hashState(sim.state)).not.toThrow();
  });

  it('starts after the hit stop, and the gravity part ends after its ticks', () => {
    const sim = new Sim().bothInAir(20000).airHit();
    const { y } = sim.f.pos;
    sim.untilMoves();
    expect(sim.f).toMatchObject({ hangTicks: hang.ticks, pos: { y } });
    const falls = Array.from({ length: hang.ticks + 5 }, (_, i) => (i < hang.ticks ? HANG_FALL : FALL));
    expect(heights(sim, falls.length)).toEqual(arc(y, hang.speedY, falls));
    expect(sim.f.hangTicks).toBe(0);
  });

  it('keeps the two fighters near the same height for the time of a chain step', () => {
    const sim = new Sim().bothInAir(20000).airHit().untilMoves();
    const before = sim.dummy.pos.y - sim.f.pos.y;
    // The slowest air normal hits on frame 10. The player has 3 more ticks. The body in the air is 12000 high.
    for (let i = 0; i < 13; i++) {
      sim.tick();
      expect(Math.abs(sim.dummy.pos.y - sim.f.pos.y - before)).toBeLessThan(1500);
    }
  });

  it.each([1, -1] as const)('takes the part of the x speed that the rule gives, facing %i', (facing) => {
    const context = withRules((r) => { r.hit.hang.carryXPermille = 500; });
    expect(new Sim({ context, facing }).bothInAir().airHit().f.vel.x).toBe(facing * 75);
  });

  it('is not there for a target on the ground', () => {
    const sim = new Sim();
    sim.hold(0, 'jump');
    sim.tick(28);
    const falls = sim.f.vel.y;
    expect(falls).toBeLessThan(0);
    sim.airHit();
    expect(sim.dummy.status).toBe('hitstun');
    expect(sim.f.hangTicks).toBe(0);
    expect(sim.f.vel.y).toBeLessThan(falls);
  });

  it('is not there for a guarded hit', () => {
    const sim = new Sim();
    sim.mode('guard-all');
    sim.hold(0, 'jump');
    sim.tick(28);
    sim.hold(0, 'lp');
    sim.until(() => sim.all('guarded').length > 0, 'the guard');
    expect(sim.f.hangTicks).toBe(0);
    expect(sim.f.vel.y).toBeLessThan(0);
  });

  it('is not there for an attacker on the ground', () => {
    const sim = new Sim();
    sim.dummy.status = 'air';
    sim.dummy.grounded = false;
    sim.dummy.pos.y = 3000;
    sim.airHit();
    expect(sim.dummy.status).toBe('launched');
    expect(sim.f).toMatchObject({ grounded: true, hangTicks: 0, vel: { x: 0, y: 0 } });
  });

  it('is not there for two fighters that hit each other on one tick', () => {
    const sim = new Sim().bothInAir();
    sim.dummy.control = 'player';
    sim.tick(1, [PLAYER, DUMMY].map((fighter) => ({ kind: 'input', fighter, x: 0, z: 0, buttons: mask(['lp']) })));
    sim.tick(5);
    expect(sim.all('hit')).toHaveLength(2);
    for (const f of [sim.f, sim.dummy]) expect(f).toMatchObject({ status: 'launched', hangTicks: 0, vel: { y: hitRules.airHitSpeedY } });
  });

  it('ends when a hit touches the fighter that hangs, when it lands and at a reset', () => {
    const struck = new Sim().bothInAir().airHit().untilMoves();
    struck.dummy.control = 'player';
    struck.dummy.status = 'air';
    struck.tick(1, [{ kind: 'input', fighter: DUMMY, x: 0, z: 0, buttons: mask(['lp']) }]);
    struck.until(() => struck.f.status === 'launched', 'the hit on the player');
    expect(struck.f.hangTicks).toBe(0);

    const low = new Sim({ context: withRules((r) => { r.hit.hang.ticks = 200; }) }).bothInAir(2000).airHit();
    low.until(() => low.f.grounded, 'the landing');
    expect(low.f.hangTicks).toBe(0);

    const reset = new Sim().bothInAir().airHit();
    reset.tick(1, [{ kind: 'training-reset', dummyPlace: 'center' }]);
    expect(reset.f).toMatchObject({ hangTicks: 0, airJumpsUsed: 0 });
  });

  it('counts in the frame advantage of a hit that follows', () => {
    // The punch still hangs when a second window hits a fighter on the ground.
    const two = testMove({
      id: 't-two', stance: 'air', input: { motion: 'none', buttons: ['mk'] }, startup: 4, active: 12, recovery: 4, endsOnLanding: true,
      hits: [testHit({ fromFrame: 5, toFrame: 6, box: { x: 0, y: 0, w: 7000, h: 6000, depth: 3000, reach: 0 } }),
        testHit({ fromFrame: 12, toFrame: 16, box: { x: 0, y: -9000, w: 7000, h: 12000, depth: 3000, reach: 0 } })],
      cancels: [],
    });
    const sim = new Sim({ context: withRules(() => {}, [two]) }).bothInAir(4000);
    sim.hold(0, 'mk');
    sim.until(() => sim.all('hit').length === 1, 'the first hit');
    sim.untilMoves();
    Object.assign(sim.dummy, { status: 'neutral', grounded: true, pos: { ...sim.dummy.pos, y: 0 }, vel: { x: 0, y: 0, z: 0 } });
    sim.until(() => sim.all('hit').length === 2, 'the second hit');
    expect(sim.f.hangTicks).toBeGreaterThan(0);
    const { advantage } = sim.all('hit')[1]!.detail;
    sim.until(() => sim.f.move === null && sim.dummy.status === 'neutral', 'the end');
    const free = sim.all('status_changed').filter((e) => e.detail.fighter === DUMMY && e.detail.to === 'neutral').at(-1)!.time;
    expect(free - (sim.all('move_ended').at(-1)!.time + 1)).toBe(advantage);
  });

  it('off: with 0 ticks, the attacker keeps its speed and falls with the full gravity', () => {
    const context = withRules((r) => { r.hit.hang = { speedY: 0, ticks: 0, gravityPermille: 0, carryXPermille: 0 }; });
    const sim = new Sim({ context }).bothInAir(20000);
    sim.f.vel.x = 40;
    const start = { y: sim.f.pos.y, vy: sim.f.vel.y };
    sim.hold(0, 'lp');
    const ys = [sim.f.pos.y];
    while (sim.all('hit').length === 0) ys.push(...heights(sim, 1));
    sim.untilMoves();
    ys.push(...heights(sim, 15));
    expect(ys).toEqual(arc(start.y, start.vy, ys.map(() => FALL)));
    expect(sim.f).toMatchObject({ hangTicks: 0, vel: { x: 40 } });
  });
});

describe('the follow jump', () => {
  const { followJump } = movement;

  it.each([1, -1] as const)('brings the fighter to the launched target with no stick, facing %i', (facing) => {
    const sim = new Sim({ facing }).launch();
    sim.hold(0, 'jump');
    expect(sim.kinds()).toEqual(['follow']);
    sim.tick(followJump.ticks - 1);
    // Each division rounds one time, so the miss is less than 1 for each tick.
    expect(Math.abs(facing * (sim.dummy.pos.x - sim.f.pos.x) - followJump.gapTmm)).toBeLessThan(followJump.ticks);
    expect(Math.abs(sim.dummy.pos.y - sim.f.pos.y - followJump.belowTmm)).toBeLessThan(followJump.ticks);
    expect(() => hashState(sim.state)).not.toThrow();
  });

  it('is higher and faster than a normal jump, also when the target is low', () => {
    const apex = (sim: Sim): number => {
      let top = 0;
      sim.until(() => {
        top = Math.max(top, sim.f.pos.y);
        return sim.f.grounded;
      }, 'the landing');
      return top;
    };
    const normal = new Sim();
    normal.hold(0, 'jump');
    for (const y of [null, 500]) {
      const sim = new Sim().launch();
      if (y !== null) Object.assign(sim.dummy, { pos: { ...sim.dummy.pos, y }, vel: { x: 0, y: 0, z: 0 } });
      sim.hold(0, 'jump');
      expect(sim.f.vel.y).toBeGreaterThanOrEqual(followJump.minSpeedY - FALL);
      expect(apex(sim)).toBeGreaterThan(13100);
    }
    expect(apex(normal)).toBeLessThan(13100);
  });

  it('gets its speed one time: the stick and the target change nothing after the start', () => {
    const path = (change: (sim: Sim) => void): number[][] => {
      const sim = new Sim().launch();
      sim.hold(0, 'jump');
      change(sim);
      return Array.from({ length: 15 }, () => {
        sim.tick();
        return [sim.f.pos.x, sim.f.pos.y];
      });
    };
    const still = path(() => {});
    expect(path((sim) => { sim.dummy.vel.x = -700; })).toEqual(still);
    expect(path((sim) => { sim.state.fighters[PLAYER]!.input.held.x = -1; })).toEqual(still);
  });

  it('keeps to the largest speeds of the rules', () => {
    const context = withRules((r) => { Object.assign(r.movement.followJump, { ticks: 2, maxSpeedX: 600, maxSpeedY: 1300 }); });
    const sim = new Sim({ context }).launch();
    sim.dummy.pos.x += 9000;
    sim.hold(0, 'jump');
    expect(sim.f.vel).toEqual({ x: 600, y: 1300 - FALL, z: 0 });
  });

  it('aims at the place where the wall stops the target', () => {
    const sim = new Sim().launch();
    const wall = ctx.content.rules.room.lengthTmm - 2250;
    sim.f.pos.x = wall - 6000;
    sim.dummy.pos.x = wall - 100;
    sim.hold(0, 'jump');
    sim.tick(followJump.ticks - 1);
    expect(sim.dummy.pos.x).toBe(wall);
    expect(Math.abs(wall - sim.f.pos.x - followJump.gapTmm)).toBeLessThan(followJump.ticks);
  });

  it('needs a launch of this hit: a hit with no launch, and a target that landed, give a normal jump', () => {
    const cancels: Move['cancels'] = [{ into: 'jump', on: ['hit', 'guard'], fromFrame: 5, toFrame: 14 }];
    const poke = testMove({ id: 't-poke', input: { motion: 'none', buttons: ['mk'] }, chainStep: 4, cancels });
    const plain = new Sim({ context: withRules(() => {}, [poke]) });
    plain.hold(0, 'mk');
    plain.until(() => plain.all('hit').length > 0, 'the hit');
    plain.untilMoves().hold(0, 'jump');
    expect(plain.jumps()).toEqual([{ fighter: PLAYER, vx: movement.jumpSpeedX, kind: 'ground' }]);

    const landed = new Sim().launch();
    Object.assign(landed.dummy, { status: 'knockdown', grounded: true, ticksLeft: 20, pos: { ...landed.dummy.pos, y: 0 } });
    landed.hold(0, 'jump');
    expect(landed.kinds()).toEqual(['ground']);
  });

  it('is not there after a guarded launcher', () => {
    const moves = testMoves().map((m) => (m.id === 't-upper' ? { ...m, cancels: m.cancels.map((c) => ({ ...c, on: [...c.on, 'guard' as const] })) } : m));
    const sim = new Sim({ context: testContext({ moves }) });
    sim.mode('guard-all');
    sim.launch();
    sim.hold(0, 'jump');
    expect(sim.all('guarded')).toHaveLength(1);
    expect(sim.kinds()).toEqual(['ground']);
  });

  it.each([1, -1] as const)('off: with 0 ticks, the launcher cancels into the normal jump toward the facing %i', (facing) => {
    const context = withRules((r) => {
      r.movement.followJump = { ticks: 0, gapTmm: 0, belowTmm: 0, minSpeedY: 0, maxSpeedY: 0, maxSpeedX: 0 };
    });
    const sim = new Sim({ context, facing }).launch();
    const { x } = sim.f.pos;
    sim.hold(0, 'jump');
    expect(sim.jumps()).toEqual([{ fighter: PLAYER, vx: facing * movement.jumpSpeedX, kind: 'ground' }]);
    const ys = [sim.f.pos.y, ...heights(sim, 20)];
    expect(ys).toEqual(arc(0, movement.jumpSpeedY, ys.map(() => FALL)));
    expect(sim.f.pos.x).toBe(x + facing * movement.jumpSpeedX * 21);
  });
});

describe('the jump in the air', () => {
  function jumped(context: StepContext = ctx, ticks = 15): Sim {
    const sim = new Sim({ context, gap: 30000 });
    sim.hold(0, 'jump');
    sim.hold(0);
    sim.tick(ticks);
    return sim;
  }

  it.each([-1, 0, 1] as const)('a new press goes to the held stick %i, with the speed of the rules', (x) => {
    const sim = jumped();
    const { y } = sim.f.pos;
    sim.hold(x, 'jump');
    expect(sim.jumps()[1]).toEqual({ fighter: PLAYER, vx: x * movement.jumpSpeedX || 0, kind: 'air' });
    expect(sim.f).toMatchObject({ status: 'air', facing: 1, airJumpsUsed: 1, pos: { y: y + movement.jumpSpeedY -(FALL >> 1) } });
    expect(() => hashState(sim.state)).not.toThrow();
  });

  it('works one time before the landing, and the landing gives it back', () => {
    const sim = jumped();
    for (let i = 0; i < 2; i++) {
      sim.hold(0, 'jump');
      sim.hold(0);
      sim.tick(8); // Longer than the input buffer.
    }
    expect(sim.kinds()).toEqual(['ground', 'air']);
    sim.until(() => sim.f.grounded, 'the landing');
    expect(sim.f.airJumpsUsed).toBe(0);
    for (let i = 0; i < 2; i++) {
      sim.hold(0, 'jump');
      sim.hold(0);
      sim.tick(8);
    }
    expect(sim.kinds()).toEqual(['ground', 'air', 'ground', 'air']);
  });

  it('counts to the number of the rules', () => {
    const sim = jumped(withRules((r) => { r.movement.airJumps = 2; }), 5);
    for (let i = 0; i < 3; i++) {
      sim.hold(0, 'jump');
      sim.hold(0);
      sim.tick(8);
    }
    expect(sim.kinds()).toEqual(['ground', 'air', 'air']);
  });

  it('needs a new press and a free status', () => {
    const held = new Sim({ gap: 30000 });
    held.hold(0, 'jump');
    held.tick(20);
    expect(held.kinds()).toEqual(['ground']);

    const busy = jumped();
    busy.hold(0, 'lp');
    busy.hold(0, 'jump');
    busy.tick(10);
    expect(busy.kinds()).toEqual(['ground']);

    const hit = new Sim().bothInAir();
    hit.f.status = 'launched';
    hit.hold(0, 'jump');
    expect(hit.kinds()).toEqual([]);
  });

  /** An air punch with a jump cancel, on hit only. */
  const cancelMoves = testMoves().map((m) => (m.id === 't-air'
    ? { ...m, cancels: [...m.cancels, { into: 'jump' as const, on: ['hit' as const], fromFrame: 5, toFrame: 30 }] } : m));
  const withCancel = testContext({ moves: cancelMoves });

  it('an air normal with the target "jump" cancels into it on hit, and the air chain starts again', () => {
    const sim = new Sim({ context: withCancel }).bothInAir().airHit().untilMoves();
    sim.hold(1, 'jump');
    expect(sim.all('move_ended').at(-1)!.detail).toMatchObject({ moveId: 't-air', reason: 'cancel' });
    expect(sim.jumps()).toEqual([{ fighter: PLAYER, vx: movement.jumpSpeedX, kind: 'air' }]);
    expect(sim.f).toMatchObject({ status: 'air', move: null, hangTicks: 0, chainUsed: [], airJumpsUsed: 1 });
    sim.hold(0, 'lp');
    expect(sim.f.move?.moveId).toBe('t-air');
  });

  it('does not cancel a normal that has no such target, that missed, or that a guard stopped', () => {
    const none = new Sim().bothInAir().airHit().untilMoves();
    none.hold(0, 'jump');
    expect(none.kinds()).toEqual([]);
    for (const result of ['whiff', 'guard'] as const) {
      const sim = new Sim({ context: withCancel, gap: 30000 }).bothInAir();
      sim.hold(0, 'lp');
      sim.tick(4);
      sim.f.move!.result = result;
      sim.hold(0, 'jump');
      expect(sim.kinds()).toEqual([]);
    }
  });

  it('does not cancel when no jump is left', () => {
    const sim = new Sim({ context: withCancel }).bothInAir();
    sim.f.airJumpsUsed = 1;
    sim.airHit().untilMoves();
    sim.hold(0, 'jump');
    expect(sim.kinds()).toEqual([]);
    expect(sim.f.status).toBe('move');
  });

  it('one is left after a follow jump', () => {
    const sim = new Sim().launch();
    sim.hold(0, 'jump');
    expect(sim.f.airJumpsUsed).toBe(0);
    sim.hold(0);
    sim.hold(0, 'jump');
    sim.hold(0);
    sim.hold(0, 'jump');
    expect(sim.kinds()).toEqual(['follow', 'air']);
  });

  it('off: with 0 jumps, a press in the air changes nothing, and no air normal cancels into a jump', () => {
    const none = withRules((r) => { r.movement.airJumps = 0; });
    const sim = jumped(none, 10);
    sim.hold(1, 'jump');
    sim.hold(0);
    const ys = heights(sim, 15);
    const all = arc(0, movement.jumpSpeedY, Array.from({ length: 29 }, () => FALL));
    expect(ys).toEqual(all.slice(-15));
    expect(sim.kinds()).toEqual(['ground']);

    const context = testContext({ rules: none.content.rules, moves: cancelMoves });
    const chain = new Sim({ context }).bothInAir().airHit().untilMoves();
    chain.hold(0, 'jump');
    expect(chain.f).toMatchObject({ status: 'move', move: { moveId: 't-air' }, airJumpsUsed: 0 });
    expect(chain.kinds()).toEqual([]);
  });
});

describe('the air combo with the real content', () => {
  const real = loadContext();
  const FIRST: readonly Button[] = ['lp', 'lk', 'mp', 'mk'];
  const PAIRS: readonly (readonly [Button, Button])[] = [['lp', 'lk'], ['lp', 'mp'], ['lp', 'mk'], ['lk', 'mp'], ['lk', 'mk'], ['mp', 'mk']];

  interface Plan {
    /** Ticks after the first possible tick, for each of the 8 presses after the launcher. */
    readonly late: readonly number[];
    readonly gap?: number;
    readonly facing?: Facing;
    readonly pair?: readonly [Button, Button];
    /** The stick for the double jump. */
    readonly stick?: Sign;
    readonly wall?: boolean;
    readonly context?: StepContext;
  }

  /** Launcher, follow jump, four air normals, double jump, two air normals. Returns the hits of the combo. */
  function play(plan: Plan): number {
    const { late, gap = 5500, facing = 1, pair = ['lp', 'mk'], stick = 0, wall = false, context = real } = plan;
    const sim = new Sim({ gap, facing, context });
    if (wall) {
      const shift = facing === 1 ? 113000 - sim.dummy.pos.x : 7000 - sim.dummy.pos.x;
      sim.f.pos.x += shift;
      sim.dummy.pos.x += shift;
    }
    let presses = 0;
    let hits = 1;
    const press = (button: Button, x: Sign = 0): void => {
      sim.tick(late[presses++] ?? 0);
      // The button stays down until the next press, so that press can come on the first possible tick.
      sim.hold(x, button);
    };
    /** False: the normal did not hit before its active frames ended. */
    const strike = (button: Button): boolean => {
      press(button);
      for (let i = 0; i < 15 && sim.all('hit').length === hits; i++) sim.tick();
      if (sim.all('hit').length === hits) return false;
      hits += 1;
      sim.untilMoves();
      return true;
    };
    sim.launch();
    press('jump');
    if (!FIRST.every(strike)) return hits;
    press('jump', stick);
    pair.every(strike);
    if (context === real) expect(sim.kinds()).toEqual(['follow', 'air']);
    return Number(sim.all('hit').at(-1)!.detail.comboHits);
  }

  it.each([0, 1, 2, 3])('has 7 hits when each press comes %i ticks after the first possible tick', (ticks) => {
    const late = Array.from({ length: 8 }, () => ticks);
    const misses: string[] = [];
    for (const gap of [4500, 5000, 5800, 6500]) {
      for (const pair of PAIRS) {
        for (const stick of [0, 1] as const) {
          const hits = play({ late, gap, pair, stick });
          if (hits !== 7) misses.push(`gap ${gap}, ${pair.join(' ')}, stick ${stick}: ${hits}`);
        }
      }
    }
    expect(misses).toEqual([]);
  });

  it('has 7 hits for each mix of a press on time and a press 3 ticks late', () => {
    const misses: string[] = [];
    for (let bits = 0; bits < 256; bits++) {
      const late = Array.from({ length: 8 }, (_, i) => (bits & (1 << i) ? 3 : 0));
      const hits = play({ late, gap: 4500 + (bits % 3) * 1000, pair: PAIRS[bits % PAIRS.length]!, stick: bits % 5 === 0 ? 1 : 0 });
      if (hits !== 7) misses.push(`${late.join('')}: ${hits}`);
    }
    expect(misses).toEqual([]);
  }, 30_000);

  it.each([1, -1] as const)('has 7 hits near the wall and in the middle, facing %i', (facing) => {
    for (const wall of [false, true]) expect(play({ late: [1, 0, 2, 0, 1, 2, 0, 1], facing, wall })).toBe(7);
  });

  it('needs the rules: without them, the same presses do not have 7 hits', () => {
    const rules = structuredClone(real.content.rules);
    rules.hit.hang.ticks = 0;
    const context = makeContext({ ...real.content, rules });
    expect(play({ late: [2, 2, 2, 2, 2, 2, 2, 2], context })).toBeLessThan(7);
  });
});
