// The clips of the quadruped (task 0403): a pose for each status, the gaits, and the pose for a core state.
import { describe, expect, it } from 'vitest';
import type { Move } from '../src/content/schema.ts';
import { movementOf } from '../src/core/context.ts';
import { createGame, DUMMY, PLAYER, step, type FighterState, type FighterStatus, type GameEvent, type GameState } from '../src/core/index.ts';
import { keyFrameCommands, makeKeyPlayer } from '../src/drivers/index.ts';
import { poseOf } from '../src/shell/anim/animate.ts';
import { lastFrame } from '../src/shell/anim/clip.ts';
import { quadMotionFrame, quadPoseOf } from '../src/shell/anim/quad-animate.ts';
import { QUAD_MOVE_CLIPS } from '../src/shell/anim/quad-moves.ts';
import { QUAD_CLIPS } from '../src/shell/anim/quad-statuses.ts';
import { slimePoseOf } from '../src/shell/anim/slime-animate.ts';
import { tentaclePoseOf } from '../src/shell/anim/tentacle-animate.ts';
import { QUAD_LEGS } from '../src/shell/rig/quad-skeleton.ts';
import { sampleQuad, SWAY_FRAMES, type QuadKey, type QuadPose } from '../src/shell/rig/quad-sampler.ts';
import { BODIES } from '../src/shell/rig/skeleton.ts';
import { loadContext } from '../tools/content.ts';

const ctx = loadContext();
/** The compiler wants every status here, so a new status needs a clip. */
const STATUSES = Object.keys({
  neutral: 0, dash: 0, backdash: 0, air: 0, guard: 0, move: 0, hitstun: 0, blockstun: 0, launched: 0, knockdown: 0, getup: 0, thrown: 0,
  plane: 0, jumpstart: 0, crouch: 0,
} satisfies Record<FighterStatus, 0>) as FighterStatus[];
/** The statuses with no pose of their own yet, and the status whose clip they show. */
const SHARED: Partial<Record<FighterStatus, FighterStatus>> = { plane: 'dash', jumpstart: 'neutral', crouch: 'neutral' };

function quad(over: Partial<FighterState> = {}): FighterState {
  const f = createGame({ seed: 1, playerFighter: 'quad' }, ctx).fighters[PLAYER];
  if (!f) throw new Error('no player');
  return { ...f, ...over };
}
const { walkSpeedX, dashSpeed, jumpSpeedY, lockWalkPermille } = movementOf(quad(), ctx);
const vel = (x: number, y = 0): FighterState['vel'] => ({ x, y, z: 0 });
const clips = [...Object.values(QUAD_CLIPS.status), QUAD_CLIPS.walk, QUAD_CLIPS.guardWalk, QUAD_CLIPS.guardWalkBack];

describe('the clips of the quadruped', () => {
  it('cover each fighter status, with a pose of its own', () => {
    expect(Object.keys(QUAD_CLIPS.status).sort()).toEqual([...STATUSES].sort());
    // `move` is the stand: it shows only for a move with no clip.
    const own = STATUSES.filter((s) => s !== 'move' && !SHARED[s]);
    const poses = own.map((status) => JSON.stringify(quadPoseOf(quad({ status, statusTicks: 8, ticksLeft: 8 }), ctx).rot));
    expect(new Set(poses).size).toBe(own.length);
  });

  it('show the clip of another status for the three statuses with no pose yet', () => {
    for (const status of STATUSES) expect(QUAD_CLIPS.status[status], status).toBe(QUAD_CLIPS.status[SHARED[status] ?? status]);
  });

  it('have rising frame numbers', () => {
    for (const { motion: { name, keys } } of clips) keys.slice(1).forEach((k, i) => expect(k.f, name).toBeGreaterThan(keys[i]?.f ?? Infinity));
  });

  it('close each loop, also for the sway of the tail', () => {
    const states: Partial<FighterState>[] = [
      { status: 'neutral' }, { status: 'guard' }, { status: 'neutral', vel: vel(walkSpeedX) }, { status: 'dash', vel: vel(dashSpeed) },
      { status: 'guard', vel: vel(300) }, { status: 'guard', vel: vel(-300) },
    ];
    for (const over of states) {
      const { motion } = quadMotionFrame(quad(over), ctx);
      const round = lastFrame(motion) / 2;
      const sways = motion.keys.some((k) => (k.pose.tail.sway ?? 0) !== 0);
      if (sways) expect(round % SWAY_FRAMES, motion.name).toBe(0);
      const [a, b] = [3, 3 + round].map((statusTicks) => quadPoseOf(quad({ ...over, statusTicks }), ctx));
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
      expect(quadPoseOf(structuredClone(now), ctx)).toEqual(pose);
      if (before.hitStop > 0 && now.hitStop === before.hitStop - 1 && now.status === before.status) {
        expect(pose).toEqual(quadPoseOf(before, ctx));
        holds += 1;
      }
    }
    expect(holds).toBeGreaterThan(10);
    expect([...seen]).toEqual(expect.arrayContaining(['neutral', 'hitstun', 'launched', 'knockdown', 'getup', 'thrown']));
  });
});

describe('the hold of a grab', () => {
  const holders = (ctx.content.styles.find((s) => s.id === 'feral')?.moves ?? [])
    .map((id) => ctx.moveById.get(id)).filter((m) => m !== undefined).filter((m) => m.grab);
  /** The same data with 9 decimals: a turn of 0 between two key poses changes the last digit of a rotation. */
  const rounded = (data: unknown): unknown =>
    JSON.parse(JSON.stringify(data, (_, v: unknown) => (typeof v === 'number' ? Math.round(v * 1e9) / 1e9 + 0 : v)));
  /** The pose of a fighter, for each body plan. The tail lags behind the key pose, so it does not count. */
  const rotOf = (f: FighterState): unknown => {
    const plan = ctx.fighterById.get(f.fighterId)?.bodyPlan;
    if (plan === 'quad') return rounded(quadPoseOf(f, ctx).rot);
    if (plan === 'slime') return rounded(slimePoseOf(f, ctx));
    return rounded(plan === 'tentacle' ? tentaclePoseOf(f, ctx) : { ...poseOf(f, ctx).rot, tail1: null, tail2: null });
  };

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
          expect(rotOf(target(s)), `${m.id} on ${id}, tick ${s.tick}`).toEqual(lying);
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
