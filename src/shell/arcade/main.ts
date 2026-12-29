// The entry of arcade.html: the frame loop, the keys, the cabinet step, the demo pilot, the storage and the test hook.
// The cabinet decides everything. This file only gives it the input, and shows and plays what it returns (docs/ARCADE.md, section 12).

import arcadeJson from '../../../content/arcade.json';
import {
  checkArcade, createCabinet, effectiveContext, layoutOf, makeDemoPilot, rosterOf, stepCabinet,
  type ArcadeData, type CabinetState, type CabinetStep, type HeldInput,
} from '../../arcade/index.ts';
import { createGame, makeContext, type GameState, type StepContext } from '../../core/index.ts';
import { createPoseClock } from '../anim/pose-clock.ts';
import { loadContent } from '../content.ts';
import { createEffects } from '../effects.ts';
import { createFeel, type Feel } from '../feel.ts';
import { recordFrame, type ShellHook } from '../hook.ts';
import type { KeyLayout } from '../input.ts';
import { createSettingsStore } from '../settings-store.ts';
import { beamPan, SOUND_NAMES, soundCues } from '../sound-cues.ts';
import { createSound } from '../sound.ts';
import { frameTicks } from '../speed.ts';
import { createView } from '../view.ts';
import { createCabinetSound } from './cabinet-sound.ts';
import { CABINET_SOUNDS, cabinetSounds, clockStood, makeArcadeContext } from './cabinet-sounds.ts';
import { fighterFeel, onlyPlayer } from './fighter-view.ts';
import { cabinetInput, createKeyFeed, isCabinetKey } from './keys.ts';
import { loopTicks } from './loop-speed.ts';
import { lockedSettings, parseArcadeOptions, withOptions } from './options.ts';
import { createCabinetPad, padPressed } from './pad.ts';
import { NO_HITS, noteHits, screenModel, type HitMemory, type ScreenModel } from './screen-model.ts';
import { FRAME_WIDTH, type PageInfo } from './screen-parts.ts';
import { createScreens } from './screens.ts';
import { createRecords, type TextStore } from './storage.ts';

/** The test hook of this page: the fields of the training page, and the state of the cabinet. */
export interface ArcadeHook extends ShellHook {
  phase: CabinetState['screen']['phase'];
  /** The attract page. Null outside the attract mode. */
  page: string | null;
  credits: number;
  /** The score of the game, also on the two screens after it. 0 on the other screens. */
  score: number;
  trail: string[];
}

const TEST_SOUND_POWER = 700;

const options = parseArcadeOptions(window.location.search);
const hook: ArcadeHook = {
  ready: false, tick: 0, statuses: [], frameMs: [], sounds: 0, errors: [], phase: 'logo', page: null, credits: 0, score: 0, trail: [],
};
window.__fb = hook;

const canvasEl = document.querySelector<HTMLCanvasElement>('#view');
const screensEl = document.querySelector<HTMLElement>('#screens');
if (!canvasEl || !screensEl) throw new Error('the page has no #view canvas or no #screens element');

const content = loadContent();
const arcade = content.bundle ? checkArcade(arcadeJson, content.bundle) : null;
if (content.bundle && arcade?.value) {
  start(makeContext(content.bundle), arcade.value, canvasEl, screensEl);
} else {
  const lines = [...content.problems.map((p) => `${p.file}: ${p.message}`), ...(arcade?.problems ?? []).map((p) => `arcade.json: ${p}`)];
  const el = document.createElement('div');
  el.className = 'errors';
  el.textContent = ['The content check is DIRTY.', ...lines].join('\n');
  screensEl.append(el);
  fitScreens(screensEl, frameOf(canvasEl));
  hook.errors.push(...lines);
  hook.ready = true;
}

/** The 4:3 frame. The 3D picture and the texts take their size from it, because the view changes the size of the canvas. */
function frameOf(canvas: HTMLCanvasElement): HTMLElement {
  return canvas.parentElement ?? canvas;
}

function fitScreens(root: HTMLElement, frame: HTMLElement): void {
  root.style.transform = `scale(${frame.clientWidth / FRAME_WIDTH})`;
}

function start(core: StepContext, fileData: ArcadeData, canvas: HTMLCanvasElement, root: HTMLElement): void {
  // A URL option wins against the stored value of its setting.
  const ctx = makeArcadeContext(withOptions(fileData, options), core, SOUND_NAMES, lockedSettings(options));
  const openStore = (): TextStore | null => (options.store ? window.localStorage : null);
  const records = createRecords(openStore, fileData, options.coin);
  const settings = createSettingsStore(openStore, {
    data: fileData, fighterIds: core.content.fighters.map((f) => f.id), reservedKeys: ctx.keys.reserved,
  });
  const pilot = makeDemoPilot(core);
  let cabinet = createCabinet(ctx, records.load(), settings.load());
  /** The look of now, with the choices of the player. */
  const lookNow = (): ArcadeData['look'] => effectiveContext(cabinet, ctx).data.look;
  let look = lookNow();
  let poses = createPoseClock(look.twos);
  const view = createView(canvas, core, { boxes: false, look, poses: { shown: (state, id) => poses.shown(state, id) } });
  const frameEl = frameOf(canvas);
  const effects = createEffects(view.scene, core);
  const screens = createScreens(root);
  const readPad = createCabinetPad();

  let audio: AudioContext | null = null;
  const openAudio = (): AudioContext => (audio ??= new AudioContext());
  const level = { on: options.sound, volume: options.volume };
  const fightSound = createSound(level, openAudio);
  const cabinetSound = createCabinetSound(level, openAudio);
  const wake = (): void => {
    fightSound.wake();
    cabinetSound.wake();
  };

  /** The keys that play now. */
  const layout = (): KeyLayout => layoutOf(cabinet, ctx);
  /** The fight of the last tick, its feel and the memory of its hits. Null: the screen has no fight. */
  let fight: { state: GameState; feel: Feel; hits: HitMemory } | null = null;
  /** The ticks of the select screen. The camera swings with them. */
  let nearTicks = 0;
  /** True for the ticks of the URL option `skip`. They play no sound. */
  let skipping = true;
  let paused = options.pause;
  let accMs = 0;
  let lastTime: number | null = null;
  const keys = new Set<string>();
  const newKeys = createKeyFeed();
  let pad = readPad();

  /** Only the service menu changes the look, and it has no fight. So a new pose clock loses nothing. */
  function changeLook(): void {
    look = lookNow();
    poses = createPoseClock(look.twos);
    view.setLook(look);
  }

  /** Gives the fight of this tick to the feel, the effects and the sound. */
  function noteFight({ state: { screen }, coreEvents }: CabinetStep): void {
    const state = 'fight' in screen ? screen.fight : null;
    if (!state) {
      fight = null;
      return;
    }
    // At TIME UP and while the move list shows, the fight stands.
    if (state === fight?.state) return;
    poses.note(state);
    if (!fight || state.tick === 0) {
      // A new fight. The effects of the last one go away: no effect is alive at the tick -1.
      fight = { state, feel: createFeel(core, state, 100, look.flashes), hits: NO_HITS };
      effects.draw(-1);
      effects.note([], state, []);
      return;
    }
    fight.state = state;
    fight.hits = noteHits(fight.hits, coreEvents);
    const cues = fight.feel.note(coreEvents, state);
    effects.note(coreEvents, state, cues);
    // The demo, the select screen and the setup step have no fight sound.
    if (screen.phase === 'playing' && !skipping) fightSound.note(soundCues(coreEvents, cues, state, core), beamPan(state, core));
  }

  function tick(input: HeldInput, key: string | null): void {
    const before = cabinet;
    const step = stepCabinet(before, { ...input, demo: pilot.commands(before), key }, ctx);
    cabinet = step.state;
    pilot.note(step.events);
    nearTicks = cabinet.screen.phase === 'select' ? nearTicks + 1 : 0;
    noteFight(step);
    for (const event of step.events) {
      if (event.name === 'data_changed') records.save(event.detail.data);
      if (event.name === 'settings_changed') {
        const { part } = event.detail;
        settings.savePart(part, event.detail.settings[part]);
        if (part === 'look') changeLook();
      }
      if (event.name === 'sound_test' && !skipping) {
        // A sound of the game, or one of the cabinet.
        const { name } = event.detail;
        const fightName = SOUND_NAMES.find((n) => n === name);
        if (fightName) fightSound.note([{ name: fightName, strength: TEST_SOUND_POWER, pan: 0 }], null);
        else cabinetSound.note(CABINET_SOUNDS.filter((n) => n === name));
      }
    }
    if (!skipping) {
      const stood = clockStood(before, cabinet);
      cabinetSound.note(cabinetSounds(step.events, cabinet, ctx).filter((name) => !(stood && name === 'clock')));
    }
  }

  const noKeys = cabinetInput(new Set());
  for (let i = 0; i < options.skip; i++) tick(noKeys, null);
  skipping = false;

  const oneTick = (): void => tick(cabinetInput(keys, pad, layout()), newKeys.take());

  /** The keys of the page that are not on the cabinet. They are the same as in the training room. */
  function pageKey(code: string): boolean {
    switch (code) {
      case 'KeyP': paused = !paused; return true;
      case 'KeyN': if (paused) oneTick(); return true;
      case 'KeyV':
        fightSound.toggle();
        cabinetSound.toggle();
        return true;
      default: return false;
    }
  }

  /** True: the page CONTROLS waits for a key. */
  const waits = (): boolean => cabinet.screen.phase === 'service' && cabinet.screen.remap !== 'idle';

  window.addEventListener('keydown', (e) => {
    // The key that the page waits for is not a command of the browser. A reserved key keeps its use there.
    const isInput = isCabinetKey(e.code, layout()) || (waits() && !ctx.keys.reserved.has(e.code));
    if (isInput) e.preventDefault();
    if (e.repeat) return;
    wake();
    // While the page waits, a key such as P is only a refused key. When the clock stands, P and N must work, or nothing starts it again.
    if (!isInput && (paused || !waits()) && pageKey(e.code)) {
      e.preventDefault();
      return;
    }
    if (isInput) keys.add(e.code);
    newKeys.down(e);
  });
  window.addEventListener('keyup', (e) => {
    keys.delete(e.code);
  });
  // A key that is still down when the page loses the focus never sends keyup.
  window.addEventListener('blur', () => {
    keys.clear();
    newKeys.clear();
  });

  function fit(): void {
    view.resize(frameEl.clientWidth, frameEl.clientHeight);
    fitScreens(root, frameEl);
  }
  window.addEventListener('resize', fit);
  fit();
  // The first picture of a model takes a long time. Each fighter gets it here with the opponent of the demo,
  // so the first demo does not stop for it.
  for (const playerFighter of rosterOf(ctx).toReversed()) {
    const first = createGame({ seed: 1, playerFighter, dummyFighter: ctx.data.demo.opponent }, core);
    view.draw(first, createFeel(core, first));
  }

  /** The size of the frame is in pixels of the screen, not of the style sheet. */
  function pageInfo(): PageInfo {
    const pixels = (size: number): number => Math.round(size * window.devicePixelRatio);
    return { width: pixels(frameEl.clientWidth), height: pixels(frameEl.clientHeight), pad: pad.ready, layout: layout() };
  }

  function drawFight(model: ScreenModel): void {
    canvas.style.visibility = model.view === 'none' ? 'hidden' : 'visible';
    if (!fight || model.view === 'none') return;
    const { state, feel } = fight;
    effects.draw(state.tick);
    if (model.view === 'fighter') return view.draw(onlyPlayer(state), fighterFeel(state, nearTicks));
    // The clock of the fight stands at TIME UP. A flash of the last hit would stay for the whole time.
    view.draw(state, model.name === 'timeup' ? { camera: feel.camera, body: () => ({ flash: null, shakeX: 0 }) } : feel);
  }

  function frame(time: number): void {
    const t0 = performance.now();
    const dt = lastTime === null ? 0 : time - lastTime;
    lastTime = time;
    const before = pad;
    pad = readPad();
    if (padPressed(before, pad)) wake();
    const due = frameTicks(accMs, dt, loopTicks(cabinet, effectiveContext(cabinet, ctx).data), paused);
    accMs = due.accMs;
    for (let i = 0; i < due.ticks; i++) oneTick();
    const model = screenModel(cabinet, ctx, pageInfo(), fight?.hits);
    drawFight(model);
    screens.draw(model);
    recordFrame(hook, performance.now() - t0);
    writeHook();
    requestAnimationFrame(frame);
  }

  function writeHook(): void {
    const { screen } = cabinet;
    hook.tick = cabinet.tick;
    hook.statuses = fight?.state.fighters.map((f) => f.status) ?? [];
    hook.sounds = fightSound.played + cabinetSound.played;
    hook.phase = screen.phase;
    hook.page = screen.phase === 'attract' ? screen.page : null;
    hook.credits = cabinet.credits;
    hook.score = 'score' in screen ? screen.score : 0;
    hook.trail = [...cabinet.trail];
    hook.ready = true;
  }

  requestAnimationFrame(frame);
}
