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
/** One dart of the volley. Ten of them fly in one line, so each one is short. Its tones are those of the last light of the day. */
const OWL_LIGHT_VOLLEY: ShotLook = { ...NIGHT_NEEDLE, tones: { light: 0xe0a0ff, strong: 0x6a1ab0 }, length: 0.66, height: 0.13 };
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
  'owl-light-volley': OWL_LIGHT_VOLLEY,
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

// Proposal, not confirmed by Bruno: the tones of each beam (rule L18 of the look study).
/** The look of a beam. `look/beam.ts` gives its flat shapes. */
export interface BeamLook {
  /** The tones of the three bands, of the round start and of the burst at the far end. The core is the lightest one. */
  readonly tones: Tones;
}

/** The beam of each move with no row. */
export const DEFAULT_BEAM: BeamLook = { tones: { light: 0xff8af0, strong: 0xc81aff } };

const NINE_TAIL_FLARE: BeamLook = { tones: { light: 0xffc21a, strong: 0xff3d1a } };
const LUMEN_LANCE: BeamLook = { tones: { light: 0x4ae3ff, strong: 0x1a7cff } };
const PRISM_FLOOD: BeamLook = { tones: { light: 0x4ae3ff, strong: 0x1a4cff } };
// The bodies of these two moves are the beam (`Figure.drawsBeam`). Their rows show only on a plain body.
const HIGH_TIDE: BeamLook = { tones: { light: 0xa8ff6a, strong: 0x1a9a4a } };
const SIX_LINE_SQUALL: BeamLook = { tones: { light: 0xd8a8ff, strong: 0x7a2ae0 } };
/** The ball of leaves and thorns. The type of its move is a beam, because it hits many times. */
const THORNBALL: BeamLook = { tones: { light: 0xc8e86a, strong: 0x4a7a2a } };
/** A breath of ash and sparks: the core is hot, and the edge is dark. */
const CALDERA_VENT: BeamLook = { tones: { core: 0xffe8a0, light: 0xff8a2a, strong: 0x6a3a3a } };
/** The three beams of the sweep have one look, because they are one scan. */
const RASTER_SWEEP: BeamLook = { tones: { light: 0x6affd8, strong: 0x0a8ac8 } };
/** The heat of the whole body. It is the only warm light of its style. */
const FLASHOVER_RING: BeamLook = { tones: { light: 0xffe06a, strong: 0xff6a1a } };
/** A cold breath from an empty belly. */
const HOLLOW_BELLY_HOWL: BeamLook = { tones: { light: 0xb8d8ff, strong: 0x4a5ab8 } };

/** The looks by move id. A new beam hyper gets one row here. */
export const BEAM_LOOKS: Readonly<Partial<Record<string, BeamLook>>> = {
  'nine-tail-flare': NINE_TAIL_FLARE,
  'lumen-lance-l': LUMEN_LANCE,
  'lumen-lance-m': LUMEN_LANCE,
  'lumen-lance-h': LUMEN_LANCE,
  'prism-flood': PRISM_FLOOD,
  'high-tide': HIGH_TIDE,
  'six-line-squall': SIX_LINE_SQUALL,
  'thornball-tumble': THORNBALL,
  'caldera-vent': CALDERA_VENT,
  'raster-sweep': RASTER_SWEEP,
  'raster-sweep-2': RASTER_SWEEP,
  'raster-sweep-3': RASTER_SWEEP,
  'flashover-ring': FLASHOVER_RING,
  'hollow-belly-howl': HOLLOW_BELLY_HOWL,
};

export function beamLook(moveId: string): BeamLook {
  const look = BEAM_LOOKS[moveId] ?? DEFAULT_BEAM;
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
