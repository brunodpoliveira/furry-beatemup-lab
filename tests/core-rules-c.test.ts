// The rules 8 and 9 of the roster styles (docs/styles/CORE-RULES.md, sections 10 and 11): the timed buff and the flight.
// The moves are `buffMoves` of the test bundle. Two tests of the rules 3 and 5 are here too, because they need a buff.
import { describe, expect, it } from 'vitest';
import { checkContent } from '../src/content/check.ts';
import type { Button, ContentBundle, Move } from '../src/content/schema.ts';
import {
  applyHit, BUTTON_ORDER, createGame, createRng, DUMMY, inputCommand, makeContext, nextInt, PLAYER, pushBox, step,
  type Command, type Facing, type FighterState, type GameEvent, type GameState, type Sign, type StepContext,
} from '../src/core/index.ts';
import { buffBundle, rosterMoves, testBundle, testFighter, testHit, testMove } from './helpers/bundle.ts';
import { noteState, withHashes } from './helpers/state-check.ts';

const AIR_DASH = { speed: 1100, backSpeed: 950, ticks: 9, max: 2 };
const ctx = makeContext(buffBundle());
const { rules } = ctx.content;
const { gravity, walkSpeedX, dashSpeed, dashTicks, backdashSpeed, backdashTicks, jumpSpeedX } = rules.movement;
const ROOM = rules.room.lengthTmm;
const HALF_BODY = 2250;
const FAR = 45000;

const move = (id: string): Move => ctx.moveById.get(id)!;
const FLIGHT = move('b-soar').buff!.flight!;
const FLIGHT_TICKS = move('b-soar').buff!.ticks;
const mask = (buttons: readonly Button[]): number => buttons.reduce((m, b) => m | (1 << BUTTON_ORDER.indexOf(b)), 0);

/** The test context with a change of one move, and with other fighters. */
function withMove(id: string, change: Partial<Move>, fighters?: ContentBundle['fighters']): StepContext {
  return makeContext(buffBundle((m) => (m.id === id ? { ...m, ...change } : m), fighters));
}

const largeFox = [testFighter('fox', { bodyType: 'large' }), testFighter('dummy')];
const largeDummy = [testFighter('fox'), testFighter('dummy', { bodyType: 'large' })];
/** The grabs of the roster moves too. Only `ready` starts them. */
const withRoster = makeContext({ ...buffBundle(), moves: [...ctx.content.moves, ...rosterMoves()] });

const STEPS = {
  qcf: [[0, 1], [1, 1], [1, 0]],
  qcb: [[0, 1], [-1, 1], [-1, 0]],
  rise: [[1, 0], [0, 1], [1, 1]],
} as const satisfies Record<string, readonly (readonly [Sign, Sign])[]>;

/** The player plays real inputs through `step`. The dummy stands `gap` in front of it, and `ready` gives a fighter a move. */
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
   * A motion with GRD held on the floor, so the facing stays. It ends on frame 1 of the move, with the stick free again.
   * The walk of the motion does not count: the move starts at the place where the motion started.
   */
  motion(name: keyof typeof STEPS, button: Button): void {
    const { grounded, pos } = this.f;
    const lock: Button[] = grounded ? ['guard'] : [];
    STEPS[name].forEach(([fwd, z], i) => this.hold(fwd, z, ...lock, ...(i === 2 ? [button] : [])));
    expect(this.f.move?.frame).toBe(1);
    if (grounded) this.f.pos = { ...pos };
    inputCommand(this.state, this.f, { kind: 'input', fighter: PLAYER, x: 0, z: 0, buttons: 0 }, this.ctx, this.events);
  }

  taps(fwd: 1 | -1, ...buttons: Button[]): void {
    for (const x of [fwd, 0, fwd] as const) this.hold(x, 0, ...buttons);
  }

  until(done: () => boolean, what: string, cap = 400): void {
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

  /** The fighter has the buff of this move, with these ticks left. No event comes. */
  give(f: FighterState, moveId: string, ticksLeft = 100): this {
    f.buff = { move: this.ctx.content.moves.findIndex((m) => m.id === moveId), ticksLeft, style: -1 };
    return this;
  }

  /** The fighter is on the last startup frame of this move. Its first active frame plays on the next tick. */
  ready(moveId: string, f = this.dummy): this {
    const frame = this.ctx.moveById.get(moveId)!.startup;
    Object.assign(f, { status: 'move', statusTicks: frame, move: { moveId, frame, result: 'whiff', hitLog: [], landedAtFrame: 0, armorLeft: 0, buttons: [], openGroups: [] } });
    return this;
  }

  /** The flight of `b-soar`, on its first tick. */
  soar(): this {
    this.motion('rise', 'mk');
    this.untilEvent('buff_started');
    return this;
  }

  /** The flight, with a free fighter. */
  fly(): this {
    this.soar();
    this.until(() => this.f.status === 'air', 'a free fighter in flight');
    return this;
  }

  all(name: GameEvent['name'], fighter?: number): GameEvent[] {
    return this.events.filter((e) => e.name === name && (fighter === undefined || e.detail.fighter === fighter));
  }

  one(name: GameEvent['name'], fighter?: number): GameEvent {
    const found = this.all(name, fighter);
    expect(found, name).toHaveLength(1);
    return found[0]!;
  }

  damages(): unknown[] {
    return this.all('hit').map((e) => e.detail.damage);
  }

  /** The reasons of the ends of the buffs, in their order. */
  ends(): unknown[] {
    return this.all('buff_ended').map((e) => e.detail.reason);
  }
}

/** The names of these events, in their order. */
const order = (sim: Sim, ...names: GameEvent['name'][]): string[] => sim.events.filter((e) => names.includes(e.name)).map((e) => e.name);

const problems = (bundle: ContentBundle): string => checkContent({ ...bundle }).problems.map((p) => p.message).join('\n');
const checkWith = (id: string, change: object): string => problems(buffBundle((m) => (m.id === id ? ({ ...m, ...change } as Move) : m)));

describe('the tests of the rules 3 and 5 that wait for a buff', () => {
  it('rule 3, test 1: the content check accepts a move of the type "self" with only a buff', () => {
    expect(move('b-focus')).toMatchObject({ type: 'self', selfMotion: [] });
    expect(move('b-focus').warp).toBeUndefined();
    expect(problems(buffBundle())).toBe('');
    expect(checkWith('b-focus', { buff: undefined })).toMatch(/b-focus: the type "self" needs a self motion or a warp or a buff/);
  });

  it('rule 5, test 5: in flight, an air normal ends, and the flight goes on', () => {
    const sim = new Sim().fly();
    const { y } = sim.f.pos;
    sim.press('mp');
    sim.press();
    sim.until(() => sim.f.status === 'air', 'the end of the air normal');
    expect(sim.all('move_ended').at(-1)!.detail).toEqual({ fighter: PLAYER, moveId: 'm-swipe', frames: 18, reason: 'done' });
    expect(sim.f).toMatchObject({ grounded: false, pos: { y }, chainUsed: [] });
    expect(sim.f.buff).not.toBeNull();
    sim.press('mp');
    expect(sim.f.move?.moveId).toBe('m-swipe');
    expect(sim.all('landed')).toEqual([]);
  });
});

describe('rule 8, the timed buff: the tests of the design', () => {
  it('rule 8, test 1: a hit gives one `buff_started`, and a guarded hit gives none', () => {
    const sim = new Sim({ gap: 6000 });
    sim.motion('qcb', 'hp');
    const hit = sim.untilEvent('hit');
    expect(sim.one('buff_started')).toMatchObject({ time: hit.time, detail: { fighter: PLAYER, moveId: 'b-fang', ticks: 90, style: null } });
    expect(sim.f.buff).toEqual({ move: ctx.content.moves.indexOf(move('b-fang')), ticksLeft: 90, style: -1 });
    sim.until(() => sim.f.status === 'neutral', 'the end of the move');
    // The hit that starts the buff does not have it. The second hit has it, and does not start it again.
    expect(sim.damages()).toEqual([50, 60]);
    expect(sim.all('buff_started')).toHaveLength(1);

    const guarded = new Sim({ gap: 6000 });
    guarded.tick(2, [{ kind: 'set-dummy-mode', mode: 'guard-all' }]);
    guarded.motion('qcb', 'hp');
    guarded.until(() => guarded.f.status === 'neutral' || guarded.f.status === 'guard', 'the end of the move');
    expect(guarded.all('guarded')).toHaveLength(2);
    expect(guarded.all('buff_started')).toEqual([]);
    expect(guarded.f.buff).toBeNull();
  });

  it('rule 8, test 2: with 1200 permille, a hit of 50 does 60 as the first hit, and 48 as the fourth', () => {
    const sim = new Sim({ gap: 6000 });
    sim.give(sim.f, 'b-focus');
    const damage = [1, 2, 3, 4].map(() => {
      const before = sim.dummy.health;
      applyHit(sim.state, sim.f, sim.dummy, move('t-jab'), testHit({ damage: 50 }), { x: sim.f.pos.x, attackerStops: true }, ctx, [], []);
      return before - sim.dummy.health;
    });
    expect(damage).toEqual([60, 60, 54, 48]);
  });

  it('rule 8, test 3: it works for its ticks, and ends one time with the reason "time"', () => {
    const sim = new Sim();
    sim.motion('qcf', 'hk');
    const start = sim.untilEvent('buff_started');
    expect(start).toMatchObject({ time: sim.one('move_active').time, detail: { moveId: 'b-focus', ticks: 60 } });
    sim.tick(60);
    // The last full tick.
    expect(sim.f.buff).toMatchObject({ ticksLeft: 0 });
    expect(sim.ends()).toEqual([]);
    sim.tick();
    expect(sim.f.buff).toBeNull();
    sim.tick(100);
    expect(sim.one('buff_ended')).toMatchObject({ time: start.time + 61, detail: { fighter: PLAYER, moveId: 'b-focus', reason: 'time' } });
  });

  it.each([['another move', 'b-fang'], ['the same move', 'b-focus']])('rule 8, test 4: a new buff takes the place of the buff of %s', (_, old) => {
    const sim = new Sim();
    sim.give(sim.f, old, 100);
    sim.motion('qcf', 'hk');
    const start = sim.untilEvent('buff_started');
    expect(sim.one('buff_ended')).toMatchObject({ time: start.time, detail: { moveId: old, reason: 'replaced' } });
    expect(order(sim, 'buff_started', 'buff_ended')).toEqual(['buff_ended', 'buff_started']);
    expect(sim.f.buff).toMatchObject({ move: ctx.content.moves.indexOf(move('b-focus')), ticksLeft: 60 });
  });

  it('rule 8, test 5: a freeze of 30 ticks does not change the ticks that are left', () => {
    const sim = new Sim();
    sim.give(sim.f, 'b-focus', 50);
    sim.state.freeze = 30;
    sim.tick(30);
    expect(sim.f.buff).toMatchObject({ ticksLeft: 50 });
    sim.tick();
    expect(sim.f.buff).toMatchObject({ ticksLeft: 49 });
  });

  it.each([1, -1] as const)('rule 8, test 6: with 1100 permille, the fighter walks 10 percent farther in 60 ticks, facing %i', (facing) => {
    const walked = (buff: boolean): { x: number; z: number } => {
      const sim = new Sim({ facing });
      if (buff) sim.give(sim.f, 'b-focus', 100);
      const from = { ...sim.f.pos };
      sim.hold(1, 0);
      sim.tick(39);
      return { x: sim.f.pos.x - from.x, z: sim.f.pos.z - from.z };
    };
    expect(walked(false)).toEqual({ x: facing * 40 * walkSpeedX, z: 0 });
    expect(walked(true)).toEqual({ x: facing * 40 * 440, z: 0 });
    const sim = new Sim({ facing });
    sim.give(sim.f, 'b-focus', 100);
    sim.hold(1, 0);
    sim.tick(59);
    expect(Math.abs(sim.f.pos.x - 60000) * 10).toBe(60 * walkSpeedX * 11);
  });
});

describe('rule 8, the timed buff: the edge cases', () => {
  it('rule 8, guard: a guarded first hit gives no buff, and the first hit with no guard after it does', () => {
    const sim = new Sim({ gap: 6000 });
    sim.tick(2, [{ kind: 'set-dummy-mode', mode: 'guard-all' }]);
    sim.motion('qcb', 'hp');
    sim.untilEvent('guarded');
    sim.tick(1, [{ kind: 'set-dummy-mode', mode: 'stand' }]);
    const hit = sim.untilEvent('hit');
    expect(sim.all('guarded')).toHaveLength(1);
    expect(sim.one('buff_started').time).toBe(hit.time);
  });

  it('rule 8, guard: a guard does not end the buff of the target', () => {
    const sim = new Sim({ gap: 6000 });
    sim.tick(2, [{ kind: 'set-dummy-mode', mode: 'guard-all' }]);
    sim.give(sim.dummy, 'b-focus');
    sim.press('lp');
    sim.untilEvent('guarded');
    sim.tick(30);
    expect(sim.dummy.buff).not.toBeNull();
    expect(sim.ends()).toEqual([]);
  });

  it('rule 8, chip: the buff scales it', () => {
    for (const [buff, chip] of [[false, 5], [true, 6]] as const) {
      const sim = new Sim({ gap: 6000 });
      sim.tick(2, [{ kind: 'set-dummy-mode', mode: 'guard-all' }]);
      if (buff) sim.give(sim.f, 'b-focus');
      sim.motion('qcb', 'hp');
      expect(sim.untilEvent('guarded').detail.chip).toBe(chip);
    }
  });

  it('rule 8, grab: with "hold", the buff starts with the hold, and the hold hits have it', () => {
    const sim = new Sim({ gap: 6000 });
    sim.press('lk', 'mk');
    const start = sim.untilEvent('buff_started');
    expect(start.time).toBe(sim.one('grab_connected').time);
    expect(order(sim, 'grab_connected', 'buff_started')).toEqual(['grab_connected', 'buff_started']);
    // The damage of the connection comes before the buff.
    expect(sim.dummy.health).toBe(1000 - 50);
    sim.untilEvent('grab_ended');
    expect(sim.damages()).toEqual([60, 54]);
    // The time counts in the wait of the attacker: one tick for each tick after the start.
    expect(sim.f.buff).toMatchObject({ ticksLeft: 80 - (sim.state.tick - 1 - start.time) });
  });

  it('rule 8, grab: a miss gives no buff, and a buff that runs scales the damage of the connection', () => {
    const miss = new Sim();
    miss.press('lk', 'mk');
    miss.untilEvent('grab_missed');
    miss.tick(30);
    expect(miss.all('buff_started')).toEqual([]);

    const sim = new Sim({ gap: 6000 });
    sim.give(sim.f, 'b-focus');
    sim.press('lp', 'lk');
    sim.untilEvent('grab_connected');
    expect(sim.dummy.health).toBe(1000 - 120);
  });

  it('rule 8, grab: "on hit, grab" starts the buff with its hold', () => {
    const grab: Move['grab'] = { damage: 0, holdTicks: 30, attackerWaits: true, throw: { vx: 300, vy: 600 } };
    const context = withMove('b-fang', { grab, hits: [testHit({ fromFrame: 7, toFrame: 8, damage: 50, push: 0, grabs: true })], buff: { ...move('b-fang').buff!, on: 'hold' } });
    expect(problems(context.content)).toBe('');
    const sim = new Sim({ gap: 6000, context });
    sim.motion('qcb', 'hp');
    sim.untilEvent('buff_started');
    expect(order(sim, 'hit', 'grab_connected', 'buff_started')).toEqual(['hit', 'grab_connected', 'buff_started']);
  });

  it('rule 8, grab: a fighter in a hold keeps its buff, and the time counts', () => {
    const sim = new Sim({ gap: 6000 });
    sim.give(sim.f, 'b-focus', 90).ready('t-throw');
    sim.tick(11);
    expect(sim.f.status).toBe('thrown');
    expect(sim.f.buff).toMatchObject({ ticksLeft: 79 });
  });

  it('rule 8, grab: each place of the attacker gives the same damage when the buff ends in the hold', () => {
    // The hold hits come on the hold ticks 10 and 20.
    for (const ticksLeft of [8, 9, 10, 18, 19, 20, 21]) {
      const [first, second] = [PLAYER, DUMMY].map((place) => {
        const sim = new Sim({ gap: 6000 });
        const attacker = sim.state.fighters[place]!;
        sim.ready('b-clinch', attacker);
        sim.tick();
        expect(sim.all('grab_connected')).toHaveLength(1);
        sim.give(sim.state.fighters[place]!, 'b-focus', ticksLeft);
        sim.untilEvent('grab_ended');
        return sim.damages();
      });
      expect(first).toEqual(second);
      expect(first).toEqual([ticksLeft >= 10 ? 60 : 50, ticksLeft >= 20 ? 54 : 45]);
    }
  });

  it('rule 8, armor: an armored hit starts a buff with "hit", and it does not end the buff of the target', () => {
    const sim = new Sim({ gap: 6000, context: withMove('b-fang', { strength: 'light' }, largeDummy) });
    sim.give(sim.dummy, 'b-focus');
    sim.motion('qcb', 'hp');
    expect(sim.untilEvent('hit').detail).toMatchObject({ armor: true });
    expect(sim.one('buff_started').detail).toMatchObject({ fighter: PLAYER, moveId: 'b-fang' });
    expect(sim.dummy.buff).not.toBeNull();
  });

  it('rule 8, hit stop: its ticks do not count', () => {
    const sim = new Sim();
    sim.give(sim.f, 'b-focus', 50);
    sim.f.hitStop = 12;
    sim.tick(12);
    expect(sim.f.buff).toMatchObject({ ticksLeft: 50 });
    sim.tick();
    expect(sim.f.buff).toMatchObject({ ticksLeft: 49 });
  });

  it('rule 8, the air: a move in a jump gives the buff, and the landing does not end it', () => {
    const sim = new Sim().jump();
    sim.motion('qcf', 'hk');
    expect(sim.untilEvent('buff_started').detail.moveId).toBe('b-air-focus');
    sim.untilEvent('landed');
    expect(sim.f.buff).not.toBeNull();
    expect(sim.ends()).toEqual([]);
  });

  it('rule 8, knockdown: a launch and a knockdown do not end a plain buff', () => {
    const sim = new Sim({ gap: 5000 });
    sim.give(sim.f, 'b-focus', 300).ready('t-upper');
    sim.tick();
    expect(sim.f.status).toBe('launched');
    sim.untilEvent('got_up');
    expect(sim.f.buff).not.toBeNull();
    expect(sim.ends()).toEqual([]);
  });

  it('rule 8, start: a miss and a hit in the startup give no buff', () => {
    const miss = new Sim();
    miss.motion('qcb', 'hp');
    miss.tick(60);
    expect(miss.all('buff_started')).toEqual([]);

    const sim = new Sim({ gap: 6000 });
    sim.motion('qcf', 'hk');
    sim.ready('t-jab');
    sim.tick(60);
    expect(sim.all('hit')).toHaveLength(1);
    expect(sim.all('buff_started')).toEqual([]);
  });

  it('rule 8, trade: two fighters that hit each other on one tick both hit, and the buff starts', () => {
    const sim = new Sim({ gap: 6000 }).ready('t-jab');
    sim.ready('b-fang', sim.f);
    sim.tick();
    expect(sim.all('hit')).toHaveLength(2);
    expect(sim.f.status).toBe('hitstun');
    expect(sim.one('buff_started').detail.fighter).toBe(PLAYER);
  });

  it('rule 8, shots: a shot starts the buff after its fighter left the move', () => {
    const sim = new Sim({ gap: 20000 });
    sim.motion('qcb', 'mk');
    sim.until(() => sim.f.move === null, 'the end of the move');
    expect(sim.all('hit')).toEqual([]);
    const hit = sim.untilEvent('hit');
    expect(hit.detail.damage).toBe(50);
    expect(sim.one('buff_started')).toMatchObject({ time: hit.time, detail: { fighter: PLAYER, moveId: 'b-dart' } });
  });

  it.each([['starts', null, 'b-focus', 60], ['ends', 'b-focus', null, 50]] as const)(
    'rule 8, shots: a buff that %s in the flight of the shot counts at the tick of the hit', (_, before, after, damage) => {
      const sim = new Sim({ gap: 20000 });
      if (before) sim.give(sim.f, before);
      sim.motion('qcf', 'lp');
      sim.untilEvent('projectile_spawned');
      if (after) sim.give(sim.f, after);
      else sim.f.buff = null;
      expect(sim.untilEvent('hit').detail.damage).toBe((damage / 50) * 70);
    });

  it('rule 8, beam: its first hit starts the buff one time, and its later hits have it', () => {
    const sim = new Sim({ gap: 10000 });
    sim.motion('qcb', 'hk');
    sim.untilEvent('beam_ended');
    expect(sim.damages()).toEqual([50, 60, 54]);
    expect(sim.one('buff_started').time).toBe(sim.all('hit')[0]!.time);
  });

  it.each([['strike', 'b-fang'], ['beam', 'b-ray'], ['shot', 'b-dart']])('rule 8, crowd: two targets of one %s take the same damage, and one buff starts', (_, id) => {
    const sim = new Sim({ gap: 6000 });
    sim.state.fighters.push({ ...structuredClone(sim.dummy), id: 2 });
    sim.state.fighters[2]!.pos.z += 2600;
    sim.ready(id, sim.f);
    sim.untilEvent('hit');
    expect(sim.damages()).toEqual([50, 50]);
    expect(sim.all('buff_started')).toHaveLength(1);
  });

  it('rule 8, speed: it scales the dash and the back dash, and GRD still slows the walk', () => {
    const dash = new Sim();
    dash.give(dash.f, 'b-focus');
    dash.taps(1);
    const from = dash.f.pos.x - 1008;
    expect(dashSpeed).toBe(917);
    dash.tick(dashTicks - 1);
    expect(dash.f).toMatchObject({ status: 'neutral', pos: { x: from + dashTicks * 1008 } });

    const back = new Sim();
    back.give(back.f, 'b-focus');
    back.taps(-1, 'guard');
    const start = back.f.pos.x + 880;
    expect(backdashSpeed).toBe(800);
    back.tick(backdashTicks - 1);
    expect(back.f.pos.x).toBe(start - backdashTicks * 880);

    const lock = new Sim();
    lock.give(lock.f, 'b-focus');
    lock.hold(-1, 0, 'guard');
    expect(lock.f).toMatchObject({ facing: 1, pos: { x: 60000 - 264 } });
  });

  it('rule 8, speed: a run has the speed of the buff only while the buff works', () => {
    const fighters = [testFighter('fox', { movement: { run: { jumpSpeedX: 900 } } }), testFighter('dummy')];
    const sim = new Sim({ context: makeContext(buffBundle(undefined, fighters)) });
    sim.f.pos.x = 10000;
    sim.taps(1);
    const speeds = Array.from({ length: 6 }, (_, i) => {
      if (i === 1) sim.give(sim.f, 'b-focus', 3);
      const { x } = sim.f.pos;
      sim.tick();
      return sim.f.pos.x - x;
    });
    // The buff has 3 ticks left, so it works on 3 ticks.
    expect(speeds).toEqual([917, 1008, 1008, 1008, 917, 917]);
  });

  it('rule 8, speed: it does not change a jump, a dash in the air or a self motion', () => {
    const jump = new Sim();
    jump.give(jump.f, 'b-focus');
    jump.hold(1, 0, 'jump');
    expect(jump.f.vel.x).toBe(jumpSpeedX);

    const dash = new Sim().jump();
    dash.give(dash.f, 'b-focus');
    dash.taps(1);
    expect(dash.f.vel.x).toBe(AIR_DASH.speed);

    const glide = new Sim();
    glide.give(glide.f, 'b-focus');
    glide.motion('qcf', 'mk');
    glide.untilEvent('move_ended');
    expect(glide.f.pos.x).toBe(60000 + 7 * 700);
  });

  it.each([
    ['a reset', { kind: 'training-reset', dummyPlace: 'center' }],
    ['a new fighter', { kind: 'select-fighter', fighter: DUMMY, fighterId: 'fox' }],
  ] as const)('rule 8, training: %s clears the buff with no event', (_, command) => {
    const sim = new Sim();
    sim.give(sim.f, 'b-focus').give(sim.dummy, 'b-focus');
    sim.tick(1, [command]);
    expect(sim.state.fighters.map((f) => f.buff)).toEqual([null, null]);
    expect(sim.ends()).toEqual([]);
  });

  it.each([
    ['0 ticks', 'b-focus', { buff: { on: 'active', ticks: 0, damagePermille: 1200 } }, /ticks/],
    ['an unknown start', 'b-focus', { buff: { on: 'guard', ticks: 9, damagePermille: 1200 } }, /buff\.on/],
    ['no effect', 'b-focus', { buff: { on: 'active', ticks: 9 } }, /b-focus: buff: it has no effect/],
    ['"hit" for a move with no hit', 'b-focus', { buff: { on: 'hit', ticks: 9, damagePermille: 1200 } }, /b-focus: buff: a move of the type "self" has no hit that starts it/],
    ['"hit" for a grab', 'b-clinch', { buff: { on: 'hit', ticks: 9, damagePermille: 1200 } }, /b-clinch: buff: a move of the type "grab" has no hit/],
    ['"hold" for a move with no grab', 'b-fang', { buff: { on: 'hold', ticks: 9, damagePermille: 1200 } }, /b-fang: buff: only a move with "grab" data has a hold/],
  ])('rule 8, content check: refuses %s', (_, id, change, message) => {
    expect(checkWith(id, change)).toMatch(message);
  });
});

describe('rule 9, flight: the tests of the design', () => {
  it('rule 9, test 1: after the first active frame, the fighter is in the air, and its height stays for 60 ticks', () => {
    const sim = new Sim().soar();
    expect(sim.f).toMatchObject({ grounded: false, vel: { x: 0, y: 0, z: 0 }, move: { frame: 11 } });
    const pos = { ...sim.f.pos };
    // 8 ticks of the jump arc.
    expect(pos.y).toBe(8 * 650 - (gravity >> 1) * 64);
    for (let i = 0; i < 60; i++) {
      sim.tick();
      expect(sim.f.pos).toEqual(pos);
    }
    expect(sim.f.status).toBe('air');
    expect(sim.one('buff_started')).toMatchObject({ detail: { fighter: PLAYER, moveId: 'b-soar', ticks: FLIGHT_TICKS } });
    expect(sim.one('move_ended').detail).toMatchObject({ moveId: 'b-soar', reason: 'done', frames: 19 });
  });

  it('rule 9, test 2: the stick up brings the fighter to the highest place, and it stops there', () => {
    const sim = new Sim().fly();
    const { y } = sim.f.pos;
    sim.hold(0, -1);
    expect(sim.f.pos.y).toBe(y + FLIGHT.speedY);
    sim.until(() => sim.f.pos.y >= FLIGHT.maxYTmm, 'the highest place');
    sim.tick(20);
    expect(sim.f).toMatchObject({ pos: { y: FLIGHT.maxYTmm }, vel: { y: 0 } });
  });

  it('rule 9, test 3: the stick down to the floor gives one landing, and the flight ends', () => {
    const sim = new Sim().fly();
    sim.hold(0, 1);
    const landed = sim.untilEvent('landed');
    expect(sim.one('buff_ended')).toMatchObject({ time: landed.time, detail: { fighter: PLAYER, moveId: 'b-soar', reason: 'landing' } });
    expect(order(sim, 'buff_ended', 'landed')).toEqual(['buff_ended', 'landed']);
    expect(sim.f).toMatchObject({ status: 'neutral', grounded: true, buff: null, pos: { y: 0 }, vel: { x: 0, y: 0 } });
    sim.press();
    sim.tick(30);
    expect(sim.all('landed')).toHaveLength(1);
  });

  it('rule 9, test 4: at the end of the time, the fighter falls', () => {
    const sim = new Sim().soar();
    const { y } = sim.f.pos;
    const start = sim.one('buff_started').time;
    sim.tick(FLIGHT_TICKS);
    expect(sim.f.pos.y).toBe(y);
    expect(sim.ends()).toEqual([]);
    sim.tick();
    expect(sim.one('buff_ended')).toMatchObject({ time: start + FLIGHT_TICKS + 1, detail: { reason: 'time' } });
    expect(sim.f).toMatchObject({ status: 'air', pos: { y: y - (gravity >> 1) }, vel: { y: -gravity } });
    sim.untilEvent('landed');
    expect(sim.ends()).toEqual(['time']);
  });

  it('rule 9, test 5: a heavy hit ends the flight, and the fighter flies as after each air hit', () => {
    const sim = new Sim({ gap: 6000 }).fly().ready('t-hook');
    sim.tick();
    expect(sim.one('hit').detail).toMatchObject({ attacker: DUMMY, target: PLAYER });
    expect(sim.one('buff_ended').detail).toEqual({ fighter: PLAYER, moveId: 'b-soar', reason: 'hit' });
    expect(sim.one('launched').detail).toEqual({ target: PLAYER, vx: -300, vy: rules.hit.airHitSpeedY });
    expect(sim.f).toMatchObject({ status: 'launched', buff: null });
    sim.until(() => sim.f.status === 'neutral', 'the getup');
    expect(sim.ends()).toEqual(['hit']);
  });

  it('rule 9, test 6: a press of JMP ends the flight, and gives no jump', () => {
    const sim = new Sim().fly();
    const { y } = sim.f.pos;
    sim.press('jump');
    expect(sim.one('buff_ended').detail.reason).toBe('input');
    expect(sim.f).toMatchObject({ status: 'air', airJumpsUsed: 0, pos: { y: y - (gravity >> 1) } });
    sim.untilEvent('landed');
    expect(sim.all('jumped')).toEqual([]);
  });
});

describe('rule 9, flight: the edge cases', () => {
  it.each([1, -1] as const)('rule 9, the stick: it moves and turns the fighter, and the depth stays, facing %i', (facing) => {
    const sim = new Sim({ facing }).fly();
    const from = { ...sim.f.pos };
    sim.hold(1, -1);
    expect(sim.f.pos).toEqual({ x: from.x + facing * FLIGHT.speedX, y: from.y + FLIGHT.speedY, z: from.z });
    expect(sim.all('facing_changed')).toEqual([]);
    sim.hold(-1, 0);
    expect(sim.one('facing_changed').detail).toEqual({ fighter: PLAYER, facing: -facing });
    expect(sim.f.pos.x).toBe(from.x);
    sim.press();
    sim.tick(5);
    expect(sim.f.pos.x).toBe(from.x);
  });

  it('rule 9, guard: GRD locks the facing, and does not guard', () => {
    const sim = new Sim({ gap: 6000 }).fly();
    const { x } = sim.f.pos;
    sim.hold(-1, 0, 'guard');
    expect(sim.f).toMatchObject({ facing: 1, status: 'air', pos: { x: x - FLIGHT.speedX } });
    sim.ready('t-hook');
    sim.tick();
    expect(sim.all('guarded')).toEqual([]);
    expect(sim.ends()).toEqual(['hit']);
  });

  it('rule 9, grab: a grab in the air takes the fighter, and the flight ends', () => {
    const sim = new Sim({ gap: 9000, context: withRoster }).fly().ready('r-catch');
    sim.tick();
    expect(sim.one('grab_connected').detail).toMatchObject({ attacker: DUMMY, target: PLAYER });
    expect(sim.f).toMatchObject({ status: 'thrown', buff: null });
    expect(sim.ends()).toEqual(['hit']);
  });

  it('rule 9, grab: an attacker in flight that waits for its hold stays at its place', () => {
    const sim = new Sim({ gap: 6000, context: withRoster }).fly();
    sim.lift(sim.dummy, sim.f.pos.y).ready('r-sky-lock', sim.f);
    sim.tick();
    expect(sim.all('grab_connected')).toHaveLength(1);
    const pos = { ...sim.f.pos };
    sim.untilEvent('grab_ended');
    expect(sim.f.pos).toEqual(pos);
    expect(sim.ends()).toEqual([]);
  });

  it('rule 9, armor: an armored hit does not end the flight', () => {
    const sim = new Sim({ gap: 6000, context: makeContext(buffBundle(undefined, largeFox)) }).fly().ready('t-jab');
    const { y } = sim.f.pos;
    sim.tick();
    expect(sim.one('hit').detail).toMatchObject({ target: PLAYER, armor: true });
    sim.tick(30);
    expect(sim.f).toMatchObject({ status: 'air', pos: { y } });
    expect(sim.ends()).toEqual([]);
  });

  it.each(['hit stop', 'freeze'] as const)('rule 9, %s: the fighter does not move, and the time does not count', (kind) => {
    const sim = new Sim().fly();
    sim.hold(1, -1);
    const { pos, buff } = structuredClone(sim.f);
    if (kind === 'freeze') sim.state.freeze = 20;
    else sim.f.hitStop = 20;
    sim.tick(20);
    expect(sim.f).toMatchObject({ pos, buff });
    sim.tick();
    expect(sim.f.pos).toEqual({ x: pos.x + FLIGHT.speedX, y: pos.y + FLIGHT.speedY, z: pos.z });
  });

  it('rule 9, air dash: a fighter in flight can dash, and the flight goes on after it', () => {
    const sim = new Sim().fly();
    const { y } = sim.f.pos;
    sim.taps(1);
    expect(sim.one('dash_started').detail).toMatchObject({ air: true });
    const { x } = sim.f.pos;
    sim.press();
    sim.tick(AIR_DASH.ticks - 2);
    expect(sim.one('air_dash_ended').detail.reason).toBe('time');
    expect(sim.f.pos).toMatchObject({ x: x + (AIR_DASH.ticks - 1) * AIR_DASH.speed, y });
    sim.tick(20);
    expect(sim.f.pos).toMatchObject({ x: x + (AIR_DASH.ticks - 1) * AIR_DASH.speed, y });
    expect(sim.ends()).toEqual([]);
  });

  it('rule 9, air jump: the flight does not use one, so the next press of JMP gives it', () => {
    const sim = new Sim().fly();
    sim.press('jump');
    sim.press();
    sim.press('jump');
    expect(sim.one('jumped').detail.kind).toBe('air');
    expect(sim.f.airJumpsUsed).toBe(1);
  });

  it('rule 9, JMP: a press from before the flight does not end it', () => {
    const sim = new Sim();
    sim.motion('rise', 'mk');
    sim.untilFrame(8);
    sim.press('jump');
    sim.untilEvent('buff_started');
    sim.tick(30);
    expect(sim.ends()).toEqual([]);
    expect(sim.all('jumped')).toEqual([]);
  });

  it('rule 9, JMP: in an air move with a jump cancel, it ends the flight and not the move', () => {
    const cancels: Move['cancels'] = [{ into: 'jump', on: ['hit'], fromFrame: 5, toFrame: 18 }];
    const sim = new Sim({ gap: 5500, context: withMove('m-swipe', { cancels }) }).fly();
    sim.press('mp');
    sim.untilEvent('hit');
    sim.until(() => sim.f.hitStop === 0, 'the end of the hit stop');
    sim.press('jump');
    expect(sim.ends()).toEqual(['input']);
    expect(sim.f.move?.moveId).toBe('m-swipe');
    expect(sim.all('jumped')).toEqual([]);
  });

  it('rule 9, a move: with no self motion, the fighter stays at its place, also with the stick held', () => {
    const sim = new Sim().fly();
    sim.hold(1, -1);
    sim.hold(1, -1, 'mp');
    const pos = { ...sim.f.pos };
    sim.tick(12);
    expect(sim.f.move?.moveId).toBe('m-swipe');
    expect(sim.f.pos).toEqual(pos);
  });

  it.each([1, -1] as const)('rule 9, a move: its self motion moves the fighter for its frames, facing %i', (facing) => {
    const sim = new Sim({ facing }).fly();
    sim.f.pos.y = 12000;
    sim.motion('qcf', 'lk');
    const { x, y } = sim.f.pos;
    sim.until(() => sim.f.move === null, 'the end of the move');
    expect(sim.f.pos).toMatchObject({ x: x + facing * 6 * 500, y: y - 6 * 300 });
    expect(sim.f.status).toBe('air');
    expect(sim.ends()).toEqual([]);
  });

  it('rule 9, a move: a self motion down to the floor lands, and the move ends as at each landing', () => {
    const sim = new Sim().fly();
    sim.f.pos.y = 2200;
    sim.motion('qcf', 'lk');
    sim.untilEvent('landed');
    expect(sim.ends()).toEqual(['landing']);
    sim.until(() => sim.f.move === null, 'the end of the move');
    expect(sim.all('move_ended').at(-1)!.detail).toMatchObject({ moveId: 'b-swoop', reason: 'land' });
    expect(sim.f.status).toBe('neutral');
  });

  it('rule 9, hang: a hit in the air does not move a fighter in flight', () => {
    const sim = new Sim({ gap: 5500 }).fly();
    sim.lift(sim.dummy, sim.f.pos.y);
    sim.press('mp');
    const pos = { ...sim.f.pos };
    sim.untilEvent('hit');
    expect(sim.f.hangTicks).toBe(0);
    sim.tick(15);
    expect(sim.f.pos).toEqual(pos);
  });

  it.each([['the air recovery', {}, 100, 'done'], ['the landing after the flight', { airRecovery: 40 }, 6, 'land']] as const)(
    'rule 9, advantage: it counts to %s', (_, change, ticksLeft, reason) => {
      const sim = new Sim({ gap: 5500, context: withMove('m-swipe', change) }).fly();
      sim.f.buff!.ticksLeft = ticksLeft;
      sim.press('mp');
      sim.press();
      const { advantage } = sim.untilEvent('hit').detail;
      sim.until(() => sim.f.move === null, 'the end of the move');
      const end = sim.all('move_ended', PLAYER).at(-1)!;
      expect(end.detail.reason).toBe(reason);
      sim.until(() => sim.dummy.status === 'neutral', 'the end of the stun');
      expect(advantage).toBe(sim.all('status_changed', DUMMY).at(-1)!.time - (end.time + 1));
    });

  it('rule 9, push: the fighter goes over the opponent, and the opponent stays', () => {
    const sim = new Sim({ gap: 6000 }).fly();
    sim.hold(1, 0);
    sim.tick(30);
    expect(sim.f.pos.x).toBe(60000 + 31 * FLIGHT.speedX);
    expect(sim.dummy.pos.x).toBe(66000);
  });

  it('rule 9, walls: the room limit stops the fighter', () => {
    const sim = new Sim({ gap: -20000 }).fly();
    sim.f.pos.x = ROOM - HALF_BODY - 1000;
    sim.hold(1, 0);
    sim.tick(10);
    expect(sim.f.pos.x).toBe(ROOM - HALF_BODY);
  });

  it('rule 9, highest place: a fighter that is over it keeps its height, and the stick only brings it down', () => {
    const sim = new Sim().fly();
    sim.f.pos.y = 30000;
    sim.tick(5);
    sim.hold(0, -1);
    expect(sim.f.pos.y).toBe(30000);
    sim.hold(0, 1);
    expect(sim.f.pos.y).toBe(30000 - FLIGHT.speedY);
  });

  it('rule 9, replace: a plain buff takes the place of the flight, and the fighter falls', () => {
    const sim = new Sim().fly();
    sim.f.pos.y = 20000;
    sim.motion('qcf', 'hk');
    sim.until(() => sim.all('buff_started').length === 2, 'the second buff');
    const { y } = sim.f.pos;
    expect(sim.one('buff_ended').detail).toMatchObject({ moveId: 'b-soar', reason: 'replaced' });
    sim.tick();
    expect(sim.f.pos.y).toBe(y - (gravity >> 1));
  });

  it('rule 9, the end: a flight up does not go on as a jump, and the speed along the stage stays', () => {
    const sim = new Sim().fly();
    sim.hold(1, -1);
    const { y } = sim.f.pos;
    sim.hold(1, -1, 'jump');
    expect(sim.f).toMatchObject({ vel: { x: FLIGHT.speedX, y: -gravity }, pos: { y: y - (gravity >> 1) } });
  });

  it('rule 9, reset: the reset of the room ends the flight on the floor', () => {
    const sim = new Sim().fly();
    sim.tick(1, [{ kind: 'training-reset', dummyPlace: 'center' }]);
    expect(sim.f).toMatchObject({ status: 'neutral', grounded: true, buff: null, pos: { y: 0 } });
  });

  const soar = move('b-soar');
  it.each([
    ['a start on a hit', 'b-soar', { buff: { ...soar.buff, on: 'hit' } }, /b-soar: buff: a flight starts with "on": "active"/],
    ['no self motion', 'b-soar', { selfMotion: [] }, /b-soar: buff: a flight needs a self motion with vy above 0 before the first active frame/],
    ['a self motion on the first active frame', 'b-soar', { selfMotion: [{ fromFrame: 11, toFrame: 11, vx: 0, vy: 650 }] }, /b-soar: buff: a flight needs a self motion/],
    ['a landing before the first active frame', 'b-soar', { startup: 40 }, /b-soar: buff: the fighter is not over the floor on the first active frame 41/],
    ['a ground move that ends on landing', 'b-soar', { endsOnLanding: true }, /b-soar: buff: a fighter in flight does not land/],
    ['a speed of 0', 'b-soar', { buff: { ...soar.buff, flight: { ...FLIGHT, speedY: 0 } } }, /speedY/],
    ['an air move of the style with no air recovery', 't-air', { airRecovery: undefined }, /brawler: "t-air" needs an airRecovery, because "b-soar" gives a flight/],
  ])('rule 9, content check: refuses %s', (_, id, change, message) => {
    expect(checkWith(id, change)).toMatch(message);
  });

  it('rule 9, content check: the last frame that it accepts for the start is in the air in the core too', () => {
    // The jump arc of 650 up lasts 25 ticks, so it ends on frame 28.
    for (const [startup, message] of [[25, /^$/], [26, /^$/], [27, /not over the floor on the first active frame 28/]] as const) {
      expect(checkWith('b-soar', { startup })).toMatch(message);
      const sim = new Sim({ context: withMove('b-soar', { startup }) });
      sim.motion('rise', 'mk');
      sim.untilFrame(startup + 1);
      expect(sim.f.grounded).toBe(startup === 27);
    }
  });

  it('rule 9, content check: a style with no flight needs no air recovery', () => {
    expect(problems(testBundle())).toBe('');
    expect(problems(testBundle({ moves: [testMove({ id: 't-air', stance: 'air', endsOnLanding: true, cancels: [] })] }))).toBe('');
  });
});

describe('random play with two players keeps the invariants', () => {
  const both = makeContext(buffBundle(undefined, ['fox', 'dummy'].map((id) => testFighter(id, { movement: { airDash: AIR_DASH } }))));
  const flies = (f: FighterState): boolean => f.buff !== null && both.content.moves[f.buff.move]?.buff?.flight !== undefined;

  /** Each player does random jumps, taps, motions and buttons for 900 ticks. Then nobody presses a button for 400 ticks. */
  function play(seed: number): Sim {
    const sim = new Sim({ gap: 9000, context: both });
    sim.dummy.control = 'player';
    const rng = createRng(seed);
    const int = (max: number): number => nextInt(rng, 0, max);
    const wait = [0, 0];
    const queue: Command[][] = [[], []];
    for (let t = 0; t < 1300; t++) {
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
          const kind = int(7);
          if (kind === 0) add(0, 0, 'jump');
          else if (kind === 1) for (const x of [1, 0, 1] as const) add(x, 0);
          else if (kind === 2) STEPS.qcf.forEach(([x, z], i) => add(x, z, ...(i === 2 ? [button] : [])));
          else if (kind === 3) STEPS.qcb.forEach(([x, z], i) => add(x, z, 'guard', ...(i === 2 ? [button] : [])));
          else if (kind === 4 || kind === 5) STEPS.rise.forEach(([x, z], i) => add(x, z, 'guard', ...(i === 2 ? ['mk' as const] : [])));
          else if (kind === 6) add((int(2) - 1) as Sign, (int(2) - 1) as Sign);
          else add(0, 0, button);
          if (kind !== 6) add(0, 0);
        }
        const next = list.shift() ?? (t === 900 ? ({ kind: 'input', fighter, x: 0, z: 0, buttons: 0 } as const) : undefined);
        if (next) commands.push(next);
        wait[fighter] = list.length > 0 ? 1 : 1 + int(8);
      }
      if (t === 900) commands.push(...[PLAYER, DUMMY].map((fighter) => ({ kind: 'input', fighter, x: 0, z: 0, buttons: 0 }) as const));
      sim.tick(1, commands); // It refuses a float.
      for (const f of sim.state.fighters) {
        const box = pushBox(f, both);
        const ok = f.pos.y >= 0 && (!f.grounded || f.pos.y === 0) && (f.move !== null) === (f.status === 'move')
          && (f.buff === null || f.buff.ticksLeft >= 0)
          && (!flies(f) || (!f.grounded && f.hangTicks === 0 && (f.status === 'air' || f.status === 'move')))
          && (f.status === 'thrown' || (box.x0 >= 0 && box.x1 <= ROOM));
        if (!ok) throw new Error(`seed ${seed}, tick ${t}: ${JSON.stringify({ ...f, input: undefined })}`);
      }
    }
    return sim;
  }

  it.each([1, 2, 3, 4])('random: seed %i', (seed) => {
    const sim = play(seed);
    for (const f of sim.state.fighters) expect(f).toMatchObject({ status: 'neutral', grounded: true, buff: null, move: null });
    // Each buff has one end.
    expect(sim.all('buff_started').length).toBeGreaterThan(0);
    expect(sim.all('buff_ended')).toHaveLength(sim.all('buff_started').length);
    expect(sim.all('buff_started').map((e) => e.detail.moveId)).toContain('b-soar');
  });
});

describe('determinism', () => {
  it('two runs with the same inputs give the same hash on each tick, with a plain buff and a flight in the run', () => {
    const run = (): Sim => {
      const sim = new Sim({ gap: 6000 });
      sim.motion('qcb', 'hp');
      sim.until(() => sim.f.status !== 'move', 'the end of the strike');
      sim.motion('qcf', 'hk');
      sim.until(() => sim.f.status !== 'move', 'the end of the focus');
      sim.press();
      sim.motion('rise', 'mk');
      sim.until(() => sim.f.status === 'air', 'the flight');
      sim.hold(1, -1);
      sim.tick(20);
      sim.press('mp');
      sim.press();
      sim.until(() => sim.f.status === 'air', 'the end of the air normal');
      sim.press('jump');
      sim.press();
      sim.tick(120);
      return sim;
    };
    const [one, two] = [withHashes(run), withHashes(run)];
    expect(one.all('buff_started').map((e) => e.detail.moveId)).toEqual(['b-fang', 'b-focus', 'b-soar']);
    expect(one.ends()).toEqual(['replaced', 'replaced', 'input']);
    expect(one.hashes).toEqual(two.hashes);
    expect(one.events).toEqual(two.events);
  });
});
