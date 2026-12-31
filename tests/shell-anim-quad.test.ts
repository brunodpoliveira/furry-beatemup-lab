// The clips of the quadruped (task 0403): a pose for each status, the gaits, and the pose for a core state.
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import type { Move } from '../src/content/schema.ts';
import { movementOf } from '../src/core/context.ts';
import { createGame, DUMMY, PLAYER, step, type FighterState, type FighterStatus, type GameEvent, type GameState } from '../src/core/index.ts';
import { keyFrameCommands, makeKeyPlayer } from '../src/drivers/keys.ts';
import { LOW_TICKS, poseOf } from '../src/shell/anim/animate.ts';
import { lastFrame } from '../src/shell/anim/clip.ts';
import { quadMotionFrame, quadPoseOf } from '../src/shell/anim/quad-animate.ts';
import { QUAD_MOVE_CLIPS } from '../src/shell/anim/quad-moves.ts';
import { QUAD_CLIPS } from '../src/shell/anim/quad-statuses.ts';
import { slimePoseOf } from '../src/shell/anim/slime-animate.ts';
import { tentaclePoseOf } from '../src/shell/anim/tentacle-animate.ts';
import { isTailBone } from '../src/shell/rig/quad-bind.ts';
import { quadSource } from '../src/shell/rig/quad-model.ts';
import { QUAD_LEGS } from '../src/shell/rig/quad-skeleton.ts';
import { sampleQuad, SWAY_FRAMES, type QuadKey, type QuadPose } from '../src/shell/rig/quad-sampler.ts';
import { BODIES } from '../src/shell/rig/skeleton.ts';
import { loadContext } from './helpers/context.ts';
import { expectSame } from './helpers/same.ts';

const ctx = loadContext();
/** The compiler wants every status here, so a new status needs a clip. */
const STATUSES = Object.keys({
  neutral: 0, dash: 0, backdash: 0, air: 0, guard: 0, move: 0, hitstun: 0, blockstun: 0, launched: 0, knockdown: 0, getup: 0, thrown: 0,
  plane: 0, jumpstart: 0, crouch: 0,
} satisfies Record<FighterStatus, 0>) as FighterStatus[];
/** The status with no pose of its own yet, and the status whose clip it shows. */
const SHARED: Partial<Record<FighterStatus, FighterStatus>> = { jumpstart: 'neutral' };

function quad(over: Partial<FighterState> = {}): FighterState {
  const f = createGame({ seed: 1, playerFighter: 'quad' }, ctx).fighters[PLAYER];
  if (!f) throw new Error('no player');
  return { ...f, ...over };
}
const { walkSpeedX, dashSpeed, jumpSpeedY, lockWalkPermille } = movementOf(quad(), ctx);
const vel = (x: number, y = 0): FighterState['vel'] => ({ x, y, z: 0 });
const clips = [...Object.values(QUAD_CLIPS.status), QUAD_CLIPS.walk, QUAD_CLIPS.guardWalk, QUAD_CLIPS.guardWalkBack, QUAD_CLIPS.planeBack];

describe('the clips of the quadruped', () => {
  it('cover each fighter status, with a pose of its own', () => {
    expect(Object.keys(QUAD_CLIPS.status).sort()).toEqual([...STATUSES].sort());
    // `move` is the stand: it shows only for a move with no clip.
    const own = STATUSES.filter((s) => s !== 'move' && !SHARED[s]);
    const poses = own.map((status) => JSON.stringify(quadPoseOf(quad({ status, statusTicks: 8, ticksLeft: 8 }), ctx).rot));
    expect(new Set(poses).size).toBe(own.length);
  });

  it('show the clip of another status for the one status with no pose yet', () => {
    for (const status of STATUSES) expect(QUAD_CLIPS.status[status], status).toBe(QUAD_CLIPS.status[SHARED[status] ?? status]);
    expect(new Set([...Object.values(QUAD_CLIPS.status), QUAD_CLIPS.planeBack]).size).toBe(STATUSES.length);
  });

  it('have rising frame numbers', () => {
    for (const { motion: { name, keys } } of clips) keys.slice(1).forEach((k, i) => expect(k.f, name).toBeGreaterThan(keys[i]?.f ?? Infinity));
  });

  it('close each loop, also for the sway of the tail', () => {
    const states: Partial<FighterState>[] = [
      { status: 'neutral' }, { status: 'guard' }, { status: 'neutral', vel: vel(walkSpeedX) }, { status: 'dash', vel: vel(dashSpeed) },
      { status: 'guard', vel: vel(300) }, { status: 'guard', vel: vel(-300) }, { status: 'crouch' },
    ];
    for (const over of states) {
      const { motion } = quadMotionFrame(quad(over), ctx);
      const round = lastFrame(motion) / 2;
      const sways = motion.keys.some((k) => (k.pose.tail.sway ?? 0) !== 0);
      if (sways) expect(round % SWAY_FRAMES, motion.name).toBe(0);
      // The first ticks of a crouch are the way down, and not the loop.
      const from = over.status === 'crouch' ? LOW_TICKS : 3;
      const [a, b] = [from, from + round].map((statusTicks) => quadPoseOf(quad({ ...over, statusTicks }), ctx));
      expect(a, motion.name).toEqual(b);
    }
  });
});

describe('the pose for a core state', () => {
  it('selects the walk, the run and the two walks of the guard, for both facings', () => {
    const motionOf = (over: Partial<FighterState>): unknown => quadMotionFrame(quad(over), ctx).motion;
    for (const facing of [1, -1] as const) {
      expect(motionOf({ facing, vel: vel(walkSpeedX * facing) })).toBe(QUAD_CLIPS.walk.motion);
      expect(motionOf({ facing, status: 'dash', vel: vel(dashSpeed * facing) })).toBe(QUAD_CLIPS.status.dash.motion);
      expect(motionOf({ facing, status: 'guard', vel: vel(300 * facing) })).toBe(QUAD_CLIPS.guardWalk.motion);
      expect(motionOf({ facing, status: 'guard', vel: vel(-300 * facing) })).toBe(QUAD_CLIPS.guardWalkBack.motion);
    }
  });

  it('moves a paw on the floor back as fast as the body goes forward', () => {
    const gaits: readonly [Partial<FighterState>, number][] = [
      [{ status: 'neutral', vel: vel(walkSpeedX) }, walkSpeedX],
      [{ status: 'dash', vel: vel(dashSpeed) }, dashSpeed],
      [{ status: 'guard', vel: vel(300) }, (walkSpeedX * lockWalkPermille) / 1000],
    ];
    for (const [over, speed] of gaits) {
      const { motion } = quadMotionFrame(quad(over), ctx);
      const round = lastFrame(motion) / 2;
      for (const { name } of QUAD_LEGS) {
        // The keys at the start of the stance are flat on the floor and move at the full speed.
        const steps = motion.keys.slice(0, round / 2).flatMap((k, i) => {
          const [a, b] = [k.pose.legs[name], motion.keys[i + 1]?.pose.legs[name]];
          return b && 'x' in a && 'x' in b && a.y === 0 && b.y === 0 ? [(a.x - b.x) / 2] : [];
        });
        expect(steps.length, `${motion.name} ${name}`).toBeGreaterThan(0);
        for (const s of steps) expect(Math.abs(s / (speed / 10000) - 1), `${motion.name} ${name}`).toBeLessThan(0.08);
      }
    }
  });

  it('shows the apex of a jump at the apex of its own jump speed', () => {
    const at = (y: number): number => quadMotionFrame(quad({ status: 'air', grounded: false, vel: vel(0, y) }), ctx).frame;
    expect(at(jumpSpeedY)).toBe(0);
    expect(at(0)).toBe(lastFrame(QUAD_CLIPS.status.air.motion) / 2);
    const nose = (y: number): number => {
      const { pos } = quadPoseOf(quad({ status: 'air', grounded: false, vel: vel(0, y) }), ctx);
      return pos.chest.y - pos.hips.y;
    };
    // It goes up with the front high, and it comes down with the front low.
    expect(nose(jumpSpeedY)).toBeGreaterThan(0.15);
    expect(nose(-jumpSpeedY)).toBeLessThan(-0.05);
  });

  it('lies on its side after a knockdown, and stands at the end of the getup', () => {
    const lying = quadPoseOf(quad({ status: 'knockdown', ticksLeft: 5 }), ctx);
    expect(lying.pos.hips.y).toBeLessThan(0.3);
    expect(Math.abs(lying.pos.thighL.y - lying.pos.thighR.y)).toBeGreaterThan(0.15);
    const up = quadPoseOf(quad({ status: 'getup', ticksLeft: 0 }), ctx);
    const stand = quadPoseOf(quad({ statusTicks: 0 }), ctx);
    expect(up.pos.head.y).toBeCloseTo(stand.pos.head.y, 6);
  });

  it('holds in hit stop, and is the same for the same input, in a real fight', () => {
    const player = makeKeyPlayer(1);
    let held = { x: 0, z: 0, buttons: 0 } as FighterState['input']['held'];
    let state: GameState = createGame({ seed: 1, dummyFighter: 'quad' }, ctx);
    const seen = new Set<FighterStatus>();
    let holds = 0;
    // The first throw of the key script comes late, and its tick changes with the script. So the fight goes on until the throw.
    for (let i = 0; i < 1700 || (!seen.has('thrown') && i < 4000); i++) {
      const before = state.fighters[DUMMY];
      const next = keyFrameCommands(player.next(state, ctx), held, state);
      held = next.held;
      state = step(state, next.commands, ctx).state;
      const now = state.fighters[DUMMY];
      if (!before || !now) throw new Error('no dummy');
      seen.add(now.status);
      const pose = quadPoseOf(now, ctx);
      expectSame(quadPoseOf(structuredClone(now), ctx), pose);
      if (before.hitStop > 0 && now.hitStop === before.hitStop - 1 && now.status === before.status) {
        expectSame(pose, quadPoseOf(before, ctx));
        holds += 1;
      }
    }
    expect(holds).toBeGreaterThan(10);
    expect([...seen]).toEqual(expect.arrayContaining(['neutral', 'hitstun', 'launched', 'knockdown', 'getup', 'thrown']));
  });
});

/** The positions and the normals of the one mesh in the model file. A test has no browser, so it does not read the pictures. */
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

describe('the crouch and the plane change on the model', () => {
  const model = quadSource(readModel('art/plans/quad.glb'), new THREE.Texture()).create({ body: BODIES.normal, width: 1.2 });
  /** The box of the vertices in metres, with no tail. It reads each third vertex. */
  function boundsOf(over: Partial<FighterState>): THREE.Box3 {
    model.pose(quadPoseOf(quad(over), ctx), null);
    model.object.updateMatrixWorld(true);
    const box = new THREE.Box3();
    const v = new THREE.Vector3();
    let mesh: THREE.SkinnedMesh | null = null;
    model.object.traverse((o) => { if (o instanceof THREE.SkinnedMesh) mesh ??= o; });
    if (!mesh) throw new Error('the model has no mesh');
    const skinned: THREE.SkinnedMesh = mesh;
    const bones = skinned.geometry.getAttribute('skinIndex');
    for (let i = 0; i < bones.count; i += 3) if (!isTailBone(bones.getX(i))) box.expandByPoint(skinned.getVertexPosition(i, v).applyMatrix4(skinned.matrixWorld));
    return box;
  }
  const { startupTicks, travelTicks, recoveryTicks } = ctx.content.rules.planes.change;
  const full = startupTicks + travelTicks + recoveryTicks;
  const change = (planeTo: number, statusTicks: number): Partial<FighterState> =>
    ({ status: 'plane', planeTo, statusTicks, ticksLeft: full - statusTicks, pos: { x: 50000, y: 0, z: 15000 } });

  it('has the chest at the floor and the hind legs bent, and stays in its crouch box', () => {
    const height = (ctx.content.fighters.find((x) => x.id === 'quad')?.boxes.crouch?.h ?? 0) / 10000;
    for (const statusTicks of [LOW_TICKS, 14, 24, 34, 44]) {
      const { min, max } = boundsOf({ status: 'crouch', statusTicks });
      expect(max.y, String(statusTicks)).toBeLessThan(height * 1.1);
      expect(min.y, String(statusTicks)).toBeGreaterThan(-0.02);
      const { pos } = quadPoseOf(quad({ status: 'crouch', statusTicks }), ctx);
      expect(pos.chest.y).toBeLessThan(0.3);
      // The hips stay high over hind legs that are ready to spring.
      expect(pos.hips.y).toBeGreaterThan(pos.chest.y + 0.1);
    }
  });

  it('makes one bound with no paw under the floor, and is long in the depth in the travel', () => {
    const depthOf = (box: THREE.Box3): number => box.max.z - box.min.z;
    const stand = depthOf(boundsOf({}));
    for (const planeTo of [0, 2]) {
      const boxes = Array.from({ length: full }, (_, i) => boundsOf(change(planeTo, i + 1)));
      boxes.forEach((box, i) => expect(box.min.y, `${planeTo} ${i + 1}`).toBeGreaterThan(-0.02));
      const off = boxes.map((box) => box.min.y > 0.05);
      // All paws are off the floor one time, and only in the travel.
      expect(off.filter((up, i) => up && !off[i - 1])).toHaveLength(1);
      expect(off.indexOf(true)).toBeGreaterThanOrEqual(startupTicks);
      expect(off.lastIndexOf(true)).toBeLessThan(startupTicks + travelTicks);
      const middle = boxes[startupTicks + travelTicks / 2 - 1];
      expect(middle && depthOf(middle)).toBeGreaterThan(1.3 * stand);
    }
  });
});

describe('the hold of a grab', () => {
  const holders = (ctx.content.styles.find((s) => s.id === 'feral')?.moves ?? [])
    .map((id) => ctx.moveById.get(id)).filter((m) => m !== undefined).filter((m) => m.grab);
  /** The same data with 9 decimals: a turn of 0 between two key poses changes the last digit of a rotation. */
  const rounded = (data: unknown): unknown => {
    if (typeof data === 'number') return Math.round(data * 1e9) / 1e9 + 0;
    if (Array.isArray(data)) return data.map(rounded);
    if (typeof data !== 'object' || data === null) return data;
    return Object.fromEntries(Object.entries(data).map(([key, v]) => [key, rounded(v)]));
  };
  /** True when `rounded(data)` equals `want`. It makes no copy of the data. */
  const isRounded = (data: unknown, want: unknown): boolean => {
    if (typeof data === 'number') return Math.round(data * 1e9) / 1e9 + 0 === want;
    if (typeof data !== 'object' || data === null || typeof want !== 'object' || want === null) return data === want;
    const keys = Object.keys(data);
    return Array.isArray(data) === Array.isArray(want) && keys.length === Object.keys(want).length
      && keys.every((key) => key in want && isRounded((data as Record<string, unknown>)[key], (want as Record<string, unknown>)[key]));
  };
  /** The pose of a fighter, for each body plan. The tail lags behind the key pose, so it does not count. */
  const exactOf = (f: FighterState): unknown => {
    const plan = ctx.fighterById.get(f.fighterId)?.bodyPlan;
    if (plan === 'quad') return quadPoseOf(f, ctx).rot;
    if (plan === 'slime') return slimePoseOf(f, ctx);
    return plan === 'tentacle' ? tentaclePoseOf(f, ctx) : { ...poseOf(f, ctx).rot, tail1: null, tail2: null };
  };
  const rotOf = (f: FighterState): unknown => rounded(exactOf(f));

  /** Starts the last active frame of a move as if the strike touched on it, and gives the state of each tick to the end of the move. */
  function playHold(m: Move, dummyFighter: string): { states: GameState[]; events: GameEvent[] } {
    let state = createGame({ seed: 1, playerFighter: 'quad', dummyFighter }, ctx);
    const [player, dummy] = state.fighters;
    if (!player || !dummy) throw new Error('no fighters');
    dummy.pos.x = player.pos.x + 9000;
    player.status = 'move';
    player.move = { moveId: m.id, frame: m.startup, result: 'whiff', hitLog: [], landedAtFrame: 0, armorLeft: 0, buttons: [], openGroups: [] };
    const states: GameState[] = [];
    const events: GameEvent[] = [];
    for (let i = 0; i < 200 && state.fighters[PLAYER]?.status === 'move'; i++) {
      const next = step(state, [], ctx);
      state = next.state;
      states.push(state);
      events.push(...next.events);
    }
    return { states, events };
  }
  const player = (s: GameState): FighterState => s.fighters[PLAYER] as FighterState;
  const target = (s: GameState): FighterState => s.fighters[DUMMY] as FighterState;

  it.each(holders.map((m) => [m.id, m] as const))('%s: each hit of the hold is on its strike pose, and the hold flows into the recovery', (_, m) => {
    const { states, events } = playHold(m, 'dummy');
    const clip = QUAD_MOVE_CLIPS[m.id];
    if (!clip?.hold || !m.grab?.holdHits) throw new Error(`no hold for ${m.id}`);
    const keyRot = (key: { root: QuadKey['root']; pose: QuadPose }): unknown =>
      rounded(sampleQuad({ name: 'key', keys: [{ f: 0, root: key.root, pose: key.pose }] }, 0, BODIES.normal).rot);
    const bites = events.filter((e) => e.name === 'hit' && e.detail.hold === true);
    expect(bites).toHaveLength(m.grab.holdHits.count);
    bites.forEach((e, i) => {
      // An event has the tick before the step, and the state after the step has the next one.
      const at = states.find((s) => s.tick === e.time + 1);
      const strike = clip.hold?.hits[i % clip.hold.hits.length]?.strike;
      if (!at || !strike) throw new Error('no strike pose');
      expect(rotOf(player(at)), `${m.id} hit ${i}`).toEqual(keyRot(strike));
    });
    // The last pose of the hold is the last active pose, so the recovery starts from it.
    const end = clip.hold.end.at(-1);
    const active = clip.active.at(-1);
    expect(end && keyRot(end)).toEqual(active && keyRot(active));
  });

  it('a run that a guard stops shows a stop: the body sits back in its recovery, and it does not after a hit', () => {
    const stops = holders.filter((m) => m.endsOnGuard);
    expect(stops.map((m) => m.id)).toEqual(['bramble-frenzy']);
    for (const m of stops) {
      const { states } = playHold(m, 'dummy');
      const hit = states.map(player).find((f) => f.move?.frame === m.startup + m.active + 12);
      if (!hit?.move) throw new Error('no recovery');
      const hips = (f: FighterState): number => quadPoseOf(f, ctx).pos.hips.x;
      const guarded: FighterState = { ...hit, move: { ...hit.move, result: 'guard' } };
      expect(hips(guarded), m.id).toBeLessThan(hips(hit) - 0.03);
    }
  });

  it('a pin puts the target flat on the floor under the body, on each body plan', () => {
    for (const m of holders.filter((x) => x.grab?.pin)) {
      for (const { id, bodyPlan } of ctx.content.fighters) {
        const { states } = playHold(m, id);
        // The fall takes 4 ticks. The dome of the slime and the chains of the tentacle creature trail behind it for some more ticks.
        const settled = bodyPlan === 'slime' || bodyPlan === 'tentacle' ? 12 : 4;
        const held = states.filter((s) => target(s).status === 'thrown' && target(s).statusTicks >= settled);
        const after = states.filter((s) => target(s).status === 'knockdown');
        expect(held.length, `${m.id} on ${id}`).toBeGreaterThan(10);
        expect(after.length, `${m.id} on ${id}`).toBeGreaterThan(5);
        // The end of a knockdown is the lying body. It shows from the fall to the floor until the body gets up.
        const lying = rotOf({ ...target(held[0] as GameState), status: 'knockdown', heldBy: -1, heldMove: -1, ticksLeft: 0 });
        for (const s of [...held, ...after]) {
          expect(target(s).pos.x, `${m.id} on ${id}`).toBe(player(s).pos.x);
          const exact = exactOf(target(s));
          if (!isRounded(exact, lying)) expectSame(rounded(exact), lying, `${m.id} on ${id}, tick ${s.tick}`);
        }
      }
    }
  });

  it('a throw keeps the hanging pose of the target', () => {
    const m = holders.find((x) => x.id === 'jaw-fling');
    if (!m) throw new Error('no throw');
    const held = playHold(m, 'quad').states.map(target).find((f) => f.status === 'thrown' && f.statusTicks === 7);
    if (!held) throw new Error('no hold');
    expect(quadMotionFrame(held, ctx).motion).toBe(QUAD_CLIPS.status.thrown.motion);
  });
});
