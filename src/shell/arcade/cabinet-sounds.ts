// The sounds of the cabinet: which sound starts on a tick, and the recipe of each one. `cabinet-sound.ts` plays them. Pure.
// The recipes are our own. No sample, and no sound of a real machine or of another game.

import {
  countLeft, effectiveContext, secondsLeft, setupCountLeft,
  type ArcadeContext, type ArcadeData, type CabinetEvent, type CabinetState, type KeyRules, type SettingKey,
} from '../../arcade/index.ts';
import { TICK_HZ, type StepContext } from '../../core/index.ts';
import { DEFAULT_LAYOUT, LAYOUTS, RESERVED_KEYS } from '../input.ts';
import { SOUND_NAMES, type Layer } from '../sound-cues.ts';

export const CABINET_SOUNDS = ['coin', 'start', 'cursor', 'take', 'count', 'clock', 'time-up', 'game-over', 'letter', 'row-ok', 'refused'] as const;
export type CabinetSoundName = (typeof CABINET_SOUNDS)[number];

const KEY_RULES: KeyRules = { presets: LAYOUTS, defaultLayout: DEFAULT_LAYOUT, reserved: RESERVED_KEYS };

/**
 * The context of the cabinet. The page and `pnpm fb arcade` both make it here, so both have the same key layouts and the same sound test:
 * each sound of the game, then each sound of the cabinet. `gameSounds` is for the tests. `locked` names the settings that a URL option gives.
 */
export function makeArcadeContext(
  data: ArcadeData, core: StepContext, gameSounds: readonly string[] = SOUND_NAMES, locked: readonly SettingKey[] = [],
): ArcadeContext {
  return { data, core, sounds: [...gameSounds, ...CABINET_SOUNDS], keys: KEY_RULES, locked };
}

/** The last counts of the select screen and of the setup step that have a sound. */
export const LOUD_COUNTS = 5;
/** The last seconds of the game that have a sound. */
export const LOUD_SECONDS = 10;

function eventSound(event: CabinetEvent): CabinetSoundName | null {
  switch (event.name) {
    case 'coin_in': return 'coin';
    case 'cursor_moved':
    case 'setup_changed': return 'cursor';
    // The page MOVE LIST opens or closes. A page of the service menu has the same sound.
    case 'list_changed': return 'take';
    // With no setup step, the two events come on one tick and give one sound.
    case 'fighter_taken':
    case 'game_started': return 'take';
    case 'service_row':
      // The sound test plays its own sound.
      if (event.detail.row === 'sound-test') return null;
      return event.detail.value === 'refused' ? 'refused' : 'take';
    case 'initial_taken': return 'letter';
    case 'selftest_row': return 'row-ok';
    case 'time_up': return 'time-up';
    case 'phase_changed':
      if (event.detail.to === 'gameover') return 'game-over';
      return event.detail.to === 'select' ? 'start' : null;
    default: return null;
  }
}

/** The sounds that start on this tick. `state` is the state after the tick. Two events with the same sound give it one time. */
export function cabinetSounds(events: readonly CabinetEvent[], state: CabinetState, ctx: ArcadeContext): CabinetSoundName[] {
  const { data } = effectiveContext(state, ctx);
  const names = new Set<CabinetSoundName>();
  for (const event of events) {
    const name = eventSound(event);
    if (name) names.add(name);
  }
  const { screen } = state;
  if (screen.phase === 'select' && screen.ticks % data.select.countTicks === 0 && countLeft(screen, ctx) <= LOUD_COUNTS) names.add('count');
  if (screen.phase === 'setup' && screen.ticks % data.select.countTicks === 0 && setupCountLeft(screen.ticks, data) <= LOUD_COUNTS) names.add('count');
  if (screen.phase === 'playing' && !screen.timeUp && (data.game.ticks - screen.ticks) % TICK_HZ === 0 && secondsLeft(screen, data) <= LOUD_SECONDS) {
    names.add('clock');
  }
  return [...names];
}

/** True: the clock of the game stood in the step from `before` to `now`, because of the move list. Then no sound of the clock plays. */
export function clockStood(before: Pick<CabinetState, 'screen'>, now: Pick<CabinetState, 'screen'>): boolean {
  return before.screen.phase === 'playing' && now.screen.phase === 'playing' && before.screen.ticks === now.screen.ticks;
}

/** A part of a cabinet sound: a plain wave. */
export type Tone = Pick<Layer, 'from' | 'to' | 'peak' | 'delay' | 'attack' | 'decay'> & { readonly source: Exclude<Layer['source'], 'noise'> };

export const CABINET_RECIPES: Readonly<Record<CabinetSoundName, readonly Tone[]>> = {
  // A small clink, then a warm note that goes up.
  coin: [
    { source: 'triangle', from: 2350, to: 2100, peak: 0.3, attack: 0.001, decay: 0.05 },
    { source: 'square', from: 415, to: 622, peak: 0.16, delay: 0.05, attack: 0.004, decay: 0.3 },
    { source: 'sine', from: 830, to: 1244, peak: 0.25, delay: 0.05, attack: 0.004, decay: 0.36 },
  ],
  // Three steps up with a low note under them.
  start: [
    { source: 'square', from: 294, to: 294, peak: 0.18, attack: 0.002, decay: 0.1 },
    { source: 'square', from: 440, to: 440, peak: 0.18, delay: 0.09, attack: 0.002, decay: 0.1 },
    { source: 'square', from: 698, to: 698, peak: 0.18, delay: 0.18, attack: 0.002, decay: 0.32 },
    { source: 'triangle', from: 147, to: 147, peak: 0.4, attack: 0.002, decay: 0.45 },
  ],
  cursor: [{ source: 'square', from: 520, to: 610, peak: 0.13, attack: 0.001, decay: 0.045 }],
  take: [
    { source: 'square', from: 370, to: 740, peak: 0.18, attack: 0.002, decay: 0.16 },
    { source: 'triangle', from: 185, to: 92, peak: 0.45, attack: 0.002, decay: 0.24 },
  ],
  count: [{ source: 'triangle', from: 660, to: 640, peak: 0.45, attack: 0.002, decay: 0.12 }],
  clock: [
    { source: 'square', from: 880, to: 870, peak: 0.14, attack: 0.001, decay: 0.06 },
    { source: 'triangle', from: 440, to: 430, peak: 0.3, attack: 0.001, decay: 0.09 },
  ],
  // Two long horn notes.
  'time-up': [
    { source: 'sawtooth', from: 349, to: 345, peak: 0.2, attack: 0.01, decay: 0.3 },
    { source: 'sawtooth', from: 262, to: 175, peak: 0.24, delay: 0.32, attack: 0.01, decay: 0.75 },
    { source: 'sine', from: 87, to: 65, peak: 0.45, delay: 0.32, attack: 0.01, decay: 0.75 },
  ],
  // Four notes down.
  'game-over': [
    { source: 'triangle', from: 494, to: 490, peak: 0.4, attack: 0.004, decay: 0.3 },
    { source: 'triangle', from: 415, to: 411, peak: 0.4, delay: 0.28, attack: 0.004, decay: 0.3 },
    { source: 'triangle', from: 330, to: 326, peak: 0.4, delay: 0.56, attack: 0.004, decay: 0.3 },
    { source: 'triangle', from: 233, to: 116, peak: 0.45, delay: 0.84, attack: 0.004, decay: 0.9 },
  ],
  letter: [
    { source: 'square', from: 587, to: 587, peak: 0.15, attack: 0.001, decay: 0.06 },
    { source: 'square', from: 784, to: 784, peak: 0.15, delay: 0.06, attack: 0.001, decay: 0.12 },
  ],
  'row-ok': [{ source: 'sine', from: 1050, to: 1050, peak: 0.3, attack: 0.002, decay: 0.09 }],
  // A short, low buzz that goes down.
  refused: [
    { source: 'square', from: 139, to: 104, peak: 0.16, attack: 0.002, decay: 0.13 },
    { source: 'triangle', from: 69, to: 52, peak: 0.45, attack: 0.002, decay: 0.15 },
  ],
};
