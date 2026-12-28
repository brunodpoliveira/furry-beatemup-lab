// Reads the controller for the cabinet: the game controls with the reader of the training room, and START and COIN.

import type { InputState } from '../../core/index.ts';
import { createGamepadReader, type PadSource } from '../gamepad.ts';
import { CABINET_PADMAP, type CabinetButton, type CabinetButtons } from './keys.ts';

export type CabinetPad = InputState & CabinetButtons & {
  /** True: a controller plays. */
  readonly ready: boolean;
};

function browserPads(): readonly (PadSource | null)[] {
  // A page that is not in a secure context can have no Gamepad API.
  return typeof navigator.getGamepads === 'function' ? navigator.getGamepads() : [];
}

/**
 * Makes the reader. Call it one time for each frame. START and COIN follow the rule of `createGamepadReader`:
 * a button that is already down when a controller starts to play counts only after its release.
 */
export function createCabinetPad(pads: () => readonly (PadSource | null)[] = browserPads): () => CabinetPad {
  let frame: readonly (PadSource | null)[] = [];
  const readGame = createGamepadReader(() => frame);
  let current: string | null = null;
  let ignored = new Set<number>();

  return () => {
    frame = pads();
    const { input, status } = readGame();
    const pad = frame.find((p) => p?.connected && p.mapping === 'standard');
    const key = pad ? `${pad.index} ${pad.id}` : null;
    const down = Object.keys(CABINET_PADMAP).map(Number).filter((i) => pad?.buttons[i]?.pressed);
    ignored = new Set(key === current ? down.filter((i) => ignored.has(i)) : down);
    current = key;
    const holds = (button: CabinetButton): boolean => down.some((i) => CABINET_PADMAP[i] === button && !ignored.has(i));
    return { ...input, start: holds('start'), coin: holds('coin'), service: holds('service'), ready: status === 'ready' };
  };
}

/** True: a button went down between two readings. The browser permits sound after one. */
export function padPressed(before: CabinetPad, now: CabinetPad): boolean {
  return (now.buttons & ~before.buttons) !== 0 || (now.start && !before.start) || (now.coin && !before.coin);
}
