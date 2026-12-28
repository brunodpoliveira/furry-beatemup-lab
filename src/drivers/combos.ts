// The forms of the ground combo that the data of a style permits. A chain, a special and the hyper are one status `move` with no
// break, and the judge gives a status a cap. A style with a long hyper then shows its combo in two parts.
// No function knows a move, a style or a fighter.

import type { Move, Rules } from '../content/schema.ts';

/** The normals of the full form and of the long chain. */
export const CHAIN = 3;
/** The latest press inside a combo comes this many ticks after the first possible tick. */
const LATE = 1;
/** Ticks left under the cap. */
const ROOM = 1;

/** The ticks from the start of a move to its first cancel, when it hits on its first active frame. A projectile does not stop its owner. */
export function cancelTicks(m: Move, rules: Rules): number {
  return m.startup + 1 + (m.projectile ? 0 : rules.hit.hitStop[m.strength]);
}

/** The ticks of a whole move when each of its hits touches: the freeze, the frames and the hit stops. */
export function fullTicks(m: Move, rules: Rules): number {
  return m.freezeTicks + m.startup + m.active + m.recovery + m.hits.length * rules.hit.hitStop[m.strength];
}

function firstHit(m: Move): { readonly hitStun: number; readonly launch: unknown; readonly knockdown: boolean } | undefined {
  return m.hits[0] ?? m.projectile?.hit ?? m.beam?.hit;
}

/** True: the first hit leaves the target on its feet, so the next move of the combo can hit it. */
function keepsStanding(m: Move): boolean {
  const hit = firstHit(m);
  return hit !== undefined && !hit.knockdown && !hit.launch;
}

function cancelsInto(m: Move, into: Move['cancels'][number]['into']): boolean {
  return m.cancels.some((c) => c.into === into && c.on.includes('hit'));
}

const groundNormals = (moves: readonly Move[]): Move[] => moves
  .filter((m) => m.group === 'normal' && m.stance === 'ground' && m.onlyFrom === undefined)
  .sort((a, b) => (a.chainStep ?? 0) - (b.chainStep ?? 0));

/** The hypers that a cancel can start. A grab never comes from a cancel. */
export function comboHypers(moves: readonly Move[]): Move[] {
  return moves.filter((m) => m.group === 'hyper' && m.type !== 'grab');
}

/** The specials of the full form: the chain goes into them, and they go into the hyper. */
export function linkSpecials(moves: readonly Move[]): Move[] {
  return moves.filter((m) => m.group === 'special' && (m.type === 'projectile' || m.input.motion === 'qcb')
    && m.stance === 'ground' && keepsStanding(m) && cancelsInto(m, 'hyper'));
}

const sum = (list: readonly number[]): number => list.reduce((a, b) => a + b, 0);

/** The ticks of a combo that ends with the hyper, with the latest presses. */
export function comboTicks(links: readonly Move[], hyper: Move, rules: Rules): number {
  return sum(links.map((m) => cancelTicks(m, rules) + LATE)) + fullTicks(hyper, rules);
}

/** True: a chain of 3 normals, a special and the hyper fit under the cap, and the data has all of them. */
export function fullFormFits(moves: readonly Move[], rules: Rules, cap: number): boolean {
  const quick = (list: readonly Move[]): Move[] => [...list].sort((a, b) => cancelTicks(a, rules) - cancelTicks(b, rules));
  const [special] = quick(linkSpecials(moves));
  const [hyper] = comboHypers(moves);
  const chain = quick(groundNormals(moves)).slice(0, CHAIN);
  return special !== undefined && hyper !== undefined && chain.length === CHAIN && comboTicks([...chain, special], hyper, rules) <= cap;
}

/** The two moves that end the long chain: a heavy normal, and a special that starts before the hit stun of that normal ends. */
export function chainEnds(moves: readonly Move[]): { readonly normal: Move; readonly special: Move }[] {
  const heavy = groundNormals(moves).filter((m) => m.strength === 'heavy' && cancelsInto(m, 'special'));
  const specials = moves.filter((m) => m.group === 'special' && m.stance === 'ground' && m.input.motion !== 'charge'
    && firstHit(m) !== undefined);
  return heavy.flatMap((normal) => specials
    .filter((special) => special.startup + 1 + 2 * LATE <= (firstHit(normal)?.hitStun ?? 0))
    .map((special) => ({ normal, special })));
}

/** The longest short form under the cap: some quick normals, one special when the time permits it, and the hyper. */
export interface ShortForm {
  readonly normals: readonly Move[];
  readonly special: Move | null;
  readonly hyper: Move;
}

export function shortForm(moves: readonly Move[], rules: Rules, cap: number): ShortForm | null {
  const [hyper] = comboHypers(moves);
  if (!hyper) return null;
  const links = moves.filter((m) => m.group === 'special' && m.stance === 'ground' && m.type !== 'beam' && keepsStanding(m) && cancelsInto(m, 'hyper'))
    .sort((a, b) => cancelTicks(a, rules) - cancelTicks(b, rules));
  const fits = (list: readonly Move[]): boolean => comboTicks(list, hyper, rules) + ROOM <= cap;
  const chainInto = (into: 'special' | 'hyper', after: readonly Move[]): Move[] => {
    const chain: Move[] = [];
    for (const m of groundNormals(moves).filter((n) => cancelsInto(n, into))) {
      if (chain.length < CHAIN && fits([...chain, m, ...after])) chain.push(m);
    }
    return chain;
  };
  const special = links.find((s) => chainInto('special', [s]).length > 0) ?? null;
  const normals = special ? chainInto('special', [special]) : chainInto('hyper', []);
  return normals.length > 0 ? { normals, special, hyper } : null;
}
