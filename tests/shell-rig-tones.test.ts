// The four flat tones of the toon material (task 0810): the rules L1 to L8, one table for the function and the shader, and the tint.
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { textureBase, TONE_TABLE, toHsv, toneColor, toneIndex, tonesGlsl, type Rgb, type StageTones, type ToneTable } from '../src/shell/rig/tones.ts';
import { setStageTones, toonMaterial } from '../src/shell/rig/toon.ts';

const rgb = (hex: number): Rgb => ({ r: ((hex >> 16) & 255) / 255, g: ((hex >> 8) & 255) / 255, b: (hex & 255) / 255 });
const hex = ({ r, g, b }: Rgb): string => `#${[r, g, b].map((c) => Math.round(c * 255).toString(16).padStart(2, '0')).join('')}`;
/** A cosine in the middle of each tone, from light to deep. */
const COSINES = [0.9, 0.5, 0, -0.7] as const;

const ORANGE = rgb(0xcc6600);
const WHITE = rgb(0xffffff);
const GREY = rgb(0x808080);
const BLUE = rgb(0x3366cc);
const BROWN = rgb(0x4d3019);
const BASES = { ORANGE, WHITE, GREY, BLUE, BROWN };

/** A made-up stage: an orange light and a blue violet shade. */
const STAGE: StageTones = { light: rgb(0xff8a3a), shade: rgb(0x3a2a9a) };

/** The table with no color steps, so a test can read a hue. */
const SMOOTH: ToneTable = { ...TONE_TABLE, steps: 1_000_001 };
/** Hue in degrees, saturation and value of the four tones. */
const smoothTones = (base: Rgb) => COSINES.map((c) => {
  const { h, s, v } = toHsv(toneColor(base, c, SMOOTH));
  return { h: h * 360, s, v };
});

/** Fails if a hue, a saturation or a value is not the expected one. The hue of a tone with no saturation has no meaning. */
function expectTones(base: Rgb, expected: readonly (readonly [h: number | null, s: number, v: number])[]): void {
  smoothTones(base).forEach((tone, i) => {
    const [h, s, v] = expected[i] ?? [null, -1, -1];
    if (h !== null) expect(tone.h, `hue ${i}`).toBeCloseTo(h, 1);
    expect(tone.s, `saturation ${i}`).toBeCloseTo(s, 3);
    expect(tone.v, `value ${i}`).toBeCloseTo(v, 3);
  });
}

describe('the four tones', () => {
  it('change at the cosines 0.74, 0.22 and -0.36 (L1)', () => {
    expect([1, 0.741, 0.74, 0.221, 0.22, -0.359, -0.36, -1].map((c) => toneIndex(c))).toEqual([0, 0, 1, 1, 2, 2, 3, 3]);
  });

  it('are flat: each cosine of one tone gives the same color', () => {
    for (const base of Object.values(BASES)) {
      const seen = new Set(Array.from({ length: 201 }, (_, i) => hex(toneColor(base, i / 100 - 1))));
      expect(seen.size).toBeLessThanOrEqual(4);
      expect(seen.size).toBeGreaterThanOrEqual(base === WHITE ? 3 : 4);
    }
  });

  it('of orange go 14 degrees to yellow, then 25 and 43 degrees to violet by way of red (L2 to L4)', () => {
    // The base: hue 30, saturation 1, value 0.8.
    expectTones(ORANGE, [[44, 0.78, 0.8 * 1.14 + 0.08], [30, 1, 0.8], [5, 1, 0.8 * 0.6], [347, 1, 0.8 * 0.36]]);
  });

  it('of blue go to violet by way of blue, and stop at violet (L2 to L4)', () => {
    // The base: hue 220, saturation 0.75, value 0.8. Violet is 260, so the deep tone turns 40 degrees and not 43.
    expectTones(BLUE, [[206, 0.75 * 0.78, 0.8 * 1.14 + 0.08], [220, 0.75, 0.8], [245, 0.75 * 1.18, 0.8 * 0.6], [260, 0.75 * 1.28, 0.8 * 0.36]]);
  });

  it('of dark brown get more saturation in the shade (L3)', () => {
    const { h, s, v } = toHsv(BROWN);
    const hue = h * 360;
    expectTones(BROWN, [[hue + 14, s * 0.78, v * 1.14 + 0.08], [hue, s, v], [hue - 25, s * 1.18, v * 0.6], [hue - 43 + 360, s * 1.28, v * 0.36]]);
  });

  it('of white and of grey get a blue shade at 0.78 and 0.52 times the value (L5), with the lowest saturations of L3', () => {
    expectTones(WHITE, [[null, 0, 1], [null, 0, 1], [238, 0.3, 0.78], [252, 0.45, 0.52]]);
    const v = 128 / 255;
    expectTones(GREY, [[null, 0, v * 1.14 + 0.08], [null, 0, v], [238, 0.3, v * 0.78], [252, 0.45, v * 0.52]]);
  });

  it('of a pale warm color never go through green on the way to blue', () => {
    for (const s of [0.1, 0.12, 0.14, 0.16, 0.18]) {
      for (const { h } of smoothTones({ r: 1, g: 1 - s * 0.6, b: 1 - s }).slice(2)) expect(h > 230 || h < 30, `${s}: ${h}`).toBe(true);
    }
  });

  it('have these colors on the screen', () => {
    const tones = Object.fromEntries(Object.entries(BASES).map(([name, base]) => [name, COSINES.map((c) => hex(toneColor(base, c)))]));
    // Calculated by hand from the rules L2 to L5 and L7. Light, middle, shade, deep.
    expect(tones).toEqual({
      ORANGE: ['#ffcc33', '#cc6600', '#771100', '#440011'],
      WHITE: ['#ffffff', '#ffffff', '#8888cc', '#554488'],
      GREY: ['#aaaaaa', '#888888', '#444466', '#332244'],
      BLUE: ['#66bbff', '#3366cc', '#111177', '#220044'],
      BROWN: ['#665533', '#553311', '#331111', '#220011'],
    });
  });
});

describe('the tones on a stage (W3)', () => {
  it('of white go toward the light color in the light, and toward the shade color in the shade', () => {
    const [light, middle, shade, deep] = COSINES.map((c) => toneColor(WHITE, c, SMOOTH, STAGE));
    // Calculated by hand from the parts of the table: 14 and 4 percent of the way to the light, 14 and 18 percent to the shade.
    const way = (own: Rgb, to: Rgb, part: number): Rgb => ({ r: own.r + (to.r - own.r) * part, g: own.g + (to.g - own.g) * part, b: own.b + (to.b - own.b) * part });
    const [, , ownShade = WHITE, ownDeep = WHITE] = COSINES.map((c) => toneColor(WHITE, c, SMOOTH));
    const expected = [way(WHITE, STAGE.light, 0.14), way(WHITE, STAGE.light, 0.04), way(ownShade, STAGE.shade, 0.14), way(ownDeep, STAGE.shade, 0.18)];
    [light, middle, shade, deep].forEach((color, i) => {
      for (const c of ['r', 'g', 'b'] as const) expect(color?.[c], `${i} ${c}`).toBeCloseTo(expected[i]?.[c] ?? -1, 4);
    });
    // With the 16 steps, the small part of the middle tone does not move white.
    expect(COSINES.map((c) => hex(toneColor(WHITE, c, TONE_TABLE, STAGE)))).toEqual(['#ffeedd', '#ffffff', '#8877bb', '#554488']);
  });

  it('change only a little: no channel of a color goes more than 3 of its 15 steps, and each color keeps its order from light to deep', () => {
    for (const [name, base] of Object.entries(BASES)) {
      const values = COSINES.map((c) => {
        const [plain, staged] = [toneColor(base, c), toneColor(base, c, TONE_TABLE, STAGE)];
        for (const k of ['r', 'g', 'b'] as const) expect(Math.abs(plain[k] - staged[k]), `${name} ${c}`).toBeLessThan(3.01 / 15);
        return toHsv(staged).v;
      });
      expect(values, name).toEqual([...values].sort((a, b) => b - a));
    }
  });
});

describe('the color of a texture and of the screen', () => {
  it('gets 1.55 times the saturation, and its value loses 6 points and goes up 1.42 times (L6)', () => {
    const { h, s, v } = toHsv(textureBase({ r: 0.6, g: 0.5, b: 0.4 }));
    expect(h * 360).toBeCloseTo(30, 3);
    expect(s).toBeCloseTo((1 / 3) * 1.55, 5);
    expect(v).toBeCloseTo((0.6 - 0.06) * 1.42, 5);
    expect(hex(textureBase(WHITE))).toBe('#ffffff');
    expect(hex(textureBase(rgb(0x0a0a0a)))).toBe('#000000');
  });

  it('has 16 steps in each channel (L7)', () => {
    const seen = new Set<number>();
    for (let i = 0; i <= 400; i++) {
      for (const c of COSINES) for (const x of Object.values(toneColor({ r: i / 400, g: (i * 7 % 401) / 400, b: 0.2 }, c)) as number[]) seen.add(Math.round(x * 15 * 1e6) / 1e6);
    }
    expect([...seen].sort((a, b) => a - b)).toEqual(Array.from({ length: 16 }, (_, i) => i));
  });

  it('has its light at the upper left, in front (L8)', () => {
    const [x, y, z] = TONE_TABLE.light;
    expect(x).toBeLessThan(0);
    expect(y).toBeGreaterThan(0);
    expect(z).toBeGreaterThan(0);
  });
});

// --- the shader text --------------------------------------------------------------------------------------------------

type ShaderColor = (color: Rgb, cosine?: number) => Rgb;
interface ShaderTones {
  readonly toneBase: ShaderColor;
  readonly toneOf: ShaderColor;
  readonly toneOnStage: (color: Rgb, cosine: number, light: Rgb, shade: Rgb, on: number) => Rgb;
}

/** Runs the shader text as JavaScript. The text has only the parts of GLSL that are the same in the two languages (`tonesGlsl`). */
function runGlsl(text: string): ShaderTones {
  const js = text
    .replace(/^(?:float|vec3) (\w+)\(([^)]*)\) \{/gm, (_, name: string, args: string) => `function ${name}(${args.replace(/\b(?:float|vec3) /g, '')}) {`)
    .replace(/^ {2}(?:float|vec3) (\w+) =/gm, '  const $1 =');
  const tools = `
    const { min, max, abs, floor } = Math;
    const clamp = (v, a, b) => min(max(v, a), b);
    const fract = (v) => v - floor(v);
    const mix = (a, b, t) => a * (1 - t) + b * t;
    const vec3 = (r, g, b) => ({ r, g, b });`;
  return new Function(`"use strict";${tools}\n${js}\nreturn { toneBase, toneOf, toneOnStage };`)() as ShaderTones;
}

/** The base colors of this file, and a grid of the color cube. The odd numbers keep each channel away from the edge of a step. */
const SAMPLES: readonly Rgb[] = [
  ...Object.values(BASES),
  ...Array.from({ length: 343 }, (_, i) => ({ r: ((i % 7) + 0.137) / 7, g: ((Math.floor(i / 7) % 7) + 0.291) / 7, b: (Math.floor(i / 49) + 0.413) / 7 })),
];

function expectSame(table: ToneTable): void {
  const shader = runGlsl(tonesGlsl(table));
  const far = (a: Rgb, b: Rgb): number => Math.max(Math.abs(a.r - b.r), Math.abs(a.g - b.g), Math.abs(a.b - b.b));
  let most = 0;
  for (const color of SAMPLES) {
    most = Math.max(most, far(shader.toneBase(color), textureBase(color, table)));
    for (const c of COSINES) {
      const [plain, staged] = [toneColor(color, c, table), toneColor(color, c, table, STAGE)];
      most = Math.max(most, far(shader.toneOf(color, c), plain));
      most = Math.max(most, far(shader.toneOnStage(color, c, STAGE.light, STAGE.shade, 1), staged), far(shader.toneOnStage(color, c, STAGE.light, STAGE.shade, 0), plain));
    }
  }
  expect(most).toBeLessThan(1e-4);
}

describe('the shader text', () => {
  it('gives the same colors as the function', () => {
    expectSame(TONE_TABLE);
    expectSame(SMOOTH);
  });

  it('changes with each number of the table, and still gives the same colors as the function', () => {
    const [light, middle, shade, deep] = TONE_TABLE.tones;
    const all = { above: 0.05, toward: 9, turn: 5, sat: 0.1, minSat: 0.1, value: 0.07, add: 0.03, greyHue: 11, greyTurn: 6, greyValue: 0.05, toLight: 0.07, toShade: 0.09 };
    const other = (tone: typeof light, key: keyof typeof all): typeof light => ({ ...tone, [key]: tone[key] + all[key] });
    const base = { ...TONE_TABLE, steps: SMOOTH.steps };
    const tables: ToneTable[] = (Object.keys(all) as (keyof typeof all)[]).flatMap((key) => [
      { ...base, tones: [other(light, key), middle, shade, deep] },
      { ...base, tones: [light, other(middle, key), shade, deep] },
      { ...base, tones: [light, middle, other(shade, key), deep] },
      // The deep tone has no limit, so its `above` is in no rule.
      ...(key === 'above' ? [] : [{ ...base, tones: [light, middle, shade, other(deep, key)] } as ToneTable]),
    ]);
    tables.push(
      { ...base, grey: { full: 0.05, none: 0.2 } }, { ...base, grey: { full: 0.08, none: 0.4 } },
      { ...base, texture: { ...base.texture, sat: 1.2 } }, { ...base, texture: { ...base.texture, cut: 0.1 } }, { ...base, texture: { ...base.texture, value: 1.1 } },
      { ...base, steps: 8 },
    );
    for (const table of tables) {
      expect(tonesGlsl(table)).not.toBe(tonesGlsl(base));
      expectSame(table);
    }
  });
});

// --- the material -----------------------------------------------------------------------------------------------------

/** The shader that three compiles for a material. */
function compiled(material: THREE.Material): { uniforms: Record<string, { value: unknown }>; fragmentShader: string } {
  const { toon } = THREE.ShaderLib;
  if (!toon) throw new Error('three has no toon shader');
  const { vertexShader, fragmentShader } = toon;
  const shader = { uniforms: {} as Record<string, { value: unknown }>, vertexShader, fragmentShader };
  material.onBeforeCompile(shader as unknown as THREE.WebGLProgramParametersWithUniforms, null as unknown as THREE.WebGLRenderer);
  return shader;
}

describe('the toon material', () => {
  it('has the shader text of the table and its light', () => {
    const { fragmentShader } = compiled(toonMaterial({ color: 0xffffff }).material);
    expect(fragmentShader).toContain(tonesGlsl(TONE_TABLE));
    const light = new THREE.Vector3(...TONE_TABLE.light).normalize();
    const [, x, y, z] = /dot\( normal, vec3\( \(?(-?[\d.]+)\)?, \(?(-?[\d.]+)\)?, \(?(-?[\d.]+)\)? \) \)/.exec(fragmentShader) ?? [];
    expect([x, y, z].map(Number)).toEqual(light.toArray().map((v) => Number(v.toFixed(6))));
  });

  it('changes the colors of a texture only, and not one flat color (L6)', () => {
    const { fragmentShader } = compiled(toonMaterial({ color: 0xffffff }).material);
    expect(fragmentShader).toMatch(/#ifdef USE_MAP\s+toneShown = toneBase\( toneShown \);\s+#endif/);
  });

  it('reads the two colors of the stage from uniforms that all bodies share, so a body from before the stage gets them too', () => {
    const { uniforms, fragmentShader } = compiled(toonMaterial({ color: 0xffffff }).material);
    expect(fragmentShader).toMatch(/toneShown = toneOnStage\( toneShown, dot\( normal, .+ \), stageLight, stageShade, stageOn \);/);
    expect(uniforms.stageOn?.value).toBe(0);
    setStageTones(STAGE);
    expect(uniforms.stageOn?.value).toBe(1);
    expect([uniforms.stageLight, uniforms.stageShade].map((u) => (u?.value as THREE.Vector3).toArray())).toEqual([STAGE.light, STAGE.shade].map(({ r, g, b }) => [r, g, b]));
    setStageTones(null);
    expect(uniforms.stageOn?.value).toBe(0);
  });

  it('puts the tint over the tones, so the flash of a hit is one flat color', () => {
    const toon = toonMaterial({ color: 0xcc6600 });
    const { uniforms, fragmentShader } = compiled(toon.material);
    const writes = [...fragmentShader.matchAll(/gl_FragColor\.rgb = ([^;]+);/g)].map((m) => m[1]);
    expect(writes).toHaveLength(2);
    expect(writes[0]).toContain('toneShown');
    // The last write: at the amount 1, no tone is left.
    expect(writes[1]).toBe('mix( gl_FragColor.rgb, tintColor, tintAmount )');
    expect(uniforms.tintAmount?.value).toBe(0);
    toon.setTint({ color: 0xffffff, amount: 0.92 });
    expect(uniforms.tintAmount?.value).toBe(0.92);
    expect((uniforms.tintColor?.value as THREE.Color).getHex()).toBe(0xffffff);
    toon.setTint(null);
    expect(uniforms.tintAmount?.value).toBe(0);
  });

  it('keeps the flash of a hit near white on each tone', () => {
    // The tint of a hit is white at 0.92 in linear colors (`FLASHES` in view.ts). The darkest base color is the worst case.
    for (const base of [...Object.values(BASES), rgb(0x000000)]) {
      for (const c of COSINES) {
        const tone = new THREE.Color(hex(toneColor(base, c)));
        const { r, g, b } = tone.lerp(new THREE.Color(0xffffff), 0.92).convertLinearToSRGB();
        expect(Math.min(r, g, b)).toBeGreaterThan(0.95);
      }
    }
  });
});
