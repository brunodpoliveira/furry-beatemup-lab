// The look of each shot, and of each strike that has an effect at its box. Pure data by move id: no DOM and no Three.js.
// `view.ts` draws the shots, `effects.ts` draws the spark, the end of a shot and the strike, and `sound-cues.ts` has the sounds.
// PROPOSED: each look comes from the text of its move in `docs/styles/`. Bruno did not confirm them.

import type { Move } from '../../content/schema.ts';

/**
 * ball: a round flame. dart: a thin body with two sharp ends. bolt: a short, wide spark of light in a glow.
 * wave: a row of stones that comes up out of the floor.
 */
export type ShotShape = 'ball' | 'dart' | 'bolt' | 'wave';

export interface ShotLook {
  readonly shape: ShotShape;
  /** The color of the body. */
  readonly color: number;
  /** The color of the outline or the glow. It is lighter than the room for a dark body. */
  readonly edge: number;
  /** The length along the path and the height, in metres. */
  readonly length: number;
  readonly height: number;
  /** The color of the ring at the end of the shot. */
  readonly end: number;
  /** True: a spark shows at the place where the shot starts. */
  readonly spark: boolean;
}

/** The shot of each move with no row. It has the size that all shots had before the table. */
export const DEFAULT_SHOT: ShotLook = {
  shape: 'ball', color: 0xffc247, edge: 0xffc247, length: 0.32, height: 0.32, end: 0xff9a3c, spark: false,
};

/** One thin dart of shadow. */
const NIGHT_NEEDLE: ShotLook = { shape: 'dart', color: 0x120a22, edge: 0xcdbcff, length: 0.62, height: 0.075, end: 0x9d86e0, spark: true };
/** The same dart from the air. It is shorter, and its edge is colder. */
const FALLING_NEEDLE: ShotLook = { ...NIGHT_NEEDLE, edge: 0xb4d2ff, length: 0.5, height: 0.085, end: 0x86a6e0 };
/** A small bolt of light. */
const GLINT_BOLT: ShotLook = { shape: 'bolt', color: 0xf2ffff, edge: 0x35d6ff, length: 0.44, height: 0.17, end: 0x7fe6ff, spark: true };
/** One bolt to the floor. It is longer and thinner than the bolt from the ground. */
const SLANT_BOLT: ShotLook = { ...GLINT_BOLT, edge: 0x4dffb8, length: 0.56, height: 0.13, end: 0x8dffd2 };
/** A crack that runs along the floor, with stones over it. */
const CREEPING_FAULT: ShotLook = { shape: 'wave', color: 0x8d7f70, edge: 0x4a4038, length: 0.62, height: 0.42, end: 0xb8a58c, spark: true };

/** The looks by move id. */
export const SHOT_LOOKS: Readonly<Partial<Record<string, ShotLook>>> = {
  'night-needle-l': NIGHT_NEEDLE,
  'night-needle-m': NIGHT_NEEDLE,
  'night-needle-h': NIGHT_NEEDLE,
  'falling-needle-l': FALLING_NEEDLE,
  'falling-needle-m': FALLING_NEEDLE,
  'falling-needle-h': FALLING_NEEDLE,
  'glint-bolt-l': GLINT_BOLT,
  'glint-bolt-m': GLINT_BOLT,
  'glint-bolt-h': GLINT_BOLT,
  'slant-bolt-l': SLANT_BOLT,
  'slant-bolt-m': SLANT_BOLT,
  'slant-bolt-h': SLANT_BOLT,
  'creeping-fault-l': CREEPING_FAULT,
  'creeping-fault-m': CREEPING_FAULT,
  'creeping-fault-h': CREEPING_FAULT,
};

export const shotLook = (moveId: string): ShotLook => SHOT_LOOKS[moveId] ?? DEFAULT_SHOT;

/** The angle of the path over the floor in radians, for a shot that goes to the right. Below 0: down. The view mirrors it for the left. */
export function shotAngle({ projectile }: Pick<Move, 'projectile'>): number {
  return projectile ? Math.atan2(projectile.speedY ?? 0, projectile.speed) : 0;
}

/** A strike whose hit box is far from the body. The effect fills the box, so the player sees where it hits. */
export interface StrikeLook {
  /** column: light that stands on the floor of the box. */
  readonly shape: 'column';
  readonly color: number;
  readonly core: number;
}

const BEACON_PILLAR: StrikeLook = { shape: 'column', color: 0x35d6ff, core: 0xf2ffff };

/** The strikes with an effect at their box, by move id. */
export const STRIKE_LOOKS: Readonly<Partial<Record<string, StrikeLook>>> = {
  'beacon-pillar-l': BEACON_PILLAR,
  'beacon-pillar-m': BEACON_PILLAR,
  'beacon-pillar-h': BEACON_PILLAR,
};
