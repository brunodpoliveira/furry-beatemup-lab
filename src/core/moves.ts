// Moves: selection from inputs, the frame counter, self motion, cancels, the chain rule, the link of a series and the forms (GDD, section 7).
// The signatures are part of the M2 contract.

import type { Button, CancelTarget, Move, MoveGroup, Style } from '../content/schema.ts';
import { moveToStart, startBuff } from './buff.ts';
import type { GameEvent } from './contracts/events.ts';
import { ATTACK_BUTTONS, type FighterState, type GameState, type StepContext } from './contracts/types.ts';
import { isRunning, movementOf } from './context.ts';
import { autoStep, easyWays, waitingButtons, type InputWay } from './easy.ts';
import { emit } from './emit.ts';
import { bodyScale, placeBox } from './geometry.ts';
import { freshPresses, isHeld, motionDone, usePresses } from './input.ts';
import { changeMass, massStep } from './mass.ts';
import {
  canAirJump, canMoveFromPlaneChange, endAirDash, endFollow, endPlaneChange, isInJumpStart, isPlaneChangeOver, keepInRoom,
  motionOn, startAirJump, startFollowJump, startJump, turn,
} from './movement.ts';
import { firesOn, spawnObject } from './objects.ts';
import { isFree, setStatus } from './status.ts';

/** Each group. A start from a free status opens all of them. */
const ALL_GROUPS: readonly MoveGroup[] = ['normal', 'command', 'special', 'hyper', 'throw'];
/** The groups that a cancel rule can name. */
const CANCEL_GROUPS = ['command', 'special', 'hyper'] as const;

/** A move of the style, and the input that asks for it. */
interface Choice {
  readonly move: Move;
  readonly way: InputWay;
}

/**
 * Starts a move from the fresh presses of a fighter, when a rule permits it:
 * the fighter is free, or it is in the recovery of a plane change, or the input wins over the startup of a jump (`canMoveFromJumpStart`),
 * or its move has a cancel rule that fits (target group, cause, frame range, chain step not used),
 * or the move replaces a move that just started from one of its buttons (`canReplace`).
 * A move that needs a form has one rule in place of all of these: the fighter is in that form (`isInForm`).
 * `ctx.movesByStyle` gives the priority. A hyper needs its meter cost, and starts the freeze.
 * A move with mass data needs its step and its points (`hasMassFor`), and its start takes the points.
 * When only the meter is too low for a hyper, `meter_short` tells it, and a move with a lower priority can start.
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
  const { next, short } = findStart(state, f, fresh, ctx);
  if (short) tellMeterShort(state, f, short, ctx, events);
  if (next) {
    const openGroups = canReplace(f, next.move, next.way, ctx) ? dropReplaced(state, f, ctx, events) : openGroupsOf(f, ctx);
    startMove(state, f, moveToStart(f, next.move, ctx), next.way, openGroups, ctx, events);
  } else if (fresh.includes('jump') && canCancelIntoJump(f, ctx)) {
    cancelIntoJump(state, f, launched, 'jump', ctx, events);
  } else {
    startAutoStep(state, f, fresh, launched, ctx, events);
  }
}

/**
 * True: a fresh attack press can start a move of a fighter that is free on the ground. A dash and a run keep their facing.
 * `movementTick` turns only a fighter with no move. So without this rule, fast presses start each move on the old side.
 * A fighter in a plane change keeps its facing. On the tick after the change it is free, so it turns.
 */
function turnsFirst(f: FighterState, fresh: readonly Button[]): boolean {
  return f.grounded && (f.status === 'neutral' || f.status === 'guard' || f.status === 'crouch' || isPlaneChangeOver(f))
    && fresh.some((b) => ATTACK_BUTTONS.includes(b));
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
  if (m && canStart(state, f, m, way, fresh, ctx) && canPay(f, m, ctx)) {
    startMove(state, f, moveToStart(f, m, ctx), way, openGroupsOf(f, ctx), ctx, events);
  }
}

/**
 * `next` is the first move of the style, in the order of the priority, that can start now, with the input that starts it.
 * `short` is the first move before it that could start with more meter.
 */
function findStart(state: GameState, f: FighterState, fresh: readonly Button[], ctx: StepContext): { next?: Choice; short?: Choice } {
  const easy = easyStarts(state, f, fresh, ctx);
  const waiting = waitingButtons(state, f, ctx);
  let short: Choice | undefined;
  for (const move of ctx.movesByStyle.get(f.styleId) ?? []) {
    const waits = (move.group === 'normal' || move.group === 'command') && move.input.buttons.some((b) => waiting.includes(b));
    const manual: InputWay = { input: move.input, easy: null };
    for (const way of [waits ? undefined : manual, easy.get(move.id)]) {
      if (!way || !canStart(state, f, move, way, fresh, ctx)) continue;
      if (canPay(f, move, ctx)) return { next: { move, way }, ...(short ? { short } : {}) };
      short ??= { move, way };
    }
  }
  return short ? { short } : {};
}

/**
 * The easy inputs that can start their move now, by the id of the move. The first chord whose move can start and has its meter wins,
 * so no chord after it is here. A hyper with too little meter is here too, because `meter_short` tells about it.
 */
function easyStarts(state: GameState, f: FighterState, fresh: readonly Button[], ctx: StepContext): ReadonlyMap<string, InputWay> {
  const starts = new Map<string, InputWay>();
  for (const { id, way } of easyWays(f, ctx)) {
    const move = ctx.moveById.get(id);
    if (!move || !canStart(state, f, move, way, fresh, ctx)) continue;
    starts.set(id, way);
    if (canPay(f, move, ctx)) break;
  }
  return starts;
}

/** True: the fighter has the meter for the move that the input of `m` starts now. */
function canPay(f: FighterState, m: Move, ctx: StepContext): boolean {
  return f.meter >= moveToStart(f, m, ctx).meterCost;
}

/** Emits `meter_short` one time for each input. The buffer keeps a press for some ticks, so a new event needs a newer press. */
function tellMeterShort(state: GameState, f: FighterState, { move, way }: Choice, ctx: StepContext, events: GameEvent[]): void {
  const pressed = f.input.presses.findLast((p) => way.input.buttons.includes(p.button))?.tick ?? -1;
  if (pressed <= f.meterShortTick) return;
  f.meterShortTick = pressed;
  const { id, meterCost } = moveToStart(f, move, ctx);
  emit(state, events, 'meter_short', { fighter: f.id, moveId: id, meter: f.meter, cost: meterCost });
}

/**
 * True: the fresh presses give this input of `m`, and a rule permits the start now. The caller checks the meter (`canPay`).
 * No input starts a part of a series. Only its form starts a move with `form.needs`, also a move of the type `grab`.
 */
function canStart(state: GameState, f: FighterState, m: Move, way: InputWay, fresh: readonly Button[], ctx: StepContext): boolean {
  if (m.onlyFrom === 'link' || !fitsStance(f, m) || !buttonsToPress(f, m, way, ctx).every((b) => fresh.includes(b))) return false;
  const starts = moveToStart(f, m, ctx);
  const needs = m.form?.needs;
  return fitsStance(f, starts)
    && (m.onlyFrom !== 'run' || isRunning(f, ctx) || (f.moveFromRun === 1 && startedFree(f) && canReplace(f, m, way, ctx)))
    && hasObjectLeft(state, f, starts)
    && hasMassFor(f, starts, ctx)
    && (needs !== undefined ? isInForm(f, needs, ctx)
      : isFree(f) || canMoveFromPlaneChange(f, ctx) || canMoveFromJumpStart(f, m, way)
        || canReplace(f, m, way, ctx) || canCancelInto(f, starts, ctx))
    && motionDone(f.input, way.input.motion, state.tick, ctx);
}

/**
 * True: the fighter is in the startup of a jump, and this input wins over the jump: a special, a hyper or a grab with a motion, or an
 * easy chord. Each other press waits in the buffer, so a normal starts in the air. The jump used its press, so no jump comes later.
 */
function canMoveFromJumpStart(f: FighterState, m: Move, { input, easy }: InputWay): boolean {
  if (!isInJumpStart(f)) return false;
  return easy !== null || (input.motion !== 'none' && (m.group === 'special' || m.group === 'hyper' || m.type === 'grab'));
}

function fitsStance(f: FighterState, m: Move): boolean {
  return (m.stance === 'ground') === f.grounded;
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
  endMove(state, f, 'cancel', ctx, events);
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
 * The window for the second button (GDD, section 7). True: the move that plays started at most `input.multiPressTicks` ticks ago,
 * it is in its startup with no result, the input of `target` needs its buttons and more, and the groups of the two moves fit.
 * The caller checks that the other buttons are fresh. The move used its own buttons, so they are not fresh.
 */
function canReplace(f: FighterState, target: Move, { input, easy }: InputWay, ctx: StepContext): boolean {
  const { move } = f;
  const from = currentMove(f, ctx);
  if (!move || !from || f.status !== 'move') return false;
  return target.stance === from.stance
    && input.buttons.length > move.buttons.length
    && move.buttons.every((b) => input.buttons.includes(b))
    && move.frame <= ctx.content.rules.input.multiPressTicks
    && move.frame <= from.startup
    && move.result === 'whiff'
    && move.openGroups.includes(target.group)
    && replacesGroup(f, from, target, easy !== null, ctx);
}

/**
 * True: `target` can replace a move of the group of `from`. A manual input replaces a normal, a command move or a special.
 * After a cancel, it starts no move of the type "grab", as a cancel does. A throw replaces only a normal.
 * An easy input replaces a normal or a command move that started from a free status (docs/styles/EASY.md, section 5).
 */
function replacesGroup(f: FighterState, from: Move, target: Move, easy: boolean, ctx: StepContext): boolean {
  const free = startedFree(f);
  if (target.group === 'throw') return free && from.group === 'normal';
  if (easy) return free && (from.group === 'normal' || from.group === 'command');
  if (!free && moveToStart(f, target, ctx).type === 'grab') return false;
  return from.group === 'normal' || from.group === 'command' || from.group === 'special';
}

/** True: the move that plays started from a free status and not from a cancel. A move that replaces another keeps the answer. */
function startedFree(f: FighterState): boolean {
  return f.move?.openGroups.includes('throw') ?? false;
}

/** The groups that can start now: each one for a free fighter, or else the groups that the move that plays can cancel into. */
function openGroupsOf(f: FighterState, ctx: StepContext): MoveGroup[] {
  return f.move ? CANCEL_GROUPS.filter((group) => hasCancel(f, group, ctx)) : [...ALL_GROUPS];
}

/** The buttons that must be fresh to start `target` with this input now. */
function buttonsToPress(f: FighterState, target: Move, way: InputWay, ctx: StepContext): readonly Button[] {
  const used = canReplace(f, target, way, ctx) ? (f.move?.buttons ?? []) : [];
  return way.input.buttons.filter((b) => !used.includes(b));
}

/**
 * Ends the move that another move replaces, and takes back its place in the chain and its speed.
 * It gives the open groups of that move. The new move keeps them.
 */
function dropReplaced(state: GameState, f: FighterState, ctx: StepContext, events: GameEvent[]): MoveGroup[] {
  const from = currentMove(f, ctx);
  if (!from || !f.move) return [];
  const { frame, openGroups } = f.move;
  endMove(state, f, 'replace', ctx, events);
  f.chainUsed = f.chainUsed.filter((id) => id !== from.id);
  // `startMove` stops a fighter on the ground. In the air, the speed of the jump stays when the normal did not change it.
  if (from.selfMotion.some((s) => s.fromFrame <= frame)) f.vel = { x: 0, y: 0, z: 0 };
  return openGroups;
}

/** False: the fighter has `projectile.max` objects of this move in the room. */
function hasObjectLeft(state: GameState, f: FighterState, m: Move): boolean {
  if (!m.projectile) return true;
  return state.projectiles.filter((p) => p.owner === f.id && p.moveId === m.id).length < m.projectile.max;
}

/** True: the fighter is at the step of mass that this move needs, or above it, and it has the points that the move costs. */
function hasMassFor(f: FighterState, { mass }: Move, ctx: StepContext): boolean {
  return !mass || (massStep(f, ctx) >= (mass.minStep ?? 1) && f.mass >= (mass.cost ?? 0));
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
function startMove(
  state: GameState, f: FighterState, m: Move, { input, easy }: InputWay, openGroups: MoveGroup[], ctx: StepContext, events: GameEvent[],
): void {
  const cancelOf = f.move?.moveId ?? null;
  // A free fighter starts a new flow. A cancel, a follow move, a replace and a part of a series go on with the flow of now.
  if (f.status !== 'move') f.formsUsed = 0;
  if (f.move) endMove(state, f, 'cancel', ctx, events);
  // After a replace, the status is still "move", and the chain before the old move counts.
  else if (f.grounded && f.status !== 'move') f.chainUsed = [];
  if (m.group === 'normal') f.chainUsed.push(m.id);

  usePresses(f.input, input.buttons);
  endAirDash(state, f, 'move', events);
  endPlaneChange(state, f, events);
  // A cancel and a replace keep the status "move", so the start of the first move counts.
  if (f.status !== 'move') f.moveFromRun = isRunning(f, ctx) ? 1 : 0;
  setStatus(state, f, 'move', 0, events);
  putMove(f, m, [...input.buttons], openGroups);
  if (m.meterCost > 0) {
    const from = f.meter;
    f.meter -= m.meterCost;
    emit(state, events, 'meter_changed', { fighter: f.id, from, to: f.meter, cause: 'cost' });
  }
  if (m.mass?.cost) changeMass(state, f, f.mass - m.mass.cost, 'cost', m.id, ctx, events);
  if (m.freezeTicks > 0) {
    state.freeze = m.freezeTicks;
    emit(state, events, 'freeze_started', { fighter: f.id, moveId: m.id, ticks: m.freezeTicks });
  }
  if (input.motion !== 'none') emit(state, events, 'motion_read', { fighter: f.id, motion: input.motion, moveId: m.id });
  emit(state, events, 'move_started', { fighter: f.id, moveId: m.id, cancelOf, ...(easy ? { easy } : {}) });
}

/** Gives the fighter a new move before its first frame. */
function putMove(f: FighterState, m: Move, buttons: Button[], openGroups: MoveGroup[]): void {
  f.move = { moveId: m.id, frame: 0, result: 'whiff', hitLog: [], landedAtFrame: 0, armorLeft: m.armor?.hits ?? 0, buttons, openGroups };
  // movementTick runs before the first moveTick, so the speed of the walk, the dash or the move before stops here.
  if (f.grounded) f.vel = { x: 0, y: 0, z: 0 };
}

/** The part that a link starts when `m` ends now by itself, or undefined. The result and the stance of the fighter must fit. */
function linkedPart(f: FighterState, { link }: Move, ctx: StepContext): Move | undefined {
  if (!link || !f.move || (link.on && !link.on.includes(f.move.result))) return undefined;
  const part = ctx.moveById.get(link.to);
  return part && fitsStance(f, part) ? part : undefined;
}

/**
 * Starts the next part of a series on the tick when the part before it ended. The next tick plays its first frame. It needs no
 * input, no meter, no mass and no freeze, and the status stays "move". It has no buttons and no open groups, so no move replaces it.
 */
function startPart(state: GameState, f: FighterState, part: Move, linkOf: string, events: GameEvent[]): void {
  putMove(f, part, [], []);
  emit(state, events, 'move_started', { fighter: f.id, moveId: part.id, cancelOf: null, linkOf });
}

/** Removes the move and emits `move_ended`. The caller sets the next status. A form that is still on ends here: another move or a jump starts. */
function endMove(
  state: GameState, f: FighterState, reason: 'done' | 'cancel' | 'land' | 'replace' | 'link', ctx: StepContext, events: GameEvent[],
): void {
  if (!f.move) return;
  endForm(state, f, 'move', ctx, events);
  emit(state, events, 'move_ended', { fighter: f.id, moveId: f.move.moveId, frames: f.move.frame, reason });
  f.move = null;
}

/**
 * Plays one frame of the move of a fighter: self motion, the warp, the events of the first active and the first recovery frame,
 * the shots, the objects, the form, and the end of the move or its link. hits.ts reads the hit windows.
 * A move whose form is on does not end at its last frame. Its frames go on until the form ends.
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

  if (isActiveFrame(f, ctx)) {
    if (frame === m.startup + 1) {
      emit(state, events, 'move_active', { fighter: f.id, moveId: m.id, frame });
      startBuff(state, f, m, 'active', null, ctx, events);
    }
    tellShots(state, f, m, frame, ctx, events);
    if (firesOn(m, frame) && hasObjectLeft(state, f, m)) spawnObject(state, f, m, ctx, events);
  }
  const recovery = recoveryOf(f, m);
  if (!recovery) return;
  const { before, ticks, reason } = recovery;
  if (frame === before + 1 && ticks > 0) emit(state, events, 'move_recovery', { fighter: f.id, moveId: m.id, frame });
  const isOver = frame >= before + ticks;
  formTick(state, f, m, isOver, ctx, events);
  if (isOver && f.form < 0) {
    const part = linkedPart(f, m, ctx);
    endMove(state, f, part ? 'link' : reason, ctx, events);
    if (part) {
      startPart(state, f, part, m.id, events);
      return;
    }
    // An air move ends with "done" only by its air recovery. A new air chain can start then.
    if (m.stance === 'air' && reason === 'done') f.chainUsed = [];
    setStatus(state, f, f.grounded ? 'neutral' : 'air', 0, events);
  }
}

/** The forms of the style of the fighter. */
function formsOf(f: FighterState, ctx: StepContext): NonNullable<Style['forms']> {
  return ctx.styleById.get(f.styleId)?.forms ?? [];
}

/** True: the fighter is in this form of its style. */
function isInForm(f: FighterState, formId: string, ctx: StepContext): boolean {
  return formsOf(f, ctx)[f.form]?.id === formId;
}

/**
 * One frame of the form: its time, or its start on the form frame of the move. The tick that starts it does not use its time.
 * `isOver`: the move is on its last frame or after it, so the held guard button ends the form.
 */
function formTick(state: GameState, f: FighterState, m: Move, isOver: boolean, ctx: StepContext, events: GameEvent[]): void {
  if (f.form >= 0) {
    f.formTicks -= 1;
    if (f.formTicks === 0) endForm(state, f, 'time', ctx, events);
  } else if (m.form?.gives !== undefined && m.form.fromFrame === f.move?.frame) {
    startForm(state, f, m, m.form.gives, ctx, events);
  }
  if (isOver && f.form >= 0 && isHeld(f.input, 'guard')) endForm(state, f, 'guard', ctx, events);
}

/** Puts a fighter on the ground in this form, if its flow did not use the form before. */
function startForm(state: GameState, f: FighterState, m: Move, formId: string, ctx: StepContext, events: GameEvent[]): void {
  const forms = formsOf(f, ctx);
  const index = forms.findIndex((form) => form.id === formId);
  const form = forms[index];
  if (!form || !f.grounded || (f.formsUsed & (1 << index)) !== 0) return;
  f.form = index;
  f.formTicks = form.ticks;
  f.formsUsed |= 1 << index;
  emit(state, events, 'form_started', { fighter: f.id, moveId: m.id, form: form.id, ticks: form.ticks });
}

/** Ends the form of the fighter, if it is in one. The move stays, and the caller ends it when its time is over. */
export function endForm(state: GameState, f: FighterState, reason: 'time' | 'move' | 'hit' | 'guard', ctx: StepContext, events: GameEvent[]): void {
  const form = formsOf(f, ctx)[f.form];
  if (!form) return;
  f.form = -1;
  f.formTicks = 0;
  emit(state, events, 'form_ended', { fighter: f.id, form: form.id, reason });
}

/**
 * Emits `shot_fired` for each hit window with a shot mark that starts on this frame, with its box in the room. A frame plays one time,
 * so a window gives one event. The event changes no state, and hits.ts finds the targets as for each other window.
 */
function tellShots(state: GameState, f: FighterState, m: Move, frame: number, ctx: StepContext, events: GameEvent[]): void {
  for (const [index, { fromFrame, shot, box }] of m.hits.entries()) {
    if (!shot || fromFrame !== frame) continue;
    const placed = placeBox(box, f.pos, f.facing, bodyScale(f, ctx), ctx);
    emit(state, events, 'shot_fired', { fighter: f.id, moveId: m.id, hit: index, direction: shot, box: placed });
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
