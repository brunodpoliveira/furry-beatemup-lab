// Movement in the belt: walk, facing and lock, guard status, crouch, dash, back dash, jump, gravity, friction, walls (GDD, sections 5 and 6),
// and the plane change (docs/CONTRACT.md, "The plane change").
// The signatures are part of the M2 contract.

import type { Flight, Move } from '../content/schema.ts';
import { buffedSpeed, endFlight, flightOf } from './buff.ts';
import type { GameEvent } from './contracts/events.ts';
import type { ButtonPress, FighterState, FighterStatus, GameState, InputSample, Sign, StepContext } from './contracts/types.ts';
import { isRunning, movementOf } from './context.ts';
import { emit } from './emit.ts';
import { clamp, mulPermille, overlap, pushBox } from './geometry.ts';
import { freshPresses, isHeld, usePresses } from './input.ts';
import { planeOf, planeZ } from './planes.ts';
import { setStatus } from './status.ts';

/** The statuses on the ground from which a plane change can start. */
const PLANE_CHANGE_FROM: readonly FighterStatus[] = ['neutral', 'guard', 'crouch', 'dash'];

/**
 * One tick of movement for one fighter that is not in hit stop.
 * A free fighter reads its held input: walk, turn, guard, jump, dash. Every fighter gets gravity, friction and its speed.
 * A fighter in a move keeps the speed that moves.ts sets.
 */
export function movementTick(state: GameState, f: FighterState, ctx: StepContext, events: GameEvent[]): void {
  if (f.status === 'thrown') return;
  if (isPlaneChangeOver(f)) leavePlaneChange(state, f, 'neutral', events);
  const flight = f.grounded ? undefined : flightOf(f, ctx);
  if (isRunning(f, ctx) && f.input.held.x !== f.facing) stopRun(state, f, events);
  if (f.status === 'plane' || startPlaneChange(state, f, ctx, events)) planeTick(state, f, ctx, events);
  else if (f.grounded && (f.status === 'neutral' || f.status === 'guard' || f.status === 'crouch')) freeTick(state, f, ctx, events);
  else if (f.grounded && f.status === 'dash') tryJump(state, f, ctx, events);
  else if (f.status === 'air' && canAirJump(f, ctx) && freshPresses(f.input).includes('jump')) startAirJump(state, f, ctx, events);
  else if (f.status === 'air') {
    if (flight && f.airDashTicks === 0) turn(state, f, events);
    tryAirDash(state, f, ctx, events);
  }
  // Also on the tick that starts the startup: it is the first of its ticks.
  if (f.status === 'jumpstart') jumpStartTick(state, f, ctx, events);

  // A jump that starts on this tick moves on this tick too.
  if (f.grounded) groundTick(state, f, ctx, events);
  else if (flight && f.airDashTicks === 0) flightTick(state, f, flight, ctx, events);
  else airTick(state, f, ctx, events);
  // The slide has the speed and the friction of a push on a target, so an armored hit opens the same distance as a normal one.
  f.pos.x += f.recoilX;
  f.recoilX = slowDown(f.recoilX, movementOf(f, ctx).friction);
}

/**
 * Starts a plane change from the oldest fresh press of a plane button, when the status of the fighter permits it.
 * A press toward a plane that is not there starts nothing, and so do the two buttons on one tick. These presses are used too.
 */
function startPlaneChange(state: GameState, f: FighterState, ctx: StepContext, events: GameEvent[]): boolean {
  if (!f.grounded || !PLANE_CHANGE_FROM.includes(f.status)) return false;
  const fresh = f.input.presses.filter((p) => !p.used && (p.button === 'plane-back' || p.button === 'plane-front'));
  const [first] = fresh;
  if (!first) return false;
  const together = fresh.filter((p) => p.tick === first.tick);
  for (const press of together) press.used = true;
  if (together.some((p) => p.button !== first.button)) return false;

  const back = first.button === 'plane-back';
  const { zTmm, change } = ctx.content.rules.planes;
  const from = planeOf(f.pos.z, ctx);
  const to = from + (back ? -1 : 1);
  if (to < 0 || to >= zTmm.length) {
    emit(state, events, 'plane_change_refused', { fighter: f.id, side: back ? 'back' : 'front' });
    return false;
  }
  // Only a guard press that comes with the plane press or after it can end the change (`planeTick`).
  for (const press of f.input.presses) if (press.button === 'guard' && press.tick < first.tick) press.used = true;
  f.vel = { x: 0, y: 0, z: 0 };
  f.planeTo = to;
  setStatus(state, f, 'plane', change.startupTicks + change.travelTicks + change.recoveryTicks, events);
  emit(state, events, 'plane_change_started', { fighter: f.id, from, to });
  return true;
}

/**
 * One tick of a plane change: the startup, the travel and the recovery (`rules.planes.change`). `groundTick` adds the speed.
 * The tick that starts the change is the first of its ticks. As with a stun, the fighter is free on the tick after the last one.
 * In the travel, each step is an equal part of the way that is left, so the fighter comes exactly to its plane from each z.
 */
function planeTick(state: GameState, f: FighterState, ctx: StepContext, events: GameEvent[]): void {
  const { travelTicks, recoveryTicks } = ctx.content.rules.planes.change;
  // 1 is the first tick of the travel. The startup comes before it.
  const travelTick = travelTicks + recoveryTicks - f.ticksLeft + 1;
  if (travelTick < 1 && f.input.presses.some((p) => p.button === 'guard' && isNewPress(p, f, state.tick))) {
    leavePlaneChange(state, f, 'guard', events);
    emit(state, events, 'plane_change_ended', { fighter: f.id, plane: planeOf(f.pos.z, ctx), reason: 'guard' });
    return;
  }
  const way = planeZ(f.planeTo, ctx) - f.pos.z;
  const travels = travelTick >= 1 && travelTick <= travelTicks;
  f.vel.z = travels ? Math.trunc(way / (travelTicks - travelTick + 1)) || 0 : 0; // Never -0.
  // The first tick with half of the way or more behind the fighter.
  if (travelTick === (travelTicks + 1) >> 1) {
    emit(state, events, 'plane_changed', { fighter: f.id, from: f.planeTo - Math.sign(way), to: f.planeTo });
  }
  f.ticksLeft -= 1;
  if (f.ticksLeft === 0) tellPlaneChangeDone(state, f, events);
}

/** True: the press is not used, and it came on this tick or in the stop ticks right before it. */
function isNewPress(press: ButtonPress, f: FighterState, tick: number): boolean {
  return !press.used && tick - press.tick === f.input.stopTicks - press.stopTicks;
}

/** True: the last tick of a plane change is over, so the fighter is free on this tick. */
export function isPlaneChangeOver(f: FighterState): boolean {
  return f.status === 'plane' && f.ticksLeft === 0;
}

/** True: the fighter is in the recovery of a plane change or after it, so a move can start. */
export function canMoveFromPlaneChange(f: FighterState, ctx: StepContext): boolean {
  return f.status === 'plane' && f.ticksLeft <= ctx.content.rules.planes.change.recoveryTicks;
}

/** A move starts and ends the plane change, if there is one. The caller sets the status. */
export function endPlaneChange(state: GameState, f: FighterState, events: GameEvent[]): void {
  if (f.status !== 'plane') return;
  // The last tick of the change gave the event already.
  if (!isPlaneChangeOver(f)) tellPlaneChangeDone(state, f, events);
  f.planeTo = -1;
}

/**
 * A hit or a grab ends the plane change of its target, if there is one, and puts it on the nearer plane at once. At the exact middle,
 * that is the plane to which it goes. The caller sets the status. The pull of a hold can bring the target to another plane after that.
 */
export function breakPlaneChange(state: GameState, f: FighterState, reason: 'hit' | 'grab', ctx: StepContext, events: GameEvent[]): void {
  if (f.status !== 'plane') return;
  const nearest = planeOf(f.pos.z, ctx);
  const wayTo = (plane: number): number => Math.abs(planeZ(plane, ctx) - f.pos.z);
  const plane = wayTo(f.planeTo) === wayTo(nearest) ? f.planeTo : nearest;
  f.pos.z = planeZ(plane, ctx);
  // The last tick of the change gave the event already.
  if (!isPlaneChangeOver(f)) emit(state, events, 'plane_change_ended', { fighter: f.id, plane, reason });
  f.planeTo = -1;
}

function leavePlaneChange(state: GameState, f: FighterState, to: 'neutral' | 'guard', events: GameEvent[]): void {
  f.planeTo = -1;
  setStatus(state, f, to, 0, events);
}

/** The travel is over, so the fighter is on its target plane. */
function tellPlaneChangeDone(state: GameState, f: FighterState, events: GameEvent[]): void {
  emit(state, events, 'plane_change_ended', { fighter: f.id, plane: f.planeTo, reason: 'done' });
}

/**
 * The held input of a free fighter on the ground: guard or crouch, turn, jump, dash, then the walk speed.
 * The stick at Down is the crouch, also with left or right. The guard button wins over it. A crouching fighter does not walk.
 */
function freeTick(state: GameState, f: FighterState, ctx: StepContext, events: GameEvent[]): void {
  const rules = movementOf(f, ctx);
  const { held } = f.input;
  const guard = isHeld(f.input, 'guard');
  const crouch = !guard && held.z === 1;
  setStatus(state, f, guard ? 'guard' : crouch ? 'crouch' : 'neutral', 0, events);
  turn(state, f, events);
  if (tryJump(state, f, ctx, events)) return;
  if (doubleTap(f.input.history, guard ? -1 : 1, state.tick, rules.dashTapTicks)) {
    startDash(state, f, guard, ctx, events);
    return;
  }
  const part = guard ? rules.lockWalkPermille : crouch ? 0 : 1000;
  f.vel.x = mulPermille(buffedSpeed(f, held.x * rules.walkSpeedX, ctx), part) || 0; // Never -0.
  f.vel.z = 0; // The stick does not move a fighter in depth. Only the plane change does.
}

/**
 * The stick turns a free fighter. The held guard button locks the facing. The caller checks that the fighter is free.
 * `moveSelect` also calls it, before a new move starts.
 * The newest sample holds the stick that made the turn, so it reads as forward from now on. Each older sample keeps its `fwd`.
 */
export function turn(state: GameState, f: FighterState, events: GameEvent[]): void {
  const { x } = f.input.held;
  if (x === 0 || x === f.facing || isHeld(f.input, 'guard')) return;
  f.facing = x;
  const newest = f.input.history.at(-1);
  if (newest?.x === x) newest.fwd = 1;
  emit(state, events, 'facing_changed', { fighter: f.id, facing: x });
}

/** The stick left the forward direction. The fighter is free on this tick, so it can turn, jump or guard at once. */
function stopRun(state: GameState, f: FighterState, events: GameEvent[]): void {
  f.vel.x = 0;
  setStatus(state, f, 'neutral', 0, events);
}

/** Starts the jump of a free fighter on the ground from a fresh press of the jump button. */
function tryJump(state: GameState, f: FighterState, ctx: StepContext, events: GameEvent[]): boolean {
  if (!freshPresses(f.input).includes('jump')) return false;
  usePresses(f.input, ['jump']);
  startGroundJump(state, f, ctx, events);
  return true;
}

/**
 * Starts the jump of a free fighter on the ground: the startup (`movement.jumpStartTicks`), or the jump itself with 0 ticks.
 * The fighter keeps its speed along the stage in the startup. training.ts uses it for the dummy.
 */
export function startGroundJump(state: GameState, f: FighterState, ctx: StepContext, events: GameEvent[]): void {
  const { jumpStartTicks } = movementOf(f, ctx);
  const fromRun = isRunning(f, ctx);
  if (jumpStartTicks === 0) {
    leaveGround(state, f, fromRun, ctx, events);
    return;
  }
  // The status `dash` ends here, so this field keeps the run for the end of the startup. The start of a move sets it again.
  f.moveFromRun = fromRun ? 1 : 0;
  setStatus(state, f, 'jumpstart', jumpStartTicks, events);
}

/** One tick of the jump startup. The stick and the guard button do nothing. On the tick after the last one, the fighter jumps. */
function jumpStartTick(state: GameState, f: FighterState, ctx: StepContext, events: GameEvent[]): void {
  if (isInJumpStart(f)) {
    f.ticksLeft -= 1;
    return;
  }
  const fromRun = f.moveFromRun === 1;
  f.moveFromRun = 0;
  leaveGround(state, f, fromRun, ctx, events);
}

/** True: the jump startup has a tick left. If not, the fighter leaves the ground on this tick. */
export function isInJumpStart(f: FighterState): boolean {
  return f.status === 'jumpstart' && f.ticksLeft > 0;
}

/** The held stick gives the direction. A jump from a run is longer while the stick stays forward, because the run ends without it. */
function leaveGround(state: GameState, f: FighterState, fromRun: boolean, ctx: StepContext, events: GameEvent[]): void {
  const { run, jumpSpeedY } = movementOf(f, ctx);
  const { x } = f.input.held;
  if (run && fromRun && x === f.facing) takeOff(state, f, x * run.jumpSpeedX, jumpSpeedY, 'run', events);
  else startJump(state, f, x, ctx, events);
}

/**
 * True: the stick changed to `fwd` two times inside `maxTicks`, the second time on this tick, and both times to the same side.
 * After a turn, a tap to each side can be a tap forward. Those two are not a double tap.
 * A sample with the same x is not a tap: a button press after a turn changes `fwd`, but the stick did not move.
 */
function doubleTap(history: readonly InputSample[], fwd: Sign, tick: number, maxTicks: number): boolean {
  const taps = history.filter((s, i) => s.fwd === fwd && s.x !== (history[i - 1]?.x ?? 0));
  const last = taps.at(-1);
  const first = taps.at(-2);
  return last !== undefined && first !== undefined && last.x === first.x
    && last.tick === tick && last.tick - first.tick <= maxTicks;
}

function startDash(state: GameState, f: FighterState, back: boolean, ctx: StepContext, events: GameEvent[]): void {
  const rules = movementOf(f, ctx);
  const run = !back && rules.run !== undefined;
  setStatus(state, f, back ? 'backdash' : 'dash', back ? rules.backdashTicks : run ? 0 : rules.dashTicks, events);
  f.vel.x = dashSpeed(f, ctx);
  f.vel.z = 0;
  emit(state, events, 'dash_started', { fighter: f.id, back, ...(run ? { run } : {}) });
}

/** The speed along the stage in a dash, a run or a back dash. */
function dashSpeed(f: FighterState, ctx: StepContext): number {
  const rules = movementOf(f, ctx);
  return buffedSpeed(f, f.status === 'backdash' ? -f.facing * rules.backdashSpeed : f.facing * rules.dashSpeed, ctx);
}

/**
 * Starts a dash in the air from two taps, for a fighter with `movement.airDash`. The taps are the taps of the ground dash:
 * forward with no guard button, or back with it. The facing stays. A dash does not start in another one.
 */
function tryAirDash(state: GameState, f: FighterState, ctx: StepContext, events: GameEvent[]): void {
  const { airDash, dashTapTicks } = movementOf(f, ctx);
  if (!airDash || f.airDashTicks > 0 || f.airDashesUsed >= airDash.max) return;
  const back = isHeld(f.input, 'guard');
  if (!doubleTap(f.input.history, back ? -1 : 1, state.tick, dashTapTicks)) return;
  f.airDashesUsed += 1;
  f.airDashTicks = airDash.ticks;
  f.hangTicks = 0;
  endFollow(f);
  f.vel = { x: back ? -f.facing * airDash.backSpeed : f.facing * airDash.speed, y: 0, z: 0 };
  emit(state, events, 'dash_started', { fighter: f.id, back, air: true });
}

/** Ends a dash in the air, if there is one. The caller sets the speed, or the speed of the dash stays. */
export function endAirDash(state: GameState, f: FighterState, reason: 'time' | 'move' | 'jump' | 'hit' | 'land', events: GameEvent[]): void {
  if (f.airDashTicks === 0) return;
  f.airDashTicks = 0;
  emit(state, events, 'air_dash_ended', { fighter: f.id, reason });
}

function groundTick(state: GameState, f: FighterState, ctx: StepContext, events: GameEvent[]): void {
  const slides = f.status === 'hitstun' || f.status === 'blockstun' || f.status === 'knockdown' || f.status === 'getup';
  if (slides) f.vel.z = 0;
  // A buff can start or end in a dash, and a run has no time limit.
  if (f.status === 'dash' || f.status === 'backdash') f.vel.x = dashSpeed(f, ctx);
  f.pos.x += f.vel.x;
  f.pos.z += f.vel.z;
  if (slides) {
    f.vel.x = slowDown(f.vel.x, movementOf(f, ctx).friction);
  } else if ((f.status === 'dash' || f.status === 'backdash') && !isRunning(f, ctx)) {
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

/** The y speed that a fighter in the air loses on one tick. `hangTicks` are the ticks left of its hang at that tick. */
export function fallSpeed(f: FighterState, hangTicks: number, ctx: StepContext): number {
  const { gravity } = movementOf(f, ctx);
  if (f.status === 'launched') return mulPermille(gravity, f.combo.gravityPermille);
  return hangTicks > 0 ? mulPermille(gravity, ctx.content.rules.hit.hang.gravityPermille) : gravity;
}

/** Gravity, the speed and the landing. The depth does not change in the air. */
function airTick(state: GameState, f: FighterState, ctx: StepContext, events: GameEvent[]): void {
  if (f.airDashTicks > 0) {
    // The tick that starts the dash is the first of its ticks. There is no gravity, so the height stays.
    f.pos.x += f.vel.x;
    if (f.airDashTicks > 1) f.airDashTicks -= 1;
    else endAirDash(state, f, 'time', events);
    return;
  }
  const fall = fallSpeed(f, f.hangTicks, ctx);
  if (f.hangTicks > 0) f.hangTicks -= 1;
  stageStep(f);
  // The mean of the speeds before and after gravity. So the jump has the apex and the air time of the GDD.
  f.pos.y += f.vel.y - (fall >> 1);
  f.vel.y -= fall;
  if (f.pos.y > 0 || f.vel.y >= 0) return;

  f.pos.y = 0;
  if (f.bounceSpeed > 0) bounce(state, f, events);
  else land(state, f, events);
}

/**
 * One tick along the stage. In a follow jump, the fighter goes to its target, and then beside it with the same speed.
 * It stops when the target stops.
 */
function stageStep(f: FighterState): void {
  if (f.followTicks > 0) {
    f.pos.x += f.vel.x;
    f.followTicks -= 1;
    if (f.followTicks === 0) f.vel.x = f.followSpeedX;
  } else if (f.followSpeedX !== 0 && Math.abs(f.followStopX - f.pos.x) <= Math.abs(f.followSpeedX)) {
    f.pos.x = f.followStopX;
    f.vel.x = 0;
    endFollow(f);
  } else {
    f.pos.x += f.vel.x;
  }
}

/** Ends the rule that keeps the fighter beside the target of its follow jump. The speed stays, or the caller sets a new one. */
export function endFollow(f: FighterState): void {
  f.followTicks = 0;
  f.followSpeedX = 0;
  f.followStopX = 0;
}

/** The self motion of the move on this frame, or undefined. */
export function motionOn(m: Move, frame: number): Move['selfMotion'][number] | undefined {
  return m.selfMotion.find((s) => frame >= s.fromFrame && frame <= s.toFrame);
}

/**
 * One tick of a fighter in flight, with no gravity. The stick moves a free fighter along the stage and up and down.
 * In a move, the self motion gives both speeds for its frames, and with none the fighter stays at its place.
 */
function flightTick(state: GameState, f: FighterState, flight: Flight, ctx: StepContext, events: GameEvent[]): void {
  const { held } = f.input;
  if (f.move) {
    const m = ctx.moveById.get(f.move.moveId);
    // An attacker that waits for its hold does not move.
    const motion = m && f.waitTicks === 0 ? motionOn(m, f.move.frame) : undefined;
    f.vel = { x: f.facing * (motion?.vx ?? 0) || 0, y: motion?.vy ?? 0, z: 0 }; // Never -0.
  } else {
    f.vel = { x: held.x * flight.speedX, y: -held.z * flight.speedY || 0, z: 0 };
  }
  // A flight that starts over its highest place keeps its height until the stick brings the fighter down.
  const y = Math.min(f.pos.y + f.vel.y, Math.max(f.pos.y, flight.maxYTmm));
  f.vel.y = y - f.pos.y;
  f.pos.x += f.vel.x;
  f.pos.y = Math.max(y, 0);
  if (y > 0) return;
  endFlight(state, f, 'landing', ctx, events);
  land(state, f, events);
}

/** A fighter comes to the floor and does not bounce. The caller sets the height. */
function land(state: GameState, f: FighterState, events: GameEvent[]): void {
  f.vel.y = 0;
  touchDown(state, f, events);
  if (f.status === 'air') {
    f.vel.x = 0;
    setStatus(state, f, 'neutral', 0, events);
  } else if (f.status === 'move' && f.move) {
    f.move.landedAtFrame = f.move.frame;
  }
}

/** The part that all landings share: a fall, and a hold that puts its target from the air on the floor. The caller sets the height. */
export function touchDown(state: GameState, f: FighterState, events: GameEvent[]): void {
  f.grounded = true;
  f.hangTicks = 0;
  endFollow(f);
  f.airJumpsUsed = 0;
  f.airDashesUsed = 0;
  endAirDash(state, f, 'land', events);
  emit(state, events, 'landed', { fighter: f.id });
}

/** The floor sends a spiked fighter up one time. It stays in the air, so it keeps its status and a hit can touch it. */
function bounce(state: GameState, f: FighterState, events: GameEvent[]): void {
  f.vel.y = f.bounceSpeed;
  emit(state, events, 'bounced', { fighter: f.id, by: f.bounceBy, speed: f.bounceSpeed });
  f.bounceSpeed = 0;
  f.bounceBy = -1;
}

/**
 * Puts a fighter on the ground into a jump at once: the y speed of the rules, and `dirX` times the jump x speed.
 * `leaveGround` uses it after the startup. moves.ts uses it for a jump cancel, which has no startup.
 */
export function startJump(state: GameState, f: FighterState, dirX: Sign, ctx: StepContext, events: GameEvent[]): void {
  const rules = movementOf(f, ctx);
  takeOff(state, f, dirX * rules.jumpSpeedX, rules.jumpSpeedY, 'ground', events);
}

/** True: the fighter is in the air and has a jump left there. */
export function canAirJump(f: FighterState, ctx: StepContext): boolean {
  return !f.grounded && f.airJumpsUsed < movementOf(f, ctx).airJumps;
}

/** Uses one jump in the air and the jump press. The held stick gives the direction. The caller checks `canAirJump`. */
export function startAirJump(state: GameState, f: FighterState, ctx: StepContext, events: GameEvent[]): void {
  const rules = movementOf(f, ctx);
  usePresses(f.input, ['jump']);
  f.airJumpsUsed += 1;
  takeOff(state, f, f.input.held.x * rules.jumpSpeedX, rules.jumpSpeedY, 'air', events);
}

/**
 * The jump after a launch: it brings the fighter to `target`, which is in the air (`rules.movement.followJump`).
 * The speed comes from the arc of the target, one time. Both arcs use the steps of `airTick`.
 * The rule that keeps the fighter beside the target also comes from here, one time. `stageStep` plays it.
 * `target` is the fighter before the movement of this tick, so the jump is the same in each place of `state.fighters`.
 */
export function startFollowJump(state: GameState, f: FighterState, target: FighterState, ctx: StepContext, events: GameEvent[]): void {
  const { room } = ctx.content.rules;
  const movement = movementOf(f, ctx);
  const { ticks, gapTmm, belowTmm, minSpeedY, maxSpeedY, maxSpeedX } = movement.followJump;
  const halfW = target.pos.x - pushBox(target, ctx).x0;
  const targetX = clamp(target.pos.x + ticks * target.vel.x, halfW, room.lengthTmm - halfW);
  const targetY = Math.max(target.pos.y + ticks * target.vel.y - arcDrop(ticks, fallSpeed(target, 0, ctx)), 0);
  const side = Math.sign(target.pos.x - f.pos.x) || f.facing;
  const vx = Math.trunc((targetX - side * gapTmm - f.pos.x) / ticks);
  const vy = Math.trunc((targetY - belowTmm - f.pos.y + arcDrop(ticks, movement.gravity)) / ticks);
  takeOff(state, f, clamp(vx, -maxSpeedX, maxSpeedX), clamp(vy, minSpeedY, maxSpeedY), 'follow', events);

  // The way of the target along the stage. It stops at a wall, and where it lands.
  const landing = fallTicks(target, ctx);
  const targetAt = (tick: number): number => clamp(target.pos.x + Math.min(tick, landing) * target.vel.x, halfW, room.lengthTmm - halfW);
  const distanceAt = (tick: number): number => targetAt(tick) - f.pos.x - tick * f.vel.x;
  // Both fighters also move on this tick, so it is tick 1. A landing of the fighter ends the rule, so no later tick counts.
  const last = fallTicks(f, ctx);
  let meet = 1;
  while (meet < last && side * distanceAt(meet) > gapTmm) meet += 1;
  f.followTicks = meet;
  f.followSpeedX = target.vel.x;
  f.followStopX = targetAt(landing) - distanceAt(meet);
}

/** The ticks until a fighter in the air lands, with the steps of `airTick`. A flight stays at its height for its time first. */
export function fallTicks(f: FighterState, ctx: StepContext): number {
  let { y } = f.pos;
  const flightTicks = f.buff && flightOf(f, ctx) ? f.buff.ticksLeft : null;
  let speed = flightTicks === null ? f.vel.y : Math.min(f.vel.y, 0);
  let ticks = 0;
  do {
    const fall = fallSpeed(f, f.hangTicks - ticks, ctx);
    y += speed - (fall >> 1);
    speed -= fall;
    ticks += 1;
  } while (y > 0 || speed >= 0);
  return ticks + (flightTicks ?? 0);
}

/** The height that an arc loses in `ticks` ticks, when each tick takes `fall` from the y speed. */
function arcDrop(ticks: number, fall: number): number {
  return ticks * (fall >> 1) + (fall * ticks * (ticks - 1)) / 2;
}

/** The part that all jumps share. A new jump starts a new air chain. */
function takeOff(
  state: GameState, f: FighterState, vx: number, vy: number, kind: 'ground' | 'run' | 'follow' | 'air', events: GameEvent[],
): void {
  endAirDash(state, f, 'jump', events);
  f.vel = { x: vx || 0, y: vy, z: 0 }; // Never -0.
  f.grounded = false;
  f.hangTicks = 0;
  endFollow(f);
  f.chainUsed = [];
  setStatus(state, f, 'air', 0, events);
  emit(state, events, 'jumped', { fighter: f.id, vx: f.vel.x, kind });
}

/** After all fighters moved: push boxes of fighters on the ground do not overlap, and every fighter stays inside the room. */
export function pushTick(state: GameState, ctx: StepContext, _events: GameEvent[]): void {
  const fighters = state.fighters.filter((f) => f.status !== 'thrown');
  // The walls come first, so a fighter that walked into a wall counts from the wall. `separate` keeps both in the room.
  for (const f of fighters) keepInRoom(f, ctx);
  fighters.forEach((a, i) => {
    for (const b of fighters.slice(i + 1)) {
      // A pinned fighter lies under its attacker. The two push again when it gets up.
      if (a.heldBy === b.id || b.heldBy === a.id) continue;
      if (a.grounded && b.grounded && overlap(pushBox(a, ctx), pushBox(b, ctx))) separate(a, b, ctx);
    }
  });
}

/** The walls stop the push box of a fighter. The clamp of z is only a guard: a fighter on a plane or between two planes is inside the room. */
export function keepInRoom(f: FighterState, ctx: StepContext): void {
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
