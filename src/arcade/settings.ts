// The settings record: the values that the player changed (docs/ARCADE.md, section 21).
// Pure: a caller reads the store and gives the raw value. `null` means the value of content/arcade.json.

import { z } from 'zod';
import { BUTTONS } from '../content/schema.ts';
import type { DummyMode, MeterMode } from '../core/index.ts';
import { INPUT_MODES, METER_MODES, OPPONENT_MODES, SPEEDS, type ArcadeData, type InputMode, type SpeedId } from './data.ts';

export const LAYOUT_IDS = ['arrows', 'classic', 'custom'] as const;
/** The 12 inputs of a key layout, in their order on a page. */
export const LAYOUT_INPUTS = ['up', 'down', 'left', 'right', ...BUTTONS] as const;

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
}

export type SettingsPart = 'keys' | 'play' | 'game';
/** The settings that have a value in the arcade data. The key layout has none: its default is in the code of the shell. */
export type SettingKey = `play.${keyof SettingsRecord['play']}` | `game.${keyof SettingsRecord['game']}`;

export const EMPTY_SETTINGS: SettingsRecord = {
  version: 1,
  keys: { layout: null, custom: null },
  play: { inputMode: null, speed: null, setup: null, turboTicks: null, turbo2Ticks: null },
  game: { ticks: null, opponent: null, opponentMode: null, meterBars: null, meterMode: null },
};

/** What a stored choice must agree with. */
export interface SettingsRules {
  readonly data: ArcadeData;
  readonly fighterIds: readonly string[];
  /** The keys that a layout cannot have. */
  readonly reservedKeys: ReadonlySet<string>;
}

/** The shape of a key code. A browser gives an empty code for a key that it does not know. */
const CODE = /^[A-Za-z0-9]+$/;

const HeadSchema = z.looseObject({ version: z.literal(1) });

function partSchemas({ data, fighterIds, reservedKeys }: SettingsRules): { [P in SettingsPart]: z.ZodType<SettingsRecord[P]> } {
  const oneOf = (list: readonly number[]) => z.number().refine((value) => list.includes(value)).nullable();
  const { gameTicks, meterBars, speedTicks } = data.settings;
  const custom = z.record(z.string().regex(CODE), z.enum(LAYOUT_INPUTS)).refine((layout) => {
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
  };
}

/** The record of a raw stored value. A bad part becomes empty, and the other parts stay. Another version gives the empty record. */
export function checkSettings(raw: unknown, rules: SettingsRules): SettingsRecord {
  const head = HeadSchema.safeParse(raw);
  if (!head.success) return EMPTY_SETTINGS;
  const schemas = partSchemas(rules);
  const { keys, play, game } = head.data;
  return {
    version: 1,
    keys: schemas.keys.safeParse(keys).data ?? EMPTY_SETTINGS.keys,
    play: schemas.play.safeParse(play).data ?? EMPTY_SETTINGS.play,
    game: schemas.game.safeParse(game).data ?? EMPTY_SETTINGS.game,
  };
}

/** The arcade data with each choice in its place. A setting of `locked` keeps the value of the data: a URL option gave it. */
export function effectiveData(data: ArcadeData, { play, game }: SettingsRecord, locked: readonly SettingKey[] = []): ArcadeData {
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
  };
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
