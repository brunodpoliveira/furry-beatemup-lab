import { describe, expect, it } from 'vitest';
import { makeContext, planeGap, planeOf, planeZ, reachHalf, samePlane, startPoint } from '../src/core/index.ts';
import { loadAndCheckContent } from '../tools/content.ts';
import { testBundle, testRules } from './helpers/bundle.ts';

const real = makeContext(loadAndCheckContent().bundle!);

describe('the three planes', () => {
  it('has the table of the design in the real rules', () => {
    expect(real.content.rules.planes).toEqual({
      zTmm: [5000, 15000, 25000], startPlane: 1, bodyBandTmm: 2500, hitBandTmm: 2500,
      change: { startupTicks: 3, travelTicks: 8, recoveryTicks: 6 },
    });
  });

  it('gives the z of each plane and the gap, and refuses an unknown plane', () => {
    expect([0, 1, 2].map((n) => planeZ(n, real))).toEqual([5000, 15000, 25000]);
    expect(planeGap(real)).toBe(10000);
    expect(() => planeZ(3, real)).toThrow('unknown plane 3');
    expect(() => planeZ(-1, real)).toThrow('unknown plane -1');
  });

  it.each([
    [0, 0], [5000, 0], [9999, 0], [10000, 0], [10001, 1], [15000, 1], [20000, 1], [20001, 2], [25000, 2], [30000, 2],
  ])('puts the z %i on the plane %i', (z, plane) => {
    expect(planeOf(z, real)).toBe(plane);
  });

  it('gives the half width of a hit for each reach', () => {
    expect([0, 1, 2].map((reach) => reachHalf(reach, real))).toEqual([2500, 12500, 22500]);
  });

  it('says that two places are on the same plane below the sum of the two bands', () => {
    expect(samePlane(15000, 19999, real)).toBe(true);
    expect(samePlane(19999, 15000, real)).toBe(true);
    expect(samePlane(15000, 20000, real)).toBe(false);
    expect(samePlane(20000, 15000, real)).toBe(false);
  });

  it('starts each fighter of the training room on the start plane', () => {
    const z = planeZ(real.content.rules.planes.startPlane, real);
    for (const place of ['center', 'wall'] as const) {
      for (const fighter of [0, 1]) expect(startPoint(fighter, place, real).z, `${place} ${fighter}`).toBe(z);
    }
  });

  it('reads the rules, and no fixed value', () => {
    const rules = testRules();
    rules.planes = { ...rules.planes, zTmm: [4000, 12000, 20000], bodyBandTmm: 1000, hitBandTmm: 2000 };
    const ctx = makeContext(testBundle({ rules }));
    expect(planeZ(2, ctx)).toBe(20000);
    expect(planeGap(ctx)).toBe(8000);
    expect([planeOf(8000, ctx), planeOf(8001, ctx)]).toEqual([0, 1]);
    expect([0, 1, 2].map((reach) => reachHalf(reach, ctx))).toEqual([2000, 10000, 18000]);
    expect([samePlane(0, 2999, ctx), samePlane(0, 3000, ctx)]).toEqual([true, false]);
  });
});
