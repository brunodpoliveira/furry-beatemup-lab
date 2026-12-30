// The keyboard and gamepad mapping. Pure: no DOM and no clock, so the real-input driver (M4) plays through it.
// `gamepad.ts` reads the browser and gives plain records to this file.

import type { Button } from '../content/schema.ts';
import { BUTTON_ORDER, type Command, type InputState, type Sign } from '../core/index.ts';

export type StickKey = 'left' | 'right' | 'up' | 'down';

/** A map from a key (`KeyboardEvent.code`) to an input. */
export type KeyLayout = Readonly<Record<string, StickKey | Button>>;

/** The preset `classic` of GDD section 4. The bots play with it, so `inputFromKeys` uses it when it gets no layout. */
export const KEYMAP: KeyLayout = {
  KeyA: 'left', KeyD: 'right', KeyW: 'up', KeyS: 'down',
  KeyU: 'lp', KeyI: 'mp', KeyO: 'hp',
  KeyJ: 'lk', KeyK: 'mk', KeyL: 'hk',
  Space: 'jump', ShiftLeft: 'guard',
  KeyQ: 'plane-back', KeyE: 'plane-front',
};

export type PresetId = 'arrows' | 'classic';

/** The layouts that come with the game. */
export const LAYOUTS: Readonly<Record<PresetId, KeyLayout>> = {
  arrows: {
    ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down',
    KeyA: 'lp', KeyS: 'mp', KeyD: 'hp',
    KeyZ: 'lk', KeyX: 'mk', KeyC: 'hk',
    Space: 'jump', ShiftLeft: 'guard',
    KeyQ: 'plane-back', KeyE: 'plane-front',
  },
  classic: KEYMAP,
};

/** The layout of a page at its start. */
export const DEFAULT_LAYOUT: PresetId = 'arrows';

/** The preset that comes after this one. After the last one, the first one comes again. */
export function nextLayout(id: PresetId): PresetId {
  return id === 'arrows' ? 'classic' : 'arrows';
}

/** The keys that a layout cannot have: the pages, the browser or the system use them. */
export const RESERVED_KEYS: ReadonlySet<string> = new Set([
  'Enter', 'KeyP', 'KeyN', 'KeyV', 'KeyB', 'KeyR', 'KeyM', 'Minus', 'Equal', 'BracketLeft', 'BracketRight',
  ...Array.from({ length: 10 }, (_, i) => `Digit${i}`),
  ...Array.from({ length: 12 }, (_, i) => `F${i + 1}`),
  'Escape', 'Tab', 'MetaLeft', 'MetaRight', 'ContextMenu',
  'ControlLeft', 'ControlRight', 'AltLeft', 'AltRight',
  'CapsLock', 'NumLock', 'ScrollLock',
]);

const KEY_LABELS: Readonly<Record<string, string>> = {
  ArrowUp: '↑', ArrowDown: '↓', ArrowLeft: '←', ArrowRight: '→', Space: 'SPACE', ShiftLeft: 'SHIFT', ShiftRight: 'R SHIFT',
};

/** The name of a key on a screen. It is the name of the key place on a US keyboard. */
export function keyLabel(code: string): string {
  const named = KEY_LABELS[code];
  if (named !== undefined) return named;
  const [, kind, name] = /^(Key|Digit|Numpad)([A-Z]|\d)$/.exec(code) ?? [];
  if (name === undefined) return code.toUpperCase().slice(0, 7);
  return kind === 'Numpad' ? `NUM ${name}` : name;
}

/** The names of the keys of some inputs, with a space between them. */
export function keyNames(layout: KeyLayout, ...targets: readonly (StickKey | Button)[]): string {
  return targets.map((target) => {
    const code = Object.keys(layout).find((key) => layout[key] === target);
    return code === undefined ? '?' : keyLabel(code);
  }).join(' ');
}

export function buttonBit(button: Button): number {
  return 1 << BUTTON_ORDER.indexOf(button);
}

/** The held input for a set of key codes. Left and right together give 0, and so do up and down. */
export function inputFromKeys(codes: ReadonlySet<string>, layout: KeyLayout = KEYMAP): InputState {
  let x = 0;
  let z = 0;
  let buttons = 0;
  for (const code of codes) {
    const key = layout[code];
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

/**
 * The gamepad layout, by the button index of the standard mapping. The names are the Xbox names.
 * LB and RB as the plane buttons are canon (`docs/RULINGS.md`, round 24). Each other row is a proposal, not confirmed by Bruno.
 * The guard has no button of its own: see `PAD_GUARD`.
 */
export const PADMAP: readonly { readonly index: number; readonly name: string; readonly target: StickKey | Button }[] = [
  { index: 2, name: 'X', target: 'lp' }, { index: 3, name: 'Y', target: 'mp' }, { index: 6, name: 'LT', target: 'hp' },
  { index: 0, name: 'A', target: 'lk' }, { index: 1, name: 'B', target: 'mk' }, { index: 7, name: 'RT', target: 'hk' },
  { index: 4, name: 'LB', target: 'plane-back' }, { index: 5, name: 'RB', target: 'plane-front' }, { index: 10, name: 'LS', target: 'jump' },
  { index: 12, name: 'D-pad up', target: 'up' }, { index: 13, name: 'D-pad down', target: 'down' },
  { index: 14, name: 'D-pad left', target: 'left' }, { index: 15, name: 'D-pad right', target: 'right' },
];

/** The guard is a chord: LB and RB together. Proposal, not confirmed by Bruno. */
export const PAD_GUARD: { readonly indices: readonly number[]; readonly name: string } = { indices: [4, 5], name: 'LB+RB' };

/** The name of the button of a controller, or of the chord, that gives an input. */
export function padButtonName(target: StickKey | Button): string {
  return target === 'guard' ? PAD_GUARD.name : PADMAP.find((p) => p.target === target)?.name ?? '?';
}

function axisSign(value = 0): Sign {
  if (value >= STICK_DEAD_ZONE) return 1;
  return value <= -STICK_DEAD_ZONE ? -1 : 0;
}

/**
 * The held input for one controller. The D-pad wins over the left stick when it is not at 0.
 * The two buttons of the guard together give the guard bit and no plane bit.
 */
export function inputFromGamepad(pad: GamepadRecord): InputState {
  const guards = PAD_GUARD.indices.every((i) => pad.pressed[i] === true);
  let x = 0;
  let z = 0;
  let buttons = guards ? buttonBit('guard') : 0;
  for (const { index, target } of PADMAP) {
    if (pad.pressed[index] !== true || (guards && PAD_GUARD.indices.includes(index))) continue;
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
  const names = (...targets: Button[]): string => targets.map(padButtonName).join(' ');
  return `move left stick or D-pad   punch ${names('lp', 'mp', 'hp')}   kick ${names('lk', 'mk', 'hk')}`
    + `\njump up or ${names('jump')}   crouch down   plane ${names('plane-back', 'plane-front')}   guard + lock ${names('guard')}`;
}

export function sameInput(a: InputState, b: InputState): boolean {
  return a.x === b.x && a.z === b.z && a.buttons === b.buttons;
}

/** The `input` command for a fighter, or null when the held input did not change. */
export function inputCommand(fighter: number, before: InputState, now: InputState): Command | null {
  return sameInput(before, now) ? null : { kind: 'input', fighter, x: now.x, z: now.z, buttons: now.buttons };
}
