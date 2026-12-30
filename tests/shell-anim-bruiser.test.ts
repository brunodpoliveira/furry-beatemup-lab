// The poses of the style `bruiser` on the body of its fighter, against the boxes of the core (task 0605).
// `shell-anim.test.ts` checks the clips and the frame map of every style.
import { describe, expect, it } from 'vitest';
import type { Move } from '../src/content/schema.ts';
import {
  bodyScale, createGame, DUMMY, PLAYER, step, type Command, type FighterState, type GameState,
} from '../src/core/index.ts';
import { poseOf } from '../src/shell/anim/animate.ts';
import { buttonBit } from '../src/shell/input.ts';
import type { Sample } from '../src/shell/rig/sampler.ts';
import type { Joint } from '../src/shell/rig/skeleton.ts';
import { loadContext } from './helpers/context.ts';

const ctx = loadContext();
const M = 1 / 10000;
/** The metres of the model for one metre of the skeleton. The model of this fighter is 2.13 m high with its horns. */
const MODEL = 1.125;
const NEAR = 0.1;
/** A hit box can go farther than the body, as the box of a quake does. Then the part that hits is at this distance or more. */
const REACH = 0.9;

/** The ticks of the toss at the end of the hold of the throw. */
const TOSS_TICKS = 3;

const LIMBS: readonly Joint[] = ['handEndL', 'handEndR', 'forearmL', 'forearmR', 'shinL', 'shinR', 'footL', 'footR', 'toeL', 'toeR'];
/** In a rush, the body itself is the weapon. */
const BODY: readonly Joint[] = ['head', 'chest'];

function newGame(): GameState {
  const state = createGame({ seed: 1 }, ctx);
  return step(state, [{ kind: 'select-fighter', fighter: PLAYER, fighterId: 'dragon' }], ctx).state;
}
const start = newGame().fighters[PLAYER];
if (!start) throw new Error('no player');
const base: FighterState = start;

const styleOf = ctx.content.styles.find((s) => s.id === ctx.fighterById.get('dragon')?.styleId);
const MOVES: readonly Move[] = (styleOf?.moves ?? []).map((id) => {
  const move = ctx.moveById.get(id);
  if (!move) throw new Error(`no move ${id}`);
  return move;
});
const moveById = (id: string): Move => MOVES.find((m) => m.id === id) ?? ((): never => { throw new Error(`no move ${id}`); })();

const range = (from: number, to: number): number[] => Array.from({ length: to - from + 1 }, (_, i) => from + i);

/** The fighter on a frame of a move. It is in the air when the move needs it. */
function inMove(move: Move, frame: number): FighterState {
  const air = move.stance === 'air' || move.selfMotion.some((s) => s.vy > 0 && frame >= s.fromFrame);
  return {
    ...base, status: 'move', grounded: !air, pos: { x: 0, y: air ? 9000 : 0, z: 0 },
    move: { moveId: move.id, frame, result: 'whiff', hitLog: [], landedAtFrame: 0, armorLeft: 0, buttons: [], openGroups: [] },
  };
}

const stand = poseOf(base, ctx);
const originX = (stand.pos.footL.x + stand.pos.footR.x) / 2;
const floor = Math.min(stand.pos.toeL.y, stand.pos.toeR.y);
/** The place of a joint in metres from `pos`. x goes along the facing. */
const placeOf = (s: Sample, j: Joint): { x: number; y: number } => ({ x: (s.pos[j].x - originX) * MODEL, y: (s.pos[j].y - floor) * MODEL });

describe('the poses of the bruiser', () => {
  it('put a limb, or the body in a rush, in the hit box on each active frame', () => {
    const scale = (bodyScale(base, ctx) / 1000) * M;
    const misses: string[] = [];
    let checked = 0;
    for (const m of MOVES) {
      const joints = m.type === 'rush' ? [...LIMBS, ...BODY] : LIMBS;
      for (const { fromFrame, toFrame, box } of m.hits) {
        const [x0, x1, y0, y1] = [box.x * scale, (box.x + box.w) * scale, box.y * scale, (box.y + box.h) * scale];
        for (const frame of range(fromFrame, toFrame)) {
          checked++;
          const s = poseOf(inMove(m, frame), ctx);
          const near = joints.map((j) => placeOf(s, j)).filter((p) => p.x > x0 - NEAR && p.x < x1 + NEAR && p.y > y0 - NEAR && p.y < y1 + NEAR);
          // On the first frame, it is in the far half of the box, or near to that half.
          const reach = frame === fromFrame ? Math.min((x0 + x1) / 2, REACH) - NEAR : x0 - NEAR;
          if (!near.some((p) => p.x > reach)) misses.push(`${m.id} frame ${frame}`);
        }
      }
    }
    expect(checked).toBeGreaterThan(100);
    expect(misses).toEqual([]);
  });

  it('put a foot on the floor where the shot along the floor starts', () => {
    for (const m of MOVES.filter((x) => x.projectile)) {
      const s = poseOf(inMove(m, m.startup + 1), ctx);
      const x = (m.projectile?.offset.x ?? 0) * M;
      const near = (['footL', 'footR', 'toeL', 'toeR'] as const).map((j) => placeOf(s, j)).filter((p) => Math.abs(p.x - x) < 0.25 && p.y < 0.15);
      expect(near.length, m.id).toBeGreaterThan(0);
    }
  });

  it('show a leap in the air as a flight: the body turns, and then it lies flat over the target', () => {
    const m = moveById('tumbling-crag-m');
    const jumpFrame = m.selfMotion.find((s) => s.vy > 0)?.fromFrame ?? 0;
    const height = (frame: number, j: Joint): number => poseOf(inMove(m, frame), ctx).pos[j].y;
    expect(range(jumpFrame, m.startup).some((f) => height(f, 'head') < height(f, 'hips'))).toBe(true);
    for (const f of range(m.startup + 1, m.startup + m.active)) {
      expect(Math.abs(height(f, 'chest') - height(f, 'hips')), `frame ${f}`).toBeLessThan(0.15);
    }
  });

  it('keep the near hand at the target for the hold of the throw, where the core puts the target', () => {
    const m = moveById('quarry-toss');
    let state = newGame();
    const [player, dummy] = state.fighters;
    if (!player || !dummy) throw new Error('no fighters');
    dummy.pos.x = player.pos.x + 7000;
    const press: Command = { kind: 'input', fighter: PLAYER, x: 0, z: 0, buttons: buttonBit('lp') | buttonBit('lk') };
    let held = 0;
    for (const tick of range(1, 60)) {
      state = step(state, tick === 1 ? [press] : [], ctx).state;
      const [attacker, target] = [state.fighters[PLAYER], state.fighters[DUMMY]];
      if (target?.status !== 'thrown' || !attacker) continue;
      held++;
      // In the last ticks of the hold, the arms push the target away.
      if (held > (m.grab?.holdTicks ?? 0) - TOSS_TICKS) continue;
      const hand = placeOf(poseOf(attacker, ctx), 'handEndR');
      expect(Math.abs(hand.x - (target.pos.x - attacker.pos.x) * attacker.facing * M), `tick ${tick}`).toBeLessThan(0.4);
      expect(hand.y, `tick ${tick}`).toBeGreaterThan(1);
    }
    expect(held).toBeGreaterThanOrEqual(m.grab?.holdTicks ?? Infinity);
  });
});
