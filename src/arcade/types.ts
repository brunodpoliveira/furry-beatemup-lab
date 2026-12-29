// The state, the input, the events and the context of the cabinet (docs/ARCADE.md).
// The state is plain data: integers, strings, booleans, arrays, plain objects and null.

import type { Command, GameEvent, GameState, InputState, StepContext } from '../core/index.ts';
import type {
  ArcadeData, AttractPage, CoinMode, InputMode, SelftestRow, ServiceRow, SettingRow, SetupRow, SpeedId, StoredRecord,
} from './data.ts';
import type { CustomLayout, LayoutId, LayoutInput, SettingKey, SettingsPart, SettingsRecord } from './settings.ts';

/** What the player holds on one tick. The cabinet finds a new press itself. */
export interface HeldInput extends InputState {
  start: boolean;
  coin: boolean;
  service: boolean;
}

export interface CabinetInput extends Readonly<HeldInput> {
  /** The commands of the demo bot for this tick. The cabinet reads them only while a demo plays. */
  readonly demo: readonly Command[];
  /** The code of a key that went down on this tick, or null. The cabinet reads it only while the page CONTROLS waits for a key. */
  readonly key: string | null;
}

/** The service rows that open a page. */
export type ServicePage = Extract<ServiceRow, 'game-settings' | 'controls' | 'bookkeeping' | 'input-test' | 'screen-test'>;

/** What the player picks on the setup step. It counts for one game, and the settings do not change. */
export interface GameChoice {
  readonly inputMode: InputMode;
  /** Only the page reads the speed. One step of the cabinet is one tick at each speed. */
  readonly speed: SpeedId;
}

/** What the cabinet shows now. `ticks` counts the ticks in this phase, or on this attract page. */
export type Screen =
  | { readonly phase: 'logo'; readonly ticks: number }
  /** `rows` has the result text of each row that ended. */
  | { readonly phase: 'selftest'; readonly ticks: number; readonly rows: readonly string[] }
  | { readonly phase: 'notice'; readonly ticks: number }
  /** `fight` is the demo. It is null on the other pages. */
  | { readonly phase: 'attract'; readonly ticks: number; readonly page: AttractPage; readonly fight: GameState | null }
  /** `cursor` is an index of the roster (`rosterOf`). `fight` holds the fighter under the cursor, with no input. */
  | { readonly phase: 'select'; readonly ticks: number; readonly cursor: number; readonly fight: GameState }
  /** The step after the fighter pick. `row` is the index of the row under the cursor. `fight` is the one of the select screen, and it goes on. */
  | GameChoice & { readonly phase: 'setup'; readonly ticks: number; readonly fighterId: string; readonly row: number; readonly fight: GameState }
  /** `ticks` is the clock of the game. It stands while the move list shows. */
  | GameChoice & {
    readonly phase: 'playing'; readonly ticks: number; readonly fighterId: string; readonly score: number; readonly fight: GameState;
    /** True: the clock is at 0. The fight stands, and TIME UP shows. */
    readonly timeUp: boolean;
    /** True: the page MOVE LIST shows, and the fight stands. It is never true at TIME UP. */
    readonly list: boolean;
    /** The ticks that the page MOVE LIST can still use in this game. */
    readonly listLeft: number;
    /** The buttons that the player holds since before the game, or since the page MOVE LIST. They do nothing until their release. */
    readonly staleButtons: number;
  }
  /** `rank` is from 1, or 0 when the score is not in the table. */
  | { readonly phase: 'gameover'; readonly ticks: number; readonly fighterId: string; readonly score: number; readonly rank: number }
  | {
    readonly phase: 'initials'; readonly ticks: number; readonly fighterId: string; readonly score: number; readonly rank: number;
    /** The letters that the player took. */
    readonly name: string;
    /** The index of the letter under the cursor. */
    readonly letter: number;
  }
  | {
    readonly phase: 'service'; readonly ticks: number; readonly cursor: number;
    /** The open page, or null at the top level. */
    readonly open: ServicePage | null;
    /** The index of the row under the cursor of the page GAME SETTINGS or CONTROLS. On CONTROLS, the row 0 is LAYOUT, and the inputs follow. */
    readonly row: number;
    /** CLEAR DATA and FACTORY SETTINGS: `confirm` waits for the second press. */
    readonly clear: 'idle' | 'confirm' | 'cleared';
    /** The last sound of the sound test, or null. */
    readonly sound: string | null;
    /** CONTROLS: `wait` waits for the new key of the row. `refused` waits too, after a key that a layout cannot have. */
    readonly remap: 'idle' | 'wait' | 'refused';
    /** True: the layout changed. The cabinet reads no press of the stick and of the buttons until the player releases all of them. */
    readonly stale: boolean;
  };

export type Phase = Screen['phase'];
export type ScreenOf<P extends Phase> = Extract<Screen, { phase: P }>;
/** An attract page stands in the trail with its own name. */
export type TrailEntry = Exclude<Phase, 'attract'> | AttractPage;

export interface CabinetState {
  readonly version: 2;
  /** The ticks since `createCabinet`. The coin line blinks with it. */
  readonly tick: number;
  readonly screen: Screen;
  /** The input of the tick before. */
  readonly held: Readonly<HeldInput>;
  /** The full stored record of now. */
  readonly record: StoredRecord;
  /** The choices of the player. Each step uses the data with these choices in their places (`effectiveContext`). */
  readonly settings: SettingsRecord;
  /** False: this cabinet has no stored data yet. */
  readonly hasStored: boolean;
  readonly credits: number;
  /** The coins of a credit that is not full yet. */
  readonly halves: number;
  /** The demos since the power-on. */
  readonly demos: number;
  readonly trail: readonly TrailEntry[];
}

export interface CabinetEventDetails {
  phase_changed: { from: Phase; to: Phase };
  page_changed: { page: AttractPage };
  selftest_row: { row: SelftestRow; text: string };
  coin_in: { coins: number; credits: number; halves: number };
  credit_used: { credits: number };
  cursor_moved: { where: 'select' | 'setup' | 'service' | 'settings' | 'controls' | 'initials'; index: number };
  fighter_taken: { fighterId: string };
  demo_started: { fighterId: string; seed: number };
  /** A new choice on the setup step. */
  setup_changed: { row: SetupRow; value: InputMode | SpeedId };
  game_started: { fighterId: string } & GameChoice;
  /** The page MOVE LIST opened or closed. `left` is the rest of its time in ticks. */
  list_changed: { open: boolean; left: number };
  time_up: { score: number };
  game_finished: { score: number; rank: number };
  initial_taken: { index: number; letter: string };
  table_changed: { rank: number; name: string; score: number };
  /**
   * A row of the menu, of the page GAME SETTINGS or of the page CONTROLS. For a setting, `value` is the new choice as a text.
   * For an input, it is `wait`, `stopped`, `refused` or the code of the new key.
   */
  service_row: {
    row: ServiceRow | SettingRow | 'layout' | LayoutInput;
    value: CoinMode | 'open' | 'closed' | 'confirm' | 'cleared' | 'power-on' | 'wait' | 'stopped' | 'refused' | (string & {});
  };
  sound_test: { name: string };
  /** One event for each part that changed. `settings` is the full record. */
  settings_changed: { part: SettingsPart; settings: SettingsRecord };
  data_changed: { data: StoredRecord };
}

export type CabinetEventName = keyof CabinetEventDetails;
/** One thing that happened. `time` is the cabinet tick. */
export type CabinetEvent = {
  [N in CabinetEventName]: { readonly time: number; readonly name: N; readonly detail: Readonly<CabinetEventDetails[N]> }
}[CabinetEventName];

/** The key layouts of the shell. This layer does not import the shell, so the caller gives them. */
export interface KeyRules {
  readonly presets: Readonly<Record<Exclude<LayoutId, 'custom'>, CustomLayout>>;
  /** The preset of a cabinet with no choice. */
  readonly defaultLayout: Exclude<LayoutId, 'custom'>;
  /** The keys that a layout cannot have. */
  readonly reserved: ReadonlySet<string>;
}

/** Data that the cabinet reads and never changes. */
export interface ArcadeContext {
  /** The arcade data without the settings of the player. `effectiveContext` puts them in. */
  readonly data: ArcadeData;
  readonly core: StepContext;
  /** The names of the sound test, in their order. The caller knows the sounds, and this layer does not. */
  readonly sounds: readonly string[];
  readonly keys: KeyRules;
  /** The settings that keep the value of `data`, because a URL option gave it. */
  readonly locked: readonly SettingKey[];
}

export interface CabinetStep {
  readonly state: CabinetState;
  readonly events: readonly CabinetEvent[];
  /** The core events of the fight of this tick: the demo, the select screen or the game. */
  readonly coreEvents: readonly GameEvent[];
}
