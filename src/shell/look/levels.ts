// The sign of a low hit and of an overhead (the rules S24 to S28 of the planes design): which move has a mark, when and where.
// Proposal, not confirmed by Bruno: each rule and each number of this file.
// Pure. The mark is a picture of the state, as a beam is. `fx-shapes.ts` has its drawings, and `effects.ts` draws them.

import type { HitLevel, Move } from '../../content/schema.ts';
import { currentMove, hurtBox, type Facing, type FighterState, type GameState, type StepContext, type Vec3 } from '../../core/index.ts';

/** The two levels that beat one form of the guard. Only they have a sign. */
export type MarkLevel = Extract<HitLevel, 'low' | 'over'>;

/** The mark of a move from its data, or null for none. The content check refuses a move with the two levels together. */
export function markOf({ hits, projectile, beam }: Pick<Move, 'hits' | 'projectile' | 'beam'>): MarkLevel | null {
  const levels = [...hits, projectile?.hit, beam?.hit].map((hit) => hit?.level);
  return levels.includes('low') ? 'low' : levels.includes('over') ? 'over' : null;
}

/**
 * The places of the marks in core units. `ahead` is the way from the front side of the body to the middle of the low mark, so the body
 * does not cover it. `above` is the way from the top of the standing body to the middle of the overhead mark. On the ground, the ears of
 * a body of 1.7 m go 0.3 m over that top. In the air the body bends, so the mark is nearer.
 */
const PLACE = { ahead: 3200, above: { ground: 5600, air: 3400 } } as const;

export interface LevelMark {
  readonly fighter: number;
  readonly level: MarkLevel;
  readonly at: Vec3;
  readonly dir: Facing;
  /** The frames of the move before this one. The mark reads the frame and no clock, so a hit stop and a freeze hold it. */
  readonly age: number;
  /** The startup frames and the active frames of the move. */
  readonly life: number;
}

/** The top of the standing body, also for a body that is low or in the air. A pose in the air is higher than its body box. */
export function standTop(f: FighterState, ctx: StepContext): number {
  return hurtBox({ ...f, grounded: true, status: 'neutral' }, ctx).y1;
}

/** True: the move ended its active part with a landing (`hasLanded` of the core). Its recovery then starts before the last active frame. */
const landed = (f: FighterState, move: Move): boolean =>
  move.endsOnLanding && ((f.move?.landedAtFrame ?? 0) > 0 || (move.stance === 'air' && f.grounded));

/** The marks of now: one for each fighter that plays a startup frame or an active frame of a move with a mark. */
export function levelMarks(state: GameState, ctx: StepContext): readonly LevelMark[] {
  return state.fighters.flatMap((f) => {
    const move = currentMove(f, ctx);
    const level = move ? markOf(move) : null;
    if (!move || !f.move || !level) return [];
    const life = move.startup + move.active;
    // A part of a series has the frame 0 on the tick before its first frame.
    if (f.move.frame < 1 || f.move.frame > life || landed(f, move)) return [];
    const box = hurtBox(f, ctx);
    const at = level === 'low'
      ? { x: f.pos.x + f.facing * ((box.x1 - box.x0) / 2 + PLACE.ahead), y: 0, z: f.pos.z }
      : { x: f.pos.x, y: standTop(f, ctx) + PLACE.above[f.grounded ? 'ground' : 'air'], z: f.pos.z };
    return [{ fighter: f.id, level, at, dir: f.facing, age: f.move.frame - 1, life }];
  });
}
