// The arcade layer: the pure cabinet with the whole loop around the game (docs/ARCADE.md).
export { changedParts, createCabinet, hitPoints, rankOf, stepCabinet } from './cabinet.ts';
export {
  ArcadeSchema, ATTRACT_PAGES, checkArcade, checkStored, COIN_MODES, firstRecord, INPUT_MODES, METER_MODES, OPPONENT_MODES, SELFTEST_ROWS,
  SERVICE_ROWS, SETTING_ROWS, SETUP_ROWS, setupCountLeft, setupTicks, SPEEDS, storedSchema,
  type ArcadeData, type AttractPage, type Checked, type CoinMode, type Counts, type InputMode, type ScoreRow, type SelftestRow, type ServiceRow,
  type SettingRow, type SetupRow, type SpeedId, type StoredRecord,
} from './data.ts';
export {
  checkSettings, effectiveData, EMPTY_SETTINGS, LAYOUT_IDS, LAYOUT_INPUTS, ROW_SETTINGS, withChoice, withKey,
  type ChoiceRow, type CustomLayout, type LayoutId, type LayoutInput, type SettingKey, type SettingsPart, type SettingsRecord, type SettingsRules,
} from './settings.ts';
export {
  checkArcadeRun, checkCounts, checkCredits, checkGames, checkOrder, checkPhaseTimes, checkReplay, checkScores, checkTable, gamesOf, type PlayedGame,
} from './check.ts';
export { makeDemoPilot, type DemoPilot } from './pilot.ts';
export { CREDIT_USE_TICKS, makeCabinetPlayer, type CabinetPlayer } from './player.ts';
export { DEFAULT_GAMES, replayArcade, runArcade, tickLimit, type ArcadeRun, type ArcadeRunOptions, type InputRecord, type StoredRun } from './run.ts';
export {
  bestOfTable, coinLine, coinLineShows, countLeft, effectiveContext, holdsTitle, isPaid, layoutOf, playTime, secondsLeft,
} from './readout.ts';
export { cellOf, moveCursor, pageCount, rosterOf, selectCount, stepToward, type Grid, type GridStep, type RosterSource } from './roster.ts';
export type {
  ArcadeContext, CabinetEvent, CabinetEventDetails, CabinetEventName, CabinetInput, CabinetState, CabinetStep, GameChoice, HeldInput, KeyRules, Phase,
  Screen, ScreenOf, ServicePage, TrailEntry,
} from './types.ts';
