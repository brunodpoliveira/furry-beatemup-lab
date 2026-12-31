// The forms of the ground combo that the data of a style permits, and the time of a whole move with all its parts.
// The word "form" has two meanings here. `FullForm` and `ShortForm` are versions of the ground combo. A form of a style is a pose that
// a move leaves its fighter in (`form.gives`). The names for the second meaning are follow, flow and way.
// A chain, a special and the hyper are one status `move` with no break, and the judge gives a status a cap. A style with no hyper
// that is short enough then shows its combo in two parts.
// No function knows a move, a style or a fighter.

import type { Move, Rules } from '../content/schema.ts';
import { motionOn, mulPermille } from '../core/index.ts';

/** The normals of the full form and of the long chain. */
export const CHAIN = 3;
/** The latest press inside a combo comes this many ticks after the first possible tick. */
const LATE = 1;
/** The last button of a move with two or more buttons comes at most this many ticks after its first one. */
export const MAX_LATE_TICKS = 2;
/** Ticks left under the cap. */
const ROOM = 1;
/** No leap lasts this long. It stops the count for a move that never lands. */
const LEAP_CAP = 600;

const sum = (list: readonly number[]): number => list.reduce((a, b) => a + b, 0);

// --- the parts of a series --------------------------------------------------------------------------------------

/** True: only a link starts this move, so no input does. It is a part of a series. */
export function isPart(m: Move): boolean {
  return m.onlyFrom === 'link';
}

/** The moves that a player can start: all but the parts of a series. */
export function withoutParts(moves: readonly Move[]): Move[] {
  return moves.filter((m) => !isPart(m));
}

/** The move and each part that its links start, in order. `moves` must hold the parts. A move with no link is alone. */
export function seriesOf(head: Move, moves: readonly Move[]): Move[] {
  const series = [head];
  for (let { link } = head; link; link = series.at(-1)?.link) {
    const { to } = link;
    const part = moves.find((m) => m.id === to);
    if (!part || series.includes(part)) throw new Error(`the series of "${head.id}" has no new part "${to}"`);
    series.push(part);
  }
  return series;
}

// --- the follow moves -------------------------------------------------------------------------------------------

/** True: the move starts only in a form of its style. A free fighter cannot start it, and no cancel can. */
export function isFollow(m: Move): boolean {
  return m.form?.needs !== undefined;
}

/** The moves that the input of a free fighter can start: no part of a series, and no follow move. */
export function freeStarts(moves: readonly Move[]): Move[] {
  return withoutParts(moves).filter((m) => !isFollow(m));
}

/**
 * The shortest ways of a free fighter into the form that a follow move needs. Each way is a list of moves that give a form, in order,
 * and none of them costs meter. A flow uses each form one time, so no way has a form two times. Empty: `moves` has no such way.
 */
export function waysInto(m: Move, moves: readonly Move[]): Move[][] {
  const givers = withoutParts(moves).filter((x) => x.form?.gives !== undefined && x.meterCost === 0);
  const endOf = (way: readonly Move[]): string | undefined => way.at(-1)?.form?.gives;
  let ways = givers.filter((x) => !isFollow(x)).map((x) => [x]);
  while (ways.length > 0) {
    const found = ways.filter((way) => endOf(way) === m.form?.needs);
    if (found.length > 0) return found;
    ways = ways.flatMap((way) => givers
      .filter((x) => x.form?.needs === endOf(way) && !way.some((used) => used.form?.gives === x.form?.gives))
      .map((x) => [...way, x]));
  }
  return [];
}

/** The ticks from the start of a move to the first tick that can take a follow move of its form, when each of its hits touches. */
export function followTicks(m: Move, rules: Rules): number {
  return (m.form?.fromFrame ?? 0) + m.hits.length * rules.hit.hitStop[m.strength];
}

// --- the time of a move -----------------------------------------------------------------------------------------

/** The ticks from the start of a move to its first cancel, when it hits on its first active frame. A projectile does not stop its owner. */
export function cancelTicks(m: Move, rules: Rules): number {
  return m.startup + 1 + (m.projectile ? 0 : rules.hit.hitStop[m.strength]);
}

/**
 * The most ticks of a whole move when each of its hits touches: the freeze, the frames, the hit stops, the hold that the attacker
 * waits for, the air time of a leap, and each part of its series. The real time is never longer, when nobody hits the fighter.
 * `moves` are the moves of the style. A move with a link needs them.
 */
export function fullTicks(m: Move, rules: Rules, moves: readonly Move[] = []): number {
  return sum(seriesOf(m, moves).map((part) => {
    const hold = part.grab?.attackerWaits ? part.grab.holdTicks : 0;
    return part.freezeTicks + frameTicks(part, rules) + hold + part.hits.length * rules.hit.hitStop[part.strength];
  }));
}

/** The frames of a move. A leap from the floor that ends on its landing has the frames up to the landing, and then its recovery. */
function frameTicks(m: Move, rules: Rules): number {
  const landing = m.endsOnLanding && m.stance === 'ground' ? landingFrame(m, rules) : null;
  // The landing tick plays one frame after the landing, also when the recovery has none.
  return landing === null ? m.startup + m.active + m.recovery : landing + Math.max(m.recovery, 1);
}

/**
 * The last frame that a leap can play before it lands, or null when it does not leave the floor. It uses the steps of the core.
 * A hit on a target in the air makes the fighter hang (`rules.hit.hang`), and nobody knows on which frame that comes. So this
 * follows one body for each frame with a hit, from the highest place that a body can have there. The last landing counts.
 */
function landingFrame(m: Move, { movement: { gravity }, hit: { hang } }: Rules): number | null {
  let bodies: { y: number; vy: number; hang: number }[] = [];
  let landing: number | null = null;
  for (let frame = 1; frame <= LEAP_CAP; frame++) {
    for (const b of bodies) {
      const fall = b.hang > 0 ? mulPermille(gravity, hang.gravityPermille) : gravity;
      b.hang = Math.max(b.hang - 1, 0);
      b.y += b.vy - (fall >> 1);
      b.vy -= fall;
    }
    const flying = bodies.filter((b) => b.y > 0 || b.vy >= 0);
    if (flying.length < bodies.length) landing = frame - 1;
    if (flying.length === 0 && landing !== null) return landing;
    bodies = flying;

    const motion = motionOn(m, frame);
    if (motion && motion.vy !== 0 && frame === motion.fromFrame) {
      const { vy } = motion;
      bodies = bodies.length > 0 ? bodies.map((b) => ({ ...b, vy })) : [{ y: 0, vy, hang: 0 }];
    }
    if (m.warp?.frame === frame && (m.warp.y > 0 || bodies.length > 0)) {
      bodies = [{ y: Math.max(0, ...bodies.map((b) => b.y)) + m.warp.y, vy: 0, hang: 0 }];
    }
    if (hang.ticks > 0 && bodies.length > 0 && m.hits.some((h) => frame >= h.fromFrame && frame <= h.toFrame)) {
      bodies.push({ y: Math.max(...bodies.map((b) => b.y)), vy: hang.speedY, hang: hang.ticks });
    }
  }
  return landing;
}

// --- the forms of the combo -------------------------------------------------------------------------------------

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
  .filter((m) => m.group === 'normal' && m.stance === 'ground' && m.onlyFrom === undefined && !isFollow(m))
  .sort((a, b) => (a.chainStep ?? 0) - (b.chainStep ?? 0));

/** The hypers that a cancel can start. A grab never comes from a cancel, and only a link starts a part. */
export function comboHypers(moves: readonly Move[]): Move[] {
  return freeStarts(moves).filter((m) => m.group === 'hyper' && m.type !== 'grab');
}

/** The hypers for a combo, in the order of the style. The strengths of one hyper have one name, and they are one entry. */
function hyperChoices(moves: readonly Move[]): Move[][] {
  const hypers = comboHypers(moves);
  return [...new Set(hypers.map((m) => m.name))].map((name) => hypers.filter((m) => m.name === name));
}

/** The first hyper of the style that ends a combo of these moves under the cap, in each of its strengths. Empty: none fits. */
export function hypersThatFit(links: readonly Move[], moves: readonly Move[], rules: Rules, cap: number): Move[] {
  return hyperChoices(moves).find((choice) => choice.every((hyper) => comboTicks(links, hyper, rules, moves) <= cap)) ?? [];
}

/** The specials of the full form: the chain goes into them, and they go into the hyper. */
export function linkSpecials(moves: readonly Move[]): Move[] {
  return freeStarts(moves).filter((m) => m.group === 'special' && (m.type === 'projectile' || m.input.motion === 'qcb')
    && m.stance === 'ground' && keepsStanding(m) && cancelsInto(m, 'hyper'));
}

/** The most ticks that the last button of a move comes after the first tick that can take it. */
const lateOf = (m: Move): number => LATE + (m.input.buttons.length > 1 ? MAX_LATE_TICKS : 0);

/** The ticks of a combo that ends with the hyper, with the latest presses. `moves` are the moves of the style, for the parts of a series. */
export function comboTicks(links: readonly Move[], hyper: Move, rules: Rules, moves: readonly Move[] = []): number {
  // The status starts with the first move, so a late press of that one does not count.
  const late = links.length > 0 ? sum([...links.slice(1), hyper].map(lateOf)) : 0;
  return sum(links.map((m) => cancelTicks(m, rules))) + late + fullTicks(hyper, rules, moves);
}

/** The quickest full form: a chain of 3 normals, a special, and the first hyper that fits under the cap. */
export interface FullForm {
  /** The chain, in the order of its steps. */
  readonly chain: readonly Move[];
  readonly special: Move;
  /** The hyper in each of its strengths. */
  readonly hypers: readonly Move[];
}

/**
 * The quickest chain that goes into this special. A slow projectile needs the long hit stun of a heavy normal, and the others need
 * the short push of the lighter ones. Null: the style has too few normals.
 */
function quickChain(special: Move, moves: readonly Move[], rules: Rules): Move[] | null {
  const quick = (heavy: boolean, count: number): Move[] => groundNormals(moves).filter((m) => (m.strength === 'heavy') === heavy)
    .sort((a, b) => cancelTicks(a, rules) - cancelTicks(b, rules)).slice(0, count);
  const chain = special.type === 'projectile' ? [...quick(false, CHAIN - 1), ...quick(true, 1)] : quick(false, CHAIN);
  return chain.length === CHAIN ? groundNormals(chain) : null;
}

/** The quickest full form with one of these specials, or null when the data does not have all the parts or no hyper fits. */
export function fullForm(moves: readonly Move[], rules: Rules, cap: number, specials: readonly Move[] = linkSpecials(moves)): FullForm | null {
  for (const special of [...specials].sort((a, b) => cancelTicks(a, rules) - cancelTicks(b, rules))) {
    const chain = quickChain(special, moves, rules);
    const hypers = chain ? hypersThatFit([...chain, special], moves, rules, cap) : [];
    if (chain && hypers.length > 0) return { chain, special, hypers };
  }
  return null;
}

/** True: a chain of 3 normals, a special and a hyper fit under the cap, and the data has all of them. */
export function fullFormFits(moves: readonly Move[], rules: Rules, cap: number): boolean {
  return fullForm(moves, rules, cap) !== null;
}

/** The two moves that end the long chain: a heavy normal, and a special that starts before the hit stun of that normal ends. */
export function chainEnds(moves: readonly Move[]): { readonly normal: Move; readonly special: Move }[] {
  const heavy = groundNormals(moves).filter((m) => m.strength === 'heavy' && cancelsInto(m, 'special'));
  const specials = freeStarts(moves).filter((m) => m.group === 'special' && m.stance === 'ground' && m.input.motion !== 'charge'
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
  /** The hyper in each of its strengths. `hyper` is the first one. */
  readonly hypers: readonly Move[];
}

/** The short form with the first hyper of the style that fits under the cap after a normal, or null when none does. */
export function shortForm(moves: readonly Move[], rules: Rules, cap: number): ShortForm | null {
  const links = freeStarts(moves).filter((m) => m.group === 'special' && m.stance === 'ground' && m.type !== 'beam' && keepsStanding(m) && cancelsInto(m, 'hyper'))
    .sort((a, b) => cancelTicks(a, rules) - cancelTicks(b, rules));
  for (const hypers of hyperChoices(moves)) {
    const fits = (list: readonly Move[]): boolean => hypers.every((hyper) => comboTicks(list, hyper, rules, moves) + ROOM <= cap);
    const chainInto = (into: 'special' | 'hyper', after: readonly Move[]): Move[] => {
      const chain: Move[] = [];
      for (const m of groundNormals(moves).filter((n) => cancelsInto(n, into))) {
        if (chain.length < CHAIN && fits([...chain, m, ...after])) chain.push(m);
      }
      return chain;
    };
    const special = links.find((s) => chainInto('special', [s]).length > 0) ?? null;
    const normals = special ? chainInto('special', [special]) : chainInto('hyper', []);
    const [hyper] = hypers;
    if (hyper && normals.length > 0) return { normals, special, hyper, hypers };
  }
  return null;
}
