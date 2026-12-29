// What the training room starts with, and what its keys save (GDD, sections 4 and 10).
// Pure: `main.ts` gives the data, the settings record, the store and the URL option.

import { effectiveData, type ArcadeData, type CustomLayout, type LayoutId, type SettingsRecord, type SpeedId } from '../arcade/index.ts';
import type { Command, GameConfig, InputMode, MeterMode, StepContext } from '../core/index.ts';
import type { ShellOptions } from './hook.ts';
import { DEFAULT_LAYOUT, LAYOUTS, nextLayout, type KeyLayout } from './input.ts';
import { lookWith, type LookSettings } from './look/settings.ts';
import type { SettingsStore } from './settings-store.ts';

export interface TrainingStart {
  readonly layout: LayoutId;
  /** The custom layout of the record, also while another layout plays. */
  readonly custom: CustomLayout | null;
  readonly inputMode: InputMode;
  readonly meterMode: MeterMode;
  readonly speed: SpeedId;
  /** The ticks in one real second, for each speed. */
  readonly speeds: ArcadeData['play']['speeds'];
}

/** The meter mode of the core at the start of a game. */
const CORE_METER_MODE: MeterMode = 'normal';

/**
 * `data` is content/arcade.json, and `record` has the choices of the player. The script of the bot needs the keys of `classic`,
 * the manual inputs and an empty meter, and it plays at normal speed. So its room reads no choice.
 */
export function trainingStart(data: ArcadeData, record: SettingsRecord, bot: boolean): TrainingStart {
  if (bot) return { layout: 'classic', custom: null, inputMode: 'manual', meterMode: CORE_METER_MODE, speed: 'normal', speeds: data.play.speeds };
  const { inputMode, speed, speeds } = effectiveData(data, record).play;
  return { layout: record.keys.layout ?? DEFAULT_LAYOUT, custom: record.keys.custom, inputMode, meterMode: 'refill', speed, speeds };
}

/** The look of the room. An option of the address wins over the record. The room of the bot reads no choice, as in `trainingStart`. */
export function trainingLook(data: ArcadeData, record: SettingsRecord, options: Pick<ShellOptions, 'bot' | keyof LookSettings>): LookSettings {
  return lookWith(options.bot ? data.look : effectiveData(data, record).look, options);
}

/** The layout after this one: `arrows`, `classic`, then `custom` if there is one. */
export function nextTrainingLayout(id: LayoutId, custom: CustomLayout | null): LayoutId {
  if (id === 'custom') return DEFAULT_LAYOUT;
  return id === 'classic' && custom !== null ? 'custom' : nextLayout(id);
}

/** The keys of a layout. */
export function layoutKeys(id: LayoutId, custom: CustomLayout | null): KeyLayout {
  return id === 'custom' ? custom ?? LAYOUTS[DEFAULT_LAYOUT] : LAYOUTS[id];
}

/** Saves the layout. A custom layout in the store stays, also when the other page changed it after the start of this page. */
export function saveLayout(store: SettingsStore, layout: LayoutId, custom: CustomLayout | null): void {
  store.savePart('keys', { layout, custom: store.load().keys.custom ?? custom });
}

/** Saves the input mode or the speed. The other choices of the part `play` stay as the store has them. */
export function savePlay(store: SettingsStore, choice: Partial<Pick<SettingsRecord['play'], 'inputMode' | 'speed'>>): void {
  store.savePart('play', { ...store.load().play, ...choice });
}

/** The values for the game config. A meter that fills again also starts full. */
export function startConfig({ inputMode, meterMode }: TrainingStart, ctx: StepContext): Pick<GameConfig, 'playerInputMode' | 'playerMeter'> {
  const { bars, barPoints } = ctx.content.rules.meter;
  return { playerInputMode: inputMode, playerMeter: meterMode === 'refill' ? bars * barPoints : 0 };
}

/** The commands of the first tick. The game config has no meter mode. */
export function startCommands({ meterMode }: TrainingStart): Command[] {
  return meterMode === CORE_METER_MODE ? [] : [{ kind: 'set-meter-mode', mode: meterMode }];
}
