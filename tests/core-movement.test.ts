import { describe, expect, it } from 'vitest';
import type { Button } from '../src/content/schema.ts';
import {
  BUTTON_ORDER, createGame, DUMMY, inputCommand, inputTick, movementTick, overlap, PLAYER, pushBox, pushTick, startJump,
  type Facing, type FighterState, type FighterStatus, type GameEvent, type GameState, type Sign,
} from '../src/core/index.ts';
import { testContext } from './helpers/bundle.ts';

const ctx = testContext();
const rules = ctx.content.rules.movement;
const { lengthTmm, depthTmm } = ctx.content.rules.room;
const HALF_W = 2250; // Half of the push box width of the test fighters.
const DEPTH = 2500;

interface Sim {
  state: GameState;
  f: FighterState;
  dummy: FighterState;
  events: GameEvent[];
}

function setup(facing: Facing = 1): Sim {
  const state = createGame({ seed: 1 }, ctx);
  const f = state.fighters[PLAYER];
  const dummy = state.fighters[DUMMY];
  if (!f || !dummy) throw new Error('no fighters');
  f.facing = facing;
  return { state, f, dummy, events: [] };
}

function hold(sim: Sim, x: Sign, z: Sign = 0, ...buttons: Button[]): void {
  const mask = buttons.reduce((m, b) => m | (1 << BUTTON_ORDER.indexOf(b)), 0);
  inputCommand(sim.state, sim.f, { kind: 'input', fighter: PLAYER, x, z, buttons: mask }, ctx, sim.events);
}

/** Ticks of the input and the movement modules only, in the order of `step`. */
function tick(sim: Sim, count = 1): void {
  for (let i = 0; i < count; i++) {
    for (const f of sim.state.fighters) inputTick(sim.state, f, ctx, sim.events);
    for (const f of sim.state.fighters) movementTick(sim.state, f, ctx, sim.events);
    pushTick(sim.state, ctx, sim.events);
    sim.state.tick += 1;
  }
}

function details(sim: Sim, name: GameEvent['name']): GameEvent['detail'][] {
  return sim.events.filter((e) => e.name === name).map((e) => e.detail);
}

/** Two taps of x with `gap` ticks between them. The caller ticks the second tap. */
function doubleTap(sim: Sim, x: Sign, gap: number, ...buttons: Button[]): void {
  hold(sim, x, 0, ...buttons);
  tick(sim);
  hold(sim, 0, 0, ...buttons);
  tick(sim, gap - 1);
  hold(sim, x, 0, ...buttons);
}

describe('walk and facing', () => {
  it.each([
    ['crouch', 0, 1, []], ['neutral', 0, -1, []], ['guard', 0, 1, ['guard']], ['guard', 0, -1, ['guard']],
    ['crouch', 1, 1, []],['neutral', -1, -1, []], ['guard', 1, 1, ['guard']], ['guard', -1, -1, ['guard']],
  ] as [FighterStatus, Sign, Sign, Button[]][])('%s: the stick at x %i and z %i keeps the depth', (status, x, z, buttons) => {
    const sim = setup();
    const start = { ...sim.f.pos };
    hold(sim, x, z, 'guard'); // The guard button is down at the push of the stick, so Up gives no jump.
    hold(sim, x, z, ...buttons);
    const speed = status === 'guard' ? 240 : status === 'crouch' ? 0 : 400;
    for (let i = 1; i <= 20; i++) {
      tick(sim);
      expect(sim.f).toMatchObject({ status, pos: { x: start.x + x * i * speed, z: start.z }, vel: { z: 0 } });
    }
  });

  it('walks in x at the speed of the rules, and stops', () => {
    const sim = setup();
    const start = { ...sim.f.pos };
    hold(sim, 1, -1, 'guard'); // The guard button is down at the push of the stick, so Up gives no jump.
    hold(sim, 1, -1);
    tick(sim, 10);
    expect(sim.f.pos).toEqual({ x: start.x + 4000, y: 0, z: start.z });
    const at = { ...sim.f.pos };
    hold(sim, 0, 0);
    tick(sim, 5);
    expect(sim.f.pos).toEqual(at);
    expect(sim.f.vel).toEqual({ x: 0, y: 0, z: 0 });
    expect(details(sim, 'facing_changed')).toEqual([]);
  });

  it('walk left turns the fighter one time', () => {
    const sim = setup();
    const x = sim.f.pos.x;
    hold(sim, -1);
    tick(sim, 3);
    expect(sim.f.facing).toBe(-1);
    expect(sim.f.pos.x).toBe(x - 1200);
    expect(details(sim, 'facing_changed')).toEqual([{ fighter: PLAYER, facing: -1 }]);
  });

  it('walk left with guard keeps the facing and moves at 60% speed', () => {
    const sim = setup();
    const start = { ...sim.f.pos };
    hold(sim, -1, 1, 'guard');
    tick(sim, 10);
    expect(sim.f.facing).toBe(1);
    expect(sim.f.status).toBe('guard');
    expect(sim.f.pos).toEqual({ x: start.x - 2400, y: 0, z: start.z });
    expect(details(sim, 'facing_changed')).toEqual([]);
    hold(sim, -1, 0);
    tick(sim);
    expect(sim.f.status).toBe('neutral');
    expect(sim.f.facing).toBe(-1);
    expect(details(sim, 'status_changed')).toEqual([
      { fighter: PLAYER, from: 'neutral', to: 'guard' },
      { fighter: PLAYER, from: 'guard', to: 'neutral' },
    ]);
  });
});

describe.each([1, -1] as const)('dash with facing %i', (facing) => {
  const back: Sign = facing === 1 ? -1 : 1;

  it('two taps forward start a dash that ends after dashTicks', () => {
    const sim = setup(facing);
    sim.dummy.pos.z = DEPTH; // Out of the way.
    doubleTap(sim, facing, rules.dashTapTicks);
    const x = sim.f.pos.x;
    tick(sim);
    expect(sim.f.status).toBe('dash');
    expect(details(sim, 'dash_started')).toEqual([{ fighter: PLAYER, back: false }]);
    hold(sim, 0);
    tick(sim, rules.dashTicks - 2);
    expect(sim.f.status).toBe('dash');
    tick(sim);
    expect(sim.f.status).toBe('neutral');
    tick(sim, 3);
    expect(sim.f.pos.x).toBe(x + facing * rules.dashSpeed * rules.dashTicks);
  });

  it('two taps back with guard start a back dash that ends after backdashTicks', () => {
    const sim = setup(facing);
    doubleTap(sim, back, 5, 'guard');
    const x = sim.f.pos.x;
    tick(sim);
    expect(sim.f.status).toBe('backdash');
    expect(details(sim, 'dash_started')).toEqual([{ fighter: PLAYER, back: true }]);
    hold(sim, 0);
    tick(sim, rules.backdashTicks - 2);
    expect(sim.f.status).toBe('backdash');
    tick(sim);
    expect(sim.f.status).toBe('neutral');
    tick(sim, 3);
    expect(sim.f.pos.x).toBe(x + back * rules.backdashSpeed * rules.backdashTicks);
    expect(sim.f.facing).toBe(facing);
  });

  it('taps that are too slow, or forward taps with guard, start no dash', () => {
    const slow = setup(facing);
    doubleTap(slow, facing, rules.dashTapTicks + 1);
    tick(slow);
    expect(slow.f.status).toBe('neutral');
    const guarded = setup(facing);
    doubleTap(guarded, facing, 5, 'guard');
    tick(guarded);
    expect(guarded.f.status).toBe('guard');
  });

  it('a button press after a turn is not a tap', () => {
    const sim = setup(facing);
    hold(sim, facing);
    tick(sim);
    hold(sim, back);
    tick(sim);
    hold(sim, back, 0, 'lp');
    tick(sim);
    expect(details(sim, 'dash_started')).toEqual([]);
  });
});

describe('jump', () => {
  it('has its apex near 1.3 m and lands after about 44 ticks', () => {
    const sim = setup();
    sim.dummy.pos.z = DEPTH; // Out of the way.
    const start = { ...sim.f.pos };
    sim.f.chainUsed = ['t-jab'];
    hold(sim, 1, 1, 'jump');
    let apex = 0;
    let ticks = 0;
    do {
      tick(sim);
      ticks += 1;
      apex = Math.max(apex, sim.f.pos.y);
      if (ticks === 1) {
        expect(sim.f).toMatchObject({ status: 'air', grounded: false, chainUsed: [] });
        hold(sim, 0, 0, 'jump'); // The stick and the held button do nothing in the air.
      }
    } while (!sim.f.grounded && ticks < 100);
    expect(apex).toBeGreaterThanOrEqual(12800);
    expect(apex).toBeLessThanOrEqual(13200);
    expect(ticks).toBeGreaterThanOrEqual(43);
    expect(ticks).toBeLessThanOrEqual(45);
    expect(sim.f.pos).toEqual({ x: start.x + rules.jumpSpeedX * ticks, y: 0, z: start.z });
    expect(sim.f).toMatchObject({ status: 'neutral', vel: { x: 0, y: 0, z: 0 } });
    expect(details(sim, 'jumped')).toEqual([{ fighter: PLAYER, vx: rules.jumpSpeedX, kind: 'ground' }]);
    expect(details(sim, 'landed')).toEqual([{ fighter: PLAYER }]);
    tick(sim, 10);
    expect(sim.f.grounded).toBe(true); // One press is one jump.
  });

  it('a jump press in a dash starts a jump, and in a back dash it does not', () => {
    const dash = setup();
    doubleTap(dash, 1, 5);
    tick(dash, 3);
    hold(dash, 1, 0, 'jump');
    tick(dash);
    expect(dash.f.status).toBe('air');
    const backdash = setup();
    doubleTap(backdash, -1, 5, 'guard');
    tick(backdash, 3);
    hold(backdash, -1, 0, 'guard', 'jump');
    tick(backdash);
    expect(backdash.f.status).toBe('backdash');
  });

  it('a jump back from the guard keeps the facing', () => {
    const sim = setup();
    hold(sim, -1, 0, 'guard', 'jump');
    tick(sim);
    expect(sim.f).toMatchObject({ status: 'air', facing: 1, vel: { x: -rules.jumpSpeedX } });
  });
});

describe('statuses that read no input', () => {
  it('a fighter in a move keeps its speed on the ground, and notes the frame of its landing', () => {
    const sim = setup();
    const x = sim.f.pos.x;
    sim.f.status = 'move';
    sim.f.move = { moveId: 't-air', frame: 9, result: 'whiff', hitLog: [], landedAtFrame: 0, armorLeft: 0, buttons: [], openGroups: [] };
    sim.f.vel.x = 123;
    hold(sim, -1);
    tick(sim, 2);
    expect(sim.f).toMatchObject({ facing: 1, vel: { x: 123 }, pos: { x: x + 246 }, move: { landedAtFrame: 0 } });
    sim.f.grounded = false;
    sim.f.pos.y = 10;
    sim.f.vel.y = -500;
    tick(sim);
    expect(sim.f).toMatchObject({ grounded: true, status: 'move', pos: { y: 0 }, move: { landedAtFrame: 9 } });
  });

  it('a launched fighter falls faster with its gravity scale and keeps its status when it lands', () => {
    const airTicks = (gravityPermille: number): number => {
      const sim = setup();
      sim.f.status = 'launched';
      sim.f.grounded = false;
      sim.f.vel = { x: 80, y: 1300, z: 50 };
      sim.f.combo.gravityPermille = gravityPermille;
      const z = sim.f.pos.z;
      let ticks = 0;
      while (!sim.f.grounded && ticks < 200) {
        tick(sim);
        ticks += 1;
      }
      expect(sim.f).toMatchObject({ status: 'launched', grounded: true, pos: { y: 0, z } });
      expect(details(sim, 'landed')).toHaveLength(1);
      return ticks;
    };
    expect(airTicks(1400)).toBeLessThan(airTicks(1000));
  });

  it.each<FighterStatus>(['hitstun', 'blockstun', 'knockdown', 'getup'])('%s: friction stops the slide', (status) => {
    for (const side of [1, -1]) {
      const sim = setup();
      const start = { ...sim.f.pos };
      sim.f.status = status;
      sim.f.vel = { x: side * 150, y: 0, z: 40 };
      for (const speed of [side * 90, side * 30, 0, 0]) {
        tick(sim);
        expect(sim.f.vel).toEqual({ x: speed, y: 0, z: 0 });
      }
      expect(sim.f.pos).toEqual({ x: start.x + side * 270, y: 0, z: start.z });
    }
  });

  it('a thrown fighter does not move, not even out of a wall or a fighter', () => {
    const sim = setup();
    sim.f.status = 'thrown';
    sim.f.grounded = false;
    sim.f.pos = { x: 100, y: 3000, z: 100 };
    sim.f.vel = { x: 50, y: 50, z: 50 };
    tick(sim, 3);
    expect(sim.f.pos).toEqual({ x: 100, y: 3000, z: 100 });
    const at = { ...sim.dummy.pos };
    sim.f.grounded = true;
    sim.f.pos = { ...at };
    tick(sim);
    expect(sim.f.pos).toEqual(at);
    expect(sim.dummy.pos).toEqual(at);
  });
});

describe('push and walls', () => {
  const apart = (sim: Sim): boolean => !overlap(pushBox(sim.f, ctx), pushBox(sim.dummy, ctx));

  it('two fighters that walk into each other do not overlap', () => {
    const sim = setup();
    sim.dummy.input.held = { x: -1, z: 0, buttons: 0 };
    hold(sim, 1);
    for (let i = 0; i < 60; i++) {
      tick(sim);
      expect(apart(sim)).toBe(true);
    }
    expect(sim.dummy.pos.x - sim.f.pos.x).toBe(2 * HALF_W);
    // Equal speeds: they meet in the middle.
    expect(sim.f.pos.x + sim.dummy.pos.x).toBe(lengthTmm);
  });

  it.each([
    [101, 0], [101, 400], [100, 20], [4500, 0],
  ])('an overlap of %i is split, with %i of space at the wall', (distance, space) => {
    for (const wall of ['left', 'right']) {
      const sim = setup();
      const near = HALF_W + space;
      const far = near + 2 * HALF_W - distance;
      sim.f.pos.x = wall === 'left' ? near : lengthTmm - near;
      sim.dummy.pos.x = wall === 'left' ? far : lengthTmm - far;
      // With the same x, the fighter with the lower index goes to its back side: here, the wall.
      sim.f.facing = wall === 'left' ? 1 : -1;
      pushTick(sim.state, ctx, []);
      expect(Math.abs(sim.f.pos.x - sim.dummy.pos.x)).toBe(2 * HALF_W);
      for (const f of [sim.f, sim.dummy]) {
        expect(pushBox(f, ctx).x0).toBeGreaterThanOrEqual(0);
        expect(pushBox(f, ctx).x1).toBeLessThanOrEqual(lengthTmm);
      }
      const moved = Math.abs(sim.f.pos.x - (wall === 'left' ? near : lengthTmm - near));
      expect(Math.abs(moved - Math.min(space, distance / 2))).toBeLessThan(1);
    }
  });

  it('fighters at the same place go apart, and a different depth or a jump gives no push', () => {
    const same = setup();
    same.f.pos = { ...same.dummy.pos };
    pushTick(same.state, ctx, []);
    expect(same.dummy.pos.x - same.f.pos.x).toBe(2 * HALF_W);

    const deep = setup();
    deep.f.pos = { ...deep.dummy.pos, z: deep.dummy.pos.z - 2 * DEPTH };
    const air = setup();
    air.f.pos = { ...air.dummy.pos };
    startJump(air.state, air.f, 0, ctx, []);
    for (const sim of [deep, air]) {
      const at = structuredClone([sim.f.pos, sim.dummy.pos]);
      pushTick(sim.state, ctx, []);
      expect([sim.f.pos, sim.dummy.pos]).toEqual(at);
    }
  });

  it('a fighter that walks into a wall stops', () => {
    const sim = setup();
    const { z } = sim.f.pos;
    hold(sim, -1, -1);
    tick(sim, 200);
    expect(sim.f.pos).toEqual({ x: HALF_W, y: 0, z });
    sim.dummy.pos.z = DEPTH; // Out of the way.
    hold(sim, 1, 0);
    tick(sim, 400);
    expect(sim.f.pos).toEqual({ x: lengthTmm - HALF_W, y: 0, z });
  });

  it('the two edges of the depth stop a fighter that something else puts there', () => {
    const sim = setup();
    for (const [z, end] of [[0, DEPTH], [-900, DEPTH], [DEPTH, DEPTH], [depthTmm, depthTmm - DEPTH], [depthTmm - DEPTH + 1, depthTmm - DEPTH]] as const) {
      sim.f.pos.z = z;
      pushTick(sim.state, ctx, []);
      expect(sim.f.pos.z).toBe(end);
    }
  });
});
