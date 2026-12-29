// The stage of flat shapes (task 0819): the table of the city, the parts of the floor, and how the view shows the stage and the shadow.
// Proposal, not confirmed by Bruno: each limit of the colors comes from the look study (rules R15, W2 and L12).
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createGame, makeContext, PLAYER, type GameState } from '../src/core/index.ts';
import { createFeel } from '../src/shell/feel.ts';
import { BAND_TONES, bandTone, planeBands, tonedColor } from '../src/shell/look/planes.ts';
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
const BANDS = planeBands(ctx, M);
const parts = cityParts(LENGTH, DEPTH, BANDS);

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

  it('keeps the floor under the fighters pale (R15), in each tone of a band', () => {
    for (const name of CITY.floor.band.stones) {
      for (const tone of [1, ...BAND_TONES.own, ...BAND_TONES.own.map((own) => own * BAND_TONES.lit)]) {
        const { s, v } = toHsv(tonedColor(CITY_COLORS[name], tone));
        expect(s, name).toBeLessThan(0.25);
        expect(v, name).toBeGreaterThan(0.8);
      }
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
    expect(cityParts(LENGTH, DEPTH, BANDS)).toEqual(parts);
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
    const { object: stage } = buildStage(LENGTH, DEPTH, BANDS);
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
  const EDGES: readonly StageColor[] = ['edgeLight', 'edgeShade'];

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
    const { band, street } = CITY.floor;
    for (let x = -3; x < LENGTH + 3; x += 0.31) {
      for (let z = 0.05; z < DEPTH; z += 0.23) {
        const allowed = x > 0 && x < LENGTH ? [...band.stones, band.joint] : [...street.stones, 'streetJoint'];
        expect(allowed, `${x} ${z}`).toContain(floorAt(x, z));
      }
    }
  });

  it('gives each part of a band the number of its plane, and no other part has one', () => {
    for (const { points, band } of parts) {
      const at = (axis: 0 | 1 | 2): number => points.reduce((sum, p) => sum + p[axis], 0) / points.length;
      const onBelt = points.every((p) => p[1] === 0) && at(0) > 0 && at(0) < LENGTH && at(2) > 0 && at(2) < DEPTH;
      const isStreet = points.some((p) => p[0] < 0);
      expect(band).toBe(onBelt && !isStreet ? BANDS.findIndex(({ from, to }) => at(2) > from && at(2) < to) : undefined);
    }
  });

  it('changes only the tone of the bands, by the factors of the table', () => {
    const { object, light } = buildStage(LENGTH, DEPTH, BANDS);
    const { geometry } = object.children[0] as THREE.Mesh;
    for (const lit of [null, 0, 1, 2]) {
      light(lit);
      const colors = geometry.getAttribute('color');
      let at = 0;
      const faults: string[] = [];
      for (const { color, points, band } of parts) {
        const { r, g, b } = tonedColor(CITY_COLORS[color], band === undefined ? 1 : bandTone(band, lit));
        const want = new THREE.Color().setRGB(r, g, b, THREE.SRGBColorSpace);
        for (const end = at + (points.length - 2) * 3; at < end; at++) {
          const off = Math.max(Math.abs(colors.getX(at) - want.r), Math.abs(colors.getY(at) - want.g), Math.abs(colors.getZ(at) - want.b));
          if (off > 1e-5) faults.push(`${color} in the band ${band} with ${lit} lit`);
        }
      }
      expect(faults).toEqual([]);
      expect(at).toBe(colors.count);
    }
  });

  it('has bands that cover the belt from its far edge to its near edge with no gap', () => {
    let at = 0;
    for (const { from, to } of BANDS) {
      expect(from).toBeCloseTo(at, 9);
      expect(to).toBeGreaterThan(from);
      at = to;
    }
    expect(at).toBeCloseTo(DEPTH, 9);
  });
});

describe('the view', () => {
  const start = (search: string, own = ctx, playerFighter = 'fox'): { view: View; state: GameState; children: readonly THREE.Object3D[] } => {
    vi.stubGlobal('window', { location: { search }, devicePixelRatio: 1, __fb: { errors: [] } });
    const load = (): Promise<never> => new Promise(() => undefined);
    const view = createView({} as HTMLCanvasElement, own, { boxes: false, load, renderer: { render: () => undefined, setSize: () => undefined } });
    const state = createGame({ seed: 1, playerFighter }, own);
    view.draw(state, createFeel(own, state));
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
    // The depth of the shadow comes from the width of the body too (rule S6 of the planes design).
    expect(size.z / (box.w * M)).toBeCloseTo(1.45, 2);
  });

  /** The size of the shadow of the player on the floor, in metres. */
  const shadowSize = (children: readonly THREE.Object3D[]): THREE.Vector3 => {
    const shadow = shadowsOf(children)[PLAYER];
    if (!shadow) throw new Error('no shadow');
    shadow.updateMatrixWorld(true);
    return new THREE.Box3().setFromObject(shadow).getSize(new THREE.Vector3());
  };

  it('does not read the depth of a body box for the shadow, and each shadow fits in the band of its plane', () => {
    const gap = (BANDS[0]?.to ?? 0) - (BANDS[0]?.from ?? 0);
    for (const { id, boxes: { stand } } of ctx.content.fighters) {
      const size = (depth: number): THREE.Vector3 => {
        const fighters = ctx.content.fighters.map((f) => (f.id === id ? { ...f, boxes: { ...f.boxes, stand: { ...stand, depth } } } : f));
        const own = makeContext({ ...ctx.content, fighters });
        return shadowSize(start('', own, id).children);
      };
      const real = size(stand.depth);
      expect(size(stand.depth * 3), id).toEqual(real);
      expect(real.z, id).toBeLessThan(gap);
    }
  });

  it('keeps the shadow on the floor at the z of the body: in a plane change and in a jump', () => {
    const { view, state, children } = start('');
    const player = state.fighters[PLAYER];
    const shadow = shadowsOf(children)[PLAYER];
    if (!player || !shadow) throw new Error('no fighter');
    for (const [y, z] of [[0, 15000], [0, 17500], [0, 25000], [9000, 25000]] as const) {
      const moved = { ...state, fighters: state.fighters.map((f) => (f.id === PLAYER ? { ...f, grounded: y === 0, pos: { ...f.pos, y, z } } : f)) };
      view.draw(moved, createFeel(ctx, moved));
      expect(shadow.position.z).toBeCloseTo(z * M, 9);
      expect(shadow.position.y).toBeLessThan(0.01);
    }
  });

  it.each(['', '?greybox=1'])('shows a line between two bands, and two lines of the player at the edges of its band (%j)', (search) => {
    const { view, state, children } = start(search);
    const linesOf = (name: string): THREE.LineSegments<THREE.BufferGeometry, THREE.LineBasicMaterial> =>
      children.find((o) => o.name === name) as THREE.LineSegments<THREE.BufferGeometry, THREE.LineBasicMaterial>;
    const placesOf = (o: THREE.LineSegments): number[] => {
      const at = o.geometry.getAttribute('position');
      return [...new Set(Array.from({ length: at.count }, (_, i) => Math.round((at.getZ(i) + o.position.z) * 1000) / 1000))];
    };
    const [between, lit] = [linesOf('band lines'), linesOf('lit band lines')];
    expect(placesOf(between)).toEqual([1, 2]);
    expect(lit.material.color.getHex()).toBe(0xe8842c);
    for (const [z, edges] of [[5000, [0, 1]], [15000, [1, 2]], [25000, [2, 3]]] as const) {
      const moved = { ...state, fighters: state.fighters.map((f) => (f.id === PLAYER ? { ...f, pos: { ...f.pos, z } } : f)) };
      view.draw(moved, createFeel(ctx, moved));
      expect(placesOf(lit)).toEqual(edges);
      expect([between.visible, lit.visible]).toEqual([true, true]);
    }
  });

  it('hides the lines of the bands with the stage in a hyper, and shows them after it', () => {
    const { view, state, children } = start('');
    const player = state.fighters[PLAYER];
    if (!player) throw new Error('no player');
    const seen = (): boolean[] => {
      view.draw(state, createFeel(ctx, state));
      return ['stage', 'band lines', 'lit band lines'].map((name) => children.find((o) => o.name === name)?.visible === true);
    };
    player.move = { moveId: 'nine-tail-flare', frame: 1, result: 'whiff', hitLog: [], landedAtFrame: 0, armorLeft: 0, buttons: [], openGroups: [] };
    state.freeze = 20;
    expect(seen()).toEqual([false, false, false]);
    player.move = null;
    state.freeze = 0;
    expect(seen()).toEqual([true, true, true]);
  });

  it('gives the floor of the grey room the same tones', () => {
    const { view, state, children } = start('?greybox=1');
    const room = children.find((o) => o instanceof THREE.Group);
    // The three bands are the first objects of the room.
    const floors = (room?.children.slice(0, 3) ?? []) as THREE.Mesh<THREE.PlaneGeometry, THREE.MeshLambertMaterial>[];
    expect(floors.map((o) => [o.position.z, o.geometry.parameters.height].map((n) => Math.round(n * 1000) / 1000))).toEqual([[0.5, 1], [1.5, 1], [2.5, 1]]);
    for (const lit of [0, 1, 2]) {
      const z = ctx.content.rules.planes.zTmm[lit] ?? 0;
      const moved = { ...state, fighters: state.fighters.map((f) => (f.id === PLAYER ? { ...f, pos: { ...f.pos, z } } : f)) };
      view.draw(moved, createFeel(ctx, moved));
      const values = floors.map(({ material }) => toHsv(material.color.getRGB({ r: 0, g: 0, b: 0 }, THREE.SRGBColorSpace)).v / (0x3a / 255));
      values.forEach((v, plane) => expect(v).toBeCloseTo(bandTone(plane, lit), 3));
    }
  });
});
