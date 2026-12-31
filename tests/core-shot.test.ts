// The shot with no object: a hit window with a range mark, and the event `shot_fired` (GDD, section 7; task 0760).
// Proposal, not confirmed by Bruno: each rule and each number. The numbers in the names are those of the tests in the design text.
import { describe, expect, it } from 'vitest';
import { checkContent } from '../src/content/check.ts';
import type { BodyType, Box, Button, Move, ShotDirection } from '../src/content/schema.ts';
import {
  bodyScale, BUTTON_ORDER, createGame, DUMMY, hashState, hurtBox, makeContext, placeBox, planeOf, PLAYER, step,
  type Command, type Facing, type FighterState, type GameEvent, type GameState, type StepContext, type WorldBox,
} from '../src/core/index.ts';
import { shotBundle, shotMoves, testFighter, testMoves } from './helpers/bundle.ts';

const X = 60000;
/** So far away that no box of these tests touches it. */
const FAR = 40000;

/** The z rule of a shot: `[reach, z distance to the target, hit]`. The depth numbers of this file are only here. */
const DEPTHS = [[0, 4999, true], [0, 5000, false], [0, 10000, false], [1, 14999, true], [1, 15000, false]] as const;

const move = (id: string): Move => shotMoves().find((m) => m.id === id)!;
const maskOf = (buttons: readonly Button[]): number => buttons.reduce((mask, b) => mask | (1 << BUTTON_ORDER.indexOf(b)), 0);
const contextWith = (id: string, change: (m: Move) => Move): StepContext => makeContext(shotBundle((m) => (m.id === id ? change(m) : m)));

interface Options {
  context?: StepContext;
  /** The place of the dummy from the player, along the stage. */
  gap?: number;
  /** The place of the dummy from the player, in depth. */
  aside?: number;
  facing?: Facing;
  /** The dummy takes `input` commands, as a player does. */
  fights?: boolean;
}

/** Plays real inputs through `step`. */
class Sim {
  state: GameState;
  readonly events: GameEvent[] = [];
  readonly hashes: string[] = [];
  /** The most projectiles in the room on one tick. */
  objects = 0;
  readonly ctx: StepContext;

  constructor({ context = makeContext(shotBundle()), gap = FAR, aside = 0, facing = 1, fights = false }: Options = {}) {
    this.ctx = context;
    this.state = createGame({ seed: 1, dummyControl: fights ? 'player' : 'dummy' }, context);
    const { player, dummy } = this;
    player.pos.x = X;
    player.facing = facing;
    dummy.pos.x = X + gap;
    if (aside === 0) return;
    player.pos.z = 2500;
    dummy.pos.z = player.pos.z + aside;
    // The plane where it is, so the dummy stays at this z.
    this.state.training.dummyPlane = (['back', 'middle', 'front'] as const)[planeOf(dummy.pos.z, context)]!;
  }

  get player(): FighterState {
    return this.state.fighters[PLAYER]!;
  }

  get dummy(): FighterState {
    return this.state.fighters[DUMMY]!;
  }

  tick(...commands: Command[]): GameEvent[] {
    const { state, events } = step(this.state, commands, this.ctx);
    this.state = state;
    this.events.push(...events);
    this.hashes.push(hashState(state));
    this.objects = Math.max(this.objects, state.projectiles.length);
    return events;
  }

  wait(ticks: number): this {
    for (let i = 0; i < ticks; i++) this.tick();
    return this;
  }

  /** One press of this button. The first frame of its move plays on this tick. */
  press(button: Button, fighter = PLAYER): this {
    this.tick({ kind: 'input', fighter, x: 0, z: 0, buttons: maskOf([button]) });
    return this;
  }

  /** The motion down, down-forward, forward with this button, and then no input. */
  qcf(button: Button): this {
    const x = this.player.facing;
    this.tick({ kind: 'input', fighter: PLAYER, x: 0, z: 1, buttons: 0 });
    this.tick({ kind: 'input', fighter: PLAYER, x, z: 1, buttons: 0 });
    this.tick({ kind: 'input', fighter: PLAYER, x, z: 0, buttons: maskOf([button]) });
    this.tick({ kind: 'input', fighter: PLAYER, x: 0, z: 0, buttons: 0 });
    return this;
  }

  /** Plays until the move of the player is on this frame. */
  toFrame(frame: number): this {
    for (let i = 0; i < 60 && this.player.move?.frame !== frame; i++) this.tick();
    expect(this.player.move?.frame).toBe(frame);
    return this;
  }

  named(name: GameEvent['name']): GameEvent[] {
    return this.events.filter((e) => e.name === name);
  }

  shots(): GameEvent['detail'][] {
    return this.named('shot_fired').map((e) => e.detail);
  }

  /** The place in the room of the box of this hit window, for the player as it is now. */
  boxOf(id: string, hit = 0): WorldBox {
    return placeBox(this.ctx.moveById.get(id)!.hits[hit]!.box, this.player.pos, this.player.facing, bodyScale(this.player, this.ctx), this.ctx);
  }
}

/** The number of ticks from the first frame of a move to the event. */
const frameOf = (sim: Sim, e: GameEvent): number => e.time - sim.named('move_started')[0]!.time + 1;

it('the test content passes the content check', () => {
  expect(checkContent({ ...shotBundle() }).problems).toEqual([]);
});

describe('a marked window with no target in its box', () => {
  it('1 and 2: gives one shot_fired on its first frame, after move_active, and no object', () => {
    const sim = new Sim().press('mp').wait(40);
    const [shot] = sim.named('shot_fired');
    expect(sim.shots()).toHaveLength(1);
    expect(frameOf(sim, shot!)).toBe(7);
    expect(shot!.detail).toMatchObject({ fighter: PLAYER, moveId: 'f-snap', hit: 0, direction: 'forward' });
    expect(sim.events.filter((e) => e.time === shot!.time).map((e) => e.name)).toEqual(['move_active', 'shot_fired']);
    expect(sim.named('hit')).toEqual([]);
    expect(sim.objects).toBe(0);
    expect(sim.named('projectile_spawned')).toEqual([]);
  });

  it('gives its event on its own first frame, with the index of the window', () => {
    const sim = new Sim().press('mk').wait(40);
    expect(sim.named('shot_fired').map((e) => [frameOf(sim, e), e.detail.hit, e.detail.direction])).toEqual([[7, 0, 'back'], [13, 1, 'forward']]);
  });

  it('leaves out a window with no mark, and keeps the index of the others', () => {
    const context = contextWith('f-twice', (m) => ({ ...m, hits: [{ ...m.hits[0]!, shot: undefined }, m.hits[1]!] }) as Move);
    expect(new Sim({ context }).press('mk').wait(40).shots()).toMatchObject([{ hit: 1, direction: 'forward' }]);
  });
});

describe('3: the box of the event', () => {
  it.each<[BodyType, Facing, number, number]>([
    ['normal', 1, X + 1500, X + 16000], ['normal', -1, X - 16000, X - 1500],
    ['cub', 1, X + 1125, X + 12000], ['large', -1, X - 20000, X - 1875],
  ])('of a %s body with the facing %i goes from x %i to %i', (bodyType, facing, x0, x1) => {
    const context = makeContext(shotBundle(undefined, [testFighter('fox', { bodyType }), testFighter('dummy')]));
    const sim = new Sim({ context, facing, gap: facing * FAR }).press('mp').toFrame(7);
    expect(sim.shots()).toEqual([{ fighter: PLAYER, moveId: 'f-snap', hit: 0, direction: 'forward', box: sim.boxOf('f-snap') }]);
    expect(sim.shots()[0]!.box).toMatchObject({ x0, x1 });
  });

  it('does not have the reach down of the hit', () => {
    const sim = new Sim().press('mp').toFrame(7);
    expect(move('f-snap').hits[0]!.reachDown).toBe(4000);
    expect(sim.shots()[0]!.box).toMatchObject({ y0: 9000, y1: 12000 });
  });

  it.each<Facing>([1, -1])('of a shot up goes over the head, facing %i', (facing) => {
    const sim = new Sim({ facing, gap: facing * FAR }).qcf('mk').toFrame(7);
    expect(sim.shots()).toMatchObject([{ moveId: 'f-rafter', direction: 'up', box: { y0: 3000, y1: 22000 } }]);
    expect(sim.shots()[0]!.box).toEqual(sim.boxOf('f-rafter'));
  });
});

describe('4: the far end of the box', () => {
  /** The half width of the standing body of the dummy. */
  const HALF = 2500;
  it.each([[X + 16000 - 1, true], [X + 16000 + 100, false]])('with the near edge of the body at x %i, the target takes the hit: %s', (edge, hits) => {
    const sim = new Sim({ gap: edge + HALF - X });
    expect(hurtBox(sim.dummy, sim.ctx).x0).toBe(edge);
    sim.press('mp').wait(20);
    const [shot] = sim.named('shot_fired');
    // The hit comes on the first frame of the window: on the tick of the shot.
    expect(sim.named('hit').map((e) => e.time)).toEqual(hits ? [shot!.time] : []);
    expect(sim.shots()).toHaveLength(1);
  });
});

describe('5: the depth of the box', () => {
  it.each(DEPTHS)('with the reach %i and a target %i to the side, the target takes the hit: %s', (reach, aside, hits) => {
    const context = contextWith('f-snap', (m) => ({ ...m, hits: m.hits.map((h) => ({ ...h, box: { ...h.box, reach } })) }));
    const sim = new Sim({ context, gap: 8000, aside }).press('mp').wait(20);
    expect(sim.named('hit')).toHaveLength(hits ? 1 : 0);
    expect(sim.shots()).toHaveLength(1);
  });
});

describe('6: a guard', () => {
  it.each<[string, number, (sim: Sim) => Sim]>([
    ['f-snap', 0, (sim) => sim.press('mp')],
    ['f-long', 6, (sim) => sim.qcf('mp')],
  ])('stops the shot of %s with %i chip damage, after shot_fired and on the same tick', (id, chip, start) => {
    const sim = new Sim({ gap: 8000 });
    sim.tick({ kind: 'set-dummy-mode', mode: 'guard-all' });
    sim.wait(3);
    start(sim).wait(30);
    const [shot] = sim.named('shot_fired');
    const same = sim.events.filter((e) => e.time === shot!.time).map((e) => e.name);
    expect(same.filter((name) => name === 'shot_fired' || name === 'guarded')).toEqual(['shot_fired', 'guarded']);
    expect(sim.named('guarded').map((e) => e.detail)).toMatchObject([{ moveId: id, chip }]);
    expect(sim.dummy.health).toBe(1000 - chip);
    // The flash has its full length.
    const { x0, x1 } = shot!.detail.box as WorldBox;
    expect(x1 - x0).toBe(move(id).hits[0]!.box.w);
  });
});

describe('7: a window in front and a window behind on the same frames', () => {
  it.each<[number, Facing, number]>([[8000, 1, 0], [-8000, 1, 1], [8000, -1, 1], [-8000, -1, 0]])(
    'with the target at %i and the facing %i, give two events, and the window %i hits it away from the attacker', (gap, facing, hit) => {
      const sim = new Sim({ gap, facing }).press('hk').toFrame(7);
      expect(sim.shots()).toMatchObject([{ hit: 0, direction: 'forward' }, { hit: 1, direction: 'back' }]);
      expect(sim.shots().map((d) => d.box)).toEqual([sim.boxOf('f-doors', 0), sim.boxOf('f-doors', 1)]);
      expect(sim.named('shot_fired').map((e) => frameOf(sim, e))).toEqual([7, 7]);
      expect(sim.named('hit')).toHaveLength(1);
      expect(sim.player.move!.hitLog).toEqual([{ hit, target: DUMMY }]);
      sim.wait(30);
      expect(Math.sign(sim.dummy.pos.x - (X + gap))).toBe(Math.sign(gap));
    });
});

describe('8: the end of a move before its second window', () => {
  it('by a hit gives only the event of the first window', () => {
    // The first shot goes back, so the opponent in front hits the player between the two windows.
    const sim = new Sim({ gap: 6000, fights: true }).press('mk').wait(3).press('lp', DUMMY).wait(40);
    expect(sim.named('move_ended').map((e) => e.detail)).toContainEqual({ fighter: PLAYER, moveId: 'f-twice', frames: 9, reason: 'hit' });
    expect(sim.shots()).toMatchObject([{ hit: 0, direction: 'back' }]);
  });

  it('by a guard that stops the run gives only the event of the first window', () => {
    const context = contextWith('f-twice', (m) => ({
      ...m, endsOnGuard: true, hits: [{ ...m.hits[1]!, fromFrame: 7, toFrame: 8 }, m.hits[1]!],
    }));
    const sim = new Sim({ context, gap: 8000 });
    sim.tick({ kind: 'set-dummy-mode', mode: 'guard-all' });
    sim.wait(3).press('mk').wait(60);
    expect(sim.named('guarded')).toHaveLength(1);
    expect(sim.shots()).toMatchObject([{ hit: 0 }]);
  });
});

describe('9: the mark changes no result', () => {
  it('a move with no mark gives no event', () => {
    const sim = new Sim({ gap: 6000 }).press('lp').wait(40);
    expect(sim.named('hit')).toHaveLength(1);
    expect(sim.shots()).toEqual([]);
  });

  it.each<[Button, number]>([['mp', 8000], ['mk', -8000], ['hk', 8000], ['mp', FAR]])(
    'the move on %s with a target at %i has the same state on each tick, and the same other events, with and without its marks', (button, gap) => {
      const bare = makeContext(shotBundle((m) => ({ ...m, hits: m.hits.map(({ shot: _shot, ...h }) => h) })));
      const [marked, plain] = [new Sim({ gap }), new Sim({ gap, context: bare })].map((sim) => sim.press(button).wait(60)) as [Sim, Sim];
      expect(marked.hashes).toEqual(plain.hashes);
      expect(marked.shots().length).toBeGreaterThan(0);
      expect(marked.events.filter((e) => e.name !== 'shot_fired')).toEqual(plain.events);
    });
});

describe('a stop on the first frame of the window', () => {
  it('by the hit stop of its hit gives one event', () => {
    const sim = new Sim({ gap: 8000 }).press('mp').toFrame(7);
    expect(sim.player.hitStop).toBeGreaterThan(0);
    expect(sim.wait(40).shots()).toHaveLength(1);
  });

  it.each([6, 7])('by a freeze after frame %i gives one event', (frame) => {
    const sim = new Sim().press('mp').toFrame(frame);
    sim.state.freeze = 10;
    expect(sim.wait(40).shots()).toHaveLength(1);
  });
});

describe('a shot in the air', () => {
  /** The player falls from this height. */
  const fallFrom = (y: number): Sim => {
    const sim = new Sim();
    sim.player.pos.y = y;
    Object.assign(sim.player, { grounded: false, status: 'air' });
    return sim.press('mp');
  };

  it('has its box under the feet, at the height of the fighter', () => {
    const sim = fallFrom(20000).toFrame(7);
    expect(sim.player.pos.y).toBeGreaterThan(9000);
    expect(sim.shots()).toEqual([{ fighter: PLAYER, moveId: 'f-plumb', hit: 0, direction: 'down', box: sim.boxOf('f-plumb') }]);
    expect((sim.shots()[0]!.box as WorldBox).y0).toBe(sim.player.pos.y - 9000);
  });

  it('gives no event after a landing in its startup, as move_active', () => {
    const sim = fallFrom(300).wait(40);
    expect(sim.named('move_started').map((e) => e.detail.moveId)).toEqual(['f-plumb']);
    expect(sim.named('move_ended').map((e) => e.detail.reason)).toEqual(['land']);
    expect(sim.named('move_active')).toEqual([]);
    expect(sim.shots()).toEqual([]);
  });
});

describe('10: the content check', () => {
  const problemsWith = (id: string, change: (m: Move) => object): string[] =>
    checkContent({ ...shotBundle((m) => (m.id === id ? ({ ...m, ...change(m) }) : m)) }).problems.map((p) => p.message);
  const withShot = (shot: ShotDirection, box: Omit<Box, 'reach'>): string[] =>
    problemsWith('f-snap', (m) => ({ hits: m.hits.map((h) => ({ ...h, shot, box: { ...box, reach: 0 } })) }));

  it.each(['t-shot', 't-beam'])('refuses a mark on the hit of the object of %s', (id) => {
    const problems = problemsWith(id, (m) => (m.projectile
      ? { projectile: { ...m.projectile, hit: { ...m.projectile.hit, shot: 'forward' } } }
      : { beam: { ...m.beam, hit: { ...m.beam!.hit, shot: 'forward' } } }));
    expect(problems).toHaveLength(1);
    expect(problems[0]).toContain('"shot"');
  });

  it.each(['t-shot', 't-beam', 't-throw'])('refuses a marked window of %s, which is no strike and no rush', (id) => {
    const { type } = testMoves().find((m) => m.id === id)!;
    const last = move('f-snap').hits[0]!;
    expect(problemsWith(id, (m) => ({ hits: [{ ...last, fromFrame: m.startup + 1, toFrame: m.startup + 1 }] })))
      .toContain(`${id}: hits[0]: "shot" is only for the types "strike" and "rush", and not for "${type}"`);
  });

  it('takes a mark on a rush', () => {
    expect(problemsWith('f-snap', () => ({ type: 'rush' }))).toEqual([]);
  });

  it('refuses a direction that is not in the list', () => {
    expect(problemsWith('f-snap', (m) => ({ hits: [{ ...m.hits[0]!, shot: 'left' }] }))).toHaveLength(1);
  });

  it.each<[ShotDirection, number, number, number, string | null]>([
    ['forward', 0, 9000, 3000, null],
    ['forward', -1, 9000, 3000, 'the shot "forward" needs a near edge of 0 or more, and the box has -1'],
    ['forward', 0, 3000, 3000, 'the shot "forward" needs a box that is longer than high, and the box is 3000 long and 3000 high'],
    ['back', -9000, 9000, 3000, null],
    ['back', -9000, 9001, 3000, 'the shot "back" needs the whole box behind the fighter, and the box ends at 1'],
    ['back', -9000, 3000, 3000, 'the shot "back" needs a box that is longer than high, and the box is 3000 long and 3000 high'],
    ['up', 1000, 3000, 3001, null],
    ['up', 1000, 9000, 3000, 'the shot "up" needs a box that is higher than long, and the box is 9000 long and 3000 high'],
    ['down', -1000, 3000, 3001, null],
    ['down', 1000, 3000, 3000, 'the shot "down" needs a box that is higher than long, and the box is 3000 long and 3000 high'],
  ])('for %s with the near edge %i, the length %i and the height %i gives: %s', (shot, x, w, h, problem) => {
    expect(withShot(shot, { x, y: 9000, w, h })).toEqual(problem === null ? [] : [`f-snap: hits[0]: ${problem}`]);
  });
});
