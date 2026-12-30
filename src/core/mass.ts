// The mass of a fighter: its points, its step, and what the step gives (GDD, section 7: "The mass").
// Proposal, not confirmed by Bruno. The state holds the points only. The step comes from the points and the data of the fighter.

import type { FighterDef, FighterMass } from '../content/schema.ts';
import type { GameEvent } from './contracts/events.ts';
import type { FighterState, GameState, StepContext } from './contracts/types.ts';
import { emit } from './emit.ts';
import { clamp } from './geometry.ts';

/** What changes the points: the end of a hold, the start of a move, a knockdown, or the command `set-mass`. */
export type MassCause = 'feed' | 'cost' | 'knockdown' | 'command';

/** The part of a fighter that the step reads. */
type MassHolder = Pick<FighterState, 'fighterId' | 'mass'>;

/** The points of a fighter at the start of a room. */
export function startMass(def: FighterDef): number {
  return def.mass?.start ?? 0;
}

/** The step at this number of points, from 1: the last one whose `from` is not above the points. The steps rise. */
function stepAt({ steps }: FighterMass, points: number): number {
  return Math.max(1, steps.filter((s) => s.from <= points).length);
}

function stepData(f: MassHolder, ctx: StepContext): FighterMass['steps'][number] | undefined {
  return ctx.fighterById.get(f.fighterId)?.mass?.steps[massStep(f, ctx) - 1];
}

/** The step of a fighter, from 1. A fighter with no mass data has the step 1. */
export function massStep(f: MassHolder, ctx: StepContext): number {
  const mass = ctx.fighterById.get(f.fighterId)?.mass;
  return mass ? stepAt(mass, f.mass) : 1;
}

/** The box scale of the step of a fighter, without the scale of the body type: `bodyScale` has the two. 1000 with no mass data. */
export function massScale(f: MassHolder, ctx: StepContext): number {
  return stepData(f, ctx)?.scalePermille ?? 1000;
}

/** The part of each ground speed at the step of a fighter. 1000 with no mass data. */
export function massSpeed(f: MassHolder, ctx: StepContext): number {
  return stepData(f, ctx)?.speedPermille ?? 1000;
}

/**
 * Gives the fighter `to` points, but not under 0 and not above its maximum. A change of 0 points gives no event. A fighter with no
 * mass data keeps its 0 points. `moveId` is the move of a feed or of a cost, or null.
 */
export function changeMass(
  state: GameState, f: FighterState, to: number, cause: MassCause, moveId: string | null, ctx: StepContext, events: GameEvent[],
): void {
  const mass = ctx.fighterById.get(f.fighterId)?.mass;
  if (!mass) return;
  const from = f.mass;
  f.mass = clamp(to, 0, mass.max);
  if (f.mass === from) return;
  emit(state, events, 'mass_changed', {
    fighter: f.id, from, to: f.mass, cause, stepFrom: stepAt(mass, from), stepTo: stepAt(mass, f.mass), moveId,
  });
}
