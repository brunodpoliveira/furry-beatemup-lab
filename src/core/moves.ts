// Moves: selection from inputs, the frame counter, self motion, cancels and the chain rule (GDD, section 7).
// The signatures are part of the M2 contract.

import type { Button, CancelTarget, Move } from '../content/schema.ts';
import { moveToStart, startBuff } from './buff.ts';
import type { GameEvent } from './contracts/events.ts';
import type { FighterState, GameState, StepContext } from './contracts/types.ts';
import { isRunning, movementOf } from './context.ts';
import { autoStep, easyWays, waitingButtons, type InputWay } from './easy.ts';
import { emit } from './emit.ts';
import { freshPresses, motionDone, usePresses } from './input.ts';
import { canAirJump, endAirDash, endFollow, keepInRoom, motionOn, startAirJump, startFollowJump, startJump, turn } from './movement.ts';
import { spawnObject } from './objects.ts';
import { isFree, setStatus } from './status.ts';

/**
 * Starts a move from the fresh presses of a fighter, when a rule permits it:
 * the fighter is free, or its move has a cancel rule that fits (target group, cause, frame range, chain step not used),
 * or the move replaces a normal that just started from one of its buttons (`canReplace`).
 * `ctx.movesByStyle` gives the priority. A hyper needs its meter cost, and starts the freeze.
 * While a borrow runs, the input of a move with borrow data starts a lent move (`moveToStart`). The buttons, the motion and the
 * place in the priority are those of the input. All the other conditions are those of the move that starts.
 * In the input mode `easy`, a move also starts from its easy input (easy.ts). Its other conditions stay.
 * When no other rule starts a move or a jump, a press of an attack button asks for the next entry of the auto list.
 * A fighter that is free on the ground turns to the side of the stick first (`turnsFirst`), so its move reads the new facing.
 * `launched` holds the launched fighters in the air as they were before a fighter moved on this tick. The follow jump aims at them.
 */
export function moveSelect(state: GameState, f: FighterState, launched: readonly FighterState[], ctx: StepContext, events: GameEvent[]): void {
  const fresh = freshPresses(f.input);
  // A fighter that waits for its hold cannot cancel.
  if (fresh.length === 0 || f.waitTicks > 0) return;
  if (turnsFirst(f, fresh)) turn(state, f, events);
  const next = findStart(state, f, fresh, ctx);
  if (next) {
    if (canReplace(f, next.move, next.way, ctx)) dropReplaced(state, f, ctx, events);
    startMove(state, f, moveToStart(f, next.move, ctx), next.way, ctx, events);
  } else if (fresh.includes('jump') && canCancelIntoJump(f, ctx)) {
    cancelIntoJump(state, f, launched, 'jump', ctx, events);
  } else {
    startAutoStep(state, f, fresh, launched, ctx, events);
  }
}

/**
 * True: a fresh attack press can start a move of a fighter that is free on the ground. A dash and a run keep their facing.
 * `movementTick` turns only a fighter with no move. So without this rule, fast presses start each move on the old side.
 */
function turnsFirst(f: FighterState, fresh: readonly Button[]): boolean {
  return f.grounded && (f.status === 'neutral' || f.status === 'guard') && fresh.some((b) => b !== 'jump' && b !== 'guard');
}

/** Starts the next entry of the auto list, when a cancel rule of the move that plays permits it now. */
function startAutoStep(
  state: GameState, f: FighterState, fresh: readonly Button[], launched: readonly FighterState[], ctx: StepContext, events: GameEvent[],
): void {
  const auto = autoStep(state, f, ctx);
  if (!auto) return;
  if (auto.entry === 'jump') {
    if (canCancelIntoJump(f, ctx)) cancelIntoJump(state, f, launched, auto.button, ctx, events);
    return;
  }
  const m = ctx.moveById.get(auto.entry);
  const way: InputWay = { input: { motion: 'none', buttons: [auto.button] }, easy: 'auto' };
  if (m && canStart(state, f, m, way, fresh, ctx)) startMove(state, f, moveToStart(f, m, ctx), way, ctx, events);
}

/** The first move of the style, in the order of the priority, that can start now, with the input that starts it. */
function findStart(state: GameState, f: FighterState, fresh: readonly Button[], ctx: StepContext): { move: Move; way: InputWay } | undefined {
  const easy = easyWays(f, ctx);
  const waiting = waitingButtons(state, f, ctx);
  for (const move of ctx.movesByStyle.get(f.styleId) ?? []) {
    const waits = (move.group === 'normal' || move.group === 'command') && move.input.buttons.some((b) => waiting.includes(b));
    const manual: InputWay = { input: move.input, easy: null };
    if (!waits && canStart(state, f, move, manual, fresh, ctx)) return { move, way: manual };
    const way = easy.get(move.id);
    if (way && canStart(state, f, move, way, fresh, ctx)) return { move, way };
  }
  return undefined;
}

/** True: the fresh presses give this input of `m`, and a rule permits the start now. */
function canStart(state: GameState, f: FighterState, m: Move, way: InputWay, fresh: readonly Button[], ctx: StepContext): boolean {
  if ((m.stance === 'ground') !== f.grounded || !buttonsToPress(f, m, way, ctx).every((b) => fresh.includes(b))) return false;
  const starts = moveToStart(f, m, ctx);
  return (starts.stance === 'ground') === f.grounded
    && (m.onlyFrom !== 'run' || isRunning(f, ctx) || (f.moveFromRun === 1 && canReplace(f, m, way, ctx)))
    && f.meter >= starts.meterCost
    && hasObjectLeft(state, f, starts)
    && (isFree(f) || canReplace(f, m, way, ctx) || canCancelInto(f, starts, ctx))
    && motionDone(f.input, way.input.motion, state.tick, ctx);
}

/** True: the fighter has a jump left, and the move that plays has a `jump` cancel that fits now. */
function canCancelIntoJump(f: FighterState, ctx: StepContext): boolean {
  return (f.grounded || canAirJump(f, ctx)) && hasCancel(f, 'jump', ctx);
}

/**
 * In the air: an air jump. On the ground: the follow jump after a launch, or else a jump toward the facing.
 * `button` is the press that asks for it: the jump button, or the attack button of an auto step.
 */
function cancelIntoJump(
  state: GameState, f: FighterState, launched: readonly FighterState[], button: Button, ctx: StepContext, events: GameEvent[],
): void {
  const target = movementOf(f, ctx).followJump.ticks > 0 ? launchedTarget(f, launched, ctx) : undefined;
  endMove(state, f, 'cancel', events);
  usePresses(f.input, [button]);
  if (!f.grounded) {
    startAirJump(state, f, ctx, events);
    return;
  }
  if (target) startFollowJump(state, f, target, ctx, events);
  else startJump(state, f, f.facing, ctx, events);
}

/** True: the fighter is in the air after a launch, so a follow jump can aim at it. */
export function isInLaunch(f: FighterState): boolean {
  return f.status === 'launched' && !f.grounded;
}

/** The fighter that the move of `f` launched last, while it is still in the air. A guarded hit does not launch. */
function launchedTarget(f: FighterState, launched: readonly FighterState[], ctx: StepContext): FighterState | undefined {
  const hits = currentMove(f, ctx)?.hits ?? [];
  const log = f.move?.hitLog.findLast((l) => hits[l.hit]?.launch);
  return launched.find((t) => t.id === log?.target);
}

/**
 * The window for the second button (GDD, section 7). True: the normal that plays started from a free status at most
 * `input.multiPressTicks` ticks ago, it is in its startup with no result, and the input of `target` needs its buttons and more.
 * The caller checks that the other buttons are fresh. The normal used its own button, so that one is not fresh.
 * An easy input also replaces a command move, because the stick of its slot can start one with the first button.
 */
function canReplace(f: FighterState, target: Move, { input, easy }: InputWay, ctx: StepContext): boolean {
  const { move } = f;
  const from = currentMove(f, ctx);
  if (!move || !from || f.status !== 'move') return false;
  if (from.group !== 'normal' && !(easy !== null && from.group === 'command')) return false;
  return target.stance === from.stance
    && input.buttons.length > from.input.buttons.length
    && from.input.buttons.every((b) => input.buttons.includes(b))
    && move.frame <= ctx.content.rules.input.multiPressTicks
    && move.frame <= from.startup
    && move.result === 'whiff'
    // A cancel does not start the status again, so after it `statusTicks` is more than the frame.
    && f.statusTicks === move.frame;
}

/** The buttons that must be fresh to start `target` with this input now. */
function buttonsToPress(f: FighterState, target: Move, way: InputWay, ctx: StepContext): readonly Button[] {
  const used = canReplace(f, target, way, ctx) ? (currentMove(f, ctx)?.input.buttons ?? []) : [];
  return way.input.buttons.filter((b) => !used.includes(b));
}

/** Ends the normal or the command move that another move replaces, and takes back its place in the chain and its speed. */
function dropReplaced(state: GameState, f: FighterState, ctx: StepContext, events: GameEvent[]): void {
  const from = currentMove(f, ctx);
  if (!from || !f.move) return;
  const { frame } = f.move;
  endMove(state, f, 'replace', events);
  f.chainUsed = f.chainUsed.filter((id) => id !== from.id);
  // `startMove` stops a fighter on the ground. In the air, the speed of the jump stays when the normal did not change it.
  if (from.selfMotion.some((s) => s.fromFrame <= frame)) f.vel = { x: 0, y: 0, z: 0 };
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
  // A throw never comes from a chain, in any group. The grab of a strike starts from its hit, so it does not come here.
  if (target.type === 'grab') return false;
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

/** `input` is what the player gave. For a lent move and for an easy input, it is not the input of `m`. */
function startMove(state: GameState, f: FighterState, m: Move, { input, easy }: InputWay, ctx: StepContext, events: GameEvent[]): void {
  const cancelOf = f.move?.moveId ?? null;
  if (f.move) endMove(state, f, 'cancel', events);
  else if (f.grounded) f.chainUsed = [];
  if (m.group === 'normal') f.chainUsed.push(m.id);

  usePresses(f.input, input.buttons);
  endAirDash(state, f, 'move', events);
  // A cancel and a replace keep the status "move", so the start of the first move counts.
  if (f.status !== 'move') f.moveFromRun = isRunning(f, ctx) ? 1 : 0;
  setStatus(state, f, 'move', 0, events);
  f.move = { moveId: m.id, frame: 0, result: 'whiff', hitLog: [], landedAtFrame: 0, armorLeft: m.armor?.hits ?? 0 };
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
  if (input.motion !== 'none') emit(state, events, 'motion_read', { fighter: f.id, motion: input.motion, moveId: m.id });
  emit(state, events, 'move_started', { fighter: f.id, moveId: m.id, cancelOf, ...(easy ? { easy } : {}) });
}

/** Removes the move and emits `move_ended`. The caller sets the next status. */
function endMove(state: GameState, f: FighterState, reason: 'done' | 'cancel' | 'land' | 'replace', events: GameEvent[]): void {
  if (!f.move) return;
  emit(state, events, 'move_ended', { fighter: f.id, moveId: f.move.moveId, frames: f.move.frame, reason });
  f.move = null;
}

/**
 * Plays one frame of the move of a fighter: self motion, the warp, the events of the first active and the first recovery frame,
 * the end of the move. objects.ts reads the first active frame of a projectile and a beam. hits.ts reads the hit windows.
 */
export function moveTick(state: GameState, f: FighterState, ctx: StepContext, events: GameEvent[]): void {
  const m = currentMove(f, ctx);
  if (!m || !f.move) return;
  if (f.waitTicks > 0) f.waitTicks -= 1;
  if (f.waitTicks > 0) return;
  f.move.frame += 1;
  const { frame } = f.move;
  selfMotion(f, m, frame);
  // A landing ends the active part of the move, so it takes a later warp away too.
  if (m.warp?.frame === frame && !hasLanded(f, m)) warp(state, f, m.warp, ctx, events);

  if (frame === m.startup + 1 && isActiveFrame(f, ctx)) {
    emit(state, events, 'move_active', { fighter: f.id, moveId: m.id, frame });
    startBuff(state, f, m, 'active', null, ctx, events);
    spawnObject(state, f, m, ctx, events);
  }
  const recovery = recoveryOf(f, m);
  if (!recovery) return;
  const { before, ticks, reason } = recovery;
  if (frame === before + 1 && ticks > 0) emit(state, events, 'move_recovery', { fighter: f.id, moveId: m.id, frame });
  if (frame >= before + ticks) {
    endMove(state, f, reason, events);
    // An air move ends with "done" only by its air recovery. A new air chain can start then.
    if (m.stance === 'air' && reason === 'done') f.chainUsed = [];
    setStatus(state, f, f.grounded ? 'neutral' : 'air', 0, events);
  }
}

/** Puts the fighter at its new place at once, with no speed (`warp` of the move). The walls stop it. */
function warp(state: GameState, f: FighterState, { x, y, turn }: NonNullable<Move['warp']>, ctx: StepContext, events: GameEvent[]): void {
  const from = { ...f.pos };
  f.pos.x += f.facing * x;
  f.pos.y += y;
  if (y > 0) f.grounded = false;
  f.vel = { x: 0, y: 0, z: 0 };
  f.recoilX = 0;
  f.hangTicks = 0;
  endFollow(f);
  keepInRoom(f, ctx);
  emit(state, events, 'warped', { fighter: f.id, moveId: f.move?.moveId, from, to: { ...f.pos } });
  if (!turn) return;
  f.facing = f.facing === 1 ? -1 : 1;
  emit(state, events, 'facing_changed', { fighter: f.id, facing: f.facing });
}

/** The speed that the move gives on this frame. In the air, the speed stays when no range sets it. In flight, `flightTick` sets it. */
function selfMotion(f: FighterState, m: Move, frame: number): void {
  const range = motionOn(m, frame);
  if (range) {
    endFollow(f); // The move gives the speed now.
    f.vel.x = f.facing * range.vx || 0; // Never -0.
    if (frame === range.fromFrame && range.vy !== 0) {
      f.vel.y = range.vy;
      f.grounded = false;
    }
  } else if (f.grounded) {
    f.vel.x = 0;
  }
}

/**
 * The recovery of the move as it is now: the number of frames before it, its ticks and the reason of the end.
 * A move that ends on landing has none in the air, or its air recovery. A landing replaces the air recovery, also in the middle of it.
 */
function recoveryOf(f: FighterState, m: Move): { before: number; ticks: number; reason: 'done' | 'land' } | null {
  const before = m.startup + m.active;
  if (!m.endsOnLanding) return { before, ticks: m.recovery, reason: 'done' };
  if (hasLanded(f, m)) return { before: f.move?.landedAtFrame ?? 0, ticks: m.recovery, reason: 'land' };
  return m.airRecovery === undefined ? null : { before, ticks: m.airRecovery, reason: 'done' };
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
