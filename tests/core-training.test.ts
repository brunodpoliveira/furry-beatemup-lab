import { describe, expect, it } from 'vitest';
import type { Button, ContentBundle } from '../src/content/schema.ts';
import {
  BUTTON_ORDER, createGame, DUMMY, hashState, PLAYER, startPoint, step,
  type Command, type DummyHeight, type DummyMode, type DummyPlace, type DummyPlane, type FighterState, type GameEvent, type GameState, type Sign,
} from '../src/core/index.ts';
import { testContext, testHit, testMove, testMoves, testRules } from './helpers/bundle.ts';

const ctx = testContext();
const { rules } = ctx.content;
const { resetTicks, dummyJumpGapTicks } = rules.training;
const FULL_METER = rules.meter.bars * rules.meter.barPoints;

/** Plays commands through `step`, from a new game. */
class Sim {
  state: GameState;
  readonly events: GameEvent[] = [];

  constructor(private readonly context = ctx, dummyControl: FighterState['control'] = 'dummy') {
    this.state = createGame({ seed: 1, dummyControl }, context);
  }

  get f(): FighterState {
    return this.state.fighters[PLAYER]!;
  }

  get dummy(): FighterState {
    return this.state.fighters[DUMMY]!;
  }

  tick(count = 1, ...commands: Command[]): void {
    for (let i = 0; i < count; i++) {
      const result = step(this.state, i === 0 ? commands : [], this.context);
      this.state = result.state;
      this.events.push(...result.events);
    }
  }

  hold(x: Sign, z: Sign, ...buttons: Button[]): void {
    const mask = buttons.reduce((m, b) => m | (1 << BUTTON_ORDER.indexOf(b)), 0);
    this.tick(1, { kind: 'input', fighter: PLAYER, x, z, buttons: mask });
  }

  /** The player stands in the reach of the jab. */
  near(): this {
    this.f.pos.x = this.dummy.pos.x - 6000;
    return this;
  }

  /** One full jab. */
  jab(): void {
    this.hold(0, 0, 'lp');
    this.hold(0, 0);
    this.until(() => this.f.move === null, 'the end of the jab');
  }

  mode(mode: DummyMode): this {
    this.tick(1, { kind: 'set-dummy-mode', mode });
    return this;
  }

  plane(plane: DummyPlane): this {
    this.tick(1, { kind: 'set-dummy-plane', plane });
    return this;
  }

  height(height: DummyHeight): this {
    this.tick(1, { kind: 'set-dummy-height', height });
    return this;
  }

  /** The plane changes of the dummy that started, as [tick, from, to]. */
  get changes(): unknown[][] {
    return this.all('plane_change_started').filter((e) => e.detail.fighter === DUMMY).map((e) => [e.time, e.detail.from, e.detail.to]);
  }

  reset(dummyPlace: DummyPlace = 'center'): void {
    this.tick(1, { kind: 'training-reset', dummyPlace });
  }

  until(done: () => boolean, what: string): void {
    for (let i = 0; !done(); i++) {
      if (i > 400) throw new Error(`${what} did not come`);
      this.tick();
    }
  }

  all(name: GameEvent['name']): GameEvent[] {
    return this.events.filter((e) => e.name === name);
  }

  untilEvent(name: GameEvent['name'], count = 1): GameEvent {
    this.until(() => this.all(name).length >= count, name);
    return this.all(name)[count - 1]!;
  }
}

/** A fighter without its input, and without `statusTicks`: the tick of the reset already counts in it. */
function bodies(state: GameState): unknown[] {
  return state.fighters.map((f) => ({ ...f, input: null, statusTicks: 0 }));
}

function newGame(): GameState {
  return createGame({ seed: 1 }, ctx);
}

describe('training-reset', () => {
  it('after a walk and a hit gives the fighters of a new game', () => {
    const sim = new Sim();
    sim.hold(1, 1);
    sim.tick(10);
    sim.hold(1, 0);
    sim.until(() => sim.dummy.pos.x - sim.f.pos.x < 7000, 'the dummy');
    sim.hold(0, 0, 'lp');
    sim.untilEvent('hit');
    expect(sim.f).toMatchObject({ status: 'move', meter: 30 });
    expect(sim.dummy).toMatchObject({ status: 'hitstun', health: 970 });

    sim.reset();
    expect(bodies(sim.state)).toEqual(bodies(newGame()));
    expect(sim.all('training_reset').map((e) => e.detail)).toEqual([{ cause: 'command', dummyPlace: 'center' }]);
    sim.tick(resetTicks + 60);
    expect(sim.all('training_reset')).toHaveLength(1);
    expect(() => hashState(sim.state)).not.toThrow();
  });

  it('clears each part of a room in the middle of a fight', () => {
    const sim = new Sim();
    Object.assign(sim.f, { facing: -1, grounded: false, status: 'air', hitStop: 3, chainUsed: ['t-jab'], meter: 500 });
    sim.f.pos.y = 5000;
    Object.assign(sim.dummy, { facing: 1, status: 'thrown', ticksLeft: 9, heldBy: PLAYER, knockdownOnLanding: true, health: 0, planeTo: 2, shoveTicks: 5, form: 1, formTicks: 9, formsUsed: 3 });
    sim.dummy.combo = { hits: 4, damage: 200, scalePermille: 700, gravityPermille: 1160, lastHitTick: 0, shoves: 1 };
    sim.state.projectiles = [{ id: 1, owner: PLAYER, moveId: 't-shot', pos: { x: 100, y: 10000, z: 15000 }, facing: 1, ticksLeft: 50 }];
    sim.state.beams = [{ id: 2, owner: PLAYER, moveId: 't-beam', ticksLeft: 20, nextHitIn: 1 }];
    sim.state.freeze = 20;
    sim.state.training.comboEndedTick = 0;
    sim.reset();
    expect(sim.state).toMatchObject({ projectiles: [], beams: [], freeze: 0, training: { comboEndedTick: -1 } });
    expect(bodies(sim.state)).toEqual(bodies(newGame()));
  });

  it('puts the dummy near the wall, and the reset after a combo keeps that setting', () => {
    const sim = new Sim();
    sim.reset('wall');
    const starts = [PLAYER, DUMMY].map((id) => startPoint(id, 'wall', ctx));
    expect(sim.state.fighters.map((f) => f.pos)).toEqual(starts);
    sim.near().jab();
    expect(sim.untilEvent('training_reset', 2).detail).toEqual({ cause: 'combo_ended', dummyPlace: 'wall' });
    expect(sim.state.training.dummyPlace).toBe('wall');
  });

  it('never moves a fighter far in one tick after a combo (no jump of the camera)', () => {
    const sim = new Sim().near();
    sim.jab();
    const { time } = sim.untilEvent('combo_ended');
    sim.until(() => sim.state.tick === time + resetTicks, 'the tick before the reset');
    const before = sim.state.fighters.map((f) => f.pos.x);
    sim.tick();
    expect(sim.all('training_reset')).toHaveLength(1);
    const after = sim.state.fighters.map((f) => f.pos.x);
    expect(after).toEqual(before);
  });

  it('drops a buffered press and keeps the held stick', () => {
    const sim = new Sim();
    sim.f.hitStop = 3; // The press waits in the buffer.
    sim.hold(1, 0, 'lp');
    sim.reset();
    const { x } = startPoint(PLAYER, 'center', ctx);
    expect(sim.f.pos.x).toBe(x + rules.movement.walkSpeedX);
    sim.tick(10);
    expect(sim.all('move_started')).toEqual([]);
    expect(sim.f.pos.x).toBe(x + 11 * rules.movement.walkSpeedX);
  });

  it('gives an empty meter in the normal mode and a full meter in the refill mode', () => {
    const sim = new Sim();
    sim.f.meter = 500;
    sim.reset();
    expect(sim.f.meter).toBe(0);
    sim.tick(1, { kind: 'set-meter-mode', mode: 'refill' });
    sim.f.meter = 500;
    sim.reset();
    expect(sim.state.fighters.map((f) => f.meter)).toEqual([FULL_METER, 0]);
  });
});

describe('the settings', () => {
  it.each(['stand', 'jump', 'guard-all', 'guard-after-first'] as const)('set-dummy-mode %s sets the mode', (mode) => {
    const sim = new Sim().mode(mode);
    expect(sim.state.training.dummyMode).toBe(mode);
    expect(sim.all('training_setting_changed').map((e) => e.detail)).toEqual([{ setting: 'dummy-mode', value: mode }]);
    expect(sim.all('command_rejected')).toEqual([]);
  });

  it('set-meter-mode sets the mode, and refill fills the meter of the player', () => {
    const sim = new Sim();
    sim.tick(1, { kind: 'set-meter-mode', mode: 'refill' });
    expect(sim.state.training.meterMode).toBe('refill');
    expect(sim.state.fighters.map((f) => f.meter)).toEqual([FULL_METER, 0]);
    expect(sim.all('meter_changed').map((e) => e.detail)).toEqual([{ fighter: PLAYER, from: 0, to: FULL_METER, cause: 'refill' }]);
    sim.tick(1, { kind: 'set-meter-mode', mode: 'normal' });
    expect(sim.state.training.meterMode).toBe('normal');
    expect(sim.f.meter).toBe(FULL_METER);
    expect(sim.all('training_setting_changed').map((e) => e.detail)).toEqual([
      { setting: 'meter-mode', value: 'refill' }, { setting: 'meter-mode', value: 'normal' },
    ]);
    expect(sim.all('meter_changed')).toHaveLength(1);
  });
});

describe('the dummy modes', () => {
  it.each(['stand', 'jump'] as const)('%s: the dummy drops the guard of the mode before', (mode) => {
    const sim = new Sim().mode('guard-all');
    expect(sim.dummy.status).toBe('guard');
    sim.mode(mode);
    expect(sim.dummy.input.held).toEqual({ x: 0, z: 0, buttons: 0 });
    expect(sim.dummy.status).toBe('neutral');
  });

  it('stand: the command clears the held input one time, not on each tick', () => {
    const sim = new Sim().mode('stand');
    const held = { x: 0, z: 0, buttons: 1 << BUTTON_ORDER.indexOf('guard') } as const;
    sim.dummy.input.held = { ...held }; // A test can hold a button for the dummy.
    sim.tick(10);
    expect(sim.dummy).toMatchObject({ status: 'guard', input: { held } });
    sim.mode('stand');
    expect(sim.dummy).toMatchObject({ status: 'neutral', input: { held: { x: 0, z: 0, buttons: 0 } } });
  });

  it('stand: each jab hits', () => {
    const sim = new Sim().near();
    sim.jab();
    sim.tick(20);
    sim.jab();
    expect(sim.all('hit')).toHaveLength(2);
    expect(sim.all('guarded')).toEqual([]);
  });

  it('jump: it jumps straight up again and again, with the gap of the rules on the ground', () => {
    const sim = new Sim().mode('jump');
    const { x, z } = sim.dummy.pos;
    sim.untilEvent('jumped', 4);
    const jumps = sim.all('jumped');
    const lands = sim.all('landed');
    expect(jumps.map((e) => e.detail)).toEqual(Array.from({ length: 4 }, () => ({ fighter: DUMMY, vx: 0, kind: 'ground' })));
    expect(jumps[0]!.time).toBe(dummyJumpGapTicks);
    expect(lands.map((e, i) => jumps[i + 1]!.time - e.time)).toEqual([dummyJumpGapTicks, dummyJumpGapTicks, dummyJumpGapTicks]);
    expect(sim.dummy.pos).toMatchObject({ x, z });
  });

  it('jump: no jump starts in a freeze', () => {
    const sim = new Sim().mode('jump');
    sim.tick(dummyJumpGapTicks - 1);
    sim.state.freeze = 30;
    sim.tick(30);
    expect(sim.all('jumped')).toEqual([]);
    sim.tick();
    expect(sim.all('jumped')).toHaveLength(1);
  });

  it('guard-all: it guards each jab', () => {
    const sim = new Sim().near().mode('guard-all');
    sim.jab();
    sim.tick(20);
    sim.jab();
    expect(sim.all('guarded')).toHaveLength(2);
    expect(sim.all('hit')).toEqual([]);
    expect(sim.dummy.health).toBe(1000);
  });

  it('guard-after-first: the first jab hits, and a second jab that is not a combo is guarded', () => {
    const sim = new Sim().near().mode('guard-after-first');
    expect(sim.dummy.status).toBe('neutral');
    sim.jab();
    expect(sim.all('hit')).toHaveLength(1);
    sim.untilEvent('combo_ended');
    expect(sim.dummy.status).toBe('guard');
    sim.jab();
    expect(sim.all('hit')).toHaveLength(1);
    expect(sim.all('guarded')).toHaveLength(1);
  });

  it('guard-after-first: a combo still connects', () => {
    const sim = new Sim().near().mode('guard-after-first');
    sim.hold(0, 0, 'lp');
    sim.untilEvent('hit');
    sim.hold(0, 0, 'hp');
    sim.untilEvent('hit', 2);
    expect(sim.all('hit').map((e) => e.detail.comboHits)).toEqual([1, 2]);
    expect(sim.all('guarded')).toEqual([]);
  });

  it('guard-after-first: the guard stops resetTicks after the combo, and the next jab hits', () => {
    const sim = new Sim().near().mode('guard-after-first');
    sim.jab();
    const { time } = sim.untilEvent('combo_ended');
    sim.until(() => sim.state.tick === time + resetTicks, 'the last tick of the guard');
    expect(sim.dummy.status).toBe('guard');
    sim.tick();
    expect(sim.dummy.status).toBe('neutral');
    sim.near().jab();
    expect(sim.all('hit')).toHaveLength(2);
  });
});

describe('the plane of the dummy', () => {
  const [BACK, MIDDLE, FRONT] = rules.planes.zTmm;
  const { startupTicks, travelTicks, recoveryTicks } = rules.planes.change;
  const CHANGE = startupTicks + travelTicks + recoveryTicks;
  const { followTicks } = rules.training;
  const tapPlane = (sim: Sim, button: 'plane-back' | 'plane-front'): void => {
    sim.hold(0, 0, button);
    sim.hold(0, 0);
  };

  it('starts as middle, and the dummy does not move', () => {
    const sim = new Sim();
    expect(sim.state.training).toMatchObject({ dummyPlane: 'middle', dummyPlaneTicks: 0 });
    tapPlane(sim, 'plane-front');
    sim.tick(200);
    expect(sim.f.pos.z).toBe(FRONT);
    expect(sim.dummy.pos.z).toBe(MIDDLE);
    expect(sim.changes).toEqual([]);
    expect(sim.state.training.dummyPlaneTicks).toBe(0);
  });

  it.each(['back', 'middle', 'front', 'follow'] as const)('set-dummy-plane %s sets the plane', (plane) => {
    const sim = new Sim().plane(plane);
    expect(sim.state.training.dummyPlane).toBe(plane);
    expect(sim.all('training_setting_changed').map((e) => e.detail)).toEqual([{ setting: 'dummy-plane', value: plane }]);
    expect(sim.all('command_rejected')).toEqual([]);
  });

  it.each([['back', BACK], ['middle', MIDDLE], ['front', FRONT], ['follow', MIDDLE]] as const)('%s: a reset puts the dummy on its plane, and the player on the start plane', (plane, z) => {
    const sim = new Sim().plane(plane);
    for (const place of ['center', 'wall'] as const) {
      sim.reset(place);
      expect(sim.dummy.pos).toEqual({ ...startPoint(DUMMY, place, ctx), z });
      expect(sim.f.pos).toEqual(startPoint(PLAYER, place, ctx));
      expect(sim.state.training.dummyPlane).toBe(plane);
    }
    sim.tick(100);
    expect(sim.dummy.pos.z).toBe(z);
  });

  it('a plane name: a free dummy changes to it in 17 ticks, as each fighter', () => {
    const sim = new Sim().plane('front');
    expect(sim.changes).toEqual([[0, 1, 2]]);
    expect(CHANGE).toBe(17);
    sim.tick(CHANGE - 1);
    expect(sim.dummy).toMatchObject({ status: 'plane', pos: { z: FRONT } });
    sim.tick();
    expect(sim.dummy).toMatchObject({ status: 'neutral', planeTo: -1 });
    sim.tick(100);
    expect(sim.changes).toHaveLength(1);
    expect(sim.all('plane_change_ended').map((e) => e.detail)).toEqual([{ fighter: DUMMY, plane: 2, reason: 'done' }]);
  });

  it('a way of two planes is two changes', () => {
    const sim = new Sim().plane('front');
    sim.reset();
    sim.plane('back');
    sim.tick(100);
    expect(sim.changes.slice(1).map(([, from, to]) => [from, to])).toEqual([[2, 1], [1, 0]]);
    expect(sim.dummy.pos.z).toBe(BACK);
  });

  it('the dummy goes back when something put it on another plane', () => {
    const sim = new Sim();
    sim.dummy.pos.z = BACK;
    sim.tick(CHANGE + 1);
    expect(sim.changes).toEqual([[0, 0, 1]]);
    expect(sim.dummy.pos.z).toBe(MIDDLE);
  });

  it('a guard mode guards again after the change, and the mode jump does not jump in it', () => {
    const guard = new Sim().mode('guard-all').plane('front');
    expect(guard.dummy.status).toBe('plane');
    guard.tick(CHANGE + 1);
    expect(guard.dummy).toMatchObject({ status: 'guard', pos: { z: FRONT } });

    const jump = new Sim().mode('jump');
    jump.tick(dummyJumpGapTicks - 1);
    jump.plane('front'); // The tick of the first jump.
    expect(jump.dummy.status).toBe('plane');
    expect(jump.all('jumped')).toEqual([]);
    jump.untilEvent('jumped', 2);
    expect(jump.changes).toHaveLength(1);
    expect(jump.dummy.pos.z).toBe(FRONT);
  });

  it('mode jump: a dummy in the air waits for the floor', () => {
    const sim = new Sim().mode('jump');
    sim.untilEvent('jumped');
    sim.plane('back');
    expect(sim.changes).toEqual([]);
    const { time } = sim.untilEvent('landed');
    sim.until(() => sim.changes.length > 0, 'the change');
    expect(sim.changes).toEqual([[time + 1, 1, 0]]);
  });

  it('follow: the count goes up while the player is on another plane, and at followTicks the change starts', () => {
    expect(followTicks).toBe(45);
    const sim = new Sim().plane('follow');
    // `planeOf` gives the lower number at the exact middle, so a player that goes back is on the new plane at this event.
    tapPlane(sim, 'plane-back');
    const { time } = sim.untilEvent('plane_changed');
    expect(sim.state.training.dummyPlaneTicks).toBe(0);
    sim.tick(followTicks - 1);
    expect(sim.state.training.dummyPlaneTicks).toBe(followTicks - 1);
    expect(sim.changes).toEqual([]);
    sim.tick();
    expect(sim.state.training.dummyPlaneTicks).toBe(0);
    expect(sim.changes).toEqual([[time + followTicks, 1, 0]]);
    sim.tick(CHANGE + 100);
    expect(sim.dummy.pos.z).toBe(BACK);
    expect(sim.changes).toHaveLength(1);
    expect(sim.state.training.dummyPlaneTicks).toBe(0);
  });

  it('follow: a player that comes back in time starts the count again', () => {
    const sim = new Sim().plane('follow');
    tapPlane(sim, 'plane-front');
    sim.tick(CHANGE + 3);
    expect(sim.state.training.dummyPlaneTicks).toBeGreaterThan(0);
    tapPlane(sim, 'plane-back');
    sim.untilEvent('plane_changed', 2);
    sim.tick();
    expect(sim.state.training.dummyPlaneTicks).toBe(0);
    sim.tick(200);
    expect(sim.changes).toEqual([]);
  });

  it('follow: a player two planes away gets two changes, followTicks apart', () => {
    const sim = new Sim().plane('front');
    sim.reset();
    sim.f.pos.z = BACK;
    sim.plane('follow');
    sim.tick(200);
    const [, first, second] = sim.changes;
    expect(first?.slice(1)).toEqual([2, 1]);
    expect(second?.slice(1)).toEqual([1, 0]);
    expect(Number(second?.[0]) - Number(first?.[0])).toBe(followTicks);
    expect(sim.dummy.pos.z).toBe(BACK);
  });

  it('follow: a reset, a new setting and another plane setting put the count at 0', () => {
    const count = (sim: Sim): number => sim.state.training.dummyPlaneTicks;
    const away = (): Sim => {
      const sim = new Sim().plane('follow');
      sim.f.pos.z = BACK;
      sim.tick(10);
      expect(count(sim)).toBe(10);
      return sim;
    };
    const reset = away();
    reset.reset();
    expect(count(reset)).toBe(0);
    expect(count(away().plane('follow'))).toBe(1); // The tick of the command counts.
    const named = away().plane('middle');
    named.tick(10);
    expect(count(named)).toBe(0);
  });

  it('starts no change in a combo or in a hit stun, and starts on the first free tick', () => {
    const sim = new Sim().near();
    sim.hold(0, 0, 'lp');
    sim.untilEvent('hit');
    sim.plane('front');
    const statuses = new Set<string>();
    while (sim.dummy.status !== 'plane') {
      statuses.add(sim.dummy.status);
      expect(sim.changes).toEqual([]);
      sim.tick();
    }
    expect([...statuses]).toEqual(['hitstun', 'neutral']);
    const { time } = sim.untilEvent('combo_ended');
    expect(sim.changes).toEqual([[time + 1, 1, 2]]);
  });

  it('starts no change in a guard stun', () => {
    const sim = new Sim().near().mode('guard-all');
    sim.hold(0, 0, 'lp');
    sim.untilEvent('guarded');
    sim.plane('front');
    const free = (): GameEvent | undefined => sim.all('status_changed').find((e) => e.detail.fighter === DUMMY && e.detail.from === 'blockstun');
    sim.until(() => free() !== undefined, 'the end of the guard stun');
    expect(sim.changes).toEqual([]);
    sim.tick();
    expect(sim.changes).toEqual([[free()!.time + 1, 1, 2]]);
  });

  it('starts no change in a freeze or in a hit stop', () => {
    const sim = new Sim();
    sim.state.freeze = 5;
    sim.plane('front');
    sim.tick(4);
    expect(sim.changes).toEqual([]);
    expect(sim.dummy.input.presses).toEqual([]);
    sim.dummy.hitStop = 5;
    sim.tick(5);
    expect(sim.changes).toEqual([]);
    sim.tick();
    expect(sim.changes).toEqual([[10, 1, 2]]);
  });

  it('a hit ends the change of the dummy, and the dummy starts again after its stun', () => {
    const sim = new Sim().near();
    sim.hold(0, 0, 'lp'); // The hit comes on frame 5: tick 4.
    sim.tick(2);
    sim.plane('front');
    expect(sim.changes).toEqual([[3, 1, 2]]);
    sim.untilEvent('hit');
    expect(sim.dummy).toMatchObject({ status: 'hitstun', pos: { z: MIDDLE }, planeTo: -1 });
    expect(sim.untilEvent('plane_change_ended').detail).toEqual({ fighter: DUMMY, plane: 1, reason: 'hit' });
    sim.tick(100);
    expect(sim.changes).toHaveLength(2);
    expect(sim.dummy.pos.z).toBe(FRONT);
  });

  it('does nothing for an opponent that takes inputs', () => {
    const sim = new Sim(ctx, 'player').plane('front').height('crouch');
    sim.tick(50);
    expect(sim.dummy).toMatchObject({ status: 'neutral', pos: { z: MIDDLE }, input: { held: { x: 0, z: 0, buttons: 0 } } });
    sim.reset();
    expect(sim.dummy.pos.z).toBe(MIDDLE);
  });

  it('reads followTicks from the rules', () => {
    const own = testRules();
    own.training.followTicks = 7;
    const sim = new Sim(testContext({ rules: own })).plane('follow');
    sim.f.pos.z = BACK;
    sim.tick(6);
    expect(sim.changes).toEqual([]);
    sim.tick();
    expect(sim.changes).toEqual([[7, 1, 0]]);
  });
});

describe('the height of the dummy', () => {
  const lowKick = testMove({ id: 't-low', input: { motion: 'none', buttons: ['lk'] }, hits: [testHit({ level: 'low' })] });
  /** The test bundle with a low kick, and with this level on the shot and the beam. */
  function withLow(object: 'low' | 'mid' = 'mid'): Sim {
    const moves: ContentBundle['moves'] = [...testMoves(), lowKick].map((m) => ({
      ...m,
      projectile: m.projectile && { ...m.projectile, hit: { ...m.projectile.hit, level: object } },
      beam: m.beam && { ...m.beam, hit: { ...m.beam.hit, level: object } },
    }));
    return new Sim(testContext({ moves }));
  }
  const down = (sim: Sim): boolean => sim.dummy.input.held.z === 1;

  it('starts as stand, and the dummy does not hold Down', () => {
    const sim = withLow().near();
    expect(sim.state.training.dummyHeight).toBe('stand');
    sim.hold(0, 0, 'lk');
    for (let i = 0; i < 40; i++) {
      sim.tick();
      expect(down(sim)).toBe(false);
    }
    expect(sim.all('hit')).toHaveLength(1);
  });

  it.each(['stand', 'crouch', 'match'] as const)('set-dummy-height %s sets the height', (height) => {
    const sim = new Sim().height(height);
    expect(sim.state.training.dummyHeight).toBe(height);
    expect(sim.all('training_setting_changed').map((e) => e.detail)).toEqual([{ setting: 'dummy-height', value: height }]);
    expect(sim.all('command_rejected')).toEqual([]);
  });

  it('crouch: the dummy crouches on the same tick, after a hit too, and it stands again with stand', () => {
    const sim = new Sim().near().height('crouch');
    expect(sim.dummy.status).toBe('crouch');
    sim.hold(0, 0, 'lp');
    sim.untilEvent('hit');
    sim.untilEvent('combo_ended');
    expect(sim.dummy.status).toBe('crouch');
    sim.reset();
    expect(sim.dummy.status).toBe('crouch');
    sim.height('stand');
    expect(sim.dummy).toMatchObject({ status: 'neutral', input: { held: { x: 0, z: 0, buttons: 0 } } });
  });

  it('crouch: a guard mode guards with Down held, and the guard stays in the guard stun', () => {
    const sim = new Sim().near().mode('guard-all').height('crouch');
    const held = { x: 0, z: 1, buttons: 1 << BUTTON_ORDER.indexOf('guard') };
    expect(sim.dummy).toMatchObject({ status: 'guard', input: { held } });
    sim.hold(0, 0, 'lp');
    sim.untilEvent('guarded');
    sim.tick(8);
    expect(sim.dummy).toMatchObject({ status: 'blockstun', input: { held } });

    const first = new Sim().near().mode('guard-after-first').height('crouch');
    expect(first.dummy.status).toBe('crouch');
    first.jab();
    first.untilEvent('combo_ended');
    expect(first.dummy.status).toBe('guard');
  });

  it('crouch: the dummy changes its plane from the crouch, and crouches on the new plane', () => {
    const sim = new Sim().height('crouch').plane('back');
    expect(sim.dummy.status).toBe('plane');
    sim.tick(17);
    expect(sim.dummy).toMatchObject({ status: 'crouch', pos: { z: rules.planes.zTmm[0] } });
  });

  it('match: Down only while the player plays a move with a low hit', () => {
    const sim = withLow().height('match');
    const ticks = (button: Button): number => {
      sim.hold(0, 0, button);
      sim.hold(0, 0);
      let count = 0;
      sim.until(() => {
        expect(sim.dummy.status).toBe(down(sim) ? 'crouch' : 'neutral');
        if (down(sim)) count += 1;
        return sim.f.move === null;
      }, 'the end of the move');
      sim.tick();
      expect(down(sim)).toBe(false);
      return count;
    };
    expect(ticks('lp')).toBe(0);
    // The dummy reads the state before its tick, so Down comes one tick after the start of the move.
    expect(ticks('lk')).toBe(lowKick.startup + lowKick.active + lowKick.recovery - 1);
  });

  it('match: the dummy holds Down before the first active frame of a low hit, and a guard mode guards it with Down', () => {
    const sim = withLow().near().mode('guard-all').height('match');
    expect(sim.dummy).toMatchObject({ status: 'guard', input: { held: { z: 0 } } });
    sim.hold(0, 0, 'lk');
    sim.untilEvent('guarded');
    expect(down(sim)).toBe(true);
  });

  it.each([
    ['a projectile', 'projectiles', { id: 1, owner: PLAYER, moveId: 't-shot', pos: { x: 100, y: 10000, z: 5000 }, facing: 1, ticksLeft: 5 }],
    ['a beam', 'beams', { id: 1, owner: PLAYER, moveId: 't-beam', ticksLeft: 5, nextHitIn: 9 }],
  ] as const)('match: Down while %s of the player with a low hit is in the room', (_name, list, object) => {
    const add = (sim: Sim, owner: number): void => { sim.state = { ...sim.state, [list]: [{ ...object, owner }] }; };
    const held = (level: 'low' | 'mid', owner: number): boolean[] => {
      const sim = withLow(level).height('match');
      add(sim, owner);
      sim.tick();
      const during = down(sim);
      sim.until(() => sim.state[list].length === 0, 'the end of the object');
      sim.tick();
      return [during, down(sim)];
    };
    expect(held('low', PLAYER)).toEqual([true, false]);
    expect(held('mid', PLAYER)).toEqual([false, false]);
    expect(held('low', DUMMY)).toEqual([false, false]);
  });

  it.each(['crouch', 'match'] as const)('%s has no effect in the mode jump', (height) => {
    const run = (sim: Sim): unknown => {
      sim.hold(0, 0, 'lk');
      sim.tick(150);
      expect(sim.all('jumped').length).toBeGreaterThan(1);
      return [sim.dummy, sim.events.filter((e) => e.name !== 'training_setting_changed')];
    };
    const plain = withLow().mode('jump');
    plain.tick();
    expect(run(withLow().mode('jump').height(height))).toEqual(run(plain));
    // The height works again in the next mode.
    expect(withLow().height('crouch').mode('jump').mode('stand').dummy.status).toBe('crouch');
  });
});

describe('the reset after a combo', () => {
  it('gives the dummy full health after resetTicks, and the dummy stays where it is', () => {
    const sim = new Sim().near();
    const player = sim.f.pos.x;
    sim.jab();
    const { time } = sim.untilEvent('combo_ended');
    sim.until(() => sim.state.tick === time + resetTicks, 'the tick before the reset');
    expect(sim.dummy.health).toBe(970);
    const place = { ...sim.dummy.pos };
    expect(place).not.toEqual(startPoint(DUMMY, 'center', ctx));
    sim.tick();
    expect(sim.dummy).toMatchObject({ health: 1000, pos: place, vel: { x: 0, y: 0, z: 0 } });
    expect(sim.state.training.comboEndedTick).toBe(-1);
    expect(sim.f.pos.x).toBe(player);
    expect(sim.f.meter).toBe(30); // The normal mode does not fill it.
    sim.tick(200);
    expect(sim.all('training_reset')).toEqual([
      { time: time + resetTicks, name: 'training_reset', detail: { cause: 'combo_ended', dummyPlace: 'center' } },
    ]);
  });

  it('fills the meter of the player in the refill mode', () => {
    const sim = new Sim().near();
    sim.tick(1, { kind: 'set-meter-mode', mode: 'refill' });
    sim.f.meter = 100;
    sim.jab();
    const { time } = sim.untilEvent('training_reset');
    expect(sim.f.meter).toBe(FULL_METER);
    expect(sim.all('meter_changed').at(-1)).toEqual({
      time, name: 'meter_changed', detail: { fighter: PLAYER, from: 130, to: FULL_METER, cause: 'refill' },
    });
  });

  it('a new hit before it starts the count again', () => {
    const sim = new Sim().near();
    sim.jab();
    const first = sim.untilEvent('combo_ended').time;
    sim.until(() => sim.state.tick === first + resetTicks - 10, 'the second jab');
    sim.jab();
    const second = sim.untilEvent('combo_ended', 2).time;
    expect(second).toBeGreaterThan(first + resetTicks);
    expect(sim.untilEvent('training_reset').time).toBe(second + resetTicks);
    expect(sim.all('hit')).toHaveLength(2);
  });

  it('waits until a dummy that jumps is on the ground', () => {
    const sim = new Sim().near().mode('jump');
    sim.jab();
    const ended = sim.untilEvent('combo_ended').time;
    const reset = sim.untilEvent('training_reset').time;
    const landed = sim.all('landed').at(-1)!.time;
    expect(landed).toBeGreaterThan(ended + resetTicks);
    expect(reset).toBe(landed + 1);
    expect(sim.dummy.health).toBe(1000);
  });
});
