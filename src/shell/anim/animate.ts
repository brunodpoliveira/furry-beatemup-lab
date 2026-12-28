// The pose of a fighter for a core state. Pure: the same state always gives the same pose.
// It keeps no time of its own. In hit stop and in a freeze the counters of the core stand still, so the pose holds.

import type { Move } from '../../content/schema.ts';
import { flightOf } from '../../core/buff.ts';
import { holdOf, movementOf } from '../../core/context.ts';
import { currentMove, type FighterState, type StepContext } from '../../core/index.ts';
import { lerp } from '../rig/math.ts';
import { keysAt, sample, type Motion, type Pose, type Sample } from '../rig/sampler.ts';
import { BODIES } from '../rig/skeleton.ts';
import { BEAMTECH_MOVE_CLIPS } from './beamtech-moves.ts';
import { BRUISER_MOVE_CLIPS } from './bruiser-moves.ts';
import {
  lastFrame, loopFrame, moveMotions, pinClips, type ClipSet, type MoveClip, type MoveClips, type MoveMotions, type PinClips, type StatusClip,
} from './clip.ts';
import { GRAPPLER_MOVE_CLIPS } from './grappler-moves.ts';
import { inAir, onGround, sunk } from './ground.ts';
import { LEECH_MOVE_CLIPS } from './leech-moves.ts';
import { MOVE_CLIPS } from './moves.ts';
import { PLAIN_MOVE } from './plain-move.ts';
import { SHADOW_MOVE_CLIPS } from './shadow-moves.ts';
import { AIR_DASH, AIR_DASH_BACK, FLIGHT, GUARD_WALK, GUARD_WALK_BACK, STATUS_CLIPS, WALK } from './statuses.ts';

const M = 1 / 10000;

export interface MotionFrame<P = Pose> {
  readonly motion: Motion<P>;
  readonly frame: number;
}

/** The frame of a move that plays now. Null: the move has no clip. */
export type MoveFrame<P = Pose> = (f: FighterState, move: Move) => MotionFrame<P> | null;

/**
 * Makes the frame map for the move clips of a body plan: `move.frame` before the landing, and the frames after the landing
 * for a move that ends on it. While the attacker waits for its hold, the frame is the tick of the hold.
 * After a hold, a clip can have a recovery of its own. `plain` is the clip of each move with no row in `clips`.
 */
export function moveFrames<P>(clips: MoveClips<P>, plain?: MoveClip<P>): MoveFrame<P> {
  const motionsOfMove = new WeakMap<Move, MoveMotions<P> | null>();
  const motionsOf = (move: Move): MoveMotions<P> | null => {
    let motions = motionsOfMove.get(move);
    if (motions === undefined) {
      const clip = clips[move.id] ?? plain;
      motionsOfMove.set(move, motions = clip ? moveMotions(clip, move) : null);
    }
    return motions;
  };
  return (f, move) => {
    const motions = motionsOf(move);
    if (!motions || !f.move) return null;
    // On the tick that takes the target, the core sets `waitTicks` to the ticks of the hold plus 1.
    if (motions.hold && move.grab && f.waitTicks > 0) return { motion: motions.hold, frame: move.grab.holdTicks + 1 - f.waitTicks };
    const { frame, landedAtFrame } = f.move;
    // The same rule as `hasLanded` in moves.ts: an air move can land on the tick that starts it.
    const landed = landedAtFrame > 0 || (move.stance === 'air' && f.grounded);
    if (motions.landing && landed) return { motion: motions.landing, frame: frame - landedAtFrame };
    if (motions.after && f.move.result === 'hit' && frame > move.startup + move.active) return { motion: motions.after, frame };
    return { motion: motions.main, frame };
  };
}

/** The frame map of the moves of all biped styles. The clips of each style are in a file of their own. */
export const moveFrame = moveFrames({
  ...MOVE_CLIPS, ...BRUISER_MOVE_CLIPS, ...GRAPPLER_MOVE_CLIPS, ...SHADOW_MOVE_CLIPS, ...BEAMTECH_MOVE_CLIPS, ...LEECH_MOVE_CLIPS,
});

/** The frame map of a move that no biped style has a clip for: a borrow can lend a move of another body plan. */
const plainFrame = moveFrames<Pose>({}, PLAIN_MOVE);

const BIPED_CLIPS: ClipSet = {
  status: STATUS_CLIPS, walk: WALK, guardWalk: GUARD_WALK, guardWalkBack: GUARD_WALK_BACK, airDash: AIR_DASH, airDashBack: AIR_DASH_BACK,
  flight: FLIGHT,
};

const pinsOfSet = new WeakMap<object, unknown>();
function pinsOf<P>(clips: ClipSet<P>): PinClips<P> {
  let pins = pinsOfSet.get(clips) as PinClips<P> | undefined;
  if (!pins) pinsOfSet.set(clips, pins = pinClips(clips));
  return pins;
}

/** The clip of a fighter that a pin holds on the floor, or null. Every body plan lies in its own way under the attacker. */
function pinClip<P>(f: FighterState, clips: ClipSet<P>, ctx: StepContext): StatusClip<P> | null {
  if (f.status === 'thrown' && holdOf(f, ctx)?.grab.pin) return pinsOf(clips).fall;
  // Only a pin keeps `heldBy` in the knockdown. The body is on the floor already, so it does not fall again.
  return f.status === 'knockdown' && f.heldBy >= 0 ? pinsOf(clips).lie : null;
}

/** The clip of a free fighter in a flight, by the way that it moves now, or null. A dash in the air has its own clip. */
function flightClip<P>(f: FighterState, clips: ClipSet<P>, ctx: StepContext): StatusClip<P> | null {
  if (!clips.flight || f.status !== 'air' || f.airDashTicks > 0 || !flightOf(f, ctx)) return null;
  const ahead = f.vel.x * f.facing;
  const row = clips.flight[ahead > 0 ? 'ahead' : ahead < 0 ? 'back' : 'still'];
  return row[f.vel.y > 0 ? 'up' : f.vel.y < 0 ? 'down' : 'level'];
}

/** A walk and a dash in the air have the clip of their direction. All other states have the clip of their status. */
export function statusClip<P>(f: FighterState, clips: ClipSet<P>): StatusClip<P> {
  if (f.vel.x !== 0 || f.vel.z !== 0) {
    if (f.status === 'neutral') return clips.walk;
    if (f.status === 'guard') return f.vel.x * f.facing < 0 ? clips.guardWalkBack : clips.guardWalk;
  }
  // The core has no status for a dash in the air: the status is `air`, and `airDashTicks` counts down.
  if (f.airDashTicks > 0) return (f.vel.x * f.facing < 0 ? clips.airDashBack : clips.airDash) ?? clips.status[f.status];
  return clips.status[f.status];
}

/** The full time of a status with a fixed time in the rules, or null. A dash in the air has its time in the same way. */
function fullTicks(f: FighterState, ctx: StepContext): number | null {
  const { hit } = ctx.content.rules;
  const movement = movementOf(f, ctx);
  if (f.airDashTicks > 0) return movement.airDash?.ticks ?? null;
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
      const left = f.airDashTicks > 0 ? f.airDashTicks : f.ticksLeft;
      return full ? Math.max(0, end * (1 - left / full)) : f.statusTicks;
    }
    case 'flight': {
      const { jumpSpeedY } = movementOf(f, ctx);
      return Math.max(0, (end / 2) * (1 - f.vel.y / jumpSpeedY));
    }
  }
}

/**
 * The motion and the frame of a fighter with the clips of its body plan: its move, its pin, its flight or its status.
 * With no `moves`, a move shows the clip of the status `move`.
 */
export function planFrame<P>(f: FighterState, ctx: StepContext, clips: ClipSet<P>, moves?: MoveFrame<P>): MotionFrame<P> {
  const move = currentMove(f, ctx);
  const playing = move && moves ? moves(f, move) : null;
  if (playing) return playing;
  const clip = pinClip(f, clips, ctx) ?? flightClip(f, clips, ctx) ?? statusClip(f, clips);
  return { motion: clip.motion, frame: clockFrame(clip, f, ctx) };
}

/** The motion and the frame that a biped shows now. */
export const motionFrame = (f: FighterState, ctx: StepContext): MotionFrame =>
  planFrame(f, ctx, BIPED_CLIPS, (g, move) => moveFrame(g, move) ?? plainFrame(g, move));

/** The pose that a biped shows now. */
export function poseOf(f: FighterState, ctx: StepContext): Sample {
  const body = BODIES[f.bodyType];
  const { motion, frame } = motionFrame(f, ctx);
  const s = sample(motion, frame, body);
  if (!f.grounded) return inAir(s, f.pos.y * M, body);
  const { a, b, e } = keysAt(motion, frame);
  return sunk(onGround(s, body), lerp(a.root.sink ?? 0, b.root.sink ?? 0, e), body);
}
