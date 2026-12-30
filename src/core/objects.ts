// Projectiles and beams: the two move types with an object in the room (GDD, sections 7 and 8).
// The signatures are part of the M2 contract.

import { startBuff } from './buff.ts';
import type { GameEvent } from './contracts/events.ts';
import type { Move } from '../content/schema.ts';
import type { ActiveMove, BeamState, FighterState, GameState, ProjectileState, StepContext } from './contracts/types.ts';
import { hasBody } from './context.ts';
import { emit } from './emit.ts';
import { bodyScale, hitBox, hurtBox, overlap, placeBox, type WorldBox } from './geometry.ts';
import { applyHit, raiseResult, type HitData, type HitResult } from './hits.ts';
import { drainTick, type DrainHit } from './meter.ts';

/**
 * True: an object of the move leaves on this frame. That is the first active frame. A volley also has the frames after it, one each
 * `gapTicks` frames. The caller checks that the frame is active.
 */
export function firesOn(move: Move, frame: number): boolean {
  const { count, gapTicks } = move.projectile?.volley ?? { count: 1, gapTicks: 1 };
  const since = frame - (move.startup + 1);
  return since >= 0 && since % gapTicks === 0 && since / gapTicks < count;
}

/**
 * Makes one projectile or the beam of a move. moves.ts calls it on each active frame that `firesOn` gives.
 * It does nothing for the other move types.
 */
export function spawnObject(state: GameState, owner: FighterState, move: Move, _ctx: StepContext, events: GameEvent[]): void {
  if (move.projectile) {
    const { offset, lifeTicks } = move.projectile;
    const id = state.nextObjectId++;
    const pos = { x: owner.pos.x + owner.facing * offset.x, y: owner.pos.y + offset.y, z: owner.pos.z };
    state.projectiles.push({ id, owner: owner.id, moveId: move.id, pos, facing: owner.facing, ticksLeft: lifeTicks });
    emit(state, events, 'projectile_spawned', { id, owner: owner.id, moveId: move.id });
  }
  if (move.beam) {
    const id = state.nextObjectId++;
    state.beams.push({ id, owner: owner.id, moveId: move.id, ticksLeft: move.active, nextHitIn: 0 });
    emit(state, events, 'beam_started', { id, owner: owner.id, moveId: move.id });
  }
}

/**
 * Each tick: projectiles fly and end at a hit, a wall, the floor or the end of their life. A beam stays with its owner,
 * hits every `hitEveryTicks`, and ends with the active frames or when its owner leaves the move. It waits in a hit stop of its owner.
 * Each hit goes through `applyHit` of hits.ts. An object moves and hits on the tick that makes it too.
 */
export function objectsTick(state: GameState, ctx: StepContext, events: GameEvent[]): void {
  const drains: DrainHit[] = [];
  state.projectiles = state.projectiles.filter((p) => {
    const reason = projectileTick(state, p, ctx, events, drains);
    if (reason) emit(state, events, 'projectile_ended', { id: p.id, reason });
    return !reason;
  });
  state.beams = state.beams.filter((b) => {
    const reason = beamTick(state, b, ctx, events, drains);
    if (reason) emit(state, events, 'beam_ended', { id: b.id, reason });
    return !reason;
  });
  drainTick(state, drains, ctx, events);
}

/** Moves the projectile and applies its hits. Returns the reason when it ends on this tick. */
function projectileTick(
  state: GameState, p: ProjectileState, ctx: StepContext, events: GameEvent[], drains: DrainHit[],
): 'hit' | 'guard' | 'wall' | 'floor' | 'life' | null {
  const { owner, move } = source(state, p, ctx);
  if (!move.projectile) throw new Error(`the move "${move.id}" has no projectile data`);
  const { speed, speedY = 0, hit, lifeTicks } = move.projectile;
  const cast = castOf(owner, move, lifeTicks - p.ticksLeft);
  p.pos.x += p.facing * speed;
  p.pos.y += speedY;
  p.ticksLeft -= 1;
  const result = hitAll(state, owner, move, hit, hitBox(hit.box, hit, p.pos, p.facing, 1000, ctx), p.pos.x, cast, ctx, events, drains);
  if (result !== 'miss') return result;
  if (p.pos.x <= 0 || p.pos.x >= ctx.content.rules.room.lengthTmm) return 'wall';
  // Only a shot that goes down reaches the floor: a flat shot can have its low edge there for its whole life.
  // This is the box of the content. `reachDown` helps a high shot to touch a low body, and it is not a part of the shot.
  if (speedY < 0 && placeBox(hit.box, p.pos, p.facing, 1000, ctx).y0 <= 0) return 'floor';
  return p.ticksLeft <= 0 ? 'life' : null;
}

/** Applies the hits of the beam. Returns the reason when it ends on this tick. */
function beamTick(state: GameState, b: BeamState, ctx: StepContext, events: GameEvent[], drains: DrainHit[]): 'done' | 'owner_hit' | null {
  const { owner, move } = source(state, b, ctx);
  if (!move.beam) throw new Error(`the move "${move.id}" has no beam data`);
  const { box, hit, hitEveryTicks } = move.beam;
  const age = move.active - b.ticksLeft;
  const cast = castOf(owner, move, age);
  // Armor keeps the move of the owner and still gives the hit stop. Then the owner plays no frame, so it is one frame behind the
  // beam. The beam waits with it: no hit, and no count.
  if (!cast) return castOf(owner, move, age - 1) ? null : 'owner_hit';
  // The rhythm does not depend on a target: a beam that touches nobody counts on.
  if (b.nextHitIn === 0) {
    const placed = hitBox(box, hit, owner.pos, owner.facing, bodyScale(owner, ctx), ctx);
    hitAll(state, owner, move, hit, placed, owner.pos.x, cast, ctx, events, drains);
    b.nextHitIn = hitEveryTicks;
  }
  b.nextHitIn -= 1;
  b.ticksLeft -= 1;
  return b.ticksLeft <= 0 ? 'done' : null;
}

function source(state: GameState, object: { owner: number; moveId: string }, ctx: StepContext): { owner: FighterState; move: Move } {
  const owner = state.fighters[object.owner];
  const move = ctx.moveById.get(object.moveId);
  if (!owner || !move) throw new Error(`an object has no owner ${object.owner} or no move "${object.moveId}"`);
  return { owner, move };
}

/**
 * The move state that made an object of this age, or null when the owner left that move.
 * A later start of the same move is younger than the object, so it does not count.
 */
function castOf(owner: FighterState, move: Move, age: number): ActiveMove | null {
  const active = owner.move;
  return active && active.moveId === move.id && active.frame - (move.startup + 1) >= age ? active : null;
}

/** Hits each fighter in the box that is not the owner. Returns the best result. */
function hitAll(
  state: GameState, owner: FighterState, move: Move, hit: HitData, box: WorldBox, fromX: number,
  cast: ActiveMove | null, ctx: StepContext, events: GameEvent[], drains: DrainHit[],
): HitResult {
  let best: HitResult = 'miss';
  let firstHit: FighterState | null = null;
  const hitBefore = cast?.result === 'hit';
  for (const target of state.fighters) {
    if (target === owner || !hasBody(target, ctx) || !overlap(box, hurtBox(target, ctx))) continue;
    const result = applyHit(state, owner, target, move, hit, { x: fromX, attackerStops: false }, ctx, events, drains);
    if (result === 'miss') continue;
    if (result === 'hit') firstHit ??= target;
    if (best !== 'hit') best = result;
    if (cast) raiseResult(cast, result);
  }
  // After all targets of this tick, so they take the same damage. A shot ends at its first hit, also when its owner left the move.
  if (firstHit && !hitBefore) startBuff(state, owner, move, 'hit', firstHit, ctx, events);
  return best;
}
