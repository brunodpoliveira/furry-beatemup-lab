// The two forms of the guard and the level of a hit. Each move of these tests has the same box for each level, and the box touches
// the stand box, the crouch box and the air box. So only the level decides.
import { describe, expect, it } from 'vitest';
import type { BodyType, Hit, HitLevel, Move } from '../src/content/schema.ts';
import {
  BUTTON_ORDER, createGame, DUMMY, hurtBox, isLow, makeContext, PLAYER, step,
  type FighterState, type GameEvent, type GameState, type Sign, type StepContext,
} from '../src/core/index.ts';
import { testBundle, testFighter, testHit, testMove, testMoves, type TestMoveValues } from './helpers/bundle.ts';
import { refuseFloats } from './helpers/state-check.ts';

const LEVELS: readonly HitLevel[] = ['high', 'mid', 'low', 'over'];
const GUARD = 1 << BUTTON_ORDER.indexOf('guard');
const ATTACK = 1 << BUTTON_ORDER.indexOf('mp');
const GAP = 6000;

/** What the target holds. `air`: it holds the two in the air, and they have no effect there. */
const FORMS = {
  stand: { z: 0, buttons: 0 },
  standGuard: { z: 0, buttons: GUARD },
  crouch: { z: 1, buttons: 0 },
  crouchGuard: { z: 1, buttons: GUARD },
  air: { z: 1, buttons: GUARD },
} as const;
type Form = keyof typeof FORMS;

/** Each move is on the button mp. */
const base = { id: 'g-hit', input: { motion: 'none', buttons: ['mp'] }, chainStep: 3, cancels: [] } satisfies TestMoveValues;
const tall = { y: 3000, h: 9000, reach: 0 } as const;
type HitValues = Partial<Omit<Hit, 'fromFrame' | 'toFrame' | 'box'>>;

function hitData(level: HitLevel, values: HitValues): Omit<Hit, 'fromFrame' | 'toFrame' | 'box'> {
  const { fromFrame: _from, toFrame: _to, box: _box, ...rest } = testHit({ level, ...values });
  return rest;
}

/** One move of each kind that hits one time with this level. */
const KINDS: Readonly<Record<'strike' | 'projectile' | 'beam', (level: HitLevel, values?: HitValues) => Move>> = {
  strike: (level, values = {}) => testMove({ ...base, hits: [testHit({ level, box: { x: 1000, w: 9000, ...tall }, ...values })] }),
  projectile: (level, values = {}) => testMove({
    ...base, type: 'projectile', active: 1, hits: [],
    projectile: { offset: { x: 1000, y: 0 }, speed: 600, lifeTicks: 30, max: 1, hit: { ...hitData(level, values), box: { x: 0, w: 2000, ...tall } } },
  }),
  beam: (level, values = {}) => testMove({
    ...base, type: 'beam', active: 1, hits: [],
    beam: { box: { x: 1000, w: 30000, ...tall }, hitEveryTicks: 1, hit: hitData(level, values) },
  }),
};
const kinds = Object.keys(KINDS) as (keyof typeof KINDS)[];

function contextOf(move: Move, bodyType: BodyType = 'normal'): StepContext {
  return makeContext(testBundle({ moves: [...testMoves(), move], fighters: [testFighter('fox'), testFighter('dummy', { bodyType })] }));
}

/** The player has the move, and the dummy holds a form of the guard in front of it. */
class Sim {
  state: GameState;
  readonly events: GameEvent[] = [];

  constructor(move: Move, form: Form, bodyType?: BodyType, readonly ctx = contextOf(move, bodyType)) {
    this.state = createGame({ seed: 1 }, this.ctx);
    this.dummy.pos.x = this.state.fighters[PLAYER]!.pos.x + GAP;
    this.hold(form);
    if (form === 'air') Object.assign(this.dummy, { status: 'air', grounded: false, pos: { ...this.dummy.pos, y: 4000 }, vel: { x: 0, y: 300, z: 0 } });
    this.tick(form === 'air' ? 0 : 2);
  }

  get dummy(): FighterState {
    return this.state.fighters[DUMMY]!;
  }

  /** The dummy mode `stand` writes no input, so the held input stays. */
  hold(form: Form): this {
    this.dummy.input.held = { x: 0, ...FORMS[form] };
    return this;
  }

  tick(ticks = 1, buttons = 0): this {
    for (let i = 0; i < ticks; i++) {
      const result = step(this.state, [{ kind: 'input', fighter: PLAYER, x: 0 as Sign, z: 0, buttons }], this.ctx);
      this.state = result.state;
      this.events.push(...result.events);
      refuseFloats(this.state);
    }
    return this;
  }

  attack(): this {
    return this.tick(1, ATTACK);
  }

  until(done: () => boolean): this {
    for (let i = 0; i < 100; i++) {
      if (done()) return this;
      this.tick();
    }
    throw new Error('the wait did not end');
  }

  untilEvent(name: GameEvent['name']): this {
    return this.until(() => this.all(name).length > 0);
  }

  all(name: GameEvent['name']): GameEvent[] {
    return this.events.filter((e) => e.name === name);
  }

  /** The events of each contact, in order. */
  get contacts(): string[] {
    return this.events.map((e) => e.name).filter((name) => ['hit', 'guarded', 'guard_failed'].includes(name));
  }
}

describe('which guard stops which level', () => {
  const [hits, guarded, fails, over] = [['hit'], ['guarded'], ['guard_failed', 'hit'], []];
  const TABLE: Readonly<Record<HitLevel, Readonly<Record<Form, readonly string[]>>>> = {
    high: { stand: hits, standGuard: guarded, crouch: over, crouchGuard: over, air: hits },
    mid: { stand: hits, standGuard: guarded, crouch: hits, crouchGuard: guarded, air: hits },
    low: { stand: hits, standGuard: fails, crouch: hits, crouchGuard: guarded, air: hits },
    over: { stand: hits, standGuard: guarded, crouch: hits, crouchGuard: fails, air: hits },
  };
  const cells = kinds.flatMap((kind) => LEVELS.flatMap((level) => (Object.keys(FORMS) as Form[]).map((form) => ({ kind, level, form }))));

  it.each(cells)('$kind, $level, $form', ({ kind, level, form }) => {
    const sim = new Sim(KINDS[kind](level), form).attack().tick(45);
    expect(sim.all('move_active')).toHaveLength(1);
    expect(sim.contacts).toEqual(TABLE[level][form]);
    if (kind === 'projectile') expect(sim.all('projectile_ended').map((e) => e.detail.reason)).toEqual([{ hit: 'hit', guarded: 'guard' }[TABLE[level][form].at(-1) ?? ''] ?? 'life']);
  });

  it('a high hit passes over a low body, also with a box that goes down to the floor', () => {
    const move = KINDS.strike('high', { reachDown: 3000 });
    expect(new Sim(move, 'crouch').attack().tick(45).contacts).toEqual([]);
    expect(new Sim(move, 'stand').attack().tick(45).contacts).toEqual(['hit']);
  });

  it('a high hit touches a target that stands up in the active frames', () => {
    const sim = new Sim(KINDS.strike('high'), 'crouch').attack().untilEvent('move_active');
    expect(sim.contacts).toEqual([]);
    expect(sim.hold('stand').tick(2).contacts).toEqual(['hit']);
  });

  it('a hit of each level misses a target in the air, when its box does not touch it', () => {
    for (const level of LEVELS) {
      const sim = new Sim(KINDS.strike(level), 'air');
      Object.assign(sim.dummy, { pos: { ...sim.dummy.pos, y: 25000 } });
      expect(sim.attack().tick(8).contacts, level).toEqual([]);
    }
  });
});

describe('the form of the guard', () => {
  it('the guard with Down has the low body and the crouch box, and so has the guard stun', () => {
    const sim = new Sim(KINDS.strike('mid'), 'standGuard');
    const { stand, crouch } = sim.ctx.fighterById.get('dummy')!.boxes;
    const body = (): unknown => [sim.dummy.status, isLow(sim.dummy), hurtBox(sim.dummy, sim.ctx).y1];
    expect(body()).toEqual(['guard', false, stand.h]);
    sim.hold('crouchGuard');
    expect(body()).toEqual(['guard', true, crouch.h]);
    sim.attack().untilEvent('guarded');
    expect(body()).toEqual(['blockstun', true, crouch.h]);
    sim.hold('standGuard');
    expect(body()).toEqual(['blockstun', false, stand.h]);
  });

  /** An overhead, and a low hit 10 ticks later: the hit stop has 6 of them. */
  const twoLevels = testMove({
    ...base, active: 6,
    hits: [
      testHit({ level: 'over', fromFrame: 5, toFrame: 5, box: { x: 1000, w: 9000, ...tall }, blockStun: 20, hitStun: 20, push: 0 }),
      testHit({ level: 'low', fromFrame: 9, toFrame: 9, box: { x: 1000, w: 9000, ...tall }, push: 0 }),
    ],
  });
  /** Plays the two hits. The target takes the second form this many ticks after the first contact. */
  const play = (first: Form, second: Form, after: number): Sim => {
    const sim = new Sim(twoLevels, first).attack();
    return sim.until(() => sim.contacts.length > 0).tick(after).hold(second).tick(20);
  };

  it('is the form of the stick on the tick of each hit: a change in the guard stun stops an overhead and then a low hit', () => {
    // In the hit stop, after it, and on the last tick before the low hit.
    for (const after of [0, 3, 7, 9]) {
      const sim = play('standGuard', 'crouchGuard', after);
      expect(sim.contacts, `after ${after} ticks`).toEqual(['guarded', 'guarded']);
      const [over, low] = sim.all('guarded').map((e) => e.time);
      expect(low! - over!).toBe(10);
    }
  });

  it('with no change, one of the two hits beats the guard', () => {
    expect(play('standGuard', 'standGuard', 5).contacts).toEqual(['guarded', 'guard_failed', 'hit']);
    // After the first full hit, the target is in the hit stun and does not guard.
    expect(play('crouchGuard', 'crouchGuard', 5).contacts).toEqual(['guard_failed', 'hit', 'hit']);
  });

  it('a guard stun with no guard button is no guard, so a hit gives no guard_failed', () => {
    expect(play('standGuard', 'stand', 5).contacts).toEqual(['guarded', 'hit']);
    expect(play('standGuard', 'crouch', 5).contacts).toEqual(['guarded', 'hit']);
  });
});

describe('a guard that fails', () => {
  const beats = [['low', 'standGuard', 'stand'], ['over', 'crouchGuard', 'crouch']] as const;
  const effects: Readonly<Record<string, HitValues>> = {
    'the stun and the push': { damage: 60, hitStun: 21, push: 240 },
    'the launch': { damage: 60, hitStun: 0, push: 0, launch: { vx: 90, vy: 1100 } },
    'the knockdown': { damage: 60, hitStun: 0, push: 240, knockdown: true },
  };
  const cases = kinds.flatMap((kind) => beats.flatMap(([level, guard, free]) => Object.keys(effects).map((what) => ({ kind, level, guard, free, what }))));

  it.each(cases)('gives $what of the data, as on a target with no guard: $kind, $level', ({ kind, level, guard, free, what }) => {
    // A special does chip damage to a guard that holds.
    const move: Move = { ...KINDS[kind](level, effects[what]), strength: 'special' };
    const [guards, stands] = [guard, free].map((form) => new Sim(move, form).attack().untilEvent('hit'));
    const result = ({ dummy, events }: Sim): unknown => {
      const { status, ticksLeft, health, vel, grounded, combo, knockdownOnLanding } = dummy;
      return [{ status, ticksLeft, health, vel, grounded, combo, knockdownOnLanding }, events.filter((e) => ['hit', 'launched', 'knocked_down'].includes(e.name))];
    };
    expect(result(guards!)).toEqual(result(stands!));
    expect(guards!.dummy.health).toBe(940);
    expect(stands!.all('guard_failed')).toEqual([]);
  });

  it.each(kinds)('emits guard_failed one time, before the hit and on its tick: %s', (kind) => {
    for (const [level, guard] of beats) {
      const sim = new Sim(KINDS[kind](level), guard).attack().untilEvent('hit');
      const [failed, ...more] = sim.all('guard_failed');
      expect(more).toEqual([]);
      expect(failed!.detail).toEqual({ attacker: PLAYER, target: DUMMY, moveId: 'g-hit', level });
      expect(failed!.time).toBe(sim.all('hit')[0]!.time);
      expect(sim.events.indexOf(failed!)).toBeLessThan(sim.events.indexOf(sim.all('hit')[0]!));
    }
  });

  it('comes before the armor: a guard that holds stops the hit, and the armor takes the hit that beats the guard', () => {
    // The test rules give a large body armor against a light hit.
    const held = new Sim(KINDS.strike('low'), 'crouchGuard', 'large').attack().tick(45);
    expect(held.contacts).toEqual(['guarded']);
    expect(held.dummy.health).toBe(1000);

    const failed = new Sim(KINDS.strike('low'), 'standGuard', 'large').attack().untilEvent('hit');
    expect(failed.contacts).toEqual(['guard_failed', 'hit']);
    expect(failed.all('hit')[0]!.detail).toMatchObject({ armor: true, damage: 30, hitStun: 0 });
    expect(failed.dummy).toMatchObject({ status: 'guard', health: 970 });
  });
});
