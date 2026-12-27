// Inputs: the held state, the history, the press buffer and the motion reader (GDD, sections 4 and 7).
// Task 0101 fills this file in. The signatures are part of the M2 contract.

import type { Button, Motion } from '../content/schema.ts';
import type { GameEvent } from './contracts/events.ts';
import type { Command, FighterInput, FighterState, GameState, StepContext } from './contracts/types.ts';

type InputCommand = Extract<Command, { kind: 'input' }>;

/** The `input` command: the new held state of a fighter. Adds a history sample and one press for each new button. */
export function inputCommand(_state: GameState, _f: FighterState, _command: InputCommand, _ctx: StepContext, _events: GameEvent[]): void {
  // Task 0101.
}

/** Each tick: drop the presses that are older than `rules.input.bufferTicks`, and keep the history at `historySize`. */
export function inputTick(_state: GameState, _f: FighterState, _ctx: StepContext, _events: GameEvent[]): void {
  // Task 0101.
}

/** True: the button is held now. */
export function isHeld(_input: FighterInput, _button: Button): boolean {
  return false; // Task 0101.
}

/**
 * True: the history ends with this motion at `tick`, inside the time rules of `rules.input`.
 * It reads `fwd` and `z` of the samples, so the result is the same for both facings.
 */
export function motionDone(_input: FighterInput, _motion: Motion, _tick: number, _ctx: StepContext): boolean {
  return false; // Task 0101.
}

/** The presses that no move used yet, the oldest first. */
export function freshPresses(_input: FighterInput): readonly Button[] {
  return []; // Task 0101.
}

/** Marks the presses of these buttons as used. */
export function usePresses(_input: FighterInput, _buttons: readonly Button[]): void {
  // Task 0101.
}
