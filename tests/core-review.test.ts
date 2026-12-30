// The proof tests of the core review of 2026-12-28 (task 0620), its two note tests, and its random test with invariants.
// Each test name starts with the number of its finding. The rules are in docs/GDD.md, section 7, and docs/CONTRACT.md, section 3.
import { isDeepStrictEqual } from 'node:util';
import { describe, expect, it } from 'vitest';
import { checkContent } from '../src/content/check.ts';
import type { Button, ContentBundle, Grab, Move } from '../src/content/schema.ts';
import { holdOf } from '../src/core/context.ts';
import {
  BUTTON_ORDER, createGame, DUMMY, makeContext, PLAYER, pushBox, step,
  type Command, type FighterState, type GameEvent, type GameState, type Sign, type StepContext,
} from '../src/core/index.ts';
import { loadContext } from './helpers/context.ts';
import { planBundle } from './helpers/bundle.ts';
import { refuseFloats } from './helpers/state-check.ts';

type Place = 0 | 1;
interface Held { x: Sign; z: Sign; buttons: readonly Button[] }

const real = loadContext();
const realBundle: ContentBundle = real.content;

const idle: Held = { x: 0, z: 0, buttons: [] };
const mask = (buttons: readonly Button[]): number => buttons.reduce((m, b) => m | (1 << BUTTON_ORDER.indexOf(b)), 0);
const hold = (ticks: number, x: Sign = 0, z: Sign = 0, buttons: readonly Button[] = []): Held[] => Array.from({ length: ticks }, () => ({ x, z, buttons }));
/** Quarter circle forward, then the buttons. `fwd` is the facing of the fighter. */
const qcf = (fwd: Sign, buttons: readonly Button[]): Held[] => [...hold(2, 0, 1), ...hold(2, fwd, 1), ...hold(2, fwd, 0), ...hold(2, fwd, 0, buttons)];
const sameInput = (a: Held, b: Held): boolean => a.x === b.x && a.z === b.z && mask(a.buttons) === mask(b.buttons);

/** A room that plays a list of held inputs for each fighter. The list index is the tick. */
class Room {
  state: GameState;
  readonly events: GameEvent[] = [];
  readonly ctx: StepContext;

  constructor(ctx: StepContext, player = 'fox', dummy = 'dummy') {
    this.ctx = ctx;
    this.state = createGame({ seed: 1, playerFighter: player, dummyFighter: dummy }, ctx);
  }

  /** Two players that face each other. `leftPlace` is the place of the left one in `state.fighters`. */
  static pair(ctx: StepContext, left: string, right: string, leftPlace: Place, leftX: number, gap: number): Room {
    const room = leftPlace === 0 ? new Room(ctx, left, right) : new Room(ctx, right, left);
    for (const f of room.state.fighters) f.control = 'player';
    Object.assign(room.f(leftPlace), { facing: 1 }).pos.x = leftX;
    Object.assign(room.f(1 - leftPlace), { facing: -1 }).pos.x = leftX + gap;
    return room;
  }

  f(place: number): FighterState {
    return this.state.fighters[place]!;
  }

  play(scripts: readonly (readonly Held[])[], ticks: number, each: (events: readonly GameEvent[], before: GameState) => void = () => undefined): this {
    const last = scripts.map(() => idle);
    for (let t = 0; t < ticks; t++) {
      const commands: Command[] = [];
      scripts.forEach((script, fighter) => {
        const now = script[t] ?? idle;
        if (sameInput(now, last[fighter]!)) return;
        last[fighter] = now;
        commands.push({ kind: 'input', fighter, x: now.x, z: now.z, buttons: mask(now.buttons) });
      });
      const before = this.state;
      const result = step(before, commands, this.ctx);
      this.state = result.state;
      this.events.push(...result.events);
      each(result.events, before);
    }
    return this;
  }

  until(done: () => boolean, what: string, cap = 300): this {
    for (let i = 0; !done(); i++) {
      if (i >= cap) throw new Error(`the room never got there: ${what}`);
      this.play([], 1);
    }
    return this;
  }

  /** Presses the buttons for one tick with the stick in the middle. */
  press(fighter: number, ...buttons: Button[]): this {
    const script = hold(1, 0, 0, buttons);
    return this.play(fighter === 0 ? [script] : [[], script], 2);
  }

  all(name: GameEvent['name'], detail: Readonly<Record<string, unknown>> = {}): GameEvent[] {
    return this.events.filter((e) => e.name === name && Object.entries(detail).every(([k, v]) => e.detail[k] === v));
  }
}

/** The real content with a change of one move, after the content check. */
function checkedWith(id: string, change: (m: Move) => Move): ReturnType<typeof checkContent> {
  return checkContent({ ...realBundle, moves: realBundle.moves.map((m) => (m.id === id ? change(m) : m)) });
}

/** The plan bundle with other data for one move. The new end replaces the old end. */
function planWith(id: string, rest: Partial<Move>, change: Partial<Grab>, keepEnd = false): StepContext {
  return makeContext(planBundle((m) => {
    if (m.id !== id || !m.grab) return m;
    const { throw: _t, slam: _s, release: _r, pin: _p, ...grab } = m.grab;
    return { ...m, ...rest, grab: { ...(keepEnd ? m.grab : grab), ...change } };
  }));
}

/** Puts a fighter in the air, in a jump. */
function lift(f: FighterState, y: number, up = 0): void {
  Object.assign(f, { status: 'air', grounded: false });
  f.pos.y = y;
  f.vel.y = up;
}

describe('1: two throws on one tick', () => {
  /** Both press LP + LK on tick 0. Returns the grab events with the side of each fighter, and each move that a grab ended. */
  function clash(left: string, right: string, leftPlace: Place, gap: number): string[] {
    const throwNow = hold(2, 0, 0, ['lp', 'lk']);
    const room = Room.pair(real, left, right, leftPlace, 60000 - (gap >> 1), gap).play([throwNow, throwNow], 12);
    const side = (place: unknown): string => (place === leftPlace ? 'left' : 'right');
    return [
      ...room.all('grab_connected').map((e) => `${e.time} ${side(e.detail.attacker)} connects`),
      ...room.all('grab_missed').map((e) => `${e.time} ${side(e.detail.attacker)} misses`),
      ...room.all('move_ended', { reason: 'hit' }).map((e) => `${e.time} ${side(e.detail.fighter)} loses its move`),
    ].sort();
  }

  it.each([
    // Both have the move "scruff-toss": startup 5, range 7,500.
    ['fox', 'fox', 6000, 5],
    // "swallow-whole" and "coil-heave" have the startup 6 and the ranges 10,000 and 9,000.
    ['slime', 'tentacle', 8000, 6],
  ] as const)('1: %s against %s: both miss, in each place', (left, right, gap, tick) => {
    const wanted = [`${tick} left misses`, `${tick} right misses`];
    expect(clash(left, right, 0, gap), 'left in place 0').toEqual(wanted);
    expect(clash(left, right, 1, gap), 'left in place 1').toEqual(wanted);
  });

  it('1: when only one of the two reaches the other, it connects, in each place', () => {
    const wanted = ['6 left connects', '6 right loses its move'];
    expect(clash('slime', 'tentacle', 0, 9500), 'left in place 0').toEqual(wanted);
    expect(clash('slime', 'tentacle', 1, 9500), 'left in place 1').toEqual(wanted);
  });
});

describe('2: a hit on the waiting attacker', () => {
  /** The fox throws its light fire ball on tick 0. The tentacle creature starts its heavy grab at range after `delay` ticks. */
  function run(delay: number): { row: string; inHold: number; end: unknown; launched: boolean } | null {
    const room = Room.pair(real, 'tentacle', 'fox', 0, 40000, 28000).play([[...hold(delay), ...qcf(1, ['hp'])], qcf(-1, ['lp'])], 110);
    const connect = room.all('grab_connected', { moveId: 'undertow-line-h' })[0];
    const hit = room.all('hit', { moveId: 'fox-fire-l', target: 0 })[0];
    const ended = room.all('grab_ended')[0];
    if (!connect || !hit || !ended || hit.time <= connect.time || hit.time >= ended.time) return null;
    const row = `delay ${delay}: grab at ${connect.time}, hit at ${hit.time}, end "${String(ended.detail.end)}" at ${ended.time}`;
    const launched = room.all('launched', { target: 1 }).some((e) => e.time === ended.time);
    return { row, inHold: hit.time - connect.time, end: ended.detail.end, launched };
  }

  it('2: breaks the hold on each hold tick, and on the last one too', () => {
    const { holdTicks } = real.moveById.get('undertow-line-h')!.grab!;
    const runs = Array.from({ length: 25 }, (_, delay) => run(delay)).filter((r) => r !== null);
    // The scan must find a hit on the last hold tick, or the test proves nothing.
    expect(runs.map((r) => r.inHold)).toContain(holdTicks);
    expect(runs.length).toBeGreaterThan(3);
    expect(runs.filter((r) => r.end !== 'broken' || r.launched).map((r) => r.row)).toEqual([]);
  });

  it('2: the check refuses a recovery below 2 for a move with attackerWaits', () => {
    const problemsWith = (recovery: number): string[] => checkedWith('undertow-line-h', (m) => ({ ...m, recovery, cancels: [], selfMotion: [], safe: [] })).problems.map((p) => p.message);
    for (const recovery of [0, 1]) {
      expect(problemsWith(recovery)).toEqual([`undertow-line-h: grab: attackerWaits needs a recovery of 2 ticks or more, and the move has ${recovery}`]);
    }
    expect(problemsWith(2)).toEqual([]);
  });

  it('2: a hold with the smallest recovery ends in its throw, in each place', () => {
    const { bundle } = checkedWith('undertow-line-h', (m) => ({ ...m, recovery: 2, cancels: [], selfMotion: [], safe: [] }));
    for (const place of [0, 1] as const) {
      const script = qcf(1, ['hp']);
      const room = Room.pair(makeContext(bundle!), 'tentacle', 'fox', place, 40000, 20000).play(place === 0 ? [script] : [[], script], 110);
      expect(room.all('grab_ended').map((e) => e.detail.end), `place ${place}`).toEqual(['throw']);
    }
  });
});

describe('3: a hold that puts a target from the air on the floor', () => {
  it('3: gives the jump in the air back, with one landed event', () => {
    // "p-snare" has the targets "both", a pull to the floor and a release.
    const room = Room.pair(makeContext(planBundle()), 'fox', 'dummy', 0, 50000, 12000);
    const limit = room.ctx.content.rules.movement.airJumps;
    const target = (): FighterState => room.f(DUMMY);
    room.press(DUMMY, 'jump').until(() => target().pos.y > 6000, 'the target is up').press(DUMMY, 'jump');
    expect(target().airJumpsUsed).toBe(limit);
    room.press(PLAYER, 'hk').until(() => room.all('grab_connected').length > 0, 'the grab connects');
    expect(target().grounded, 'the grab must connect in the air').toBe(false);
    const connectedAt = room.state.tick - 1;
    room.until(() => target().status === 'neutral', 'the target is free');
    expect(room.all('grab_ended').map((e) => e.detail.end)).toEqual(['release']);
    expect(target()).toMatchObject({ grounded: true, pos: { y: 0 }, airJumpsUsed: 0 });
    expect(room.all('landed', { fighter: DUMMY }).filter((e) => e.time >= connectedAt)).toHaveLength(1);
    // Its next jump has a jump in the air again.
    const jumpAt = room.state.tick;
    room.press(DUMMY, 'jump').until(() => target().pos.y > 6000, 'the target is up again').press(DUMMY, 'jump');
    expect(room.all('jumped', { fighter: DUMMY, kind: 'air' }).filter((e) => e.time >= jumpAt)).toHaveLength(limit);
  });

  it('3: a pin of a target over the floor is a landing too', () => {
    const room = new Room(planWith('p-air-reach', {}, { pin: {} }));
    room.f(DUMMY).pos.x = room.f(PLAYER).pos.x + 12000;
    room.press(PLAYER, 'mk');
    lift(room.f(DUMMY), 9000, 300);
    room.f(DUMMY).airJumpsUsed = 1;
    room.until(() => room.all('grab_ended').length > 0, 'the pin');
    expect(room.f(DUMMY)).toMatchObject({ status: 'knockdown', grounded: true, pos: { y: 0 }, airJumpsUsed: 0 });
    const landed = room.all('landed', { fighter: DUMMY });
    expect(landed.map((e) => e.time)).toEqual(room.all('grab_ended', { end: 'pin' }).map((e) => e.time));
  });

  it('3: a target that stays on the floor gives no landing', () => {
    const room = new Room(makeContext(planBundle()));
    room.f(DUMMY).pos.x = room.f(PLAYER).pos.x + 12000;
    room.press(PLAYER, 'hk').until(() => room.all('grab_ended').length > 0, 'the release');
    expect(room.all('landed')).toEqual([]);
  });
});

describe('4: an attacker that waits for its hold', () => {
  /** The quadruped does the light pounce on the standing dummy. Returns the way of the attacker from the connection to the end of the hold. */
  function pounce(bundle: ContentBundle): { x: number; z: number; heights: number[]; events: readonly GameEvent[] } {
    const room = new Room(makeContext(bundle), 'quad');
    const seen: { x: number; y: number; z: number }[] = [];
    let holding = false;
    room.play([qcf(1, ['lk'])], 140, (events) => {
      if (events.some((e) => e.name === 'grab_connected')) holding = true;
      if (holding) seen.push({ ...room.f(PLAYER).pos });
      if (events.some((e) => e.name === 'grab_ended')) holding = false;
    });
    const [first, last] = [seen[0]!, seen.at(-1)!];
    return { x: last.x - first.x, z: last.z - first.z, heights: seen.map((p) => p.y), events: room.events };
  }

  const jumping = (vy: number): ReturnType<typeof checkContent> =>
    checkedWith('pinning-pounce-l', (m) => ({ ...m, selfMotion: m.selfMotion.map((s) => ({ ...s, vy })) }));

  it('4: control: the pounce of the content (no jump) stands still for the hold', () => {
    const { bundle, problems } = jumping(0);
    expect(problems).toEqual([]);
    expect(pounce(bundle!)).toMatchObject({ x: 0, z: 0 });
  });

  it('4: a pounce with a jump of 500 passes the check, falls straight down and stands', () => {
    const { bundle, problems } = jumping(500);
    expect(problems).toEqual([]);
    const { x, z, heights, events } = pounce(bundle!);
    expect({ x, z }).toEqual({ x: 0, z: 0 });
    expect(heights[0], 'the grab must connect in the air').toBeGreaterThan(0);
    expect(heights.at(-1)).toBe(0);
    heights.slice(1).forEach((y, i) => expect(y).toBeLessThanOrEqual(heights[i]!));
    expect(events.some((e) => e.name === 'move_ended' && e.detail.reason === 'done')).toBe(true);
  });

  it.each([1, -1] as const)('4: a grab in the air, in a rising jump forward: the attacker falls straight down, lands and stands, facing %i', (facing) => {
    const ctx = planWith('p-air-reach', { stance: 'air', endsOnLanding: true }, { height: { y: -12000, h: 30000 }, holdTicks: 60, pull: { ticks: 4, x: 5000, y: 0 } }, true);
    expect(checkContent(ctx.content).problems).toEqual([]);
    const room = new Room(ctx);
    room.f(PLAYER).facing = facing;
    room.f(PLAYER).pos.x = 60000;
    room.f(DUMMY).pos.x = 60000 + facing * 15000;
    room.play([[...hold(4, facing, 0, ['jump']), ...hold(2, 0, 0, ['mk'])]], 6);
    lift(room.f(DUMMY), 9000, 900);
    room.until(() => room.all('grab_connected').length > 0, 'the grab connects');
    const { x, y, z } = room.f(PLAYER).pos;
    expect(y).toBeGreaterThan(0);
    let last = y;
    room.play([], 60, () => {
      const { pos } = room.f(PLAYER);
      expect(pos).toMatchObject({ x, z });
      expect(pos.y).toBeLessThanOrEqual(last);
      last = pos.y;
    });
    expect(room.f(PLAYER)).toMatchObject({ status: 'move', grounded: true, pos: { y: 0 }, vel: { x: 0, y: 0, z: 0 } });
    expect(room.all('landed', { fighter: PLAYER })).toHaveLength(1);
    // The recovery of the landing comes after the hold.
    room.until(() => room.f(PLAYER).status === 'neutral', 'the attacker is free');
    const { recovery } = ctx.moveById.get('p-air-reach')!;
    expect(room.all('move_ended')[0]!.time - room.all('grab_ended')[0]!.time).toBe(recovery - 1);
  });
});

describe('5: a grab with no damage', () => {
  /** The tentacle creature does the medium grab at range (a slam with a bounce) on tick 0 and on tick 220. The dummy stands. */
  function twoSlams(damage: number): { bounces: number; spikesAfterFirst: number; comboEnds: number } {
    const { bundle, problems } = checkedWith('undertow-line-m', (m) => ({ ...m, grab: { ...m.grab!, damage } }));
    expect(problems).toEqual([]);
    const room = new Room(makeContext(bundle!), 'tentacle').play([qcf(1, ['mp'])], 220);
    const { spikesTaken } = room.f(DUMMY);
    room.play([qcf(1, ['mp'])], 220);
    return { bounces: room.all('bounced').length, spikesAfterFirst: spikesTaken, comboEnds: room.all('combo_ended').length };
  }

  it('5: control: with the damage of the content, each of the two slams bounces', () => {
    expect(twoSlams(70)).toEqual({ bounces: 2, spikesAfterFirst: 0, comboEnds: 2 });
  });

  it('5: with damage 0, each of the two slams bounces, with no combo_ended', () => {
    expect(twoSlams(0)).toEqual({ bounces: 2, spikesAfterFirst: 0, comboEnds: 0 });
  });

  it('5: with damage 0 in the air, the fall speed of the target goes back when it is free', () => {
    const room = new Room(planWith('p-air-reach', {}, { damage: 0, release: { stunTicks: 0 } }));
    room.f(DUMMY).pos.x = room.f(PLAYER).pos.x + 12000;
    room.press(PLAYER, 'mk');
    lift(room.f(DUMMY), 9000, 300);
    room.until(() => room.all('grab_connected').length > 0, 'the grab connects');
    expect(room.f(DUMMY).combo).toMatchObject({ hits: 0, gravityPermille: 1080 });
    room.until(() => room.f(DUMMY).status !== 'thrown', 'the target is free');
    expect(room.f(DUMMY).combo).toMatchObject({ hits: 0, gravityPermille: 1000 });
    expect(room.all('combo_ended')).toEqual([]);
  });
});

describe('6: the follow jump of player 1 and of player 2', () => {
  /** The attacker (on the left) does the launcher on tick 0 and presses jump on tick `jumpAt`. Then the jump plays `after` ticks in all. */
  function launch(ctx: StepContext, attackerPlace: Place, jumpAt: number, after: number): Record<string, unknown> {
    const room = Room.pair(ctx, 'fox', 'fox', attackerPlace, 57000, 6000);
    const script = [...hold(2, 1, 0, ['hp']), ...hold(jumpAt - 2), ...hold(2, 0, 0, ['jump'])];
    room.play(attackerPlace === 0 ? [script] : [[], script], jumpAt + after);
    const a = room.f(attackerPlace);
    const t = room.f(1 - attackerPlace);
    return {
      hitAt: room.all('hit')[0]?.time, jumps: room.all('jumped').map((e) => ({ time: e.time, kind: e.detail.kind, vx: e.detail.vx })),
      attacker: [a.pos, a.vel, a.status], target: [t.pos, t.vel, t.status], along: t.pos.x - a.pos.x, under: t.pos.y - a.pos.y,
    };
  }

  it('6: is the same jump for the same inputs', () => {
    const inPlace0 = launch(real, 0, 30, 11);
    expect(inPlace0).toMatchObject({ hitAt: 8, jumps: [{ time: 30, kind: 'follow', vx: 820 }] });
    expect(launch(real, 1, 30, 11)).toEqual(inPlace0);
  });

  it('6: is the same on each tick of the arc of the target, also on the tick of its landing', () => {
    // A low launch, so the target lands in the cancel window.
    const low = makeContext(planBundle((m) => (m.id === 't-upper' ? { ...m, hits: m.hits.map((h) => ({ ...h, launch: { vx: 80, vy: 300 } })) } : m)));
    const kinds = new Set<unknown>();
    for (let jumpAt = 21; jumpAt <= 42; jumpAt++) {
      const inPlace0 = launch(low, 0, jumpAt, 5);
      expect(launch(low, 1, jumpAt, 5), `jump on tick ${jumpAt}`).toEqual(inPlace0);
      for (const { kind } of inPlace0.jumps as { kind: unknown }[]) kinds.add(kind);
    }
    expect([...kinds].sort()).toEqual(['follow', 'ground']);
  });

  it('6: note 10: in each place, it gets to the point of the GDD', () => {
    const { ticks, gapTmm, belowTmm } = real.content.rules.movement.followJump;
    for (const place of [0, 1] as const) {
      const { along, under } = launch(real, place, 30, ticks) as { along: number; under: number };
      // The speed is a whole number, so the point can be off by less than one unit for each tick.
      expect(Math.abs(along - gapTmm), `place ${place}`).toBeLessThan(ticks);
      expect(Math.abs(under - belowTmm), `place ${place}`).toBeLessThan(ticks);
      expect({ along, under }, `place ${place}`).toEqual({ along: 3500, under: 2003 });
    }
  });
});

describe('7: the advantage in the hit event of a strike that grabs', () => {
  it('7: is null, because the hold starts on the tick of the hit', () => {
    const room = new Room(real, 'quad').play([qcf(1, ['lk'])], 200);
    const strikes = room.all('hit').filter((e) => e.detail.hold !== true);
    expect(strikes.map((e) => [e.detail.moveId, e.detail.advantage])).toEqual([['pinning-pounce-l', null]]);
    expect(room.all('grab_connected').map((e) => e.time)).toEqual([strikes[0]!.time]);
  });

  it('7: stays a number when the strike starts no hold: two strikes that hit each other', () => {
    const ctx = makeContext(planBundle((m) => (m.id === 't-jab'
      ? { ...m, hits: m.hits.map((h) => ({ ...h, grabs: true })), grab: { damage: 0, holdTicks: 10, attackerWaits: true, throw: { vx: 100, vy: 500 } } } : m)));
    const jab = hold(2, 0, 0, ['lp']);
    const room = Room.pair(ctx, 'fox', 'fox', 0, 57000, 6000).play([jab, jab], 10);
    expect(room.all('grab_connected')).toEqual([]);
    expect(room.all('hit').map((e) => typeof e.detail.advantage)).toEqual(['number', 'number']);
  });
});

describe('8: a ground move that ends on landing', () => {
  const refusal = 'jab: a ground move with endsOnLanding needs a self motion with vy above 0, or it never lands';
  const jabWith = (change: Partial<Move>): ReturnType<typeof checkContent> => checkedWith('jab', (m) => ({ ...m, ...change }));

  it('8: control: the jab of the content ends', () => {
    const room = new Room(real);
    room.f(PLAYER).pos.x = 30000;
    room.play([hold(2, 0, 0, ['lp'])], 60);
    expect(room.f(PLAYER)).toMatchObject({ status: 'neutral', move: null });
    expect(room.all('move_ended')).toHaveLength(1);
  });

  it('8: the check refuses endsOnLanding with no jump in the self motion', () => {
    const flat = { fromFrame: 1, toFrame: 3, vx: 100 };
    for (const selfMotion of [[], [{ ...flat, vy: 0 }], [{ ...flat, vy: -100 }]]) {
      expect(jabWith({ endsOnLanding: true, selfMotion }).problems).toEqual([{ file: 'moves.json', message: refusal }]);
    }
  });

  it('8: with a jump, the check takes it, and the move ends', () => {
    const { bundle, problems } = jabWith({ endsOnLanding: true, selfMotion: [{ fromFrame: 2, toFrame: 2, vx: 0, vy: 400 }] });
    expect(problems).toEqual([]);
    const room = new Room(makeContext(bundle!));
    room.f(PLAYER).pos.x = 30000;
    room.play([hold(2, 0, 0, ['lp'])], 60);
    expect(room.all('move_ended').map((e) => e.detail.reason)).toEqual(['land']);
  });
});

it('note 9: a pin puts the two bodies in one place, and the getup moves both in one tick', () => {
  // This is the rule of the GDD, and no defect. The test holds the numbers of the review, but the hit comes 1 tick later than there:
  // the fighter crouches at down-forward now, so it does not walk in these 2 ticks of the motion.
  const room = new Room(real, 'quad');
  const seen: Record<string, number> = {};
  const gap = (): number => room.f(DUMMY).pos.x - room.f(PLAYER).pos.x;
  room.play([qcf(1, ['lk'])], 140, (events, before) => {
    const names = events.map((e) => e.name);
    if (names.includes('grab_connected')) Object.assign(seen, { connectTick: before.tick, gapAtTheHit: gap() });
    if (names.includes('grab_ended')) seen.gapAtThePin = gap();
    if (!names.includes('got_up')) return;
    const moved = (place: number): number => room.f(place).pos.x - before.fighters[place]!.pos.x;
    Object.assign(seen, { getupTick: before.tick, playerMovedAtGetup: moved(PLAYER), dummyMovedAtGetup: moved(DUMMY) });
  });
  expect(seen).toEqual({ connectTick: 19, gapAtTheHit: 10900, gapAtThePin: 0, getupTick: 103, playerMovedAtGetup: -3375, dummyMovedAtGetup: 3375 });
});

// --- Random play with invariants ---

/**
 * pair: two players, and a "swap" run that puts the same two characters in the other two places. The two runs must be equal.
 * dummy: the training dummy with random room commands. three: a third player.
 */
type Mode = 'pair' | 'dummy' | 'three';
const IDS = ['fox', 'quad', 'slime', 'tentacle'] as const;
const TICKS = 900;
/** After this tick nobody presses a button, so the run ends with free fighters. */
const QUIET_FROM = TICKS - 450;

function mulberry(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const STEPS: Record<string, readonly (readonly [Sign, Sign])[]> = {
  forward: [[1, 0]], qcf: [[0, 1], [1, 1], [1, 0]], qcb: [[0, 1], [-1, 1], [-1, 0]],
  rise: [[1, 0], [0, 1], [1, 1]], 'qcf-qcf': [[0, 1], [1, 1], [1, 0], [0, 1], [1, 1], [1, 0]],
  full: [[1, 0], [0, 1], [-1, 0], [0, -1]],
};

/** A stream of held inputs for one character. `me` and `opp` read the state of now. */
function* randomInputs(rand: () => number, me: () => FighterState, opp: () => FighterState): Generator<Held, never> {
  const int = (a: number, b: number): number => a + Math.floor(rand() * (b - a + 1));
  const pick = <T>(list: readonly T[]): T => list[Math.floor(rand() * list.length)]!;
  const toward = (): Sign => (Math.sign(opp().pos.x - me().pos.x) || me().facing) as Sign;
  const times = (x: Sign, fwd: Sign): Sign => (x * fwd || 0) as Sign;
  for (;;) {
    const roll = rand();
    if (roll < 0.08) {
      yield* hold(int(1, 12));
    } else if (roll < 0.22) {
      yield* hold(int(3, 25), toward(), pick<Sign>([0, 0, -1, 1]));
    } else if (roll < 0.27) {
      yield* hold(int(3, 12), times(toward(), -1));
    } else if (roll < 0.34) {
      yield* hold(2, pick<Sign>([0, toward(), toward()]), 0, ['jump']);
      yield* hold(int(3, 20));
    } else if (roll < 0.4) {
      yield* hold(int(4, 30), 0, 0, ['guard']);
    } else if (roll < 0.5) {
      // Two taps forward, then forward held: a dash or a run. Sometimes a button in it.
      yield* hold(1, toward());
      const fwd = me().facing;
      yield* [...hold(2), ...hold(2, fwd), ...hold(2), ...hold(int(2, 25), fwd)];
      if (rand() < 0.7) yield* [...hold(2, fwd, 0, [pick<Button>(['lp', 'mp', 'hp', 'lk', 'mk', 'hk', 'jump'])]), ...hold(int(1, 6))];
    } else if (roll < 0.9) {
      // One move of the style, with its motion. Half of the time, a move with grab data from a good distance.
      const moves = real.movesByStyle.get(me().styleId) ?? [];
      const grabs = moves.filter((g) => g.grab);
      const m = rand() < 0.5 && grabs.length > 0 ? pick(grabs) : pick(moves);
      if (m.grab && rand() < 0.8) {
        const want = m.type === 'grab' ? int(3000, m.grab.rangeTmm ?? 8000) : int(6000, 16000);
        for (let i = 0; i < 60 && Math.abs(opp().pos.x - me().pos.x) > want; i++) yield* hold(1, toward());
      }
      yield* hold(1, toward());
      yield* hold(1);
      const fwd = me().facing;
      const lock: readonly Button[] = m.input.motion === 'qcb' || m.input.motion === 'full' ? ['guard'] : [];
      if (m.stance === 'air') yield* [...hold(2, pick<Sign>([0, fwd]), 0, ['jump']), ...hold(int(2, 14))];
      if (m.onlyFrom === 'run') {
        yield* [...hold(2), ...hold(2, fwd), ...hold(2), ...hold(int(2, 14), fwd), ...hold(2, fwd, 0, m.input.buttons)];
      } else {
        const steps = STEPS[m.input.motion] ?? [];
        for (const [x, z] of steps) yield* hold(2, times(x, fwd), z, lock);
        const [x, z] = steps.at(-1) ?? [0, 0];
        yield* hold(2, times(x, fwd), z, [...lock, ...m.input.buttons]);
      }
      yield* hold(int(1, 10));
    } else {
      yield* [...hold(2, 0, 0, [pick<Button>(['lp', 'mp', 'hp', 'lk', 'mk', 'hk'])]), ...hold(int(1, 5))];
    }
  }
}

/** A character with the ids of the other place, to compare a run and its swap run. */
function swapped(f: FighterState): FighterState {
  const other = (id: number): number => (id < 0 ? id : 1 - id);
  return {
    ...f, id: other(f.id), heldBy: other(f.heldBy), bounceBy: other(f.bounceBy),
    move: f.move && { ...f.move, hitLog: f.move.hitLog.map((l) => ({ ...l, target: other(l.target) })) },
  };
}

/** The fields of a character that are not the same in its swap run. */
function differences(here: FighterState, there: FighterState): string[] {
  if (isDeepStrictEqual(here, there)) return [];
  return (Object.keys(here) as (keyof FighterState)[])
    .map((key) => [key, JSON.stringify(here[key]), JSON.stringify(there[key])] as const)
    .filter(([, a, b]) => a !== b)
    .map(([key, a, b]) => `f${here.id} (${here.fighterId}): ${key} is ${a}, and in the other place it is ${b}`);
}

/** The broken invariants of one tick. `thrownFor` counts the ticks of each hold. */
function brokenRules(state: GameState, before: GameState, events: readonly GameEvent[], thrownFor: number[]): string[] {
  const { rules } = real.content;
  const found: string[] = [];
  refuseFloats(state); // It refuses a float.
  for (const f of state.fighters) {
    const need = (ok: boolean, what: string): void => {
      if (!ok) found.push(`f${f.id} (${f.fighterId}): ${what}`);
    };
    const thrown = f.status === 'thrown';
    const box = pushBox(f, real);
    need(thrown || (box.x0 >= 0 && box.x1 <= rules.room.lengthTmm), `outside the room, x ${f.pos.x}`);
    need(f.pos.y >= 0, `under the floor, y ${f.pos.y}`);
    need(!f.grounded || f.pos.y === 0, `grounded at y ${f.pos.y}`);
    need(!f.grounded || f.airJumpsUsed === 0, `on the floor with ${f.airJumpsUsed} used air jumps`);
    need(f.waitTicks >= 0 && f.ticksLeft >= 0 && f.hitStop >= 0, 'a timer below 0');
    need(f.heldBy === -1 || thrown || f.status === 'knockdown' || f.status === 'getup', `heldBy ${f.heldBy} in ${f.status}`);
    need(f.heldMove === -1 || thrown, `heldMove in ${f.status}`);
    need((f.move !== null) === (f.status === 'move'), `the move ${f.move?.moveId} in the status ${f.status}`);
    need(f.waitTicks === 0 || (f.move !== null && state.fighters.some((t) => t.heldBy === f.id && t.status === 'thrown')), 'it waits with no target in its hold');
    // Each hit sets the scale from the hit count, and a hit of a hyper leaves it as it is. A connection with damage has no `hit` event.
    const hitsNow = events.filter(({ name, detail }) => detail.target === f.id
      && (name === 'hit' || (name === 'grab_connected' && (real.moveById.get(detail.moveId as string)?.grab?.damage ?? 0) > 0)));
    let counted = f.combo.hits - hitsNow.length;
    let scale = counted > 0 ? before.fighters[f.id]!.combo.scalePermille : 1000;
    for (const { detail } of hitsNow) {
      counted += 1;
      const steps = Math.max(counted + 2 - rules.hit.scaleFromHit, 0);
      if (real.moveById.get(detail.moveId as string)?.group !== 'hyper') scale = Math.max(1000 - steps * rules.hit.scaleStepPermille, rules.hit.scaleMinPermille);
    }
    need(f.combo.scalePermille === scale, `scale ${f.combo.scalePermille} with ${f.combo.hits} hits, and not ${scale}`);
    // A screen freeze and a hit stop do not count: the hold does not count them.
    const paused = before.freeze > 0 || (before.fighters[f.id]?.hitStop ?? 0) > 0;
    thrownFor[f.id] = thrown ? (thrownFor[f.id] ?? 0) + (paused ? 0 : 1) : 0;
    if (!thrown) continue;
    const held = holdOf(f, real);
    const attacker = state.fighters.find((a) => a.id === f.heldBy);
    need(held !== null && attacker !== undefined, 'thrown with no hold or no holder');
    if (!held || !attacker) continue;
    need(thrownFor[f.id]! <= held.grab.holdTicks + 2, `thrown for ${thrownFor[f.id]} ticks, the hold has ${held.grab.holdTicks}`);
    need(!held.grab.attackerWaits || attacker.move?.moveId !== held.move.id || attacker.waitTicks === f.ticksLeft + 1,
      `the attacker waits ${attacker.waitTicks}, and the target has ${f.ticksLeft} left`);
  }
  for (const { name, detail } of events) {
    if (name !== 'hit' || detail.hold !== true) continue;
    const full = real.moveById.get(detail.moveId as string)?.grab?.holdHits?.damage ?? -1;
    if (detail.damage !== Math.trunc((full * (detail.scalePermille as number)) / 1000)) found.push(`the damage of a hold hit: ${JSON.stringify(detail)}`);
  }
  return found;
}

/** One random run. Returns its first problems and the number of its grabs. */
function randomRun(mode: Mode, seed: number): { problems: string[]; grabs: number } {
  const rand = mulberry(seed);
  const [a, b] = [IDS[Math.floor(rand() * IDS.length)]!, IDS[Math.floor(rand() * IDS.length)]!];
  const gap = 8000 + Math.floor(rand() * 30000);
  const pair = (place: Place): GameState => Room.pair(real, a, b, place, 60000 - (gap >> 1), gap).state;
  let state = pair(0);
  let swap = mode === 'pair' ? pair(1) : null;
  if (mode === 'dummy') state.fighters[DUMMY]!.control = 'dummy';
  if (mode === 'three') {
    const def = real.fighterById.get(IDS[Math.floor(rand() * IDS.length)]!)!;
    const third = structuredClone(state.fighters[0]!);
    Object.assign(third, { id: 2, fighterId: def.id, styleId: def.styleId, bodyType: def.bodyType, health: def.health });
    third.pos.x = 60000 + (rand() < 0.5 ? -1 : 1) * (gap + 6000);
    state.fighters.push(third);
  }
  const nearest = (i: number): FighterState => {
    const { x } = state.fighters[i]!.pos;
    return state.fighters.filter((f) => f.id !== i).sort((p, q) => Math.abs(p.pos.x - x) - Math.abs(q.pos.x - x))[0]!;
  };
  const scripts = [0, 1, 2].map((i) => randomInputs(mulberry(seed * 7 + 1 + i), () => state.fighters[i]!, () => nearest(i)));
  // In half of the pair runs, only one of the two attacks, as in the training room.
  const passive = mode === 'pair' && rand() < 0.5 ? Math.floor(rand() * 2) : -1;
  const players = state.fighters.filter((f) => f.control === 'player').map((f) => f.id);
  const last = state.fighters.map(() => idle);
  const problems: string[] = [];
  const thrownFor: number[] = [];
  let grabs = 0;
  for (let t = 0; t < TICKS && problems.length === 0; t++) {
    const quiet = t >= QUIET_FROM;
    const commands: Command[] = [];
    if (t % 250 === 0) for (const f of [...state.fighters, ...(swap?.fighters ?? [])]) f.meter = 3000;
    if (mode === 'dummy' && t === QUIET_FROM) commands.push({ kind: 'set-dummy-mode', mode: 'stand' });
    if (mode === 'dummy' && !quiet) {
      const roll = rand();
      if (roll < 0.012) commands.push({ kind: 'set-dummy-mode', mode: (['stand', 'jump', 'guard-all', 'guard-after-first'] as const)[Math.floor(rand() * 4)]! });
      else if (roll < 0.014) commands.push({ kind: 'training-reset', dummyPlace: rand() < 0.5 ? 'center' : 'wall' });
      else if (roll < 0.016) commands.push({ kind: 'select-fighter', fighter: rand() < 0.5 ? 0 : 1, fighterId: IDS[Math.floor(rand() * IDS.length)]! });
    }
    for (const fighter of players) {
      const now = quiet || fighter === passive ? idle : scripts[fighter]!.next().value;
      if (sameInput(now, last[fighter]!)) continue;
      last[fighter] = now;
      commands.push({ kind: 'input', fighter, x: now.x, z: now.z, buttons: mask(now.buttons) });
    }
    const before = state;
    const result = step(state, commands, real);
    state = result.state;
    grabs += result.events.filter((e) => e.name === 'grab_connected').length;
    problems.push(...brokenRules(state, before, result.events, thrownFor));
    // After a pin, the two bodies are in one place. With one facing too, the push of the getup sends the fighter in place 0 to
    // its back side. The task 0620 does not change that rule, so the comparison stops there.
    const [p, q] = before.fighters;
    if (p!.pos.x === q!.pos.x && p!.facing === q!.facing && result.events.some((e) => e.name === 'got_up')) swap = null;
    if (swap) {
      swap = step(swap, commands.map((c) => (c.kind === 'input' ? { ...c, fighter: 1 - c.fighter } : c)), real).state;
      for (const f of state.fighters) problems.push(...differences(f, swapped(swap.fighters[1 - f.id]!)));
    }
    if (problems.length > 0) problems.unshift(`${mode}, seed ${seed}, ${a} against ${b}, tick ${t}`);
  }
  if (problems.length === 0) {
    for (const f of state.fighters) {
      const free = f.grounded && f.status === 'neutral' && f.heldBy === -1 && f.waitTicks === 0 && f.hitStop === 0;
      if (!free) problems.push(`${mode}, seed ${seed}: f${f.id} is not free at the end: ${f.status}, y ${f.pos.y}, heldBy ${f.heldBy}`);
    }
  }
  return { problems, grabs };
}

describe('random play keeps the invariants', () => {
  // One test for each run, so the time limit of a test covers one run.
  // REVIEW_SEEDS=N plays the seeds 1 to N of each mode in place of this list.
  const more = Number(process.env.REVIEW_SEEDS ?? 0);
  // Before the fixes of the task 0620, the pair seeds 94 and 147 were not equal to their swap runs. The seed 43 gets to a pin.
  const seeds: Readonly<Record<Mode, readonly number[]>> = { pair: [1, 2, 3, 43, 94, 147], dummy: [1, 2, 3], three: [1, 2, 3] };
  const runs = (Object.keys(seeds) as Mode[]).flatMap((mode) =>
    (more > 0 ? Array.from({ length: more }, (_, i) => i + 1) : seeds[mode]).map((seed): [Mode, number] => [mode, seed]));
  let grabs = 0;

  it.each(runs)('random: %s, seed %i', (mode, seed) => {
    const result = randomRun(mode, seed);
    grabs += result.grabs;
    expect(result.problems).toEqual([]);
  });

  it('random: the runs have grabs', () => {
    expect(grabs).toBeGreaterThan(10);
  });
});
