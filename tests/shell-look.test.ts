// The dots of the 3D picture (task 0812, the look rule L10): the grid, the URL option `dot`, and the size of the canvas.
// The poses on twos in the view (task 0823, the look rule L21): the URL option `twos`, the pose and the place of a body.
// The settings of the look (task 0824): their defaults, the address, the training room, and a change with no new load.
import * as THREE from 'three';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { EMPTY_SETTINGS, type SettingsRecord } from '../src/arcade/index.ts';
import { DOT_SIZES } from '../src/arcade/data.ts';
import { createGame, PLAYER, step, type FighterState } from '../src/core/index.ts';
import { createPoseClock } from '../src/shell/anim/pose-clock.ts';
import { createFeel } from '../src/shell/feel.ts';
import { parseShellOptions } from '../src/shell/hook.ts';
import { DOTS, dotGrid, LOOK, lookWith } from '../src/shell/look/settings.ts';
import type { LoadedModel } from '../src/shell/rig/registry.ts';
import { trainingLook } from '../src/shell/training-settings.ts';
import { createView } from '../src/shell/view.ts';
import { loadArcadeContext } from './helpers/arcade-context.ts';
import { testContext, testFighter } from './helpers/bundle.ts';

describe('the grid of dots', () => {
  it('has 640 x 360 dots on the page and 480 x 360 dots on the cabinet, with a dot of 2', () => {
    expect(dotGrid(1280, 720, 2)).toEqual({ columns: 640, rows: 360, pixels: 2 });
    expect(dotGrid(960, 720, 2)).toEqual({ columns: 480, rows: 360, pixels: 2 });
  });

  it('has 427 x 240 dots on the page and 320 x 240 dots on the cabinet, with a dot of 3', () => {
    expect(dotGrid(1280, 720, 3)).toEqual({ columns: 427, rows: 240, pixels: 3 });
    expect(dotGrid(960, 720, 3)).toEqual({ columns: 320, rows: 240, pixels: 3 });
  });

  it('has one dot for each pixel, with a dot of 1', () => {
    expect(dotGrid(1280, 720, 1)).toEqual({ columns: 1280, rows: 720, pixels: 1 });
  });

  it('keeps the look on a larger screen: the dot grows in whole pixels', () => {
    expect(dotGrid(1920, 1080, 2)).toEqual({ columns: 640, rows: 360, pixels: 3 });
    expect(dotGrid(2560, 1440, 2)).toEqual({ columns: 640, rows: 360, pixels: 4 });
  });

  it('covers each picture with no gap and less than one dot too much, and a dot is never below the setting', () => {
    for (const dot of DOTS) {
      for (let height = 1; height < 1500; height += 7) {
        const width = Math.round(height * 1.61);
        const { columns, rows, pixels } = dotGrid(width, height, dot);
        expect(Number.isInteger(pixels) && pixels >= dot, `${height} ${dot}`).toBe(true);
        for (const [size, count] of [[width, columns], [height, rows]] as const) {
          expect(count * pixels, `${height} ${dot}`).toBeGreaterThanOrEqual(size);
          expect((count - 1) * pixels, `${height} ${dot}`).toBeLessThan(size);
        }
      }
    }
  });

  it('has at least one dot while the page has no size', () => {
    expect(dotGrid(0, 0, 2)).toEqual({ columns: 1, rows: 1, pixels: 2 });
  });
});

describe('the URL option `dot`', () => {
  it('takes 1, 2 and 3', () => {
    expect([1, 2, 3].map((dot) => parseShellOptions(`?dot=${dot}`).dot)).toEqual([1, 2, 3]);
  });

  it('gives the default of the settings, 2, with no option and with each other value', () => {
    expect(LOOK.dot).toBe(2);
    for (const search of ['', '?dot=', '?dot=0', '?dot=4', '?dot=2.5', '?dot=03', '?dot=big']) {
      expect(parseShellOptions(search).dot, search).toBeNull();
      expect(lookWith(LOOK, parseShellOptions(search)).dot, search).toBe(2);
    }
  });
});

describe.each(['twos', 'flashes'] as const)('the URL option `%s`', (name) => {
  it('is on by default, and only 0 turns it off', () => {
    expect(LOOK[name]).toBe(true);
    for (const value of ['', '?NAME=', '?NAME=1', '?NAME=off']) {
      const search = value.replace('NAME', name);
      expect(lookWith(LOOK, parseShellOptions(search))[name], search).toBe(true);
    }
    expect(lookWith(LOOK, parseShellOptions(`?${name}=0`))[name]).toBe(false);
  });

  it('wins against a stored value of the two kinds, and no option keeps the stored value', () => {
    for (const stored of [true, false]) {
      const look = { ...LOOK, [name]: stored };
      expect([1, 0].map((value) => lookWith(look, parseShellOptions(`?${name}=${value}`))[name])).toEqual([true, false]);
      expect(lookWith(look, parseShellOptions(''))[name]).toBe(stored);
    }
  });
});

describe('the settings of the look', () => {
  const { data } = loadArcadeContext();
  const record: SettingsRecord = { ...EMPTY_SETTINGS, look: { dot: 3, twos: false, flashes: null } };

  it('has the defaults of content/arcade.json, and the same sizes of a dot', () => {
    const { dot, twos, flashes } = LOOK;
    expect(data.look).toEqual({ dot, twos, flashes });
    expect(DOT_SIZES).toEqual(DOTS);
  });

  it('gives the training room the stored look, and an option of the address wins', () => {
    expect(trainingLook(data, EMPTY_SETTINGS, parseShellOptions(''))).toEqual(data.look);
    expect(trainingLook(data, record, parseShellOptions(''))).toEqual({ dot: 3, twos: false, flashes: true });
    expect(trainingLook(data, record, parseShellOptions('?dot=1&flashes=0'))).toEqual({ dot: 1, twos: false, flashes: false });
  });

  it('gives the room of the bot no stored look, but the options of the address', () => {
    expect(trainingLook(data, record, parseShellOptions('?bot=1'))).toEqual(data.look);
    expect(trainingLook(data, record, parseShellOptions('?bot=1&twos=0'))).toEqual({ ...data.look, twos: false });
  });
});

const ctx = testContext({ fighters: [testFighter('fox'), testFighter('dummy')] });

beforeEach(() => {
  // The name over a plain body needs a 2D canvas.
  const pen = { measureText: () => ({ width: 40 }), strokeText: () => undefined, fillText: () => undefined };
  vi.stubGlobal('document', { createElement: () => ({ width: 0, height: 0, getContext: () => pen }) });
});
afterEach(() => {
  vi.unstubAllGlobals();
});

describe('the pose and the place of a body in the view', () => {
  /** Walks for 9 ticks, with one picture after each `ticksInFrame` ticks. `poseTicks` are the status ticks of the pose in each picture. */
  async function walk(search: string, ticksInFrame = 1): Promise<{ poseTicks: number[]; x: number[]; coreX: number[] }> {
    vi.stubGlobal('window', { location: { search }, devicePixelRatio: 1 });
    const shown: FighterState[] = [];
    const load = (): Promise<LoadedModel> => Promise.resolve({
      make: () => ({ object: new THREE.Group(), setTint: () => undefined, show: (f) => { if (f.id === PLAYER) shown.push(f); } }),
      dispose: () => undefined,
    });
    const poses = createPoseClock(lookWith(LOOK, parseShellOptions(search)).twos);
    const renderer = { render: () => undefined, setSize: () => undefined };
    const view = createView({} as HTMLCanvasElement, ctx, { boxes: false, renderer, load, poses });
    let state = createGame({ seed: 1 }, ctx);
    const feel = createFeel(ctx, state);
    await vi.waitFor(() => {
      view.draw(state, feel);
      expect(view.loading()).toBe(false);
    });
    view.draw(state, feel);
    shown.length = 0;
    const x: number[] = [];
    const coreX: number[] = [];
    for (let tick = 1; tick <= 9; tick++) {
      state = step(state, tick === 1 ? [{ kind: 'input', fighter: PLAYER, x: 1, z: 0, buttons: 0 }] : [], ctx).state;
      poses.note(state);
      if (tick % ticksInFrame !== 0) continue;
      view.draw(state, feel);
      x.push(view.fighterGroup(PLAYER)?.position.x ?? NaN);
      coreX.push((state.fighters[PLAYER]?.pos.x ?? NaN) / 10000);
    }
    // The pose gets the place of now, so the floor rule of a pose stays right.
    expect(shown.map((f) => f.pos.x / 10000)).toEqual(coreX);
    return { poseTicks: shown.map((f) => f.statusTicks), x, coreX };
  }

  it('shows a new pose on each second tick, and a new place on each tick', async () => {
    const { poseTicks, x, coreX } = await walk('');
    expect(poseTicks).toEqual([1, 1, 3, 3, 5, 5, 7, 7, 9]);
    coreX.forEach((place, i) => expect(x[i]).toBeCloseTo(place, 9));
    expect(new Set(x).size).toBe(9);
  });

  it('shows a new pose on each tick with `twos=0`', async () => {
    const { poseTicks, x, coreX } = await walk('?twos=0');
    expect(poseTicks).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9]);
    coreX.forEach((place, i) => expect(x[i]).toBeCloseTo(place, 9));
  });

  it('counts the ticks and not the pictures', async () => {
    expect((await walk('', 3)).poseTicks).toEqual([3, 5, 9]);
  });
});

describe('the canvas of the view', () => {

  /** The view of a page with this address, after one `resize` to a size of the style sheet. */
  function shown(search: string, width: number, height: number, devicePixelRatio = 1): { style: Record<string, string>; size: unknown[]; aspect: number } {
    vi.stubGlobal('window', { location: { search: `?greybox=1&${search}` }, devicePixelRatio });
    const style: Record<string, string> = {};
    let [size, aspect]: [unknown[], number] = [[], 0];
    const renderer = {
      setSize: (...args: unknown[]) => { size = args; },
      render: (_: THREE.Object3D, camera: THREE.Camera) => { aspect = camera instanceof THREE.PerspectiveCamera ? camera.aspect : 0; },
    };
    const view = createView({ style } as unknown as HTMLCanvasElement, ctx, { boxes: false, renderer });
    view.resize(width, height);
    const state = createGame({ seed: 1 }, ctx);
    view.draw(state, createFeel(ctx, state));
    return { style, size, aspect };
  }

  it('draws the small picture, and the browser shows it larger with hard edges', () => {
    const { style, size, aspect } = shown('', 1280, 720);
    expect(size).toEqual([640, 360, false]);
    expect(style).toMatchObject({ width: '1280px', height: '720px', imageRendering: 'pixelated' });
    expect(aspect).toBeCloseTo(16 / 9, 6);
  });

  it('shows square dots of whole pixels when the width is not a multiple of the dot', () => {
    const { style, size, aspect } = shown('dot=3', 1280, 720);
    expect(size).toEqual([427, 240, false]);
    expect(style).toMatchObject({ width: '1281px', height: '720px' });
    expect(aspect).toBeCloseTo(427 / 240, 6);
  });

  it('counts the pixels of the screen, not those of the style sheet', () => {
    const { style, size } = shown('dot=2', 1280, 720, 2);
    expect(size).toEqual([640, 360, false]);
    expect(style).toMatchObject({ width: '1280px', height: '720px' });
  });

  it('takes the dot of its option and not that of the address, and a new dot changes the canvas at once', () => {
    vi.stubGlobal('window', { location: { search: '?greybox=1&dot=3' }, devicePixelRatio: 1 });
    const sizes: unknown[][] = [];
    const renderer = { render: () => undefined, setSize: (...args: unknown[]) => { sizes.push(args); } };
    const view = createView({ style: {} } as unknown as HTMLCanvasElement, ctx, { boxes: false, renderer, look: { dot: 1, flashes: true } });
    // With no size of the page, there is nothing to change yet.
    view.setLook({ dot: 2, flashes: true });
    expect(sizes).toEqual([]);
    view.resize(1280, 720);
    view.setLook({ dot: 3, flashes: true });
    view.setLook({ dot: 3, flashes: false });
    view.setLook({ dot: 1, flashes: false });
    expect(sizes).toEqual([[640, 360, false], [427, 240, false], [1280, 720, false]]);
  });
});
