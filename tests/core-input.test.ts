import { describe, expect, it } from 'vitest';
import type { Button, Motion } from '../src/content/schema.ts';
import {
  BUTTON_ORDER, createGame, freshPresses, inputCommand, inputTick, isHeld, motionDone, PLAYER, step, usePresses,
  type Facing, type FighterState, type GameState, type Sign,
} from '../src/core/index.ts';
import { testContext } from './helpers/bundle.ts';

const ctx = testContext();
const rules = ctx.content.rules.input;

function mask(...buttons: Button[]): number {
  return buttons.reduce((m, b) => m | (1 << BUTTON_ORDER.indexOf(b)), 0);
}

function setup(facing: Facing = 1): { state: GameState; f: FighterState } {
  const state = createGame({ seed: 1 }, ctx);
  const f = state.fighters[PLAYER];
  if (!f) throw new Error('no player');
  f.facing = facing;
  return { state, f };
}

function send(state: GameState, f: FighterState, x: Sign, z: Sign, ...buttons: Button[]): void {
  inputCommand(state, f, { kind: 'input', fighter: PLAYER, x, z, buttons: mask(...buttons) }, ctx, []);
}

/** Stick directions for a fighter that faces right, by the number pad: 2 is down, 6 is forward, 4 is back. */
const PAD: Record<number, readonly [Sign, Sign]> = {
  1: [-1, 1], 2: [0, 1], 3: [1, 1], 4: [-1, 0], 5: [0, 0], 6: [1, 0],
};
type Script = readonly (readonly [tick: number, pad: number, ...buttons: Button[]])[];

/** Plays the script with x mirrored for the facing, and reads the motion at `tick`. */
function read(motion: Motion, script: Script, tick: number, facing: Facing): boolean {
  const { state, f } = setup(facing);
  for (const [at, pad, ...buttons] of script) {
    const [x, z] = PAD[pad] ?? [0, 0];
    state.tick = at;
    send(state, f, x === 0 ? 0 : x === facing ? 1 : -1, z, ...buttons);
  }
  return motionDone(f.input, motion, tick, ctx);
}

describe('inputCommand', () => {
  it('changes nothing when the command equals the held input', () => {
    const { state, f } = setup();
    send(state, f, 0, 0);
    expect(f.input).toEqual({ held: { x: 0, z: 0, buttons: 0 }, history: [], presses: [] });
    send(state, f, 1, 0, 'lp');
    const before = structuredClone(f.input);
    state.tick = 3;
    send(state, f, 1, 0, 'lp');
    expect(f.input).toEqual(before);
  });

  it('sets held and adds a sample with the tick and fwd', () => {
    const { state, f } = setup(-1);
    state.tick = 7;
    send(state, f, -1, 1, 'hk');
    expect(f.input.held).toEqual({ x: -1, z: 1, buttons: mask('hk') });
    state.tick = 8;
    send(state, f, 0, 0);
    // toEqual tells 0 from -0.
    expect(f.input.history).toEqual([
      { x: -1, z: 1, buttons: mask('hk'), tick: 7, fwd: 1 },
      { x: 0, z: 0, buttons: 0, tick: 8, fwd: 0 },
    ]);
  });

  it('adds one press for each new button only', () => {
    const { state, f } = setup();
    send(state, f, 0, 0, 'lp');
    state.tick = 2;
    send(state, f, 0, 0, 'lp', 'lk', 'guard');
    state.tick = 3;
    send(state, f, 0, 0);
    expect(f.input.presses).toEqual([
      { button: 'lp', tick: 0, used: false },
      { button: 'lk', tick: 2, used: false },
      { button: 'guard', tick: 2, used: false },
    ]);
  });

  it('keeps the last historySize samples', () => {
    const { state, f } = setup();
    const total = rules.historySize + 5;
    for (let t = 0; t < total; t++) {
      state.tick = t;
      send(state, f, t % 2 === 0 ? 1 : 0, 0);
    }
    expect(f.input.history.length).toBe(rules.historySize);
    expect(f.input.history[0]?.tick).toBe(5);
    expect(f.input.history.at(-1)?.tick).toBe(total - 1);
  });
});

describe('the press buffer', () => {
  it('keeps a press for bufferTicks, then drops it', () => {
    const { state, f } = setup();
    state.tick = 10;
    send(state, f, 0, 0, 'mp');
    state.tick = 10 + rules.bufferTicks;
    inputTick(state, f, ctx, []);
    expect(freshPresses(f.input)).toEqual(['mp']);
    state.tick += 1;
    inputTick(state, f, ctx, []);
    expect(f.input.presses).toEqual([]);
  });

  it('gives the fresh presses, the oldest first, and leaves out the used ones', () => {
    const { state, f } = setup();
    send(state, f, 0, 0, 'hk');
    state.tick = 1;
    send(state, f, 0, 0, 'hk', 'lp');
    state.tick = 2;
    send(state, f, 0, 0, 'hk', 'lp', 'jump');
    expect(freshPresses(f.input)).toEqual(['hk', 'lp', 'jump']);
    usePresses(f.input, ['lp']);
    expect(freshPresses(f.input)).toEqual(['hk', 'jump']);
  });

  it('isHeld reads each button of the held input', () => {
    const { state, f } = setup();
    for (const button of BUTTON_ORDER) {
      send(state, f, 0, 0, button);
      expect(BUTTON_ORDER.filter((b) => isHeld(f.input, b))).toEqual([button]);
    }
    send(state, f, 0, 0);
    expect(BUTTON_ORDER.some((b) => isHeld(f.input, b))).toBe(false);
  });

  it('works through step', () => {
    let state = createGame({ seed: 1 }, ctx);
    state = step(state, [{ kind: 'input', fighter: PLAYER, x: 1, z: 0, buttons: mask('guard') }], ctx).state;
    expect(state.fighters[PLAYER]?.input.presses).toEqual([{ button: 'guard', tick: 0, used: false }]);
    for (let i = 0; i <= rules.bufferTicks; i++) state = step(state, [], ctx).state;
    expect(state.fighters[PLAYER]?.input.presses).toEqual([]);
    expect(state.fighters[PLAYER]?.input.held).toEqual({ x: 1, z: 0, buttons: mask('guard') });
  });
});

const QCF: Script = [[0, 2], [4, 3], [8, 6]];
const QCB: Script = [[0, 2, 'guard'], [4, 1, 'guard'], [8, 4, 'guard']];

describe.each([1, -1] as const)('motionDone with facing %i', (facing) => {
  const cases: [name: string, motion: Motion, script: Script, tick: number, want: boolean][] = [
    ['none is always true', 'none', [], 0, true],
    ['forward is held', 'forward', [[0, 6]], 90, true],
    ['down-forward counts as forward', 'forward', [[0, 3]], 0, true],
    ['back is not forward', 'forward', [[0, 4]], 0, false],
    ['forward was released', 'forward', [[0, 6], [2, 5]], 2, false],
    ['forward with no input', 'forward', [], 0, false],

    ['qcf', 'qcf', QCF, 10, true],
    ['qcb', 'qcb', QCB, 10, true],
    ['rise', 'rise', [[0, 6], [4, 2], [8, 3]], 10, true],
    ['qcf-qcf', 'qcf-qcf', [...QCF, [12, 2], [16, 3], [20, 6]], 22, true],
    ['charge', 'charge', [[0, 4, 'guard'], [40, 6, 'guard']], 42, true],

    ['a qcf is not a qcb', 'qcb', QCF, 10, false],
    ['a qcb is not a qcf', 'qcf', QCB, 10, false],
    ['one qcf is not two', 'qcf-qcf', QCF, 10, false],
    ['the steps in the wrong order', 'qcf', [[0, 6], [4, 3], [8, 2]], 10, false],
    ['no down-forward', 'qcf', [[0, 2], [8, 6]], 10, false],
    ['samples between the steps', 'qcf', [[0, 2], [2, 5], [4, 3], [5, 3, 'lk'], [6, 2], [8, 6], [9, 5]], 10, true],

    ['the slowest qcf', 'qcf', [[0, 2], [10, 3], [20, 6]], 30, true],
    ['step 2 too late', 'qcf', [[0, 2], [11, 3], [15, 6]], 16, false],
    ['step 3 too late', 'qcf', [[0, 2], [4, 3], [15, 6]], 16, false],
    ['the button too late', 'qcf', QCF, 19, false],
    ['the button too late, with its own sample', 'qcf', [...QCF, [19, 6, 'lp']], 19, false],
    ['a slow start, then a good qcf', 'qcf', [[0, 2], [15, 3], [16, 2], [18, 3], [20, 6]], 21, true],
    ['a later sample does not hide a step in time', 'qcf', [...QCF, [16, 6, 'lk']], 18, true],
    ['the second qcf too late', 'qcf-qcf', [...QCF, [19, 2], [22, 3], [25, 6]], 26, false],
    ['a slow qcb', 'qcb', [[0, 2], [11, 1], [15, 4]], 16, false],
    ['a slow rise', 'rise', [[0, 6], [4, 2], [15, 3]], 16, false],

    ['a charge that is one tick short', 'charge', [[0, 4], [39, 6]], 40, false],
    ['a charge with a break', 'charge', [[0, 4], [20, 5], [21, 4], [45, 6]], 46, false],
    ['a button does not break a charge', 'charge', [[0, 4], [20, 4, 'lp'], [22, 4], [40, 6]], 41, true],
    ['forward in time after back ends', 'charge', [[0, 4], [40, 5], [50, 6]], 60, true],
    ['forward too late after back ends', 'charge', [[0, 4], [40, 5], [51, 6]], 52, false],
    ['the charge button too late', 'charge', [[0, 4], [40, 6]], 51, false],
    ['a charge with no forward', 'charge', [[0, 4], [40, 5]], 41, false],
  ];
  it.each(cases)('%s (%s)', (_name, motion, script, tick, want) => {
    expect(read(motion, script, tick, facing)).toBe(want);
  });

  it('with no guard, the fighter turns on back, so there is no qcb', () => {
    const { state, f } = setup(facing);
    const back: Sign = facing === 1 ? -1 : 1;
    send(state, f, 0, 1);
    state.tick = 4;
    send(state, f, back, 1);
    f.facing = back; // The turn of movement.ts (GDD, section 5).
    state.tick = 8;
    send(state, f, back, 0);
    expect(f.input.history.map((s) => [s.fwd, s.z])).toEqual([[0, 1], [-1, 1], [1, 0]]);
    expect(motionDone(f.input, 'qcb', 8, ctx)).toBe(false);
  });

  it('after a turn, a button press reads the held side as forward', () => {
    const { state, f } = setup(facing);
    const back: Sign = facing === 1 ? -1 : 1;
    send(state, f, back, 0);
    f.facing = back;
    state.tick = 20;
    send(state, f, back, 0, 'hp');
    expect(motionDone(f.input, 'forward', 20, ctx)).toBe(true);
  });
});
