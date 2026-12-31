// The pose of a fighter for a core state. Pure: the same state always gives the same pose.
// It keeps no time of its own. In hit stop and in a freeze the counters of the core stand still, so the pose holds.

import type { Move } from '../../content/schema.ts';
import {
  BUTTON_ORDER, currentMove, flightOf, holdOf, movementOf, planeZ,
  type FighterState, type FighterStatus, type StepContext,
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
import { GUNSLINGER_FORMS, GUNSLINGER_MOVE_CLIPS } from './gunslinger-moves.ts';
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
  ...GUNSLINGER_MOVE_CLIPS,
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

const BACK_PRESS = 1 << BUTTON_ORDER.indexOf('plane-back');
const PLANE_PRESS = BACK_PRESS | (1 << BUTTON_ORDER.indexOf('plane-front'));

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
  const starts = history.filter((s, i) => (s.buttons & ~(history[i - 1]?.buttons ?? 0) & PLANE_PRESS) !== 0 && !waits.has(s.tick));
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

/**
 * How low the body was when the status of now started: 0 is the stand, and 1 is the crouch. The state keeps one status before this one.
 * So after a short status between the crouch and this one, the answer is 0: the stand.
 */
const lowAtStart = (f: FighterState): number => (f.statusBefore === 'crouch' ? Math.min(1, f.ticksBefore / LOW_TICKS) : 0);

/** The statuses that start from the low pose. A hit shows at once, as from each other pose. */
const FROM_LOW: readonly FighterStatus[] = ['neutral', 'guard', 'move', 'dash', 'backdash', 'jumpstart', 'air', 'plane'];

/** How low the body is now: 0 is the pose of its status, and 1 is the crouch. */
export function lowPart(f: FighterState, ctx: StepContext): number {
  const ticks = f.statusTicks;
  if (f.status === 'crouch') return ticks >= LOW_TICKS ? 1 : Math.min(1, lowAtStart(f) + ticks / LOW_TICKS);
  if (ticks >= LOW_TICKS || !FROM_LOW.includes(f.status)) return 0;
  const move = currentMove(f, ctx);
  // The first pose of a hyper holds in its freeze, so it shows at once.
  if (move && move.freezeTicks > 0) return 0;
  // The first active pose of a move is exact.
  const end = move ? Math.min(LOW_TICKS, move.startup + 1) : LOW_TICKS;
  return ticks >= end ? 0 : lowAtStart(f) * (1 - ticks / end);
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

// --- the forms of a style ---------------------------------------------------------------------------------------
// Proposal, not confirmed by Bruno. The state field `form` gives the pose, and the frame of the move gives its sway.

/** The motion of each form, by style id and then by form id. A form with no row here shows the clip of its move. */
const FORM_MOTIONS: Readonly<Partial<Record<string, Readonly<Partial<Record<string, Motion>>>>>> = { gunslinger: GUNSLINGER_FORMS };

const waysIntoForm = new WeakMap<Motion, WeakMap<Move, Motion>>();
/** The clip of a move until its form frame, and then the way to the first pose of the form. It arrives at the plain end of the move. */
function wayIntoForm(clip: Motion, form: Motion, move: Move, fromFrame: number, plainEnd: number): Motion {
  let ways = waysIntoForm.get(form);
  if (!ways) waysIntoForm.set(form, ways = new WeakMap());
  let way = ways.get(move);
  if (!way) {
    const [first, ...rest] = clip.keys;
    const { root, pose } = form.keys[0];
    way = { name: `${move.id} into ${form.name}`, keys: [first, ...rest.filter((k) => k.f <= fromFrame), { f: plainEnd, e: 'out', root, pose }] };
    ways.set(move, way);
  }
  return way;
}

/** The motion and the frame of a biped whose form is on, or null. Before the form frame and with no form, the clip of the move plays. */
function formFrame(f: FighterState, ctx: StepContext): MotionFrame | null {
  const form = ctx.styleById.get(f.styleId)?.forms?.[f.form];
  const motion = form && FORM_MOTIONS[f.styleId]?.[form.id];
  const move = currentMove(f, ctx);
  if (!motion || !move || !f.move) return null;
  const { frame } = f.move;
  const plainEnd = move.startup + move.active + move.recovery;
  if (frame >= plainEnd) return { motion, frame: loopFrame(motion, frame - plainEnd) };
  const fromFrame = move.form?.gives === form.id ? move.form.fromFrame : undefined;
  const clip = moveFrame(f, move);
  if (fromFrame === undefined || frame < fromFrame || !clip) return null;
  return { motion: wayIntoForm(clip.motion, motion, move, fromFrame, plainEnd), frame };
}

/** The motion and the frame that a biped shows now. */
export const motionFrame = (f: FighterState, ctx: StepContext): MotionFrame =>
  formFrame(f, ctx) ?? planFrame(f, ctx, BIPED_CLIPS, (g, move) => moveFrame(g, move) ?? plainFrame(g, move));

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
