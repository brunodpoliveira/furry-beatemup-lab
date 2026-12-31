// The slime rig (task 0404): the body plan, the sampler, the bones on the real model file, and the size against the box.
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
import { loadContext } from './helpers/context.ts';
import { expectOk } from './helpers/same.ts';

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
      const sum = weight.getX(i) + weight.getY(i);
      expectOk(Math.abs(sum - 1) < 5e-6, () => `vertex ${i}: the sum is ${sum}`);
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

  const ooze = (ctx.content.styles.find((s) => s.id === 'ooze')?.moves ?? []).map((id) => ctx.moveById.get(id)).filter((m) => m !== undefined);
  const HEIGHT = 0.9;

  /** The model on a frame of a move. It is in the air when the move needs it. */
  function show(model: SlimeModel, m: (typeof ooze)[number], frame: number, height = HEIGHT): { height: number | null; lift: number } {
    const air = m.stance === 'air' || m.selfMotion.some((s) => s.vy > 0 && frame >= s.fromFrame);
    const s = slimePoseOf(slime({
      status: 'move', grounded: !air, pos: { x: 0, y: air ? height * 10000 : 0, z: 0 },
      move: { moveId: m.id, frame, result: 'whiff', hitLog: [], landedAtFrame: 0, armorLeft: 0, buttons: [], openGroups: [] },
    }), ctx);
    model.pose(s, air ? height : null);
    model.object.updateMatrixWorld(true);
    return { height: air ? height : null, lift: s.lift };
  }

  /** The skinned vertices of the body and of the pseudopod that the scene shows, without the outlines. */
  function vertices(model: SlimeModel): { body: THREE.Vector3[]; pod: THREE.Vector3[] } {
    const of = (name: string): THREE.Vector3[] => {
      const out: THREE.Vector3[] = [];
      model.object.traverse((o) => {
        if (!(o instanceof THREE.SkinnedMesh) || !(o.material instanceof THREE.MeshToonMaterial)) return;
        if ((o.parent?.name === 'pod' ? 'pod' : 'body') !== name || !o.parent?.visible) return;
        for (let i = 0; i < o.geometry.getAttribute('position').count; i++) out.push(o.getVertexPosition(i, new THREE.Vector3()).applyMatrix4(o.matrixWorld));
      });
      return out;
    };
    return { body: of('body'), pod: of('pod') };
  }

  it('puts the body or the pseudopod in the hit box of each move', () => {
    /** The same distance as for the brawler: a part can be this far from its box, in metres. */
    const NEAR = 0.1;
    const model = create();
    const misses: string[] = [];
    for (const m of ooze) {
      const beam = m.beam ? [{ fromFrame: m.startup + 1, toFrame: m.startup + m.active, box: m.beam.box }] : [];
      for (const { fromFrame, toFrame, box } of [...m.hits, ...beam]) {
        const [x0, x1, y0, y1] = [box.x, box.x + box.w, box.y, box.y + box.h].map((n) => n / 10000) as [number, number, number, number];
        for (const frame of new Set([fromFrame, Math.round((fromFrame + toFrame) / 2), toFrame])) {
          show(model, m, frame);
          const { body, pod } = vertices(model);
          // A move with a pseudopod hits with it.
          const striker = pod.length > 0 ? pod : body;
          const inside = striker.filter((v) => v.y > y0 - NEAR && v.y < y1 + NEAR).map((v) => v.x);
          const far = Math.max(...inside);
          // The end of the part is in the last quarter of the box, or near to it, and it does not show a reach that the box does not have.
          if (far < x0 + (x1 - x0) * 0.75 - NEAR || far > x1 + NEAR) misses.push(`${m.id} frame ${frame}: ${far.toFixed(2)} for ${x0} to ${x1}`);
          // A box on both sides of the body needs the body on both sides.
          const back = Math.min(...inside);
          if (x0 < 0 && Math.abs(back - x0) > 2.5 * NEAR) misses.push(`${m.id} frame ${frame}: the back is at ${back.toFixed(2)} and not ${x0}`);
        }
      }
    }
    expect(misses).toEqual([]);
  });

  it('fills the hit box of the roll on each active frame, and turns in it one time for each hit window', () => {
    const model = create();
    const rolls = ooze.filter((m) => m.mass?.minStep === 3);
    expect(rolls).toHaveLength(3);
    for (const m of rolls) {
      for (const { fromFrame, toFrame, box } of m.hits) {
        // The figure and the box have the same scale at each step, so the check at step 1 is good for step 3.
        const want = [box.x, box.x + box.w, box.y, box.y + box.h].map((n) => n / 10000);
        const ups: number[] = [];
        for (let frame = fromFrame; frame <= toFrame; frame++) {
          show(model, m, frame);
          const { min, max } = bounds(model);
          [min.x, max.x, min.y, max.y].forEach((n, i) => expect(Math.abs(n - (want[i] ?? 0)), `${m.id} frame ${frame} edge ${i}`).toBeLessThan(0.12));
          const { points } = slimePoseOf(slime({
            status: 'move', move: { moveId: m.id, frame, result: 'whiff', hitLog: [], landedAtFrame: 0, armorLeft: 0, buttons: [], openGroups: [] },
          }), ctx);
          const [base, top] = [points[0], points.at(-1)];
          if (!base || !top) throw new Error('no points');
          ups.push((Math.atan2(top.x - base.x, top.y - base.y) * 180) / Math.PI);
        }
        // It rolls forward by the same part of a turn on each frame. Its first frame is not the stand.
        expect(Math.abs(ups[0] ?? 0), m.id).toBeGreaterThan(30);
        const turns = ups.map((up, i) => (((up - (ups.at(i - 1) ?? 0)) % 360) + 360) % 360);
        for (const turn of turns) expect(Math.abs(turn - 360 / ups.length), m.id).toBeLessThan(12);
      }
    }
  });

  it('never goes through the floor in a move, and stands on it when the pose has no lift', () => {
    const model = create();
    const wrong: string[] = [];
    // The three forms of a special share a clip.
    for (const m of ooze.filter((x) => !/-[mh]$/.test(x.id))) {
      const total = m.startup + m.active + m.recovery;
      for (const frame of [Math.ceil(m.startup / 2), m.startup + 1, m.startup + m.active, Math.round(total - m.recovery / 2)]) {
        for (const h of [0.05, HEIGHT]) {
          const { height, lift } = show(model, m, frame, h);
          const { body, pod } = vertices(model);
          const low = Math.min(...body.map((v) => v.y));
          const podLow = Math.min(Infinity, ...pod.map((v) => v.y));
          const floor = -(height ?? 0);
          // The same limits as for the statuses.
          if (Math.min(low, podLow) < floor - 0.045 || (height === null && low > lift + 0.03)) wrong.push(`${m.id} frame ${frame} at ${h} is at ${low.toFixed(3)}, pod ${podLow.toFixed(3)}`);
        }
      }
    }
    expect(wrong).toEqual([]);
  });

  it('keeps the start of a pseudopod inside the body on the active frames', () => {
    const wrong: string[] = [];
    for (const m of ooze) {
      for (const frame of [m.startup + 1, m.startup + m.active]) {
        const { pod, points, wide } = slimePoseOf(slime({ status: 'move', move: { moveId: m.id, frame, result: 'whiff', hitLog: [], landedAtFrame: 0, armorLeft: 0, buttons: [], openGroups: [] } }), ctx);
        const start = pod?.points[0];
        if (!start) continue;
        // 0.27 m is half of the width of the body over its base.
        const inside = points.some((p, k) => length(sub(p, start)) < 0.27 * (wide[k] ?? 1) + 0.05);
        if (!inside) wrong.push(`${m.id} frame ${frame}`);
      }
    }
    expect(wrong).toEqual([]);
  });

  it('swells to the size of the target that it holds inside', () => {
    const model = create();
    const m = ooze.find((x) => x.grab?.hide);
    if (!m?.grab) throw new Error('no devour');
    const sizes = [0.3, 0.42, 0.47, 0.52].map((radius) => {
      const holding = slime({ status: 'move', waitTicks: m.grab!.holdTicks - 6, move: { moveId: m.id, frame: m.startup + m.active, result: 'hit', hitLog: [], landedAtFrame: 0, armorLeft: 0, buttons: [], openGroups: [] } });
      model.pose(slimePoseOf(holding, ctx, { x: 0, y: 0, radius, pulled: 1 }), null);
      const { min, max } = bounds(model);
      return { radius, width: max.x - min.x, height: max.y - min.y };
    });
    for (const { radius, width, height } of sizes) {
      // The ball fits in the body. A press can make the body lower than the ball by a fifth.
      expect(width, `radius ${radius}`).toBeGreaterThan(2 * radius);
      expect(height, `radius ${radius}`).toBeGreaterThan(2 * radius * 0.8);
    }
    const [small, , , large] = sizes;
    expect(large!.width * large!.height).toBeGreaterThan(small!.width * small!.height * 1.2);
  });

  it('shows the pseudopod only when the pose has one, with the color and the flash of the body', () => {
    const model = create('normal', 0x8a93a6);
    const m = ooze[0];
    if (!m) throw new Error('no move');
    model.pose(slimePoseOf(slime(), ctx), null);
    expect(vertices(model).pod).toHaveLength(0);
    show(model, m, m.startup + 1);
    expect(vertices(model).pod.length).toBeGreaterThan(100);
    const pod = model.object.getObjectByName('pod')?.children.find((o) => o instanceof THREE.SkinnedMesh && o.material instanceof THREE.MeshToonMaterial) as THREE.SkinnedMesh;
    expect((pod.material as THREE.MeshToonMaterial).color.getHex()).toBe(0x8a93a6);
    const sum = pod.geometry.getAttribute('skinWeight');
    for (let i = 0; i < sum.count; i++) expect(sum.getX(i) + sum.getY(i)).toBeCloseTo(1, 6);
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

// The lint scan of the pure modules of the slime is in lint-pure-modules.test.ts.
