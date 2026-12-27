// The step context: the content with lookup tables. Lead-owned (M2 contract).

import type { ContentBundle, Move, MoveGroup } from '../content/schema.ts';
import type { StepContext } from './contracts/types.ts';

/** The input priority of the move groups (GDD, section 7). A two-button throw wins over the normals of its buttons. */
const GROUP_ORDER: readonly MoveGroup[] = ['hyper', 'special', 'throw', 'command', 'normal'];

export function makeContext(content: ContentBundle): StepContext {
  const moveById = new Map(content.moves.map((m) => [m.id, m]));
  const movesByStyle = new Map<string, readonly Move[]>();
  for (const style of content.styles) {
    const moves = style.moves.map((id) => moveById.get(id)).filter((m): m is Move => m !== undefined);
    // A stable sort: inside one group, the order of the style list stays.
    movesByStyle.set(style.id, [...moves].sort((a, b) => GROUP_ORDER.indexOf(a.group) - GROUP_ORDER.indexOf(b.group)));
  }
  return {
    content,
    moveById,
    styleById: new Map(content.styles.map((s) => [s.id, s])),
    fighterById: new Map(content.fighters.map((f) => [f.id, f])),
    movesByStyle,
  };
}
