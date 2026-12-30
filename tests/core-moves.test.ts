import { describe, expect, it } from 'vitest';
import type { Button } from '../src/content/schema.ts';
import {
  BUTTON_ORDER, createGame, hashState, isActiveFrame, PLAYER, step,
  type ActiveMove, type Command, type Facing, type FighterState, type GameEvent, type GameState, type Sign, type StepContext,
} from '../src/core/index.ts';
import { testContext, testMove, testMoves } from './helpers/bundle.ts';

const ctx = testContext();
const { bufferTicks } = ctx.content.rules.input;

/** Drives the full `step`, so the order of the systems is the order of the game. */
class Sim {
  state: GameState;
  readonly events: GameEvent[] = [];
  private readonly ctx: StepContext;

  constructor(facing: Facing = 1, context: StepContext = ctx) {
    this.ctx = context;
    this.state = createGame({ seed: 1 }, context);
    this.f.facing = facing;
  }

  get f(): FighterState {
    return this.state.fighters[PLAYER]!;
  }

  get move(): ActiveMove {
    if (!this.f.move) throw new Error('no move plays');
    return this.f.move;
  }

  tick(count = 1, commands: Command[] = []): void {
    for (let i = 0; i < count; i++) {
      const result = step(this.state, i === 0 ? commands : [], this.ctx);
      this.state = result.state;
      this.events.push(...result.events);
    }
  }

  /** Sets the held input, then plays one tick. `fwd` is relative to the facing. */
  hold(fwd: Sign, z: Sign, ...buttons: Button[]): void {
    const mask = buttons.reduce((m, b) => m | (1 << BUTTON_ORDER.indexOf(b)), 0);
    const x = (fwd * this.f.facing || 0) as Sign;
    this.tick(1, [{ kind: 'input', fighter: PLAYER, x, z, buttons: mask }]);
  }

  press(...buttons: Button[]): void {
    this.hold(0, 0, ...buttons);
  }

  release(): void {
    this.hold(0, 0);
  }

  qcf(): void {
    this.hold(0, 1);
    this.hold(1, 1);
    this.hold(1, 0);
  }

  /** Plays until frame `frame` of the move is done. */
  toFrame(frame: number): void {
    for (let i = 0; this.move.frame < frame; i++) {
      if (i > 200) throw new Error(`frame ${frame} did not come`);
      this.tick();
    }
  }

  /** Plays until no move plays. */
  toEnd(): void {
    for (let i = 0; this.f.move; i++) {
      if (i > 200) throw new Error('the move did not end');
      this.tick();
    }
  }

  all(name: GameEvent['name']): GameEvent[] {
    return this.events.filter((e) => e.name === name && e.detail.fighter === PLAYER);
  }

  one(name: GameEvent['name']): GameEvent {
    const found = this.all(name);
    expect(found, name).toHaveLength(1);
    return found[0]!;
  }

  started(): unknown[] {
    return this.all('move_started').map((e) => e.detail.moveId);
  }
}

describe('frame data', () => {
  it.each([
    ['t-jab', (s: Sim) => s.press('lp')],
    ['t-hook', (s: Sim) => s.press('hp')],
    ['t-throw', (s: Sim) => s.press('lp', 'lk')],
    ['t-rush', (s: Sim) => { s.qcf(); s.press('lk'); }],
  ])('%s plays its startup, active and recovery frames', (id, input) => {
    const sim = new Sim();
    sim.state.fighters[1]!.pos.z = 2500; // Out of the way: a hit adds hit stop.
    sim.state.training.dummyPlane = 'back';
    input(sim);
    const m = ctx.moveById.get(id)!;
    const total = m.startup + m.active + m.recovery;
    expect(sim.started()).toEqual([id]);
    expect(sim.move.frame).toBe(1);
    sim.toEnd();
    const start = sim.one('move_started').time;
    expect(sim.one('move_active').time - start).toBe(m.startup);
    expect(sim.one('move_active').detail.frame).toBe(m.startup + 1);
    expect(sim.one('move_recovery').time - start).toBe(m.startup + m.active);
    expect(sim.one('move_recovery').detail.frame).toBe(m.startup + m.active + 1);
    expect(sim.one('move_ended').detail).toEqual({ fighter: PLAYER, moveId: id, frames: total, reason: 'done' });
    expect(sim.one('move_ended').time - start).toBe(total - 1);
    expect(sim.f.status).toBe('neutral');
  });

  it('does nothing without a press', () => {
    const sim = new Sim();
    sim.hold(1, 0);
    sim.tick(5);
    expect(sim.started()).toEqual([]);
  });

  it('a held button starts one move only', () => {
    const sim = new Sim();
    sim.press('lp');
    sim.tick(40);
    expect(sim.started()).toEqual(['t-jab']);
  });
});

describe('self motion', () => {
  it('stops the walk on the tick that starts a move', () => {
    const sim = new Sim();
    sim.hold(1, 1);
    const at = { ...sim.f.pos };
    sim.hold(1, 1, 'lp');
    sim.toEnd();
    expect(sim.f.pos).toEqual(at);
  });

  it.each([1, -1] as const)('a rush moves toward the facing %i for its range', (facing) => {
    const sim = new Sim(facing);
    sim.f.pos.x = 60000;
    sim.state.fighters[1]!.pos.z = 2500; // Out of the way.
    sim.state.training.dummyPlane = 'back';
    sim.qcf();
    sim.press('lk');
    const x = sim.f.pos.x;
    sim.toFrame(7);
    expect(sim.f.vel.x).toBe(0);
    sim.toFrame(8);
    expect(sim.f.vel.x).toBe(facing * 500);
    sim.toFrame(27);
    expect(sim.f.vel.x).toBe(0);
    expect(sim.f.pos.x - x).toBe(facing * 500 * 19); // Frames 8 to 26.
    expect(() => hashState(sim.state)).not.toThrow();
  });
});

describe('priority', () => {
  it.each([1, -1] as const)('a qcf and lp give the special and not the jab, facing %i', (facing) => {
    const sim = new Sim(facing);
    sim.qcf();
    sim.press('lp');
    expect(sim.started()).toEqual(['t-shot']);
    expect(sim.one('motion_read').detail).toEqual({ fighter: PLAYER, motion: 'qcf', moveId: 't-shot' });
  });

  it('lp and lk on one tick give the throw', () => {
    const sim = new Sim();
    sim.press('lp', 'lk');
    expect(sim.started()).toEqual(['t-throw']);
    expect(sim.all('motion_read')).toEqual([]);
  });

  it('forward and hp give the command normal', () => {
    const sim = new Sim();
    sim.hold(1, 0, 'hp');
    expect(sim.started()).toEqual(['t-upper']);
  });

  it('a projectile at its limit gives the next move that fits', () => {
    const sim = new Sim();
    sim.state.projectiles.push({ id: 1, owner: PLAYER, moveId: 't-shot', pos: { x: 0, y: 0, z: 0 }, facing: 1, ticksLeft: 100 });
    sim.qcf();
    sim.press('lp');
    expect(sim.started()).toEqual(['t-jab']);
  });
});

describe('free status', () => {
  it('starts a move from the guard and from a dash', () => {
    const guard = new Sim();
    guard.press('guard');
    expect(guard.f.status).toBe('guard');
    guard.press('guard', 'lp');
    expect(guard.started()).toEqual(['t-jab']);

    const dash = new Sim();
    dash.hold(1, 0);
    dash.release();
    dash.hold(1, 0);
    expect(dash.f.status).toBe('dash');
    dash.press('lp');
    expect(dash.started()).toEqual(['t-jab']);
    expect(dash.f.vel.x).toBe(0);
  });

  it.each(['backdash', 'hitstun', 'knockdown'] as const)('does not start a move from %s', (status) => {
    const sim = new Sim();
    sim.f.status = status;
    sim.f.ticksLeft = 10;
    sim.press('lp');
    expect(sim.started()).toEqual([]);
  });
});

describe('buffer', () => {
  const total = 14; // t-jab.

  it.each(Array.from({ length: 6 }, (_, i) => total - i))('a press on frame %i of the jab starts the hook on the first free tick', (frame) => {
    const sim = new Sim();
    sim.press('lp');
    sim.toFrame(frame - 1);
    sim.press('hp');
    sim.release();
    sim.tick(bufferTicks);
    expect(sim.started()).toEqual(['t-jab', 't-hook']);
    expect(sim.all('move_started')[1]!.time).toBe(sim.all('move_ended')[0]!.time + 1);
    expect(sim.all('move_started')[1]!.detail.cancelOf).toBeNull();
  });

  it('an earlier press is lost', () => {
    const sim = new Sim();
    sim.press('lp');
    sim.toFrame(total - 7);
    sim.press('hp');
    sim.tick(20);
    expect(sim.started()).toEqual(['t-jab']);
  });
});

describe('cancels', () => {
  /** Plays the move of `first` to `frame` with a result, then presses `then`. */
  function cancel(first: Button, frame: number, result: ActiveMove['result'], then: Button): Sim {
    const sim = new Sim();
    sim.press(first);
    sim.toFrame(frame);
    sim.move.result = result;
    sim.press(then);
    return sim;
  }

  it.each(['hit', 'guard'] as const)('the jab chains into the hook on %s', (result) => {
    const sim = cancel('lp', 5, result, 'hp');
    expect(sim.one('move_ended').detail).toEqual({ fighter: PLAYER, moveId: 't-jab', frames: 5, reason: 'cancel' });
    expect(sim.all('move_started')[1]!.detail).toEqual({ fighter: PLAYER, moveId: 't-hook', cancelOf: 't-jab' });
    expect(sim.move).toMatchObject({ moveId: 't-hook', frame: 1, result: 'whiff' });
    expect(sim.f.chainUsed).toEqual(['t-jab', 't-hook']);
  });

  it('the jab does not chain on a whiff or before the range', () => {
    expect(cancel('lp', 5, 'whiff', 'hp').started()).toEqual(['t-jab']);
    expect(cancel('lp', 4, 'hit', 'hp').started()).toEqual(['t-jab']);
  });

  it('the hook does not chain into the jab', () => {
    expect(cancel('hp', 10, 'hit', 'lp').started()).toEqual(['t-hook']);
  });

  it('a normal that the chain used does not start again', () => {
    const sim = new Sim();
    sim.press('lp');
    sim.toFrame(5);
    sim.move.result = 'hit';
    sim.f.chainUsed.push('t-hook');
    sim.press('hp');
    expect(sim.started()).toEqual(['t-jab']);
  });

  it('a move from a free status on the ground starts a new chain', () => {
    const sim = cancel('lp', 5, 'hit', 'hp');
    sim.toEnd();
    sim.press('lp');
    expect(sim.f.chainUsed).toEqual(['t-jab']);
  });

  it('a normal cancels into a special', () => {
    const sim = new Sim();
    sim.press('hp');
    sim.toFrame(10);
    sim.move.result = 'hit';
    sim.qcf();
    sim.press('lp');
    expect(sim.started()).toEqual(['t-hook', 't-shot']);
  });

  it.each([1, -1] as const)('the launcher cancels into a jump toward the facing %i', (facing) => {
    const sim = new Sim(facing);
    sim.hold(1, 0, 'hp');
    sim.toFrame(14);
    sim.move.result = 'hit';
    sim.press('jump');
    expect(sim.one('move_ended').detail).toEqual({ fighter: PLAYER, moveId: 't-upper', frames: 14, reason: 'cancel' });
    expect(sim.one('jumped').detail.vx).toBe(facing * ctx.content.rules.movement.jumpSpeedX);
    expect(sim.f).toMatchObject({ status: 'air', grounded: false, move: null });
    expect(sim.f.pos.y).toBeGreaterThan(0);
  });

  it('the launcher does not cancel into a jump on guard', () => {
    const sim = new Sim();
    sim.hold(1, 0, 'hp');
    sim.toFrame(14);
    sim.move.result = 'guard';
    sim.press('jump');
    expect(sim.all('jumped')).toEqual([]);
  });
});

describe('the window for the second button', () => {
  const shin = testMove({ id: 't-shin', input: { motion: 'none', buttons: ['lk'] }, chainStep: 2, startup: 5, hits: [], cancels: [] });
  const withShin = testContext({ moves: [...testMoves(), shin] });

  /** The same moves with a different window. */
  function withWindow(multiPressTicks: number): StepContext {
    const { moves, rules } = withShin.content;
    return testContext({ moves, rules: { ...rules, input: { ...rules.input, multiPressTicks } } });
  }

  /** Presses `first`, then `second` too, `ticks` ticks after it. */
  function late(first: Button, second: Button, ticks: number, context: StepContext = withShin): Sim {
    const sim = new Sim(1, context);
    sim.press(first);
    sim.tick(ticks - 1);
    sim.press(first, second);
    return sim;
  }

  it.each([1, 2, 3])('lk %i ticks after lp gives the throw on its frame 1', (ticks) => {
    const sim = late('lp', 'lk', ticks);
    expect(sim.started()).toEqual(['t-jab', 't-throw']);
    expect(sim.move).toEqual({
      moveId: 't-throw', frame: 1, result: 'whiff', hitLog: [], landedAtFrame: 0, armorLeft: 0,
      buttons: ['lp', 'lk'], openGroups: ['normal', 'command', 'special', 'hyper', 'throw'],
    });
    expect(sim.f.chainUsed).toEqual([]);
    sim.tick(40);
    expect(sim.started()).toEqual(['t-jab', 't-throw']);
  });

  it.each([1, 2, 3])('lp %i ticks after lk gives the throw', (ticks) => {
    expect(late('lk', 'lp', ticks).started()).toEqual(['t-shin', 't-throw']);
  });

  it.each([['lp', 'lk', 't-jab'], ['lk', 'lp', 't-shin']] as const)('%s, then %s 4 ticks late, gives no throw', (first, second, id) => {
    const sim = late(first, second, 4);
    expect(sim.started()).toEqual([id]);
    sim.tick(40);
    expect(sim.started()).not.toContain('t-throw');
  });

  it('a short tap of the first button is enough', () => {
    const sim = new Sim(1, withShin);
    sim.press('lp');
    sim.release();
    sim.press('lk');
    expect(sim.started()).toEqual(['t-jab', 't-throw']);
  });

  it('emits the end of the normal, then the start of the throw, on the tick of the second press', () => {
    const sim = late('lp', 'lk', 2);
    const time = sim.all('move_started')[0]!.time + 2;
    expect(sim.events.filter((e) => e.time === time)).toEqual([
      { time, name: 'move_ended', detail: { fighter: PLAYER, moveId: 't-jab', frames: 2, reason: 'replace' } },
      { time, name: 'move_started', detail: { fighter: PLAYER, moveId: 't-throw', cancelOf: null } },
    ]);
    expect(sim.all('move_active')).toEqual([]);
  });

  it('the late throw connects', () => {
    const sim = new Sim(1, withShin);
    sim.f.pos.x = sim.state.fighters[1]!.pos.x - 5000;
    sim.press('lp');
    sim.tick(2);
    sim.press('lp', 'lk');
    sim.toEnd();
    expect(sim.events.filter((e) => e.name === 'grab_connected')).toHaveLength(1);
    expect(sim.events.filter((e) => e.name === 'hit')).toEqual([]);
  });

  it('a chain normal is not replaced', () => {
    const sim = new Sim(1, withShin);
    sim.press('lp');
    sim.toFrame(5);
    sim.move.result = 'hit';
    sim.release();
    sim.press('lk');
    expect(sim.started()).toEqual(['t-jab', 't-shin']);
    sim.press('lp', 'lk');
    expect(sim.move).toMatchObject({ moveId: 't-shin', frame: 2 });
    sim.tick(3);
    expect(sim.started()).toEqual(['t-jab', 't-shin']);
  });

  it('a normal that starts after the end of another normal can be replaced', () => {
    const sim = new Sim(1, withShin);
    sim.press('lp');
    sim.toEnd();
    sim.release();
    sim.press('lk');
    sim.press('lp', 'lk');
    expect(sim.started()).toEqual(['t-jab', 't-shin', 't-throw']);
  });

  it('a normal from a dash can be replaced, and the throw does not slide', () => {
    const sim = new Sim(1, withShin);
    sim.hold(1, 0);
    sim.release();
    sim.hold(1, 0);
    expect(sim.f.status).toBe('dash');
    sim.press('lp');
    const at = { ...sim.f.pos };
    sim.press('lp', 'lk');
    expect(sim.started()).toEqual(['t-jab', 't-throw']);
    expect(sim.f.vel).toEqual({ x: 0, y: 0, z: 0 });
    expect(sim.f.pos).toEqual(at);
  });

  it('a normal that is past its startup is not replaced', () => {
    // The content check refuses this startup. The core has its own guard.
    const fast = testContext({ moves: testMoves().map((m) => (m.id === 't-jab' ? { ...m, startup: 1, hits: [] } : m)) });
    expect(late('lp', 'lk', 1, fast).started()).toEqual(['t-jab', 't-throw']);
    expect(late('lp', 'lk', 2, fast).started()).toEqual(['t-jab']);
  });

  it.each(['hit', 'guard'] as const)('a normal with the result %s is not replaced', (result) => {
    const sim = new Sim(1, withShin);
    sim.press('lp');
    sim.move.result = result;
    sim.press('lp', 'lk');
    expect(sim.started()).toEqual(['t-jab']);
  });

  it('a special is not replaced', () => {
    const sim = new Sim(1, withShin);
    sim.qcf();
    sim.press('lp');
    sim.press('lp', 'lk');
    sim.tick(5);
    expect(sim.started()).toEqual(['t-shot']);
  });

  it('two buttons that no move uses together replace nothing', () => {
    expect(late('lp', 'hp', 1).started()).toEqual(['t-jab']);
    expect(late('hp', 'lk', 1).started()).toEqual(['t-hook']);
  });

  it('the speed of the normal stops, and the speed of a jump stays', () => {
    const pair = testMove({ id: 't-air-pair', stance: 'air', input: { motion: 'none', buttons: ['lp', 'lk'] }, chainStep: 2, endsOnLanding: true });
    const play = (vx: number | null): Sim => {
      const selfMotion = vx === null ? [] : [{ fromFrame: 1, toFrame: 4, vx, vy: 0 }];
      const moves = testMoves().map((m) => (m.id === 't-air' ? { ...m, selfMotion } : m));
      const sim = new Sim(1, testContext({ moves: [...moves, pair] }));
      sim.hold(1, 0, 'jump');
      sim.press('lp');
      sim.press('lp', 'lk');
      expect(sim.started()).toEqual(['t-air', 't-air-pair']);
      expect(sim.f.chainUsed).toEqual(['t-air-pair']);
      return sim;
    };
    expect(play(null).f.vel.x).toBe(ctx.content.rules.movement.jumpSpeedX);
    expect(play(900).f.vel.x).toBe(0);
  });

  it('needs the motion and the meter of the new move, and works for other buttons', () => {
    const play = (fwd: Sign, meterCost: number): unknown[] => {
      const pair = testMove({ id: 't-pair', group: 'command', input: { motion: 'forward', buttons: ['mp', 'hp'] }, chainStep: null, meterCost });
      const sim = new Sim(1, testContext({ moves: [...testMoves(), pair] }));
      sim.press('hp');
      sim.hold(fwd, 0, 'hp', 'mp');
      return sim.started();
    };
    expect(play(1, 0)).toEqual(['t-hook', 't-pair']);
    expect(play(0, 0)).toEqual(['t-hook']);
    expect(play(1, 500)).toEqual(['t-hook']);
  });

  it('needs a free place for the object of the new move', () => {
    const shot = testMoves().find((m) => m.id === 't-shot')!;
    const own = testContext({ moves: [...testMoves(), { ...shot, id: 't-two-shot', input: { motion: 'none', buttons: ['hp', 'hk'] } }] });
    const play = (moveId: string): unknown[] => {
      const sim = new Sim(1, own);
      sim.state.projectiles.push({ id: 1, owner: PLAYER, moveId, pos: { x: 0, y: 0, z: 0 }, facing: 1, ticksLeft: 100 });
      sim.press('hp');
      sim.press('hp', 'hk');
      return sim.started();
    };
    expect(play('t-shot')).toEqual(['t-hook', 't-two-shot']);
    expect(play('t-two-shot')).toEqual(['t-hook']);
  });

  it.each([1, 2, 3])('with the window 0, a button %i ticks late gives no throw', (ticks) => {
    const sim = late('lp', 'lk', ticks, withWindow(0));
    expect(sim.started()).toEqual(['t-jab']);
    expect(sim.all('move_ended')).toEqual([]);
    const together = new Sim(1, withWindow(0));
    together.press('lp', 'lk');
    expect(together.started()).toEqual(['t-throw']);
  });

  it.each([['lp', 't-jab'], ['lk', 't-shin']] as const)('%s alone starts its normal on the tick of the press', (button, id) => {
    const sim = new Sim(1, withShin);
    sim.tick(3);
    sim.press(button);
    expect(sim.one('move_started')).toMatchObject({ time: 3, detail: { moveId: id } });
    expect(sim.move.frame).toBe(1);
  });
});

describe('hyper', () => {
  function flare(meter: number): Sim {
    const sim = new Sim();
    sim.f.meter = meter;
    sim.qcf();
    sim.qcf();
    sim.press('lp');
    return sim;
  }

  it('does not start with too little meter', () => {
    const sim = flare(999);
    expect(sim.started()).toEqual(['t-shot']);
    expect(sim.f.meter).toBe(999);
    expect(sim.state.freeze).toBe(0);
  });

  it('costs one bar and freezes the room', () => {
    const sim = flare(1500);
    expect(sim.started()).toEqual(['t-beam']);
    expect(sim.f.meter).toBe(500);
    expect(sim.one('meter_changed').detail).toEqual({ fighter: PLAYER, from: 1500, to: 500, cause: 'cost' });
    expect(sim.one('freeze_started').detail).toEqual({ fighter: PLAYER, moveId: 't-beam', ticks: 30 });
    expect(sim.state.freeze).toBe(30);
    sim.tick(30);
    expect(sim.state.freeze).toBe(0);
    expect(sim.move.frame).toBe(1);
    sim.tick();
    expect(sim.move.frame).toBe(2);
  });
});

describe('moves that end on landing', () => {
  /** The landing is the first recovery frame, and the move ends with its last one. */
  function expectLanding(sim: Sim, id: string): void {
    const { recovery } = ctx.moveById.get(id)!;
    const landed = sim.one('landed').time;
    expect(sim.one('move_recovery').time).toBe(landed);
    expect(sim.one('move_ended').time).toBe(landed + recovery - 1);
    expect(sim.one('move_ended').detail).toEqual({
      fighter: PLAYER, moveId: id, frames: landed - sim.one('move_started').time + recovery, reason: 'land',
    });
    expect(sim.f).toMatchObject({ status: 'neutral', grounded: true });
    expect(sim.f.pos.y).toBe(0);
  }

  it('the rising strike leaves the ground and ends after its landing recovery', () => {
    const sim = new Sim();
    sim.hold(1, 0);
    sim.hold(0, 1);
    sim.hold(1, 1);
    sim.press('hp');
    expect(sim.started()).toEqual(['t-rise']);
    sim.toFrame(6);
    expect(sim.f.grounded).toBe(true);
    sim.toFrame(7);
    expect(sim.f).toMatchObject({ grounded: false, vel: { x: 150, y: 1250 } });
    sim.tick(10);
    expect(sim.f.pos.y).toBeGreaterThan(0);
    expect(sim.f.vel.x).toBe(150);
    sim.toEnd();
    expectLanding(sim, 't-rise');
    expect(sim.f.vel.x).toBe(0);
  });

  it('the air punch starts only in the air and ends after its landing recovery', () => {
    const ground = new Sim();
    ground.press('lp');
    expect(ground.started()).toEqual(['t-jab']);

    const sim = new Sim();
    sim.hold(1, 0, 'jump');
    sim.tick(5);
    sim.press('lp');
    expect(sim.started()).toEqual(['t-air']);
    expect(sim.f.vel.x).toBe(400);
    sim.toEnd();
    expectLanding(sim, 't-air');
  });

  it('air normals chain on a hit', () => {
    const sim = new Sim();
    sim.press('jump');
    sim.press('lp');
    sim.toFrame(5);
    sim.move.result = 'hit';
    sim.press('hp');
    expect(sim.started()).toEqual(['t-air', 't-air-heavy']);
    expect(sim.f.chainUsed).toEqual(['t-air', 't-air-heavy']);
  });

  it.each([0, 1, 2, 3, 4, 5])('an air punch that starts %i ticks before the landing is never active after it', (early) => {
    const probe = new Sim();
    probe.press('jump');
    while (!probe.f.grounded) probe.tick();
    const landing = probe.one('landed').time;

    const sim = new Sim();
    sim.press('jump');
    while (sim.state.tick < landing - early) sim.tick();
    sim.press('lp');
    expect(sim.started()).toEqual(['t-air']);
    while (sim.f.move) {
      if (sim.f.grounded) expect(isActiveFrame(sim.f, ctx)).toBe(false);
      sim.tick();
    }
    expect(sim.all('move_active')).toHaveLength(early > 4 ? 1 : 0);
    expectLanding(sim, 't-air');
  });
});

describe('selection reads data only', () => {
  it('a move with a new id and new frames works with no code', () => {
    const own = testContext({ moves: [...testMoves(), testMove({ id: 't-own', input: { motion: 'none', buttons: ['mk'] }, chainStep: 4, startup: 0, active: 2, recovery: 1, cancels: [] })] });
    const sim = new Sim(1, own);
    sim.press('mk');
    expect(sim.one('move_active').time).toBe(sim.one('move_started').time);
    sim.toEnd();
    expect(sim.one('move_ended').detail.frames).toBe(3);
  });
});
