import { describe, expect, it } from 'vitest';
import { checkContent } from '../src/content/check.ts';
import type { ContentBundle } from '../src/content/schema.ts';
import { TICK_HZ } from '../src/core/index.ts';
import { loadAndCheckContent } from '../tools/content.ts';
import { testBundle, testFighter, testHit, testMove, testMoves, testRules } from './helpers/bundle.ts';

function problemsOf(overrides: Partial<ContentBundle>): string[] {
  return checkContent({ ...testBundle(overrides) }).problems.map((p) => `${p.file}: ${p.message}`);
}

/** The test moves, with one of them changed. */
function withMove(id: string, change: Parameters<typeof testMove>[0]): ContentBundle['moves'] {
  return testMoves().map((m) => (m.id === id ? { ...m, ...change } : m));
}

describe('content check', () => {
  it('passes the real content', () => {
    const { bundle, problems } = loadAndCheckContent();
    expect(problems).toEqual([]);
    expect(bundle?.rules.tickHz).toBe(TICK_HZ);
  });

  it('passes the test bundle', () => {
    expect(problemsOf({})).toEqual([]);
  });

  it('reports a schema problem with the file name', () => {
    const { bundle, problems } = checkContent({ ...testBundle(), rules: { ...testRules(), tickHz: 30 } });
    expect(bundle).toBeNull();
    expect(problems[0]?.file).toBe('rules.json');
  });

  it('refuses an unknown key and a float', () => {
    expect(checkContent({ ...testBundle(), rules: { ...testRules(), extra: 1 } }).problems.length).toBeGreaterThan(0);
    expect(problemsOf({ moves: withMove('t-jab', { startup: 4.5 }) }).length).toBeGreaterThan(0);
  });

  it('refuses a duplicate id', () => {
    expect(problemsOf({ moves: [...testMoves(), testMove()] }).join(' ')).toMatch(/duplicate id "t-jab"/);
  });

  it('refuses a hit window outside the active frames', () => {
    expect(problemsOf({ moves: withMove('t-jab', { hits: [testHit({ fromFrame: 4, toFrame: 7 })] }) }).join(' ')).toMatch(/outside the active frames 5-7/);
  });

  it('refuses type data that does not fit the type', () => {
    expect(problemsOf({ moves: withMove('t-shot', { projectile: null }) }).join(' ')).toMatch(/"projectile" data/);
    expect(problemsOf({ moves: withMove('t-jab', { hits: [] }) }).join(' ')).toMatch(/needs at least one hit window/);
  });

  it('refuses a hyper with no cost, and a cost on a move that is not a hyper', () => {
    expect(problemsOf({ moves: withMove('t-beam', { meterCost: 0 }) }).join(' ')).toMatch(/a hyper costs meter/);
    expect(problemsOf({ moves: withMove('t-jab', { meterCost: 500 }) }).join(' ')).toMatch(/only a hyper/);
  });

  it('refuses two moves of a style with the same input', () => {
    const moves = [...testMoves(), testMove({ id: 't-jab-2' })];
    expect(problemsOf({ moves }).join(' ')).toMatch(/have the same input/);
  });

  it('refuses a style with an unknown move, and a fighter with an unknown style', () => {
    expect(problemsOf({ styles: [{ id: 'brawler', name: 'Brawler', moves: ['nothing'] }] }).join(' ')).toMatch(/unknown move "nothing"/);
    expect(problemsOf({ fighters: [testFighter('fox', { styleId: 'none' }), testFighter('dummy')] }).join(' ')).toMatch(/unknown style "none"/);
  });

  it('needs the fox and the dummy', () => {
    expect(problemsOf({ fighters: [testFighter('fox')] }).join(' ')).toMatch(/the fighter "dummy" is missing/);
  });

  it('refuses a window for the second button that is below 0, or not less than the startup of each normal', () => {
    const withWindow = (multiPressTicks: number): Partial<ContentBundle> =>
      ({ rules: { ...testRules(), input: { ...testRules().input, multiPressTicks } } });
    expect(problemsOf(withWindow(-1)).join(' ')).toMatch(/multiPressTicks/);
    expect(problemsOf(withWindow(0))).toEqual([]);
    expect(problemsOf(withWindow(3))).toEqual([]);
    // The startup of the jab is 4.
    expect(problemsOf(withWindow(4)).join(' ')).toMatch(/rules.json: input.multiPressTicks must be less than the startup of each normal: "t-jab" has 4/);
    expect(problemsOf(withWindow(5)).join(' ')).toMatch(/"t-jab" has 4/);
  });

  it('refuses a follow jump that is not higher than a normal jump, and takes one that is off', () => {
    const withFollow = (change: Partial<ContentBundle['rules']['movement']['followJump']>): Partial<ContentBundle> => {
      const rules = testRules();
      Object.assign(rules.movement.followJump, change);
      return { rules };
    };
    expect(problemsOf(withFollow({ minSpeedY: 1188 })).join(' ')).toMatch(/rules.json: movement.followJump.minSpeedY must be more than movement.jumpSpeedY/);
    expect(problemsOf(withFollow({ maxSpeedY: 1249 })).join(' ')).toMatch(/maxSpeedY must not be less than minSpeedY/);
    expect(problemsOf(withFollow({ ticks: 0, gapTmm: 0, belowTmm: 0, minSpeedY: 0, maxSpeedY: 0, maxSpeedX: 0 }))).toEqual([]);
  });

  it('takes a hit with a spike or without one, and refuses a spike with no speed down or a bounce speed below 0', () => {
    const withSpike = (change: Record<string, unknown>): Partial<ContentBundle> => {
      const spike = { vx: 40, speedDown: 1500, bounceSpeed: 1400, ...change };
      return { moves: withMove('t-air-heavy', { hits: [testHit({ fromFrame: 9, toFrame: 14, spike })] }) };
    };
    expect(problemsOf(withSpike({}))).toEqual([]);
    expect(problemsOf(withSpike({ vx: -40, bounceSpeed: 0 }))).toEqual([]);
    expect(problemsOf(withSpike({ speedDown: 0 })).join(' ')).toMatch(/moves.json: .*speedDown/s);
    expect(problemsOf(withSpike({ speedDown: -1500 })).join(' ')).toMatch(/speedDown/);
    expect(problemsOf(withSpike({ bounceSpeed: -1 })).join(' ')).toMatch(/moves.json: .*bounceSpeed/s);
    expect(problemsOf(withSpike({ extra: 1 })).join(' ')).toMatch(/extra/);
  });

  it('refuses a cancel into a group that the style does not have', () => {
    const moves = testMoves().filter((m) => m.group !== 'hyper');
    expect(problemsOf({ moves }).join(' ')).toMatch(/cancels into "hyper"/);
  });
});
