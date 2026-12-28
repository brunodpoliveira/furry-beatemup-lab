// The same inputs and seed always give the same state hash (ARCHITECTURE.md, section 2).
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { findScenario, runScenario, SCENARIOS } from '../src/drivers/index.ts';
import { GOLDEN_FILE, GOLDEN_SEEDS } from '../tools/fb.ts';
import { loadContext } from '../tools/content.ts';

const ctx = loadContext();
const stored = JSON.parse(readFileSync(GOLDEN_FILE, 'utf8')) as Record<string, string>;
const pairs = SCENARIOS.flatMap((scenario) =>
  (scenario.goldenSeeds ?? GOLDEN_SEEDS).map((seed) => ({ key: `${scenario.name}@${seed}`, scenario, seed })));

describe('determinism', () => {
  // One test for each pair, so the time limit of a test covers one run and not all the runs.
  // To change a stored hash on purpose: pnpm fb hashes --write, and give the reason in the commit message.
  it.each(pairs)('matches the stored golden hash of $key', ({ key, scenario, seed }) => {
    expect(stored[key]).toBeDefined();
    expect(runScenario(scenario, seed, { ctx }).hash).toBe(stored[key]);
  });

  it('stores a golden hash for each scenario and seed, and for no other key', () => {
    expect(Object.keys(stored).sort()).toEqual(pairs.map((p) => p.key).sort());
  });

  it('gives the same hash for the same seed twice', () => {
    const idle = findScenario('idle');
    expect(runScenario(idle, 42, { ctx }).hash).toBe(runScenario(idle, 42, { ctx }).hash);
  });

  it('gives different hashes for different seeds', () => {
    const idle = findScenario('idle');
    expect(runScenario(idle, 1, { ctx }).hash).not.toBe(runScenario(idle, 2, { ctx }).hash);
  });

  it('replays the recorded inputs to the same hash', () => {
    const idle = findScenario('idle');
    const first = runScenario(idle, 9, { ctx });
    expect(runScenario(idle, 9, { ctx, replay: first.inputs }).hash).toBe(first.hash);
  });
});
