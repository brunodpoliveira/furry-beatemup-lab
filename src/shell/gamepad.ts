// Reads the controller of the browser. `input.ts` holds the mapping.

import type { InputState } from '../core/index.ts';
import { inputFromGamepad, PAD_GUARD, PADMAP } from './input.ts';

/** The part of the browser `Gamepad` that the reader uses. */
export interface PadSource {
  readonly index: number;
  readonly id: string;
  readonly connected: boolean;
  readonly mapping: string;
  readonly axes: readonly number[];
  readonly buttons: readonly { readonly pressed: boolean }[];
}

export interface PadReading {
  /** ready: a controller plays. unknown: a controller is connected, but the browser has no standard mapping for it. */
  readonly status: 'none' | 'ready' | 'unknown';
  readonly input: InputState;
}

/** The places of the game buttons on the controller. The D-pad is not one of them. */
const GAME_BUTTONS: readonly number[] = PADMAP.filter(({ target }) => !['left', 'right', 'up', 'down'].includes(target)).map(({ index }) => index);

const NO_INPUT: InputState = { x: 0, z: 0, buttons: 0 };

function browserPads(): readonly (PadSource | null)[] {
  // A page that is not in a secure context can have no Gamepad API.
  return typeof navigator.getGamepads === 'function' ? navigator.getGamepads() : [];
}

/**
 * Makes the reader. Call it one time for each frame.
 * It uses the first connected controller with the standard mapping.
 * A button that is already down when a controller starts to play counts only after its release.
 * So a controller that comes back in the middle of a hold makes no press.
 * After LB and RB were down together, one of them gives a plane bit only after its release. So the end of a guard changes no plane.
 */
export function createGamepadReader(pads: () => readonly (PadSource | null)[] = browserPads): () => PadReading {
  let current: string | null = null;
  /** The buttons that were down when the controller started to play. They wait for their release. */
  let ignored: readonly number[] = [];
  /** The buttons of the last guard that are still down. They give no plane bit before their release. */
  let guarded: readonly number[] = [];

  return () => {
    const connected = pads().filter((p): p is PadSource => p !== null && p.connected);
    const pad = connected.find((p) => p.mapping === 'standard');
    if (!pad) {
      current = null;
      return { status: connected.length > 0 ? 'unknown' : 'none', input: NO_INPUT };
    }
    const isDown = (i: number): boolean => pad.buttons[i]?.pressed === true;
    const key = `${pad.index} ${pad.id}`;
    ignored = (key === current ? ignored : GAME_BUTTONS).filter(isDown);
    guarded = (key === current ? guarded : []).filter(isDown);
    current = key;
    const counts = (i: number): boolean => isDown(i) && !ignored.includes(i);
    const guards = PAD_GUARD.indices.every(counts);
    if (guards) guarded = PAD_GUARD.indices;
    const pressed = pad.buttons.map((_, i) => counts(i) && (guards || !guarded.includes(i)));
    return { status: 'ready', input: inputFromGamepad({ axes: pad.axes, pressed }) };
  };
}
