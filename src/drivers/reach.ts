// Where a move reaches a standing body: the distances between the two fighters at which its first hit touches.
// All of it reads the content data with the box rules and the arc of the core. The key driver picks its place with it.

import type { Box, Hit, Move } from '../content/schema.ts';
import { massScale, motionOn, mulPermille, type FighterState, type StepContext } from '../core/index.ts';

/** A range of distances, from the position of the attacker to the position of the target. */
export interface Span {
  readonly near: number;
  readonly far: number;
}

/** The attacker at the start of the move. */
export interface ReachStart {
  /** The scale of its hit boxes: `bodyScale` of the core. */
  readonly scalePermille: number;
  /** The scale of its grab box: `massScale` of the core, because the body type does not scale a grab. Default: 1000. */
  readonly grabScalePermille?: number;
  readonly gravity: number;
  /** The height and the y speed. 0 and 0: it stands. */
  readonly y: number;
  readonly speedY: number;
  /** True: no gravity pulls it. */
  readonly flies?: boolean;
}

/** The body of a target that stands on the floor. */
export interface ReachBody {
  readonly halfW: number;
  readonly h: number;
}

/** The distances at which one box touches the body, or null when it is too high or too low. */
function spanOf(box: Box, reachDown: number, at: { x: number; y: number }, scalePermille: number, body: ReachBody): Span | null {
  const low = at.y + mulPermille(box.y - reachDown, scalePermille);
  const high = low + mulPermille(box.h + reachDown, scalePermille);
  if (low >= body.h || high <= 0) return null;
  const x = at.x + mulPermille(box.x, scalePermille);
  return { near: x - body.halfW, far: x + mulPermille(box.w, scalePermille) + body.halfW };
}

/** Joins the ranges that touch each other. */
function join(spans: readonly (Span | null)[]): Span[] {
  const out: Span[] = [];
  for (const s of spans.filter((x) => x !== null).sort((a, b) => a.near - b.near)) {
    const last = out.at(-1);
    if (last && s.near <= last.far) out[out.length - 1] = { near: last.near, far: Math.max(last.far, s.far) };
    else out.push(s);
  }
  return out;
}

/** The way of a shot, from the place where it leaves. */
function shotSpans(shot: NonNullable<Move['projectile']>, from: { x: number; y: number }, body: ReachBody): (Span | null)[] {
  const { offset, speed, speedY = 0, lifeTicks, hit } = shot;
  const out: (Span | null)[] = [];
  for (let tick = 1; tick <= lifeTicks; tick++) {
    const at = { x: from.x + offset.x + tick * speed, y: from.y + offset.y + tick * speedY };
    out.push(spanOf(hit.box, hit.reachDown ?? 0, at, 1000, body));
    if (speedY < 0 && at.y + hit.box.y <= 0) break;
  }
  return out;
}

/** The range of the grab data of a move, at the mass step of this fighter. 0 for a move with no range. */
export function grabRange(m: Move, f: FighterState, ctx: StepContext): number {
  return mulPermille(m.grab?.rangeTmm ?? 0, massScale(f, ctx));
}

/**
 * The distances from which a grab takes its target: its own range on each active frame, and the way that it ran before that frame.
 * The push box of the target stops the run, so the near edge does not move. The run does not scale.
 */
function grabSpans(m: Move, scalePermille: number): Span[] {
  const near = mulPermille(m.grab?.nearTmm ?? 0, scalePermille);
  const range = mulPermille(m.grab?.rangeTmm ?? 0, scalePermille);
  const spans: Span[] = [];
  let x = 0;
  for (let frame = 1; frame <= m.startup + m.active; frame++) {
    if (frame > m.startup) spans.push({ near, far: range + x });
    // The speed of a frame moves the fighter on the next tick.
    x += motionOn(m, frame)?.vx ?? 0;
  }
  return join(spans);
}

/** The distances at which the first hit of the move reaches a standing body. A grab gives its range with its run. Empty: no hit, or none that reaches. */
export function hitSpans(m: Move, start: ReachStart, body: ReachBody): Span[] {
  if (m.type === 'grab') return grabSpans(m, start.grabScalePermille ?? 1000);
  const { scalePermille: scale, gravity } = start;
  const first: Hit | undefined = m.hits[0];
  const spans: (Span | null)[] = [];
  let [x, y, vx, vy] = [0, start.y, 0, start.speedY];
  let grounded = y === 0 && vy === 0;
  for (let frame = 1; frame <= m.startup + m.active; frame++) {
    // The order of `step`: the speed of the last frame moves the fighter, and then the frame sets the new speed.
    x += vx;
    if (!grounded && !start.flies) {
      y += vy - (gravity >> 1);
      vy -= gravity;
      if (y <= 0 && vy < 0) {
        y = 0;
        grounded = true;
        if (m.endsOnLanding) break;
      }
    }
    const motion = motionOn(m, frame);
    if (motion) {
      vx = motion.vx;
      if (frame === motion.fromFrame && motion.vy !== 0) {
        vy = motion.vy;
        grounded = false;
      }
    } else if (grounded) {
      vx = 0;
    }
    if (first && frame >= first.fromFrame && frame <= first.toFrame) {
      const span = spanOf(first.box, first.reachDown ?? 0, { x, y }, scale, body);
      // On the floor, the push box of the target stops the fighter, so a rush does not go past a near target.
      spans.push(span && grounded ? { near: span.near - x, far: span.far } : span);
    }
    if (frame !== m.startup + 1) continue;
    if (m.beam) spans.push(spanOf(m.beam.box, m.beam.hit.reachDown ?? 0, { x, y }, scale, body));
    if (m.projectile) spans.push(...shotSpans(m.projectile, { x, y }, body));
  }
  return join(spans);
}

export function isInSpans(spans: readonly Span[], distance: number): boolean {
  return spans.some((s) => distance > s.near && distance < s.far);
}
