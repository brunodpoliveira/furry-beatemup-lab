// Reads the controller of the browser. `input.ts` holds the mapping.

import type { InputState } from '../core/index.ts';
import { inputFromGamepad } from './input.ts';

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
 */
export function createGamepadReader(pads: () => readonly (PadSource | null)[] = browserPads): () => PadReading {
  let current: string | null = null;
  let ignored = 0; // The buttons that wait for their release.

  return () => {
    const connected = pads().filter((p): p is PadSource => p !== null && p.connected);
    const pad = connected.find((p) => p.mapping === 'standard');
    if (!pad) {
      current = null;
      return { status: connected.length > 0 ? 'unknown' : 'none', input: NO_INPUT };
    }
    const input = inputFromGamepad({ axes: pad.axes, pressed: pad.buttons.map((b) => b.pressed) });
    const key = `${pad.index} ${pad.id}`;
    ignored = key === current ? ignored & input.buttons : input.buttons;
    current = key;
    return { status: 'ready', input: { ...input, buttons: input.buttons & ~ignored } };
  };
}
