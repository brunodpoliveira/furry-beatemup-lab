// The page of the cabinet (`main.ts`) with a fake browser: the settings that it loads, plays with and saves (docs/ARCADE.md, section 22).
// The picture has no graphics card here, so the view, the effects and the DOM layer are empty. `drawn` keeps the last screen record.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type * as Arcade from '../src/arcade/index.ts';
import type { ScreenModel } from '../src/shell/arcade/screen-model.ts';
import type * as Content from '../src/shell/content.ts';
import type * as Feel from '../src/shell/feel.ts';
import { LAYOUTS } from '../src/shell/input.ts';

const { EMPTY_SETTINGS } = await vi.importActual<typeof Arcade>('../src/arcade/index.ts');
type Settings = Arcade.SettingsRecord;

const shared = vi.hoisted(() => ({
  drawn: null as unknown,
  /** The parts that the next step of the cabinet changes, for a test that does not go through the service menu. */
  change: null as object | null,
  /** The look that the view got: at its start, and with each change. */
  looks: [] as unknown[],
  /** For each picture of a fight: true when the player shows the pose of an older tick. */
  held: [] as boolean[],
  /** The setting of the large flashes in the feel of the last fight. */
  flashes: null as unknown,
  /** The checked content of the first load. Each load gives the same data, and the page only reads it. */
  content: null as unknown,
}));

vi.mock('../src/shell/view.ts', () => ({
  createView: (_canvas: unknown, _ctx: unknown, { look, poses }: { look: unknown; poses?: { shown(state: object, id: number): unknown } }) => {
    shared.looks = [look];
    const draw = (state: object): void => { shared.held.push(poses?.shown(state, 0) !== state); };
    return { scene: {}, draw, resize: () => undefined, setLook: (next: unknown) => { shared.looks.push(next); } };
  },
}));
vi.mock('../src/shell/content.ts', async (load) => {
  shared.content ??= (await load<typeof Content>()).loadContent();
  return { loadContent: () => shared.content };
});
vi.mock('../src/shell/feel.ts', async (load) => {
  const real = await load<typeof Feel>();
  const createFeel: typeof real.createFeel = (...args) => {
    shared.flashes = args[3];
    return real.createFeel(...args);
  };
  return { ...real, createFeel };
});
vi.mock('../src/shell/effects.ts', () => ({ createEffects: () => ({ draw: () => undefined, note: () => undefined }) }));
vi.mock('../src/shell/arcade/screens.ts', () => ({ createScreens: () => ({ draw: (model: unknown) => { shared.drawn = model; } }) }));
vi.mock('../src/arcade/index.ts', async (load) => {
  const real = await load<typeof Arcade>();
  const stepCabinet: typeof real.stepCabinet = (before, input, ctx) => {
    const step = real.stepCabinet(before, input, ctx);
    if (!shared.change) return step;
    const settings: Settings = { ...step.state.settings, ...shared.change };
    shared.change = null;
    const events = real.changedParts(before.settings, settings)
      .map((part) => ({ time: before.tick, name: 'settings_changed' as const, detail: { part, settings } }));
    return { ...step, state: { ...step.state, settings }, events: [...step.events, ...events] };
  };
  return { ...real, stepCabinet };
});

const SETTINGS_KEY = 'fb.settings.v1';

/** One load of the page. The store stays, so a test can load the page again. */
class Browser {
  readonly texts = new Map<string, string>();
  /** How many times the page asked for the storage. */
  opened = 0;
  private readonly listeners = new Map<string, (event: object) => void>();
  private nextFrame: (time: number) => void = () => undefined;
  private time = 0;

  async load(search: string): Promise<this> {
    vi.resetModules();
    const store = { getItem: (key: string) => this.texts.get(key) ?? null, setItem: (key: string, text: string) => { this.texts.set(key, text); } };
    const opened = (): void => { this.opened += 1; };
    vi.stubGlobal('window', {
      location: { search }, devicePixelRatio: 1,
      get localStorage() { opened(); return store; },
      addEventListener: (name: string, listener: (event: object) => void) => { this.listeners.set(name, listener); },
    });
    vi.stubGlobal('document', { querySelector: () => ({ clientWidth: 320, clientHeight: 240, style: {} }) });
    vi.stubGlobal('requestAnimationFrame', (frame: (time: number) => void) => { this.nextFrame = frame; });
    await import('../src/shell/arcade/main.ts');
    return this.frame().frame();
  }

  /** One picture. The clock goes on by at least one tick. */
  frame(): this {
    this.time += 20;
    this.nextFrame(this.time);
    return this;
  }

  /** One event of a key, with no picture. True: the page stopped the default action of the browser. */
  send(name: 'keydown' | 'keyup', code: string, repeat = false): boolean {
    let stopped = false;
    this.listeners.get(name)?.({ code, repeat, preventDefault: () => { stopped = true; } });
    return stopped;
  }

  tap(...codes: string[]): this {
    for (const code of codes) {
      this.send('keydown', code);
      this.frame();
      this.send('keyup', code);
      this.frame();
    }
    return this;
  }

  change(parts: Partial<Settings>): this {
    shared.change = parts;
    return this.frame();
  }

  put(parts: Partial<Settings>): this {
    this.texts.set(SETTINGS_KEY, JSON.stringify({ ...EMPTY_SETTINGS, ...parts }));
    return this;
  }

  get stored(): unknown {
    return JSON.parse(this.texts.get(SETTINGS_KEY) ?? 'null');
  }

  get model(): ScreenModel {
    return shared.drawn as ScreenModel;
  }

  text(id: string): string | undefined {
    return this.model.lines.find((l) => l.id === id)?.text;
  }
}

const play: Settings['play'] = { ...EMPTY_SETTINGS.play, speed: 'turbo' };
const game: Settings['game'] = { ...EMPTY_SETTINGS.game, ticks: 1800 };
const classic: Settings['keys'] = { layout: 'classic', custom: null };

let browser: Browser;
beforeEach(() => {
  browser = new Browser();
});
afterEach(() => {
  shared.change = null;
  vi.unstubAllGlobals();
});

describe('the page of the cabinet', () => {
  it('saves the part that `settings_changed` names, and keeps a part that the other page changed', async () => {
    await browser.load('?sound=0');
    expect(browser.stored).toBeNull();
    browser.put({ play }).change({ game });
    expect(browser.stored).toEqual({ ...EMPTY_SETTINGS, play, game });
    browser.change({ keys: classic });
    expect(browser.stored).toEqual({ version: 1, keys: classic, play, game });
  });

  it('plays with the stored game time after a new load, and `playticks` wins against it', async () => {
    await browser.load('?sound=0');
    browser.change({ game });
    const time = async (search: string): Promise<string | undefined> => (await browser.load(search)).tap('Enter', 'Enter', 'Enter', 'Enter').text('time');
    expect(await time('?sound=0')).toBe('30');
    expect(await time('?sound=0&playticks=600')).toBe('10');
  });

  it('saves a change of GAME SETTINGS at once, and the next game uses it with no new load and after one', async () => {
    browser.put({ keys: classic });
    await browser.load('?sound=0');
    // START, the page, five rows down to GAME TIME, and one choice to the left with the keys of `classic`.
    browser.tap('Enter', 'F2', 'KeyS', 'KeyU', ...Array<string>(5).fill('KeyS'), 'KeyA');
    expect(browser.text('value-game-time')).toBe('30 SECONDS');
    expect(browser.stored).toEqual({ ...EMPTY_SETTINGS, keys: classic, game });
    expect(browser.tap('F2', 'F2', 'Enter', 'Enter', 'Enter', 'Enter').text('time')).toBe('30');
    expect((await browser.load('?sound=0')).tap('Enter', 'Enter', 'Enter', 'Enter').text('time')).toBe('30');
  });

  /** From the power-on to the page GAME SETTINGS, with the cursor on DOT SIZE, in the layout `arrows`. */
  const TO_DOT = ['Enter', 'F2', 'ArrowDown', 'KeyA', ...Array<string>(10).fill('ArrowDown')];
  const START_LOOK = { dot: 2, twos: true, flashes: true };
  /** Goes to a game. `flashes`: the setting of its feel. `held`: one of 20 pictures shows the pose of an older tick. */
  function fightNow(...first: string[]): { flashes: unknown; held: boolean } {
    browser.tap(...first, 'Enter', 'Enter', 'Enter', 'Enter');
    expect(browser.model.name).toBe('playing');
    shared.held = [];
    for (let i = 0; i < 20; i++) browser.frame();
    expect(shared.held).toHaveLength(20);
    return { flashes: shared.flashes, held: shared.held.some(Boolean) };
  }

  it('saves each change of the look at once, shows it with no new load, and has it after one', async () => {
    await browser.load('?sound=0');
    expect(shared.looks).toEqual([START_LOOK]);
    browser.tap(...TO_DOT, 'ArrowLeft', 'ArrowDown', 'ArrowLeft', 'ArrowDown', 'ArrowLeft');
    expect(['dot-size', 'poses-on-twos', 'large-flashes'].map((id) => browser.text(`value-${id}`))).toEqual(['1', 'OFF', 'OFF']);
    const chosen = { dot: 1, twos: false, flashes: false };
    expect(shared.looks).toEqual([START_LOOK, { ...START_LOOK, dot: 1 }, { ...chosen, flashes: true }, chosen]);
    expect(browser.stored).toEqual({ ...EMPTY_SETTINGS, look: chosen });
    expect(fightNow('F2', 'F2')).toEqual({ flashes: false, held: false });
    await browser.load('?sound=0');
    expect(shared.looks).toEqual([chosen]);
    expect(fightNow()).toEqual({ flashes: false, held: false });
  });

  it('plays with the poses on twos and with the large flashes by default', async () => {
    await browser.load('?sound=0');
    expect(fightNow()).toEqual({ flashes: true, held: true });
  });

  it('keeps the look of the address: it wins against the store, and the rows do not change it', async () => {
    browser.put({ look: { dot: 1, twos: false, flashes: false } });
    const before = browser.stored;
    await browser.load('?sound=0&dot=3&twos=1&flashes=1');
    expect(shared.looks).toEqual([{ dot: 3, twos: true, flashes: true }]);
    browser.tap(...TO_DOT, 'ArrowLeft', 'ArrowDown', 'ArrowLeft', 'ArrowDown', 'ArrowLeft');
    expect(browser.text('value-dot-size')).toBe('3');
    expect(shared.looks).toHaveLength(1);
    expect(browser.stored).toEqual(before);
  });

  it('steps the game at the chosen speed, and the menus at 60 ticks in one second', async () => {
    browser.put({ play: { ...play, speed: 'turbo2' } });
    await browser.load('?sound=0');
    const hook = (globalThis as unknown as { window: { __fb: { tick: number } } }).window.__fb;
    const ticksOf = (frames: number): number => {
      const before = hook.tick;
      for (let i = 0; i < frames; i++) browser.frame();
      return hook.tick - before;
    };
    // One frame of this browser is 20 ms, so 50 frames are one second.
    expect(Math.abs(ticksOf(50) - 60)).toBeLessThanOrEqual(1);
    browser.tap('Enter', 'Enter', 'Enter');
    expect(browser.model.name).toBe('setup');
    expect(Math.abs(ticksOf(50) - 60)).toBeLessThanOrEqual(1);
    browser.tap('Enter');
    expect(browser.model.name).toBe('playing');
    expect(Math.abs(ticksOf(50) - 84)).toBeLessThanOrEqual(1);
  });

  it('plays with the stored layout, and with `arrows` when the store has none', async () => {
    const after = async (code: string): Promise<string> => {
      const { name, cursor } = (await browser.load('?sound=0')).tap('Enter', 'Enter', code).model;
      return `${name} ${cursor}`;
    };
    // KeyD is an attack button in `arrows`, so it takes the fighter there.
    expect([await after('ArrowRight'), await after('KeyD')]).toEqual(['select 1', 'setup 0']);
    browser.put({ keys: classic });
    expect([await after('ArrowRight'), await after('KeyD')]).toEqual(['select 0', 'select 1']);
  });

  it('shows the names of the stored layout on HOW TO PLAY', async () => {
    browser.put({ keys: classic });
    await browser.load('?sound=0&skip=2800');
    expect(browser.model.name).toBe('howto');
    expect([browser.text('key-up'), browser.text('button-lp')]).toEqual(['W', 'U']);
  });

  /** From the power-on to the page CONTROLS, with the cursor on LP, in the layout `arrows`. */
  const TO_LP = ['Enter', 'F2', 'ArrowDown', 'ArrowDown', 'KeyA', ...Array<string>(5).fill('ArrowDown')];

  it('gives a new key to an input on the page CONTROLS, plays with it, and keeps it after a new load', async () => {
    await browser.load('?sound=0');
    browser.tap(...TO_LP, 'KeyA');
    expect([browser.text('value-lp'), browser.text('prompt')]).toEqual(['A', 'PRESS A KEY']);
    // The repeats of the held key and the other keys of the same tick do not count.
    browser.send('keydown', 'KeyT');
    browser.send('keydown', 'KeyW');
    for (let i = 0; i < 5; i++) {
      browser.frame();
      browser.send('keydown', 'KeyT', true);
    }
    browser.send('keyup', 'KeyT');
    browser.send('keyup', 'KeyW');
    browser.frame();
    expect([browser.text('value-layout'), browser.text('value-lp'), browser.text('value-mp'), browser.model.cursor]).toEqual(['CUSTOM', 'T', 'S', 6]);
    const { KeyA: _, ...others } = LAYOUTS.arrows;
    const keys = { layout: 'custom', custom: { ...others, KeyT: 'lp' } };
    expect(browser.stored).toEqual({ ...EMPTY_SETTINGS, keys });
    // The first F2 stops the wait. KeyT takes the fighter, and KeyA does not.
    const { model } = browser.tap('F2', 'F2', 'F2', 'Enter', 'Enter', 'KeyA');
    expect(model.name).toBe('select');
    expect(browser.tap('KeyT').model.name).toBe('setup');
    expect((await browser.load('?sound=0')).tap('Enter', 'Enter', 'KeyA').model.name).toBe('select');
    expect(browser.tap('KeyT').model.name).toBe('setup');
    expect(browser.tap('KeyA').model.name).toBe('setup');
    expect(browser.tap('KeyT').model.name).toBe('playing');
  });

  it('gives free keys to the two plane buttons of a stored layout with 12 inputs, and shows them on the page CONTROLS', async () => {
    const { KeyQ: _back, KeyE: _front, KeyA: _lp, KeyS: _mp, ...others } = LAYOUTS.arrows;
    browser.put({ keys: { layout: 'custom', custom: { ...others, KeyQ: 'lp', KeyE: 'mp' } } });
    await browser.load('?sound=0');
    browser.tap('Enter', 'F2', 'ArrowDown', 'ArrowDown', 'KeyQ');
    expect(['value-layout', 'value-lp', 'value-mp', 'value-plane-back', 'value-plane-front'].map((id) => browser.text(id))).toEqual(['CUSTOM', 'Q', 'E', 'F', 'T']);
  });

  it('starts the game with the choices of the setup step, and does not save them', async () => {
    await browser.load('?sound=0');
    browser.tap('Enter', 'Enter', 'Enter', 'ArrowRight', 'ArrowDown', 'ArrowLeft', 'KeyA');
    expect(browser.model.name).toBe('playing');
    expect([browser.text('mode'), browser.text('speed')]).toEqual(['MANUAL', 'TURBO 2']);
    expect(browser.stored).toBeNull();
  });

  it('opens the move list with START at 60 ticks in one second, and closes it with an attack key', async () => {
    browser.put({ play: { ...play, speed: 'turbo2' } });
    await browser.load('?sound=0');
    const hook = (globalThis as unknown as { window: { __fb: { tick: number } } }).window.__fb;
    browser.tap('Enter', 'Enter', 'Enter', 'Enter', 'Enter');
    expect(browser.model.name).toBe('moves');
    const before = hook.tick;
    for (let i = 0; i < 50; i++) browser.frame();
    expect(Math.abs(hook.tick - before - 60)).toBeLessThanOrEqual(1);
    expect(browser.tap('KeyA').model.name).toBe('playing');
    expect(browser.text('time')).toBe('60');
  });

  it('refuses the key P while it waits and does not stop the clock, and P stops the clock in each other case', async () => {
    await browser.load('?sound=0');
    const hook = (globalThis as unknown as { window: { __fb: { tick: number } } }).window.__fb;
    const runs = (): boolean => {
      const before = hook.tick;
      browser.frame().frame();
      return hook.tick > before;
    };
    browser.tap(...TO_LP, 'KeyA', 'KeyP');
    expect([browser.text('prompt'), runs()]).toEqual(['USE ANOTHER KEY', true]);
    // The browser does nothing with a key that the page can take, and it keeps the reserved keys.
    expect([browser.send('keydown', 'Slash'), browser.send('keydown', 'F5')]).toEqual([true, false]);
    browser.frame();
    browser.tap('F2');
    browser.send('keydown', 'KeyP');
    expect(runs()).toBe(false);
    browser.send('keydown', 'KeyP');
    expect(runs()).toBe(true);
  });

  it('takes a key with the clock stopped: N steps, and P starts the clock again', async () => {
    await browser.load('?sound=0');
    browser.tap(...TO_LP, 'KeyP');
    const stepWith = (code: string): void => {
      browser.send('keydown', code);
      browser.tap('KeyN');
      browser.send('keyup', code);
      browser.tap('KeyN');
    };
    stepWith('KeyA');
    expect(browser.text('prompt')).toBe('PRESS A KEY');
    stepWith('KeyT');
    expect([browser.text('value-lp'), browser.text('prompt')]).toEqual(['T', 'PRESS A KEY']);
    browser.tap('KeyP', 'KeyY');
    expect(browser.text('value-mp')).toBe('Y');
  });

  it('reads and writes no storage with `store=0`', async () => {
    browser.put({ keys: classic, game });
    const before = new Map(browser.texts);
    await browser.load('?sound=0&store=0');
    browser.change({ play }).tap('Enter', 'Digit5', 'Enter', 'ArrowRight');
    expect(browser.model).toMatchObject({ name: 'select', cursor: 1 });
    expect(browser.tap('Enter', 'Enter').text('time')).toBe('60');
    expect(browser.opened).toBe(0);
    expect(browser.texts).toEqual(before);
  });
});
