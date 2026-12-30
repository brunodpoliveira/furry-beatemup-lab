// Shared box and number helpers. Lead-owned (M2 contract): every core module uses the same box rules.

import type { Box, Hit } from '../content/schema.ts';
import type { Facing, FighterState, StepContext, Vec3 } from './contracts/types.ts';
import { massScale } from './mass.ts';
import { reachHalf } from './planes.ts';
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

/**
 * The box scale of a fighter: the scale of its body type times the scale of its mass step, with one rounding for the two.
 * It sizes the width and the height of each box of the fighter, and never a `reach`. A shot does not use it.
 */
export function bodyScale(f: FighterState, ctx: StepContext): number {
  return mulPermille(ctx.content.rules.bodyScalePermille[f.bodyType], massScale(f, ctx));
}

/** The z part of a body box: the band of a body around its z. The body type, the scale and the data of the fighter do not change it. */
function bodyBand(f: FighterState, ctx: StepContext): Pick<WorldBox, 'z0' | 'z1'> {
  const half = ctx.content.rules.planes.bodyBandTmm;
  return { z0: f.pos.z - half, z1: f.pos.z + half };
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
  const b = !f.grounded ? air : isLow(f) ? crouch : stand;
  const halfW = mulPermille(b.w, scale) >> 1;
  return {
    x0: f.pos.x - halfW, x1: f.pos.x + halfW,
    y0: f.pos.y, y1: f.pos.y + mulPermille(b.h, scale),
    ...bodyBand(f, ctx),
  };
}

/** The box that keeps two fighters apart on the ground. */
export function pushBox(f: FighterState, ctx: StepContext): WorldBox {
  const def = ctx.fighterById.get(f.fighterId);
  if (!def) throw new Error(`unknown fighter "${f.fighterId}"`);
  const scale = bodyScale(f, ctx);
  const halfW = mulPermille(def.boxes.push.w, scale) >> 1;
  return { x0: f.pos.x - halfW, x1: f.pos.x + halfW, y0: f.pos.y, y1: f.pos.y + 1, ...bodyBand(f, ctx) };
}

/**
 * A content box at a place in the room. `box.x` goes toward the facing. `scalePermille` is the body scale of the owner. It changes
 * the box along x and y only: the z part is the band of the `reach` of the box.
 */
export function placeBox(box: Box, at: Vec3, facing: Facing, scalePermille: number, ctx: StepContext): WorldBox {
  const near = mulPermille(box.x, scalePermille);
  const w = mulPermille(box.w, scalePermille);
  const x0 = facing === 1 ? at.x + near : at.x - near - w;
  const y0 = at.y + mulPermille(box.y, scalePermille);
  const half = reachHalf(box.reach, ctx);
  return { x0, x1: x0 + w, y0, y1: y0 + mulPermille(box.h, scalePermille), z0: at.z - half, z1: at.z + half };
}

/** The box in which a hit touches a body: its content box, and `reachDown` under it. Every move type uses it. */
export function hitBox(
  box: Box, hit: Pick<Hit, 'reachDown'>, at: Vec3, facing: Facing, scalePermille: number, ctx: StepContext,
): WorldBox {
  const down = hit.reachDown ?? 0;
  return placeBox({ ...box, y: box.y - down, h: box.h + down }, at, facing, scalePermille, ctx);
}

export function overlap(a: WorldBox, b: WorldBox): boolean {
  return a.x0 < b.x1 && b.x0 < a.x1 && a.y0 < b.y1 && b.y0 < a.y1 && a.z0 < b.z1 && b.z0 < a.z1;
}
