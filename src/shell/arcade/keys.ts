// The controls of the cabinet: the game controls of the training room and START, COIN and SERVICE (docs/ARCADE.md, section 4).
// Pure: the page gives a set of key codes, or the pressed buttons of a controller.

import type { HeldInput } from '../../arcade/index.ts';
import type { InputState } from '../../core/index.ts';
import { inputFromKeys, joinInputs, KEYMAP, type KeyLayout } from '../input.ts';

export type CabinetButton = 'start' | 'coin' | 'service';
export type CabinetButtons = Readonly<Record<CabinetButton, boolean>>;

/** The buttons of the cabinet, by `KeyboardEvent.code`. */
export const CABINET_KEYMAP: Readonly<Record<string, CabinetButton>> = {
  Enter: 'start', Digit1: 'start', Digit5: 'coin', F2: 'service',
};

/** The buttons of the cabinet on a controller, by the index of the standard mapping. */
export const CABINET_PADMAP: Readonly<Record<number, CabinetButton>> = { 9: 'start', 8: 'coin' };

/** True: the cabinet uses this key, so the browser must not. */
export function isCabinetKey(code: string, layout: KeyLayout = KEYMAP): boolean {
  return layout[code] !== undefined || CABINET_KEYMAP[code] !== undefined;
}

const NO_PAD: InputState & CabinetButtons = { x: 0, z: 0, buttons: 0, start: false, coin: false, service: false };

/** The held input of the cabinet for a set of key codes and a controller. */
export function cabinetInput(codes: ReadonlySet<string>, pad: InputState & CabinetButtons = NO_PAD, layout: KeyLayout = KEYMAP): HeldInput {
  const down = (button: CabinetButton): boolean => pad[button] || [...codes].some((code) => CABINET_KEYMAP[code] === button);
  return { ...joinInputs(inputFromKeys(codes, layout), pad), start: down('start'), coin: down('coin'), service: down('service') };
}

/** The new keys of the page, for the page CONTROLS of the service menu. */
export interface KeyFeed {
  /** A `keydown` of the browser. A held key gives more of them, with `repeat`. */
  down(event: { readonly code: string; readonly repeat: boolean }): void;
  /** The first new key since the last call, or null. Call it one time for each tick. The other new keys of that time do not count. */
  take(): string | null;
  clear(): void;
}

export function createKeyFeed(): KeyFeed {
  let first: string | null = null;
  return {
    down({ code, repeat }) {
      if (!repeat) first ??= code;
    },
    take() {
      const key = first;
      first = null;
      return key;
    },
    clear() {
      first = null;
    },
  };
}
