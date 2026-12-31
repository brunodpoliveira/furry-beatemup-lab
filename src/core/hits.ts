// Hits: strikes against hurt boxes, guard, hit stop, stun, launch, knockdown, the combo, the damage scale, meter gain, grabs
// (GDD, sections 6 and 7). The signatures are part of the M2 contract.

import type { Grab, Hit, Move } from '../content/schema.ts';
import { buffedDamage, endFlight, flightOf, startBuff } from './buff.ts';
import type { GameEvent } from './contracts/events.ts';
import type { ActiveMove, FighterState, GameState, StepContext, Vec3 } from './contracts/types.ts';
import { hasBody, holdOf, movementOf, type Hold } from './context.ts';
import { emit } from './emit.ts';
import { bodyScale, hitBox, hurtBox, mulPermille, overlap, type WorldBox } from './geometry.ts';
import { isHeld } from './input.ts';
import { changeMass, massScale } from './mass.ts';
import { drainTick, gainMeter, type DrainHit } from './meter.ts';
import { breakPlaneChange, endAirDash, endFollow, fallTicks, keepInRoom, touchDown } from './movement.ts';
import { currentMove, endForm, isActiveFrame } from './moves.ts';
import { reachHalf } from './planes.ts';
import { guardStops, isLow } from './posture.ts';
import { setStatus } from './status.ts';

/** The hit data that every move type shares. A strike window, a projectile and a beam all give one. */
export type HitData = Omit<Hit, 'fromFrame' | 'toFrame' | 'box' | 'grabs'>;

export type HitResult = 'hit' | 'guard' | 'miss';

const RESULT_ORDER: readonly ActiveMove['result'][] = ['whiff', 'guard', 'hit'];

/**
 * Applies one hit of `move` by `attacker` to `target`. The caller found the touch (`touchesBody`).
 * It handles the safe frames, the guard, damage with the buff and the scale, chip, stun, push, launch, knockdown, hit stop,
 * the combo counter and meter gain. `from.x` is the x of the thing that hit: the push goes away from it.
 * `from.attackerStops` is true for a strike: the attacker gets the hit stop too. A projectile and a beam give false.
 * The level of the hit can beat the guard (`guardStops`). Then `guard_failed` comes, and the hit is a hit with no guard.
 * Armor (`armorOf`) takes the stun, the push, the launch and the knockdown away. The rest of the hit stays.
 * A hit of a move with a drain goes into `drains`. The caller gives them to `drainTick` after all its hits of this tick.
 */
export function applyHit(
  state: GameState, attacker: FighterState, target: FighterState, move: Move, hit: HitData,
  from: { x: number; attackerStops: boolean }, ctx: StepContext, events: GameEvent[], drains: DrainHit[],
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
  const full = buffedDamage(attacker, hit.damage, ctx);
  const guards = isGuarding(target);
  if (guards && guardStops(target, hit.level)) {
    const chips = move.strength === 'special' || move.strength === 'hyper';
    const chip = chips ? mulPermille(full, rules.hit.chipPermille) : 0;
    target.health = Math.max(target.health - chip, 0);
    target.vel = { x: away * mulPermille(hit.push, rules.hit.guardPushPermille) || 0, y: 0, z: 0 }; // Never -0.
    target.recoilX = 0;
    setStatus(state, target, 'blockstun', hit.blockStun, events);
    emit(state, events, 'guarded', { ...shared, chip, blockStun: hit.blockStun, hitStop, advantage: advantage(attacker, target, ctx) });
    gainMeter(state, attacker, mulPermille(gain, rules.meter.guardGainPermille), 'guard', ctx, events);
    return 'guard';
  }
  if (guards) emit(state, events, 'guard_failed', { ...shared, level: hit.level });

  // The hit changes the way of the target, so an attacker in a follow jump does not keep to the old one.
  endFollow(attacker);
  const { damage, scalePermille } = comboDamage(state, target, move, full, ctx);
  const armor = armorOf(target, move, ctx);
  if (armor === 'move' && target.move) target.move.armorLeft -= 1;
  // An attacker that lost its move on this tick has the push of that hit. An object is not the body of its owner.
  if (!armor) react(state, attacker, target, hit, away, ctx, events);
  else if (from.attackerStops && attacker.move) attacker.recoilX = -away * hit.push || 0;
  emit(state, events, 'hit', {
    ...shared, damage, scalePermille, comboHits: target.combo.hits, hitStun: armor ? 0 : hit.hitStun, hitStop,
    advantage: advantage(attacker, target, ctx), ...(armor === 'body' ? { armor: true } : {}),
    ...(armor === 'move' && target.move ? { armor, armorLeft: target.move.armorLeft } : {}),
  });
  gainMeter(state, attacker, gain, 'hit', ctx, events);
  if (move.drain) drains.push({ attacker, target, move, damage });
  return 'hit';
}

/**
 * The armor that takes a hit of `move` on the target now, or null. The guard comes before the armor.
 * body: the armor of the body type (`rules.hit.armor`). It comes first, so the armor of the move does not count its hits.
 * move: `armor` of the move that the target plays, in its frames and while it has hits left.
 */
function armorOf(target: FighterState, move: Move, ctx: StepContext): 'body' | 'move' | null {
  if (ctx.content.rules.hit.armor[target.bodyType].includes(move.strength)) return 'body';
  const armor = currentMove(target, ctx)?.armor;
  if (!armor || !target.move || target.move.armorLeft === 0) return null;
  const { frame } = target.move;
  return frame >= armor.fromFrame && frame <= armor.toFrame && armor.strengths.includes(move.strength) ? 'move' : null;
}

/** True: a hit in this box touches the body of the target. A `high` hit passes over a low body, also when its box reaches down to it. */
export function touchesBody(box: WorldBox, { level }: Pick<HitData, 'level'>, target: FighterState, ctx: StepContext): boolean {
  if (level === 'high' && target.grounded && isLow(target)) return false;
  return hasBody(target, ctx) && overlap(box, hurtBox(target, ctx));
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

/**
 * Does the damage of one hit of `move` through the damage scale, and counts the hit in the combo. Returns the damage and the scale
 * of this hit. A hit of a hyper counts too, but it leaves `combo.scalePermille` as it is. So all hits of one hyper read the same
 * scale, and never less than `hyperScaleMinPermille`. Each other hit takes its scale from the hit count.
 */
function comboDamage(
  state: GameState, target: FighterState, move: Move, full: number, ctx: StepContext,
): { damage: number; scalePermille: number } {
  const { combo } = target;
  const isHyper = move.group === 'hyper';
  const scalePermille = isHyper ? Math.max(combo.scalePermille, ctx.content.rules.hit.hyperScaleMinPermille) : scaleAfter(combo.hits, ctx);
  const damage = mulPermille(full, scalePermille);
  target.health = Math.max(target.health - damage, 0);
  combo.hits += 1;
  combo.damage += damage;
  combo.lastHitTick = state.tick;
  if (!isHyper) combo.scalePermille = scaleAfter(combo.hits, ctx);
  return { damage, scalePermille };
}

/** The damage part of the hit that comes after this number of hits. Hit number `scaleFromHit` loses the first step. */
function scaleAfter(hits: number, ctx: StepContext): number {
  const { scaleFromHit, scaleStepPermille, scaleMinPermille } = ctx.content.rules.hit;
  const steps = Math.max(hits + 2 - scaleFromHit, 0);
  return Math.max(1000 - steps * scaleStepPermille, scaleMinPermille);
}

/** What a hit with no guard does to the body of the target: the end of its move, then the spike, the launch, the knockdown or the stun. */
function react(
  state: GameState, attacker: FighterState, target: FighterState, hit: HitData, away: number, ctx: StepContext, events: GameEvent[],
): void {
  const rules = ctx.content.rules.hit;
  breakMove(state, target, 'hit', ctx, events);
  target.recoilX = 0;
  if (!target.grounded || hit.launch) {
    if (!target.grounded) target.combo.gravityPermille += rules.gravityStepPermille;
    if (!target.grounded && hit.spike) {
      spike(state, target, attacker.id, away * hit.spike.vx || 0, hit.spike, events);
      return;
    }
    const { vx, vy } = hit.launch ?? { vx: hit.push, vy: rules.airHitSpeedY };
    launch(state, target, away * vx || 0, vy, events);
    return;
  }
  target.vel = { x: away * hit.push || 0, y: 0, z: 0 };
  if (hit.knockdown) {
    knockDown(state, target, rules.knockdownTicks, ctx, events);
  } else {
    setStatus(state, target, 'hitstun', hit.hitStun, events);
  }
}

/** The fighter lies on the floor with this timer. Each knockdown takes the points of `mass.loss.knockdown` from it. */
function knockDown(state: GameState, f: FighterState, ticks: number, ctx: StepContext, events: GameEvent[]): void {
  setStatus(state, f, 'knockdown', ticks, events);
  emit(state, events, 'knocked_down', { target: f.id });
  const loss = ctx.fighterById.get(f.fighterId)?.mass?.loss?.knockdown ?? 0;
  changeMass(state, f, f.mass - loss, 'knockdown', null, ctx, events);
}

/**
 * Ends the plane change, the move with its form, the dash in the air, the rule of the follow jump and the flight of a target that a hit
 * or a grab touched.
 */
function breakMove(state: GameState, target: FighterState, by: 'hit' | 'grab', ctx: StepContext, events: GameEvent[]): void {
  breakPlaneChange(state, target, by, ctx, events);
  endAirDash(state, target, 'hit', events);
  endFollow(target);
  endFlight(state, target, 'hit', ctx, events);
  if (!target.move) return;
  endForm(state, target, 'hit', ctx, events);
  emit(state, events, 'move_ended', { fighter: target.id, moveId: target.move.moveId, frames: target.move.frame, reason: 'hit' });
  target.move = null;
  target.waitTicks = 0;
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

/** Sends a target down to the floor: a spike, or the slam of a grab. The first one of a combo gives a bounce there. */
function spike(
  state: GameState, target: FighterState, by: number, vx: number, data: { speedDown: number; bounceSpeed: number }, events: GameEvent[],
): void {
  launch(state, target, vx, -data.speedDown, events);
  target.spikesTaken += 1;
  if (target.spikesTaken > 1 || data.bounceSpeed === 0) return;
  target.bounceSpeed = data.bounceSpeed;
  target.bounceBy = by;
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
  // The next part of a series can follow. That depends on the last result, and each part can have a landing or a link of its own.
  if (m.link) return null;
  // The plain end counts, also for a move that gives a form. A move that waits in its form is after it, so it needs no more ticks.
  if (!m.endsOnLanding) return Math.max(m.startup + m.active + m.recovery - f.move.frame, 0) + Math.max(f.waitTicks - 1, 0);
  if (!f.grounded) {
    const landing = fallTicks(f, ctx);
    // On the last tick of the air recovery, a landing comes first.
    const inTheAir = f.move.landedAtFrame > 0 || m.airRecovery === undefined ? Infinity : m.startup + m.active + m.airRecovery - f.move.frame;
    // The landing tick plays the first recovery frame.
    return landing <= inTheAir ? landing + Math.max(m.recovery - 1, 0) : inTheAir;
  }
  if (f.move.landedAtFrame > 0 || m.stance === 'air') return Math.max(f.move.landedAtFrame + m.recovery - f.move.frame, 0);
  return null; // The move did not leave the ground yet.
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
      knockDown(state, f, rules.knockdownTicks - 1, ctx, events);
      break;
    case 'knockdown':
      if (f.ticksLeft > 0) f.ticksLeft -= 1;
      else setStatus(state, f, 'getup', rules.getupTicks - 1, events);
      break;
    case 'getup':
      if (f.ticksLeft > 0) {
        f.ticksLeft -= 1;
      } else {
        f.heldBy = -1; // After a pin.
        setStatus(state, f, 'neutral', 0, events);
        emit(state, events, 'got_up', { target: f.id });
      }
      break;
    case 'thrown':
      holdTick(state, f, ctx, events);
      break;
    default:
  }
  endCombo(state, f, events);
}

/** One tick of a fighter in a hold: the pull, the hits of the hold, and the end after the last hold tick. */
function holdTick(state: GameState, f: FighterState, ctx: StepContext, events: GameEvent[]): void {
  const hold = holdOf(f, ctx);
  const attacker = holderOf(state, f);
  if (!hold || !attacker) {
    // Nobody holds it, so there is no pull, no hit and no throw: only the time.
    if (f.ticksLeft > 0) f.ticksLeft -= 1;
    else letGo(state, f, 0, events);
    return;
  }
  const { move, grab } = hold;
  // This comes before the end of the hold: a hit on the last hold tick breaks the hold too.
  if (grab.attackerWaits && attacker.move?.moveId !== move.id) {
    emit(state, events, 'grab_ended', { ...grabDetail(attacker, f, hold), end: 'broken' });
    letGo(state, f, 0, events);
    return;
  }
  if (f.ticksLeft === 0) {
    endHold(state, f, attacker, hold, ctx, events);
    return;
  }
  f.ticksLeft -= 1;
  const tick = grab.holdTicks - f.ticksLeft;
  if (grab.pull && tick < grab.pull.ticks) {
    // An equal part of the way for each tick that is left. `followTick` does the last part.
    const to = holdPoint(attacker, grab.pull, ctx);
    const left = grab.pull.ticks - tick + 1;
    for (const axis of ['x', 'y', 'z'] as const) f.pos[axis] += Math.trunc((to[axis] - f.pos[axis]) / left);
  }
  const { holdHits } = grab;
  if (!holdHits || tick < holdHits.firstTick) return;
  const since = tick - holdHits.firstTick;
  if (since % holdHits.gapTicks !== 0 || since / holdHits.gapTicks >= holdHits.count) return;
  const { damage, scalePermille } = comboDamage(state, f, move, buffedDamage(attacker, holdHits.damage, ctx), ctx);
  // A hit of the hold has no hit stop, so the gap between two hits is the gap of the data.
  emit(state, events, 'hit', {
    attacker: attacker.id, target: f.id, moveId: move.id, damage, scalePermille, comboHits: f.combo.hits,
    hitStun: 0, hitStop: 0, advantage: null, hold: true,
  });
  gainMeter(state, attacker, ctx.content.rules.meter.gain[move.strength], 'hit', ctx, events);
  if (move.drain) drainTick(state, [{ attacker, target: f, move, damage }], ctx, events);
}

/** The fighter that holds this one. */
function holderOf(state: GameState, f: FighterState): FighterState | undefined {
  return state.fighters.find((a) => a.id === f.heldBy);
}

/** The place where the attacker holds its target. */
function holdPoint(attacker: FighterState, pull: NonNullable<Grab['pull']>, ctx: StepContext): Vec3 {
  const scale = bodyScale(attacker, ctx);
  return {
    x: attacker.pos.x + attacker.facing * mulPermille(pull.x, scale),
    y: attacker.pos.y + mulPermille(pull.y, scale),
    z: attacker.pos.z,
  };
}

/** After the movement of all fighters: a target at the hold point goes with its attacker. A pull does not go through a wall. */
function followTick(state: GameState, f: FighterState, ctx: StepContext, events: GameEvent[]): void {
  const grab = holdOf(f, ctx)?.grab;
  const attacker = holderOf(state, f);
  if (!grab?.pull || !attacker) return;
  if (grab.holdTicks - f.ticksLeft >= grab.pull.ticks) f.pos = holdPoint(attacker, grab.pull, ctx);
  touchFloor(state, f, events);
  keepInRoom(f, ctx);
}

/** The height of a held fighter tells if it is on the floor. When it comes there from the air, that is a landing. */
function touchFloor(state: GameState, f: FighterState, events: GameEvent[]): void {
  if (f.pos.y !== 0) f.grounded = false;
  else if (!f.grounded) touchDown(state, f, events);
}

/** The end of the hold, from the data. The attacker gets the points of `feed` here, so a hold that breaks gives none. */
function endHold(state: GameState, f: FighterState, attacker: FighterState, hold: Hold, ctx: StepContext, events: GameEvent[]): void {
  const { slam, release, pin, feed = 0 } = hold.grab;
  const end = slam ? 'slam' : release ? 'release' : pin ? 'pin' : 'throw';
  emit(state, events, 'grab_ended', { ...grabDetail(attacker, f, hold), end });
  changeMass(state, attacker, attacker.mass + feed, 'feed', hold.move.id, ctx, events);
  if (release) {
    letGo(state, f, release.stunTicks, events);
    return;
  }
  f.heldMove = -1;
  if (pin) {
    // `heldBy` stays until it gets up, so the two bodies do not push.
    f.pos = { x: attacker.pos.x, y: 0, z: attacker.pos.z };
    touchFloor(state, f, events);
    f.knockdownOnLanding = false;
    knockDown(state, f, ctx.content.rules.hit.knockdownTicks - 1, ctx, events);
    return;
  }
  f.heldBy = -1;
  // `connectGrab` put the end speed in `vel`.
  if (slam) spike(state, f, attacker.id, f.vel.x, slam, events);
  else launch(state, f, f.vel.x, f.vel.y, events);
}

/** Makes a held fighter free where it is: after this stun on the floor, or in a free fall. */
function letGo(state: GameState, f: FighterState, stunTicks: number, events: GameEvent[]): void {
  f.vel = { x: 0, y: 0, z: 0 };
  f.heldBy = -1;
  f.heldMove = -1;
  f.hangTicks = 0;
  f.knockdownOnLanding = false;
  touchFloor(state, f, events);
  if (!f.grounded) setStatus(state, f, 'air', 0, events);
  else if (stunTicks > 0) setStatus(state, f, 'hitstun', stunTicks - 1, events);
  else setStatus(state, f, 'neutral', 0, events);
}

/** The part that the events of all holds share. */
function grabDetail(attacker: FighterState, target: FighterState, { move, grab }: Hold): Record<string, unknown> {
  return { attacker: attacker.id, target: target.id, moveId: move.id, hide: grab.hide ?? false };
}

/** Ends the combo on a fighter that is not in hitstun, launched or thrown. */
function endCombo(state: GameState, f: FighterState, events: GameEvent[]): void {
  const { hits, damage } = f.combo;
  if (f.status === 'hitstun' || f.status === 'launched' || f.status === 'thrown') return;
  if (hits === 0) {
    // A grab with no damage is no hit of the combo. But it can count a spike and make the fall faster.
    f.spikesTaken = 0;
    f.combo.gravityPermille = 1000;
    return;
  }
  emit(state, events, 'combo_ended', { target: f.id, hits, damage });
  f.combo = { hits: 0, damage: 0, scalePermille: 1000, gravityPermille: 1000, lastHitTick: -1, shoves: 0 };
  f.spikesTaken = 0;
  if (f.control === 'dummy') state.training.comboEndedTick = state.tick;
}

/**
 * After movement: the held targets go with their attackers. Then the active hit windows of strikes and rushes against the
 * hurt boxes, the runs that a guard stops, the grabs that the hits start, and the moves of the type `grab`.
 */
export function hitsTick(state: GameState, ctx: StepContext, events: GameEvent[]): void {
  for (const f of state.fighters) followTick(state, f, ctx, events);
  // Find all overlaps first. So two fighters that hit each other on one tick both hit.
  const found = state.fighters.flatMap((attacker) => strikeOverlaps(state, attacker, ctx));
  const grabs: StrikeOverlap[] = [];
  const firstHits: StrikeOverlap[] = [];
  const guards: StrikeOverlap[] = [];
  /** The moves that have a hit with no guard on this tick. */
  const connected = new Set<ActiveMove>();
  const drains: DrainHit[] = [];
  for (const overlapNow of found) {
    const { attacker, target, move, active, index, hit } = overlapNow;
    const inAir = !attacker.grounded && !target.grounded;
    // The hit can use the last armor of the move of the target, so ask before it.
    const armored = armorOf(target, move, ctx) !== null;
    const result = applyHit(state, attacker, target, move, hit, { x: attacker.pos.x, attackerStops: true }, ctx, events, drains);
    if (result === 'miss') continue;
    // A hit on the attacker on this tick took its move. Then it does not hang. A fighter in flight has no fall to change.
    if (inAir && result === 'hit' && attacker.move === active && !flightOf(attacker, ctx)) {
      if (hit.spike) fall(attacker);
      else hang(attacker, target, ctx);
    }
    active.hitLog.push({ hit: index, target: target.id });
    if (result === 'hit' && active.result !== 'hit') firstHits.push(overlapNow);
    if (result === 'hit') connected.add(active);
    else guards.push(overlapNow);
    raiseResult(active, result);
    // Armor keeps the status of the target, so the hold does not start.
    if (hit.grabs && result === 'hit' && !armored) grabs.push(overlapNow);
  }
  // The buff starts after all strikes, so two targets of one strike take the same damage.
  for (const { attacker, target, move } of firstHits) startBuff(state, attacker, move, 'hit', target, ctx, events);
  // A hit on the same tick wins over a guard. A hit on the attacker took its move, so there is nothing to stop.
  for (const { attacker, move, active } of guards) {
    if (move.endsOnGuard && attacker.move === active && !connected.has(active)) stopOnGuard(state, attacker, move, active, ctx, events);
  }
  // "On hit, grab" comes after all strikes: a hit on the attacker on this tick took its move, so it grabs nobody.
  for (const { attacker, target, move, active } of grabs) {
    if (attacker.move !== active || attacker.waitTicks > 0 || !move.grab) continue;
    // Two attackers can touch one target on this tick. The first one gets it, and then the target is safe.
    if (!fitsTargets(target, move.grab) || isSafe(target, 'throw', ctx)) continue;
    // The hold replaces the stun of the target and the rest of the move, so the `hit` of the strike has no advantage.
    changeAdvantage(events, 'hit', attacker, move, (detail) => (detail.target === target.id ? null : detail.advantage));
    connectGrab(state, attacker, target, { move, grab: move.grab }, ctx, events, drains);
  }
  // The strikes come first: a hit on a fighter ends its grab on this tick.
  grabsTick(state, ctx, events, drains);
  drainTick(state, drains, ctx, events);
}

/**
 * Ends the active frames of a move with `endsOnGuard`. The fighter stops on its last active frame, so its first recovery frame
 * plays on the first tick after the hit stop. In the air, it keeps its fall.
 */
function stopOnGuard(state: GameState, attacker: FighterState, move: Move, active: ActiveMove, ctx: StepContext, events: GameEvent[]): void {
  active.frame = move.startup + move.active;
  // A leap that did not start does not come any more, so its landing recovery starts here. Without this, the move has no end.
  if (move.endsOnLanding && attacker.grounded && active.landedAtFrame === 0) active.landedAtFrame = active.frame;
  attacker.vel.x = 0;
  endFollow(attacker);
  // The frame stays for the hit stop, and other fighters can move then. So the log closes each hit window for each of them.
  const isOpen = (hit: number, target: number): boolean => !active.hitLog.some((l) => l.hit === hit && l.target === target);
  const closed = move.hits.flatMap((_, hit) => state.fighters
    .filter((t) => t !== attacker && isOpen(hit, t.id))
    .map((t) => ({ hit, target: t.id })));
  // The real entries stay last: a follow jump looks for the newest one.
  active.hitLog = [...closed, ...active.hitLog];
  // The attacker needs only its recovery now.
  const needs = ticksToFree(attacker, ctx);
  changeAdvantage(events, 'guarded', attacker, move, ({ blockStun }) => (needs === null ? null : (blockStun as number) - needs));
}

/** Gives a new advantage to the events of one strike on this tick. */
function changeAdvantage(
  events: GameEvent[], name: 'hit' | 'guarded', attacker: FighterState, move: Move, advantageOf: (detail: GameEvent['detail']) => unknown,
): void {
  // `events` holds the events of this tick only.
  events.forEach((e, i) => {
    const { detail } = e;
    if (e.name !== name || detail.attacker !== attacker.id || detail.moveId !== move.id) return;
    events[i] = { ...e, detail: { ...detail, advantage: advantageOf(detail) } };
  });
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

/** A move of the type `grab` on an active frame, with the fighter that it reaches. */
interface GrabTry {
  attacker: FighterState;
  active: ActiveMove;
  hold: Hold;
  target: FighterState | undefined;
}

/**
 * Resolves the moves of the type `grab` that are on an active frame and did not connect yet. All targets come from the state before
 * a grab connects. So two fighters that are the target of each other both get nothing on this tick, and no place in
 * `state.fighters` has an advantage. Each of them tries again on its next active frame. The last one gives the miss.
 */
function grabsTick(state: GameState, ctx: StepContext, events: GameEvent[], drains: DrainHit[]): void {
  const tries = state.fighters.map((f) => grabTry(state, f, ctx)).filter((t) => t !== null);
  if (tries.length === 0) return;
  const miss = ({ attacker, hold }: GrabTry): void => emit(state, events, 'grab_missed', { attacker: attacker.id, moveId: hold.move.id });
  const clashes = tries.filter((t) => tries.some((o) => o.attacker === t.target && o.target === t.attacker));
  clashes.filter(isLastTry).forEach(miss);
  const others = tries.filter((t) => !clashes.includes(t));
  for (const { attacker, active, hold, target } of others) {
    // Another grab on this tick can take the move of the attacker, or the target.
    if (!target || attacker.move !== active || !canBeGrabbed(target, ctx)) continue;
    connectGrab(state, attacker, target, hold, ctx, events, drains);
    raiseResult(active, 'hit');
  }
  // A fighter that a grab took on this tick has no move, so it does not miss.
  others.filter((t) => t.attacker.move === t.active && t.active.result !== 'hit' && isLastTry(t)).forEach(miss);
}

/**
 * True: a grab with no target on this tick is a miss. That is the last active frame. A hit that armor takes can hold the fighter on
 * that frame for its hit stop. Then a grab with more active frames waits for the end of the hit stop, so it misses one time.
 * A grab with one active frame does not wait: it gives a miss on each tick of that hit stop, as before the grabs with a run.
 */
function isLastTry({ attacker, active, hold: { move } }: GrabTry): boolean {
  return active.frame === move.startup + move.active && (move.active === 1 || attacker.hitStop === 0);
}

/** The grab that a fighter does on this tick, or null. A grab looks on each active frame, until it connects. */
function grabTry(state: GameState, attacker: FighterState, ctx: StepContext): GrabTry | null {
  const move = currentMove(attacker, ctx);
  const active = attacker.move;
  if (move?.type !== 'grab' || !move.grab || !active || attacker.waitTicks > 0) return null;
  if (active.result === 'hit' || !isActiveFrame(attacker, ctx)) return null;
  const { grab } = move;
  const { nearTmm = 0, rangeTmm = 0, reach = 0 } = grab;
  // The step of the mass scales the grab box along x and y. The body type does not scale it, and nothing scales the reach.
  const scale = massScale(attacker, ctx);
  const near = mulPermille(nearTmm, scale);
  const far = mulPermille(rangeTmm, scale);
  const ahead = (f: FighterState): number => attacker.facing * (f.pos.x - attacker.pos.x);
  // The z rule of a hit: the band of the reach touches the band of the body.
  const aside = (f: FighterState): number => Math.abs(f.pos.z - attacker.pos.z);
  const bands = reachHalf(reach, ctx) + ctx.content.rules.planes.bodyBandTmm;
  const target = state.fighters
    .filter((f) => f !== attacker && canBeGrabbed(f, ctx) && fitsTargets(f, grab) && fitsHeight(attacker, f, grab, ctx)
      && ahead(f) >= near && ahead(f) <= far && aside(f) < bands)
    .sort((a, b) => ahead(a) - ahead(b) || aside(a) - aside(b))[0];
  return { attacker, active, hold: { move, grab }, target };
}

/** The guard does not stop a grab, and a stun on the ground does. A launched target in the air can be grabbed. */
function canBeGrabbed(f: FighterState, ctx: StepContext): boolean {
  return f.status !== 'hitstun' && f.status !== 'blockstun' && !isSafe(f, 'throw', ctx);
}

function fitsTargets(f: FighterState, { targets = 'ground' }: Grab): boolean {
  return targets === 'both' || (targets === 'ground') === f.grounded;
}

/** True: the body box of the target touches the height of the grab box, at the step of the attacker. */
function fitsHeight(attacker: FighterState, target: FighterState, { height }: Grab, ctx: StepContext): boolean {
  if (!height) return true;
  const scale = massScale(attacker, ctx);
  const low = attacker.pos.y + mulPermille(height.y, scale);
  const body = hurtBox(target, ctx);
  return low < body.y1 && body.y0 < low + mulPermille(height.h, scale);
}

function connectGrab(
  state: GameState, attacker: FighterState, target: FighterState, hold: Hold, ctx: StepContext, events: GameEvent[], drains: DrainHit[],
): void {
  const { move, grab } = hold;
  emit(state, events, 'grab_connected', { ...grabDetail(attacker, target, hold), holdTicks: grab.holdTicks });
  breakMove(state, target, 'grab', ctx, events);
  endFollow(attacker);
  target.recoilX = 0;
  if (grab.damage > 0) {
    const { damage } = comboDamage(state, target, move, buffedDamage(attacker, grab.damage, ctx), ctx);
    if (move.drain) drains.push({ attacker, target, move, damage });
  }
  // A grab in the air makes the next fall faster, as a hit does, so a juggle ends. The strike of "on hit, grab" did it before.
  if (!target.grounded && move.type === 'grab') target.combo.gravityPermille += ctx.content.rules.hit.gravityStepPermille;
  // The hold decides the motion now, so the bounce of an earlier spike goes.
  target.bounceSpeed = 0;
  target.bounceBy = -1;
  // `vel` does not move a thrown fighter. It keeps the end speed, with the facing of now, until `endHold`.
  // A throw without `attackerWaits` does not need the move of the attacker, which can end before the hold.
  const { vx, vy } = grab.throw ?? (grab.slam ? { vx: grab.slam.vx, vy: -grab.slam.speedDown } : { vx: 0, vy: 0 });
  target.vel = { x: attacker.facing * vx || 0, y: vy, z: 0 };
  target.heldBy = attacker.id;
  target.heldMove = ctx.content.moves.indexOf(move);
  setStatus(state, target, 'thrown', grab.holdTicks, events);
  startBuff(state, attacker, move, 'hold', target, ctx, events);
  if (!grab.attackerWaits || !attacker.move) return;
  // The attacker stands on its last active frame for `holdTicks` ticks. Its first recovery frame plays on the tick of the end.
  attacker.waitTicks = grab.holdTicks + 1;
  attacker.move.frame = move.startup + move.active;
  // It does not move along the stage or along the depth for the hold. In the air, it falls straight down and lands.
  attacker.vel = { x: 0, y: attacker.grounded ? 0 : Math.min(attacker.vel.y, 0), z: 0 };
  attacker.hangTicks = 0;
  attacker.recoilX = 0;
  // Both start the hold on one tick.
  attacker.hitStop = Math.max(attacker.hitStop, target.hitStop);
  target.hitStop = attacker.hitStop;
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
  if (!move || !active || attacker.waitTicks > 0 || !isActiveFrame(attacker, ctx)) return [];
  return move.hits.flatMap((hit, index) => {
    if (active.frame < hit.fromFrame || active.frame > hit.toFrame) return [];
    const box = hitBox(hit.box, hit, attacker.pos, attacker.facing, bodyScale(attacker, ctx), ctx);
    return state.fighters
      .filter((target) => target !== attacker
        && !active.hitLog.some((l) => l.hit === index && l.target === target.id)
        && touchesBody(box, hit, target, ctx))
      .map((target) => ({ attacker, target, move, active, index, hit }));
  });
}
