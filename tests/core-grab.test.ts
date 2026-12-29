import { describe, expect, it } from 'vitest';
import type { Button, Move } from '../src/content/schema.ts';
import {
  BUTTON_ORDER, createGame, DUMMY, hashState, PLAYER, step,
  type Command, type Facing, type FighterState, type FighterStatus, type GameEvent, type GameState, type StepContext,
} from '../src/core/index.ts';
import { testContext, testMove, testMoves } from './helpers/bundle.ts';

const ctx = testContext();
const { rules } = ctx.content;
const toss = ctx.moveById.get('t-throw')!;
const grab = { ...toss.grab!, rangeTmm: toss.grab!.rangeTmm!, depthTmm: toss.grab!.depthTmm!, throw: toss.grab!.throw! };
const GRAB_TICK = toss.startup; // The throw starts on tick 0. Its first active frame plays on this tick.

function withMoves(...moves: Move[]): StepContext {
  return testContext({ moves: [...testMoves(), ...moves] });
}

function mask(...buttons: Button[]): number {
  return buttons.reduce((m, b) => m | (1 << BUTTON_ORDER.indexOf(b)), 0);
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

  press(...buttons: Button[]): void {
    this.tick(1, [{ kind: 'input', fighter: PLAYER, x: 0, z: 0, buttons: mask(...buttons) }]);
  }

  /** Presses the throw and plays its first active frame. */
  toss(): void {
    this.press('lp', 'lk');
    this.tick(GRAB_TICK);
  }

  untilEvent(name: GameEvent['name']): GameEvent {
    for (let i = 0; this.all(name).length === 0; i++) {
      if (i > 300) throw new Error(`${name} did not come`);
      this.tick();
    }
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

  expectMiss(): void {
    expect(this.one('grab_missed')).toMatchObject({ time: GRAB_TICK, detail: { attacker: PLAYER, moveId: 't-throw' } });
    expect(this.all('grab_connected')).toEqual([]);
    expect(this.dummy).toMatchObject({ health: 1000, heldBy: -1 });
    expect(this.f.move?.result).toBe('whiff');
  }
}

describe('a grab', () => {
  it.each([false, true])('takes the dummy on the first active frame, with guard %s', (guards) => {
    const sim = new Sim();
    if (guards) sim.dummy.input.held.buttons = mask('guard');
    sim.press('lp', 'lk');
    sim.tick(GRAB_TICK - 1);
    expect(sim.dummy.status).toBe(guards ? 'guard' : 'neutral');
    sim.tick();
    expect(sim.one('grab_connected')).toMatchObject({ time: GRAB_TICK, detail: { attacker: PLAYER, target: DUMMY, moveId: 't-throw' } });
    expect(sim.one('move_active').time).toBe(GRAB_TICK);
    expect(sim.dummy).toMatchObject({
      status: 'thrown', heldBy: PLAYER, health: 900, ticksLeft: grab.holdTicks, combo: { hits: 1, damage: 100 },
    });
    expect(sim.f.move?.result).toBe('hit');
    sim.tick(80); // After the end of the combo, and before the dummy resets.
    sim.one('combo_ended');
    expect(sim.all('training_reset')).toEqual([]);
    sim.one('grab_connected');
    expect(sim.all('grab_missed')).toEqual([]);
    expect(sim.all('guarded')).toEqual([]);
    expect(sim.dummy.health).toBe(900);
  });

  it.each([1, -1] as const)('holds the dummy, then it flies, lands, lies and gets up, facing %i', (facing) => {
    const sim = new Sim({ facing });
    sim.toss();
    const at = { ...sim.dummy.pos };
    for (let left = grab.holdTicks - 1; left >= 0; left--) {
      sim.tick();
      expect(sim.dummy).toMatchObject({ status: 'thrown', heldBy: PLAYER, ticksLeft: left, pos: at });
      expect(() => hashState(sim.state)).not.toThrow();
    }
    sim.tick();
    const launched = sim.one('launched');
    expect(launched.time).toBe(GRAB_TICK + grab.holdTicks + 1);
    expect(launched.detail).toEqual({ target: DUMMY, vx: facing * grab.throw.vx, vy: grab.throw.vy });
    expect(sim.dummy).toMatchObject({ status: 'launched', heldBy: -1, grounded: false });

    const up = sim.untilEvent('got_up').time;
    const landed = sim.one('landed').time;
    const down = sim.one('knocked_down').time;
    expect(down).toBe(landed + 1);
    expect(up).toBe(down + rules.hit.knockdownTicks + rules.hit.getupTicks);
    expect(facing * (sim.dummy.pos.x - at.x)).toBe(grab.throw.vx * (landed - launched.time + 1));
    expect(sim.one('combo_ended')).toMatchObject({ time: down, detail: { target: DUMMY, hits: 1, damage: 100 } });
    expect(sim.dummy.status).toBe('neutral');
    expect(() => hashState(sim.state)).not.toThrow();
  });

  it('does not need the move of the attacker after the connection', () => {
    const quick = testMove({ ...toss, id: 't-quick', input: { motion: 'none', buttons: ['mk'] }, recovery: 2 });
    const sim = new Sim({ context: withMoves(quick) });
    sim.press('mk');
    expect(sim.untilEvent('launched').detail).toEqual({ target: DUMMY, vx: 500, vy: 700 });
    expect(sim.one('move_ended').time).toBeLessThan(sim.one('launched').time);
  });

  it('goes through the damage scale', () => {
    const sim = new Sim();
    sim.press('lp', 'lk');
    sim.tick(GRAB_TICK - 1);
    // `stunTick` ends the combo of a free target. A target in hit stop skips it, so the combo is still there for the grab.
    sim.dummy.hitStop = 1;
    sim.dummy.combo = { hits: 4, damage: 200, scalePermille: 700, gravityPermille: 1000, lastHitTick: 0, shoves: 0 };
    sim.tick();
    expect(sim.dummy).toMatchObject({ status: 'thrown', health: 930, combo: { hits: 5, damage: 270, scalePermille: 600 } });
  });

  it('ends the move of the target', () => {
    const sim = new Sim();
    sim.press('lp', 'lk');
    sim.dummy.status = 'move';
    sim.dummy.move = { moveId: 't-hook', frame: 20, result: 'whiff', hitLog: [], landedAtFrame: 0, armorLeft: 0, buttons: [], openGroups: [] };
    sim.tick(GRAB_TICK);
    expect(sim.all('move_ended').map((e) => e.detail)).toEqual([{ fighter: DUMMY, moveId: 't-hook', frames: 25, reason: 'hit' }]);
    expect(sim.dummy).toMatchObject({ status: 'thrown', move: null });
  });

  it('takes the nearest target', () => {
    const sim = new Sim();
    const near = structuredClone(sim.dummy);
    near.id = 2;
    near.pos.x = 65000;
    near.pos.z += 2500;
    sim.state.fighters.push(near);
    sim.dummy.pos.x = 66000;
    sim.dummy.pos.z -= 2500;
    sim.toss();
    expect(sim.one('grab_connected').detail.target).toBe(2);
    expect(sim.dummy.status).toBe('neutral');
  });
});

describe('a grab with no target', () => {
  it.each([
    ['in range', grab.rangeTmm, 0, true],
    ['out of range', grab.rangeTmm + 1, 0, false],
    ['behind the attacker', -6000, 0, false],
    ['inside the depth', 6000, grab.depthTmm, true],
    ['outside the depth', 6000, grab.depthTmm + 1, false],
  ])('%s: the dummy at %i and depth %i', (_name, gap, depth, connects) => {
    const sim = new Sim({ gap });
    sim.dummy.pos.z += depth;
    sim.toss();
    if (connects) sim.one('grab_connected');
    else sim.expectMiss();
  });

  it('plays to its end', () => {
    const sim = new Sim({ gap: 20000 });
    sim.toss();
    sim.expectMiss();
    sim.tick(60);
    sim.one('grab_missed');
    const frames = toss.startup + toss.active + toss.recovery;
    expect(sim.one('move_ended')).toMatchObject({ time: frames - 1, detail: { fighter: PLAYER, frames, reason: 'done' } });
  });

  it.each(['hitstun', 'blockstun', 'knockdown', 'getup', 'thrown', 'backdash'] as const)('misses a dummy in %s', (status: FighterStatus) => {
    const sim = new Sim();
    sim.press('lp', 'lk');
    sim.tick(GRAB_TICK - 1);
    sim.dummy.status = status;
    sim.dummy.ticksLeft = 10;
    sim.dummy.statusTicks = 0;
    sim.tick();
    sim.expectMiss();
  });

  it('misses a dummy in the hitstun of a real hit', () => {
    // The throw starts on the first free tick after the jab. The long stun lasts until its first active frame.
    const stun = testMove({ id: 't-stun', input: { motion: 'none', buttons: ['mk'] }, chainStep: 4, cancels: [] });
    stun.hits = stun.hits.map((h) => ({ ...h, hitStun: 40, push: 0 }));
    const sim = new Sim({ context: withMoves(stun) });
    sim.press('mk');
    sim.untilEvent('move_ended');
    sim.press('lp', 'lk');
    sim.untilEvent('grab_missed');
    expect(sim.dummy).toMatchObject({ status: 'hitstun', health: 970 });
    expect(sim.all('grab_connected')).toEqual([]);
  });

  it('misses a dummy in the air', () => {
    const sim = new Sim();
    sim.press('lp', 'lk');
    sim.dummy.status = 'air';
    sim.dummy.grounded = false;
    sim.dummy.pos.y = 9000;
    sim.tick(GRAB_TICK);
    sim.expectMiss();
  });

  it.each([['throw', false], ['all', false], ['strike', true]] as const)('a target that is safe against %s: connects %s', (against, connects) => {
    const safe = testMove({ id: 't-safe', startup: 30, hits: [], safe: [{ fromFrame: 1, toFrame: 20, against }] });
    const sim = new Sim({ context: withMoves(safe) });
    sim.dummy.status = 'move';
    sim.dummy.move = { moveId: 't-safe', frame: 0, result: 'whiff', hitLog: [], landedAtFrame: 0, armorLeft: 0, buttons: [], openGroups: [] };
    sim.toss();
    if (connects) sim.one('grab_connected');
    else sim.expectMiss();
  });
});

describe('a grab against an attack on the same tick', () => {
  it('the strike wins', () => {
    const slow = testMove({ id: 't-same', input: { motion: 'none', buttons: ['mk'] }, chainStep: 4, startup: GRAB_TICK, cancels: [] });
    slow.hits = slow.hits.map((h) => ({ ...h, fromFrame: GRAB_TICK + 1, toFrame: GRAB_TICK + 1 }));
    const sim = new Sim({ context: withMoves(slow) });
    sim.dummy.control = 'player';
    sim.tick(1, [
      { kind: 'input', fighter: PLAYER, x: 0, z: 0, buttons: mask('lp', 'lk') },
      { kind: 'input', fighter: DUMMY, x: 0, z: 0, buttons: mask('mk') },
    ]);
    sim.tick(GRAB_TICK);
    expect(sim.one('hit').detail).toMatchObject({ attacker: DUMMY, target: PLAYER });
    expect([...sim.all('grab_connected'), ...sim.all('grab_missed')]).toEqual([]);
    expect(sim.f.status).toBe('hitstun');
  });
});
