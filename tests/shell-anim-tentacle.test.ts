// The clips of the tentacle creature (task 0405): a pose for each status, the walk, and the pose for a core state.
import { describe, expect, it } from 'vitest';
import type { Move } from '../src/content/schema.ts';
import { movementOf } from '../src/core/context.ts';
import { createGame, DUMMY, PLAYER, reachHalf, step, type FighterState, type FighterStatus, type GameEvent, type GameState } from '../src/core/index.ts';
import { keyFrameCommands, makeKeyPlayer } from '../src/drivers/keys.ts';
import { LOW_TICKS } from '../src/shell/anim/animate.ts';
import { lastFrame } from '../src/shell/anim/clip.ts';
import { tentacleMotionFrame, tentaclePoseOf } from '../src/shell/anim/tentacle-animate.ts';
import { TENTACLE_CLIPS } from '../src/shell/anim/tentacle-statuses.ts';
import { heldTarget } from '../src/shell/anim/held-target.ts';
import { TENTACLE_MOVE_CLIPS } from '../src/shell/anim/tentacle-moves.ts';
import { length, normalize, rotate, sub, type Vec } from '../src/shell/rig/math.ts';
import { TENTACLE_SWAY_FRAMES } from '../src/shell/rig/tentacle-sampler.ts';
import { CHAIN_NAMES, LEG_NAMES, TENTACLE_SEGMENTS, tentacleRadius, type ChainName } from '../src/shell/rig/tentacle-skeleton.ts';import { loadContext } from './helpers/context.ts';
import { expectOk, expectSame } from './helpers/same.ts';

const ctx = loadContext();
/** The compiler wants every status here, so a new status needs a clip. */
const STATUSES = Object.keys({
  neutral: 0, dash: 0, backdash: 0, air: 0, guard: 0, move: 0, hitstun: 0, blockstun: 0, launched: 0, knockdown: 0, getup: 0, thrown: 0,
  plane: 0, jumpstart: 0, crouch: 0,
} satisfies Record<FighterStatus, 0>) as FighterStatus[];
/** The status with no pose of its own yet, and the status whose clip it shows. */
const SHARED: Partial<Record<FighterStatus, FighterStatus>> = { jumpstart: 'neutral' };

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
    // The status `move` with no move shows the stand. The moves have their own clips.
    const own = STATUSES.filter((s) => s !== 'move' && !SHARED[s]);
    const poses = own.map((status) => JSON.stringify(pose({ status, statusTicks: 8, ticksLeft: 8 })));
    expect(new Set(poses).size).toBe(own.length);
  });

  it('show the clip of another status for the one status with no pose yet', () => {
    for (const status of STATUSES) expect(TENTACLE_CLIPS.status[status], status).toBe(TENTACLE_CLIPS.status[SHARED[status] ?? status]);
    expect(new Set([...Object.values(TENTACLE_CLIPS.status), TENTACLE_CLIPS.planeBack]).size).toBe(STATUSES.length);
  });

  it('have rising frame numbers', () => {
    const { status, walk, guardWalk, guardWalkBack, planeBack } = TENTACLE_CLIPS;
    for (const { motion: { name, keys } } of [...Object.values(status), walk, guardWalk, guardWalkBack, planeBack]) {
      keys.slice(1).forEach((k, i) => expect(k.f, name).toBeGreaterThan(keys[i]?.f ?? Infinity));
    }
  });

  it('close each loop, also for the sway of the arms', () => {
    const states: Partial<FighterState>[] = [
      { status: 'neutral' }, { status: 'guard' }, { vel: vel(walkSpeedX) }, { status: 'guard', vel: vel(guardSpeed) }, { status: 'guard', vel: vel(-guardSpeed) }, { status: 'crouch' },
    ];
    for (const over of states) {
      const { motion } = tentacleMotionFrame(tentacle(over), ctx);
      const round = lastFrame(motion) / 2;
      const sways = motion.keys.some(({ pose: p }) => [p.armL, p.armR].some((arm) => 'sway' in arm && arm.sway !== 0));
      if (sways) expect(round % TENTACLE_SWAY_FRAMES, motion.name).toBe(0);
      // The first ticks of a crouch are the way down, and not the loop.
      const from = over.status === 'crouch' ? LOW_TICKS : 3;
      expect(pose({ ...over, statusTicks: from }), motion.name).toEqual(pose({ ...over, statusTicks: from + round }));
    }
  });
});

describe('the crouch and the plane change of the tentacle creature', () => {
  const { startupTicks, travelTicks, recoveryTicks } = ctx.content.rules.planes.change;
  const full = startupTicks + travelTicks + recoveryTicks;

  it('sinks its core between its limbs, spreads them on the floor, and stays in its crouch box', () => {
    const height = (ctx.content.fighters.find((x) => x.id === 'tentacle')?.boxes.crouch?.h ?? 0) / 10000;
    const stand = pose({ statusTicks: 0 });
    const spread = (s: Shown): number => tipOf(s, 'legFR').x - tipOf(s, 'legBR').x;
    for (let statusTicks = LOW_TICKS; statusTicks < 60; statusTicks++) {
      const low = pose({ status: 'crouch', statusTicks });
      expect(low.core.y).toBeLessThan(0.55 * stand.core.y);
      expect(spread(low)).toBeGreaterThan(1.3 * spread(stand));
      for (const leg of LEG_NAMES) expect(tipOf(low, leg).y, leg).toBeLessThan(0.08);
      // The core is a ball with a radius of 0.3 m, and a limb can bend over it.
      const top = Math.max(low.core.y + 0.3 * low.coreScale[1], ...CHAIN_NAMES.flatMap((name) => low.chains[name].points.map((p) => p.y)));
      expect(top, String(statusTicks)).toBeLessThan(height * 1.1);
    }
  });

  it('rolls one full turn to the side of the new plane, on limbs that stay over the floor', () => {
    for (const [planeTo, side] of [[2, 1], [0, -1]] as const) {
      let turned = 0;
      let last = 0;
      for (let statusTicks = 1; statusTicks <= full; statusTicks++) {
        const s = pose({ status: 'plane', planeTo, statusTicks, ticksLeft: full - statusTicks, pos: { x: 50000, y: 0, z: 15000 } });
        const top = rotate({ x: 0, y: 1, z: 0 }, s.rot);
        const angle = Math.atan2(top.z * side, top.y);
        // The turn from the last tick, between -180 and 180 degrees.
        turned += Math.atan2(Math.sin(angle - last), Math.cos(angle - last));
        last = angle;
        for (const name of CHAIN_NAMES) for (const p of s.chains[name].points) expect(p.y, `${planeTo} ${statusTicks} ${name}`).toBeGreaterThan(-0.02);
      }
      expect(turned / (2 * Math.PI), String(planeTo)).toBeCloseTo(1, 2);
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
    for (let i = 0; i < 1200; i++) {
      const before = state.fighters[DUMMY];
      const next = keyFrameCommands(player.next(state, ctx), held, state);
      held = next.held;
      state = step(state, next.commands, ctx).state;
      const now = state.fighters[DUMMY];
      if (!before || !now) throw new Error('no dummy');
      seen.add(now.status);
      const shown = tentaclePoseOf(now, ctx);
      expectSame(tentaclePoseOf(structuredClone(now), ctx), shown);
      if (before.hitStop > 0 && now.hitStop === before.hitStop - 1 && now.status === before.status) {
        expectSame(shown, tentaclePoseOf(before, ctx));
        holds += 1;
      }
    }
    expect(holds).toBeGreaterThan(10);
    expect([...seen]).toEqual(expect.arrayContaining(['neutral', 'hitstun', 'launched', 'knockdown', 'getup']));
  });
});

const tendril: readonly Move[] = (ctx.content.styles.find((s) => s.id === 'tendril')?.moves ?? [])
  .map((id) => ctx.moveById.get(id)).filter((m) => m !== undefined);
const NEAR = 0.1;
const M = 1 / 10000;

const inAir = (m: Move, frame: number): boolean => m.stance === 'air' || m.selfMotion.some((s) => s.vy > 0 && frame >= s.fromFrame);
const shownInMove = new Map<string, Shown>();
/** The pose on a frame of a move. The fighter is at `height` when the move needs the air. The tests read each pose, and none changes it. */
function inMove(m: Move, frame: number, height = 0.9): Shown {
  const air = inAir(m, frame);
  const y = air ? height / M : 0;
  const key = `${m.id} ${frame} ${y}`;
  const known = shownInMove.get(key);
  if (known) return known;
  const shown = pose({
    status: 'move', grounded: !air, pos: { x: 0, y, z: 0 },
    move: { moveId: m.id, frame, result: 'whiff', hitLog: [], landedAtFrame: 0, armorLeft: 0, buttons: [], openGroups: [] },
  });
  shownInMove.set(key, shown);
  return shown;
}
/** The largest angle between two segments of a chain that follow each other, in degrees. */
function sharpest(points: readonly Vec[]): number {
  const ways = points.slice(1).map((p, i) => normalize(sub(p, points[i] ?? p)));
  return Math.max(...ways.slice(1).map((v, i) => {
    const u = ways[i] ?? v;
    return (Math.acos(Math.min(1, v.x * u.x + v.y * u.y + v.z * u.z)) * 180) / Math.PI;
  }));
}

describe('the moves of the tentacle creature', () => {
  it('put a limb in the hit box on each active frame, and show no reach that the box does not have', () => {
    const misses: string[] = [];
    for (const m of tendril) {
      const beam = m.beam ? [{ fromFrame: m.startup + 1, toFrame: m.startup + m.active, box: m.beam.box }] : [];
      for (const { fromFrame, toFrame, box } of [...m.hits, ...beam]) {
        const [x0, x1, y0, y1, half] = [box.x, box.x + box.w, box.y, box.y + box.h, reachHalf(box.reach, ctx)].map((v) => v * M) as [number, number, number, number, number];
        for (let frame = fromFrame; frame <= toFrame; frame++) {
          const s = inMove(m, frame);
          // In z, the band of the reach counts. A limb of a thin move can be 0.40 m to the side.
          const inside = CHAIN_NAMES.flatMap((name) => [...s.chains[name].points])
            .filter((p) => p.y > y0 - NEAR && p.y < y1 + NEAR && Math.abs(p.z) < half + 1.5 * NEAR).map((p) => p.x);
          const [far, back] = [Math.max(...inside), Math.min(...inside)];
          // The end of the limb is in the last quarter of the box, or near to it.
          if (far < x0 + (x1 - x0) * 0.75 - NEAR || far > x1 + NEAR) misses.push(`${m.id} frame ${frame}: ${far.toFixed(2)} for ${x0} to ${x1}`);
          // A box on both sides of the body needs a limb on both sides.
          if (x0 < 0 && Math.abs(back - x0) > 2.5 * NEAR) misses.push(`${m.id} frame ${frame}: the back is at ${back.toFixed(2)} and not ${x0}`);
        }
      }
    }
    expect(misses).toEqual([]);
  });

  it('keep each chain above the floor, with segments of one length and no sharp corner in a blow', () => {
    const wrong: string[] = [];
    for (const m of tendril) {
      for (let frame = 1; frame <= m.startup + m.active + m.recovery; frame++) {
        for (const height of [0.05, 0.9]) {
          const { chains } = inMove(m, frame, height);
          const floor = inAir(m, frame) ? -height : 0;
          for (const name of CHAIN_NAMES) {
            const { points, long, wide } = chains[name];
            points.forEach((p, i) => {
              if (p.y < floor + tentacleRadius(i / TENTACLE_SEGMENTS) * wide - 1e-3) wrong.push(`${m.id} ${frame} ${name}: point ${i} at ${p.y.toFixed(3)}`);
              const before = points[i - 1];
              if (before && Math.abs(length(sub(p, before)) - long / TENTACLE_SEGMENTS) > 1e-6) wrong.push(`${m.id} ${frame} ${name}: segment ${i}`);
            });
            const active = frame > m.startup && frame <= m.startup + m.active;
            // The floor bends a chain of a fighter that is low over it, so the corners count high in the air.
            if (active && height > 0.5 && sharpest(points) > 75) wrong.push(`${m.id} ${frame} ${name}: a corner of ${sharpest(points).toFixed(0)} degrees`);
          }
        }
      }
    }
    expect(wrong).toEqual([]);
  });

  it('whip all six limbs to the end of a beam box, one after the other', () => {
    const storms = tendril.filter((m) => m.beam);
    expect(storms.length).toBeGreaterThan(0);
    for (const m of storms) {
      const end = ((m.beam?.box.x ?? 0) + (m.beam?.box.w ?? 0)) * M;
      const order: ChainName[] = [];
      for (let frame = m.startup + 1; frame <= m.startup + m.active; frame++) {
        const s = inMove(m, frame);
        const out = CHAIN_NAMES.filter((name) => tipOf(s, name).x > end - 0.15);
        expect(out.length, `${m.id} ${frame}`).toBeLessThan(2);
        if (out[0] && out[0] !== order.at(-1)) order.push(out[0]);
      }
      expect(new Set(order.slice(0, 6)).size, m.id).toBe(6);
      expect(order.slice(6, 12), m.id).toEqual(order.slice(0, 6));
    }
  });
});

describe('the grabs of the tentacle creature', () => {
  const grabs = tendril.filter((m) => m.grab);
  const player = (s: GameState): FighterState => s.fighters[PLAYER] as FighterState;
  const target = (s: GameState): FighterState => s.fighters[DUMMY] as FighterState;
  const shownAt = (s: GameState, held = heldTarget(player(s), s, ctx)): Shown => tentaclePoseOf(player(s), ctx, held);

  /** Plays a grab from the tick before its first active frame to the end of the move. The target is near the end of the reach. */
  function playHold(m: Move, dummyFighter: string, facing: 1 | -1): { states: GameState[]; events: GameEvent[] } {
    let state = createGame({ seed: 1, playerFighter: 'tentacle', dummyFighter }, ctx);
    const [me, dummy] = state.fighters;
    if (!me || !dummy) throw new Error('no fighters');
    me.facing = facing;
    me.status = 'move';
    me.move = { moveId: m.id, frame: m.startup, result: 'whiff', hitLog: [], landedAtFrame: 0, armorLeft: 0, buttons: [], openGroups: [] };
    me.pos.x = 60000;
    dummy.pos.x = me.pos.x + ((m.grab?.rangeTmm ?? 0) - 1000) * facing;
    dummy.pos.z = me.pos.z + 1500;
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
  /** The arms that hold the target, from the clip. */
  const grippers = (m: Move): ('armL' | 'armR')[] => (['armL', 'armR'] as const).filter((arm) => {
    const limb = TENTACLE_MOVE_CLIPS[m.id]?.hold?.grip[0].pose[arm];
    return limb !== undefined && 'grip' in limb;
  });

  it('reach with one limb for each special from far, and with two for the throw and the hyper', () => {
    expect(new Set(grabs.map((m) => m.group))).toEqual(new Set(['special', 'throw', 'hyper']));
    for (const m of grabs) expect(grippers(m).length, m.id).toBe(m.group === 'special' ? 1 : 2);
  });

  const cases = grabs.flatMap((m) => ctx.content.fighters.map(({ id }) => [m.id, id, m] as const));
  it.each(cases)('%s keeps its limbs on the fighter %s from the grab to the end of the hold', (_, fighterId, m) => {
    for (const facing of [1, -1] as const) {
      const { states } = playHold(m, fighterId, facing);
      expect(states.filter((s) => target(s).status === 'thrown').length).toBeGreaterThanOrEqual(m.grab?.holdTicks ?? Infinity);
      for (const s of states) {
        const held = heldTarget(player(s), s, ctx);
        expectOk((held !== null) === (target(s).status === 'thrown'), () => `tick ${s.tick}: ${target(s).status}, but the held target is ${JSON.stringify(held)}`);
        if (!held) continue;
        expectOk(heldTarget(target(s), s, ctx) === null, () => `tick ${s.tick}: the target holds a fighter`);
        const shown = shownAt(s, held);
        for (const arm of grippers(m)) {
          const tip = tipOf(shown, arm);
          // The tip is on the body, and the chain bends in a smooth way to it and around it.
          const [away, high, corner] = [Math.hypot(tip.x - held.x, tip.z - held.z), Math.abs(tip.y - held.y), sharpest(shown.chains[arm].points)];
          expectOk(away < held.radius && high < 0.2 && corner < 100,
            () => `${arm} tick ${s.tick}: ${away} m of ${held.radius} away, ${high} m too high or too low, a corner of ${corner} degrees`);
        }
      }
    }
  });

  it('do not jump from the hold to the recovery', () => {
    for (const m of grabs) {
      const { states } = playHold(m, 'dummy', 1);
      const from = states.findIndex((s) => target(s).status === 'thrown');
      const last = states.findIndex((s, i) => i > from && target(s).status !== 'thrown');
      const [before, after] = [states[last - 1], states[last]];
      if (!before || !after) throw new Error(`no end of the hold of ${m.id}`);
      for (const arm of ['armL', 'armR'] as const) {
        expect(length(sub(tipOf(shownAt(after), arm), tipOf(shownAt(before), arm))), `${m.id} ${arm}`).toBeLessThan(0.6);
      }
    }
  });
});
