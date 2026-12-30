// The three planes on the screen (tasks 1126 and 1127): the band of a z value, the lit band of a state, the tones of the bands,
// the duller tones of a fighter on another plane, and the ring of the player.
// Proposal, not confirmed by Bruno: the rules S1 to S4 and S7 to S11 of the planes design. `shell-stage.test.ts` checks how the view draws the bands.
import * as THREE from 'three';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { BUTTON_ORDER, createGame, PLAYER, step, type GameEvent, type GameState } from '../src/core/index.ts';
import { createFeel } from '../src/shell/feel.ts';
import { BAND_TONES, bandOf, bandTone, dullPart, dullStep, litBand, planeBands, tonedColor } from '../src/shell/look/planes.ts';
import { CITY_TONES } from '../src/shell/look/stage-table.ts';
import { makeBoneSkin } from '../src/shell/rig/mesh-file.ts';
import type { LoadedModel } from '../src/shell/rig/registry.ts';
import { dullColor, toHsv, tonesGlsl, type Rgb } from '../src/shell/rig/tones.ts';
import { setStageTones, toonMaterial } from '../src/shell/rig/toon.ts';
import { createView, type View } from '../src/shell/view.ts';
import { loadContext } from './helpers/context.ts';

const ctx = loadContext();
type PlaneButton = 'plane-back' | 'plane-front';

/** Plays the ticks 1 to `ticks`, with a press of the button on tick 1 and a guard press on tick `guardOn`. `lit[n]` is the lit band after the tick n, and `lit[0]` is the start. `zs` has the z of the player in the same way. */
function play(z: number, button: PlaneButton, ticks = 20, guardOn: number | null = null) {
  let state: GameState = createGame({ seed: 1 }, ctx);
  const at = state.fighters[PLAYER];
  if (!at) throw new Error('no player');
  at.pos.z = z;
  const lit = [litBand(state, ctx)];
  const zs = [z];
  const events: GameEvent[] = [];
  for (let tick = 1; tick <= ticks; tick++) {
    const held = tick === 1 ? button : tick === guardOn ? 'guard' : null;
    const buttons = held ? 1 << BUTTON_ORDER.indexOf(held) : 0;
    const result = step(state, [{ kind: 'input', fighter: PLAYER, x: 0, z: 0, buttons }], ctx);
    state = result.state;
    events.push(...result.events);
    lit.push(litBand(state, ctx));
    zs.push(state.fighters[PLAYER]?.pos.z ?? NaN);
  }
  return { lit, zs, state, changed: events.filter((e) => e.name === 'plane_changed') };
}

describe('the bands', () => {
  it('are one gap deep, with the plane in the middle', () => {
    expect(planeBands(ctx)).toEqual([{ from: 0, to: 10000 }, { from: 10000, to: 20000 }, { from: 20000, to: 30000 }]);
    const { zTmm } = ctx.content.rules.planes;
    expect(planeBands(ctx).map(({ from, to }) => (from + to) / 2)).toEqual([...zTmm]);
  });

  it.each([[0, 0], [5000, 0], [9999, 0], [10001, 1], [15000, 1], [19999, 1], [20001, 2], [25000, 2], [30000, 2]])('has the z %i in the band %i', (z, band) => {
    expect(bandOf(z, ctx)).toBe(band);
  });
});

describe('the lit band', () => {
  it.each([
    [15000, 'plane-front', 1, 2], [15000, 'plane-back', 1, 0], [5000, 'plane-front', 0, 1], [25000, 'plane-back', 2, 1],
    // From a place between two planes: a hit in a plane change leaves a fighter there.
    [14000, 'plane-front', 1, 2], [19000, 'plane-front', 1, 2], [10500, 'plane-back', 1, 0], [16001, 'plane-back', 1, 0],
  ] as const)('changes on tick 7 of a change from the z %i with %s, on the tick of plane_changed', (z, button, from, to) => {
    const { lit, changed } = play(z, button);
    expect([lit[6], lit[7], lit[8]]).toEqual([from, to, to]);
    expect(lit).toEqual([...Array<number>(7).fill(from), ...Array<number>(14).fill(to)]);
    // The time of an event counts from 0.
    expect(changed.map((e) => [e.time + 1, e.detail.from, e.detail.to])).toEqual([[7, from, to]]);
  });

  it('stays when a guard press ends the change in its startup', () => {
    const { lit, changed } = play(15000, 'plane-front', 20, 2);
    expect(new Set(lit)).toEqual(new Set([1]));
    expect(changed).toEqual([]);
  });

  it('is none with no player', () => {
    expect(litBand({ ...createGame({ seed: 1 }, ctx), fighters: [] }, ctx)).toBeNull();
  });
});

describe('the tones', () => {
  it('make the back band and the front band 6 percent darker, and the band of the player 8 percent lighter', () => {
    expect([0, 1, 2].map((plane) => bandTone(plane, null))).toEqual([0.94, 1, 0.94]);
    for (const plane of [0, 1, 2]) expect(bandTone(plane, plane) / bandTone(plane, null)).toBeCloseTo(1.08, 9);
  });

  it('change no band by 10 percent or more, and stay under 10 percent from the floor tone', () => {
    for (const plane of [0, 1, 2]) {
      const tones = [null, 0, 1, 2].map((lit) => bandTone(plane, lit));
      expect(Math.max(...tones) / Math.min(...tones) - 1).toBeLessThan(0.1);
      for (const tone of tones) expect(Math.abs(tone - 1)).toBeLessThan(0.1);
    }
  });

  it('change the value of a color, and not its hue or its saturation', () => {
    const before = toHsv(tonedColor(0xd8cce8, 1));
    const after = toHsv(tonedColor(0xd8cce8, BAND_TONES.lit));
    expect(after.v / before.v).toBeCloseTo(BAND_TONES.lit, 9);
    expect([after.h, after.s].map((n) => n.toFixed(6))).toEqual([before.h, before.s].map((n) => n.toFixed(6)));
  });
});

describe('the duller tones of a fighter on another plane (S8, S9)', () => {
  it('are 0, 4 and 8 steps for a distance of 0, 1 and 2 planes: 0, 15 and 30 percent of the way', () => {
    const { zTmm } = ctx.content.rules.planes;
    const steps = zTmm.map((playerZ) => zTmm.map((z) => dullStep(z, playerZ, ctx)));
    expect(steps).toEqual([[0, 4, 8], [4, 0, 4], [8, 4, 0]]);
    expect([0, 4, 8].map((n) => dullPart(n).toFixed(9))).toEqual(['0.000000000', '0.150000000', '0.300000000']);
  });

  it('change in 4 equal steps', () => {
    for (const n of [1, 2, 3, 4, 5, 6, 7, 8]) expect(dullPart(n) - dullPart(n - 1)).toBeCloseTo(0.15 / 4, 9);
  });

  // The travel is the ticks 4 to 11 of a change. Each row: the place of the other fighter, the change of the player, and the tick of each new step.
  it.each([
    ['away from it', 15000, 15000, 'plane-front', [[5, 1], [7, 2], [9, 3], [11, 4]]],
    ['away from it, to the back', 15000, 15000, 'plane-back', [[5, 1], [7, 2], [9, 3], [11, 4]]],
    ['to its plane', 15000, 5000, 'plane-front', [[4, 3], [6, 2], [8, 1], [10, 0]]],
    ['from one plane to two planes away', 25000, 15000, 'plane-back', [[5, 5], [7, 6], [9, 7], [11, 8]]],
    ['from two planes to one plane away', 25000, 5000, 'plane-front', [[4, 7], [6, 6], [8, 5], [10, 4]]],
  ] as const)('change on each second tick of the travel, when the player goes %s', (_, z, from, button, expected) => {
    const steps = play(from, button).zs.map((playerZ) => dullStep(z, playerZ, ctx));
    expect(steps.flatMap((n, tick) => (tick > 0 && n !== steps[tick - 1] ? [[tick, n]] : []))).toEqual(expected);
  });

  const SHADE: Rgb = { r: 0.2, g: 0.1, b: 0.6 };
  const SHOWN: Rgb = { r: 1, g: 0.5, b: 0.2 };

  it('go toward the shade color, and the shader text gives the same colors', () => {
    const near = ({ r, g, b }: Rgb): string[] => [r, g, b].map((c) => c.toFixed(6));
    expect(near(dullColor(SHOWN, SHADE, 0))).toEqual(near(SHOWN));
    expect(near(dullColor(SHOWN, SHADE, 0.15))).toEqual(near({ r: 0.88, g: 0.44, b: 0.26 }));
    expect(near(dullColor(SHOWN, SHADE, 0.3))).toEqual(near({ r: 0.76, g: 0.38, b: 0.32 }));
    const [, line] = /vec3 toneDull\( vec3 shown, vec3 shade, float part \) \{\n(.+)\n\}/.exec(tonesGlsl()) ?? [];
    const toneDull = new Function('shown', 'shade', 'part', `
      const mix = (a, b, t) => a * (1 - t) + b * t;
      const vec3 = (r, g, b) => ({ r, g, b });
      ${line}`) as typeof dullColor;
    for (const part of [0, 0.0375, 0.15, 0.3]) expect(near(toneDull(SHOWN, SHADE, part))).toEqual(near(dullColor(SHOWN, SHADE, part)));
  });

  it('come after the tones of the stage and before the flash of a hit, and with no stage they do nothing', () => {
    const { fragmentShader, uniforms } = compiled(toonMaterial({ color: 0xffffff }).material);
    const [stage, dull, flash] = ['toneShown = toneOnStage(', 'toneShown = toneDull( toneShown, stageShade, stageOn * dull );', 'mix( gl_FragColor.rgb, tintColor, tintAmount )'].map((text) => fragmentShader.indexOf(text));
    expect(stage).toBeGreaterThan(0);
    expect(dull).toBeGreaterThan(stage ?? 0);
    expect(flash).toBeGreaterThan(dull ?? 0);
    expect(uniforms.dull?.value).toBe(0);
  });
});

/** The shader that three compiles for a material. The uniforms are those of the material, so they show each later change. */
function compiled(material: THREE.Material): { uniforms: Record<string, { value: unknown }>; fragmentShader: string } {
  const shader = { uniforms: {} as Record<string, { value: unknown }>, vertexShader: '', fragmentShader: '#include <opaque_fragment>' };
  material.onBeforeCompile(shader as unknown as THREE.WebGLProgramParametersWithUniforms, null as unknown as THREE.WebGLRenderer);
  return shader;
}

describe('the view', () => {
  const M = 1 / 10000;
  const DUMMY = 1;

  beforeEach(() => {
    const pen = { measureText: () => ({ width: 40 }), strokeText: () => undefined, fillText: () => undefined };
    vi.stubGlobal('document', { createElement: () => ({ width: 0, height: 0, getContext: () => pen }) });
  });
  afterEach(() => {
    setStageTones(null);
    vi.unstubAllGlobals();
  });

  /** A view with no graphics card. `draw` puts the two fighters at a z and draws one frame. */
  const start = (search: string, load: () => Promise<LoadedModel>, playerFighter = 'fox') => {
    vi.stubGlobal('window', { location: { search }, devicePixelRatio: 1, __fb: { errors: [] } });
    const view: View = createView({} as HTMLCanvasElement, ctx, { boxes: false, load, renderer: { render: () => undefined, setSize: () => undefined } });
    const first = createGame({ seed: 1, playerFighter }, ctx);
    const draw = (playerZ: number, dummyZ: number, change: Partial<GameState['fighters'][number]> = {}): void => {
      const state = { ...first, fighters: first.fighters.map((f) => (f.id === PLAYER ? { ...f, ...change, pos: { ...f.pos, ...change.pos, z: playerZ } } : { ...f, pos: { ...f.pos, z: dummyZ } })) };
      view.draw(state, createFeel(ctx, state));
    };
    return { view, first, draw };
  };
  const never = (): Promise<never> => new Promise(() => undefined);
  const oneBone = (): Promise<LoadedModel> => Promise.resolve({
    make: ({ color }) => {
      const geometry = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0], 3));
      return { object: makeBoneSkin({ geometry, boneNames: ['bone'], rest: [{ x: 0, y: 0, z: 0 }], map: null }, color ?? 0xcc6600).root, show: () => undefined, setTint: () => undefined };
    },
    dispose: () => undefined,
  });
  const meshesOf = (view: View, id: number): THREE.Mesh<THREE.BufferGeometry, THREE.Material>[] => {
    const found: THREE.Mesh<THREE.BufferGeometry, THREE.Material>[] = [];
    view.fighterGroup(id)?.traverse((o) => { if (o instanceof THREE.Mesh) found.push(o as THREE.Mesh<THREE.BufferGeometry, THREE.Material>); });
    return found;
  };
  const ringOf = (view: View): THREE.LineLoop<THREE.BufferGeometry, THREE.LineBasicMaterial> =>
    view.scene.children.find((o) => o.name === 'player ring') as THREE.LineLoop<THREE.BufferGeometry, THREE.LineBasicMaterial>;
  const shadowOf = (view: View, id: number): THREE.Mesh | undefined =>
    view.scene.children.filter((o): o is THREE.Mesh => o instanceof THREE.Mesh && o.geometry instanceof THREE.CircleGeometry)[id];
  const sizeOf = (o: THREE.Object3D): THREE.Vector3 => {
    o.updateMatrixWorld(true);
    return new THREE.Box3().setFromObject(o).getSize(new THREE.Vector3());
  };

  it('gives the model on another plane the duller tones, and the player never', async () => {
    const { view, draw } = start('', oneBone);
    draw(15000, 15000);
    await new Promise((done) => setImmediate(done));
    for (const [playerZ, dummyZ, part] of [[15000, 15000, 0], [5000, 15000, 0.15], [5000, 25000, 0.3], [17500, 15000, 0.0375], [15000, 15000, 0]] as const) {
      draw(playerZ, dummyZ);
      const dullOf = (id: number): number => {
        const toon = meshesOf(view, id).map(({ material }) => material).find((m) => m instanceof THREE.MeshToonMaterial);
        if (!toon) throw new Error('no model');
        return compiled(toon).uniforms.dull?.value as number;
      };
      expect(dullOf(PLAYER)).toBe(0);
      expect(dullOf(DUMMY)).toBeCloseTo(part, 9);
    }
  });

  it.each(['', '?greybox=1'])('gives a plain body the duller colors, and its own color back (%j)', (search) => {
    const { view, draw } = start(search, never);
    const colorOf = (id: number): Rgb => (meshesOf(view, id)[0]?.material as THREE.MeshLambertMaterial).color.getRGB({ r: 0, g: 0, b: 0 }, THREE.SRGBColorSpace);
    draw(15000, 15000);
    const [player, dummy] = [colorOf(PLAYER), colorOf(DUMMY)];
    for (const [z, part] of [[25000, 0.15], [15000, 0]] as const) {
      draw(z, 15000);
      const want = dullColor(dummy, CITY_TONES.shade, part);
      for (const c of ['r', 'g', 'b'] as const) {
        // The way to linear colors and back is exact to about 5 digits.
        expect(colorOf(DUMMY)[c]).toBeCloseTo(want[c], 4);
        expect(colorOf(PLAYER)[c]).toBeCloseTo(player[c], 4);
      }
    }
  });

  it.each([['fox', ''], ['fox', '?greybox=1'], ['quad', ''], ['slime', '']])('draws one ring of the player around its shadow, 1.15 times as wide (S10): %s %j', (fighter, search) => {
    const { view, draw } = start(search, never, fighter);
    for (const [z, y] of [[5000, 0], [15000, 0], [25000, 0], [25000, 9000]] as const) {
      draw(z, 15000, { grounded: y === 0, pos: { x: 30000, y, z } });
      const [ring, shadow] = [ringOf(view), shadowOf(view, PLAYER)];
      if (!shadow) throw new Error('no shadow');
      expect(ring.visible).toBe(true);
      expect(ring.position.toArray()).toEqual(shadow.position.toArray());
      expect(ring.position.z).toBeCloseTo(z * M, 9);
      const [outer, inner] = [sizeOf(ring), sizeOf(shadow)];
      expect(outer.x / inner.x).toBeCloseTo(1.15, 2);
      expect(outer.z / inner.z).toBeCloseTo(1.15, 2);
      expect(outer.y).toBeCloseTo(0, 6);
    }
    // A line of the graphics card has the width of one pixel of the canvas: one dot.
    const { material } = ringOf(view);
    expect([material.color.getHex(), material.linewidth, material.transparent]).toEqual([0xe8842c, 1, false]);
    expect(view.scene.children.filter((o) => o.name === 'player ring')).toHaveLength(1);
  });

  it('hides the ring with a player that has no body, and with no player', () => {
    const { view, first, draw } = start('', never);
    draw(15000, 15000);
    expect(ringOf(view).visible).toBe(true);
    const nobody = { ...first, fighters: [] };
    view.draw(nobody, createFeel(ctx, nobody));
    expect(ringOf(view).visible).toBe(false);
  });

  it('orders the bodies by their depth, over the shadows and the ring and under the names (S11)', async () => {
    for (const load of [never, oneBone]) {
      const { view, draw } = start('', load);
      draw(5000, 25000);
      await new Promise((done) => setImmediate(done));
      draw(5000, 25000);
      const bodies = [PLAYER, DUMMY].flatMap((id) => meshesOf(view, id));
      expect(bodies.length).toBeGreaterThanOrEqual(4);
      for (const { renderOrder, material } of bodies) {
        expect([renderOrder, material.depthTest, material.depthWrite, material.depthFunc, material.transparent]).toEqual([0, true, true, THREE.LessEqualDepth, false]);
      }
      const ring = ringOf(view);
      for (const id of [PLAYER, DUMMY]) expect(shadowOf(view, id)?.renderOrder).toBeLessThan(ring.renderOrder);
      expect(ring.renderOrder).toBeLessThan(0);
      expect([ring.material.depthTest, ring.material.depthWrite]).toEqual([true, false]);
    }
    const { view, draw } = start('', never);
    draw(5000, 25000);
    for (const id of [PLAYER, DUMMY]) {
      const name = view.fighterGroup(id)?.children.find((o): o is THREE.Sprite => o instanceof THREE.Sprite);
      expect(name?.renderOrder).toBeGreaterThan(0);
      expect(name?.material.depthTest).toBe(false);
    }
  });

  it('adds no scale for a plane (S7)', () => {
    const { view, draw } = start('', never);
    const sizes = ctx.content.rules.planes.zTmm.map((z) => {
      draw(z, z);
      return [PLAYER, DUMMY].map((id) => {
        const body = meshesOf(view, id)[0];
        if (!body) throw new Error('no body');
        expect(view.fighterGroup(id)?.scale.toArray()).toEqual([1, 1, 1]);
        return sizeOf(body).toArray().map((n) => n.toFixed(6));
      });
    });
    expect(sizes[1]).toEqual(sizes[0]);
    expect(sizes[2]).toEqual(sizes[0]);
  });
});
