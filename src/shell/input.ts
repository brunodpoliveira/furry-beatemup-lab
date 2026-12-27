// The keyboard and gamepad mapping. Pure: no DOM and no clock, so the real-input driver (M4) plays through it.
// `gamepad.ts` reads the browser and gives plain records to this file.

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

/** A plain copy of one controller. `axes` and `pressed` use the indices of the standard mapping of the Gamepad API. */
export interface GamepadRecord {
  readonly axes: readonly number[];
  readonly pressed: readonly boolean[];
}

/** A stick axis counts from this value. Below it, the axis is 0. */
export const STICK_DEAD_ZONE = 0.5;

/** The gamepad layout of GDD section 4, by the button index of the standard mapping. The names are the Xbox names. */
export const PADMAP: readonly { readonly index: number; readonly name: string; readonly target: StickKey | Button }[] = [
  { index: 2, name: 'X', target: 'lp' }, { index: 3, name: 'Y', target: 'mp' }, { index: 5, name: 'RB', target: 'hp' },
  { index: 0, name: 'A', target: 'lk' }, { index: 1, name: 'B', target: 'mk' }, { index: 7, name: 'RT', target: 'hk' },
  { index: 4, name: 'LB', target: 'jump' }, { index: 6, name: 'LT', target: 'guard' },
  { index: 12, name: 'D-pad up', target: 'up' }, { index: 13, name: 'D-pad down', target: 'down' },
  { index: 14, name: 'D-pad left', target: 'left' }, { index: 15, name: 'D-pad right', target: 'right' },
];

function axisSign(value = 0): Sign {
  if (value >= STICK_DEAD_ZONE) return 1;
  return value <= -STICK_DEAD_ZONE ? -1 : 0;
}

/** The held input for one controller. The D-pad wins over the left stick when it is not at 0. */
export function inputFromGamepad(pad: GamepadRecord): InputState {
  let x = 0;
  let z = 0;
  let buttons = 0;
  for (const { index, target } of PADMAP) {
    if (pad.pressed[index] !== true) continue;
    if (target === 'left') x -= 1;
    else if (target === 'right') x += 1;
    else if (target === 'up') z -= 1;
    else if (target === 'down') z += 1;
    else buttons |= buttonBit(target);
  }
  if (x === 0 && z === 0) return { x: axisSign(pad.axes[0]), z: axisSign(pad.axes[1]), buttons };
  return { x: x as Sign, z: z as Sign, buttons };
}

/** Joins the two devices: the buttons of both, and the stick of the keyboard when it is not at 0. */
export function joinInputs(keyboard: InputState, gamepad: InputState): InputState {
  const stick = keyboard.x !== 0 || keyboard.z !== 0 ? keyboard : gamepad;
  return { x: stick.x, z: stick.z, buttons: keyboard.buttons | gamepad.buttons };
}

/** The controller layout as text for the page. */
export function gamepadLayoutText(): string {
  const names = (...targets: Button[]): string => targets.map((t) => PADMAP.find((p) => p.target === t)?.name ?? '?').join(' ');
  return `move left stick or D-pad   punch ${names('lp', 'mp', 'hp')}   kick ${names('lk', 'mk', 'hk')}`
    + `\njump ${names('jump')}   guard + lock ${names('guard')}`;
}

export function sameInput(a: InputState, b: InputState): boolean {
  return a.x === b.x && a.z === b.z && a.buttons === b.buttons;
}

/** The `input` command for a fighter, or null when the held input did not change. */
export function inputCommand(fighter: number, before: InputState, now: InputState): Command | null {
  return sameInput(before, now) ? null : { kind: 'input', fighter, x: now.x, z: now.z, buttons: now.buttons };
}
