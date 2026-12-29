// The scenario table. `pnpm fb run <name>` runs one of these headless.

import fightersJson from '../../content/fighters.json';
import movesJson from '../../content/moves.json';
import rulesJson from '../../content/rules.json';
import stylesJson from '../../content/styles.json';
import { CONTENT_FILES, type ContentBundle, type Move } from '../content/schema.ts';
import { makeContext, PLAYER, TICK_HZ, type StepContext } from '../core/index.ts';
import type { Driver } from './driver.ts';
import { checkEasy, makeEasyDriver } from './easy.ts';
import { checkRange, GROUND_COMBO, SHORT_HYPER, type CannotDo, type StartData } from './holds.ts';
import type { FighterChoice, SimResult } from './sim.ts';
import { idleDriver } from './idle.ts';
import { checkTrainingKeys, makeTrainingKeysDriver } from './keys.ts';
import { checkRoster, makeRosterDriver, type RosterContent } from './roster.ts';
import { checkSignatures, signatureData } from './signature.ts';
import { checkSpecies, makeSpeciesDriver, type SpeciesPair } from './species.ts';
import { checkComboParts, checkTraining, makeTrainingDriver } from './training.ts';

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
  /** True: the dummy takes the inputs of the driver when the style of the player needs an opponent that attacks (`withOpponent`). */
  readonly opponent?: boolean;
  /** What the data of the style of the player does not permit. `check` asks that it does not come. */
  readonly cannot?: readonly CannotDo[];
  /** The failures of one finished run, from its events and its final state. Empty: the run did what the scenario is for. */
  readonly check?: (result: SimResult) => readonly string[];
}

/** The moves of the player of a run. `check` gets no step context, so the scenario table reads the content itself. */
function playerMoves(result: SimResult): readonly Move[] {
  const styleId = result.finalState.fighters[PLAYER]?.styleId;
  const ids = CONTENT_FILES.styles.parse(stylesJson).find((s) => s.id === styleId)?.moves ?? [];
  return CONTENT_FILES.moves.parse(movesJson).filter((m) => ids.includes(m.id));
}

function startData(result: SimResult): StartData {
  const { movement, training } = CONTENT_FILES.rules.parse(rulesJson);
  const id = result.finalState.fighters[PLAYER]?.fighterId;
  const own = CONTENT_FILES.fighters.parse(fightersJson).find((f) => f.id === id)?.movement;
  return { startGapTmm: training.startGapTmm, walkSpeedX: own?.walkSpeedX ?? movement.walkSpeedX };
}

/** The training script with real inputs for one more fighter. The driver reads the style of the player, so it needs no change. */
function trainingKeysOf(fighter: string, ticks: number, cannot: readonly CannotDo[] = []): Scenario {
  return {
    name: `training-keys-${fighter}`,
    description: `Task 0412: the training script with real inputs for the fighter ${fighter}. Each move, the two combos and each hold of its style.`,
    ticks,
    fighters: { playerFighter: fighter },
    driver: makeTrainingKeysDriver(1),
    makeDriver: makeTrainingKeysDriver,
    opponent: true,
    cannot,
    check: (result) => {
      const moves = playerMoves(result);
      return [
        ...checkTrainingKeys(result, moves, cannot), ...checkRange(result, moves, startData(result), cannot),
        ...checkComboParts(result, moves, cannot), ...checkSignatures(result, signatureData(result, ownContext())),
      ];
    },
  };
}

let context: StepContext | null = null;
/** The step context of the content, for the checks that read it. */
function ownContext(): StepContext {
  context ??= makeContext(rosterContent());
  return context;
}

/** The content for the checks of the scenarios that play many fighters. */
function rosterContent(): RosterContent & ContentBundle {
  return {
    rules: CONTENT_FILES.rules.parse(rulesJson),
    fighters: CONTENT_FILES.fighters.parse(fightersJson),
    styles: CONTENT_FILES.styles.parse(stylesJson),
    moves: CONTENT_FILES.moves.parse(movesJson),
  };
}

/** The partners of the scenario `species`. The run starts with them, and its driver reads them from the first state. */
const SPECIES_PARTNERS: SpeciesPair = { player: 'fox', dummy: 'dummy' };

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
  // The scripts take about 7000, 7400 and 5800 ticks. A run needs 300 quiet ticks after its script (`checkStuck`).
  trainingKeysOf('quad', 130 * TICK_HZ),
  trainingKeysOf('slime', 135 * TICK_HZ),
  trainingKeysOf('tentacle', 110 * TICK_HZ),
  // The scripts of these five take 6400 to 9200 ticks. An entry in `cannot` asks for the two shorter forms of the combo in its place.
  trainingKeysOf('dragon', 160 * TICK_HZ, [{
    what: GROUND_COMBO,
    cause: 'the shortest full form is one status of 241 ticks, and the cap is 240: the chain 45, rubble-run-l 22, bedrock-breaker 174',
  }]),
  trainingKeysOf('bear', 160 * TICK_HZ, [{
    what: GROUND_COMBO,
    cause: 'the hyper heartwood-crush is a grab: no cancel goes into a grab, and a target in hit stun is safe from it',
  }]),
  trainingKeysOf('sergal', 160 * TICK_HZ, [{
    what: GROUND_COMBO,
    cause: 'the shortest full form is one status of 255 ticks, and the cap is 240: the chain 37, night-needle-l 10, longest-night 208',
  }]),
  trainingKeysOf('protogen', 160 * TICK_HZ),
  trainingKeysOf('wolf', 160 * TICK_HZ, [{
    what: GROUND_COMBO,
    cause: 'the chain of 39 ticks and the hyper lean-season of 226 ticks are 265 ticks with no special, and the cap of one status is 240',
  }, {
    what: SHORT_HYPER,
    cause: 'the quickest normal of 11 ticks, the hyper lean-season of 226 and the latest press of its two buttons, 3, are 240 ticks: no tick is left under the cap',
  }]),
  {
    name: 'roster',
    description: 'Task 0401: each kind of player against each kind of dummy (`kindsOf`). Walk, plane change, dash, jump, guard, the full chain and the launcher.',
    // The script plays 45 pairs in about 40,900 ticks. A run needs 300 quiet ticks after its script (`checkStuck`).
    ticks: 720 * TICK_HZ,
    driver: makeRosterDriver(1),
    makeDriver: makeRosterDriver,
    check: (result) => checkRoster(result, rosterContent()),
  },
  {
    name: 'species',
    description: 'Task 0601: each fighter of the content hits the training dummy one time, and takes one hit of the fox. Each hit is the first ground normal.',
    // The script plays 34 pairs in about 2600 ticks. A run needs 300 quiet ticks after its script (`checkStuck`).
    ticks: 55 * TICK_HZ,
    fighters: { playerFighter: SPECIES_PARTNERS.player, dummyFighter: SPECIES_PARTNERS.dummy },
    driver: makeSpeciesDriver(1),
    makeDriver: makeSpeciesDriver,
    check: (result) => checkSpecies(result, rosterContent(), SPECIES_PARTNERS),
  },
  {
    name: 'easy-keys',
    description: 'Task 0711: the easy mode of each style. Each chord with each stick slot, and repeated presses of lp for the auto lists.',
    // The script takes about 14,900 ticks. A run needs 300 quiet ticks after its script (`checkStuck`).
    ticks: 260 * TICK_HZ,
    driver: makeEasyDriver(1),
    makeDriver: makeEasyDriver,
    check: (result) => checkEasy(result, rosterContent()),
  },
];

export function findScenario(name: string): Scenario {
  const scenario = SCENARIOS.find((s) => s.name === name);
  if (!scenario) {
    throw new Error(`unknown scenario "${name}". Known: ${SCENARIOS.map((s) => s.name).join(', ')}`);
  }
  return scenario;
}
