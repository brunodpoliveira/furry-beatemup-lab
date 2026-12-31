// The skins table and the model loading (task 0602): each fighter has a row, each file has the parts that its loader reads,
// `draw` starts the loads, and the page keeps at most 4 models.
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import * as THREE from 'three';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { BODY_PLANS } from '../src/content/schema.ts';
import { createGame, DUMMY, PLAYER, step, type GameState } from '../src/core/index.ts';
import { createFeel } from '../src/shell/feel.ts';
import { MAX_MODELS, createModelStore } from '../src/shell/rig/model-store.ts';
import { MODEL_BONES } from '../src/shell/rig/model.ts';
import { quadSource } from '../src/shell/rig/quad-model.ts';
import { PLAN_RIGS, rigOf, type FigureLook, type LoadedModel } from '../src/shell/rig/registry.ts';
import { BODIES } from '../src/shell/rig/skeleton.ts';
import { slimeSource } from '../src/shell/rig/slime-model.ts';
import { SKINS, skinOf, type Skin } from '../src/shell/rig/skins.ts';
import { tentacleSource } from '../src/shell/rig/tentacle-model.ts';
import { createView, type View } from '../src/shell/view.ts';
import { loadContext } from './helpers/context.ts';

const ctx = loadContext();
const FIGHTERS = [...ctx.fighterById.values()];
const label = (s: Skin): string => `${s.bodyPlan} ${s.species}`;

/** The JSON part of a GLB file. */
interface Gltf {
  readonly nodes: readonly { readonly name?: string; readonly mesh?: number; readonly skin?: number }[];
  readonly meshes: readonly { readonly primitives: readonly { readonly material?: number }[] }[];
  readonly skins?: readonly { readonly joints: readonly number[] }[];
  readonly images?: readonly unknown[];
  readonly materials?: readonly { readonly pbrMetallicRoughness?: { readonly baseColorTexture?: { readonly index: number } } }[];
}

function readGltf(url: string): Gltf {
  const file = readFileSync(fileURLToPath(url));
  expect(file.toString('latin1', 0, 4)).toBe('glTF');
  return JSON.parse(file.toString('utf8', 20, 20 + file.readUInt32LE(12))) as Gltf;
}

function rowOf(bodyPlan: Skin['bodyPlan'], species: string): Skin {
  const skin = skinOf({ bodyPlan, species });
  if (!skin) throw new Error(`no row for ${bodyPlan} ${species}`);
  return skin;
}

/** Lets every promise that is ready go on. */
const settle = (): Promise<void> => new Promise((done) => setImmediate(done));

/** A loader that waits for the test. */
function testLoader() {
  const started: Skin[] = [];
  const freed: Skin[] = [];
  const looks: { skin: Skin; look: FigureLook }[] = [];
  const waiting = new Map<Skin, { ok: (m: LoadedModel) => void; fail: (e: Error) => void }>();
  const model = (skin: Skin): LoadedModel => ({
    make(look) {
      looks.push({ skin, look });
      const object = new THREE.Group();
      object.name = label(skin);
      return { object, show: () => undefined, setTint: () => undefined };
    },
    dispose: () => void freed.push(skin),
  });
  return {
    started, freed, looks, waiting,
    load(skin: Skin): Promise<LoadedModel> {
      started.push(skin);
      return new Promise((ok, fail) => waiting.set(skin, { ok, fail }));
    },
    async finish(skin: Skin): Promise<void> {
      waiting.get(skin)?.ok(model(skin));
      waiting.delete(skin);
      await settle();
    },
    async fail(skin: Skin, text: string): Promise<void> {
      waiting.get(skin)?.fail(new Error(text));
      waiting.delete(skin);
      await settle();
    },
    /** Finishes every load, also the loads that start because of it. Gives the largest number of loads at one time. */
    async finishAll(): Promise<number> {
      let most = 0;
      while (waiting.size > 0) {
        most = Math.max(most, waiting.size);
        const [first] = waiting.keys();
        if (first) await this.finish(first);
      }
      return most;
    },
  };
}

describe('the skins table', () => {
  it('has 17 rows, and no two rows have the same body plan and species', () => {
    expect(SKINS).toHaveLength(17);
    expect(new Set(SKINS.map(label)).size).toBe(17);
  });

  it('gives each body plan a rig, and each body plan has a model', () => {
    for (const plan of BODY_PLANS) {
      expect(PLAN_RIGS[plan], plan).toBeDefined();
      expect(SKINS.some((s) => s.bodyPlan === plan), plan).toBe(true);
    }
  });

  it('has a row for each fighter of the content', () => {
    expect(FIGHTERS.filter((f) => !skinOf(f)).map((f) => f.id)).toEqual([]);
  });

  it('has a fighter for each row', () => {
    const used = new Set(FIGHTERS.map(skinOf));
    expect(SKINS.filter((s) => !used.has(s)).map(label)).toEqual([]);
  });

  it('selects by body plan and species: one species can have two models', () => {
    expect(rowOf('biped', 'wolf')).not.toBe(rowOf('quad', 'wolf'));
    expect(rowOf('biped', 'dragon')).not.toBe(rowOf('slime', 'dragon'));
    expect(skinOf({ bodyPlan: 'quad', species: 'kraken' })).toBeUndefined();
  });

  it('gives the dummy the row of its body plan and species', () => {
    const [fox, dummy] = ['fox', 'dummy'].map((id) => ctx.fighterById.get(id));
    expect(dummy && skinOf(dummy)).toBe(fox && skinOf(fox));
  });

  it('names files that exist, all in art/species, and no file two times', () => {
    const files = SKINS.flatMap((s) => s.files);
    for (const url of files) {
      expect(url).toMatch(/\/art\/species\/[a-z-]+\/[a-z_-]+\.glb$/);
      expect(existsSync(fileURLToPath(url)), url).toBe(true);
    }
    expect(new Set(files).size).toBe(19);
  });

  it('gives a tentacle creature two files, the core first, and each other model one file', () => {
    for (const { bodyPlan, files } of SKINS) expect(files).toHaveLength(bodyPlan === 'tentacle' ? 2 : 1);
    for (const { files: [core, arm] } of SKINS.filter((s) => s.bodyPlan === 'tentacle')) {
      expect(core).toMatch(/_core\.glb$/);
      expect(arm).toMatch(/_arm\.glb$/);
    }
  });

  it('names each model in the text of its rig', () => {
    expect(new Set(SKINS.map((s) => rigOf(s).name)).size).toBe(17);
  });
});

describe('the model files', () => {
  it.each(SKINS.filter((s) => s.bodyPlan === 'biped').map((s) => [label(s), s] as const))('%s has each bone that the biped model drives', (_, skin) => {
    const gltf = readGltf(skin.files[0]);
    const joints = new Set(gltf.skins?.[0]?.joints.map((j) => gltf.nodes[j]?.name?.replace(/^mixamorig:?/, '')));
    expect(MODEL_BONES).toHaveLength(19);
    expect(MODEL_BONES.filter((b) => !joints.has(b))).toEqual([]);
    expect(gltf.nodes.filter((n) => n.mesh !== undefined && n.skin !== undefined)).toHaveLength(1);
  });

  it.each(SKINS.filter((s) => s.bodyPlan !== 'biped').map((s) => [label(s), s] as const))('%s has one mesh and no skin in each file', (_, skin) => {
    for (const url of skin.files) {
      const gltf = readGltf(url);
      expect(gltf.meshes).toHaveLength(1);
      expect(gltf.nodes.filter((n) => n.mesh !== undefined)).toHaveLength(1);
      expect(gltf.skins ?? []).toEqual([]);
    }
  });

  it('have one picture each, the base color', () => {
    for (const url of SKINS.flatMap((s) => s.files)) {
      const gltf = readGltf(url);
      expect(gltf.images, url).toHaveLength(1);
      const material = gltf.materials?.[gltf.meshes[0]?.primitives[0]?.material ?? -1];
      expect(material?.pbrMetallicRoughness?.baseColorTexture, url).toBeDefined();
    }
  });

  it('of the hare and the rabbit have the same mesh and the same 23 bones, and only the picture differs', () => {
    const [rabbit, hare] = ['rabbit', 'hare'].map((species) => {
      const url = rowOf('biped', species).files[0];
      const file = readFileSync(fileURLToPath(url));
      const { bufferViews, images, ...gltf } = readGltf(url) as Gltf & {
        readonly bufferViews: readonly { readonly byteOffset?: number; readonly byteLength: number }[];
        readonly images: readonly { readonly bufferView: number }[];
      };
      const start = 28 + file.readUInt32LE(12);
      const views = bufferViews.map(({ byteOffset = 0, byteLength }) => file.subarray(start + byteOffset, start + byteOffset + byteLength));
      const [picture] = views.splice(images[0]?.bufferView ?? -1, 1);
      if (!picture) throw new Error(`no picture in ${url}`);
      return { size: file.length, joints: gltf.skins?.[0]?.joints, nodes: gltf.nodes, meshes: gltf.meshes, views, picture };
    });
    if (!rabbit || !hare) throw new Error('a file is missing');
    expect(hare.joints).toHaveLength(23);
    expect([hare.joints, hare.nodes, hare.meshes]).toEqual([rabbit.joints, rabbit.nodes, rabbit.meshes]);
    expect(hare.views).toHaveLength(rabbit.views.length);
    expect(hare.views.every((v, i) => v.equals(rabbit.views[i] ?? Buffer.alloc(0)))).toBe(true);
    expect(hare.picture.equals(rabbit.picture)).toBe(false);
    expect(hare.size).toBeLessThanOrEqual(rabbit.size * 1.1);
  });
});

describe('the model store', () => {
  const [a, b, c, d, e, f] = SKINS as unknown as [Skin, Skin, Skin, Skin, Skin, Skin];
  const makeStore = () => {
    const loader = testLoader();
    const errors: string[] = [];
    return { loader, errors, store: createModelStore(loader.load, (skin, err) => errors.push(`${label(skin)}: ${(err as Error).message}`)) };
  };

  it('loads a model one time, and only when the room uses it', async () => {
    const { loader, store } = makeStore();
    expect(loader.started).toEqual([]);
    store.use([a, a]);
    store.use([a, b]);
    expect(loader.started).toEqual([a, b]);
    expect(store.loading()).toBe(true);
    await loader.finishAll();
    store.use([a, b]);
    expect(loader.started).toEqual([a, b]);
    expect(store.loading()).toBe(false);
  });

  it('frees the model with the oldest last use, one time, and loads it again later', async () => {
    const { loader, store } = makeStore();
    for (const skin of [b, a, c, d]) {
      store.use([skin]);
      await loader.finishAll();
    }
    // The room uses `b` again, so `a` is now the oldest.
    store.use([b]);
    store.use([e]);
    await loader.finishAll();
    expect(loader.freed).toEqual([a]);
    expect(store.get(a)).toBeNull();
    store.use([a]);
    expect(loader.started.filter((s) => s === a)).toHaveLength(2);
    await loader.finishAll();
    expect(loader.freed).toEqual([a, c]);
    expect(store.get(a)).not.toBeNull();
  });

  it('never frees a model of the room, also when it is the oldest', async () => {
    const { loader, store } = makeStore();
    for (const other of [b, c, d, e, f]) {
      store.use([a, other]);
      await loader.finishAll();
      expect(store.get(a)).not.toBeNull();
      expect(store.get(other)).not.toBeNull();
    }
    expect(loader.freed).toEqual([b, c]);
  });

  it('reports a failure one time, does not try again, and still loads the others', async () => {
    const { loader, errors, store } = makeStore();
    store.use([a, b]);
    await loader.fail(a, 'gone');
    expect(store.loading()).toBe(true);
    await loader.finish(b);
    store.use([a, b]);
    expect(errors).toEqual([`${label(a)}: gone`]);
    expect(loader.started).toEqual([a, b]);
    expect(store.loading()).toBe(false);
    expect(store.get(a)).toBeNull();
  });
});

describe('the view', () => {
  const errors: string[] = [];

  beforeEach(() => {
    errors.length = 0;
    // The parts of the browser that the view uses.
    const context2d = { measureText: () => ({ width: 100 }), strokeText: () => undefined, fillText: () => undefined };
    vi.stubGlobal('window', { location: { search: '' }, devicePixelRatio: 1, __fb: { errors } });
    vi.stubGlobal('document', { createElement: () => ({ width: 0, height: 0, getContext: () => context2d }) });
  });
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  const renderer = { render: () => undefined, setPixelRatio: () => undefined, setSize: () => undefined };
  const makeView = (load: (skin: Skin) => Promise<LoadedModel>): View => createView({} as HTMLCanvasElement, ctx, { boxes: false, load, renderer });
  const room = (playerFighter: string, dummyFighter = 'dummy'): GameState => createGame({ seed: 1, playerFighter, dummyFighter }, ctx);
  const draw = (view: View, state: GameState): void => view.draw(state, createFeel(ctx, state));
  /** The name of the model of a fighter, `plain` for a plain body with its name over it. */
  function shows(view: View, id: number): string {
    const group = view.fighterGroup(id);
    if (group?.children.some((o) => o instanceof THREE.Sprite)) return 'plain';
    return group?.children[0]?.children[0]?.name ?? 'nothing';
  }

  it('gets the model for a page that only calls draw', async () => {
    const loader = testLoader();
    const view = makeView(loader.load);
    const state = room('wolf', 'tent-kraken');
    expect(loader.started).toEqual([]);
    draw(view, state);
    expect(loader.started.map(label)).toEqual(['biped wolf', 'tentacle kraken']);
    expect([shows(view, PLAYER), shows(view, DUMMY)]).toEqual(['plain', 'plain']);
    await loader.finish(rowOf('biped', 'wolf'));
    draw(view, state);
    expect([shows(view, PLAYER), shows(view, DUMMY)]).toEqual(['biped wolf', 'plain']);
    expect(view.loading()).toBe(true);
    await loader.finish(rowOf('tentacle', 'kraken'));
    draw(view, state);
    expect([shows(view, PLAYER), shows(view, DUMMY)]).toEqual(['biped wolf', 'tentacle kraken']);
    expect(view.loading()).toBe(false);
  });

  it('keeps the picture of a fighter between two draws', async () => {
    const loader = testLoader();
    const view = makeView(loader.load);
    draw(view, room('fox'));
    await loader.finishAll();
    draw(view, room('fox'));
    const group = view.fighterGroup(PLAYER);
    draw(view, room('fox'));
    expect(view.fighterGroup(PLAYER)).toBe(group);
    expect(loader.looks).toHaveLength(2);
  });

  it('shows a plain body after a change of the fighter, then the new model, and leaves no old body in the scene', async () => {
    const loader = testLoader();
    const view = makeView(loader.load);
    draw(view, room('fox'));
    await loader.finishAll();
    draw(view, room('fox'));
    const objects = view.scene.children.length;
    draw(view, room('quad'));
    expect([shows(view, PLAYER), shows(view, DUMMY)]).toEqual(['plain', 'biped fox']);
    await loader.finishAll();
    draw(view, room('quad'));
    expect(shows(view, PLAYER)).toBe('quad fox');
    expect(view.scene.children).toHaveLength(objects);
  });

  it('takes a draw for each fighter in one go, and keeps at most 4 models and 4 loads', async () => {
    const loader = testLoader();
    const view = makeView(loader.load);
    const ids = FIGHTERS.map((f) => f.id);
    expect(ids.length).toBeGreaterThan(MAX_MODELS);
    for (const id of ids) draw(view, room(id));
    const last = room(ids.at(-1) ?? '');
    expect(await loader.finishAll()).toBeLessThanOrEqual(4);
    draw(view, last);
    expect(shows(view, PLAYER)).toBe('biped hare');
    expect(shows(view, DUMMY)).toBe('biped fox');
    expect(loader.started.length - loader.freed.length).toBeLessThanOrEqual(4);
    expect(errors).toEqual([]);
  });

  it('keeps at most 4 models when each load ends before the next fighter, and never frees one on the screen', async () => {
    const loader = testLoader();
    const view = makeView(loader.load);
    for (const { id } of FIGHTERS) {
      draw(view, room(id));
      await loader.finishAll();
      draw(view, room(id));
      expect(shows(view, PLAYER), id).not.toBe('plain');
      expect(loader.started.length - loader.freed.length).toBeLessThanOrEqual(4);
    }
    // Each of the 17 models loads one time, and 4 stay.
    expect(loader.freed).toHaveLength(13);
    expect(loader.freed).not.toContain(rowOf('biped', 'fox'));
  });

  it('gives one error for a model that does not load, and the fighter keeps its plain body', async () => {
    const loader = testLoader();
    const view = makeView(loader.load);
    const state = room('bear');
    draw(view, state);
    await loader.fail(rowOf('biped', 'bear'), 'no such file');
    await loader.finishAll();
    draw(view, state);
    draw(view, state);
    expect(errors).toEqual(['the bear (biped) model did not load: no such file']);
    expect([shows(view, PLAYER), shows(view, DUMMY)]).toEqual(['plain', 'biped fox']);
    expect(view.loading()).toBe(false);
  });

  it('gives one error for a model that does not start', async () => {
    const view = makeView(() => Promise.resolve({ make: () => { throw new Error('bad mesh'); }, dispose: () => undefined }));
    draw(view, room('tiger', 'tiger'));
    await settle();
    draw(view, room('tiger', 'tiger'));
    draw(view, room('tiger', 'tiger'));
    expect(errors).toHaveLength(2);
    expect(shows(view, PLAYER)).toBe('plain');
  });

  it('loads no model with greybox=1', () => {
    vi.stubGlobal('window', { location: { search: '?greybox=1' }, devicePixelRatio: 1, __fb: { errors } });
    const loader = testLoader();
    const view = makeView(loader.load);
    draw(view, room('fox', 'slime'));
    expect(loader.started).toEqual([]);
    expect(shows(view, PLAYER)).toBe('plain');
    expect(view.loading()).toBe(false);
  });

  // `wearColorSet` then shows an equal fighter in the second color set. The test of that is in shell-rig-palette.test.ts.
  it('makes each model with its texture for the player, and with one flat color for the dummy place, before a color set', async () => {
    const loader = testLoader();
    const view = makeView(loader.load);
    for (const { id } of FIGHTERS) {
      draw(view, room(id, id));
      await loader.finishAll();
      draw(view, room(id, id));
    }
    const colors = loader.looks.map(({ look }) => look.color);
    expect(colors).toEqual(FIGHTERS.flatMap(() => [undefined, 0x8a93a6]));
  });

  it('gives a large fighter a larger model', async () => {
    const loader = testLoader();
    const view = makeView(loader.load);
    draw(view, room('dragon', 'wolf'));
    await loader.finishAll();
    draw(view, room('dragon', 'wolf'));
    const [dragon, wolf] = loader.looks.map(({ look }) => look.height);
    expect(wolf).toBeCloseTo(1.7, 3);
    expect(dragon).toBeGreaterThan((wolf ?? 0) * 1.05);
  });

  it.each(BODY_PLANS)('gives a fighter of the plan %s that crouches during the load the size of a standing one', async (bodyPlan) => {
    const id = FIGHTERS.find((f) => f.bodyPlan === bodyPlan)?.id ?? '';
    const sizesOf = async (state: GameState): Promise<Pick<FigureLook, 'width' | 'height'>[]> => {
      const loader = testLoader();
      const view = makeView(loader.load);
      draw(view, state);
      await loader.finishAll();
      draw(view, state);
      return loader.looks.map(({ look: { width, height } }) => ({ width, height }));
    };
    const standing = room(id);
    const low = step(standing, [{ kind: 'input', fighter: PLAYER, x: 0, z: 1, buttons: 0 }], ctx).state;
    expect(low.fighters[PLAYER]?.status).toBe('crouch');
    const sizes = await sizesOf(low);
    expect(sizes).toHaveLength(2);
    expect(sizes).toEqual(await sizesOf(standing));
  });
});

describe('the freed parts of a model', () => {
  const freedOf = (target: THREE.BufferGeometry | THREE.Texture): (() => number) => {
    let count = 0;
    (target as THREE.EventDispatcher<{ dispose: object }>).addEventListener('dispose', () => { count += 1; });
    return () => count;
  };
  const box = (): THREE.BufferGeometry => new THREE.BoxGeometry(1, 1, 1, 6, 6, 6).toNonIndexed();
  const meshesOf = (object: THREE.Object3D): THREE.SkinnedMesh[] => {
    const out: THREE.SkinnedMesh[] = [];
    object.traverse((o) => { if (o instanceof THREE.SkinnedMesh) out.push(o); });
    return out;
  };

  it('are each geometry and each texture of a slime and of a tentacle creature', () => {
    const [map, armMap] = [new THREE.Texture(), new THREE.Texture()];
    const sources = [
      { source: slimeSource(box(), map), maps: [map] },
      { source: tentacleSource({ geometry: box(), map }, { geometry: box(), map: armMap }), maps: [map, armMap] },
    ];
    for (const { source, maps } of sources) {
      const { object } = source.create({ body: BODIES.normal, width: 1, height: 1 });
      const geometries = [...new Set(meshesOf(object).map((m) => m.geometry))];
      expect(geometries).toHaveLength(2);
      const counts = [...geometries, ...maps].map(freedOf);
      source.dispose();
      expect(counts.map((n) => n())).toEqual(counts.map(() => 1));
    }
  });

  it('are the geometry and the texture of a quadruped', () => {
    // The binder of the quadruped needs the shape of an animal, so this test reads the real mesh.
    const file = readFileSync(fileURLToPath(rowOf('quad', 'wolf').files[0]));
    const jsonLength = file.readUInt32LE(12);
    const json = JSON.parse(file.toString('utf8', 20, 20 + jsonLength)) as {
      accessors: { bufferView: number; byteOffset?: number; count: number }[];
      bufferViews: { byteOffset?: number; byteStride?: number }[];
      meshes: { primitives: { attributes: Record<string, number> }[] }[];
    };
    const accessor = json.accessors[json.meshes[0]?.primitives[0]?.attributes.POSITION ?? -1];
    const bufferView = json.bufferViews[accessor?.bufferView ?? -1];
    if (!accessor || !bufferView) throw new Error('the model has no positions');
    const start = 28 + jsonLength + (bufferView.byteOffset ?? 0) + (accessor.byteOffset ?? 0);
    const points = Float32Array.from({ length: accessor.count * 3 }, (_, i) => file.readFloatLE(start + Math.floor(i / 3) * (bufferView.byteStride ?? 12) + (i % 3) * 4));
    const map = new THREE.Texture();
    const source = quadSource(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(points, 3)), map);
    const { object } = source.create({ body: BODIES.normal, width: 1.2 });
    const geometry = meshesOf(object)[0]?.geometry;
    if (!geometry) throw new Error('no mesh');
    const counts = [geometry, map].map(freedOf);
    source.dispose();
    expect(counts.map((n) => n())).toEqual([1, 1]);
  });
});

// The lint scan of the pure modules of the skins is in lint-pure-modules.test.ts.
