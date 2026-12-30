// The step of the mass scales the boxes of a fighter and slows its ground speeds (GDD, section 7: "The mass").
// Proposal, not confirmed by Bruno: each rule and each number.
import { describe, expect, it } from 'vitest';
import type { BodyType, Box, FighterDef, Move } from '../src/content/schema.ts';
import {
  bodyScale, BUTTON_ORDER, createGame, DUMMY, hitBox, hurtBox, makeContext, PLAYER, pushBox, step,
  type Command, type FighterState, type GameEvent, type GameState, type StepContext, type WorldBox,
} from '../src/core/index.ts';
import { massBundle, testFighter, testMass, testMove, testMoves } from './helpers/bundle.ts';

const ROOM = 120000;
const MIDDLE = 15000;
const setMass = (mass: number): Command => ({ kind: 'set-mass', fighter: PLAYER, mass });
const input = (x: -1 | 0 | 1, buttons = 0): Command => ({ kind: 'input', fighter: PLAYER, x, z: 0, buttons });
const PUNCH = 1 << BUTTON_ORDER.indexOf('lp');
const JUMP = 1 << BUTTON_ORDER.indexOf('jump');
const GUARD = 1 << BUTTON_ORDER.indexOf('guard');

/** The player has mass data and the dummy has none. `player` changes the player, and `change` can change a move. */
const contextOf = (player: Partial<FighterDef> = {}, change?: (m: Move) => Move): StepContext =>
  makeContext(massBundle(change, [testFighter('fox', { mass: testMass(), ...player }), testFighter('dummy', { styleId: 'plain' })]));
const ctx = contextOf();

/** A room with the player at `x` and these points, and the dummy at `dummyX`. */
function roomOf(mass: number, x: number, dummyX: number, context = ctx): GameState {
  const state = createGame({ seed: 1 }, context);
  state.fighters[PLAYER]!.pos = { x, y: 0, z: MIDDLE };
  state.fighters[DUMMY]!.pos = { x: dummyX, y: 0, z: MIDDLE };
  return mass === 0 ? state : step(state, [setMass(mass)], context).state;
}

/** Plays these ticks. `held` gives the input of each tick. */
function play(start: GameState, ticks: number, held: (tick: number) => Command, context = ctx): { states: GameState[]; events: GameEvent[] } {
  const states = [start];
  const events: GameEvent[] = [];
  for (let tick = 0; tick < ticks; tick++) {
    const result = step(states.at(-1)!, [held(tick)], context);
    states.push(result.state);
    events.push(...result.events);
  }
  return { states, events };
}

const playerOf = (state: GameState): FighterState => state.fighters[PLAYER]!;
const count = (events: readonly GameEvent[], name: GameEvent['name']): number => events.filter((e) => e.name === name).length;
const size = (b: WorldBox): number[] => [b.x1 - b.x0, b.y1 - b.y0, b.z1 - b.z0];

describe('the boxes at a step', () => {
  const strike: Box = { x: 2000, y: 9000, w: 7000, h: 3000, reach: 1 };

  it('with the scale 1300 are 1.3 times as wide and as high, and the z band stays', () => {
    const f = playerOf(roomOf(2, 60000, 90000));
    // The stand box is 5000 x 17000, the crouch box is 5000 x 10500, and the air box is 5000 x 12000.
    expect(size(hurtBox(f, ctx))).toEqual([6500, 22100, 5000]);
    expect(size(hurtBox({ ...f, status: 'crouch' }, ctx))).toEqual([6500, 13650, 5000]);
    expect(size(hurtBox({ ...f, status: 'air', grounded: false }, ctx))).toEqual([6500, 15600, 5000]);
    // The push box is 4500 wide. Its half is 2925.
    expect(size(pushBox(f, ctx))).toEqual([5850, 1, 5000]);
    // The near edge and the low edge scale too. The band of the reach 1 is 12500 to each side.
    expect(hitBox(strike, {}, f.pos, 1, bodyScale(f, ctx), ctx)).toEqual({
      x0: 62600, x1: 71700, y0: 11700, y1: 15600, z0: MIDDLE - 12500, z1: MIDDLE + 12500,
    });
  });

  it.each<[BodyType, number, number]>([
    ['cub', 0, 750], ['cub', 2, 975], ['cub', 4, 1200], ['normal', 4, 1600], ['large', 2, 1625], ['large', 4, 2000],
  ])('of a %s body with %i points have the scale %i: the body type times the step', (bodyType, mass, scale) => {
    const context = contextOf({ bodyType });
    expect(bodyScale(playerOf(roomOf(mass, 60000, 90000, context)), context)).toBe(scale);
  });

  it('change on the tick of the command, and the fighter stays at its place', () => {
    const before = roomOf(0, 60000, 90000);
    const grown = step(before, [setMass(4)], ctx).state;
    expect(size(hurtBox(playerOf(grown), ctx))).toEqual([8000, 27200, 5000]);
    expect(playerOf(grown).pos).toEqual(playerOf(before).pos);
    expect(size(hurtBox(playerOf(step(grown, [setMass(1)], ctx).state), ctx))).toEqual([5000, 17000, 5000]);
  });
});

describe('a move at a step', () => {
  const punch = (tick: number): Command => input(0, tick === 0 ? PUNCH : 0);

  it('hits from a place where it misses by 0.1 m at step 1', () => {
    // The strike goes to 9000 and the half body of the dummy is 2500, so 1000 is left at step 1.
    const hits = (mass: number, distance: number): number => count(play(roomOf(mass, 60000, 60000 + distance), 40, punch).events, 'hit');
    expect([hits(0, 11499), hits(0, 12500), hits(2, 12500)]).toEqual([1, 0, 1]);
    // At step 2, the strike goes to 11700.
    expect([hits(2, 14199), hits(2, 14200)]).toEqual([1, 0]);
  });

  it('has a larger beam, but a shot of the same size from the same place', () => {
    const base = new Map(testMoves().map((m) => [m.id, m]));
    /** The light punch button gives this move in place of the jab. */
    const instead = (id: string, change: Partial<Move>): StepContext => contextOf({}, (m) =>
      m.id === 't-jab' ? testMove({ ...base.get(id), id: 't-jab', group: 'normal', input: m.input, freezeTicks: 0, meterCost: 0, ...change }) : m);
    const hits = (context: StepContext, mass: number, distance: number): number =>
      count(play(roomOf(mass, 20000, 20000 + distance, context), 40, punch, context).events, 'hit');

    const beam = base.get('t-beam')!.beam!;
    const beamRoom = instead('t-beam', { active: 1, beam: { ...beam, box: { ...beam.box, w: 10000 } } });
    // The beam goes to 15000 at step 1 and to 19500 at step 2.
    expect([hits(beamRoom, 0, 17500), hits(beamRoom, 2, 17500), hits(beamRoom, 2, 21999), hits(beamRoom, 2, 22000)]).toEqual([0, 1, 1, 0]);

    // The shot starts at 6000, moves 600 on its one tick, and its box goes 1500 farther.
    const shotRoom = instead('t-shot', { projectile: { ...base.get('t-shot')!.projectile!, lifeTicks: 1 } });
    for (const mass of [0, 2, 4]) expect([hits(shotRoom, mass, 10599), hits(shotRoom, mass, 10600)], `${mass} points`).toEqual([1, 0]);
  });
});

describe('the ground speeds at a step', () => {
  /** The way of the player along the stage in 60 ticks. */
  const way = (mass: number, buttons = 0, context = ctx): number => {
    const { states } = play(roomOf(mass, 40000, 110000, context), 60, () => input(1, buttons), context);
    return playerOf(states.at(-1)!).pos.x - 40000;
  };

  it('with the speed part 850, the walk goes 15 percent less far in 60 ticks', () => {
    expect([way(0), way(2), way(4)]).toEqual([24000, 20400, 16800]);
    // The walk with the guard button has 600 permille of the walk.
    expect([way(0, GUARD), way(2, GUARD)]).toEqual([14400, 12240]);
  });

  /** Two taps, then the stick stays. The guard button makes a back dash. */
  const taps = (x: -1 | 1, buttons: number) => (tick: number): Command => input(tick === 0 || tick >= 2 ? x : 0, buttons);

  it.each([
    ['dash', taps(1, 0), {}, [917, 779, 641]],
    ['back dash', taps(-1, GUARD), {}, [-800, -680, -560]],
    ['run', taps(1, 0), { movement: { run: { jumpSpeedX: 600 } } }, [917, 779, 641]],
  ] as const)('the %s has the speed part too', (_name, held, player, speeds) => {
    const context = contextOf(player);
    const speed = (mass: number): number => {
      const { states, events } = play(roomOf(mass, 60000, 110000, context), 5, held, context);
      expect(count(events, 'dash_started')).toBe(1);
      return playerOf(states.at(-1)!).vel.x;
    };
    expect([0, 2, 4].map(speed)).toEqual(speeds);
  });

  it('changes in a run on the tick of the command', () => {
    const context = contextOf({ movement: { run: { jumpSpeedX: 600 } } });
    const running = play(roomOf(0, 40000, 110000, context), 5, taps(1, 0), context).states.at(-1)!;
    expect(playerOf(running).vel.x).toBe(917);
    expect(playerOf(step(running, [setMass(2), input(1)], context).state).vel.x).toBe(779);
  });

  it('multiplies the speed part of a buff', () => {
    const buff = { on: 'active', ticks: 60, damagePermille: 1000, speedPermille: 1100 } as const;
    const context = contextOf({}, (m) => (m.id === 't-jab' ? { ...m, buff } : m));
    const speed = (mass: number): number => {
      const { states, events } = play(roomOf(mass, 40000, 110000, context), 30, (tick) => input(1, tick === 0 ? PUNCH : 0), context);
      expect(count(events, 'buff_started')).toBe(1);
      return playerOf(states.at(-1)!).vel.x;
    };
    // 1100 times 850 is 935 permille of 400.
    expect([speed(0), speed(2)]).toEqual([440, 374]);
  });

  it('does not change a jump', () => {
    const arc = (mass: number): FighterState['pos'][] => {
      const { states, events } = play(roomOf(mass, 40000, 110000), 60, (tick) => input(1, tick === 0 ? JUMP : 0));
      expect(count(events, 'landed')).toBe(1);
      const air = states.map(playerOf).filter((f) => !f.grounded);
      return air.map((f) => f.pos);
    };
    const small = arc(0);
    expect(Math.max(...small.map((p) => p.y))).toBeGreaterThan(10000);
    for (const mass of [2, 4]) expect(arc(mass)).toEqual(small);
  });
});

describe('a body that grows', () => {
  it.each([['left', 2250, 0, 3600], ['right', ROOM - 2250, ROOM - 7200, ROOM - 3600]])(
    'at the %s wall is inside the room one tick later', (_side, x, x0, centre) => {
      const start = roomOf(0, x, 60000);
      expect(playerOf(step(start, [], ctx).state).pos.x).toBe(x);
      const grown = playerOf(step(start, [setMass(4)], ctx).state);
      expect(grown.pos.x).toBe(centre);
      expect(pushBox(grown, ctx)).toMatchObject({ x0, x1: x0 + 7200 });
    });

  it('next to another body pushes it away on that tick', () => {
    // The two push boxes touch at 4500.
    const start = roomOf(0, 60000, 64500);
    expect(step(start, [], ctx).state.fighters.map((f) => f.pos.x)).toEqual([60000, 64500]);
    const { state } = step(start, [setMass(4)], ctx);
    expect(pushBox(playerOf(state), ctx).x1).toBe(pushBox(state.fighters[DUMMY]!, ctx).x0);
  });
});

describe('a fighter with no mass data', () => {
  const plain = contextOf({ mass: undefined });

  it('has the boxes and the speeds of before, and those of a fighter at step 1', () => {
    const f = playerOf(roomOf(0, 60000, 90000, plain));
    expect(bodyScale(f, plain)).toBe(1000);
    expect([size(hurtBox(f, plain)), size(pushBox(f, plain))]).toEqual([[5000, 17000, 5000], [4500, 1, 5000]]);
    const script = (tick: number): Command => input(tick < 60 ? 1 : 0, tick === 70 ? PUNCH : tick === 20 ? JUMP : 0);
    const [none, first] = [plain, ctx].map((context) => play(roomOf(0, 40000, 75000, context), 120, script, context));
    expect(none).toEqual(first);
    expect(count(none!.events, 'hit')).toBe(1);
  });
});
