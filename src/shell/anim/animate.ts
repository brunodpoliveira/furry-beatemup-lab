// The pose of a fighter for a core state. Pure: the same state always gives the same pose.
// It keeps no time of its own. In hit stop and in a freeze the counters of the core stand still, so the pose holds.

import type { Move } from '../../content/schema.ts';
import { movementOf } from '../../core/context.ts';
import { currentMove, type FighterState, type StepContext } from '../../core/index.ts';
import { sample, type Motion, type Sample } from '../rig/sampler.ts';
import { BODIES } from '../rig/skeleton.ts';
import { lastFrame, loopFrame, moveMotions, type ClipSet, type MoveMotions, type StatusClip } from './clip.ts';
import { inAir, onGround } from './ground.ts';
import { MOVE_CLIPS } from './moves.ts';
import { GUARD_WALK, GUARD_WALK_BACK, STATUS_CLIPS, WALK } from './statuses.ts';

const M = 1 / 10000;

export interface MotionFrame {
  readonly motion: Motion;
  readonly frame: number;
}

const motionsOfMove = new WeakMap<Move, MoveMotions | null>();
function motionsOf(move: Move): MoveMotions | null {
  let motions = motionsOfMove.get(move);
  if (motions === undefined) {
    const clip = MOVE_CLIPS[move.id];
    motionsOfMove.set(move, motions = clip ? moveMotions(clip, move) : null);
  }
  return motions;
}

/** The frame map of a move: `move.frame` before the landing, and the frames after the landing for a move that ends on it. */
export function moveFrame(f: FighterState, move: Move): MotionFrame | null {
  const motions = motionsOf(move);
  if (!motions || !f.move) return null;
  const { frame, landedAtFrame } = f.move;
  // The same rule as `hasLanded` in moves.ts: an air move can land on the tick that starts it.
  const landed = landedAtFrame > 0 || (move.stance === 'air' && f.grounded);
  if (motions.landing && landed) return { motion: motions.landing, frame: frame - landedAtFrame };
  return { motion: motions.main, frame };
}

const BIPED_CLIPS: ClipSet = { status: STATUS_CLIPS, walk: WALK, guardWalk: GUARD_WALK, guardWalkBack: GUARD_WALK_BACK };

/** A walk has the clip of its direction. All other states have the clip of their status. */
export function statusClip<P>(f: FighterState, clips: ClipSet<P>): StatusClip<P> {
  if (f.vel.x !== 0 || f.vel.z !== 0) {
    if (f.status === 'neutral') return clips.walk;
    if (f.status === 'guard') return f.vel.x * f.facing < 0 ? clips.guardWalkBack : clips.guardWalk;
  }
  return clips.status[f.status];
}

/** The full time of a status with a fixed time in the rules, or null. */
function fullTicks(f: FighterState, ctx: StepContext): number | null {
  const { hit } = ctx.content.rules;
  const movement = movementOf(f, ctx);
  switch (f.status) {
    case 'dash': return movement.dashTicks;
    case 'backdash': return movement.backdashTicks;
    case 'knockdown': return hit.knockdownTicks;
    case 'getup': return hit.getupTicks;
    default: return null;
  }
}

/** The frame of a status clip now. Every body plan uses it. */
export function clockFrame<P>({ clock, motion }: StatusClip<P>, f: FighterState, ctx: StepContext): number {
  const end = lastFrame(motion);
  switch (clock) {
    case 'loop': return loopFrame(motion, f.statusTicks);
    case 'elapsed': return f.statusTicks;
    case 'left': return Math.max(0, end - f.ticksLeft);
    case 'span': {
      const full = fullTicks(f, ctx);
      return full ? Math.max(0, end * (1 - f.ticksLeft / full)) : f.statusTicks;
    }
    case 'flight': {
      const { jumpSpeedY } = movementOf(f, ctx);
      return Math.max(0, (end / 2) * (1 - f.vel.y / jumpSpeedY));
    }
  }
}

/** The motion and the frame that a fighter shows now. */
export function motionFrame(f: FighterState, ctx: StepContext): MotionFrame {
  const move = currentMove(f, ctx);
  const playing = move ? moveFrame(f, move) : null;
  if (playing) return playing;
  const clip = statusClip(f, BIPED_CLIPS);
  return { motion: clip.motion, frame: clockFrame(clip, f, ctx) };
}

/** The pose that a fighter shows now. */
export function poseOf(f: FighterState, ctx: StepContext): Sample {
  const body = BODIES[f.bodyType];
  const { motion, frame } = motionFrame(f, ctx);
  const s = sample(motion, frame, body);
  return f.grounded ? onGround(s, body) : inAir(s, f.pos.y * M, body);
}
