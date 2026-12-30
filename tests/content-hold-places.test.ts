// The hold place of each grab (GDD, section 7, "Grabs"). A held target stands in front of its attacker, and not in it.
// The table is a copy of the design, and not of content/moves.json.

import { describe, expect, it } from 'vitest';
import type { FighterDef, Move } from '../src/content/schema.ts';
import { createGame, DUMMY, hurtBox, PLAYER, step, type FighterState, type GameState } from '../src/core/index.ts';
import { loadContext } from './helpers/context.ts';

const ctx = loadContext();
const { fighters, moves, styles } = ctx.content;

/** The hold places of task 0622: the move, then x and y in tenths of a millimetre. Each pull takes 4 ticks. */
const PLACES: readonly (readonly [string, number, number])[] = [
  ['scruff-toss', 6000, 0],
  ['quarry-toss', 6000, 0],
  ['windthrow', 6000, 0],
  ['nightfall-toss', 6000, 0],
  ['static-hurl', 6000, 0],
  ['deadfall-drop-l', 6000, 2000],
  ['deadfall-drop-m', 6000, 2000],
  ['deadfall-drop-h', 6000, 2000],
  ['salmon-scoop-l', 6000, 0],
  ['salmon-scoop-m', 6000, 0],
  ['salmon-scoop-h', 6000, 0],
];

function move(id: string): Move {
  const m = ctx.moveById.get(id);
  if (!m) throw new Error(`no move "${id}"`);
  return m;
}

const biped = (type: FighterDef['bodyType']): string => {
  const f = fighters.find((o) => o.bodyPlan === 'biped' && o.bodyType === type);
  if (!f) throw new Error(`no ${type} biped`);
  return f.id;
};

function pair(state: GameState): [FighterState, FighterState] {
  const [attacker, target] = [state.fighters[PLAYER], state.fighters[DUMMY]];
  if (!attacker || !target) throw new Error('no fighters');
  return [attacker, target];
}

/** Plays a grab in the core. Gives the gap between the two body boxes on each tick of the hold after the pull. */
function gapsOf(m: Move, attackerId: string, targetId: string, distance: number): number[] {
  let state = createGame({ seed: 1, playerFighter: attackerId, dummyFighter: targetId }, ctx);
  const [player, dummy] = pair(state);
  dummy.pos.x = player.pos.x + player.facing * distance;
  dummy.pos.z = player.pos.z;
  Object.assign(player, {
    status: 'move', statusTicks: m.startup, move: { moveId: m.id, frame: m.startup, result: 'whiff', hitLog: [], landedAtFrame: 0, armorLeft: 0, buttons: [], openGroups: [] },
  });
  const { holdTicks = 0, pull } = m.grab ?? {};
  const gaps: number[] = [];
  for (let i = 0; i < 100; i++) {
    state = step(state, [], ctx).state;
    const [attacker, target] = pair(state);
    if (target.status !== 'thrown' || holdTicks - target.ticksLeft < (pull?.ticks ?? 0)) continue;
    const [a, b] = [hurtBox(attacker, ctx), hurtBox(target, ctx)];
    gaps.push(attacker.facing === 1 ? b.x0 - a.x1 : a.x0 - b.x1);
  }
  return gaps;
}

describe('the hold place of each grab', () => {
  it('each grab has a pull, or it hides its target', () => {
    const grabs = moves.filter((m) => m.grab);
    expect(grabs.length).toBeGreaterThan(PLACES.length);
    expect(grabs.filter((m) => !m.grab?.pull && !m.grab?.hide).map((m) => m.id)).toEqual([]);
  });

  it.each(PLACES)('%s has the hold place of the design', (id, x, y) => {
    expect(move(id).grab?.pull).toEqual({ ticks: 4, x, y });
  });

  const cases = PLACES.flatMap(([id]) => {
    const style = styles.find((s) => s.moves.includes(id));
    return fighters.filter((f) => f.styleId === style?.id).map((f) => ({ id, attacker: f.id }));
  });

  it('has an attacker for each of these grabs', () => {
    expect(new Set(cases.map((c) => c.id)).size).toBe(PLACES.length);
  });

  for (const type of ['normal', 'large'] as const) {
    it.each(cases)(`$id of $attacker: after the pull, its body box does not go into the one of a ${type} biped`, ({ id, attacker }) => {
      const m = move(id);
      // A near target, which the pull sends away, and one near the end of the range, which the pull brings in.
      for (const distance of [5000, (m.grab?.rangeTmm ?? 0) - 200]) {
        const gaps = gapsOf(m, attacker, biped(type), distance);
        expect(gaps.length, `${distance}`).toBeGreaterThan(5);
        expect(Math.min(...gaps), `${distance}`).toBeGreaterThanOrEqual(0);
      }
    });
  }
});
