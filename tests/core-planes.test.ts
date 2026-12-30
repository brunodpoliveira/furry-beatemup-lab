import { describe, expect, it } from 'vitest';
import { RulesSchema } from '../src/content/schema.ts';
import {
  createGame, isFree, makeContext, planeGap, planeOf, planeZ, PLAYER, reachHalf, samePlane, startPoint, type FighterStatus, type GameState,
} from '../src/core/index.ts';
import { runScenario, SCENARIOS, type Driver } from '../src/drivers/index.ts';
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

describe('the names of the plane change', () => {
  const NEW_STATUSES: readonly FighterStatus[] = ['plane', 'jumpstart', 'crouch'];

  it('gives a new fighter no target plane, no slide and no shove', () => {
    for (const f of createGame({ seed: 1 }, real).fighters) {
      expect(f).toMatchObject({ planeTo: -1, shoveTicks: 0, combo: { shoves: 0 } });
    }
  });

  it('says that a crouching fighter is free, and that a plane change and a jump startup are not free', () => {
    const [f] = createGame({ seed: 1 }, real).fighters;
    if (!f) throw new Error('no player');
    expect(NEW_STATUSES.filter((status) => isFree({ ...f, status }))).toEqual(['crouch']);
  });

  it('has a jump startup of 4 in the rules, and permits 0 to 10', () => {
    expect(real.content.rules.movement.jumpStartTicks).toBe(4);
    const accepts = (jumpStartTicks: number): boolean => {
      const rules = testRules();
      return RulesSchema.safeParse({ ...rules, movement: { ...rules.movement, jumpStartTicks } }).success;
    };
    expect([-1, 0, 4, 10, 11, 1.5].filter(accepts)).toEqual([0, 4, 10]);
  });

  it('has a new value in 700 ticks of the scenario training only in a plane change, a crouch or a jump startup of the player: no rule sets another one yet', () => {
    const scenario = SCENARIOS.find((s) => s.name === 'training');
    if (!scenario) throw new Error('no scenario training');
    const faults: string[] = [];
    let states = 0;
    let changing = 0;
    let crouching = 0;
    let starting = 0;
    const check = (state: GameState): void => {
      states += 1;
      for (const f of state.fighters) {
        // The bot changes its plane to pass the dummy. The target plane is there in that status only.
        const changes = f.id === PLAYER && f.status === 'plane';
        if (changes) changing += 1;
        // The bot has Down in its motions.
        const crouches = f.id === PLAYER && f.status === 'crouch' && f.grounded && f.input.held.z === 1;
        if (crouches) crouching += 1;
        // The bot jumps. The startup is on the ground.
        const starts = f.id === PLAYER && f.status === 'jumpstart' && f.grounded;
        if (starts) starting += 1;
        if ((NEW_STATUSES.includes(f.status) && !changes && !crouches && !starts) || (f.planeTo !== -1) !== changes || f.shoveTicks !== 0 || f.combo.shoves !== 0) {
          faults.push(`tick ${state.tick}: fighter ${f.id} has ${f.status}, ${f.planeTo}, ${f.shoveTicks}, ${f.combo.shoves}`);
        }
      }
    };
    const watch = (inner: Driver): Driver => ({
      name: inner.name,
      structural: inner.structural,
      commands(state, ctx, events) {
        check(state);
        return inner.commands(state, ctx, events);
      },
    });
    const make = scenario.makeDriver;
    const watched = {
      ...scenario, ticks: 700, driver: watch(scenario.driver), ...(make ? { makeDriver: (seed: number) => watch(make(seed)) } : {}),
    };
    // The seed gives the order of the moves. On this one, the first 700 ticks have each of the three.
    const result = runScenario(watched, 14, { ctx: real });
    check(result.finalState);
    expect(faults).toEqual([]);
    expect(states).toBe(701);
    // The run has a whole plane change, a crouch, whole jump startups and a fight, so the check is not empty.
    expect(changing).toBeGreaterThanOrEqual(17);
    expect(crouching).toBeGreaterThan(0);
    expect(starting).toBeGreaterThan(0);
    expect(starting % real.content.rules.movement.jumpStartTicks).toBe(0);
    expect(result.events.some((e) => e.name === 'hit')).toBe(true);
  });
});
