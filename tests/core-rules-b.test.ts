// The rules 3 to 7 of the roster styles (docs/styles/CORE-RULES.md, sections 5 to 9): a move with no hit, the warp, the air
// recovery, the air dash and the shot at an angle. The moves are `mobileMoves` of the test bundle.
// Two tests of the design are in core-rules-c.test.ts: a move with a buff (rule 3, test 1), and an air normal in flight (rule 5, test 5).
import { describe, expect, it } from 'vitest';
import { checkContent } from '../src/content/check.ts';
import type { Button, ContentBundle, Move } from '../src/content/schema.ts';
import {
  BUTTON_ORDER, createGame, createRng, DUMMY, hashState, makeContext, nextInt, PLAYER, pushBox, step,
  type Command, type Facing, type FighterState, type GameEvent, type GameState, type Sign, type StepContext,
} from '../src/core/index.ts';
import { touchDown } from '../src/core/movement.ts';
import { mobileBundle, mobileMoves, rosterBundle, rosterMoves, testFighter, testHit, testMoves } from './helpers/bundle.ts';
import { noteState, withHashes } from './helpers/state-check.ts';

const ctx = makeContext(mobileBundle());
const { rules } = ctx.content;
const { gravity, jumpSpeedX, jumpSpeedY } = rules.movement;
const ROOM = rules.room.lengthTmm;
const HALF_BODY = 2250;
const AIR_DASH = { speed: 1100, backSpeed: 950, ticks: 9, max: 2 };
const FAR = 45000;

const move = (id: string): Move => ctx.moveById.get(id)!;
const mask = (buttons: readonly Button[]): number => buttons.reduce((m, b) => m | (1 << BUTTON_ORDER.indexOf(b)), 0);

/** The test context with a change of one move. */
function withMove(id: string, change: Partial<Move>): StepContext {
  return makeContext(mobileBundle((m) => (m.id === id ? { ...m, ...change } : m)));
}

/** The test context with the grabs of the roster moves too. Only `ready` starts them. */
const withRoster = makeContext({ ...mobileBundle(), moves: [...testMoves(), ...mobileMoves(), ...rosterMoves()] });
const withLargeFox = makeContext(mobileBundle(undefined, [testFighter('fox', { bodyType: 'large', movement: { airDash: AIR_DASH } }), testFighter('dummy')]));

const STEPS: Readonly<Record<'qcf' | 'qcb', readonly (readonly [Sign, Sign])[]>> = {
  qcf: [[0, 1], [1, 1], [1, 0]],
  qcb: [[0, 1], [-1, 1], [-1, 0]],
};

/** The player plays real inputs through `step`. The dummy stands `gap` in front of it, and `strike` gives it a move. */
class Sim {
  state: GameState;
  readonly events: GameEvent[] = [];
  readonly hashes: string[] = [];
  readonly ctx: StepContext;

  constructor(options: { context?: StepContext; gap?: number; facing?: Facing } = {}) {
    const { context = ctx, gap = FAR, facing = 1 } = options;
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
      noteState(this.state, this.hashes); // It refuses a float.
    }
  }

  /** Sets the held input, then plays one tick. `fwd` is relative to the facing. */
  hold(fwd: Sign, z: Sign, ...buttons: Button[]): void {
    this.tick(1, [{ kind: 'input', fighter: PLAYER, x: (fwd * this.f.facing || 0) as Sign, z, buttons: mask(buttons) }]);
  }

  press(...buttons: Button[]): void {
    this.hold(0, 0, ...buttons);
  }

  /**
   * A motion with GRD held on the floor, so the facing stays. The button comes with the last step: this ends on frame 1 of the move.
   * The walk of the motion does not count: the move starts at the place where the motion started.
   */
  motion(name: keyof typeof STEPS, button: Button): void {
    const { grounded, pos } = this.f;
    const lock: Button[] = grounded ? ['guard'] : [];
    const steps = STEPS[name];
    steps.forEach(([fwd, z], i) => this.hold(fwd, z, ...lock, ...(i === steps.length - 1 ? [button] : [])));
    expect(this.f.move?.frame).toBe(1);
    if (grounded) this.f.pos = { ...pos };
  }

  /** The two taps of a dash. The dash starts on the last tick of this. */
  taps(fwd: 1 | -1, ...buttons: Button[]): void {
    for (const x of [fwd, 0, fwd] as const) this.hold(x, 0, ...buttons);
  }

  until(done: () => boolean, what: string, cap = 300): void {
    for (let i = 0; !done(); i++) {
      if (i >= cap) throw new Error(`the room never got there: ${what}`);
      this.tick();
    }
  }

  untilFrame(frame: number): void {
    this.until(() => this.f.move?.frame === frame, `frame ${frame}`);
  }

  untilEvent(name: GameEvent['name']): GameEvent {
    this.until(() => this.all(name).length > 0, name);
    return this.all(name)[0]!;
  }

  /** A jump straight up, until the player is well over the floor. */
  jump(ticks = 12): this {
    this.press('jump');
    this.press();
    this.tick(ticks - 2);
    return this;
  }

  /** Puts a free fighter in the air at this height, with no speed. */
  lift(f: FighterState, y: number): this {
    Object.assign(f, { status: 'air', grounded: false, vel: { x: 0, y: 0, z: 0 } });
    f.pos.y = y;
    return this;
  }

  /** The dummy is on the last startup frame of this move. Its first active frame plays on the next tick. */
  ready(moveId: string): void {
    const frame = this.ctx.moveById.get(moveId)!.startup;
    Object.assign(this.dummy, { status: 'move', statusTicks: frame, move: { moveId, frame, result: 'whiff', hitLog: [], landedAtFrame: 0, armorLeft: 0, buttons: [], openGroups: [] } });
  }

  /** The first active frame of this move of the dummy plays with this frame of the move of the player. */
  strike(moveId: string, frame: number): void {
    this.untilFrame(frame - 1);
    this.ready(moveId);
    this.tick();
  }

  all(name: GameEvent['name'], fighter?: number): GameEvent[] {
    return this.events.filter((e) => e.name === name && (fighter === undefined || e.detail.fighter === fighter));
  }

  one(name: GameEvent['name'], fighter?: number): GameEvent {
    const found = this.all(name, fighter);
    expect(found, name).toHaveLength(1);
    return found[0]!;
  }

  details(name: GameEvent['name']): unknown[] {
    return this.all(name, PLAYER).map((e) => e.detail);
  }

  started(): unknown[] {
    return this.all('move_started', PLAYER).map((e) => e.detail.moveId);
  }

  dashEnds(): unknown[] {
    return this.all('air_dash_ended').map((e) => e.detail.reason);
  }
}

/** The names of these events, in their order. */
const order = (sim: Sim, ...names: GameEvent['name'][]): string[] => sim.events.filter((e) => names.includes(e.name)).map((e) => e.name);

const problems = (bundle: ContentBundle): string => checkContent({ ...bundle }).problems.map((p) => p.message).join('\n');
const checkWith = (id: string, change: object): string => problems(mobileBundle((m) => (m.id === id ? ({ ...m, ...change } as Move) : m)));

describe('rule 3, a move with no hit: the tests of the design', () => {
  it('rule 3, test 1: the content check accepts a move with a warp, and one with a self motion', () => {
    expect(move('m-slip')).toMatchObject({ type: 'self', selfMotion: [] });
    expect(move('m-glide').warp).toBeUndefined();
    expect(problems(mobileBundle())).toBe('');
  });

  it.each([
    ['a hit window', { hits: [testHit({ fromFrame: 9, toFrame: 9 })] }, /m-slip: the type "self" has no hit/],
    ['no effect', { warp: undefined }, /m-slip: the type "self" needs a self motion or a warp/],
    ['a projectile', { projectile: move('t-shot').projectile }, /m-slip: "projectile" data is for the type "projectile"/],
    ['a beam', { beam: move('t-beam').beam }, /m-slip: "beam" data is for the type "beam"/],
    ['a grab', { grab: move('t-throw').grab }, /m-slip: "grab" data is for the types/],
    ['no active frame', { active: 0 }, /active/],
  ])('rule 3, test 2: the content check refuses %s', (_, change, message) => {
    expect(checkWith('m-slip', change)).toMatch(message);
  });

  it.each(['hit', 'guarded'] as const)('rule 3, test 3: a ground normal cancels into it after the event "%s"', (contact) => {
    const sim = new Sim({ gap: 6000 });
    if (contact === 'guarded') sim.tick(2, [{ kind: 'set-dummy-mode', mode: 'guard-all' }]);
    sim.press('lp');
    sim.untilEvent(contact);
    const { meter } = sim.f;
    for (const [fwd, z] of STEPS.qcb) sim.hold(fwd, z);
    sim.hold(-1, 0, 'lp');
    sim.until(() => sim.f.move?.moveId === 'm-slip', 'the cancel');
    expect(sim.details('move_started').at(-1)).toMatchObject({ moveId: 'm-slip', cancelOf: 't-jab' });
    sim.untilEvent('warped');
    expect(sim.f.meter).toBe(meter);
  });

  it('rule 3, test 4: a hit in the startup interrupts it, and the effect does not come', () => {
    const sim = new Sim({ gap: 6000 });
    sim.motion('qcb', 'lp');
    sim.strike('t-jab', 4);
    expect(sim.details('move_ended')).toEqual([{ fighter: PLAYER, moveId: 'm-slip', frames: 4, reason: 'hit' }]);
    sim.tick(60);
    expect(sim.all('warped')).toEqual([]);
    expect(sim.all('move_active', PLAYER)).toEqual([]);
  });
});

describe('rule 3, a move with no hit: the edge cases', () => {
  it('rule 3, events: the four move events come, with the frames of the data', () => {
    const sim = new Sim();
    sim.motion('qcf', 'mk');
    const start = sim.one('move_started').time;
    expect(sim.untilEvent('move_ended')).toMatchObject({ time: start + 18, detail: { moveId: 'm-glide', frames: 19, reason: 'done' } });
    expect(sim.one('move_active').detail.frame).toBe(9);
    expect(sim.one('move_recovery').detail.frame).toBe(10);
    // 7 frames of the self motion.
    expect(sim.f.pos.x).toBe(60000 + 7 * 700);
  });

  it('rule 3, guard and result: it touches nobody, its result stays "whiff", and it gives no meter', () => {
    for (const mode of ['stand', 'guard-all'] as const) {
      const sim = new Sim({ gap: 6000 });
      sim.tick(2, [{ kind: 'set-dummy-mode', mode }]);
      sim.motion('qcf', 'mk');
      sim.untilFrame(19 - 1);
      expect(sim.f).toMatchObject({ meter: 0, move: { result: 'whiff', hitLog: [] } });
      for (const name of ['hit', 'guarded'] as const) expect(sim.all(name)).toEqual([]);
    }
  });

  it.each([['whiff', ['m-glide', 't-beam']], ['hit', ['m-glide']]] as const)('rule 3, cancel: with the cause "%s", it starts %j', (cause, started) => {
    const sim = new Sim({ context: withMove('m-glide', { cancels: [{ into: 'hyper', on: [cause], fromFrame: 1, toFrame: 19 }] }) });
    sim.f.meter = 1000;
    sim.motion('qcf', 'mk');
    for (const [fwd, z] of [...STEPS.qcf, ...STEPS.qcf]) sim.hold(fwd, z);
    sim.hold(1, 0, 'lp');
    expect(sim.started()).toEqual(started);
  });

  it('rule 3, grab: a grab takes the fighter in its move', () => {
    const sim = new Sim({ gap: 6000 });
    sim.motion('qcb', 'lp');
    sim.strike('t-throw', 3);
    expect(sim.one('grab_connected').detail).toMatchObject({ attacker: DUMMY, target: PLAYER });
    expect(sim.f).toMatchObject({ status: 'thrown', move: null });
  });

  it('rule 3, armor: with move armor, a hit does not interrupt it, and the effect comes', () => {
    const sim = new Sim({ gap: 6000, context: withMove('m-slip', { armor: { fromFrame: 1, toFrame: 8, hits: 1, strengths: ['light'] } }) });
    sim.motion('qcb', 'lp');
    sim.strike('t-jab', 4);
    expect(sim.one('hit').detail).toMatchObject({ armor: 'move', armorLeft: 0 });
    expect(sim.untilEvent('warped').detail.moveId).toBe('m-slip');
  });

  it('rule 3, the air: it works in a jump, and ends at the landing', () => {
    const sim = new Sim().jump();
    sim.motion('qcb', 'lp');
    expect(sim.f.move?.moveId).toBe('m-air-slip');
    expect(sim.untilEvent('move_ended').detail).toMatchObject({ moveId: 'm-air-slip', reason: 'land' });
  });
});

describe('rule 4, the warp: the tests of the design', () => {
  it.each([1, -1] as const)('rule 4, test 1: 2.2 m with a turn, facing %i', (facing) => {
    const sim = new Sim({ gap: 6000, facing });
    sim.motion('qcb', 'lp');
    const from = { ...sim.f.pos };
    sim.untilFrame(8);
    expect(sim.f.pos).toEqual(from);
    sim.tick();
    const to = { ...from, x: from.x + facing * 22000 };
    expect(sim.f).toMatchObject({ facing: -facing, grounded: true, status: 'move', pos: to, vel: { x: 0, y: 0, z: 0 } });
    expect(sim.one('warped')).toMatchObject({ time: sim.state.tick - 1, detail: { fighter: PLAYER, moveId: 'm-slip', from, to } });
    expect(sim.one('facing_changed')).toMatchObject({ time: sim.state.tick - 1, detail: { fighter: PLAYER, facing: -facing } });
    expect(order(sim, 'warped', 'facing_changed', 'move_active')).toEqual(['warped', 'facing_changed', 'move_active']);
    // It went past the dummy, and now it faces its back.
    expect(sim.dummy.pos.x).toBe(60000 + facing * 6000);
  });

  it.each([1, -1] as const)('rule 4, test 2: 1 m from the wall, it comes out at the wall, facing %i', (facing) => {
    const sim = new Sim({ facing });
    sim.dummy.pos.x = 60000;
    const wall = facing === 1 ? ROOM - HALF_BODY : HALF_BODY;
    sim.f.pos.x = wall - facing * 10000;
    sim.motion('qcb', 'lp');
    expect(sim.untilEvent('warped').detail.to).toMatchObject({ x: wall });
    expect(sim.f.pos.x).toBe(wall);
  });

  it('rule 4, test 3: with a height of 1.7 m, the move ends in the air, and one landing comes later', () => {
    const sim = new Sim();
    sim.motion('qcb', 'mp');
    sim.untilEvent('warped');
    expect(sim.f).toMatchObject({ grounded: false, facing: 1, pos: { x: 71000, y: 17000 }, vel: { x: 0, y: 0, z: 0 } });
    expect(sim.all('facing_changed')).toEqual([]);
    expect(sim.untilEvent('move_ended').detail).toEqual({ fighter: PLAYER, moveId: 'm-rise', frames: 19, reason: 'done' });
    expect(sim.f).toMatchObject({ status: 'air', move: null, grounded: false });
    // 10 frames of the fall from its new place.
    expect(sim.f.pos.y).toBe(17000 - (gravity >> 1) * 10 * 10);
    expect(sim.all('landed')).toEqual([]);
    sim.press();
    sim.tick(60);
    expect(sim.one('landed').detail.fighter).toBe(PLAYER);
    expect(sim.f).toMatchObject({ status: 'neutral', grounded: true, pos: { x: 71000, y: 0 } });
  });

  it.each([['with safe frames', true, 0], ['with no safe frames', false, 1]] as const)('rule 4, test 4: a strike across the warp frame, %s', (_, safe, hits) => {
    // The box of the strike touches only the place after the warp. It is active on the frames 7 to 11.
    const sim = new Sim({ gap: 28000, context: safe ? ctx : withMove('m-slip', { safe: [] }) });
    sim.motion('qcb', 'lp');
    sim.strike('t-hook', 7);
    sim.untilFrame(8);
    expect(sim.all('hit')).toEqual([]);
    sim.tick();
    expect(sim.all('warped')).toHaveLength(1);
    expect(sim.all('hit')).toHaveLength(hits);
    sim.tick(20);
    expect(sim.all('hit')).toHaveLength(hits);
  });

  it('rule 4, test 4: a strike that reaches only the place before the warp misses', () => {
    const sim = new Sim({ gap: 6000, context: withMove('m-slip', { safe: [] }) });
    sim.motion('qcb', 'lp');
    sim.strike('t-hook', 9);
    sim.tick(10);
    expect(sim.all('hit')).toEqual([]);
  });

  it('rule 4, test 5: a hit stop on the frame before the warp: the warp comes after it', () => {
    const sim = new Sim();
    sim.motion('qcb', 'lp');
    sim.untilFrame(8);
    sim.f.hitStop = 7;
    sim.tick(7);
    expect(sim.f).toMatchObject({ hitStop: 0, move: { frame: 8 }, pos: { x: 60000 } });
    expect(sim.all('warped')).toEqual([]);
    sim.tick();
    expect(sim.all('warped')).toHaveLength(1);
  });

  it('rule 4, test 6: the same seed gives the same final hash two times', () => {
    const run = (): string => {
      const sim = new Sim({ gap: 6000 });
      sim.motion('qcb', 'lp');
      sim.tick(30);
      sim.motion('qcb', 'mp');
      sim.tick(80);
      expect(sim.all('warped')).toHaveLength(2);
      return hashState(sim.state);
    };
    expect(run()).toBe(run());
  });
});

describe('rule 4, the warp: the edge cases', () => {
  it('rule 4, guard: GRD held does not guard after the warp, and the hit lands', () => {
    const sim = new Sim({ gap: 28000, context: withMove('m-slip', { safe: [] }) });
    sim.motion('qcb', 'lp');
    expect(sim.f.input.held.buttons & mask(['guard'])).not.toBe(0);
    sim.strike('t-hook', 9);
    expect(sim.all('guarded')).toEqual([]);
    expect(sim.all('hit')).toHaveLength(1);
  });

  it.each([
    ['at the new place, with no safe frames', 27000, false, 'grab_connected'],
    ['at the new place, with safe frames', 27000, true, 'grab_missed'],
    ['at the old place', 5000, false, 'grab_missed'],
  ] as const)('rule 4, grab: active on the warp frame, %s', (_, gap, safe, event) => {
    const sim = new Sim({ gap, context: safe ? ctx : withMove('m-slip', { safe: [] }) });
    sim.motion('qcb', 'lp');
    sim.strike('t-throw', 9);
    expect(sim.all('warped')).toHaveLength(1);
    expect(sim.all(event)).toHaveLength(1);
  });

  it('rule 4, armor: an armored hit on the warp frame leaves the fighter at its new place, in its move', () => {
    const armor = { fromFrame: 1, toFrame: 19, hits: 1, strengths: ['heavy'] } satisfies Move['armor'];
    const sim = new Sim({ gap: 28000, context: withMove('m-slip', { safe: [], armor }) });
    sim.motion('qcb', 'lp');
    sim.strike('t-hook', 9);
    expect(sim.one('hit').detail).toMatchObject({ armor: 'move' });
    expect(sim.f).toMatchObject({ status: 'move', pos: { x: 82000 }, move: { frame: 9 } });
  });

  it('rule 4, freeze: the warp waits for the end of the freeze', () => {
    const sim = new Sim();
    sim.motion('qcb', 'lp');
    sim.untilFrame(8);
    sim.state.freeze = 30;
    sim.tick(30);
    expect(sim.all('warped')).toEqual([]);
    sim.tick();
    expect(sim.all('warped')).toHaveLength(1);
  });

  it('rule 4, the air: it goes up from the place in the air, and it falls from there with no speed and no hang', () => {
    const sim = new Sim();
    sim.lift(sim.f, 15000);
    Object.assign(sim.f.vel, { x: 400, y: 300 });
    sim.motion('qcb', 'lp');
    sim.untilFrame(8);
    sim.f.hangTicks = 10;
    sim.tick();
    const { from, to } = sim.one('warped').detail as { from: FighterState['pos']; to: FighterState['pos'] };
    expect(to).toEqual({ x: from.x + 8000, y: from.y + 3000, z: from.z });
    expect(sim.f).toMatchObject({ hangTicks: 0, pos: to, vel: { x: 0, y: 0, z: 0 } });
    sim.tick();
    expect(sim.f.pos).toEqual({ ...to, y: to.y - (gravity >> 1) });
  });

  it('rule 4, the air: a landing before the warp frame takes the warp away', () => {
    const sim = new Sim();
    sim.lift(sim.f, 1000);
    sim.motion('qcb', 'lp');
    sim.until(() => sim.f.status === 'neutral', 'the end of the move');
    // The recovery after the landing went past the frame of the warp.
    expect(sim.one('move_ended').detail).toMatchObject({ reason: 'land', frames: 9 });
    expect(sim.all('warped')).toEqual([]);
  });

  it('rule 4, belt and speed: the depth stays, and a self motion and a slide stop', () => {
    const sim = new Sim({ context: withMove('m-slip', { selfMotion: [{ fromFrame: 2, toFrame: 9, vx: 300, vy: 0 }] }) });
    sim.f.pos.z = 9000;
    sim.motion('qcb', 'lp');
    sim.untilFrame(8);
    sim.f.recoilX = -500;
    sim.tick();
    expect(sim.f).toMatchObject({ recoilX: 0, vel: { x: 0, y: 0, z: 0 }, pos: { z: 9000 } });
    const { x } = sim.f.pos;
    sim.tick(5);
    expect(sim.f.pos.x).toBe(x);
  });

  it('rule 4, push: the push rule moves two bodies apart on the tick of the warp', () => {
    const sim = new Sim({ gap: 22500 });
    sim.motion('qcb', 'lp');
    sim.untilEvent('warped');
    expect(pushBox(sim.dummy, ctx).x0).toBeGreaterThanOrEqual(pushBox(sim.f, ctx).x1);
  });

  it('rule 4, other types: a shot leaves from the place after the warp, toward the new facing', () => {
    const sim = new Sim({ context: withMove('m-drop', { warp: { frame: 9, x: 20000, y: 0, turn: true } }) });
    sim.motion('qcf', 'mp');
    sim.untilEvent('projectile_spawned');
    expect(sim.state.projectiles[0]).toMatchObject({ facing: -1, pos: { x: 80000 - 4000 - 500 } });
  });

  it.each([
    ['a frame after the move', 'm-slip', { warp: { ...move('m-slip').warp!, frame: 20 } }, /m-slip: warp: frame 20 is after the last frame 19/],
    ['a frame after the air recovery', 'm-swipe', { warp: { ...move('m-slip').warp!, frame: 19 } }, /m-swipe: warp: frame 19 is after the last frame 18/],
    ['frame 0', 'm-slip', { warp: { ...move('m-slip').warp!, frame: 0 } }, /frame/],
    ['a height below 0', 'm-slip', { warp: { ...move('m-slip').warp!, y: -1 } }, /warp/],
    ['a grab', 't-throw', { warp: { ...move('m-slip').warp!, frame: 6 } }, /t-throw: a move with a warp has no "beam" data and no "grab" data/],
    ['a beam', 't-beam', { warp: { ...move('m-slip').warp!, frame: 6 } }, /t-beam: a move with a warp has no "beam" data and no "grab" data/],
    ['a jump on its frame', 'm-slip', { selfMotion: [{ fromFrame: 9, toFrame: 9, vx: 0, vy: 900 }] }, /m-slip: warp: it takes the speed/],
  ])('rule 4, content check: refuses %s', (_, id, change, message) => {
    expect(checkWith(id, change)).toMatch(message);
  });
});

/** The player falls from this height with no speed, and does the first air normal. */
function swipe(y: number, options: ConstructorParameters<typeof Sim>[0] = {}): Sim {
  const sim = new Sim(options);
  sim.lift(sim.f, y);
  sim.press('mp');
  sim.press();
  return sim;
}

describe('rule 5, the air recovery: the tests of the design', () => {
  it('rule 5, test 1: a miss at the top of a jump ends with "done", and a second air normal starts in the same jump', () => {
    const sim = new Sim();
    sim.press('jump');
    sim.until(() => sim.f.vel.y < 0, 'the top of the jump');
    sim.press('mp');
    sim.press();
    expect(sim.untilEvent('move_ended').detail).toEqual({ fighter: PLAYER, moveId: 'm-swipe', frames: 4 + 6 + 8, reason: 'done' });
    expect(sim.one('move_recovery').detail).toMatchObject({ moveId: 'm-swipe', frame: 11 });
    expect(sim.f).toMatchObject({ status: 'air', move: null, grounded: false });
    sim.press('mk');
    expect(sim.started()).toEqual(['m-swipe', 'm-heel']);
    expect(sim.all('landed')).toEqual([]);
    expect(sim.details('move_started').at(-1)).toMatchObject({ cancelOf: null });
  });

  it('rule 5, test 2: an air normal with no air recovery ends at the landing', () => {
    const sim = new Sim();
    sim.lift(sim.f, 30000);
    sim.press('lp');
    const end = sim.untilEvent('move_ended');
    expect(end.detail).toMatchObject({ moveId: 't-air', reason: 'land' });
    expect(end.time - sim.one('landed').time).toBe(move('t-air').recovery - 1);
  });

  it('rule 5, test 3: a landing in the air recovery gives the reason "land" and the landing recovery', () => {
    const sim = swipe(4500);
    const landed = sim.untilEvent('landed').time;
    const at = sim.f.move!.landedAtFrame;
    expect(at).toBeGreaterThan(11);
    expect(at).toBeLessThan(18);
    const end = sim.untilEvent('move_ended');
    expect(end.detail).toEqual({ fighter: PLAYER, moveId: 'm-swipe', frames: at + 5, reason: 'land' });
    expect(end.time - landed).toBe(5 - 1);
    // One for the air recovery, and one for the landing recovery that replaces it.
    expect(sim.all('move_recovery').map((e) => e.detail.frame)).toEqual([11, at + 1]);
    expect(sim.f.status).toBe('neutral');
  });

  it.each([[18, 'land'], [19, 'done']] as const)('rule 5, test 3: a landing on tick %i of a move with 18 ticks in the air ends it with "%s"', (tick, reason) => {
    // After n ticks, the fall is n * n times half of the gravity. So the floor comes on this tick.
    const sim = swipe((gravity >> 1) * tick * tick);
    expect(sim.untilEvent('move_ended').detail.reason).toBe(reason);
    expect(sim.untilEvent('landed').time).toBe(sim.one('move_started').time + tick - 1);
  });

  it('rule 5, test 4: a press in the cancel window cancels into the next chain step', () => {
    const sim = new Sim({ gap: 5500 });
    sim.lift(sim.f, 15000).lift(sim.dummy, 15000);
    sim.press('mp');
    sim.untilEvent('hit');
    sim.until(() => sim.f.hitStop === 0, 'the end of the hit stop');
    sim.press('mk');
    expect(sim.one('move_ended', PLAYER).detail).toMatchObject({ moveId: 'm-swipe', reason: 'cancel' });
    expect(sim.f.chainUsed).toEqual(['m-swipe', 'm-heel']);
  });
});

describe('rule 5, the air recovery: the edge cases', () => {
  it('rule 5, chain: the air chain starts new after the air recovery', () => {
    const sim = swipe(40000);
    expect(sim.f.chainUsed).toEqual(['m-swipe']);
    sim.untilEvent('move_ended');
    expect(sim.f.chainUsed).toEqual([]);
    sim.press('mp');
    expect(sim.started()).toEqual(['m-swipe', 'm-swipe']);
  });

  it('rule 5, guard: a guarded air normal ends in the air too', () => {
    const sim = new Sim({ gap: 5500 });
    sim.tick(2, [{ kind: 'set-dummy-mode', mode: 'guard-all' }]);
    sim.lift(sim.f, 12000);
    sim.press('mp');
    expect(sim.untilEvent('guarded').detail.moveId).toBe('m-swipe');
    expect(sim.untilEvent('move_ended').detail.reason).toBe('done');
  });

  it.each([['the landing', 4000, 'land'], ['the air recovery', 9000, 'done']] as const)('rule 5, advantage: it counts to %s', (_, y, reason) => {
    const sim = new Sim({ gap: 5500 });
    sim.lift(sim.f, y);
    sim.press('mp');
    sim.press();
    const { advantage } = sim.untilEvent('hit').detail;
    const end = sim.untilEvent('move_ended');
    expect(end.detail.reason).toBe(reason);
    sim.until(() => sim.dummy.status === 'neutral', 'the end of the stun');
    const free = sim.all('status_changed', DUMMY).at(-1)!;
    // The target is free on the tick of its new status, and the attacker on the tick after the end of its move.
    expect(advantage).toBe(free.time - (end.time + 1));
  });

  it('rule 5, grab: a grab takes the fighter in its air recovery', () => {
    const sim = swipe(12000, { gap: 8000, context: withRoster });
    sim.strike('r-catch', 13);
    expect(sim.one('grab_connected').detail).toMatchObject({ attacker: DUMMY, target: PLAYER });
    expect(sim.one('move_ended', PLAYER).detail).toMatchObject({ frames: 13, reason: 'hit' });
  });

  it('rule 5, armor: an armored hit in the air recovery changes nothing but the hit stop', () => {
    const plain = swipe(14000, { context: withLargeFox });
    plain.untilEvent('move_ended');
    const sim = swipe(14000, { gap: 6000, context: withMoveAndLargeFox('m-swipe', { hits: [testHit({ fromFrame: 5, toFrame: 5, box: { x: 0, y: 90000, w: 1, h: 1, reach: 0 } })] }) });
    sim.strike('t-jab', 13);
    expect(sim.one('hit').detail).toMatchObject({ attacker: DUMMY, armor: true });
    const end = sim.untilEvent('move_ended');
    expect(end.detail).toMatchObject({ moveId: 'm-swipe', frames: 18, reason: 'done' });
    expect(end.time).toBe(plain.one('move_ended').time + rules.hit.hitStop.light);
    expect(sim.f.pos).toEqual(plain.f.pos);
  });

  it.each(['hit stop', 'freeze'] as const)('rule 5, %s: its ticks do not count', (kind) => {
    const free = swipe(40000).untilEvent('move_ended').time;
    const sim = swipe(40000);
    sim.untilFrame(13);
    if (kind === 'freeze') sim.state.freeze = 20;
    else sim.f.hitStop = 20;
    expect(sim.untilEvent('move_ended')).toMatchObject({ time: free + 20, detail: { frames: 18 } });
  });

  it('rule 5, the air: the fighter falls as in a jump with no move', () => {
    const [one, two] = [new Sim().jump(), new Sim().jump()];
    one.press('mp');
    two.press();
    for (let i = 0; i < 25; i++) {
      one.tick();
      two.tick();
      expect(one.f.pos).toEqual(two.f.pos);
      expect(one.f.vel).toEqual(two.f.vel);
    }
  });

  it('rule 5, the last active frame: with an air recovery of 1, its hit lands', () => {
    const hits = [testHit({ fromFrame: 10, toFrame: 10, box: move('m-swipe').hits[0]!.box })];
    const sim = swipe(9000, { gap: 5500, context: withMove('m-swipe', { airRecovery: 1, hits }) });
    expect(sim.untilEvent('hit').detail.moveId).toBe('m-swipe');
    expect(sim.untilEvent('move_ended').detail).toMatchObject({ frames: 11, reason: 'done' });
  });

  it('rule 5, shot: with an air recovery of 0, the shot leaves, and the move ends on its active frame', () => {
    const context = withMove('m-dart', { airRecovery: 0 });
    expect(checkWith('m-dart', { airRecovery: 0 })).toBe('');
    const sim = new Sim({ context }).jump();
    sim.motion('qcf', 'lp');
    const end = sim.untilEvent('move_ended');
    expect(end.detail).toMatchObject({ frames: 9, reason: 'done' });
    expect(sim.one('projectile_spawned').time).toBe(end.time);
    expect(sim.all('move_recovery')).toEqual([]);
  });

  it.each([
    ['a ground move', 't-jab', { airRecovery: 8 }, /t-jab: airRecovery is only for a move with the stance "air"/],
    ['0 for a strike', 'm-swipe', { airRecovery: 0 }, /m-swipe: airRecovery 0 ends a strike before the hits/],
    ['a number below 0', 'm-swipe', { airRecovery: -1 }, /airRecovery/],
  ])('rule 5, content check: refuses %s', (_, id, change, message) => {
    expect(checkWith(id, change)).toMatch(message);
  });

  it.each([[1, /r-sky-lock: grab: attackerWaits needs an airRecovery of 2 ticks or more, and the move has 1/], [2, /^$/]] as const)(
    'rule 5, content check: a grab that waits for its hold, with an air recovery of %i', (airRecovery, message) => {
      expect(problems(rosterBundle((m) => (m.id === 'r-sky-lock' ? { ...m, airRecovery } : m)))).toMatch(message);
    });
});

/** The context of the large fox with a change of one move. */
function withMoveAndLargeFox(id: string, change: Partial<Move>): StepContext {
  return makeContext(mobileBundle((m) => (m.id === id ? { ...m, ...change } : m), withLargeFox.content.fighters));
}

describe('rule 6, the air dash: the tests of the design', () => {
  it.each([1, -1] as const)('rule 6, test 1: two taps forward, facing %i: the dash speed, no fall, then the fall', (facing) => {
    const sim = new Sim({ facing }).jump();
    sim.hold(1, 0);
    sim.hold(0, 0);
    const { x, y } = sim.f.pos;
    const before = sim.f.vel.y;
    expect(before).not.toBe(0);
    sim.hold(1, 0);
    expect(sim.one('dash_started').detail).toEqual({ fighter: PLAYER, back: false, air: true });
    for (let tick = 1; tick <= AIR_DASH.ticks; tick++) {
      expect(sim.f).toMatchObject({ status: 'air', airDashTicks: AIR_DASH.ticks - tick, pos: { x: x + facing * tick * AIR_DASH.speed, y } });
      expect(sim.all('air_dash_ended')).toHaveLength(tick === AIR_DASH.ticks ? 1 : 0);
      sim.tick();
    }
    expect(sim.one('air_dash_ended').detail).toEqual({ fighter: PLAYER, reason: 'time' });
    // The first tick after the dash: the gravity is back, and the speed along the stage stays.
    expect(sim.f).toMatchObject({ vel: { x: facing * AIR_DASH.speed, y: -gravity }, pos: { x: x + facing * 10 * AIR_DASH.speed, y: y - (gravity >> 1) } });
    sim.untilEvent('landed');
    expect(sim.f).toMatchObject({ status: 'neutral', airDashesUsed: 0, vel: { x: 0 } });
  });

  it('rule 6, test 2: with a limit of 2, the third dash does not start, and after the landing a dash starts again', () => {
    const sim = new Sim();
    sim.f.pos.x = 20000;
    const dash = (): void => {
      sim.press();
      sim.tick(4);
      sim.taps(1);
      sim.tick(AIR_DASH.ticks);
    };
    sim.jump();
    for (const count of [1, 2, 2]) {
      dash();
      expect(sim.f).toMatchObject({ grounded: false, airDashesUsed: count });
      expect(sim.all('dash_started')).toHaveLength(count);
    }
    sim.press();
    sim.untilEvent('landed');
    expect(sim.f.airDashesUsed).toBe(0);
    sim.jump();
    dash();
    expect(sim.all('dash_started')).toHaveLength(3);
    expect(sim.f.airDashesUsed).toBe(1);
  });

  it('rule 6, test 3: an air normal ends the dash, and the speed along the stage stays', () => {
    const sim = new Sim().jump();
    sim.taps(1);
    sim.tick(2);
    const { y } = sim.f.pos;
    sim.press('mp');
    expect(sim.one('air_dash_ended').detail.reason).toBe('move');
    expect(order(sim, 'air_dash_ended', 'move_started')).toEqual(['air_dash_ended', 'move_started']);
    expect(sim.f).toMatchObject({ airDashTicks: 0, airDashesUsed: 1, status: 'move', vel: { x: AIR_DASH.speed, y: -gravity }, pos: { y: y - (gravity >> 1) } });
    sim.tick(8);
    expect(sim.f.vel.x).toBe(AIR_DASH.speed);
  });

  it('rule 6, test 4: a fighter with no air dash data does not dash', () => {
    const plain = new Sim({ context: makeContext(mobileBundle(undefined, [testFighter('fox'), testFighter('dummy')])) }).jump();
    plain.taps(1);
    plain.taps(-1, 'guard');
    expect(plain.all('dash_started')).toEqual([]);
    expect(plain.f).toMatchObject({ airDashesUsed: 0, airDashTicks: 0, vel: { x: 0 } });
  });

  it('rule 6, test 5: a hit in the dash launches the fighter, and the dash ends one time', () => {
    const sim = new Sim({ gap: 9000 }).jump();
    sim.taps(1);
    sim.ready('t-hook');
    sim.tick();
    expect(sim.one('hit').detail).toMatchObject({ attacker: DUMMY, target: PLAYER });
    expect(sim.f).toMatchObject({ status: 'launched', airDashTicks: 0 });
    expect(order(sim, 'air_dash_ended', 'launched')).toEqual(['air_dash_ended', 'launched']);
    sim.until(() => sim.f.status === 'neutral', 'the getup');
    expect(sim.dashEnds()).toEqual(['hit']);
    expect(sim.f.airDashesUsed).toBe(0);
  });

  it.each([1, -1] as const)('rule 6, test 6: two taps back with GRD held go back, facing %i', (facing) => {
    const sim = new Sim({ facing }).jump();
    sim.taps(-1, 'guard');
    const { x, y } = sim.f.pos;
    expect(sim.one('dash_started').detail).toEqual({ fighter: PLAYER, back: true, air: true });
    sim.tick(AIR_DASH.ticks - 1);
    expect(sim.f).toMatchObject({ facing, pos: { x: x - facing * 8 * AIR_DASH.backSpeed, y } });
    expect(sim.dashEnds()).toEqual(['time']);
    expect(sim.all('facing_changed')).toEqual([]);
  });
});

describe('rule 6, the air dash: the edge cases', () => {
  it('rule 6, guard: GRD with two taps forward gives no dash, and the taps back need GRD', () => {
    for (const taps of [(sim: Sim) => sim.taps(1, 'guard'), (sim: Sim) => sim.taps(-1)]) {
      const sim = new Sim().jump();
      taps(sim);
      expect(sim.all('dash_started')).toEqual([]);
      expect(sim.f).toMatchObject({ status: 'air', facing: 1 });
    }
  });

  it('rule 6, taps: the second tap must come in `dashTapTicks`', () => {
    for (const [wait, dashes] of [[rules.movement.dashTapTicks - 1, 1], [rules.movement.dashTapTicks, 0]] as const) {
      const sim = new Sim().jump(6);
      sim.hold(1, 0);
      sim.hold(0, 0);
      sim.tick(wait - 1);
      sim.hold(1, 0);
      expect(sim.all('dash_started')).toHaveLength(dashes);
    }
  });

  it('rule 6, air jump: it ends the dash, and the held stick gives its direction', () => {
    const sim = new Sim().jump();
    sim.taps(1);
    sim.tick(2);
    sim.hold(-1, 0, 'jump');
    expect(sim.dashEnds()).toEqual(['jump']);
    expect(sim.f).toMatchObject({ status: 'air', airDashTicks: 0, airDashesUsed: 1, airJumpsUsed: 1, vel: { x: -jumpSpeedX, y: jumpSpeedY - gravity } });
  });

  it('rule 6, one dash at a time: two taps in the dash start no second one', () => {
    const sim = new Sim().jump();
    sim.taps(1);
    sim.hold(0, 0);
    sim.taps(1);
    expect(sim.f.airDashesUsed).toBe(1);
    expect(sim.all('dash_started')).toHaveLength(1);
  });

  it('rule 6, a move: two taps in an air move start no dash', () => {
    const sim = new Sim().jump();
    sim.press('mp');
    sim.taps(1);
    expect(sim.all('dash_started')).toEqual([]);
    expect(sim.f.airDashesUsed).toBe(0);
  });

  it('rule 6, air recovery: after an air normal, the fighter can dash in the same jump', () => {
    const sim = swipe(40000);
    sim.untilEvent('move_ended');
    sim.taps(1);
    expect(sim.one('dash_started').detail).toMatchObject({ air: true });
  });

  it('rule 6, grab: a grab takes the fighter in its dash', () => {
    const sim = new Sim({ gap: 9000, context: withRoster }).jump();
    sim.taps(1);
    sim.ready('r-catch');
    sim.tick();
    expect(sim.one('grab_connected').detail).toMatchObject({ attacker: DUMMY, target: PLAYER });
    expect(sim.f).toMatchObject({ status: 'thrown', airDashTicks: 0 });
    expect(sim.dashEnds()).toEqual(['hit']);
  });

  it('rule 6, armor: a hit that the armor of the body takes does not end the dash', () => {
    const sim = new Sim({ gap: 9000, context: withLargeFox }).jump();
    sim.taps(1);
    const { x, y } = sim.f.pos;
    sim.ready('t-jab');
    sim.tick();
    expect(sim.one('hit').detail).toMatchObject({ target: PLAYER, armor: true });
    expect(sim.f).toMatchObject({ status: 'air', airDashTicks: AIR_DASH.ticks - 2 });
    sim.untilEvent('air_dash_ended');
    expect(sim.dashEnds()).toEqual(['time']);
    expect(sim.f.pos).toMatchObject({ x: x + 8 * AIR_DASH.speed, y });
  });

  it.each(['hit stop', 'freeze'] as const)('rule 6, %s: its ticks do not count, and the fighter does not move', (kind) => {
    const sim = new Sim().jump();
    sim.taps(1);
    const start = sim.one('dash_started').time;
    const pos = { ...sim.f.pos };
    if (kind === 'freeze') sim.state.freeze = 20;
    else sim.f.hitStop = 20;
    sim.tick(20);
    expect(sim.f).toMatchObject({ pos, airDashTicks: AIR_DASH.ticks - 1 });
    expect(sim.untilEvent('air_dash_ended').time).toBe(start + AIR_DASH.ticks - 1 + 20);
  });

  it('rule 6, status: the status stays "air" for the whole dash', () => {
    const sim = new Sim().jump();
    const before = sim.all('status_changed').length;
    sim.taps(1);
    sim.tick(AIR_DASH.ticks);
    expect(sim.f.status).toBe('air');
    expect(sim.all('status_changed')).toHaveLength(before);
  });

  it('rule 6, hang: the dash ends the hang of an air hit, so the full gravity comes back', () => {
    const sim = new Sim().jump();
    sim.f.hangTicks = 30;
    sim.taps(1);
    expect(sim.f.hangTicks).toBe(0);
    sim.tick(AIR_DASH.ticks);
    expect(sim.f.vel.y).toBe(-gravity);
  });

  it('rule 6, wall: the wall stops the dash', () => {
    const sim = new Sim().jump();
    sim.f.pos.x = ROOM - HALF_BODY - 2000;
    sim.taps(1);
    sim.tick(5);
    expect(sim.f.pos.x).toBe(ROOM - HALF_BODY);
  });

  it('rule 6, landing: a landing in the dash ends it with the reason "land"', () => {
    // The dash keeps its height, so no input gets here now. A thing that puts a dashing fighter on the floor calls `touchDown`.
    const sim = new Sim().jump();
    sim.taps(1);
    const events: GameEvent[] = [];
    touchDown(sim.state, sim.f, events);
    expect(events.map((e) => [e.name, e.detail])).toEqual([['air_dash_ended', { fighter: PLAYER, reason: 'land' }], ['landed', { fighter: PLAYER }]]);
    expect(sim.f).toMatchObject({ grounded: true, airDashTicks: 0, airDashesUsed: 0 });
  });

  it('rule 6, reset: the reset of the room clears the dash and the count', () => {
    const sim = new Sim().jump();
    sim.taps(1);
    sim.press();
    expect(sim.f).toMatchObject({ airDashTicks: AIR_DASH.ticks - 2, airDashesUsed: 1 });
    sim.tick(1, [{ kind: 'training-reset', dummyPlace: 'center' }]);
    expect(sim.f).toMatchObject({ status: 'neutral', airDashTicks: 0, airDashesUsed: 0, vel: { x: 0, y: 0 } });
  });

  it('rule 6, content check: the dash needs its four values', () => {
    for (const change of [{ ticks: 0 }, { max: 0 }, { speed: undefined }, { backSpeed: 0 }]) {
      const airDash = { ...AIR_DASH, ...change } as typeof AIR_DASH;
      expect(problems(mobileBundle(undefined, [testFighter('fox', { movement: { airDash } }), testFighter('dummy')]))).toMatch(/airDash/);
    }
  });
});

/** The tick, from the spawn as 1, on which the shot ended. */
function shotEnd(sim: Sim): [reason: unknown, tick: number] {
  const end = sim.untilEvent('projectile_ended');
  return [end.detail.reason, end.time - sim.one('projectile_spawned').time + 1];
}

describe('rule 7, a shot at an angle: the tests of the design', () => {
  it.each([1, -1] as const)('rule 7, test 1: a shot with 600 down from 1.6 m ends at the floor on the tick of the numbers, facing %i', (facing) => {
    const sim = new Sim({ facing });
    sim.motion('qcf', 'mp');
    sim.untilEvent('projectile_spawned');
    // It moves on the tick that makes it too.
    expect(sim.state.projectiles[0]!.pos).toMatchObject({ x: 60000 + facing * 4500, y: 16000 - 600 });
    // The low edge starts at 16000 - 1000 = 25 * 600.
    expect(shotEnd(sim)).toEqual(['floor', 25]);
    expect(sim.state.projectiles).toEqual([]);
    expect(sim.all('hit')).toEqual([]);
  });

  it('rule 7, test 2: it hits a target in its way, and ends with the reason "hit"', () => {
    const sim = new Sim({ gap: 12000 });
    sim.motion('qcf', 'mp');
    expect(shotEnd(sim)[0]).toBe('hit');
    expect(sim.one('hit').detail).toMatchObject({ target: DUMMY, moveId: 'm-drop', damage: 30 });
  });

  it('rule 7, test 3: a shot with no `speedY` stays at its height, also with its low edge under the floor', () => {
    const data = move('t-shot').projectile!;
    for (const y of [data.offset.y, 1000]) {
      const sim = new Sim({ gap: -30000, context: withMove('t-shot', { projectile: { ...data, offset: { x: 6000, y }, lifeTicks: 40 } }) });
      sim.motion('qcf', 'lp');
      sim.untilEvent('projectile_spawned');
      sim.tick(20);
      expect(sim.state.projectiles[0]!.pos.y).toBe(y);
      expect(shotEnd(sim)).toEqual(['life', 40]);
    }
  });

  it('rule 7, test 4: a guard gives the reason "guard", and a wall gives the reason "wall"', () => {
    const guarded = new Sim({ gap: 12000 });
    guarded.tick(2, [{ kind: 'set-dummy-mode', mode: 'guard-all' }]);
    guarded.motion('qcf', 'mp');
    expect(shotEnd(guarded)[0]).toBe('guard');
    expect(guarded.one('guarded').detail).toMatchObject({ moveId: 'm-drop', chip: 3 });

    const wall = new Sim({ gap: -30000 });
    wall.f.pos.x = ROOM - 7000;
    wall.motion('qcf', 'mp');
    // 3000 from the wall, with 500 for each tick.
    expect(shotEnd(wall)).toEqual(['wall', 6]);
  });
});

describe('rule 7, a shot at an angle: the edge cases', () => {
  it('rule 7, armor: the shot is one hit for armor, and it ends', () => {
    const large = [testFighter('fox'), testFighter('dummy', { bodyType: 'large' })];
    const sim = new Sim({ gap: 12000, context: makeContext(mobileBundle((m) => (m.id === 'm-drop' ? { ...m, strength: 'light' } : m), large)) });
    sim.motion('qcf', 'mp');
    expect(shotEnd(sim)[0]).toBe('hit');
    expect(sim.one('hit').detail).toMatchObject({ armor: true });
  });

  it('rule 7, grab: the hold of its owner does not stop the shot', () => {
    const sim = new Sim({ gap: 6000 });
    sim.f.pos.x -= 20000;
    sim.motion('qcf', 'mp');
    sim.untilEvent('projectile_spawned');
    sim.f.pos.x = sim.dummy.pos.x - 5000;
    sim.ready('t-throw');
    sim.tick();
    expect(sim.f.status).toBe('thrown');
    expect(shotEnd(sim)).toEqual(['floor', 25]);
  });

  it('rule 7, hit stop and freeze: a hit stop of the owner does not stop the shot, and a freeze does', () => {
    const stopped = new Sim();
    stopped.motion('qcf', 'mp');
    stopped.untilEvent('projectile_spawned');
    stopped.f.hitStop = 10;
    expect(shotEnd(stopped)).toEqual(['floor', 25]);

    const frozen = new Sim();
    frozen.motion('qcf', 'mp');
    frozen.untilEvent('projectile_spawned');
    const pos = { ...frozen.state.projectiles[0]!.pos };
    frozen.state.freeze = 10;
    frozen.tick(10);
    expect(frozen.state.projectiles[0]!.pos).toEqual(pos);
    expect(shotEnd(frozen)).toEqual(['floor', 35]);
  });

  it('rule 7, the air: a shot from the air starts at the height of its fighter', () => {
    const sim = new Sim().jump(20);
    sim.motion('qcf', 'lp');
    sim.untilEvent('projectile_spawned');
    const { y } = sim.f.pos;
    expect(y).toBeGreaterThan(0);
    expect(sim.state.projectiles[0]!.pos.y).toBe(y + 6000 - 700);
    expect(shotEnd(sim)).toEqual(['floor', Math.ceil((y + 5000) / 700)]);
  });

  it('rule 7, a speed up: the shot leaves the floor, and ends with its life or at a wall', () => {
    const sim = new Sim({ gap: -30000 });
    sim.motion('qcf', 'hp');
    sim.untilEvent('projectile_spawned');
    sim.tick(10);
    expect(sim.state.projectiles[0]!.pos.y).toBe(500 + 11 * 400);
    expect(shotEnd(sim)).toEqual(['life', 50]);

    const wall = new Sim({ gap: -30000 });
    wall.f.pos.x = ROOM - 7000;
    wall.motion('qcf', 'hp');
    expect(shotEnd(wall)[0]).toBe('wall');
  });

  it('rule 7, life: a shot down can end before the floor', () => {
    const sim = new Sim({ context: withMove('m-drop', { projectile: { ...move('m-drop').projectile!, lifeTicks: 10 } }) });
    sim.motion('qcf', 'mp');
    expect(shotEnd(sim)).toEqual(['life', 10]);
  });

  it('rule 7, reach down: it does not bring the floor nearer', () => {
    const data = move('m-drop').projectile!;
    const sim = new Sim({ context: withMove('m-drop', { projectile: { ...data, hit: { ...data.hit, reachDown: 5000 } } }) });
    sim.motion('qcf', 'mp');
    expect(shotEnd(sim)).toEqual(['floor', 25]);
  });
});

describe('random play with two players keeps the invariants', () => {
  const both = makeContext({
    ...mobileBundle(undefined, ['fox', 'dummy'].map((id) => testFighter(id, { movement: { airDash: AIR_DASH } }))),
    moves: withRoster.content.moves,
  });

  /** Each player does random jumps, taps, motions and buttons for 900 ticks. Then nobody presses a button for 300 ticks. */
  function play(seed: number): { sim: Sim; seen: Set<string> } {
    const sim = new Sim({ gap: 9000, context: both });
    sim.dummy.control = 'player';
    const seen = new Set<string>();
    const rng = createRng(seed);
    const int = (max: number): number => nextInt(rng, 0, max);
    const wait = [0, 0];
    const queue: Command[][] = [[], []];
    for (let t = 0; t < 1200; t++) {
      const commands: Command[] = [];
      for (const fighter of [PLAYER, DUMMY]) {
        if ((wait[fighter]! -= 1) > 0) continue;
        const { facing } = sim.state.fighters[fighter]!;
        const list = queue[fighter]!;
        const add = (fwd: Sign, z: Sign, ...buttons: Button[]): void => {
          list.push({ kind: 'input', fighter, x: (fwd * facing || 0) as Sign, z, buttons: mask(buttons) });
        };
        if (list.length === 0 && t < 900) {
          const button = BUTTON_ORDER[int(5)]!;
          const kind = int(5);
          if (kind === 0) add(0, 0, 'jump');
          else if (kind === 1) for (const x of [1, 0, 1] as const) add(x, 0);
          else if (kind === 2) for (const x of [-1, 0, -1] as const) add(x, 0, 'guard');
          else if (kind === 3) STEPS.qcf.forEach(([x, z], i) => add(x, z, ...(i === 2 ? [button] : [])));
          else if (kind === 4) STEPS.qcb.forEach(([x, z], i) => add(x, z, 'guard', ...(i === 2 ? [button] : [])));
          else add(0, 0, button);
          add(0, 0);
        }
        const next = list.shift();
        if (next) commands.push(next);
        wait[fighter] = list.length > 0 ? 1 : 1 + int(8);
      }
      const from = sim.events.length;
      sim.tick(1, commands); // It refuses a float.
      for (const e of sim.events.slice(from)) seen.add(e.name === 'dash_started' && e.detail.air === true ? 'air dash' : e.name);
      for (const f of sim.state.fighters) {
        const box = pushBox(f, both);
        const ok = f.pos.y >= 0 && (!f.grounded || (f.pos.y === 0 && f.airDashesUsed === 0 && f.airDashTicks === 0))
          && (f.airDashTicks === 0 || f.status === 'air') && f.airDashesUsed <= AIR_DASH.max && (f.move !== null) === (f.status === 'move')
          && (f.status === 'thrown' || (box.x0 >= 0 && box.x1 <= ROOM));
        if (!ok) throw new Error(`seed ${seed}, tick ${t}: ${JSON.stringify({ ...f, input: undefined })}`);
      }
    }
    return { sim, seen };
  }

  it.each([1, 2, 3, 4])('random: seed %i', (seed) => {
    const { sim, seen } = play(seed);
    for (const f of sim.state.fighters) expect(f).toMatchObject({ status: 'neutral', grounded: true, airDashTicks: 0, move: null });
    // Each dash in the air has one end.
    expect(sim.all('air_dash_ended')).toHaveLength(sim.all('dash_started').filter((e) => e.detail.air === true).length);
    for (const name of ['warped', 'air dash', 'projectile_ended', 'hit']) expect([...seen]).toContain(name);
  });
});

describe('determinism', () => {
  it('two runs with the same inputs give the same hash on each tick, with each of the five rules in the run', () => {
    const run = (): Sim => {
      const sim = new Sim({ gap: 6000 });
      sim.motion('qcf', 'mk'); // Rule 3.
      sim.until(() => sim.f.status !== 'move', 'the end of the glide');
      sim.motion('qcb', 'lp'); // Rule 4.
      sim.until(() => sim.f.status !== 'move', 'the end of the warp');
      sim.press();
      sim.jump();
      sim.press('mp'); // Rule 5.
      sim.press();
      sim.until(() => sim.f.status === 'air', 'the end of the air recovery');
      sim.taps(1); // Rule 6.
      sim.motion('qcf', 'lp'); // Rule 7.
      sim.press();
      sim.untilEvent('projectile_ended');
      sim.tick(120);
      return sim;
    };
    const [one, two] = [withHashes(run), withHashes(run)];
    expect(one.started()).toEqual(['m-glide', 'm-slip', 'm-swipe', 'm-dart']);
    expect(one.all('warped')).toHaveLength(1);
    expect(one.dashEnds()).toEqual(['move']);
    expect(one.all('move_ended', PLAYER).map((e) => e.detail.reason).slice(0, 3)).toEqual(['done', 'done', 'done']);
    expect(one.hashes).toEqual(two.hashes);
    expect(one.events).toEqual(two.events);
  });
});
