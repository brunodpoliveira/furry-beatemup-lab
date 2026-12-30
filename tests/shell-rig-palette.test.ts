// The base colors of a model and the color sets (task 0814, the look rule L13): the search, the shader text, and the twin of the player.
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createGame, DUMMY, PLAYER, type GameState } from '../src/core/index.ts';
import { createFeel } from '../src/shell/feel.ts';
import { makeBoneSkin } from '../src/shell/rig/mesh-file.ts';
import {
  COLOR_SETS, findBaseColors, findPalette, inColorSet, PALETTE_GLSL, PALETTE_RULE, paletteColor, paletteKey, surfaceColors,
  type Palette, type SurfaceColor, type TexturedSurface,
} from '../src/shell/rig/palette.ts';
import type { LoadedModel } from '../src/shell/rig/registry.ts';
import { textureBase, toHsv, type Rgb } from '../src/shell/rig/tones.ts';
import { outlineMaterial, readSurface, toonMaterial, wearColorSet, type Painted } from '../src/shell/rig/toon.ts';
import { createView } from '../src/shell/view.ts';
import { loadContext } from './helpers/context.ts';

const rgb = (hex: number): Rgb => ({ r: ((hex >> 16) & 255) / 255, g: ((hex >> 8) & 255) / 255, b: (hex & 255) / 255 });
const grey = (v: number): Rgb => ({ r: v, g: v, b: v });
const hue = (color: Rgb): number => toHsv(color).h * 360;
/** The angle between two hues. */
const between = (a: number, b: number): number => Math.abs(((a - b + 540) % 360) - 180);

// --- a made-up model --------------------------------------------------------------------------------------------------

const SIZE = 48;
const AREAS = [rgb(0xb06030), rgb(0xb0b0ae), rgb(0x305090)] as const;

/** A picture with three columns of color. Each one has a soft shade: the value goes from 78 to 100 percent along the rows. */
function shadedPixels(): Uint8ClampedArray {
  const pixels = new Uint8ClampedArray(SIZE * SIZE * 4);
  for (let i = 0; i < SIZE * SIZE; i++) {
    const { r, g, b } = AREAS[Math.floor((i % SIZE) / 16)] ?? grey(0);
    const shade = 0.89 + 0.11 * Math.sin(Math.floor(i / SIZE) / 5);
    pixels.set([r * shade * 255, g * shade * 255, b * shade * 255, 255], i * 4);
  }
  return pixels;
}

/** A flat sheet of `count` x `count` squares that shows the whole picture. */
function sheet(count: number): Pick<TexturedSurface, 'points' | 'uv' | 'triangles'> {
  const [points, uv, triangles]: [number[], number[], number[]] = [[], [], []];
  for (let y = 0; y <= count; y++) for (let x = 0; x <= count; x++) {
    points.push(x / count, y / count, 0);
    uv.push(x / count, y / count);
  }
  for (let y = 0; y < count; y++) for (let x = 0; x < count; x++) {
    const a = y * (count + 1) + x;
    triangles.push(a, a + 1, a + count + 1, a + 1, a + count + 2, a + count + 1);
  }
  return { points, uv, triangles };
}

const model = (): TexturedSurface => ({ ...sheet(SIZE), pixels: shadedPixels(), width: SIZE, height: SIZE });

describe('the base colors of a texture', () => {
  it('are 3 for 3 color areas with soft shade, and each area shows its own color everywhere', () => {
    const palette = findPalette(surfaceColors(model()));
    expect(palette).toHaveLength(3);
    const pixels = shadedPixels();
    const shown = AREAS.map(() => new Set<Rgb>());
    for (let i = 0; i < SIZE * SIZE; i++) {
      const [r = 0, g = 0, b = 0] = pixels.subarray(i * 4, i * 4 + 3);
      shown[Math.floor((i % SIZE) / 16)]?.add(paletteColor(palette, textureBase({ r: r / 255, g: g / 255, b: b / 255 })));
    }
    expect(shown.map((s) => s.size)).toEqual([1, 1, 1]);
    const [orange, white, blue] = shown.map((s) => [...s][0] ?? grey(0));
    expect(between(hue(orange ?? grey(0)), hue(AREAS[0]))).toBeLessThan(3);
    expect(between(hue(blue ?? grey(0)), hue(AREAS[2]))).toBeLessThan(3);
    // The white area is a near grey, so it shows with no hue.
    expect(toHsv(white ?? rgb(0xff0000)).s).toBe(0);
  });

  it('are always the same for the same texture, also when its colors come in another order', () => {
    const [first, second] = [findPalette(surfaceColors(model())), findPalette(surfaceColors(model()))];
    expect(second).toEqual(first);
    const other = findPalette([...surfaceColors(model())].reverse());
    expect(other).toHaveLength(first.length);
    other.forEach(({ found }, i) => {
      for (const c of ['r', 'g', 'b'] as const) expect(found[c]).toBeCloseTo(first[i]?.found[c] ?? -1, 9);
    });
  });

  it('come from a module with no random source and no clock', () => {
    // The lint rules of a pure folder also cover this file.
    expect(readFileSync('src/shell/rig/palette.ts', 'utf8')).not.toMatch(/Math\.random|Date|performance|crypto/);
  });

  it('are at most 8, and no two of them are near', () => {
    const many: SurfaceColor[] = Array.from({ length: 1000 }, (_, i) => ({
      color: { r: (i % 10) / 9, g: (Math.floor(i / 10) % 10) / 9, b: Math.floor(i / 100) / 9 }, weight: 1 + (i % 7),
    }));
    const found = findBaseColors(many);
    expect(found).toHaveLength(PALETTE_RULE.most);
    const keys = found.map(paletteKey);
    keys.forEach((a, i) => keys.slice(i + 1).forEach((b) => {
      expect(Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2])).toBeGreaterThanOrEqual(PALETTE_RULE.apart - 1e-9);
    }));
  });

  it('start with the largest part, keep a small part with a strong hue, and leave out a tiny part', () => {
    const [body, eyes, dirt] = [rgb(0x2d2d2d), rgb(0xf0d060), rgb(0x20d0f0)];
    const found = findBaseColors([{ color: eyes, weight: 0.001 }, { color: body, weight: 1 }, { color: dirt, weight: 0.0002 }]);
    expect(found).toHaveLength(2);
    expect(hue(found[1] ?? grey(0))).toBeCloseTo(hue(eyes), 3);
  });

  it('split one color that is in the middle of a grey and a cream', () => {
    const parts = Array.from({ length: 21 }, (_, i) => ({ v: 0.5 + i / 40, weight: i < 6 || i > 14 ? 10 : 1 }));
    const found = findBaseColors(parts.map(({ v, weight }) => ({ color: { r: v, g: v * 0.93, b: v * 0.83 }, weight })));
    expect(found.map((c) => toHsv(c).v).sort((a, b) => a - b).map((v) => Math.round(v * 10) / 10)).toEqual([0.6, 0.9]);
  });

  it('keep a white eye with no hue next to a cream horn', () => {
    const [body, eye, horn] = [rgb(0x00c8f0), rgb(0xf0f0f0), rgb(0xf0dcc0)];
    const [e, h] = [paletteKey(eye), paletteKey(horn)];
    expect(Math.hypot(e[0] - h[0], e[1] - h[1], e[2] - h[2])).toBeLessThan(PALETTE_RULE.apart);
    const palette = findPalette([{ color: body, weight: 1 }, { color: eye, weight: 0.02 }, { color: horn, weight: 0.03 }]);
    expect(palette).toHaveLength(3);
    expect(toHsv(paletteColor(palette, textureBase(eye))).s).toBe(0);
    expect(between(hue(paletteColor(palette, textureBase(horn))), hue(horn))).toBeLessThan(3);
  });

  it('count only the parts of the picture that a triangle shows, by their area', () => {
    // Two triangles show the left column. One of them is 9 times larger and shows the upper half.
    const pixels = new Uint8ClampedArray([255, 0, 0, 255, 0, 255, 0, 255, 0, 0, 255, 255, 255, 255, 255, 255]);
    const colors = surfaceColors({
      points: [0, 0, 0, 3, 0, 0, 0, 3, 0, 0, 0, 0, 1, 0, 0, 0, 1, 0], uv: [0.1, 0.1, 0.4, 0.1, 0.1, 0.4, 0.1, 0.6, 0.4, 0.6, 0.1, 0.9],
      triangles: [0, 1, 2, 3, 4, 5], pixels, width: 2, height: 2,
    });
    expect(colors).toHaveLength(2);
    const [blue, red] = [...colors].sort((a, b) => a.weight - b.weight);
    expect(red?.color).toEqual({ r: 1, g: 0, b: 0 });
    expect(blue?.color).toEqual({ r: 0, g: 0, b: 1 });
    expect((red?.weight ?? 0) / (blue?.weight ?? 1)).toBeCloseTo(9, 6);
  });
});

// --- the color sets ---------------------------------------------------------------------------------------------------

const same = (...colors: Rgb[]): Palette => colors.map((c) => ({ found: c, shown: c }));

describe('the color sets', () => {
  it('leave the set 0 as it is, and turn each hue of the set 1 by one angle', () => {
    const palette = same(rgb(0xf07800), rgb(0x0070d0), rgb(0xffffff));
    expect(COLOR_SETS.map(({ turn }) => turn)).toEqual([0, 187]);
    expect(inColorSet(palette, 0)).toEqual(palette);
    const second = inColorSet(palette, 1);
    expect(second.map(({ found }) => found)).toEqual(palette.map(({ found }) => found));
    second.slice(0, 2).forEach(({ shown, found }) => {
      expect(between(hue(shown), hue(found) + 187)).toBeLessThan(0.01);
      expect(toHsv(shown).s).toBeCloseTo(toHsv(found).s, 9);
      expect(toHsv(shown).v).toBeCloseTo(toHsv(found).v, 9);
    });
    // White has no hue.
    expect(Object.values(second[2]?.shown ?? {})).toEqual([1, 1, 1]);
  });

  it('give the main color of a grey model a hue in the set 1, so two grey fighters differ', () => {
    const [main, other] = inColorSet(same(grey(0.5), grey(0.95)), 1);
    expect(hue(main?.shown ?? grey(0))).toBeCloseTo(350, 3);
    expect(toHsv(main?.shown ?? grey(0))).toMatchObject({ s: expect.closeTo(0.65, 6) as number, v: 0.5 });
    expect(toHsv(other?.shown ?? rgb(0xff0000)).s).toBeCloseTo(0, 9);
  });
});

// --- the shader -------------------------------------------------------------------------------------------------------

interface Vec { readonly r: number; readonly g: number; readonly b: number }

/** Runs the shader text as JavaScript, with the values of the two uniforms. */
function runPalette(uniforms: Record<string, { value: unknown }>): (color: Rgb) => Rgb {
  const js = PALETTE_GLSL
    .replace(/^uniform .*$/gm, '')
    .replace(/^vec3 (\w+)\( vec3 c \) \{/gm, 'function $1( c ) {')
    .replace(/\b(?:float|vec3|int) (\w+) =/g, 'let $1 =');
  const values = (name: string): Vec[] => (uniforms[name]?.value as THREE.Vector3[]).map(({ x, y, z }) => ({ r: x, g: y, b: z }));
  return new Function('paletteKeys', 'paletteShown', `"use strict";
    const { min, max } = Math;
    const vec3 = (r, g, b) => ({ r, g, b });
    const distance = (p, q) => Math.hypot(p.r - q.r, p.g - q.g, p.b - q.b);
    ${js}
    return paletteBase;`)(values('paletteKeys'), values('paletteShown')) as (color: Rgb) => Rgb;
}

/** The shader that three compiles for a material. */
function compiled({ material }: Painted<THREE.Material>): { uniforms: Record<string, { value: unknown }>; fragmentShader: string } {
  const { toon } = THREE.ShaderLib;
  if (!toon) throw new Error('three has no toon shader');
  const shader = { uniforms: {} as Record<string, { value: unknown }>, vertexShader: toon.vertexShader, fragmentShader: toon.fragmentShader };
  material.onBeforeCompile(shader as unknown as THREE.WebGLProgramParametersWithUniforms, null as unknown as THREE.WebGLRenderer);
  return shader;
}

describe('the shader of a palette', () => {
  const PALETTE = inColorSet(same(rgb(0xf07800), rgb(0xeeeaec), rgb(0x0070d0), rgb(0x180c04)), 1);

  it('gives the same colors as the function, for the body and for its outline', () => {
    for (const make of [toonMaterial, outlineMaterial]) {
      const shader = runPalette(compiled(make({ map: new THREE.Texture(), palette: PALETTE })).uniforms);
      for (let i = 0; i < 1000; i++) {
        const color = { r: ((i % 10) + 0.137) / 10, g: ((Math.floor(i / 10) % 10) + 0.291) / 10, b: (Math.floor(i / 100) + 0.413) / 10 };
        expect(shader(color)).toEqual({ ...paletteColor(PALETTE, color) });
      }
    }
  });

  it('comes between the base color and the tones, and only for a texture with a palette', () => {
    const map = new THREE.Texture();
    for (const make of [toonMaterial, outlineMaterial]) {
      const text = compiled(make({ map, palette: PALETTE })).fragmentShader;
      expect(text).toMatch(/toneShown = toneBase\( toneShown \);\s+#endif\s+toneShown = paletteBase\( toneShown \);/);
      expect(text.indexOf('paletteBase( toneShown )')).toBeLessThan(text.search(/toneO(?:f|nStage)\( toneShown/));
      for (const paint of [{ color: 0x8a93a6 }, { map }, { map, palette: null }]) expect(compiled(make(paint)).fragmentShader).not.toContain('paletteBase');
      const keys = [{ map, palette: PALETTE }, { map }].map((paint) => make(paint).material.customProgramCacheKey());
      expect(keys[0]).not.toBe(keys[1]);
    }
  });

  it('has no color of a model in its text', () => {
    const other = same(rgb(0x123456));
    const map = new THREE.Texture();
    expect(compiled(toonMaterial({ map, palette: other })).fragmentShader).toBe(compiled(toonMaterial({ map, palette: PALETTE })).fragmentShader);
  });
});

// --- the figures ------------------------------------------------------------------------------------------------------

/** A body on one bone with the made-up texture. */
function texturedBody(color?: number): { root: THREE.Group; body: THREE.MeshToonMaterial; line: THREE.MeshBasicMaterial; map: THREE.Texture } {
  const { points, uv, triangles } = sheet(SIZE);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute([...Array.from(points)], 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute([...Array.from(uv)], 2));
  geometry.setIndex([...Array.from(triangles)]);
  const map = new THREE.Texture({ width: SIZE, height: SIZE } as unknown as HTMLImageElement);
  readSurface(geometry, map);
  const { root } = makeBoneSkin({ geometry, boneNames: ['bone'], rest: [{ x: 0, y: 0, z: 0 }], map }, color);
  const [body, line] = root.children.flatMap((o) => (o instanceof THREE.SkinnedMesh ? [o.material as unknown] : []));
  return { root, body: body as THREE.MeshToonMaterial, line: line as THREE.MeshBasicMaterial, map };
}

/** The hue of the main base color that a material shows, in degrees. */
function mainHue(material: THREE.Material): number {
  const [first] = compiled({ material, setPaint: () => undefined }).uniforms.paletteShown?.value as THREE.Vector3[];
  return hue({ r: first?.x ?? 0, g: first?.y ?? 0, b: first?.z ?? 0 });
}

describe('two equal fighters', () => {
  const ctx = loadContext();

  beforeEach(() => {
    const picture = { data: shadedPixels(), width: SIZE, height: SIZE };
    const pen = { drawImage: () => undefined, getImageData: () => picture, measureText: () => ({ width: 40 }), strokeText: () => undefined, fillText: () => undefined };
    vi.stubGlobal('document', { createElement: () => ({ width: 0, height: 0, getContext: () => pen }) });
    vi.stubGlobal('window', { location: { search: '' }, devicePixelRatio: 1 });
  });
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('get the second color set on the body and on its outline, also over one flat color', () => {
    for (const color of [undefined, 0x8a93a6]) {
      const { root, body, line, map } = texturedBody(color);
      expect(body.map).toBe(color === undefined ? map : null);
      wearColorSet(new THREE.Group().add(root), 1);
      for (const material of [body, line]) {
        const { version } = material;
        expect(material.map).toBe(map);
        expect(material.color.getHex()).toBe(0xffffff);
        const second = mainHue(material);
        wearColorSet(root, 0);
        expect(between(second, mainHue(material) + 187)).toBeLessThan(0.01);
        expect(material.version).toBeGreaterThan(version);
        wearColorSet(root, 1);
      }
    }
  });

  it('keep a flat color on a body with no texture', () => {
    const geometry = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0], 3));
    const { root } = makeBoneSkin({ geometry, boneNames: ['bone'], rest: [{ x: 0, y: 0, z: 0 }], map: null }, 0x8a93a6);
    wearColorSet(root, 1);
    const [body] = root.children.flatMap((o) => (o instanceof THREE.SkinnedMesh ? [o.material as THREE.MeshToonMaterial] : []));
    expect(body?.color.getHex()).toBe(0x8a93a6);
  });

  it('show it in the room: the twin of the player, and no fighter that is another one', async () => {
    const load = (): Promise<LoadedModel> => Promise.resolve({
      make: ({ color }) => ({ object: texturedBody(color).root, show: () => undefined, setTint: () => undefined }), dispose: () => undefined,
    });
    const renderer = { render: () => undefined, setSize: () => undefined };
    const view = createView({} as HTMLCanvasElement, ctx, { boxes: false, load, renderer });
    const draw = async (playerFighter: string, dummyFighter: string): Promise<THREE.MeshToonMaterial[]> => {
      const state: GameState = createGame({ seed: 1, playerFighter, dummyFighter }, ctx);
      view.draw(state, createFeel(ctx, state));
      await new Promise((done) => setImmediate(done));
      view.draw(state, createFeel(ctx, state));
      return [PLAYER, DUMMY].map((id) => {
        let found: THREE.MeshToonMaterial | undefined;
        view.fighterGroup(id)?.traverse((o) => { if (o instanceof THREE.SkinnedMesh) found ??= o.material as THREE.MeshToonMaterial; });
        if (!found) throw new Error('no body');
        return found;
      });
    };
    const [first, twin] = await draw('fox', 'fox');
    if (!first || !twin) throw new Error('no fighters');
    expect(twin.map).not.toBeNull();
    expect(between(mainHue(twin), mainHue(first) + 187)).toBeLessThan(0.01);
    // The player becomes another fighter, and the dummy place keeps its fighter.
    const [, dummy] = await draw('wolf', 'fox');
    expect([dummy?.map, dummy?.color.getHex()]).toEqual([null, 0x8a93a6]);
    const [, again] = await draw('fox', 'fox');
    expect(again?.map).not.toBeNull();
  });
});
