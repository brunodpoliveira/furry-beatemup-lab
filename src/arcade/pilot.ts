// The demo pilot: the real-input bot that plays the fight of the attract mode (docs/ARCADE.md, section 7).
// It stands outside the cabinet, because a bot is not plain data.

import type { Command, InputState, StepContext } from '../core/index.ts';
import { keyFrameCommands, makeKeyPlayer, type KeyPlayer } from '../drivers/index.ts';
import type { CabinetEvent, CabinetState } from './types.ts';

export interface DemoPilot {
  /** The commands for the next tick. Call it one time for each tick, with the state before that tick. */
  commands(state: CabinetState): readonly Command[];
  /** Reads the cabinet events of the tick. Each `demo_started` gives a new bot with the seed of that demo. */
  note(events: readonly CabinetEvent[]): void;
}

export function makeDemoPilot(ctx: StepContext): DemoPilot {
  let bot: KeyPlayer | null = null;
  let held: InputState = { x: 0, z: 0, buttons: 0 };
  return {
    commands({ screen }) {
      if (!bot || screen.phase !== 'attract' || !screen.fight) return [];
      const result = keyFrameCommands(bot.next(screen.fight, ctx), held, screen.fight);
      held = result.held;
      return result.commands;
    },
    note(events) {
      for (const event of events) {
        if (event.name !== 'demo_started') continue;
        // The combos come first, so each demo shows one before its page ends.
        bot = makeKeyPlayer(event.detail.seed, true);
        held = { x: 0, z: 0, buttons: 0 };
      }
    },
  };
}
