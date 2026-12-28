// The clips of the tentacle creature (task 0405): a pose for each status, the walk, and the pose for a core state.
import { describe, expect, it } from 'vitest';
import { movementOf } from '../src/core/context.ts';
import { createGame, DUMMY, PLAYER, step, type FighterState, type FighterStatus, type GameState } from '../src/core/index.ts';
import { keyFrameCommands, makeKeyPlayer } from '../src/drivers/index.ts';
import { lastFrame } from '../src/shell/anim/clip.ts';
import { tentacleMotionFrame, tentaclePoseOf } from '../src/shell/anim/tentacle-animate.ts';
import { TENTACLE_CLIPS } from '../src/shell/anim/tentacle-statuses.ts';
import { rotate } from '../src/shell/rig/math.ts';
import { TENTACLE_SWAY_FRAMES } from '../src/shell/rig/tentacle-sampler.ts';
import { LEG_NAMES, type ChainName } from '../src/shell/rig/tentacle-skeleton.ts';
import { loadContext } from '../tools/content.ts';

const ctx = loadContext();
/** The compiler wants every status here, so a new status needs a clip. */
const STATUSES = Object.keys({
  neutral: 0, dash: 0, backdash: 0, air: 0, guard: 0, move: 0, hitstun: 0, blockstun: 0, launched: 0, knockdown: 0, getup: 0, thrown: 0,
} satisfies Record<FighterStatus, 0>) as FighterStatus[];

function tentacle(over: Partial<FighterState> = {}): FighterState {
  const f = createGame({ seed: 1, playerFighter: 'tentacle' }, ctx).fighters[PLAYER];
  if (!f) throw new Error('no player');
  return { ...f, ...over };
}
const { walkSpeedX, jumpSpeedY, lockWalkPermille, dashTicks, backdashTicks } = movementOf(tentacle(), ctx);
const guardSpeed = (walkSpeedX * lockWalkPermille) / 1000;
const vel = (x: number, y = 0): FighterState['vel'] => ({ x, y, z: 0 });
type Shown = ReturnType<typeof tentaclePoseOf>;
const pose = (over: Partial<FighterState>): Shown => tentaclePoseOf(tentacle(over), ctx);
/** How far the top of the core goes to the front, for a core with the length 1. */
const leanOf = ({ rot }: Shown): number => rotate({ x: 0, y: 1, z: 0 }, rot).x;
const uprightOf = ({ rot }: Shown): number => rotate({ x: 0, y: 1, z: 0 }, rot).y;
const tipOf = (s: Shown, name: ChainName): { x: number; y: number; z: number } => s.chains[name].points.at(-1) ?? { x: NaN, y: NaN, z: NaN };

describe('the clips of the tentacle creature', () => {
  it('cover each fighter status, with a pose of its own', () => {
    expect(Object.keys(TENTACLE_CLIPS.status).sort()).toEqual([...STATUSES].sort());
    // A later task adds the clips of the moves. Until then, a move shows the stand.
    const poses = STATUSES.filter((s) => s !== 'move').map((status) => JSON.stringify(pose({ status, statusTicks: 8, ticksLeft: 8 })));
    expect(new Set(poses).size).toBe(STATUSES.length - 1);
  });

  it('have rising frame numbers', () => {
    const { status, walk, guardWalk, guardWalkBack } = TENTACLE_CLIPS;
    for (const { motion: { name, keys } } of [...Object.values(status), walk, guardWalk, guardWalkBack]) {
      keys.slice(1).forEach((k, i) => expect(k.f, name).toBeGreaterThan(keys[i]?.f ?? Infinity));
    }
  });

  it('close each loop, also for the sway of the arms', () => {
    const states: Partial<FighterState>[] = [
      { status: 'neutral' }, { status: 'guard' }, { vel: vel(walkSpeedX) }, { status: 'guard', vel: vel(guardSpeed) }, { status: 'guard', vel: vel(-guardSpeed) },
    ];
    for (const over of states) {
      const { motion } = tentacleMotionFrame(tentacle(over), ctx);
      const round = lastFrame(motion) / 2;
      const sways = motion.keys.some(({ pose: p }) => [p.armL, p.armR].some((arm) => 'sway' in arm && arm.sway !== 0));
      if (sways) expect(round % TENTACLE_SWAY_FRAMES, motion.name).toBe(0);
      expect(pose({ ...over, statusTicks: 3 }), motion.name).toEqual(pose({ ...over, statusTicks: 3 + round }));
    }
  });
});

describe('the pose of the tentacle creature for a core state', () => {
  it('selects the walk and the two walks of the guard, for both facings', () => {
    const motionOf = (over: Partial<FighterState>): unknown => tentacleMotionFrame(tentacle(over), ctx).motion;
    for (const facing of [1, -1] as const) {
      expect(motionOf({ facing, vel: vel(walkSpeedX * facing) })).toBe(TENTACLE_CLIPS.walk.motion);
      expect(motionOf({ facing, status: 'guard', vel: vel(guardSpeed * facing) })).toBe(TENTACLE_CLIPS.guardWalk.motion);
      expect(motionOf({ facing, status: 'guard', vel: vel(-guardSpeed * facing) })).toBe(TENTACLE_CLIPS.guardWalkBack.motion);
    }
  });

  it('moves a tip that holds the floor back as fast as the body goes forward', () => {
    for (const [clip, speed] of [[TENTACLE_CLIPS.walk, walkSpeedX], [TENTACLE_CLIPS.guardWalk, guardSpeed]] as const) {
      const { keys, name } = clip.motion;
      for (const leg of LEG_NAMES) {
        let held = 0;
        keys.slice(1).forEach((k, i) => {
          const [before, now] = [keys[i]?.pose[leg], k.pose[leg]];
          if (!before || !('plant' in before) || !('plant' in now) || before.plant[1] > 0 || now.plant[1] > 0) return;
          held += 1;
          expect(((before.plant[0] - now.plant[0]) / (k.f - (keys[i]?.f ?? 0))) * 10000 / speed, `${name} ${leg}`).toBeCloseTo(1, 1);
        });
        expect(held, `${name} ${leg}`).toBeGreaterThan(5);
      }
    }
  });

  it('walks on at least two tips at all times, and lifts each tip one time in a round', () => {
    const round = lastFrame(TENTACLE_CLIPS.walk.motion) / 2;
    const lifted = new Set<ChainName>();
    for (let statusTicks = 0; statusTicks < round; statusTicks++) {
      const s = pose({ vel: vel(walkSpeedX), statusTicks });
      const up = LEG_NAMES.filter((leg) => tipOf(s, leg).y > 0.08);
      up.forEach((leg) => lifted.add(leg));
      expect(up.length, `tick ${statusTicks}`).toBeLessThanOrEqual(2);
    }
    expect(lifted.size).toBe(4);
  });

  it('jumps with its legs together under it, and opens them at the apex of its own jump speed', () => {
    const at = (y: number): Partial<FighterState> => ({ status: 'air', grounded: false, vel: vel(0, y), pos: { x: 50000, y: 12000, z: 15000 } });
    expect(tentacleMotionFrame(tentacle(at(0)), ctx).frame).toBe(lastFrame(TENTACLE_CLIPS.status.air.motion) / 2);
    const [up, apex, down] = [jumpSpeedY, 0, -jumpSpeedY].map((y) => pose(at(y)));
    if (!up || !apex || !down) throw new Error('no pose');
    const spread = (s: Shown): number => tipOf(s, 'legFR').x - tipOf(s, 'legBR').x;
    expect(spread(apex)).toBeGreaterThan(spread(up) + 0.3);
    expect(tipOf(up, 'legFL').y).toBeLessThan(tipOf(apex, 'legFL').y);
    expect(tipOf(down, 'armL').y).toBeGreaterThan(down.core.y + 0.5);
  });

  it('goes forward with its legs behind it in a dash, and leans back in a back dash', () => {
    const dash = pose({ status: 'dash', ticksLeft: Math.round(dashTicks * 0.5) });
    expect(leanOf(dash)).toBeGreaterThan(0.5);
    for (const leg of LEG_NAMES) expect(tipOf(dash, leg).x, leg).toBeLessThan(-0.5);
    expect(leanOf(pose({ status: 'backdash', ticksLeft: Math.round(backdashTicks * 0.7) }))).toBeLessThan(-0.2);
  });

  it('leans back from a hit, is low in the guard, and lies on its back after a knockdown', () => {
    const stand = pose({ status: 'move' });
    expect(leanOf(pose({ status: 'hitstun', ticksLeft: 13 }))).toBeLessThan(-0.4);
    expect(pose({ status: 'guard' }).core.y).toBeLessThan(stand.core.y - 0.15);
    const lying = pose({ status: 'knockdown', ticksLeft: 5 });
    expect(uprightOf(lying)).toBeLessThan(0.1);
    expect(lying.core.y).toBeLessThan(0.4);
    for (const leg of LEG_NAMES) expect(tipOf(lying, leg).y, leg).toBeLessThan(0.3);
  });

  it('stands at the end of the getup and of the hit stun', () => {
    const stand = pose({ status: 'move' });
    for (const status of ['getup', 'hitstun'] as const) {
      const end = pose({ status, ticksLeft: 0 });
      expect(end.core.y, status).toBeCloseTo(stand.core.y, 6);
      for (const leg of LEG_NAMES) expect(tipOf(end, leg).x, `${status} ${leg}`).toBeCloseTo(tipOf(stand, leg).x, 3);
    }
  });

  it('holds in hit stop, and is the same for the same input, in a real fight', () => {
    const player = makeKeyPlayer(1);
    let held = { x: 0, z: 0, buttons: 0 } as FighterState['input']['held'];
    let state: GameState = createGame({ seed: 1, dummyFighter: 'tentacle' }, ctx);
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
      const shown = tentaclePoseOf(now, ctx);
      expect(tentaclePoseOf(structuredClone(now), ctx)).toEqual(shown);
      if (before.hitStop > 0 && now.hitStop === before.hitStop - 1 && now.status === before.status) {
        expect(shown).toEqual(tentaclePoseOf(before, ctx));
        holds += 1;
      }
    }
    expect(holds).toBeGreaterThan(10);
    expect([...seen]).toEqual(expect.arrayContaining(['neutral', 'hitstun', 'launched', 'knockdown', 'getup']));
  });
});
