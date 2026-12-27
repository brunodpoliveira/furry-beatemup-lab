// Hits: strikes against hurt boxes, guard, hit stop, stun, launch, knockdown, the combo, the damage scale, meter gain, grabs
// (GDD, sections 6 and 7). The signatures are part of the M2 contract.

import type { Hit, Move } from '../content/schema.ts';
import type { GameEvent } from './contracts/events.ts';
import type { ActiveMove, FighterState, GameState, StepContext } from './contracts/types.ts';
import { movementOf } from './context.ts';
import { emit } from './emit.ts';
import { bodyScale, hitBox, hurtBox, mulPermille, overlap } from './geometry.ts';
import { isHeld } from './input.ts';
import { fallSpeed } from './movement.ts';
import { currentMove, isActiveFrame } from './moves.ts';
import { setStatus } from './status.ts';

/** The hit data that every move type shares. A strike window, a projectile and a beam all give one. */
export type HitData = Omit<Hit, 'fromFrame' | 'toFrame' | 'box'>;

export type HitResult = 'hit' | 'guard' | 'miss';

const RESULT_ORDER: readonly ActiveMove['result'][] = ['whiff', 'guard', 'hit'];

/**
 * Applies one hit of `move` by `attacker` to `target`. The caller found the box overlap.
 * It handles the safe frames, the guard, damage with the scale, chip, stun, push, launch, knockdown, hit stop,
 * the combo counter and meter gain. `from.x` is the x of the thing that hit: the push goes away from it.
 * `from.attackerStops` is true for a strike: the attacker gets the hit stop too. A projectile and a beam give false.
 */
export function applyHit(
  state: GameState, attacker: FighterState, target: FighterState, move: Move, hit: HitData,
  from: { x: number; attackerStops: boolean }, ctx: StepContext, events: GameEvent[],
): HitResult {
  if (isSafe(target, 'strike', ctx)) return 'miss';
  const { rules } = ctx.content;
  // At the same x, the push goes toward the facing of the attacker.
  const away = Math.sign(target.pos.x - from.x) || attacker.facing;

  const hitStop = rules.hit.hitStop[move.strength];
  // When two fighters hit each other on one tick, the longer hit stop counts.
  target.hitStop = Math.max(target.hitStop, hitStop);
  if (from.attackerStops) attacker.hitStop = Math.max(attacker.hitStop, hitStop);

  const gain = rules.meter.gain[move.strength];
  const shared = { attacker: attacker.id, target: target.id, moveId: move.id };
  if (isGuarding(target)) {
    const chips = move.strength === 'special' || move.strength === 'hyper';
    const chip = chips ? mulPermille(hit.damage, rules.hit.chipPermille) : 0;
    target.health = Math.max(target.health - chip, 0);
    target.vel = { x: away * mulPermille(hit.push, rules.hit.guardPushPermille) || 0, y: 0, z: 0 }; // Never -0.
    setStatus(state, target, 'blockstun', hit.blockStun, events);
    emit(state, events, 'guarded', { ...shared, chip, blockStun: hit.blockStun, hitStop, advantage: advantage(attacker, target, ctx) });
    gainMeter(state, attacker, mulPermille(gain, rules.meter.guardGainPermille), 'guard', ctx, events);
    return 'guard';
  }

  const { scalePermille } = target.combo;
  const damage = mulPermille(hit.damage, scalePermille);
  target.health = Math.max(target.health - damage, 0);
  addToCombo(state, target, damage, ctx);
  react(state, attacker, target, hit, away, ctx, events);
  emit(state, events, 'hit', {
    ...shared, damage, scalePermille, comboHits: target.combo.hits, hitStun: hit.hitStun, hitStop,
    advantage: advantage(attacker, target, ctx),
  });
  gainMeter(state, attacker, gain, 'hit', ctx, events);
  return 'hit';
}

/** Keeps the best result of a move. */
export function raiseResult(active: ActiveMove, result: ActiveMove['result']): void {
  if (RESULT_ORDER.indexOf(result) > RESULT_ORDER.indexOf(active.result)) active.result = result;
}

/** True: nothing of this kind touches the fighter now. strike: a strike, a projectile or a beam. throw: a grab. */
function isSafe(f: FighterState, against: 'strike' | 'throw', ctx: StepContext): boolean {
  switch (f.status) {
    case 'knockdown':
    case 'getup':
    case 'thrown':
      return true;
    case 'launched':
      return f.grounded; // It landed on this tick. The next `stunTick` gives it the status `knockdown`.
    case 'backdash':
      // `step` counts the tick that starts the back dash before the hits of that tick.
      return f.statusTicks <= movementOf(f, ctx).backdashSafeTicks;
    default: {
      const frame = f.move?.frame ?? 0;
      return currentMove(f, ctx)?.safe.some((s) => (s.against === 'all' || s.against === against) && frame >= s.fromFrame && frame <= s.toFrame) ?? false;
    }
  }
}

function isGuarding(f: FighterState): boolean {
  return f.grounded && (f.status === 'guard' || (f.status === 'blockstun' && isHeld(f.input, 'guard')));
}

/** Counts the hit, and sets the damage part of the next hit. */
function addToCombo(state: GameState, target: FighterState, damage: number, ctx: StepContext): void {
  const { scaleFromHit, scaleStepPermille, scaleMinPermille } = ctx.content.rules.hit;
  const { combo } = target;
  combo.hits += 1;
  combo.damage += damage;
  combo.lastHitTick = state.tick;
  // The next hit is hit number `hits + 1`. Hit number `scaleFromHit` loses the first step.
  const steps = Math.max(combo.hits + 2 - scaleFromHit, 0);
  if (steps > 0) combo.scalePermille = Math.max(1000 - steps * scaleStepPermille, scaleMinPermille);
}

/** What a hit with no guard does to the body of the target: the end of its move, then the spike, the launch, the knockdown or the stun. */
function react(
  state: GameState, attacker: FighterState, target: FighterState, hit: HitData, away: number, ctx: StepContext, events: GameEvent[],
): void {
  const rules = ctx.content.rules.hit;
  breakMove(state, target, events);
  if (!target.grounded || hit.launch) {
    if (!target.grounded) target.combo.gravityPermille += rules.gravityStepPermille;
    if (!target.grounded && hit.spike) {
      spike(state, attacker, target, hit.spike, away, events);
      return;
    }
    const { vx, vy } = hit.launch ?? { vx: hit.push, vy: rules.airHitSpeedY };
    launch(state, target, away * vx || 0, vy, events);
    return;
  }
  target.vel = { x: away * hit.push || 0, y: 0, z: 0 };
  if (hit.knockdown) {
    setStatus(state, target, 'knockdown', rules.knockdownTicks, events);
    emit(state, events, 'knocked_down', { target: target.id });
  } else {
    setStatus(state, target, 'hitstun', hit.hitStun, events);
  }
}

/** Ends the move of a target that a hit or a grab touched. */
function breakMove(state: GameState, target: FighterState, events: GameEvent[]): void {
  if (!target.move) return;
  emit(state, events, 'move_ended', { fighter: target.id, moveId: target.move.moveId, frames: target.move.frame, reason: 'hit' });
  target.move = null;
}

/** Puts the target in the air. It lies when it lands. */
function launch(state: GameState, target: FighterState, vx: number, vy: number, events: GameEvent[]): void {
  target.vel = { x: vx, y: vy, z: 0 };
  target.grounded = false;
  target.hangTicks = 0;
  target.knockdownOnLanding = true;
  // The last hit decides the motion: a hit before the floor takes the bounce of a spike away.
  target.bounceSpeed = 0;
  target.bounceBy = -1;
  setStatus(state, target, 'launched', 0, events);
  emit(state, events, 'launched', { target: target.id, vx, vy });
}

/** Sends a target in the air down to the floor. The first spike of a combo gives a bounce there. */
function spike(
  state: GameState, attacker: FighterState, target: FighterState, data: NonNullable<HitData['spike']>, away: number, events: GameEvent[],
): void {
  launch(state, target, away * data.vx || 0, -data.speedDown, events);
  target.spikesTaken += 1;
  if (target.spikesTaken > 1 || data.bounceSpeed === 0) return;
  target.bounceSpeed = data.bounceSpeed;
  target.bounceBy = attacker.id;
}

function gainMeter(state: GameState, f: FighterState, points: number, cause: 'hit' | 'guard', ctx: StepContext, events: GameEvent[]): void {
  const { bars, barPoints } = ctx.content.rules.meter;
  const from = f.meter;
  f.meter = Math.min(from + points, bars * barPoints);
  if (f.meter !== from) emit(state, events, 'meter_changed', { fighter: f.id, from, to: f.meter, cause });
}

/** The stun of the target minus the ticks that the attacker still needs, or null when one of the two is not known. */
function advantage(attacker: FighterState, target: FighterState, ctx: StepContext): number | null {
  const stun = ticksToFree(target, ctx);
  const needs = ticksToFree(attacker, ctx);
  return stun === null || needs === null ? null : stun - needs;
}

/** The ticks before the fighter is free, with the hit stop left out, or null when the state does not tell it. */
function ticksToFree(f: FighterState, ctx: StepContext): number | null {
  switch (f.status) {
    case 'hitstun':
    case 'blockstun':
    case 'getup':
    case 'backdash':
      return f.ticksLeft;
    case 'knockdown':
      return f.ticksLeft + ctx.content.rules.hit.getupTicks;
    case 'launched':
    case 'thrown':
      return null;
    case 'move':
      return moveTicksLeft(f, ctx);
    default:
      return 0;
  }
}

function moveTicksLeft(f: FighterState, ctx: StepContext): number | null {
  const m = currentMove(f, ctx);
  if (!m || !f.move) return 0;
  if (!m.endsOnLanding) return m.startup + m.active + m.recovery - f.move.frame;
  // The landing tick plays the first recovery frame.
  if (!f.grounded) return fallTicks(f, ctx) + Math.max(m.recovery - 1, 0);
  if (f.move.landedAtFrame > 0 || m.stance === 'air') return Math.max(f.move.landedAtFrame + m.recovery - f.move.frame, 0);
  return null; // The move did not leave the ground yet.
}

/** The ticks until a fighter in a move lands. The same arc as `airTick` in movement.ts. */
function fallTicks(f: FighterState, ctx: StepContext): number {
  let { y } = f.pos;
  let speed = f.vel.y;
  let ticks = 0;
  do {
    const fall = fallSpeed(f, f.hangTicks - ticks, ctx);
    y += speed - (fall >> 1);
    speed -= fall;
    ticks += 1;
  } while (y > 0 || speed >= 0);
  return ticks;
}

/** The timers of hitstun, blockstun, thrown, knockdown and getup of one fighter, the landing of a launched fighter, and the end of the combo on it. */
export function stunTick(state: GameState, f: FighterState, ctx: StepContext, events: GameEvent[]): void {
  const rules = ctx.content.rules.hit;
  // A stun of n ticks holds the fighter for n full ticks. It is free on the tick after them.
  // A status that starts here counts this tick, so its timer starts at n - 1.
  switch (f.status) {
    case 'hitstun':
    case 'blockstun':
      if (f.ticksLeft > 0) f.ticksLeft -= 1;
      else setStatus(state, f, 'neutral', 0, events);
      break;
    case 'launched':
      if (!f.grounded) break;
      f.vel = { x: 0, y: 0, z: 0 };
      f.knockdownOnLanding = false;
      setStatus(state, f, 'knockdown', rules.knockdownTicks - 1, events);
      emit(state, events, 'knocked_down', { target: f.id });
      break;
    case 'knockdown':
      if (f.ticksLeft > 0) f.ticksLeft -= 1;
      else setStatus(state, f, 'getup', rules.getupTicks - 1, events);
      break;
    case 'getup':
      if (f.ticksLeft > 0) {
        f.ticksLeft -= 1;
      } else {
        setStatus(state, f, 'neutral', 0, events);
        emit(state, events, 'got_up', { target: f.id });
      }
      break;
    case 'thrown':
      if (f.ticksLeft > 0) {
        f.ticksLeft -= 1;
      } else {
        f.heldBy = -1;
        launch(state, f, f.vel.x, f.vel.y, events); // `connectGrab` put the throw speed in `vel`.
      }
      break;
    default:
  }
  endCombo(state, f, events);
}

/** Ends the combo on a fighter that is not in hitstun, launched or thrown. */
function endCombo(state: GameState, f: FighterState, events: GameEvent[]): void {
  const { hits, damage } = f.combo;
  if (hits === 0 || f.status === 'hitstun' || f.status === 'launched' || f.status === 'thrown') return;
  emit(state, events, 'combo_ended', { target: f.id, hits, damage });
  f.combo = { hits: 0, damage: 0, scalePermille: 1000, gravityPermille: 1000, lastHitTick: -1 };
  f.spikesTaken = 0;
  if (f.control === 'dummy') state.training.comboEndedTick = state.tick;
}

/** After movement: the active hit windows of strikes and rushes against the hurt boxes, and the grabs at their first active frame. */
export function hitsTick(state: GameState, ctx: StepContext, events: GameEvent[]): void {
  // Find all overlaps first. So two fighters that hit each other on one tick both hit.
  const found = state.fighters.flatMap((attacker) => strikeOverlaps(state, attacker, ctx));
  for (const { attacker, target, move, active, index, hit } of found) {
    const inAir = !attacker.grounded && !target.grounded;
    const result = applyHit(state, attacker, target, move, hit, { x: attacker.pos.x, attackerStops: true }, ctx, events);
    if (result === 'miss') continue;
    // A hit on the attacker on this tick took its move. Then it does not hang.
    if (inAir && result === 'hit' && attacker.move === active) {
      if (hit.spike) fall(attacker);
      else hang(attacker, target, ctx);
    }
    active.hitLog.push({ hit: index, target: target.id });
    raiseResult(active, result);
  }
  // The strikes come first: a hit on a fighter ends its grab on this tick.
  for (const attacker of state.fighters) grabTick(state, attacker, ctx, events);
}

/** After a hit in the air on a target in the air, the attacker stops its fall and goes with the target (`rules.hit.hang`). */
function hang(attacker: FighterState, target: FighterState, ctx: StepContext): void {
  const { speedY, ticks, carryXPermille } = ctx.content.rules.hit.hang;
  if (ticks === 0) return;
  attacker.vel.x = mulPermille(target.vel.x, carryXPermille) || 0; // Never -0.
  attacker.vel.y = speedY;
  attacker.hangTicks = ticks;
}

/**
 * After a spike, the attacker does not hang. It falls straight down with the full gravity, so it lands near the bounce:
 * with the speed of a follow jump, it would land past the target.
 */
function fall(attacker: FighterState): void {
  attacker.vel.x = 0;
  attacker.vel.y = Math.min(attacker.vel.y, 0);
  attacker.hangTicks = 0;
}

/** Resolves the grab of a fighter on the first active frame of its move. */
function grabTick(state: GameState, attacker: FighterState, ctx: StepContext, events: GameEvent[]): void {
  const move = currentMove(attacker, ctx);
  const active = attacker.move;
  if (!move?.grab || !active || active.frame !== move.startup + 1 || !isActiveFrame(attacker, ctx)) return;
  const { grab } = move;
  const ahead = (f: FighterState): number => attacker.facing * (f.pos.x - attacker.pos.x);
  const target = state.fighters
    .filter((f) => f !== attacker && canBeGrabbed(f, ctx)
      && ahead(f) >= 0 && ahead(f) <= grab.rangeTmm && Math.abs(f.pos.z - attacker.pos.z) <= grab.depthTmm)
    .sort((a, b) => ahead(a) - ahead(b))[0];
  if (!target) {
    emit(state, events, 'grab_missed', { attacker: attacker.id, moveId: move.id });
    return;
  }
  connectGrab(state, attacker, target, move.id, grab, ctx, events);
  raiseResult(active, 'hit');
}

/** The guard does not stop a grab. */
function canBeGrabbed(f: FighterState, ctx: StepContext): boolean {
  return f.grounded && f.status !== 'hitstun' && f.status !== 'blockstun' && !isSafe(f, 'throw', ctx);
}

function connectGrab(
  state: GameState, attacker: FighterState, target: FighterState, moveId: string, grab: NonNullable<Move['grab']>,
  ctx: StepContext, events: GameEvent[],
): void {
  emit(state, events, 'grab_connected', { attacker: attacker.id, target: target.id, moveId });
  breakMove(state, target, events);
  const damage = mulPermille(grab.damage, target.combo.scalePermille);
  target.health = Math.max(target.health - damage, 0);
  addToCombo(state, target, damage, ctx);
  // Nothing moves a thrown fighter, so `vel` keeps the throw speed until `stunTick` lets it go.
  // The throw does not need the move of the attacker, which can end before the hold.
  target.vel = { x: attacker.facing * grab.throw.vx || 0, y: grab.throw.vy, z: 0 };
  target.heldBy = attacker.id;
  setStatus(state, target, 'thrown', grab.holdTicks, events);
}

interface StrikeOverlap {
  attacker: FighterState;
  target: FighterState;
  move: Move;
  /** The move state of the attacker. A hit on the attacker on this tick can remove it from the fighter. */
  active: ActiveMove;
  /** The index of the hit window in the move. */
  index: number;
  hit: Hit;
}

/** The hit windows of this frame that touch a fighter for the first time. */
function strikeOverlaps(state: GameState, attacker: FighterState, ctx: StepContext): StrikeOverlap[] {
  const move = currentMove(attacker, ctx);
  const active = attacker.move;
  // A landing ends the active frames.
  if (!move || !active || !isActiveFrame(attacker, ctx)) return [];
  return move.hits.flatMap((hit, index) => {
    if (active.frame < hit.fromFrame || active.frame > hit.toFrame) return [];
    const box = hitBox(hit.box, hit, attacker.pos, attacker.facing, bodyScale(attacker, ctx));
    return state.fighters
      .filter((target) => target !== attacker
        && !active.hitLog.some((l) => l.hit === index && l.target === target.id)
        && overlap(box, hurtBox(target, ctx)))
      .map((target) => ({ attacker, target, move, active, index, hit }));
  });
}
