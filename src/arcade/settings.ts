// The settings record: the values that the player changed (docs/ARCADE.md, section 21).
// Pure: a caller reads the store and gives the raw value. `null` means the value of content/arcade.json.

import { z } from 'zod';
import { PLANE_BUTTONS } from '../content/schema.ts';
import type { DummyMode, MeterMode } from '../core/index.ts';
import {
  DOT_SIZES, INPUT_MODES, LAYOUT_IDS, LAYOUT_INPUTS, METER_MODES, OPPONENT_MODES, SPEEDS,
  type ArcadeData, type InputMode, type SettingRow, type SpeedId,
} from './data.ts';

export { LAYOUT_IDS, LAYOUT_INPUTS };

export type LayoutId = (typeof LAYOUT_IDS)[number];
export type LayoutInput = (typeof LAYOUT_INPUTS)[number];
/** A map from a key (`KeyboardEvent.code`) to an input. The layouts of the shell have the same shape. */
export type CustomLayout = Readonly<Record<string, LayoutInput>>;

export interface SettingsRecord {
  readonly version: 1;
  readonly keys: { readonly layout: LayoutId | null; readonly custom: CustomLayout | null };
  readonly play: {
    readonly inputMode: InputMode | null;
    readonly speed: SpeedId | null;
    readonly setup: boolean | null;
    readonly turboTicks: number | null;
    readonly turbo2Ticks: number | null;
  };
  readonly game: {
    readonly ticks: number | null;
    readonly opponent: string | null;
    readonly opponentMode: DummyMode | null;
    readonly meterBars: number | null;
    readonly meterMode: MeterMode | null;
  };
  /** A record from before the look settings has no such part. It is the same as a part with no choice. */
  readonly look?: LookChoices;
}

/** The choices for the look. The shell draws with them. */
export interface LookChoices {
  readonly dot: ArcadeData['look']['dot'] | null;
  readonly twos: boolean | null;
  readonly flashes: boolean | null;
}

export type SettingsPart = 'keys' | 'play' | 'game' | 'look';
/** The settings that have a value in the arcade data. The key layout has none: its default is in the code of the shell. */
export type SettingKey = `play.${keyof SettingsRecord['play']}` | `game.${keyof SettingsRecord['game']}` | `look.${keyof LookChoices}`;

export const EMPTY_SETTINGS: SettingsRecord = {
  version: 1,
  keys: { layout: null, custom: null },
  play: { inputMode: null, speed: null, setup: null, turboTicks: null, turbo2Ticks: null },
  game: { ticks: null, opponent: null, opponentMode: null, meterBars: null, meterMode: null },
};

const EMPTY_LOOK: LookChoices = { dot: null, twos: null, flashes: null };

/** What a stored choice must agree with. */
export interface SettingsRules {
  readonly data: ArcadeData;
  readonly fighterIds: readonly string[];
  /** The keys that a layout cannot have. */
  readonly reservedKeys: ReadonlySet<string>;
}

/** The shape of a key code. A browser gives an empty code or `Unidentified` for a key that it does not know. */
const CODE = /^(?!Unidentified$)[A-Za-z0-9]+$/;

/** The keys of the two plane buttons in each preset of the shell. A test compares them with the presets. */
const PLANE_KEYS: Readonly<Record<(typeof PLANE_BUTTONS)[number], string>> = { 'plane-back': 'KeyQ', 'plane-front': 'KeyE' };
/**
 * The keys for a plane button when its own key has another input. PROPOSED: the first five.
 * The other letters come last. More than 14 letters are not reserved, and a full layout has 14 keys, so one letter is always free.
 */
const SPARE_KEYS: readonly string[] = ['KeyF', 'KeyT', 'KeyG', 'KeyH', 'KeyY', ...[...'ABCDEFGHIJKLMNOPQRSTUVWXYZ'].map((letter) => `Key${letter}`)];

/**
 * A stored layout from before the plane buttons, with a free key for each of the two. The keys of the player stay.
 * A layout with one of the two buttons is not an old one, so it stays as it is, and the check judges it.
 */
function withPlaneKeys(layout: CustomLayout, reservedKeys: ReadonlySet<string>): CustomLayout {
  if (PLANE_BUTTONS.some((button) => Object.values(layout).includes(button))) return layout;
  const full: Record<string, LayoutInput> = { ...layout };
  for (const button of PLANE_BUTTONS) {
    const code = [PLANE_KEYS[button], ...SPARE_KEYS].find((key) => full[key] === undefined && !reservedKeys.has(key));
    if (code !== undefined) full[code] = button;
  }
  return full;
}

const HeadSchema = z.looseObject({ version: z.literal(1) });

function partSchemas({ data, fighterIds, reservedKeys }: SettingsRules): { [P in SettingsPart]: z.ZodType<Required<SettingsRecord>[P]> } {
  const oneOf = (list: readonly number[]) => z.number().refine((value) => list.includes(value)).nullable();
  const { gameTicks, meterBars, speedTicks } = data.settings;
  const custom = z.record(z.string().regex(CODE), z.enum(LAYOUT_INPUTS)).transform((layout) => withPlaneKeys(layout, reservedKeys)).refine((layout) => {
    const inputs = Object.values(layout);
    return inputs.length === LAYOUT_INPUTS.length && new Set(inputs).size === inputs.length
      && !Object.keys(layout).some((code) => reservedKeys.has(code));
  });
  return {
    keys: z.strictObject({ layout: z.enum(LAYOUT_IDS).nullable(), custom: custom.nullable() })
      .refine((keys) => keys.layout !== 'custom' || keys.custom !== null),
    play: z.strictObject({
      inputMode: z.enum(INPUT_MODES).nullable(), speed: z.enum(SPEEDS).nullable(), setup: z.boolean().nullable(),
      turboTicks: oneOf(speedTicks), turbo2Ticks: oneOf(speedTicks),
    }),
    game: z.strictObject({
      ticks: oneOf(gameTicks), opponent: z.string().refine((id) => fighterIds.includes(id)).nullable(),
      opponentMode: z.enum(OPPONENT_MODES).nullable(), meterBars: oneOf(meterBars), meterMode: z.enum(METER_MODES).nullable(),
    }),
    look: z.strictObject({ dot: z.literal(DOT_SIZES).nullable(), twos: z.boolean().nullable(), flashes: z.boolean().nullable() }),
  };
}

/** The record of a raw stored value. A bad part becomes empty, and the other parts stay. Another version gives the empty record. */
export function checkSettings(raw: unknown, rules: SettingsRules): SettingsRecord {
  const head = HeadSchema.safeParse(raw);
  if (!head.success) return EMPTY_SETTINGS;
  const schemas = partSchemas(rules);
  const { keys, play, game, look } = head.data;
  return {
    version: 1,
    keys: schemas.keys.safeParse(keys).data ?? EMPTY_SETTINGS.keys,
    play: schemas.play.safeParse(play).data ?? EMPTY_SETTINGS.play,
    game: schemas.game.safeParse(game).data ?? EMPTY_SETTINGS.game,
    ...(look === undefined ? {} : { look: schemas.look.safeParse(look).data ?? EMPTY_LOOK }),
  };
}

/** The arcade data with each choice in its place. A setting of `locked` keeps the value of the data: a URL option gave it. */
export function effectiveData(data: ArcadeData, { play, game, look = EMPTY_LOOK }: SettingsRecord, locked: readonly SettingKey[] = []): ArcadeData {
  const pick = <T>(key: SettingKey, choice: T | null, own: T): T => (choice === null || locked.includes(key) ? own : choice);
  return {
    ...data,
    play: {
      ...data.play,
      inputMode: pick('play.inputMode', play.inputMode, data.play.inputMode),
      speed: pick('play.speed', play.speed, data.play.speed),
      setup: pick('play.setup', play.setup, data.play.setup),
      speeds: {
        ...data.play.speeds,
        turbo: pick('play.turboTicks', play.turboTicks, data.play.speeds.turbo),
        turbo2: pick('play.turbo2Ticks', play.turbo2Ticks, data.play.speeds.turbo2),
      },
    },
    game: {
      ...data.game,
      ticks: pick('game.ticks', game.ticks, data.game.ticks),
      opponent: pick('game.opponent', game.opponent, data.game.opponent),
      opponentMode: pick('game.opponentMode', game.opponentMode, data.game.opponentMode),
      meterBars: pick('game.meterBars', game.meterBars, data.game.meterBars),
      meterMode: pick('game.meterMode', game.meterMode, data.game.meterMode),
    },
    look: {
      dot: pick('look.dot', look.dot, data.look.dot),
      twos: pick('look.twos', look.twos, data.look.twos),
      flashes: pick('look.flashes', look.flashes, data.look.flashes),
    },
  };
}

type Choice = string | number | boolean;
/** The rows of the page GAME SETTINGS that have a choice. */
export type ChoiceRow = Exclude<SettingRow, 'factory-settings'>;

interface RowSetting {
  readonly key: SettingKey;
  /** The value of now. The data has the settings of the player. */
  readonly now: (data: ArcadeData) => Choice;
  readonly choices: (data: ArcadeData, fighterIds: readonly string[]) => readonly Choice[];
}

/** The setting of each row of the page GAME SETTINGS, with its choices in their order. */
export const ROW_SETTINGS: Readonly<Record<ChoiceRow, RowSetting>> = {
  'input-mode': { key: 'play.inputMode', now: (d) => d.play.inputMode, choices: () => INPUT_MODES },
  'game-speed': { key: 'play.speed', now: (d) => d.play.speed, choices: () => SPEEDS },
  'mode-select': { key: 'play.setup', now: (d) => d.play.setup, choices: () => [true, false] },
  'turbo-ticks': { key: 'play.turboTicks', now: (d) => d.play.speeds.turbo, choices: (d) => d.settings.speedTicks },
  'turbo2-ticks': { key: 'play.turbo2Ticks', now: (d) => d.play.speeds.turbo2, choices: (d) => d.settings.speedTicks },
  'game-time': { key: 'game.ticks', now: (d) => d.game.ticks, choices: (d) => d.settings.gameTicks },
  opponent: { key: 'game.opponent', now: (d) => d.game.opponent, choices: (_, fighterIds) => fighterIds },
  'opponent-action': { key: 'game.opponentMode', now: (d) => d.game.opponentMode, choices: () => OPPONENT_MODES },
  'meter-at-start': { key: 'game.meterBars', now: (d) => d.game.meterBars, choices: (d) => d.settings.meterBars },
  'meter-mode': { key: 'game.meterMode', now: (d) => d.game.meterMode, choices: () => METER_MODES },
  'dot-size': { key: 'look.dot', now: (d) => d.look.dot, choices: () => DOT_SIZES },
  'poses-on-twos': { key: 'look.twos', now: (d) => d.look.twos, choices: () => [true, false] },
  'large-flashes': { key: 'look.flashes', now: (d) => d.look.flashes, choices: () => [true, false] },
};

/** The settings with this choice for the row. The choice comes from the list of the row, so it has the right type. */
export function withChoice(settings: SettingsRecord, row: ChoiceRow, choice: Choice): SettingsRecord {
  const [part, name] = ROW_SETTINGS[row].key.split('.') as ['play' | 'game' | 'look', string];
  const now = { look: EMPTY_LOOK, ...settings }[part];
  return { ...settings, [part]: { ...now, [name]: choice } };
}

/** The settings with no choice for the game and for the look. The keys of the player stay. */
export function factorySettings({ keys }: SettingsRecord): SettingsRecord {
  // New objects, so the page saves the parts also when they were empty here: the training room can have put a choice in the store.
  return { version: 1, keys, play: { ...EMPTY_SETTINGS.play }, game: { ...EMPTY_SETTINGS.game }, look: { ...EMPTY_LOOK } };
}

/**
 * The layout with this key for this input. When another input has the key, the two inputs change keys.
 * Null: a layout cannot have the key, so nothing changes.
 */
export function withKey(layout: CustomLayout, input: LayoutInput, code: string, reservedKeys: ReadonlySet<string>): CustomLayout | null {
  const old = Object.keys(layout).find((key) => layout[key] === input);
  if (old === undefined || !CODE.test(code) || reservedKeys.has(code)) return null;
  return Object.fromEntries(Object.entries(layout).map(([key, target]) => {
    if (key === old) return [code, target];
    return [key === code ? old : key, target];
  }));
}

type Keys = SettingsRecord['keys'];

/** The layout after this one, or the one before. `custom` comes only when the player has a custom layout. */
export function layoutAfter(now: LayoutId, { custom }: Keys, move: -1 | 1): LayoutId {
  const ids = LAYOUT_IDS.filter((id) => id !== 'custom' || custom !== null);
  return ids[(ids.indexOf(now) + move + ids.length) % ids.length] ?? now;
}

/**
 * The keys of the settings after the player gives a key to an input. `layout` is the layout of now, and the custom layout starts as its copy.
 * The key that the input has already changes nothing, so it gives the same object. Null: a layout cannot have the key.
 */
export function remapKeys(keys: Keys, layout: CustomLayout, input: LayoutInput, code: string, reservedKeys: ReadonlySet<string>): Keys | null {
  if (layout[code] === input) return keys;
  const custom = withKey(layout, input, code, reservedKeys);
  return custom && { layout: 'custom', custom };
}
