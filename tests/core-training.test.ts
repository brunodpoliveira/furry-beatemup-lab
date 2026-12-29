import { describe, expect, it } from 'vitest';
import type { Button } from '../src/content/schema.ts';
import {
  BUTTON_ORDER, createGame, DUMMY, hashState, PLAYER, startPoint, step,
  type Command, type DummyMode, type DummyPlace, type FighterState, type GameEvent, type GameState, type Sign,
} from '../src/core/index.ts';
import { testContext } from './helpers/bundle.ts';

const ctx = testContext();
const { rules } = ctx.content;
const { resetTicks, dummyJumpGapTicks } = rules.training;
const FULL_METER = rules.meter.bars * rules.meter.barPoints;

/** Plays commands through `step`, from a new game. */
class Sim {
  state: GameState = createGame({ seed: 1 }, ctx);
  readonly events: GameEvent[] = [];

  get f(): FighterState {
    return this.state.fighters[PLAYER]!;
  }

  get dummy(): FighterState {
    return this.state.fighters[DUMMY]!;
  }

  tick(count = 1, ...commands: Command[]): void {
    for (let i = 0; i < count; i++) {
      const result = step(this.state, i === 0 ? commands : [], ctx);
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
    Object.assign(sim.dummy, { facing: 1, status: 'thrown', ticksLeft: 9, heldBy: PLAYER, knockdownOnLanding: true, health: 0, planeTo: 2, shoveTicks: 5 });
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
