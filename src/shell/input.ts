// The keyboard and gamepad mapping. Pure: no DOM and no clock, so the real-input driver (M4) plays through it.
// The lead wrote the keyboard part with the M3 skeleton. Task 0201 adds the gamepad.

import type { Button } from '../content/schema.ts';
import { BUTTON_ORDER, type Command, type InputState, type Sign } from '../core/index.ts';

export type StickKey = 'left' | 'right' | 'up' | 'down';

/** The keyboard layout of GDD section 4, by `KeyboardEvent.code`. */
export const KEYMAP: Readonly<Record<string, StickKey | Button>> = {
  KeyA: 'left', KeyD: 'right', KeyW: 'up', KeyS: 'down',
  KeyU: 'lp', KeyI: 'mp', KeyO: 'hp',
  KeyJ: 'lk', KeyK: 'mk', KeyL: 'hk',
  Space: 'jump', ShiftLeft: 'guard',
};

export function buttonBit(button: Button): number {
  return 1 << BUTTON_ORDER.indexOf(button);
}

/** The held input for a set of key codes. Left and right together give 0, and so do up and down. */
export function inputFromKeys(codes: ReadonlySet<string>): InputState {
  let x = 0;
  let z = 0;
  let buttons = 0;
  for (const code of codes) {
    const key = KEYMAP[code];
    if (key === undefined) continue;
    if (key === 'left') x -= 1;
    else if (key === 'right') x += 1;
    else if (key === 'up') z -= 1;
    else if (key === 'down') z += 1;
    else buttons |= buttonBit(key);
  }
  return { x: x as Sign, z: z as Sign, buttons };
}

export function sameInput(a: InputState, b: InputState): boolean {
  return a.x === b.x && a.z === b.z && a.buttons === b.buttons;
}

/** The `input` command for a fighter, or null when the held input did not change. */
export function inputCommand(fighter: number, before: InputState, now: InputState): Command | null {
  return sameInput(before, now) ? null : { kind: 'input', fighter, x: now.x, z: now.z, buttons: now.buttons };
}
