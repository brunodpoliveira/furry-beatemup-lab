// How fast the page steps the cabinet (docs/ARCADE.md, section 23). Pure.

import type { ArcadeData, CabinetState } from '../../arcade/index.ts';
import { TICK_HZ } from '../../core/index.ts';

/**
 * The ticks of the cabinet in one real second: the speed of the game while its clock counts, and 60 in each other case.
 * The clock stands at TIME UP and while the move list shows. `data` has the settings of the player (`effectiveContext`).
 */
export function loopTicks({ screen }: Pick<CabinetState, 'screen'>, { play }: Pick<ArcadeData, 'play'>): number {
  return screen.phase === 'playing' && !screen.timeUp && !screen.list ? play.speeds[screen.speed] : TICK_HZ;
}

/** True: the clock of the game stood in the step from `before` to `now`, because of the move list. Then no sound of the clock plays. */
export function clockStood(before: Pick<CabinetState, 'screen'>, now: Pick<CabinetState, 'screen'>): boolean {
  return before.screen.phase === 'playing' && now.screen.phase === 'playing' && before.screen.ticks === now.screen.ticks;
}
