// Inputs: the held state, the history, the press buffer and the motion reader (GDD, sections 4 and 7).
// The signatures are part of the M2 contract.

import type { Button, Motion } from '../content/schema.ts';
import type { GameEvent } from './contracts/events.ts';
import {
  BUTTON_ORDER,
  type Command, type Facing, type FighterInput, type FighterState, type GameState, type InputSample, type Sign, type StepContext,
} from './contracts/types.ts';

type InputCommand = Extract<Command, { kind: 'input' }>;

/** A stick direction relative to the facing. z = 1 is "down". */
interface Direction {
  readonly fwd: Sign;
  readonly z: Sign;
}

const DOWN: Direction = { fwd: 0, z: 1 };
const DOWN_FORWARD: Direction = { fwd: 1, z: 1 };
const FORWARD: Direction = { fwd: 1, z: 0 };
const DOWN_BACK: Direction = { fwd: -1, z: 1 };
const BACK: Direction = { fwd: -1, z: 0 };

const QCF: readonly Direction[] = [DOWN, DOWN_FORWARD, FORWARD];
const QCB: readonly Direction[] = [DOWN, DOWN_BACK, BACK];
const RISE: readonly Direction[] = [FORWARD, DOWN, DOWN_FORWARD];
const QCF_QCF: readonly Direction[] = [...QCF, ...QCF];

/** A stick direction as the player holds it, not relative to the facing. */
interface StickPlace {
  readonly x: Sign;
  readonly z: Sign;
}

/** The four main directions in turn order: right, down, left, up. */
const TURN: readonly StickPlace[] = [{ x: 1, z: 0 }, { x: 0, z: 1 }, { x: -1, z: 0 }, { x: 0, z: -1 }];
/** Each full turn: the two ways, and the four starts of each way. */
const FULL_TURNS: readonly (readonly StickPlace[])[] = [TURN, [...TURN].reverse()]
  .flatMap((way) => way.map((_, start) => [...way.slice(start), ...way.slice(0, start)]));

/** `x` relative to the facing. It never gives -0. */
function relativeX(x: Sign, facing: Facing): Sign {
  if (x === 0) return 0;
  return x === facing ? 1 : -1;
}

function isDirection(sample: InputSample, direction: Direction): boolean {
  return sample.fwd === direction.fwd && sample.z === direction.z;
}

function isPlace(sample: InputSample, place: StickPlace): boolean {
  return sample.x === place.x && sample.z === place.z;
}

function trimHistory(input: FighterInput, size: number): void {
  if (input.history.length > size) input.history.splice(0, input.history.length - size);
}

/** The `input` command: the new held state of a fighter. Adds a history sample and one press for each new button. */
export function inputCommand(state: GameState, f: FighterState, command: InputCommand, ctx: StepContext, _events: GameEvent[]): void {
  const { x, z, buttons } = command;
  const { input } = f;
  const before = input.held;
  if (before.x === x && before.z === z && before.buttons === buttons) return;
  input.held = { x, z, buttons };
  input.history.push({ x, z, buttons, tick: state.tick, fwd: relativeX(x, f.facing) });
  trimHistory(input, ctx.content.rules.input.historySize);
  const added = buttons & ~before.buttons;
  BUTTON_ORDER.forEach((button, bit) => {
    if (added & (1 << bit)) input.presses.push({ button, tick: state.tick, used: false });
  });
}

/** Each tick: drop the presses that are older than `rules.input.bufferTicks`, and keep the history at `historySize`. */
export function inputTick(state: GameState, f: FighterState, ctx: StepContext, _events: GameEvent[]): void {
  const { bufferTicks, historySize } = ctx.content.rules.input;
  f.input.presses = f.input.presses.filter((p) => state.tick - p.tick <= bufferTicks);
  trimHistory(f.input, historySize);
}

/** True: the button is held now. */
export function isHeld(input: FighterInput, button: Button): boolean {
  return (input.held.buttons & (1 << BUTTON_ORDER.indexOf(button))) !== 0;
}

/**
 * True: the steps are a subsequence of the history, each one at most `stepTicks` after the one before it,
 * and the last one at most `motionButtonTicks` before `tick`. `fits` tells if a sample is a step.
 * The stick can stay at the first step for any time: the time to the second step counts from the end of that hold.
 * The time after each later step counts from the tick at which the stick came to it.
 */
function stepsDone<Step extends object>(
  history: readonly InputSample[], steps: readonly Step[], fits: (sample: InputSample, step: Step) => boolean,
  stepTicks: number, tick: number, ctx: StepContext,
): boolean {
  const { motionButtonTicks } = ctx.content.rules.input;
  // lastTick[i]: the newest tick at which the steps 0 to i were done in time, or null.
  // The newest one is always the best start for the next step.
  const lastTick: (number | null)[] = steps.map(() => null);
  let hold: InputSample | null = null; // The newest sample of the first step, while the stick stays there.
  for (const sample of history) {
    // A new button does not end the hold. A change of the stick ends it, and the tick before was its last tick.
    if (hold && !isPlace(sample, hold)) {
      lastTick[0] = Math.max(hold.tick, sample.tick - 1);
      hold = null;
    }
    // From the last step to the first, so one sample is never two steps.
    for (let i = steps.length - 1; i >= 0; i--) {
      const step = steps[i];
      if (!step || !fits(sample, step)) continue;
      const before = i === 0 ? sample.tick : (lastTick[i - 1] ?? null);
      // The one check of the time between two steps, for each motion that has steps.
      if (before !== null && sample.tick - before <= stepTicks) lastTick[i] = sample.tick;
      if (i === 0) hold = sample;
    }
  }
  const end = lastTick.at(-1) ?? null;
  return end !== null && tick - end <= motionButtonTicks;
}

/** `stepsDone` for a motion that is relative to the facing. */
function directionsDone(history: readonly InputSample[], steps: readonly Direction[], tick: number, ctx: StepContext): boolean {
  return stepsDone(history, steps, isDirection, ctx.content.rules.input.motionStepTicks, tick, ctx);
}

/** True: the stick made one full turn, from one of the four main directions and one of the two ways. */
function fullTurnDone(history: readonly InputSample[], tick: number, ctx: StepContext): boolean {
  const { circleStepTicks } = ctx.content.rules.input;
  return FULL_TURNS.some((turn) => stepsDone(history, turn, isPlace, circleStepTicks, tick, ctx));
}

/** True: back was held for `chargeTicks` without a break, then forward came in time. */
function chargeDone(history: readonly InputSample[], tick: number, ctx: StepContext): boolean {
  const { chargeTicks, motionStepTicks, motionButtonTicks } = ctx.content.rules.input;
  let back: InputSample | null = null; // The start of the back hold that continues now.
  let chargeEnd: number | null = null; // The tick when the newest full charge ended.
  let forwardTick: number | null = null; // The newest forward that came in time after a full charge.
  for (const sample of history) {
    // A new button does not break the hold. A change of the stick breaks it.
    if (back && isDirection(sample, BACK) && sample.x === back.x) continue;
    if (back && sample.tick - back.tick >= chargeTicks) chargeEnd = sample.tick;
    back = isDirection(sample, BACK) ? sample : null;
    if (chargeEnd !== null && isDirection(sample, FORWARD) && sample.tick - chargeEnd <= motionStepTicks) forwardTick = sample.tick;
  }
  return forwardTick !== null && tick - forwardTick <= motionButtonTicks;
}

/**
 * True: the history ends with this motion at `tick`, inside the time rules of `rules.input`.
 * It reads `fwd` and `z` of the samples, so the result is the same for both facings. `full` reads `x` and `z`: the mirror of a
 * turn is a turn too, and the fighter can turn in the motion.
 * `forward` reads the newest sample. A button press adds a sample, so `fwd` uses the facing at that press or later.
 */
export function motionDone(input: FighterInput, motion: Motion, tick: number, ctx: StepContext): boolean {
  switch (motion) {
    case 'none': return true;
    case 'forward': return input.history.at(-1)?.fwd === 1;
    case 'qcf': return directionsDone(input.history, QCF, tick, ctx);
    case 'qcb': return directionsDone(input.history, QCB, tick, ctx);
    case 'rise': return directionsDone(input.history, RISE, tick, ctx);
    case 'qcf-qcf': return directionsDone(input.history, QCF_QCF, tick, ctx);
    case 'charge': return chargeDone(input.history, tick, ctx);
    case 'full': return fullTurnDone(input.history, tick, ctx);
  }
}

/** The presses that no move used yet, the oldest first. */
export function freshPresses(input: FighterInput): readonly Button[] {
  return input.presses.filter((p) => !p.used).map((p) => p.button);
}

/** Marks the presses of these buttons as used. */
export function usePresses(input: FighterInput, buttons: readonly Button[]): void {
  for (const press of input.presses) {
    if (buttons.includes(press.button)) press.used = true;
  }
}
