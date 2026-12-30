// Down on the stick is the crouch: the status, the low body and what starts from it. The tests play real inputs through `step`.
import { describe, expect, it } from 'vitest';
import type { Button, Move } from '../src/content/schema.ts';
import {
  BUTTON_ORDER, createGame, DUMMY, hurtBox, isLow, makeContext, PLAYER, pushBox, step,
  type Facing, type FighterState, type FighterStatus, type GameEvent, type GameState, type Sign, type StepContext,
} from '../src/core/index.ts';
import { loadContext } from './helpers/context.ts';
import { testBundle, testContext, testMove, testMoves } from './helpers/bundle.ts';
import { refuseFloats } from './helpers/state-check.ts';

const ctx = testContext();
const { movement, planes } = ctx.content.rules;
const real = loadContext();

const mask = (buttons: readonly Button[]): number => buttons.reduce((m, b) => m | (1 << BUTTON_ORDER.indexOf(b)), 0);

/** The player looks to `facing`, and the dummy stands `gap` in front of it. */
class Sim {
  state: GameState;
  readonly events: GameEvent[] = [];
  readonly ctx: StepContext;

  constructor(options: { context?: StepContext; gap?: number; facing?: Facing } = {}) {
    const { context = ctx, gap = 45000, facing = 1 } = options;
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

  /** Holds the stick and the buttons for `ticks` ticks. `x` is not relative to the facing. */
  hold(x: Sign, z: Sign, buttons: readonly Button[] = [], ticks = 1): this {
    for (let i = 0; i < ticks; i++) {
      const result = step(this.state, [{ kind: 'input', fighter: PLAYER, x, z, buttons: mask(buttons) }], this.ctx);
      this.state = result.state;
      this.events.push(...result.events);
      refuseFloats(this.state); // It refuses a float.
    }
    return this;
  }

  down(ticks = 1): this {
    return this.hold(0, 1, [], ticks);
  }

  /** The dummy holds Down from now on, or nothing. */
  dummyStick(z: Sign): this {
    this.dummy.input.held = { x: 0, z, buttons: 0 };
    return this;
  }

  find(name: GameEvent['name']): GameEvent[] {
    return this.events.filter((e) => e.name === name);
  }

  /** The statuses that the player got, in order. */
  get statuses(): unknown[] {
    return this.find('status_changed').filter((e) => e.detail.fighter === PLAYER).map((e) => e.detail.to);
  }
}

describe('the status', () => {
  it.each([1, -1] as const)('is crouch with the stick at Down, down-forward and down-back, facing %i', (facing) => {
    for (const x of [0, 1, -1] as const) {
      const sim = new Sim({ facing }).hold(x, 1);
      expect(sim.f.status).toBe('crouch');
      expect(sim.hold(x, 1, [], 20).statuses).toEqual(['crouch']);
      expect(sim.hold(0, 0).f.status).toBe('neutral');
    }
  });

  it('is guard with the guard button, and the two change on the tick of the button', () => {
    const sim = new Sim().hold(0, 1, ['guard'], 3);
    expect(sim.statuses).toEqual(['guard']);
    expect(sim.down(2).f.status).toBe('crouch');
    expect(sim.hold(0, 1, ['guard']).f.status).toBe('guard');
  });

  it('stops a walk and gives no speed. The stick x turns the fighter', () => {
    const sim = new Sim().hold(1, 0, [], 5);
    expect(sim.f.vel.x).toBe(movement.walkSpeedX);
    const { x, z } = sim.f.pos;
    for (const side of [1, -1, 0, 1] as const) {
      sim.hold(side, 1, [], 15);
      expect(sim.f).toMatchObject({ status: 'crouch', vel: { x: 0, y: 0, z: 0 }, pos: { x, z } });
      if (side !== 0) expect(sim.f.facing).toBe(side);
    }
    expect(sim.find('facing_changed').map((e) => e.detail.facing)).toEqual([-1, 1]);
  });

  it('does not come in the air. It comes after the landing', () => {
    const sim = new Sim().hold(0, 0, ['jump']);
    while (!sim.f.grounded) {
      expect(sim.f.status).toBe('air');
      sim.down();
    }
    expect(sim.down().statuses).toEqual(['air', 'neutral', 'crouch']);
  });

  it('does not come in a move. It comes after the end', () => {
    const sim = new Sim().hold(0, 0, ['lp']);
    while (sim.f.move) {
      expect(sim.f.status).toBe('move');
      sim.down();
    }
    expect(sim.down().statuses.filter((s, i, all) => s !== all[i - 1])).toEqual(['move', 'neutral', 'crouch']);
  });

  it.each<FighterStatus>(['hitstun', 'blockstun', 'knockdown', 'getup'])('does not come in the status %s', (status) => {
    const sim = new Sim();
    Object.assign(sim.f, { status, ticksLeft: 10 });
    for (let i = 0; i < 9; i++) expect(sim.down().f.status).toBe(status);
  });
});

describe('the low body', () => {
  const at = (status: FighterStatus): FighterState => Object.assign(new Sim().f, { status });

  it('is the body of the status crouch, and of no other status with the stick in the middle', () => {
    const statuses: Record<FighterStatus, boolean> = {
      neutral: false, dash: false, backdash: false, air: false, guard: false, move: false, hitstun: false, blockstun: false, launched: false,
      knockdown: false, getup: false, thrown: false, plane: false, jumpstart: false, crouch: true,
    };
    for (const [status, low] of Object.entries(statuses)) expect(isLow(at(status as FighterStatus)), status).toBe(low);
  });

  it('has the crouch box as its body box, with the z band of each body. The push box stays', () => {
    const [stands, crouches] = [at('neutral'), at('crouch')];
    const { stand, crouch } = ctx.fighterById.get('fox')!.boxes;
    const box = hurtBox(crouches, ctx);
    expect([box.x1 - box.x0, box.y0, box.y1, box.z1 - box.z0]).toEqual([crouch.w, 0, crouch.h, 2 * ctx.content.rules.planes.bodyBandTmm]);
    expect(hurtBox(stands, ctx).y1).toBe(stand.h);
    expect(pushBox(crouches, ctx)).toEqual(pushBox(stands, ctx));
    // The body type scales it.
    expect(hurtBox({ ...crouches, bodyType: 'large' }, ctx).y1).toBe((crouch.h * 1250) / 1000);
  });
});

describe('from a crouch, on the tick of the press', () => {
  const crouched = (facing: Facing = 1): Sim => new Sim({ facing }).down(20);

  it('a normal starts', () => {
    const sim = crouched().hold(0, 1, ['lp']);
    expect(sim.f).toMatchObject({ status: 'move', move: { moveId: 't-jab', frame: 1 } });
  });

  it('a jump starts, to the side of the stick', () => {
    for (const x of [1, 0, -1] as const) {
      const sim = crouched().hold(x, 1, ['jump']);
      expect(sim.f).toMatchObject({ status: 'air', grounded: false, vel: { x: x * movement.jumpSpeedX || 0 } });
    }
  });

  it('a dash starts from two taps, and a back dash with the guard button', () => {
    const dash = crouched().hold(1, 1).hold(0, 1).hold(1, 1);
    expect(dash.f).toMatchObject({ status: 'dash', vel: { x: movement.dashSpeed } });
    const back = crouched().hold(-1, 1, ['guard']).hold(0, 1, ['guard']).hold(-1, 1, ['guard']);
    expect(back.f).toMatchObject({ status: 'backdash', vel: { x: -movement.backdashSpeed } });
  });

  it('a plane change starts, and the crouch comes back after it', () => {
    const sim = crouched().hold(0, 1, ['plane-front']);
    expect(sim.f).toMatchObject({ status: 'plane', planeTo: planes.startPlane + 1 });
    const { startupTicks, travelTicks, recoveryTicks } = planes.change;
    sim.down(startupTicks + travelTicks + recoveryTicks);
    expect(sim.f).toMatchObject({ status: 'crouch', pos: { z: planes.zTmm[planes.startPlane + 1] } });
  });

  it.each([1, -1] as const)('a move starts to the new side, when the stick goes to the other side on that tick, facing %i', (facing) => {
    const other = facing === 1 ? -1 : 1;
    const sim = new Sim({ facing }).hold(facing, 1, [], 10).hold(other, 1, ['lp']);
    expect(sim.f).toMatchObject({ status: 'move', facing: other });
    expect(sim.events.slice(-3).map((e) => e.name)).toEqual(['facing_changed', 'status_changed', 'move_started']);
    // The guard button holds the facing.
    expect(new Sim({ facing }).hold(facing, 1, [], 10).hold(other, 1, ['guard', 'lp']).f).toMatchObject({ status: 'move', facing });
  });
});

describe('a motion with Down', () => {
  it.each([1, -1] as const)('a quarter circle crouches in its first two steps, and the special starts, facing %i', (facing) => {
    const sim = new Sim({ facing }).hold(0, 0, [], 3);
    const steps: [Sign, Sign, readonly Button[]][] = [[0, 1, []], [facing, 1, []], [facing, 0, []], [facing, 0, ['lp']]];
    const seen = steps.map(([x, z, buttons]) => sim.hold(x, z, buttons, buttons.length ? 1 : 3).f.status);
    expect(seen).toEqual(['crouch', 'crouch', 'neutral', 'move']);
    expect(sim.f.move?.moveId).toBe('t-shot');
  });

  it('a special with its last step at Down starts from the crouch', () => {
    const rise = testMove({ id: 'c-rise', group: 'special', strength: 'special', chainStep: null, cancels: [], input: { motion: 'rise', buttons: ['lp'] } });
    const context = makeContext(testBundle({ moves: [...testMoves(), rise] }));
    // The first step is long, so forward and down-forward are not the two taps of a dash.
    const sim = new Sim({ context }).hold(1, 0, [], movement.dashTapTicks).hold(0, 1, [], 2).hold(1, 1, [], 2);
    expect(sim.f.status).toBe('crouch');
    expect(sim.hold(1, 1, ['lp']).f.move?.moveId).toBe('c-rise');
  });

  it('a hold of down-back with the guard button charges the special', () => {
    const charge = testMove({ id: 'c-run', group: 'special', strength: 'special', chainStep: null, cancels: [], input: { motion: 'charge', buttons: ['lp'] } });
    const context = makeContext(testBundle({ moves: [...testMoves(), charge] }));
    const { chargeTicks } = context.content.rules.input;
    const play = (ticks: number): string | undefined => new Sim({ context })
      .hold(-1, 1, ['guard'], ticks - 10).hold(-1, 0, ['guard'], 10).hold(1, 0, ['guard']).hold(1, 0, ['guard', 'lp']).f.move?.moveId;
    expect(play(chargeTicks)).toBe('c-run');
    expect(play(chargeTicks - 1)).not.toBe('c-run');
  });
});

describe('a hit on a crouching fighter', () => {
  /** The first hit of a move on the dummy at `gap`, or undefined. The dummy crouches or stands before it. */
  function firstHit(context: StepContext, buttons: readonly Button[], gap: number, z: Sign): GameEvent | undefined {
    const sim = new Sim({ context, gap }).dummyStick(z).hold(0, 0, [], 2);
    expect(sim.dummy.status).toBe(z === 1 ? 'crouch' : 'neutral');
    sim.hold(0, 0, buttons).hold(0, 0, [], 40);
    return sim.find('hit')[0];
  }

  it('gives the hit stun, the damage and the status of a standing fighter', () => {
    const [stands, crouches] = [0, 1].map((z) => firstHit(ctx, ['lp'], 6000, z as Sign));
    expect(stands?.detail.hitStun).toBeGreaterThan(0);
    expect(crouches).toEqual(stands);
    const sim = new Sim({ gap: 6000 }).dummyStick(1).hold(0, 0, [], 2).hold(0, 0, ['lp']);
    while (sim.find('hit').length === 0) sim.hold(0, 0);
    expect(sim.dummy.status).toBe('hitstun');
  });

  const normals = real.movesByStyle.get(real.fighterById.get('fox')!.styleId)!.filter((m) => m.group === 'normal' && m.stance === 'ground');

  it('comes from each ground normal of the fox at each place where it hits a standing dummy. A high normal passes over it', () => {
    expect(normals.length).toBeGreaterThanOrEqual(6);
    const isHigh = (m: Move): boolean => m.hits.every((h) => h.level === 'high');
    expect(normals.filter(isHigh).length).toBeGreaterThan(0);
    expect(normals.filter((m) => !isHigh(m)).length).toBeGreaterThan(0);
    for (const m of normals) {
      const { id, input: { buttons } } = m;
      const places = Array.from({ length: 14 }, (_, i) => 4500 + 1000 * i);
      const hits = (z: Sign): number[] => places.filter((gap) => firstHit(real, buttons, gap, z)?.detail.moveId === id);
      const standing = hits(0);
      expect(standing.length, id).toBeGreaterThan(0);
      expect(hits(1), id).toEqual(isHigh(m) ? [] : standing);
    }
  });

  it('comes from each hit box of a ground move of the content: the box reaches under each crouch box', () => {
    const { bodyScalePermille, crouch } = real.content.rules;
    for (const m of real.content.moves.filter((move) => move.stance === 'ground')) {
      for (const { box, reachDown = 0 } of m.hits) {
        // The largest attacker has the highest low edge.
        const users = real.content.fighters.filter((f) => real.content.styles.find((s) => s.id === f.styleId)?.moves.includes(m.id));
        for (const { bodyType } of users) expect(((box.y - reachDown) * bodyScalePermille[bodyType]) / 1000, m.id).toBeLessThan(crouch.minHeightTmm);
      }
    }
  });
});
