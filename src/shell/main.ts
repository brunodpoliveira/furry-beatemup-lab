// The browser entry: the requestAnimationFrame loop, the keyboard, the controller and the test hook.
// The core steps at a fixed 60 Hz. A key change applies at the next tick.

import { createGame, DUMMY, makeContext, PLAYER, step, type Command, type DummyMode, type GameState, type InputState } from '../core/index.ts';
import { loadContent } from './content.ts';
import { createEffects } from './effects.ts';
import { createGamepadReader, type PadReading } from './gamepad.ts';
import { parseShellOptions, recordFrame, type ShellHook } from './hook.ts';
import { createHud } from './hud.ts';
import { gamepadLayoutText, inputCommand, inputFromKeys, joinInputs, KEYMAP } from './input.ts';
import { ticksDue } from './loop.ts';
import { createView } from './view.ts';

const options = parseShellOptions(window.location.search);
const hook: ShellHook = { ready: false, tick: 0, statuses: [], frameMs: [], errors: [] };
window.__fb = hook;

const canvas = document.querySelector<HTMLCanvasElement>('#view');
const hudRoot = document.querySelector<HTMLElement>('#hud');
if (!canvas || !hudRoot) throw new Error('the page has no #view canvas or no #hud element');

const DUMMY_MODES: readonly DummyMode[] = ['stand', 'jump', 'guard-all', 'guard-after-first'];

function showErrors(root: HTMLElement, lines: readonly string[]): void {
  const el = document.createElement('div');
  el.className = 'panel tl';
  el.textContent = ['The content check is DIRTY. Run: pnpm fb content-check', ...lines].join('\n');
  root.appendChild(el);
}

/** The panel under the clock. It shows only while a controller is connected. */
function createPadPanel(root: HTMLElement): (status: PadReading['status']) => void {
  const el = document.createElement('div');
  el.className = 'panel tc';
  el.style.cssText = 'top: 52px; font-size: 12px; display: none;';
  root.appendChild(el);
  let shown: PadReading['status'] = 'none';
  return (status) => {
    if (status === shown) return;
    shown = status;
    el.style.display = status === 'none' ? 'none' : '';
    el.textContent = status === 'ready'
      ? `CONTROLLER (Xbox names)\n${gamepadLayoutText()}`
      : 'CONTROLLER\nThis browser has no standard mapping for it. Use the keyboard.';
  };
}

const loaded = loadContent();
if (!loaded.bundle) {
  hook.errors.push(...loaded.problems.map((p) => `${p.file}: ${p.message}`));
  showErrors(hudRoot, hook.errors);
  hook.ready = true;
} else {
  start(loaded.bundle, canvas, hudRoot);
}

function start(bundle: NonNullable<typeof loaded.bundle>, view3d: HTMLCanvasElement, hudEl: HTMLElement): void {
  const ctx = makeContext(bundle);
  const view = createView(view3d, ctx, { boxes: options.boxes });
  const hud = createHud(hudEl, ctx, options.hud);
  const effects = createEffects(view.scene, ctx);
  const showPad = createPadPanel(hudEl);
  const readPad = createGamepadReader();

  let state: GameState = createGame({ seed: options.seed }, ctx);
  let held: InputState = { x: 0, z: 0, buttons: 0 };
  let pending: Command[] = [];
  let paused = options.pause;
  let boxes = options.boxes;
  let accMs = 0;
  let lastTime: number | null = null;
  const keys = new Set<string>();
  let pad: PadReading = readPad();

  function tick(commands: readonly Command[]): void {
    const result = step(state, commands, ctx);
    state = result.state;
    hud.note(result.events, state);
    effects.note(result.events, state);
  }

  // The URL option `skip=N`: N ticks with no input before the first frame.
  for (let i = 0; i < options.skip; i++) tick([]);

  function oneTick(): void {
    const now = joinInputs(inputFromKeys(keys), pad.input);
    const change = inputCommand(PLAYER, held, now);
    held = now;
    const commands = change ? [...pending, change] : pending;
    pending = [];
    tick(commands);
  }

  /** Keys of the training room that are not game inputs. */
  function trainingKey(code: string): boolean {
    switch (code) {
      case 'KeyB': boxes = !boxes; view.setBoxes(boxes); return true;
      case 'KeyP': paused = !paused; return true;
      case 'KeyN': if (paused) oneTick(); return true;
      case 'KeyR': pending.push({ kind: 'training-reset', dummyPlace: keys.has('ShiftLeft') ? 'wall' : 'center' }); return true;
      case 'KeyM': pending.push({ kind: 'set-meter-mode', mode: state.training.meterMode === 'normal' ? 'refill' : 'normal' }); return true;
      case 'Digit1': case 'Digit2': case 'Digit3': case 'Digit4': {
        const mode = DUMMY_MODES[Number(code.slice(5)) - 1];
        if (mode) pending.push({ kind: 'set-dummy-mode', mode });
        return true;
      }
      default: return false;
    }
  }

  window.addEventListener('keydown', (e) => {
    if (e.repeat) {
      if (KEYMAP[e.code] !== undefined) e.preventDefault();
      return;
    }
    if (KEYMAP[e.code] !== undefined) {
      keys.add(e.code);
      e.preventDefault();
    } else if (trainingKey(e.code)) {
      e.preventDefault();
    }
  });
  window.addEventListener('keyup', (e) => {
    keys.delete(e.code);
  });
  // A key that is still down when the page loses the focus never sends keyup.
  window.addEventListener('blur', () => keys.clear());

  function fit(): void {
    view.resize(view3d.clientWidth, view3d.clientHeight);
  }
  window.addEventListener('resize', fit);
  fit();

  function frame(time: number): void {
    const t0 = performance.now();
    const dt = lastTime === null ? 0 : time - lastTime;
    lastTime = time;
    pad = readPad();
    showPad(pad.status);
    if (!paused) {
      const due = ticksDue(accMs, dt);
      accMs = due.accMs;
      for (let i = 0; i < due.ticks; i++) oneTick();
    } else {
      accMs = 0;
    }
    effects.draw(state.tick);
    view.draw(state);
    hud.draw(state, boxes, paused);
    recordFrame(hook, performance.now() - t0);
    hook.tick = state.tick;
    hook.statuses = [state.fighters[PLAYER]?.status ?? 'neutral', state.fighters[DUMMY]?.status ?? 'neutral'];
    hook.ready = true;
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}
