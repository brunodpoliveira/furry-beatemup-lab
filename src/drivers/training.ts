// The structural driver of the training room (milestone M2) and the check of its scenario.
// The bot reads the whole state to time its inputs, but it sends only `input` and training commands.
// It finds its moves in the content data, so a new move of the style gets its turn with no change here.

import type { Button, FighterMass, Motion, Move } from '../content/schema.ts';
import {
  bodyScale, BUTTON_ORDER, createRng, DUMMY, isFree, massScale, movementOf, mulPermille, nextInt, planeOf, PLAYER, pushBox,
  type Command, type FighterState, type GameEvent, type GameState, type RngState, type Sign, type StepContext,
} from '../core/index.ts';
import type { Driver } from './driver.ts';
import {
  CHAIN, chainEnds, comboHypers, freeStarts, fullForm, hypersThatFit, isFollow, isPart, seriesOf, shortForm, waysInto, withoutParts,
} from './combos.ts';
import { AIR_COMBO, checkCannotNames, GROUND_COMBO, hitOf, LONG_CHAIN, need, SHORT_HYPER, type CannotDo } from './holds.ts';
import { STATUS_CAP } from './keys.ts';
import { grabRange, hitSpans, isInSpans, type Span } from './reach.ts';
import type { SimResult } from './sim.ts';

/** Keeps the numbers of the driver apart from the numbers of the core, which starts from the same seed. */
const SEED_SALT = 0x7a41_0108;
/** The longest wait for one thing. After it the bot goes on, and the check of the scenario finds what is missing. */
const WAIT_CAP = 400;
/** The player stands this far inside the reach of a move. */
const REACH_MARGIN = 1500;
/** The farthest start of a projectile or a beam. The walk to it is longer than the time of a double tap. */
const FAR_START = 14000;
/** The plan of a flow looks at one start distance for each step of this size. */
const FLOW_STEP = 500;
/** The real distance in a flow can differ this much from the plan. */
const FLOW_MARGIN = 500;

type Range = readonly [min: number, max: number];
/** One script step gives the commands of one tick. The bot sees the next state after each `yield`. */
export type Script<T = void> = Generator<readonly Command[], T, void>;

interface MotionPlan {
  /** Stick directions relative to the facing: [forward, depth]. */
  readonly steps: readonly (readonly [Sign, Sign])[];
  /** Ticks for each step, for a fighter that is free. A slow double forward does not start a dash. */
  readonly gap: Range;
  /** Hold guard: the facing stays, and the walk is slow. */
  readonly lock?: boolean;
}

const MOTION_PLANS: Readonly<Record<Motion, MotionPlan>> = {
  none: { steps: [], gap: [1, 1] },
  forward: { steps: [[1, 0]], gap: [1, 3] },
  qcf: { steps: [[0, 1], [1, 1], [1, 0]], gap: [2, 4] },
  qcb: { steps: [[0, 1], [-1, 1], [-1, 0]], gap: [2, 4], lock: true },
  rise: { steps: [[1, 0], [0, 1], [1, 1]], gap: [7, 8] },
  // With the lock, no dash can start.
  'qcf-qcf': { steps: [[0, 1], [1, 1], [1, 0], [0, 1], [1, 1], [1, 0]], gap: [2, 4], lock: true },
  charge: { steps: [[-1, 0], [1, 0]], gap: [41, 44], lock: true },
  // Only the four main directions. The key driver does the turn through the diagonals.
  full: { steps: [[1, 0], [0, 1], [-1, 0], [0, -1]], gap: [2, 4], lock: true },
};
/** Ticks for each step of a motion inside a combo. No dash can start there. */
const COMBO_GAP: Range = [2, 3];

function mask(buttons: readonly Button[]): number {
  return buttons.reduce((bits, b) => bits | (1 << BUTTON_ORDER.indexOf(b)), 0);
}

/** An air normal has a jump cancel too, but it is no launcher. */
export function hasLaunch(m: Move): boolean {
  return m.stance === 'ground' && m.cancels.some((c) => c.into === 'jump');
}

/** The distance along the stage between the two fighters when their push boxes touch. */
export function contactOf(state: GameState, ctx: StepContext): { x: number } {
  return { x: state.fighters.map((f) => pushBox(f, ctx)).reduce((sum, b) => sum + b.x1 - b.x0, 0) >> 1 };
}

/** The numbers of the planes next to the plane of this fighter: two for the middle plane, and one for each other plane. */
export function planesBeside(f: FighterState, ctx: StepContext): number[] {
  const plane = planeOf(f.pos.z, ctx);
  return [plane - 1, plane + 1].filter((n) => ctx.content.rules.planes.zTmm[n] !== undefined);
}

function must<T>(value: T | undefined, what: string): T {
  if (value === undefined) throw new Error(`the training driver needs ${what}`);
  return value;
}

/**
 * True: a fighter with this mass data and these points can start the move. It is at the step that the move needs, and it has the points
 * that the move costs. The core has the same rule. A bot asks this when it picks a move, with the points of that moment.
 */
export function hasMassFor({ mass: needs }: Move, mass: FighterMass | undefined, points: number): boolean {
  if (!needs) return true;
  const step = Math.max(1, (mass?.steps ?? []).filter((s) => s.from <= points).length);
  return step >= (needs.minStep ?? 1) && points >= (needs.cost ?? 0);
}

/** A flow that ends with a follow move: the moves before it, and the distances to the dummy from which the player can start the flow. */
export interface FlowPlan {
  readonly way: readonly Move[];
  readonly distances: readonly number[];
}

/**
 * The flows of the player into the follow move `m`, in front of a standing dummy. From each distance of a plan, each move of the flow
 * reaches the dummy, also after the steps and the pushes of the moves before it. `moves` are the moves that the player can start now.
 * `walksOf` gives the shortest and the longest way that the player walks in the input of a move, before the move starts.
 */
export function flowPlans(
  m: Move, moves: readonly Move[], state: GameState, ctx: StepContext, walksOf: (m: Move) => readonly number[],
): FlowPlan[] {
  const [player, dummy] = [must(state.fighters[PLAYER], 'a player'), must(state.fighters[DUMMY], 'a dummy')];
  const { stand } = must(ctx.fighterById.get(dummy.fighterId), 'the data of the dummy').boxes;
  const [scalePermille, grabScalePermille, dummyScale] = [bodyScale(player, ctx), massScale(player, ctx), bodyScale(dummy, ctx)];
  const body = { halfW: mulPermille(stand.w, dummyScale) >> 1, h: mulPermille(stand.h, dummyScale) };
  const start = { scalePermille, grabScalePermille, gravity: movementOf(player, ctx).gravity, y: 0, speedY: 0 };
  const { friction } = movementOf(dummy, ctx);
  const contact = contactOf(state, ctx).x;
  const known = new Map<Move, Span[]>();
  const reaches = (x: Move, at: number): boolean => {
    const spans = known.get(x) ?? hitSpans(x, start, body);
    known.set(x, spans);
    return [at - FLOW_MARGIN, at + FLOW_MARGIN].every((d) => isInSpans(spans, Math.max(contact, d)));
  };
  /** The distance after a move that hit: its steps bring the player nearer, and then its hits push the dummy away. */
  const after = (x: Move, at: number): number => {
    const steps = x.selfMotion.reduce((sum, s) => sum + s.vx * (s.toFrame - s.fromFrame + 1), 0);
    const pushes = x.hits.filter((h) => h.box.x + h.box.w > 0).reduce((sum, h) => sum + Math.floor((h.push * h.push) / (2 * friction)), 0);
    return Math.max(contact, at - steps) + pushes;
  };
  const works = (way: readonly Move[], distance: number): boolean => walksOf(way[0] ?? m).every((walk) => {
    let at = Math.max(contact, distance - walk);
    return [...way, m].every((x) => {
      const isIn = reaches(x, at);
      at = after(x, at);
      return isIn;
    });
  });
  const near = contact + 300;
  const all = Array.from({ length: Math.max(0, Math.floor((FAR_START - near) / FLOW_STEP) + 1) }, (_, i) => near + i * FLOW_STEP);
  return waysInto(m, moves).map((way) => ({ way, distances: all.filter((d) => works(way, d)) })).filter((plan) => plan.distances.length > 0);
}

/** True: the fighter is in the form that this follow move needs. */
export function isInFormFor(f: FighterState, m: Move, ctx: StepContext): boolean {
  const form = ctx.styleById.get(f.styleId)?.forms?.[f.form];
  return form !== undefined && form.id === m.form?.needs;
}

/** The parts of the training script that the moves of a style can do. A style with no moves has none of them. */
export function partsFor(all: readonly Move[]): { projectile: boolean; back: boolean; throw: boolean; groundCombo: boolean; airCombo: boolean } {
  const moves = freeStarts(all);
  const has = (test: (m: Move) => boolean): boolean => moves.some(test);
  const normals = (stance: Move['stance']): number => moves.filter((m) => m.group === 'normal' && m.stance === stance).length;
  const projectile = has((m) => m.type === 'projectile');
  const back = has((m) => m.input.motion === 'qcb');
  return {
    projectile, back,
    throw: has((m) => m.type === 'grab'),
    groundCombo: normals('ground') >= 3 && (projectile || back) && has((m) => m.group === 'hyper'),
    airCombo: has(hasLaunch) && normals('air') >= 2,
  };
}

/** The structural bot. A scenario with another script takes its helpers (`roster.ts`). */
export class TrainingBot implements Driver {
  readonly name: string = 'training';
  readonly structural = true;
  private readonly rng: RngState;
  private script: Script | null = null;
  protected state!: GameState;
  protected ctx!: StepContext;

  constructor(seed: number) {
    this.rng = createRng((seed ^ SEED_SALT) >>> 0);
  }

  commands(state: GameState, ctx: StepContext): readonly Command[] {
    this.state = state;
    this.ctx = ctx;
    this.script ??= this.run();
    const next = this.script.next();
    return next.done ? [] : next.value;
  }

  // --- the script ---------------------------------------------------------------------------------------------

  protected *run(): Script {
    const can = partsFor(this.moves());
    const full = can.groundCombo ? fullForm(this.allMoves(), this.ctx.content.rules, STATUS_CAP) : null;
    // The mass can change after this. So each part looks at the mass again when it picks its moves.
    const parts: (() => Script)[] = [
      ...withoutParts(this.styleMoves()).map((m) => () => this.soloPart(m)),
      ...(can.projectile ? [() => this.leftOneOf((m) => m.type === 'projectile')] : []),
      ...(can.back ? [() => this.leftOneOf((m) => m.input.motion === 'qcb')] : []),
      ...(can.throw ? [() => this.guardThrowPart()] : []),
      ...(full ? [() => this.groundComboPart()] : can.groundCombo ? [() => this.splitComboPart()] : []),
      ...(can.airCombo ? [() => this.airComboPart()] : []),
    ];
    for (const part of this.shuffle(parts)) {
      yield* part();
      yield* this.settle();
    }
  }

  /** One move on the standing dummy, from the start points. With too little mass for the move, the part ends after its reset. */
  protected *soloPart(m: Move): Script {
    yield* this.reset();
    if (!this.canStart(m)) return;
    if (m.meterCost > 0) yield [{ kind: 'set-meter-mode', mode: 'refill' }];
    if (isFollow(m)) {
      yield* this.flow(m);
    } else {
      yield* this.walkTo(this.startDistance(m));
      yield* this.solo(m);
    }
    if (m.meterCost > 0) yield [{ kind: 'set-meter-mode', mode: 'normal' }];
  }

  /** A follow move: first the moves that give its form, and then its own input in the form. */
  private *flow(m: Move): Script {
    const { walkSpeedX } = movementOf(this.player, this.ctx);
    const walksOf = (x: Move): number[] => {
      const { steps, gap, lock } = MOTION_PLANS[x.input.motion];
      const ahead = lock ? 0 : steps.filter(([forward]) => forward > 0).length;
      return [0, ahead * gap[1] * walkSpeedX];
    };
    const plans = flowPlans(m, this.allMoves(), this.state, this.ctx, walksOf);
    if (plans.length === 0) return;
    const { way, distances } = this.pick(plans);
    yield* this.walkTo(this.pick(distances));
    for (const x of [...way, m]) {
      if (isFollow(x)) yield* this.until(() => isInFormFor(this.player, x, this.ctx));
      // A grab does not take a target in a stun.
      if (x.type === 'grab') yield* this.until(() => isFree(this.dummy) || !isInFormFor(this.player, x, this.ctx));
      yield* this.input(x);
    }
    yield* this.settle();
  }

  /** `leftPart` with one of the moves of this kind that the player has the mass for now. */
  private *leftOneOf(isKind: (m: Move) => boolean): Script {
    const moves = this.moves().filter(isKind);
    if (moves.length > 0) yield* this.leftPart(this.pick(moves));
  }

  /** One move from the other side of the dummy, so the fighter faces left. The reset can take the mass that the move needs. */
  protected *leftPart(m: Move): Script {
    yield* this.reset();
    if (!this.canStart(m)) return;
    if (m.meterCost > 0) yield [{ kind: 'set-meter-mode', mode: 'refill' }];
    const distance = this.startDistance(m);
    // The push boxes stop a walk through the dummy, so the bot passes it on another plane.
    const { dashTapTicks } = movementOf(this.player, this.ctx);
    yield* this.changePlane(this.pick(planesBeside(this.dummy, this.ctx)));
    yield* this.hold(1, 0, []);
    yield* this.until(() => this.player.pos.x - this.dummy.pos.x >= distance);
    yield* this.changePlane(planeOf(this.dummy.pos.z, this.ctx));
    yield* this.hold(-1, 0, [], 2);
    // The turn is a tap. The motion must not make a double tap with it.
    yield* this.hold(0, 0, [], dashTapTicks + this.int(1, 4));
    yield* this.solo(m);
    if (m.meterCost > 0) yield [{ kind: 'set-meter-mode', mode: 'normal' }];
  }

  /** The throw beats the guard. */
  protected *guardThrowPart(): Script {
    // The first grab, when it needs no meter and takes a target on the ground. If not, the throw of the two buttons.
    const grabs = this.moves().filter((x) => x.type === 'grab');
    const fits = (x: Move): boolean => x.meterCost === 0 && x.grab?.targets !== 'air';
    const m = grabs.slice(0, 1).find(fits) ?? grabs.find((x) => x.group === 'throw' && fits(x)) ?? grabs.find(fits) ?? grabs[0];
    yield* this.reset();
    if (!m || !this.canStart(m)) return;
    yield [{ kind: 'set-dummy-mode', mode: 'guard-all' }, { kind: 'set-dummy-height', height: 'match' }];
    yield* this.walkTo(this.startDistance(m));
    yield* this.solo(m);
    yield [{ kind: 'set-dummy-mode', mode: 'stand' }, { kind: 'set-dummy-height', height: 'stand' }];
  }

  /** A chain of 3 or 4 normals, a special, then the first hyper that fits under the cap. */
  protected *groundComboPart(): Script {
    const { rules } = this.ctx.content;
    // A form that fits. With less mass than at the start of the script, there can be none.
    const quickest = fullForm(this.allMoves(), rules, STATUS_CAP);
    if (!quickest) return;
    const moves = this.moves();
    const normals = this.normals('ground');
    const early = normals.filter((m) => m.strength !== 'heavy');
    const picked = this.pick(moves.filter((m) => m.group === 'special' && (m.type === 'projectile' || m.input.motion === 'qcb')));
    // A special of the air can have the input of a ground special. On the ground its input starts the other one.
    const special = moves.find((m) => m.group === 'special' && m.stance === 'ground' && m.input.motion === picked.input.motion
      && m.input.buttons.join() === picked.input.buttons.join()) ?? picked;
    // The slow projectile needs the long hit stun of a heavy normal. The tail needs the short push of the others.
    const chain = special.type === 'projectile'
      ? [...this.pickInOrder(early, 2), this.pick(normals.filter((m) => m.strength === 'heavy'))]
      : this.pickInOrder(early, this.int(3, early.length));

    const hypers = hypersThatFit([...chain, special], this.allMoves(), rules, STATUS_CAP);
    const form = hypers.length > 0 ? { chain, special, hypers } : fullForm(this.allMoves(), rules, STATUS_CAP, [special]) ?? quickest;
    yield* this.groundCombo(form.chain, form.special, form.hypers);
  }

  /** The two parts of the ground combo, for a style with a full combo that is longer than the cap of the judge. */
  protected *splitComboPart(): Script {
    const moves = this.moves();
    const ends = chainEnds(moves);
    if (ends.length > 0) {
      const { normal, special } = this.pick(ends);
      const early = this.normals('ground').filter((m) => m.strength !== 'heavy');
      yield* this.groundCombo([...this.pickInOrder(early, CHAIN - 1), normal], special, []);
      yield* this.settle();
    }
    // This bot has no plan for a charge in a chain. The key driver has one (`chargedChain`).
    const short = shortForm(this.allMoves().filter((m) => m.input.motion !== 'charge'), this.ctx.content.rules, STATUS_CAP);
    if (short) yield* this.groundCombo(short.normals, short.special, short.hypers);
  }

  /**
   * A projectile hits only after its startup, and the motion of the next move stays valid for a short time.
   * So the motion starts when its quickest form ends on the first active frame, or later.
   */
  private *untilMotionFits(special: Move, next: Move): Script {
    const steps = MOTION_PLANS[next.input.motion].steps.length;
    const frame = special.startup + 1 - Math.max(steps - 1, 0) * COMBO_GAP[0];
    yield* this.until(() => this.player.move?.moveId === special.id && this.player.move.frame >= frame);
  }

  /** A chain, then a special, then one of the hypers. A part with no special or no hyper is shorter. */
  private *groundCombo(chain: readonly Move[], special: Move | null, hypers: readonly Move[]): Script {
    yield* this.reset();
    // The reset can take the mass that a move of the combo needs.
    if (![...chain, ...(special ? [special] : []), ...hypers].every((m) => this.canStart(m))) return;
    yield [{ kind: 'set-meter-mode', mode: 'refill' }];
    yield* this.walkTo(contactOf(this.state, this.ctx).x + this.int(200, 700));
    for (const [i, m] of chain.entries()) {
      if (i > 0) yield* this.untilCancel();
      yield* this.press(m.input.buttons);
      yield* this.untilHit(m);
    }
    if (special) {
      yield* this.input(special, { gap: COMBO_GAP, ready: () => this.untilCancel() });
      // A projectile gives no hit stop to its owner, so the motion of the hyper starts before the hit.
      if (special.type === 'projectile' && hypers[0]) yield* this.untilMotionFits(special, hypers[0]);
      if (special.type !== 'projectile') yield* this.untilHit(special);
    }
    if (hypers.length > 0) yield* this.input(this.pick(hypers), { gap: COMBO_GAP, ready: () => (special ? this.untilHit(special) : this.untilCancel()) });
    yield* this.settle();
    yield [{ kind: 'set-meter-mode', mode: 'normal' }];
  }

  /** The launcher, a jump cancel, then 2 or 3 air normals. */
  protected *airComboPart(): Script {
    if (!partsFor(this.moves()).airCombo) return;
    const launcher = must(this.moves().find(hasLaunch), 'a launcher');
    const jumpFrom = must(launcher.cancels.find((c) => c.into === 'jump'), 'a jump cancel').fromFrame;
    const air = this.normals('air').filter((m) => m.strength !== 'heavy');
    const chain = this.pickInOrder(air, this.int(2, 3));

    yield* this.reset();
    if (![launcher, ...chain].every((m) => this.canStart(m))) return;
    yield* this.walkTo(contactOf(this.state, this.ctx).x + this.int(500, 2000));
    yield* this.input(launcher);
    yield* this.untilHit(launcher);
    const early = this.int(0, 4);
    yield* this.until(() => (this.player.move?.frame ?? jumpFrom) >= jumpFrom - early && this.player.hitStop === 0);
    yield* this.press(['jump']);
    yield* this.untilAir();
    for (const [i, m] of chain.entries()) {
      if (i > 0) yield* this.untilCancel();
      yield* this.press(m.input.buttons);
      yield* this.untilHit(m);
    }
  }

  // --- the inputs ---------------------------------------------------------------------------------------------

  /** Both fighters go to the start points. */
  protected *reset(): Script {
    yield [{ kind: 'training-reset', dummyPlace: 'center' }];
    yield* this.wait(this.int(1, 6));
  }

  /** Walks toward the dummy to this distance, then stops. */
  protected *walkTo(distance: number): Script {
    yield* this.hold(this.player.facing, 0, []);
    yield* this.until(() => Math.abs(this.dummy.pos.x - this.player.pos.x) <= distance);
    yield* this.hold(0, 0, [], this.int(3, 8));
  }

  /** Goes to this plane with the plane buttons: one press for each plane on the way. The bot waits for the end of each change. */
  protected *changePlane(to: number): Script {
    const now = (): number => planeOf(this.player.pos.z, this.ctx);
    for (let i = 0; i < this.ctx.content.rules.planes.zTmm.length && now() !== to; i++) {
      yield* this.press([to < now() ? 'plane-back' : 'plane-front']);
      yield* this.until(() => isFree(this.player));
    }
  }

  /** One move with no combo. An air move gets its jump first. The part ends when the result of the move ends. */
  protected *solo(m: Move): Script {
    if (m.stance === 'air') {
      yield* this.press(['jump']);
      const fall = this.int(24, 30);
      yield* this.until(() => this.player.status === 'air' && this.player.statusTicks >= fall);
    }
    yield* this.input(m);
    yield* this.settle();
  }

  /** The motion and the buttons of a move. `ready` waits for the tick of the buttons. */
  protected *input(m: Move, options: { gap?: Range; ready?: () => Script } = {}): Script {
    const plan = MOTION_PLANS[m.input.motion];
    const gap = options.gap ?? plan.gap;
    const lock: readonly Button[] = plan.lock ? ['guard'] : [];
    let x: Sign = 0;
    let z: Sign = 0;
    if (plan.lock) yield* this.hold(0, 0, lock, this.int(2, 4));
    for (const [i, [forward, depth]] of plan.steps.entries()) {
      x = (forward * this.player.facing || 0) as Sign; // Never -0.
      z = depth;
      const last = i === plan.steps.length - 1;
      yield* this.hold(x, z, lock, last ? this.int(1, 3) : this.int(...gap));
    }
    if (options.ready) yield* options.ready();
    yield* this.hold(x, z, [...lock, ...m.input.buttons], this.int(1, 2));
    yield* this.hold(0, 0, []);
  }

  /** Taps buttons with the stick in the middle. */
  protected *press(buttons: readonly Button[]): Script {
    yield* this.hold(0, 0, buttons, this.int(1, 2));
    yield* this.hold(0, 0, []);
  }

  /** Holds this input for `ticks` ticks. The input stays held after them. */
  protected *hold(x: Sign, z: Sign, buttons: readonly Button[], ticks = 1): Script {
    yield [{ kind: 'input', fighter: PLAYER, x, z, buttons: mask(buttons) }];
    yield* this.wait(ticks - 1);
  }

  protected *wait(ticks: number): Script {
    for (let i = 0; i < ticks; i++) yield [];
  }

  protected *until(done: () => boolean): Script {
    for (let i = 0; i < WAIT_CAP && !done(); i++) yield [];
  }

  /** Until the fighter is in the air after a jump press. The rules have the ticks of the jump startup, so no script counts them. */
  protected *untilAir(): Script {
    yield* this.until(() => this.player.status === 'air');
  }

  /** Until the move plays and has a hit. */
  protected *untilHit(m: Move): Script {
    yield* this.until(() => this.player.move?.moveId === m.id && this.player.move.result === 'hit');
  }

  /** Until a press can stay in the buffer for the rest of the hit stop. */
  protected *untilCancel(): Script {
    const early = this.int(0, this.ctx.content.rules.input.bufferTicks - 2);
    yield* this.until(() => this.player.hitStop <= early);
  }

  /** Until both fighters are free on the ground, and no object and no combo is left. */
  protected *settle(): Script {
    yield* this.until(() => bothFree(this.state) && this.state.freeze === 0
      && this.state.projectiles.length === 0 && this.state.beams.length === 0 && this.dummy.combo.hits === 0);
    yield* this.wait(this.int(2, 8));
  }

  // --- what the bot reads -------------------------------------------------------------------------------------

  protected get player(): FighterState {
    return must(this.state.fighters[PLAYER], 'a player');
  }

  protected get dummy(): FighterState {
    return must(this.state.fighters[DUMMY], 'a dummy');
  }

  /** The moves that the inputs of a free player can start with its mass of now. */
  protected moves(): readonly Move[] {
    return freeStarts(this.allMoves());
  }

  /** The moves that the player can start with its mass of now, with the parts of each series. */
  private allMoves(): readonly Move[] {
    return this.styleMoves().filter((m) => this.canStart(m));
  }

  /** Each move of the style of the player, also the moves that need more mass. */
  private styleMoves(): readonly Move[] {
    return must(this.ctx.movesByStyle.get(this.player.styleId), 'a style');
  }

  /** True: the player has the mass for this move now. */
  private canStart(m: Move): boolean {
    return hasMassFor(m, this.ctx.fighterById.get(this.player.fighterId)?.mass, this.player.mass);
  }

  /** The normals of a stance, in the order of the chain. */
  private normals(stance: Move['stance']): readonly Move[] {
    return this.moves()
      .filter((m) => m.group === 'normal' && m.stance === stance)
      .sort((a, b) => (a.chainStep ?? 0) - (b.chainStep ?? 0));
  }

  /** A distance to the dummy where the first hit of the move reaches it. */
  private startDistance(m: Move): number {
    const { stand } = must(this.ctx.fighterById.get(this.dummy.fighterId), 'the data of the dummy').boxes;
    const near = contactOf(this.state, this.ctx).x + 300;
    const box = m.hits[0]?.box;
    const scaled = (width: number, f: FighterState): number => mulPermille(width, bodyScale(f, this.ctx));
    const reach = m.grab?.rangeTmm ? grabRange(m, this.player, this.ctx)
      : box ? scaled(box.x + box.w, this.player) + (scaled(stand.w, this.dummy) >> 1) : FAR_START + REACH_MARGIN;
    return this.int(near, Math.max(near, Math.min(reach - REACH_MARGIN, FAR_START)));
  }

  // --- the seed -----------------------------------------------------------------------------------------------

  protected int(min: number, max: number): number {
    return nextInt(this.rng, min, max);
  }

  protected pick<T>(list: readonly T[]): T {
    return must(list[this.int(0, list.length - 1)], 'a move for each part');
  }

  /** `count` items of the list, in the order of the list. */
  private pickInOrder<T>(list: readonly T[], count: number): T[] {
    const chosen = new Set(this.shuffle(list).slice(0, count));
    return list.filter((item) => chosen.has(item));
  }

  protected shuffle<T>(list: readonly T[]): T[] {
    const left = [...list];
    const out: T[] = [];
    while (left.length > 0) out.push(...left.splice(this.int(0, left.length - 1), 1));
    return out;
  }
}

export function bothFree(state: GameState): boolean {
  return state.fighters.every((f) => f.grounded && (f.status === 'neutral' || f.status === 'guard'));
}

/** A new bot for one run. */
export function makeTrainingDriver(seed: number): Driver {
  return new TrainingBot(seed);
}

// --- the check of the scenario ----------------------------------------------------------------------------------

/** One hit or one grab of the player, with the facing of the player when that move started. */
interface PlayerHit {
  readonly move: Move;
  readonly facing: number;
  readonly dummyMode: string;
}

interface Combo {
  readonly hits: number;
  readonly moves: readonly Move[];
  /** True: the player jumped after the first hit. */
  readonly jumped: boolean;
}

/**
 * The failures of one finished training run, from its events and its final state. `moves` are the moves of the style.
 * `cannot` lists what the data of the style does not permit.
 */
export function checkTraining(result: SimResult, moves: readonly Move[], cannot: readonly CannotDo[] = []): string[] {
  const { events } = result;
  const failures: string[] = checkCannotNames(moves, cannot);
  const { hits, combos } = readFight(events, moves);

  for (const m of moves) {
    if (!events.some((e) => e.name === 'move_started' && isPlayerMove(e, m))) failures.push(`${m.id} did not start`);
    if (m.type === 'self') {
      // A move with no hit and no object: its warp or its buff is its work.
      const works = events.some((e) => (e.name === 'warped' || e.name === 'buff_started') && isPlayerMove(e, m));
      failures.push(...need(hitOf(m), works, `${m.id} did not warp, and it gave no buff`, cannot));
      continue;
    }
    failures.push(...need(hitOf(m), hits.some((h) => h.move === m), `${m.id} did not ${m.grab ? 'grab' : 'hit'}`, cannot));
  }
  failures.push(...checkStartup(events, moves), ...checkSeries(events, moves), ...checkVolleys(events, moves));

  failures.push(...need(GROUND_COMBO, combos.some(isGroundCombo), 'no combo with a chain of 3 normals, a special and the hyper has 5 hits or more', cannot));
  // With an entry for the air combo, `checkTrainingKeys` asks that the full one does not come. This shorter one is then no question.
  if (!cannot.some((c) => c.what === AIR_COMBO) && !combos.some(isAirCombo)) failures.push('no combo with the launcher, a jump and 2 air normals has 3 hits or more');
  const has = (test: (m: Move) => boolean): boolean => moves.some(test);
  if (has((m) => m.type === 'projectile') && !hits.some((h) => h.facing === -1 && h.move.type === 'projectile')) failures.push('no projectile hit with the fighter facing left');
  if (has((m) => m.input.motion === 'qcb') && !hits.some((h) => h.facing === -1 && h.move.input.motion === 'qcb')) failures.push('no back motion hit with the fighter facing left');
  if (!hits.some((h) => h.move.type === 'grab' && h.dummyMode === 'guard-all')) failures.push('no throw of a dummy that guards');

  const rejected = events.filter((e) => e.name === 'command_rejected');
  if (rejected.length > 0) failures.push(`${rejected.length} command_rejected events, the first at tick ${rejected[0]?.time}`);
  if (!bothFree(result.finalState)) {
    failures.push(`the run ends with the fighters in ${result.finalState.fighters.map((f) => f.status).join(' and ')}`);
  }
  return failures;
}

/**
 * With an entry for the ground combo in `cannot`, the scenario asks for its two parts, when the data permits them:
 * the chain with a special, and the hyper after a normal.
 */
export function checkComboParts(result: SimResult, moves: readonly Move[], cannot: readonly CannotDo[]): string[] {
  if (!cannot.some((c) => c.what === GROUND_COMBO)) return [];
  const { combos } = readFight(result.events, moves);
  return [
    ...(chainEnds(moves).length > 0 ? need(LONG_CHAIN, combos.some(isLongChain), 'no combo with a chain of 3 normals and a special', cannot) : []),
    ...(comboHypers(moves).length > 0 ? need(SHORT_HYPER, combos.some(isShortHyper), 'no combo with a ground normal and the hyper', cannot) : []),
  ];
}

function isPlayerMove(e: GameEvent, m: Move): boolean {
  return e.detail.fighter === PLAYER && e.detail.moveId === m.id;
}

/** The hits and the combos of the player. The reset by command drops a combo with no event, so it starts a new one here too. */
function readFight(events: readonly GameEvent[], moves: readonly Move[]): { hits: PlayerHit[]; combos: Combo[] } {
  const byId = new Map(moves.map((m) => [m.id, m]));
  const hits: PlayerHit[] = [];
  const combos: Combo[] = [];
  const startFacing = new Map<unknown, number>();
  let facing = 1;
  let dummyMode = 'stand';
  let open: Move[] = [];
  let jumped = false;
  for (const { name, detail } of events) {
    switch (name) {
      case 'facing_changed':
        if (detail.fighter === PLAYER) facing = Number(detail.facing);
        break;
      case 'training_setting_changed':
        if (detail.setting === 'dummy-mode') dummyMode = String(detail.value);
        break;
      case 'training_reset':
        if (detail.cause !== 'command') break;
        facing = 1;
        open = [];
        jumped = false;
        break;
      case 'move_started':
        if (detail.fighter === PLAYER) startFacing.set(detail.moveId, facing);
        break;
      case 'jumped':
        if (detail.fighter === PLAYER && open.length > 0) jumped = true;
        break;
      case 'hit':
      case 'grab_connected': {
        const move = byId.get(String(detail.moveId));
        if (detail.attacker !== PLAYER || !move) break;
        hits.push({ move, facing: startFacing.get(move.id) ?? facing, dummyMode });
        open.push(move);
        break;
      }
      case 'combo_ended':
        if (detail.target !== DUMMY) break;
        combos.push({ hits: Number(detail.hits), moves: open, jumped });
        open = [];
        jumped = false;
        break;
      default:
    }
  }
  return { hits, combos };
}

/** n: a normal of the ground. s: a special. h: a hyper. x: something else. */
function orderOf(c: Combo): string {
  return c.moves.map((m) => (m.group === 'normal' && m.stance === 'ground' ? 'n' : m.group === 'special' ? 's' : m.group === 'hyper' ? 'h' : 'x')).join('');
}

function normalsIn(c: Combo): number {
  return new Set(c.moves.filter((m) => m.group === 'normal')).size;
}

/** Only normals of the ground, 3 or more different ones, then only specials, then only the hyper. */
function isGroundCombo(c: Combo): boolean {
  return c.hits >= 5 && normalsIn(c) >= 3 && /^n+s+h+$/.test(orderOf(c));
}

function isLongChain(c: Combo): boolean {
  return c.hits >= 4 && normalsIn(c) >= 3 && /^n+s+$/.test(orderOf(c));
}

function isShortHyper(c: Combo): boolean {
  return c.hits >= 3 && /^n+s*h+$/.test(orderOf(c));
}

function isAirCombo(c: Combo): boolean {
  const [first, ...rest] = c.moves;
  return c.hits >= 3 && c.jumped && first !== undefined && hasLaunch(first)
    && rest.filter((m) => m.group === 'normal' && m.stance === 'air').length >= 2;
}

/** Each move with a link plays its whole series one time or more: the link of each part starts the next one, in order. */
function checkSeries(events: readonly GameEvent[], moves: readonly Move[]): string[] {
  const starts = events.filter((e) => e.name === 'move_started' && e.detail.fighter === PLAYER);
  return moves.filter((m) => m.link && !isPart(m)).flatMap((head) => {
    const ids = seriesOf(head, moves).map((m) => m.id);
    const came = starts.some((_, i) => ids.every((id, k) => {
      const start = starts[i + k];
      return start?.detail.moveId === id && (k === 0 || start.detail.linkOf === ids[k - 1]);
    }));
    return came ? [] : [`${head.id}: no play has all its parts in order: ${ids.join(', ')}`];
  });
}

/** Each volley fires all its objects in one play or more, with the gap of the data. */
function checkVolleys(events: readonly GameEvent[], moves: readonly Move[]): string[] {
  return moves.flatMap((m) => {
    const volley = m.projectile?.volley;
    if (!volley) return [];
    const { count, gapTicks } = volley;
    const came = events.some((start, i) => {
      if (start.name !== 'move_started' || !isPlayerMove(start, m)) return false;
      const after = events.slice(i + 1);
      const end = after.findIndex((e) => e.name === 'move_ended' && isPlayerMove(e, m));
      const ticks = (end < 0 ? after : after.slice(0, end))
        .filter((e) => e.name === 'projectile_spawned' && e.detail.owner === PLAYER && e.detail.moveId === m.id).map((e) => e.time);
      return ticks.length === count && ticks.every((t, k) => t === (ticks[0] ?? 0) + k * gapTicks);
    });
    return came ? [] : [`${m.id}: no play fired its ${count} objects, one each ${gapTicks} ticks`];
  });
}

/**
 * The measured startup of each ground move with a fixed length equals its data.
 * A move that a cancel or a replace ended does not count, and a move with a freeze or a hit stop before its active frames does not count.
 */
function checkStartup(events: readonly GameEvent[], moves: readonly Move[]): string[] {
  const failures: string[] = [];
  for (const m of moves) {
    if (m.stance !== 'ground' || m.endsOnLanding) continue;
    let measured = 0;
    for (const [i, start] of events.entries()) {
      if (start.name !== 'move_started' || !isPlayerMove(start, m)) continue;
      const after = events.slice(i + 1);
      const end = after.findIndex((e) => e.name === 'move_ended' && isPlayerMove(e, m));
      if (end >= 0 && ['cancel', 'replace'].includes(String(after[end]?.detail.reason))) continue;
      const active = (end >= 0 ? after.slice(0, end) : after).find((e) => e.name === 'move_active' && isPlayerMove(e, m));
      const until = active?.time ?? start.time + m.startup;
      // A hit of this move before its active frames is no excuse: it is a fault.
      const stopped = events.some((e) => e.time >= start.time && e.time < until
        && (e.name === 'freeze_started' || ((e.name === 'hit' || e.name === 'guarded') && e.detail.moveId !== m.id)));
      if (stopped) continue;
      measured += 1;
      // The first frame of a part of a series plays on the tick after its start.
      const ticks = active ? active.time - start.time - (start.detail.linkOf === undefined ? 0 : 1) : null;
      if (ticks !== m.startup) {
        failures.push(`${m.id} at tick ${start.time}: ${ticks === null ? 'no active frame' : `the startup is ${ticks} ticks`}, the data has ${m.startup}`);
      }
    }
    // The screen freeze of a hyper is always before its active frames, so nobody can measure that one here.
    if (measured === 0 && m.freezeTicks === 0) failures.push(`${m.id}: no start without a cancel, so nothing measured its startup`);
  }
  return failures;
}
