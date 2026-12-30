// The mass data, the state and the command `set-mass` (docs/CONTRACT.md, "The mass").
// `tests/core-mass-body.test.ts` has the scale of the boxes and the ground speeds.
import { describe, expect, it } from 'vitest';
import {
  createGame, DUMMY, hashState, makeContext, massScale, massSpeed, massStep, PLAYER, step,
  type Command, type GameEvent, type GameState,
} from '../src/core/index.ts';
import { changeMass } from '../src/core/mass.ts';
import { massBundle, testFighter, testMass } from './helpers/bundle.ts';

/** The fox starts with 0 points, `heavy` starts with 3, and the dummy has no mass data. */
const ctx = makeContext(massBundle(undefined, [
  testFighter('fox', { mass: testMass() }),
  testFighter('heavy', { mass: testMass({ start: 3 }) }),
  testFighter('dummy', { styleId: 'plain' }),
]));

const setMass = (mass: number, fighter = PLAYER): Command => ({ kind: 'set-mass', fighter, mass });
const newGame = (playerFighter = 'fox', dummyFighter = 'dummy'): GameState => createGame({ seed: 1, playerFighter, dummyFighter }, ctx);
const points = (state: GameState): number[] => state.fighters.map((f) => f.mass);
const changes = (events: readonly GameEvent[]): GameEvent['detail'][] => events.filter((e) => e.name === 'mass_changed').map((e) => e.detail);

describe('the start points', () => {
  it('are in the data of the fighter, and a fighter with no mass data has 0 points', () => {
    expect(points(newGame('heavy'))).toEqual([3, 0]);
    expect(points(newGame('fox', 'heavy'))).toEqual([0, 3]);
    expect(points(newGame('dummy'))).toEqual([0, 0]);
  });

  it.each<[string, Command]>([
    ['training-reset', { kind: 'training-reset', dummyPlace: 'center' }],
    ['select-fighter', { kind: 'select-fighter', fighter: DUMMY, fighterId: 'dummy' }],
  ])('come back after %s, with no mass_changed', (_name, command) => {
    const grown = step(newGame('heavy', 'heavy'), [setMass(6), setMass(5, DUMMY)], ctx).state;
    expect(points(grown)).toEqual([6, 5]);
    const { state, events } = step(grown, [command], ctx);
    expect(events.map((e) => e.name)).toContain('training_reset');
    expect(points(state)).toEqual(command.kind === 'select-fighter' ? [3, 0] : [3, 3]);
    expect(changes(events)).toEqual([]);
  });

  it('are those of the new fighter after select-fighter', () => {
    const { state } = step(newGame(), [setMass(6), { kind: 'select-fighter', fighter: PLAYER, fighterId: 'heavy' }], ctx);
    expect(points(state)).toEqual([3, 0]);
  });
});

describe('set-mass', () => {
  it('to 2 gives one mass_changed with the two steps', () => {
    const { state, events } = step(newGame(), [setMass(2)], ctx);
    expect(points(state)).toEqual([2, 0]);
    expect(events).toEqual([{
      time: 0, name: 'mass_changed', detail: { fighter: PLAYER, from: 0, to: 2, cause: 'command', stepFrom: 1, stepTo: 2, moveId: null },
    }]);
  });

  it('also changes the dummy, down and inside one step', () => {
    const { state, events } = step(newGame('fox', 'heavy'), [setMass(2, DUMMY), setMass(1, DUMMY)], ctx);
    expect(points(state)).toEqual([0, 1]);
    expect(changes(events)).toEqual([
      { fighter: DUMMY, from: 3, to: 2, cause: 'command', stepFrom: 2, stepTo: 2, moveId: null },
      { fighter: DUMMY, from: 2, to: 1, cause: 'command', stepFrom: 2, stepTo: 1, moveId: null },
    ]);
  });

  it('stops at 0 and at the maximum, and a change of 0 points gives no event', () => {
    const top = step(newGame('heavy'), [setMass(99)], ctx);
    expect(points(top.state)).toEqual([6, 0]);
    expect(changes(top.events)).toMatchObject([{ from: 3, to: 6 }]);
    expect(step(top.state, [setMass(7)], ctx).events).toEqual([]);
    const low = step(top.state, [setMass(-5)], ctx);
    expect(points(low.state)).toEqual([0, 0]);
    expect(changes(low.events)).toMatchObject([{ from: 6, to: 0 }]);
    expect(step(low.state, [setMass(-1)], ctx).events).toEqual([]);
  });

  it.each([
    ['a fighter with no mass data', DUMMY, 'no_mass_data'],
    ['a place with no fighter', 7, 'no_such_fighter'],
  ])('gives command_rejected for %s, and changes nothing', (_what, fighter, reason) => {
    const { state, events } = step(newGame(), [setMass(2, fighter)], ctx);
    expect(events).toEqual([{ time: 0, name: 'command_rejected', detail: { kind: 'set-mass', reason } }]);
    expect(state).toEqual(step(newGame(), [], ctx).state);
  });

  it('puts the points in the state hash', () => {
    const [grown, same] = [[setMass(1)], []].map((commands) => hashState(step(newGame(), commands, ctx).state));
    expect(grown).not.toBe(same);
  });
});

describe('the helpers of the step', () => {
  it.each([
    [0, 1, 1000, 1000], [1, 1, 1000, 1000], [2, 2, 1300, 850], [3, 2, 1300, 850], [4, 3, 1600, 700], [6, 3, 1600, 700],
  ])('at %i points: the step %i, the scale %i and the speed part %i', (mass, stepNow, scale, speed) => {
    const f = { fighterId: 'fox', mass };
    expect([massStep(f, ctx), massScale(f, ctx), massSpeed(f, ctx)]).toEqual([stepNow, scale, speed]);
  });

  it('give the step 1, the scale 1000 and the speed part 1000 with no mass data', () => {
    const f = { fighterId: 'dummy', mass: 0 };
    expect([massStep(f, ctx), massScale(f, ctx), massSpeed(f, ctx)]).toEqual([1, 1000, 1000]);
  });

  it('changeMass gives the cause and the move id to the event, and does nothing with no mass data', () => {
    const state = newGame();
    const events: GameEvent[] = [];
    for (const f of state.fighters) changeMass(state, f, f.mass + 1, 'feed', 'g-gulp', ctx, events);
    expect(points(state)).toEqual([1, 0]);
    expect(changes(events)).toEqual([{ fighter: PLAYER, from: 0, to: 1, cause: 'feed', stepFrom: 1, stepTo: 1, moveId: 'g-gulp' }]);
  });
});
