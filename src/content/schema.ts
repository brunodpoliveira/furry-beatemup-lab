// Lead-only. The schema of content/*.json. One entry in CONTENT_FILES for each file.
// Units (docs/CONTRACT.md, section 6): lengths are integer tenths of a millimetre (Tmm), speeds are Tmm for each tick,
// times are ticks at 60 Hz, parts are permille.

import { z } from 'zod';

const int = z.number().int();
const pos = int.min(1);
const nat = int.min(0);
const permille = int.min(0).max(1000);
const id = z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, 'an id is kebab-case');

/** The buttons of the plane change. Proposal, not confirmed by Bruno: the names. */
export const PLANE_BUTTONS = ['plane-back', 'plane-front'] as const;
/** The index of a button is its bit in a button mask, so a new button comes last. */
export const BUTTONS = ['lp', 'mp', 'hp', 'lk', 'mk', 'hk', 'jump', 'guard', ...PLANE_BUTTONS] as const;
export const ButtonSchema = z.enum(BUTTONS);
export const BODY_TYPES = ['cub', 'normal', 'large'] as const;
/** The build of a body: two legs, four legs, a soft body with no limbs, or a core on tentacles. */
export const BODY_PLANS = ['biped', 'quad', 'slime', 'tentacle'] as const;
export const STRENGTHS = ['light', 'medium', 'heavy', 'special', 'hyper'] as const;
/** self: a move with no hit and no object. It acts only on its own fighter, with a self motion, a warp or a buff. */
export const MOVE_TYPES = ['strike', 'rush', 'projectile', 'beam', 'grab', 'self'] as const;
export const MOVE_GROUPS = ['normal', 'command', 'special', 'hyper', 'throw'] as const;
/**
 * Motions, read relative to the facing (GDD, section 7). "down" is the direction toward the camera.
 * none: the buttons only. forward: forward is held. qcf: down, down-forward, forward. qcb: down, down-back, back.
 * rise: forward, down, down-forward. qcf-qcf: qcf two times. charge: back held for `input.chargeTicks`, then forward.
 * full: one full turn of the stick through right, down, left and up. It starts at each of them and goes each way. It is the one
 * motion that does not read the facing.
 */
export const MOTIONS = ['none', 'forward', 'qcf', 'qcb', 'rise', 'qcf-qcf', 'charge', 'full'] as const;
/** chain: a normal of the same stance with a higher chainStep that this chain did not use. The others name a move group, or the jump. */
export const CANCEL_TARGETS = ['chain', 'command', 'special', 'hyper', 'jump'] as const;
export const CANCEL_CAUSES = ['hit', 'guard', 'whiff'] as const;
/** The kinds of a hyper. A kind is a word for the design and the displays: no core rule reads it. The content check compares it with the data. */
export const HYPER_KINDS = ['beam', 'beatdown', 'grab', 'martial'] as const;

// --- rules.json ------------------------------------------------------------------------------------------------

export const MovementSchema = z.strictObject({
  walkSpeedX: pos,
  /** The walk speed while guard is held, as a part of the walk speed. */
  lockWalkPermille: permille,
  dashTapTicks: pos,
  dashSpeed: pos,
  dashTicks: pos,
  backdashSpeed: pos,
  backdashTicks: pos,
  /** No hit touches the fighter for this number of ticks at the start of a back dash. */
  backdashSafeTicks: nat,
  /**
   * The ticks on the ground before a jump from the ground leaves it. 0: the fighter leaves the ground at once.
   * No rule reads it yet. Proposal, not confirmed by Bruno.
   */
  jumpStartTicks: nat.max(10),
  jumpSpeedY: pos,
  jumpSpeedX: nat,
  /** The jumps that a fighter has in the air, with the speeds of a normal jump. A landing gives them back. 0: no jump in the air. */
  airJumps: nat,
  /**
   * The jump cancel of a move that launched its target. The core sets its speed one time, at its start: after `ticks`
   * ticks, the fighter is `gapTmm` from the target along the stage and `belowTmm` under it. The stick does not steer it.
   * From the tick on which the fighter is `gapTmm` or less from the target along the stage, it has the x speed of the target.
   * It stops along the stage where the target stops: at a wall, or where the target lands (GDD, section 5).
   * `ticks` 0: this jump is off, and the cancel gives a normal jump.
   */
  followJump: z.strictObject({ ticks: nat, gapTmm: nat, belowTmm: int, minSpeedY: nat, maxSpeedY: nat, maxSpeedX: nat }),
  /** Subtracted from the y speed on each tick in the air. */
  gravity: pos,
  /** Subtracted from the size of the x speed on each tick on the ground, when no walk, dash or move sets the speed. */
  friction: pos,
});

export const RulesSchema = z.strictObject({
  /** The fixed tick rate. The core constant TICK_HZ must have the same value. */
  tickHz: z.literal(60),
  room: z.strictObject({ lengthTmm: pos, depthTmm: pos }),
  /**
   * The three planes: the fixed depths of the stage. `src/core/planes.ts` reads `zTmm`. The plane change
   * (`src/core/movement.ts`) reads `change`, and the start places of the fighters read `startPlane`. No rule reads the two bands yet.
   * Proposal, not confirmed by Bruno: each value.
   */
  planes: z.strictObject({
    /** The z of the planes 0 (back), 1 (middle) and 2 (front). They rise, with two equal gaps. */
    zTmm: z.tuple([nat, nat, nat]),
    /** The plane on which each fighter starts. */
    startPlane: z.union([z.literal(0), z.literal(1), z.literal(2)]),
    /** The half width in z of a body. The body type and the scale do not change it. */
    bodyBandTmm: pos,
    /** The half width in z of a hit that reaches only its own plane. */
    hitBandTmm: pos,
    /** The ticks of the three parts of a plane change. */
    change: z.strictObject({ startupTicks: pos, travelTicks: pos, recoveryTicks: pos }),
  }),
  /** The movement of every fighter. A fighter can replace some of the values (`FighterMovementSchema`). */
  movement: MovementSchema,
  input: z.strictObject({
    /** A button press stays valid for this number of ticks. */
    bufferTicks: pos,
    /** The most ticks between two steps of a motion. */
    motionStepTicks: pos,
    /** The most ticks between the last step of a motion and the button. */
    motionButtonTicks: pos,
    chargeTicks: pos,
    /** The most ticks from one main direction of the motion `full` to the next one. PROPOSED: 12. */
    circleStepTicks: pos,
    /** The number of input changes that a fighter keeps. */
    historySize: pos,
    /**
     * The other buttons of a move with two or more buttons can come this number of ticks after the first one.
     * Then the move replaces the normal, the command move or the special of the first button. 0: all the buttons must come on the same tick.
     */
    multiPressTicks: nat,
  }),
  /**
   * The chords of the easy input (docs/styles/EASY.md): two attack buttons together. Each chord has the name of its map in
   * `StyleSchema.easy`. No core rule reads `special2` yet. Bruno chose MP with MK for it. PROPOSED: the names and the other buttons.
   */
  easy: z.strictObject({
    special: z.tuple([ButtonSchema, ButtonSchema]),
    special2: z.tuple([ButtonSchema, ButtonSchema]),
    hyper: z.tuple([ButtonSchema, ButtonSchema]),
  }),
  hit: z.strictObject({
    /** Ticks that the attacker and the target freeze, by the strength of the move. */
    hitStop: z.strictObject({ light: nat, medium: nat, heavy: nat, special: nat, hyper: nat }),
    knockdownTicks: pos,
    getupTicks: pos,
    /** The first hit of a combo with less than 100% damage. */
    scaleFromHit: pos,
    scaleStepPermille: permille,
    scaleMinPermille: permille,
    /**
     * The least damage scale of a hit of a hyper. All hits of one hyper use the scale of the combo at its first hit, and they do
     * not lower it. PROPOSED: 500.
     */
    hyperScaleMinPermille: int.min(1).max(1000),
    /** Added to the fall speed of a target in the air, for each hit that it takes there. */
    gravityStepPermille: permille,
    /** The part of the damage that a guarded special or hyper does. */
    chipPermille: permille,
    /** The part of the push that a guarded hit gives. */
    guardPushPermille: permille,
    /** The y speed of a target that takes a hit in the air from a hit with no launch. */
    airHitSpeedY: nat,
    /**
     * What a fighter in the air gets when its strike hits a target in the air with no guard. `speedY` replaces its y speed.
     * It takes the part `carryXPermille` of the new x speed of the target. For `ticks` ticks, the part `gravityPermille`
     * of the gravity pulls it. `ticks` 0: no hang, and the speeds stay.
     */
    hang: z.strictObject({ speedY: int, ticks: nat, gravityPermille: permille, carryXPermille: permille }),
    /**
     * The strengths of a hit that the armor of each body type takes. The target gets the damage and the hit stop, and it
     * goes on with what it does. The attacker gets the push. A guard and a grab do not read this. Empty: no armor.
     */
    armor: z.strictObject({ cub: z.array(z.enum(STRENGTHS)), normal: z.array(z.enum(STRENGTHS)), large: z.array(z.enum(STRENGTHS)) }),
  }),
  meter: z.strictObject({
    barPoints: pos,
    bars: pos,
    /** Points for the attacker for each hit, by the strength of the move. */
    gain: z.strictObject({ light: nat, medium: nat, heavy: nat, special: nat, hyper: nat }),
    guardGainPermille: permille,
  }),
  training: z.strictObject({
    /** Ticks after a combo ends before the dummy gets its health and its place again. */
    resetTicks: pos,
    /** The distance between the two start points, along the stage. */
    startGapTmm: pos,
    /** The distance from the wall to the dummy for the "wall" reset. */
    wallGapTmm: pos,
    /** Ticks on the ground between two jumps of the dummy in the "jump" mode. */
    dummyJumpGapTicks: pos,
    /**
     * For the dummy plane `follow`: the ticks in a row with the player on another plane before the dummy starts a plane change.
     * Proposal, not confirmed by Bruno.
     */
    followTicks: pos,
  }),
  /** The scale of the boxes for each body type. */
  bodyScalePermille: z.strictObject({ cub: pos, normal: pos, large: pos }),
  /**
   * minHeightTmm: the least height of a crouch box after the body scale, for a body that stands higher than that. Only the content
   * check reads it. `tools/planes-data.ts` writes it. Proposal, not confirmed by Bruno.
   */
  crouch: z.strictObject({ minHeightTmm: pos }),
});

// --- moves.json ------------------------------------------------------------------------------------------------

/**
 * How many planes a hit or a grab touches past its own plane. 0: its own plane only. 1: the next plane too. 2: each plane.
 * `reachHalf` (src/core/planes.ts) makes the z band from it. Proposal, not confirmed by Bruno.
 */
export const ReachSchema = z.union([z.literal(0), z.literal(1), z.literal(2)]);

/**
 * A box relative to a fighter. x: the near edge, measured from the fighter position toward its facing (negative is behind).
 * y: the bottom edge, measured from the feet. w and h: the size. reach: the planes that it touches.
 */
export const BoxSchema = z.strictObject({ x: int, y: int, w: pos, h: pos, reach: ReachSchema });

/**
 * What a hit asks of a guard. high: it passes over a low body. mid: each guard stops it. low: only the crouch guard stops it.
 * over: only the stand guard stops it. No rule of the core reads it yet. Proposal, not confirmed by Bruno.
 */
export const HIT_LEVELS = ['high', 'mid', 'low', 'over'] as const;

/** The way that the weapon of a shot points. forward and back are relative to the facing. Proposal, not confirmed by Bruno. */
export const SHOT_DIRECTIONS = ['forward', 'back', 'up', 'down'] as const;

/** Frames count from 1. Frame 1 is the first tick of the move. */
export const HitSchema = z.strictObject({
  fromFrame: pos,
  toFrame: pos,
  box: BoxSchema,
  /** `tools/planes-data.ts` writes it by one rule. A designer can set another value by hand. */
  level: z.enum(HIT_LEVELS),
  /** The hit also goes this far down under its box, so it touches a body that is lower than the box. Default: 0. */
  reachDown: nat.optional(),
  damage: nat,
  hitStun: nat,
  blockStun: nat,
  /** The x speed that the target gets, away from the attacker. Friction stops it. */
  push: nat,
  /** The speed that puts the target in the air, or null. vx is away from the attacker. */
  launch: z.strictObject({ vx: int, vy: pos }).nullable(),
  /** True: a target on the ground falls. A target in the air stays down when it lands. */
  knockdown: z.boolean(),
  /**
   * What the hit does to a target in the air, in place of the launch or the push. `vx` is away from the attacker.
   * `speedDown` sends the target to the floor. `bounceSpeed` is the up speed that the floor gives back. 0: no bounce.
   * A target on the ground takes a normal hit.
   */
  spike: z.strictObject({ vx: int, speedDown: pos, bounceSpeed: nat }).optional(),
  /** True: a hit with no guard starts the `grab` of the move on the target ("on hit, grab"). Only for a strike or a rush. */
  grabs: z.boolean().optional(),
  /**
   * The window is a shot with no object, and the weapon points this way. `moveTick` emits `shot_fired` with the box on `fromFrame`.
   * It changes no result. Only for a strike or a rush. Absent: no shot. Proposal, not confirmed by Bruno.
   */
  shot: z.enum(SHOT_DIRECTIONS).optional(),
});

/** Which targets a grab takes. */
export const GRAB_TARGETS = ['ground', 'air', 'both'] as const;

/**
 * A grab. A move of the type "grab" looks for its target on each active frame, until it connects, and it beats the guard. With more
 * than one active frame and a self motion, it runs to its target.
 * A strike or a rush starts its grab with a hit window that has `grabs`: the guard stops it, and it has no range of its own.
 * Hold tick 1 is the first tick after the grab connects. Hold tick `holdTicks` is the last one, and the end comes after it.
 */
export const GrabSchema = z.strictObject({
  /** The far edge of the grab box, measured to the position of the target. Only for the type "grab". */
  rangeTmm: pos.optional(),
  /** The planes that the grab touches. Default: 0. The grab of each hyper has 2, also a grab that a hit window starts. */
  reach: ReachSchema.optional(),
  /** The near edge of the grab box. Default: 0, the position of the attacker. */
  nearTmm: nat.optional(),
  /** The low edge of the grab box from the feet, and its size. The body box of the target must touch it. Default: any height. */
  height: z.strictObject({ y: int, h: pos }).optional(),
  /** Default: "ground". */
  targets: z.enum(GRAB_TARGETS).optional(),
  /** The damage when the grab connects. 0: the connection does not count as a hit of the combo. */
  damage: nat,
  /** Ticks that the target stays in the hold before the end. */
  holdTicks: nat,
  /**
   * True: the move of the attacker stands still for the hold, and the attacker does not act. Its recovery comes after the hold.
   * Then the recovery of a miss does not need the time of the hold. A hit on the attacker breaks this hold.
   * False: the move plays on, and the hold does not need it.
   */
  attackerWaits: z.boolean().optional(),
  /** The target gets to the hold point in this number of ticks. Then it stays there. x is toward the facing, y is from the feet. */
  pull: z.strictObject({ ticks: pos, x: int, y: nat }).optional(),
  /** Hits during the hold: the first one on hold tick `firstTick`, then one every `gapTicks`. Each one does `damage`. */
  holdHits: z.strictObject({ count: pos, firstTick: pos, gapTicks: pos, damage: nat }).optional(),
  /** True: the target has no body box in the hold, and the shell does not show it. */
  hide: z.boolean().optional(),
  /**
   * The mass points that the attacker gets when the hold comes to its end. A hold that breaks gives none.
   * Proposal, not confirmed by Bruno.
   */
  feed: pos.optional(),
  // The end of the hold. A grab has exactly one of these four.
  /** The target flies. vx is toward the facing of the attacker. */
  throw: z.strictObject({ vx: int, vy: pos }).optional(),
  /** The target goes down to the floor, and the floor sends it up. It counts as the one bounce of the combo. */
  slam: z.strictObject({ vx: int, speedDown: pos, bounceSpeed: pos }).optional(),
  /** The target is free at the hold point after this hit stun. Over the floor, it falls with no stun. */
  release: z.strictObject({ stunTicks: nat }).optional(),
  /** The target lies on the floor at the place of the attacker. */
  pin: z.strictObject({}).optional(),
});

export const CancelSchema = z.strictObject({
  into: z.enum(CANCEL_TARGETS),
  on: z.array(z.enum(CANCEL_CAUSES)).min(1),
  fromFrame: pos,
  toFrame: pos,
});

/**
 * The flight of a buff. While the buff runs, its fighter does not fall, and the stick moves it in the air: left and right at
 * `speedX`, up and down at `speedY`. `maxYTmm` is the highest place of the feet. In a move, only the self motion of the move
 * moves it. A hit that interrupts, a grab, the floor and a new press of the jump button end the buff before its time.
 */
export const FlightSchema = z.strictObject({ speedX: pos, speedY: pos, maxYTmm: pos });

/**
 * The borrow of a buff. The buff stores the style of the target of its move. While it runs, the input of each move with borrow
 * data starts a lent move of that style in place of its own move. `slot` is the place of the lent move in `lends` of the style.
 * The buff does not start when the style lends nothing.
 */
export const BorrowSchema = z.strictObject({ slot: z.union([z.literal(0), z.literal(1), z.literal(2)]) });

/** What starts a buff. active: the first active frame. hit: the first hit of the move with no guard. hold: the start of its hold. */
export const BUFF_STARTS = ['active', 'hit', 'hold'] as const;

/**
 * A timed buff for the fighter of the move. It works for `ticks` ticks after the tick that starts it. A hit stop and a freeze do
 * not count. A fighter has one buff at a time, and a new one takes the place of the old one.
 */
export const BuffSchema = z.strictObject({
  on: z.enum(BUFF_STARTS),
  ticks: pos,
  /** The part of the damage that each hit of the fighter does, before the damage scale of the combo. Default: 1000. */
  damagePermille: pos.optional(),
  /** The part of the speed of the walk, the dash, the run and the back dash. Default: 1000. */
  speedPermille: pos.optional(),
  flight: FlightSchema.optional(),
  borrow: BorrowSchema.optional(),
});

/**
 * What a move needs of the mass of its fighter. The content check wants one of the two values. `src/core/moves.ts` reads them.
 * Proposal, not confirmed by Bruno.
 */
export const MoveMassSchema = z.strictObject({
  /** The move starts only at this step or above. Steps count from 1. */
  minStep: pos.optional(),
  /** The points that the start of the move takes. With fewer points, the move does not start. */
  cost: pos.optional(),
});

/** The most forms of a style: `formsUsed` of the core state has one bit for each of them. */
export const MAX_FORMS = 8;

/**
 * What a move has to do with the forms of its style (`StyleSchema.forms`). The content check wants `needs` or `gives`.
 * `src/core/moves.ts` reads it. Proposal, not confirmed by Bruno.
 */
export const MoveFormSchema = z.strictObject({
  /** The move starts only while its fighter is in this form. No free fighter and no cancel rule starts it. */
  needs: id.optional(),
  /** The move puts its fighter in this form on `fromFrame`, a recovery frame. */
  gives: id.optional(),
  /** With `gives`, and only with it: the form frame. */
  fromFrame: pos.optional(),
});

export const MoveSchema = z.strictObject({
  id,
  /** An original name. Shell text. */
  name: z.string().min(1),
  type: z.enum(MOVE_TYPES),
  group: z.enum(MOVE_GROUPS),
  /** The kind of a hyper, for the move list, the bots and the build mode. Only for the group "hyper", and not for a part. */
  hyperKind: z.enum(HYPER_KINDS).optional(),
  /** The class for hit stop and meter gain. */
  strength: z.enum(STRENGTHS),
  stance: z.enum(['ground', 'air']),
  /**
   * "run": the move starts only from a run of the fighter (`movement.run`). It wins over a normal and a command normal.
   * "link": the move is a part of a series. Only the `link` of another move starts it. No input and no cancel does.
   */
  onlyFrom: z.enum(['run', 'link']).optional(),
  /**
   * The next part of a series. It starts when this move ends by itself: at the end of its recovery or of its landing recovery.
   * `on`: only after these results of this move. Default: each result. The part starts only when its stance fits the fighter.
   */
  link: z.strictObject({ to: id, on: z.array(z.enum(CANCEL_CAUSES)).min(1).optional() }).optional(),
  /** All the buttons must be pressed after the motion, inside `rules.input.multiPressTicks`. */
  input: z.strictObject({ motion: z.enum(MOTIONS), buttons: z.array(ButtonSchema).min(1) }),
  /** The place in the chain series, from 1. Only for the group "normal". */
  chainStep: pos.nullable(),
  startup: nat,
  active: pos,
  recovery: nat,
  /** True: the recovery starts when the fighter lands (an air normal, a rising strike). `recovery` is then the landing recovery. */
  endsOnLanding: z.boolean(),
  /**
   * Only for the stance "air". The move also ends this number of ticks after its last active frame, when the fighter is still
   * in the air. The fighter is then free there. A landing before that ends the move as `endsOnLanding` does, with `recovery`.
   * Absent: the move ends at the landing only.
   */
  airRecovery: nat.optional(),
  /** The screen freeze before the first frame. Only a hyper has one. */
  freezeTicks: nat,
  /** The points of a hyper. `HYPER_COSTS` in check.ts has the costs, each with its freeze. */
  meterCost: nat,
  /** The hit windows of a strike or a rush. Empty for the other types. */
  hits: z.array(HitSchema),
  /**
   * True: a guarded hit ends the active frames, and the recovery follows the hit stop. A hit with no guard on the same tick wins.
   * Only for a strike or a rush. A self motion in the recovery frames still plays.
   */
  endsOnGuard: z.boolean().optional(),
  /** The speed of the fighter during a frame range. vx is toward the facing. A vy above 0 on the ground starts a jump arc. */
  selfMotion: z.array(z.strictObject({ fromFrame: pos, toFrame: pos, vx: int, vy: int })),
  /**
   * On this frame, the fighter goes to a new place at once, and its speed is 0. x is toward the facing before the turn, and y is
   * up from its place. `turn`: the facing changes after the warp. The walls stop it. It looks for no target, and it gives no
   * safe frames (`safe` does that).
   */
  warp: z.strictObject({ frame: pos, x: int, y: nat, turn: z.boolean() }).optional(),
  /** Frame ranges with no hit on the fighter. strike: strikes, projectiles and beams miss. throw: grabs miss. all: both. */
  safe: z.array(z.strictObject({ fromFrame: pos, toFrame: pos, against: z.enum(['strike', 'throw', 'all']) })),
  /**
   * The armor of the move. In this frame range, a hit of a listed strength does its damage and does not interrupt, as with the
   * armor of a body type (`rules.hit.armor`). `hits` is the number of hits that it takes in one play of the move, and the next
   * one interrupts. The armor of the body type comes first, and its hits do not count here. A guard and a grab do not read this.
   * The content check refuses the strength "hyper": a hyper always interrupts.
   */
  armor: z.strictObject({ fromFrame: pos, toFrame: pos, hits: pos, strengths: z.array(z.enum(STRENGTHS)).min(1) }).optional(),
  /** The timed buff that the move gives to its own fighter. */
  buff: BuffSchema.optional(),
  /**
   * What each hit of the move with no guard takes, also a hit in its hold. `healPermille`: the attacker gets this part of the
   * damage as health, after the damage scale of the combo. `meter`: these points go from the target to the attacker.
   */
  drain: z.strictObject({ healPermille: pos.optional(), meter: pos.optional() }).optional(),
  /** The step and the points that the move needs. Each fighter with a style that lists the move has mass data. */
  mass: MoveMassSchema.optional(),
  /** Absent: the move gives no form and needs none. */
  form: MoveFormSchema.optional(),
  cancels: z.array(CancelSchema),
  /**
   * Type "projectile": one object leaves at the first active frame, or a volley from that frame on.
   * The hit data is in `hit`, with box relative to the object.
   */
  projectile: z.strictObject({
    offset: z.strictObject({ x: int, y: int }),
    speed: pos,
    /** The speed up on each tick. Below 0: down, and the floor ends the object. Default: 0. */
    speedY: int.optional(),
    lifeTicks: pos,
    /** The most objects of this move that one fighter has in the room. */
    max: pos,
    /**
     * The move fires `count` objects: one on its first active frame, then one each `gapTicks` frames. Default: one object.
     * An object does not leave while the fighter has `max` objects of this move in the room.
     */
    volley: z.strictObject({ count: pos, gapTicks: pos }).optional(),
    hit: HitSchema.omit({ fromFrame: true, toFrame: true, grabs: true, shot: true }),
  }).nullable(),
  /** Type "beam": the beam starts at the first active frame and lasts for the active frames. It hits every `hitEveryTicks`. */
  beam: z.strictObject({
    box: BoxSchema,
    hitEveryTicks: pos,
    hit: HitSchema.omit({ fromFrame: true, toFrame: true, box: true, grabs: true, shot: true }),
  }).nullable(),
  /** The type "grab" needs it. A strike or a rush can have it, for its hit windows with `grabs`. */
  grab: GrabSchema.nullable(),
});

// --- styles.json and fighters.json -----------------------------------------------------------------------------

/** The stick direction that goes with a chord. side: left or right, also with up or down. */
export const EASY_SLOTS = ['neutral', 'side', 'up', 'down'] as const;
/** The word in an `auto` list for the jump of a `jump` cancel. */
export const AUTO_JUMP = 'jump';

/** A map from a slot to a move id. A slot with no entry uses the entry of `neutral`. */
export const EasySlotsSchema = z.strictObject({ neutral: id, side: id, up: id, down: id }).partial();

/** The easy inputs of one stance. The content check has the rules between the values. */
export const EasyPartSchema = z.strictObject({
  special: EasySlotsSchema,
  /** The second map of specials, for the special families that have no slot in `special`. Absent: an empty map. */
  special2: EasySlotsSchema.optional(),
  hyper: EasySlotsSchema,
  /** The auto list: the moves that repeated presses give, in their order. The last entry can be `AUTO_JUMP`. */
  auto: z.array(id),
});

export const StyleSchema = z.strictObject({
  id,
  name: z.string().min(1),
  /** The moves of the style, as ids of moves.json. */
  moves: z.array(id),
  /** The light, the medium and the heavy record of the special that the style lends to a buff with `borrow`. Absent: it lends nothing. */
  lends: z.tuple([id, id, id]).optional(),
  /**
   * The forms: the named poses that a move can leave its fighter in for `ticks` ticks (GDD, section 7: "The forms"). The core state
   * holds the place in this list. Absent: the style has no form. Proposal, not confirmed by Bruno.
   */
  forms: z.array(z.strictObject({ id, name: z.string().min(1), ticks: pos })).max(MAX_FORMS).optional(),
  /** The table of the easy inputs (docs/styles/EASY.md). Absent: the style has no easy input. */
  easy: z.strictObject({ ground: EasyPartSchema, air: EasyPartSchema }).optional(),
});

/** The values of `rules.movement` that a fighter can replace. The others are the same for every fighter. */
export const FighterMovementSchema = MovementSchema.pick({
  walkSpeedX: true, lockWalkPermille: true,
  dashSpeed: true, dashTicks: true, backdashSpeed: true, backdashTicks: true, backdashSafeTicks: true,
  jumpSpeedY: true, jumpSpeedX: true,
}).extend({
  /**
   * A run in place of the dash. Two taps forward start it, and it goes on while forward is held. Its speed is `dashSpeed`.
   * `jumpSpeedX` is the x speed of a jump from the run.
   */
  run: z.strictObject({ jumpSpeedX: pos }),
  /**
   * A dash in the air. Two taps forward start it, or two taps back with guard held, as on the ground. For `ticks` ticks, the
   * fighter has this speed along the stage and does not fall. `max` is the number of these dashes for each time in the air.
   * Absent: no dash in the air.
   */
  airDash: z.strictObject({ speed: pos, backSpeed: pos, ticks: pos, max: pos }),
}).partial();

/**
 * The mass of a fighter: a number of points from 0 to `max` (GDD, section 7: "The mass"). The step of the fighter is the last one
 * whose `from` is not above its points. `src/core/mass.ts` reads it. Proposal, not confirmed by Bruno.
 */
export const FighterMassSchema = z.strictObject({
  /** The points at the start of a room. */
  start: nat,
  max: pos,
  steps: z.array(z.strictObject({
    /** The least points of the step. The first step has 0. */
    from: nat,
    /** The box scale of the step. It multiplies the scale of the body type. */
    scalePermille: pos,
    /** The part of the speed of the walk, the dash, the run and the back dash. */
    speedPermille: pos,
  })).min(1),
  /** The points that each knockdown takes. Absent: a knockdown takes nothing. */
  loss: z.strictObject({ knockdown: nat }).optional(),
});

export const FighterSchema = z.strictObject({
  id,
  name: z.string().min(1),
  species: id,
  bodyType: z.enum(BODY_TYPES),
  bodyPlan: z.enum(BODY_PLANS),
  styleId: id,
  health: pos,
  /** Boxes of the normal body. `rules.bodyScalePermille` scales them. The z band of each one is `rules.planes.bodyBandTmm` to each side. */
  boxes: z.strictObject({
    /** The body on the ground: a box with its centre on the fighter position. */
    stand: z.strictObject({ w: pos, h: pos }),
    /**
     * The low body on the ground (`isLow` in src/core/posture.ts).
     * `tools/planes-data.ts` writes it. Proposal, not confirmed by Bruno.
     */
    crouch: z.strictObject({ w: pos, h: pos }),
    air: z.strictObject({ w: pos, h: pos }),
    /** Keeps two fighters apart on the ground. */
    push: z.strictObject({ w: pos }),
  }),
  /** The core reads the result with `movementOf` (src/core/context.ts). */
  movement: FighterMovementSchema.optional(),
  /** Absent: the fighter has 0 points, the scale 1000 and the speed part 1000. */
  mass: FighterMassSchema.optional(),
});

export const CONTENT_FILES = {
  rules: RulesSchema,
  moves: z.array(MoveSchema),
  styles: z.array(StyleSchema),
  fighters: z.array(FighterSchema),
} as const;

export type ContentKind = keyof typeof CONTENT_FILES;
export type Button = (typeof BUTTONS)[number];
export type BodyType = (typeof BODY_TYPES)[number];
export type BodyPlan = (typeof BODY_PLANS)[number];
export type Strength = (typeof STRENGTHS)[number];
export type MoveType = (typeof MOVE_TYPES)[number];
export type MoveGroup = (typeof MOVE_GROUPS)[number];
export type Motion = (typeof MOTIONS)[number];
export type CancelTarget = (typeof CANCEL_TARGETS)[number];
export type CancelCause = (typeof CANCEL_CAUSES)[number];
export type Rules = z.infer<typeof RulesSchema>;
export type Movement = z.infer<typeof MovementSchema>;
/** The movement of one fighter: the shared values with its own ones on top. */
export type FighterMovement = Movement & Pick<z.infer<typeof FighterMovementSchema>, 'run' | 'airDash'>;
export type Box = z.infer<typeof BoxSchema>;
export type Hit = z.infer<typeof HitSchema>;
export type HitLevel = (typeof HIT_LEVELS)[number];
export type ShotDirection = (typeof SHOT_DIRECTIONS)[number];
export type Cancel = z.infer<typeof CancelSchema>;
export type Grab = z.infer<typeof GrabSchema>;
export type Flight = z.infer<typeof FlightSchema>;
export type Buff = z.infer<typeof BuffSchema>;
export type BuffStart = (typeof BUFF_STARTS)[number];
export type Move = z.infer<typeof MoveSchema>;
export type EasySlot = (typeof EASY_SLOTS)[number];
export type EasyPart = z.infer<typeof EasyPartSchema>;
export type Style = z.infer<typeof StyleSchema>;
export type FighterDef = z.infer<typeof FighterSchema>;
export type FighterMass = z.infer<typeof FighterMassSchema>;

export interface ContentBundle {
  rules: Rules;
  moves: Move[];
  styles: Style[];
  fighters: FighterDef[];
}
