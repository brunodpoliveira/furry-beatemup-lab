// The real-input driver of the training room (milestone M4) and the check of its scenario.
// It plays with fingers: for each tick it gives the keys that are down. The key layout of the shell makes the commands.
// It looks at the state of now for the distance, for the end of a move and for the end of a jump startup, as a player looks at the picture.
// It does not react inside a combo. It plays the rhythm that the frame data gives, as a player learns it.
// Two exceptions: after the double jump it looks at the height of the body to choose its normal. After a spike it waits in the
// bounce until the body comes down to the height of its hit.
// When the dummy takes inputs (`withOpponent`), the script gives them too: a hit or a shot that the player answers.
// In a fight of the cabinet, the training keys do nothing. There the player reads its meter, and it uses a hyper by its kind.

import type { Box, Button, FighterMass, Motion, Move } from '../content/schema.ts';
import {
  bodyScale, BUTTON_ORDER, createRng, DUMMY, isFree, massScale, massSpeed, movementOf, mulPermille, nextInt, planeOf, PLAYER,
  type Command, type DummyHeight, type DummyMode, type DummyPlane, type FighterState, type GameEvent, type GameState, type InputState, type MeterMode,
  type RngState, type Sign, type StepContext,
} from '../core/index.ts';
import { inputCommand, inputFromKeys, KEYMAP, type StickKey } from '../shell/input.ts';
import {
  cancelTicks, CHAIN, chainEnds, followTicks, freeStarts, fullForm, hypersThatFit, isFollow, linkSpecials, MAX_LATE_TICKS, seriesOf, shortForm,
  withoutParts,
  type FullForm, type ShortForm,
} from './combos.ts';
import type { Driver } from './driver.ts';
import { AIR_COMBO, checkHolds, need, reachesFromStart, type CannotDo } from './holds.ts';
import { grabRange, hitSpans, isInSpans, type ReachBody, type Span } from './reach.ts';
import {
  airShots, armoredMoves, borrowMoves, checkForms, checkHypers, coverShots, flightMoves, healingMoves, hitsForArmor, hyperHeads, lentMove, needsMiss, runsToGrab,
  warpsThrough,
} from './signature.ts';
import type { SimResult } from './sim.ts';
import { bothFree, checkTraining, contactOf, flowPlans, hasMassFor, isInFormFor, partsFor, planesBeside } from './training.ts';

/** Keeps the numbers of the driver apart from the numbers of the core, which starts from the same seed. */
const SEED_SALT = 0x4b45_0205;
/** The human limit: a key stays down, and a stick step lasts, this many ticks or more. */
export const MIN_HOLD_TICKS = 2;
/** A stick step of a motion with no combo lasts at most this many ticks. */
const MAX_STEP_TICKS = 4;
/** The longest wait for one thing. After it the script goes on, and the check reports the wait. */
const WAIT_CAP = 400;
/** No normal wait of the script is this long. */
const QUIET_CAP = 300;
/** No status except the free ones lasts this long. */
export const STATUS_CAP = 240;
/** The player stands this far inside the reach of a move. */
const REACH_MARGIN = 1500;
/** The farthest start of a projectile or a beam. */
const FAR_START = 14000;

type Range = readonly [min: number, max: number];

const TAP: Range = [2, 5];
/** A tap inside a combo. */
const QUICK_TAP: Range = [2, 3];
/** A button inside a combo comes this many ticks from the first tick that can take it. The input buffer holds an early one. */
const RHYTHM: Range = [-4, 1];
/** The same in the air combo, where the rules must give the player more time (GDD, section 7). */
export const AIR_RHYTHM: Range = [-4, 3];
/** The button of an air move with no combo comes this many ticks before the landing of the jump. */
const BEFORE_LANDING: Range = [14, 20];
/** The button of a full turn with no guard comes this many ticks after the push to Up, so it is in the startup of the jump. */
const TURN_LATE = 3;
/** A button that comes on its tick. The player waits for this one moment. */
const EXACT: Range = [0, 0];
/** The button after a bounce comes this many ticks after the player sees that the hit can reach the body. */
const BOUNCE_LATE: Range = [0, 2];
/** The body in the bounce must need this many ticks or more to fall through the box of the last hit. */
const BOUNCE_ROOM = BOUNCE_LATE[1] + 2;
/** The normals of the air combo before and after the double jump, and all its hits with the launcher, the spike and the hit in the bounce. */
const AIR_CHAIN = 4;
const AIR_CHAIN_AFTER = 2;
const AIR_COMBO_HITS = 1 + AIR_CHAIN + AIR_CHAIN_AFTER + 2;
/** The landing must come this many ticks after the first active frame of an air move, or later. */
const LANDING_ROOM = 2;
/** The ticks that the player and the opponent get before a planned exchange: the longest motion fits in them. */
const LEAD_TICKS = 30;
/** The hit of the opponent comes this many frames after the first armor frame of a move. */
const ARMOR_DEPTH = 4;
/** The distance between the player and a shot at the tick of a warp through it. The shot is in the safe frames before that tick. */
const SHOT_GAP = 3500;
/** The distance to the dummy for a dash in the air that goes into a normal. */
const AIR_DASH_START: Range = [14500, 16500];
/** The player starts this far outside the reach of a move that must miss. */
const MISS_MARGIN = 2000;
/** After this many moves in a row into the guard of the opponent, the player takes a grab for its hyper. */
const GUARDS_FOR_GRAB = 2;
/** The lowest height for a shot from a flight. */
const FLIGHT_SHOT_Y = 7000;

// --- the keys of the page ---------------------------------------------------------------------------------------

const DUMMY_MODE_KEYS: Readonly<Record<string, DummyMode>> = {
  Digit1: 'stand', Digit2: 'jump', Digit3: 'guard-all', Digit4: 'guard-after-first',
};

/**
 * The keys - and = change the mass of the player by this number of points. The core keeps the points from 0 to the maximum, and it
 * rejects the command for a fighter with no mass data.
 */
const MASS_KEYS: Readonly<Record<string, number>> = { Minus: -1, Equal: 1 };

/** The values of the two dummy settings that have one key each, in the order of the key. After the last one, the first one comes again. */
const DUMMY_PLANES: readonly DummyPlane[] = ['middle', 'front', 'back', 'follow'];
const DUMMY_HEIGHTS: readonly DummyHeight[] = ['stand', 'crouch', 'match'];

function nextOf<T>(list: readonly T[], now: T): T {
  return must(list[(list.indexOf(now) + 1) % list.length], 'the next value of a setting');
}

/** The command of a training key, or null for another key. The page and the driver both use it. `keys` are the keys that are down. */
export function trainingKeyCommand(code: string, keys: ReadonlySet<string>, state: GameState): Command | null {
  if (code === 'KeyR') return { kind: 'training-reset', dummyPlace: keys.has('ShiftLeft') ? 'wall' : 'center' };
  if (code === 'KeyM') return { kind: 'set-meter-mode', mode: state.training.meterMode === 'normal' ? 'refill' : 'normal' };
  if (code === 'Digit7') {
    const player = state.fighters[PLAYER];
    return player ? { kind: 'set-input-mode', fighter: PLAYER, mode: player.inputMode === 'easy' ? 'manual' : 'easy' } : null;
  }
  const points = MASS_KEYS[code];
  if (points !== undefined) {
    const player = state.fighters[PLAYER];
    return player ? { kind: 'set-mass', fighter: PLAYER, mass: player.mass + points } : null;
  }
  if (code === 'BracketLeft') return { kind: 'set-dummy-plane', plane: nextOf(DUMMY_PLANES, state.training.dummyPlane) };
  if (code === 'BracketRight') return { kind: 'set-dummy-height', height: nextOf(DUMMY_HEIGHTS, state.training.dummyHeight) };
  const mode = DUMMY_MODE_KEYS[code];
  return mode ? { kind: 'set-dummy-mode', mode } : null;
}

/** The keys that change a fighter to the next one of fighters.json, by the place of that fighter. */
export const FIGHTER_KEYS: Readonly<Record<string, number>> = { Digit5: PLAYER, Digit6: DUMMY };

/** The command of a fighter key, or null for another key. After the last fighter, the first one comes again. */
export function fighterKeyCommand(code: string, state: GameState, ctx: StepContext): Command | null {
  const fighter = FIGHTER_KEYS[code];
  if (fighter === undefined) return null;
  const ids = ctx.content.fighters.map((f) => f.id);
  const next = ids[(ids.indexOf(state.fighters[fighter]?.fighterId ?? '') + 1) % ids.length];
  return next === undefined ? null : { kind: 'select-fighter', fighter, fighterId: next };
}

/** What the fingers do on one tick. */
export interface KeyFrame {
  /** The codes of `KEYMAP` that are down. */
  readonly keys: ReadonlySet<string>;
  /** The training keys that go down on this tick. */
  readonly training: readonly string[];
  /** The held input of an opponent that takes inputs (`withOpponent`). Absent: its input does not change. */
  readonly opponent?: InputState;
}

/** Plays the training script. Call `next` one time for each tick, with the state before that tick. */
export interface KeyPlayer {
  next(state: GameState, ctx: StepContext): KeyFrame;
}

const NO_KEYS: ReadonlySet<string> = new Set();
const RELEASED: KeyFrame = { keys: NO_KEYS, training: [] };

function must<T>(value: T | undefined, what: string): T {
  if (value === undefined) throw new Error(`the key driver needs ${what}`);
  return value;
}

function keyFor(target: StickKey | Button): string {
  return must(Object.keys(KEYMAP).find((code) => KEYMAP[code] === target), `a key for ${target}`);
}

// --- the script -------------------------------------------------------------------------------------------------

/** One script step is one tick. The script sees the next state after each `yield`. */
type Script<T = void> = Generator<KeyFrame, T, void>;

interface MotionPlan {
  /** Stick directions relative to the facing: [forward, depth]. */
  readonly steps: readonly (readonly [Sign, Sign])[];
  /** Hold guard: the facing stays, and a double tap forward does not start a dash. */
  readonly lock?: boolean;
  /** The first step lasts for `input.chargeTicks` or more. */
  readonly charge?: boolean;
}

const QCF: MotionPlan['steps'] = [[0, 1], [1, 1], [1, 0]];
const MOTION_PLANS: Readonly<Record<Motion, MotionPlan>> = {
  none: { steps: [] },
  forward: { steps: [[1, 0]] },
  qcf: { steps: QCF },
  qcb: { steps: [[0, 1], [-1, 1], [-1, 0]], lock: true },
  // Two forward steps in 12 ticks start a dash. The special cancels it.
  rise: { steps: [[1, 0], [0, 1], [1, 1]] },
  'qcf-qcf': { steps: [...QCF, ...QCF], lock: true },
  charge: { steps: [[-1, 0], [1, 0]], lock: true, charge: true },
  // Fingers that roll over the four keys pass the diagonals.
  full: { steps: [[1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1], [0, -1]], lock: true },
};
/**
 * The full turn with no guard button, up to its last step. The step forward turns the fighter back to its target.
 * The last step is Up, from forward at once: a diagonal with Up would start the jump too soon.
 */
const FREE_TURN: MotionPlan['steps'] = [[-1, 0], [-1, 1], [0, 1], [1, 1], [1, 0]];

class TrainingFingers implements KeyPlayer {
  private readonly rng: RngState;
  private script: Script | null = null;
  private state!: GameState;
  private ctx!: StepContext;
  /** What the opponent holds on these ticks. On the other ticks it does what the mode of the dummy says. */
  private readonly opponentPlan = new Map<number, InputState>();
  /** True: the training keys work here. Null: the player did not try one yet. */
  private hasTraining: boolean | null = null;
  /** The hyper that the player saves its meter for in a fight. */
  private wanted: Move | null = null;
  /** The moves in a row that the opponent guarded, and the result of the move of the last tick. */
  private guards = 0;
  private lastResult: string | undefined;

  /** `combosFirst`: the script starts with the parts that show a combo, and the other parts follow. */
  constructor(seed: number, private readonly combosFirst = false) {
    this.rng = createRng((seed ^ SEED_SALT) >>> 0);
  }

  next(state: GameState, ctx: StepContext): KeyFrame {
    this.state = state;
    this.ctx = ctx;
    this.countGuards();
    this.script ??= this.run();
    const next = this.script.next();
    const frame = next.done ? RELEASED : next.value;
    return this.hasOpponent ? { ...frame, opponent: this.opponentPlan.get(state.tick) ?? this.dummyInput() } : frame;
  }

  /** True: the dummy takes inputs (`withOpponent`), so the script gives them. */
  private get hasOpponent(): boolean {
    return this.dummy.control === 'player';
  }

  /** The mode and the height of the dummy as inputs. The core plays them only for a dummy that takes no inputs. */
  private dummyInput(): InputState {
    const { dummyMode, dummyHeight } = this.state.training;
    const isLow = dummyHeight === 'crouch' || (dummyHeight === 'match' && this.lowHitCanCome());
    const jumps = dummyMode === 'jump' && this.dummy.status === 'neutral' && this.dummy.statusTicks >= this.ctx.content.rules.training.dummyJumpGapTicks;
    return { x: 0, z: isLow && dummyMode !== 'jump' ? 1 : 0, buttons: buttonMask(dummyMode === 'guard-all' ? ['guard'] : jumps ? ['jump'] : []) };
  }

  /** True: the player plays a move with a low hit, or an object of the player with a low hit is in the room. */
  private lowHitCanCome(): boolean {
    const objects = [...this.state.projectiles, ...this.state.beams].filter((o) => o.owner === PLAYER);
    return [this.player.move, ...objects].some((source) => {
      const m = source && this.ctx.moveById.get(source.moveId);
      return m ? [...m.hits, m.projectile?.hit, m.beam?.hit].some((h) => h?.level === 'low') : false;
    });
  }

  private *run(): Script {
    const each = withoutParts(this.styleMoves(this.player));
    const combos: (() => Script)[] = [
      ...this.groundComboParts(),
      ...this.when(() => partsFor(this.moves()).airCombo && this.normals('air').some(hasSpike), () => this.airComboPart()),
    ];
    const parts: (() => Script)[] = [
      ...each.map((m) => this.ifStarts(m, () => this.soloPart(m))),
      ...this.leftMoves().map((m) => this.ifStarts(m, () => this.leftPart(m))),
      ...this.when(() => partsFor(this.moves()).throw, () => this.guardThrowPart()),
      ...this.turnParts(),
      ...(this.combosFirst ? [] : combos),
      ...each.filter((m) => seriesOf(m, this.styleMoves(this.player)).some(needsGuard)).map((m) => this.ifStarts(m, () => this.guardedPart(m))),
      ...freeStarts(each).filter(needsMiss).map((m) => this.ifStarts(m, () => this.missPart(m))),
      ...hyperHeads(this.moves()).slice(0, 1).map((m) => this.ifStarts(m, () => this.meterShortPart(m))),
      ...this.signatureParts(),
      ...this.waitParts(),
    ];
    // The growth is always the last part, so it does not change the parts before it.
    const growth = this.when(() => this.closedMoves().length > 0 && this.meals().length > 0, () => this.growthPart());
    for (const part of [...(this.combosFirst ? this.shuffle(combos) : []), ...this.shuffle(parts), ...growth]) {
      yield* this.tapTraining('KeyR');
      yield* this.turnToDummy();
      yield* this.fightHyper();
      yield* part();
      yield* this.settle();
    }
  }

  // The mass can change after the start of the script. So each part looks at the mass again when its turn comes. With too little mass
  // for the part, nothing happens in it.

  /** A part that needs something of the moves: it is in the script when the test passes now, and it plays when the test passes then too. */
  private when(test: () => boolean, part: () => Script): (() => Script)[] {
    return test() ? [() => (test() ? part() : this.rest(0))] : [];
  }

  /** The part of one move, for the time when the player has the mass for it. */
  private ifStarts(m: Move, part: () => Script): () => Script {
    return () => (this.canStart(this.player, m) ? part() : this.rest(0));
  }

  /** A part with one of these moves. The player picks it when the turn of the part comes, from the moves that it has the mass for. */
  private withOne(list: readonly Move[], part: (m: Move) => Script): (() => Script)[] {
    return this.when(() => this.starting(list).length > 0, () => part(this.pick(this.starting(list))));
  }

  /** The moves of this list that the player has the mass for now. */
  private starting(list: readonly Move[]): Move[] {
    return list.filter((m) => this.canStart(this.player, m));
  }

  /** A part with a form of the combo. The player finds the form when the turn of the part comes. */
  private withForm<T>(find: () => T | null, part: (form: T) => Script): (() => Script)[] {
    const play = (): Script => {
      const form = find();
      return form ? part(form) : this.rest(0);
    };
    return find() ? [play] : [];
  }

  /** The moves that need more mass than the player has now, and that its mass data permits. */
  private closedMoves(): Move[] {
    return withoutParts(this.styleMoves(this.player)).filter((m) => !this.canStart(this.player, m) && this.pointsFor(m) !== undefined);
  }

  /** The grabs that give mass, that need no meter, and that the player can start now. */
  private meals(): Move[] {
    return this.moves().filter((m) => m.grab?.feed && m.meterCost === 0);
  }

  /** The least points of mass with which the player can start the move. */
  private pointsFor(m: Move): number | undefined {
    const mass = this.ctx.fighterById.get(this.player.fighterId)?.mass;
    return Array.from({ length: (mass?.max ?? 0) + 1 }, (_, points) => points).find((points) => hasMassFor(m, mass, points));
  }

  /**
   * The player eats until it can start the moves that were closed, and it plays each one. The moves that need the most mass come first,
   * so a move that costs mass does not close them again. The first meal is from the other side, so each move after it faces left.
   */
  private *growthPart(): Script {
    const closed = this.shuffle(this.closedMoves()).sort((a, b) => (this.pointsFor(b) ?? 0) - (this.pointsFor(a) ?? 0));
    const armored = this.hasOpponent ? armoredMoves(closed) : [];
    const shield = armored.length > 0 ? this.pick(armored) : null;
    yield* this.leftPart(this.pick(this.meals()));
    yield* this.settle();
    for (const m of closed) {
      yield* this.eatFor(m);
      if (!this.canStart(this.player, m) || !(yield* this.payFor(m))) continue;
      yield* this.approach(m);
      yield* this.settle();
      if (m !== shield) continue;
      yield* this.armorPart(m);
      yield* this.settle();
    }
  }

  /** Meals until the player has the mass for the move. An opponent can stop a meal, so the tries have a limit. */
  private *eatFor(m: Move): Script {
    for (let tries = 2 * (this.pointsFor(m) ?? 0); tries > 0 && !this.canStart(this.player, m); tries--) {
      yield* this.approach(this.pick(this.meals()));
      yield* this.settle();
    }
  }

  /** The parts for the things that make a style special (`signature.ts`). Each one is there when the data permits it. */
  private signatureParts(): (() => Script)[] {
    const moves = this.moves();
    const [armored, warps, heals] = [armoredMoves(moves), warpsThrough(moves), healingMoves(moves)];
    const [flights, shots, cover] = [flightMoves(moves), airShots(moves), coverShots(moves)];
    const borrows = borrowMoves(moves).filter((m) => lentMove(m, this.dummy.styleId, this.ctx));
    return [
      ...(this.hasOpponent ? this.withOne(armored, (m) => this.armorPart(m)) : []),
      ...(this.hasOpponent ? this.withOne(warps, (m) => this.warpPart(m)) : []),
      ...(this.hasOpponent ? this.withOne(heals, (m) => this.healPart(m)) : []),
      ...this.withOne(borrows, (m) => this.borrowPart(m)),
      ...this.when(() => [flights, shots].every((list) => this.starting(list).length > 0),
        () => this.flightPart(this.pick(this.starting(flights)), this.pick(this.starting(shots)))),
      ...this.when(() => [flights, cover].every((list) => this.starting(list).length > 0),
        () => this.coverPart(this.starting(flights), this.starting(cover))),
      ...(movementOf(this.player, this.ctx).airDash ? [() => this.airDashPart()] : []),
    ];
  }

  /** One move for each motion. The one for the quarter circle forward is a projectile. */
  private leftMoves(): Move[] {
    const moves = this.moves().filter((m) => m.input.motion !== 'none');
    return [...new Set(moves.map((m) => m.input.motion))].map((motion) => {
      const all = moves.filter((m) => m.input.motion === motion);
      // A move on its own fighter shows no hit. A grab of a target in the air is the last choice.
      const hits = all.filter((m) => m.type !== 'self');
      const same = hits.some((m) => !takesAirOnly(m)) ? hits.filter((m) => !takesAirOnly(m)) : hits.length > 0 ? hits : all;
      const projectiles = same.filter((m) => m.type === 'projectile');
      return this.pick(projectiles.length > 0 ? projectiles : same);
    });
  }

  /** One move on the standing dummy, from the start points. */
  private *soloPart(m: Move): Script {
    if (!(yield* this.payFor(m))) return;
    const far = runsToGrab(m) && !isFollow(m) ? this.runDistance(m) : 0;
    if (far === 0) {
      yield* this.approach(m);
      if (m.form?.gives !== undefined) yield* this.leaveForm();
      return;
    }
    // At a large step of the mass, this place is farther away than the start point.
    yield* this.goTo(far);
    // A short walk and the forward step of the motion are two taps, and two quick taps are a dash.
    yield* this.rest(movementOf(this.player, this.ctx).dashTapTicks);
    yield* this.solo(m);
  }

  /** The guard button ends a form at the plain end of its move. So the move ends there, and the check can measure its recovery. */
  private *leaveForm(): Script {
    yield* this.holdUntil(0, 0, () => isFree(this.player), ['guard']);
  }

  /** One part for each form that a free player gets into with one move. The player presses nothing in the form, so its time ends it. */
  private waitParts(): (() => Script)[] {
    const givers = this.moves().filter((m) => m.form?.gives !== undefined);
    return [...new Set(givers.map((m) => m.form?.gives))]
      .flatMap((form) => this.withOne(givers.filter((m) => m.form?.gives === form), (m) => this.waitPart(m)));
  }

  private *waitPart(m: Move): Script {
    if (yield* this.payFor(m)) yield* this.approach(m);
  }

  /** A distance to the dummy from which only the run of a grab reaches it, also after the steps of the motion. */
  private runDistance(m: Move): number {
    const near = grabRange(m, this.player, this.ctx) + this.longestWay(m);
    return this.int(near, Math.max(near, Math.min(this.farOf(m) - REACH_MARGIN, this.ctx.content.rules.training.startGapTmm)));
  }

  /** One move from a place that is too far away for its whole run, so it plays all its active frames. */
  private *missPart(m: Move): Script {
    if (!(yield* this.canTrain()) || !(yield* this.payFor(m))) return;
    yield* this.goTo(this.farOf(m) + this.longestWay(m) + MISS_MARGIN);
    yield* this.input(m);
  }

  /** The input of a hyper with an empty meter. The core tells it with `meter_short`, and the special of the first button plays. */
  private *meterShortPart(m: Move): Script {
    if (!(yield* this.canTrain())) return;
    yield* this.setMeter('normal');
    // The key M does not empty a full meter, and a reset does.
    yield* this.tapTraining('KeyR');
    yield* this.input(m);
  }

  // --- a fight ----------------------------------------------------------------------------------------------------

  /**
   * One hyper, when the meter has its cost. In the training room the meter is empty here, because the reset came one moment before.
   * So this is only for a room where the training keys do nothing. The player picks a hyper and saves its meter for it.
   * An opponent that guards again and again gets a grab, because no guard stops it.
   */
  private *fightHyper(): Script {
    const heads = hyperHeads(this.moves());
    const ready = heads.filter((m) => this.canPay(m));
    if (this.state.training.meterMode !== 'normal' || ready.length === 0) return;
    const grabs = ready.filter((m) => m.type === 'grab');
    // The mass of now can be too small for the hyper that the player wanted.
    if (this.wanted && !heads.includes(this.wanted)) this.wanted = null;
    this.wanted ??= this.pick(heads);
    const m = this.guards >= GUARDS_FOR_GRAB && grabs.length > 0 ? this.pick(grabs) : this.wanted;
    if (!this.canPay(m)) return;
    const { meter } = this.player;
    yield* this.useHyper(m);
    yield* this.settle();
    if (this.player.meter < meter) this.wanted = null;
  }

  /** One tap to the opponent when the fighter faces away. A reset of the training room does this, and in a fight a move can cross the opponent. */
  private *turnToDummy(): Script {
    const side = Math.sign(this.dummy.pos.x - this.player.pos.x) as Sign;
    if (side === 0 || side === this.player.facing) return;
    yield* this.hold(side, 0, [], MIN_HOLD_TICKS);
    yield* this.rest(movementOf(this.player, this.ctx).dashTapTicks);
  }

  /** A beatdown and a martial hyper end a chain that hit. A beam does that too, or it comes alone in its reach. A grab comes alone. */
  private *useHyper(m: Move): Script {
    const inChain = m.hyperKind === 'beatdown' || m.hyperKind === 'martial' || (m.hyperKind === 'beam' && this.int(0, 1) === 1);
    const own = seriesOf(m, this.allMoves());
    // A special that holds its target after a hit takes no cancel, so the hyper would come too late.
    const moves = this.allMoves().filter((x) => (x.group === 'hyper' ? own.includes(x) : !cutsItself(x)));
    const form = inChain ? shortForm(moves, this.ctx.content.rules, STATUS_CAP) : null;
    if (form) yield* this.shortHyperPart(form, true);
    else yield* this.approach(m);
  }

  /** Counts the moves in a row that the opponent guarded. A hit starts the count again. */
  private countGuards(): void {
    const result = this.player.move?.result;
    if (result !== this.lastResult && result === 'guard') this.guards += 1;
    if (result === 'hit') this.guards = 0;
    this.lastResult = result;
  }

  /** Goes to a place where the move reaches the dummy, and does it. */
  private *approach(m: Move): Script {
    if (m.onlyFrom === 'run') return yield* this.fromRun(m);
    if (isFollow(m)) return yield* this.fromForm(m);
    // The grab at range shows its range: the player does not walk.
    if (!reachesFromStart(m, this.ctx.content.rules.training.startGapTmm, massScale(this.player, this.ctx))) {
      const distance = this.startDistance(m);
      // In the cabinet no reset gives the room back. The player does not walk away when the move reaches from its place.
      yield* this.goTo(this.distance < distance && this.reachesFrom(m, this.distance) ? this.distance : distance);
    }
    yield* this.solo(m);
  }

  /** A follow move: the moves that give its form, then its button in the rhythm of the frame data. With no way into the form, nothing happens. */
  private *fromForm(m: Move): Script {
    const walksOf = (x: Move): number[] => [this.stepWay(x, MIN_HOLD_TICKS), this.stepWay(x, MAX_STEP_TICKS + QUICK_TAP[1])];
    const plans = flowPlans(m, this.allMoves(), this.state, this.ctx, walksOf);
    if (plans.length === 0) return;
    const { way, distances } = this.pick(plans);
    yield* this.goTo(this.pick(distances));
    let ready: number | undefined;
    for (const x of way) ready = (yield* this.input(x, ready)) + followTicks(x, this.ctx.content.rules);
    if (m.type !== 'grab') {
      yield* this.input(m, ready);
      return;
    }
    // A grab does not take a target in a stun. The player sees the end of the stun, and it does not press after the end of the form.
    yield* this.restUntil(ready ?? this.state.tick);
    const isOn = (): boolean => isInFormFor(this.player, m, this.ctx);
    for (let i = 0; i < WAIT_CAP && !isFree(this.dummy) && isOn(); i++) yield RELEASED;
    if (isOn()) yield* this.input(m, this.state.tick, EXACT);
  }

  /** Walks to this distance from the dummy. The walk back holds guard, so the fighter does not turn. */
  private *goTo(distance: number): Script {
    if (this.distance + this.walkSpeed >= distance) return yield* this.walkTo(distance);
    yield* this.holdUntil(-this.player.facing as Sign, 0, () => this.distance >= distance, ['guard']);
    yield* this.rest(this.int(3, 8));
  }

  /** Two taps forward, and forward stays down. The buttons come when the player sees that the move reaches the dummy. */
  private *fromRun(m: Move): Script {
    const forward = this.player.facing;
    const distance = this.startDistance(m);
    yield* this.hold(forward, 0, [], this.int(...QUICK_TAP));
    yield* this.rest(this.int(...QUICK_TAP));
    yield* this.holdUntil(forward, 0, () => Math.abs(this.dummy.pos.x - this.player.pos.x) <= distance);
    yield* this.press({ x: forward, z: 0 }, [], m.input.buttons, TAP);
  }

  /**
   * One move into the guard. A hit of "on hit, grab" cuts the active frames, because the hold starts.
   * The guard stops the grab, so the move plays all its frames, and the check measures them.
   * A move with `endsOnGuard` stops at the guard, and the check measures that stop. A grab hyper takes the dummy that guards.
   */
  private *guardedPart(m: Move): Script {
    if (!(yield* this.payFor(m))) return;
    yield* this.guardOn();
    yield* this.approach(m);
    yield* this.settle();
    yield* this.guardOff();
  }

  /** The dummy guards, and its height `match` stops each level. */
  private *guardOn(): Script {
    yield* this.tapTraining('Digit3');
    yield* this.setHeight('match');
  }

  private *guardOff(): Script {
    yield* this.tapTraining('Digit1');
    yield* this.setHeight('stand');
  }

  /** One move from the other side of the dummy, so the fighter faces left. */
  private *leftPart(m: Move): Script {
    if (!(yield* this.payFor(m))) return;
    const distance = this.startDistance(m);
    // The push boxes stop a walk through the dummy, so the player passes it on another plane.
    const { dashTapTicks } = movementOf(this.player, this.ctx);
    yield* this.changePlane(this.pick(planesBeside(this.dummy, this.ctx)));
    yield* this.holdUntil(1, 0, () => this.player.pos.x - this.dummy.pos.x >= distance);
    yield* this.changePlane(planeOf(this.dummy.pos.z, this.ctx));
    yield* this.hold(-1, 0, [], this.int(...QUICK_TAP));
    // The turn is a tap. The motion must not make a double tap with it.
    yield* this.rest(dashTapTicks + this.int(1, 4));
    yield* this.solo(m);
  }

  /** One of the grabs with a full turn, with no guard button. A style with no such grab has no part. */
  private turnParts(): (() => Script)[] {
    return this.withOne(this.moves().filter(isTurnGrab), (m) => this.freeTurnPart(m));
  }

  /** The turn ends at Up, so the startup of a jump starts. The button comes in it, and the grab takes the place of the jump. */
  private *freeTurnPart(m: Move): Script {
    if (!(yield* this.payFor(m))) return;
    yield* this.walkTo(this.startDistance(m));
    const forward = this.player.facing;
    for (const [x, z] of FREE_TURN) yield* this.hold((x * forward || 0) as Sign, z, [], this.int(...QUICK_TAP));
    yield* this.hold(0, -1, [], TURN_LATE);
    yield* this.hold(0, -1, m.input.buttons, this.int(...QUICK_TAP));
    yield* this.rest(1);
  }

  /** The throw beats the guard. */
  private *guardThrowPart(): Script {
    // The first grab, when it needs no meter and takes a target on the ground. If not, the throw of the two buttons.
    const grabs = this.moves().filter((x) => x.type === 'grab');
    const fits = (x: Move): boolean => x.meterCost === 0 && !takesAirOnly(x);
    const m = must(grabs.slice(0, 1).find(fits) ?? grabs.find((x) => x.group === 'throw' && fits(x)) ?? grabs.find(fits), 'a throw');
    yield* this.guardOn();
    yield* this.walkTo(this.startDistance(m));
    yield* this.solo(m);
    yield* this.settle();
    yield* this.guardOff();
  }

  /** The full ground combo when it fits under the cap of a status. If not, its two parts (`combos.ts`). */
  private groundComboParts(): (() => Script)[] {
    const { rules } = this.ctx.content;
    const full = (): FullForm | null => (partsFor(this.moves()).groundCombo ? fullForm(this.allMoves(), rules, STATUS_CAP) : null);
    const whole = this.withForm(full, (form) => this.groundComboPart(form));
    if (whole.length > 0) return whole;
    return [
      ...this.when(() => chainEnds(this.moves()).length > 0, () => this.longChainPart()),
      ...this.withForm(() => shortForm(this.allMoves(), rules, STATUS_CAP), (form) => this.shortHyperPart(form)),
    ];
  }

  /** Two quick normals, a heavy one, and a special that starts in its hit stun and that reaches after the push of the chain. */
  private *longChainPart(): Script {
    const early = this.pickInOrder(this.normals('ground').filter((m) => m.strength !== 'heavy'), CHAIN - 1);
    const start = contactOf(this.state, this.ctx).x + this.int(200, 700);
    const { friction } = movementOf(this.dummy, this.ctx);
    const slide = (m: Move): number => ((m.hits[0]?.push ?? 0) ** 2) / (2 * friction);
    const reaches = chainEnds(this.moves()).filter(({ normal, special }) => {
      const at = start + [...early, normal].reduce((sum, m) => sum + slide(m), 0);
      const spans = this.spansOf(special);
      return isInSpans(spans, at) && isInSpans(spans, at + REACH_MARGIN);
    });
    const { normal, special } = this.pick(reaches.length > 0 ? reaches : chainEnds(this.moves()));
    yield* this.setMeter('normal');
    yield* this.walkTo(start);
    yield* this.combo([...early, normal, special]);
  }

  /** The hyper after the longest chain that keeps the combo under the cap of a status. In a fight, it comes only after a hit of the chain. */
  private *shortHyperPart({ normals, special, hypers }: ShortForm, isFight = false): Script {
    const hyper = this.pick(hypers);
    const goesOn = (): boolean => !isFight || this.dummy.combo.hits > 0;
    yield* this.setMeter('refill');
    if (!this.canPay(hyper)) return;
    yield* this.walkTo(contactOf(this.state, this.ctx).x + this.int(200, 700));
    if (special?.input.motion === 'charge') {
      const ready = yield* this.chargedChain(normals, special);
      if (goesOn()) yield* this.input(hyper, ready);
    } else if (special) {
      const ready = yield* this.combo([...normals, special]);
      if (goesOn()) yield* this.input(hyper, ready);
    } else {
      const ready = yield* this.combo(normals.slice(0, -1));
      if (normals.length === 1 || goesOn()) yield* this.rollInto(must(normals.at(-1), 'a normal'), hyper, ready);
    }
  }

  /** The player holds back in the chain, so the charge is there when the chain ends. Returns the first tick that can cancel the special. */
  private *chargedChain(normals: readonly Move[], special: Move): Script<number> {
    const back = -this.player.facing as Sign;
    const links = normals.reduce((sum, m) => sum + this.ticksToCancel(m), 0);
    const charged = this.state.tick + this.ctx.content.rules.input.chargeTicks + MIN_HOLD_TICKS;
    yield* this.hold(back, 0, ['guard'], charged - links - this.state.tick + this.int(1, 3));
    let ready = this.state.tick;
    for (const m of normals) {
      const press = ready + this.int(-1, 0);
      while (this.state.tick < press) yield keysDown(back, 0, ['guard']);
      ready = Math.max(this.state.tick, ready) + this.ticksToCancel(m);
      yield* this.hold(back, 0, ['guard', ...m.input.buttons], this.int(...QUICK_TAP));
    }
    while (this.state.tick < Math.max(charged, ready - MIN_HOLD_TICKS)) yield keysDown(back, 0, ['guard']);
    yield* this.hold(this.player.facing, 0, [], MIN_HOLD_TICKS);
    const press = yield* this.press({ x: this.player.facing, z: 0 }, [], special.input.buttons, QUICK_TAP);
    return Math.max(press, ready) + this.ticksToCancel(special);
  }

  /** A normal with a cancel that comes too soon for the whole motion: the first direction is down before the press of the normal. */
  private *rollInto(m: Move, next: Move, ready: number): Script {
    const [first, ...others] = MOTION_PLANS[next.input.motion].steps.map(([forward, depth]) => ({ x: (forward * this.player.facing || 0) as Sign, z: depth }));
    if (!first) {
      yield* this.combo([m, next], ready);
      return;
    }
    yield* this.restUntil(ready - MIN_HOLD_TICKS);
    yield* this.hold(first.x, first.z, [], MIN_HOLD_TICKS);
    const cancel = Math.max(this.state.tick, ready) + this.ticksToCancel(m);
    yield* this.hold(first.x, first.z, m.input.buttons, MIN_HOLD_TICKS);
    const left = cancel - this.state.tick - others.length * MIN_HOLD_TICKS;
    for (const [i, s] of others.entries()) yield* this.hold(s.x, s.z, [], MIN_HOLD_TICKS + (i < left ? 1 : 0));
    yield* this.press(others.at(-1) ?? first, [], next.input.buttons, QUICK_TAP);
  }

  /** A chain of 3 or 4 normals, a special, then the first hyper that fits under the cap. `quickest` is a form that fits. */
  private *groundComboPart(quickest: FullForm): Script {
    const { rules } = this.ctx.content;
    const moves = this.allMoves();
    const normals = this.normals('ground');
    const early = normals.filter((m) => m.strength !== 'heavy');
    const special = this.pick(linkSpecials(moves));
    // The slow projectile needs the long hit stun of a heavy normal. The tail needs the short push of the others.
    const chain = special.type === 'projectile'
      ? [...this.pickInOrder(early, 2), this.pick(normals.filter((m) => m.strength === 'heavy'))]
      : this.pickInOrder(early, this.int(3, early.length));

    yield* this.setMeter('refill');
    yield* this.walkTo(contactOf(this.state, this.ctx).x + this.int(200, 700));
    const hypers = hypersThatFit([...chain, special], moves, rules, STATUS_CAP);
    const form = hypers.length > 0 ? { chain, special, hypers } : fullForm(moves, rules, STATUS_CAP, [special]) ?? quickest;
    const hyper = this.pick(form.hypers);
    yield* this.combo([...form.chain, form.special, ...(this.canPay(hyper) ? [hyper] : [])]);
  }

  /** The launcher, the follow jump, four air normals, the double jump, two air normals, the spike, then a ground normal in the bounce. */
  private *airComboPart(): Script {
    const launcher = must(this.moves().find((m) => m.stance === 'ground' && m.cancels.some((c) => c.into === 'jump')), 'a launcher');
    const jumpFrom = must(launcher.cancels.find((c) => c.into === 'jump'), 'a jump cancel').fromFrame;
    const air = this.normals('air').filter((m) => !hasSpike(m));
    const spike = this.pick(this.normals('air').filter(hasSpike));
    // The body comes down at the speed of the bounce. A low box gives too few ticks for a press that can come late.
    const { bounceSpeed = 0 } = spike.hits.find((h) => h.spike)?.spike ?? {};
    const givesTime = ({ hits: [h] }: Move): boolean => h !== undefined && this.topOf(h.box) >= BOUNCE_ROOM * bounceSpeed;
    const quick = this.normals('ground').filter((m) => m.strength !== 'heavy');
    const last = this.pick(quick.some(givesTime) ? quick.filter(givesTime) : quick);
    const others = [...quick].sort((a, b) => a.startup - b.startup);

    yield* this.walkTo(contactOf(this.state, this.ctx).x + this.int(500, 2000));
    const launch = yield* this.input(launcher, this.state.tick);
    // The player needs no stick for the follow jump.
    let ready = yield* this.comboJump(launch + jumpFrom + this.ctx.content.rules.hit.hitStop[launcher.strength], 0);
    ready = yield* this.combo(this.pickInOrder(air, AIR_CHAIN), ready, AIR_RHYTHM);
    // Some players hold forward in the double jump, and some do not.
    ready = yield* this.comboJump(ready, this.pick<Sign>([0, 1]));
    const after = this.pickInOrder(air, AIR_CHAIN_AFTER);
    const [next] = after;
    if (next && !this.meetsInAir(next, ready)) {
      // The player sees that its jump goes over the body, and takes a normal with a box that is low enough.
      const low = air.slice(0, -1).filter((m) => this.meetsInAir(m, ready));
      if (low.length > 0) after.splice(0, after.length, this.pick(low), must(air.at(-1), 'an air normal'));
    }
    yield* this.combo([...after, spike], ready, AIR_RHYTHM);
    yield* this.hitBounce(last, others);
  }

  /** True: an air normal that starts at `ready`, or as late as the rhythm permits, meets the height of the dummy in the air. */
  private meetsInAir(m: Move, ready: number): boolean {
    const box = must(m.hits[0], 'a hit of an air normal').box;
    const { air } = must(this.ctx.fighterById.get(this.dummy.fighterId), 'the data of the dummy').boxes;
    const scale = bodyScale(this.player, this.ctx);
    const airH = mulPermille(air.h, bodyScale(this.dummy, this.ctx));
    const heightIn = (f: FighterState, ticks: number, fall: number): number => f.pos.y + ticks * f.vel.y - (fall * ticks * ticks) / 2;
    const { gravity } = movementOf(this.player, this.ctx);
    const fall = mulPermille(movementOf(this.dummy, this.ctx).gravity, this.dummy.combo.gravityPermille);
    return [AIR_RHYTHM[1], 0].every((late) => {
      const ticks = ready + late + m.startup + 1 - this.state.tick;
      const low = heightIn(this.player, ticks, gravity) + mulPermille(box.y, scale);
      const body = heightIn(this.dummy, ticks, fall);
      return low < body + airH && low + mulPermille(box.h, scale) > body;
    });
  }

  /**
   * A ground normal on the body in the bounce: the player lands, and presses when the body comes down to the height of the hit.
   * A player that lands late sees that `wanted` is too slow, and takes one of the others: the slowest one that is in time.
   */
  private *hitBounce(wanted: Move, others: readonly Move[]): Script {
    const { gravity } = movementOf(this.dummy, this.ctx);
    /** The height of the body after `ticks` ticks. */
    const heightIn = (ticks: number): number => {
      const { pos, vel, combo } = this.dummy;
      const fall = mulPermille(gravity, combo.gravityPermille);
      return pos.y + ticks * vel.y - (fall * ticks * ticks) / 2;
    };
    const inReach = (m: Move): boolean => {
      const { pos, vel, bounceSpeed } = this.dummy;
      const { box } = must(m.hits[0], 'a hit for the bounce');
      return bounceSpeed === 0 && pos.y + (m.startup + 1) * vel.y < this.topOf(box);
    };
    const isNear = (m: Move): boolean => {
      const { box } = must(m.hits[0], 'a hit for the bounce');
      return this.distance + (m.startup + 1 + BOUNCE_LATE[1]) * Math.abs(this.dummy.vel.x) < mulPermille(box.x + box.w, bodyScale(this.player, this.ctx)) + this.bodyOf(this.dummy).halfW;
    };
    const inTime = (m: Move): boolean => heightIn(m.startup + 1 + BOUNCE_LATE[1]) > 0;
    const works = (m: Move): boolean => inTime(m) && isNear(m);
    const choice = (): Move => (works(wanted) ? wanted : others.findLast(works) ?? others.findLast(inTime) ?? others[0] ?? wanted);
    const landed = (): boolean => this.player.grounded && isFree(this.player);
    for (let i = 0; i < WAIT_CAP && !(landed() && inReach(choice())); i++) yield RELEASED;
    const { buttons } = choice().input;
    yield* this.rest(this.int(...BOUNCE_LATE));
    yield* this.tap(buttons, QUICK_TAP);
  }

  /** A jump cancel near the tick `ready`, the first one that can take it. Returns the first tick that can take a move after it. */
  private *comboJump(ready: number, forward: Sign): Script<number> {
    yield* this.restUntil(ready + this.int(...AIR_RHYTHM));
    const jump = Math.max(this.state.tick, ready);
    // The stick is still down on the tick that takes an early press.
    const ticks = jump - this.state.tick + this.int(...QUICK_TAP);
    yield* this.hold((forward * this.player.facing || 0) as Sign, 0, ['jump'], ticks);
    yield* this.rest(1);
    return jump + 1;
  }

  // --- the parts with an opponent and the other things that make a style special ----------------------------------

  /** The opponent hits the player inside the armor frames, before the player hits. Both reach each other. */
  private *armorPart(m: Move): Script {
    const { rules } = this.ctx.content;
    const hits = hitsForArmor(this.stylesMoves(this.dummy), m, rules.hit.armor[this.player.bodyType]);
    if (!m.armor || hits.length === 0) return;
    const blow = this.pick(hits);
    const box = must(blow.hits[0], 'a hit of the opponent').box;
    yield* this.setMeter('normal');
    yield* this.turnOpponent();
    // The push boxes of two wide bodies stop the walk before the player is well inside the reach of a short hit.
    const near = contactOf(this.state, this.ctx).x + 300;
    yield* this.walkTo(Math.max(near, Math.min(this.startDistance(m), this.edgeOf(box, this.dummy) - REACH_MARGIN)));
    const start = this.state.tick + LEAD_TICKS;
    this.opponentDoes(blow, start + m.armor.fromFrame - 1 + ARMOR_DEPTH - blow.startup);
    yield* this.input(m, start, EXACT);
  }

  /** The opponent fires, and the player goes through the shot with the safe frames of the warp. */
  private *warpPart(m: Move): Script {
    const shot = this.pick(this.stylesMoves(this.dummy).filter((x) => x.projectile && x.stance === 'ground' && x.meterCost === 0));
    if (!shot.projectile || !m.warp) return;
    yield* this.setMeter('normal');
    yield* this.rest(this.int(5, 20));
    const ways = this.wayOf(m.input.motion, this.player, MIN_HOLD_TICKS + 1) + this.wayOf(shot.input.motion, this.dummy, MAX_STEP_TICKS);
    const flight = Math.ceil((this.distance - ways - shot.projectile.offset.x - SHOT_GAP) / shot.projectile.speed);
    const fire = this.state.tick + LEAD_TICKS;
    this.opponentDoes(shot, fire);
    yield* this.input(m, fire + shot.startup + flight - m.warp.frame + 1, EXACT);
  }

  /** The opponent hits first, so the health of the player has room for the drain. */
  private *healPart(m: Move): Script {
    const blow = must(this.stylesMoves(this.dummy).find((x) => x.group === 'normal' && x.stance === 'ground' && x.input.motion === 'none'), 'a normal of the opponent');
    const box = must(blow.hits[0], 'a hit of the opponent').box;
    yield* this.setMeter('normal');
    yield* this.walkTo(Math.max(contactOf(this.state, this.ctx).x + 300, this.edgeOf(box, this.dummy) - REACH_MARGIN));
    this.opponentDoes(blow, this.state.tick + this.int(2, 8));
    yield* this.rest(LEAD_TICKS);
    yield* this.settle();
    yield* this.approach(m);
  }

  /** The hold that gives the borrow, then the input of a move with borrow data. It starts the move that the style of the dummy lends. */
  private *borrowPart(m: Move): Script {
    yield* this.setMeter('normal');
    yield* this.approach(m);
    yield* this.settle();
    const lent = must(lentMove(m, this.dummy.styleId, this.ctx), 'a lent move');
    yield* this.goTo(this.startDistance(lent));
    yield* this.input(m);
  }

  /** Up in the flight to a height from which the shot reaches the dummy, the shot, then down to the floor. */
  private *flightPart(lift: Move, shot: Move): Script {
    yield* this.setMeter('normal');
    yield* this.nearForFlight(lift, shot);
    yield* this.liftOff(lift);
    const reaches = (): boolean => this.player.pos.y >= FLIGHT_SHOT_Y && isInSpans(this.flightSpans(shot, this.player.pos.y), this.distance);
    yield* this.holdUntil(0, -1, () => reaches() || !this.player.buff);
    yield* this.shootInFlight(shot);
    yield* this.holdUntil(0, 1, () => this.player.grounded);
  }

  /** Up to the ceiling with the longest flight, then each of these shots one time, then down to the floor. */
  private *coverPart(lifts: readonly Move[], shots: readonly Move[]): Script {
    const time = (m: Move): number => m.buff?.ticks ?? 0;
    const lift = lifts.reduce((best, m) => (time(m) > time(best) ? m : best));
    yield* this.setMeter('normal');
    yield* this.nearForFlight(lift, this.pick(shots));
    yield* this.liftOff(lift);
    yield* this.holdUntil(0, -1, () => this.player.pos.y >= ceilingOf(lift) || !this.player.buff);
    for (const shot of this.shuffle(shots)) if (this.player.buff) yield* this.shootInFlight(shot);
    yield* this.holdUntil(0, 1, () => this.player.grounded);
  }

  /** A slow shot falls near the player. So the player walks to a place from which the shot reaches the dummy, when it is too far away. */
  private *nearForFlight(lift: Move, shot: Move): Script {
    const far = Math.max(...this.flightSpans(shot, ceilingOf(lift)).map((s) => s.far)) - REACH_MARGIN;
    if (this.distance <= far) return;
    yield* this.walkTo(far);
    // The walk and the forward step of the motion are two taps, and two quick taps are a dash.
    yield* this.rest(movementOf(this.player, this.ctx).dashTapTicks);
  }

  /** The distances at which a shot from a flight at this height reaches the standing dummy. */
  private flightSpans(shot: Move, y: number): Span[] {
    return this.spansOf(shot, { y, speedY: 0, flies: true });
  }

  /** The move that starts the flight, until the player is free in the air. */
  private *liftOff(lift: Move): Script {
    yield* this.input(lift);
    for (let i = 0; i < WAIT_CAP && !(this.player.buff && this.player.status === 'air'); i++) yield RELEASED;
  }

  /** One shot in the air, until the player is free again. */
  private *shootInFlight(shot: Move): Script {
    yield* this.input(shot);
    for (let i = 0; i < WAIT_CAP && this.player.status !== 'air' && !this.player.grounded; i++) yield RELEASED;
  }

  /** Two taps forward in the air, then an air normal before the dash ends. */
  private *airDashPart(): Script {
    const { airDash } = movementOf(this.player, this.ctx);
    const m = this.pick(this.normals('air').filter((x) => !hasSpike(x)));
    const forward = this.player.facing;
    yield* this.setMeter('normal');
    yield* this.walkTo(this.int(...AIR_DASH_START));
    yield* this.tap(['jump']);
    // The dash keeps the height of now. So it starts in the fall, when the hit box is not over the head of the dummy.
    const low = mulPermille(must(m.hits[0], 'a hit').box.y, bodyScale(this.player, this.ctx));
    const top = this.bodyOf(this.dummy).h - low - REACH_MARGIN;
    for (let i = 0; i < WAIT_CAP && !(this.player.vel.y < 0 && this.player.pos.y <= top); i++) yield RELEASED;
    yield* this.hold(forward, 0, [], this.int(...QUICK_TAP));
    yield* this.rest(this.int(...QUICK_TAP));
    yield* this.hold(forward, 0, [], this.int(MIN_HOLD_TICKS, Math.max(MIN_HOLD_TICKS, (airDash?.ticks ?? 0) >> 1)));
    yield* this.press({ x: forward, z: 0 }, [], m.input.buttons, QUICK_TAP);
  }

  /** One tap of the opponent to the player when it faces away. The player can be on its other side after a pass. */
  private *turnOpponent(): Script {
    const side = Math.sign(this.player.pos.x - this.dummy.pos.x) as Sign;
    if (side === 0 || side === this.dummy.facing) return;
    for (let t = 0; t < MIN_HOLD_TICKS; t++) this.opponentPlan.set(this.state.tick + t, { x: side, z: 0, buttons: 0 });
    yield* this.rest(MIN_HOLD_TICKS + 1);
  }

  /** The opponent does this move: its buttons go down at the tick `at`, and its motion comes before them. */
  private opponentDoes(m: Move, at: number): void {
    const { facing } = this.dummy;
    const steps = MOTION_PLANS[m.input.motion].steps.map(([forward, depth]) => ({ x: (forward * facing || 0) as Sign, z: depth }));
    const last = steps.at(-1) ?? { x: 0 as Sign, z: 0 as Sign };
    const from = at - steps.length * MAX_STEP_TICKS;
    steps.forEach((step, i) => {
      for (let t = 0; t < MAX_STEP_TICKS; t++) this.opponentPlan.set(from + i * MAX_STEP_TICKS + t, { ...step, buttons: 0 });
    });
    for (let t = 0; t < MAX_STEP_TICKS; t++) this.opponentPlan.set(at + t, { ...last, buttons: buttonMask(m.input.buttons) });
  }

  // --- the fingers ----------------------------------------------------------------------------------------------

  /** Walks toward the dummy to this distance, then stops. */
  private *walkTo(distance: number): Script {
    yield* this.holdUntil(this.player.facing, 0, () => Math.abs(this.dummy.pos.x - this.player.pos.x) <= distance);
    yield* this.rest(this.int(3, 8));
  }

  /** Goes to this plane with the plane keys: one tap for each plane on the way. The player waits for the end of each change. */
  private *changePlane(to: number): Script {
    const now = (): number => planeOf(this.player.pos.z, this.ctx);
    for (let i = 0; i < this.ctx.content.rules.planes.zTmm.length && now() !== to; i++) {
      yield* this.tap([to < now() ? 'plane-back' : 'plane-front']);
      for (let t = 0; t < WAIT_CAP && !isFree(this.player); t++) yield RELEASED;
    }
  }

  /** One move with no combo. An air move gets its jump first. */
  private *solo(m: Move): Script {
    if (takesAirOnly(m)) return yield* this.soloOnJump(m);
    if (m.stance === 'air') {
      // The press comes near the end of the jump, so a low move touches the dummy, and early enough for the active frames.
      const wait = this.int(this.airTicks - BEFORE_LANDING[1], this.latestInJump(m));
      yield* this.tap(['jump']);
      yield* this.untilAir();
      // The time counts from the tick on which the fighter left the ground.
      const press = this.state.tick - this.player.statusTicks + wait;
      if (m.input.motion !== 'none') {
        // The motion of a special comes before that tick, so its button is in time too.
        yield* this.input(m, press, EXACT);
        return;
      }
      yield* this.restUntil(press);
    }
    yield* this.input(m);
  }

  /** A grab that takes a target in the air only: the dummy jumps, and the player acts when it leaves the floor. */
  private *soloOnJump(m: Move): Script {
    yield* this.tapTraining('Digit2');
    // A room with no training keys has no dummy that jumps, so there the player does not wait.
    const waits = this.state.training.dummyMode === 'jump';
    const rises = (): boolean => !this.dummy.grounded && this.dummy.vel.y > 0 && this.dummy.statusTicks <= 2;
    for (let i = 0; waits && i < WAIT_CAP && !rises(); i++) yield RELEASED;
    if (m.stance === 'air') {
      yield* this.tap(['jump'], QUICK_TAP);
      // In the startup, the same input starts a move of the ground.
      yield* this.untilAir();
    }
    yield* this.input(m, this.state.tick);
    yield* this.settle();
    yield* this.tapTraining('Digit1');
  }

  /**
   * Moves that cancel each other, in the rhythm of their frame data. `ready` is the first tick that can take the first one.
   * Returns the first tick that can take a cancel of the last one.
   */
  private *combo(moves: readonly Move[], ready = this.state.tick, rhythm = RHYTHM): Script<number> {
    for (const m of moves) ready = (yield* this.input(m, ready, rhythm)) + this.ticksToCancel(m);
    return ready;
  }

  /**
   * The motion and the buttons of a move. Returns the tick that starts the move.
   * `ready` is for a combo: the first tick that can take the move. The buttons come near it.
   */
  private *input(m: Move, ready?: number, rhythm = RHYTHM): Script<number> {
    const inCombo = ready !== undefined;
    const plan = MOTION_PLANS[m.input.motion];
    // In a combo a move plays: the fighter cannot turn and cannot dash, so the lock has no use there.
    const lock: readonly Button[] = plan.lock && !inCombo ? ['guard'] : [];
    const steps = plan.steps.map(([forward, depth], i) => ({
      x: (forward * this.player.facing || 0) as Sign, // Never -0.
      z: depth,
      ticks: this.int(MIN_HOLD_TICKS, inCombo ? 3 : MAX_STEP_TICKS) + this.chargeOf(plan, i),
    }));
    if (inCombo) {
      const total = (): number => steps.reduce((sum, s) => sum + s.ticks, 0);
      // The player knows a short window, and does the motion faster there. The human limit stays.
      for (const [i, s] of steps.entries()) if (this.state.tick + total() > ready + rhythm[1]) s.ticks = MIN_HOLD_TICKS + this.chargeOf(plan, i);
      yield* this.restUntil(ready + this.int(...rhythm) - total());
    }

    if (lock.length > 0) yield* this.hold(0, 0, lock, this.int(2, 4));
    for (const s of steps) yield* this.hold(s.x, s.z, lock, s.ticks);
    const press = yield* this.press(steps.at(-1) ?? { x: 0, z: 0 }, lock, m.input.buttons, inCombo ? QUICK_TAP : TAP);
    return Math.max(press, ready ?? press);
  }

  /** The buttons of a move, with the stick held here. Returns the tick when the last button goes down. */
  private *press({ x, z }: { x: Sign; z: Sign }, lock: readonly Button[], buttons: readonly Button[], ticks: Range): Script<number> {
    if (buttons.length > 1) {
      // Two fingers do not always come down on the same tick.
      const early = keysDown(x, z, [...lock, ...buttons.slice(0, 1)]);
      for (let late = this.int(0, MAX_LATE_TICKS); late > 0; late--) yield early;
    }
    const press = this.state.tick;
    yield* this.hold(x, z, [...lock, ...buttons], this.int(...ticks));
    yield* this.rest(1);
    return press;
  }

  /** Taps buttons with the stick in the middle. */
  private *tap(buttons: readonly Button[], ticks: Range = TAP): Script {
    yield* this.hold(0, 0, buttons, this.int(...ticks));
    yield* this.rest(1);
  }

  /** Taps a key of the training room. */
  private *tapTraining(code: string): Script {
    yield { keys: NO_KEYS, training: [code] };
    yield* this.rest(this.int(2, 6));
  }

  private *setMeter(mode: MeterMode): Script {
    if (this.state.training.meterMode !== mode) yield* this.tapTraining('KeyM');
  }

  /** Sets the meter for a move of the script. False: the move needs meter, and no key fills it here. In a fight, `fightHyper` does the hypers. */
  private *payFor(m: Move): Script<boolean> {
    const mode = m.meterCost > 0 ? 'refill' : 'normal';
    yield* this.setMeter(mode);
    return mode === 'normal' || this.state.training.meterMode === mode;
  }

  private canPay(m: Move): boolean {
    return this.player.meter >= m.meterCost;
  }

  /** True: the training keys work in this room. The first call finds it with the key M. */
  private *canTrain(): Script<boolean> {
    if (this.hasTraining === null) {
      const { meterMode } = this.state.training;
      yield* this.tapTraining('KeyM');
      this.hasTraining = this.state.training.meterMode !== meterMode;
    }
    return this.hasTraining;
  }

  /** Taps the key of the dummy height until the height is there. A room with no training keys keeps its height, so the taps have a limit. */
  private *setHeight(height: DummyHeight): Script {
    for (let i = 1; i < DUMMY_HEIGHTS.length && this.state.training.dummyHeight !== height; i++) yield* this.tapTraining('BracketRight');
  }

  private *hold(x: Sign, z: Sign, buttons: readonly Button[], ticks: number): Script {
    const frame = keysDown(x, z, buttons);
    for (let i = 0; i < Math.max(ticks, MIN_HOLD_TICKS); i++) yield frame;
  }

  /** Holds the stick until the player sees the end of the way. */
  private *holdUntil(x: Sign, z: Sign, done: () => boolean, buttons: readonly Button[] = []): Script {
    yield* this.hold(x, z, buttons, MIN_HOLD_TICKS);
    const frame = keysDown(x, z, buttons);
    for (let i = 0; i < WAIT_CAP && !done(); i++) yield frame;
  }

  /** Until the fighter is in the air after a jump press. The rules have the ticks of the jump startup, so no script counts them. */
  private *untilAir(): Script {
    for (let i = 0; i < WAIT_CAP && this.player.status !== 'air'; i++) yield RELEASED;
  }

  private *rest(ticks: number): Script {
    for (let i = 0; i < ticks; i++) yield RELEASED;
  }

  private *restUntil(tick: number): Script {
    yield* this.rest(tick - this.state.tick);
  }

  /** Until both fighters are free on the ground, and no object and no combo is left. */
  private *settle(): Script {
    const done = (): boolean => bothFree(this.state) && this.state.freeze === 0
      && this.state.projectiles.length === 0 && this.state.beams.length === 0 && this.dummy.combo.hits === 0;
    for (let i = 0; i < WAIT_CAP && !done(); i++) yield RELEASED;
    yield* this.rest(this.int(2, 8));
  }

  // --- what the player knows ------------------------------------------------------------------------------------

  private get player(): FighterState {
    return must(this.state.fighters[PLAYER], 'a player');
  }

  private get dummy(): FighterState {
    return must(this.state.fighters[DUMMY], 'a dummy');
  }

  private get distance(): number {
    return Math.abs(this.dummy.pos.x - this.player.pos.x);
  }

  private get walkSpeed(): number {
    return this.groundSpeed(this.player, movementOf(this.player, this.ctx).walkSpeedX);
  }

  /** A walk speed or a dash speed of the data, at the mass step of the fighter. */
  private groundSpeed(f: FighterState, speed: number): number {
    return mulPermille(speed, massSpeed(f, this.ctx));
  }

  /** The moves that the inputs of a free player can start with its mass of now. */
  private moves(): readonly Move[] {
    return this.stylesMoves(this.player);
  }

  /** The moves that the player can start with its mass of now, with the parts of each series. */
  private allMoves(): readonly Move[] {
    return this.startsOf(this.player);
  }

  /** The moves that the inputs of a free fighter can start with its mass of now. */
  private stylesMoves(f: FighterState): readonly Move[] {
    return freeStarts(this.startsOf(f));
  }

  private startsOf(f: FighterState): readonly Move[] {
    return this.styleMoves(f).filter((m) => this.canStart(f, m));
  }

  /** Each move of the style of a fighter, also the moves that need more mass. */
  private styleMoves(f: FighterState): readonly Move[] {
    return must(this.ctx.movesByStyle.get(f.styleId), 'a style');
  }

  /** True: the fighter has the mass for this move now. */
  private canStart(f: FighterState, m: Move): boolean {
    return hasMassFor(m, this.ctx.fighterById.get(f.fighterId)?.mass, f.mass);
  }

  /** The ticks of a jump of the player, from the floor to the floor. */
  private get airTicks(): number {
    const { jumpSpeedY, gravity } = movementOf(this.player, this.ctx);
    return Math.floor((2 * jumpSpeedY) / gravity);
  }

  /** The last tick of a jump on which the player presses the button of this air move with no combo. */
  private latestInJump(m: Move): number {
    return this.airTicks - Math.max(BEFORE_LANDING[0], m.startup + 1 + LANDING_ROOM);
  }

  /**
   * The distances at which the first hit of a move reaches the standing dummy. An air move starts in the middle of its time to press.
   * A shot that falls has its shortest reach after the latest press, because it starts lowest there. So an air shot starts at that press.
   */
  private spansOf(m: Move, from?: { y: number; speedY: number; flies?: boolean }): Span[] {
    const { jumpSpeedY, gravity } = movementOf(this.player, this.ctx);
    const ticks = m.projectile ? this.latestInJump(m) : this.airTicks - ((BEFORE_LANDING[0] + BEFORE_LANDING[1]) >> 1);
    const jump = { y: ticks * jumpSpeedY - ((gravity * ticks * ticks) >> 1), speedY: jumpSpeedY - ticks * gravity };
    const at = from ?? (m.stance === 'air' ? jump : { y: 0, speedY: 0 });
    const scales = { scalePermille: bodyScale(this.player, this.ctx), grabScalePermille: massScale(this.player, this.ctx) };
    return hitSpans(m, { ...scales, gravity, ...at }, this.bodyOf(this.dummy));
  }

  /**
   * The distance from a fighter to the far edge of one of its hit boxes, at its mass step. The scale of the body type is not in it.
   * So a large fighter plans with a margin, and `inReach` corrects a distance that is too long for a small one.
   */
  private edgeOf(box: Box, f: FighterState): number {
    return mulPermille(box.x + box.w, massScale(f, this.ctx));
  }

  /** The height of the top edge of a hit box of the player on the floor, at its mass step. The scale of the body type is not in it. */
  private topOf(box: Box): number {
    return mulPermille(box.y + box.h, massScale(this.player, this.ctx));
  }

  /** The body of a fighter that stands. */
  private bodyOf(f: FighterState): ReachBody {
    const { stand } = must(this.ctx.fighterById.get(f.fighterId), 'the data of a fighter').boxes;
    const scale = bodyScale(f, this.ctx);
    return { halfW: mulPermille(stand.w, scale) >> 1, h: mulPermille(stand.h, scale) };
  }

  /**
   * The way that a free fighter goes forward in the motion, when each step lasts `stepTicks`. The lock keeps it slow.
   * A second tap forward starts a dash.
   */
  private wayOf(motion: Motion, f: FighterState, stepTicks: number): number {
    const rules = movementOf(f, this.ctx);
    const [walk, dash] = [this.groundSpeed(f, rules.walkSpeedX), this.groundSpeed(f, rules.dashSpeed)];
    const { steps, lock } = MOTION_PLANS[motion];
    if (lock) return 0;
    let taps = 0;
    return steps.reduce((sum, [forward], i) => {
      if (forward > 0 && steps[i - 1]?.[0] !== forward) taps += 1;
      return sum + (forward > 0 ? stepTicks * (taps > 1 ? dash : walk) : 0);
    }, 0);
  }

  /** The normals of a stance, in the order of the chain. */
  private normals(stance: Move['stance']): readonly Move[] {
    return this.moves()
      .filter((m) => m.group === 'normal' && m.stance === stance)
      .sort((a, b) => (a.chainStep ?? 0) - (b.chainStep ?? 0));
  }

  /** The ticks from the start of a move to its first cancel, when it hits on its first active frame. A projectile does not stop its owner. */
  private ticksToCancel(m: Move): number {
    return cancelTicks(m, this.ctx.content.rules);
  }

  /** The farthest distance at which the first hit of the move reaches the standing dummy. */
  private farOf(m: Move): number {
    return Math.max(...this.spansOf(m).map((s) => s.far));
  }

  /** A distance to the dummy where the first hit of the move reaches it. */
  private startDistance(m: Move): number {
    const near = contactOf(this.state, this.ctx).x + 300;
    const box = m.hits[0]?.box;
    const reach = m.grab?.rangeTmm ? this.farOf(m) : box ? this.edgeOf(box, this.player) + this.bodyOf(this.dummy).halfW : FAR_START + REACH_MARGIN;
    const distance = this.int(near, Math.max(near, Math.min(reach - REACH_MARGIN, FAR_START)));
    // The back steps of a motion are a walk away from the dummy. The player starts nearer when they would take it out of reach.
    const { lockWalkPermille } = movementOf(this.player, this.ctx);
    const plan = MOTION_PLANS[m.input.motion];
    const backTicks = plan.steps.reduce((sum, [forward], i) => sum + (forward < 0 ? MAX_STEP_TICKS + this.chargeOf(plan, i) : 0), 0);
    const walkBack = backTicks * (plan.lock ? mulPermille(this.walkSpeed, lockWalkPermille) : this.walkSpeed);
    return this.inReach(m, near, Math.max(near, Math.min(distance, reach - walkBack)));
  }

  /** This distance, or a new one when the data says that the first hit does not reach the dummy from there. */
  private inReach(m: Move, near: number, distance: number): number {
    if (m.onlyFrom || this.reachesFrom(m, distance)) return distance;
    const best = must(this.spansOf(m).map((s) => ({ near: Math.max(s.near, near), far: s.far })).sort((a, b) => (b.far - b.near) - (a.far - a.near))[0], 'a reach');
    const margin = Math.floor((best.far - best.near) / 3);
    return this.stepWay(m, (MIN_HOLD_TICKS + MAX_STEP_TICKS) >> 1) + this.int(best.near + margin, Math.max(best.near + margin, best.far - margin));
  }

  /** True: the first hit reaches the dummy when the input starts at this distance. True too for a move with no hit. */
  private reachesFrom(m: Move, distance: number): boolean {
    const spans = this.spansOf(m);
    // A dummy in the air does not stop the way of the player.
    const floor = takesAirOnly(m) ? 0 : contactOf(this.state, this.ctx).x + 300;
    const reaches = (ticks: number): boolean => isInSpans(spans, Math.max(floor, distance - this.stepWay(m, ticks)));
    // The tap that turns the fighter is a walk too.
    return spans.length === 0 || (reaches(MIN_HOLD_TICKS) && reaches(MAX_STEP_TICKS + QUICK_TAP[1]));
  }

  /** The forward steps of a motion bring the fighter this much nearer before the move starts. */
  private stepWay(m: Move, ticks: number): number {
    return m.stance === 'air' ? 0 : this.wayOf(m.input.motion, this.player, ticks);
  }

  /** The longest way to the dummy before the move starts: the end of a walk, the slowest steps, and a last button that comes late. */
  private longestWay(m: Move): number {
    return this.stepWay(m, MAX_STEP_TICKS) + (MAX_LATE_TICKS + 3) * this.walkSpeed;
  }

  /** The ticks that step `i` of a motion lasts longer than a normal step, so its shortest time is the time of the charge. */
  private chargeOf(plan: MotionPlan, i: number): number {
    return plan.charge && i === 0 ? this.ctx.content.rules.input.chargeTicks - MIN_HOLD_TICKS : 0;
  }

  // --- the seed -------------------------------------------------------------------------------------------------

  private int(min: number, max: number): number {
    return nextInt(this.rng, min, max);
  }

  private pick<T>(list: readonly T[]): T {
    return must(list[this.int(0, list.length - 1)], 'a move for each part');
  }

  /** `count` items of the list, in the order of the list. */
  private pickInOrder<T>(list: readonly T[], count: number): T[] {
    const chosen = new Set(this.shuffle(list).slice(0, count));
    return list.filter((item) => chosen.has(item));
  }

  private shuffle<T>(list: readonly T[]): T[] {
    const left = [...list];
    const out: T[] = [];
    while (left.length > 0) out.push(...left.splice(this.int(0, left.length - 1), 1));
    return out;
  }
}

function keysDown(x: Sign, z: Sign, buttons: readonly Button[]): KeyFrame {
  const targets: (StickKey | Button)[] = [...buttons];
  if (x !== 0) targets.push(x > 0 ? 'right' : 'left');
  if (z !== 0) targets.push(z > 0 ? 'down' : 'up');
  return { keys: new Set(targets.map(keyFor)), training: [] };
}

function buttonMask(buttons: readonly Button[]): number {
  return buttons.reduce((bits, b) => bits | (1 << BUTTON_ORDER.indexOf(b)), 0);
}

/** True: a grab that does not take a target on the ground. */
function takesAirOnly(m: Move): boolean {
  return m.type === 'grab' && m.grab?.targets === 'air';
}

/** True: a grab from the ground with the full turn. */
function isTurnGrab(m: Move): boolean {
  return m.type === 'grab' && m.stance === 'ground' && m.input.motion === 'full';
}

/** The ceiling of the flight that this move starts. */
function ceilingOf(lift: Move): number {
  return lift.buff?.flight?.maxYTmm ?? 0;
}

function hasSpike(m: Move): boolean {
  return m.hits.some((h) => h.spike);
}

/** "On hit, grab": the hold takes the place of the active frames that are left. */
function cutsItself(m: Move): boolean {
  return m.hits.some((h) => h.grabs);
}

/** True: a guard shows something of this move that a hit does not show. No guard stops a grab hyper. */
function needsGuard(m: Move): boolean {
  return cutsItself(m) || m.endsOnGuard === true || (m.type === 'grab' && m.group === 'hyper');
}

/**
 * The fingers alone. The page uses them with `bot=1`.
 * With `combosFirst`, the combos of the script come before its other parts. The demo of the cabinet asks for that.
 */
export function makeKeyPlayer(seed: number, combosFirst = false): KeyPlayer {
  return new TrainingFingers(seed, combosFirst);
}

/** The commands for these keys: the training keys first, then the change of the held input. The page uses the same order. */
export function keyFrameCommands(frame: KeyFrame, before: InputState, state: GameState): { commands: Command[]; held: InputState } {
  const held = inputFromKeys(frame.keys);
  const training = frame.training.map((code) => trainingKeyCommand(code, frame.keys, state));
  const dummy = state.fighters[DUMMY];
  const opponent = frame.opponent && dummy ? inputCommand(DUMMY, dummy.input.held, frame.opponent) : null;
  return { commands: [...training, inputCommand(PLAYER, before, held), opponent].filter((c) => c !== null), held };
}

/** A new driver for one run. */
export function makeTrainingKeysDriver(seed: number): Driver {
  const player = makeKeyPlayer(seed);
  let held: InputState = { x: 0, z: 0, buttons: 0 };
  return {
    name: 'training-keys',
    structural: false,
    commands(state, ctx) {
      const result = keyFrameCommands(player.next(state, ctx), held, state);
      held = result.held;
      return result.commands;
    },
  };
}

// --- the check of the scenario ----------------------------------------------------------------------------------

/**
 * The "Done for the first slice" list of docs/PROJECT.md, for one finished run. `moves` are the moves of the style.
 * `cannot` lists what the data of the style does not permit.
 */
export function checkTrainingKeys(result: SimResult, moves: readonly Move[], cannot: readonly CannotDo[] = []): string[] {
  return [
    // Each move hits, the startup, the two combos, no rejected command, and both fighters free at the end.
    ...checkTraining(result, moves, cannot),
    ...checkAirCombo(result.events, moves, cannot),
    ...checkHolds(result.events, moves, cannot),
    ...checkFacings(result.events, moves),
    ...checkTurns(result, moves),
    ...checkFrameData(result.events, moves),
    ...checkHypers(result.events, moves),
    ...checkForms(result.events, moves),
    ...checkStuck(result),
  ];
}

/**
 * One combo has the launcher, the follow jump, four air normals, the double jump, two air normals or more, the spike,
 * the bounce and a ground normal, in this order.
 */
function checkAirCombo(events: readonly GameEvent[], moves: readonly Move[], cannot: readonly CannotDo[]): string[] {
  const failure = `no combo with the launcher, the follow jump, ${AIR_CHAIN} air normals, the double jump, ${AIR_CHAIN_AFTER} air normals, the spike, the bounce and a ground normal has ${AIR_COMBO_HITS} hits or more`;
  return need(AIR_COMBO, hasAirCombo(events, moves), failure, cannot);
}

function hasAirCombo(events: readonly GameEvent[], moves: readonly Move[]): boolean {
  const byId = new Map(moves.map((m) => [m.id, m]));
  // l: a launcher. n: an air normal. s: an air normal with a spike. g: a ground normal. b: the bounce.
  // f, a: the follow jump and the air jump. x: something else.
  const order = new RegExp(`^lfn{${AIR_CHAIN}}an{${AIR_CHAIN_AFTER},}sbg$`);
  const letter = (m: Move | undefined): string => {
    if (m?.group === 'normal') return m.stance === 'ground' ? 'g' : hasSpike(m) ? 's' : 'n';
    return m?.hits.some((h) => h.launch) ? 'l' : 'x';
  };
  let open = '';
  for (const { name, detail } of events) {
    if (name === 'training_reset' && detail.cause === 'command') {
      open = '';
    } else if (name === 'hit' && detail.attacker === PLAYER) {
      open += letter(byId.get(String(detail.moveId)));
    } else if (name === 'bounced' && detail.fighter === DUMMY && detail.by === PLAYER) {
      open += 'b';
    } else if (name === 'jumped' && detail.fighter === PLAYER && open !== '') {
      open += detail.kind === 'follow' ? 'f' : detail.kind === 'air' ? 'a' : 'x';
    } else if (name === 'combo_ended' && detail.target === DUMMY) {
      if (order.test(open) && Number(detail.hits) >= AIR_COMBO_HITS) return true;
      open = '';
    }
  }
  return false;
}

/** Each motion of the style hits or grabs with the fighter facing right and facing left. */
function checkFacings(events: readonly GameEvent[], moves: readonly Move[]): string[] {
  const byId = new Map(moves.map((m) => [m.id, m]));
  const startFacing = new Map<string, number>();
  const seen = new Set<string>();
  let facing = 1;
  for (const { name, detail } of events) {
    const id = String(detail.moveId);
    if (name === 'training_reset' && detail.cause === 'command') facing = 1;
    else if (name === 'facing_changed' && detail.fighter === PLAYER) facing = Number(detail.facing);
    else if (name === 'move_started' && detail.fighter === PLAYER) startFacing.set(id, facing);
    else if ((name === 'hit' || name === 'grab_connected') && detail.attacker === PLAYER) seen.add(`${byId.get(id)?.input.motion} ${startFacing.get(id)}`);
  }
  const motions = new Set(moves.map((m) => m.input.motion).filter((motion) => motion !== 'none'));
  const sides = [[1, 'right'], [-1, 'left']] as const;
  return [...motions].flatMap((motion) => sides
    .filter(([side]) => !seen.has(`${motion} ${side}`))
    .map(([, side]) => `no hit with the motion ${motion} and the fighter facing ${side}`));
}

/**
 * The two ways of the full turn, for a style that has a grab with it. With the guard button held, the grab connects. With no guard
 * button, the button comes `TURN_LATE` ticks after the push to Up. Then the grab connects too, and no jump comes before the next reset.
 */
export function checkTurns({ events, inputs }: Pick<SimResult, 'events' | 'inputs'>, moves: readonly Move[]): string[] {
  const turns = new Set(moves.filter(isTurnGrab).map((m) => m.id));
  if (turns.size === 0) return [];
  let guarded = false;
  let free = false;
  for (const [i, { name, time, detail }] of events.entries()) {
    if (name !== 'move_started' || detail.fighter !== PLAYER || !turns.has(String(detail.moveId))) continue;
    const after = events.slice(i + 1);
    const end = after.findIndex((e) => e.name === 'training_reset' && e.detail.cause === 'command');
    const part = end < 0 ? after : after.slice(0, end);
    if (!part.some((e) => e.name === 'grab_connected' && e.detail.moveId === detail.moveId)) continue;
    const { guard, upTicks } = heldAt(inputs, time);
    if (guard) guarded = true;
    else if (upTicks === TURN_LATE && !part.some((e) => e.name === 'jumped' && e.detail.fighter === PLAYER)) free = true;
  }
  return [
    ...(guarded ? [] : ['no grab came from a full turn with the guard button']),
    ...(free ? [] : [`no grab came from a full turn with no guard button and the button ${TURN_LATE} ticks after Up`]),
  ];
}

/** The guard button of the player at a tick, and the ticks since its push to Up. Null: the stick is not at Up. */
function heldAt(inputs: SimResult['inputs'], at: number): { guard: boolean; upTicks: number | null } {
  let guard = false;
  let up: number | null = null;
  for (const { tick, command } of inputs) {
    if (tick > at) break;
    if (command.kind !== 'input' || command.fighter !== PLAYER) continue;
    guard = (command.buttons & buttonMask(['guard'])) !== 0;
    up = command.z === -1 ? up ?? tick : null;
  }
  return { guard, upTicks: up === null ? null : at - up };
}

type Phase = 'startup' | 'active' | 'recovery' | 'airRecovery';

/** One play of a move, with its measured phases. A phase that a cancel or a reset cut is not there. */
export interface MeasuredMove {
  readonly moveId: string;
  /** The tick of `move_started`. */
  readonly start: number;
  readonly phases: Partial<Record<Phase, number>>;
  /** The frames with a hit of a strike or a rush. */
  readonly hitFrames: number[];
  /** For a move that ends on landing: true when the recovery starts on the tick of the landing. Null before the recovery. */
  recoveryAtLanding: boolean | null;
  /**
   * For a move that waits for its hold: true when the recovery starts right after the last hold tick. Null with no such hold.
   * The hold of "on hit, grab" cuts the active frames, and so does the hold of a grab with more than one active frame.
   * Then `phases` has no active count.
   */
  recoveryAfterHold: boolean | null;
  /**
   * For a move with `endsOnGuard`: true when the recovery starts right after the hit stop of a guard. Null with no guard.
   * The guard cuts the active frames, so then `phases` has no active count.
   */
  recoveryAfterGuard: boolean | null;
  /**
   * For a move that waited in its form up to the end of the form time: true when it ended after exactly these ticks. Null with no such wait.
   * The move ends with the form and not at its last recovery frame, so then `phases` has no recovery count.
   */
  endAfterForm: boolean | null;
}

/** The frame data of each move of the player, from the events. The ticks of a freeze, of the hit stop of the player and of its wait in a hold do not count. */
export function measureMoves(events: readonly GameEvent[], moves: readonly Move[]): MeasuredMove[] {
  const byId = new Map(moves.map((m) => [m.id, m]));
  const out: MeasuredMove[] = [];
  const paused = new Set<number>();
  const pause = (from: number, ticks: number): void => {
    for (let i = 1; i <= ticks; i++) paused.add(from + i);
  };
  /** The frames that played after the tick `from`, up to the tick `to`. */
  const played = (from: number, to: number): number => {
    let n = 0;
    for (let t = from + 1; t <= to; t++) if (!paused.has(t)) n += 1;
    return n;
  };
  let now = null as MeasuredMove | null;
  /** The frame of that move on its start tick: 1, or 0 for a part of a series, because its first frame plays on the next tick. */
  let firstFrame = 1;
  let active: number | null = null;
  let recovery: number | null = null;
  let landed: number | null = null;
  let recoveryKind: 'recovery' | 'airRecovery' = 'recovery';
  /** The last tick of the hit stop of the player. */
  let stopEnd = 0;
  /** The first tick of the hold that the move of the player waits for. */
  let held: number | null = null;
  /** The tick of the guard that stopped the move of the player. */
  let guarded: number | null = null;
  /** The form that the move of the player gave: its first tick, its ticks, and the tick on which its time ended. */
  let form = null as { readonly from: number; readonly ticks: number; timeEnd: number | null } | null;
  for (const { name, time, detail } of events) {
    const isPlayer = detail.fighter === PLAYER;
    switch (name) {
      case 'training_reset':
        // The reset command ends a move with no event, and it ends the hit stop and the freeze.
        if (detail.cause !== 'command') break;
        now = null;
        paused.clear();
        stopEnd = 0;
        break;
      case 'hit':
      case 'guarded': {
        // A hit on the player stops it too. Armor lets the move go on after that.
        if (detail.target === PLAYER) {
          pause(time, Number(detail.hitStop));
          stopEnd = time + Number(detail.hitStop);
          break;
        }
        const move = byId.get(String(detail.moveId));
        // A projectile and a beam give no hit stop to their owner. `checkHolds` checks the hits of a hold.
        if (detail.attacker !== PLAYER || !move || move.projectile || move.beam || detail.hold === true) break;
        if (now?.moveId === move.id) now.hitFrames.push(played(now.start, time) + firstFrame);
        pause(time, Number(detail.hitStop));
        stopEnd = time + Number(detail.hitStop);
        if (name === 'guarded' && move.endsOnGuard && now?.moveId === move.id) guarded = time;
        break;
      }
      case 'grab_connected': {
        const move = byId.get(String(detail.moveId));
        if (detail.attacker !== PLAYER || !move?.grab?.attackerWaits || now?.moveId !== move.id) break;
        held = Math.max(time, stopEnd);
        pause(held, Number(detail.holdTicks));
        break;
      }
      case 'freeze_started':
        if (isPlayer) pause(time, Number(detail.ticks));
        break;
      case 'landed':
        if (isPlayer) landed = time;
        break;
      case 'move_started':
        if (!isPlayer) break;
        now = { moveId: String(detail.moveId), start: time, phases: {}, hitFrames: [], recoveryAtLanding: null, recoveryAfterHold: null, recoveryAfterGuard: null, endAfterForm: null };
        firstFrame = detail.linkOf === undefined ? 1 : 0;
        out.push(now);
        held = null;
        guarded = null;
        form = null;
        active = null;
        recovery = null;
        break;
      case 'move_active':
        if (!isPlayer || !now) break;
        active = time;
        now.phases.startup = played(now.start, time) + firstFrame - 1;
        break;
      case 'move_recovery': {
        if (!isPlayer || !now) break;
        const move = byId.get(now.moveId);
        recovery = time;
        recoveryKind = 'recovery';
        if (held !== null) now.recoveryAfterHold = played(held, time) === 1;
        if (guarded !== null) now.recoveryAfterGuard = played(guarded, time) === 1;
        const isCut = guarded !== null || (held !== null && (now.hitFrames.length > 0 || (move?.active ?? 1) > 1));
        if ((held !== null || guarded !== null) && move?.endsOnLanding) {
          // A hold or a guard in the air ends before the landing or after it. The recovery starts at the later one of the two.
          if (held !== null) now.recoveryAfterHold ||= landed === time;
          if (guarded !== null) now.recoveryAfterGuard ||= landed === time;
          now.recoveryAtLanding = now.recoveryAfterHold ?? now.recoveryAfterGuard;
          if (guarded !== null && move.airRecovery !== undefined && landed !== time) recoveryKind = 'airRecovery';
        } else if (move?.airRecovery !== undefined && landed !== time) {
          // The air recovery starts after the last active frame. A landing after it starts the landing recovery.
          recoveryKind = 'airRecovery';
          if (active !== null) now.phases.active = played(active, time);
        } else if (move?.endsOnLanding) now.recoveryAtLanding = landed === time;
        else if (active !== null && !isCut) now.phases.active = played(active, time);
        break;
      }
      case 'form_started':
        if (isPlayer) form = { from: time, ticks: Number(detail.ticks), timeEnd: null };
        break;
      case 'form_ended':
        if (isPlayer && form && detail.reason === 'time') form.timeEnd = time;
        break;
      case 'move_ended':
        if (!isPlayer || !now) break;
        if (form?.timeEnd === time) {
          now.endAfterForm = played(form.from, time) === form.ticks;
          now = null;
          break;
        }
        // The move ends on the tick of its last recovery frame.
        if (recovery !== null && detail.reason !== 'cancel' && detail.reason !== 'hit') now.phases[recoveryKind] = played(recovery, time) + 1;
        now = null;
        break;
      default:
    }
  }
  return out;
}

/**
 * The measured frame data equals the data of each move.
 * No event tells the end of the active frames of a move that ends on landing. For it, each hit must be inside
 * the active frames of the data, and the recovery must start at the landing.
 */
function checkFrameData(events: readonly GameEvent[], moves: readonly Move[]): string[] {
  const failures: string[] = [];
  const plays = measureMoves(events, moves);
  for (const m of moves) {
    const mine = plays.filter((p) => p.moveId === m.id);
    const phases: readonly Phase[] = m.endsOnLanding ? ['startup', 'recovery'] : ['startup', 'active', 'recovery'];
    // A move with an air recovery ends with it or with the landing recovery, so a run does not always show both.
    const inAir: readonly Phase[] = m.airRecovery === undefined ? [] : ['active', 'airRecovery'];
    for (const phase of phases) {
      if (phase === 'recovery' && inAir.length > 0 && mine.some((p) => p.phases.airRecovery !== undefined)) continue;
      if (mine.every((p) => p.phases[phase] === undefined)) failures.push(`${m.id}: nothing measured the ${phase}`);
    }
    if (m.endsOnGuard && mine.every((p) => p.recoveryAfterGuard === null)) failures.push(`${m.id}: nothing measured the stop on a guard`);
    for (const p of mine) {
      const at = `${m.id} at tick ${p.start}`;
      for (const phase of [...phases, ...inAir]) {
        const ticks = p.phases[phase];
        if (ticks !== undefined && ticks !== m[phase]) failures.push(`${at}: the measured ${phase} is ${ticks} ticks, the data has ${m[phase]}`);
      }
      for (const frame of p.hitFrames) {
        if (frame <= m.startup || frame > m.startup + m.active) failures.push(`${at}: the hit on frame ${frame} is not in the active frames`);
      }
      if (p.recoveryAtLanding === false) failures.push(`${at}: the recovery did not start at the landing`);
      if (p.recoveryAfterHold === false) failures.push(`${at}: the recovery did not start after the hold`);
      if (p.recoveryAfterGuard === false) failures.push(`${at}: the recovery did not start after the guard`);
      if (p.endAfterForm === false) failures.push(`${at}: the move did not end with the time of its form`);
    }
  }
  return failures;
}

/**
 * A player that can grow eats to each step above its start. Each move that a step opens for no points hits before a cost takes the
 * player under that step for the first time. A fighter with no mass data owes nothing.
 */
export function checkGrowth(events: readonly GameEvent[], moves: readonly Move[], mass: FighterMass | undefined): string[] {
  return (mass?.steps ?? []).flatMap(({ from }, i) => {
    const number = i + 1;
    if (from <= (mass?.start ?? 0)) return [];
    const crosses = (e: GameEvent, cause: string, up: boolean): boolean => e.name === 'mass_changed' && e.detail.fighter === PLAYER && e.detail.cause === cause
      && Number(up ? e.detail.stepFrom : e.detail.stepTo) < number && Number(up ? e.detail.stepTo : e.detail.stepFrom) >= number;
    const failures = events.some((e) => crosses(e, 'feed', true)) ? [] : [`no meal took the player to step ${number}`];
    const drop = events.findIndex((e) => crosses(e, 'cost', false));
    const before = drop < 0 ? events : events.slice(0, drop);
    const late = moves.filter((m) => m.mass?.minStep === number && !m.mass.cost
      && !before.some((e) => e.name === 'hit' && e.detail.attacker === PLAYER && e.detail.moveId === m.id));
    return [...failures, ...late.map((m) => `${m.id} did not hit before a cost took the player under step ${number}`)];
  });
}

/** No status and no wait of the script is too long, and the script ends before the run. */
export function checkStuck(result: SimResult): string[] {
  const failures: string[] = [];
  for (const f of result.finalState.fighters) {
    // The status that starts at `from`. The end of the run closes the last one.
    let from = 0;
    let status = 'neutral';
    const changes = result.events
      .filter((e) => e.name === 'status_changed' && e.detail.fighter === f.id)
      .map((e) => ({ time: e.time, to: String(e.detail.to) }));
    for (const { time, to } of [...changes, { time: result.ticks, to: f.status }]) {
      const free = isFree({ ...f, status: status as FighterState['status'] });
      if (!free && time - from > STATUS_CAP) failures.push(`stuck: fighter ${f.id} is in ${status} for ${time - from} ticks from tick ${from}`);
      from = time;
      status = to;
    }
  }
  let last = 0;
  for (const { tick } of result.inputs) {
    if (tick - last > QUIET_CAP) failures.push(`stuck: the script waits ${tick - last} ticks from tick ${last}`);
    last = tick;
  }
  if (result.ticks - last < QUIET_CAP) failures.push(`the script did not end: the last input is at tick ${last} of ${result.ticks}`);
  return failures;
}
