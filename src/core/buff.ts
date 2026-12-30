// The timed buff of a move, its flight and its borrow (GDD, section 7: "The timed buff", "Flight" and "The borrow").
// The state holds the move that gave the buff. The effects come from the data of that move.

import type { Buff, BuffStart, Flight, Move } from '../content/schema.ts';
import type { GameEvent } from './contracts/events.ts';
import type { FighterState, GameState, StepContext } from './contracts/types.ts';
import { emit } from './emit.ts';
import { mulPermille } from './geometry.ts';
import { freshPresses, usePresses } from './input.ts';
import { massSpeed } from './mass.ts';
import { endFollow } from './movement.ts';

function buffOf(f: FighterState, ctx: StepContext): Buff | undefined {
  return f.buff ? ctx.content.moves[f.buff.move]?.buff : undefined;
}

/** The flight that the fighter has now, or undefined. */
export function flightOf(f: FighterState, ctx: StepContext): Flight | undefined {
  return buffOf(f, ctx)?.flight;
}

/** The damage of a hit of this fighter, before the damage scale of the combo. */
export function buffedDamage(f: FighterState, damage: number, ctx: StepContext): number {
  return mulPermille(damage, buffOf(f, ctx)?.damagePermille ?? 1000);
}

/** A speed of the walk, the dash, the run or the back dash of this fighter: with the part of its buff and the part of its mass step. */
export function buffedSpeed(f: FighterState, speed: number, ctx: StepContext): number {
  const part = mulPermille(buffOf(f, ctx)?.speedPermille ?? 1000, massSpeed(f, ctx));
  return mulPermille(speed, part) || 0; // Never -0.
}

/** The move that the input of `m` starts now: the lent move of the stored style while a borrow runs and `m` has borrow data, or else `m`. */
export function moveToStart(f: FighterState, m: Move, ctx: StepContext): Move {
  const borrow = m.buff?.borrow;
  if (!borrow || !f.buff || f.buff.style < 0) return m;
  return ctx.moveById.get(ctx.content.styles[f.buff.style]?.lends?.[borrow.slot] ?? '') ?? m;
}

/**
 * Gives the buff of the move to its fighter, when `on` is the thing that starts it. The caller makes sure that it comes one time.
 * `target` is the fighter that the hit or the hold took, or null for `active`. A borrow stores its style.
 */
export function startBuff(
  state: GameState, f: FighterState, move: Move, on: BuffStart, target: FighterState | null, ctx: StepContext, events: GameEvent[],
): void {
  const { buff } = move;
  if (buff?.on !== on) return;
  const lender = buff.borrow && target ? ctx.styleById.get(target.styleId) : undefined;
  // With nothing to borrow, the buff does not start, and a buff that runs stays.
  if (buff.borrow && !lender?.lends) return;
  endBuff(state, f, 'replaced', ctx, events);
  f.buff = { move: ctx.content.moves.indexOf(move), ticksLeft: buff.ticks, style: lender ? ctx.content.styles.indexOf(lender) : -1 };
  emit(state, events, 'buff_started', { fighter: f.id, moveId: move.id, ticks: buff.ticks, style: lender?.id ?? null });
  if (!buff.flight) return;
  f.vel = { x: 0, y: 0, z: 0 };
  f.hangTicks = 0;
  endFollow(f);
  // Only a new press ends the flight, so a press from before it does not count.
  usePresses(f.input, ['jump']);
}

function endBuff(
  state: GameState, f: FighterState, reason: 'time' | 'replaced' | 'hit' | 'landing' | 'input', ctx: StepContext, events: GameEvent[],
): void {
  if (!f.buff) return;
  // The fall starts here: a flight up does not go on as a jump. The speed along the stage stays, as in a jump.
  if (flightOf(f, ctx)) f.vel.y = Math.min(f.vel.y, 0);
  emit(state, events, 'buff_ended', { fighter: f.id, moveId: ctx.content.moves[f.buff.move]?.id, reason });
  f.buff = null;
}

/** Ends the buff when it is a flight. A plain buff stays. */
export function endFlight(state: GameState, f: FighterState, reason: 'hit' | 'landing' | 'input', ctx: StepContext, events: GameEvent[]): void {
  if (flightOf(f, ctx)) endBuff(state, f, reason, ctx, events);
}

/** One tick of the buff of a fighter that is not in hit stop: its time, and the jump button that ends a flight. */
export function buffTick(state: GameState, f: FighterState, ctx: StepContext, events: GameEvent[]): void {
  if (!f.buff) return;
  // As with a stun: a buff of n ticks works for n full ticks. It is gone on the tick after them.
  if (f.buff.ticksLeft === 0) {
    endBuff(state, f, 'time', ctx, events);
    return;
  }
  f.buff.ticksLeft -= 1;
  if (!flightOf(f, ctx) || !freshPresses(f.input).includes('jump')) return;
  // The press is used, so it gives no air jump and no jump cancel.
  usePresses(f.input, ['jump']);
  endFlight(state, f, 'input', ctx, events);
}
