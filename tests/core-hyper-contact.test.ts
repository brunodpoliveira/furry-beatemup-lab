// The contact of a hyper (GDD, section 7): a guard stops a run, a grab runs to its target, all hits of a hyper have one damage
// scale, and a beam waits in the hit stop of its owner.
import { describe, expect, it } from 'vitest';
import { checkContent } from '../src/content/check.ts';
import type { Button, FighterDef, Move } from '../src/content/schema.ts';
import {
  BUTTON_ORDER, createGame, DUMMY, makeContext, PLAYER, step,
  type Command, type FighterState, type GameEvent, type GameState, type Sign, type StepContext,
} from '../src/core/index.ts';
import { contactBundle, testFighter, testHit, testMove } from './helpers/bundle.ts';
import { noteState, withHashes } from './helpers/state-check.ts';

/** The place of the third fighter in the state. */
const THIRD = 2;
const START_X = 40000;

const ctx = makeContext(contactBundle());
const { rules } = ctx.content;
const large = (id: string): FighterDef => testFighter(id, { bodyType: 'large' });

/** The test content with one changed move. */
function withMove(id: string, change: Partial<Move>, fighters?: FighterDef[]): StepContext {
  return makeContext(contactBundle((m) => (m.id === id ? { ...m, ...change } : m), fighters));
}

function move(id: string, context: StepContext = ctx): Move {
  const m = context.moveById.get(id);
  if (!m) throw new Error(`no move ${id}`);
  return m;
}

const lastActive = (m: Move): number => m.startup + m.active;

/** The player looks to the right. The dummy is `gap` ahead of it, and the third fighter, if there is one, `third` ahead. */
class Sim {
  state: GameState;
  readonly events: GameEvent[] = [];
  readonly hashes: string[] = [];
  private readonly ctx: StepContext;

  constructor({ context = ctx, gap = 20000, third }: { context?: StepContext; gap?: number; third?: number } = {}) {
    this.ctx = context;
    this.state = createGame({ seed: 1, playerMeter: 3000, dummyControl: 'player' }, context);
    this.f.pos.x = START_X;
    this.dummy.pos.x = START_X + gap;
    if (third === undefined) return;
    const extra = structuredClone(this.dummy);
    extra.id = THIRD;
    extra.pos.x = START_X + third;
    this.state.fighters.push(extra);
  }

  get f(): FighterState {
    return this.state.fighters[PLAYER]!;
  }

  get dummy(): FighterState {
    return this.state.fighters[DUMMY]!;
  }

  get third(): FighterState {
    return this.state.fighters[THIRD]!;
  }

  tick(count = 1, commands: Command[] = []): void {
    for (let i = 0; i < count; i++) {
      const result = step(this.state, i === 0 ? commands : [], this.ctx);
      this.state = result.state;
      this.events.push(...result.events);
      noteState(this.state, this.hashes);
    }
  }

  hold(fighter: number, x: Sign, z: Sign, ...buttons: Button[]): void {
    this.tick(1, [{ kind: 'input', fighter, x, z, buttons: buttons.reduce((m, b) => m | (1 << BUTTON_ORDER.indexOf(b)), 0) }]);
  }

  /** The input of a move with a QCF or a double QCF. */
  start(id: string, fighter: number = PLAYER): this {
    const { motion, buttons } = move(id, this.ctx).input;
    const fwd = this.state.fighters[fighter]!.facing;
    for (let i = 0; i < (motion === 'qcf-qcf' ? 2 : 1); i++) {
      this.hold(fighter, 0, 1);
      this.hold(fighter, fwd, 1);
      this.hold(fighter, fwd, 0);
    }
    this.hold(fighter, 0, 0, ...buttons);
    this.hold(fighter, 0, 0);
    expect(this.state.fighters[fighter]!.move?.moveId).toBe(id);
    return this;
  }

  until(done: () => boolean, what: string): this {
    for (let i = 0; i < 400; i++) {
      if (done()) return this;
      this.tick();
    }
    throw new Error(`it did not come: ${what}`);
  }

  untilEvent(name: GameEvent['name']): GameEvent {
    const from = this.events.length;
    const found = (): GameEvent | undefined => this.events.slice(from).find((e) => e.name === name);
    this.until(() => found() !== undefined, name);
    return found()!;
  }

  untilFrame(frame: number): this {
    return this.until(() => this.f.move?.frame === frame, `frame ${frame}`);
  }

  /** Until the move of the player ends. */
  finish(): this {
    return this.until(() => this.f.move === null, 'the end of the move');
  }

  all(name: GameEvent['name']): GameEvent[] {
    return this.events.filter((e) => e.name === name);
  }

  one(name: GameEvent['name']): GameEvent {
    const list = this.all(name);
    expect(list, name).toHaveLength(1);
    return list[0]!;
  }

  /** The dummy is in a combo with this number of hits, and it stays in hit stun. */
  inCombo(hits: number): this {
    const scalePermille = Math.max(1000 - Math.max(hits + 2 - rules.hit.scaleFromHit, 0) * rules.hit.scaleStepPermille, rules.hit.scaleMinPermille);
    Object.assign(this.dummy, { status: 'hitstun', ticksLeft: 200, combo: { hits, damage: 0, scalePermille, gravityPermille: 1000, lastHitTick: 0, shoves: 0 } });
    return this;
  }

  scales(): unknown[] {
    return this.all('hit').map((e) => e.detail.scalePermille);
  }
}

/** Two runs of the same script give the same hash on each tick. */
function expectSameHashes(play: () => Sim): void {
  const first = withHashes(play);
  expect(first.hashes.length).toBeGreaterThan(20);
  expect(withHashes(play).hashes).toEqual(first.hashes);
}

it('the test content passes the content check', () => {
  expect(checkContent({ ...contactBundle() }).problems).toEqual([]);
});

describe('rule 2: a guard stops a move with endsOnGuard', () => {
  const run = move('k-run');
  const stop = rules.hit.hitStop[run.strength];

  function guarded(context: StepContext = ctx, id = 'k-run', gap = 20000): Sim {
    const sim = new Sim({ context, gap });
    sim.hold(DUMMY, 0, 0, 'guard');
    sim.start(id);
    sim.untilEvent('guarded');
    return sim;
  }

  it('the run ends on the tick of the guard, and the recovery comes after the hit stop', () => {
    const sim = guarded();
    const { x } = sim.f.pos;
    expect(x).toBeGreaterThan(START_X);
    expect(sim.f.move!.frame).toBe(lastActive(run));
    while (sim.f.move) {
      expect(sim.f.pos.x).toBe(x);
      sim.tick();
    }
    const at = sim.one('guarded').time;
    expect(sim.one('move_recovery')).toMatchObject({ time: at + stop + 1, detail: { frame: lastActive(run) + 1 } });
    expect(sim.one('move_ended')).toMatchObject({ time: at + stop + run.recovery, detail: { reason: 'done' } });
    expect(sim.all('hit')).toEqual([]);
  });

  it('the advantage counts only the recovery', () => {
    /** How much later the attacker is free than the target, and the advantage of the event. */
    const measure = (sim: Sim): { late: number; advantage: number } => {
      sim.until(() => sim.f.move === null && sim.dummy.status !== 'blockstun', 'two free fighters');
      const free = (id: number, from: string): number => sim.all('status_changed').findLast((e) => e.detail.fighter === id && e.detail.from === from)!.time;
      return { late: free(DUMMY, 'blockstun') - free(PLAYER, 'move'), advantage: sim.all('guarded').at(-1)!.detail.advantage as number };
    };
    const stopped = measure(guarded());
    expect(stopped.advantage).toBe(22 - run.recovery);
    // A move with one window and no `endsOnGuard` gives the same relation between the event and the real ticks.
    const plain = measure(guarded(withMove('k-run', { endsOnGuard: false, hits: [run.hits[0]!] })));
    expect(plain.advantage).toBeLessThan(stopped.advantage);
    expect(stopped.late - stopped.advantage).toBe(plain.late - plain.advantage);
  });

  it('with no target, the run plays all its active frames', () => {
    const sim = new Sim({ gap: 70000 }).start('k-run');
    const { x } = sim.f.pos;
    sim.finish();
    expect(sim.f.pos.x).toBe(x + run.active * 1000);
    expect(sim.one('move_recovery').time - sim.one('move_active').time).toBe(run.active);
  });

  it('with no endsOnGuard, the run plays all its active frames into the guard', () => {
    const context = withMove('k-run', { endsOnGuard: false });
    const sim = guarded(context);
    const { x } = sim.f.pos;
    sim.finish();
    expect(sim.f.pos.x).toBeGreaterThan(x);
    expect(sim.all('guarded')).toHaveLength(2);
    expect(sim.one('move_recovery').time - sim.one('move_active').time).toBe(run.active + 2 * stop);
  });

  it('a guard ends a beatdown with no hold, and a hit starts the hold', () => {
    const sim = guarded(ctx, 'k-beat').finish();
    expect(sim.one('move_recovery').time).toBe(sim.one('guarded').time + rules.hit.hitStop.hyper + 1);
    expect([...sim.all('grab_connected'), ...sim.all('hit')]).toEqual([]);

    const hit = new Sim().start('k-beat').finish();
    hit.one('grab_connected');
    expect(hit.all('hit').map((e) => e.detail.damage)).toEqual([50, 40, 40, 40, 40]);
    expect(hit.one('grab_ended').detail.end).toBe('throw');
  });

  it('a hit on the same tick wins: with two targets and one guard, the hold starts on the other one', () => {
    for (const guard of [DUMMY, THIRD]) {
      const sim = new Sim({ third: 20000 });
      // The two targets stand side by side, so their bodies do not push.
      sim.dummy.pos.z -= 2600;
      sim.third.pos.z += 2600;
      sim.hold(guard, 0, 0, 'guard');
      sim.start('k-beat').finish();
      expect(sim.one('guarded').detail.target).toBe(guard);
      expect(sim.one('grab_connected')).toMatchObject({ time: sim.one('guarded').time, detail: { target: guard === DUMMY ? THIRD : DUMMY } });
    }
  });

  it('a hit on the same tick lets a run with no hold play on', () => {
    const sim = new Sim({ third: 20000 });
    sim.dummy.pos.z -= 2600;
    sim.third.pos.z += 2600;
    sim.hold(THIRD, 0, 0, 'guard');
    sim.start('k-run');
    const first = sim.untilEvent('guarded');
    expect(sim.f.move!.frame).toBeLessThan(lastActive(run));
    sim.untilEvent('hit');
    expect(sim.all('hit').at(-1)!.time).toBeGreaterThan(first.time);
  });

  it('in the hit stop, the run hits no fighter that comes into its box', () => {
    const sim = new Sim({ third: 60000 });
    sim.hold(DUMMY, 0, 0, 'guard');
    sim.start('k-run');
    sim.untilEvent('guarded');
    sim.third.pos = { ...sim.f.pos, x: sim.f.pos.x + 5000 };
    sim.tick(stop);
    expect(sim.f.move!.frame).toBe(lastActive(run));
    sim.finish();
    expect(sim.all('hit')).toEqual([]);
    sim.one('guarded');
  });

  it('a hit that armor takes is no guard: the run plays on', () => {
    const context = withMove('k-run', { strength: 'light' }, [testFighter('fox'), large('dummy')]);
    const sim = new Sim({ context }).start('k-run');
    expect(sim.untilEvent('hit').detail.armor).toBe(true);
    expect(sim.f.move!.frame).toBeLessThan(lastActive(run));
    const { x } = sim.f.pos;
    sim.untilEvent('move_recovery');
    expect(sim.f.pos.x).not.toBe(x);
    expect(sim.all('hit')).toHaveLength(2);
  });

  it('a cancel on a guard still works', () => {
    const sim = guarded();
    sim.tick(stop - 4);
    sim.start('k-beat');
    expect(sim.all('move_ended')[0]!.detail).toMatchObject({ moveId: 'k-run', reason: 'cancel' });
  });

  it('a move in the air keeps its fall, and it ends with its landing', () => {
    const sim = new Sim({
      gap: 9000,
      context: withMove('t-air', { endsOnGuard: true, hits: [testHit({ fromFrame: 5, toFrame: 10, box: { x: 0, y: -4000, w: 9000, h: 12000, reach: 0 } })] }),
    });
    sim.hold(DUMMY, 0, 0, 'guard');
    Object.assign(sim.f, { status: 'air', grounded: false, vel: { x: 300, y: -100, z: 0 } });
    sim.f.pos.y = 9000;
    sim.hold(PLAYER, 0, 0, 'lp');
    sim.untilEvent('guarded');
    expect(sim.f.vel.x).toBe(0);
    expect(sim.f.vel.y).toBeLessThan(-100);
    const { x } = sim.f.pos;
    sim.finish();
    expect(sim.f.pos).toMatchObject({ x, y: 0 });
    expect(sim.one('move_ended').detail.reason).toBe('land');
  });

  it('a move whose leap did not start yet has its landing recovery at once', () => {
    const context = withMove('k-run', {
      endsOnLanding: true, selfMotion: [{ fromFrame: 9, toFrame: 24, vx: 1000, vy: 0 }, { fromFrame: 25, toFrame: 25, vx: 300, vy: 900 }],
    });
    const sim = guarded(context).finish();
    const at = sim.one('guarded');
    expect(sim.one('move_recovery').time).toBe(at.time + stop + 1);
    expect(sim.one('move_ended').time).toBe(at.time + stop + run.recovery);
    expect(at.detail.advantage).toBe(22 - run.recovery);
  });

  it('two runs with the same inputs have the same hash on each tick', () => {
    expectSameHashes(() => guarded().finish());
    expectSameHashes(() => guarded(ctx, 'k-beat').finish());
  });
});

describe('rule 3: a grab that runs', () => {
  const dive = move('k-dive');
  const { rangeTmm } = dive.grab!;

  it('looks on each active frame: a target that is in reach on active frame 6 is taken there', () => {
    // On active frame n, the fighter has n - 1 steps of 1000 behind it: the move sets the speed on frame n, and the next tick uses it.
    const sim = new Sim().start('k-dive');
    const { x } = sim.f.pos;
    sim.dummy.pos.x = x + rangeTmm! + 5000;
    sim.untilEvent('grab_connected');
    expect(sim.one('grab_connected').time - sim.one('move_active').time).toBe(5);
    expect(sim.f.pos.x).toBe(x + 5000);
    sim.finish();
    expect(sim.f.pos.x).toBe(x + 5000);
    expect(sim.all('grab_missed')).toEqual([]);
    expect(sim.dummy.health).toBe(1000 - 60);
  });

  it('with no target, one miss comes on the last active frame, after the whole run', () => {
    const sim = new Sim({ gap: 70000 }).start('k-dive');
    const { x } = sim.f.pos;
    sim.finish();
    expect(sim.one('grab_missed').time - sim.one('move_active').time).toBe(dive.active - 1);
    expect(sim.f.pos.x).toBe(x + dive.active * 1000);
  });

  it('a guard does not stop it, and a target in block stun is safe', () => {
    const sim = new Sim({ gap: rangeTmm! + 5000 });
    sim.hold(DUMMY, 0, 0, 'guard');
    sim.start('k-dive');
    sim.untilEvent('grab_connected');
    expect(sim.all('guarded')).toEqual([]);

    const safe = new Sim({ gap: rangeTmm! + 5000 });
    Object.assign(safe.dummy, { status: 'blockstun', ticksLeft: 200 });
    safe.start('k-dive').finish();
    safe.one('grab_missed');
  });

  it('two fighters that take each other try again on the next active frame', () => {
    const quick = testMove({ ...dive, id: 'k-quick', active: 2, input: { motion: 'none', buttons: ['mk'] } });
    const base = contactBundle();
    const moves = [...base.moves, quick];
    const context = makeContext({ ...base, moves, styles: [{ ...base.styles[0]!, moves: moves.map((m) => m.id) }] });
    const sim = new Sim({ context, gap: 7000 });
    // The two moves start on one tick. The grab of the dummy has 2 active frames, and that of the player has 12.
    for (const [x, z] of [[0, 1], [1, 1], [1, 0]] as const) sim.hold(PLAYER, x, z);
    const buttons = 1 << BUTTON_ORDER.indexOf('mk');
    sim.tick(1, [PLAYER, DUMMY].map((fighter) => ({ kind: 'input', fighter, x: 0, z: 0, buttons })));
    expect([sim.f.move?.moveId, sim.dummy.move?.moveId]).toEqual(['k-dive', 'k-quick']);
    sim.finish();
    const active = sim.all('move_active')[0]!.time;
    expect(sim.one('grab_missed')).toMatchObject({ time: active + 1, detail: { attacker: DUMMY } });
    expect(sim.one('grab_connected')).toMatchObject({ time: active + 2, detail: { attacker: PLAYER, target: DUMMY } });
  });

  it('a grab that does not wait for its hold connects one time', () => {
    const grab = { ...dive.grab!, attackerWaits: false, holdTicks: 2 };
    const sim = new Sim({ context: withMove('k-dive', { grab }), gap: 7000, third: 14000 }).start('k-dive');
    expect(sim.untilEvent('grab_connected').detail.target).toBe(DUMMY);
    const { x } = sim.f.pos;
    sim.untilFrame(lastActive(dive));
    // The run plays on, and the third fighter comes into its reach.
    expect(sim.f.pos.x).toBeGreaterThan(x);
    expect(sim.third.pos.x - sim.f.pos.x).toBeLessThan(rangeTmm!);
    sim.finish();
    sim.one('grab_connected');
    expect(sim.all('grab_missed')).toEqual([]);
  });

  /** The ticks of the misses after `move_active`, when a jab on the armor of the player comes on the first active frame. */
  function missesInHitStop(active: number): number[] {
    const context = withMove('k-dive', { active, selfMotion: [], grab: { ...dive.grab!, rangeTmm: 1000 } }, [large('fox'), testFighter('dummy')]);
    const sim = new Sim({ context, gap: 6000 });
    const jab = move('t-jab');
    sim.start('k-dive');
    // The jab is on its first active frame when the grab is on its last one.
    sim.untilFrame(dive.startup + active - jab.startup - 1);
    sim.hold(DUMMY, 0, 0, 'lp');
    sim.finish();
    expect(sim.one('hit').detail.armor).toBe(true);
    const start = sim.all('move_active').find((e) => e.detail.fighter === PLAYER)!.time;
    expect(sim.one('hit').time).toBe(start + active - 1);
    return sim.all('grab_missed').map((e) => e.time - sim.one('hit').time);
  }

  it('in the hit stop of an armored hit, a grab with a run misses one time, at its end', () => {
    expect(missesInHitStop(12)).toEqual([rules.hit.hitStop.light]);
  });

  it('there, a grab with one active frame gives the same misses as before this rule', () => {
    // Measured before the change (task 0721): one miss on each tick of the hit stop.
    expect(missesInHitStop(1)).toEqual([0, 1, 2, 3, 4, 5, 6]);
  });

  it('a grab with one active frame gives the same events as before this rule', () => {
    const names = ['move_active', 'grab_missed', 'grab_connected', 'move_recovery'];
    const play = (gap: number): unknown[] => {
      const sim = new Sim({ context: withMove('k-dive', { active: 1 }), gap }).start('k-dive').finish();
      const { time } = sim.one('move_active');
      return sim.events.filter((e) => names.includes(e.name)).map((e) => [e.name, e.time - time]);
    };
    expect(play(9000)).toEqual([['move_active', 0], ['grab_missed', 0], ['move_recovery', 1]]);
    expect(play(7000)).toEqual([['move_active', 0], ['grab_connected', 0], ['move_recovery', dive.grab!.holdTicks + 1]]);
  });

  it('two runs with the same inputs have the same hash on each tick', () => {
    expectSameHashes(() => new Sim({ gap: rangeTmm! + 5000 }).start('k-dive').finish());
  });
});

describe('rule 6: the scale of a hyper', () => {
  /** A beam hyper that hits this number of times. */
  const beamOf = (hits: number): StepContext => withMove('t-beam', { active: hits * 3 });
  const tenHits = beamOf(10);
  const ten = (scale: number): number[] => Array.from({ length: 10 }, () => scale);

  it.each([[0, 1000], [4, 700], [12, 500]])('after a combo of %i hits, each of the 10 hits of the beam has the scale %i', (hits, scale) => {
    const sim = new Sim({ context: tenHits });
    if (hits > 0) sim.inCombo(hits);
    sim.start('t-beam').finish();
    expect(sim.scales()).toEqual(ten(scale));
    expect(sim.all('hit').map((e) => e.detail.damage)).toEqual(ten(Math.trunc((22 * scale) / 1000)));
    expect(sim.all('hit').map((e) => e.detail.comboHits)).toEqual(Array.from({ length: 10 }, (_, i) => hits + 1 + i));
  });

  it.each([[0, 1000], [4, 700], [12, 500]])('after %i hits, the hit and the hold of a beatdown have the scale %i', (hits, scale) => {
    const sim = new Sim();
    if (hits > 0) sim.inCombo(hits);
    sim.start('k-beat');
    sim.untilEvent('combo_ended');
    expect(sim.scales()).toEqual(Array.from({ length: 5 }, () => scale));
    expect(sim.one('combo_ended').detail).toEqual({ target: DUMMY, hits: hits + 5, damage: (210 * scale) / 1000 });
  });

  it('the connection of a grab hyper and its hold have one scale', () => {
    const grab = { ...move('k-dive').grab!, holdHits: { count: 3, firstTick: 5, gapTicks: 5, damage: 40 } };
    const sim = new Sim({ gap: 7000, context: withMove('k-dive', { group: 'hyper', strength: 'hyper', freezeTicks: 30, meterCost: 1000, grab: { ...grab, reach: 2 } }) });
    // No grab takes a target in hit stun, so the combo is on a target that is free now.
    sim.start('k-dive');
    sim.untilFrame(6);
    sim.dummy.combo = { hits: 4, damage: 0, scalePermille: 700, gravityPermille: 1000, lastHitTick: 0, shoves: 0 };
    sim.dummy.hitStop = 5; // The end of the combo waits for the hit stop.
    sim.finish();
    expect(sim.scales()).toEqual([700, 700, 700]);
    expect(sim.dummy.health).toBe(1000 - 42 - 3 * 28);
  });

  it('a normal after the hyper has the scale of the hit count, and the next hyper reads that one', () => {
    const sim = new Sim({ context: beamOf(3), gap: 6000 }).start('t-beam');
    sim.untilEvent('beam_ended');
    sim.dummy.ticksLeft = 300;
    sim.finish();
    sim.dummy.pos.x = sim.f.pos.x + 6000;
    sim.hold(PLAYER, 0, 0, 'lp');
    sim.untilEvent('hit');
    // Hit 4 of the combo.
    expect(sim.scales()).toEqual([1000, 1000, 1000, 800]);
    sim.dummy.ticksLeft = 300;
    sim.finish();
    sim.start('t-beam').finish();
    expect(sim.scales().slice(4)).toEqual([700, 700, 700]);
  });

  it('a special keeps the old scale: its hits go down', () => {
    // With `mk`, no other special of the test style comes first.
    // The box is wide, so its reach is 1 in a special.
    const flare = move('t-beam').beam!;
    const beam = { ...flare, box: { ...flare.box, reach: 1 } } satisfies Move['beam'];
    const change = { beam, group: 'special', strength: 'special', freezeTicks: 0, meterCost: 0, active: 30, input: { motion: 'qcf-qcf', buttons: ['mk'] } } satisfies Partial<Move>;
    const sim = new Sim({ context: withMove('t-beam', change) });
    sim.start('t-beam').finish();
    expect(sim.scales()).toEqual([1000, 1000, 900, 800, 700, 600, 500, 400, 300, 300]);
  });

  it('two runs with the same inputs have the same hash on each tick', () => {
    expectSameHashes(() => new Sim({ context: tenHits }).inCombo(4).start('t-beam').finish());
  });
});

describe('rule 8: a beam waits with its owner', () => {
  const JAB_AT = 20;
  const stop = rules.hit.hitStop.light;

  /** A beam on the dummy. With a jab, the third fighter hits the owner from behind in the active frames. */
  function flare(owner: FighterDef, jab: boolean): Sim {
    const sim = new Sim({ context: makeContext(contactBundle(undefined, [owner, testFighter('dummy')])), third: -6500 });
    sim.third.facing = 1;
    sim.start('t-beam').untilFrame(JAB_AT);
    if (jab) sim.hold(THIRD, 0, 0, 'lp');
    sim.finish();
    sim.tick(); // An object sees the end of the move on the next tick.
    return sim;
  }

  const beamHits = (sim: Sim): number[] => sim.all('hit').filter((e) => e.detail.attacker === PLAYER).map((e) => e.time);

  it('armor takes a hit on the owner, and the beam does all its hits after the hit stop', () => {
    const control = flare(large('fox'), false);
    const sim = flare(large('fox'), true);
    const jab = sim.all('hit').find((e) => e.detail.attacker === THIRD)!;
    expect(jab.detail).toMatchObject({ target: PLAYER, armor: true });
    expect(sim.one('beam_ended')).toMatchObject({ time: control.one('beam_ended').time + stop, detail: { reason: 'done' } });
    expect(beamHits(control)).toHaveLength(17);
    // No hit in the hit stop, and then the same rhythm.
    expect(beamHits(sim)).toEqual(beamHits(control).map((time) => (time <= jab.time ? time : time + stop)));
  });

  it('a hit with no armor ends the beam with owner_hit', () => {
    const sim = flare(testFighter('fox'), true);
    const jab = sim.all('hit').find((e) => e.detail.attacker === THIRD)!;
    expect(sim.one('beam_ended')).toMatchObject({ time: jab.time + 1, detail: { reason: 'owner_hit' } });
  });

  it('with no hit on its owner, the beam hits every 3 ticks for its active frames', () => {
    const sim = flare(testFighter('fox'), false);
    const { time } = sim.one('beam_started');
    expect(beamHits(sim)).toEqual(Array.from({ length: 17 }, (_, i) => time + 3 * i));
    expect(sim.one('beam_ended')).toMatchObject({ time: time + 49, detail: { reason: 'done' } });
  });

  it('two runs with the same inputs have the same hash on each tick', () => {
    expectSameHashes(() => flare(large('fox'), true));
  });
});

describe('the content check', () => {
  const problems = (id: string, change: Partial<Move>): string[] =>
    checkContent({ ...contactBundle((m) => (m.id === id ? { ...m, ...change } : m)) }).problems.map((p) => p.message);
  const beat = move('k-beat');

  it('takes endsOnGuard for a strike and a rush only', () => {
    expect(problems('t-spin', { endsOnGuard: true })).toEqual([]);
    for (const id of ['t-shot', 't-beam', 'k-dive']) {
      expect(problems(id, { endsOnGuard: true })).toEqual([`${id}: endsOnGuard is only for the types "strike" and "rush"`]);
    }
  });

  it('refuses a kind that does not fit the data', () => {
    expect(problems('k-beat', { hyperKind: 'beam' })).toEqual(['k-beat: hyperKind "beam" needs the type "beam", and not "rush"']);
    expect(problems('k-beat', { hyperKind: 'grab' })).toEqual(['k-beat: hyperKind "grab" needs the type "grab", and not "rush"']);
    expect(problems('k-beat', { hyperKind: 'martial' })).toEqual([]);
    expect(problems('t-beam', { hyperKind: 'beam' })).toEqual([]);
    expect(problems('k-beat', { type: 'strike' })).toEqual(['k-beat: hyperKind "beatdown" needs the type "rush", and not "strike"']);
    expect(problems('k-beat', { endsOnGuard: false })).toEqual(['k-beat: hyperKind "beatdown" needs endsOnGuard']);
    const late = [testHit({ fromFrame: 9, toFrame: 10, box: beat.hits[0]!.box }), { ...beat.hits[0]!, fromFrame: 11 }];
    expect(problems('k-beat', { hits: late })).toEqual(['k-beat: hyperKind "beatdown" needs a first hit with "grabs"']);
    expect(problems('k-beat', { hits: [...late].reverse() })).toEqual(['k-beat: hyperKind "beatdown" needs a first hit with "grabs"']);
  });

  it('wants a least scale of a hyper from 1 to 1000', () => {
    const withMin = (hyperScaleMinPermille: number): number => {
      const bundle = contactBundle();
      return checkContent({ ...bundle, rules: { ...bundle.rules, hit: { ...bundle.rules.hit, hyperScaleMinPermille } } }).problems.length;
    };
    expect([1, 500, 1000].map(withMin)).toEqual([0, 0, 0]);
    expect([0, 1001].map(withMin)).toEqual([1, 1]);
  });

  it('wants the hold of a grab that does not wait to end before a move that connects on its last active frame', () => {
    const grab = { ...move('k-dive').grab!, attackerWaits: false, holdHits: { count: 1, firstTick: 5, gapTicks: 5, damage: 40 } };
    expect(problems('k-dive', { grab: { ...grab, holdTicks: 30 } })).toEqual([]);
    expect(problems('k-dive', { grab: { ...grab, holdTicks: 31 } }).join()).toMatch(/the hold of 31 ticks is longer than the move of the attacker/);
  });
});
