// The input mode of a fighter and the start meter of the player (docs/CONTRACT.md, "The input mode and the start meter").
import { describe, expect, it } from 'vitest';
import {
  createGame, DUMMY, hashState, PLAYER, step,
  type Command, type GameConfig, type GameEvent, type GameState, type InputMode,
} from '../src/core/index.ts';
import { testContext } from './helpers/bundle.ts';

const ctx = testContext();
const { bars, barPoints } = ctx.content.rules.meter;
const FULL_METER = bars * barPoints;

function newGame(config: Partial<GameConfig> = {}): GameState {
  return createGame({ seed: 1, ...config }, ctx);
}

function modes(state: GameState): InputMode[] {
  return state.fighters.map((f) => f.inputMode);
}

function meters(state: GameState): number[] {
  return state.fighters.map((f) => f.meter);
}

function details(events: readonly GameEvent[], name: GameEvent['name']): GameEvent['detail'][] {
  return events.filter((e) => e.name === name).map((e) => e.detail);
}

const setMode = (fighter: number, mode: InputMode): Command => ({ kind: 'set-input-mode', fighter, mode });

describe('a new game', () => {
  it('has the state version 17', () => {
    expect(newGame().version).toBe(17);
  });

  it('gives manual and an empty meter to the two fighters with no new value', () => {
    expect(modes(newGame())).toEqual(['manual', 'manual']);
    expect(meters(newGame())).toEqual([0, 0]);
  });

  it('gives playerInputMode only to the player', () => {
    expect(modes(newGame({ playerInputMode: 'easy' }))).toEqual(['easy', 'manual']);
    expect(modes(newGame({ playerInputMode: 'easy', dummyControl: 'player' }))).toEqual(['easy', 'manual']);
    expect(modes(newGame({ playerInputMode: 'manual' }))).toEqual(['manual', 'manual']);
  });

  it.each([
    [2500, 2500], [0, 0], [FULL_METER, FULL_METER], [FULL_METER + 1, FULL_METER], [-1, 0],
  ])('playerMeter %i gives the player a meter of %i', (playerMeter, meter) => {
    expect(meters(newGame({ playerMeter }))).toEqual([meter, 0]);
  });
});

describe('set-input-mode', () => {
  it('changes the mode and emits training_setting_changed', () => {
    const easy = step(newGame(), [setMode(PLAYER, 'easy')], ctx);
    expect(modes(easy.state)).toEqual(['easy', 'manual']);
    expect(easy.events).toEqual([
      { time: 0, name: 'training_setting_changed', detail: { setting: 'input-mode', fighter: PLAYER, value: 'easy' } },
    ]);
    const manual = step(easy.state, [setMode(PLAYER, 'manual')], ctx);
    expect(modes(manual.state)).toEqual(['manual', 'manual']);
    expect(details(manual.events, 'training_setting_changed')).toEqual([{ setting: 'input-mode', fighter: PLAYER, value: 'manual' }]);
  });

  it('changes the second fighter when a player controls it', () => {
    const { state, events } = step(newGame({ dummyControl: 'player' }), [setMode(DUMMY, 'easy')], ctx);
    expect(modes(state)).toEqual(['manual', 'easy']);
    expect(details(events, 'training_setting_changed')).toEqual([{ setting: 'input-mode', fighter: DUMMY, value: 'easy' }]);
  });

  it.each([
    ['a fighter that is not there', 7, 'no_such_fighter'],
    ['a dummy, because a dummy always has manual', DUMMY, 'not_a_player'],
  ])('changes nothing for %s', (_what, fighter, reason) => {
    const { state, events } = step(newGame(), [setMode(fighter, 'easy')], ctx);
    expect(events).toEqual([{ time: 0, name: 'command_rejected', detail: { kind: 'set-input-mode', reason } }]);
    expect(state).toEqual(step(newGame(), [], ctx).state);
  });

  it('puts the mode in the state hash', () => {
    expect(hashState(newGame({ playerInputMode: 'easy' }))).not.toBe(hashState(newGame()));
  });
});

describe('the mode stays', () => {
  const other = ctx.content.fighters.find((f) => f.id !== newGame().fighters[PLAYER]!.fighterId)!;

  it.each<[string, Command, string]>([
    ['training-reset', { kind: 'training-reset', dummyPlace: 'wall' }, 'training_reset'],
    ['select-fighter', { kind: 'select-fighter', fighter: PLAYER, fighterId: other.id }, 'fighter_changed'],
  ])('after %s', (_name, command, event) => {
    const start = newGame({ playerInputMode: 'easy', dummyControl: 'player' });
    const { state, events } = step(start, [command], ctx);
    expect(events.map((e) => e.name)).toContain(event);
    expect(modes(state)).toEqual(['easy', 'manual']);
    // The mode of the second fighter stays too, and it is not the start value.
    const both = step(step(start, [setMode(DUMMY, 'easy')], ctx).state, [command], ctx);
    expect(modes(both.state)).toEqual(['easy', 'easy']);
  });
});
