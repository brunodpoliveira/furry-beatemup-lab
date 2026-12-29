// What the training room starts with (GDD, sections 4 and 10). Pure: `main.ts` gives the data and the URL option.

import type { ArcadeData, SpeedId } from '../arcade/index.ts';
import type { Command, GameConfig, InputMode, MeterMode, StepContext } from '../core/index.ts';

export interface TrainingStart {
  readonly inputMode: InputMode;
  readonly meterMode: MeterMode;
  readonly speed: SpeedId;
}

/** The meter mode of the core at the start of a game. */
const CORE_METER_MODE: MeterMode = 'normal';

/**
 * `data` is content/arcade.json. The script of the bot needs the manual inputs and an empty meter, and it plays at normal speed.
 * So its room does not read the data.
 */
export function trainingStart(data: Pick<ArcadeData, 'play'>, bot: boolean): TrainingStart {
  return bot
    ? { inputMode: 'manual', meterMode: CORE_METER_MODE, speed: 'normal' }
    : { inputMode: data.play.inputMode, meterMode: 'refill', speed: data.play.speed };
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
