// The clip formats, and the map from game time to the frame of a motion. Pure: no DOM and no Three.js.
// A move clip stores no frame numbers. Its parts stretch over the frame data of the move,
// so a change of the frame data keeps the pose in time with the rules (CLAUDE.md, rule 9).

import type { Move } from '../../content/schema.ts';
import type { FighterStatus } from '../../core/index.ts';
import type { Key, Motion, Pose } from '../rig/sampler.ts';

/** A key pose at a part of the way through its phase: 0 is the start, 1 is the end. `P` is the pose of the body plan. */
export interface PartKey<P = Pose> extends Omit<Key<P>, 'f'> {
  readonly at: number;
}
export type Part<P = Pose> = readonly [PartKey<P>, ...PartKey<P>[]];

/** A key pose with no time of its own. */
export type FreeKey<P = Pose> = Omit<Key<P>, 'f'>;

/** The poses of an attacker that waits for the hold of its grab (`grab.attackerWaits`). */
export interface HoldClip<P = Pose> {
  /** at 0: the tick that takes the target. at 1 would be the first `back` pose. */
  readonly grip: Part<P>;
  /**
   * One pair of poses for each hit of the hold, in this order, again and again.
   * `back` is half a gap before the hit. `strike` is on the tick of the hit.
   */
  readonly hits: readonly { readonly back: FreeKey<P>; readonly strike: FreeKey<P> }[];
  /** at 0 would be the last hit. at 1: the end of the hold. The recovery follows, so this is the last active pose. */
  readonly end: Part<P>;
  /**
   * The recovery after a hold, when it differs from the recovery after a miss. It starts from the last pose of `end`.
   * For a move that ends on landing, it is the fall after the hold. The landing then plays as after a miss.
   */
  readonly after?: Part<P>;
}

export interface MoveClip<P = Pose> {
  /** at 0: the pose before frame 1. at 1 would be the first active frame. */
  readonly startup: Part<P>;
  /**
   * at 0: the first active frame. at 1: the last active frame.
   * A move with more than one hit window plays `active` in each window.
   */
  readonly active: Part<P>;
  /**
   * The poses of the hit windows after the first, one part for each window, for a move with a pose of its own for each hit.
   * With more windows than parts, `active` comes again, and then these parts. So the clip does not depend on the number of hits.
   */
  readonly more?: readonly Part<P>[];
  /** The ticks of one round of `active`. With it, `active` plays again and again in the active frames: at 1 is the next round. */
  readonly round?: number;
  /** The last hit window, when it differs from the others. */
  readonly last?: Part<P>;
  /** The poses between two hit windows. */
  readonly between?: Part<P>;
  /** The hold of a grab. Without it, the attacker holds its last active pose. */
  readonly hold?: HoldClip<P>;
  /**
   * After the active frames, until the landing. Only for a move that ends on landing. The last pose holds.
   * With an air recovery, at 1 is the end of that recovery: the fighter is then free in the air.
   */
  readonly fall?: Part<P>;
  /** at 1: the first frame after the move. */
  readonly recovery: Part<P>;
}

/** Clips by move id. */
export type MoveClips<P = Pose> = Readonly<Partial<Record<string, MoveClip<P>>>>;

/** The ticks that the `fall` part takes with no air recovery. The last pose then holds until the landing. */
const FALL_TICKS = 10;
/** The ticks that a pinned body takes from the blow to the floor. */
const PIN_FALL_TICKS = 4;

/**
 * How a status clip gets its frame.
 * loop: `statusTicks`, again and again. elapsed: `statusTicks`, then the last key holds.
 * span: the clip stretches over the full time of the status in the rules. left: the last key is at 0 ticks left.
 * flight: the ticks of a jump, from the speed upward. So the apex pose is at the apex.
 */
export type Clock = 'loop' | 'elapsed' | 'span' | 'left' | 'flight';

export interface StatusClip<P = Pose> {
  readonly clock: Clock;
  readonly motion: Motion<P>;
}

/** The clips of a flight, by the way that the fighter moves: along its facing, then up or down. */
export type FlightClips<P = Pose> = Readonly<Record<'back' | 'still' | 'ahead', Readonly<Record<'down' | 'level' | 'up', StatusClip<P>>>>>;

/** The clips that every body plan has: one for each status, and one for each walk. */
export interface ClipSet<P = Pose> {
  readonly status: Readonly<Record<FighterStatus, StatusClip<P>>>;
  readonly walk: StatusClip<P>;
  readonly guardWalk: StatusClip<P>;
  readonly guardWalkBack: StatusClip<P>;
  /** The dash in the air, forward and back. Without them, it shows the clip of the status `air`. */
  readonly airDash?: StatusClip<P>;
  readonly airDashBack?: StatusClip<P>;
  /** The flight that a buff gives. Without it, a flight shows the clip of the status `air`. */
  readonly flight?: FlightClips<P>;
}

export const lastFrame = <P>(motion: Motion<P>): number => motion.keys.at(-1)?.f ?? 0;

/** A frame of a loop. The loop plays from its second round, so the tail also has frames before frame 0. */
export function loopFrame<P>(motion: Motion<P>, ticks: number): number {
  const length = lastFrame(motion) / 2;
  return length > 0 ? length + (ticks % length) : 0;
}

/** Makes a loop from the keys of one round. The last key is equal to the first key. */
export function loop<P>(name: string, keys: Motion<P>['keys']): Motion<P> {
  const length = keys.at(-1)?.f ?? 0;
  const again = keys.slice(1).map((k) => ({ ...k, f: k.f + length }));
  return { name, keys: [...keys, ...again] };
}

/** The same loop, back in time. */
export function reversed<P>(name: string, motion: Motion<P>): Motion<P> {
  const end = lastFrame(motion);
  const [first, ...rest] = [...motion.keys].reverse().map((k) => ({ ...k, f: end - k.f }));
  if (!first) throw new Error(`the motion "${motion.name}" has no key`);
  return { name, keys: [first, ...rest] };
}

/** The clips of a target in a pin. `fall` goes from the blow to the floor, with no bounce. `lie` holds the body there. */
export interface PinClips<P = Pose> {
  readonly fall: StatusClip<P>;
  readonly lie: StatusClip<P>;
}

/** Makes the clips of a pin from the first pose and the last pose of the knockdown. */
export function pinClips<P>({ status }: ClipSet<P>): PinClips<P> {
  const { name, keys } = status.knockdown.motion;
  const lying = keys.at(-1) ?? keys[0];
  return {
    fall: { clock: 'elapsed', motion: { name: `${name} in a pin`, keys: [{ ...keys[0], f: 0 }, { ...lying, f: PIN_FALL_TICKS, e: 'in' }] } },
    lie: { clock: 'elapsed', motion: { name: `${name} after a pin`, keys: [{ ...lying, f: 0 }] } },
  };
}

/** Puts the keys of a part on the frames `from` to `to`. A part of one frame keeps only its first key. */
function place<P>(part: Part<P>, from: number, to: number): Key<P>[] {
  const keys = to > from ? part : part.slice(0, 1);
  return keys.map(({ at, ...key }) => ({ ...key, f: from + at * (to - from) }));
}

interface FrameWindow {
  readonly from: number;
  readonly to: number;
}

/** The hit windows of a move with more than one. Otherwise, one window for all active frames. */
function activeWindows(move: Move): FrameWindow[] {
  if (move.hits.length > 1) return move.hits.map((h) => ({ from: h.fromFrame, to: h.toFrame }));
  return [{ from: move.startup + 1, to: move.startup + move.active }];
}

/** The keys of an active part that plays in rounds, until the last active frame. */
function roundKeys<P>(active: Part<P>, ticks: number, move: Move): Key<P>[] {
  const rounds = Array.from({ length: Math.ceil(move.active / ticks) }, (_, i) => move.startup + 1 + i * ticks);
  return rounds.flatMap((from) => place(active, from, from + ticks)).filter((k) => k.f <= move.startup + move.active);
}

function activeKeys<P>(clip: MoveClip<P>, move: Move): Key<P>[] {
  if (clip.round) return roundKeys(clip.active, clip.round, move);
  const windows = activeWindows(move);
  const parts = [clip.active, ...(clip.more ?? [])];
  return windows.flatMap((w, i) => {
    const next = windows[i + 1];
    const own = parts[i % parts.length] ?? clip.active;
    const part = next ? own : (clip.last ?? own);
    return [...place(part, w.from, w.to), ...(next && clip.between ? place(clip.between, w.to, next.from) : [])];
  });
}

/** Drops a key that is not after the key before it. The sampler needs rising frame numbers. */
function rising<P>(name: string, keys: readonly Key<P>[]): Motion<P> {
  const [first, ...rest] = keys;
  if (!first) throw new Error(`the clip "${name}" has no key`);
  const out: [Key<P>, ...Key<P>[]] = [first];
  for (const key of rest) if (key.f > (out.at(-1)?.f ?? 0)) out.push(key);
  return { name, keys: out };
}

/** The motion of a hold. Frame 0 is the tick that takes the target, and each `strike` pose is on the tick of its hit. */
function holdMotion<P>(clip: HoldClip<P>, move: Move): Motion<P> | null {
  const { grab } = move;
  if (!grab?.attackerWaits) return null;
  const { count, firstTick, gapTicks } = grab.holdHits ?? { count: 0, firstTick: grab.holdTicks, gapTicks: 0 };
  const hits = Array.from({ length: count }, (_, i): Key<P>[] => {
    const pair = clip.hits[i % clip.hits.length];
    const at = firstTick + i * gapTicks;
    return pair ? [{ ...pair.back, f: at - gapTicks / 2 }, { ...pair.strike, f: at }] : [];
  }).flat();
  const lastHit = hits.at(-1)?.f ?? 0;
  return rising(`${move.id} hold`, [
    ...place(clip.grip, 0, hits[0]?.f ?? firstTick), ...hits, ...(lastHit < grab.holdTicks ? place(clip.end, lastHit, grab.holdTicks) : []),
  ]);
}

export interface MoveMotions<P = Pose> {
  /** The frame of this motion is `move.frame`. */
  readonly main: Motion<P>;
  /** The frame of this motion is the number of frames after the landing. Null: the move does not end on landing. */
  readonly landing: Motion<P> | null;
  /** The frame of this motion is the number of ticks of the hold. Null: the attacker does not wait, or the clip has no hold. */
  readonly hold: Motion<P> | null;
  /** The recovery after a hold, before a landing. The frame of this motion is `move.frame`. Null: the recovery of `main` plays. */
  readonly after: Motion<P> | null;
}

/** Puts a move clip on the frame data of its move. */
export function moveMotions<P>(clip: MoveClip<P>, move: Move): MoveMotions<P> {
  const lastActive = move.startup + move.active;
  const hold = clip.hold ? holdMotion(clip.hold, move) : null;
  // The frames of the recovery count from the landing for a move that ends on it. So its poses after a hold take the ticks of a fall.
  const free = clip.hold?.after;
  const holdEnd = clip.hold?.end;
  const fallTicks = move.airRecovery ?? FALL_TICKS;
  const afterTicks = move.endsOnLanding ? fallTicks : move.recovery;
  const after = hold && holdEnd && free
    ? rising(`${move.id} after the hold`, [{ ...(holdEnd.at(-1) ?? holdEnd[0]), f: lastActive }, ...place(free, lastActive, lastActive + afterTicks)])
    : null;
  // A hyper holds frame 1 in its freeze. So its first key is the pose of that hold.
  const startup = place(clip.startup, move.freezeTicks > 0 ? 1 : 0, move.startup + 1);
  const active = activeKeys(clip, move);
  if (!move.endsOnLanding) {
    const recovery = place(clip.recovery, lastActive, lastActive + move.recovery);
    return { main: rising(move.id, [...startup, ...active, ...recovery]), landing: null, hold, after };
  }
  const main = rising(move.id, [...startup, ...active, ...(clip.fall ? place(clip.fall, lastActive, lastActive + fallTicks) : [])]);
  const before = main.keys.at(-1) ?? main.keys[0];
  return { main, landing: rising(`${move.id} landing`, [{ ...before, f: 0 }, ...place(clip.recovery, 0, move.recovery)]), hold, after };
}
