// The step context: the content with lookup tables. Lead-owned (M2 contract).

import type { ContentBundle, FighterMovement, Grab, Move, MoveGroup } from '../content/schema.ts';
import type { FighterState, StepContext } from './contracts/types.ts';

/** The input priority of the move groups (GDD, section 7). A two-button throw wins over the normals of its buttons. */
const GROUP_ORDER: readonly MoveGroup[] = ['hyper', 'special', 'throw', 'command', 'normal'];

/**
 * The place of a move in the input priority. In its group, a move from a run and a move that needs a form come first. A normal from a
 * run comes with the command normals: forward is held in a run, so a command normal with "forward" would always win over it.
 */
function priorityOf(m: Move): number {
  const group = m.onlyFrom && m.group === 'normal' ? 'command' : m.group;
  return 2 * GROUP_ORDER.indexOf(group) + (m.onlyFrom || m.form?.needs ? 0 : 1);
}

export function makeContext(content: ContentBundle): StepContext {
  const moveById = new Map(content.moves.map((m) => [m.id, m]));
  const movesByStyle = new Map<string, readonly Move[]>();
  for (const style of content.styles) {
    const moves = style.moves.map((id) => moveById.get(id)).filter((m): m is Move => m !== undefined);
    // A stable sort: inside one group, the order of the style list stays.
    movesByStyle.set(style.id, [...moves].sort((a, b) => priorityOf(a) - priorityOf(b)));
  }
  const shared = content.rules.movement;
  return {
    content,
    moveById,
    styleById: new Map(content.styles.map((s) => [s.id, s])),
    fighterById: new Map(content.fighters.map((f) => [f.id, f])),
    movementByFighter: new Map(content.fighters.map((f) => [f.id, f.movement ? ({ ...shared, ...f.movement } as FighterMovement) : shared])),
    movesByStyle,
  };
}

/** The movement values of a fighter: `rules.movement` with its own values. The core reads every movement value here. */
export function movementOf(f: Pick<FighterState, 'fighterId'>, ctx: StepContext): FighterMovement {
  const movement = ctx.movementByFighter.get(f.fighterId);
  if (!movement) throw new Error(`unknown fighter "${f.fighterId}"`);
  return movement;
}

/** True: the fighter runs. A run is the dash of a fighter with `movement.run`. */
export function isRunning(f: FighterState, ctx: StepContext): boolean {
  return f.status === 'dash' && movementOf(f, ctx).run !== undefined;
}

/** A grab with the move that it belongs to. */
export interface Hold {
  readonly move: Move;
  readonly grab: Grab;
}

/** The grab that holds this fighter, or null. */
export function holdOf(f: FighterState, ctx: StepContext): Hold | null {
  const move = f.status === 'thrown' ? ctx.content.moves[f.heldMove] : undefined;
  return move?.grab ? { move, grab: move.grab } : null;
}

/** False: a grab hides the fighter for its hold (`grab.hide`). Then no box touches it, and the shell does not show it. */
export function hasBody(f: FighterState, ctx: StepContext): boolean {
  return holdOf(f, ctx)?.grab.hide !== true;
}
