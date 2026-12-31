// The scenario table. `pnpm fb run <name>` runs one of these headless.

import fightersJson from '../../content/fighters.json';
import movesJson from '../../content/moves.json';
import rulesJson from '../../content/rules.json';
import stylesJson from '../../content/styles.json';
import { CONTENT_FILES, type ContentBundle, type FighterMass, type Move } from '../content/schema.ts';
import { makeContext, PLAYER, TICK_HZ, type StepContext } from '../core/index.ts';
import type { Driver } from './driver.ts';
import { checkEasy, makeEasyDriver } from './easy.ts';
import { checkRange, GROUND_COMBO, hitOf, need, type CannotDo, type StartData } from './holds.ts';
import type { FighterChoice, SimResult } from './sim.ts';
import { idleDriver } from './idle.ts';
import { checkTrainingKeys, makeTrainingKeysDriver } from './keys.ts';
import { checkRoster, makeRosterDriver, type RosterContent } from './roster.ts';
import { checkSignatures, signatureData } from './signature.ts';
import { checkSpecies, makeSpeciesDriver, type SpeciesPair } from './species.ts';
import { checkComboParts, checkTraining, hasMassFor, makeTrainingDriver } from './training.ts';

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
      const all = playerMoves(result);
      const moves = startMoves(all, ownContext().fighterById.get(fighter)?.mass);
      const gated = all.filter((m) => !moves.includes(m));
      const rest = cannot.filter((c) => !gated.some((m) => hitOf(m) === c.what));
      return [
        ...checkTrainingKeys(result, moves, rest), ...checkRange(result, moves, startData(result), rest),
        ...checkComboParts(result, moves, rest), ...checkSignatures(result, { ...signatureData(result, ownContext()), moves }),
        ...gated.flatMap((m) => need(hitOf(m), didStart(result, m), `${m.id} did not start, and the list of the scenario has no entry for it`, cannot)),
      ];
    },
  };
}

const didStart = (result: SimResult, m: Move): boolean =>
  result.events.some((e) => e.name === 'move_started' && e.detail.fighter === PLAYER && e.detail.moveId === m.id);

/**
 * The moves that a fighter can start with its start points. The training script resets the fighters before each part, and each reset
 * gives these points.
 */
export function startMoves(moves: readonly Move[], mass: FighterMass | undefined): readonly Move[] {
  return moves.filter((m) => hasMassFor(m, mass, mass?.start ?? 0));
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

const SPIT_CAUSE = 'it needs step 2 (2 points) and costs 1 point, and the reset before each part of the script gives 0 points';
const BOIL_CAUSE = 'it needs step 3 (4 points), and the reset before each part of the script gives 0 points';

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
    // The script takes about 6300 ticks. After it, the driver holds no key.
    ticks: 115 * TICK_HZ,
    driver: makeTrainingKeysDriver(1),
    makeDriver: makeTrainingKeysDriver,
    check: (result) => checkTrainingKeys(result, playerMoves(result)),
  },
  // The scripts take about 7300, 7900 and 6100 ticks. A run needs 300 quiet ticks after its script (`checkStuck`).
  trainingKeysOf('quad', 130 * TICK_HZ),
  // Each reset gives the slime 0 points, and the bot does not eat before a part. So it does not show the moves that need mass.
  trainingKeysOf('slime', 140 * TICK_HZ, [
    { what: 'hit:curd-spit-l', cause: SPIT_CAUSE }, { what: 'hit:curd-spit-m', cause: SPIT_CAUSE }, { what: 'hit:curd-spit-h', cause: SPIT_CAUSE },
    { what: 'hit:rolling-boil-l', cause: BOIL_CAUSE }, { what: 'hit:rolling-boil-m', cause: BOIL_CAUSE }, { what: 'hit:rolling-boil-h', cause: BOIL_CAUSE },
  ]),
  trainingKeysOf('tentacle', 110 * TICK_HZ),
  // The scripts of these five take 6500 to 10,000 ticks. An entry in `cannot` asks for the two shorter forms of the combo in its place.
  // The dragon and the wolf have no special for `linkSpecials`. Their short form has three normals and a special, so it is a full ground combo.
  trainingKeysOf('dragon', 160 * TICK_HZ),
  // The only special that a chain of the bear can start is long-haul, and it holds and then throws its target.
  trainingKeysOf('bear', 175 * TICK_HZ, [{
    what: GROUND_COMBO,
    cause: 'the shortest full form is one status of 245 ticks, and the cap is 240: the chain 43, long-haul-l 22 and its hold 34, sawmill-spin 146',
  }]),
  trainingKeysOf('sergal', 160 * TICK_HZ),
  trainingKeysOf('protogen', 160 * TICK_HZ),
  trainingKeysOf('wolf', 160 * TICK_HZ),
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
    // The script takes 14,800 to 15,000 ticks. A run needs 300 quiet ticks after its script (`checkStuck`).
    // The last 90 s (5,400 ticks) are for the map `special2`: 36 chord parts of 150 ticks, four slots in each of nine styles.
    // The slot `up` plays two times, so a style has five parts. In a copy with an entry in each style, a part took 143 ticks or less,
    // and the 45 parts made the script at most 3,600 ticks longer.
    ticks: 350 * TICK_HZ,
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
