// The rules 10 and 11 of the roster styles (docs/styles/CORE-RULES.md, sections 12 and 13): the drain and the borrow.
// The moves are `leechMoves` and `lentMoves` of the test bundle. The dummy has the style `lender`.
import { describe, expect, it } from 'vitest';
import { checkContent } from '../src/content/check.ts';
import type { Button, ContentBundle, Move } from '../src/content/schema.ts';
import {
  BUTTON_ORDER, createGame, createRng, DUMMY, inputCommand, makeContext, nextInt, PLAYER, step,
  type Command, type Facing, type FighterState, type GameEvent, type GameState, type Sign, type StepContext,
} from '../src/core/index.ts';
import { leechBundle, testFighter, testHit } from './helpers/bundle.ts';
import { noteState, withHashes } from './helpers/state-check.ts';

const ctx = makeContext(leechBundle());
const { rules } = ctx.content;
const FULL_METER = rules.meter.bars * rules.meter.barPoints;
const GAIN = rules.meter.gain.special;
const FAR = 45000;

const move = (id: string): Move => ctx.moveById.get(id)!;
const styleIndex = (id: string): number => ctx.content.styles.findIndex((s) => s.id === id);
const mask = (buttons: readonly Button[]): number => buttons.reduce((m, b) => m | (1 << BUTTON_ORDER.indexOf(b)), 0);

const withMove = (id: string, change: Partial<Move>, fighters?: ContentBundle['fighters']): StepContext =>
  makeContext(leechBundle((m) => (m.id === id ? { ...m, ...change } : m), fighters));
const withDummy = (styleId: string): StepContext => makeContext(leechBundle(undefined, [testFighter('fox'), testFighter('dummy', { styleId })]));
const largeDummy = [testFighter('fox'), testFighter('dummy', { styleId: 'lender', bodyType: 'large' })];

const STEPS = {
  qcf: [[0, 1], [1, 1], [1, 0]],
  qcb: [[0, 1], [-1, 1], [-1, 0]],
  rise: [[1, 0], [0, 1], [1, 1]],
  'qcf-qcf': [[0, 1], [1, 1], [1, 0], [0, 1], [1, 1], [1, 0]],
} as const satisfies Record<string, readonly (readonly [Sign, Sign])[]>;

/** The player plays real inputs through `step`. The dummy stands `gap` in front of it, and `ready` gives a fighter a move. */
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

  hold(fwd: Sign, z: Sign, ...buttons: Button[]): void {
    this.tick(1, [{ kind: 'input', fighter: PLAYER, x: (fwd * this.f.facing || 0) as Sign, z, buttons: mask(buttons) }]);
  }

  press(...buttons: Button[]): void {
    this.hold(0, 0, ...buttons);
  }

  /** The steps of a motion with its button, then a free stick. GRD is held on the floor, so the facing stays. The walk does not count. */
  input(name: keyof typeof STEPS, button: Button): void {
    const { grounded, pos } = this.f;
    const lock: Button[] = grounded ? ['guard'] : [];
    const steps = STEPS[name];
    steps.forEach(([fwd, z], i) => this.hold(fwd, z, ...lock, ...(i === steps.length - 1 ? [button] : [])));
    if (grounded) this.f.pos = { ...pos };
    inputCommand(this.state, this.f, { kind: 'input', fighter: PLAYER, x: 0, z: 0, buttons: 0 }, this.ctx, this.events);
  }

  /** `input`, and it must start this move. */
  start(name: keyof typeof STEPS, button: Button, moveId: string): void {
    this.input(name, button);
    expect(this.f.move).toMatchObject({ moveId, frame: 1 });
  }

  until(done: () => boolean, what: string, cap = 500): void {
    for (let i = 0; !done(); i++) {
      if (i >= cap) throw new Error(`the room never got there: ${what}`);
      this.tick();
    }
  }

  untilEvent(name: GameEvent['name']): GameEvent {
    this.until(() => this.all(name).length > 0, name);
    return this.all(name)[0]!;
  }

  untilFree(): void {
    this.until(() => this.f.move === null && this.f.status === 'neutral', 'a free fighter');
  }

  guardAll(): this {
    this.tick(2, [{ kind: 'set-dummy-mode', mode: 'guard-all' }]);
    return this;
  }

  lift(f: FighterState, y: number): this {
    Object.assign(f, { status: 'air', grounded: false, vel: { x: 0, y: 0, z: 0 } });
    f.pos.y = y;
    return this;
  }

  /** The fighter has the buff of this move. With a style, the buff borrows from it. No event comes. */
  give(f: FighterState, moveId: string, style: string | null = null, ticksLeft = 100): this {
    f.buff = { move: this.ctx.content.moves.findIndex((m) => m.id === moveId), ticksLeft, style: style === null ? -1 : styleIndex(style) };
    return this;
  }

  /** The fighter is on the last startup frame of this move. Its first active frame plays on the next tick. */
  ready(moveId: string, f = this.f): this {
    const m = this.ctx.moveById.get(moveId)!;
    Object.assign(f, {
      status: 'move', statusTicks: m.startup,
      move: { moveId, frame: m.startup, result: 'whiff', hitLog: [], landedAtFrame: 0, armorLeft: m.armor?.hits ?? 0, buttons: [], openGroups: [] },
    });
    return this;
  }

  /** The dummy is in a combo that took this number of hits. */
  inCombo(hits: number, scalePermille: number): this {
    Object.assign(this.dummy, { status: 'hitstun', ticksLeft: 60, combo: { hits, damage: 0, scalePermille, gravityPermille: 1000, lastHitTick: 0, shoves: 0 } });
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

  /** The `meter_changed` events of the drains. */
  drainsOfMeter(): unknown[] {
    return this.all('meter_changed').filter((e) => e.detail.cause === 'drain').map((e) => e.detail);
  }
}

const order = (sim: Sim, ...names: GameEvent['name'][]): string[] => sim.events.filter((e) => names.includes(e.name)).map((e) => e.name);
const problems = (bundle: ContentBundle): string => checkContent({ ...bundle }).problems.map((p) => p.message).join('\n');
const checkWith = (id: string, change: object): string => problems(leechBundle((m) => (m.id === id ? ({ ...m, ...change } as Move) : m)));

it('the content check accepts the moves of this file', () => {
  expect(problems(leechBundle())).toBe('');
});

describe('rule 10, the drain: the tests of the design', () => {
  it('rule 10, test 1: a hit of 40 heals 12 as the first hit, and it does 28 and heals 8 as the fifth hit', () => {
    const first = new Sim();
    first.f.health = 500;
    first.start('qcf', 'hp', 'd-sip');
    const hit = first.untilEvent('hit');
    expect(hit.detail.damage).toBe(40);
    expect(first.one('drained')).toEqual({ time: hit.time, name: 'drained', detail: { attacker: PLAYER, target: DUMMY, moveId: 'd-sip', health: 12, meter: 0 } });
    expect(first.f.health).toBe(512);

    const fifth = new Sim().inCombo(4, 700).ready('d-sip');
    fifth.f.health = 500;
    fifth.tick();
    expect(fifth.one('hit').detail).toMatchObject({ damage: 28, comboHits: 5 });
    expect(fifth.one('drained').detail).toMatchObject({ health: 8 });
    expect(fifth.f.health).toBe(508);
  });

  it('rule 10, test 2: with full health, the attacker gets no health, and the event shows 0', () => {
    const sim = new Sim().ready('d-gorge');
    sim.dummy.meter = 500;
    sim.tick();
    expect(sim.one('drained').detail).toMatchObject({ health: 0, meter: 50 });
    expect(sim.f.health).toBe(1000);

    const almost = new Sim().ready('d-sip');
    almost.f.health = 995;
    almost.tick();
    expect(almost.one('drained').detail).toMatchObject({ health: 5 });
    expect(almost.f.health).toBe(1000);
  });

  it('rule 10, test 3: a meter drain of 200 against 120 points moves 120 points', () => {
    const sim = new Sim();
    sim.dummy.meter = 120;
    sim.start('qcf', 'hk', 'd-pick');
    expect(sim.untilEvent('drained').detail).toMatchObject({ health: 0, meter: 120 });
    expect([sim.f.meter, sim.dummy.meter]).toEqual([GAIN + 120, 0]);
  });

  it('rule 10, test 4: a guarded hit gives no `drained` event, and the chip heals nothing', () => {
    const sim = new Sim().guardAll();
    sim.f.health = 500;
    sim.dummy.meter = 500;
    sim.start('qcf', 'mp', 'd-gorge');
    expect(sim.untilEvent('guarded').detail.chip).toBe(10);
    sim.tick(30);
    expect(sim.all('drained')).toEqual([]);
    expect([sim.f.health, sim.f.meter, sim.dummy.meter]).toEqual([500, GAIN / 2, 500]);
  });

  it('rule 10, test 5: the 4 hits of a grab with a drain of 30 move 120 points', () => {
    const sim = new Sim();
    sim.dummy.meter = 500;
    sim.press('lk', 'mk');
    sim.untilEvent('grab_ended');
    expect(sim.all('drained').map((e) => e.detail.meter)).toEqual([30, 30, 30, 30]);
    expect(sim.all('drained')[0]!.time).toBe(sim.one('grab_connected').time);
    expect(sim.all('drained').slice(1).map((e) => e.time)).toEqual(sim.all('hit').map((e) => e.time));
    // The connection gives no meter of its own, as before.
    expect([sim.f.meter, sim.dummy.meter]).toEqual([3 * rules.meter.gain.medium + 120, 380]);
  });

  it('rule 10, test 6: each fighter gets one `meter_changed` with the cause "drain", after `drained`', () => {
    const sim = new Sim().ready('d-pick');
    sim.dummy.meter = 300;
    sim.tick();
    expect(sim.all('meter_changed').map((e) => e.detail)).toEqual([
      { fighter: PLAYER, from: 0, to: GAIN, cause: 'hit' },
      { fighter: DUMMY, from: 300, to: 100, cause: 'drain' },
      { fighter: PLAYER, from: GAIN, to: GAIN + 200, cause: 'drain' },
    ]);
    expect(order(sim, 'hit', 'drained', 'meter_changed')).toEqual(['hit', 'meter_changed', 'drained', 'meter_changed', 'meter_changed']);
  });
});

describe('rule 10, the drain: the edge cases', () => {
  it('rule 10, event: a drain that moves nothing gives no event', () => {
    for (const id of ['d-sip', 'd-pick', 'd-gorge']) {
      const sim = new Sim().ready(id);
      sim.tick();
      expect(sim.all('hit')).toHaveLength(1);
      expect(sim.all('drained')).toEqual([]);
      expect(sim.drainsOfMeter()).toEqual([]);
    }
  });

  it('rule 10, limit: the meter of the attacker stops at its limit, and the target still loses its points', () => {
    const sim = new Sim().ready('d-pick');
    sim.f.meter = FULL_METER;
    sim.dummy.meter = 500;
    sim.tick();
    expect(sim.one('drained').detail).toMatchObject({ meter: 200 });
    expect([sim.f.meter, sim.dummy.meter]).toEqual([FULL_METER, 300]);
    expect(sim.drainsOfMeter()).toEqual([{ fighter: DUMMY, from: 500, to: 300, cause: 'drain' }]);
  });

  it('rule 10, grab: a connection with a damage of 0 does not drain, and the strike and the hold hits do', () => {
    const sim = new Sim();
    sim.dummy.meter = 500;
    sim.start('rise', 'lk', 'w-light');
    sim.untilEvent('grab_ended');
    expect(sim.all('hit')).toHaveLength(3);
    expect(sim.all('drained').map((e) => e.time)).toEqual(sim.all('hit').map((e) => e.time));
    expect(sim.dummy.meter).toBe(500 - 3 * 40);
  });

  it('rule 10, grab: the health comes from the damage of the connection and of each hold hit, after the scale', () => {
    const sim = new Sim({ context: withMove('d-shake', { drain: { healPermille: 500 } }) }).ready('d-shake');
    sim.f.health = 500;
    sim.untilEvent('grab_ended');
    expect(sim.damages()).toEqual([20, 18, 16]);
    expect(sim.all('drained').map((e) => e.detail.health)).toEqual([20, 10, 9, 8]);
    expect(sim.f.health).toBe(547);
  });

  it.each([['body', true, { strength: 'light' }, 0], ['move', 'move', {}, 1]] as const)('rule 10, armor: a hit that the armor of the %s takes drains', (_, armor, change, armorLeft) => {
    const context = armor === true ? withMove('d-gorge', change, largeDummy) : withMove('l-ram', { armor: { fromFrame: 1, toFrame: 14, hits: 2, strengths: ['special'] } });
    const sim = new Sim({ context }).ready('d-gorge');
    if (armor === 'move') {
      sim.ready('l-ram', sim.dummy);
      sim.dummy.move!.frame = 1;
    }
    sim.f.health = 500;
    sim.dummy.meter = 500;
    sim.tick();
    expect(sim.one('hit').detail).toMatchObject({ armor, ...(armorLeft ? { armorLeft } : {}) });
    expect(sim.one('drained').detail).toMatchObject({ health: 50, meter: 50 });
  });

  it('rule 10, hit stop and freeze: the drain comes one time, on the tick of the hit', () => {
    const sim = new Sim().ready('d-gorge');
    sim.f.health = 500;
    sim.dummy.meter = 500;
    sim.state.freeze = 10;
    sim.tick(10);
    expect(sim.all('drained')).toEqual([]);
    sim.tick(40);
    expect(sim.one('drained').time).toBe(sim.one('hit').time);
    expect([sim.f.health, sim.dummy.meter]).toEqual([550, 450]);
  });

  it('rule 10, the air: an air normal drains a target on the floor and in the air', () => {
    for (const height of [0, 3000]) {
      const sim = new Sim({ gap: 5000 });
      sim.lift(sim.f, 3000).ready('d-peck');
      if (height > 0) sim.lift(sim.dummy, height);
      sim.f.health = 500;
      sim.tick();
      expect(sim.one('drained').detail).toMatchObject({ moveId: 'd-peck', health: 20 });
      expect(sim.f.health).toBe(520);
    }
  });

  it('rule 10, shots: a shot drains for its owner after the owner left the move', () => {
    const sim = new Sim({ gap: 20000 });
    sim.f.health = 500;
    sim.dummy.meter = 500;
    sim.start('qcf', 'mk', 'd-spit');
    sim.untilFree();
    expect(sim.all('hit')).toEqual([]);
    expect(sim.untilEvent('drained')).toMatchObject({ time: sim.one('hit').time, detail: { attacker: PLAYER, health: 10, meter: 70 } });
    expect([sim.f.health, sim.f.meter, sim.dummy.meter]).toEqual([510, GAIN + 70, 430]);
  });

  it('rule 10, beam: each of its hits drains', () => {
    const sim = new Sim({ gap: 10000 }).ready('d-ray');
    sim.f.health = 500;
    sim.dummy.meter = 25;
    sim.untilEvent('beam_ended');
    expect(sim.damages()).toEqual([50, 50, 45]);
    // The third hit takes the last 5 points.
    expect(sim.all('drained').map((e) => [e.detail.health, e.detail.meter])).toEqual([[10, 10], [10, 10], [9, 5]]);
  });

  it('rule 10, a hit with a damage of 0: it still drains meter', () => {
    const sim = new Sim({ context: withMove('d-gorge', { hits: [testHit({ fromFrame: 7, toFrame: 9, damage: 0 })] }) }).ready('d-gorge');
    sim.f.health = 500;
    sim.dummy.meter = 500;
    sim.tick();
    expect(sim.one('drained').detail).toMatchObject({ health: 0, meter: 50 });
  });

  it('rule 10, buff: the damage part of a buff changes the health drain', () => {
    const sim = new Sim().ready('d-gorge');
    sim.give(sim.f, 'd-focus').f.health = 500;
    sim.tick();
    expect(sim.damages()).toEqual([120]);
    expect(sim.f.health).toBe(560);
  });

  it('rule 10, crowd: one strike drains each target', () => {
    const sim = new Sim().ready('d-pick');
    sim.dummy.meter = 50;
    sim.state.fighters.push({ ...structuredClone(sim.dummy), id: 2, meter: 500 });
    sim.tick();
    expect(sim.all('drained').map((e) => [e.detail.target, e.detail.meter])).toEqual([[DUMMY, 50], [2, 200]]);
    expect(sim.f.meter).toBe(2 * GAIN + 250);
  });

  it.each([['strikes', 'd-gorge', 6000], ['strikes with a big drain', 'd-pick', 6000], ['shots', 'd-spit', 6000]])(
    'rule 10, trade: two %s that hit on one tick give the same result in each place', (_, id, gap) => {
      const [first, second] = ([[PLAYER, DUMMY], [DUMMY, PLAYER]] as const).map(([poor, rich]) => {
        const sim = new Sim({ gap }).ready(id);
        sim.ready(id, sim.dummy);
        Object.assign(sim.state.fighters[poor]!, { health: 30, meter: 0 });
        Object.assign(sim.state.fighters[rich]!, { health: 800, meter: 100 });
        sim.until(() => sim.all('hit').length === 2, 'the two hits');
        expect(new Set(sim.all('hit').map((e) => e.time)).size).toBe(1);
        expect(sim.all('drained')).toHaveLength(2);
        return [poor, rich].map((place) => [sim.state.fighters[place]!.health, sim.state.fighters[place]!.meter]);
      });
      expect(first).toEqual(second);
      // The drains move points. They make none.
      expect(first![0]![1]! + first![1]![1]!).toBe(100 + 2 * GAIN);
    });

  it.each([
    ['no part', 'd-sip', { drain: {} }, /d-sip: drain: it needs healPermille or meter/],
    ['a part of 0', 'd-sip', { drain: { healPermille: 0 } }, /healPermille/],
    ['a drain with no hit', 'd-focus', { drain: { meter: 30 } }, /d-focus: drain: the move has no hit that drains/],
    ['a grab with no damage', 'd-shake', { grab: { ...move('d-shake').grab, damage: 0, holdHits: undefined } }, /d-shake: drain: the move has no hit/],
  ])('rule 10, content check: refuses %s', (_, id, change, message) => {
    expect(checkWith(id, change)).toMatch(message);
  });

  it('rule 10, content check: accepts a grab that drains only in its hold', () => {
    expect(checkWith('d-shake', { grab: { ...move('d-shake').grab, damage: 0 } })).toBe('');
  });
});

/** The input of each move that borrows, with its slot and the move that `lender` lends for it. */
const SLOTS = [['lk', 'w-light', 'l-shot'], ['mk', 'w-medium', 'l-ram'], ['hk', 'w-heavy', 'l-clinch']] as const;

describe('rule 11, the borrow: the tests of the design', () => {
  it('rule 11, test 1: the start of the hold gives one `buff_started` with the style of the target', () => {
    const sim = new Sim();
    sim.start('rise', 'lk', 'w-light');
    const start = sim.untilEvent('buff_started');
    expect(start).toEqual({ time: sim.one('grab_connected').time, name: 'buff_started', detail: { fighter: PLAYER, moveId: 'w-light', ticks: 240, style: 'lender' } });
    expect(sim.f.buff).toEqual({ move: ctx.content.moves.indexOf(move('w-light')), ticksLeft: 240, style: styleIndex('lender') });
    sim.untilFree();
    expect(sim.all('buff_started')).toHaveLength(1);
  });

  it.each(([1, -1] as const).flatMap((facing) => SLOTS.map((slot) => [...slot, facing] as const)))(
    'rule 11, test 2: in the buff time, rise + %s (%s) starts %s, facing %i', (button, _, lent, facing) => {
      const sim = new Sim({ gap: FAR, facing });
      sim.give(sim.f, 'w-light', 'lender');
      sim.start('rise', button, lent);
      expect(sim.one('move_started').detail).toEqual({ fighter: PLAYER, moveId: lent, cancelOf: null });
      expect(sim.one('motion_read').detail).toEqual({ fighter: PLAYER, motion: 'rise', moveId: lent });
      // The press of the player is used, and not the button of the lent move.
      expect(sim.f.input.presses.filter((p) => !p.used && p.button !== 'guard')).toEqual([]);
      expect(sim.ends()).toEqual([]);
    });

  it('rule 11, test 3: a lent shot belongs to the fighter, and it hits the opponent', () => {
    const sim = new Sim({ gap: 20000 });
    sim.give(sim.f, 'w-light', 'lender');
    sim.start('rise', 'lk', 'l-shot');
    expect(sim.untilEvent('projectile_spawned').detail).toMatchObject({ owner: PLAYER, moveId: 'l-shot' });
    expect(sim.untilEvent('hit').detail).toMatchObject({ attacker: PLAYER, target: DUMMY, moveId: 'l-shot', damage: 60 });
  });

  it('rule 11, test 4: from the hold to the end of the time, the input gives the lent move, and after it the first move', () => {
    const sim = new Sim();
    sim.start('rise', 'lk', 'w-light');
    sim.untilEvent('buff_started');
    sim.untilFree();
    sim.start('rise', 'lk', 'l-shot');
    sim.untilFree();
    const end = sim.untilEvent('buff_ended');
    expect(end.detail).toEqual({ fighter: PLAYER, moveId: 'w-light', reason: 'time' });
    sim.untilFree();
    sim.start('rise', 'lk', 'w-light');
  });

  it('rule 11, test 5: a target whose style lends nothing gives no buff, and the damage counts', () => {
    const sim = new Sim({ context: withDummy('plain') });
    sim.start('rise', 'lk', 'w-light');
    sim.untilEvent('grab_ended');
    expect(sim.damages()).toEqual([30, 20, 18]);
    expect(sim.all('buff_started')).toEqual([]);
    expect(sim.f.buff).toBeNull();
  });

  const lends = (ids: [string, string, string], change?: (m: Move) => Move): string => {
    const bundle = leechBundle(change);
    return problems({ ...bundle, styles: bundle.styles.map((s) => (s.id === 'lender' ? { ...s, lends: ids } : s)) });
  };
  it.each([
    ['an id of another style', () => lends(['l-shot', 'l-ram', 'd-sip']), /lender: lends: "d-sip" is not a move of the style/],
    ['an unknown id', () => lends(['l-shot', 'l-ram', 'nothing']), /lender: lends: "nothing" is not a move of the style/],
    ['a move with a buff', () => checkWith('l-ram', { buff: { on: 'hit', ticks: 9, damagePermille: 1200 } }), /lender: lends: "l-ram" has a buff/],
    ['an air move', () => checkWith('l-shot', { stance: 'air', endsOnLanding: true }), /lender: lends: "l-shot" must have the group "special" and the stance "ground"/],
    ['a hyper', () => lends(['l-shot', 'l-ram', 't-beam']), /lender: lends: "t-beam" must have the group "special"/],
    ['a move from a run', () => checkWith('l-ram', { onlyFrom: 'run' }), /lender: lends: "l-ram" starts only from a run/],
  ])('rule 11, test 6: the content check refuses %s', (_, check, message) => {
    expect(check()).toMatch(message);
  });
});

describe('rule 11, the borrow: the edge cases', () => {
  it('rule 11, guard: a guarded strike starts no hold and no borrow', () => {
    for (const [name, button, id] of [['rise', 'lk', 'w-light'], ['qcb', 'mk', 'w-nick']] as const) {
      const sim = new Sim().guardAll();
      sim.start(name, button, id);
      sim.untilEvent('guarded');
      sim.tick(40);
      expect(sim.all('buff_started')).toEqual([]);
    }
  });

  it('rule 11, guard: a lent grab beats the guard', () => {
    const sim = new Sim().guardAll();
    sim.give(sim.f, 'w-heavy', 'lender');
    sim.start('rise', 'hk', 'l-clinch');
    expect(sim.untilEvent('grab_connected').detail).toMatchObject({ attacker: PLAYER, target: DUMMY, moveId: 'l-clinch' });
  });

  it('rule 11, grab: a chain cancels into a lent shot, and not into a lent grab', () => {
    const chain = (button: Button): Sim => {
      const sim = new Sim().ready('t-jab');
      sim.give(sim.f, 'w-light', 'lender');
      sim.untilEvent('hit');
      sim.until(() => sim.f.hitStop === 0, 'the end of the hit stop');
      sim.input('rise', button);
      return sim;
    };
    expect(chain('lk').one('move_started').detail).toEqual({ fighter: PLAYER, moveId: 'l-shot', cancelOf: 't-jab' });
    const grab = chain('hk');
    expect(grab.all('move_started')).toEqual([]);
    // With no borrow, the same chain gives the move of the fighter.
    const own = new Sim().ready('t-jab');
    own.untilEvent('hit');
    own.until(() => own.f.hitStop === 0, 'the end of the hit stop');
    own.start('rise', 'hk', 'w-heavy');
  });

  it('rule 11, grab: a target in the air takes the strike, and no hold and no borrow start', () => {
    const sim = new Sim().ready('w-light');
    sim.lift(sim.dummy, 4000);
    sim.tick(30);
    expect(sim.all('hit')).toHaveLength(1);
    expect(sim.all('grab_connected')).toEqual([]);
    expect(sim.all('buff_started')).toEqual([]);
  });

  it('rule 11, armor: a lent move brings its own armor frames', () => {
    const sim = new Sim();
    sim.give(sim.f, 'w-medium', 'lender');
    sim.start('rise', 'mk', 'l-ram');
    expect(sim.f.move?.armorLeft).toBe(1);
    sim.ready('t-hook', sim.dummy);
    sim.tick();
    expect(sim.one('hit').detail).toMatchObject({ target: PLAYER, armor: 'move', armorLeft: 0 });
    expect(sim.f.move?.moveId).toBe('l-ram');
  });

  it('rule 11, armor: an armored strike starts a borrow with "hit", and none with "hold"', () => {
    for (const [id, count] of [['w-nick', 1], ['w-light', 0]] as const) {
      const sim = new Sim({ context: withMove(id, { strength: 'light' }, largeDummy) }).ready(id);
      sim.tick(30);
      expect(sim.all('hit')[0]!.detail.armor).toBe(true);
      expect(sim.all('buff_started')).toHaveLength(count);
    }
  });

  it.each(['hit stop', 'freeze'] as const)('rule 11, %s: the time does not count, and the borrow stays', (kind) => {
    const sim = new Sim({ gap: FAR });
    sim.give(sim.f, 'w-light', 'lender', 20);
    if (kind === 'freeze') sim.state.freeze = 40;
    else sim.f.hitStop = 40;
    sim.tick(40);
    expect(sim.f.buff).toMatchObject({ ticksLeft: 20, style: styleIndex('lender') });
    sim.start('rise', 'lk', 'l-shot');
  });

  it('rule 11, the last tick: the borrow works for the last tick of its time, and not after it', () => {
    // The motion takes 3 ticks, and the move starts on the third one.
    for (const [ticksLeft, id] of [[3, 'l-shot'], [2, 'w-light']] as const) {
      const sim = new Sim({ gap: FAR });
      sim.give(sim.f, 'w-light', 'lender', ticksLeft);
      sim.start('rise', 'lk', id);
    }
  });

  it('rule 11, the air: the input gives no lent move', () => {
    const sim = new Sim({ gap: FAR });
    sim.lift(sim.f, 15000).give(sim.f, 'w-light', 'lender');
    sim.input('rise', 'lk');
    expect(sim.f).toMatchObject({ status: 'air', move: null });
    expect(sim.all('move_started')).toEqual([]);
  });

  it('rule 11, motion: the motion and the button of the lent move give nothing', () => {
    const sim = new Sim({ gap: FAR });
    sim.give(sim.f, 'w-light', 'lender');
    // The input of `l-shot` in its own style. The fighter has only its jab on this button.
    sim.start('qcb', 'lp', 't-jab');
  });

  it('rule 11, cancels: a lent shot cancels into the hyper of the fighter', () => {
    const sim = new Sim({ gap: FAR });
    sim.f.meter = 1000;
    sim.give(sim.f, 'w-light', 'lender');
    sim.start('rise', 'lk', 'l-shot');
    sim.untilEvent('projectile_spawned');
    sim.input('qcf-qcf', 'lp');
    expect(sim.all('move_started').at(-1)!.detail).toEqual({ fighter: PLAYER, moveId: 't-beam', cancelOf: 'l-shot' });
  });

  it('rule 11, mirror: a style lends to itself, and the lent move drains', () => {
    const sim = new Sim({ context: withDummy('brawler') });
    sim.dummy.meter = 900;
    sim.start('rise', 'mk', 'w-medium');
    expect(sim.untilEvent('buff_started').detail.style).toBe('brawler');
    sim.untilFree();
    sim.until(() => sim.dummy.status === 'neutral', 'a dummy that stands');
    sim.f.pos.x = sim.dummy.pos.x - 6000;
    sim.start('rise', 'mk', 'd-pick');
    expect(sim.untilEvent('drained').detail).toMatchObject({ moveId: 'd-pick', meter: 200 });
  });

  it('rule 11, body: the body of the fighter scales the boxes of the lent move', () => {
    for (const [bodyType, hits] of [['normal', 0], ['large', 1]] as const) {
      const fighters = [testFighter('fox', { bodyType }), testFighter('dummy', { styleId: 'lender' })];
      const sim = new Sim({ gap: 12000, context: makeContext(leechBundle(undefined, fighters)) });
      sim.give(sim.f, 'w-medium', 'lender');
      sim.start('rise', 'mk', 'l-ram');
      sim.tick(20);
      expect(sim.all('hit')).toHaveLength(hits);
    }
  });

  it('rule 11, objects: the limit of the lent shot counts', () => {
    const sim = new Sim({ gap: FAR });
    sim.give(sim.f, 'w-light', 'lender');
    sim.start('rise', 'lk', 'l-shot');
    sim.untilFree();
    expect(sim.state.projectiles).toHaveLength(1);
    sim.input('rise', 'lk');
    expect(sim.f.move).toBeNull();
    sim.untilEvent('projectile_ended');
    sim.start('rise', 'lk', 'l-shot');
  });

  it('rule 11, one buff: a plain buff ends the borrow, and the input gives its own move again', () => {
    const sim = new Sim({ gap: FAR });
    sim.give(sim.f, 'w-light', 'lender');
    sim.start('qcb', 'mp', 'd-focus');
    expect(sim.untilEvent('buff_ended').detail).toEqual({ fighter: PLAYER, moveId: 'w-light', reason: 'replaced' });
    expect(sim.one('buff_started').detail.style).toBeNull();
    expect(sim.f.buff?.style).toBe(-1);
    sim.untilFree();
    sim.start('rise', 'lk', 'w-light');
  });

  it('rule 11, one buff: a borrow takes the place of a plain buff, and a borrow that does not start leaves it', () => {
    for (const [style, ends] of [['lender', ['replaced']], ['plain', []]] as const) {
      const sim = new Sim({ context: withDummy(style) }).ready('w-light');
      sim.give(sim.f, 'd-focus');
      sim.untilEvent('grab_connected');
      expect(sim.ends()).toEqual(ends);
      expect(sim.f.buff?.move).toBe(ctx.content.moves.indexOf(move(style === 'lender' ? 'w-light' : 'd-focus')));
    }
  });

  it('rule 11, a hit: it interrupts the lent move, and the borrow stays', () => {
    const sim = new Sim();
    sim.give(sim.f, 'w-light', 'lender');
    sim.start('rise', 'lk', 'l-shot');
    sim.ready('t-hook', sim.dummy);
    sim.tick();
    expect(sim.f.status).toBe('hitstun');
    expect(sim.f.buff?.style).toBe(styleIndex('lender'));
    expect(sim.all('projectile_spawned')).toEqual([]);
  });

  it.each([['strike', {}], ['shot', { type: 'projectile', hits: [], active: 1, projectile: move('d-spit').projectile }]] as const)(
    'rule 11, crowd: a %s that hits two targets borrows from the first one', (_, change) => {
      for (const [first, second, style] of [['lender', 'brawler', 'lender'], ['plain', 'lender', null]] as const) {
        const context = withMove('w-nick', change as Partial<Move>, [testFighter('fox'), testFighter('dummy', { styleId: first })]);
        expect(problems(context.content)).toBe('');
        const sim = new Sim({ context });
        sim.state.fighters.push({ ...structuredClone(sim.dummy), id: 2, styleId: second });
        sim.ready('w-nick');
        sim.until(() => sim.all('hit').length === 2, 'the two hits');
        expect(sim.all('buff_started').map((e) => e.detail.style)).toEqual(style ? [style] : []);
      }
    });

  it('rule 11, training: a reset takes the borrow away', () => {
    const sim = new Sim();
    sim.give(sim.f, 'w-light', 'lender');
    sim.tick(1, [{ kind: 'training-reset', dummyPlace: 'center' }]);
    expect(sim.f.buff).toBeNull();
    sim.start('rise', 'lk', 'w-light');
  });

  it.each([
    ['a start with no target', 'd-focus', { buff: { on: 'active', ticks: 9, borrow: { slot: 0 } } }, /d-focus: buff: a borrow needs a target/],
    ['a slot of 3', 'w-light', { buff: { on: 'hold', ticks: 9, borrow: { slot: 3 } } }, /slot/],
  ])('rule 11, content check: refuses %s', (_, id, change, message) => {
    expect(checkWith(id, change)).toMatch(message);
  });
});

describe('random play with two players keeps the invariants', () => {
  const both = withDummy('brawler');
  const ids = new Set(both.movesByStyle.get('brawler')!.map((m) => m.id));

  it.each([1, 2, 3])('random: seed %i', (seed) => {
    const sim = new Sim({ context: both });
    sim.dummy.control = 'player';
    const rng = createRng(seed);
    const queue: Command[][] = [[], []];
    // With seed 1, the first borrow from the style of the other player comes at tick 1258.
    for (let t = 0; t < 1500; t++) {
      const commands: Command[] = [];
      for (const fighter of [PLAYER, DUMMY]) {
        const f = sim.state.fighters[fighter]!;
        const list = queue[fighter]!;
        if (list.length === 0 && nextInt(rng, 0, 5) === 0) {
          const name = (['qcf', 'qcb', 'rise', 'rise', 'rise'] as const)[nextInt(rng, 0, 4)]!;
          const steps = STEPS[name];
          // The three kicks give the moves that borrow.
          const button = BUTTON_ORDER[nextInt(rng, name === 'rise' ? 3 : 0, 5)]!;
          steps.forEach(([fwd, z], i) => list.push({ kind: 'input', fighter, x: (fwd * f.facing || 0) as Sign, z, buttons: mask(i === 2 ? ['guard', button] : ['guard']) }));
          list.push({ kind: 'input', fighter, x: f.facing, z: 0, buttons: 0 });
        }
        const next = list.shift();
        if (next) commands.push(next);
      }
      const before = sim.state.fighters.map((f) => f.health);
      const from = sim.events.length;
      sim.tick(1, commands); // It refuses a float.
      for (const f of sim.state.fighters) {
        const healed = sim.events.slice(from).filter((e) => e.name === 'drained' && e.detail.attacker === f.id).reduce((sum, e) => sum + Number(e.detail.health), 0);
        const ok = f.health >= 0 && f.health <= 1000 && f.health <= before[f.id]! + healed && f.meter >= 0 && f.meter <= FULL_METER
          && (f.move === null || ids.has(f.move.moveId)) && (f.buff === null || f.buff.ticksLeft >= 0);
        if (!ok) throw new Error(`seed ${seed}, tick ${t}: ${JSON.stringify({ ...f, input: undefined })}`);
      }
    }
    expect(sim.all('hit').length).toBeGreaterThan(0);
    expect(sim.all('drained').length).toBeGreaterThan(0);
    expect(sim.all('buff_started').some((e) => e.detail.style === 'brawler')).toBe(true);
  });
});

describe('determinism', () => {
  it('two runs with the same inputs give the same hash on each tick, with a drain and a borrow in the run', () => {
    const run = (): Sim => {
      const sim = new Sim();
      sim.f.health = 500;
      sim.dummy.meter = 700;
      sim.start('qcf', 'mp', 'd-gorge');
      sim.untilFree();
      sim.until(() => sim.dummy.status === 'neutral', 'a free dummy');
      sim.start('rise', 'lk', 'w-light');
      sim.untilEvent('buff_started');
      sim.untilFree();
      sim.start('rise', 'lk', 'l-shot');
      sim.untilEvent('projectile_ended');
      sim.tick(120);
      return sim;
    };
    const [one, two] = [withHashes(run), withHashes(run)];
    expect(one.all('drained').length).toBe(4);
    expect(one.all('move_started').map((e) => e.detail.moveId)).toEqual(['d-gorge', 'w-light', 'l-shot']);
    expect(one.hashes).toEqual(two.hashes);
    expect(one.events).toEqual(two.events);
  });
});
