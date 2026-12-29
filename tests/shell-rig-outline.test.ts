// The outline of the fighters (task 0811, the look rule L9): its color for a color under it, and its width in dots.
// Since task 0814, the width follows the size of a dot.
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { DOTS, dotGrid, LOOK } from '../src/shell/look/settings.ts';
import { makeBoneSkin } from '../src/shell/rig/mesh-file.ts';
import { BODIES } from '../src/shell/rig/skeleton.ts';
import { slimeSource } from '../src/shell/rig/slime-model.ts';
import { SLIME_STAND } from '../src/shell/rig/slime-poses.ts';
import { sampleSlime } from '../src/shell/rig/slime-sampler.ts';
import { swell } from '../src/shell/rig/slime-swell.ts';
import { TONE_TABLE, toHsv, toneColor, tonesGlsl, type Rgb } from '../src/shell/rig/tones.ts';
import { LINE_TABLE, OUTLINE, OUTLINE_WAY, outlineMaterial, setOutlineLines } from '../src/shell/rig/toon.ts';
import { createView } from '../src/shell/view.ts';
import { testContext, testFighter } from './helpers/bundle.ts';

const rgb = (hex: number): Rgb => ({ r: ((hex >> 16) & 255) / 255, g: ((hex >> 8) & 255) / 255, b: (hex & 255) / 255 });
const hex = ({ r, g, b }: Rgb): string => `#${[r, g, b].map((c) => Math.round(c * 255).toString(16).padStart(2, '0')).join('')}`;

/** The shader that three compiles for the outline. */
function compiled({ material }: { material: THREE.Material }): { uniforms: Record<string, { value: unknown }>; vertexShader: string; fragmentShader: string } {
  const { basic } = THREE.ShaderLib;
  if (!basic) throw new Error('three has no basic shader');
  const shader = { uniforms: {} as Record<string, { value: unknown }>, vertexShader: basic.vertexShader, fragmentShader: basic.fragmentShader };
  material.onBeforeCompile(shader as unknown as THREE.WebGLProgramParametersWithUniforms, null as unknown as THREE.WebGLRenderer);
  return shader;
}

// --- the color --------------------------------------------------------------------------------------------------------

const BASES = { ORANGE: 0xcc6600, WHITE: 0xffffff, GREY: 0x808080, BLUE: 0x3366cc, BROWN: 0x4d3019 };

describe('the color of the outline', () => {
  it('is a dark color with the hue of the deep tone, for five base colors', () => {
    // Calculated by hand: the hue and the saturation of the deep tone, the value 0.10 + 0.13 x the base value, and 16 steps.
    expect(Object.fromEntries(Object.entries(BASES).map(([name, base]) => [name, hex(toneColor(rgb(base), -1, LINE_TABLE))]))).toEqual({
      ORANGE: '#330011', WHITE: '#222233', GREY: '#221122', BLUE: '#110033', BROWN: '#220011',
    });
  });

  it('has the hue and the saturation of the deep tone, before the color steps', () => {
    for (const [name, base] of Object.entries(BASES)) {
      const [line, deep] = [LINE_TABLE, TONE_TABLE].map((table) => toHsv(toneColor(rgb(base), -1, { ...table, steps: 1_000_001 })));
      if (!line || !deep) throw new Error('no color');
      expect(line.h, name).toBeCloseTo(deep.h, 3);
      expect(line.s, name).toBeCloseTo(deep.s, 3);
      expect(line.v, name).toBeCloseTo(0.1 + 0.13 * toHsv(rgb(base)).v, 3);
    }
  });

  it('has a value of 10 to 23 percent on each color', () => {
    for (let i = 0; i < 1000; i++) {
      const base = { r: (i % 10) / 9, g: (Math.floor(i / 10) % 10) / 9, b: Math.floor(i / 100) / 9 };
      const { v } = toHsv(toneColor(base, -1, LINE_TABLE));
      expect(v, hex(base)).toBeGreaterThanOrEqual(0.1);
      expect(v, hex(base)).toBeLessThanOrEqual(0.23);
    }
  });

  it('comes from the same table in the shader, and only a texture gets the texture gain', () => {
    const { fragmentShader } = compiled(outlineMaterial({ color: 0xffffff }));
    expect(fragmentShader).toContain(tonesGlsl(LINE_TABLE));
    expect(fragmentShader).toMatch(/#ifdef USE_MAP\s+toneShown = toneBase\( toneShown \);\s+#endif\s+gl_FragColor\.rgb = sRGBTransferEOTF\( vec4\( toneOf\( toneShown, -1\.0 \), 1\.0 \) \)\.rgb;/);
  });

  it('starts from the color of the body: one flat color, or the texture with its shade', () => {
    const geometry = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0], 3));
    const map = new THREE.Texture();
    const tone = new THREE.Color(0.9, 1.1, 1.05);
    const parts = { geometry, boneNames: ['bone'], rest: [{ x: 0, y: 0, z: 0 }], map, tone };
    const materials = (color?: number): { body: THREE.MeshToonMaterial; line: THREE.MeshBasicMaterial } => {
      const [body, line] = makeBoneSkin(parts, color).root.children.flatMap((o) => (o instanceof THREE.SkinnedMesh ? [o.material as unknown] : []));
      return { body: body as THREE.MeshToonMaterial, line: line as THREE.MeshBasicMaterial };
    };
    const flat = materials(0x8a93a6);
    expect([flat.body.map, flat.line.map]).toEqual([null, null]);
    expect([flat.body.color.getHex(), flat.line.color.getHex()]).toEqual([0x8a93a6, 0x8a93a6]);
    const textured = materials();
    expect(textured.line.side).toBe(THREE.BackSide);
    expect([textured.body.map, textured.line.map]).toEqual([map, map]);
    expect([textured.body.color.toArray(), textured.line.color.toArray()]).toEqual([tone.toArray(), tone.toArray()]);
  });
});

// --- the width --------------------------------------------------------------------------------------------------------

interface Xyz { readonly x: number; readonly y: number; readonly z: number }
type Way = (m: readonly Xyz[], n: Xyz) => { x: number; y: number };

/** Runs the shader text as JavaScript. The text has only the parts of GLSL that are the same in the two languages (`OUTLINE_WAY`). */
const outlineWay = new Function(`"use strict";
  const { sqrt } = Math;
  const vec2 = (x, y) => ({ x, y });
  const dot = (p, q) => p.x * q.x + p.y * q.y + p.z * q.z;
  const cross = (p, q) => ({ x: p.y * q.z - p.z * q.y, y: p.z * q.x - p.x * q.z, z: p.x * q.y - p.y * q.x });
  ${OUTLINE_WAY.replace('vec2 outlineWay( mat3 m, vec3 n )', 'function outlineWay( m, n )').replace(/^ {2}(?:float|vec3) (\w+) =/gm, '  const $1 =')}
  return outlineWay;`)() as Way;

const ASPECT = 16 / 9;
const DIRECTIONS = Array.from({ length: 16 }, (_, i) => ({ x: Math.cos((i * Math.PI) / 8), y: Math.sin((i * Math.PI) / 8) }));

/** The rows of dots of a page with 720 lines. */
const linesOf = (dot: number): number => dotGrid(1280, 720, dot as (typeof DOTS)[number]).rows;

/** How far the vertex shader moves the hull, in units of the picture. The picture is 2 units high. It reads the shader text and the uniform. */
function shaderStep(): number {
  const { uniforms, vertexShader } = compiled(outlineMaterial({ color: 0xffffff }));
  const [, step] = /#include <project_vertex>\s+gl_Position\.xy \+= outlineWay\( mat3\( modelViewMatrix \) \* mat3\( skinMatrix \), normal \)\s+\* vec2\( projectionMatrix\[ 0 \]\[ 0 \] \/ projectionMatrix\[ 1 \]\[ 1 \], 1\.0 \) \* ([\d.]+) \/ outlineLines \* gl_Position\.w;/.exec(vertexShader) ?? [];
  return Number(step) / Number(uniforms.outlineLines?.value);
}

/**
 * The width of the outline in dots, in 16 directions of the picture: how far the hull goes past the body there.
 * It does the same steps as the vertex shader. The camera looks at the middle of the body from this distance, from a little above.
 * The picture has `lines` rows of dots.
 */
function lineWidths(mesh: THREE.SkinnedMesh, distance: number, lines = linesOf(LOOK.dot)): number[] {
  const move = (shaderStep() * lines) / 2;
  let top: THREE.Object3D = mesh;
  while (top.parent) top = top.parent;
  top.updateMatrixWorld(true);
  mesh.skeleton.update();
  const middle = new THREE.Vector3(0.1, 0.4, 0);
  const camera = new THREE.PerspectiveCamera(30, ASPECT, 0.1, 200);
  camera.position.copy(middle).add(new THREE.Vector3(0, distance * 0.17, distance));
  camera.lookAt(middle);
  camera.updateMatrixWorld(true);
  const modelView = new THREE.Matrix4().multiplyMatrices(camera.matrixWorldInverse, mesh.matrixWorld);
  const [position, normal, index, weight] = ['position', 'normal', 'skinIndex', 'skinWeight'].map((name) => mesh.geometry.getAttribute(name));
  if (!position || !normal || !index || !weight) throw new Error('the mesh has no skin');

  const most = DIRECTIONS.map(() => ({ body: -Infinity, hull: -Infinity }));
  const [bone, all, p] = [new THREE.Matrix4(), new THREE.Matrix4(), new THREE.Vector3()];
  for (let i = 0; i < position.count; i++) {
    const sum = new Array<number>(16).fill(0);
    for (let k = 0; k < 4; k++) {
      const w = weight.getComponent(i, k);
      if (w === 0) continue;
      bone.fromArray(mesh.skeleton.boneMatrices as unknown as number[], index.getComponent(i, k) * 16);
      bone.elements.forEach((e, j) => { sum[j] = (sum[j] ?? 0) + e * w; });
    }
    all.fromArray(sum).premultiply(mesh.bindMatrixInverse).multiply(mesh.bindMatrix).premultiply(modelView);
    p.fromBufferAttribute(position, i).applyMatrix4(all).applyMatrix4(camera.projectionMatrix);
    const columns = [0, 4, 8].map((c) => ({ x: all.elements[c] ?? 0, y: all.elements[c + 1] ?? 0, z: all.elements[c + 2] ?? 0 }));
    const way = outlineWay(columns, { x: normal.getX(i), y: normal.getY(i), z: normal.getZ(i) });
    const [x, y] = [(p.x * ASPECT * lines) / 2, (p.y * lines) / 2];
    DIRECTIONS.forEach((d, k) => {
      const far = most[k];
      if (!far) return;
      far.body = Math.max(far.body, x * d.x + y * d.y);
      far.hull = Math.max(far.hull, (x + way.x * move) * d.x + (y + way.y * move) * d.y);
    });
  }
  return most.map(({ body, hull }) => hull - body);
}

/** A ball on one bone. `bone` is the scale of the bone, and `object` is the scale of the model with its mirror. */
function ball(bone: THREE.Vector3, object: THREE.Vector3): THREE.SkinnedMesh {
  const geometry = new THREE.SphereGeometry(0.4, 96, 64).translate(0, 0.4, 0);
  const { count } = geometry.getAttribute('position');
  geometry.setAttribute('skinIndex', new THREE.BufferAttribute(new Uint16Array(count * 4), 4));
  geometry.setAttribute('skinWeight', new THREE.BufferAttribute(Float32Array.from({ length: count * 4 }, (_, i) => (i % 4 === 0 ? 1 : 0)), 4));
  const skin = makeBoneSkin({ geometry, boneNames: ['bone'], rest: [{ x: 0, y: 0, z: 0 }], map: null });
  const turn = new THREE.Quaternion().setFromEuler(new THREE.Euler(0.4, 0.5, 0.6));
  skin.place([{ pos: { x: 0, y: 0, z: 0 }, rot: { x: turn.x, y: turn.y, z: turn.z, w: turn.w }, scale: [bone.x, bone.y, bone.z] }]);
  const holder = new THREE.Group().add(skin.root);
  holder.scale.copy(object);
  return skin.root.children.find((o) => o instanceof THREE.SkinnedMesh) as THREE.SkinnedMesh;
}

const one = new THREE.Vector3(1, 1, 1);

/** Reads the one mesh of the slime file. A test has no browser, so it does not read the pictures. */
function slimeGeometry(): THREE.BufferGeometry {
  const file = readFileSync('art/plans/slime.glb');
  const jsonLength = file.readUInt32LE(12);
  const json = JSON.parse(file.subarray(20, 20 + jsonLength).toString()) as {
    accessors: { bufferView: number; byteOffset?: number; count: number }[];
    bufferViews: { byteOffset?: number; byteStride?: number }[];
    meshes: { primitives: { attributes: Record<string, number> }[] }[];
  };
  const read = (name: string): THREE.BufferAttribute => {
    const accessor = json.accessors[json.meshes[0]?.primitives[0]?.attributes[name] ?? -1];
    const view = accessor && json.bufferViews[accessor.bufferView];
    if (!accessor || !view) throw new Error(`the model has no ${name}`);
    const start = 20 + jsonLength + 8 + (view.byteOffset ?? 0) + (accessor.byteOffset ?? 0);
    const out = new Float32Array(accessor.count * 3);
    for (let i = 0; i < out.length; i++) out[i] = file.readFloatLE(start + Math.floor(i / 3) * (view.byteStride ?? 12) + (i % 3) * 4);
    return new THREE.BufferAttribute(out, 3);
  };
  return new THREE.BufferGeometry().setAttribute('position', read('POSITION')).setAttribute('normal', read('NORMAL'));
}

describe('the width of the outline', () => {
  afterEach(() => {
    setOutlineLines(linesOf(LOOK.dot));
    vi.unstubAllGlobals();
  });

  const expectOneDot = (widths: readonly number[], name: string, low = 0.98): void => {
    for (const w of widths) {
      expect(w, name).toBeGreaterThan(low);
      expect(w, name).toBeLessThan(1.001);
    }
  };

  it('is 1 dot at each distance of the camera', () => {
    for (const distance of [3, 6, 9.5, 20]) expectOneDot(lineWidths(ball(one, one), distance), `${distance} m`);
  });

  it('is 1 dot for a small body and for a large body', () => {
    for (const size of [0.4, 1, 2.5]) expectOneDot(lineWidths(ball(one, one.clone().multiplyScalar(size)), 9.5), `size ${size}`);
  });

  it('is 1 dot on a body that a bone or the model makes flat, and on its mirror picture', () => {
    for (const bone of [one, new THREE.Vector3(1.6, 0.4, 1.6), new THREE.Vector3(0.5, 2, 0.8)]) {
      for (const object of [one, new THREE.Vector3(-1, 1, 1), new THREE.Vector3(1.2, 0.7, 1.2), new THREE.Vector3(-1.2, 0.7, 1.2)]) {
        expectOneDot(lineWidths(ball(bone, object), 9.5), `${bone.toArray().join()} ${object.toArray().join()}`);
      }
    }
  });

  it('is the same for the smallest slime and for a slime that is full of a large target', () => {
    const source = slimeSource(slimeGeometry(), null);
    const widthsOf = (body: keyof typeof BODIES, width: number, height: number, radius: number | null): number[] => {
      const model = source.create({ body: BODIES[body], width, height });
      const stand = sampleSlime(SLIME_STAND, 0, BODIES[body]);
      model.pose(radius === null ? stand : swell(stand, { x: 0, y: 0, radius, pulled: 1 }), null);
      let mesh: THREE.SkinnedMesh | undefined;
      model.object.traverse((o) => {
        if (o instanceof THREE.SkinnedMesh) mesh ??= o;
      });
      if (!mesh) throw new Error('no mesh');
      return lineWidths(mesh, 9.5);
    };
    // A model file has fewer vertices than the ball, so the last vertex in a direction does not look exactly that way.
    expectOneDot(widthsOf('cub', 0.5, 0.5, null), 'smallest', 0.9);
    expectOneDot(widthsOf('large', 1.2, 1.2, 0.52), 'largest', 0.9);
  });

  it('is in the vertex shader in units of the picture, with the aspect and the distance taken out', () => {
    expect(compiled(outlineMaterial({ color: 0xffffff })).vertexShader).toContain(OUTLINE_WAY);
    expect(OUTLINE.dots).toBe(1);
    // Before a page sets the lines, the 360 dots of the default setting are the 2 units of the height of the picture.
    expect(shaderStep() * 180).toBeCloseTo(1, 6);
  });

  it('is 1 dot with a dot of 1, 2, 3 and 4 pixels', () => {
    expect([1, 2, 3, 4].map(linesOf)).toEqual([720, 360, 240, 180]);
    for (const dot of [1, 2, 3, 4]) {
      setOutlineLines(linesOf(dot));
      expectOneDot(lineWidths(ball(one, one), 9.5, linesOf(dot)), `dot ${dot}`);
    }
  });

  it('follows the picture of the view, for each dot of the settings and for a larger screen', () => {
    const ctx = testContext({ fighters: [testFighter('fox'), testFighter('dummy')] });
    for (const dot of DOTS) {
      vi.stubGlobal('window', { location: { search: `?greybox=1&dot=${dot}` }, devicePixelRatio: 1 });
      let rows = 0;
      const renderer = { render: () => undefined, setSize: (_: number, height: number) => { rows = height; } };
      const view = createView({ style: {} } as unknown as HTMLCanvasElement, ctx, { boxes: false, renderer });
      for (const [width, height] of [[1280, 720], [1920, 1080], [1366, 700]] as const) {
        view.resize(width, height);
        expect(rows).toBe(dotGrid(width, height, dot).rows);
        expect((shaderStep() * rows) / 2, `${dot} ${height}`).toBeCloseTo(1, 6);
      }
    }
  });
});
