import { describe, expect, it } from 'vitest';
import type { Box } from '../src/content/schema.ts';
import { testBundle, testContext } from './helpers/bundle.ts';
import { noteState, refuseFloats, withHashes } from './helpers/state-check.ts';
import {
  chance, createGame, createRng, DUMMY, hashState, hurtBox, mulPermille, nextInt, nextU32, overlap, placeBox, PLAYER, snapshot,
  stableStringify, step, TICK_HZ,
} from '../src/core/index.ts';

describe('rng', () => {
  it('gives the same sequence for the same seed', () => {
    const a = createRng(123);
    const b = createRng(123);
    const seqA = Array.from({ length: 5 }, () => nextU32(a));
    const seqB = Array.from({ length: 5 }, () => nextU32(b));
    expect(seqA).toEqual(seqB);
    expect(new Set(seqA).size).toBe(5);
  });

  it('keeps nextInt inside the range, both ends included', () => {
    const r = createRng(5);
    const seen = new Set<number>();
    for (let i = 0; i < 2000; i++) {
      const v = nextInt(r, 3, 6);
      expect(v).toBeGreaterThanOrEqual(3);
      expect(v).toBeLessThanOrEqual(6);
      seen.add(v);
    }
    expect([...seen].sort()).toEqual([3, 4, 5, 6]);
  });

  it('gives chance(500) about half the time', () => {
    const r = createRng(77);
    let hits = 0;
    for (let i = 0; i < 10000; i++) if (chance(r, 500)) hits++;
    expect(hits).toBeGreaterThan(4800);
    expect(hits).toBeLessThan(5200);
  });

  it('refuses a seed that is not an integer', () => {
    expect(() => createRng(1.5)).toThrow();
  });
});

describe('hash', () => {
  it('does not depend on key order', () => {
    expect(stableStringify({ b: 1, a: [2, { d: 3, c: 4 }] })).toBe(stableStringify({ a: [2, { c: 4, d: 3 }], b: 1 }));
  });

  it('refuses floats in state', () => {
    expect(() => hashState({ amount: 1.5 })).toThrow(/non-integer/);
  });

  // The test rooms use `refuseFloats` on each tick in place of a hash.
  it('has a fast check that refuses the same values, at each depth of the state', () => {
    const state = createGame({ seed: 1 }, testContext());
    expect(() => refuseFloats(state)).not.toThrow();
    const values: unknown[] = [0, -1, 2 ** 31, 'a', '', true, null, [], {}, 1.5, NaN, Infinity, undefined, () => 1, 1n, Symbol('a')];
    const refused = (check: (value: unknown) => unknown, value: unknown): string => {
      try {
        check(value);
        return '';
      } catch (e) {
        return (e as Error).message;
      }
    };
    for (const value of values) {
      for (const part of [value, { a: 1, b: value }, [1, value], { ...state, fighters: [state.fighters[0], { ...state.fighters[1], pos: { x: 0, y: value } }] }]) {
        expect(refused(refuseFloats, part)).toBe(refused(hashState, part));
      }
    }
    expect(values.filter((value) => refused(refuseFloats, [value]) !== '')).toHaveLength(7);
  });

  it('keeps the hash of each tick for a determinism test only', () => {
    const run = (): { hashes: string[] } => {
      const hashes: string[] = [];
      noteState({ a: 1 }, hashes);
      return { hashes };
    };
    expect(run().hashes).toEqual([]);
    expect(withHashes(run).hashes).toEqual([hashState({ a: 1 })]);
    expect(run().hashes).toEqual([]);
    expect(() => withHashes(() => ({ hashes: [] }))).toThrow(/no hashes/);
    // An error in a run ends the mode too.
    expect(run().hashes).toEqual([]);
    expect(() => noteState({ a: 0.5 }, [])).toThrow(/non-integer/);
  });
});

describe('step', () => {
  it('advances one tick and does not change the old state', () => {
    const ctx = testContext();
    const s0 = createGame({ seed: 1 }, ctx);
    const before = snapshot(s0);
    const { state: s1, events } = step(s0, [{ kind: 'noop' }], ctx);
    expect(s1.tick).toBe(1);
    expect(s0).toEqual(before);
    expect(events).toEqual([]);
  });

  it('uses the tick rate of the rules', () => {
    expect(testBundle().rules.tickHz).toBe(TICK_HZ);
  });

  it('rejects an input for the dummy and for a fighter that does not exist', () => {
    const ctx = testContext();
    const s0 = createGame({ seed: 1 }, ctx);
    const a = step(s0, [{ kind: 'input', fighter: DUMMY, x: 1, z: 0, buttons: 0 }], ctx);
    expect(a.events.map((e) => e.detail.reason)).toEqual(['not_a_player']);
    const b = step(s0, [{ kind: 'input', fighter: 7, x: 1, z: 0, buttons: 0 }], ctx);
    expect(b.events.map((e) => e.detail.reason)).toEqual(['no_such_fighter']);
  });
});

describe('createGame', () => {
  it('puts the player and the dummy at the start points, face to face', () => {
    const ctx = testContext();
    const s = createGame({ seed: 1 }, ctx);
    const [player, dummy] = [s.fighters[PLAYER]!, s.fighters[DUMMY]!];
    expect(dummy.pos.x - player.pos.x).toBe(ctx.content.rules.training.startGapTmm);
    expect(player.pos.z).toBe(dummy.pos.z);
    expect([player.facing, dummy.facing]).toEqual([1, -1]);
    expect(player.control).toBe('player');
    expect(dummy.control).toBe('dummy');
    expect(() => hashState(s)).not.toThrow();
  });

  it('gives the dummy the control of the config, so it takes or refuses an input', () => {
    const ctx = testContext();
    const input = { kind: 'input', fighter: DUMMY, x: 1, z: 0, buttons: 0 } as const;
    const player = createGame({ seed: 1, dummyControl: 'player' }, ctx);
    expect(player.fighters.map((f) => f.control)).toEqual(['player', 'player']);
    const taken = step(player, [input], ctx);
    // The stick turns a fighter that takes inputs.
    expect(taken.events.map((e) => [e.name, e.detail])).toEqual([['facing_changed', { fighter: DUMMY, facing: 1 }]]);
    expect(taken.state.fighters[DUMMY]!.input.held).toEqual({ x: 1, z: 0, buttons: 0 });

    const dummy = createGame({ seed: 1 }, ctx);
    expect(dummy.fighters.map((f) => f.control)).toEqual(['player', 'dummy']);
    const refused = step(dummy, [input], ctx);
    expect(refused.events.map((e) => [e.name, e.detail.reason])).toEqual([['command_rejected', 'not_a_player']]);
    expect(refused.state.fighters[DUMMY]!.input.held).toEqual({ x: 0, z: 0, buttons: 0 });
    // The option changes the control and nothing more.
    expect(player).toEqual({ ...dummy, fighters: [dummy.fighters[PLAYER], { ...dummy.fighters[DUMMY], control: 'player' }] });
  });

  it('refuses a fighter id that the content does not have', () => {
    expect(() => createGame({ seed: 1, playerFighter: 'nobody' }, testContext())).toThrow(/unknown fighter/);
  });
});

describe('context', () => {
  it('orders the moves of a style by the input priority', () => {
    const groups = testContext().movesByStyle.get('brawler')!.map((m) => m.group);
    const order = ['hyper', 'special', 'throw', 'command', 'normal'];
    expect(groups).toEqual([...groups].sort((a, b) => order.indexOf(a) - order.indexOf(b)));
    expect(groups[0]).toBe('hyper');
  });
});

describe('geometry', () => {
  it('rounds toward zero', () => {
    expect(mulPermille(999, 600)).toBe(599);
    expect(mulPermille(-999, 600)).toBe(-599);
  });

  it('mirrors a box with the facing', () => {
    const box: Box = { x: 2000, y: 9000, w: 7000, h: 3000, reach: 0 };
    const at = { x: 50000, y: 0, z: 15000 };
    const ctx = testContext();
    expect(placeBox(box, at, 1, 1000, ctx)).toEqual({ x0: 52000, x1: 59000, y0: 9000, y1: 12000, z0: 12500, z1: 17500 });
    expect(placeBox(box, at, -1, 1000, ctx)).toEqual({ x0: 41000, x1: 48000, y0: 9000, y1: 12000, z0: 12500, z1: 17500 });
  });

  it('scales a box with the body type, but not its z band', () => {
    const box: Box = { x: 2000, y: 8000, w: 8000, h: 4000, reach: 0 };
    expect(placeBox(box, { x: 0, y: 0, z: 0 }, 1, 750, testContext())).toEqual({ x0: 1500, x1: 7500, y0: 6000, y1: 9000, z0: -2500, z1: 2500 });
  });

  it('finds an overlap only when x, y and the depth all overlap', () => {
    const ctx = testContext();
    const s = createGame({ seed: 1 }, ctx);
    const dummy = s.fighters[DUMMY]!;
    const body = hurtBox(dummy, ctx);
    const near = placeBox({ x: -1000, y: 9000, w: 2000, h: 3000, reach: 0 }, dummy.pos, 1, 1000, ctx);
    expect(overlap(near, body)).toBe(true);
    expect(overlap(placeBox({ x: -1000, y: 20000, w: 2000, h: 3000, reach: 0 }, dummy.pos, 1, 1000, ctx), body)).toBe(false);
    const deep = { ...dummy.pos, z: dummy.pos.z + 6000 };
    expect(overlap(placeBox({ x: -1000, y: 9000, w: 2000, h: 3000, reach: 0 }, deep, 1, 1000, ctx), body)).toBe(false);
  });
});
