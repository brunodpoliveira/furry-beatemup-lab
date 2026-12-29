// The game speeds: normal, turbo and turbo 2 (GDD, section 4). Pure: the caller gives the data and the frame time.
// A speed gives the core more ticks in one real second. No rule and no value of a move changes.

import { SPEEDS, type ArcadeData, type SpeedId } from '../arcade/index.ts';
import { TICK_HZ } from '../core/index.ts';
import { ticksDue, type TicksDue } from './loop.ts';

/** A speed as a display shows it. */
export interface SpeedStatus {
  readonly name: string;
  /** The ticks in one real second. */
  readonly ticksPerSecond: number;
}

const SPEED_NAMES: Readonly<Record<SpeedId, string>> = { normal: 'NORMAL', turbo: 'TURBO', turbo2: 'TURBO 2' };

/** `speeds` is `play.speeds` of content/arcade.json. */
export function speedStatus(id: SpeedId, speeds: ArcadeData['play']['speeds']): SpeedStatus {
  return { name: SPEED_NAMES[id], ticksPerSecond: speeds[id] };
}

/** The speed that comes after this one. After the last one, the first one comes again. */
export function nextSpeed(id: SpeedId): SpeedId {
  return SPEEDS[(SPEEDS.indexOf(id) + 1) % SPEEDS.length] ?? 'normal';
}

/**
 * The ticks to step in this frame. `accMs` is the game time left from the last frame, and `dtMs` is real time.
 * A clock that stands gives no tick and keeps no time.
 */
export function frameTicks(accMs: number, dtMs: number, ticksPerSecond: number, stands: boolean): TicksDue {
  return stands ? { ticks: 0, accMs: 0 } : ticksDue(accMs, (dtMs * ticksPerSecond) / TICK_HZ);
}
