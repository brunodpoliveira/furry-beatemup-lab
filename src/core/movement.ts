// Movement in the belt: walk, depth, facing and lock, guard status, dash, back dash, jump, gravity, friction, walls (GDD, sections 5 and 6).
// The signatures are part of the M2 contract.

import type { GameEvent } from './contracts/events.ts';
import type { FighterState, GameState, InputSample, Sign, StepContext } from './contracts/types.ts';
import { emit } from './emit.ts';
import { clamp, mulPermille, overlap, pushBox } from './geometry.ts';
import { freshPresses, isHeld, usePresses } from './input.ts';
import { setStatus } from './status.ts';

/**
 * One tick of movement for one fighter that is not in hit stop.
 * A free fighter reads its held input: walk, turn, guard, jump, dash. Every fighter gets gravity, friction and its speed.
 * A fighter in a move keeps the speed that moves.ts sets.
 */
export function movementTick(state: GameState, f: FighterState, ctx: StepContext, events: GameEvent[]): void {
  if (f.status === 'thrown') return;
  if (f.grounded && (f.status === 'neutral' || f.status === 'guard')) freeTick(state, f, ctx, events);
  else if (f.grounded && f.status === 'dash') tryJump(state, f, ctx, events);

  // A jump that starts on this tick moves on this tick too.
  if (f.grounded) groundTick(state, f, ctx, events);
  else airTick(state, f, ctx, events);
}

/** The held input of a free fighter on the ground: guard, turn, jump, dash, then the walk speed. */
function freeTick(state: GameState, f: FighterState, ctx: StepContext, events: GameEvent[]): void {
  const rules = ctx.content.rules.movement;
  const { held } = f.input;
  const guard = isHeld(f.input, 'guard');
  setStatus(state, f, guard ? 'guard' : 'neutral', 0, events);
  if (!guard && held.x !== 0 && held.x !== f.facing) {
    f.facing = held.x;
    emit(state, events, 'facing_changed', { fighter: f.id, facing: f.facing });
  }
  if (tryJump(state, f, ctx, events)) return;
  if (doubleTap(f.input.history, guard ? -1 : 1, state.tick, rules.dashTapTicks)) {
    startDash(state, f, guard, ctx, events);
    return;
  }
  const part = guard ? rules.lockWalkPermille : 1000;
  f.vel.x = mulPermille(held.x * rules.walkSpeedX, part);
  f.vel.z = mulPermille(held.z * rules.walkSpeedZ, part);
}

/** Starts a jump from a fresh press of the jump button. */
function tryJump(state: GameState, f: FighterState, ctx: StepContext, events: GameEvent[]): boolean {
  if (!freshPresses(f.input).includes('jump')) return false;
  usePresses(f.input, ['jump']);
  startJump(state, f, f.input.held.x, ctx, events);
  return true;
}

/**
 * True: the stick changed to `fwd` two times inside `maxTicks`, the second time on this tick.
 * A sample with the same x is not a tap: a button press after a turn changes `fwd`, but the stick did not move.
 */
function doubleTap(history: readonly InputSample[], fwd: Sign, tick: number, maxTicks: number): boolean {
  const taps = history.filter((s, i) => s.fwd === fwd && s.x !== (history[i - 1]?.x ?? 0));
  const last = taps.at(-1);
  const first = taps.at(-2);
  return last !== undefined && first !== undefined && last.tick === tick && last.tick - first.tick <= maxTicks;
}

function startDash(state: GameState, f: FighterState, back: boolean, ctx: StepContext, events: GameEvent[]): void {
  const rules = ctx.content.rules.movement;
  setStatus(state, f, back ? 'backdash' : 'dash', back ? rules.backdashTicks : rules.dashTicks, events);
  f.vel.x = back ? -f.facing * rules.backdashSpeed : f.facing * rules.dashSpeed;
  f.vel.z = 0;
  emit(state, events, 'dash_started', { fighter: f.id, back });
}

function groundTick(state: GameState, f: FighterState, ctx: StepContext, events: GameEvent[]): void {
  const slides = f.status === 'hitstun' || f.status === 'blockstun' || f.status === 'knockdown' || f.status === 'getup';
  if (slides) f.vel.z = 0;
  f.pos.x += f.vel.x;
  f.pos.z += f.vel.z;
  if (slides) {
    f.vel.x = slowDown(f.vel.x, ctx.content.rules.movement.friction);
  } else if (f.status === 'dash' || f.status === 'backdash') {
    // The tick that starts the dash is the first of its ticks.
    f.ticksLeft -= 1;
    if (f.ticksLeft <= 0) {
      f.vel.x = 0;
      setStatus(state, f, 'neutral', 0, events);
    }
  }
}

/** The speed after one tick of friction. It stops at 0. */
function slowDown(speed: number, friction: number): number {
  return speed > 0 ? Math.max(speed - friction, 0) : Math.min(speed + friction, 0);
}

/** Gravity, the speed and the landing. The depth does not change in the air. */
function airTick(state: GameState, f: FighterState, ctx: StepContext, events: GameEvent[]): void {
  const { gravity } = ctx.content.rules.movement;
  const fall = f.status === 'launched' ? mulPermille(gravity, f.combo.gravityPermille) : gravity;
  f.pos.x += f.vel.x;
  // The mean of the speeds before and after gravity. So the jump has the apex and the air time of the GDD.
  f.pos.y += f.vel.y - (fall >> 1);
  f.vel.y -= fall;
  if (f.pos.y > 0 || f.vel.y >= 0) return;

  f.pos.y = 0;
  f.vel.y = 0;
  f.grounded = true;
  emit(state, events, 'landed', { fighter: f.id });
  if (f.status === 'air') {
    f.vel.x = 0;
    setStatus(state, f, 'neutral', 0, events);
  } else if (f.status === 'move' && f.move) {
    f.move.landedAtFrame = f.move.frame;
  }
}

/**
 * Puts a fighter on the ground into a jump: the y speed of the rules, and `dirX` times the jump x speed.
 * movementTick uses it for the jump button. moves.ts uses it for a jump cancel. training.ts uses it for the dummy.
 */
export function startJump(state: GameState, f: FighterState, dirX: Sign, ctx: StepContext, events: GameEvent[]): void {
  const rules = ctx.content.rules.movement;
  f.vel = { x: dirX * rules.jumpSpeedX, y: rules.jumpSpeedY, z: 0 };
  f.grounded = false;
  f.chainUsed = [];
  setStatus(state, f, 'air', 0, events);
  emit(state, events, 'jumped', { fighter: f.id, vx: f.vel.x });
}

/** After all fighters moved: push boxes of fighters on the ground do not overlap, and every fighter stays inside the room. */
export function pushTick(state: GameState, ctx: StepContext, _events: GameEvent[]): void {
  const fighters = state.fighters.filter((f) => f.status !== 'thrown');
  // The walls come first, so a fighter that walked into a wall counts from the wall. `separate` keeps both in the room.
  for (const f of fighters) keepInRoom(f, ctx);
  fighters.forEach((a, i) => {
    for (const b of fighters.slice(i + 1)) {
      if (a.grounded && b.grounded && overlap(pushBox(a, ctx), pushBox(b, ctx))) separate(a, b, ctx);
    }
  });
}

function keepInRoom(f: FighterState, ctx: StepContext): void {
  const { lengthTmm, depthTmm } = ctx.content.rules.room;
  const box = pushBox(f, ctx);
  f.pos.x = clamp(f.pos.x, f.pos.x - box.x0, lengthTmm - (box.x1 - f.pos.x));
  f.pos.z = clamp(f.pos.z, f.pos.z - box.z0, depthTmm - (box.z1 - f.pos.z));
}

/** Moves two fighters apart along x, half each. The part that a wall stops goes to the other fighter. */
function separate(a: FighterState, b: FighterState, ctx: StepContext): void {
  // At the same x, `a` goes to its back side.
  const aIsLeft = a.pos.x === b.pos.x ? a.facing === 1 : a.pos.x < b.pos.x;
  const [left, right] = aIsLeft ? [a, b] : [b, a];
  const leftBox = pushBox(left, ctx);
  const rightBox = pushBox(right, ctx);
  const distance = leftBox.x1 - rightBox.x0;
  const leftSpace = leftBox.x0;
  const rightSpace = ctx.content.rules.room.lengthTmm - rightBox.x1;
  const leftPart = clamp(Math.max(distance >> 1, distance - rightSpace), 0, leftSpace);
  left.pos.x -= leftPart;
  right.pos.x += distance - leftPart;
}
