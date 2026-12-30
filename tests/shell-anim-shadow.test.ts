// The poses of the style `shadow` on the body of its fighter, against the boxes and the new rules of the core (task 0610).
// `shell-anim.test.ts` checks the clips and the frame map of every style.
import { describe, expect, it } from 'vitest';
import type { Move } from '../src/content/schema.ts';
import {
  bodyScale, createGame, DUMMY, PLAYER, step, type Command, type FighterState, type GameState,
} from '../src/core/index.ts';
import { motionFrame, poseOf } from '../src/shell/anim/animate.ts';
import { moveMotions, type MoveClip } from '../src/shell/anim/clip.ts';
import { SHADOW_MOVE_CLIPS } from '../src/shell/anim/shadow-moves.ts';
import { AIR_DASH, AIR_DASH_BACK, STATUS_CLIPS } from '../src/shell/anim/statuses.ts';
import { buttonBit } from '../src/shell/input.ts';
import type { Sample } from '../src/shell/rig/sampler.ts';
import type { Joint } from '../src/shell/rig/skeleton.ts';
import { loadContext } from './helpers/context.ts';

const ctx = loadContext();
const M = 1 / 10000;
/** The metres of the model for one metre of the skeleton. The model of this fighter is 1.7 m high with its ears. */
const MODEL = 0.952;
const NEAR = 0.1;
/** A hit box can go farther than the body. Then the part that hits is at this distance or more. */
const REACH = 0.9;
/** The ticks of the push at the end of the hold of the throw. */
const TOSS_TICKS = 3;

const LIMBS: readonly Joint[] = ['handEndL', 'handEndR', 'forearmL', 'forearmR', 'shinL', 'shinR', 'footL', 'footR', 'toeL', 'toeR'];

const styleOf = ctx.content.styles.find((s) => s.id === ctx.fighterById.get('sergal')?.styleId);
const MOVES: readonly Move[] = (styleOf?.moves ?? []).map((id) => {
  const move = ctx.moveById.get(id);
  if (!move) throw new Error(`no move ${id}`);
  return move;
});
const moveById = (id: string): Move => MOVES.find((m) => m.id === id) ?? ((): never => { throw new Error(`no move ${id}`); })();
const clipOf = (id: string): MoveClip => SHADOW_MOVE_CLIPS[id] ?? ((): never => { throw new Error(`no clip ${id}`); })();

const range = (from: number, to: number): number[] => Array.from({ length: to - from + 1 }, (_, i) => from + i);

const newGame = (): GameState => createGame({ seed: 1, playerFighter: 'sergal' }, ctx);
function pair(state: GameState): [FighterState, FighterState] {
  const [player, dummy] = [state.fighters[PLAYER], state.fighters[DUMMY]];
  if (!player || !dummy) throw new Error('no fighters');
  return [player, dummy];
}
const [base] = pair(newGame());

const activeMove = (move: Move, frame: number): FighterState['move'] => ({ moveId: move.id, frame, result: 'whiff', hitLog: [], landedAtFrame: 0, armorLeft: 0, buttons: [], openGroups: [] });

/** The fighter on a frame of a move. It is in the air when the move needs it. */
function inMove(move: Move, frame: number): FighterState {
  const air = move.stance === 'air' || move.selfMotion.some((s) => s.vy > 0 && frame >= s.fromFrame);
  return { ...base, status: 'move', grounded: !air, pos: { x: 0, y: air ? 9000 : 0, z: 0 }, move: activeMove(move, frame) };
}

/** The hold ticks of the hits of a hold. */
const holdHitTicks = ({ grab }: Move): number[] => {
  const { count = 0, firstTick = 0, gapTicks = 0 } = grab?.attackerWaits ? (grab.holdHits ?? {}) : {};
  return range(0, count - 1).map((i) => firstTick + i * gapTicks);
};
/** The fighter on a tick of the hold of a move that waits for it. The core keeps it on the last active frame. */
function inHold(move: Move, tick: number): FighterState {
  const f = inMove(move, move.startup + move.active);
  return { ...f, move: f.move && { ...f.move, result: 'hit' }, waitTicks: (move.grab?.holdTicks ?? 0) + 1 - tick };
}

/** Plays a move in the core from its first frame. Gives the player on each tick, until the move is over and one tick more. */
function playMove(move: Move): FighterState[] {
  let state = newGame();
  const [player, dummy] = pair(state);
  dummy.pos.x = player.pos.x + 40000;
  Object.assign(player, { status: 'move', statusTicks: 0, move: activeMove(move, 0) });
  const out: FighterState[] = [];
  for (let i = 0; i < 200; i++) {
    state = step(state, [], ctx).state;
    out.push(pair(state)[0]);
    if (!out.at(-1)?.move) return out;
  }
  throw new Error(`${move.id} does not end`);
}

const stand = poseOf(base, ctx);
const originX = (stand.pos.footL.x + stand.pos.footR.x) / 2;
const floor = Math.min(stand.pos.toeL.y, stand.pos.toeR.y);
/** The place of a joint in metres from `pos`. x goes along the facing. */
const placeOf = (s: Sample, j: Joint): { x: number; y: number } => ({ x: (s.pos[j].x - originX) * MODEL, y: (s.pos[j].y - floor) * MODEL });
const topOf = (s: Sample): number => Math.max(...Object.values(s.pos).map((p) => (p.y - floor) * MODEL));
/** The largest distance of a joint between two poses, in metres. The tail lags, so it does not count. */
const gap = (a: Sample, b: Sample): number => Math.max(...(Object.keys(a.pos) as Joint[]).filter((j) => !j.startsWith('tail'))
  .map((j) => Math.hypot(a.pos[j].x - b.pos[j].x, a.pos[j].y - b.pos[j].y, a.pos[j].z - b.pos[j].z)));

describe('the poses of the shadow style', () => {
  it('put a limb in the hit box on each active frame, and on each hit of a hold', () => {
    const scale = (bodyScale(base, ctx) / 1000) * M;
    const misses: string[] = [];
    let checked = 0;
    for (const m of MOVES) {
      for (const { fromFrame, toFrame, box } of m.hits) {
        const [x0, x1, y0, y1] = [box.x * scale, (box.x + box.w) * scale, box.y * scale, (box.y + box.h) * scale];
        const check = (f: FighterState, reach: number, what: string): void => {
          checked++;
          const s = poseOf(f, ctx);
          const near = LIMBS.map((j) => placeOf(s, j)).filter((p) => p.x > x0 - NEAR && p.x < x1 + NEAR && p.y > y0 - NEAR && p.y < y1 + NEAR);
          if (!near.some((p) => p.x > reach)) misses.push(`${m.id} ${what}`);
        };
        for (const frame of range(fromFrame, toFrame)) {
          // On the first frame, it is in the far half of the box, or near to that half.
          check(inMove(m, frame), frame === fromFrame ? Math.min((x0 + x1) / 2, REACH) - NEAR : x0 - NEAR, `frame ${frame}`);
        }
        // The core holds the target at the end of the pull, so the limb gets that far.
        for (const tick of holdHitTicks(m)) check(inHold(m, tick), (m.grab?.pull?.x ?? 0) * M - NEAR, `hold tick ${tick}`);
      }
    }
    expect(checked).toBeGreaterThan(200);
    expect(misses).toEqual([]);
  });

  it('put a paw where each shot starts, on the ground and in the air', () => {
    const shots = MOVES.filter((m) => m.projectile);
    // Three strengths of each needle, and the first dart of the volley.
    expect(shots.length).toBe(7);
    for (const m of shots) {
      const f = inMove(m, m.startup + 1);
      const at = { x: (m.projectile?.offset.x ?? 0) * M, y: (m.projectile?.offset.y ?? 0) * M };
      const hand = placeOf(poseOf(f, ctx), 'handEndR');
      expect(Math.hypot(hand.x - at.x, hand.y - at.y), m.id).toBeLessThan(0.25);
    }
  });
});

describe('a hold with a pose for each hit', () => {
  const m = moveById('longest-night');
  const { hold } = clipOf(m.id);
  const { grab } = m;
  if (!hold || !grab?.holdHits) throw new Error('no hold');
  const { holdHits, holdTicks } = grab;
  const lastActive = m.startup + m.active;
  const at = (frame: number): Sample => poseOf(inMove(m, frame), ctx);
  const held = (tick: number): Sample => poseOf(inHold(m, tick), ctx);

  it('shows a different pose on each cut of the clip and on the last cut', () => {
    expect(hold.hits).toHaveLength(6);
    const poses = [...holdHitTicks(m).slice(0, hold.hits.length), holdTicks].map(held);
    poses.forEach((a, i) => poses.slice(i + 1).forEach((b, k) => expect(gap(a, b), `cuts ${i + 1} and ${i + k + 2}`).toBeGreaterThan(0.2)));
  });

  it('goes in and out: the hits come in turn from the front and from a deep place at the side of the target', () => {
    const hips = holdHitTicks(m).map((tick) => held(tick).pos.hips.x);
    expect(hips).toHaveLength(10);
    hips.forEach((x, i) => (i % 2 === 0 ? expect(x, `hit ${i + 1}`).toBeLessThan(0.2) : expect(x, `hit ${i + 1}`).toBeGreaterThan(0.3)));
  });

  it('keeps the body within 0.4 m of the place that the core knows, on each frame and each hold tick of the hyper', () => {
    const { startup, active, recovery } = clipOf(m.id);
    const keys = [...startup, ...active, ...recovery, ...hold.grip, ...hold.hits.flatMap((h) => [h.back, h.strike]), ...hold.end, ...(hold.after ?? [])];
    expect(Math.max(...keys.map((k) => Math.abs(k.root.x)))).toBeLessThanOrEqual(0.4);
    for (const frame of range(1, lastActive + m.recovery)) expect(Math.abs(at(frame).pos.hips.x), `frame ${frame}`).toBeLessThanOrEqual(0.4);
    for (const tick of range(0, holdTicks)) expect(Math.abs(held(tick).pos.hips.x), `hold tick ${tick}`).toBeLessThanOrEqual(0.4);
  });

  it.each([1, 3, 5, 9, 14])('plays with %i hits: each hit has a key pose, and the hold ends with the last cut', (count) => {
    const hits = { ...holdHits, count };
    const ticks = hits.firstTick + count * hits.gapTicks;
    const { keys } = moveMotions(clipOf(m.id), { ...m, grab: { ...grab, holdTicks: ticks, holdHits: hits } }).hold ?? { keys: [] };
    for (const i of range(0, count - 1)) {
      expect(keys.find((k) => k.f === hits.firstTick + i * hits.gapTicks)?.pose, `hit ${i + 1}`).toBe(hold.hits[i % hold.hits.length]?.strike.pose);
    }
    expect(keys.at(-1)).toMatchObject({ f: ticks, pose: hold.end.at(-1)?.pose });
  });

  it('shows a stop after a guard or a miss, and the end of the last cut after a hit', () => {
    // The body leans to the target in the dash. At the stop, the hips are back and the front foot is in front of them.
    const lean = (s: Sample): number => s.pos.chest.x - s.pos.hips.x;
    const [dash, stop] = [at(m.startup + 1), at(lastActive)];
    expect(lean(dash)).toBeGreaterThan(lean(stop) + 0.15);
    expect(stop.pos.footL.x - stop.pos.hips.x).toBeGreaterThan(0.3);
    const after = inMove(m, lastActive + 1);
    const hit = poseOf({ ...after, move: after.move && { ...after.move, result: 'hit' } }, ctx);
    expect(gap(hit, held(holdTicks))).toBeLessThan(0.15);
    expect(gap(poseOf(after, ctx), stop)).toBeLessThan(0.15);
  });
});

describe('the first clips of hyper 2 and hyper 3', () => {
  it('throw each dart of the volley with a paw at its start, and the two paws take turns', () => {
    const m = moveById('owl-light-volley');
    const { offset, volley } = m.projectile ?? {};
    if (!offset || !volley) throw new Error('no volley');
    const paws = range(0, volley.count - 1).map((i) => {
      const s = poseOf(inMove(m, m.startup + 1 + i * volley.gapTicks), ctx);
      const [left, right] = (['handEndL', 'handEndR'] as const).map((j) => placeOf(s, j)).map((p) => Math.hypot(p.x - offset.x * M, p.y - offset.y * M));
      expect(Math.min(left ?? Infinity, right ?? Infinity), `dart ${i + 1}`).toBeLessThan(0.25);
      return (right ?? 0) < (left ?? 0) ? 'near' : 'far';
    });
    expect(paws).toEqual(range(0, volley.count - 1).map((i) => (i % 2 === 0 ? 'near' : 'far')));
  });

  it('cut the pinned target from its two sides in turn, and keep the body within 0.4 m of its place', () => {
    const m = moveById('moonless-hour');
    const ticks = holdHitTicks(m);
    expect(ticks).toHaveLength(14);
    ticks.forEach((tick, i) => {
      const s = poseOf(inHold(m, tick), ctx);
      const [hips, chest] = [placeOf(s, 'hips').x, placeOf(s, 'chest').x];
      if (i % 2 === 0) expect(hips, `hit ${i + 1}`).toBeLessThan(-0.15);
      else expect(hips, `hit ${i + 1}`).toBeGreaterThan(0.15);
      // A limb gets to the middle of the target from each side.
      const side = Math.sign(hips);
      const limbs = LIMBS.map((j) => placeOf(s, j)).filter((p) => p.y > 0.3).map((p) => p.x * side);
      expect(Math.min(...limbs), `hit ${i + 1}: ${chest.toFixed(2)}`).toBeLessThan(0.05);
    });
    for (const frame of range(1, m.startup + m.active + m.recovery)) expect(Math.abs(placeOf(poseOf(inMove(m, frame), ctx), 'hips').x), `frame ${frame}`).toBeLessThanOrEqual(0.4);
    for (const tick of range(0, m.grab?.holdTicks ?? 0)) expect(Math.abs(placeOf(poseOf(inHold(m, tick), ctx), 'hips').x), `hold tick ${tick}`).toBeLessThanOrEqual(0.4);
  });
});

describe('the warp', () => {
  it.each(['eventide-step-l', 'eventide-step-m', 'eventide-step-h'])('leaves as a small ball and arrives as the same ball: %s', (id) => {
    const m = moveById(id);
    const states = playMove(m);
    const [before, after] = [states[(m.warp?.frame ?? 0) - 2], states[(m.warp?.frame ?? 0) - 1]];
    if (!before || !after) throw new Error('no warp');
    expect(Math.abs(after.pos.x - before.pos.x)).toBeGreaterThan(10000);
    // Before the warp, the body is in the floor. Only the top of the head is over it.
    expect(topOf(poseOf(before, ctx))).toBeLessThan(0.3);
    const size = (s: Sample): number => Math.max(...Object.values(s.pos).map((p) => p.y)) - Math.min(...Object.values(s.pos).map((p) => p.y));
    expect(size(poseOf(before, ctx))).toBeLessThan(1.05);
    if (after.grounded) expect(topOf(poseOf(after, ctx))).toBeLessThan(0.8);
    else expect(size(poseOf(after, ctx))).toBeLessThan(1.05);
  });

  it('comes out of the floor before the end of the safe frames and one tick more', () => {
    const m = moveById('eventide-step-l');
    const states = playMove(m);
    const free = states.at(-1);
    expect(free?.status).toBe('neutral');
    const open = states[(m.safe[0]?.toFrame ?? 0) + 1];
    expect(open && topOf(poseOf(open, ctx))).toBeGreaterThan(1);
  });

  it('has a flight pose after a warp up, and goes on in the fall with no jump of the pose', () => {
    for (const id of ['eventide-step-m', 'eventide-step-h']) {
      const states = playMove(moveById(id));
      const [last, free] = states.slice(-2);
      if (!last || !free) throw new Error('no states');
      expect([last.status, free.status, free.grounded], id).toEqual(['move', 'air', false]);
      expect(gap(poseOf(last, ctx), poseOf(free, ctx)), id).toBeLessThan(0.35);
    }
  });
});

describe('the movement in the air', () => {
  const dash = (over: Partial<FighterState>): FighterState => ({ ...base, status: 'air', grounded: false, pos: { x: 0, y: 12000, z: 0 }, ...over });
  const { airDash } = ctx.movementByFighter.get('sergal') ?? {};
  if (!airDash) throw new Error('no air dash');

  it('has a clip for the air dash and one for the air dash back, for both facings', () => {
    for (const facing of [1, -1] as const) {
      expect(motionFrame(dash({ facing, airDashTicks: 5, vel: { x: facing * airDash.speed, y: 0, z: 0 } }), ctx).motion).toBe(AIR_DASH.motion);
      expect(motionFrame(dash({ facing, airDashTicks: 5, vel: { x: -facing * airDash.backSpeed, y: 0, z: 0 } }), ctx).motion).toBe(AIR_DASH_BACK.motion);
      expect(motionFrame(dash({ facing, airDashTicks: 0, vel: { x: facing * airDash.speed, y: 0, z: 0 } }), ctx).motion).toBe(STATUS_CLIPS.air.motion);
    }
  });

  it('plays the air dash from its first tick to its last tick with real taps', () => {
    let state = newGame();
    const [player] = pair(state);
    Object.assign(player, dash({ pos: { ...player.pos, y: 12000 }, input: player.input }));
    const stick = (x: 0 | 1): Command => ({ kind: 'input', fighter: PLAYER, x, z: 0, buttons: 0 });
    const taps: readonly Command[] = [stick(1), stick(0), stick(1), stick(0)];
    const frames: number[] = [];
    for (const tick of range(1, 20)) {
      state = step(state, taps.slice(tick - 1, tick), ctx).state;
      const [f] = pair(state);
      const at = motionFrame(f, ctx);
      if (f.airDashTicks > 0) {
        expect(at.motion).toBe(AIR_DASH.motion);
        frames.push(at.frame);
      }
    }
    expect(frames.length).toBe(airDash.ticks - 1);
    frames.slice(1).forEach((f, i) => expect(f).toBeGreaterThan(frames[i] ?? Infinity));
    expect(frames.at(-1)).toBeGreaterThan(6);
  });

  it('lies level in the air dash, and leans away in the air dash back', () => {
    const middle = poseOf(dash({ airDashTicks: 5, vel: { x: airDash.speed, y: 0, z: 0 } }), ctx);
    const back = poseOf(dash({ airDashTicks: 5, vel: { x: -airDash.backSpeed, y: 0, z: 0 } }), ctx);
    expect(middle.pos.head.x - middle.pos.hips.x).toBeGreaterThan(0.4);
    expect(middle.pos.hips.x - middle.pos.footR.x).toBeGreaterThan(0.5);
    expect(back.pos.footL.x - back.pos.hips.x).toBeGreaterThan(0.3);
    expect(back.pos.handL.x - back.pos.chest.x).toBeGreaterThan(0.4);
  });

  it('spins in Skyward gyre: the body goes around on each frame of its rise', () => {
    for (const id of ['skyward-gyre-l', 'skyward-gyre-m', 'skyward-gyre-h']) {
      const m = moveById(id);
      const poses = range(m.startup + 1, m.startup + m.active).map((frame) => poseOf(inMove(m, frame), ctx));
      poses.slice(1).forEach((s, i) => expect(gap(s, poses[i] as Sample), `${id} active frame ${i + 2}`).toBeGreaterThan(0.2));
    }
  });

  it('is back in the pose of the fall when an air recovery ends', () => {
    const recovers = MOVES.filter((m) => m.airRecovery !== undefined);
    expect(recovers.length).toBe(9);
    const falling = poseOf(dash({ vel: { x: 0, y: -100, z: 0 } }), ctx);
    for (const m of recovers) {
      const end = poseOf(inMove(m, m.startup + m.active + (m.airRecovery ?? 0)), ctx);
      expect(gap(end, falling), m.id).toBeLessThan(0.15);
    }
  });
});

describe('the throw', () => {
  it('keeps a paw at the held target, where the core puts it, and falls back for the push', () => {
    const m = moveById('nightfall-toss');
    const holdTicks = m.grab?.holdTicks ?? 0;
    let state = newGame();
    const [player, dummy] = pair(state);
    dummy.pos.x = player.pos.x + 6000;
    const press: Command = { kind: 'input', fighter: PLAYER, x: 0, z: 0, buttons: buttonBit('lp') | buttonBit('lk') };
    let held = 0;
    const hips: number[] = [];
    for (const tick of range(1, 60)) {
      state = step(state, tick === 1 ? [press] : [], ctx).state;
      const [attacker, target] = pair(state);
      if (target.status !== 'thrown') continue;
      held++;
      const s = poseOf(attacker, ctx);
      hips.push(placeOf(s, 'hips').y);
      if (held > holdTicks - TOSS_TICKS) continue;
      const hand = placeOf(s, 'handEndR');
      expect(Math.abs(hand.x - (target.pos.x - attacker.pos.x) * attacker.facing * M), `tick ${tick}`).toBeLessThan(0.4);
      expect(hand.y - (target.pos.y - attacker.pos.y) * M, `tick ${tick}`).toBeGreaterThan(0.4);
    }
    expect(held).toBeGreaterThanOrEqual(holdTicks);
    expect(Math.min(...hips)).toBeLessThan(0.35);
  });
});
