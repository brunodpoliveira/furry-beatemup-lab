import { describe, expect, it } from 'vitest';
import { parseShellOptions } from '../src/shell/hook.ts';
import { buttonBit, inputCommand, inputFromKeys, KEYMAP } from '../src/shell/input.ts';
import { MAX_TICKS_PER_FRAME, TICK_MS, ticksDue } from '../src/shell/loop.ts';
import { BUTTON_ORDER } from '../src/core/index.ts';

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
    expect(inputFromKeys(new Set(['KeyQ', 'F5']))).toEqual({ x: 0, z: 0, buttons: 0 });
  });

  it('makes a command only when the held input changes', () => {
    const a = inputFromKeys(new Set(['KeyD']));
    expect(inputCommand(0, a, a)).toBeNull();
    expect(inputCommand(0, { x: 0, z: 0, buttons: 0 }, a)).toEqual({ kind: 'input', fighter: 0, x: 1, z: 0, buttons: 0 });
  });
});

describe('the URL options', () => {
  it('has defaults', () => {
    expect(parseShellOptions('')).toEqual({ seed: 1, skip: 0, pause: false, boxes: false, hud: true, bot: false, greybox: false });
  });

  it('reads each option', () => {
    expect(parseShellOptions('?seed=7&skip=120&pause=1&boxes=1&hud=0&bot=1&greybox=1'))
      .toEqual({ seed: 7, skip: 120, pause: true, boxes: true, hud: false, bot: true, greybox: true });
  });

  it('ignores a value that is not a number', () => {
    expect(parseShellOptions('?seed=abc&skip=-5').seed).toBe(1);
    expect(parseShellOptions('?seed=abc&skip=-5').skip).toBe(0);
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
