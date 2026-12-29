// The poses of the style `grappler` on the body of its fighter, against the boxes and the holds of the core (task 0607).
// `shell-anim.test.ts` checks the clips and the frame map of every style.
import { describe, expect, it } from 'vitest';
import type { Move } from '../src/content/schema.ts';
import { bodyScale, createGame, DUMMY, PLAYER, step, type FighterState, type GameState } from '../src/core/index.ts';
import { motionFrame, poseOf } from '../src/shell/anim/animate.ts';
import type { Sample } from '../src/shell/rig/sampler.ts';
import type { Joint } from '../src/shell/rig/skeleton.ts';
import { loadContext } from '../tools/content.ts';

const ctx = loadContext();
const M = 1 / 10000;
/** The metres of the model for one metre of the skeleton. The model of this fighter is 2.13 m high with its ears. */
const MODEL = 1.241;
const NEAR = 0.1;
/** A hit box can go farther than the body. Then the part that hits is at this distance or more. */
const REACH = 0.9;
/** In the last ticks of a hold, the arms can push the target away. */
const TOSS_TICKS = 3;

const LIMBS: readonly Joint[] = ['handEndL', 'handEndR', 'forearmL', 'forearmR', 'shinL', 'shinR', 'footL', 'footR', 'toeL', 'toeR'];

const styleOf = ctx.content.styles.find((s) => s.id === ctx.fighterById.get('bear')?.styleId);
const MOVES: readonly Move[] = (styleOf?.moves ?? []).map((id) => {
  const move = ctx.moveById.get(id);
  if (!move) throw new Error(`no move ${id}`);
  return move;
});
const GRABS = MOVES.filter((m) => m.grab);
const moveById = (id: string): Move => MOVES.find((m) => m.id === id) ?? ((): never => { throw new Error(`no move ${id}`); })();

const range = (from: number, to: number): number[] => Array.from({ length: to - from + 1 }, (_, i) => from + i);

const newGame = (): GameState => createGame({ seed: 1, playerFighter: 'bear' }, ctx);
function pair(state: GameState): [FighterState, FighterState] {
  const [attacker, target] = [state.fighters[PLAYER], state.fighters[DUMMY]];
  if (!attacker || !target) throw new Error('no fighters');
  return [attacker, target];
}
const [base] = pair(newGame());

const activeMove = (move: Move, frame: number): FighterState['move'] => ({ moveId: move.id, frame, result: 'whiff', hitLog: [], landedAtFrame: 0, armorLeft: 0, buttons: [], openGroups: [] });

/** The fighter on a frame of a move. It is in the air when the move needs it. */
function inMove(move: Move, frame: number): FighterState {
  const air = move.stance === 'air';
  return { ...base, status: 'move', grounded: !air, pos: { x: 0, y: air ? 9000 : 0, z: 0 }, move: activeMove(move, frame) };
}

const stand = poseOf(base, ctx);
const originX = (stand.pos.footL.x + stand.pos.footR.x) / 2;
const floor = Math.min(stand.pos.toeL.y, stand.pos.toeR.y);
/** The place of a joint in metres from `pos`. x goes along the facing. */
const placeOf = (s: Sample, j: Joint): { x: number; y: number } => ({ x: (s.pos[j].x - originX) * MODEL, y: (s.pos[j].y - floor) * MODEL });

/** The attacker and its target on one tick of the core. `tick` counts the ticks of the hold up to now. */
interface HoldTick {
  readonly tick: number;
  readonly attacker: FighterState;
  readonly target: FighterState;
}
interface HoldRun {
  readonly held: readonly HoldTick[];
  /** The attacker on each tick from the end of the hold to the end of its move. */
  readonly after: readonly FighterState[];
}

/** Plays a grab in the core from its last startup frame, with the target at this distance. */
function playHold(move: Move, distance: number): HoldRun {
  let state = newGame();
  const [player, dummy] = pair(state);
  dummy.pos.x = player.pos.x + distance;
  dummy.pos.z = player.pos.z;
  if (move.stance === 'air') Object.assign(player, { grounded: false, pos: { ...player.pos, y: 14000 }, vel: { x: 0, y: 0, z: 0 } });
  if (move.grab?.targets === 'air') Object.assign(dummy, { status: 'air', grounded: false, pos: { ...dummy.pos, y: 14000 }, vel: { x: 0, y: 0, z: 0 } });
  Object.assign(player, { status: 'move', statusTicks: move.startup, move: activeMove(move, move.startup) });
  const held: HoldTick[] = [];
  const after: FighterState[] = [];
  for (let i = 0; i < 200; i++) {
    state = step(state, [], ctx).state;
    const [attacker, target] = pair(state);
    // A hit stop before the hold does not count as a tick of the hold.
    if (target.status === 'thrown') held.push({ tick: (move.grab?.holdTicks ?? 0) - target.ticksLeft, attacker, target });
    else if (held.length > 0) {
      if (!attacker.move) break;
      after.push(attacker);
    }
  }
  return { held, after };
}

/** The distances of the targets: near the contact of the bodies, and near the end of the range. */
function distancesOf(move: Move): number[] {
  const { rangeTmm, nearTmm = 0 } = move.grab ?? {};
  return [Math.max(5500, nearTmm + 200), (rangeTmm ?? 9000) - 200];
}

describe('the poses of the grappler', () => {
  it('put a limb in the hit box on each active frame', () => {
    const scale = (bodyScale(base, ctx) / 1000) * M;
    const misses: string[] = [];
    let checked = 0;
    for (const m of MOVES) {
      for (const { fromFrame, toFrame, box } of m.hits) {
        const [x0, x1, y0, y1] = [box.x * scale, (box.x + box.w) * scale, box.y * scale, (box.y + box.h) * scale];
        for (const frame of range(fromFrame, toFrame)) {
          checked++;
          const s = poseOf(inMove(m, frame), ctx);
          const near = LIMBS.map((j) => placeOf(s, j)).filter((p) => p.x > x0 - NEAR && p.x < x1 + NEAR && p.y > y0 - NEAR && p.y < y1 + NEAR);
          // On the first frame, it is in the far half of the box, or near to that half.
          const reach = frame === fromFrame ? Math.min((x0 + x1) / 2, REACH) - NEAR : x0 - NEAR;
          if (!near.some((p) => p.x > reach)) misses.push(`${m.id} frame ${frame}`);
        }
      }
    }
    expect(checked).toBeGreaterThan(80);
    expect(misses).toEqual([]);
  });

  it.each(GRABS.map((m) => m.id))('keep a paw at the held target, where the core puts it: %s', (id) => {
    const m = moveById(id);
    const { ticks: pullTicks = 0 } = m.grab?.pull ?? {};
    const holdTicks = m.grab?.holdTicks ?? 0;
    for (const distance of distancesOf(m)) {
      const { held } = playHold(m, distance);
      expect(held.length, `${distance}`).toBeGreaterThanOrEqual(holdTicks);
      for (const { tick, attacker, target } of held) {
        if (tick <= pullTicks || tick > holdTicks - TOSS_TICKS) continue;
        const s = poseOf(attacker, ctx);
        const at = { x: (target.pos.x - attacker.pos.x) * attacker.facing * M, y: (target.pos.y - attacker.pos.y) * M };
        for (const j of ['handEndL', 'handEndR'] as const) {
          const hand = placeOf(s, j);
          expect(Math.abs(hand.x - at.x), `${j} at ${distance}, tick ${tick}`).toBeLessThan(0.4);
          // Between the feet and the head of the target.
          expect(hand.y - at.y, `${j} at ${distance}, tick ${tick}`).toBeGreaterThan(0.2);
          expect(hand.y - at.y, `${j} at ${distance}, tick ${tick}`).toBeLessThan(1.8);
        }
      }
    }
  });

  it('turn over in the grab in the air, and come down on the feet', () => {
    const { held, after } = playHold(moveById('bough-breaker-h'), 8000);
    const upsideDown = ({ pos }: Sample): boolean => pos.head.y < pos.hips.y;
    expect(held.some(({ attacker }) => upsideDown(poseOf(attacker, ctx)))).toBe(true);
    const falling = after.filter((f) => !f.grounded);
    const landed = after.filter((f) => f.grounded);
    expect(falling.length).toBeGreaterThan(3);
    expect(landed.length).toBeGreaterThan(0);
    // The poses after the hold play until the landing, and then the landing plays.
    expect(new Set(falling.map((f) => motionFrame(f, ctx).motion.name))).toEqual(new Set(['bough-breaker-h after the hold']));
    expect(new Set(landed.map((f) => motionFrame(f, ctx).motion.name))).toEqual(new Set(['bough-breaker-h landing']));
    expect(landed.some((f) => upsideDown(poseOf(f, ctx)))).toBe(false);
  });

  it('run low on four paws before the running grab', () => {
    const m = moveById('salmon-scoop-h');
    const low = range(1, m.startup).filter((frame) => {
      const s = poseOf(inMove(m, frame), ctx);
      // The back is level, and a paw is at the floor or a short bound above it.
      return Math.abs(s.pos.chest.y - s.pos.hips.y) < 0.2 && Math.min(placeOf(s, 'handEndL').y, placeOf(s, 'handEndR').y) < 0.35;
    });
    expect(low.length).toBeGreaterThan(m.startup / 2);
  });

  it('fall flat on the floor after the hyper', () => {
    const { after } = playHold(moveById('heartwood-crush-l'), 8000);
    const flat = after.filter((f) => Math.abs(poseOf(f, ctx).pos.chest.y - poseOf(f, ctx).pos.hips.y) < 0.1);
    expect(flat.length).toBeGreaterThan(5);
  });
});
