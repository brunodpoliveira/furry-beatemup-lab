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
  /** True: the bolt is a round spark that sinks, with small arcs round it and a short trail over it. Its start goes down. Default: a star. */
  readonly sinks?: true;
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
// Proposal, not confirmed by Bruno: the look of the drop.
/** The slow spark from the feet. Its round body is a little larger than its hit box. */
const VOLT_DROP: ShotLook = { ...GLINT_BOLT, sinks: true, tones: { light: 0x8ac8ff, strong: 0x3a4cff }, length: 0.42, height: 0.42 };
/** A crack that runs along the floor, with stones over it. */
const CREEPING_FAULT: ShotLook = { shape: 'wave', tones: { light: 0xdc9c68, strong: 0x7a3e3a }, length: 0.7, height: 0.49, spark: true };
/** A thick lump of slime. It is near to the size of its hit box, and its tones are those of the other slime effects. */
const CURD_SPIT: ShotLook = { shape: 'ball', tones: { light: 0xa8ff6a, strong: 0x1a9a4a }, length: 0.62, height: 0.46, spark: true };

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
  'volt-drop-l': VOLT_DROP,
  'volt-drop-m': VOLT_DROP,
  'volt-drop-h': VOLT_DROP,
  'creeping-fault-l': CREEPING_FAULT,
  'creeping-fault-m': CREEPING_FAULT,
  'creeping-fault-h': CREEPING_FAULT,
  'curd-spit-l': CURD_SPIT,
  'curd-spit-m': CURD_SPIT,
  'curd-spit-h': CURD_SPIT,
};

export function shotLook(moveId: string): ShotLook {
  const look = SHOT_LOOKS[moveId] ?? DEFAULT_SHOT;
  return CHURCH_MOVES.has(moveId) ? { ...look, tones: CHURCH_TONES } : look;
}

// Proposal, not confirmed by Bruno: the tones of each beam (rule L18 of the look study).
/**
 * ray: straight bands with teeth and a burst at the far end. wave: a low wall of water with crests. storm: six lines that whip.
 * breath: a cone that is wide at its far end. scan: one thin flat line between two hairlines. ring: an open ring round the attacker, behind
 * the bodies. howl: bows that grow as they go. blast: one giant flash of two barrels. none: the figure draws the beam, so only
 * dust shows behind it.
 */
export type BeamShape = 'ray' | 'wave' | 'storm' | 'breath' | 'scan' | 'ring' | 'howl' | 'blast' | 'none';

/** The look of a beam. `look/beam.ts` gives its flat shapes. */
export interface BeamLook {
  readonly shape: BeamShape;
  /** The tones of the bands, and of the burst at the start. The core is the lightest one. */
  readonly tones: Tones;
}

/** The beam of each move with no row. */
export const DEFAULT_BEAM: BeamLook = { shape: 'ray', tones: { light: 0xff8af0, strong: 0xc81aff } };

const NINE_TAIL_FLARE: BeamLook = { shape: 'ray', tones: { light: 0xffc21a, strong: 0xff3d1a } };
const LUMEN_LANCE: BeamLook = { shape: 'ray', tones: { light: 0x4ae3ff, strong: 0x1a7cff } };
/** The colors of a prism: the violet edge makes it a different beam from the lance of the same style. */
const PRISM_FLOOD: BeamLook = { shape: 'ray', tones: { light: 0x4ae3ff, strong: 0x1a4cff, rim: 0xb01aff } };
// The bodies of these two moves are the beam (`Figure.drawsBeam`). Their rows show only on a plain body.
const HIGH_TIDE: BeamLook = { shape: 'wave', tones: { light: 0xa8ff6a, strong: 0x1a9a4a } };
const SIX_LINE_SQUALL: BeamLook = { shape: 'storm', tones: { core: 0xe4b8ff, light: 0xd8a8ff, strong: 0x7a2ae0 } };
/** The ball of leaves and thorns. The type of its move is a beam, because it hits many times. */
const THORNBALL: BeamLook = { shape: 'none', tones: { core: 0xd8f08c, light: 0xc8e86a, strong: 0x35601f } };
/** A breath of ash and sparks: the core is hot, and the edge is dark. */
const CALDERA_VENT: BeamLook = { shape: 'breath', tones: { core: 0xffe8a0, light: 0xff8a2a, strong: 0x6a3a3a } };
/** The three beams of the sweep have one look, because they are one scan. */
const RASTER_SWEEP: BeamLook = { shape: 'scan', tones: { core: 0xb8fff0, light: 0x6affd8, strong: 0x0a8ac8 } };
/** The heat of the whole body. It is the only warm light of its style. */
const FLASHOVER_RING: BeamLook = { shape: 'ring', tones: { core: 0xfff2b0, light: 0xffe87a, strong: 0xff6a1a } };
/** A cold breath from an empty belly. */
const HOLLOW_BELLY_HOWL: BeamLook = { shape: 'howl', tones: { core: 0xc8e4ff, light: 0xb8d8ff, strong: 0x4a5ab8 } };

/** The fire of the two pistols: hot brass with a dark brass edge. It is one giant flash that stays. */
const FULL_BROADSIDE: BeamLook = { shape: 'blast', tones: { core: 0xfff2c8, light: 0xffc84a, strong: 0xc87820 } };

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
  'full-broadside': FULL_BROADSIDE,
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
  /** column: a pillar that stands on the floor of the box. */
  readonly shape: 'column';
  /** True: the pillar is slime with a round head. Default: light with ragged sides. */
  readonly goo?: true;
  readonly tones: Tones;
}

const BEACON_PILLAR: StrikeLook = { shape: 'column', tones: { light: 0x4ae3ff, strong: 0x1a7cff } };
/** The columns of slime that come up from near to far, one for each hit window. */
const FIVE_WELLS: StrikeLook = { shape: 'column', goo: true, tones: { core: 0xd0ffb0, light: 0xa8ff6a, strong: 0x1a9a4a } };

/** The strikes with an effect at their box, by move id. Each hit window has its own effect. */
export const STRIKE_LOOKS: Readonly<Partial<Record<string, StrikeLook>>> = {
  'beacon-pillar-l': BEACON_PILLAR,
  'beacon-pillar-m': BEACON_PILLAR,
  'beacon-pillar-h': BEACON_PILLAR,
  'five-wells': FIVE_WELLS,
};

// Proposal, not confirmed by Bruno: the devices of the two newest specials of the tech style.
/** The look of a device: a thing of light on the body that makes the effect of its move. It shows only while the move plays. */
export interface DeviceLook {
  /**
   * lamps: a ring of six small lamps at the height of the chest. It turns faster with each hit window, and it goes out at the last one.
   * shutters: two doors at the start place of the shot. They open for the shot and then go away.
   */
  readonly shape: 'lamps' | 'shutters';
  readonly tones: Tones;
}

const LAMP_RING: DeviceLook = { shape: 'lamps', tones: { light: 0x4ae3ff, strong: 0x1a7cff } };
const DROP_SHUTTERS: DeviceLook = { shape: 'shutters', tones: VOLT_DROP.tones };

/** The devices by move id. */
export const DEVICE_LOOKS: Readonly<Partial<Record<string, DeviceLook>>> = {
  'dynamo-crown-l': LAMP_RING,
  'dynamo-crown-m': LAMP_RING,
  'dynamo-crown-h': LAMP_RING,
  'volt-drop-l': DROP_SHUTTERS,
  'volt-drop-m': DROP_SHUTTERS,
  'volt-drop-h': DROP_SHUTTERS,
};

// Proposal, not confirmed by Bruno: the looks of the hypers below.
/** crash: rocks burst up round the body. shock: a row of stones comes up on each side, from near to far. */
export type CrashShape = 'crash' | 'shock';
/** A strike that breaks the floor. */
export interface CrashLook {
  /** The drawing of each hit window, in the order of the data. */
  readonly windows: readonly CrashShape[];
  readonly tones: Tones;
}
/** The strikes that break the floor, by move id. */
export const CRASH_LOOKS: Readonly<Partial<Record<string, CrashLook>>> = {
  'summit-collapse-2': { windows: ['crash', 'shock'], tones: { core: 0xffd29a, light: 0xffc07a, strong: 0x8a4428 } },
};

/** The look of a hold: it stays round the held target. */
export interface HoldLook {
  /** flock: small dark shapes that turn round the target. */
  readonly shape: 'flock';
  readonly tones: Tones;
}
/** The holds with an effect round the target, by move id. */
export const HOLD_LOOKS: Readonly<Partial<Record<string, HoldLook>>> = {
  'moonless-hour': { shape: 'flock', tones: { core: 0x8268d0, light: 0x6246b0, strong: 0x1c0f3e } },
};

// Proposal, not confirmed by Bruno: the flash of a shot with no object (`shot_fired`). The event gives the place, the length and the way.
/** The tones of the flash of each shot: a white core, a hot yellow and an orange edge. */
export const FLASH_TONES: Tones = { light: 0xffe04a, strong: 0xff7a1a };
/** The hit windows that two pistols fire together, by move id. Their flash has two tongues. Each other shot has one tongue. */
export const TWIN_SHOTS: Readonly<Partial<Record<string, readonly number[]>>> = {
  'both-barrels': [0],
  'rafter-shot': [0],
  'closing-time': [2],
  'powder-reel': [7],
};
export const isTwinShot = (moveId: string, window: number): boolean => TWIN_SHOTS[moveId]?.includes(window) === true;
/** The holds whose hits are shots at no distance. Each of these hits has a small flash at the target. */
export const HOLD_SHOTS: ReadonlySet<string> = new Set(['twirl-out', 'closed-hold', 'brass-hail']);
