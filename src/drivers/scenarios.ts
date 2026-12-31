// The scenario table. `pnpm fb run <name>` runs one of these headless.

import fightersJson from '../../content/fighters.json';
import movesJson from '../../content/moves.json';
import rulesJson from '../../content/rules.json';
import stylesJson from '../../content/styles.json';
import { CONTENT_FILES, type ContentBundle, type Move } from '../content/schema.ts';
import { makeContext, PLAYER, TICK_HZ, type GameEvent, type StepContext } from '../core/index.ts';
import type { Driver } from './driver.ts';
import { checkEasy, makeEasyDriver } from './easy.ts';
import { checkRange, GROUND_COMBO, type CannotDo, type StartData } from './holds.ts';
import type { FighterChoice, SimResult } from './sim.ts';
import { idleDriver } from './idle.ts';
import { checkGrowth, checkTrainingKeys, makeTrainingKeysDriver } from './keys.ts';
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

/** The name in `cannot` of a shot that does not reach the dummy in the flight part of the key bot. */
const FLIGHT_SHOT = 'flight-shot:';
/** The failure of `checkSignatures` that such an entry can answer. */
const NO_FLIGHT_HIT = 'no shot from a flight hit';

/** The projectiles of this move that the player fired while `test` was true for the events before them. Each one gives the reason of its end. */
function shotEnds(events: readonly GameEvent[], moveId: string, test: (before: readonly GameEvent[]) => boolean): unknown[] {
  return events.flatMap((e, i) => (e.name === 'projectile_spawned' && e.detail.owner === PLAYER && e.detail.moveId === moveId && test(events.slice(0, i))
    ? [events.slice(i).find((x) => x.name === 'projectile_ended' && x.detail.id === e.detail.id)?.detail.reason] : []));
}

/** The last event of the player with one of these names. */
const lastOf = (events: readonly GameEvent[], names: readonly GameEvent['name'][]): GameEvent | undefined =>
  events.findLast((e) => e.detail.fighter === PLAYER && names.includes(e.name));

/**
 * The failures of `checkSignatures` after the entries `FLIGHT_SHOT` of `cannot`. The seed picks the one shot of the flight part. For a shot
 * with an entry, the bot finds no height that reaches the dummy, so it fires in the fall after the time of the flight, and the floor
 * ends the shot. Only such a run needs no hit from a flight. When a shot with an entry hits from a flight, the entry is wrong.
 */
export function withFlightEntries(failures: readonly string[], events: readonly GameEvent[], cannot: readonly CannotDo[]): string[] {
  const entries = cannot.filter((c) => c.what.startsWith(FLIGHT_SHOT)).map((c) => ({ ...c, moveId: c.what.slice(FLIGHT_SHOT.length) }));
  const inFlight = (before: readonly GameEvent[]): boolean => lastOf(before, ['buff_started', 'buff_ended'])?.name === 'buff_started';
  const afterFlight = (before: readonly GameEvent[]): boolean => lastOf(before, ['buff_ended', 'landed'])?.detail.reason === 'time';
  const isTooShort = entries.some(({ moveId }) => shotEnds(events, moveId, afterFlight).includes('floor'));
  return [
    ...failures.filter((f) => f !== NO_FLIGHT_HIT || !isTooShort),
    ...entries.filter(({ moveId }) => shotEnds(events, moveId, inFlight).includes('hit'))
      .map(({ what, cause }) => `${what} came, and the list of the scenario says that it cannot. Remove the entry: ${cause}`),
  ];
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
      // `checkTrainingKeys` refuses a name that it does not know, so it does not get the entries of the flight part.
      const known = cannot.filter((c) => !c.what.startsWith(FLIGHT_SHOT));
      return [
        ...checkTrainingKeys(result, moves, known), ...checkRange(result, moves, startData(result), known),
        ...checkComboParts(result, moves, known),
        ...withFlightEntries(checkSignatures(result, signatureData(result, ownContext())), result.events, cannot),
        ...checkGrowth(result.events, moves, ownContext().fighterById.get(fighter)?.mass),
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
    // The script takes about 6300 ticks. After it, the driver holds no key.
    ticks: 115 * TICK_HZ,
    driver: makeTrainingKeysDriver(1),
    makeDriver: makeTrainingKeysDriver,
    check: (result) => checkTrainingKeys(result, playerMoves(result)),
  },
  // The scripts take about 7300, 9700 and 6100 ticks. A run needs 300 quiet ticks after its script (`checkStuck`).
  trainingKeysOf('quad', 130 * TICK_HZ),
  // The last 1800 ticks of this script are the growth: the slime eats to its top step, and it plays the moves that need mass.
  trainingKeysOf('slime', 175 * TICK_HZ),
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
  // The seed picks one of six air shots for the flight part. The light drop hits in its own part of the script, from a jump beside the dummy.
  trainingKeysOf('protogen', 160 * TICK_HZ, [{
    what: `${FLIGHT_SHOT}volt-drop-l`,
    cause: 'the flight part starts 2.0 m from the dummy and walks 0.3 m at most, and the light drop reaches 1.6 m from the ceiling of the flight',
  }]),
  trainingKeysOf('wolf', 160 * TICK_HZ),
  // Proposal, not confirmed by Bruno: the style with forms. Its short form of the combo is a full ground combo too.
  // The script ends at tick 7038 or before it, for the seeds 1 to 30.
  trainingKeysOf('hare', 140 * TICK_HZ),
  {
    name: 'roster',
    description: 'Task 0401: each kind of player against each kind of dummy (`kindsOf`). Walk, plane change, dash, jump, guard, the full chain and the launcher.',
    // The script plays 50 pairs in about 45,600 ticks. A run needs 300 quiet ticks after its script (`checkStuck`).
    ticks: 780 * TICK_HZ,
    driver: makeRosterDriver(1),
    makeDriver: makeRosterDriver,
    check: (result) => checkRoster(result, rosterContent()),
  },
  {
    name: 'species',
    description: 'Task 0601: each fighter of the content hits the training dummy one time, and takes one hit of the fox. Each hit is the first ground normal.',
    // The script plays 36 pairs in about 2800 ticks. A run needs 300 quiet ticks after its script (`checkStuck`).
    ticks: 55 * TICK_HZ,
    fighters: { playerFighter: SPECIES_PARTNERS.player, dummyFighter: SPECIES_PARTNERS.dummy },
    driver: makeSpeciesDriver(1),
    makeDriver: makeSpeciesDriver,
    check: (result) => checkSpecies(result, rosterContent(), SPECIES_PARTNERS),
  },
  {
    name: 'easy-keys',
    description: 'Task 0711: the easy mode of each style. Each chord with each stick slot, and repeated presses of lp for the auto lists.',
    // The script takes 17,200 to 17,900 ticks on the seeds 1 to 10. A run needs 300 quiet ticks after its script (`checkStuck`).
    // The last 80 s (4,800 ticks) are for the map `special2`: five chord parts in each of ten styles, because the slot `up` plays two
    // times. In a copy with an entry in each of nine styles, the 45 parts made the script at most 3,600 ticks longer.
    ticks: 380 * TICK_HZ,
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
