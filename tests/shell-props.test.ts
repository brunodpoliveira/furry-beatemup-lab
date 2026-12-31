// The pistols of a style (task 0766): where they are on the real model of the hare in each pose, and which fighter gets none.
// The view builds them. The model file goes through the real loader with no picture, because Node has no picture decoder.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createGame, DUMMY, makeContext, PLAYER, type FighterState, type GameState, type StepContext } from '../src/core/index.ts';
import type { FighterStatus } from '../src/core/index.ts';
import { createFeel, type Feel } from '../src/shell/feel.ts';
import { rigOf, type LoadedModel } from '../src/shell/rig/registry.ts';
import { createView, PISTOL_NAME, STYLE_PROPS, type View } from '../src/shell/view.ts';
import { loadContext } from './helpers/context.ts';

const ctx = loadContext();
/** The most that a pistol is away from its hand bone, in metres (the design, section "Task 7"). */
const HAND_MAX = 0.1;

/** A GLB file with no materials and no pictures: the same mesh, bones and skin. */
function withoutPictures(url: string): ArrayBuffer {
  const file = readFileSync(fileURLToPath(url));
  const jsonLength = file.readUInt32LE(12);
  const gltf = JSON.parse(file.toString('utf8', 20, 20 + jsonLength)) as Record<string, unknown> & { meshes: { primitives: { material?: number }[] }[] };
  for (const key of ['materials', 'textures', 'images', 'samplers', 'extensionsUsed', 'extensionsRequired']) delete gltf[key];
  for (const { primitives } of gltf.meshes) for (const p of primitives) delete p.material;
  const text = Buffer.from(JSON.stringify(gltf));
  const json = Buffer.concat([text, Buffer.alloc((4 - (text.length % 4)) % 4, ' ')]);
  const rest = file.subarray(20 + jsonLength);
  const head = Buffer.alloc(20);
  file.copy(head, 0, 0, 20);
  head.writeUInt32LE(20 + json.length + rest.length, 8);
  head.writeUInt32LE(json.length, 12);
  return new Uint8Array(Buffer.concat([head, json, rest])).buffer;
}

const pen = { measureText: () => ({ width: 40 }), strokeText: () => undefined, fillText: () => undefined };
const errors: string[] = [];
beforeEach(() => {
  errors.length = 0;
  vi.stubGlobal('window', { location: { search: '' }, devicePixelRatio: 1, __fb: { errors } });
  vi.stubGlobal('document', { createElement: () => ({ width: 0, height: 0, getContext: () => pen }) });
  vi.spyOn(GLTFLoader.prototype, 'loadAsync').mockImplementation((url) => new GLTFLoader().parseAsync(withoutPictures(url), ''));
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

type Load = Parameters<typeof createView>[2]['load'];
const still = (state: GameState, on: StepContext): Feel => createFeel(on, state);

/** A view with the models of the two fighters. */
async function start(state: GameState, on = ctx, load: Load = (skin) => rigOf(skin).load()): Promise<View> {
  const view = createView({} as HTMLCanvasElement, on, { boxes: false, load, renderer: { render: () => undefined, setSize: () => undefined } });
  await vi.waitFor(() => {
    view.draw(state, still(state, on));
    expect(view.loading()).toBe(false);
  });
  view.scene.updateMatrixWorld(true);
  expect(errors).toEqual([]);
  return view;
}

function found(view: View, id: number, name: RegExp): THREE.Object3D[] {
  const out: THREE.Object3D[] = [];
  view.fighterGroup(id)?.traverse((o) => { if (name.test(o.name)) out.push(o); });
  return out;
}
const pistols = (view: View, id: number): THREE.Object3D[] => found(view, id, new RegExp(`^${PISTOL_NAME}$`));
const hasModel = (view: View, id: number): boolean => found(view, id, /Hips$/).length > 0;
const placeOf = (o: THREE.Object3D): THREE.Vector3 => o.getWorldPosition(new THREE.Vector3());
/** The way of the barrel in the room. It also reads the mirror of the left facing. */
const barrelOf = (o: THREE.Object3D): THREE.Vector3 => new THREE.Vector3(1, 0, 0).transformDirection(o.matrixWorld);

const room = (playerFighter: string, dummyFighter = 'dummy', on = ctx): GameState => createGame({ seed: 1, playerFighter, dummyFighter }, on);
function playerOf(state: GameState): FighterState {
  const f = state.fighters[PLAYER];
  if (!f) throw new Error('no player');
  return f;
}

/** The same content, and the fighter `id` has the style of the hare. */
const lend = (id: string): StepContext =>
  makeContext({ ...ctx.content, fighters: ctx.content.fighters.map((f) => (f.id === id ? { ...f, styleId: 'gunslinger' } : f)) });

describe('the pistols of the gunslinger', () => {
  it('belong to a style of the content', () => {
    for (const id of Object.keys(STYLE_PROPS)) expect(ctx.styleById.has(id), id).toBe(true);
  });

  it('are two, and each one is at its hand in each pose: each status, and each move and form, to the two sides', async () => {
    const state = room('hare');
    const view = await start(state);
    const feel = still(state, ctx);
    const f = playerOf(state);
    const guns = pistols(view, PLAYER);
    const hands = guns.map((g) => g.parent);
    expect(hands.map((h) => h?.name.replace(/^mixamorig:?/, ''))).toEqual(['LeftHand', 'RightHand']);
    const seen = { most: 0, poses: 0 };
    const aims: string[] = [];

    /** Draws the state and compares the places. */
    const check = (): void => {
      view.draw(state, feel);
      view.fighterGroup(PLAYER)?.updateMatrixWorld(true);
      seen.poses++;
      guns.forEach((gun, i) => {
        const hand = hands[i];
        if (hand) seen.most = Math.max(seen.most, placeOf(gun).distanceTo(placeOf(hand)));
      });
    };

    const statuses: readonly FighterStatus[] = ['neutral', 'crouch', 'dash', 'plane', 'air', 'guard', 'hitstun', 'blockstun', 'launched', 'knockdown', 'getup', 'thrown'];
    for (const status of statuses) {
      for (const statusTicks of [0, 4, 9]) {
        Object.assign(f, { status, statusTicks, ticksLeft: 12 - statusTicks, grounded: !['air', 'launched'].includes(status) });
        check();
      }
    }
    Object.assign(f, { status: 'move', grounded: true });
    for (const id of ctx.styleById.get('gunslinger')?.moves ?? []) {
      const move = ctx.moveById.get(id);
      if (!move) throw new Error(`no move ${id}`);
      const last = move.startup + move.active + move.recovery;
      const shots = new Map(move.hits.flatMap((h) => (h.shot ? [[h.fromFrame, h.shot] as const] : [])));
      const frames = [1, ...shots.keys(), ...Array.from({ length: Math.floor(last / 5) }, (_, i) => 5 * (i + 1)), last];
      for (const facing of [1, -1] as const) {
        for (const frame of frames) {
          const grounded = move.stance !== 'air';
          Object.assign(f, {
            facing, grounded, pos: { ...f.pos, y: grounded ? 0 : 9000 },
            move: { moveId: id, frame, result: 'whiff', hitLog: [], landedAtFrame: 0, armorLeft: 0, buttons: [], openGroups: [] },
          });
          check();
          const shot = shots.get(frame);
          if (!shot) continue;
          const way = { forward: [facing, 0], back: [-facing, 0], up: [0, 1], down: [0, -1] }[shot];
          const best = Math.max(...guns.map(barrelOf).map(({ x, y }) => x * (way[0] ?? 0) + y * (way[1] ?? 0)));
          if (best < 0.9) aims.push(`${id} ${frame} ${shot} ${best.toFixed(2)}`);
        }
      }
    }
    // A form after the plain end of the move that gave it.
    for (const form of [0, 1, 2]) {
      Object.assign(f, { form, formTicks: 12, facing: 1, pos: { ...f.pos, y: 0 }, grounded: true });
      if (f.move) Object.assign(f.move, { moveId: 'both-barrels', frame: 40 });
      check();
    }
    expect(seen.poses).toBeGreaterThan(400);
    expect(seen.most).toBeGreaterThan(0.01);
    expect(seen.most).toBeLessThanOrEqual(HAND_MAX);
    // One barrel points in the direction of each shot, so the flash comes out of a pistol that looks that way.
    expect(aims).toEqual([]);
  });

  it('have a barrel of 0.28 m in the room, and an upright grip when the arm points to the front', async () => {
    const state = room('hare');
    const f = playerOf(state);
    Object.assign(f, { status: 'move', move: { moveId: 'sight-line', frame: 11, result: 'whiff', hitLog: [], landedAtFrame: 0, armorLeft: 0, buttons: [], openGroups: [] } });
    const view = await start(state);
    const gun = pistols(view, PLAYER).sort((a, b) => barrelOf(b).x - barrelOf(a).x)[0];
    if (!gun) throw new Error('no pistol');
    expect(barrelOf(gun).x).toBeGreaterThan(0.9);
    expect(new THREE.Vector3(0, 1, 0).transformDirection(gun.matrixWorld).y).toBeGreaterThan(0.8);
    const tip = new THREE.Vector3(0.29, 0.05, 0).applyMatrix4(gun.matrixWorld);
    const back = new THREE.Vector3(0.01, 0.05, 0).applyMatrix4(gun.matrixWorld);
    expect(tip.distanceTo(back)).toBeCloseTo(0.28, 3);
  });

  it('go to each fighter of the style, also to the dummy, and have the same size on a large body', async () => {
    const both = await start(room('hare', 'hare'));
    expect([PLAYER, DUMMY].map((id) => pistols(both, id).length)).toEqual([2, 2]);
    expect(ctx.fighterById.get('bear')?.bodyType).toBe('large');
    const on = lend('bear');
    const bear = await start(room('bear', 'dummy', on), on);
    expect([PLAYER, DUMMY].map((id) => pistols(bear, id).length)).toEqual([2, 0]);
    for (const gun of pistols(bear, PLAYER)) {
      expect(gun.getWorldScale(new THREE.Vector3()).x).toBeCloseTo(1, 3);
      if (gun.parent) expect(placeOf(gun).distanceTo(placeOf(gun.parent))).toBeLessThanOrEqual(HAND_MAX);
    }
  });

  it('do not go to a fighter of another style', async () => {
    const view = await start(room('rabbit', 'fox'));
    for (const id of [PLAYER, DUMMY]) {
      expect(hasModel(view, id)).toBe(true);
      expect(pistols(view, id)).toEqual([]);
    }
  });

  it.each(['quad', 'slime', 'tent-kraken'])('do not go to a body with no hand bones: %s with the style', async (id) => {
    const on = lend(id);
    // The loaders of these bodies read pictures, so this model has only bones with no hand.
    const load = (): Promise<LoadedModel> => Promise.resolve({
      make: () => {
        const bones = ['Hips', 'Head', 'LeftForeArm', 'RightForeArm'].map((name) => Object.assign(new THREE.Bone(), { name }));
        const mesh = new THREE.SkinnedMesh(new THREE.BoxGeometry(), new THREE.MeshBasicMaterial());
        mesh.add(...bones);
        mesh.bind(new THREE.Skeleton(bones));
        return { object: new THREE.Group().add(mesh), show: () => undefined, setTint: () => undefined };
      },
      dispose: () => undefined,
    });
    const view = await start(room(id, 'dummy', on), on, load);
    expect(hasModel(view, PLAYER)).toBe(true);
    expect(pistols(view, PLAYER)).toEqual([]);
  });

  it('do not go to a plain body, and come with the model', () => {
    const state = room('hare');
    const view = createView({} as HTMLCanvasElement, ctx, {
      boxes: false, load: () => new Promise(() => undefined), renderer: { render: () => undefined, setSize: () => undefined },
    });
    view.draw(state, still(state, ctx));
    expect(view.fighterGroup(PLAYER)?.children.some((o) => o instanceof THREE.Sprite)).toBe(true);
    expect(pistols(view, PLAYER)).toEqual([]);
  });

  it('get the white of a hit and the dull tone of another plane together with the body', async () => {
    const state = room('rabbit', 'hare');
    const view = await start(state);
    const [gun] = pistols(view, DUMMY);
    const paints: THREE.MeshToonMaterial[] = [];
    gun?.traverse((o) => { if (o instanceof THREE.Mesh && o.material instanceof THREE.MeshToonMaterial) paints.push(o.material); });
    const [paint] = paints;
    if (!paint) throw new Error('no paint');
    const shader = { uniforms: {} as Record<string, { value: unknown }>, vertexShader: '', fragmentShader: '' };
    paint.onBeforeCompile(shader as unknown as THREE.WebGLProgramParametersWithUniforms, null as unknown as THREE.WebGLRenderer);
    const now = (): unknown[] => [shader.uniforms.tintAmount?.value, shader.uniforms.dull?.value];
    expect(now()).toEqual([0, 0]);
    const dummy = state.fighters[DUMMY];
    if (!dummy) throw new Error('no dummy');
    dummy.pos.z = ctx.content.rules.planes.zTmm[0];
    view.draw(state, { camera: still(state, ctx).camera, body: () => ({ flash: 'hit', shakeX: 0 }) });
    const [tint, dull] = now() as [number, number];
    expect(tint).toBeGreaterThan(0.5);
    expect(dull).toBeGreaterThan(0.1);
  });
});
