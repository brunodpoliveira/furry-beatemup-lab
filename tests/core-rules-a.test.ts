// Rule 1 of the roster styles, the armor of a move (docs/styles/CORE-RULES.md, section 3), and the data shapes that only
// those styles use: grabs in the groups "special" and "hyper", grabs for the air and for both, a running grab, a beam in the
// group "special" and a special with the strength "light". The moves are `rosterMoves` of the test bundle.
import { describe, expect, it } from 'vitest';
import { checkContent } from '../src/content/check.ts';
import type { Button, ContentBundle, Move } from '../src/content/schema.ts';
import {
  BUTTON_ORDER, createGame, DUMMY, makeContext, PLAYER, step,
  type Command, type Facing, type FighterState, type GameEvent, type GameState, type Sign, type StepContext,
} from '../src/core/index.ts';
import { rosterBundle, testFighter } from './helpers/bundle.ts';
import { noteState, withHashes } from './helpers/state-check.ts';

const ctx = makeContext(rosterBundle());
const { rules } = ctx.content;
const HIT_STOP = rules.hit.hitStop;
const HOOK_DAMAGE = 85;
const HOOK_PUSH = 300;

const move = (id: string): Move => ctx.moveById.get(id)!;
const mask = (buttons: readonly Button[]): number => buttons.reduce((m, b) => m | (1 << BUTTON_ORDER.indexOf(b)), 0);

/** The roster context with a change of one move. */
function withMove(id: string, change: Partial<Move>): StepContext {
  return makeContext(rosterBundle((m) => (m.id === id ? { ...m, ...change } : m)));
}

/** The roster context with other armor on the brace. */
function withArmor(change: Partial<NonNullable<Move['armor']>>): StepContext {
  return withMove('r-brace', { armor: { ...move('r-brace').armor!, ...change } });
}

const STEPS: Readonly<Record<'qcf' | 'rise' | 'qcf-qcf', readonly (readonly [0 | 1, Sign])[]>> = {
  qcf: [[0, 1], [1, 1], [1, 0]],
  rise: [[1, 0], [0, 1], [1, 1]],
  'qcf-qcf': [[0, 1], [1, 1], [1, 0], [0, 1], [1, 1], [1, 0]],
};

/** The player plays real inputs through `step`. The dummy stands `gap` in front of it, and `strike` gives it a move. */
class Sim {
  state: GameState;
  readonly events: GameEvent[] = [];
  readonly hashes: string[] = [];
  readonly ctx: StepContext;

  constructor(options: { context?: StepContext; gap?: number; facing?: Facing } = {}) {
    const { context = ctx, gap = 6000, facing = 1 } = options;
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

  hold(x: Sign, z: Sign, ...buttons: Button[]): void {
    this.tick(1, [{ kind: 'input', fighter: PLAYER, x, z, buttons: mask(buttons) }]);
  }

  /** Frame 1 of the move of these buttons. */
  press(...buttons: Button[]): void {
    this.hold(0, 0, ...buttons);
  }

  /** A motion toward the facing. The button comes with its last step, so this ends on frame 1 of the move. */
  motion(name: keyof typeof STEPS, button: Button): void {
    const steps = STEPS[name];
    steps.forEach(([fwd, z], i) => this.hold(fwd === 0 ? 0 : this.f.facing, z, ...(i === steps.length - 1 ? [button] : [])));
    expect(this.f.move?.frame).toBe(1);
  }

  until(done: () => boolean, what: string, cap = 300): void {
    for (let i = 0; !done(); i++) {
      if (i >= cap) throw new Error(`the room never got there: ${what}`);
      this.tick();
    }
  }

  untilEvent(name: GameEvent['name']): GameEvent {
    this.until(() => this.all(name).length > 0, name);
    return this.all(name)[0]!;
  }

  /** The dummy is on the last startup frame of this move. Its first active frame plays on the next tick. */
  ready(moveId: string): void {
    const frame = this.ctx.moveById.get(moveId)!.startup;
    Object.assign(this.dummy, { status: 'move', statusTicks: frame, move: { moveId, frame, result: 'whiff', hitLog: [], landedAtFrame: 0, armorLeft: 0, buttons: [], openGroups: [] } });
  }

  /** The first active frame of this move of the dummy plays with this frame of the move of the player. */
  strike(moveId: string, frame: number): void {
    this.until(() => this.f.move?.frame === frame - 1 && this.f.hitStop === 0, `frame ${frame - 1}`);
    this.ready(moveId);
    this.tick();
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

  /** The armor details of the hits on the player. */
  armor(): unknown[] {
    return this.all('hit').filter((e) => e.detail.target === PLAYER).map((e) => [e.detail.armor, e.detail.armorLeft]);
  }

  /** The end of the first move of the player. */
  end(): GameEvent['detail'] | undefined {
    return this.all('move_ended').find((e) => e.detail.fighter === PLAYER)?.detail;
  }

  expectInterrupted(): void {
    expect(this.f).toMatchObject({ status: 'hitstun', move: null });
    expect(this.end()).toMatchObject({ reason: 'hit' });
  }
}

/** The brace, with this first active frame of the hook of the dummy on this frame of it. */
function brace(frame: number, context: StepContext = ctx, moveId = 't-hook'): Sim {
  const sim = new Sim({ context });
  sim.press('mp');
  sim.strike(moveId, frame);
  return sim;
}

describe('rule 1, move armor: the tests of the design', () => {
  it('rule 1, test 1: takes a heavy hit in the window. The damage counts, the move goes on, and its own hit lands', () => {
    const sim = brace(6);
    expect(sim.one('hit').detail).toEqual({
      attacker: DUMMY, target: PLAYER, moveId: 't-hook', damage: HOOK_DAMAGE, scalePermille: 1000, comboHits: 1, hitStun: 0,
      hitStop: HIT_STOP.heavy, advantage: (38 - 6) - (32 - 10), armor: 'move', armorLeft: 0,
    });
    expect(sim.f).toMatchObject({
      status: 'move', health: 1000 - HOOK_DAMAGE, vel: { x: 0, y: 0, z: 0 }, pos: { x: 60000 }, move: { moveId: 'r-brace', frame: 6, armorLeft: 0 },
      combo: { hits: 1, damage: HOOK_DAMAGE },
    });
    // The attacker gets the push.
    expect(sim.dummy.recoilX).toBe(HOOK_PUSH);
    sim.until(() => sim.f.status !== 'move', 'the end of the brace');
    expect(sim.end()).toEqual({ fighter: PLAYER, moveId: 'r-brace', frames: 38, reason: 'done' });
    expect(sim.all('hit').map((e) => [e.detail.moveId, e.detail.target])).toEqual([['t-hook', PLAYER], ['r-brace', DUMMY]]);
    for (const name of ['launched', 'knocked_down'] as const) expect(sim.all(name)).toEqual([]);
  });

  it('rule 1, test 2: a second hit in the same window interrupts', () => {
    const sim = brace(6);
    sim.strike('t-hook', 9);
    expect(sim.armor()).toEqual([['move', 0], [undefined, undefined]]);
    sim.expectInterrupted();
  });

  it('rule 1, test 3: a hit of a strength that is not in the list interrupts', () => {
    const sim = brace(6, ctx, 't-jab');
    expect(sim.armor()).toEqual([[undefined, undefined]]);
    sim.expectInterrupted();
  });

  it.each([[4, false], [5, true], [10, true], [11, false]] as const)('rule 1, test 4: a hit on frame %i with the window 5 to 10: armor %s', (frame, armored) => {
    const sim = brace(frame);
    expect(sim.armor()).toEqual([armored ? ['move', 0] : [undefined, undefined]]);
    if (armored) expect(sim.f.move).toMatchObject({ moveId: 'r-brace', frame });
    else sim.expectInterrupted();
  });

  it('rule 1, test 5: a throw connects in the window', () => {
    const sim = brace(6, ctx, 't-throw');
    expect(sim.one('grab_connected').detail).toMatchObject({ attacker: DUMMY, target: PLAYER, moveId: 't-throw' });
    expect(sim.f).toMatchObject({ status: 'thrown', move: null });
    expect(sim.end()).toMatchObject({ reason: 'hit' });
  });

  it('rule 1, test 6: a large fighter takes a light hit in the window, and the count does not change', () => {
    const armor = { ...move('r-brace').armor!, strengths: ['light', 'heavy'] as Move['strength'][] };
    const large = [testFighter('fox', { bodyType: 'large' }), testFighter('dummy')];
    const sim = brace(6, makeContext(rosterBundle((m) => (m.id === 'r-brace' ? { ...m, armor } : m), large)), 't-jab');
    expect(sim.armor()).toEqual([[true, undefined]]);
    expect(sim.f.move).toMatchObject({ moveId: 'r-brace', armorLeft: 1 });
    sim.strike('t-hook', 9);
    expect(sim.armor()).toEqual([[true, undefined], ['move', 0]]);
    expect(sim.f.status).toBe('move');
  });
});

describe('rule 1, move armor: the edge cases', () => {
  it('rule 1, guard: a held guard does nothing in a move, so the armor takes the hit', () => {
    const sim = new Sim();
    sim.press('guard');
    sim.press('guard', 'mp');
    sim.strike('t-hook', 6);
    expect(sim.all('guarded')).toEqual([]);
    expect(sim.armor()).toEqual([['move', 0]]);
  });

  it.each([[6, 0], [11, 1]] as const)('rule 1, grab on hit: on frame %i the strike gives %i holds', (frame, holds) => {
    const hook = move('t-hook');
    const sim = brace(frame, withMove('t-hook', {
      hits: [{ ...hook.hits[0]!, grabs: true }], cancels: [],
      grab: { damage: 0, holdTicks: 10, attackerWaits: true, throw: { vx: 500, vy: 700 } },
    }));
    expect(sim.all('hit')).toHaveLength(1);
    expect(sim.all('grab_connected')).toHaveLength(holds);
    expect(sim.f.status).toBe(holds ? 'thrown' : 'move');
  });

  it('rule 1, grab: the armor holds while the move waits for its own hold, on the frame where it stands', () => {
    const sim = new Sim({ gap: 9000 });
    sim.f.meter = 1000;
    sim.motion('qcf-qcf', 'mp');
    sim.untilEvent('grab_connected');
    sim.tick(10);
    sim.state.projectiles.push({
      id: 90, owner: DUMMY, moveId: 't-shot', pos: { x: sim.f.pos.x + 1000, y: 10000, z: sim.f.pos.z }, facing: -1, ticksLeft: 60,
    });
    sim.tick();
    expect(sim.armor()).toEqual([['move', 1]]);
    expect(sim.untilEvent('grab_ended').detail.end).toBe('slam');
  });

  it('rule 1, hit stop: both fighters stop, and the hit stop uses no armor frame', () => {
    const sim = brace(5, withArmor({ hits: 2 }));
    expect([sim.f.hitStop, sim.dummy.hitStop]).toEqual([HIT_STOP.heavy, HIT_STOP.heavy]);
    sim.tick(HIT_STOP.heavy);
    expect(sim.f.move?.frame).toBe(5);
    sim.tick();
    expect(sim.f.move?.frame).toBe(6);
    sim.strike('t-hook', 10);
    expect(sim.armor()).toEqual([['move', 1], ['move', 0]]);
    sim.until(() => sim.f.status !== 'move', 'the end of the brace');
    expect(sim.end()).toMatchObject({ frames: 38, reason: 'done' });
  });

  it('rule 1, freeze: the freeze uses no armor frame, and the armor works after it', () => {
    const sim = new Sim({ gap: 9000 });
    sim.f.meter = 1000;
    sim.motion('qcf-qcf', 'mp');
    sim.tick(move('r-crush').freezeTicks);
    expect(sim.f.move).toMatchObject({ moveId: 'r-crush', frame: 1, armorLeft: 2 });
    sim.strike('t-hook', 2);
    expect(sim.armor()).toEqual([['move', 1]]);
    sim.tick(HIT_STOP.heavy + 2);
    expect(sim.one('grab_connected').detail).toMatchObject({ attacker: PLAYER, target: DUMMY, moveId: 'r-crush' });
  });

  it('rule 1, freeze: the first frame of a move has armor', () => {
    const sim = new Sim({ context: withArmor({ fromFrame: 1 }) });
    sim.ready('t-hook');
    sim.press('mp');
    expect(sim.f.move).toMatchObject({ moveId: 'r-brace', frame: 1, armorLeft: 0 });
    expect(sim.armor()).toEqual([['move', 0]]);
  });

  it('rule 1, the air: a hit with a launch and a knockdown changes nothing on the arc', () => {
    const hook = move('t-hook');
    const context = withMove('t-hook', { hits: [{ ...hook.hits[0]!, launch: { vx: 80, vy: 1300 }, knockdown: true }] });
    const land = (hit: boolean): Sim => {
      const sim = new Sim({ context });
      sim.press('jump');
      sim.press('mp');
      if (hit) sim.strike('t-hook', 5);
      else sim.until(() => sim.f.move?.frame === 5, 'frame 5');
      expect(sim.f).toMatchObject({ status: 'move', grounded: false, knockdownOnLanding: false, combo: { gravityPermille: 1000 } });
      sim.until(() => sim.f.status !== 'move', 'the landing');
      return sim;
    };
    const armored = land(true);
    expect(armored.armor()).toEqual([['move', 1]]);
    expect(armored.all('launched')).toEqual([]);
    expect(armored.f.status).toBe('neutral');
    expect(armored.f.pos).toEqual(land(false).f.pos);
    expect(armored.end()).toEqual(land(false).end());
  });

  it('rule 1, beam: each hit of a beam is one hit, so the second one interrupts', () => {
    const sim = brace(6, ctx, 'r-ray');
    const first = sim.one('hit').time;
    sim.until(() => sim.all('hit').length > 1, 'the second hit of the beam');
    expect(sim.armor()).toEqual([['move', 0], [undefined, undefined]]);
    expect(sim.all('hit')[1]!.time - first).toBe(move('r-ray').beam!.hitEveryTicks);
    sim.expectInterrupted();
    // The owner of the beam gets no push and no hit stop.
    expect(sim.dummy).toMatchObject({ recoilX: 0, hitStop: 0 });
  });

  it('rule 1, projectile: the armor takes it, it ends, and its owner gets no push', () => {
    const sim = brace(6, ctx, 't-shot');
    expect(sim.armor()).toEqual([['move', 0]]);
    expect(sim.one('projectile_ended').detail.reason).toBe('hit');
    expect(sim.dummy).toMatchObject({ recoilX: 0, hitStop: 0 });
    expect(sim.f.move?.moveId).toBe('r-brace');
  });

  it('rule 1, count: a new play of the move has all its hits again', () => {
    const sim = brace(6);
    expect(sim.f.move?.armorLeft).toBe(0);
    sim.press();
    sim.until(() => sim.f.hitStop === 0, 'the end of the hit stop');
    sim.press('mp');
    expect(sim.started()).toEqual(['r-brace', 'r-brace']);
    expect(sim.f.move).toMatchObject({ frame: 1, armorLeft: 1 });
    sim.strike('t-hook', 6);
    expect(sim.armor()).toEqual([['move', 0], ['move', 0]]);
  });

  it('rule 1, one tick: two fighters hit each other, and only the one with armor keeps its move', () => {
    const sim = brace(15, withArmor({ toFrame: 20 }));
    expect(sim.all('hit').map((e) => e.detail.target).sort()).toEqual([PLAYER, DUMMY]);
    expect(sim.armor()).toEqual([['move', 0]]);
    expect(sim.f.move).toMatchObject({ moveId: 'r-brace', frame: 15, result: 'hit' });
    // The dummy lost its move, so it has the push of the brace and no slide.
    expect(sim.dummy).toMatchObject({ status: 'hitstun', move: null, recoilX: 0, vel: { x: 300 } });
  });

  it('rule 1, state: a move with no armor starts at 0 hits', () => {
    const sim = new Sim();
    sim.press('lp');
    expect(sim.f.move).toMatchObject({ moveId: 't-jab', armorLeft: 0 });
  });
});

describe('rule 1, move armor: the content check', () => {
  const problems = (bundle: ContentBundle): string => checkContent({ ...bundle }).problems.map((p) => p.message).join('\n');
  const armorWith = (id: string, change: object): string => problems(rosterBundle((m) => (
    m.id === id ? { ...m, armor: { ...move('r-brace').armor!, ...change } } : m)));

  it('takes the roster moves, so the schema allows each data shape', () => {
    expect(problems(rosterBundle())).toBe('');
  });

  it.each([
    ['a window after the move', { toFrame: 39 }, /r-brace: armor: toFrame 39 is after the last frame 38/],
    ['a window that ends before it starts', { toFrame: 4 }, /r-brace: armor: fromFrame 5 is after toFrame 4/],
    ['frame 0', { fromFrame: 0 }, /fromFrame/],
    ['0 hits', { hits: 0 }, /hits/],
    ['no strength', { strengths: [] }, /strengths/],
    ['an unknown strength', { strengths: ['huge'] }, /strengths/],
    ['a strength two times', { strengths: ['heavy', 'heavy'] }, /r-brace: armor.strengths names a strength two times/],
    ['the strength of a hyper', { strengths: ['heavy', 'hyper'] }, /^r-brace: armor.strengths has "hyper", and a hyper always interrupts a move with armor$/],
    ['an unknown field', { side: 'front' }, /side/],
  ] as const)('refuses %s', (_, change, message) => {
    expect(armorWith('r-brace', change)).toMatch(message);
  });

  it('takes a window to the last frame, and a longer one for a move that ends on landing', () => {
    expect(armorWith('r-brace', { toFrame: 38 })).toBe('');
    expect(armorWith('r-air-brace', { toFrame: 90 })).toBe('');
  });
});

describe('data shape: a grab in the group "special"', () => {
  const clinch = move('r-clinch');

  it('takes a target that guards, and its recovery comes after the hold', () => {
    const sim = new Sim({ gap: 9000 });
    sim.tick(2, [{ kind: 'set-dummy-mode', mode: 'guard-all' }]);
    expect(sim.dummy.status).toBe('guard');
    sim.motion('qcf', 'mp');
    expect(sim.one('motion_read').detail).toMatchObject({ motion: 'qcf', moveId: 'r-clinch' });
    const start = sim.one('move_started').time;
    const at = sim.untilEvent('grab_connected').time;
    expect(at - start).toBe(clinch.startup);
    expect(sim.dummy).toMatchObject({ status: 'thrown', health: 840 });
    expect(sim.untilEvent('grab_ended')).toMatchObject({ time: at + clinch.grab!.holdTicks + 1, detail: { end: 'throw' } });
    expect(sim.untilEvent('move_ended')).toMatchObject({ time: at + clinch.grab!.holdTicks + clinch.recovery, detail: { reason: 'done' } });
  });

  it('misses past its range, and is open for its recovery', () => {
    const sim = new Sim({ gap: 16000 });
    sim.motion('qcf', 'mp');
    const miss = sim.untilEvent('grab_missed');
    expect(sim.untilEvent('move_ended').time - miss.time).toBe(clinch.recovery);
    expect(sim.dummy.health).toBe(1000);
  });

  it('is no cancel of a normal, so a stunned target on the ground is safe', () => {
    const sim = new Sim();
    sim.press('lp');
    sim.untilEvent('hit');
    for (const [fwd, z] of [[0, 1], [1, 1], [1, 0]] as const) sim.hold(fwd, z);
    sim.hold(1, 0, 'mp');
    sim.tick(8);
    // The normal cancels into the command move of the same button.
    expect(sim.started()).toEqual(['t-jab', 'r-brace']);
  });
});

describe('data shape: a grab in the group "hyper", with the targets "both"', () => {
  const crush = move('r-crush');

  it.each([['ground', 0], ['air', 6000]] as const)('takes a target on the %s after the freeze, for one bar', (_, height) => {
    const sim = new Sim({ gap: 9000 });
    sim.f.meter = 1500;
    sim.motion('qcf-qcf', 'mp');
    if (height > 0) {
      Object.assign(sim.dummy, { status: 'air', grounded: false });
      sim.dummy.pos.y = height;
    }
    expect(sim.f.meter).toBe(500);
    expect(sim.one('freeze_started').detail).toMatchObject({ moveId: 'r-crush', ticks: 30 });
    const at = sim.untilEvent('grab_connected').time;
    expect(at - sim.one('move_started').time).toBe(crush.freezeTicks + crush.startup);
    expect(sim.untilEvent('grab_ended').detail.end).toBe('slam');
    // All hits of a hyper have one scale: 160 at 100%, then 6 hits of 40 at 100%.
    expect(sim.all('hit').map((e) => e.detail.damage)).toEqual([40, 40, 40, 40, 40, 40]);
    expect(sim.dummy.health).toBe(1000 - 160 - 240);
    expect(sim.untilEvent('bounced').detail.fighter).toBe(DUMMY);
    expect(sim.untilEvent('move_ended')).toMatchObject({ time: at + crush.grab!.holdTicks + crush.recovery, detail: { reason: 'done' } });
    // The strength "hyper" gives no meter.
    expect(sim.f.meter).toBe(500);
  });

  it('does not start with too little meter', () => {
    const sim = new Sim({ gap: 9000 });
    sim.f.meter = 999;
    sim.motion('qcf-qcf', 'mp');
    // The special of the same button starts in its place.
    expect(sim.started()).toEqual(['r-clinch']);
  });

  it('a miss costs the bar', () => {
    const sim = new Sim({ gap: 30000 });
    sim.f.meter = 1000;
    sim.motion('qcf-qcf', 'mp');
    expect(sim.untilEvent('grab_missed').detail.moveId).toBe('r-crush');
    expect(sim.f.meter).toBe(0);
  });

  it('is no cancel of a special that cancels into the hyper', () => {
    const after = (button: Button): unknown[] => {
      const sim = new Sim({ gap: 9000 });
      sim.f.meter = 3000;
      sim.motion('qcf', 'hk');
      sim.untilEvent('hit');
      for (const [fwd, z] of STEPS['qcf-qcf']) sim.hold(fwd, z);
      sim.hold(1, 0, button);
      sim.tick(4);
      return sim.started();
    };
    expect(after('lp')).toEqual(['r-flurry', 't-beam']);
    expect(after('mp')).toEqual(['r-flurry']);
  });
});

describe('data shape: a grab with the targets "air"', () => {
  it('from the floor: takes a launched target out of the combo, and slams it', () => {
    const sim = new Sim({ gap: 8000 });
    sim.motion('rise', 'mp');
    Object.assign(sim.dummy, { status: 'launched', grounded: false, knockdownOnLanding: true });
    Object.assign(sim.dummy.pos, { y: 12000 });
    sim.dummy.combo = { hits: 1, damage: 80, scalePermille: 1000, gravityPermille: 1000, lastHitTick: 0, shoves: 0 };
    sim.untilEvent('grab_connected');
    expect(sim.dummy.combo).toMatchObject({ hits: 2, damage: 190, gravityPermille: 1080 });
    expect(sim.untilEvent('grab_ended').detail.end).toBe('slam');
    expect(sim.untilEvent('bounced').detail).toMatchObject({ fighter: DUMMY, by: PLAYER, speed: 1100 });
    expect(sim.untilEvent('combo_ended').detail).toEqual({ target: DUMMY, hits: 2, damage: 190 });
  });

  it('from the floor: misses a target on the floor', () => {
    const sim = new Sim({ gap: 8000 });
    sim.motion('rise', 'mp');
    expect(sim.untilEvent('grab_missed').detail.moveId).toBe('r-catch');
    expect(sim.dummy.health).toBe(1000);
  });

  it.each([1, -1] as const)('in the air: the two bodies fall together, then the slam and the landing recovery, facing %i', (facing) => {
    const sim = new Sim({ gap: 7000, facing });
    sim.press('jump');
    Object.assign(sim.dummy, { status: 'air', grounded: false, vel: { ...sim.f.vel } });
    sim.dummy.pos.y = sim.f.pos.y;
    sim.until(() => sim.f.vel.y < 0, 'the top of the jump');
    sim.motion('qcf', 'mp');
    const at = sim.untilEvent('grab_connected').time;
    const { grab, recovery } = move('r-sky-lock');
    for (let tick = 1; tick <= grab!.holdTicks; tick++) {
      const { y } = sim.f.pos;
      sim.tick();
      expect(sim.f.pos.y).toBeLessThanOrEqual(y);
      if (tick < grab!.pull!.ticks) continue;
      expect(sim.dummy.pos).toEqual({ x: sim.f.pos.x + facing * grab!.pull!.x, y: sim.f.pos.y, z: sim.f.pos.z });
    }
    expect(sim.untilEvent('grab_ended')).toMatchObject({ time: at + grab!.holdTicks + 1, detail: { end: 'slam' } });
    expect(sim.untilEvent('bounced').detail.fighter).toBe(DUMMY);
    const landed = sim.all('landed').find((e) => e.detail.fighter === PLAYER) ?? sim.untilEvent('landed');
    const end = sim.untilEvent('move_ended');
    expect(end.detail).toMatchObject({ fighter: PLAYER, moveId: 'r-sky-lock', reason: 'land' });
    // The recovery starts at the landing, or at the end of the hold when the landing came before it.
    expect(end.time - Math.max(landed.time, at + grab!.holdTicks + 1)).toBe(recovery - 1);
    expect(sim.f).toMatchObject({ status: 'neutral', grounded: true });
  });
});

describe('data shape: a grab with a self motion in its startup', () => {
  const scoop = move('r-scoop');

  it.each([1, -1] as const)('runs to a far target and takes it at the end of the run, facing %i', (facing) => {
    const sim = new Sim({ gap: 17000, facing });
    sim.motion('qcf', 'mk');
    const { x } = sim.f.pos;
    sim.untilEvent('grab_connected');
    expect(sim.f.move?.frame).toBe(scoop.startup + 1);
    const run = sim.f.pos.x - x;
    expect(run).toBe(facing * 12 * 900);
    sim.tick(scoop.grab!.holdTicks);
    // It stands for the hold.
    expect(sim.f.pos.x - x).toBe(run);
    expect(sim.untilEvent('grab_ended').detail.end).toBe('throw');
  });

  it('a near target stops the run, and the grab still takes it', () => {
    const sim = new Sim({ gap: 6000 });
    sim.motion('qcf', 'mk');
    sim.untilEvent('grab_connected');
    expect(sim.dummy.pos.x).toBeGreaterThan(sim.f.pos.x);
    expect(sim.dummy.status).toBe('thrown');
  });

  it('a hit in the run ends it', () => {
    const sim = new Sim({ gap: 12000 });
    sim.motion('qcf', 'mk');
    sim.strike('t-hook', 9);
    sim.expectInterrupted();
    expect(sim.all('grab_connected')).toEqual([]);
  });
});

describe('data shape: a beam in the group "special"', () => {
  it('has no freeze and no cost, hits in its rhythm and gives the meter of its strength', () => {
    const sim = new Sim({ gap: 12000 });
    sim.motion('qcf', 'hp');
    sim.untilEvent('beam_ended');
    expect(sim.all('freeze_started')).toEqual([]);
    const hits = sim.all('hit');
    expect(hits.map((e) => e.time - hits[0]!.time)).toEqual([0, 4, 8]);
    expect(sim.one('beam_ended').detail.reason).toBe('done');
    expect(sim.f.meter).toBe(3 * rules.meter.gain.special);
  });

  it('gives chip damage on a guard, and ends when its owner gets hit', () => {
    const guarded = new Sim({ gap: 12000 });
    guarded.tick(2, [{ kind: 'set-dummy-mode', mode: 'guard-all' }]);
    guarded.motion('qcf', 'hp');
    guarded.untilEvent('beam_ended');
    expect(guarded.all('guarded').map((e) => e.detail.chip)).toEqual([2, 2, 2]);

    const broken = new Sim();
    broken.dummy.pos.z += 8000; // The beam goes past the dummy.
    broken.state.training.dummyPlane = 'front';
    broken.motion('qcf', 'hp');
    broken.untilEvent('beam_started');
    broken.dummy.pos.z = broken.f.pos.z;
    broken.state.training.dummyPlane = 'middle';
    broken.ready('t-hook');
    broken.tick(2);
    expect(broken.one('beam_ended').detail.reason).toBe('owner_hit');
  });

  it('cancels into the hyper', () => {
    const sim = new Sim({ gap: 12000 });
    sim.f.meter = 1000;
    sim.motion('qcf', 'hp');
    sim.untilEvent('hit');
    for (const [fwd, z] of STEPS['qcf-qcf']) sim.hold(fwd, z);
    sim.hold(1, 0, 'lp');
    expect(sim.started()).toEqual(['r-ray', 't-beam']);
    expect(sim.one('beam_ended').detail.reason).toBe('owner_hit');
  });
});

describe('data shape: a special with the strength "light"', () => {
  it('has the hit stop and the meter of a light hit', () => {
    const sim = new Sim({ gap: 8000 });
    sim.motion('qcf', 'hk');
    expect(sim.untilEvent('hit').detail).toMatchObject({ moveId: 'r-flurry', hitStop: HIT_STOP.light });
    expect(sim.f).toMatchObject({ hitStop: HIT_STOP.light, meter: rules.meter.gain.light });
  });

  it('gives no chip, because the chip comes from the strength', () => {
    const sim = new Sim({ gap: 8000 });
    sim.tick(2, [{ kind: 'set-dummy-mode', mode: 'guard-all' }]);
    sim.motion('qcf', 'hk');
    expect(sim.untilEvent('guarded').detail).toMatchObject({ chip: 0, hitStop: HIT_STOP.light });
  });

  it('is a light hit for the armor of the large body', () => {
    const sim = new Sim({ gap: 8000, context: makeContext(rosterBundle(undefined, [testFighter('fox'), testFighter('dummy', { bodyType: 'large' })])) });
    sim.motion('qcf', 'hk');
    expect(sim.untilEvent('hit').detail.armor).toBe(true);
  });

  it('is a cancel of a normal, as each special is', () => {
    const sim = new Sim();
    sim.press('lp');
    sim.untilEvent('hit');
    for (const [fwd, z] of STEPS.qcf) sim.hold(fwd, z);
    sim.hold(1, 0, 'hk');
    sim.tick(4);
    expect(sim.started()).toEqual(['t-jab', 'r-flurry']);
  });
});

describe('determinism', () => {
  it('two runs with the same inputs give the same hash on each tick, with move armor in the run', () => {
    const run = (): Sim => {
      const sim = brace(6);
      sim.strike('t-hook', 9);
      sim.until(() => sim.f.status === 'neutral', 'the end of the stun');
      sim.f.meter = 1000;
      sim.motion('qcf-qcf', 'mp');
      sim.strike('t-hook', 2);
      sim.untilEvent('grab_connected');
      sim.tick(120);
      return sim;
    };
    const [one, two] = [withHashes(run), withHashes(run)];
    expect(one.armor()).toEqual([['move', 0], [undefined, undefined], ['move', 1]]);
    expect(one.hashes).toEqual(two.hashes);
    expect(one.events).toEqual(two.events);
  });
});
