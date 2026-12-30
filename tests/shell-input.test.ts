import { describe, expect, it } from 'vitest';
import { createGamepadReader, type PadSource } from '../src/shell/gamepad.ts';
import { FIGHTER_KEYS, fighterKeyCommand, trainingKeyCommand } from '../src/drivers/index.ts';
import { fighterErrors, parseShellOptions } from '../src/shell/hook.ts';
import {
  buttonBit, DEFAULT_LAYOUT, gamepadLayoutText, inputCommand, inputFromGamepad, inputFromKeys, joinInputs, keyLabel, KEYMAP, keyNames, LAYOUTS,
  nextLayout, PADMAP, RESERVED_KEYS, type GamepadRecord,
} from '../src/shell/input.ts';
import { MAX_TICKS_PER_FRAME, TICK_MS, ticksDue } from '../src/shell/loop.ts';
import { BUTTON_ORDER, createGame, DUMMY, PLAYER, type InputState } from '../src/core/index.ts';
import { testContext, testFighter } from './helpers/bundle.ts';

describe('the keyboard mapping', () => {
  it('has one key for each stick direction and each button', () => {
    const targets = Object.values(KEYMAP);
    expect(new Set(targets).size).toBe(targets.length);
    for (const b of BUTTON_ORDER) expect(targets).toContain(b);
    for (const d of ['left', 'right', 'up', 'down']) expect(targets).toContain(d);
  });

  it('gives the stick and the button mask', () => {
    expect(inputFromKeys(new Set(['KeyD', 'KeyS', 'KeyU', 'ShiftLeft']))).toEqual({ x: 1, z: 1, buttons: buttonBit('lp') | buttonBit('guard') });
    expect(inputFromKeys(new Set())).toEqual({ x: 0, z: 0, buttons: 0 });
  });

  it('gives 0 for two opposite directions', () => {
    expect(inputFromKeys(new Set(['KeyA', 'KeyD', 'KeyW', 'KeyS']))).toEqual({ x: 0, z: 0, buttons: 0 });
  });

  it('ignores a key that is not in the layout', () => {
    expect(inputFromKeys(new Set(['KeyT', 'F5']))).toEqual({ x: 0, z: 0, buttons: 0 });
  });

  it.each(Object.entries(LAYOUTS))('gives only bit 8 for Q alone and only bit 9 for E alone in the layout %s', (_, layout) => {
    expect(inputFromKeys(new Set(['KeyQ']), layout)).toEqual({ x: 0, z: 0, buttons: 1 << 8 });
    expect(inputFromKeys(new Set(['KeyE']), layout)).toEqual({ x: 0, z: 0, buttons: 1 << 9 });
    expect([buttonBit('plane-back'), buttonBit('plane-front')]).toEqual([1 << 8, 1 << 9]);
    expect(['KeyQ', 'KeyE'].filter((code) => RESERVED_KEYS.has(code))).toEqual([]);
    expect(layout.Space).toBe('jump');
  });

  it('makes a command only when the held input changes', () => {
    const a = inputFromKeys(new Set(['KeyD']));
    expect(inputCommand(0, a, a)).toBeNull();
    expect(inputCommand(0, { x: 0, z: 0, buttons: 0 }, a)).toEqual({ kind: 'input', fighter: 0, x: 1, z: 0, buttons: 0 });
  });
});

describe('the key layouts', () => {
  const inputs = [...BUTTON_ORDER, 'left', 'right', 'up', 'down'].sort();

  it('has the old layout as the preset classic, and starts with arrows', () => {
    expect(LAYOUTS.classic).toBe(KEYMAP);
    expect(DEFAULT_LAYOUT).toBe('arrows');
    expect(nextLayout('arrows')).toBe('classic');
    expect(nextLayout('classic')).toBe('arrows');
  });

  it.each(Object.entries(LAYOUTS))('%s has 14 keys, one for each input, and no reserved key', (_, layout) => {
    expect(Object.keys(layout)).toHaveLength(14);
    expect(Object.values(layout).sort()).toEqual(inputs);
    expect(Object.keys(layout).filter((code) => RESERVED_KEYS.has(code))).toEqual([]);
  });

  it('gives each key of arrows its input', () => {
    expect(LAYOUTS.arrows).toEqual({
      ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right',
      KeyA: 'lp', KeyS: 'mp', KeyD: 'hp', KeyZ: 'lk', KeyX: 'mk', KeyC: 'hk', Space: 'jump', ShiftLeft: 'guard',
      KeyQ: 'plane-back', KeyE: 'plane-front',
    });
  });

  it('reads the same keys by the layout, and by classic with no layout', () => {
    const keys = new Set(['ArrowRight', 'KeyA']);
    expect(inputFromKeys(keys, LAYOUTS.arrows)).toEqual({ x: 1, z: 0, buttons: buttonBit('lp') });
    expect(inputFromKeys(keys)).toEqual({ x: -1, z: 0, buttons: 0 });
  });

  it('reserves the keys of the pages, the browser and the system', () => {
    const codes = [
      'Enter', 'KeyP', 'KeyN', 'KeyV', 'KeyB', 'KeyR', 'KeyM', 'Minus', 'Equal', 'BracketLeft', 'BracketRight', 'Digit0', 'Digit1', 'Digit9', 'F1', 'F2', 'F12',
      'Escape', 'Tab', 'MetaLeft', 'MetaRight', 'ContextMenu', 'ControlLeft', 'ControlRight', 'AltLeft', 'AltRight',
      'CapsLock', 'NumLock', 'ScrollLock', ...Object.keys(FIGHTER_KEYS),
    ];
    expect(codes.filter((code) => !RESERVED_KEYS.has(code))).toEqual([]);
  });

  it.each([
    ['KeyA', 'A'], ['Digit7', '7'], ['Numpad4', 'NUM 4'], ['ArrowUp', '↑'], ['ArrowDown', '↓'], ['ArrowLeft', '←'], ['ArrowRight', '→'],
    ['Space', 'SPACE'], ['ShiftLeft', 'SHIFT'], ['ShiftRight', 'R SHIFT'], ['Comma', 'COMMA'], ['Semicolon', 'SEMICOL'],
  ])('names the key %s as %s', (code, name) => {
    expect(keyLabel(code)).toBe(name);
  });

  it('names the keys of some inputs', () => {
    expect(keyNames(LAYOUTS.arrows, 'up', 'lp', 'guard')).toBe('↑ A SHIFT');
    expect(keyNames({}, 'up')).toBe('?');
  });
});

/** A record of the standard mapping: 4 axes and 17 buttons. */
function record(down: readonly number[] = [], axes: readonly number[] = [0, 0, 0, 0]): GamepadRecord {
  return { axes, pressed: Array.from({ length: 17 }, (_, i) => down.includes(i)) };
}

const NONE: InputState = { x: 0, z: 0, buttons: 0 };

describe('the gamepad mapping', () => {
  it('has one button for each stick direction and each game button, but the guard is a chord', () => {
    const targets = PADMAP.map((p) => p.target);
    expect(new Set(targets).size).toBe(targets.length);
    expect(new Set(PADMAP.map((p) => p.index)).size).toBe(PADMAP.length);
    expect(targets).not.toContain('guard');
    expect(new Set([...targets, 'guard'])).toEqual(new Set(Object.values(KEYMAP)));
  });

  it.each([
    [2, 'lp'], [3, 'mp'], [6, 'hp'], [0, 'lk'], [1, 'mk'], [7, 'hk'], [10, 'jump'], [4, 'plane-back'], [5, 'plane-front'],
  ] as const)('maps the pad button %i to %s', (index, button) => {
    expect(inputFromGamepad(record([index]))).toEqual({ x: 0, z: 0, buttons: buttonBit(button) });
  });

  it('gives the guard and no plane for the two shoulder buttons together', () => {
    expect(inputFromGamepad(record([4, 5]))).toEqual({ x: 0, z: 0, buttons: buttonBit('guard') });
    expect(inputFromGamepad(record([4, 5, 3, 13]))).toEqual({ x: 0, z: 1, buttons: buttonBit('guard') | buttonBit('mp') });
  });

  it('gives the stick from the D-pad', () => {
    expect(inputFromGamepad(record([12]))).toEqual({ x: 0, z: -1, buttons: 0 });
    expect(inputFromGamepad(record([13, 15]))).toEqual({ x: 1, z: 1, buttons: 0 });
    expect(inputFromGamepad(record([14]))).toEqual({ x: -1, z: 0, buttons: 0 });
  });

  it('gives the stick from the left stick, with a dead zone of 0.5', () => {
    expect(inputFromGamepad(record([], [0.49, -0.49]))).toEqual(NONE);
    expect(inputFromGamepad(record([], [0.5, -0.5]))).toEqual({ x: 1, z: -1, buttons: 0 });
    expect(inputFromGamepad(record([], [-0.71, 0.71]))).toEqual({ x: -1, z: 1, buttons: 0 });
  });

  it('uses the D-pad when both the D-pad and the left stick are away from 0', () => {
    expect(inputFromGamepad(record([14], [1, 1]))).toEqual({ x: -1, z: 0, buttons: 0 });
  });

  it('ignores the right stick and the buttons with no game function', () => {
    expect(inputFromGamepad(record([8, 9, 11, 16],[0, 0, 1, -1]))).toEqual(NONE);
  });

  it('gives no input for a record with no axes and no buttons', () => {
    expect(inputFromGamepad({ axes: [], pressed: [] })).toEqual(NONE);
  });

  it('shows the layout of the map as text', () => {
    expect(gamepadLayoutText()).toBe('move left stick or D-pad   punch X Y LT   kick A B RT\n'
      + 'jump up or LS   crouch down   plane LB RB   guard + lock LB+RB');
  });
});

describe('the keyboard and the gamepad together', () => {
  it('joins the buttons with OR', () => {
    const joined = joinInputs(inputFromKeys(new Set(['KeyU'])), inputFromGamepad(record([2, 4, 5])));
    expect(joined.buttons).toBe(buttonBit('lp') | buttonBit('guard'));
  });

  it('takes the whole stick of the device that is not at 0, and the keyboard wins', () => {
    const right = inputFromGamepad(record([15]));
    expect(joinInputs(NONE, right)).toEqual({ x: 1, z: 0, buttons: 0 });
    expect(joinInputs(inputFromKeys(new Set(['KeyA'])), right)).toEqual({ x: -1, z: 0, buttons: 0 });
    expect(joinInputs(inputFromKeys(new Set(['KeyW'])), right)).toEqual({ x: 0, z: -1, buttons: 0 });
  });

  it('makes no command when a hold moves between the keyboard and the gamepad', () => {
    const key = inputFromKeys(new Set(['KeyD', 'KeyU']));
    const pad = inputFromGamepad(record([2, 15]));
    const first = joinInputs(key, NONE);
    expect(inputCommand(0, NONE, first)).not.toBeNull();
    for (const next of [joinInputs(key, pad), joinInputs(NONE, pad)]) expect(inputCommand(0, first, next)).toBeNull();
  });
});

describe('the gamepad reader', () => {
  type Frame = readonly (PadSource | null)[];

  function source(down: readonly number[], change: Partial<PadSource> = {}): PadSource {
    const { axes, pressed } = record(down);
    return { index: 0, id: 'pad', connected: true, mapping: 'standard', axes, buttons: pressed.map((p) => ({ pressed: p })), ...change };
  }

  /** One reading for each frame, all from one reader. */
  function play(...frames: Frame[]) {
    let now: Frame = [];
    const read = createGamepadReader(() => now);
    return frames.map((frame) => {
      now = frame;
      return read();
    });
  }

  const lp = buttonBit('lp');

  it('gives no input with no controller, also after a controller goes away in a hold', () => {
    expect(play([null, null], [source([])], [source([2, 15])], [null])).toEqual([
      { status: 'none', input: NONE },
      { status: 'ready', input: NONE },
      { status: 'ready', input: { x: 1, z: 0, buttons: lp } },
      { status: 'none', input: NONE },
    ]);
  });

  it('makes no press for a button that is down when the controller comes back, until its release', () => {
    const readings = play([source([])], [source([2])], [null], [source([2])], [source([2, 3])], [source([])], [source([2])]);
    expect(readings.map((r) => r.input.buttons)).toEqual([0, lp, 0, 0, buttonBit('mp'), 0, lp]);
  });

  it('makes no press when a second controller with a held button takes over', () => {
    const second = (down: readonly number[]): PadSource => source(down, { index: 1 });
    const readings = play([source([]), second([0])], [source([2]), second([0])], [null, second([0])], [null, second([])], [null, second([0])]);
    expect(readings.map((r) => r.input.buttons)).toEqual([0, lp, 0, 0, buttonBit('lk')]);
  });

  it('does not play a controller with no standard mapping, and uses the next one', () => {
    const other = source([2], { mapping: '' });
    expect(play([other])).toEqual([{ status: 'unknown', input: NONE }]);
    expect(play([other, source([15], { index: 1 })])).toEqual([{ status: 'ready', input: { x: 1, z: 0, buttons: 0 } }]);
  });

  it('ignores a controller that is not connected', () => {
    expect(play([source([2], { connected: false })])).toEqual([{ status: 'none', input: NONE }]);
  });
});

describe('the URL options', () => {
  it('has defaults', () => {
    expect(parseShellOptions('')).toEqual({ seed: 1, skip: 0, pause: false, boxes: false, hud: true, bot: false, greybox: false, shake: 100, sound: true, volume: 70, p1: 'fox', p2: 'dummy', dot: null, twos: null, flashes: null });
  });

  it('reads each option', () => {
    expect(parseShellOptions('?seed=7&skip=120&pause=1&boxes=1&hud=0&bot=1&greybox=1&shake=50&sound=0&volume=35&p1=slime&p2=quad&dot=3&twos=0&flashes=0'))
      .toEqual({ seed: 7, skip: 120, pause: true, boxes: true, hud: false, bot: true, greybox: true, shake: 50, sound: false, volume: 35, p1: 'slime', p2: 'quad', dot: 3, twos: false, flashes: false });
  });

  it('ignores a value that is not a number', () => {
    expect(parseShellOptions('?seed=abc&skip=-5').seed).toBe(1);
    expect(parseShellOptions('?seed=abc&skip=-5').skip).toBe(0);
    expect(parseShellOptions('?shake=abc').shake).toBe(100);
    expect(parseShellOptions('?shake=-5').shake).toBe(100);
  });

  it('keeps the shake from 0 to 200 percent', () => {
    expect(parseShellOptions('?shake=0').shake).toBe(0);
    expect(parseShellOptions('?shake=200').shake).toBe(200);
    expect(parseShellOptions('?shake=900').shake).toBe(200);
  });

  it('keeps the volume from 0 to 100 percent', () => {
    expect(parseShellOptions('?volume=0').volume).toBe(0);
    expect(parseShellOptions('?volume=900').volume).toBe(100);
    expect(parseShellOptions('?volume=loud').volume).toBe(70);
  });

  it('gives an error for each fighter id that does not exist, with the ids that exist', () => {
    const ids = ['fox', 'dummy', 'slime'];
    expect(fighterErrors({ p1: 'slime', p2: 'fox' }, ids)).toEqual([]);
    expect(fighterErrors({ p1: 'nobody', p2: 'dummy' }, ids)).toEqual(['p1=nobody: there is no fighter with this id. Use one of: fox, dummy, slime']);
    expect(fighterErrors({ p1: '', p2: 'Slime' }, ids).map((e) => e.split(':')[0])).toEqual(['p1=', 'p2=Slime']);
  });
});

describe('the two keys of the dummy settings', () => {
  it('are reserved, so no layout can take them from the training room', () => {
    const state = createGame({ seed: 1 }, testContext());
    const codes = ['BracketLeft', 'BracketRight'];
    expect(codes.map((code) => trainingKeyCommand(code, new Set(), state)?.kind)).toEqual(['set-dummy-plane', 'set-dummy-height']);
    expect(codes.filter((code) => !RESERVED_KEYS.has(code))).toEqual([]);
  });
});

describe('the fighter keys', () => {
  const ctx = testContext({ fighters: [testFighter('fox'), testFighter('dummy'), testFighter('third')] });
  const state = createGame({ seed: 1 }, ctx);

  it('are free: no game key and no other training key uses them', () => {
    for (const code of Object.keys(FIGHTER_KEYS)) {
      expect(KEYMAP).not.toHaveProperty(code);
      expect(trainingKeyCommand(code, new Set([code]), state)).toBeNull();
    }
    expect(fighterKeyCommand('Digit1', state, ctx)).toBeNull();
  });

  it('take the next fighter for their own place, and the first one after the last one', () => {
    expect(fighterKeyCommand('Digit5', state, ctx)).toEqual({ kind: 'select-fighter', fighter: PLAYER, fighterId: 'dummy' });
    expect(fighterKeyCommand('Digit6', state, ctx)).toEqual({ kind: 'select-fighter', fighter: DUMMY, fighterId: 'third' });
    const last = createGame({ seed: 1, playerFighter: 'third' }, ctx);
    expect(fighterKeyCommand('Digit5', last, ctx)).toEqual({ kind: 'select-fighter', fighter: PLAYER, fighterId: 'fox' });
  });
});

describe('the fixed clock', () => {
  it('gives one tick for one 60 Hz frame', () => {
    expect(ticksDue(0, TICK_MS).ticks).toBe(1);
  });

  it('carries the rest of the time', () => {
    const a = ticksDue(0, 10);
    expect(a.ticks).toBe(0);
    expect(ticksDue(a.accMs, 10).ticks).toBe(1);
  });

  it('has a cap for a long frame', () => {
    expect(ticksDue(0, 5000)).toEqual({ ticks: MAX_TICKS_PER_FRAME, accMs: 0 });
  });
});
