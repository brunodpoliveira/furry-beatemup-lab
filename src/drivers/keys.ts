// The real-input driver of the training room (milestone M4) and the check of its scenario.
// It plays with fingers: for each tick it gives the keys that are down. The key layout of the shell makes the commands.
// It looks at the state of now for the distance and for the end of a move, as a player looks at the picture.
// It does not react inside a combo. It plays the rhythm that the frame data gives, as a player learns it.
// The one exception is the bounce after a spike: there it waits until the body comes down to the height of its hit.

import type { Button, Motion, Move } from '../content/schema.ts';
import {
  createRng, DUMMY, isFree, mulPermille, nextInt, PLAYER,
  type Command, type DummyMode, type FighterState, type GameEvent, type GameState, type InputState, type MeterMode,
  type RngState, type Sign, type StepContext,
} from '../core/index.ts';
import { movementOf } from '../core/context.ts';
import { inputCommand, inputFromKeys, KEYMAP, type StickKey } from '../shell/input.ts';
import type { Driver } from './driver.ts';
import { AIR_COMBO, checkHolds, need, reachesFromStart, type CannotDo } from './holds.ts';
import type { SimResult } from './sim.ts';
import { bothFree, checkTraining, contactOf, partsFor } from './training.ts';

/** Keeps the numbers of the driver apart from the numbers of the core, which starts from the same seed. */
const SEED_SALT = 0x4b45_0205;
/** The human limit: a key stays down, and a stick step lasts, this many ticks or more. */
export const MIN_HOLD_TICKS = 2;
/** A stick step of a motion with no combo lasts at most this many ticks. */
const MAX_STEP_TICKS = 4;
/** The second button of a two-button move comes at most this many ticks after the first one. */
const MAX_LATE_TICKS = 2;
/** The longest wait for one thing. After it the script goes on, and the check reports the wait. */
const WAIT_CAP = 400;
/** No normal wait of the script is this long. */
const QUIET_CAP = 300;
/** No status except the free ones lasts this long. */
const STATUS_CAP = 240;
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
/** The button after a bounce comes this many ticks after the player sees that the hit can reach the body. */
const BOUNCE_LATE: Range = [0, 2];
/** The body in the bounce must need this many ticks or more to fall through the box of the last hit. */
const BOUNCE_ROOM = BOUNCE_LATE[1] + 2;
/** The normals of the air combo before and after the double jump, and all its hits with the launcher, the spike and the hit in the bounce. */
const AIR_CHAIN = 4;
const AIR_CHAIN_AFTER = 2;
const AIR_COMBO_HITS = 1 + AIR_CHAIN + AIR_CHAIN_AFTER + 2;

// --- the keys of the page ---------------------------------------------------------------------------------------

const DUMMY_MODE_KEYS: Readonly<Record<string, DummyMode>> = {
  Digit1: 'stand', Digit2: 'jump', Digit3: 'guard-all', Digit4: 'guard-after-first',
};

/** The command of a training key, or null for another key. The page and the driver both use it. `keys` are the keys that are down. */
export function trainingKeyCommand(code: string, keys: ReadonlySet<string>, state: GameState): Command | null {
  if (code === 'KeyR') return { kind: 'training-reset', dummyPlace: keys.has('ShiftLeft') ? 'wall' : 'center' };
  if (code === 'KeyM') return { kind: 'set-meter-mode', mode: state.training.meterMode === 'normal' ? 'refill' : 'normal' };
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

class TrainingFingers implements KeyPlayer {
  private readonly rng: RngState;
  private script: Script | null = null;
  private state!: GameState;
  private ctx!: StepContext;

  constructor(seed: number) {
    this.rng = createRng((seed ^ SEED_SALT) >>> 0);
  }

  next(state: GameState, ctx: StepContext): KeyFrame {
    this.state = state;
    this.ctx = ctx;
    this.script ??= this.run();
    const frame = this.script.next();
    return frame.done ? RELEASED : frame.value;
  }

  private *run(): Script {
    const can = partsFor(this.moves());
    const parts: (() => Script)[] = [
      ...this.moves().map((m) => () => this.soloPart(m)),
      ...this.leftMoves().map((m) => () => this.leftPart(m)),
      ...(can.throw ? [() => this.guardThrowPart()] : []),
      ...(can.groundCombo ? [() => this.groundComboPart()] : []),
      ...(can.airCombo && this.normals('air').some(hasSpike) ? [() => this.airComboPart()] : []),
      ...this.moves().filter(cutsItself).map((m) => () => this.guardedPart(m)),
    ];
    for (const part of this.shuffle(parts)) {
      yield* this.tapTraining('KeyR');
      yield* part();
      yield* this.settle();
    }
  }

  /** One move for each motion. The one for the quarter circle forward is a projectile. */
  private leftMoves(): Move[] {
    const moves = this.moves().filter((m) => m.input.motion !== 'none');
    return [...new Set(moves.map((m) => m.input.motion))].map((motion) => {
      const same = moves.filter((m) => m.input.motion === motion);
      const projectiles = same.filter((m) => m.type === 'projectile');
      return this.pick(projectiles.length > 0 ? projectiles : same);
    });
  }

  /** One move on the standing dummy, from the start points. */
  private *soloPart(m: Move): Script {
    yield* this.setMeter(m.meterCost > 0 ? 'refill' : 'normal');
    yield* this.approach(m);
  }

  /** Goes to a place where the move reaches the dummy, and does it. */
  private *approach(m: Move): Script {
    if (m.onlyFrom === 'run') return yield* this.fromRun(m);
    // The grab at range shows its range: the player does not walk.
    if (!reachesFromStart(m, this.ctx.content.rules.training.startGapTmm)) yield* this.walkTo(this.startDistance(m));
    yield* this.solo(m);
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
   */
  private *guardedPart(m: Move): Script {
    yield* this.setMeter(m.meterCost > 0 ? 'refill' : 'normal');
    yield* this.tapTraining('Digit3');
    yield* this.approach(m);
    yield* this.settle();
    yield* this.tapTraining('Digit1');
  }

  /** One move from the other side of the dummy, so the fighter faces left. */
  private *leftPart(m: Move): Script {
    yield* this.setMeter(m.meterCost > 0 ? 'refill' : 'normal');
    const distance = this.startDistance(m);
    // The push boxes stop a walk through the dummy, so the player goes around it in the depth.
    const { walkSpeedZ, dashTapTicks } = movementOf(this.player, this.ctx);
    const away = this.pick<Sign>([-1, 1]);
    yield* this.holdUntil(0, away, () => Math.abs(this.player.pos.z - this.dummy.pos.z) > contactOf(this.state, this.ctx).z + 500);
    yield* this.holdUntil(1, 0, () => this.player.pos.x - this.dummy.pos.x >= distance);
    yield* this.holdUntil(0, -away as Sign, () => Math.abs(this.player.pos.z - this.dummy.pos.z) < walkSpeedZ);
    yield* this.hold(-1, 0, [], this.int(...QUICK_TAP));
    // The turn is a tap. The motion must not make a double tap with it.
    yield* this.rest(dashTapTicks + this.int(1, 4));
    yield* this.solo(m);
  }

  /** The throw beats the guard. */
  private *guardThrowPart(): Script {
    const m = must(this.moves().find((x) => x.type === 'grab'), 'a throw');
    yield* this.tapTraining('Digit3');
    yield* this.walkTo(this.startDistance(m));
    yield* this.solo(m);
    yield* this.settle();
    yield* this.tapTraining('Digit1');
  }

  /** A chain of 3 or 4 normals, a special, then the hyper. */
  private *groundComboPart(): Script {
    const moves = this.moves();
    const normals = this.normals('ground');
    const early = normals.filter((m) => m.strength !== 'heavy');
    const special = this.pick(moves.filter((m) => m.group === 'special' && (m.type === 'projectile' || m.input.motion === 'qcb')));
    // The slow projectile needs the long hit stun of a heavy normal. The tail needs the short push of the others.
    const chain = special.type === 'projectile'
      ? [...this.pickInOrder(early, 2), this.pick(normals.filter((m) => m.strength === 'heavy'))]
      : this.pickInOrder(early, this.int(3, early.length));

    yield* this.setMeter('refill');
    yield* this.walkTo(contactOf(this.state, this.ctx).x + this.int(200, 700));
    yield* this.combo([...chain, special, this.pick(moves.filter((m) => m.group === 'hyper'))]);
  }

  /** The launcher, the follow jump, four air normals, the double jump, two air normals, the spike, then a ground normal in the bounce. */
  private *airComboPart(): Script {
    const launcher = must(this.moves().find((m) => m.stance === 'ground' && m.cancels.some((c) => c.into === 'jump')), 'a launcher');
    const jumpFrom = must(launcher.cancels.find((c) => c.into === 'jump'), 'a jump cancel').fromFrame;
    const air = this.normals('air').filter((m) => !hasSpike(m));
    const spike = this.pick(this.normals('air').filter(hasSpike));
    // The body comes down at the speed of the bounce. A low box gives too few ticks for a press that can come late.
    const { bounceSpeed = 0 } = spike.hits.find((h) => h.spike)?.spike ?? {};
    const givesTime = ({ hits: [h] }: Move): boolean => h !== undefined && h.box.y + h.box.h >= BOUNCE_ROOM * bounceSpeed;
    const quick = this.normals('ground').filter((m) => m.strength !== 'heavy');
    const last = this.pick(quick.some(givesTime) ? quick.filter(givesTime) : quick);

    yield* this.walkTo(contactOf(this.state, this.ctx).x + this.int(500, 2000));
    const launch = yield* this.input(launcher, this.state.tick);
    // The player needs no stick for the follow jump.
    let ready = yield* this.comboJump(launch + jumpFrom + this.ctx.content.rules.hit.hitStop[launcher.strength], 0);
    ready = yield* this.combo(this.pickInOrder(air, AIR_CHAIN), ready, AIR_RHYTHM);
    // Some players hold forward in the double jump, and some do not.
    ready = yield* this.comboJump(ready, this.pick<Sign>([0, 1]));
    yield* this.combo([...this.pickInOrder(air, AIR_CHAIN_AFTER), spike], ready, AIR_RHYTHM);
    yield* this.hitBounce(last);
  }

  /** A ground normal on the body in the bounce: the player lands, and presses when the body comes down to the height of the hit. */
  private *hitBounce(m: Move): Script {
    const box = must(m.hits[0], 'a hit for the bounce').box;
    const inReach = (): boolean => {
      const { pos, vel, bounceSpeed } = this.dummy;
      return bounceSpeed === 0 && pos.y + (m.startup + 1) * vel.y < box.y + box.h;
    };
    const landed = (): boolean => this.player.grounded && isFree(this.player);
    for (let i = 0; i < WAIT_CAP && !(landed() && inReach()); i++) yield RELEASED;
    yield* this.rest(this.int(...BOUNCE_LATE));
    yield* this.tap(m.input.buttons, QUICK_TAP);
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

  // --- the fingers ----------------------------------------------------------------------------------------------

  /** Walks toward the dummy to this distance, then stops. */
  private *walkTo(distance: number): Script {
    yield* this.holdUntil(this.player.facing, 0, () => Math.abs(this.dummy.pos.x - this.player.pos.x) <= distance);
    yield* this.rest(this.int(3, 8));
  }

  /** One move with no combo. An air move gets its jump first. */
  private *solo(m: Move): Script {
    if (m.stance === 'air') {
      // The press comes near the end of the jump, so a low move touches the dummy, and early enough for the active frames.
      const { jumpSpeedY, gravity } = movementOf(this.player, this.ctx);
      const airTicks = Math.floor((2 * jumpSpeedY) / gravity);
      const press = this.state.tick + this.int(airTicks - BEFORE_LANDING[1], airTicks - BEFORE_LANDING[0]);
      yield* this.tap(['jump']);
      yield* this.restUntil(press);
    }
    yield* this.input(m);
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

  private *hold(x: Sign, z: Sign, buttons: readonly Button[], ticks: number): Script {
    const frame = keysDown(x, z, buttons);
    for (let i = 0; i < Math.max(ticks, MIN_HOLD_TICKS); i++) yield frame;
  }

  /** Holds the stick until the player sees the end of the way. */
  private *holdUntil(x: Sign, z: Sign, done: () => boolean): Script {
    yield* this.hold(x, z, [], MIN_HOLD_TICKS);
    const frame = keysDown(x, z, []);
    for (let i = 0; i < WAIT_CAP && !done(); i++) yield frame;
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

  private moves(): readonly Move[] {
    return must(this.ctx.movesByStyle.get(this.player.styleId), 'a style');
  }

  /** The normals of a stance, in the order of the chain. */
  private normals(stance: Move['stance']): readonly Move[] {
    return this.moves()
      .filter((m) => m.group === 'normal' && m.stance === stance)
      .sort((a, b) => (a.chainStep ?? 0) - (b.chainStep ?? 0));
  }

  /** The ticks from the start of a move to its first cancel, when it hits on its first active frame. A projectile does not stop its owner. */
  private ticksToCancel(m: Move): number {
    return m.startup + 1 + (m.projectile ? 0 : this.ctx.content.rules.hit.hitStop[m.strength]);
  }

  /** A distance to the dummy where the first hit of the move reaches it. */
  private startDistance(m: Move): number {
    const { stand } = must(this.ctx.fighterById.get(this.dummy.fighterId), 'the data of the dummy').boxes;
    const near = contactOf(this.state, this.ctx).x + 300;
    const box = m.hits[0]?.box;
    const reach = m.grab?.rangeTmm ? m.grab.rangeTmm : box ? box.x + box.w + (stand.w >> 1) : FAR_START + REACH_MARGIN;
    const distance = this.int(near, Math.max(near, Math.min(reach - REACH_MARGIN, FAR_START)));
    // The back steps of a motion are a walk away from the dummy. The player starts nearer when they would take it out of reach.
    const { walkSpeedX, lockWalkPermille } = movementOf(this.player, this.ctx);
    const plan = MOTION_PLANS[m.input.motion];
    const backTicks = plan.steps.reduce((sum, [forward], i) => sum + (forward < 0 ? MAX_STEP_TICKS + this.chargeOf(plan, i) : 0), 0);
    const walkBack = backTicks * (plan.lock ? mulPermille(walkSpeedX, lockWalkPermille) : walkSpeedX);
    return Math.max(near, Math.min(distance, reach - walkBack));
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

function hasSpike(m: Move): boolean {
  return m.hits.some((h) => h.spike);
}

/** "On hit, grab": the hold takes the place of the active frames that are left. */
function cutsItself(m: Move): boolean {
  return m.hits.some((h) => h.grabs);
}

/** The fingers alone. The page uses them with `bot=1`. */
export function makeKeyPlayer(seed: number): KeyPlayer {
  return new TrainingFingers(seed);
}

/** The commands for these keys: the training keys first, then the change of the held input. The page uses the same order. */
export function keyFrameCommands(frame: KeyFrame, before: InputState, state: GameState): { commands: Command[]; held: InputState } {
  const held = inputFromKeys(frame.keys);
  const training = frame.training.map((code) => trainingKeyCommand(code, frame.keys, state));
  return { commands: [...training, inputCommand(PLAYER, before, held)].filter((c) => c !== null), held };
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
    ...checkFrameData(result.events, moves),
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

type Phase = 'startup' | 'active' | 'recovery';

/** One play of a move, with its measured phases. A phase that a cancel or a reset cut is not there. */
export interface MeasuredMove {
  readonly moveId: string;
  readonly start: number;
  readonly phases: Partial<Record<Phase, number>>;
  /** The frames with a hit of a strike or a rush. */
  readonly hitFrames: number[];
  /** For a move that ends on landing: true when the recovery starts on the tick of the landing. Null before the recovery. */
  recoveryAtLanding: boolean | null;
  /**
   * For a move that waits for its hold: true when the recovery starts right after the last hold tick. Null with no such hold.
   * The hold of "on hit, grab" cuts the active frames, so then `phases` has no active count.
   */
  recoveryAfterHold: boolean | null;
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
  let now: MeasuredMove | null = null;
  let active: number | null = null;
  let recovery: number | null = null;
  let landed: number | null = null;
  /** The last tick of the hit stop of the player. */
  let stopEnd = 0;
  /** The first tick of the hold that the move of the player waits for. */
  let held: number | null = null;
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
        const move = byId.get(String(detail.moveId));
        // A projectile and a beam give no hit stop to their owner. `checkHolds` checks the hits of a hold.
        if (detail.attacker !== PLAYER || !move || move.projectile || move.beam || detail.hold === true) break;
        if (now?.moveId === move.id) now.hitFrames.push(played(now.start, time) + 1);
        pause(time, Number(detail.hitStop));
        stopEnd = time + Number(detail.hitStop);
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
        now = { moveId: String(detail.moveId), start: time, phases: {}, hitFrames: [], recoveryAtLanding: null, recoveryAfterHold: null };
        out.push(now);
        held = null;
        active = null;
        recovery = null;
        break;
      case 'move_active':
        if (!isPlayer || !now) break;
        active = time;
        now.phases.startup = played(now.start, time);
        break;
      case 'move_recovery':
        if (!isPlayer || !now) break;
        recovery = time;
        if (held !== null) now.recoveryAfterHold = played(held, time) === 1;
        if (byId.get(now.moveId)?.endsOnLanding) now.recoveryAtLanding = landed === time;
        else if (active !== null && !(held !== null && now.hitFrames.length > 0)) now.phases.active = played(active, time);
        break;
      case 'move_ended':
        if (!isPlayer || !now) break;
        // The move ends on the tick of its last recovery frame.
        if (recovery !== null && detail.reason !== 'cancel') now.phases.recovery = played(recovery, time) + 1;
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
    for (const phase of phases) {
      if (mine.every((p) => p.phases[phase] === undefined)) failures.push(`${m.id}: nothing measured the ${phase}`);
    }
    for (const p of mine) {
      const at = `${m.id} at tick ${p.start}`;
      for (const phase of phases) {
        const ticks = p.phases[phase];
        if (ticks !== undefined && ticks !== m[phase]) failures.push(`${at}: the measured ${phase} is ${ticks} ticks, the data has ${m[phase]}`);
      }
      for (const frame of p.hitFrames) {
        if (frame <= m.startup || frame > m.startup + m.active) failures.push(`${at}: the hit on frame ${frame} is not in the active frames`);
      }
      if (p.recoveryAtLanding === false) failures.push(`${at}: the recovery did not start at the landing`);
      if (p.recoveryAfterHold === false) failures.push(`${at}: the recovery did not start after the hold`);
    }
  }
  return failures;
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
