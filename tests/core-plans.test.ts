// The core rules of the body plans (task 0402): the run, the grab at range, the hold with hits, "on hit, grab" and the devour.
// The moves are `planMoves` of the test bundle.
import { describe, expect, it } from 'vitest';
import type { Button, Grab, Move } from '../src/content/schema.ts';
import { hasBody, holdOf } from '../src/core/context.ts';
import {
  BUTTON_ORDER, createGame, DUMMY, makeContext, overlap, PLAYER, pushBox, step,
  type Command, type Facing, type FighterState, type GameEvent, type GameState, type Sign, type StepContext,
} from '../src/core/index.ts';
import { planBundle } from './helpers/bundle.ts';
import { refuseFloats } from './helpers/state-check.ts';

const ctx = makeContext(planBundle());
const { rules } = ctx.content;
const { movement } = rules;
const START = 60000;

const move = (id: string): Move => ctx.moveById.get(id)!;
const grabOf = (id: string): Grab => move(id).grab!;

/** The plan context with other grab data for one move. */
function withGrab(id: string, change: Partial<Grab>, rest: Partial<Move> = {}): StepContext {
  return makeContext(planBundle((m) => (m.id === id ? { ...m, ...rest, grab: { ...m.grab!, ...change } } : m)));
}

/** The plan context with another end of the hold. */
function withEnd(id: string, end: Pick<Grab, 'throw' | 'slam' | 'release' | 'pin'>): StepContext {
  return makeContext(planBundle((m) => {
    if (m.id !== id || !m.grab) return m;
    const { throw: _t, slam: _s, release: _r, pin: _p, ...grab } = m.grab;
    return { ...m, grab: { ...grab, ...end } };
  }));
}

function mask(buttons: readonly Button[]): number {
  return buttons.reduce((m, b) => m | (1 << BUTTON_ORDER.indexOf(b)), 0);
}

/** Plays real inputs through `step`. The player stands `gap` in front of the dummy. */
class Sim {
  state: GameState;
  readonly events: GameEvent[] = [];
  private readonly ctx: StepContext;

  constructor(options: { gap?: number; facing?: Facing; context?: StepContext; x?: number } = {}) {
    const { gap = 6000, facing = 1, context = ctx, x = START } = options;
    this.ctx = context;
    this.state = createGame({ seed: 1 }, context);
    this.f.pos.x = x;
    this.f.facing = facing;
    this.dummy.pos.x = x + facing * gap;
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
      refuseFloats(this.state); // It refuses a float.
    }
  }

  hold(x: Sign, buttons: readonly Button[] = [], ticks = 1): void {
    this.tick(ticks, [{ kind: 'input', fighter: PLAYER, x, z: 0, buttons: mask(buttons) }]);
  }

  /** Presses the buttons for one tick with the stick in the middle. */
  press(...buttons: Button[]): void {
    this.hold(0, buttons);
    this.hold(0);
  }

  /** Two taps forward. Forward stays held. */
  run(ticks = 1): void {
    const forward = this.f.facing;
    this.hold(forward, [], 2);
    this.hold(0, [], 2);
    this.hold(forward, [], ticks);
  }

  until(done: () => boolean, cap = 300): void {
    for (let i = 0; !done(); i++) {
      if (i >= cap) throw new Error('the room never got there');
      this.tick();
    }
  }

  untilEvent(name: GameEvent['name']): GameEvent {
    this.until(() => this.all(name).length > 0);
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

  started(): unknown[] {
    return this.all('move_started').map((e) => e.detail.moveId);
  }

  /** The hits of the hold. */
  holdHits(): GameEvent[] {
    return this.all('hit').filter((e) => e.detail.hold === true);
  }

  /** Puts the dummy in the air, in a jump. */
  lift(y: number, up = 0): void {
    Object.assign(this.dummy, { status: 'air', grounded: false });
    this.dummy.pos.y = y;
    this.dummy.vel.y = up;
  }

  guard(): void {
    this.tick(1, [{ kind: 'set-dummy-mode', mode: 'guard-all' }]);
    this.tick();
    expect(this.dummy.status).toBe('guard');
  }
}

describe.each([1, -1] as const)('the run, facing %i', (facing) => {
  const back: Sign = facing === 1 ? -1 : 1;
  const free = { gap: 50000, facing };

  it('starts with two taps forward, and goes on for as long as forward is held', () => {
    const sim = new Sim(free);
    sim.run();
    expect(sim.f.status).toBe('dash');
    expect(sim.one('dash_started').detail).toEqual({ fighter: PLAYER, back: false, run: true });
    const { x } = sim.f.pos;
    sim.tick(movement.dashTicks + 10);
    expect(sim.f.status).toBe('dash');
    expect(sim.f.pos.x - x).toBe(facing * movement.dashSpeed * (movement.dashTicks + 10));
  });

  it('ends on the release', () => {
    const sim = new Sim(free);
    sim.run(5);
    const { x } = sim.f.pos;
    sim.hold(0);
    expect(sim.f.status).toBe('neutral');
    sim.tick(3);
    expect(sim.f.pos.x).toBe(x);
  });

  it('ends on a turn, and the fighter walks the other way on the same tick', () => {
    const sim = new Sim(free);
    sim.run(5);
    const { x } = sim.f.pos;
    sim.hold(back);
    expect(sim.f).toMatchObject({ status: 'neutral', facing: back });
    expect(sim.f.pos.x - x).toBe(back * movement.walkSpeedX);
  });

  it('ends on a jump, which is longer than a normal jump', () => {
    const jump = (run: boolean): Sim => {
      const sim = new Sim(free);
      if (run) sim.run(5);
      else sim.hold(facing, [], 5);
      sim.hold(facing, ['jump']);
      return sim;
    };
    const far = jump(true);
    expect(far.f.status).toBe('air');
    expect(far.one('jumped').detail).toEqual({ fighter: PLAYER, vx: facing * 900, kind: 'run' });
    const near = jump(false);
    expect(near.one('jumped').detail).toEqual({ fighter: PLAYER, vx: facing * movement.jumpSpeedX, kind: 'ground' });
    const length = (sim: Sim): number => {
      const { x } = sim.f.pos;
      sim.untilEvent('landed');
      return Math.abs(sim.f.pos.x - x);
    };
    expect(length(far)).toBeGreaterThan(length(near) * 2);
  });

  it('ends on a move', () => {
    const sim = new Sim(free);
    sim.run(5);
    sim.hold(facing, ['lp']);
    expect(sim.started()).toEqual(['t-jab']);
    expect(sim.f).toMatchObject({ status: 'move', moveFromRun: 1, vel: { x: 0 } });
    sim.until(() => sim.f.status !== 'move');
    // Forward is still held, and it walks. A new run needs two new taps.
    sim.tick(3);
    expect(sim.f.status).toBe('neutral');
  });
});

describe('the run', () => {
  it('leaves the back dash as it is', () => {
    const sim = new Sim({ gap: 50000 });
    for (const x of [0, -1, 0, -1] as const) sim.hold(x, ['guard'], 2);
    expect(sim.one('dash_started').detail).toEqual({ fighter: PLAYER, back: true });
    expect(sim.f).toMatchObject({ status: 'backdash', ticksLeft: movement.backdashTicks - 2 });
  });

  it('does not come with one tap, and a fighter without a run has a dash that ends', () => {
    const one = new Sim({ gap: 50000 });
    one.hold(1, [], 20);
    expect(one.all('dash_started')).toEqual([]);
    const plain = planBundle();
    const dash = new Sim({ gap: 50000, context: makeContext({ ...plain, fighters: plain.fighters.map(({ movement: _, ...f }) => f) }) });
    dash.run(movement.dashTicks);
    expect(dash.f.status).toBe('neutral');
    expect(dash.one('dash_started').detail).toEqual({ fighter: PLAYER, back: false });
  });

  it('stops at the wall', () => {
    const sim = new Sim({ gap: 50000, facing: -1, x: 10000 });
    sim.dummy.pos.x = 100000;
    sim.run(30);
    expect(sim.f.status).toBe('dash');
    expect(pushBox(sim.f, ctx).x0).toBe(0);
  });
});

describe('a move only from a run', () => {
  it('starts in a run, and wins over the standing move of the same button', () => {
    const sim = new Sim({ gap: 50000 });
    sim.run(5);
    sim.hold(1, ['lk']);
    expect(sim.started()).toEqual(['p-pounce']);
  });

  it('does not start from a stand or a walk', () => {
    const stand = new Sim({ gap: 50000 });
    stand.press('lk');
    expect(stand.started()).toEqual(['p-low']);
    const walk = new Sim({ gap: 50000 });
    walk.hold(1, [], 15);
    walk.hold(1, ['lk']);
    expect(walk.started()).toEqual(['p-low']);
  });

  it('a normal of the run wins over a command normal with forward', () => {
    const sim = new Sim({ gap: 50000 });
    sim.run(5);
    sim.hold(1, ['hp']);
    expect(sim.started()).toEqual(['p-run-hook']);
    const walk = new Sim({ gap: 50000 });
    walk.hold(1, [], 15);
    walk.hold(1, ['hp']);
    expect(walk.started()).toEqual(['t-upper']);
  });

  it('is no cancel of a move that started from a run', () => {
    const sim = new Sim({ gap: 15000 });
    sim.run(6);
    sim.hold(1, ['lp']);
    sim.untilEvent('hit');
    sim.until(() => sim.f.hitStop === 0);
    sim.hold(1, ['lk']);
    sim.tick(3);
    expect(sim.started()).toEqual(['t-jab', 'p-low']);
  });

  it('takes its second button inside the window, only after a start from a run', () => {
    const sim = new Sim({ gap: 50000 });
    sim.run(5);
    sim.hold(1, ['lp'], 2);
    sim.hold(1, ['lp', 'mp']);
    expect(sim.started()).toEqual(['t-jab', 'p-run-toss']);
    const stand = new Sim({ gap: 50000 });
    stand.hold(0, ['lp'], 2);
    stand.hold(0, ['lp', 'mp']);
    expect(stand.started()).toEqual(['t-jab']);
  });
});

describe.each([1, -1] as const)('a grab at range, facing %i', (facing) => {
  const reach = move('p-reach');
  const grab = grabOf('p-reach');

  it('pulls the target to the hold point in the ticks of the data, then throws it', () => {
    const sim = new Sim({ gap: 25000, facing });
    sim.dummy.pos.z += 2000;
    sim.press('mp');
    const at = sim.untilEvent('grab_connected');
    expect(at.time).toBe(reach.startup);
    expect(at.detail).toEqual({ attacker: PLAYER, target: DUMMY, moveId: 'p-reach', hide: false, holdTicks: 12 });
    const seen: number[] = [];
    for (let i = 1; i <= grab.holdTicks; i++) {
      sim.tick();
      expect(sim.dummy).toMatchObject({ status: 'thrown', heldBy: PLAYER, ticksLeft: grab.holdTicks - i });
      seen.push(facing * (sim.dummy.pos.x - sim.f.pos.x));
    }
    // 25000 to 6000 in 6 equal steps, and then it stays.
    const wanted = [21833, 18666, 15500, 12333, 9167, 6000];
    seen.slice(0, 6).forEach((x, i) => expect(Math.abs(x - wanted[i]!), `step ${i}`).toBeLessThanOrEqual(2));
    expect(seen.slice(5)).toEqual(Array.from({ length: 7 }, () => 6000));
    expect(sim.dummy.pos.z).toBe(sim.f.pos.z);
    sim.tick();
    expect(sim.one('grab_ended')).toMatchObject({
      time: at.time + grab.holdTicks + 1, detail: { attacker: PLAYER, target: DUMMY, moveId: 'p-reach', hide: false, end: 'throw' },
    });
    expect(sim.one('launched').detail).toEqual({ target: DUMMY, vx: facing * 400, vy: 800 });
    expect(sim.dummy).toMatchObject({ heldBy: -1, heldMove: -1, health: 960 });
  });

  it('takes nobody before the near edge or behind the attacker', () => {
    for (const [gap, connects] of [[5000, true], [4999, false], [30000, true], [30001, false], [-10000, false]] as const) {
      const sim = new Sim({ gap, facing });
      sim.press('mp');
      sim.until(() => sim.all('grab_connected').length + sim.all('grab_missed').length > 0);
      expect(sim.all('grab_connected'), `gap ${gap}`).toHaveLength(connects ? 1 : 0);
    }
  });
});

describe('a grab where the attacker waits', () => {
  const reach = move('p-reach');

  it('keeps the attacker in its move for the hold, and the recovery comes after it', () => {
    const sim = new Sim({ gap: 20000 });
    sim.press('mp');
    const at = sim.untilEvent('grab_connected').time;
    sim.tick(12);
    expect(sim.f.move?.frame).toBe(reach.startup + reach.active);
    sim.tick();
    expect(sim.one('move_recovery').time).toBe(sim.one('grab_ended').time);
    const end = sim.untilEvent('move_ended');
    expect(end.detail).toEqual({ fighter: PLAYER, moveId: 'p-reach', frames: 33, reason: 'done' });
    expect(end.time).toBe(at + 12 + reach.recovery);
  });

  it('gives a whiff the plain recovery', () => {
    const sim = new Sim({ gap: 50000 });
    sim.press('mp');
    const end = sim.untilEvent('move_ended');
    expect(sim.one('grab_missed').detail).toEqual({ attacker: PLAYER, moveId: 'p-reach' });
    expect(end).toMatchObject({ time: 32, detail: { frames: 33, reason: 'done' } });
    expect(sim.all('grab_ended')).toEqual([]);
    expect(sim.dummy.health).toBe(1000);
  });

  it('permits no cancel, no second grab and no other action in the hold', () => {
    const context = makeContext(planBundle((m) => (m.id === 'p-snare'
      ? { ...m, cancels: [{ into: 'jump', on: ['hit'], fromFrame: 1, toFrame: 18 }, { into: 'hyper', on: ['hit'], fromFrame: 1, toFrame: 18 }] } : m)));
    const sim = new Sim({ gap: 12000, context });
    sim.press('hk');
    sim.untilEvent('grab_connected');
    for (let i = 0; i < 6; i++) sim.press('jump', 'lp');
    expect(sim.dummy.status).toBe('thrown');
    expect(sim.all('jumped')).toEqual([]);
    expect(sim.started()).toEqual(['p-snare']);
    sim.untilEvent('grab_ended');
    sim.one('grab_connected');
    expect(sim.all('grab_missed')).toEqual([]);
    // After the hold, the cancel works again.
    sim.press('jump');
    sim.one('jumped');
  });

  it('breaks when a hit takes the move of the attacker', () => {
    const sim = new Sim({ gap: 12000 });
    sim.press('hk');
    sim.untilEvent('grab_connected');
    sim.tick(10);
    // A third fighter hits the attacker from behind.
    const other = structuredClone(sim.f);
    Object.assign(other, { id: 2, status: 'neutral', move: null, waitTicks: 0 });
    other.pos.x -= 6000;
    sim.state.fighters.push(other);
    sim.tick(1, [{ kind: 'input', fighter: 2, x: 0, z: 0, buttons: mask(['lp']) }]);
    sim.untilEvent('grab_ended');
    expect(sim.f).toMatchObject({ status: 'hitstun', waitTicks: 0 });
    expect(sim.one('grab_ended').detail).toMatchObject({ target: DUMMY, end: 'broken' });
    expect(sim.dummy).toMatchObject({ status: 'neutral', heldBy: -1, grounded: true });
  });

  it('does not let the pull go through a wall', () => {
    const sim = new Sim({ gap: 15000, x: 100000, context: withGrab('p-reach', { pull: { ticks: 6, x: 25000, y: 0 } }) });
    sim.press('mp');
    sim.untilEvent('grab_connected');
    sim.tick(10);
    expect(pushBox(sim.dummy, ctx).x1).toBe(rules.room.lengthTmm);
  });
});

describe('the guard', () => {
  it.each([
    ['p-reach', ['mp'], 15000], ['p-snare', ['hk'], 15000], ['p-devour', ['mp', 'hk'], 7000], ['t-throw', ['lp', 'lk'], 6000],
  ] as const)('does not stop the grab %s', (id, buttons, gap) => {
    const sim = new Sim({ gap });
    sim.guard();
    sim.press(...buttons);
    expect(sim.untilEvent('grab_connected').detail.moveId).toBe(id);
    expect(sim.all('guarded')).toEqual([]);
    expect(sim.dummy.status).toBe('thrown');
  });

  it('stops a strike that grabs, because it is a strike first', () => {
    const sim = new Sim({ gap: 20000 });
    sim.guard();
    sim.run(5);
    sim.hold(1, ['lk']);
    expect(sim.untilEvent('guarded').detail.moveId).toBe('p-pounce');
    sim.untilEvent('move_ended');
    expect([...sim.all('grab_connected'), ...sim.all('grab_missed'), ...sim.all('hit')]).toEqual([]);
  });
});

describe('a throw and a chain', () => {
  it.each([['p-reach', 'mp'], ['p-snare', 'hk']] as const)('no normal cancels into %s, also when it is a special', (_id, button) => {
    const sim = new Sim();
    sim.press('lp');
    sim.untilEvent('hit');
    sim.until(() => sim.f.hitStop === 0);
    sim.press(button);
    sim.tick(2);
    expect(sim.started()).toEqual(['t-jab']);
  });

  it('a strike that grabs can come from a chain', () => {
    const context = withGrab('p-pounce', {}, { onlyFrom: undefined, input: { motion: 'none', buttons: ['mk'] } } as Partial<Move>);
    const own = makeContext({ ...context.content, moves: context.content.moves.filter((m) => m.id !== 'p-air-reach') });
    const sim = new Sim({ context: own });
    sim.press('lp');
    sim.untilEvent('hit');
    sim.until(() => sim.f.hitStop === 0);
    sim.press('mk');
    sim.untilEvent('grab_connected');
    expect(sim.started()).toEqual(['t-jab', 'p-pounce']);
    expect(sim.dummy.combo.hits).toBe(2);
  });
});

describe('the targets of a grab', () => {
  it('a grab for the air takes a target in the air, and slams it to the floor with a bounce', () => {
    const sim = new Sim({ gap: 12000 });
    sim.press('mk');
    sim.lift(9000, 300);
    sim.untilEvent('grab_connected');
    expect(sim.dummy).toMatchObject({ status: 'thrown', combo: { hits: 1, gravityPermille: 1080 } });
    sim.tick(4);
    expect(sim.dummy.pos).toEqual({ x: sim.f.pos.x + 5000, y: 9000, z: sim.f.pos.z });
    expect(sim.dummy.grounded).toBe(false);
    sim.tick(5);
    expect(sim.one('grab_ended').detail.end).toBe('slam');
    expect(sim.one('launched').detail).toEqual({ target: DUMMY, vx: 100, vy: -1500 });
    expect(sim.untilEvent('bounced').detail).toEqual({ fighter: DUMMY, by: PLAYER, speed: 1200 });
    sim.untilEvent('knocked_down');
    expect(sim.untilEvent('combo_ended').detail).toEqual({ target: DUMMY, hits: 1, damage: 30 });
  });

  it('a grab for the air misses a target on the ground, and a grab for the ground misses one in the air', () => {
    const ground = new Sim({ gap: 12000 });
    ground.press('mk');
    ground.untilEvent('grab_missed');
    const air = new Sim({ gap: 12000 });
    air.press('mp');
    air.lift(9000, 300);
    air.untilEvent('grab_missed');
    expect([...ground.all('grab_connected'), ...air.all('grab_connected')]).toEqual([]);
  });

  it('a grab for both takes both', () => {
    for (const lifted of [false, true]) {
      const sim = new Sim({ gap: 12000 });
      sim.press('hk');
      if (lifted) sim.lift(9000, 300);
      expect(sim.untilEvent('grab_connected').detail.moveId).toBe('p-snare');
    }
  });

  it('the body of the target must touch the height of the grab', () => {
    // The body in the air is 12000 high, and the grab goes from 4000 to 16000.
    for (const [y, connects] of [[15900, true], [16000, false]] as const) {
      const sim = new Sim({ gap: 12000 });
      sim.press('mk');
      sim.tick(3);
      sim.lift(y);
      sim.dummy.hitStop = 5; // It holds its height until the first active frame.
      sim.tick(3);
      expect(sim.all('grab_connected'), `height ${y}`).toHaveLength(connects ? 1 : 0);
    }
  });

  it('takes a launched target out of a juggle, and the combo goes on', () => {
    const sim = new Sim({ gap: 5000 });
    sim.hold(1, ['hp']);
    sim.hold(0);
    sim.untilEvent('launched');
    sim.until(() => sim.f.status === 'neutral');
    sim.press('mk');
    sim.untilEvent('grab_connected');
    expect(sim.dummy.combo.hits).toBe(2);
    expect(sim.all('combo_ended')).toEqual([]);
  });

  it('a stunned target on the ground stays safe', () => {
    const sim = new Sim({ gap: 12000 });
    sim.press('mp');
    sim.tick(4);
    Object.assign(sim.dummy, { status: 'hitstun', ticksLeft: 30 });
    sim.untilEvent('grab_missed');
  });

  it('forgets the bounce of an earlier spike', () => {
    const sim = new Sim({ gap: 12000, context: withEnd('p-air-reach', { throw: { vx: 100, vy: 500 } }) });
    sim.press('mk');
    sim.lift(9000, 300);
    Object.assign(sim.dummy, { status: 'launched', bounceSpeed: 1500, bounceBy: PLAYER });
    sim.untilEvent('knocked_down');
    expect(sim.all('bounced')).toEqual([]);
  });
});

describe('the end of a hold', () => {
  it('a second slam in one combo has no bounce', () => {
    const sim = new Sim({ gap: 12000 });
    sim.press('mk');
    sim.lift(9000, 300);
    sim.untilEvent('grab_connected');
    sim.dummy.spikesTaken = 1;
    sim.untilEvent('knocked_down');
    expect(sim.all('bounced')).toEqual([]);
  });

  it('a slam from the floor bounces at once', () => {
    const sim = new Sim({ gap: 12000, context: withEnd('p-reach', { slam: { vx: 100, speedDown: 1500, bounceSpeed: 1200 } }) });
    sim.press('mp');
    const end = sim.untilEvent('grab_ended');
    expect(sim.one('bounced').time).toBe(end.time);
    expect(sim.dummy).toMatchObject({ status: 'launched', grounded: false });
  });

  it('a release leaves the target near the attacker, free after its stun', () => {
    const sim = new Sim({ gap: 18000 });
    sim.press('hk');
    const end = sim.untilEvent('grab_ended');
    expect(end.detail.end).toBe('release');
    expect(sim.dummy).toMatchObject({ status: 'hitstun', heldBy: -1, vel: { x: 0, y: 0, z: 0 } });
    expect(sim.dummy.pos.x - sim.f.pos.x).toBe(6000);
    sim.until(() => sim.dummy.status === 'neutral');
    // A stun of n ticks holds the target for n full ticks.
    expect(sim.state.tick - 1).toBe(end.time + 20);
    expect(sim.all('launched')).toEqual([]);
    sim.one('combo_ended');
  });

  it('a release with no stun gives a free target at once', () => {
    const sim = new Sim({ gap: 18000, context: withEnd('p-snare', { release: { stunTicks: 0 } }) });
    sim.press('hk');
    sim.untilEvent('grab_ended');
    expect(sim.dummy.status).toBe('neutral');
  });

  it('a release over the floor lets the target fall free', () => {
    const sim = new Sim({ gap: 12000, context: withEnd('p-air-reach', { release: { stunTicks: 20 } }) });
    sim.press('mk');
    sim.lift(9000, 300);
    sim.untilEvent('grab_ended');
    expect(sim.dummy.status).toBe('air');
    sim.untilEvent('landed');
    expect(sim.dummy.status).toBe('neutral');
    expect(sim.all('knocked_down')).toEqual([]);
  });

  it('a pin puts the target down at the place of the attacker, and the two do not push until it gets up', () => {
    const sim = new Sim({ gap: 20000 });
    sim.run(5);
    sim.hold(1, ['lk']);
    sim.hold(0);
    const end = sim.untilEvent('grab_ended');
    const { x } = sim.f.pos;
    expect(end.detail).toMatchObject({ moveId: 'p-pounce', end: 'pin' });
    expect(sim.dummy).toMatchObject({ status: 'knockdown', pos: sim.f.pos, grounded: true });
    expect(sim.one('knocked_down').time).toBe(end.time);
    sim.tick(rules.hit.knockdownTicks + rules.hit.getupTicks - 1);
    expect(sim.f.pos.x).toBe(x);
    expect(sim.dummy.pos.x).toBe(x);
    sim.tick();
    expect(sim.one('got_up').time).toBe(end.time + rules.hit.knockdownTicks + rules.hit.getupTicks);
    expect(sim.dummy.heldBy).toBe(-1);
    expect(overlap(pushBox(sim.f, ctx), pushBox(sim.dummy, ctx))).toBe(false);
  });
});

describe('the hits of a hold', () => {
  it('come at the ticks of the data, and each one is an event and a hit of the combo', () => {
    const sim = new Sim({ gap: 12000 });
    sim.press('hk');
    const at = sim.untilEvent('grab_connected').time;
    sim.untilEvent('grab_ended');
    const hits = sim.holdHits();
    expect(hits.map((e) => e.time - at)).toEqual([8, 13, 18, 23]);
    // The connection is hit 1. The scale starts at hit 3.
    expect(hits.map((e) => [e.detail.comboHits, e.detail.scalePermille, e.detail.damage])).toEqual([[2, 1000, 10], [3, 900, 9], [4, 800, 8], [5, 700, 7]]);
    expect(hits[0]!.detail).toEqual({
      attacker: PLAYER, target: DUMMY, moveId: 'p-snare', damage: 10, scalePermille: 1000, comboHits: 2,
      hitStun: 0, hitStop: 0, advantage: null, hold: true,
    });
    expect(sim.dummy.health).toBe(1000 - 20 - 34);
    expect(sim.untilEvent('combo_ended').detail).toEqual({ target: DUMMY, hits: 5, damage: 54 });
  });

  it('give meter, and the connection gives none', () => {
    const sim = new Sim({ gap: 12000 });
    sim.press('hk');
    sim.untilEvent('grab_connected');
    expect(sim.f.meter).toBe(0);
    sim.untilEvent('grab_ended');
    expect(sim.f.meter).toBe(4 * rules.meter.gain.special);
  });

  it('can come on the last hold tick', () => {
    const sim = new Sim({ gap: 12000, context: withGrab('p-snare', { holdHits: { count: 1, firstTick: 30, gapTicks: 1, damage: 10 } }) });
    sim.press('hk');
    const at = sim.untilEvent('grab_connected').time;
    sim.untilEvent('grab_ended');
    expect(sim.holdHits().map((e) => e.time - at)).toEqual([30]);
  });

  it('do not take the health below 0', () => {
    const sim = new Sim({ gap: 12000 });
    sim.dummy.health = 25;
    sim.press('hk');
    sim.untilEvent('grab_ended');
    expect(sim.dummy.health).toBe(0);
  });
});

describe('"on hit, grab"', () => {
  it.each([1, -1] as const)('a rush that hits starts the hold after its hit stop, facing %i', (facing) => {
    const sim = new Sim({ gap: 20000, facing });
    sim.run(5);
    sim.hold(facing, ['lk']);
    sim.hold(0);
    const hit = sim.untilEvent('hit');
    const grab = sim.one('grab_connected');
    expect(grab).toMatchObject({ time: hit.time, detail: { attacker: PLAYER, target: DUMMY, moveId: 'p-pounce' } });
    expect(sim.dummy).toMatchObject({ status: 'thrown', health: 950, combo: { hits: 1 } });
    const { x } = sim.f.pos;
    const stop = rules.hit.hitStop.special;
    sim.tick(stop + 3);
    expect(sim.f.pos.x).toBe(x); // The rush stops.
    expect(sim.dummy.pos.x).toBe(x + facing * 3000);
    const end = sim.untilEvent('grab_ended');
    expect(end.time).toBe(hit.time + stop + 26 + 1);
    expect(sim.holdHits().map((e) => e.time - hit.time - stop)).toEqual([6, 14, 22]);
    expect(sim.one('combo_ended').detail).toMatchObject({ target: DUMMY, hits: 4 });
  });

  it('a whiff grabs nobody, and it gives no grab event', () => {
    const sim = new Sim({ gap: 50000 });
    sim.run(5);
    sim.hold(1, ['lk']);
    expect(sim.untilEvent('move_ended').detail).toMatchObject({ moveId: 'p-pounce', frames: 34, reason: 'done' });
    expect([...sim.all('grab_connected'), ...sim.all('grab_missed'), ...sim.all('grab_ended')]).toEqual([]);
  });

  it('only hits a target in the air when the grab is for the ground', () => {
    const sim = new Sim({ gap: 20000 });
    sim.run(5);
    sim.hold(1, ['lk']);
    sim.until(() => sim.f.move?.frame === 6);
    sim.dummy.pos.x = sim.f.pos.x + 6000;
    sim.lift(3000, 200);
    sim.untilEvent('hit');
    expect(sim.dummy.status).toBe('launched');
    expect(sim.all('grab_connected')).toEqual([]);
  });

  it('a strike in the air takes its target down with it', () => {
    const dive = (m: Move): Move => (m.id === 't-air' ? {
      ...m, hits: m.hits.map((h) => ({ ...h, grabs: true })),
      grab: { targets: 'both', damage: 0, holdTicks: 40, attackerWaits: true, pull: { ticks: 1, x: 2000, y: 0 }, pin: {} },
    } : m);
    const sim = new Sim({ gap: 6000, context: makeContext(planBundle(dive)) });
    sim.press('jump');
    sim.tick(12);
    sim.lift(sim.f.pos.y);
    sim.press('lp');
    sim.untilEvent('grab_connected');
    sim.until(() => sim.f.hitStop === 0);
    sim.tick(3);
    expect(sim.f.grounded).toBe(false);
    expect(sim.dummy.pos).toEqual({ ...sim.f.pos, x: sim.f.pos.x + 2000 });
    sim.untilEvent('landed');
    expect(sim.dummy).toMatchObject({ status: 'thrown', grounded: true, pos: { y: 0 } });
    sim.untilEvent('grab_ended');
    expect(sim.dummy).toMatchObject({ status: 'knockdown', pos: sim.f.pos });
    sim.untilEvent('move_ended');
  });

  it('two strikes on one tick: both hit, and nobody grabs', () => {
    const context = makeContext(planBundle((m) => (m.id === 't-jab'
      ? { ...m, hits: m.hits.map((h) => ({ ...h, grabs: true })), grab: { damage: 0, holdTicks: 10, attackerWaits: true, throw: { vx: 100, vy: 500 } } } : m)));
    const sim = new Sim({ context });
    sim.dummy.control = 'player';
    const buttons = mask(['lp']);
    sim.tick(1, [PLAYER, DUMMY].map((fighter) => ({ kind: 'input', fighter, x: 0, z: 0, buttons })));
    sim.tick(6);
    expect(sim.all('hit')).toHaveLength(2);
    expect(sim.all('grab_connected')).toEqual([]);
    expect(sim.state.fighters.map((f) => f.status)).toEqual(['hitstun', 'hitstun']);
  });
});

describe('the devour', () => {
  function devour(): Sim {
    const sim = new Sim({ gap: 7000 });
    sim.press('mp', 'hk');
    sim.untilEvent('grab_connected');
    return sim;
  }

  it('hides the target for the hold, and the events have the flag', () => {
    const sim = devour();
    expect(sim.one('grab_connected').detail).toMatchObject({ moveId: 'p-devour', hide: true, holdTicks: 40 });
    for (let i = 0; i < 40; i++) {
      expect(hasBody(sim.dummy, ctx)).toBe(false);
      expect(holdOf(sim.dummy, ctx)?.move.id).toBe('p-devour');
      sim.tick();
    }
    expect(sim.dummy.pos).toEqual(sim.f.pos);
    sim.tick();
    expect(sim.one('grab_ended').detail).toMatchObject({ hide: true, end: 'throw' });
    expect(hasBody(sim.dummy, ctx)).toBe(true);
    expect(sim.one('launched').detail).toEqual({ target: DUMMY, vx: 700, vy: 900 });
  });

  it('counts only the hits of the hold when the connection has no damage', () => {
    const sim = devour();
    expect(sim.dummy).toMatchObject({ health: 1000, combo: { hits: 0 } });
    sim.untilEvent('grab_ended');
    expect(sim.holdHits().map((e) => e.detail.comboHits)).toEqual([1, 2, 3, 4, 5]);
    expect(sim.untilEvent('combo_ended').detail).toMatchObject({ hits: 5 });
  });

  it('a projectile goes through the place of a hidden target', () => {
    const sim = devour();
    sim.tick(5);
    const { x, y, z } = sim.dummy.pos;
    sim.state.projectiles.push({ id: 50, owner: PLAYER, moveId: 't-shot', pos: { x: x - 2000, y: y + 9000, z }, facing: 1, ticksLeft: 60 });
    const before = sim.dummy.health;
    sim.tick(2);
    expect(sim.state.projectiles).toHaveLength(1);
    expect(sim.dummy.health).toBe(before);
  });

  it('a room reset frees the target', () => {
    const sim = devour();
    sim.tick(1, [{ kind: 'training-reset', dummyPlace: 'center' }]);
    expect(sim.dummy).toMatchObject({ status: 'neutral', heldBy: -1, heldMove: -1 });
    expect(sim.f).toMatchObject({ status: 'neutral', waitTicks: 0, moveFromRun: 0 });
    expect(hasBody(sim.dummy, ctx)).toBe(true);
  });
});

describe('the throw of the brawler', () => {
  it('keeps its behavior: no pull, no wait of the attacker, one hit and the same times', () => {
    const toss = move('t-throw');
    const sim = new Sim();
    sim.press('lp', 'lk');
    const at = sim.untilEvent('grab_connected');
    expect(at).toMatchObject({ time: toss.startup, detail: { hide: false, holdTicks: 20 } });
    const { x } = sim.dummy.pos;
    sim.tick(20);
    expect(sim.dummy).toMatchObject({ status: 'thrown', pos: { x }, health: 900 });
    // The move of the attacker played on.
    expect(sim.f).toMatchObject({ waitTicks: 0, move: { frame: toss.startup + 1 + 20 } });
    sim.tick();
    expect(sim.one('grab_ended')).toMatchObject({ time: at.time + 21, detail: { end: 'throw', hide: false } });
    expect(sim.one('launched').detail).toEqual({ target: DUMMY, vx: 500, vy: 700 });
    expect(sim.untilEvent('combo_ended').detail).toEqual({ target: DUMMY, hits: 1, damage: 100 });
    expect(sim.all('hit')).toEqual([]);
  });
});
