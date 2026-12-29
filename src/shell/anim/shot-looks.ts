// The look of each shot, and of each strike that has an effect at its box. Pure data by move id: no DOM and no Three.js.
// `look/fx-shapes.ts` gives the flat shapes of a look, `view.ts` draws the shots, `effects.ts` draws the spark, the end of a shot
// and the strike, and `sound-cues.ts` has the sounds.
// PROPOSED: each look comes from the text of its move in `docs/styles/`. Bruno did not confirm them.

import type { Move } from '../../content/schema.ts';

/** The flat tones of one effect, from the core to the edge (rules L14 and W5 of the look study). */
export interface Tones {
  /** Default: white. */
  readonly core?: number;
  readonly light: number;
  readonly strong: number;
  /** One more band round the strong one. Default: none. */
  readonly rim?: number;
}

// Proposal, not confirmed by Bruno: the black fire of rule W5. A hero has a white core, and the church has a dark core with a hot edge.
export const CHURCH_TONES: Tones = { core: 0x1a0a2e, light: 0x7a1ad0, strong: 0xff5a1a, rim: 0xffe23a };
/**
 * The moves that show in the tones of the church, by move id: the spark of the hit, the shot, its start, its end and the light of a strike.
 * It is empty, because no fighter of the church is in the content now.
 */
export const CHURCH_MOVES: ReadonlySet<string> = new Set<string>();

/** The tones of an effect of a move: its own ones, or those of the church. */
export const tonesOf = (moveId: string | null | undefined, own: Tones): Tones => (moveId && CHURCH_MOVES.has(moveId) ? CHURCH_TONES : own);

/**
 * ball: a round flame with a tail. dart: a thin body with two sharp ends. bolt: a short, wide spark of light.
 * wave: a row of stones that comes up out of the floor.
 */
export type ShotShape = 'ball' | 'dart' | 'bolt' | 'wave';

export interface ShotLook {
  readonly shape: ShotShape;
  /** The tones of the shot, of its spark and of its end. */
  readonly tones: Tones;
  /** The length along the path and the height, in metres. */
  readonly length: number;
  readonly height: number;
  /** True: a spark shows at the place where the shot starts. */
  readonly spark: boolean;
}

/** The shot of each move with no row. */
export const DEFAULT_SHOT: ShotLook = {
  shape: 'ball', tones: { light: 0xffd21a, strong: 0xff5a1a }, length: 0.78, height: 0.46, spark: false,
};

/** One thin dart of shadow. */
const NIGHT_NEEDLE: ShotLook = { shape: 'dart', tones: { light: 0xc08aff, strong: 0x5a1ad0 }, length: 0.86, height: 0.15, spark: true };
/** The same dart from the air. It is shorter, and its tones are colder. */
const FALLING_NEEDLE: ShotLook = { ...NIGHT_NEEDLE, tones: { light: 0x8aa8ff, strong: 0x2a2ad0 }, length: 0.7, height: 0.16 };
/** A small bolt of light. */
const GLINT_BOLT: ShotLook = { shape: 'bolt', tones: { light: 0x4ae3ff, strong: 0x1a7cff }, length: 0.66, height: 0.36, spark: true };
/** One bolt to the floor. It is longer and thinner than the bolt from the ground. */
const SLANT_BOLT: ShotLook = { ...GLINT_BOLT, tones: { light: 0x6affb0, strong: 0x0aa88a }, length: 0.8, height: 0.28 };
/** A crack that runs along the floor, with stones over it. */
const CREEPING_FAULT: ShotLook = { shape: 'wave', tones: { light: 0xdc9c68, strong: 0x7a3e3a }, length: 0.7, height: 0.49, spark: true };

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

export function shotLook(moveId: string): ShotLook {
  const look = SHOT_LOOKS[moveId] ?? DEFAULT_SHOT;
  return CHURCH_MOVES.has(moveId) ? { ...look, tones: CHURCH_TONES } : look;
}

/** The angle of the path over the floor in radians, for a shot that goes to the right. Below 0: down. The view mirrors it for the left. */
export function shotAngle({ projectile }: Pick<Move, 'projectile'>): number {
  return projectile ? Math.atan2(projectile.speedY ?? 0, projectile.speed) : 0;
}

/** A strike whose hit box is far from the body. The effect fills the box, so the player sees where it hits. */
export interface StrikeLook {
  /** column: light that stands on the floor of the box. */
  readonly shape: 'column';
  readonly tones: Tones;
}

const BEACON_PILLAR: StrikeLook = { shape: 'column', tones: { light: 0x4ae3ff, strong: 0x1a7cff } };

/** The strikes with an effect at their box, by move id. */
export const STRIKE_LOOKS: Readonly<Partial<Record<string, StrikeLook>>> = {
  'beacon-pillar-l': BEACON_PILLAR,
  'beacon-pillar-m': BEACON_PILLAR,
  'beacon-pillar-h': BEACON_PILLAR,
};
