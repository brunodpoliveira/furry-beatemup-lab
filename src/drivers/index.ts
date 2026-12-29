// Scenario drivers. M0 has the idle driver, M2 the structural driver of the training room, M4 the real-input driver.
export { autoPlays, checkEasy, makeEasyDriver, MIN_AUTO_HITS, type AutoPlay } from './easy.ts';
export { idleDriver } from './idle.ts';
export type { Driver } from './driver.ts';
export {
  checkTrainingKeys, FIGHTER_KEYS, fighterKeyCommand, keyFrameCommands, makeKeyPlayer, makeTrainingKeysDriver, measureMoves, MIN_HOLD_TICKS,
  trainingKeyCommand, type KeyFrame, type KeyPlayer, type MeasuredMove,
} from './keys.ts';
export { checkCannotNames, checkHolds, checkRange, needNames, type CannotDo, type StartData } from './holds.ts';
export { checkRoster, kindsOf, makeRosterDriver, type FighterKinds, type RosterContent } from './roster.ts';
export { findScenario, SCENARIOS, type Scenario } from './scenarios.ts';
export { checkSignatures, signatureData, withOpponent, type SignatureData, type SignatureRun } from './signature.ts';
export { runScenario, type FighterChoice, type SimOptions, type SimResult } from './sim.ts';
export { checkSpecies, makeSpeciesDriver, speciesPairs, type SpeciesPair } from './species.ts';
export { checkComboParts, checkTraining, makeTrainingDriver } from './training.ts';
