// Lead-only. The state, command and context types of the core (docs/CONTRACT.md).
// M2 contract, 2026-12-27: the training room (GDD draft 0.2).
// Units: lengths are integer tenths of a millimetre, speeds are tenths of a millimetre for each tick, times are ticks.

import type { BodyType, Button, ContentBundle, FighterDef, FighterMovement, Move, MoveGroup, Style } from '../../content/schema.ts';
import type { GameEvent } from './events.ts';

/** The core runs at a fixed 60 ticks for each second. One tick is one frame of frame data. */
export const TICK_HZ = 60;

/** The button of bit i in a button mask. The same order as BUTTONS in the content schema. */
export const BUTTON_ORDER: readonly Button[] = ['lp', 'mp', 'hp', 'lk', 'mk', 'hk', 'jump', 'guard', 'plane-back', 'plane-front'];
/** The six attack buttons, in the order of the chain series (GDD, section 7). */
export const ATTACK_BUTTONS: readonly Button[] = ['lp', 'lk', 'mp', 'mk', 'hp', 'hk'];

/** The index of the player and of the dummy in `state.fighters`. */
export const PLAYER = 0;
export const DUMMY = 1;

export interface RngState {
  s: number;
}

export interface GameConfig {
  readonly seed: number;
  /** Ids in fighters.json. Default: "fox" and "dummy". */
  readonly playerFighter?: string;
  readonly dummyFighter?: string;
  /** Default: "dummy". With "player", the dummy takes `input` commands. */
  readonly dummyControl?: FighterState['control'];
  /** The input mode of the player at the start. Default: "manual". The other fighter always starts with "manual". */
  readonly playerInputMode?: InputMode;
  /** The meter of the player at the start, in points (an integer). Default: 0. `createGame` keeps it from 0 to the full meter. */
  readonly playerMeter?: number;
}

export interface Vec3 {
  /** Along the stage. Right is positive. 0 is the left wall. */
  x: number;
  /** Height. 0 is the floor. */
  y: number;
  /** Depth of the belt. Toward the camera is positive. 0 is the back wall. */
  z: number;
}

export type Sign = -1 | 0 | 1;
export type Facing = -1 | 1;
/**
 * How the core reads the inputs of a fighter. `easy` adds the easy inputs, and each manual input still works.
 * Three rules of `src/core/easy.ts` read the mode: the chords, the wait of a chord button in a move, and the auto step.
 * `moveSelect` uses them. For a style with no easy table, the two modes are the same.
 */
export type InputMode = 'manual' | 'easy';

/** What a player holds at one moment. */
export interface InputState {
  /** -1 left, 1 right. */
  x: Sign;
  /** -1 away from the camera (stick up), 1 toward the camera (stick down). */
  z: Sign;
  /** Bit i is BUTTON_ORDER[i]. */
  buttons: number;
}

/**
 * One change of the held input. `fwd` is x relative to the facing at that tick: 1 forward, -1 back.
 * When the stick of that sample turns the fighter, `fwd` becomes 1.
 */
export interface InputSample extends InputState {
  tick: number;
  fwd: Sign;
  /** `stopTicks` of the fighter input at `tick`. */
  stopTicks: number;
}

/**
 * A new button press, kept for `rules.input.bufferTicks` ticks that are not stop ticks.
 * `used` is true after it started a move, a jump or a dash.
 */
export interface ButtonPress {
  button: Button;
  tick: number;
  used: boolean;
  /** `stopTicks` of the fighter input at `tick`. */
  stopTicks: number;
}

export interface FighterInput {
  held: InputState;
  /**
   * The stop ticks of this fighter since the start of the game. A stop tick is a tick in which the fighter is in a hit stop,
   * or the game is in a freeze. A stop tick does not use the life of an input (GDD, section 4).
   */
  stopTicks: number;
  /** The last `rules.input.historySize` changes. The newest is last. */
  history: InputSample[];
  presses: ButtonPress[];
}

/**
 * neutral: on the ground, free (it stands or walks). air: in a jump, free. guard: guard is held on the ground.
 * dash: a dash, or the run of a fighter with `movement.run`.
 * move: a move plays (`move` is set). launched: in the air after a hit, not free. thrown: a grab holds it.
 * plane: a plane change (`planeTo` is set). jumpstart: the startup of a jump, on the ground. crouch: the stick is at Down, free.
 * movement.ts sets these three. They are a proposal, not confirmed by Bruno.
 */
export type FighterStatus =
  | 'neutral' | 'dash' | 'backdash' | 'air' | 'guard' | 'move'
  | 'hitstun' | 'blockstun' | 'launched' | 'knockdown' | 'getup' | 'thrown'
  | 'plane' | 'jumpstart' | 'crouch';

export interface ActiveMove {
  moveId: string;
  /** The frame that plays on this tick. Frame 1 is the first tick of the move. */
  frame: number;
  /** The best result of this move until now. A cancel reads it. */
  result: 'whiff' | 'guard' | 'hit';
  /** Each hit window that connected, with its target, so one window hits one target one time. */
  hitLog: { hit: number; target: number }[];
  /** For a move that ends on landing: the frame of the landing, or 0 before it. */
  landedAtFrame: number;
  /** The hits that the armor of this move can still take. It starts at `armor.hits` of the move, or at 0 for a move with no armor. */
  armorLeft: number;
  /**
   * The buttons of the input that started this move. For a lent move and for an easy input, they are not the buttons in the data
   * of the move. A move with more buttons needs all of them. Empty for a part of a series: no input started it.
   */
  buttons: Button[];
  /**
   * The groups that could start on the tick when this move started. A move with more buttons replaces this one only into these
   * groups. A start from a free status opens each group. After a cancel, `normal` and `throw` are never open.
   * Empty for a part of a series: no move replaces it.
   */
  openGroups: MoveGroup[];
}

/** The timed buff that a fighter has now. Its effects are in the data of the move that gave it (`MoveSchema.buff`). */
export interface BuffState {
  /** The index in `content.moves` of the move that gave the buff. */
  move: number;
  /** Full ticks left after this one. The buff still works on the tick that has 0, and it ends on the tick after that. */
  ticksLeft: number;
  /** For a buff with `borrow`: the index in `content.styles` of the style that lends its moves (`StyleSchema.lends`). Else -1. */
  style: number;
}

/** The combo that a fighter takes now. */
export interface ComboState {
  hits: number;
  damage: number;
  /** The damage part of the next hit. */
  scalePermille: number;
  /** The fall speed part of the target, 1000 or more. */
  gravityPermille: number;
  lastHitTick: number;
  /** The shoves that the target took in this combo. No rule counts them yet. */
  shoves: number;
}

export interface FighterState {
  /** The index in `state.fighters`. */
  id: number;
  fighterId: string;
  styleId: string;
  bodyType: BodyType;
  control: 'player' | 'dummy';
  /** The command `set-input-mode` changes it. A reset of the room and a change of the fighter keep it. */
  inputMode: InputMode;
  pos: Vec3;
  vel: Vec3;
  /**
   * The slide of an attacker after armor took its strike, along the stage. It adds to `vel`, so the move keeps its own speed.
   * Friction stops it. 0: no slide.
   */
  recoilX: number;
  facing: Facing;
  grounded: boolean;
  status: FighterStatus;
  /**
   * Ticks in the status of now. A cancel keeps the status "move", so the count goes on.
   * For a move that started from a free status, it is equal to `move.frame` when `moveSelect` runs.
   */
  statusTicks: number;
  /**
   * The status before the status of now, and the `statusTicks` that it had at its end. Only the poses of the shell read the two:
   * no rule of the core does. `setStatus` writes them. It passes over a status that ended with 0 ticks: its time did not start.
   * At the start of a game and after a reset of the room: `neutral` and 0.
   */
  statusBefore: FighterStatus;
  ticksBefore: number;
  /** Ticks left of hitstun, blockstun, knockdown, getup, dash, backdash or thrown. A run has no time limit: 0. */
  ticksLeft: number;
  /** Ticks left of the hit stop. A fighter in hit stop does not move and its move frame does not advance. */
  hitStop: number;
  health: number;
  meter: number;
  /** The tick of the newest press that a `meter_short` event told about, or -1. */
  meterShortTick: number;
  /**
   * The mass points, from 0 to `mass.max` of the fighter. 0 for a fighter with no mass data. `src/core/mass.ts` gives the step from
   * them, so the state holds no step. Proposal, not confirmed by Bruno.
   */
  mass: number;
  move: ActiveMove | null;
  /**
   * 1: the move of now, or the first move before its cancels, started from a run.
   * In the status `jumpstart`, 1 means that the jump started from a run.
   */
  moveFromRun: 0 | 1;
  /** Above 0: the move waits for the hold of its grab (`grab.attackerWaits`). It plays on when this goes down to 0. */
  waitTicks: number;
  /**
   * The form that the fighter is in: the place in `forms` of its style, or -1. A fighter in a form is in the move that gave it.
   * The three form fields are a proposal, not confirmed by Bruno.
   */
  form: number;
  /** The ticks left of the form time. 0 with no form. */
  formTicks: number;
  /** Bit i is 1 when the flow of now used form i. A flow starts when a free fighter starts a move, and then no bit is 1. */
  formsUsed: number;
  /** Ticks left of the hang after an air hit: the fall uses `rules.hit.hang.gravityPermille`. 0: no hang. */
  hangTicks: number;
  /**
   * The rule that keeps the fighter beside the target of its follow jump (GDD, section 5). `startFollowJump` sets the three
   * values one time, and `endFollow` sets them to 0: no rule.
   * This one is the ticks until the fighter is `followJump.gapTmm` or less from its target. Then it takes `followSpeedX`.
   */
  followTicks: number;
  /** The x speed of the target at the start of the jump. */
  followSpeedX: number;
  /** The x where the fighter stops, because the target stops then: at a wall, or where it lands. */
  followStopX: number;
  /** The jumps in the air since the last time on the ground. `rules.movement.airJumps` is the limit. */
  airJumpsUsed: number;
  /** The dashes in the air since the last time on the ground. `movement.airDash.max` of the fighter is the limit. */
  airDashesUsed: number;
  /** Ticks left of the dash in the air: the fighter keeps its height, and its status is "air". 0: no dash. */
  airDashTicks: number;
  /** The timed buff, or null. A fighter has one buff at a time. */
  buff: BuffState | null;
  /** The ids of the normals that this ground chain or this jump used. */
  chainUsed: string[];
  /** A knockdown hit touched it in the air: it lies when it lands. */
  knockdownOnLanding: boolean;
  /** The up speed that the floor gives at the next landing, after a spike. 0: no bounce. */
  bounceSpeed: number;
  /** The fighter whose spike gave `bounceSpeed`, or -1. */
  bounceBy: number;
  /** The spikes that it took in the combo of now. Only the first one gives a bounce. */
  spikesTaken: number;
  /** The fighter that holds it in a grab, or -1. After a pin, it stays until the target gets up: the two bodies do not push. */
  heldBy: number;
  /** The index in `content.moves` of the move that holds it, or -1. */
  heldMove: number;
  /** The number of the plane to which a plane change or the slide of a shove moves the fighter, or -1. No rule sets it for a shove yet. */
  planeTo: number;
  /** Ticks left of the slide after a shove. 0: no slide. No rule sets it yet. */
  shoveTicks: number;
  combo: ComboState;
  input: FighterInput;
}

export interface ProjectileState {
  id: number;
  owner: number;
  moveId: string;
  pos: Vec3;
  facing: Facing;
  ticksLeft: number;
}

export interface BeamState {
  id: number;
  owner: number;
  moveId: string;
  ticksLeft: number;
  /** Ticks until the next hit. */
  nextHitIn: number;
}

export type DummyMode = 'stand' | 'jump' | 'guard-all' | 'guard-after-first';
/** The plane of the dummy: the name of its own plane, or `follow`: the plane of the player. Proposal, not confirmed by Bruno. */
export type DummyPlane = 'back' | 'middle' | 'front' | 'follow';
/**
 * When the dummy holds Down. stand: never. crouch: always. match: only while a low hit of an opponent can come.
 * It has no effect in the dummy mode "jump". Proposal, not confirmed by Bruno.
 */
export type DummyHeight = 'stand' | 'crouch' | 'match';
export type MeterMode = 'normal' | 'refill';
export type DummyPlace = 'center' | 'wall';

export interface TrainingState {
  dummyMode: DummyMode;
  dummyPlane: DummyPlane;
  dummyHeight: DummyHeight;
  /**
   * With the plane `follow`: the ticks in a row in which the player is on another plane than the dummy. At
   * `rules.training.followTicks`, the dummy starts a plane change, and the count goes to 0. With another plane setting: 0.
   */
  dummyPlaneTicks: number;
  meterMode: MeterMode;
  dummyPlace: DummyPlace;
  /** The tick when the last combo on the dummy ended, or -1. The dummy resets `rules.training.resetTicks` later. */
  comboEndedTick: number;
}

/** The whole state of one game. Integers, strings, booleans, arrays and plain objects only: the hash refuses floats. */
export interface GameState {
  version: 18;
  seed: number;
  tick: number;
  rng: RngState;
  /** [PLAYER, DUMMY]. */
  fighters: FighterState[];
  projectiles: ProjectileState[];
  beams: BeamState[];
  nextObjectId: number;
  /** Ticks left of the screen freeze of a hyper. Nothing moves. Inputs still count. */
  freeze: number;
  training: TrainingState;
}

export type Command =
  | { readonly kind: 'noop' }
  /** The held input of a fighter. Send it when it changes. */
  | { readonly kind: 'input'; readonly fighter: number; readonly x: Sign; readonly z: Sign; readonly buttons: number }
  /** Both fighters go to the start points, with full health. */
  | { readonly kind: 'training-reset'; readonly dummyPlace: DummyPlace }
  | { readonly kind: 'set-dummy-mode'; readonly mode: DummyMode }
  | { readonly kind: 'set-dummy-plane'; readonly plane: DummyPlane }
  | { readonly kind: 'set-dummy-height'; readonly height: DummyHeight }
  | { readonly kind: 'set-meter-mode'; readonly mode: MeterMode }
  /** The input mode of a fighter with the control "player". The core rejects it for a dummy: a dummy always has "manual". */
  | { readonly kind: 'set-input-mode'; readonly fighter: number; readonly mode: InputMode }
  /** The mass points of a fighter (an integer). The core keeps them from 0 to the maximum, and rejects a fighter with no mass data. */
  | { readonly kind: 'set-mass'; readonly fighter: number; readonly mass: number }
  /** The fighter in the place `fighter` (PLAYER or DUMMY) becomes this one of fighters.json, and the room starts again. */
  | { readonly kind: 'select-fighter'; readonly fighter: number; readonly fighterId: string };
export type CommandKind = Command['kind'];

export interface TimedCommand {
  readonly tick: number;
  readonly command: Command;
}

/** Data that `step` reads and never changes. Make it with `makeContext` (src/core/context.ts). */
export interface StepContext {
  readonly content: ContentBundle;
  readonly moveById: ReadonlyMap<string, Move>;
  readonly styleById: ReadonlyMap<string, Style>;
  readonly fighterById: ReadonlyMap<string, FighterDef>;
  /** `rules.movement` with the values that each fighter replaces. Read it with `movementOf` (src/core/context.ts). */
  readonly movementByFighter: ReadonlyMap<string, FighterMovement>;
  /** The moves of each style, in the order of the input priority: hyper, special, throw, command, normal (GDD, section 7). */
  readonly movesByStyle: ReadonlyMap<string, readonly Move[]>;
}

export interface StepResult {
  readonly state: GameState;
  readonly events: GameEvent[];
}
