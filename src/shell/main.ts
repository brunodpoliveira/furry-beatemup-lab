// The browser entry: the requestAnimationFrame loop, the keyboard, the controller and the test hook.
// One tick is always 1/60 of a game second, and the game speed sets the ticks in one real second. A key change applies at the next tick.

import arcadeJson from '../../content/arcade.json';
import { checkArcade, type ArcadeData, type LayoutId } from '../arcade/index.ts';
import { createGame, DUMMY, makeContext, PLAYER, step, type Command, type GameConfig, type GameState, type InputState } from '../core/index.ts';
import { fighterKeyCommand, keyFrameCommands, makeKeyPlayer, trainingKeyCommand, type KeyPlayer } from '../drivers/keys.ts';
import { withOpponent } from '../drivers/signature.ts';
import { createPoseClock } from './anim/pose-clock.ts';
import { loadContent } from './content.ts';
import { createEffects } from './effects.ts';
import { createFeel } from './feel.ts';
import { createGamepadReader, type PadReading } from './gamepad.ts';
import { fighterErrors, parseShellOptions, recordFrame, type ShellHook } from './hook.ts';
import { createHud } from './hud.ts';
import { gamepadLayoutText, inputCommand, inputFromKeys, joinInputs, RESERVED_KEYS, type KeyLayout } from './input.ts';
import { layoutNames, PAD_NAMES, type ButtonNames } from './move-list.ts';
import { createMovePanel } from './move-panel.ts';
import { createSettingsStore } from './settings-store.ts';
import { beamPan, soundCues } from './sound-cues.ts';
import { createSound } from './sound.ts';
import { frameTicks, nextSpeed, speedStatus } from './speed.ts';
import { layoutKeys, nextTrainingLayout, saveLayout, savePlay, startCommands, startConfig, trainingLook, trainingStart } from './training-settings.ts';
import { createView } from './view.ts';

const options = parseShellOptions(window.location.search);
/** The URL option `mass=N`: the points of mass of the player. Null: the start points of the data. Proposal, not confirmed by Bruno. */
const startPoints = /^\d{1,9}$/.exec(new URLSearchParams(window.location.search).get('mass') ?? '')?.[0] ?? null;
const hook: ShellHook = { ready: false, tick: 0, statuses: [], frameMs: [], sounds: 0, errors: [] };
window.__fb = hook;

const canvas = document.querySelector<HTMLCanvasElement>('#view');
const hudRoot = document.querySelector<HTMLElement>('#hud');
if (!canvas || !hudRoot) throw new Error('the page has no #view canvas or no #hud element');

/** Shows the errors on the page and in the hook. The game does not start. */
function stop(root: HTMLElement, title: string, lines: readonly string[]): void {
  const el = document.createElement('div');
  el.className = 'panel tl';
  el.textContent = [title, ...lines].join('\n');
  root.appendChild(el);
  hook.errors.push(...lines);
  hook.ready = true;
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
const arcade = loaded.bundle ? checkArcade(arcadeJson, loaded.bundle) : null;
const wrongFighters = fighterErrors(options, loaded.bundle?.fighters.map((f) => f.id) ?? []);
if (!loaded.bundle) {
  stop(hudRoot, 'The content check is DIRTY. Run: pnpm fb content-check', loaded.problems.map((p) => `${p.file}: ${p.message}`));
} else if (!arcade?.value) {
  stop(hudRoot, 'The content check is DIRTY. Run: pnpm fb content-check', (arcade?.problems ?? []).map((p) => `arcade.json: ${p}`));
} else if (wrongFighters.length > 0) {
  stop(hudRoot, 'The page address has a wrong fighter.', wrongFighters);
} else {
  start(loaded.bundle, arcade.value, canvas, hudRoot);
}

function start(bundle: NonNullable<typeof loaded.bundle>, arcadeData: ArcadeData, view3d: HTMLCanvasElement, hudEl: HTMLElement): void {
  const ctx = makeContext(bundle);
  const settings = createSettingsStore(() => window.localStorage, {
    data: arcadeData, fighterIds: bundle.fighters.map((f) => f.id), reservedKeys: RESERVED_KEYS,
  });
  const record = settings.load();
  const look = trainingLook(arcadeData, record, options);
  const poses = createPoseClock(look.twos);
  const view = createView(view3d, ctx, { boxes: options.boxes, look, poses });
  const hud = createHud(hudEl, ctx, options.hud);
  const effects = createEffects(view.scene, ctx);
  const movePanel = createMovePanel(hudEl, ctx);
  const showPad = createPadPanel(hudEl);
  const readPad = createGamepadReader();

  const first = trainingStart(arcadeData, record, options.bot);
  const config: GameConfig = { seed: options.seed, playerFighter: options.p1, dummyFighter: options.p2, ...startConfig(first, ctx) };
  // The bot plays the dummy too, when the style of `p1` needs an opponent that attacks.
  let state: GameState = createGame(options.bot ? withOpponent(config, ctx) : config, ctx);
  const feel = createFeel(ctx, state, options.shake, look.flashes);
  const sound = createSound({ on: options.sound, volume: options.volume });
  /** True for the ticks of the URL option `skip`. They play no sound. */
  let skipping = true;
  let held: InputState = { x: 0, z: 0, buttons: 0 };
  /** The commands of the next tick, before the change of the held input. */
  let pending: Command[] = [
    ...startCommands(first),
    // The core keeps the points under the maximum, and it rejects the command for a fighter with no mass data. The bot does not get it.
    ...(startPoints === null ? [] : [{ kind: 'set-mass', fighter: PLAYER, mass: Number(startPoints) } as const]),
  ];
  let paused = options.pause;
  let boxes = options.boxes;
  let speed = first.speed;
  /** The game time that carries to the next frame. */
  let accMs = 0;
  let lastTime: number | null = null;
  /** True until the models of the two first fighters are there, or did not load. The clock stands until then. */
  let starting = true;
  const keys = new Set<string>();
  /** The key layout of now, its keys and their names. */
  let layout: LayoutId = first.layout;
  let layoutMap: KeyLayout = layoutKeys(layout, first.custom);
  let keyboardNames: ButtonNames = layoutNames(layoutMap);
  let pad: PadReading = readPad();
  /** The URL option `bot=1`: the real-input driver plays in place of the keyboard. It reads its script from the style of `p1`. */
  const bot = options.bot ? makeKeyPlayer(options.seed) : null;

  function tick(commands: readonly Command[]): void {
    const result = step(state, commands, ctx);
    state = result.state;
    poses.note(state);
    hud.note(result.events, state);
    const cues = feel.note(result.events, state);
    effects.note(result.events, state, cues);
    sound.note(soundCues(result.events, cues, state, ctx, skipping), skipping ? null : beamPan(state, ctx));
  }

  // The URL option `skip=N`: N ticks before the first frame. With `bot=1` the bot plays them. Without it, they have only the commands of the start.
  for (let i = 0; i < options.skip; i++) {
    if (bot) botTick(bot);
    else {
      tick(pending);
      pending = [];
    }
  }
  skipping = false;

  /** One tick with the keys of the bot. The keyboard and the controller do not count, so a run is the same each time. */
  function botTick(player: KeyPlayer): void {
    const next = keyFrameCommands(player.next(state, ctx), held, state);
    held = next.held;
    tick(next.commands);
  }

  function oneTick(): void {
    if (bot) return botTick(bot);
    const now = joinInputs(inputFromKeys(keys, layoutMap), pad.input);
    const change = inputCommand(PLAYER, held, now);
    held = now;
    const commands = change ? [...pending, change] : pending;
    pending = [];
    tick(commands);
  }

  /** A held key can have another input in the new layout. So each held key stops, and it counts again after a new press. */
  function changeLayout(): void {
    layout = nextTrainingLayout(layout, first.custom);
    layoutMap = layoutKeys(layout, first.custom);
    keyboardNames = layoutNames(layoutMap);
    keys.clear();
    saveLayout(settings, layout, first.custom);
  }

  function changeSpeed(): void {
    speed = nextSpeed(speed);
    savePlay(settings, { speed });
  }

  /** Keys of the training room that are not game inputs. `shift` is true while a Shift key is down. */
  function trainingKey(code: string, shift: boolean): boolean {
    switch (code) {
      case 'KeyB': boxes = !boxes; view.setBoxes(boxes); return true;
      case 'KeyP': paused = !paused; return true;
      case 'KeyN': if (paused) oneTick(); return true;
      case 'KeyV': sound.toggle(); return true;
      case 'Digit0': if (!bot) changeLayout(); return true;
      case 'Digit8': if (!bot) changeSpeed(); return true;
      case 'Digit9': movePanel.next(); return true;
      default: {
        // Shift+R does not depend on the guard key of the layout.
        const command = trainingKeyCommand(code, new Set(shift ? ['ShiftLeft'] : []), state) ?? fighterKeyCommand(code, state, ctx);
        // The bot has its own training keys. One more command would break its script.
        if (command && !bot) {
          pending.push(command);
          if (command.kind === 'set-input-mode') savePlay(settings, { inputMode: command.mode });
        }
        return command !== null;
      }
    }
  }

  window.addEventListener('keydown', (e) => {
    const isInput = layoutMap[e.code] !== undefined;
    if (e.repeat) {
      if (isInput) e.preventDefault();
      return;
    }
    sound.wake();
    if (isInput) {
      keys.add(e.code);
      e.preventDefault();
    } else if ((e.ctrlKey || e.metaKey) && (e.code === 'Minus' || e.code === 'Equal')) {
      // The browser uses these keys for its zoom.
    } else if (trainingKey(e.code, e.shiftKey)) {
      e.preventDefault();
    }
  });
  window.addEventListener('keyup', (e) => {
    keys.delete(e.code);
  });
  // A key that is still down when the page loses the focus never sends keyup.
  window.addEventListener('blur', () => keys.clear());

  function fit(): void {
    // The view changes the size of the canvas, so the size of the picture comes from its parent.
    const stage = view3d.parentElement ?? view3d;
    view.resize(stage.clientWidth, stage.clientHeight);
  }
  window.addEventListener('resize', fit);
  fit();

  function frame(time: number): void {
    const t0 = performance.now();
    const dt = lastTime === null ? 0 : time - lastTime;
    lastTime = time;
    const before = pad.input.buttons;
    pad = readPad();
    if ((pad.input.buttons & ~before) !== 0) sound.wake();
    showPad(pad.status);
    const speedNow = speedStatus(speed, first.speeds);
    const due = frameTicks(accMs, dt, speedNow.ticksPerSecond, paused || starting);
    accMs = due.accMs;
    for (let i = 0; i < due.ticks; i++) oneTick();
    effects.draw(state.tick);
    view.draw(state, feel);
    if (!view.loading()) starting = false;
    hook.sounds = sound.played;
    hud.draw(state, boxes, paused, sound, layoutMap, speedNow);
    // The bot does not read the controller, so its list has the names of its keys.
    if (options.hud) movePanel.draw(state, pad.status === 'ready' && !bot ? PAD_NAMES : keyboardNames);
    recordFrame(hook, performance.now() - t0);
    hook.tick = state.tick;
    hook.statuses = [state.fighters[PLAYER]?.status ?? 'neutral', state.fighters[DUMMY]?.status ?? 'neutral'];
    hook.ready = !starting;
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}
