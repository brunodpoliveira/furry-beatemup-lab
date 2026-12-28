// The slime rig (task 0404): the body plan, the sampler, the bones on the real model file, and the size against the box.
import { ESLint } from 'eslint';
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import type { BodyType } from '../src/content/schema.ts';
import { createGame, hurtBox, PLAYER, type FighterState, type FighterStatus } from '../src/core/index.ts';
import { slimePoseOf } from '../src/shell/anim/slime-animate.ts';
import { SLIME_CLIPS } from '../src/shell/anim/slime-statuses.ts';
import { length, rotate, sub } from '../src/shell/rig/math.ts';
import { PLAN_RIGS } from '../src/shell/rig/registry.ts';
import { BODIES } from '../src/shell/rig/skeleton.ts';
import { bindSlime, placeSlime } from '../src/shell/rig/slime-bind.ts';
import { slimeSource, type SlimeModel } from '../src/shell/rig/slime-model.ts';
import { SLIME_STANCE, SLIME_STAND } from '../src/shell/rig/slime-poses.ts';
import { sampleSlime, type SlimeMotion, type SlimePose } from '../src/shell/rig/slime-sampler.ts';
import { SLIME_BASE, SLIME_BODY, SLIME_BONES, SLIME_HEIGHT, SLIME_SEGMENT } from '../src/shell/rig/slime-skeleton.ts';
import { loadContext } from '../tools/content.ts';

const ctx = loadContext();
const NORMAL = BODIES.normal;

/** Reads the one mesh of the model file. A test has no browser, so it does not read the pictures. */
function readModel(path: string): THREE.BufferGeometry {
  const file = readFileSync(path);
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

const map = new THREE.Texture();
const source = slimeSource(readModel('art/plans/slime.glb'), map);

function slime(over: Partial<FighterState> = {}): FighterState {
  const f = createGame({ seed: 1, playerFighter: 'slime' }, ctx).fighters[PLAYER];
  if (!f) throw new Error('no player');
  return { ...f, pos: { x: 0, y: 0, z: 0 }, ...over };
}

function boxOf(bodyType: BodyType): { width: number; height: number } {
  const b = hurtBox(slime({ bodyType }), ctx);
  return { width: (b.x1 - b.x0) / 10000, height: (b.y1 - b.y0) / 10000 };
}

const create = (bodyType: BodyType = 'normal', color?: number): SlimeModel =>
  source.create({ body: BODIES[bodyType], ...boxOf(bodyType), ...(color === undefined ? {} : { color }) });

function meshOf(model: SlimeModel): THREE.SkinnedMesh {
  let mesh: THREE.SkinnedMesh | undefined;
  model.object.traverse((o) => {
    if (o instanceof THREE.SkinnedMesh) mesh ??= o;
  });
  if (!mesh) throw new Error('no mesh');
  return mesh;
}

/** The box of the skinned vertices in the scene. */
function bounds(model: SlimeModel): THREE.Box3 {
  const mesh = meshOf(model);
  model.object.updateMatrixWorld(true);
  const box = new THREE.Box3();
  const v = new THREE.Vector3();
  const { count } = mesh.geometry.getAttribute('position');
  for (let i = 0; i < count; i++) box.expandByPoint(mesh.getVertexPosition(i, v).applyMatrix4(mesh.matrixWorld));
  return box;
}

const still = (over: Partial<SlimePose> = {}): SlimeMotion => ({
  name: 'test', keys: [{ f: 0, root: { x: 0, y: 0, yaw: 90 }, pose: { ...SLIME_STANCE, ...over } }],
});

describe('the slime body plan', () => {
  it('is one base and one chain that goes to the top of the body', () => {
    expect(SLIME_BASE + SLIME_BODY.segments * SLIME_SEGMENT).toBeCloseTo(SLIME_HEIGHT, 9);
    expect(SLIME_HEIGHT).toBeCloseTo(0.78, 9);
    expect(SLIME_BONES).toHaveLength(SLIME_BODY.segments + 1);
    expect(new Set(SLIME_BONES).size).toBe(SLIME_BONES.length);
    const { points } = sampleSlime(SLIME_STAND, 0, NORMAL);
    expect(points[0]?.y).toBeCloseTo(SLIME_BASE, 9);
    expect(points.at(-1)?.y).toBeCloseTo(SLIME_HEIGHT, 9);
  });
});

describe('the slime sampler', () => {
  const clips = [...Object.values(SLIME_CLIPS.status), SLIME_CLIPS.walk, SLIME_CLIPS.guardWalk, SLIME_CLIPS.guardWalkBack].map((c) => c.motion);

  it('makes all segments of a body equally long, in every clip and for every body type', () => {
    for (const body of Object.values(BODIES)) {
      for (const m of clips) {
        for (const f of [0, 4.5, 11]) {
          const { points, long } = sampleSlime(m, f, body);
          expect(points).toHaveLength(SLIME_BONES.length);
          points.slice(1).forEach((p, i) => expect(length(sub(p, points[i] ?? p)), m.name).toBeCloseTo(SLIME_SEGMENT * long, 6));
        }
      }
    }
  });

  it('keeps the volume in a squash and in a stretch', () => {
    for (const grow of [0.5, 1, 1.5]) {
      const { long, wide } = sampleSlime(still({ grow }), 0, NORMAL);
      expect(long).toBeCloseTo(grow, 9);
      for (const w of wide) expect(w * w * long).toBeCloseTo(1, 9);
    }
  });

  it('turns the whole body about its middle', () => {
    const { points } = sampleSlime(still({ turn: [['x', 180]] }), 0, NORMAL);
    expect(points[0]?.y).toBeCloseTo(SLIME_HEIGHT - SLIME_BASE, 6);
    expect(points.at(-1)?.y).toBeCloseTo(0, 6);
  });

  it('gives the same pose for the same input, in any order', () => {
    const first = sampleSlime(SLIME_CLIPS.walk.motion, 7, NORMAL);
    sampleSlime(SLIME_CLIPS.status.dash.motion, 19, BODIES.large);
    expect(sampleSlime(SLIME_CLIPS.walk.motion, 7, NORMAL)).toEqual(first);
  });
});

describe('the bones of the slime', () => {
  const { geometry } = meshOf(create());

  it('give each vertex weights with the sum 1, and all of them move a vertex', () => {
    const index = geometry.getAttribute('skinIndex');
    const weight = geometry.getAttribute('skinWeight');
    const used = new Set<number>();
    for (let i = 0; i < index.count; i++) {
      expect(weight.getX(i) + weight.getY(i)).toBeCloseTo(1, 5);
      if (weight.getX(i) > 0) used.add(index.getX(i));
      if (weight.getY(i) > 0) used.add(index.getY(i));
    }
    expect([...used].sort((a, b) => a - b)).toEqual(SLIME_BONES.map((_, i) => i));
  });

  it('keep the base flat on the floor when the body leans', () => {
    const bind = bindSlime(geometry.getAttribute('position').array);
    const s = sampleSlime(still({ body: { root: { w: [1, 1, 0] }, tip: { w: [2, 1, 0] } } }), 0, NORMAL);
    const [base, , , , top] = placeSlime(bind, s, null);
    if (!base || !top) throw new Error('no bones');
    expect(rotate({ x: 0, y: 1, z: 0 }, base.rot).y).toBeCloseTo(1, 9);
    expect(base.pos.y).toBeCloseTo(SLIME_BASE, 6);
    expect(top.pos.x).toBeGreaterThan(base.pos.x + 0.3);
  });

  it('refuse a shape with no height', () => {
    expect(() => bindSlime([0, 0, 0, 1, 0, 0])).toThrow(/no height/);
  });
});

describe('the slime model', () => {
  it('fits the standing box of the fighter, for each body type', () => {
    for (const bodyType of ['cub', 'normal', 'large'] as const) {
      const box = boxOf(bodyType);
      const b = bounds(create(bodyType));
      expect(b.min.x, bodyType).toBeCloseTo(-box.width / 2, 3);
      expect(b.max.x, bodyType).toBeCloseTo(box.width / 2, 3);
      expect(b.min.y, bodyType).toBeCloseTo(0, 3);
      expect(b.max.y, bodyType).toBeCloseTo(box.height, 3);
    }
  });

  it('keeps the proportions of the model file, within 10 percent', () => {
    const { x, y, z } = create().object.scale;
    expect(x).toBe(z);
    expect(x / y).toBeGreaterThan(0.9);
    expect(x / y).toBeLessThan(1.1);
  });

  it('faces +x', () => {
    const { rot } = sampleSlime(SLIME_STAND, 0, NORMAL);
    const face = rotate({ x: 0, y: 0, z: 1 }, rot);
    expect(face.x).toBeGreaterThan(0.7);
    // The camera sees the face too.
    expect(face.z).toBeGreaterThan(0.5);
  });

  it('touches the floor in each status on the ground, and never goes through it', () => {
    const model = create();
    for (const status of Object.keys(SLIME_CLIPS.status) as FighterStatus[]) {
      const air = status === 'air' || status === 'launched';
      for (const t of [0, 6, 13, 20]) {
        for (const height of air ? [0, 0.05, 1] : [null]) {
          const f = slime({ status, statusTicks: t, ticksLeft: 20 - t, grounded: !air, vel: { x: 0, y: air ? 1000 - 100 * t : 0, z: 0 } });
          const s = slimePoseOf(f, ctx);
          model.pose(s, height);
          const low = bounds(model).min.y + (height ?? 0);
          expect(low, `${status} ${t} ${height}`).toBeGreaterThan(-0.045);
          if (height === null) expect(low, `${status} ${t}`).toBeLessThan(s.lift + 0.03);
        }
      }
    }
  });

  it('shares the geometry and the texture, and gives the dummy one flat color', () => {
    const [a, b, dummy] = [meshOf(create()), meshOf(create()), meshOf(create('normal', 0x8a93a6))];
    const look = (m: THREE.SkinnedMesh): THREE.MeshToonMaterial => m.material as THREE.MeshToonMaterial;
    expect(b.geometry).toBe(a.geometry);
    expect(dummy.geometry).toBe(a.geometry);
    expect([look(a).map, look(b).map, look(dummy).map]).toEqual([map, map, null]);
    expect(look(dummy).color.getHex()).toBe(0x8a93a6);
    expect(b.skeleton).not.toBe(a.skeleton);
  });

  it('has a row in the registry', () => {
    expect(PLAN_RIGS.slime?.name).toBe('slime');
  });
});

describe('the pure modules of the slime', () => {
  it('import no Three.js and use no DOM and no clock', async () => {
    const eslint = new ESLint({
      cwd: process.cwd(),
      overrideConfig: {
        rules: {
          'no-restricted-imports': ['error', { patterns: ['three', 'three/*'] }],
          'no-restricted-globals': ['error', 'window', 'document', 'performance', 'fetch', 'Date', 'requestAnimationFrame'],
        },
      },
    });
    const files = [
      ...['slime-skeleton', 'slime-sampler', 'slime-poses', 'slime-bind'].map((n) => `src/shell/rig/${n}.ts`),
      ...['slime-animate', 'slime-statuses'].map((n) => `src/shell/anim/${n}.ts`),
    ];
    const results = await eslint.lintFiles(files);
    expect(results).toHaveLength(files.length);
    expect(results.flatMap((r) => r.messages)).toEqual([]);
  });
});
