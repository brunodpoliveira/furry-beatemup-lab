import { describe, expect, it } from 'vitest';
import type { Button, Move } from '../src/content/schema.ts';
import {
  BUTTON_ORDER, createGame, DUMMY, hashState, PLAYER, step,
  type Command, type Facing, type FighterState, type GameEvent, type GameState, type Sign, type StepContext,
} from '../src/core/index.ts';
import { testContext, testFighter, testMoves } from './helpers/bundle.ts';

const ctx = testContext();
const { rules } = ctx.content;
const shot = ctx.moveById.get('t-shot')!;
const beam = ctx.moveById.get('t-beam')!;

/** The test moves, with a change of one of them. */
function withMove(id: string, change: (m: Move) => Partial<Move>): StepContext {
  return testContext({ moves: testMoves().map((m) => (m.id === id ? { ...m, ...change(m) } : m)) });
}

function mask(...buttons: Button[]): number {
  return buttons.reduce((m, b) => m | (1 << BUTTON_ORDER.indexOf(b)), 0);
}

/** Plays real inputs through `step`. The player stands `gap` in front of the dummy, with one bar of meter. */
class Sim {
  state: GameState;
  readonly events: GameEvent[] = [];
  private readonly ctx: StepContext;

  constructor(options: { gap?: number; facing?: Facing; context?: StepContext } = {}) {
    const { gap = 20000, facing = 1, context = ctx } = options;
    this.ctx = context;
    this.state = createGame({ seed: 1 }, context);
    this.f.pos.x = 60000;
    this.f.facing = facing;
    this.f.meter = 1000;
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
    }
  }

  /** `fwd` is relative to the facing of the player. */
  hold(fwd: Sign, z: Sign, ...buttons: Button[]): void {
    this.tick(1, [{ kind: 'input', fighter: PLAYER, x: (fwd * this.f.facing || 0) as Sign, z, buttons: mask(...buttons) }]);
  }

  qcf(): void {
    this.hold(0, 1);
    this.hold(1, 1);
    this.hold(1, 0);
  }

  shoot(): void {
    this.qcf();
    this.hold(0, 0, 'lp');
  }

  flare(): void {
    this.qcf();
    this.qcf();
    this.hold(0, 0, 'lp');
  }

  until(done: () => boolean, what: string): void {
    for (let i = 0; !done(); i++) {
      if (i > 400) throw new Error(`${what} did not come`);
      this.tick();
    }
  }

  untilEvent(name: GameEvent['name']): GameEvent {
    this.until(() => this.all(name).length > 0, name);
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
}

describe('a projectile', () => {
  it.each([1, -1] as const)('starts on the first active frame and flies toward the facing %i', (facing) => {
    const sim = new Sim({ facing });
    sim.shoot();
    const from = { ...sim.f.pos };
    const spawned = sim.untilEvent('projectile_spawned');
    expect(spawned.time).toBe(sim.one('move_active').time);
    expect(spawned.detail).toEqual({ id: 1, owner: PLAYER, moveId: 't-shot' });
    const { offset, speed, lifeTicks } = shot.projectile!;
    // It moves on the tick that makes it too.
    for (let n = 1; n <= 5; n++) {
      expect(sim.state.projectiles).toEqual([{
        id: 1, owner: PLAYER, moveId: 't-shot', facing, ticksLeft: lifeTicks - n,
        pos: { x: from.x + facing * (offset.x + n * speed), y: offset.y, z: from.z },
      }]);
      expect(() => hashState(sim.state)).not.toThrow();
      sim.tick();
    }
  });

  it.each([1, -1] as const)('hits the dummy one time and ends, facing %i', (facing) => {
    const sim = new Sim({ facing });
    const at = sim.dummy.pos.x;
    sim.shoot();
    const hit = sim.untilEvent('hit');
    expect(hit.detail).toMatchObject({ attacker: PLAYER, target: DUMMY, moveId: 't-shot', damage: 70, comboHits: 1, hitStop: 9 });
    expect(sim.dummy).toMatchObject({ status: 'hitstun', hitStop: 9, vel: { x: facing * 200 } });
    expect(sim.f.hitStop).toBe(0); // The owner does not stop.
    expect(sim.state.projectiles).toEqual([]);
    expect(sim.one('projectile_ended')).toMatchObject({ time: hit.time, detail: { id: 1, reason: 'hit' } });
    sim.tick(80); // After the end of the combo, and before the dummy resets.
    sim.one('combo_ended');
    expect(sim.all('training_reset')).toEqual([]);
    sim.one('hit');
    expect(sim.dummy.health).toBe(930);
    expect(facing * (sim.dummy.pos.x - at)).toBeGreaterThan(0);
  });

  it('ends at a guard, and does chip damage', () => {
    const sim = new Sim();
    sim.dummy.input.held.buttons = mask('guard');
    sim.shoot();
    expect(sim.untilEvent('projectile_ended').detail.reason).toBe('guard');
    expect(sim.one('guarded').detail).toMatchObject({ moveId: 't-shot', chip: 7 });
    expect(sim.all('hit')).toEqual([]);
  });

  it('flies through a target that no hit touches', () => {
    const sim = new Sim();
    sim.dummy.status = 'knockdown';
    sim.dummy.ticksLeft = 400;
    sim.shoot();
    expect(sim.untilEvent('projectile_ended').detail.reason).toBe('wall');
    expect(sim.all('hit')).toEqual([]);
  });

  it.each([1, -1] as const)('that misses in depth flies to the wall, facing %i', (facing) => {
    const sim = new Sim({ facing });
    sim.dummy.pos.z = 2500;
    sim.state.training.dummyPlane = 'back';
    sim.shoot();
    const spawned = sim.untilEvent('projectile_spawned').time;
    const ended = sim.untilEvent('projectile_ended');
    expect(ended.detail).toEqual({ id: 1, reason: 'wall' });
    // The owner walked a little in the motion, so the distance counts from its place. The first tick is the spawn.
    const toWall = facing === 1 ? rules.room.lengthTmm - sim.f.pos.x : sim.f.pos.x;
    const { offset, speed } = shot.projectile!;
    expect(ended.time - spawned).toBe(Math.ceil((toWall - offset.x) / speed) - 1);
    expect(sim.all('hit')).toEqual([]);
  });

  it('that misses ends with its life when the wall is far', () => {
    const lifeTicks = 20;
    const sim = new Sim({ context: withMove('t-shot', (m) => ({ projectile: { ...m.projectile!, lifeTicks } })) });
    sim.dummy.pos.z = 2500;
    sim.state.training.dummyPlane = 'back';
    sim.shoot();
    const spawned = sim.untilEvent('projectile_spawned').time;
    const ended = sim.untilEvent('projectile_ended');
    expect(ended.detail.reason).toBe('life');
    expect(ended.time - spawned).toBe(lifeTicks - 1);
  });

  it('stops a second one while it flies, and permits it after its end', () => {
    const sim = new Sim();
    sim.dummy.pos.z = 2500;
    sim.state.training.dummyPlane = 'back';
    sim.shoot();
    sim.until(() => sim.f.move === null, 'the end of the move');
    expect(sim.state.projectiles).toHaveLength(1);
    sim.shoot();
    expect(sim.all('move_started').map((e) => e.detail.moveId)).toEqual(['t-shot', 't-jab']);
    sim.untilEvent('projectile_ended');
    sim.shoot();
    expect(sim.all('move_started').at(-1)!.detail.moveId).toBe('t-shot');
  });

  it('gives its result to the move that made it, while that move plays', () => {
    const near = new Sim({ gap: 12000 });
    near.shoot();
    near.untilEvent('hit');
    expect(near.f.move).toMatchObject({ moveId: 't-shot', result: 'hit' });

    // The projectile is in the air when the jab plays.
    const far = new Sim({ gap: 45000 });
    far.shoot();
    far.until(() => far.f.move === null, 'the end of the shot');
    far.until(() => far.state.projectiles[0]!.pos.x > far.dummy.pos.x - 7000, 'the flight');
    far.hold(0, 0);
    far.hold(0, 0, 'lp');
    far.untilEvent('hit');
    expect(far.f.move).toMatchObject({ moveId: 't-jab', result: 'whiff' });
  });

  it('does not give its result to a later start of the same move', () => {
    const two = withMove('t-shot', (m) => ({ projectile: { ...m.projectile!, max: 2 } }));
    const sim = new Sim({ gap: 45000, context: two });
    sim.shoot();
    sim.until(() => sim.f.move === null, 'the end of the shot');
    sim.shoot();
    expect(sim.f.move?.moveId).toBe('t-shot');
    sim.until(() => sim.all('hit').length === 1, 'the hit of the first projectile');
    expect(sim.f.move).toMatchObject({ moveId: 't-shot', result: 'whiff' });
  });
});

describe('a beam', () => {
  const { active, startup } = beam;
  const { hitEveryTicks } = beam.beam!;
  // The first hit is on the first active tick, then one every 3 ticks: ticks 0, 3, ..., 48 of the 50 ticks.
  const HITS = 17;

  it.each([1, -1] as const)('hits the dummy 17 times in 50 ticks, facing %i', (facing) => {
    expect(HITS).toBe(Math.ceil(active / hitEveryTicks));
    const sim = new Sim({ facing });
    sim.flare();
    const ended = sim.untilEvent('beam_ended');
    const started = sim.one('beam_started');
    expect(started.detail).toEqual({ id: 1, owner: PLAYER, moveId: 't-beam' });
    expect(started.time).toBe(sim.one('move_started').time + beam.freezeTicks + startup);
    expect(started.time).toBe(sim.one('move_active').time);
    expect(ended.detail).toEqual({ id: 1, reason: 'done' });
    expect(ended.time - started.time).toBe(active - 1);
    expect(sim.state.beams).toEqual([]);
    const hits = sim.all('hit');
    expect(hits.map((e) => e.time - started.time)).toEqual(Array.from({ length: HITS }, (_, i) => i * hitEveryTicks));
    expect(hits.map((e) => e.detail.comboHits)).toEqual(Array.from({ length: HITS }, (_, i) => i + 1));
    expect(sim.f).toMatchObject({ hitStop: 0, move: { moveId: 't-beam', result: 'hit' } });
    sim.tick(60); // After the end of the combo, and before the dummy resets.
    expect(sim.all('training_reset')).toEqual([]);
    expect(sim.all('hit')).toHaveLength(HITS);
    expect(sim.one('combo_ended').detail.hits).toBe(HITS);
    expect(facing * (sim.dummy.pos.x - 60000)).toBeGreaterThan(20000); // Away from the owner.
  });

  it('gives chip damage for each guarded hit', () => {
    const sim = new Sim();
    sim.dummy.input.held.buttons = mask('guard');
    sim.flare();
    sim.untilEvent('beam_ended');
    expect(sim.all('guarded')).toHaveLength(HITS);
    expect(sim.dummy.health).toBe(1000 - HITS * 2);
  });

  it('keeps its rhythm while it touches nobody', () => {
    const sim = new Sim();
    const { x } = sim.dummy.pos;
    sim.dummy.pos.x = sim.f.pos.x - 10000; // Behind the owner: a hyper reaches each plane.
    sim.flare();
    const started = sim.untilEvent('beam_started').time;
    sim.tick();
    expect(sim.all('hit')).toEqual([]);
    sim.dummy.pos.x = x;
    expect(sim.untilEvent('hit').time - started).toBe(hitEveryTicks);
  });

  it('reaches as far as the body scale of its owner gives', () => {
    const cub = testContext({ fighters: [testFighter('fox', { bodyType: 'cub' }), testFighter('dummy')] });
    // The far edge is at 65000 for the normal body and at 48750 for the cub. The body of the dummy starts 2500 before its centre.
    for (const [context, gap, hits] of [[ctx, 51250, HITS], [cub, 51250, 0], [cub, 51249, HITS]] as const) {
      const sim = new Sim({ context });
      sim.flare();
      sim.dummy.pos.x = sim.f.pos.x + gap; // The owner moved in the motion, and it stands now.
      sim.untilEvent('beam_ended');
      expect(sim.all('hit')).toHaveLength(hits);
    }
  });

  it('ends when a hit takes its owner out of the move', () => {
    const sim = new Sim({ gap: -6000 }); // The dummy stands behind the player.
    sim.dummy.facing = 1;
    sim.dummy.control = 'player';
    sim.flare();
    sim.untilEvent('beam_started');
    sim.tick(1, [{ kind: 'input', fighter: DUMMY, x: 0, z: 0, buttons: mask('lp') }]);
    const hit = sim.untilEvent('hit');
    expect(hit.detail).toMatchObject({ attacker: DUMMY, target: PLAYER });
    const ended = sim.untilEvent('beam_ended');
    expect(ended).toMatchObject({ time: hit.time + 1, detail: { id: 1, reason: 'owner_hit' } });
    expect(sim.state.beams).toEqual([]);
  });
});

describe('the combo of the slice', () => {
  it.each([1, -1] as const)('the jab into the shot into the beam is one combo, facing %i', (facing) => {
    const sim = new Sim({ gap: 6000, facing });
    sim.hold(0, 0, 'lp');
    sim.untilEvent('hit');
    sim.shoot();
    sim.untilEvent('projectile_ended');
    sim.flare();
    sim.untilEvent('combo_ended');
    expect(sim.all('move_started').map((e) => [e.detail.moveId, e.detail.cancelOf])).toEqual([
      ['t-jab', null], ['t-shot', 't-jab'], ['t-beam', 't-shot'],
    ]);
    const hits = sim.all('hit');
    expect(hits.slice(0, 3).map((e) => [e.detail.moveId, e.detail.damage])).toEqual([['t-jab', 30], ['t-shot', 70], ['t-beam', 19]]);
    expect(hits.map((e) => e.detail.comboHits)).toEqual(Array.from({ length: 19 }, (_, i) => i + 1));
    // Two hits come before the beam, so each hit of the hyper has the scale of hit 3.
    expect(hits.slice(2).map((e) => e.detail.scalePermille)).toEqual(Array.from({ length: 17 }, () => 1000 - rules.hit.scaleStepPermille));
    expect(sim.one('combo_ended').detail).toEqual({
      target: DUMMY, hits: 19, damage: hits.reduce((sum, e) => sum + (e.detail.damage as number), 0),
    });
  });
});
