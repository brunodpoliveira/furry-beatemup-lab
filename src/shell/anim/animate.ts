// The pose of a fighter for a core state. Pure: the same state always gives the same pose.
// It keeps no time of its own. In hit stop and in a freeze the counters of the core stand still, so the pose holds.

import type { Move } from '../../content/schema.ts';
import {
  ATTACK_BUTTONS, BUTTON_ORDER, currentMove, flightOf, holdOf, motionDone, movementOf, planeZ,
  type FighterState, type FighterStatus, type InputSample, type StepContext,
} from '../../core/index.ts';
import { add, lerp, rotate, slerp, type Quat, type Vec } from '../rig/math.ts';
import { keysAt, sample, type Motion, type Pose, type Sample } from '../rig/sampler.ts';
import { BODIES, ENDS, LIMBS, scaledOffset, SKELETON, TORSO, type Body, type Joint } from '../rig/skeleton.ts';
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
import { AIR_DASH, AIR_DASH_BACK, FLIGHT, GUARD_WALK, GUARD_WALK_BACK, PLANE_BACK, STATUS_CLIPS, WALK } from './statuses.ts';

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

/** The clips of a body plan. The clip of the status `plane` goes to the front, toward the camera, and `planeBack` goes away from it. */
export type PlanClips<P = Pose> = ClipSet<P> & { readonly planeBack: StatusClip<P> };

const BIPED_CLIPS: PlanClips = {
  status: STATUS_CLIPS, walk: WALK, guardWalk: GUARD_WALK, guardWalkBack: GUARD_WALK_BACK, airDash: AIR_DASH, airDashBack: AIR_DASH_BACK,
  flight: FLIGHT, planeBack: PLANE_BACK,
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

const maskOf = (buttons: readonly (typeof BUTTON_ORDER)[number][]): number => buttons.reduce((mask, b) => mask | (1 << BUTTON_ORDER.indexOf(b)), 0);
const ATTACK_PRESS = maskOf(ATTACK_BUTTONS);
const JUMP_PRESS = maskOf(['jump']);
const GUARD_HELD = maskOf(['guard']);
const BACK_PRESS = maskOf(['plane-back']);
const PLANE_PRESS = maskOf(['plane-back', 'plane-front']);

/** The buttons of `mask` that are new in the sample `i` of the history. */
const pressedAt = (history: readonly InputSample[], i: number, mask: number): number =>
  (history[i]?.buttons ?? 0) & ~(history[i - 1]?.buttons ?? 0) & mask;

function planeTicks(ctx: StepContext): number {
  const { startupTicks, travelTicks, recoveryTicks } = ctx.content.rules.planes.change;
  return startupTicks + travelTicks + recoveryTicks;
}

/**
 * The side of a plane change: 1 to the front, -1 to the back. `planeTo` and the z of the fighter tell it until the fighter arrives.
 * After that, the first and the last plane have only one side. For a plane between them, the press that started the change tells it.
 */
export function planeSide(f: FighterState, ctx: StepContext): 1 | -1 {
  const way = f.planeTo < 0 ? 0 : planeZ(f.planeTo, ctx) - f.pos.z;
  if (way !== 0) return way > 0 ? 1 : -1;
  if (f.planeTo === 0) return -1;
  if (f.planeTo === ctx.content.rules.planes.zTmm.length - 1) return 1;
  const { history, presses } = f.input;
  const waits = new Set(presses.filter((p) => !p.used).map((p) => p.tick));
  const starts = history.filter((s, i) => pressedAt(history, i, PLANE_PRESS) !== 0 && !waits.has(s.tick));
  // A later press in the travel starts nothing. The press of the change before this one is older than this limit.
  const limit = planeTicks(ctx) - ctx.content.rules.input.bufferTicks;
  const first = starts.find((s) => (starts.at(-1)?.tick ?? 0) - s.tick < limit);
  return first && (first.buttons & BACK_PRESS) !== 0 ? -1 : 1;
}

/** The clip of a plane change, by its side, or null. */
function planeClip<P>(f: FighterState, clips: PlanClips<P>, ctx: StepContext): StatusClip<P> | null {
  if (f.status !== 'plane') return null;
  return planeSide(f, ctx) < 0 ? clips.planeBack : clips.status.plane;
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
    case 'plane': return planeTicks(ctx);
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
export function planFrame<P>(f: FighterState, ctx: StepContext, clips: PlanClips<P>, moves?: MoveFrame<P>): MotionFrame<P> {
  const move = currentMove(f, ctx);
  const playing = move && moves ? moves(f, move) : null;
  if (playing) return playing;
  const clip = planeClip(f, clips, ctx) ?? pinClip(f, clips, ctx) ?? flightClip(f, clips, ctx) ?? statusClip(f, clips);
  return { motion: clip.motion, frame: clockFrame(clip, f, ctx) };
}

// --- the way into the crouch and out of it ------------------------------------------------------------------------
// The clip of the status `crouch` holds the low pose. The body goes down to it from the stand, and each next status starts from it.
// Proposal, not confirmed by Bruno.

/** The ticks from the stand to the low pose, and from the low pose to the next status. */
export const LOW_TICKS = 4;
/** After a hit, a body in the crouch is not free for this time at most. */
const HURT_TICKS = 90;
/** More time for a move with a next part. */
const LINK_TICKS = 240;

/** The moves that an easy input can start with the press in the sample `i`: the moves of a full chord, and in a move also the auto list. */
function easyEntries(f: FighterState, i: number, from: FighterStatus, ctx: StepContext): readonly string[] {
  const table = f.inputMode === 'easy' ? ctx.styleById.get(f.styleId)?.easy : undefined;
  const { history } = f.input;
  const at = history[i];
  if (!table || !at) return [];
  const { easy, input: { bufferTicks } } = ctx.content.rules;
  const pressed = pressedAt(history, i, ATTACK_PRESS);
  // The other button of a chord can come some ticks before this one.
  const recent = history.slice(0, i + 1).filter((s, k) => k === i || at.tick - at.stopTicks - ((history[k + 1]?.tick ?? 0) - s.stopTicks) <= bufferTicks)
    .reduce((mask, s) => mask | s.buttons, 0);
  const parts = from === 'air' || from === 'move' ? [table.ground, table.air] : [table.ground];
  return parts.flatMap((part) => [
    ...(['special', 'hyper'] as const).flatMap((chord) => {
      const mask = maskOf(easy[chord]);
      return (pressed & mask) !== 0 && (recent & mask) === mask ? Object.values(part[chord]).filter((id) => id !== undefined) : [];
    }),
    ...(from === 'move' ? part.auto ?? [] : []),
  ]);
}

/** The most ticks of a move that starts from the press in the sample `i`. `from` is the status before it. `airTicks` is the time of a jump. */
function pressTicks(f: FighterState, i: number, from: FighterStatus, airTicks: number, ctx: StepContext): number {
  const { history } = f.input;
  const at = history[i];
  if (!at) return 0;
  const input = { ...f.input, history: history.slice(0, i + 1), stopTicks: at.stopTicks };
  const pressed = pressedAt(history, i, ATTACK_PRESS);
  const easy = easyEntries(f, i, from, ctx);
  const moves = (ctx.movesByStyle.get(f.styleId) ?? [])
    .filter((m) => from === 'air' || from === 'move' || m.stance !== 'air')
    .filter((m) => easy.includes(m.id) || ((maskOf(m.input.buttons) & pressed) !== 0 && motionDone(input, m.input.motion, at.tick, ctx)));
  return Math.max(easy.includes('jump') ? airTicks : 0, ...moves
    .map((m) => m.startup + m.active + m.recovery + (m.grab?.holdTicks ?? 0) + (m.link ? LINK_TICKS : 0)
      + (m.endsOnLanding || m.selfMotion.some((s) => s.vy > 0) ? airTicks : 0)));
}

const freeStatus = ({ z, buttons }: InputSample): FighterStatus => ((buttons & GUARD_HELD) !== 0 ? 'guard' : z === 1 ? 'crouch' : 'neutral');

/**
 * How low the body was when the status of now started: 0 is the stand, and 1 is the crouch.
 * The state has no field for the status before this one, but the input history has each change of the stick and each press.
 * So this plays the history again. When a move, a jump or a hit can still hold the fighter, the answer is 0: the stand.
 */
function lowAtStart(f: FighterState, ctx: StepContext): number {
  const { history } = f.input;
  const { dashTapTicks, dashTicks, jumpSpeedY, gravity } = movementOf(f, ctx);
  const { bufferTicks } = ctx.content.rules.input;
  const airTicks = Math.ceil((2 * jumpSpeedY) / gravity) + 1;
  let status: FighterStatus = 'neutral';
  let since = -Infinity;
  let low = 0;
  /** Before this time, something can hold the fighter. -Infinity: it is free. */
  let busyUntil = -Infinity;
  /** An attack press came in the busy time of now. */
  let attacked = false;
  const change = (to: FighterStatus, clock: number): void => {
    if (to === status) return;
    const part = Math.min(1, (clock - since) / LOW_TICKS);
    low = status === 'crouch' ? Math.min(1, low + part) : low * (1 - part);
    status = to;
    since = clock;
  };
  const isTap = (i: number): boolean => history[i]?.fwd === 1 && history[i].x !== (history[i - 1]?.x ?? 0);
  /** Each status that the sample can start with a press or with two taps, and its ticks. Empty: the held stick gives the status. */
  const startsOf = (s: InputSample, i: number): readonly (readonly [FighterStatus, number])[] => {
    const starts: (readonly [FighterStatus, number])[] = [
      ...(pressedAt(history, i, ATTACK_PRESS) ? [['move', pressTicks(f, i, status, airTicks, ctx)] as const] : []),
      ...(pressedAt(history, i, PLANE_PRESS) ? [['plane', planeTicks(ctx)] as const] : []),
      ...(pressedAt(history, i, JUMP_PRESS) || pushesUp(s, i) ? [['air', airTicks] as const] : []),
    ];
    const taps = !starts.length && (s.buttons & GUARD_HELD) === 0
      && isTap(i) && history.some((t, k) => k < i && isTap(k) && t.x === s.x && s.tick - t.tick <= dashTapTicks);
    return taps ? [['dash', dashTicks]] : starts;
  };
  const pushesUp = (s: InputSample, i: number): boolean => s.z === -1 && history[i - 1]?.z !== -1 && (s.buttons & GUARD_HELD) === 0;
  // A stop tick does not count for a status.
  const clockOf = (s: InputSample): number => s.tick - s.stopTicks;
  history.forEach((s, i) => {
    const before = history[i - 1];
    const clock = clockOf(s);
    // A stop after an attack press is the hit of that attack, also when the attack is over at this sample.
    const ownStop = attacked && busyUntil > -Infinity;
    if (before && busyUntil > -Infinity && busyUntil <= clock) {
      change(freeStatus(before), busyUntil);
      busyUntil = -Infinity;
      attacked = false;
    }
    if (before && busyUntil === -Infinity && !ownStop && s.stopTicks > before.stopTicks) {
      // A free fighter had a stop, so it can be in the stun of a hit.
      change('hitstun', clock);
      low = 0;
      busyUntil = clock + HURT_TICKS;
    }
    const starts = startsOf(s, i);
    if (starts.some(([to]) => to === 'move')) attacked = true;
    if (starts.length === 0) {
      if (busyUntil === -Infinity) change(freeStatus(s), clock);
      return;
    }
    if (busyUntil === -Infinity && starts[0]) change(starts[0][0], clock);
    // The buffer keeps a press for some ticks. After that time, the press starts nothing.
    const wait = busyUntil > -Infinity || starts.length > 1 ? bufferTicks : 0;
    busyUntil = Math.max(busyUntil, ...starts.filter(([to]) => to !== 'air' || !pushesUp(s, i)).map(([, ticks]) => clock + wait + ticks));
    // The buffer keeps a push to Up as long as the stick stays there, so its jump can come after all the rest.
    if (pushesUp(s, i)) busyUntil = Math.max(busyUntil, clock) + airTicks;
  });
  const newest = history.at(-1);
  // Now is not before the newest sample. So a status that is too young for that sample did not start where the history says.
  return newest && status === f.status && clockOf(newest) - since < f.statusTicks ? low : 0;
}

/** The statuses that start from the low pose. A hit shows at once, as from each other pose. */
const FROM_LOW: readonly FighterStatus[] = ['neutral', 'guard', 'move', 'dash', 'air', 'plane'];

/** How low the body is now: 0 is the pose of its status, and 1 is the crouch. */
export function lowPart(f: FighterState, ctx: StepContext): number {
  const ticks = f.statusTicks;
  if (f.status === 'crouch') return ticks >= LOW_TICKS ? 1 : Math.min(1, lowAtStart(f, ctx) + ticks / LOW_TICKS);
  if (ticks >= LOW_TICKS || !FROM_LOW.includes(f.status)) return 0;
  const move = currentMove(f, ctx);
  // The first pose of a hyper holds in its freeze, so it shows at once.
  if (move && move.freezeTicks > 0) return 0;
  // The first active pose of a move is exact.
  const end = move ? Math.min(LOW_TICKS, move.startup + 1) : LOW_TICKS;
  return ticks >= end ? 0 : lowAtStart(f, ctx) * (1 - ticks / end);
}

const isQuat = (v: object): v is Quat => 'x' in v && 'w' in v;
/** A pose between two samples of one body plan. A part that only one of the two has comes from `a`. */
function mixSamples<S>(a: S, b: S, part: number): S {
  const mix = (p: unknown, q: unknown): unknown => {
    if (typeof p === 'number' && typeof q === 'number') return lerp(p, q, part);
    if (typeof p !== 'object' || typeof q !== 'object' || p === null || q === null) return p;
    if (Array.isArray(p)) return p.map((v, i) => mix(v, (q as readonly unknown[])[i]));
    if (isQuat(p) && isQuat(q)) return slerp(p, q, part);
    return Object.fromEntries(Object.entries(p).map(([key, v]) => [key, mix(v, (q as Readonly<Record<string, unknown>>)[key])]));
  };
  return mix(a, b) as S;
}

/** The sample of a fighter now, with its way into the crouch or out of it. Every body plan uses it. */
export function sampleLow<P, S>(
  f: FighterState, ctx: StepContext, clips: PlanClips<P>, { motion, frame }: MotionFrame<P>, sampleAt: (motion: Motion<P>, frame: number) => S,
): S {
  const part = lowPart(f, ctx);
  const now = sampleAt(motion, frame);
  const down = f.status === 'crouch';
  if (part === (down ? 1 : 0)) return now;
  const other = clips.status[down ? 'neutral' : 'crouch'].motion;
  const from = sampleAt(other, loopFrame(other, 0));
  const eased = part * part * (3 - 2 * part);
  return down ? mixSamples(from, now, eased) : mixSamples(now, from, eased);
}

/** The motion and the frame that a biped shows now. */
export const motionFrame = (f: FighterState, ctx: StepContext): MotionFrame =>
  planFrame(f, ctx, BIPED_CLIPS, (g, move) => moveFrame(g, move) ?? plainFrame(g, move));

const JOINTS: readonly Joint[] = [...TORSO, ...LIMBS.map((limb) => limb.joint), ...ENDS];
/** Puts each joint at the end of its bone again. A mix of two samples makes the bones shorter. */
function rejoin({ pos, rot }: Sample, body: Body): Sample {
  const out: Record<Joint, Vec> = { ...pos };
  for (const joint of JOINTS) {
    const { parent } = SKELETON[joint];
    if (parent) out[joint] = add(out[parent], rotate(scaledOffset(joint, body), rot[parent]));
  }
  return { pos: out, rot };
}

/** The pose that a biped shows now. */
export function poseOf(f: FighterState, ctx: StepContext): Sample {
  const body = BODIES[f.bodyType];
  const { motion, frame } = motionFrame(f, ctx);
  const s = rejoin(sampleLow(f, ctx, BIPED_CLIPS, { motion, frame }, (m, at) => sample(m, at, body)), body);
  if (!f.grounded) return inAir(s, f.pos.y * M, body);
  const { a, b, e } = keysAt(motion, frame);
  return sunk(onGround(s, body), lerp(a.root.sink ?? 0, b.root.sink ?? 0, e), body);
}
