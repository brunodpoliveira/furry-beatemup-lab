// The easy inputs of a fighter with the input mode `easy`: two attack buttons and a stick direction start a special or a hyper
// (docs/styles/EASY.md, section 5). The chords are data of the rules, and the moves are data of the style.

import type { Button, EasySlot, Move } from '../content/schema.ts';
import type { FighterState, GameState, InputState, StepContext } from './contracts/types.ts';

const CHORDS = ['special', 'hyper'] as const;

/** One way to give the input of a move. `easy` is the chord, or null for the manual input. */
export interface InputWay {
  readonly input: Move['input'];
  readonly easy: (typeof CHORDS)[number] | null;
}

const NO_WAYS: ReadonlyMap<string, InputWay> = new Map();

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

/** The easy inputs that the fighter has now, by the id of the move: one for each chord at most. The caller checks the presses. */
export function easyWays(f: FighterState, ctx: StepContext): ReadonlyMap<string, InputWay> {
  const table = f.inputMode === 'easy' ? ctx.styleById.get(f.styleId)?.easy : undefined;
  if (!table) return NO_WAYS;
  const part = f.grounded ? table.ground : table.air;
  const ways = new Map<string, InputWay>();
  for (const easy of CHORDS) {
    const buttons = ctx.content.rules.easy[easy];
    const id = part[easy][slotOf(stickAtPress(f, buttons))] ?? part[easy].neutral;
    if (id !== undefined) ways.set(id, { input: { motion: 'none', buttons: [...buttons] }, easy });
  }
  return ways;
}

/**
 * The chord buttons that wait for the other button of their chord. While a move plays, a press of a chord button starts no normal
 * and no command move before it is `multiPressTicks` ticks old. The age counts each tick, also a tick of a hit stop.
 */
export function waitingButtons(state: GameState, f: FighterState, ctx: StepContext): readonly Button[] {
  if (f.inputMode !== 'easy' || f.status !== 'move' || !ctx.styleById.get(f.styleId)?.easy) return [];
  const { easy, input } = ctx.content.rules;
  return CHORDS.flatMap((chord) => easy[chord]).filter((button) => {
    const fresh = f.input.presses.filter((p) => !p.used && p.button === button);
    return fresh.length > 0 && fresh.every((p) => state.tick - p.tick < input.multiPressTicks);
  });
}
