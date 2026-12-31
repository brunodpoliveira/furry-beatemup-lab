// The figure has the size of its body box at each step of the mass (src/shell/view.ts). Proposal, not confirmed by Bruno.
// The cue of a new step is in shell-feel.test.ts, its drops and its lump are in shell-effects.test.ts, and its sounds are in shell-sound.test.ts.

import * as THREE from 'three';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createGame, PLAYER, step, type FighterState, type GameState, type WorldBox } from '../src/core/index.ts';
import { standBox } from '../src/shell/effects.ts';
import { createFeel, GROWTH, type Feel } from '../src/shell/feel.ts';
import type { LoadedModel } from '../src/shell/rig/registry.ts';
import { createView, figureScale, type View } from '../src/shell/view.ts';
import { loadContext } from './helpers/context.ts';

const ctx = loadContext();
const M = 1 / 10000;

function room(mass = 0): GameState {
  const state = createGame({ seed: 1, playerFighter: 'slime' }, ctx);
  return { ...state, fighters: state.fighters.map((f) => (f.id === PLAYER ? { ...f, mass } : f)) };
}
function playerOf(state: GameState): FighterState {
  const f = state.fighters[PLAYER];
  if (!f) throw new Error('no player');
  return f;
}
const setMass = (state: GameState, mass: number): ReturnType<typeof step> => step(state, [{ kind: 'set-mass', fighter: PLAYER, mass }], ctx);

describe('the scale of a figure', () => {
  const box = (w: number, h: number, x = 50000): WorldBox => ({ x0: x - w / 2, x1: x + w / 2, y0: 0, y1: h, z0: 0, z1: 5000 });

  it('is 1.3 for a box of 1.3 times the box of the build, at each place', () => {
    expect(figureScale(box(10000, 8000), box(13000, 10400))).toBeCloseTo(1.3);
    expect(figureScale(box(10000, 8000), box(13000, 10400, 90000))).toBeCloseTo(1.3);
    expect(figureScale(box(10000, 8000), box(10000, 8000))).toBe(1);
  });
});

describe('a figure in the view', () => {
  beforeEach(() => {
    const pen = { measureText: () => ({ width: 40 }), strokeText: () => undefined, fillText: () => undefined };
    vi.stubGlobal('window', { location: { search: '' }, devicePixelRatio: 1, __fb: { errors: [] } });
    vi.stubGlobal('document', { createElement: () => ({ width: 0, height: 0, getContext: () => pen }) });
  });
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  /** A view whose models are a box of the size that the view asks for. `shown` has the last state that the figure of the player got. */
  async function start(first: GameState, hasModel = true): Promise<{ view: View; shown: FighterState[]; size: () => THREE.Vector3; feel: Feel }> {
    const shown: FighterState[] = [];
    const load = (): Promise<LoadedModel> => (hasModel ? Promise.resolve({
      make: ({ width, height }) => {
        const mesh = new THREE.Mesh(new THREE.BoxGeometry(width, height, width).translate(0, height / 2, 0));
        return { object: mesh, setTint: () => undefined, show: (f) => { if (f.id === PLAYER) shown.push(f); } };
      },
      dispose: () => undefined,
    }) : new Promise(() => undefined));
    const view = createView({} as HTMLCanvasElement, ctx, { boxes: false, load, renderer: { render: () => undefined, setSize: () => undefined } });
    const feel = createFeel(ctx, first);
    view.draw(first, feel);
    if (hasModel) {
      await vi.waitFor(() => {
        view.draw(first, feel);
        expect(view.loading()).toBe(false);
      });
    }
    const size = (): THREE.Vector3 => {
      const body = view.fighterGroup(PLAYER)?.children[0];
      if (!body) throw new Error('no body');
      body.parent?.updateMatrixWorld(true);
      return new THREE.Box3().setFromObject(body).getSize(new THREE.Vector3());
    };
    return { view, shown, size, feel };
  }

  it.each([[0, 4], [4, 0], [2, 5]] as const)('fills the standing body box after a change from %i to %i points, and it is not built again', async (from, to) => {
    const first = room(from);
    const { view, size } = await start(first);
    const group = view.fighterGroup(PLAYER);
    for (const mass of [from, to]) {
      for (const facing of [1, -1] as const) {
        const now = room(mass);
        playerOf(now).facing = facing;
        view.draw(now, createFeel(ctx, now));
        const box = standBox(playerOf(now), ctx);
        expect(size().x).toBeCloseTo((box.x1 - box.x0) * M, 3);
        expect(size().y).toBeCloseTo((box.y1 - box.y0) * M, 3);
      }
    }
    expect(view.fighterGroup(PLAYER)).toBe(group);
  });

  it.each([['the model', true], ['a plain body', false]] as const)('goes from the old size to the new one, for %s', async (_, hasModel) => {
    let state = room(0);
    const { view, size, feel } = await start(state, hasModel);
    const old = size().x;
    const next = setMass(state, 2);
    state = next.state;
    feel.note(next.events, state);
    const sizes: number[] = [];
    for (let age = 0; age <= GROWTH.ticks; age++) {
      view.draw(state, feel);
      sizes.push(size().x / old);
      const { events, state: after } = step(state, [], ctx);
      state = after;
      feel.note(events, state);
    }
    expect(sizes[0]).toBeCloseTo(1, 3);
    expect(Math.max(...sizes)).toBeCloseTo(1.3 * 1.08, 3);
    expect(sizes.at(-1)).toBeCloseTo(1.3, 3);
  });

  it('gives the pose the height over the floor in the size of the figure, and the body box of the build', async () => {
    const { view, shown } = await start(room(0));
    const high = room(4);
    Object.assign(playerOf(high), { grounded: false, pos: { ...playerOf(high).pos, y: 16000 } });
    view.draw(high, createFeel(ctx, high));
    const f = shown.at(-1);
    expect(f?.pos.y).toBeCloseTo(10000);
    expect(f?.mass).toBe(0);
    // The view never writes the state of the core.
    expect([playerOf(high).pos.y, playerOf(high).mass]).toEqual([16000, 4]);
  });
});
