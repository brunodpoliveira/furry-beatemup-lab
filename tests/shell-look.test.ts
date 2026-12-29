// The dots of the 3D picture (task 0812, the look rule L10): the grid, the URL option `dot`, and the size of the canvas.
import * as THREE from 'three';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createGame } from '../src/core/index.ts';
import { createFeel } from '../src/shell/feel.ts';
import { parseShellOptions } from '../src/shell/hook.ts';
import { DOTS, dotGrid, LOOK } from '../src/shell/look/settings.ts';
import { createView } from '../src/shell/view.ts';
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
    for (const search of ['', '?dot=', '?dot=0', '?dot=4', '?dot=2.5', '?dot=03', '?dot=big']) expect(parseShellOptions(search).dot, search).toBe(LOOK.dot);
  });
});

describe('the canvas of the view', () => {
  const ctx = testContext({ fighters: [testFighter('fox'), testFighter('dummy')] });

  beforeEach(() => {
    // The name over a plain body needs a 2D canvas.
    const pen = { measureText: () => ({ width: 40 }), strokeText: () => undefined, fillText: () => undefined };
    vi.stubGlobal('document', { createElement: () => ({ width: 0, height: 0, getContext: () => pen }) });
  });
  afterEach(() => {
    vi.unstubAllGlobals();
  });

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
});
