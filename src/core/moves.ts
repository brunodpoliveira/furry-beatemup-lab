// Moves: selection from inputs, the frame counter, self motion, cancels and the chain rule (GDD, section 7).
// The signatures are part of the M2 contract.

import type { CancelTarget, Move } from '../content/schema.ts';
import type { GameEvent } from './contracts/events.ts';
import type { FighterState, GameState, StepContext } from './contracts/types.ts';
import { emit } from './emit.ts';
import { freshPresses, motionDone, usePresses } from './input.ts';
import { startJump } from './movement.ts';
import { spawnObject } from './objects.ts';
import { isFree, setStatus } from './status.ts';

/**
 * Starts a move from the fresh presses of a fighter, when a rule permits it:
 * the fighter is free, or its move has a cancel rule that fits (target group, cause, frame range, chain step not used).
 * `ctx.movesByStyle` gives the priority. A hyper needs its meter cost, and starts the freeze.
 */
export function moveSelect(state: GameState, f: FighterState, ctx: StepContext, events: GameEvent[]): void {
  const fresh = freshPresses(f.input);
  if (fresh.length === 0) return;
  const next = (ctx.movesByStyle.get(f.styleId) ?? []).find((m) =>
    (m.stance === 'ground') === f.grounded
    && m.input.buttons.every((b) => fresh.includes(b))
    && f.meter >= m.meterCost
    && hasObjectLeft(state, f, m)
    && (isFree(f) || canCancelInto(f, m, ctx))
    && motionDone(f.input, m.input.motion, state.tick, ctx));
  if (next) {
    startMove(state, f, next, events);
  } else if (f.grounded && fresh.includes('jump') && hasCancel(f, 'jump', ctx)) {
    endMove(state, f, 'cancel', events);
    usePresses(f.input, ['jump']);
    startJump(state, f, f.facing, ctx, events);
  }
}

/** False: the fighter has `projectile.max` objects of this move in the room. */
function hasObjectLeft(state: GameState, f: FighterState, m: Move): boolean {
  if (!m.projectile) return true;
  return state.projectiles.filter((p) => p.owner === f.id && p.moveId === m.id).length < m.projectile.max;
}

/** True: the move that plays has a cancel rule for this target, and its frame and its result fit now. */
function hasCancel(f: FighterState, into: CancelTarget, ctx: StepContext): boolean {
  const { move } = f;
  if (!move || f.status !== 'move') return false;
  const cancels = currentMove(f, ctx)?.cancels ?? [];
  return cancels.some((c) => c.into === into && move.frame >= c.fromFrame && move.frame <= c.toFrame && c.on.includes(move.result));
}

function canCancelInto(f: FighterState, target: Move, ctx: StepContext): boolean {
  switch (target.group) {
    case 'throw': return false;
    case 'normal': return hasCancel(f, 'chain', ctx) && isNextInChain(f, target, ctx);
    default: return hasCancel(f, target.group, ctx);
  }
}

/** The chain rule: a normal of the same stance with a higher step that this chain did not use. */
function isNextInChain(f: FighterState, target: Move, ctx: StepContext): boolean {
  const from = currentMove(f, ctx);
  if (!from || from.chainStep === null || target.chainStep === null) return false;
  return target.stance === from.stance && target.chainStep > from.chainStep && !f.chainUsed.includes(target.id);
}

function startMove(state: GameState, f: FighterState, m: Move, events: GameEvent[]): void {
  const cancelOf = f.move?.moveId ?? null;
  if (f.move) endMove(state, f, 'cancel', events);
  else if (f.grounded) f.chainUsed = [];
  if (m.group === 'normal') f.chainUsed.push(m.id);

  usePresses(f.input, m.input.buttons);
  setStatus(state, f, 'move', 0, events);
  f.move = { moveId: m.id, frame: 0, result: 'whiff', hitLog: [], landedAtFrame: 0 };
  // movementTick runs before the first moveTick, so the speed of the walk or the dash stops here.
  if (f.grounded) f.vel = { x: 0, y: 0, z: 0 };
  if (m.meterCost > 0) {
    const from = f.meter;
    f.meter -= m.meterCost;
    emit(state, events, 'meter_changed', { fighter: f.id, from, to: f.meter, cause: 'cost' });
  }
  if (m.freezeTicks > 0) {
    state.freeze = m.freezeTicks;
    emit(state, events, 'freeze_started', { fighter: f.id, moveId: m.id, ticks: m.freezeTicks });
  }
  if (m.input.motion !== 'none') emit(state, events, 'motion_read', { fighter: f.id, motion: m.input.motion, moveId: m.id });
  emit(state, events, 'move_started', { fighter: f.id, moveId: m.id, cancelOf });
}

/** Removes the move and emits `move_ended`. The caller sets the next status. */
function endMove(state: GameState, f: FighterState, reason: 'done' | 'cancel' | 'land', events: GameEvent[]): void {
  if (!f.move) return;
  emit(state, events, 'move_ended', { fighter: f.id, moveId: f.move.moveId, frames: f.move.frame, reason });
  f.move = null;
}

/**
 * Plays one frame of the move of a fighter: self motion, the events of the first active and the first recovery frame,
 * the end of the move. objects.ts reads the first active frame of a projectile and a beam. hits.ts reads the hit windows.
 */
export function moveTick(state: GameState, f: FighterState, ctx: StepContext, events: GameEvent[]): void {
  const m = currentMove(f, ctx);
  if (!m || !f.move) return;
  f.move.frame += 1;
  const { frame } = f.move;
  selfMotion(f, m, frame);

  if (frame === m.startup + 1 && isActiveFrame(f, ctx)) {
    emit(state, events, 'move_active', { fighter: f.id, moveId: m.id, frame });
    spawnObject(state, f, m, ctx, events);
  }
  const before = framesBeforeRecovery(f, m);
  if (before === null) return;
  if (frame === before + 1 && m.recovery > 0) emit(state, events, 'move_recovery', { fighter: f.id, moveId: m.id, frame });
  if (frame >= before + m.recovery) {
    endMove(state, f, m.endsOnLanding ? 'land' : 'done', events);
    setStatus(state, f, f.grounded ? 'neutral' : 'air', 0, events);
  }
}

/** The speed that the move gives on this frame. In the air, the speed stays when no range sets it. */
function selfMotion(f: FighterState, m: Move, frame: number): void {
  const range = m.selfMotion.find((s) => frame >= s.fromFrame && frame <= s.toFrame);
  if (range) {
    f.vel.x = f.facing * range.vx || 0; // Never -0.
    if (frame === range.fromFrame && range.vy !== 0) {
      f.vel.y = range.vy;
      f.grounded = false;
    }
  } else if (f.grounded) {
    f.vel.x = 0;
  }
}

/** The number of frames before the first recovery frame, or null while a move that ends on landing did not land. */
function framesBeforeRecovery(f: FighterState, m: Move): number | null {
  if (!m.endsOnLanding) return m.startup + m.active;
  return hasLanded(f, m) ? (f.move?.landedAtFrame ?? null) : null;
}

/** True: a move that ends on landing is in its landing recovery. */
function hasLanded(f: FighterState, m: Move): boolean {
  if (!m.endsOnLanding || !f.move) return false;
  // An air move can land on the tick that starts it. Then `landedAtFrame` is 0, the value of "not landed".
  return f.move.landedAtFrame > 0 || (m.stance === 'air' && f.grounded);
}

/** The move that plays now, or undefined. */
export function currentMove(f: FighterState, ctx: StepContext): Move | undefined {
  return f.move ? ctx.moveById.get(f.move.moveId) : undefined;
}

/** True: the move of the fighter is on an active frame on this tick. A landing ends the active frames. */
export function isActiveFrame(f: FighterState, ctx: StepContext): boolean {
  const m = currentMove(f, ctx);
  return m !== undefined && f.move !== null && !hasLanded(f, m) && f.move.frame > m.startup && f.move.frame <= m.startup + m.active;
}
