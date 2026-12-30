// The easy inputs of a fighter with the input mode `easy` (docs/styles/EASY.md). Two attack buttons and a stick direction start a
// special or a hyper (section 5). Repeated presses go through the auto list (section 6).
// The chords are data of the rules, and the moves are data of the style.

import type { Button, EasyPart, EasySlot, Move } from '../content/schema.ts';
import { ATTACK_BUTTONS, type FighterState, type GameState, type InputState, type StepContext } from './contracts/types.ts';
import { freshPresses } from './input.ts';

/** The chords in their order: when the presses fit two of them, the first one whose move can start gives the move. */
const CHORDS = ['hyper', 'special', 'special2'] as const;

/** One way to give the input of a move. `easy` is the chord, or `auto` for a step of the auto list, or null for the manual input. */
export interface InputWay {
  readonly input: Move['input'];
  readonly easy: (typeof CHORDS)[number] | 'auto' | null;
}

/** The move that a chord names now, and the input that starts it. */
export interface EasyWay {
  readonly id: string;
  readonly way: InputWay;
}

/** The easy table of the style for the stance of now. Undefined: the fighter has no easy input. */
function easyPart(f: FighterState, ctx: StepContext): EasyPart | undefined {
  const table = f.inputMode === 'easy' ? ctx.styleById.get(f.styleId)?.easy : undefined;
  return f.grounded ? table?.ground : table?.air;
}

/** The slot of a stick direction. It does not read the facing. */
function slotOf({ x, z }: Pick<InputState, 'x' | 'z'>): EasySlot {
  if (x !== 0) return 'side';
  if (z === 0) return 'neutral';
  return z < 0 ? 'up' : 'down';
}

/** The stick at the tick of the newest press of these buttons. A press can wait in the buffer, and the stick can move after it. */
function stickAtPress(f: FighterState, buttons: readonly Button[]): Pick<InputState, 'x' | 'z'> {
  const { history, held, presses } = f.input;
  const press = presses.findLast((p) => buttons.includes(p.button));
  return (press && history.findLast((s) => s.tick <= press.tick)) ?? held;
}

/** The easy inputs that the fighter has now, in the order of the chords: one for each chord at most. The caller checks the presses. */
export function easyWays(f: FighterState, ctx: StepContext): readonly EasyWay[] {
  const part = easyPart(f, ctx);
  if (!part) return [];
  return CHORDS.flatMap((easy) => {
    const buttons = ctx.content.rules.easy[easy];
    const id = part[easy]?.[slotOf(stickAtPress(f, buttons))] ?? part[easy]?.neutral;
    return id === undefined ? [] : [{ id, way: { input: { motion: 'none', buttons: [...buttons] }, easy } }];
  });
}

/**
 * The chord buttons that wait for the other button of a chord. While a move plays, a press of a chord button starts no normal,
 * no command move and no auto step before it is `multiPressTicks` ticks old. The age counts each tick, also a tick of a hit stop.
 * A button of two chords waits when one of them has a move. A button does not wait when the table names no move for its chords in
 * the stance of now: the other button would start nothing.
 */
export function waitingButtons(state: GameState, f: FighterState, ctx: StepContext): readonly Button[] {
  const part = f.status === 'move' ? easyPart(f, ctx) : undefined;
  if (!part) return [];
  const { easy, input } = ctx.content.rules;
  // A map with an entry has the slot `neutral` (rule 4 of the content check).
  return CHORDS.filter((chord) => part[chord]?.neutral !== undefined).flatMap((chord) => easy[chord]).filter((button) => {
    const fresh = f.input.presses.filter((p) => !p.used && p.button === button);
    return fresh.length > 0 && fresh.every((p) => state.tick - p.tick < input.multiPressTicks);
  });
}

/**
 * The entry of the auto list after the move that plays, and the attack button that asks for it: the oldest fresh press that does
 * not wait for its chord. The entry is a move id or the word `jump`. The caller checks the cancel rules.
 * Undefined: no such press, no move plays, the move is not in the list of the stance of now, or it is the last entry.
 */
export function autoStep(state: GameState, f: FighterState, ctx: StepContext): { entry: string; button: Button } | undefined {
  const auto = easyPart(f, ctx)?.auto;
  if (!auto || !f.move) return undefined;
  const at = auto.indexOf(f.move.moveId);
  const entry = at < 0 ? undefined : auto[at + 1];
  if (entry === undefined) return undefined;
  const waiting = waitingButtons(state, f, ctx);
  const button = freshPresses(f.input).find((b) => ATTACK_BUTTONS.includes(b) && !waiting.includes(b));
  return button && { entry, button };
}
