// The scenario table. `pnpm fb run <name>` runs one of these headless.

import { TICK_HZ } from '../core/index.ts';
import type { Driver } from './driver.ts';
import type { SimResult } from './sim.ts';
import { idleDriver } from './idle.ts';

export interface Scenario {
  readonly name: string;
  readonly description: string;
  readonly ticks: number;
  readonly driver: Driver;
  /**
   * A driver with memory needs a new instance for each run. When set, `runScenario` calls it
   * with the seed and uses its driver instead of `driver`.
   */
  readonly makeDriver?: (seed: number) => Driver;
  /** The seeds of the golden hashes. Default: 1, 2 and 3. */
  readonly goldenSeeds?: readonly number[];
  /** The failures of one finished run, from its events and its final state. Empty: the run did what the scenario is for. */
  readonly check?: (result: SimResult) => readonly string[];
}

export const SCENARIOS: readonly Scenario[] = [
  {
    name: 'idle',
    description: 'M0: the empty core runs 10 s with no commands. Proves the harness.',
    ticks: 10 * TICK_HZ,
    driver: idleDriver,
  },
];

export function findScenario(name: string): Scenario {
  const scenario = SCENARIOS.find((s) => s.name === name);
  if (!scenario) {
    throw new Error(`unknown scenario "${name}". Known: ${SCENARIOS.map((s) => s.name).join(', ')}`);
  }
  return scenario;
}
