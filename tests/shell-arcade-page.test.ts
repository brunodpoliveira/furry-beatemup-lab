// The page of the cabinet (`main.ts`) with a fake browser: the settings that it loads, plays with and saves (docs/ARCADE.md, section 22).
// The picture has no graphics card here, so the view, the effects and the DOM layer are empty. `drawn` keeps the last screen record.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type * as Arcade from '../src/arcade/index.ts';
import type { ScreenModel } from '../src/shell/arcade/screen-model.ts';

const { EMPTY_SETTINGS } = await vi.importActual<typeof Arcade>('../src/arcade/index.ts');
type Settings = Arcade.SettingsRecord;

const shared = vi.hoisted(() => ({
  drawn: null as unknown,
  /** The parts that the next step of the cabinet changes. No row of the service menu changes the keys yet. */
  change: null as object | null,
}));

vi.mock('../src/shell/view.ts', () => ({ createView: () => ({ scene: {}, draw: () => undefined, resize: () => undefined }) }));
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

  tap(...codes: string[]): this {
    const event = (code: string): object => ({ code, repeat: false, preventDefault: () => undefined });
    for (const code of codes) {
      this.listeners.get('keydown')?.(event(code));
      this.frame();
      this.listeners.get('keyup')?.(event(code));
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
    const time = async (search: string): Promise<string | undefined> => (await browser.load(search)).tap('Enter', 'Enter', 'Enter').text('time');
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
    expect(browser.tap('F2', 'F2', 'Enter', 'Enter', 'Enter').text('time')).toBe('30');
    expect((await browser.load('?sound=0')).tap('Enter', 'Enter', 'Enter').text('time')).toBe('30');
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
    expect(browser.model.name).toBe('playing');
    expect(Math.abs(ticksOf(50) - 84)).toBeLessThanOrEqual(1);
  });

  it('plays with the stored layout, and with `arrows` when the store has none', async () => {
    const cursorAfter = async (code: string): Promise<number | null> => (await browser.load('?sound=0')).tap('Enter', 'Enter', code).model.cursor;
    expect([await cursorAfter('ArrowRight'), await cursorAfter('KeyD')]).toEqual([1, null]);
    browser.put({ keys: classic });
    expect([await cursorAfter('ArrowRight'), await cursorAfter('KeyD')]).toEqual([0, 1]);
  });

  it('shows the names of the stored layout on HOW TO PLAY', async () => {
    browser.put({ keys: classic });
    await browser.load('?sound=0&skip=2800');
    expect(browser.model.name).toBe('howto');
    expect([browser.text('key-up'), browser.text('button-lp')]).toEqual(['W', 'U']);
  });

  it('reads and writes no storage with `store=0`', async () => {
    browser.put({ keys: classic, game });
    const before = new Map(browser.texts);
    await browser.load('?sound=0&store=0');
    browser.change({ play }).tap('Enter', 'Digit5', 'Enter', 'ArrowRight');
    expect(browser.model).toMatchObject({ name: 'select', cursor: 1 });
    expect(browser.tap('Enter').text('time')).toBe('60');
    expect(browser.opened).toBe(0);
    expect(browser.texts).toEqual(before);
  });
});
