// The scenario table. `pnpm fb run <name>` runs one of these headless.

import fightersJson from '../../content/fighters.json';
import movesJson from '../../content/moves.json';
import stylesJson from '../../content/styles.json';
import { CONTENT_FILES, type Move } from '../content/schema.ts';
import { PLAYER, TICK_HZ } from '../core/index.ts';
import type { Driver } from './driver.ts';
import type { FighterChoice, SimResult } from './sim.ts';
import { idleDriver } from './idle.ts';
import { checkTrainingKeys, makeTrainingKeysDriver } from './keys.ts';
import { checkRoster, makeRosterDriver } from './roster.ts';
import { checkTraining, makeTrainingDriver } from './training.ts';

export interface Scenario {
  readonly name: string;
  readonly description: string;
  readonly ticks: number;
  /** The fighters at the start. Default: the ones of `createGame`. The options of `runScenario` win over them. */
  readonly fighters?: FighterChoice;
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

/** The moves of the player of a run. `check` gets no step context, so the scenario table reads the content itself. */
function playerMoves(result: SimResult): readonly Move[] {
  const styleId = result.finalState.fighters[PLAYER]?.styleId;
  const ids = CONTENT_FILES.styles.parse(stylesJson).find((s) => s.id === styleId)?.moves ?? [];
  return CONTENT_FILES.moves.parse(movesJson).filter((m) => ids.includes(m.id));
}

export const SCENARIOS: readonly Scenario[] = [
  {
    name: 'idle',
    description: 'M0: the empty core runs 10 s with no commands. Proves the harness.',
    ticks: 10 * TICK_HZ,
    driver: idleDriver,
  },
  {
    name: 'training',
    description: 'M2: a structural bot does every move of the style on the dummy, a full ground combo and an air combo.',
    // The script takes about 5000 ticks. After it, the driver sends nothing.
    ticks: 100 * TICK_HZ,
    driver: makeTrainingDriver(1),
    makeDriver: makeTrainingDriver,
    check: (result) => checkTraining(result, playerMoves(result)),
  },
  {
    name: 'training-keys',
    description: 'M4: real inputs. The script of the training room through the key layout of the shell, with human limits.',
    // The script takes about 5600 ticks. After it, the driver holds no key.
    ticks: 110 * TICK_HZ,
    driver: makeTrainingKeysDriver(1),
    makeDriver: makeTrainingKeysDriver,
    check: (result) => checkTrainingKeys(result, playerMoves(result)),
  },
  {
    name: 'roster',
    description: 'Task 0401: each fighter as the player against each fighter as the dummy. Walk, dash, jump, guard, the full chain and the launcher.',
    // The script plays 25 pairs in about 21,400 ticks. After it, the driver sends nothing.
    ticks: 390 * TICK_HZ,
    driver: makeRosterDriver(1),
    makeDriver: makeRosterDriver,
    check: (result) => checkRoster(result, {
      fighters: CONTENT_FILES.fighters.parse(fightersJson),
      styles: CONTENT_FILES.styles.parse(stylesJson),
      moves: CONTENT_FILES.moves.parse(movesJson),
    }),
  },
];

export function findScenario(name: string): Scenario {
  const scenario = SCENARIOS.find((s) => s.name === name);
  if (!scenario) {
    throw new Error(`unknown scenario "${name}". Known: ${SCENARIOS.map((s) => s.name).join(', ')}`);
  }
  return scenario;
}
