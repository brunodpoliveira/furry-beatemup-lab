// Shared box and number helpers. Lead-owned (M2 contract): every core module uses the same box rules.

import type { Box, Hit } from '../content/schema.ts';
import type { Facing, FighterState, StepContext, Vec3 } from './contracts/types.ts';
import { isLow } from './posture.ts';

/** A box in the room. A box holds its low edges and not its high edges. */
export interface WorldBox {
  x0: number;
  x1: number;
  y0: number;
  y1: number;
  z0: number;
  z1: number;
}

/** value * permille / 1000, rounded toward zero. The one rounding rule of the core. */
export function mulPermille(value: number, permille: number): number {
  return Math.trunc((value * permille) / 1000);
}

export function clamp(value: number, min: number, max: number): number {
  return value < min ? min : value > max ? max : value;
}

/** The box scale of the body type of a fighter. */
export function bodyScale(f: FighterState, ctx: StepContext): number {
  return ctx.content.rules.bodyScalePermille[f.bodyType];
}

/**
 * The body box that a hit can touch: the stand box on the ground, or the crouch box for a low body, and the air box in the air.
 * Its centre is on the fighter.
 */
export function hurtBox(f: FighterState, ctx: StepContext): WorldBox {
  const def = ctx.fighterById.get(f.fighterId);
  if (!def) throw new Error(`unknown fighter "${f.fighterId}"`);
  const scale = bodyScale(f, ctx);
  const { stand, crouch, air } = def.boxes;
  const b = !f.grounded ? air : isLow(f) ? { ...stand, ...crouch } : stand;
  const halfW = mulPermille(b.w, scale) >> 1;
  const depth = mulPermille(b.depth, scale);
  return {
    x0: f.pos.x - halfW, x1: f.pos.x + halfW,
    y0: f.pos.y, y1: f.pos.y + mulPermille(b.h, scale),
    z0: f.pos.z - depth, z1: f.pos.z + depth,
  };
}

/** The box that keeps two fighters apart on the ground. */
export function pushBox(f: FighterState, ctx: StepContext): WorldBox {
  const def = ctx.fighterById.get(f.fighterId);
  if (!def) throw new Error(`unknown fighter "${f.fighterId}"`);
  const scale = bodyScale(f, ctx);
  const halfW = mulPermille(def.boxes.push.w, scale) >> 1;
  const depth = mulPermille(def.boxes.push.depth, scale);
  return { x0: f.pos.x - halfW, x1: f.pos.x + halfW, y0: f.pos.y, y1: f.pos.y + 1, z0: f.pos.z - depth, z1: f.pos.z + depth };
}

/** A content box at a place in the room. `box.x` goes toward the facing. `scalePermille` is the body scale of the owner. */
export function placeBox(box: Box, at: Vec3, facing: Facing, scalePermille: number): WorldBox {
  const near = mulPermille(box.x, scalePermille);
  const w = mulPermille(box.w, scalePermille);
  const x0 = facing === 1 ? at.x + near : at.x - near - w;
  const y0 = at.y + mulPermille(box.y, scalePermille);
  const depth = mulPermille(box.depth, scalePermille);
  return { x0, x1: x0 + w, y0, y1: y0 + mulPermille(box.h, scalePermille), z0: at.z - depth, z1: at.z + depth };
}

/** The box in which a hit touches a body: its content box, and `reachDown` under it. Every move type uses it. */
export function hitBox(box: Box, hit: Pick<Hit, 'reachDown'>, at: Vec3, facing: Facing, scalePermille: number): WorldBox {
  const down = hit.reachDown ?? 0;
  return placeBox({ ...box, y: box.y - down, h: box.h + down }, at, facing, scalePermille);
}

export function overlap(a: WorldBox, b: WorldBox): boolean {
  return a.x0 < b.x1 && b.x0 < a.x1 && a.y0 < b.y1 && b.y0 < a.y1 && a.z0 < b.z1 && b.z0 < a.z1;
}
