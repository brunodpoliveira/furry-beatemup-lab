// The quadruped rig (task 0403): the body plan, the sampler, the binder on the real model file, and the size against the box.
import { ESLint } from 'eslint';
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { BODY_PLANS, type BodyType } from '../src/content/schema.ts';
import { createGame, hurtBox, PLAYER, type FighterState, type FighterStatus } from '../src/core/index.ts';
import { quadPoseOf } from '../src/shell/anim/quad-animate.ts';
import { QUAD_CLIPS } from '../src/shell/anim/quad-statuses.ts';
import { solveChain } from '../src/shell/rig/chain.ts';
import { IDENTITY, length, rotate, sub, type Vec } from '../src/shell/rig/math.ts';
import { fitQuad, isTailBone, QUAD_BONES } from '../src/shell/rig/quad-bind.ts';
import { quadSource, type QuadModel } from '../src/shell/rig/quad-model.ts';
import { paw, QUAD_STANCE, QUAD_STAND } from '../src/shell/rig/quad-poses.ts';
import { sampleQuad, type QuadMotion } from '../src/shell/rig/quad-sampler.ts';
import {
  QUAD_LEGS, QUAD_SKELETON, QUAD_TAIL, QUAD_TORSO, quadHipsHeight, quadOffset, type QuadJoint,
} from '../src/shell/rig/quad-skeleton.ts';
import { PLAN_RIGS } from '../src/shell/rig/registry.ts';
import { BODIES } from '../src/shell/rig/skeleton.ts';
import { loadContext } from '../tools/content.ts';

const ctx = loadContext();
const JOINTS = Object.keys(QUAD_SKELETON) as QuadJoint[];
const NORMAL = BODIES.normal;

/** Reads the one mesh of the model file. A test has no browser, so it does not read the pictures. */
function readModel(path: string): THREE.BufferGeometry {
  const file = readFileSync(path);
  const jsonLength = file.readUInt32LE(12);
  const json = JSON.parse(file.subarray(20, 20 + jsonLength).toString()) as {
    accessors: { bufferView: number; byteOffset?: number; count: number; type: string }[];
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

const geometry = readModel('art/plans/quad.glb');
const map = new THREE.Texture();
const source = quadSource(geometry, map);

function quad(over: Partial<FighterState> = {}): FighterState {
  const f = createGame({ seed: 1, playerFighter: 'quad' }, ctx).fighters[PLAYER];
  if (!f) throw new Error('no player');
  return { ...f, pos: { x: 0, y: 0, z: 0 }, ...over };
}

function boxOf(bodyType: BodyType): { width: number; height: number } {
  const b = hurtBox(quad({ bodyType }), ctx);
  return { width: (b.x1 - b.x0) / 10000, height: (b.y1 - b.y0) / 10000 };
}

const create = (bodyType: BodyType = 'normal', color?: number): QuadModel =>
  source.create({ body: BODIES[bodyType], width: boxOf(bodyType).width, ...(color === undefined ? {} : { color }) });

function meshes(model: QuadModel): THREE.SkinnedMesh[] {
  const out: THREE.SkinnedMesh[] = [];
  model.object.traverse((o) => {
    if (o instanceof THREE.SkinnedMesh) out.push(o);
  });
  return out;
}

/** The skinned vertices in the scene, with or without the tail. */
function bounds(model: QuadModel, tail: boolean): THREE.Box3 {
  const [mesh] = meshes(model);
  if (!mesh) throw new Error('no mesh');
  model.object.updateMatrixWorld(true);
  const bones = mesh.geometry.getAttribute('skinIndex');
  const box = new THREE.Box3();
  const v = new THREE.Vector3();
  for (let i = 0; i < bones.count; i++) {
    if (tail || !isTailBone(bones.getX(i))) box.expandByPoint(mesh.getVertexPosition(i, v).applyMatrix4(mesh.matrixWorld));
  }
  return box;
}

const motion = (root: { x: number; y: number }, over: Partial<typeof QUAD_STANCE> = {}): QuadMotion => ({
  name: 'test', keys: [{ f: 0, root: { ...root, yaw: 90 }, pose: { ...QUAD_STANCE, ...over } }],
});

describe('the quadruped body plan', () => {
  it('has each parent in the table, and one root', () => {
    expect(JOINTS.filter((j) => QUAD_SKELETON[j].parent === null)).toEqual(['hips']);
    const order: QuadJoint[] = [...QUAD_TORSO, ...QUAD_LEGS.flatMap((l) => [...l.joints, l.end]), 'headTop'];
    expect([...order].sort()).toEqual([...JOINTS].sort());
    for (const j of order) {
      const { parent } = QUAD_SKELETON[j];
      if (parent) expect(order.indexOf(parent)).toBeLessThan(order.indexOf(j));
    }
  });

  it('is the same on the left and on the right', () => {
    for (const j of JOINTS.filter((n) => n.endsWith('L'))) {
      const [x, y, z] = QUAD_SKELETON[j].offset;
      expect(QUAD_SKELETON[`${j.slice(0, -1)}R` as QuadJoint].offset).toEqual([x === 0 ? 0 : -x, y, z]);
    }
  });

  it('has the spine along z, and the shoulders and the hips at one height', () => {
    expect(QUAD_SKELETON.chest.offset[2] + QUAD_SKELETON.spine.offset[2]).toBeCloseTo(0.46, 9);
    const { pos } = sampleQuad(motion({ x: 0, y: 0 }, { neck: [] }), 0, NORMAL);
    expect(pos.upperArmL.y).toBeCloseTo(0.56, 9);
    expect(pos.thighL.y).toBeCloseTo(0.56, 9);
  });

  it('scales each bone with its length group', () => {
    expect(quadOffset('forearmL', BODIES.cub).y).toBeCloseTo(-0.24 * 0.58, 9);
    expect(quadOffset('shinL', BODIES.large).y).toBeCloseTo(-0.24 * 1.04, 9);
    expect(quadOffset('thighR', BODIES.large).x).toBeCloseTo(-0.09 * 1.25, 9);
    expect(quadHipsHeight(BODIES.cub)).toBeLessThan(quadHipsHeight(NORMAL));
  });
});

describe('the quadruped sampler', () => {
  const clips = [...Object.values(QUAD_CLIPS.status), QUAD_CLIPS.walk, QUAD_CLIPS.guardWalk, QUAD_CLIPS.guardWalkBack].map((c) => c.motion);

  it('keeps the bone lengths in every clip and for every body type', () => {
    for (const body of Object.values(BODIES)) {
      for (const m of clips) {
        for (const f of [0, 4.5, 11]) {
          const s = sampleQuad(m, f, body);
          for (const j of JOINTS) {
            const { parent } = QUAD_SKELETON[j];
            if (parent) expect(length(sub(s.pos[j], s.pos[parent])), `${m.name} ${j}`).toBeCloseTo(length(quadOffset(j, body)), 6);
          }
          expect(s.tail).toHaveLength(QUAD_TAIL.segments + 1);
        }
      }
    }
  });

  it('gives the same pose for the same input, in any order', () => {
    const first = sampleQuad(QUAD_CLIPS.walk.motion, 7, NORMAL);
    sampleQuad(QUAD_CLIPS.status.dash.motion, 19, BODIES.large);
    expect(sampleQuad(QUAD_CLIPS.walk.motion, 7, NORMAL)).toEqual(first);
  });

  it('keeps the paws in place while the body moves', () => {
    const high = sampleQuad(motion({ x: 0, y: -0.02 }), 0, NORMAL);
    const low = sampleQuad(motion({ x: -0.06, y: -0.12 }), 0, NORMAL);
    expect(high.pos.hips.y - low.pos.hips.y).toBeCloseTo(0.1, 9);
    for (const { joints: [, , ankle], end } of QUAD_LEGS) {
      for (const j of [ankle, end]) expect(length(sub(high.pos[j], low.pos[j])), j).toBeLessThan(1e-6);
    }
  });

  it('bends an elbow back and a knee forward', () => {
    const { pos } = sampleQuad(motion({ x: 0, y: -0.12 }, { legs: { frontL: paw(0), frontR: paw(0), rearL: paw(0), rearR: paw(0) } }), 0, NORMAL);
    for (const { front, joints: [top, middle, ankle] } of QUAD_LEGS) {
      const bend = pos[middle].x - (pos[top].x + pos[ankle].x) / 2;
      if (front) expect(bend).toBeLessThan(-0.05);
      else expect(bend).toBeGreaterThan(0.05);
    }
  });

  it('points a straight leg to a paw that is out of reach', () => {
    const { pos } = sampleQuad(motion({ x: 0, y: 0 }, { legs: { ...QUAD_STANCE.legs, frontL: paw(3) } }), 0, NORMAL);
    const whole = length(quadOffset('forearmL', NORMAL)) + length(quadOffset('handL', NORMAL));
    expect(length(sub(pos.handL, pos.upperArmL))).toBeCloseTo(whole, 3);
    expect(pos.handL.x).toBeGreaterThan(pos.upperArmL.x + 0.3);
  });

  it('lets the tail trail behind a turn of the hips', () => {
    const pose = { root: { d: [0, 0, -1] }, tip: { d: [0, 0, -1] } } as const;
    const still = { pos: { x: 0, y: 0, z: 0 }, rot: IDENTITY };
    const chain = (before: Vec): Vec[] => solveChain(QUAD_TAIL, {
      a: pose, b: pose, e: 0, parent: still, swayPhase: 0, lengthScale: 1,
      hipsBefore: (frames) => ({ hips: frames === 0 ? still : { ...still, pos: before }, frames }),
    });
    // The hips came from below, so the tip hangs lower.
    expect(chain({ x: 0, y: -0.2, z: 0 }).at(-1)?.y).toBeLessThan((chain(still.pos).at(-1)?.y ?? 0) - 0.05);
  });
});

describe('the binder on the model file', () => {
  const [mesh] = meshes(create());
  if (!mesh) throw new Error('no mesh');
  const position = mesh.geometry.getAttribute('position');
  const fit = fitQuad(position.array as Float32Array);

  it('finds four legs, the head in front and the tail behind', () => {
    const { joints } = fit;
    expect(fit.hipY).toBeCloseTo(0.56, 3);
    for (const { joints: [top, , ankle], side, front } of QUAD_LEGS) {
      expect(Math.sign(joints[top].x)).toBe(side);
      expect(joints[ankle].y).toBeLessThan(0.1);
      expect(joints[top].z > joints.spine.z).toBe(front);
    }
    expect(joints.head.y).toBeGreaterThan(fit.backY);
    expect(joints.headTop.z).toBeGreaterThan(joints.head.z);
    expect(fit.tail.root.z).toBeLessThan(joints.thighL.z);
    expect(fit.tail.axis.z).toBeLessThan(-0.9);
  });

  it('gives each vertex weights with the sum 1, and uses every bone', () => {
    const index = mesh.geometry.getAttribute('skinIndex');
    const weight = mesh.geometry.getAttribute('skinWeight');
    const used = new Set<number>();
    for (let i = 0; i < position.count; i++) {
      const w = [weight.getX(i), weight.getY(i), weight.getZ(i), weight.getW(i)];
      expect(w.reduce((a, b) => a + b)).toBeCloseTo(1, 5);
      [index.getX(i), index.getY(i), index.getZ(i), index.getW(i)].forEach((bone, k) => {
        if ((w[k] ?? 0) > 0) used.add(bone);
      });
    }
    expect([...used].sort((a, b) => a - b)).toEqual(QUAD_BONES.map((_, i) => i));
  });

  it('refuses a shape with no legs', () => {
    expect(() => fitQuad(new Float32Array([0, 0, 0, 0, 1, 0, 0, 0, 1]))).toThrow(/finds no/);
  });
});

describe('the quadruped model', () => {
  it('fits the standing box of the fighter, for each body type', () => {
    for (const bodyType of ['cub', 'normal', 'large'] as const) {
      const box = boxOf(bodyType);
      const model = create(bodyType);
      const b = bounds(model, false);
      // The rump and the muzzle are at the two ends of the box. The tail is outside.
      expect(b.min.x, bodyType).toBeCloseTo(-box.width / 2, 3);
      expect(b.max.x, bodyType).toBeCloseTo(box.width / 2, 3);
      expect(bounds(model, true).min.x, bodyType).toBeLessThan(-box.width / 2 - 0.2);
      // The paws are on the floor. The ears go a little over the box.
      expect(Math.abs(b.min.y), bodyType).toBeLessThan(0.02);
      expect(b.max.y / box.height, bodyType).toBeGreaterThan(0.95);
      expect(b.max.y / box.height, bodyType).toBeLessThan(1.25);
    }
  });

  it('faces +x: the muzzle is in front and the tail is behind', () => {
    const s = sampleQuad(QUAD_STAND, 0, NORMAL);
    expect(rotate({ x: 0, y: 0, z: 1 }, s.rot.hips).x).toBeGreaterThan(0.9);
    expect(s.pos.headTop.x).toBeGreaterThan(s.pos.hips.x + 0.5);
    expect(s.tail.at(-1)?.x).toBeLessThan(s.pos.hips.x - 0.3);
  });

  it('touches the floor in each status on the ground, and never goes through it', () => {
    const model = create();
    for (const status of Object.keys(QUAD_CLIPS.status) as FighterStatus[]) {
      const air = status === 'air' || status === 'launched';
      for (const t of [0, 6, 13, 20]) {
        for (const height of air ? [0, 0.05, 1] : [null]) {
          const f = quad({ status, statusTicks: t, ticksLeft: 20 - t, grounded: !air, vel: { x: 0, y: air ? 1100 - 110 * t : 0, z: 0 } });
          const s = quadPoseOf(f, ctx);
          model.pose(s, height);
          const low = bounds(model, true).min.y + (height ?? 0);
          expect(low, `${status} ${t} ${height}`).toBeGreaterThan(-0.045);
          if (height === null) expect(low, `${status} ${t}`).toBeLessThan(s.lift + 0.03);
        }
      }
    }
  });

  /** The part of the body that hits, for each move with a hit box, without the letter of the strength. */
  const STRIKERS: Readonly<Record<string, 'head' | 'front' | 'rear' | 'tail' | 'shoulder'>> = {
    'nip': 'head', 'paw-swat': 'front', 'raking-claw': 'front', 'shoulder-bump': 'shoulder', 'deep-bite': 'head', 'buck-kick': 'rear',
    'air-nip': 'head', 'paw-tap': 'front', 'air-rake': 'front', 'brush-flick': 'tail', 'jaw-slam': 'head', 'four-paw-stomp': 'front',
    'snout-heave': 'head', 'ankle-snap': 'head', 'passing-bite': 'head', 'belly-slide': 'front', 'full-tilt-pounce': 'front',
    'thicket-ram': 'head', 'pinning-pounce': 'front', 'treetop-snap': 'head', 'brush-whirl': 'tail', 'bramble-frenzy': 'head',
  };
  const BONES: Readonly<Record<string, (name: string) => boolean>> = {
    head: (n) => n === 'head', front: (n) => /^(forearm|hand)/.test(n), rear: (n) => /^(shin|foot)/.test(n),
    shoulder: (n) => /^(chest|neck|upperArm)/.test(n), tail: (n) => n.startsWith('tail'),
  };
  const feral = (ctx.content.styles.find((s) => s.id === 'feral')?.moves ?? []).map((id) => ctx.moveById.get(id)).filter((m) => m !== undefined);
  const HEIGHT = 0.9;

  /** The model on a frame of a move. It is in the air when the move needs it. */
  function show(model: QuadModel, m: (typeof feral)[number], frame: number): { height: number | null; lift: number } {
    const air = m.stance === 'air' || m.selfMotion.some((s) => s.vy > 0 && frame >= s.fromFrame);
    const f = quad({
      status: 'move', grounded: !air, pos: { x: 0, y: air ? HEIGHT * 10000 : 0, z: 0 },
      move: { moveId: m.id, frame, result: 'whiff', hitLog: [], landedAtFrame: 0, armorLeft: 0 },
    });
    const s = quadPoseOf(f, ctx);
    const height = air ? HEIGHT : null;
    model.pose(s, height);
    model.object.updateMatrixWorld(true);
    return { height, lift: s.lift };
  }

  it('puts the part that hits in the hit box of each move', () => {
    /** The same distance as for the brawler: a part can be this far from its box, in metres. */
    const NEAR = 0.1;
    const model = create();
    const [mesh] = meshes(model);
    if (!mesh) throw new Error('no mesh');
    const bones = mesh.geometry.getAttribute('skinIndex');
    const vertices = Object.fromEntries(Object.entries(BONES).map(([part, has]) => [part, Array.from({ length: bones.count }, (_, i) => i).filter((i) => has(QUAD_BONES[bones.getX(i)] ?? ''))]));
    const misses: string[] = [];
    const v = new THREE.Vector3();
    for (const m of feral) {
      for (const { fromFrame, toFrame, box } of m.hits) {
        const [x0, x1, y0, y1] = [box.x, box.x + box.w, box.y, box.y + box.h].map((n) => n / 10000) as [number, number, number, number];
        for (const frame of new Set([fromFrame, Math.round((fromFrame + toFrame) / 2), toFrame])) {
          show(model, m, frame);
          // On the first frame, the part is in the far half of the box, or near to that half.
          const reach = frame === fromFrame ? (x0 + x1) / 2 - NEAR : x0 - NEAR;
          let far = -Infinity;
          for (const i of vertices[STRIKERS[m.id.replace(/-[lmh]$/, '')] ?? ''] ?? []) {
            mesh.getVertexPosition(i, v).applyMatrix4(mesh.matrixWorld);
            if (v.y > y0 - NEAR && v.y < y1 + NEAR && v.x < x1 + NEAR) far = Math.max(far, v.x);
          }
          if (far < reach) misses.push(`${m.id} frame ${frame}: ${far.toFixed(2)} and not ${reach.toFixed(2)}`);
        }
      }
    }
    expect(misses).toEqual([]);
  });

  it('never goes through the floor in a move, and stands on it when the pose has no lift', () => {
    const model = create();
    const wrong: string[] = [];
    // The three forms of a special share a clip.
    for (const m of feral.filter((x) => !/-[mh]$/.test(x.id))) {
      const total = m.startup + m.active + m.recovery;
      for (const frame of [Math.ceil(m.startup / 2), m.startup + 1, m.startup + m.active, Math.round(total - m.recovery / 2)]) {
        const { height, lift } = show(model, m, frame);
        const low = bounds(model, true).min.y + (height ?? 0);
        // The same limits as for the statuses.
        if (low < -0.045 || (height === null && low > lift + 0.03)) wrong.push(`${m.id} frame ${frame} is at ${low.toFixed(3)}`);
      }
    }
    expect(wrong).toEqual([]);
  });

  it('shares the geometry and the texture, and gives the dummy one flat color', () => {
    const [a, b, dummy] = [create(), create(), create('normal', 0x8a93a6)].map((m) => meshes(m)[0]);
    const look = (m: THREE.SkinnedMesh | undefined): THREE.MeshToonMaterial => m?.material as THREE.MeshToonMaterial;
    expect(b?.geometry).toBe(a?.geometry);
    expect(dummy?.geometry).toBe(a?.geometry);
    expect([look(a).map, look(b).map, look(dummy).map]).toEqual([map, map, null]);
    expect(look(dummy).color.getHex()).toBe(0x8a93a6);
    expect(b?.skeleton).not.toBe(a?.skeleton);
  });
});

describe('the rig registry', () => {
  it('has a rig for the biped and for the quadruped, and only body plans', () => {
    const plans = Object.keys(PLAN_RIGS);
    expect(plans).toEqual(expect.arrayContaining(['biped', 'quad']));
    for (const plan of plans) expect(BODY_PLANS).toContain(plan);
  });
});

describe('the pure modules of the quadruped', () => {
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
    const names = ['chain', 'quad-skeleton', 'quad-sampler', 'quad-poses', 'quad-bind'];
    const results = await eslint.lintFiles(names.map((n) => `src/shell/rig/${n}.ts`));
    expect(results).toHaveLength(names.length);
    expect(results.flatMap((r) => r.messages)).toEqual([]);
  });
});
