// The clips of the slime (task 0404): a pose for each status, the crawl, and the pose for a core state.
import { describe, expect, it } from 'vitest';
import type { Move } from '../src/content/schema.ts';
import { hasBody, movementOf } from '../src/core/context.ts';
import {
  createGame, DUMMY, PLAYER, step, type FighterState, type FighterStatus, type GameEvent, type GameState,
} from '../src/core/index.ts';
import { keyFrameCommands, makeKeyPlayer } from '../src/drivers/keys.ts';
import { LOW_TICKS } from '../src/shell/anim/animate.ts';
import { lastFrame } from '../src/shell/anim/clip.ts';
import { hiddenTarget } from '../src/shell/anim/hidden-target.ts';
import { slimeMotionFrame, slimePoseOf } from '../src/shell/anim/slime-animate.ts';
import { SLIME_MOVE_CLIPS } from '../src/shell/anim/slime-moves.ts';
import { SLIME_CLIPS } from '../src/shell/anim/slime-statuses.ts';
import { BODIES } from '../src/shell/rig/skeleton.ts';
import { sampleSlime, SLIME_SWAY_FRAMES } from '../src/shell/rig/slime-sampler.ts';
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

function slime(over: Partial<FighterState> = {}): FighterState {
  const f = createGame({ seed: 1, playerFighter: 'slime' }, ctx).fighters[PLAYER];
  if (!f) throw new Error('no player');
  return { ...f, ...over };
}
const { walkSpeedX, jumpSpeedY, lockWalkPermille, dashTicks, backdashTicks } = movementOf(slime(), ctx);
const guardSpeed = (walkSpeedX * lockWalkPermille) / 1000;
const vel = (x: number, y = 0): FighterState['vel'] => ({ x, y, z: 0 });
const pose = (over: Partial<FighterState>): ReturnType<typeof slimePoseOf> => slimePoseOf(slime(over), ctx);
/** How far the top is in front of the base, in metres. */
const leanOf = ({ points }: ReturnType<typeof slimePoseOf>): number => (points.at(-1)?.x ?? 0) - (points[0]?.x ?? 0);

describe('the clips of the slime', () => {
  it('cover each fighter status, with a pose of its own', () => {
    expect(Object.keys(SLIME_CLIPS.status).sort()).toEqual([...STATUSES].sort());
    // The status `move` with no move shows the stand. `shell-anim.test.ts` checks the clips of the moves.
    const own = STATUSES.filter((s) => s !== 'move' && !SHARED[s]);
    const poses = own.map((status) => JSON.stringify(pose({ status, statusTicks: 8, ticksLeft: 8 })));
    expect(new Set(poses).size).toBe(own.length);
  });

  it('show the clip of another status for the one status with no pose yet', () => {
    for (const status of STATUSES) expect(SLIME_CLIPS.status[status], status).toBe(SLIME_CLIPS.status[SHARED[status] ?? status]);
    expect(new Set([...Object.values(SLIME_CLIPS.status), SLIME_CLIPS.planeBack]).size).toBe(STATUSES.length);
  });

  it('have rising frame numbers', () => {
    for (const { motion: { name, keys } } of [...Object.values(SLIME_CLIPS.status), SLIME_CLIPS.walk, SLIME_CLIPS.guardWalk, SLIME_CLIPS.guardWalkBack, SLIME_CLIPS.planeBack]) {
      keys.slice(1).forEach((k, i) => expect(k.f, name).toBeGreaterThan(keys[i]?.f ?? Infinity));
    }
  });

  it('close each loop, also for the sway', () => {
    const states: Partial<FighterState>[] = [
      { status: 'neutral' }, { status: 'guard' }, { vel: vel(walkSpeedX) }, { status: 'guard', vel: vel(guardSpeed) }, { status: 'guard', vel: vel(-guardSpeed) }, { status: 'crouch' },
    ];
    for (const over of states) {
      const { motion } = slimeMotionFrame(slime(over), ctx);
      const round = lastFrame(motion) / 2;
      if (motion.keys.some((k) => (k.pose.body.sway ?? 0) !== 0)) expect(round % SLIME_SWAY_FRAMES, motion.name).toBe(0);
      // The first ticks of a crouch are the way down, and not the loop.
      const from = over.status === 'crouch' ? LOW_TICKS : 3;
      expect(pose({ ...over, statusTicks: from }), motion.name).toEqual(pose({ ...over, statusTicks: from + round }));
    }
  });
});

describe('the crouch and the plane change of the slime', () => {
  const { startupTicks, travelTicks, recoveryTicks } = ctx.content.rules.planes.change;
  const full = startupTicks + travelTicks + recoveryTicks;
  const change = (planeTo: number, statusTicks: number): ReturnType<typeof slimePoseOf> =>
    pose({ status: 'plane', planeTo, statusTicks, ticksLeft: full - statusTicks, pos: { x: 50000, y: 0, z: 15000 } });

  it('is flat and wide in the crouch: 55 to 65 percent of the height, and at least 15 percent wider', () => {
    const stand = pose({ statusTicks: 0 });
    for (let statusTicks = LOW_TICKS; statusTicks < 50; statusTicks++) {
      const low = pose({ status: 'crouch', statusTicks });
      expect(low.long / stand.long, String(statusTicks)).toBeGreaterThanOrEqual(0.55);
      expect(low.long / stand.long, String(statusTicks)).toBeLessThanOrEqual(0.65);
      // The base is the widest place of the model, so it gives the width of the picture. Each other place is wider too.
      expect((low.wide[0] ?? 0) / (stand.wide[0] ?? 1), String(statusTicks)).toBeGreaterThanOrEqual(1.15);
      low.wide.forEach((w, i) => expect(w, String(statusTicks)).toBeGreaterThan(stand.wide[i] ?? w));
    }
  });

  it('stretches toward the new plane first, and then pulls its mass after it', () => {
    const top = (s: ReturnType<typeof slimePoseOf>): number => (s.points.at(-1)?.z ?? 0) - (s.points[0]?.z ?? 0);
    const stand = pose({ statusTicks: 0 });
    for (const [planeTo, side] of [[2, 1], [0, -1]] as const) {
      const first = change(planeTo, startupTicks + travelTicks / 2);
      expect(first.long / stand.long).toBeGreaterThan(1.2);
      expect(top(first) * side).toBeGreaterThan(0.1);
      // It lands as a flat drop: the mass is there.
      const last = change(planeTo, startupTicks + travelTicks + recoveryTicks / 2);
      expect(last.long / stand.long).toBeLessThan(0.85);
    }
  });
});

describe('the pose of the slime for a core state', () => {
  it('selects the walk and the two walks of the guard, for both facings', () => {
    const motionOf = (over: Partial<FighterState>): unknown => slimeMotionFrame(slime(over), ctx).motion;
    for (const facing of [1, -1] as const) {
      expect(motionOf({ facing, vel: vel(walkSpeedX * facing) })).toBe(SLIME_CLIPS.walk.motion);
      expect(motionOf({ facing, status: 'guard', vel: vel(guardSpeed * facing) })).toBe(SLIME_CLIPS.guardWalk.motion);
      expect(motionOf({ facing, status: 'guard', vel: vel(-guardSpeed * facing) })).toBe(SLIME_CLIPS.guardWalkBack.motion);
    }
  });

  it('moves a base that holds the floor back as fast as the body goes forward', () => {
    for (const [clip, speed] of [[SLIME_CLIPS.walk, walkSpeedX], [SLIME_CLIPS.guardWalk, guardSpeed]] as const) {
      const { motion } = clip;
      const round = lastFrame(motion) / 2;
      const held = motion.keys.filter((k) => k.f <= round / 2);
      held.slice(1).forEach((k, i) => {
        const before = held[i] ?? k;
        expect(((before.root.x - k.root.x) / (k.f - before.f)) * 10000 / speed, motion.name).toBeCloseTo(1, 1);
      });
    }
  });

  it('walks with a stretch and a squash', () => {
    const round = lastFrame(SLIME_CLIPS.walk.motion) / 2;
    const long = Array.from({ length: round }, (_, statusTicks) => pose({ vel: vel(walkSpeedX), statusTicks }).long);
    expect(Math.max(...long)).toBeGreaterThan(1.1);
    expect(Math.min(...long)).toBeLessThan(0.9);
  });

  it('jumps with a stretch up, and is a ball at the apex of its own jump speed', () => {
    const at = (y: number): Partial<FighterState> => ({ status: 'air', grounded: false, vel: vel(0, y) });
    expect(slimeMotionFrame(slime(at(0)), ctx).frame).toBe(lastFrame(SLIME_CLIPS.status.air.motion) / 2);
    const [up, apex, down] = [jumpSpeedY, 0, -jumpSpeedY].map((y) => pose(at(y)).long);
    expect(up).toBeGreaterThan(1.3);
    expect(apex).toBeLessThan(0.95);
    expect(down).toBeGreaterThan(1.1);
  });

  it('leans forward in a dash and back in a back dash', () => {
    expect(leanOf(pose({ status: 'dash', ticksLeft: Math.round(dashTicks * 0.6) }))).toBeGreaterThan(0.3);
    expect(leanOf(pose({ status: 'backdash', ticksLeft: Math.round(backdashTicks * 0.8) }))).toBeLessThan(-0.2);
  });

  it('bends back from a hit, is low in the guard, and is a puddle after a knockdown', () => {
    expect(leanOf(pose({ status: 'hitstun', ticksLeft: 13 }))).toBeLessThan(-0.25);
    expect(pose({ status: 'guard' }).long).toBeLessThan(0.8);
    const puddle = pose({ status: 'knockdown', ticksLeft: 5 });
    expect(puddle.long).toBeLessThan(0.35);
    expect(Math.min(...puddle.wide)).toBeGreaterThan(1.2);
  });

  it('stands at the end of the getup and of the hit stun', () => {
    const stand = pose({ status: 'move' });
    for (const status of ['getup', 'hitstun'] as const) {
      const end = pose({ status, ticksLeft: 0 });
      expect(end.long, status).toBeCloseTo(stand.long, 6);
      expect(end.points.at(-1)?.y, status).toBeCloseTo(stand.points.at(-1)?.y ?? 0, 1);
    }
  });

  it('holds in hit stop, and is the same for the same input, in a real fight', () => {
    const player = makeKeyPlayer(1);
    let held = { x: 0, z: 0, buttons: 0 } as FighterState['input']['held'];
    let state: GameState = createGame({ seed: 1, dummyFighter: 'slime' }, ctx);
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
      const shown = slimePoseOf(now, ctx);
      expectSame(slimePoseOf(structuredClone(now), ctx), shown);
      if (before.hitStop > 0 && now.hitStop === before.hitStop - 1 && now.status === before.status) {
        expectSame(shown, slimePoseOf(before, ctx));
        holds += 1;
      }
    }
    expect(holds).toBeGreaterThan(10);
    expect([...seen]).toEqual(expect.arrayContaining(['neutral', 'hitstun', 'launched', 'knockdown', 'getup']));
  });
});

// Proposal, not confirmed by Bruno: the poses of the moves that need mass.
describe('the moves of the slime', () => {
  const ooze = (ctx.content.styles.find((s) => s.id === 'ooze')?.moves ?? []).map((id) => {
    const move = ctx.moveById.get(id);
    if (!move) throw new Error(`no move ${id}`);
    return move;
  });
  const onFrame = (m: Move, frame: number): FighterState => slime({
    status: 'move', statusTicks: frame, grounded: m.stance !== 'air', move: { moveId: m.id, frame, result: 'whiff', hitLog: [], landedAtFrame: 0, armorLeft: 0, buttons: [], openGroups: [] },
  });

  it('have a clip for each record, and none shows the plain pose of the status `move`', () => {
    expect(ooze.filter((m) => m.mass)).toHaveLength(6);
    const plain = SLIME_CLIPS.status.move.motion;
    for (const m of ooze) {
      expect(SLIME_MOVE_CLIPS[m.id], m.id).toBeDefined();
      for (const frame of [1, m.startup + 1, m.startup + m.active + 1]) expect(slimeMotionFrame(onFrame(m, frame), ctx).motion, m.id).not.toBe(plain);
      expect(slimePoseOf(onFrame(m, m.startup + 1), ctx), m.id).not.toEqual(slimePoseOf(slime({ status: 'move', statusTicks: m.startup + 1 }), ctx));
    }
  });

  it('share a clip only between the light, the medium and the heavy form of one special', () => {
    const users = new Map<unknown, Set<string>>();
    for (const m of ooze) users.set(SLIME_MOVE_CLIPS[m.id], (users.get(SLIME_MOVE_CLIPS[m.id]) ?? new Set()).add(m.id.replace(/-[lmh]$/, '')));
    for (const names of users.values()) expect([...names]).toHaveLength(1);
  });

  it('put the end of the spout in the box of the shot on the tick of the shot, at each step', () => {
    const steps = ctx.fighterById.get('slime')?.mass?.steps ?? [];
    expect(steps).toHaveLength(3);
    const spits = ooze.filter((m) => m.projectile);
    expect(spits).toHaveLength(3);
    for (const m of spits) {
      const end = slimePoseOf(onFrame(m, m.startup + 1), ctx).pod?.points.at(-1);
      if (!m.projectile || !end) throw new Error(`no spout for ${m.id}`);
      const { offset, hit: { box } } = m.projectile;
      // The figure grows with the step. The core gives the shot the same start and the same size at each step.
      for (const { scalePermille } of steps) {
        const [x, y] = [end.x * scalePermille * 10, end.y * scalePermille * 10];
        expect(Math.abs(x - (offset.x + box.x + box.w / 2)), `${m.id} at ${scalePermille}`).toBeLessThan(box.w / 2);
        expect(Math.abs(y - (offset.y + box.y + box.h / 2)), `${m.id} at ${scalePermille}`).toBeLessThan(box.h / 2);
      }
    }
  });
});

describe('the devour', () => {
  const devours = (ctx.content.styles.find((s) => s.id === 'ooze')?.moves ?? [])
    .map((id) => ctx.moveById.get(id)).filter((m) => m !== undefined).filter((m) => m.grab?.hide);
  const player = (s: GameState): FighterState => s.fighters[PLAYER] as FighterState;
  const target = (s: GameState): FighterState => s.fighters[DUMMY] as FighterState;

  /** Plays a move from the tick before its first active frame, with the target in reach, to the end of the move. */
  function playHold(m: Move, dummyFighter: string, facing: 1 | -1 = 1): { states: GameState[]; events: GameEvent[] } {
    let state = createGame({ seed: 1, playerFighter: 'slime', dummyFighter }, ctx);
    const [me, dummy] = state.fighters;
    if (!me || !dummy) throw new Error('no fighters');
    me.pos.x = 60000;
    me.facing = facing;
    dummy.pos.x = me.pos.x + 9000 * facing;
    me.status = 'move';
    me.move = { moveId: m.id, frame: m.startup, result: 'whiff', hitLog: [], landedAtFrame: 0, armorLeft: 0, buttons: [], openGroups: [] };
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

  it('is a rule of the data: the style has moves that hide the target', () => {
    expect(devours.length).toBeGreaterThan(1);
  });

  it.each(devours.map((m) => [m.id, m] as const))('%s: holds the target inside from the grab to the throw, and no longer', (_, m) => {
    for (const facing of [1, -1] as const) {
      const { states, events } = playHold(m, 'dummy', facing);
      const grabbed = events.find((e) => e.name === 'grab_connected');
      const ended = events.find((e) => e.name === 'grab_ended');
      if (!grabbed || !ended) throw new Error(`${m.id} took no target`);
      for (const s of states) {
        // An event has the tick before the step, and the state after the step has the next one.
        const held = s.tick > grabbed.time && s.tick <= ended.time;
        const inside = hiddenTarget(player(s), s, ctx);
        expect(inside !== null, `${m.id} tick ${s.tick}`).toBe(held);
        expect(hasBody(target(s), ctx)).toBe(!held);
        if (!inside) continue;
        // The place goes from the front of the slime into its middle, for both facings.
        expect(inside.x).toBeGreaterThanOrEqual(0);
        if (inside.pulled === 1) expect(inside.x).toBeCloseTo(0, 9);
        else expect(slimePoseOf(player(s), ctx, inside).pod?.points.at(-1)?.x).toBeCloseTo(inside.x, 9);
        expect(hiddenTarget(target(s), s, ctx)).toBeNull();
      }
    }
  });

  it.each(devours.map((m) => [m.id, m] as const))('%s: presses the target on the tick of each hit', (_, m) => {
    const { states, events } = playHold(m, 'dummy');
    const hold = SLIME_MOVE_CLIPS[m.id]?.hold;
    if (!hold || !m.grab?.holdHits) throw new Error(`no hold for ${m.id}`);
    const presses = events.filter((e) => e.name === 'hit' && e.detail.hold === true);
    expect(presses).toHaveLength(m.grab.holdHits.count);
    presses.forEach((e, i) => {
      const at = states.find((s) => s.tick === e.time + 1);
      const strike = hold.hits[i % hold.hits.length]?.strike;
      if (!at || !strike) throw new Error('no strike pose');
      const want = sampleSlime({ name: 'key', keys: [{ f: 0, root: strike.root, pose: strike.pose }] }, 0, BODIES.normal);
      const have = slimePoseOf(player(at), ctx);
      expect(have.long, `${m.id} hit ${i}`).toBeCloseTo(want.long, 9);
      have.points.forEach((p, k) => expect(p.x, `${m.id} hit ${i}`).toBeCloseTo(want.points[k]?.x ?? NaN, 9));
    });
    // The recovery starts from the last pose of the hold.
    const [end, active] = [hold.end.at(-1), SLIME_MOVE_CLIPS[m.id]?.active.at(-1)];
    expect([end?.root, end?.pose]).toEqual([active?.root, active?.pose]);
  });

  it('gives each target a ball with the volume of its standing box', () => {
    const m = devours[0];
    if (!m) throw new Error('no devour');
    for (const { id, bodyType, boxes: { stand } } of ctx.content.fighters) {
      const scale = ctx.content.rules.bodyScalePermille[bodyType] / 1000;
      const inside = playHold(m, id).states.map((s) => hiddenTarget(player(s), s, ctx)).find((x) => x?.pulled === 1);
      if (!inside) throw new Error(`no hold on ${id}`);
      // The body band is half of the size of the box along z, and the body type does not scale it.
      const { bodyBandTmm } = ctx.content.rules.planes;
      expect((4 / 3) * Math.PI * inside.radius ** 3, id).toBeCloseTo(((stand.w * stand.h * bodyBandTmm * 2) / 1e12) * scale ** 2, 6);
    }
  });
});
