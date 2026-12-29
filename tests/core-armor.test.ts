// The armor of a body type: a weak hit does its damage and does not interrupt (GDD, section 7, "Armor").
import { describe, expect, it } from 'vitest';
import { BODY_TYPES, STRENGTHS, type BodyType, type Button, type ContentBundle, type Move, type Strength } from '../src/content/schema.ts';
import {
  BUTTON_ORDER, createGame, DUMMY, hashState, PLAYER, step,
  type ActiveMove, type Command, type FighterState, type GameEvent, type GameState, type StepContext,
} from '../src/core/index.ts';
import { testContext, testFighter, testHit, testMove, testMoves, testRules } from './helpers/bundle.ts';

const HIT_STOP = testRules().hit.hitStop;
const JAB_ACTIVE = 4; // The jab starts on tick 0. Its first active frame plays on tick 4.
const PUSH = 150;
/** The way of a push of 150 with a friction of 60. */
const PUSH_WAY = 150 + 90 + 30;

/** The test bundle with a dummy of this body type. `strength` is the strength of the jab. */
function context(options: { dummy?: BodyType; player?: BodyType; strength?: Strength; jab?: Partial<Move>; bundle?: Partial<ContentBundle> } = {}): StepContext {
  const { dummy = 'large', player = 'normal', strength = 'light', jab = {}, bundle = {} } = options;
  return testContext({
    moves: testMoves().map((m) => (m.id === 't-jab' ? testMove({ strength, ...jab }) : m)),
    fighters: [testFighter('fox', { bodyType: player }), testFighter('dummy', { bodyType: dummy })],
    ...bundle,
  });
}

const mask = (buttons: readonly Button[]): number => buttons.reduce((m, b) => m | (1 << BUTTON_ORDER.indexOf(b)), 0);

/** Plays real inputs through `step`. The player stands in front of the dummy. */
class Sim {
  state: GameState;
  readonly events: GameEvent[] = [];
  private readonly ctx: StepContext;

  constructor(ctx: StepContext = context(), gap = 6000) {
    this.ctx = ctx;
    this.state = createGame({ seed: 1 }, ctx);
    this.f.pos.x = 60000;
    this.dummy.pos.x = 60000 + gap;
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

  press(...buttons: Button[]): void {
    this.tick(1, [{ kind: 'input', fighter: PLAYER, x: 0, z: 0, buttons: mask(buttons) }]);
  }

  /** The jab, up to and with the tick of its hit. */
  jab(): this {
    this.press('lp');
    this.tick(JAB_ACTIVE);
    return this;
  }

  all(name: GameEvent['name']): GameEvent[] {
    return this.events.filter((e) => e.name === name);
  }

  one(name: GameEvent['name']): GameEvent {
    const found = this.all(name);
    expect(found, name).toHaveLength(1);
    return found[0]!;
  }

  play(fighter: FighterState, moveId: string, frame: number): void {
    const move: ActiveMove = { moveId, frame, result: 'whiff', hitLog: [], landedAtFrame: 0, armorLeft: 0, buttons: [], openGroups: [] };
    Object.assign(fighter, { status: 'move', statusTicks: frame, move });
  }
}

describe('the armor of the large body', () => {
  it.each(STRENGTHS)('and a %s hit', (strength) => {
    const sim = new Sim(context({ strength })).jab();
    const armored = strength === 'light' || strength === 'medium';
    expect(sim.one('hit').detail.armor).toBe(armored ? true : undefined);
    expect(sim.dummy.status).toBe(armored ? 'neutral' : 'hitstun');
    expect(sim.dummy.health).toBe(970);
  });

  it.each(['cub', 'normal'] as const)('is not there for the body type %s', (dummy) => {
    for (const strength of STRENGTHS) {
      const sim = new Sim(context({ dummy, strength }), 5000).jab();
      expect(sim.dummy.status, strength).toBe('hitstun');
      expect(sim.one('hit').detail, strength).not.toHaveProperty('armor');
      expect(sim.f.recoilX, strength).toBe(0);
    }
  });

  it('reads the strengths of each body type from the rules', () => {
    for (const dummy of BODY_TYPES) {
      const rules = testRules();
      rules.hit.armor = { cub: [], normal: [], large: [], [dummy]: ['heavy'] };
      const statusAfter = (strength: Strength): string => new Sim(context({ dummy, strength, bundle: { rules } }), 5000).jab().dummy.status;
      expect([statusAfter('light'), statusAfter('heavy')], dummy).toEqual(['hitstun', 'neutral']);
    }
  });

  it('gives the whole event, with no hit stun and the advantage of a free target', () => {
    const sim = new Sim().jab();
    expect(sim.one('hit').detail).toEqual({
      attacker: PLAYER, target: DUMMY, moveId: 't-jab', damage: 30, scalePermille: 1000, comboHits: 1, hitStun: 0, hitStop: 6,
      advantage: -(3 + 7 - 1), armor: true,
    });
  });

  it('gives both fighters the hit stop', () => {
    const sim = new Sim(context({ strength: 'medium' })).jab();
    expect([sim.f.hitStop, sim.dummy.hitStop]).toEqual([HIT_STOP.medium, HIT_STOP.medium]);
  });

  it.each([['ground', {}], ['launch', { launch: { vx: 80, vy: 1300 } }], ['knockdown', { knockdown: true }]] as const)('stops the %s reaction', (_, change) => {
    const sim = new Sim(context({ jab: { hits: [testHit(change)] } })).jab();
    const { x } = sim.dummy.pos;
    sim.tick(40);
    expect(sim.dummy).toMatchObject({ status: 'neutral', grounded: true, vel: { x: 0, y: 0, z: 0 }, pos: { x, y: 0 } });
    for (const name of ['launched', 'knocked_down', 'status_changed'] as const) {
      expect(sim.all(name).filter((e) => (e.detail.target ?? e.detail.fighter) === DUMMY), name).toEqual([]);
    }
  });
});

describe('the push of an armored hit', () => {
  it.each([1, -1] as const)('goes to the attacker, on the side %i of the target', (side) => {
    const sim = new Sim();
    sim.f.pos.x = sim.dummy.pos.x - side * 6000;
    sim.f.facing = side;
    const { x } = sim.f.pos;
    sim.jab();
    expect(sim.f.recoilX).toBe(-side * PUSH);
    sim.tick(HIT_STOP.light);
    expect(sim.f.pos.x).toBe(x);
    sim.tick(20);
    expect(sim.f.pos.x - x).toBe(-side * PUSH_WAY);
    expect(sim.f.recoilX).toBe(0);
    expect(() => hashState(sim.state)).not.toThrow();
  });

  it('opens the same distance as a normal hit, and the move of the attacker keeps its frames', () => {
    const [large, normal] = (['large', 'normal'] as const).map((dummy) => {
      const sim = new Sim(context({ dummy })).jab();
      sim.tick(30);
      return { gap: sim.dummy.pos.x - sim.f.pos.x, frames: sim.one('move_ended').detail.frames };
    });
    expect(large).toEqual(normal);
  });

  it('stops at the wall', () => {
    const sim = new Sim();
    sim.f.pos.x = 2300;
    sim.dummy.pos.x = 8300;
    sim.jab().tick(30);
    expect(sim.f.pos.x).toBe(2250);
  });

  it('goes away with a reset of the room', () => {
    const sim = new Sim().jab();
    sim.tick(1, [{ kind: 'training-reset', dummyPlace: 'center' }]);
    expect(sim.f.recoilX).toBe(0);
  });

  it('does not go to the owner of a projectile', () => {
    const rules = testRules();
    rules.hit.armor.large = ['special'];
    const sim = new Sim(context({ bundle: { rules } }));
    const { x } = sim.f.pos;
    sim.state.projectiles.push({ id: 1, owner: PLAYER, moveId: 't-shot', pos: { x: x + 3000, y: 10000, z: sim.f.pos.z }, facing: 1, ticksLeft: 60 });
    sim.tick(20);
    expect(sim.one('hit').detail.armor).toBe(true);
    expect(sim.one('projectile_ended').detail.reason).toBe('hit');
    expect(sim.f).toMatchObject({ recoilX: 0, hitStop: 0, pos: { x } });
  });
});

describe('a large fighter goes on with what it does', () => {
  it('finishes its move through a jab, and hits back', () => {
    const sim = new Sim();
    // The hook of the dummy has its first active frame, 10, three ticks after the jab.
    sim.play(sim.dummy, 't-hook', 2);
    sim.jab();
    const { frame } = sim.dummy.move!;
    expect(frame).toBe(7);
    sim.tick(HIT_STOP.light);
    expect(sim.dummy.move?.frame).toBe(frame);
    sim.tick(3);
    expect(sim.all('hit').map((e) => [e.detail.attacker, e.detail.moveId])).toEqual([[PLAYER, 't-jab'], [DUMMY, 't-hook']]);
    expect(sim.f.status).toBe('hitstun');
    // The push of the hook takes the place of the slide.
    expect(sim.f.recoilX).toBe(0);
    sim.tick(60);
    expect(sim.all('move_ended').find((e) => e.detail.fighter === DUMMY)?.detail).toMatchObject({ moveId: 't-hook', reason: 'done', frames: 32 });
  });

  it('loses its move to a heavy hit', () => {
    const sim = new Sim(context({ strength: 'heavy' }));
    sim.play(sim.dummy, 't-hook', 2);
    sim.jab();
    expect(sim.dummy).toMatchObject({ status: 'hitstun', move: null });
    expect(sim.one('move_ended').detail).toMatchObject({ fighter: DUMMY, reason: 'hit' });
  });

  it('keeps its walk', () => {
    const sim = new Sim();
    sim.dummy.input.held = { x: 1, z: 0, buttons: 0 };
    const { x } = sim.dummy.pos;
    sim.jab();
    expect(sim.one('hit').detail.armor).toBe(true);
    expect(sim.dummy.status).toBe('neutral');
    sim.tick(HIT_STOP.light + 3);
    // Five ticks before the hit and three after the hit stop.
    expect(sim.dummy.pos.x - x).toBe(8 * testRules().movement.walkSpeedX);
  });

  it('keeps its dash and the ticks of it', () => {
    const sim = new Sim(context(), 11000);
    Object.assign(sim.dummy, { status: 'dash', ticksLeft: 18, vel: { x: -917, y: 0, z: 0 } });
    sim.jab();
    expect(sim.one('hit').detail.armor).toBe(true);
    expect(sim.dummy).toMatchObject({ status: 'dash', ticksLeft: 13, vel: { x: -917 } });
    sim.tick(HIT_STOP.light + 13);
    expect(sim.dummy.status).toBe('neutral');
  });

  it('keeps its jump', () => {
    const sim = new Sim();
    Object.assign(sim.dummy, { status: 'air', grounded: false, pos: { ...sim.dummy.pos, y: 6000 }, vel: { x: 0, y: 0, z: 0 } });
    sim.jab();
    expect(sim.one('hit').detail.armor).toBe(true);
    const { y } = sim.dummy.vel;
    expect(sim.dummy).toMatchObject({ status: 'air', grounded: false, knockdownOnLanding: false, combo: { gravityPermille: 1000 } });
    sim.tick(HIT_STOP.light + 1);
    expect(sim.dummy.vel.y).toBe(y - 54);
    sim.tick(40);
    expect(sim.dummy).toMatchObject({ status: 'neutral', grounded: true });
  });

  it('keeps the stun and the fall of an earlier heavy hit', () => {
    const stunned = new Sim();
    Object.assign(stunned.dummy, { status: 'hitstun', ticksLeft: 20 });
    stunned.jab();
    expect(stunned.dummy).toMatchObject({ status: 'hitstun', ticksLeft: 15 });

    const falling = new Sim();
    Object.assign(falling.dummy, { status: 'launched', grounded: false, knockdownOnLanding: true, pos: { ...falling.dummy.pos, y: 6000 } });
    falling.jab();
    expect(falling.one('hit').detail.armor).toBe(true);
    expect(falling.dummy).toMatchObject({ status: 'launched', combo: { hits: 1, gravityPermille: 1000 } });
    expect(falling.all('launched')).toEqual([]);
  });

  it('keeps its move when both fighters hit on one tick, and the other fighter loses its move', () => {
    const ctx = context();
    const sim = new Sim(ctx);
    sim.play(sim.dummy, 't-jab', 0);
    sim.jab();
    expect(sim.all('hit').map((e) => e.detail.armor)).toEqual([true, undefined]);
    expect(sim.dummy).toMatchObject({ status: 'move', move: { moveId: 't-jab', frame: 5, result: 'hit' } });
    expect(sim.f).toMatchObject({ status: 'hitstun', move: null, recoilX: 0, vel: { x: -PUSH } });
  });
});

describe('the damage, the combo and the meter of an armored hit', () => {
  it('are the same as for a normal hit', () => {
    const [large, normal] = (['large', 'normal'] as const).map((dummy) => {
      const sim = new Sim(context({ dummy }));
      // The fifth hit of a combo.
      Object.assign(sim.dummy, { status: 'hitstun', ticksLeft: 30 });
      sim.dummy.combo = { hits: 4, damage: 200, scalePermille: 700, gravityPermille: 1000, lastHitTick: 0, shoves: 0 };
      sim.jab();
      const { damage, scalePermille, comboHits } = sim.one('hit').detail;
      return { damage, scalePermille, comboHits, combo: sim.dummy.combo, health: sim.dummy.health, meter: sim.f.meter };
    });
    expect(large).toEqual(normal);
    expect(large).toMatchObject({ damage: 21, comboHits: 5, combo: { scalePermille: 600 }, meter: 30 });
  });

  it('end the combo after the hit stop, because the target is free', () => {
    const sim = new Sim().jab();
    expect(sim.dummy.combo).toMatchObject({ hits: 1, damage: 30 });
    sim.tick(HIT_STOP.light);
    expect(sim.all('combo_ended')).toEqual([]);
    sim.tick();
    expect(sim.one('combo_ended').detail).toEqual({ target: DUMMY, hits: 1, damage: 30 });
  });

  it('let the attacker cancel on hit, so a heavy normal of the chain interrupts', () => {
    const sim = new Sim().jab();
    expect(sim.f.move?.result).toBe('hit');
    sim.press('hp');
    sim.tick(HIT_STOP.light + 12);
    expect(sim.all('move_started').map((e) => e.detail.cancelOf)).toEqual([null, 't-jab']);
    expect(sim.all('hit').map((e) => e.detail.armor)).toEqual([true, undefined]);
    expect(sim.dummy.status).toBe('hitstun');
  });
});

describe('the guard and the grabs against the large body', () => {
  it('has the block stun, the push and the event of a guarded hit', () => {
    const sim = new Sim();
    sim.dummy.input.held.buttons = mask(['guard']);
    sim.tick();
    sim.jab();
    expect(sim.all('hit')).toEqual([]);
    expect(sim.one('guarded').detail).not.toHaveProperty('armor');
    expect(sim.dummy).toMatchObject({ status: 'blockstun', vel: { x: PUSH / 2 } });
    expect(sim.f.recoilX).toBe(0);
  });

  it('is thrown by a throw of the strength medium, out of its move too', () => {
    const sim = new Sim();
    sim.play(sim.dummy, 't-hook', 1);
    sim.press('lp', 'lk');
    sim.tick(10);
    expect(sim.one('grab_connected').detail).toMatchObject({ target: DUMMY, moveId: 't-throw' });
    expect(sim.dummy).toMatchObject({ status: 'thrown', move: null, health: 900 });
    sim.tick(80);
    expect(sim.one('knocked_down').detail.target).toBe(DUMMY);
  });

  it.each([['light', 0], ['heavy', 1]] as const)('and "on hit, grab" of the strength %s gives %i holds', (strength, holds) => {
    const jab: Partial<Move> = {
      hits: [testHit({ grabs: true })], cancels: [],
      grab: { damage: 0, holdTicks: 10, attackerWaits: true, throw: { vx: 500, vy: 700 } },
    };
    const sim = new Sim(context({ strength, jab })).jab();
    expect(sim.all('hit')).toHaveLength(1);
    expect(sim.all('grab_connected')).toHaveLength(holds);
    expect(sim.dummy.status).toBe(holds ? 'thrown' : 'neutral');
  });

  it('does not lose the wait of its own hold to a light hit', () => {
    const sim = new Sim(context({ player: 'large' }));
    sim.play(sim.f, 't-hook', 14);
    sim.f.waitTicks = 9;
    sim.play(sim.dummy, 't-jab', 0);
    sim.tick(JAB_ACTIVE + 1);
    expect(sim.one('hit').detail).toMatchObject({ attacker: DUMMY, armor: true });
    expect(sim.f).toMatchObject({ status: 'move', waitTicks: 4, move: { moveId: 't-hook', frame: 14 } });
  });
});
