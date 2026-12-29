// What a view reads from the cabinet state: the data with the settings, the keys, the coin line, the clocks and the best score.
// Nothing here changes the state.

import { TICK_HZ } from '../core/index.ts';
import type { ArcadeData } from './data.ts';
import { selectCount } from './roster.ts';
import { effectiveData, type CustomLayout } from './settings.ts';
import type { ArcadeContext, CabinetState, ScreenOf } from './types.ts';

/** The context with the settings of the player in its data. The cabinet, the screens, the sounds and the checks all use it. */
export function effectiveContext({ settings }: Pick<CabinetState, 'settings'>, ctx: ArcadeContext): ArcadeContext {
  return { ...ctx, data: effectiveData(ctx.data, settings, ctx.locked) };
}

/** The keys of the layout of now. */
export function layoutOf({ settings }: Pick<CabinetState, 'settings'>, { keys }: Pick<ArcadeContext, 'keys'>): CustomLayout {
  const { layout, custom } = settings.keys;
  const id = layout ?? keys.defaultLayout;
  return id === 'custom' ? custom ?? keys.presets[keys.defaultLayout] : keys.presets[id];
}

type Money = Pick<CabinetState, 'record' | 'credits' | 'halves'>;

function coinsPerCredit({ record }: Pick<CabinetState, 'record'>, data: ArcadeData): number {
  return data.coins.modes.find((m) => m.id === record.coinMode)?.coinsPerCredit ?? 0;
}

/** True: a game costs a credit in the coin mode of now. */
export function isPaid(state: Pick<CabinetState, 'record'>, data: ArcadeData): boolean {
  return coinsPerCredit(state, data) > 0;
}

/** True: a credit waits, so the attract mode stays on its title page. */
export function holdsTitle(state: Money, data: ArcadeData): boolean {
  return isPaid(state, data) && state.credits > 0;
}

/** The text of the coin line (docs/ARCADE.md, section 5). */
export function coinLine(state: Money, data: ArcadeData): string {
  const { credits, halves } = state;
  const words = data.words.coinLine;
  if (!isPaid(state, data)) return words.free;
  const line = credits > 0 ? (halves > 0 ? words.startPart : words.start) : halves > 0 ? words.insertPart : words.insert;
  return line.replace('{credits}', String(credits)).replace('{part}', `${halves}/${coinsPerCredit(state, data)}`);
}

/** The coin line blinks. True: it shows on this tick. */
export function coinLineShows(state: Pick<CabinetState, 'tick'>, data: ArcadeData): boolean {
  const { blinkOnTicks, blinkOffTicks } = data.attract;
  return state.tick % (blinkOnTicks + blinkOffTicks) < blinkOnTicks;
}

/** The count of the select screen. */
export function countLeft(screen: ScreenOf<'select'>, ctx: ArcadeContext): number {
  return selectCount(ctx) - Math.floor(screen.ticks / ctx.data.select.countTicks);
}

/** The seconds left of a game, rounded up: 0 shows only when the time is up. */
export function secondsLeft(screen: ScreenOf<'playing'>, data: ArcadeData): number {
  return Math.ceil(Math.max(data.game.ticks - screen.ticks, 0) / TICK_HZ);
}

/** A play time as hours, minutes and seconds: 01:02:03. A part of a second does not count. */
export function playTime(ticks: number): string {
  const seconds = Math.floor(ticks / TICK_HZ);
  return [Math.floor(seconds / 3600), Math.floor(seconds / 60) % 60, seconds % 60].map((part) => String(part).padStart(2, '0')).join(':');
}

/** The best score of the table. */
export function bestOfTable(state: Pick<CabinetState, 'record'>): number {
  return state.record.table[0]?.score ?? 0;
}
