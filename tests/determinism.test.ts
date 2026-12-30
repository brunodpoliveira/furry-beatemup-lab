// The same inputs and seed always give the same state hash (ARCHITECTURE.md, section 2).
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { findScenario, runScenario, SCENARIOS, type SimResult } from '../src/drivers/index.ts';
import { loadContext } from './helpers/context.ts';
import { GOLDEN_SEEDS, storedHashes } from './helpers/golden.ts';

const ctx = loadContext();
const stored = storedHashes();

/**
 * These test files run a scenario for their own tests, so they check its golden hashes too.
 * This file does not run those pairs again: that keeps `verify` inside its budget.
 * `seeds` gives the seeds of that file. With no `seeds`, that file has all of them.
 */
const GOLDEN_ELSEWHERE: Readonly<Record<string, { file: string; seeds?: readonly number[] }>> = {
  training: { file: 'drivers-training.test.ts' },
  'training-keys': { file: 'drivers-keys.test.ts' },
  roster: { file: 'drivers-roster.test.ts', seeds: [1] },
};
/** This file runs each scenario with seed 1 and checks the golden hash and the check of the scenario. Only idle, the shortest one, stays here too. */
const SEED_1_FILE = 'drivers-planes.test.ts';

const pairs = SCENARIOS.flatMap((scenario) =>
  (scenario.goldenSeeds ?? GOLDEN_SEEDS).map((seed) => ({ key: `${scenario.name}@${seed}`, scenario, seed })));
const here = pairs.filter(({ scenario, seed }) => {
  if (seed === 1 && scenario.name !== 'idle') return false;
  const other = GOLDEN_ELSEWHERE[scenario.name];
  return other === undefined || (other.seeds !== undefined && !other.seeds.includes(seed));
});

/** Each pair runs one time, and its tests read the result. */
const results = new Map<string, SimResult>();
function resultOf({ key, scenario, seed }: (typeof pairs)[number]): SimResult {
  const result = results.get(key) ?? runScenario(scenario, seed, { ctx });
  results.set(key, result);
  return result;
}

describe('determinism', () => {
  // One test for each pair, so the time limit of a test covers one run and not all the runs.
  // To change a stored hash on purpose: pnpm fb hashes --write, and give the reason in the commit message.
  it.each(here)('matches the stored golden hash of $key', (pair) => {
    expect(stored[pair.key]).toBeDefined();
    expect(resultOf(pair).hash).toBe(stored[pair.key]);
  });

  it.each(here.filter((p) => p.scenario.check))('passes the check of its scenario in $key', (pair) => {
    // `pnpm fb run <scenario> --seeds 1..20` does the wide sweep.
    expect(pair.scenario.check?.(resultOf(pair))).toEqual([]);
  });

  it('stores a golden hash for each scenario and seed, and for no other key', () => {
    expect(Object.keys(stored).sort()).toEqual(pairs.map((p) => p.key).sort());
  });

  it.each(Object.entries(GOLDEN_ELSEWHERE))('leaves golden hashes of %s to its driver file, and that file checks them', (name, { file, seeds }) => {
    const source = readFileSync(new URL(file, import.meta.url), 'utf8');
    const list = seeds === undefined ? 'scenario.goldenSeeds ?? GOLDEN_SEEDS' : `[${seeds.join(', ')}]`;
    expect(source).toContain(`findScenario('${name}')`);
    expect(source).toContain(`it.each(${list})('matches the stored golden hash of seed %i'`);
  });

  it('leaves seed 1 to the file that runs each scenario, and that file checks the hash and the check of the scenario', () => {
    const source = readFileSync(new URL(SEED_1_FILE, import.meta.url), 'utf8');
    expect(source).toContain("it.each(SCENARIOS)('matches the stored golden hash of $name@1'");
    expect(source).toContain("it.each(SCENARIOS.filter((s) => s.check))('passes the check of its scenario in $name@1'");
    // Each other pair is here, or in a file of `GOLDEN_ELSEWHERE`.
    const left = pairs.filter((p) => !here.includes(p) && p.seed !== 1).map((p) => p.scenario.name);
    expect([...new Set(left)].sort()).toEqual(['training', 'training-keys']);
  });

  it('gives the same hash for the same seed twice', () => {
    const idle = findScenario('idle');
    expect(runScenario(idle, 42, { ctx }).hash).toBe(runScenario(idle, 42, { ctx }).hash);
  });

  it('gives different hashes for different seeds', () => {
    const [one, two] = here.filter((p) => p.scenario.name === 'idle');
    expect(resultOf(one!).hash).not.toBe(resultOf(two!).hash);
  });

  it('replays the recorded inputs to the same hash', () => {
    const idle = findScenario('idle');
    const first = runScenario(idle, 9, { ctx });
    expect(runScenario(idle, 9, { ctx, replay: first.inputs }).hash).toBe(first.hash);
  });
});
