// The state copy of `step` (`snapshot` in src/core/game.ts): it is equal to the state, and it shares nothing with it.
import { describe, expect, it } from 'vitest';
import { createGame, DUMMY, PLAYER, snapshot, type GameState } from '../src/core/index.ts';
import { runScenario, SCENARIOS, type Driver, type Scenario } from '../src/drivers/index.ts';
import { loadContext } from '../tools/content.ts';

const ctx = loadContext();

/**
 * The first fault of a copy against its source, or '' for a good copy.
 * A good copy has the same fields and the same values, and each object and each array in it is a new one.
 */
function copyFault(source: unknown, copy: unknown, path = '$'): string {
  if (source === null || typeof source !== 'object') {
    return Object.is(source, copy) ? '' : `${path}: the copy has ${String(copy)}, the state has ${String(source)}`;
  }
  if (copy === null || typeof copy !== 'object') return `${path}: the copy has ${String(copy)}, the state has an object`;
  if (source === copy) return `${path}: the copy shares this object with the state`;
  if (Array.isArray(source) || Array.isArray(copy)) {
    if (!Array.isArray(source) || !Array.isArray(copy)) return `${path}: only one of the two is an array`;
    if (source.length !== copy.length) return `${path}: the copy has ${copy.length} items, the state has ${source.length}`;
    for (let i = 0; i < source.length; i++) {
      const fault = copyFault(source[i], copy[i], `${path}[${i}]`);
      if (fault) return fault;
    }
    return '';
  }
  const a = source as Record<string, unknown>;
  const b = copy as Record<string, unknown>;
  const keys = Object.keys(a);
  for (const key of keys) {
    if (!Object.hasOwn(b, key)) return `${path}.${key}: the copy does not have this field`;
    const fault = copyFault(a[key], b[key], `${path}.${key}`);
    if (fault) return fault;
  }
  const extra = Object.keys(b).find((key) => !Object.hasOwn(a, key));
  return extra === undefined ? '' : `${path}.${extra}: only the copy has this field`;
}

/** The same check as `copyFault` without the text of the fault. A run with many ticks uses it, because it is fast. */
function isDeepCopy(source: unknown, copy: unknown): boolean {
  if (source === null || typeof source !== 'object') return Object.is(source, copy);
  if (copy === null || typeof copy !== 'object' || source === copy) return false;
  if (Array.isArray(source) || Array.isArray(copy)) {
    if (!Array.isArray(source) || !Array.isArray(copy) || source.length !== copy.length) return false;
    for (let i = 0; i < source.length; i++) if (!isDeepCopy(source[i], copy[i])) return false;
    return true;
  }
  const a = source as Record<string, unknown>;
  const b = copy as Record<string, unknown>;
  let fields = 0;
  for (const key in a) {
    fields += 1;
    if (!Object.hasOwn(b, key) || !isDeepCopy(a[key], b[key])) return false;
  }
  return Object.keys(b).length === fields;
}

/** The paths of each empty array and each null in a value. */
function emptyParts(value: unknown, path = '$'): string[] {
  if (value === null) return [path];
  if (typeof value !== 'object') return [];
  if (Array.isArray(value)) return value.length === 0 ? [path] : value.flatMap((v, i) => emptyParts(v, `${path}[${i}]`));
  return Object.entries(value).flatMap(([key, v]) => emptyParts(v, `${path}.${key}`));
}

/** A state in which each array has an item and each part that can be null has a value. */
function fullState(): GameState {
  const state = createGame({ seed: 7 }, ctx);
  for (const f of state.fighters) {
    f.move = {
      moveId: 'lp', frame: 3, result: 'hit', hitLog: [{ hit: 0, target: DUMMY }], landedAtFrame: 0, armorLeft: 0,
      buttons: ['lp'], openGroups: ['special', 'hyper'],
    };
    f.buff = { move: 0, ticksLeft: 30, style: -1 };
    f.chainUsed = ['lp', 'mp'];
    f.planeTo = 2;
    f.shoveTicks = 5;
    f.combo.shoves = 1;
    f.input.stopTicks = 4;
    f.input.history = [{ x: 1, z: 0, buttons: 1, tick: 5, fwd: 1, stopTicks: 2 }, { x: 0, z: -1, buttons: 0, tick: 9, fwd: 0, stopTicks: 3 }];
    f.input.presses = [{ button: 'lp', tick: 5, used: true, stopTicks: 2 }];
  }
  state.projectiles = [{ id: 1, owner: PLAYER, moveId: 'fireball', pos: { x: 100, y: 200, z: 300 }, facing: 1, ticksLeft: 40 }];
  state.beams = [{ id: 2, owner: PLAYER, moveId: 'beam', ticksLeft: 30, nextHitIn: 4 }];
  return state;
}

/** The same scenario with a driver that checks the copy of the state of each tick. */
function watched(scenario: Scenario, seen: { ticks: number; fault: string }): Scenario {
  const wrap = (inner: Driver): Driver => ({
    name: inner.name,
    structural: inner.structural,
    commands(state, stepCtx, assists) {
      seen.ticks += 1;
      if (!seen.fault) {
        const copy = snapshot(state);
        if (!isDeepCopy(state, copy)) seen.fault = `tick ${state.tick}: ${copyFault(state, copy) || 'the fast check and the check with text do not agree'}`;
      }
      return inner.commands(state, stepCtx, assists);
    },
  });
  const make = scenario.makeDriver;
  return { ...scenario, driver: wrap(scenario.driver), ...(make ? { makeDriver: (seed: number) => wrap(make(seed)) } : {}) };
}

describe('the check of a copy', () => {
  const source = { a: 1, list: [{ b: 2 }], inner: { c: 'x', d: null } };

  it('accepts a deep copy', () => {
    expect(copyFault(source, structuredClone(source))).toBe('');
    expect(isDeepCopy(source, structuredClone(source))).toBe(true);
  });

  it('finds a shared object, a shared array, a changed value, a missing field and an extra field', () => {
    const deep = (): typeof source => structuredClone(source);
    const bad: [unknown, RegExp][] = [
      [source, /^\$: the copy shares/],
      [{ ...source }, /^\$\.list: the copy shares/],
      [{ ...deep(), inner: source.inner }, /^\$\.inner: the copy shares/],
      [{ ...deep(), list: [source.list[0]] }, /^\$\.list\[0\]: the copy shares/],
      [{ ...deep(), a: 2 }, /^\$\.a: the copy has 2, the state has 1/],
      [{ ...deep(), inner: { c: 'x', d: 0 } }, /^\$\.inner\.d: the copy has 0, the state has null/],
      [{ a: 1, list: [{ b: 2 }] }, /^\$\.inner: the copy does not have this field/],
      [{ ...deep(), e: 0 }, /^\$\.e: only the copy has this field/],
      [{ ...deep(), list: [] }, /^\$\.list: the copy has 0 items/],
      [{ ...deep(), list: { 0: { b: 2 } } }, /only one of the two is an array/],
      [{ ...deep(), inner: null }, /^\$\.inner: the copy has null, the state has an object/],
    ];
    for (const [copy, fault] of bad) {
      expect(copyFault(source, copy)).toMatch(fault);
      expect(isDeepCopy(source, copy)).toBe(false);
    }
  });
});

describe('snapshot', () => {
  it('copies a state in which each part has a value', () => {
    const state = fullState();
    // A new array or a new part that can be null needs a value in `fullState`.
    expect(emptyParts(state)).toEqual([]);
    const copy = snapshot(state);
    expect(copyFault(state, copy)).toBe('');
    expect(copy).toEqual(structuredClone(state));
  });

  it('copies a new game, with its empty arrays and its fighters without a move', () => {
    const state = createGame({ seed: 1 }, ctx);
    const copy = snapshot(state);
    expect(copyFault(state, copy)).toBe('');
    expect(copy).toEqual(structuredClone(state));
  });

  it('gives a copy that a change of the state does not reach', () => {
    const state = fullState();
    const copy = snapshot(state);
    const before = structuredClone(copy);
    const player = state.fighters[PLAYER];
    const shot = state.projectiles[0];
    if (!player?.move || !shot) throw new Error('the full state has no player with a move, or no projectile');
    player.pos.x += 1;
    player.move.hitLog.push({ hit: 1, target: DUMMY });
    player.chainUsed.push('hp');
    player.input.history[0] = { x: -1, z: 1, buttons: 7, tick: 1, fwd: -1, stopTicks: 1 };
    player.input.presses.length = 0;
    shot.pos.y = 0;
    state.beams.length = 0;
    state.rng.s += 1;
    state.training.dummyMode = 'jump';
    expect(copy).toEqual(before);
  });

  // Each scenario of the game is here, so a new part of the state that a scenario uses is in this check too.
  for (const scenario of SCENARIOS) {
    it(`copies the state of each tick of the scenario ${scenario.name}`, () => {
      const seen = { ticks: 0, fault: '' };
      runScenario(watched(scenario, seen), 1, { ctx });
      expect(seen.fault).toBe('');
      expect(seen.ticks).toBe(scenario.ticks);
    });
  }
});
