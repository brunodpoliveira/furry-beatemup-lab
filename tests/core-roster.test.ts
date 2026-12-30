// The body plans in the core: the movement values of each fighter, the fighter selection, and hits on each body (task 0401).
// These tests use the real content: the bodies and the speeds are the subject.
import { describe, expect, it } from 'vitest';
import type { Button, Movement } from '../src/content/schema.ts';
import { movementOf } from '../src/core/context.ts';
import { hitBox } from '../src/core/geometry.ts';
import {
  BUTTON_ORDER, createGame, DUMMY, hurtBox, makeContext, PLAYER, pushBox, step,
  type Command, type FighterState, type GameEvent, type GameState, type Sign, type StepContext,
} from '../src/core/index.ts';
import { loadContext } from './helpers/context.ts';

const ctx = loadContext();
const { rules } = ctx.content;
const IDS = ctx.content.fighters.map((f) => f.id);
const NEW_IDS = ['quad', 'slime', 'tentacle'];

const mask = (buttons: readonly Button[]): number => buttons.reduce((m, b) => m | (1 << BUTTON_ORDER.indexOf(b)), 0);

class Room {
  state: GameState;
  readonly events: GameEvent[] = [];

  private readonly context: StepContext;

  constructor(playerFighter: string, dummyFighter: string, context = ctx) {
    this.context = context;
    this.state = createGame({ seed: 1, playerFighter, dummyFighter }, context);
  }

  get player(): FighterState {
    return this.at(PLAYER);
  }

  get dummy(): FighterState {
    return this.at(DUMMY);
  }

  private at(index: number): FighterState {
    const f = this.state.fighters[index];
    if (!f) throw new Error('no fighter');
    return f;
  }

  tick(commands: readonly Command[] = []): void {
    const result = step(this.state, commands, this.context);
    this.state = result.state;
    this.events.push(...result.events);
  }

  hold(x: Sign, z: Sign, buttons: readonly Button[] = [], ticks = 1): void {
    this.tick([{ kind: 'input', fighter: PLAYER, x, z, buttons: mask(buttons) }]);
    for (let i = 1; i < ticks; i++) this.tick();
  }

  until(done: () => boolean, cap = 400): void {
    for (let i = 0; !done(); i++) {
      if (i >= cap) throw new Error('the room never got there');
      this.tick();
    }
  }

  named(name: GameEvent['name']): GameEvent[] {
    return this.events.filter((e) => e.name === name);
  }

  /** The player stands this far from the center of the dummy. */
  gap(distance: number, aside = 0): this {
    this.player.pos.x = this.dummy.pos.x - distance;
    this.player.pos.z = this.dummy.pos.z + aside;
    return this;
  }
}

/** A room where the fox does one jab on this dummy. */
function jab(dummy: string, distance: number, aside = 0): Room {
  const room = new Room('fox', dummy).gap(distance, aside);
  room.hold(0, 0, ['lp']);
  room.hold(0, 0, [], 20);
  return room;
}

describe('the movement values of each fighter', () => {
  it('are the values of the rules, with the own values of the fighter on top', () => {
    for (const { id, movement } of ctx.content.fighters) {
      expect(movementOf({ fighterId: id }, ctx), id).toEqual({ ...rules.movement, ...movement });
    }
    expect(movementOf({ fighterId: 'fox' }, ctx)).toBe(rules.movement);
    expect(() => movementOf({ fighterId: 'nobody' }, ctx)).toThrow(/unknown fighter "nobody"/);
  });

  it('make the slime slower than the fox and the quad faster', () => {
    const of = (id: string): Movement => movementOf({ fighterId: id }, ctx);
    for (const key of ['walkSpeedX','dashSpeed', 'backdashSpeed', 'jumpSpeedX'] as const) {
      expect(of('slime')[key], key).toBeLessThan(of('fox')[key]);
      expect(of('quad')[key], key).toBeGreaterThan(of('fox')[key]);
    }
  });

  it.each(IDS)('set the walk of %s', (id) => {
    const { walkSpeedX } = movementOf({ fighterId: id }, ctx);
    const room = new Room(id, 'dummy');
    const from = room.player.pos;
    room.hold(-1, 0, [], 10);
    expect(room.player.pos.x - from.x).toBe(-10 * walkSpeedX);
    room.hold(0, 0);
    // The stick does not move a fighter in depth.
    const { pos } = room.player;
    room.hold(0, 1, [], 10);
    expect(room.player.pos).toEqual(pos);
  });

  it.each(IDS)('set the speed and the time of the dash and the back dash of %s', (id) => {
    const m = movementOf({ fighterId: id }, ctx);
    // A run has no time of its own. It ends on the tick of the release, which is the tick after the start here.
    const dashTicks = m.run ? 2 : m.dashTicks;
    for (const [dir, status, speed, ticks] of [[1, 'dash', m.dashSpeed, dashTicks],[-1, 'backdash', m.backdashSpeed, m.backdashTicks]] as const) {
      const room = new Room(id, 'dummy').gap(50000);
      // Guard locks the facing, so the tap back does not turn the fighter.
      const buttons: Button[] = dir < 0 ? ['guard'] : [];
      room.hold(0, 0, buttons);
      room.hold(dir, 0, buttons, 2);
      room.hold(0, 0, buttons, 2);
      room.hold(dir, 0, buttons);
      expect(room.player.status).toBe(status);
      expect(room.player.vel.x).toBe(dir * speed);
      const start = room.named('dash_started')[0]?.time ?? 0;
      room.hold(0, 0);
      room.until(() => room.player.status !== status);
      const end = room.named('status_changed').find((e) => e.detail.from === status)?.time ?? 0;
      // The tick that starts the dash is its first tick.
      expect(end - start + 1, status).toBe(ticks);
    }
  });

  it.each(IDS)('set the jump of %s', (id) => {
    const m = movementOf({ fighterId: id }, ctx);
    const room = new Room(id, 'dummy').gap(50000);
    room.hold(1, 0, ['jump']);
    room.until(() => !room.player.grounded);
    expect(room.player.vel.x).toBe(m.jumpSpeedX);
    let top = 0;
    room.until(() => {
      top = Math.max(top, room.player.pos.y);
      return room.player.grounded;
    });
    // The height of a throw with this speed: v * v / 2g, less at most one tick of the speed.
    const height = (m.jumpSpeedY * m.jumpSpeedY) / (2 * m.gravity);
    expect(Math.abs(top - height)).toBeLessThan(m.jumpSpeedY);
  });
});

describe('the fighter selection', () => {
  const select = (fighter: number, fighterId: string): Command => ({ kind: 'select-fighter', fighter, fighterId });

  it('gives the place the fighter, its style and its body, and starts the room again', () => {
    const room = jab('dummy', 6000);
    expect(room.dummy.health).toBeLessThan(1000);
    room.tick([select(PLAYER, 'quad')]);
    expect(room.player).toMatchObject({ fighterId: 'quad', styleId: 'feral', status: 'neutral', move: null, meter: 0 });
    expect(room.dummy).toMatchObject({ fighterId: 'dummy', health: 1000, status: 'neutral' });
    expect(room.dummy.pos.x - room.player.pos.x).toBe(rules.training.startGapTmm);
    const { x0, x1 } = hurtBox(room.player, ctx);
    expect(x1 - x0).toBe(12000);
    expect(room.named('fighter_changed').map((e) => e.detail)).toEqual([{ fighter: PLAYER, from: 'fox', to: 'quad' }]);
    expect(room.named('training_reset')).toHaveLength(1);
  });

  it('changes only the dummy when the command names the dummy, and keeps the settings', () => {
    const room = new Room('fox', 'dummy');
    room.tick([{ kind: 'training-reset', dummyPlace: 'wall' }, { kind: 'set-dummy-mode', mode: 'guard-all' }, { kind: 'set-meter-mode', mode: 'refill' }]);
    room.tick([select(DUMMY, 'slime')]);
    expect([room.player.fighterId, room.dummy.fighterId]).toEqual(['fox', 'slime']);
    expect(room.state.training).toMatchObject({ dummyMode: 'guard-all', meterMode: 'refill', dummyPlace: 'wall' });
    expect(room.player.meter).toBe(rules.meter.bars * rules.meter.barPoints);
    room.tick();
    expect(room.dummy.status).toBe('guard');
  });

  it('refuses a wrong id and a wrong place, and changes nothing', () => {
    const room = new Room('fox', 'dummy');
    room.tick([select(PLAYER, 'nobody'), select(7, 'quad')]);
    expect(room.named('command_rejected').map((e) => e.detail.reason)).toEqual(['unknown_fighter_id', 'no_such_fighter']);
    expect(room.state.fighters.map((f) => f.fighterId)).toEqual(['fox', 'dummy']);
    expect(room.named('training_reset')).toEqual([]);
  });

  it('gives the same room as a start with these fighters', () => {
    const room = new Room('fox', 'dummy');
    room.tick([select(PLAYER, 'slime'), select(DUMMY, 'tentacle')]);
    const fresh = new Room('slime', 'tentacle');
    fresh.tick();
    expect(room.state.fighters).toEqual(fresh.state.fighters);
  });

  it('gives a player with no moves no move for a button', () => {
    // Each real fighter gets moves. So the style of the test fighter has an empty move list here.
    const styleId = ctx.fighterById.get('slime')?.styleId;
    const styles = ctx.content.styles.map((s) => (s.id === styleId ? { ...s, moves: [] } : s));
    const room = new Room('slime', 'dummy', makeContext({ ...ctx.content, styles })).gap(7000);
    for (const b of ['lp', 'mp', 'hp', 'lk', 'mk', 'hk'] as const) {
      room.hold(0, 0, [b], 2);
      room.hold(0, 0, [], 10);
    }
    expect(room.named('move_started')).toEqual([]);
    expect(room.player.status).toBe('neutral');
  });
});

describe('a hit on each body', () => {
  const jabBox = ctx.moveById.get('jab')?.hits[0]?.box;
  const reach = (jabBox?.x ?? 0) + (jabBox?.w ?? 0);
  const standOf = (id: string) => {
    const def = ctx.fighterById.get(id);
    if (!def) throw new Error('no fighter');
    return def.boxes.stand;
  };

  it.each(IDS)('uses the own width of %s, and the z band of each body', (id) => {
    // The body type scales the width.
    const scale = rules.bodyScalePermille[ctx.fighterById.get(id)?.bodyType ?? 'normal'] / 1000;
    const edge = reach + (standOf(id).w * scale) / 2;
    expect(jab(id, edge - 1).named('hit')).toHaveLength(1);
    expect(jab(id, edge).named('hit')).toEqual([]);
    // No body type and no body plan changes the band.
    const near = edge - 1000;
    expect(jab(id, near, 4999).named('hit')).toHaveLength(1);
    expect(jab(id, near, 5000).named('hit')).toEqual([]);
    const { dummy } = new Room('fox', id);
    for (const { z0, z1 } of [hurtBox(dummy, ctx), pushBox(dummy, ctx)]) expect(z1 - z0).toBe(5000);
  });

  it.each(NEW_IDS)('puts %s in hit stun, or in block stun when it guards', (id) => {
    const room = jab(id, 7000);
    expect(room.named('hit')[0]?.detail).toMatchObject({ attacker: PLAYER, target: DUMMY, moveId: 'jab' });
    expect(room.named('status_changed').some((e) => e.detail.fighter === DUMMY && e.detail.to === 'hitstun')).toBe(true);
    room.until(() => room.dummy.status === 'neutral');

    const guard = new Room('fox', id).gap(7000);
    guard.tick([{ kind: 'set-dummy-mode', mode: 'guard-all' }]);
    guard.tick();
    guard.hold(0, 0, ['lp']);
    guard.hold(0, 0, [], 20);
    expect(guard.named('guarded')).toHaveLength(1);
    expect(guard.named('hit')).toEqual([]);
    expect(guard.dummy.health).toBe(1000);
  });

  it.each(NEW_IDS)('launches %s, and it falls, lies down and gets up', (id) => {
    const room = new Room('fox', id).gap(7000);
    room.hold(1, 0, ['hp']);
    room.hold(0, 0);
    room.until(() => room.named('launched').length === 1);
    room.until(() => !room.dummy.grounded);
    const air = ctx.fighterById.get(id)?.boxes.air;
    const box = hurtBox(room.dummy, ctx);
    expect([box.x1 - box.x0, box.y1 - box.y0]).toEqual([air?.w, air?.h]);
    room.until(() => room.dummy.status === 'neutral' && room.dummy.grounded);
    expect(room.named('knocked_down')).toHaveLength(1);
    expect(room.named('got_up')).toHaveLength(1);
    expect(room.dummy.pos.y).toBe(0);
  });

  it('reaches down to a low body, and only as far as `reachDown`', () => {
    if (!jabBox) throw new Error('no jab');
    const at = { x: 0, y: 0, z: 0 };
    const plain = hitBox(jabBox, {}, at, 1, 1000, ctx);
    const deep = hitBox(jabBox, { reachDown: 4500 }, at, 1, 1000, ctx);
    expect(deep).toEqual({ ...plain, y0: plain.y0 - 4500 });
    // With no reach, the jab goes over the slime.
    expect(plain.y0).toBeGreaterThan(standOf('slime').h);
    const room = jab('slime', 7000);
    expect(room.named('hit')).toHaveLength(1);

    const moves = ctx.content.moves.map((m) => ({ ...m, hits: m.hits.map(({ reachDown: _, ...h }) => h) }));
    const noReach = makeContext({ ...ctx.content, moves });
    let state = createGame({ seed: 1, dummyFighter: 'slime' }, noReach);
    const [player, dummy] = state.fighters;
    if (player && dummy) player.pos.x = dummy.pos.x - 7000;
    const names: string[] = [];
    for (let i = 0; i < 20; i++) {
      const result = step(state, i < 2 ? [{ kind: 'input', fighter: PLAYER, x: 0, z: 0, buttons: i === 0 ? mask(['lp']) : 0 }] : [], noReach);
      state = result.state;
      names.push(...result.events.map((e) => e.name));
    }
    expect(names).toContain('move_active');
    expect(names).not.toContain('hit');
  });

  it.each(NEW_IDS)('stops a walk at the push box of %s', (id) => {
    const room = new Room('fox', id);
    const before = room.dummy.pos.x;
    room.hold(1, 0);
    room.until(() => room.dummy.pos.x !== before);
    const push = (ctx.fighterById.get(id)?.boxes.push.w ?? 0) + (ctx.fighterById.get('fox')?.boxes.push.w ?? 0);
    expect(Math.abs(room.dummy.pos.x - room.player.pos.x - push / 2)).toBeLessThanOrEqual(1);
  });
});
