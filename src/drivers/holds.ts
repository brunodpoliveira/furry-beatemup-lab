// The checks of the holds of a style, and the list of the things that the data of a style does not permit (task 0412).
// All of it reads the content data. No check knows a move, a style or a fighter.

import type { Grab, Move } from '../content/schema.ts';
import { DUMMY, mulPermille, PLAYER, type FighterStatus, type GameEvent, type TimedCommand } from '../core/index.ts';
import { withoutParts } from './combos.ts';

/**
 * A thing that a scenario asks for, and that the content does not permit. The check then asks that it does not come.
 * So a later change of the content makes the check fail, and the entry goes away.
 * `what` is one of the names of `needNames`.
 */
export interface CannotDo {
  readonly what: string;
  /** The frame numbers and the rule that stop it. */
  readonly cause: string;
}

export const GROUND_COMBO = 'ground-combo';
export const AIR_COMBO = 'air-combo';
/** The two forms that take the place of a ground combo that cannot come. */
export const LONG_CHAIN = 'long-chain';
export const SHORT_HYPER = 'short-hyper';
export const hitOf = (m: Move): string => `hit:${m.id}`;
export const holdOf = (m: Move): string => `hold:${m.id}`;
export const rangeOf = (m: Move): string => `range:${m.id}`;

/** The names that a list of `CannotDo` can use for these moves. */
export function needNames(moves: readonly Move[]): string[] {
  return [GROUND_COMBO, AIR_COMBO, LONG_CHAIN, SHORT_HYPER, ...moves.map(hitOf), ...moves.filter((m) => m.grab).flatMap((m) => [holdOf(m), rangeOf(m)])];
}

/** The failures of one thing that a run must show, or that it must not show because `cannot` names it. */
export function need(what: string, came: boolean, failure: string, cannot: readonly CannotDo[]): string[] {
  const entry = cannot.find((c) => c.what === what);
  if (!entry) return came ? [] : [failure];
  return came ? [`${what} came, and the list of the scenario says that it cannot. Remove the entry: ${entry.cause}`] : [];
}

/** An entry with a wrong name would never fail, so it is a failure itself. */
export function checkCannotNames(moves: readonly Move[], cannot: readonly CannotDo[]): string[] {
  const names = new Set(needNames(moves));
  return cannot.filter((c) => !names.has(c.what)).map((c) => `the list of the scenario names "${c.what}", and the check does not ask for it`);
}

const ENDS = ['slam', 'release', 'pin', 'throw'] as const;
/** The status of the target from the tick of the end. */
const STATUS_AFTER: Readonly<Record<(typeof ENDS)[number], FighterStatus>> = {
  slam: 'launched', throw: 'launched', release: 'hitstun', pin: 'knockdown',
};

/**
 * Each hold of the player equals its data: the hide flag, the ticks of its hits, the tick and the kind of its end,
 * and what the end does to the target. Each move with grab data has one hold or more.
 */
export function checkHolds(events: readonly GameEvent[], moves: readonly Move[], cannot: readonly CannotDo[] = []): string[] {
  return moves.flatMap((m) => {
    if (!m.grab) return [];
    const { grab } = m;
    const starts = events.filter((e) => e.name === 'grab_connected' && isGrabOf(e, m));
    return [
      ...need(holdOf(m), starts.length > 0, `${m.id}: no hold`, cannot),
      ...starts.flatMap((start) => holdFaults(events, m, grab, start).map((f) => `${m.id}: the hold at tick ${start.time} ${f}`)),
    ];
  });
}

function isGrabOf(e: GameEvent, m: Move): boolean {
  return e.detail.attacker === PLAYER && e.detail.moveId === m.id;
}

function holdFaults(events: readonly GameEvent[], m: Move, grab: Grab, start: GameEvent): string[] {
  const faults: string[] = [];
  // After "on hit, grab", the hold starts after the hit stop of the strike.
  const strike = events.find((e) => e.name === 'hit' && e.time === start.time && isGrabOf(e, m));
  const from = start.time + Number(strike?.detail.hitStop ?? 0);
  const end = events.find((e) => e.name === 'grab_ended' && e.time >= start.time && isGrabOf(e, m));
  if (!end) return ['has no end'];

  const kind = ENDS.find((k) => grab[k] !== undefined);
  if (end.detail.end !== kind) faults.push(`ends with ${end.detail.end}, the data has ${kind}`);
  if (end.time !== from + grab.holdTicks + 1) faults.push(`ends after ${end.time - from - 1} ticks, the data has ${grab.holdTicks}`);
  const hide = grab.hide ?? false;
  if (start.detail.hide !== hide || end.detail.hide !== hide) faults.push(`has a wrong hide flag, the data has ${hide}`);

  const ticks = events
    .filter((e) => e.name === 'hit' && e.detail.hold === true && isGrabOf(e, m) && e.time >= start.time && e.time <= end.time)
    .map((e) => e.time - from);
  const { count, firstTick, gapTicks } = grab.holdHits ?? { count: 0, firstTick: 0, gapTicks: 0 };
  const wanted = Array.from({ length: count }, (_, i) => firstTick + i * gapTicks);
  if (ticks.join() !== wanted.join()) faults.push(`has hits on the hold ticks [${ticks.join()}], the data has [${wanted.join()}]`);

  const after = kind && STATUS_AFTER[kind];
  if (!events.some((e) => e.name === 'status_changed' && e.time === end.time && e.detail.fighter === DUMMY && e.detail.to === after)) {
    faults.push(`does not leave the target in ${after}`);
  }
  // A slam from the floor bounces on the tick of its end, so the order of the events counts, not the tick.
  if (kind === 'slam' && !events.slice(events.indexOf(end)).some((e) => e.name === 'bounced' && e.detail.fighter === DUMMY && e.detail.by === PLAYER)) {
    faults.push('has no bounce after the slam');
  }
  return faults;
}

/** The numbers of the room that `checkRange` needs. */
export interface StartData {
  /** The distance between the two start points. */
  readonly startGapTmm: number;
  /** The walk speed of the player along the stage, at the mass step of its start points. */
  readonly walkSpeedX: number;
  /** The scale of the grab box of the player (`massScale` of the core) at its start points. Each reset gives these points. Default: 1000. */
  readonly grabScalePermille?: number;
}

/** True: the grab reaches the target from the start point, with no walk. `scalePermille` is the scale of its grab box. */
export function reachesFromStart(m: Move, startGapTmm: number, scalePermille: number): boolean {
  return m.type === 'grab' && mulPermille(m.grab?.rangeTmm ?? 0, scalePermille) >= startGapTmm;
}

/**
 * True: event `i` starts the move of the first button of a pair, and the move of the two buttons replaces it on this tick.
 * It played some startup frames only, so it is a part of the input.
 */
function isReplacedAt(events: readonly GameEvent[], i: number, tick: number): boolean {
  const end = events.slice(i + 1).find((e) => e.name === 'move_ended' && e.detail.fighter === events[i]?.detail.fighter);
  return end?.time === tick && end.detail.reason === 'replace';
}

/**
 * Each grab that reaches the start gap takes a target from farther away than each throw of the style can.
 * No event tells a distance, so this uses the smallest one that is possible: the start gap without the ticks of the walk.
 */
export function checkRange(
  { events, inputs }: { readonly events: readonly GameEvent[]; readonly inputs: readonly TimedCommand[] },
  moves: readonly Move[], { startGapTmm, walkSpeedX, grabScalePermille = 1000 }: StartData, cannot: readonly CannotDo[] = [],
): string[] {
  const throwRange = Math.max(0, ...moves.filter((m) => m.group === 'throw').map((m) => mulPermille(m.grab?.rangeTmm ?? 0, grabScalePermille)));
  /** The smallest distance at a tick, or 0 when a dash or a hit makes it unknown. */
  const distanceAt = (tick: number): number => {
    const reset = events.findLast((e) => e.name === 'training_reset' && e.detail.cause === 'command' && e.time <= tick);
    if (!reset) return 0;
    const moved = events.some((e, i) => e.time >= reset.time && e.time < tick
      && (e.name === 'dash_started' || e.name === 'jumped' || (e.name === 'move_started' && !isReplacedAt(events, i, tick))));
    if (moved) return 0;
    let walk = 0;
    let since = reset.time;
    let x = 0;
    for (const { tick: at, command } of inputs) {
      if (command.kind !== 'input' || at < reset.time || at > tick) continue;
      if (x !== 0) walk += at - since;
      since = at;
      x = command.x;
    }
    if (x !== 0) walk += tick - since;
    return startGapTmm - walk * walkSpeedX;
  };
  return withoutParts(moves).filter((m) => reachesFromStart(m, startGapTmm, grabScalePermille)).flatMap((m) => {
    const far = events.some((e, i) => {
      if (e.name !== 'move_started' || e.detail.fighter !== PLAYER || e.detail.moveId !== m.id) return false;
      const end = events.slice(i + 1).find((x) => (x.name === 'grab_connected' || x.name === 'grab_missed' || x.name === 'move_ended') && x.detail.moveId === m.id);
      return end?.name === 'grab_connected' && distanceAt(e.time) > throwRange;
    });
    return need(rangeOf(m), far, `${m.id}: no grab from farther than the range of the throw, ${throwRange}`, cannot);
  });
}
