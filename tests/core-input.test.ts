import { describe, expect, it } from 'vitest';
import { BUTTONS, type Button, type Motion } from '../src/content/schema.ts';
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

/** Stick directions for a fighter that faces right, by the number pad: 2 is down, 6 is forward, 4 is back, 7 is up-back, 8 is up. */
const PAD: Record<number, readonly [Sign, Sign]> = {
  1: [-1, 1], 2: [0, 1], 3: [1, 1], 4: [-1, 0], 5: [0, 0], 6: [1, 0], 7: [-1, -1], 8: [0, -1],
};
type Script = readonly (readonly [tick: number, pad: number, ...buttons: Button[]])[];
/** The first stop tick, and the number of stop ticks. */
interface Stop {
  readonly from: number;
  readonly ticks: number;
}

/** Plays the script with x mirrored for the facing, and reads the motion at `tick`. `stop` is a hit stop or a freeze in that time. */
function read(motion: Motion, script: Script, tick: number, facing: Facing, stop: Stop = { from: 0, ticks: 0 }): boolean {
  const { state, f } = setup(facing);
  // `step` counts a stop tick after the input of that tick.
  const stopTicksAt = (at: number): number => Math.min(Math.max(at - stop.from, 0), stop.ticks);
  for (const [at, pad, ...buttons] of script) {
    const [x, z] = PAD[pad] ?? [0, 0];
    state.tick = at;
    f.input.stopTicks = stopTicksAt(at);
    send(state, f, x === 0 ? 0 : x === facing ? 1 : -1, z, ...buttons);
  }
  f.input.stopTicks = stopTicksAt(tick);
  return motionDone(f.input, motion, tick, ctx);
}

describe('inputCommand', () => {
  it('changes nothing when the command equals the held input', () => {
    const { state, f } = setup();
    send(state, f, 0, 0);
    expect(f.input).toEqual({ held: { x: 0, z: 0, buttons: 0 }, stopTicks: 0, history: [], presses: [] });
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
      { x: -1, z: 1, buttons: mask('hk'), tick: 7, fwd: 1, stopTicks: 0 },
      { x: 0, z: 0, buttons: 0, tick: 8, fwd: 0, stopTicks: 0 },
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
      { button: 'lp', tick: 0, used: false, stopTicks: 0 },
      { button: 'lk', tick: 2, used: false, stopTicks: 0 },
      { button: 'guard', tick: 2, used: false, stopTicks: 0 },
    ]);
  });

  it('adds one jump press for a push to Up, and none while the guard button is held', () => {
    const { state, f } = setup();
    send(state, f, 0, -1);
    state.tick = 1;
    send(state, f, 1, -1);
    expect(f.input.presses).toEqual([{ button: 'jump', tick: 0, used: false, stopTicks: 0 }]);
    state.tick = 2;
    send(state, f, 1, 0, 'guard');
    state.tick = 3;
    send(state, f, 1, -1, 'guard');
    expect(freshPresses(f.input)).toEqual(['jump', 'guard']);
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

describe('the bits of a button mask', () => {
  it('has the two plane buttons as bit 8 and bit 9, in the two lists', () => {
    expect(BUTTON_ORDER).toEqual(BUTTONS);
    expect(BUTTON_ORDER).toHaveLength(10);
    expect([BUTTON_ORDER[8], BUTTON_ORDER[9]]).toEqual(['plane-back', 'plane-front']);
  });

  it('reads each mask of an old run as before', () => {
    const old: readonly Button[] = ['lp', 'mp', 'hp', 'lk', 'mk', 'hk', 'jump', 'guard'];
    for (let buttons = 0; buttons < 1 << old.length; buttons++) {
      const { state, f } = setup();
      inputCommand(state, f, { kind: 'input', fighter: PLAYER, x: 0, z: 0, buttons }, ctx, []);
      const wanted = old.filter((_, bit) => (buttons & (1 << bit)) !== 0);
      expect(freshPresses(f.input), `mask ${buttons}`).toEqual(wanted);
      expect(BUTTON_ORDER.filter((b) => isHeld(f.input, b)), `mask ${buttons}`).toEqual(wanted);
    }
  });

  it.each([[8, 'plane-back'], [9, 'plane-front']] as const)('gives one press for bit %i, and drops it after the buffer ticks', (bit, button) => {
    let state = createGame({ seed: 1 }, ctx);
    const presses = () => state.fighters[PLAYER]?.input.presses;
    // No plane change starts in a hit stun, so nothing uses the press.
    Object.assign(state.fighters[PLAYER]!, { status: 'hitstun', ticksLeft: 10 * rules.bufferTicks });
    state = step(state, [{ kind: 'input', fighter: PLAYER, x: 0, z: 0, buttons: 1 << bit }], ctx).state;
    const press = { button, tick: 0, used: false, stopTicks: 0 };
    for (let i = 0; i < rules.bufferTicks; i++) {
      expect(presses(), `tick ${i}`).toEqual([press]);
      state = step(state, [], ctx).state;
    }
    expect(presses()).toEqual([press]);
    expect(step(state, [], ctx).state.fighters[PLAYER]?.input.presses).toEqual([]);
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

  it('does not count the stop ticks of the fighter in the age of a press', () => {
    const { state, f } = setup();
    f.input.stopTicks = 5; // The stop ticks before the press give it no more time.
    state.tick = 10;
    send(state, f, 0, 0, 'mp');
    expect(f.input.presses).toEqual([{ button: 'mp', tick: 10, used: false, stopTicks: 5 }]);
    f.input.stopTicks += 12;
    state.tick = 10 + rules.bufferTicks + 12;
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
    expect(state.fighters[PLAYER]?.input.presses).toEqual([{ button: 'guard', tick: 0, used: false, stopTicks: 0 }]);
    for (let i = 0; i <= rules.bufferTicks; i++) state = step(state, [], ctx).state;
    expect(state.fighters[PLAYER]?.input.presses).toEqual([]);
    expect(state.fighters[PLAYER]?.input.held).toEqual({ x: 1, z: 0, buttons: mask('guard') });
  });
});

const QCF: Script = [[0, 2], [4, 3], [8, 6]];
const QCB: Script = [[0, 2, 'guard'], [4, 1, 'guard'], [8, 4, 'guard']];

/** Each motion with steps: its directions, 2 ticks apart, after a first direction that ends at tick `at`. */
const STEPS: readonly (readonly [motion: Motion, pads: readonly [first: number, ...rest: number[]], held: Button[]])[] = [
  ['rise', [6, 2, 3], []], ['qcf', [2, 3, 6], []], ['qcf-qcf', [2, 3, 6, 2, 3, 6], []], ['qcb', [2, 1, 4], ['guard']],
  ['full', [6, 2, 4, 8], ['guard']], ['full', [8, 4, 2, 6], ['guard']],
];
const restOf = (pads: readonly number[], held: readonly Button[], at: number): Script =>
  pads.slice(1).map((pad, i) => [at + 2 * i, pad, ...held] as const);
const lastOf = (script: Script): number => script.at(-1)?.[0] ?? 0;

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

    // The stick goes to rest after the first direction, or the time of its hold does not count.
    ['the slowest qcf', 'qcf', [[0, 2], [1, 5], [10, 3], [20, 6]], 30, true],
    ['step 2 too late', 'qcf', [[0, 2], [1, 5], [11, 3], [15, 6]], 16, false],
    ['step 3 too late', 'qcf', [[0, 2], [4, 3], [15, 6]], 16, false],
    ['the button too late', 'qcf', QCF, 19, false],
    ['the button too late, with its own sample', 'qcf', [...QCF, [19, 6, 'lp']], 19, false],
    ['a slow start, then a good qcf', 'qcf', [[0, 2], [1, 5], [15, 3], [16, 2], [18, 3], [20, 6]], 21, true],
    ['a later sample does not hide a step in time', 'qcf', [...QCF, [16, 6, 'lk']], 18, true],
    ['the second qcf too late', 'qcf-qcf', [...QCF, [19, 2], [22, 3], [25, 6]], 26, false],
    ['a slow qcb', 'qcb', [[0, 2], [1, 5], [11, 1], [15, 4]], 16, false],
    ['a slow rise', 'rise', [[0, 6], [4, 2], [15, 3]], 16, false],

    // A hold of the first direction (GDD, section 4, "Motion window").
    ...STEPS.flatMap(([motion, pads, held]): typeof cases => {
      const name = `${motion} from ${pads[0]}`;
      const after = (at: number): Script => restOf(pads, held, at);
      return [
        ...[11, 30, 120].map((ticks): (typeof cases)[number] => {
          const script: Script = [[0, pads[0], ...held], ...after(ticks)];
          return [`${name}, the first direction held for ${ticks} ticks`, motion, script, lastOf(script) + 1, true];
        }),
        [`${name}, a button alone in the hold`, motion, [[0, pads[0], ...held], [15, pads[0], ...held, 'lk'], [17, pads[0], ...held], ...after(40)], lastOf(after(40)) + 1, true],
        // The hold ends at tick 29. The rest lasts one tick more than each step time.
        [`${name}, a hold, then a rest that is too long`, motion, [[0, pads[0], ...held], [30, 5, ...held], ...after(42)], lastOf(after(42)) + 1, false],
        [`${name}, a hold, then the button too late with the last direction held`, motion, [[0, pads[0], ...held], ...after(30)], lastOf(after(30)) + 11, false],
        [`${name}, a hold, then the button at the last tick in time`, motion, [[0, pads[0], ...held], ...after(30)], lastOf(after(30)) + 10, true],
      ];
    }),
    // The stick left forward at tick 30, so tick 29 was the last one there.
    ['a hold, then a rest with step 2 on the last tick in time', 'rise', [[0, 6], [30, 5], [39, 2], [41, 3]], 42, true],
    ['a hold, then a rest of 11 ticks', 'rise', [[0, 6], [30, 5], [41, 2], [43, 3]], 44, false],
    ['a hold, then a rest with step 2 one tick too late', 'rise', [[0, 6], [30, 5], [40, 2], [42, 3]], 43, false],
    ['a hold, then a late middle step', 'rise', [[0, 6], [30, 2], [41, 3]], 42, false],
    ['a hold, then a late middle step with a button in it', 'rise', [[0, 6], [30, 2], [41, 3, 'hp']], 41, false],
    ['a hold, then a late last step of the second qcf', 'qcf-qcf', [[0, 2], [30, 3], [32, 6], [34, 2], [45, 3], [47, 6]], 48, false],
    ['a hold, then a late second main direction', 'full', [[0, 6, 'guard'], [30, 2, 'guard'], [43, 4, 'guard'], [45, 8, 'guard']], 46, false],
    ['a hold, then a second main direction on the last tick in time', 'full', [[0, 6, 'guard'], [30, 2, 'guard'], [42, 4, 'guard'], [44, 8, 'guard']], 45, true],

    ['a charge that is one tick short', 'charge', [[0, 4], [39, 6]], 40, false],
    ['a charge with a break', 'charge', [[0, 4], [20, 5], [21, 4], [45, 6]], 46, false],
    ['a button does not break a charge', 'charge', [[0, 4], [20, 4, 'lp'], [22, 4], [40, 6]], 41, true],
    ['forward in time after back ends', 'charge', [[0, 4], [40, 5], [50, 6]], 60, true],
    ['forward too late after back ends', 'charge', [[0, 4], [40, 5], [51, 6]], 52, false],
    ['the charge button too late', 'charge', [[0, 4], [40, 6]], 51, false],
    ['a charge of down-back', 'charge', [[0, 1, 'guard'], [40, 6]], 42, true],
    ['a charge of down-back that is one tick short', 'charge', [[0, 1], [39, 6]], 40, false],
    ['a charge that changes between back and down-back', 'charge', [[0, 4], [13, 1], [26, 4], [39, 1], [40, 6]], 42, true],
    ['a charge of down-back with down after it', 'charge', [[0, 1], [40, 2], [42, 3], [44, 6]], 46, true],
    ['a charge with down in the middle', 'charge', [[0, 1], [20, 2], [21, 1], [45, 6]], 46, false],
    ['a charge of up-back', 'charge', [[0, 7], [40, 6]], 42, false],
    ['a charge with up-back in the middle', 'charge', [[0, 4], [20, 7], [22, 4], [45, 6]], 46, false],
    ['a charge that ends at down-forward', 'charge', [[0, 1], [40, 3]], 42, false],
    ['a charge with no forward','charge', [[0, 4], [40, 5]], 41, false],
  ];
  it.each(cases)('%s (%s)', (_name, motion, script, tick, want) => {
    expect(read(motion, script, tick, facing)).toBe(want);
  });

  const STOP = 12;
  const CHARGE: Script = [[0, 4, 'guard'], [rules.chargeTicks, 6, 'guard']];
  const withSteps = STEPS.map(([motion, pads, held]): [name: string, Motion, Script] =>
    [`${motion} from ${pads[0]}`, motion, [[0, pads[0], ...held], ...restOf(pads, held, 2)]]);
  it.each([...withSteps, ['charge', 'charge', CHARGE] as [string, Motion, Script]])('%s: the stop ticks after the last step do not count', (_name, motion, script) => {
    const last = lastOf(script);
    const inTime = last + rules.motionButtonTicks;
    const stop: Stop = { from: last + 1, ticks: STOP };
    expect(read(motion, script, inTime, facing)).toBe(true);
    expect(read(motion, script, inTime + 1, facing)).toBe(false);
    expect(read(motion, script, inTime + STOP, facing, stop)).toBe(true);
    expect(read(motion, script, inTime + STOP + 1, facing, stop)).toBe(false);
    // The stop ticks before the last step give no more time after it.
    expect(read(motion, script, inTime + 1, facing, { from: 0, ticks: last })).toBe(false);
  });

  it('the stop ticks between two steps count', () => {
    const late = 4 + rules.motionStepTicks + 1;
    const script: Script = [[0, 2], [4, 3], [late, 6]];
    expect(read('qcf', script, late, facing, { from: 4, ticks: STOP })).toBe(false);
    expect(read('qcf', [[0, 2], [4, 3], [late - 1, 6]], late, facing, { from: 4, ticks: STOP })).toBe(true);
  });

  it('the hold of a charge counts its stop ticks', () => {
    const stop: Stop = { from: 10, ticks: STOP };
    expect(read('charge', CHARGE, rules.chargeTicks + 1, facing, stop)).toBe(true);
    expect(read('charge', [[0, 4, 'guard'], [rules.chargeTicks - 1, 6, 'guard']], rules.chargeTicks, facing, stop)).toBe(false);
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
