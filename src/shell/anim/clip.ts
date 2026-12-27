// The clip formats, and the map from game time to the frame of a motion. Pure: no DOM and no Three.js.
// A move clip stores no frame numbers. Its parts stretch over the frame data of the move,
// so a change of the frame data keeps the pose in time with the rules (CLAUDE.md, rule 9).

import type { Move } from '../../content/schema.ts';
import type { FighterStatus } from '../../core/index.ts';
import type { Key, Motion, Pose } from '../rig/sampler.ts';

/** A key pose at a part of the way through its phase: 0 is the start, 1 is the end. */
export interface PartKey extends Omit<Key, 'f'> {
  readonly at: number;
}
export type Part = readonly [PartKey, ...PartKey[]];

export interface MoveClip {
  /** at 0: the pose before frame 1. at 1 would be the first active frame. */
  readonly startup: Part;
  /**
   * at 0: the first active frame. at 1: the last active frame.
   * A move with more than one hit window plays `active` in each window.
   */
  readonly active: Part;
  /** The last hit window, when it differs from the others. */
  readonly last?: Part;
  /** The poses between two hit windows. */
  readonly between?: Part;
  /** After the active frames, until the landing. Only for a move that ends on landing. The last pose holds. */
  readonly fall?: Part;
  /** at 1: the first frame after the move. */
  readonly recovery: Part;
}

/** The ticks that the `fall` part takes. The last pose then holds until the landing. */
const FALL_TICKS = 10;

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

/** The clips that every body plan has: one for each status, and one for each walk. */
export interface ClipSet<P = Pose> {
  readonly status: Readonly<Record<FighterStatus, StatusClip<P>>>;
  readonly walk: StatusClip<P>;
  readonly guardWalk: StatusClip<P>;
  readonly guardWalkBack: StatusClip<P>;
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

/** Puts the keys of a part on the frames `from` to `to`. A part of one frame keeps only its first key. */
function place(part: Part, from: number, to: number): Key[] {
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

function activeKeys(clip: MoveClip, move: Move): Key[] {
  const windows = activeWindows(move);
  return windows.flatMap((w, i) => {
    const next = windows[i + 1];
    const part = next ? clip.active : (clip.last ?? clip.active);
    return [...place(part, w.from, w.to), ...(next && clip.between ? place(clip.between, w.to, next.from) : [])];
  });
}

/** Drops a key that is not after the key before it. The sampler needs rising frame numbers. */
function rising(name: string, keys: readonly Key[]): Motion {
  const [first, ...rest] = keys;
  if (!first) throw new Error(`the clip "${name}" has no key`);
  const out: [Key, ...Key[]] = [first];
  for (const key of rest) if (key.f > (out.at(-1)?.f ?? 0)) out.push(key);
  return { name, keys: out };
}

export interface MoveMotions {
  /** The frame of this motion is `move.frame`. */
  readonly main: Motion;
  /** The frame of this motion is the number of frames after the landing. Null: the move does not end on landing. */
  readonly landing: Motion | null;
}

/** Puts a move clip on the frame data of its move. */
export function moveMotions(clip: MoveClip, move: Move): MoveMotions {
  const lastActive = move.startup + move.active;
  // A hyper holds frame 1 in its freeze. So its first key is the pose of that hold.
  const startup = place(clip.startup, move.freezeTicks > 0 ? 1 : 0, move.startup + 1);
  const active = activeKeys(clip, move);
  if (!move.endsOnLanding) {
    const recovery = place(clip.recovery, lastActive, lastActive + move.recovery);
    return { main: rising(move.id, [...startup, ...active, ...recovery]), landing: null };
  }
  const main = rising(move.id, [...startup, ...active, ...(clip.fall ? place(clip.fall, lastActive, lastActive + FALL_TICKS) : [])]);
  const before = main.keys.at(-1) ?? main.keys[0];
  return { main, landing: rising(`${move.id} landing`, [{ ...before, f: 0 }, ...place(clip.recovery, 0, move.recovery)]) };
}
