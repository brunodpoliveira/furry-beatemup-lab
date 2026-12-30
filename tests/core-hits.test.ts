import { describe, expect, it } from 'vitest';
import type { Button, Move } from '../src/content/schema.ts';
import {
  BUTTON_ORDER, createGame, DUMMY, hashState, PLAYER, step,
  type Command, type Facing, type FighterState, type GameEvent, type GameState, type Sign, type StepContext,
} from '../src/core/index.ts';
import { testContext, testHit, testMove, testMoves } from './helpers/bundle.ts';

const ctx = testContext();
const { rules } = ctx.content;
const JAB_ACTIVE = 4; // The jab starts on tick 0. Its first active frame plays on tick 4.

function withMoves(...moves: Move[]): StepContext {
  return testContext({ moves: [...testMoves(), ...moves] });
}

/** Plays real inputs through `step`. The player stands `gap` in front of the dummy. */
class Sim {
  state: GameState;
  readonly events: GameEvent[] = [];
  private readonly ctx: StepContext;

  constructor(options: { gap?: number; facing?: Facing; context?: StepContext } = {}) {
    const { gap = 6000, facing = 1, context = ctx } = options;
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

  /** The input command of the player. `fwd` is relative to the facing. */
  command(fwd: Sign, z: Sign, ...buttons: Button[]): Command {
    return { kind: 'input', fighter: PLAYER, x: (fwd * this.f.facing || 0) as Sign, z, buttons: mask(...buttons) };
  }

  hold(fwd: Sign, z: Sign, ...buttons: Button[]): void {
    this.tick(1, [this.command(fwd, z, ...buttons)]);
  }

  press(...buttons: Button[]): void {
    this.hold(0, 0, ...buttons);
  }

  rush(): void {
    this.hold(0, 1);
    this.hold(1, 1);
    this.hold(1, 0);
    this.press('lk');
  }

  dummyGuards(on = true): void {
    this.dummy.input.held.buttons = on ? mask('guard') : 0;
  }

  until(done: () => boolean, what: string): void {
    for (let i = 0; !done(); i++) {
      if (i > 300) throw new Error(`${what} did not come`);
      this.tick();
    }
  }

  untilEvent(name: GameEvent['name']): GameEvent {
    this.until(() => this.all(name).length > 0, name);
    return this.all(name)[0]!;
  }

  all(name: GameEvent['name']): GameEvent[] {
    return this.events.filter((e) => e.name === name);
  }

  one(name: GameEvent['name']): GameEvent {
    const found = this.all(name);
    expect(found, name).toHaveLength(1);
    return found[0]!;
  }

  statusTime(fighter: number, to: string): number {
    const found = this.all('status_changed').filter((e) => e.detail.fighter === fighter && e.detail.to === to);
    expect(found, `status ${to}`).toHaveLength(1);
    return found[0]!.time;
  }
}

function mask(...buttons: Button[]): number {
  return buttons.reduce((m, b) => m | (1 << BUTTON_ORDER.indexOf(b)), 0);
}

describe('a strike', () => {
  it('hits the dummy one time, on the tick of the first active frame', () => {
    const sim = new Sim();
    sim.press('lp');
    sim.tick(60);
    const hit = sim.one('hit');
    expect(hit.time).toBe(JAB_ACTIVE);
    expect(hit.time).toBe(sim.one('move_active').time);
    expect(sim.dummy.health).toBe(970);
    expect(hit.detail).toEqual({
      attacker: PLAYER, target: DUMMY, moveId: 't-jab', damage: 30, scalePermille: 1000, comboHits: 1, hitStun: 14, hitStop: 6,
      advantage: 14 - (3 + 7 - 1),
    });
    expect(sim.f.health).toBe(1000);
  });

  it('gives 14 ticks of hitstun after the hit stop', () => {
    const sim = new Sim();
    sim.press('lp');
    sim.tick(JAB_ACTIVE + 6);
    expect(sim.dummy).toMatchObject({ status: 'hitstun', hitStop: 0, ticksLeft: 14 });
    let ticks = 0;
    for (sim.tick(); sim.dummy.status === 'hitstun'; sim.tick()) ticks += 1;
    expect(ticks).toBe(14);
    expect(sim.dummy.status).toBe('neutral');
  });

  it('freezes the attacker and the target for the hit stop', () => {
    const sim = new Sim();
    sim.press('lp');
    sim.tick(JAB_ACTIVE);
    const x = sim.dummy.pos.x;
    for (let left = 6; left > 0; left--) {
      expect(sim.f).toMatchObject({ hitStop: left, move: { frame: 5 } });
      expect(sim.dummy.hitStop).toBe(left);
      sim.tick();
    }
    expect(sim.f.move?.frame).toBe(5);
    expect(sim.dummy.pos.x).toBe(x);
    sim.tick();
    expect(sim.f.move?.frame).toBe(6);
    expect(sim.dummy.pos.x).toBe(x + 150);
  });

  it.each([1, -1] as const)('pushes the target away, facing %i', (facing) => {
    const sim = new Sim({ facing });
    const x = sim.dummy.pos.x;
    sim.press('lp');
    sim.tick(40);
    expect(sim.dummy.pos.x - x).toBe(facing * (150 + 90 + 30));
    expect(() => hashState(sim.state)).not.toThrow();
  });

  it('that hits behind the attacker pushes the target away too', () => {
    const sim = new Sim();
    sim.dummy.pos.x = sim.f.pos.x - 6000;
    // The held guard keeps the facing.
    sim.hold(0, 1, 'guard');
    sim.hold(-1, 1, 'guard');
    sim.hold(-1, 0, 'guard');
    sim.hold(0, 0, 'guard', 'lk');
    expect(sim.untilEvent('hit').detail.moveId).toBe('t-spin');
    expect(sim.f.facing).toBe(1);
    expect(sim.dummy.vel.x).toBe(-300);
  });

  it.each([[4999, 1], [5000, 0]])('of reach 0 at a z distance of %i gives %i hits', (distance, hits) => {
    const sim = new Sim();
    sim.dummy.pos.z += distance;
    sim.press('lp');
    sim.tick(20);
    expect(sim.all('hit')).toHaveLength(hits);
    expect(sim.dummy.health).toBe(1000 - 30 * hits);
  });

  it('ends the move of the target with the reason "hit"', () => {
    const sim = new Sim();
    sim.dummy.status = 'move';
    sim.dummy.move = { moveId: 't-hook', frame: 20, result: 'whiff', hitLog: [], landedAtFrame: 0, armorLeft: 0, buttons: [], openGroups: [] };
    sim.press('lp');
    sim.tick(JAB_ACTIVE);
    expect(sim.one('move_ended').detail).toEqual({ fighter: DUMMY, moveId: 't-hook', frames: 25, reason: 'hit' });
    expect(sim.dummy).toMatchObject({ status: 'hitstun', move: null });
  });

  it('does not take the health below 0', () => {
    const sim = new Sim();
    sim.dummy.health = 10;
    sim.press('lp');
    sim.tick(JAB_ACTIVE);
    expect(sim.dummy.health).toBe(0);
  });

  it('of an air move does not hit after the landing', () => {
    // The landing recovery plays frames that are inside the hit window of the data.
    const long = testMove({
      id: 't-long', stance: 'air', input: { motion: 'none', buttons: ['mk'] }, startup: 4, active: 40, recovery: 20, endsOnLanding: true,
      hits: [testHit({ fromFrame: 5, toFrame: 44, box: { x: 0, y: 0, w: 6000, h: 4000, reach: 0 } })], cancels: [],
    });
    const sim = new Sim({ context: withMoves(long) });
    sim.dummy.pos.z = 2500; // Out of the way until the landing.
    sim.state.training.dummyPlane = 'back';
    sim.press('jump');
    sim.tick(30);
    sim.press('mk');
    sim.untilEvent('landed');
    expect(sim.f.move?.frame).toBeLessThan(40);
    sim.dummy.pos.z = sim.f.pos.z;
    sim.state.training.dummyPlane = 'middle'; // The plane of the player, so the dummy stays in the box.
    sim.tick(18); // The landing tick played the first of the 20 recovery frames.
    expect(sim.f.move).not.toBeNull();
    expect(sim.all('hit')).toEqual([]);
  });
});

describe('guard', () => {
  it('a normal does no damage', () => {
    const sim = new Sim();
    sim.dummyGuards();
    sim.press('lp');
    sim.tick(JAB_ACTIVE);
    expect(sim.f.move?.result).toBe('guard');
    expect(sim.dummy).toMatchObject({ status: 'blockstun', health: 1000, vel: { x: 75 }, combo: { hits: 0 } });
    expect(sim.f.hitStop).toBe(6);
    expect(sim.one('guarded').detail).toEqual({
      attacker: PLAYER, target: DUMMY, moveId: 't-jab', chip: 0, blockStun: 10, hitStop: 6, advantage: 10 - (3 + 7 - 1),
    });
    sim.tick(60);
    expect(sim.all('hit')).toEqual([]);
    expect(sim.all('combo_ended')).toEqual([]);
    expect(sim.dummy.status).toBe('guard');
  });

  it('a special does chip damage with each hit', () => {
    const sim = new Sim();
    sim.dummyGuards();
    sim.rush();
    sim.tick(100);
    expect(sim.all('guarded').map((e) => e.detail.chip)).toEqual([3, 3]);
    expect(sim.all('hit')).toEqual([]);
    expect(sim.dummy.health).toBe(994);
  });

  it('a target in blockstun that does not hold guard takes the next hit', () => {
    const sim = new Sim();
    sim.dummyGuards();
    sim.rush();
    sim.untilEvent('guarded');
    sim.dummyGuards(false);
    sim.until(() => sim.f.move?.frame === 21, 'frame 21');
    expect(sim.one('guarded').time).toBeLessThan(sim.one('hit').time);
    expect(sim.f.move?.result).toBe('hit'); // The best result.
    expect(sim.all('status_changed').at(-1)!.detail).toEqual({ fighter: DUMMY, from: 'blockstun', to: 'knockdown' });
  });
});

describe('safe frames', () => {
  it('no hit touches the first ticks of a back dash', () => {
    for (const [ticksBefore, hitTick] of [[5, JAB_ACTIVE + 1], [6, JAB_ACTIVE]] as const) {
      const sim = new Sim();
      sim.press('lp');
      sim.tick(JAB_ACTIVE - 1);
      sim.dummy.status = 'backdash';
      sim.dummy.ticksLeft = 10;
      sim.dummy.statusTicks = ticksBefore; // The next tick is one more.
      expect(sim.untilEvent('hit').time).toBe(hitTick);
    }
  });

  it.each([['strike', 0], ['all', 0], ['throw', 1]] as const)('a move that is safe against %s takes %i hits', (against, hits) => {
    const safe = testMove({ id: 't-safe', startup: 30, hits: [], safe: [{ fromFrame: 1, toFrame: 20, against }] });
    const sim = new Sim({ context: withMoves(safe) });
    sim.dummy.status = 'move';
    sim.dummy.move = { moveId: 't-safe', frame: 0, result: 'whiff', hitLog: [], landedAtFrame: 0, armorLeft: 0, buttons: [], openGroups: [] };
    sim.press('lp');
    sim.tick(10);
    expect(sim.all('hit')).toHaveLength(hits);
    if (hits === 0) expect(sim.f.move).toMatchObject({ result: 'whiff', hitLog: [] });
  });

  it('a thrown target takes no hit', () => {
    const sim = new Sim();
    sim.dummy.status = 'thrown';
    sim.dummy.ticksLeft = 20; // The hold is longer than the jab.
    sim.press('lp');
    sim.tick(10);
    expect(sim.dummy.status).toBe('thrown');
    expect(sim.all('hit')).toEqual([]);
  });

  it('a launched target is safe on the tick that it lands', () => {
    /** The jab is active when the dummy is at height `y` and falls. */
    const hits = (y: number): Sim => {
      const sim = new Sim();
      sim.press('lp');
      sim.tick(JAB_ACTIVE - 1);
      sim.dummy.status = 'launched';
      sim.dummy.grounded = false;
      sim.dummy.pos.y = y;
      sim.dummy.vel.y = -500;
      sim.tick();
      return sim;
    };
    expect(hits(3000).all('hit')).toHaveLength(1);
    const landing = hits(400);
    expect(landing.one('landed').time).toBe(JAB_ACTIVE);
    expect(landing.dummy).toMatchObject({ status: 'launched', grounded: true });
    landing.tick(10);
    expect(landing.all('hit')).toEqual([]);
    expect(landing.one('knocked_down').time).toBe(JAB_ACTIVE + 1);
  });
});

describe('combo', () => {
  it('the jab and the hook are one combo of 2 hits', () => {
    const sim = new Sim();
    sim.press('lp');
    sim.tick(JAB_ACTIVE);
    sim.press('hp');
    sim.tick(80);
    expect(sim.all('hit').map((e) => [e.detail.moveId, e.detail.comboHits, e.detail.damage])).toEqual([['t-jab', 1, 30], ['t-hook', 2, 85]]);
    const ended = sim.one('combo_ended');
    expect(ended.detail).toEqual({ target: DUMMY, hits: 2, damage: 115 });
    expect(ended.time).toBe(sim.statusTime(DUMMY, 'neutral'));
    expect(sim.state.training.comboEndedTick).toBe(ended.time);
    expect(sim.dummy.combo).toEqual({ hits: 0, damage: 0, scalePermille: 1000, gravityPermille: 1000, lastHitTick: -1, shoves: 0 });
  });

  it('two jabs with a pause are two combos', () => {
    const sim = new Sim();
    for (let i = 0; i < 2; i++) {
      sim.press('lp');
      sim.press();
      sim.tick(40);
    }
    expect(sim.all('hit').map((e) => e.detail.comboHits)).toEqual([1, 1]);
    expect(sim.all('combo_ended')).toHaveLength(2);
  });

  it('a combo on the player does not touch the training state', () => {
    const sim = new Sim();
    sim.dummy.control = 'player';
    sim.tick(1, [{ kind: 'input', fighter: DUMMY, x: 0, z: 0, buttons: mask('lp') }]);
    sim.tick(40);
    expect(sim.one('combo_ended').detail).toEqual({ target: PLAYER, hits: 1, damage: 30 });
    expect(sim.state.training.comboEndedTick).toBe(-1);
  });

  it('hit 3 does 90%, hit 4 does 80%, and the scale stops at 30%', () => {
    const windows = Array.from({ length: 11 }, (_, i) => testHit({ fromFrame: 5 + i, toFrame: 5 + i, damage: 101, push: 0 }));
    const flurry = testMove({ id: 't-flurry', input: { motion: 'none', buttons: ['mk'] }, chainStep: 4, active: 11, hits: windows });
    const sim = new Sim({ context: withMoves(flurry) });
    sim.press('mk');
    sim.tick(120);
    const hits = sim.all('hit');
    expect(hits.map((e) => e.detail.scalePermille)).toEqual([1000, 1000, 900, 800, 700, 600, 500, 400, 300, 300, 300]);
    expect(hits.slice(0, 4).map((e) => e.detail.damage)).toEqual([101, 101, 90, 80]);
    expect(sim.one('combo_ended').detail.hits).toBe(11);
  });
});

describe('launch and knockdown', () => {
  it.each([1, -1] as const)('the launcher puts the dummy in the air, then it lies and gets up, facing %i', (facing) => {
    const sim = new Sim({ facing });
    sim.hold(1, 0, 'hp');
    const launched = sim.untilEvent('launched');
    expect(launched.detail).toEqual({ target: DUMMY, vx: facing * 80, vy: 1300 });
    expect(sim.dummy).toMatchObject({ status: 'launched', grounded: false, knockdownOnLanding: true, combo: { gravityPermille: 1000 } });
    expect(sim.one('hit').detail.advantage).toBeNull();
    sim.press();
    const landed = sim.untilEvent('landed').time;
    // Jabs all the time, while the dummy lies and gets up.
    while (sim.all('got_up').length === 0) {
      sim.press('lp');
      sim.press();
      if (sim.state.tick > 400) throw new Error('got_up did not come');
    }
    const down = sim.one('knocked_down').time;
    const up = sim.one('got_up').time;
    expect(down).toBe(landed + 1);
    expect(sim.statusTime(DUMMY, 'getup')).toBe(down + rules.hit.knockdownTicks);
    expect(up).toBe(down + rules.hit.knockdownTicks + rules.hit.getupTicks);
    expect(sim.one('combo_ended').time).toBe(down);
    const active = sim.all('move_active').filter((e) => e.detail.moveId === 't-jab' && e.time >= down && e.time < up);
    expect(active.length).toBeGreaterThan(1);
    expect(Math.abs(sim.dummy.pos.x - sim.f.pos.x)).toBeLessThan(11500); // The jab reaches it.
    expect(sim.all('hit').filter((e) => e.time > launched.time && e.time < up)).toEqual([]);
  });

  it('a hit in the air with no launch lifts the target and adds gravity', () => {
    const sim = new Sim();
    sim.press('lp');
    sim.tick(JAB_ACTIVE - 1);
    sim.dummy.status = 'air';
    sim.dummy.grounded = false;
    sim.dummy.pos.y = 3000;
    sim.tick();
    expect(sim.dummy).toMatchObject({ status: 'launched', vel: { x: 150, y: 500, z: 0 }, knockdownOnLanding: true, combo: { gravityPermille: 1080 } });
    expect(sim.one('launched').detail).toEqual({ target: DUMMY, vx: 150, vy: 500 });
    expect(sim.one('hit').detail.advantage).toBeNull();
    sim.press('hp'); // The hook juggles.
    sim.until(() => sim.all('hit').length === 2, 'the second hit');
    expect(sim.dummy.combo).toMatchObject({ hits: 2, gravityPermille: 1160 });
    sim.untilEvent('knocked_down');
    expect(sim.dummy).toMatchObject({ vel: { x: 0, y: 0, z: 0 }, knockdownOnLanding: false });
  });

  it('a knockdown hit on the ground puts the target down', () => {
    const sim = new Sim();
    sim.rush();
    const down = sim.untilEvent('knocked_down');
    expect(sim.dummy).toMatchObject({ status: 'knockdown', grounded: true, vel: { x: 300 }, ticksLeft: 30 });
    expect(sim.all('launched')).toEqual([]);
    expect(sim.untilEvent('got_up').time).toBe(down.time + 9 + 30 + 20 + 1);
    expect(sim.one('combo_ended').detail).toEqual({ target: DUMMY, hits: 2, damage: 70 });
  });
});

describe('frame advantage', () => {
  /** The tick when the dummy is free minus the tick when the player is free. */
  function played(sim: Sim): number {
    sim.until(() => sim.f.move === null && !['hitstun', 'blockstun', 'knockdown', 'getup'].includes(sim.dummy.status), 'the end');
    const dummyFree = sim.all('status_changed').filter((e) => e.detail.fighter === DUMMY && e.detail.to === 'neutral').at(-1)!.time;
    return dummyFree - (sim.one('move_ended').time + 1);
  }

  it.each([
    ['the jab', (s: Sim) => s.press('lp'), 14 - 9],
    ['the hook', (s: Sim) => s.press('hp'), 22 - (5 + 18 - 1)],
    ['the rush: the knockdown counts the getup', (s: Sim) => s.rush(), 30 + 20 - (6 + 20 - 1)],
  ])('%s has the advantage that the run shows', (_name, input, expected) => {
    const sim = new Sim();
    input(sim);
    const shown = played(sim);
    expect(sim.all('hit').at(-1)!.detail.advantage).toBe(expected);
    expect(shown).toBe(expected);
  });

  it('a guarded jab has the advantage that the run shows', () => {
    const sim = new Sim();
    sim.dummyGuards();
    sim.press('lp');
    expect(played(sim)).toBe(1);
    expect(sim.one('guarded').detail.advantage).toBe(1);
  });

  it.each([1, 15, 25, 32])('an air punch %i ticks after the jump counts the fall and the landing recovery', (wait) => {
    const sim = new Sim();
    sim.press('jump');
    sim.tick(wait);
    sim.press('lp');
    const { advantage } = sim.untilEvent('hit').detail;
    expect(typeof advantage).toBe('number');
    expect(played(sim)).toBe(advantage);
  });

  it('is null when the move ends on landing and the attacker is still on the ground', () => {
    const late = testMove({
      id: 't-late', input: { motion: 'none', buttons: ['mk'] }, chainStep: 4, startup: 4, active: 10, recovery: 8, endsOnLanding: true,
      hits: [testHit({ fromFrame: 5, toFrame: 6 })], selfMotion: [{ fromFrame: 8, toFrame: 8, vx: 0, vy: 900 }], cancels: [],
    });
    const sim = new Sim({ context: withMoves(late) });
    sim.press('mk');
    expect(sim.untilEvent('hit').detail.advantage).toBeNull();
    expect(sim.f.grounded).toBe(true);
    expect(sim.dummy.status).toBe('hitstun');
  });
});

describe('two fighters that hit each other on one tick', () => {
  const heavy = testMove({ id: 't-heavy', strength: 'heavy', input: { motion: 'none', buttons: ['mk'] }, chainStep: 4, cancels: [] });

  it.each([['lp', 'mk'], ['mk', 'lp']] as const)('%s against %s: both hit, and the longer hit stop counts', (mine, other) => {
    const sim = new Sim({ context: withMoves(heavy) });
    sim.dummy.control = 'player';
    sim.tick(1, [sim.command(0, 0, mine), { kind: 'input', fighter: DUMMY, x: 0, z: 0, buttons: mask(other) }]);
    sim.tick(JAB_ACTIVE);
    expect(sim.all('hit').map((e) => [e.time, e.detail.attacker, e.detail.target])).toEqual([
      [JAB_ACTIVE, PLAYER, DUMMY], [JAB_ACTIVE, DUMMY, PLAYER],
    ]);
    for (const f of [sim.f, sim.dummy]) expect(f).toMatchObject({ status: 'hitstun', hitStop: 12, move: null, health: 970 });
    expect([sim.f.vel.x, sim.dummy.vel.x]).toEqual([-150, 150]);
  });
});

describe('meter', () => {
  it('a hit gives the points of the strength, and a guarded hit gives half', () => {
    const hit = new Sim();
    hit.press('lp');
    hit.tick(JAB_ACTIVE);
    expect(hit.one('meter_changed').detail).toEqual({ fighter: PLAYER, from: 0, to: 30, cause: 'hit' });
    expect([hit.f.meter, hit.dummy.meter]).toEqual([30, 0]);

    const guard = new Sim();
    guard.dummyGuards();
    guard.press('lp');
    guard.tick(JAB_ACTIVE);
    expect(guard.one('meter_changed').detail).toEqual({ fighter: PLAYER, from: 0, to: 15, cause: 'guard' });
  });

  it('stops at the cap, and a full meter gives no event', () => {
    const sim = new Sim();
    sim.f.meter = 2990;
    sim.press('lp');
    sim.tick(JAB_ACTIVE);
    expect(sim.one('meter_changed').detail).toMatchObject({ from: 2990, to: 3000 });
    sim.press('hp');
    sim.tick(40);
    expect(sim.all('hit')).toHaveLength(2);
    expect(sim.f.meter).toBe(3000);
    expect(sim.all('meter_changed')).toHaveLength(1);
  });
});
