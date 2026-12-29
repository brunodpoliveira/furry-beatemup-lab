// The stage of flat shapes (task 0819): the table of the city, the parts of the floor, and how the view shows the stage and the shadow.
// Proposal, not confirmed by Bruno: each limit of the colors comes from the look study (rules R15, W2 and L12).
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createGame, PLAYER, type GameState } from '../src/core/index.ts';
import { createFeel } from '../src/shell/feel.ts';
import { buildStage, cityParts, type StagePart } from '../src/shell/look/stage.ts';
import { CITY, CITY_COLORS, CITY_TONES, SHADOW, type StageColor } from '../src/shell/look/stage-table.ts';
import { toHsv, type Rgb } from '../src/shell/rig/tones.ts';
import { setStageTones, toonMaterial } from '../src/shell/rig/toon.ts';
import { createView, type View } from '../src/shell/view.ts';
import { loadContext } from '../tools/content.ts';

const ctx = loadContext();
const M = 1 / 10000;
const [LENGTH, DEPTH] = [ctx.content.rules.room.lengthTmm * M, ctx.content.rules.room.depthTmm * M];
const rgb = (hex: number): Rgb => ({ r: ((hex >> 16) & 255) / 255, g: ((hex >> 8) & 255) / 255, b: (hex & 255) / 255 });
const names = Object.keys(CITY_COLORS) as StageColor[];
const parts = cityParts(LENGTH, DEPTH);

/** The color of the floor at a place: the last part that covers it. */
function floorAt(x: number, z: number, of: readonly StagePart[] = parts): StageColor | undefined {
  return of.filter(({ points }) => points.every(([, y]) => y === 0) && points.some((p) => p[2] !== points[0]?.[2])).findLast(({ points }) => {
    const sides = points.map(([ax, , az], i) => {
      const [bx, , bz] = points[(i + 1) % points.length] ?? [0, 0, 0];
      return (bx - ax) * (z - az) - (bz - az) * (x - ax);
    });
    return sides.every((s) => s >= 0) || sides.every((s) => s <= 0);
  })?.color;
}

describe('the table of the city', () => {
  it('has each color that a part shows, and no part shows another one', () => {
    expect([...new Set(parts.map(({ color }) => color))].sort()).toEqual([...names].sort());
  });

  it('gives each deep tone a hue: no grey and no black (W2)', () => {
    const deep = names.filter((name) => toHsv(rgb(CITY_COLORS[name])).v < 0.45);
    expect(deep.length).toBeGreaterThan(2);
    for (const name of [...deep.map((n) => CITY_COLORS[n]), SHADOW.color]) expect(toHsv(rgb(name)).s).toBeGreaterThan(0.45);
  });

  it('has a warm light and a blue violet shade, and the fighters get the same two colors (W3)', () => {
    expect([CITY_TONES.light, CITY_TONES.shade]).toEqual([rgb(CITY.light), rgb(CITY.shade)]);
    const [light, shade] = [toHsv(CITY_TONES.light), toHsv(CITY_TONES.shade)];
    expect([light.h * 360 > 15, light.h * 360 < 45, shade.h * 360 > 230, shade.h * 360 < 270]).toEqual([true, true, true, true]);
    expect(light.v).toBeGreaterThan(shade.v);
  });

  it('keeps the floor under the fighters pale (R15)', () => {
    for (const name of CITY.floor.bands.flatMap((b) => b.stones)) {
      const { s, v } = toHsv(rgb(CITY_COLORS[name]));
      expect(s, name).toBeLessThan(0.25);
      expect(v, name).toBeGreaterThan(0.8);
    }
  });

  it('is a file with no three, no page and no clock', () => {
    expect(readFileSync('src/shell/look/stage-table.ts', 'utf8')).not.toMatch(/from 'three'|\b(?:document|window|Date|performance)\b|Math\.random/);
  });
});

describe('the shapes of the city', () => {
  it('are convex, so a fan of triangles fills each one', () => {
    for (const { color, points } of parts) {
      // The two axes of the plane of the part.
      const flat = points.map(([x, y, z]) => (points.every((p) => p[2] === z) ? [x, y] : points.every((p) => p[1] === y) ? [x, z] : [y, z]) as [number, number]);
      const turns = flat.map(([ax, ay], i) => {
        const [bx, by] = flat[(i + 1) % flat.length] ?? [0, 0];
        const [cx, cy] = flat[(i + 2) % flat.length] ?? [0, 0];
        return (bx - ax) * (cy - by) - (by - ay) * (cx - bx);
      });
      expect(turns.every((t) => t > -1e-9) || turns.every((t) => t < 1e-9), `${color} ${JSON.stringify(points)}`).toBe(true);
    }
  });

  it('are the same each time', () => {
    expect(cityParts(LENGTH, DEPTH)).toEqual(parts);
  });

  it('put nothing between the camera and a fighter: over the floor of the belt there is no part', () => {
    const inside = parts.filter(({ points }) => {
      const span = (axis: 0 | 1 | 2): [number, number] => [Math.min(...points.map((p) => p[axis])), Math.max(...points.map((p) => p[axis]))];
      const [[x0, x1], [, y1], [, z1]] = [span(0), span(1), span(2)];
      return x1 > 1e-9 && x0 < LENGTH - 1e-9 && y1 > 0 && z1 > 0;
    });
    expect(inside).toEqual([]);
  });

  it('give the clock 24 marks', () => {
    const { x, z, middle, radius, marks } = CITY.clock;
    const onRing = parts.filter(({ color, points }) => color === 'clockMark' && points.length === 4 && points.every(([px, py, pz]) =>
      pz === z && Math.hypot(px - x, py - middle) > radius * 0.6 && Math.hypot(px - x, py - middle) < radius));
    expect([marks, onRing.length]).toEqual([24, 24]);
  });

  it('are one mesh, so the stage is one draw call, and its floor hides what is under it', () => {
    const stage = buildStage(LENGTH, DEPTH);
    expect(stage.children).toHaveLength(1);
    const { material, renderOrder, geometry } = stage.children[0] as THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
    expect(renderOrder).toBeLessThan(0);
    expect([material.map, material.transparent, material.depthWrite, material.depthTest, material.depthFunc]).toEqual([null, false, true, true, THREE.AlwaysDepth]);
    const triangles = parts.reduce((sum, { points }) => sum + points.length - 2, 0);
    expect(geometry.getAttribute('position').count).toBe(triangles * 3);
    expect(triangles).toBeLessThan(20000);
  });
});

describe('the floor', () => {
  const EDGES: readonly StageColor[] = ['edgeLight', 'edgeWarm'];

  it('shows the far edge and the near edge of the belt along the whole room: a light line, and a deep line outside of it', () => {
    const { light, deep } = CITY.floor.edge;
    for (let x = 0.05; x < LENGTH; x += 0.37) {
      expect(floorAt(x, -light / 2)).toBe('edgeLight');
      expect(floorAt(x, -light - 0.05)).toBe('gutter');
      expect(EDGES).toContain(floorAt(x, DEPTH + light / 4));
      expect(EDGES).toContain(floorAt(x, DEPTH + light * 0.75));
      expect(floorAt(x, DEPTH + light + deep / 2)).toBe('gutter');
    }
  });

  it('has the stones of its band in the belt, and the stones of the street outside of it', () => {
    const { bands, street } = CITY.floor;
    for (let x = -3; x < LENGTH + 3; x += 0.31) {
      for (let z = 0.05; z < DEPTH; z += 0.23) {
        const band = bands.find((b) => z >= b.from * DEPTH && z < b.to * DEPTH);
        const allowed = x > 0 && x < LENGTH ? [...(band?.stones ?? []), band?.joint] : [...street.stones, 'streetJoint'];
        expect(allowed, `${x} ${z}`).toContain(floorAt(x, z));
      }
    }
  });

  it('has bands that cover the belt from its far edge to its near edge with no gap', () => {
    let at = 0;
    for (const { from, to } of CITY.floor.bands) {
      expect(from).toBe(at);
      expect(to).toBeGreaterThan(from);
      at = to;
    }
    expect(at).toBe(1);
  });
});

describe('the view', () => {
  const start = (search: string): { view: View; state: GameState; children: readonly THREE.Object3D[] } => {
    vi.stubGlobal('window', { location: { search }, devicePixelRatio: 1, __fb: { errors: [] } });
    const load = (): Promise<never> => new Promise(() => undefined);
    const view = createView({} as HTMLCanvasElement, ctx, { boxes: false, load, renderer: { render: () => undefined, setSize: () => undefined } });
    const state = createGame({ seed: 1 }, ctx);
    view.draw(state, createFeel(ctx, state));
    return { view, state, children: view.scene.children };
  };
  const shadowsOf = (children: readonly THREE.Object3D[]): THREE.Mesh<THREE.CircleGeometry, THREE.MeshBasicMaterial>[] =>
    children.filter((o): o is THREE.Mesh<THREE.CircleGeometry, THREE.MeshBasicMaterial> => o instanceof THREE.Mesh && o.geometry instanceof THREE.CircleGeometry);
  /** The amount of the stage in the tones of a body: 0 or 1. */
  const stageOn = (): unknown => {
    const shader = { uniforms: {} as Record<string, { value: unknown }>, vertexShader: '', fragmentShader: '' };
    toonMaterial({ color: 0xffffff }).material.onBeforeCompile(shader as unknown as THREE.WebGLProgramParametersWithUniforms, null as unknown as THREE.WebGLRenderer);
    return shader.uniforms.stageOn?.value;
  };

  beforeEach(() => {
    const pen = { measureText: () => ({ width: 40 }), strokeText: () => undefined, fillText: () => undefined };
    vi.stubGlobal('document', { createElement: () => ({ width: 0, height: 0, getContext: () => pen }) });
  });
  afterEach(() => {
    setStageTones(null);
    vi.unstubAllGlobals();
  });

  it('shows the stage, and its light and shade in the tones of the fighters', () => {
    const { children } = start('');
    expect(children.filter((o) => o.name === 'stage')).toHaveLength(1);
    expect(children.some((o) => o instanceof THREE.Group && o.children.some((c) => c instanceof THREE.LineSegments))).toBe(false);
    expect(stageOn()).toBe(1);
  });

  it('shows the grey room with greybox=1, and no stage color', () => {
    start('');
    const { view, children } = start('?greybox=1');
    expect(children.filter((o) => o.name === 'stage')).toHaveLength(0);
    // The room has a line for each metre and for each half metre of depth.
    expect(children.some((o) => o instanceof THREE.Group && o.children.filter((c) => c instanceof THREE.LineSegments).length === 2)).toBe(true);
    expect((view.scene.background as THREE.Color).getHex()).toBe(0x14161c);
    expect(shadowsOf(children).map(({ material }) => material.opacity)).toEqual([0.35, 0.35]);
    expect(stageOn()).toBe(0);
  });

  it('gives each fighter one flat ellipse as its shadow, 1.45 times as wide as its body (L12)', () => {
    const { children, state } = start('');
    const shadows = shadowsOf(children);
    expect(shadows).toHaveLength(2);
    const shadow = shadows[PLAYER];
    const fighter = state.fighters[PLAYER];
    const box = ctx.fighterById.get('fox')?.boxes.stand;
    if (!shadow || !fighter || !box) throw new Error('no fighter');
    expect([shadow.material.transparent, shadow.material.color.getHex()]).toEqual([false, 0x35173f]);
    shadow.updateMatrixWorld(true);
    const size = new THREE.Box3().setFromObject(shadow).getSize(new THREE.Vector3());
    expect(size.x / (box.w * M)).toBeCloseTo(1.45, 2);
    expect(size.y).toBeCloseTo(0, 6);
    // `depth` of a body box is the half width in z.
    expect(size.z / (box.depth * 2 * M)).toBeCloseTo(1.45, 2);
  });
});
