// The tentacle rig (task 0405): the body plan, the sampler, the bones on the real model files, and the size against the box.
import { ESLint } from 'eslint';
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import type { BodyType } from '../src/content/schema.ts';
import { createGame, hurtBox, PLAYER, type FighterState, type FighterStatus } from '../src/core/index.ts';
import { tentaclePoseOf } from '../src/shell/anim/tentacle-animate.ts';
import { TENTACLE_CLIPS } from '../src/shell/anim/tentacle-statuses.ts';
import { length, rotate, sub } from '../src/shell/rig/math.ts';
import { PLAN_RIGS } from '../src/shell/rig/registry.ts';
import { BODIES } from '../src/shell/rig/skeleton.ts';
import { bindCore, bindTentacle, placeTentacle, thickEndIsUp } from '../src/shell/rig/tentacle-bind.ts';
import { tentacleSource, type TentacleModel } from '../src/shell/rig/tentacle-model.ts';
import { STAND_TIPS, TENTACLE_STANCE, TENTACLE_STAND } from '../src/shell/rig/tentacle-poses.ts';
import { sampleTentacle, type TentacleMotion, type TentaclePose } from '../src/shell/rig/tentacle-sampler.ts';
import {
  CHAIN_NAMES, CORE, LEG_NAMES, TENTACLE_CHAINS, TENTACLE_SEGMENTS, tentacleHeight, tentacleRadius,
} from '../src/shell/rig/tentacle-skeleton.ts';
import { loadContext } from '../tools/content.ts';

const ctx = loadContext();
const NORMAL = BODIES.normal;

/** Reads the one mesh of a model file. A test has no browser, so it does not read the pictures. */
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

const coreFile = { geometry: readModel('art/plans/tent_core.glb'), map: new THREE.Texture() };
const armFile = { geometry: readModel('art/plans/tent_arm.glb'), map: new THREE.Texture() };
const TONE = new THREE.Color(0.9, 1.1, 1.05);
const source = tentacleSource(coreFile, armFile, TONE);

function tentacle(over: Partial<FighterState> = {}): FighterState {
  const f = createGame({ seed: 1, playerFighter: 'tentacle' }, ctx).fighters[PLAYER];
  if (!f) throw new Error('no player');
  return { ...f, pos: { x: 0, y: 0, z: 0 }, ...over };
}

function boxOf(bodyType: BodyType): { width: number; height: number } {
  const b = hurtBox(tentacle({ bodyType }), ctx);
  return { width: (b.x1 - b.x0) / 10000, height: (b.y1 - b.y0) / 10000 };
}

const create = (bodyType: BodyType = 'normal', color?: number): TentacleModel =>
  source.create({ body: BODIES[bodyType], height: boxOf(bodyType).height, ...(color === undefined ? {} : { color }) });

/** The mesh with the texture of a part: `core`, or the name of a chain. */
function meshOf(model: TentacleModel, part: string): THREE.SkinnedMesh {
  const mesh = model.object.getObjectByName(part)?.children.find((o) => o instanceof THREE.SkinnedMesh);
  if (!(mesh instanceof THREE.SkinnedMesh)) throw new Error(`no mesh for ${part}`);
  return mesh;
}
const toonOf = (mesh: THREE.SkinnedMesh): THREE.MeshToonMaterial => mesh.material as THREE.MeshToonMaterial;

/** The box of the skinned vertices in the scene. `every` 4 looks at each fourth vertex. */
function bounds(model: TentacleModel, parts: readonly string[], every = 1): THREE.Box3 {
  model.object.updateMatrixWorld(true);
  const box = new THREE.Box3();
  const v = new THREE.Vector3();
  for (const part of parts) {
    const mesh = meshOf(model, part);
    const { count } = mesh.geometry.getAttribute('position');
    for (let i = 0; i < count; i += every) box.expandByPoint(mesh.getVertexPosition(i, v).applyMatrix4(mesh.matrixWorld));
  }
  return box;
}

const still = (over: Partial<TentaclePose> = {}, y = 0): TentacleMotion => ({
  name: 'test', keys: [{ f: 0, root: { x: 0, y, yaw: 90 }, pose: { ...TENTACLE_STANCE, ...over } }],
});
const motions = [...Object.values(TENTACLE_CLIPS.status), TENTACLE_CLIPS.walk, TENTACLE_CLIPS.guardWalk, TENTACLE_CLIPS.guardWalkBack].map((c) => c.motion);

describe('the tentacle body plan', () => {
  it('is one core with four legs under it and two arms over them', () => {
    expect(CHAIN_NAMES).toHaveLength(6);
    expect(new Set(CHAIN_NAMES)).toEqual(new Set(Object.keys(TENTACLE_CHAINS)));
    for (const name of CHAIN_NAMES) {
      const { at, group, length: long } = TENTACLE_CHAINS[name];
      const isLeg = LEG_NAMES.some((leg) => leg === name);
      expect(group, name).toBe(isLeg ? 'leg' : 'arm');
      expect(Math.sign(at[1]), name).toBe(isLeg ? -1 : 1);
      expect(long, name).toBeCloseTo(isLeg ? 1.12 : 1.15, 9);
    }
  });

  it('has a left and a right side that are mirror pictures', () => {
    for (const [left, right] of [['legFL', 'legFR'], ['legBL', 'legBR'], ['armL', 'armR']] as const) {
      const [l, r] = [TENTACLE_CHAINS[left], TENTACLE_CHAINS[right]];
      expect([-l.at[0], l.at[1], l.at[2]], left).toEqual([...r.at]);
      expect([-l.rest.root.d[0], l.rest.root.d[1], l.rest.root.d[2]], left).toEqual([...r.rest.root.d]);
    }
  });

  it('is as high as the standing box in the content', () => {
    expect(tentacleHeight(NORMAL)).toBeCloseTo(boxOf('normal').height, 9);
  });
});

describe('the tentacle sampler', () => {
  it('keeps the length of each segment, in every clip and for every body type', () => {
    for (const body of Object.values(BODIES)) {
      for (const m of motions) {
        for (const f of [0, 4.5, 11]) {
          const { chains } = sampleTentacle(m, f, body);
          for (const name of CHAIN_NAMES) {
            const { points, long } = chains[name];
            expect(points).toHaveLength(TENTACLE_SEGMENTS + 1);
            points.slice(1).forEach((p, i) => expect(length(sub(p, points[i] ?? p)), `${m.name} ${name}`).toBeCloseTo(long / TENTACLE_SEGMENTS, 6));
          }
        }
      }
    }
  });

  it('holds the four leg tips at their places on the floor when the core moves', () => {
    for (const root of [{ x: 0, y: 0, yaw: 58 }, { x: 0.15, y: -0.1, yaw: 80 }, { x: -0.15, y: -0.2, yaw: 40 }]) {
      const { chains } = sampleTentacle({ name: 'test', keys: [{ f: 0, root, pose: TENTACLE_STANCE }] }, 0, NORMAL);
      for (const leg of LEG_NAMES) {
        const tip = chains[leg].points.at(-1);
        expect(tip?.x, leg).toBeCloseTo(STAND_TIPS[leg][0], 1);
        expect(tip?.z, leg).toBeCloseTo(STAND_TIPS[leg][2], 1);
        expect(tip?.y, leg).toBeLessThan(0.03);
      }
    }
  });

  it('holds the arms up in the stand', () => {
    const { chains, core } = sampleTentacle(TENTACLE_STAND, 0, NORMAL);
    for (const arm of ['armL', 'armR'] as const) for (const p of chains[arm].points) expect(p.y, arm).toBeGreaterThan(core.y - 0.1);
  });

  it('keeps the core and each point of a chain above the floor', () => {
    for (const m of motions) {
      for (let f = 0; f <= 44; f += 4) {
        const { core, chains } = sampleTentacle(m, f, NORMAL);
        expect(core.y, `${m.name} ${f}`).toBeGreaterThan(0.2);
        for (const name of CHAIN_NAMES) {
          const { points, wide } = chains[name];
          points.forEach((p, i) => expect(p.y, `${m.name} ${f} ${name} ${i}`).toBeGreaterThan(tentacleRadius(i / TENTACLE_SEGMENTS) * wide - 1e-6));
        }
      }
    }
  });

  it('lets a loose chain hang under the feet of a fighter in the air, until the floor stops it', () => {
    const down = { root: { w: [0, -1, 0] }, tip: { w: [0, -1, 0] } } as const;
    const tipY = (floor: number): number => sampleTentacle(still({ legFL: down }), 0, NORMAL, floor).chains.legFL.points.at(-1)?.y ?? 0;
    expect(tipY(-2)).toBeCloseTo(0.72 - 0.12 - 1.12, 6);
    expect(tipY(-0.2)).toBeGreaterThan(-0.2);
    expect(tipY(0)).toBeGreaterThan(0);
  });

  it('keeps the volume of the core in a squash and in a stretch', () => {
    for (const grow of [0.8, 1, 1.2]) {
      const [x, y, z] = sampleTentacle(still({ grow }), 0, NORMAL).coreScale;
      expect(y).toBeCloseTo(grow, 9);
      expect(x * y * z).toBeCloseTo(1, 9);
    }
  });

  it('gives the same pose for the same input, in any order', () => {
    const first = sampleTentacle(TENTACLE_CLIPS.walk.motion, 7, NORMAL);
    sampleTentacle(TENTACLE_CLIPS.status.dash.motion, 13, BODIES.large);
    expect(sampleTentacle(TENTACLE_CLIPS.walk.motion, 7, NORMAL)).toEqual(first);
  });
});

describe('the bones of the tentacle', () => {
  const positions = armFile.geometry.getAttribute('position').array;

  it('have the thick end of the model at the root, also for a model that is upside down', () => {
    const upsideDown = Float32Array.from(positions, (v, i) => (i % 3 === 0 ? v : -v));
    expect(thickEndIsUp(positions)).not.toBe(thickEndIsUp(upsideDown));
    for (const geometry of [armFile.geometry, armFile.geometry.clone().rotateX(Math.PI)]) {
      const mesh = meshOf(tentacleSource(coreFile, { geometry, map: null }).create({ body: NORMAL, height: 1.16 }), 'legFL');
      const at = mesh.geometry.getAttribute('position');
      const radius = (from: number, to: number): number => {
        let far = 0;
        for (let i = 0; i < at.count; i++) if (at.getY(i) >= from && at.getY(i) <= to) far = Math.max(far, Math.hypot(at.getX(i), at.getZ(i)));
        return far;
      };
      expect(radius(0, 0.2)).toBeGreaterThan(2.5 * radius(0.85, 1));
      // The floor rule uses this radius.
      expect(radius(0, 0.2)).toBeCloseTo(tentacleRadius(0), 1);
    }
  });

  it('give each vertex weights with the sum 1, and all of them move a vertex', () => {
    const { index, weight } = bindTentacle(positions);
    const used = new Set<number>();
    for (let i = 0; i < index.length; i += 4) {
      expect((weight[i] ?? 0) + (weight[i + 1] ?? 0)).toBeCloseTo(1, 5);
      for (const k of [i, i + 1]) if ((weight[k] ?? 0) > 0) used.add(index[k] ?? -1);
    }
    expect([...used].sort((a, b) => a - b)).toEqual(Array.from({ length: TENTACLE_SEGMENTS + 1 }, (_, k) => k));
  });

  it('put the suckers of a standing leg under it', () => {
    const s = sampleTentacle(TENTACLE_STAND, 0, NORMAL);
    for (const leg of LEG_NAMES) {
      const bone = placeTentacle(leg, s)[1];
      if (!bone) throw new Error('no bone');
      // The suckers are on the +x side of the model.
      expect(rotate({ x: 1, y: 0, z: 0 }, bone.rot).y, leg).toBeLessThan(-0.5);
    }
  });

  it('refuse a shape with no height', () => {
    expect(() => bindTentacle([0, 0, 0, 1, 0, 0])).toThrow(/tentacle model has no height/);
    expect(() => bindCore([0, 0, 0, 1, 0, 0])).toThrow(/core model has no height/);
  });
});

describe('the tentacle model', () => {
  it('has a core that fits the standing box of the fighter, for each body type', () => {
    for (const bodyType of ['cub', 'normal', 'large'] as const) {
      const box = boxOf(bodyType);
      const b = bounds(create(bodyType), ['core']);
      expect(b.max.y, bodyType).toBeCloseTo(box.height, 2);
      // The model file is not fully round, so its middle is a little off the place of the fighter: less than 2 percent of the box.
      expect(Math.abs(b.min.x + b.max.x) / 2 / box.width, bodyType).toBeLessThan(0.02);
      const part = (b.max.x - b.min.x) / box.width;
      expect(part, bodyType).toBeGreaterThan(0.75);
      expect(part, bodyType).toBeLessThan(1.15);
    }
    // The normal body is the one in the content: it is inside its box.
    const b = bounds(create(), ['core']);
    expect(b.max.x - b.min.x).toBeLessThan(boxOf('normal').width);
  });

  it('stands on the floor with its legs, on both sides of its place', () => {
    const b = bounds(create(), LEG_NAMES);
    expect(b.min.y).toBeGreaterThan(-0.03);
    expect(b.min.y).toBeLessThan(0.02);
    expect(b.min.x).toBeLessThan(-0.3);
    expect(b.max.x).toBeGreaterThan(0.3);
  });

  it('has a core radius in the plan that fits the model file', () => {
    const { x, z } = bounds(create(), ['core']).getSize(new THREE.Vector3());
    expect(Math.max(x, z) / 2).toBeCloseTo(CORE.radius, 1);
  });

  it('faces +x, and the camera sees the face', () => {
    const face = rotate({ x: 0, y: 0, z: 1 }, sampleTentacle(TENTACLE_STAND, 0, NORMAL).rot);
    expect(face.x).toBeGreaterThan(0.7);
    expect(face.z).toBeGreaterThan(0.4);
  });

  it('touches the floor in each status on the ground, and never goes through it', () => {
    const model = create();
    for (const status of Object.keys(TENTACLE_CLIPS.status) as FighterStatus[]) {
      const air = status === 'air' || status === 'launched';
      for (const t of [0, 7, 16]) {
        for (const y of air ? [0, 10000] : [0]) {
          const f = tentacle({ status, statusTicks: t, ticksLeft: 20 - t, grounded: !air, pos: { x: 0, y, z: 0 }, vel: { x: 0, y: air ? 1000 - 100 * t : 0, z: 0 } });
          model.pose(tentaclePoseOf(f, ctx));
          const low = bounds(model, ['core', ...CHAIN_NAMES], 4).min.y + y / 10000;
          expect(low, `${status} ${t} ${y}`).toBeGreaterThan(-0.05);
          // The attacker holds a thrown fighter up.
          if (!air && status !== 'thrown') expect(low, `${status} ${t}`).toBeLessThan(0.05);
        }
      }
    }
  });

  it('makes all six chains from one geometry and one texture, for both fighters', () => {
    const [a, b] = [create(), create()];
    const first = meshOf(a, 'legFL');
    for (const model of [a, b]) {
      for (const name of CHAIN_NAMES) {
        const mesh = meshOf(model, name);
        expect(mesh.geometry, name).toBe(first.geometry);
        expect(toonOf(mesh).map, name).toBe(armFile.map);
        expect(toonOf(mesh).color.equals(TONE), name).toBe(true);
      }
    }
    expect(meshOf(b, 'core').geometry).toBe(meshOf(a, 'core').geometry);
    expect(toonOf(meshOf(a, 'core')).map).toBe(coreFile.map);
    expect(meshOf(b, 'legFL').skeleton).not.toBe(first.skeleton);
  });

  it('gives the dummy one flat color on every part', () => {
    const dummy = create('normal', 0x8a93a6);
    for (const part of ['core', ...CHAIN_NAMES]) {
      expect(toonOf(meshOf(dummy, part)).map, part).toBeNull();
      expect(toonOf(meshOf(dummy, part)).color.getHex(), part).toBe(0x8a93a6);
    }
  });

  it('puts the flash of a hit on every part, and takes it off', () => {
    const model = create();
    const amounts = ['core', ...CHAIN_NAMES].map((part) => {
      const shader = { uniforms: {} as Record<string, { value: unknown }>, fragmentShader: '', vertexShader: '' };
      toonOf(meshOf(model, part)).onBeforeCompile(shader as never, null as never);
      return shader.uniforms.tintAmount;
    });
    model.setTint({ color: 0xffffff, amount: 0.92 });
    expect(amounts.map((u) => u?.value)).toEqual(amounts.map(() => 0.92));
    model.setTint(null);
    expect(amounts.map((u) => u?.value)).toEqual(amounts.map(() => 0));
  });

  it('has a row in the registry', () => {
    expect(PLAN_RIGS.tentacle?.name).toBe('tentacle creature');
  });
});

describe('the pure modules of the tentacle creature', () => {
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
      ...['tentacle-skeleton', 'tentacle-sampler', 'tentacle-reach', 'tentacle-poses', 'tentacle-bind'].map((n) => `src/shell/rig/${n}.ts`),
      ...['tentacle-animate', 'tentacle-statuses', 'tentacle-pose', 'tentacle-moves', 'held-target'].map((n) => `src/shell/anim/${n}.ts`),
    ];
    const results = await eslint.lintFiles(files);
    expect(results).toHaveLength(files.length);
    expect(results.flatMap((r) => r.messages)).toEqual([]);
  });
});
