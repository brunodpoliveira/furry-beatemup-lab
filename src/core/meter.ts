// The meter that a hit gives, and the drain (GDD, section 7: "Meter" and "The drain").

import type { Move } from '../content/schema.ts';
import type { GameEvent } from './contracts/events.ts';
import type { FighterState, GameState, StepContext } from './contracts/types.ts';
import { emit } from './emit.ts';
import { mulPermille } from './geometry.ts';

/** One hit with no guard of a move with `drain` data. `damage` is its damage after the damage scale of the combo. */
export interface DrainHit {
  readonly attacker: FighterState;
  readonly target: FighterState;
  readonly move: Move;
  readonly damage: number;
}

/** Gives points to the fighter, up to the full meter. */
export function gainMeter(
  state: GameState, f: FighterState, points: number, cause: 'hit' | 'guard' | 'drain', ctx: StepContext, events: GameEvent[],
): void {
  const { bars, barPoints } = ctx.content.rules.meter;
  const from = f.meter;
  f.meter = Math.min(from + points, bars * barPoints);
  if (f.meter !== from) emit(state, events, 'meter_changed', { fighter: f.id, from, to: f.meter, cause });
}

/**
 * Does the drains of hits that came at the same time. The caller applied all these hits before.
 * All targets lose their points before an attacker gets some. So when two fighters drain each other on one tick, no place in
 * `state.fighters` has an advantage. A target loses its points also when the meter of the attacker is full.
 */
export function drainTick(state: GameState, hits: readonly DrainHit[], ctx: StepContext, events: GameEvent[]): void {
  const taken = hits.map(({ attacker, target, move, damage }) => {
    const { healPermille = 0, meter = 0 } = move.drain ?? {};
    const full = ctx.fighterById.get(attacker.fighterId)?.health ?? attacker.health;
    const health = Math.min(mulPermille(damage, healPermille), full - attacker.health);
    attacker.health += health;
    const from = target.meter;
    const points = Math.min(meter, from);
    target.meter -= points;
    if (health > 0 || points > 0) {
      emit(state, events, 'drained', { attacker: attacker.id, target: target.id, moveId: move.id, health, meter: points });
    }
    if (points > 0) emit(state, events, 'meter_changed', { fighter: target.id, from, to: target.meter, cause: 'drain' });
    return points;
  });
  hits.forEach(({ attacker }, i) => gainMeter(state, attacker, taken[i] ?? 0, 'drain', ctx, events));
}
