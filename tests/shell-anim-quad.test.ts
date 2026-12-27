// The clips of the quadruped (task 0403): a pose for each status, the gaits, and the pose for a core state.
import { describe, expect, it } from 'vitest';
import { movementOf } from '../src/core/context.ts';
import { createGame, DUMMY, PLAYER, step, type FighterState, type FighterStatus, type GameState } from '../src/core/index.ts';
import { keyFrameCommands, makeKeyPlayer } from '../src/drivers/index.ts';
import { lastFrame } from '../src/shell/anim/clip.ts';
import { quadMotionFrame, quadPoseOf } from '../src/shell/anim/quad-animate.ts';
import { QUAD_CLIPS } from '../src/shell/anim/quad-statuses.ts';
import { QUAD_LEGS } from '../src/shell/rig/quad-skeleton.ts';
import { SWAY_FRAMES } from '../src/shell/rig/quad-sampler.ts';
import { loadContext } from '../tools/content.ts';

const ctx = loadContext();
/** The compiler wants every status here, so a new status needs a clip. */
const STATUSES = Object.keys({
  neutral: 0, dash: 0, backdash: 0, air: 0, guard: 0, move: 0, hitstun: 0, blockstun: 0, launched: 0, knockdown: 0, getup: 0, thrown: 0,
} satisfies Record<FighterStatus, 0>) as FighterStatus[];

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
    // A later task adds the clips of the moves. Until then, a move shows the stand.
    const poses = STATUSES.filter((s) => s !== 'move').map((status) => JSON.stringify(quadPoseOf(quad({ status, statusTicks: 8, ticksLeft: 8 }), ctx).rot));
    expect(new Set(poses).size).toBe(STATUSES.length - 1);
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
    for (let i = 0; i < 600; i++) {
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
