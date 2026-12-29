// The poses on twos (the look rule L21): a body shows a new pose on each second tick, and its place changes on each tick.
// Pure: it reads core states and counts core ticks. It decides no outcome, and the core does not know it.
// The rule is a proposal, not confirmed by Bruno.

import type { FighterState, GameState } from '../../core/index.ts';

/** A body shows a new pose after this number of ticks. */
export const POSE_TICKS = 2;

export interface PoseClock {
  /** Counts one tick. The page calls it for each tick, because one frame can have more than one tick. */
  note(state: GameState): void;
  /**
   * The state whose pose a fighter of `state` shows now. Its fighter `id` is at the place of now, and a body that it holds goes with it.
   * A state that `note` did not count shows its own pose. This function never changes the clock, so a page can draw another game.
   */
  shown(state: GameState, id: number): GameState;
}

/** What the clock knows of one fighter. */
interface Beat {
  /** The last state that it counted. */
  readonly last: GameState;
  /** The state of the pose that shows. */
  readonly pose: GameState;
  /** The ticks since the start of the move or the status. A tick in a hit stop or in a freeze does not count. */
  readonly age: number;
}

const heldBy = ({ fighters }: GameState, id: number): number => fighters.find((f) => f.heldBy === id)?.id ?? -1;

/** True: the fighter starts something new, so its pose shows at once and its ticks count from 0. */
function starts(last: GameState, was: FighterState, now: GameState, f: FighterState): boolean {
  return f.fighterId !== was.fighterId || f.status !== was.status || f.facing !== was.facing || f.statusTicks < was.statusTicks
    // A new move, the same move again, and the landing of a move.
    || f.move?.moveId !== was.move?.moveId || (f.move?.frame ?? 0) < (was.move?.frame ?? 0) || f.move?.landedAtFrame !== was.move?.landedAtFrame
    // The start and the end of a hold.
    || (f.waitTicks > 0) !== (was.waitTicks > 0) || heldBy(now, f.id) !== heldBy(last, f.id)
    // Each of these goes up only at a new start: a hit in a stun, a dash in the air, a jump in the air.
    || f.ticksLeft > was.ticksLeft || f.airDashTicks > was.airDashTicks || f.airJumpsUsed > was.airJumpsUsed;
}

/** True: the two are one fighter at one time. A page can draw a copy of the state, or a state of another game. */
const sameTime = (a: FighterState, b: FighterState): boolean =>
  a.fighterId === b.fighterId && a.status === b.status && a.move?.moveId === b.move?.moveId && a.move?.frame === b.move?.frame && a.statusTicks === b.statusTicks && a.ticksLeft === b.ticksLeft && a.waitTicks === b.waitTicks;

function nextBeat(beat: Beat | undefined, state: GameState, f: FighterState): Beat {
  const was = beat?.last.fighters[f.id];
  // Another tick than the next one: it is another game.
  if (!beat || !was || state.tick !== beat.last.tick + 1 || starts(beat.last, was, state, f)) return { last: state, pose: state, age: 0 };
  const stood = was.hitStop > 0 || beat.last.freeze > 0;
  const age = stood ? beat.age : beat.age + 1;
  // A hit shows at once for the attacker too. If not, the hit stop could hold the pose before the strike.
  const isNew = f.hitStop > was.hitStop || (!stood && age % POSE_TICKS === 0);
  return { last: state, pose: isNew ? state : beat.pose, age };
}

/** The held state, moved so that the fighter `id` is at its place in `state`. */
function movedTo(state: GameState, pose: GameState, id: number): GameState {
  const [to, from] = [state.fighters[id]?.pos, pose.fighters[id]?.pos];
  if (pose === state || !to || !from) return pose;
  const [x, y, z] = [to.x - from.x, to.y - from.y, to.z - from.z];
  return { ...pose, fighters: pose.fighters.map((f) => ({ ...f, pos: { x: f.pos.x + x, y: f.pos.y + y, z: f.pos.z + z } })) };
}

/** `on` is false: a body shows a new pose on each tick. */
export function createPoseClock(on: boolean): PoseClock {
  const beats = new Map<number, Beat>();
  return {
    note(state) {
      if (on) for (const f of state.fighters) beats.set(f.id, nextBeat(beats.get(f.id), state, f));
    },
    shown(state, id) {
      const [beat, f] = [beats.get(id), state.fighters[id]];
      const counted = beat?.last.fighters[id];
      return beat && f && counted && beat.last.tick === state.tick && sameTime(counted, f) ? movedTo(state, beat.pose, id) : state;
    },
  };
}
