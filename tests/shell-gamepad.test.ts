// The table of the gamepad with a fake controller: the reader, the guard as a chord, and the way of the chord through the core.
import { describe, expect, it } from 'vitest';
import type { Button } from '../src/content/schema.ts';
import { createGame, DUMMY, PLAYER, step, type GameEvent, type GameState, type InputState } from '../src/core/index.ts';
import { createCabinetPad } from '../src/shell/arcade/pad.ts';
import { createGamepadReader, type PadSource } from '../src/shell/gamepad.ts';
import { buttonBit, inputCommand } from '../src/shell/input.ts';
import { testContext } from './helpers/bundle.ts';

/** The places of the standard mapping. */
const [A, B, X, Y, LB, RB, LT, RT, BACK, START, LS, RS, UP, DOWN, LEFT, RIGHT] = Array.from({ length: 16 }, (_, i) => i) as [
  number, number, number, number, number, number, number, number, number, number, number, number, number, number, number, number,
];

const source = (down: readonly number[], axes: readonly number[] = [0, 0, 0, 0]): PadSource => ({
  index: 0, id: 'pad', connected: true, mapping: 'standard', axes, buttons: Array.from({ length: 17 }, (_, i) => ({ pressed: down.includes(i) })),
});

/** A controller that already plays. `hold` gives the reading with these buttons down. */
function controller() {
  let now: readonly PadSource[] = [source([])];
  const read = createGamepadReader(() => now);
  read();
  return {
    hold(down: readonly number[], axes?: readonly number[]): InputState {
      now = [source(down, axes)];
      return read().input;
    },
    remove(): void {
      now = [];
      read();
    },
  };
}

const bits = (...buttons: Button[]): number => buttons.reduce((mask, b) => mask | buttonBit(b), 0);

/** The buttons of each reading, all from one controller. */
function buttonsOf(...frames: (readonly number[])[]): number[] {
  const pad = controller();
  return frames.map((down) => pad.hold(down).buttons);
}

describe('the table of the gamepad', () => {
  it.each([
    ['X', X, 'lp'], ['Y', Y, 'mp'], ['LT', LT, 'hp'], ['A', A, 'lk'], ['B', B, 'mk'], ['RT', RT, 'hk'],
    ['LB', LB, 'plane-back'], ['RB', RB, 'plane-front'], ['the click of the left stick', LS, 'jump'],
  ] as const)('%s alone gives only its button', (_, index, button) => {
    expect(controller().hold([index])).toEqual({ x: 0, z: 0, buttons: bits(button) });
  });

  it.each([
    ['up', UP, [0, -1], 0, -1], ['down', DOWN, [0, 1], 0, 1], ['left', LEFT, [-1, 0], -1, 0], ['right', RIGHT, [1, 0], 1, 0],
  ] as const)('%s on the D-pad and on the left stick is the stick, with no button', (_, index, axes, x, z) => {
    expect(controller().hold([index])).toEqual({ x, z, buttons: 0 });
    expect(controller().hold([], axes)).toEqual({ x, z, buttons: 0 });
  });

  it('gives no game input for BACK, START and the click of the right stick', () => {
    expect(controller().hold([BACK, START, RS])).toEqual({ x: 0, z: 0, buttons: 0 });
  });
});

describe('the guard of the gamepad', () => {
  it('is LB and RB together, with no plane bit, and each other button still counts', () => {
    expect(buttonsOf([LB, RB])).toEqual([bits('guard')]);
    expect(buttonsOf([LB, RB, Y, LS])).toEqual([bits('guard', 'mp', 'jump')]);
  });

  it.each([[LB, RB, 'plane-back'], [RB, LB, 'plane-front']] as const)('gives a plane bit for the button %i, then the guard bit when the button %i comes later', (first, second, plane) => {
    expect(buttonsOf([first], [first], [first, second])).toEqual([bits(plane), bits(plane), bits('guard')]);
  });

  it.each([[LB, 'plane-back'], [RB, 'plane-front']] as const)('gives no plane bit for the button %i that stays down after it, until its release', (stays, plane) => {
    expect(buttonsOf([LB, RB], [stays], [stays], [], [stays])).toEqual([bits('guard'), 0, 0, 0, bits(plane)]);
  });

  it('comes again when the other button goes down again, and its end still gives no plane bit', () => {
    expect(buttonsOf([LB, RB], [LB], [LB, RB], [RB], [])).toEqual([bits('guard'), 0, bits('guard'), 0, 0]);
  });

  it('counts only buttons that went down while the controller plays', () => {
    const pad = controller();
    pad.remove();
    // LB is down when the controller comes back, so RB is alone. After its release, LB counts.
    const frames = [[LB], [LB, RB], [RB], [LB, RB], []];
    expect(frames.map((down) => pad.hold(down).buttons)).toEqual([0, bits('plane-front'), bits('plane-front'), bits('guard'), 0]);
  });

  it('forgets the last guard when the controller goes away', () => {
    const pad = controller();
    pad.hold([LB, RB]);
    pad.remove();
    expect([[], [LB]].map((down) => pad.hold(down).buttons)).toEqual([0, bits('plane-back')]);
  });
});

describe('the gamepad in the core', () => {
  const ctx = testContext();

  /** One tick for each frame of the controller, with the commands that the page sends. */
  function play(...frames: (readonly number[])[]) {
    const pad = controller();
    let state: GameState = createGame({ seed: 1, dummyControl: 'player' }, ctx);
    state.fighters[DUMMY]!.pos.x = 100000;
    let held: InputState = { x: 0, z: 0, buttons: 0 };
    const events: GameEvent[] = [];
    const sent: number[] = [];
    const statuses = frames.map((down) => {
      const now = pad.hold(down);
      const command = inputCommand(PLAYER, held, now);
      if (command) sent.push(now.buttons);
      held = now;
      const result = step(state, command ? [command] : [], ctx);
      state = result.state;
      events.push(...result.events);
      return state.fighters[PLAYER]!.status;
    });
    return { sent, statuses, planes: events.filter((e) => e.name.startsWith('plane_')).map((e) => [e.name, e.detail.reason]) };
  }

  it('LB, then RB 2 ticks later, sends the plane bit and then the guard bit, and the fighter guards', () => {
    const { sent, statuses, planes } = play([LB], [LB], [LB, RB]);
    expect(sent).toEqual([bits('plane-back'), bits('guard')]);
    expect(statuses).toEqual(['plane', 'plane', 'guard']);
    expect(planes).toEqual([['plane_change_started', undefined], ['plane_change_ended', 'guard']]);
  });

  it('the end of a guard starts no plane change', () => {
    const { statuses, planes } = play([LB, RB], [LB, RB], [LB], [LB], []);
    expect(statuses).toEqual(['guard', 'guard', 'neutral', 'neutral', 'neutral']);
    expect(planes).toEqual([]);
  });
});

describe('the gamepad of the cabinet', () => {
  it('keeps START and COIN on their buttons, and has the same guard', () => {
    let down: readonly number[] = [];
    const read = createCabinetPad(() => [source(down)]);
    read();
    const hold = (next: readonly number[]) => {
      down = next;
      return read();
    };
    expect(hold([START])).toMatchObject({ start: true, coin: false, buttons: 0 });
    expect(hold([BACK])).toMatchObject({ start: false, coin: true, buttons: 0 });
    expect(hold([LB, RB])).toMatchObject({ start: false, coin: false, buttons: bits('guard') });
    expect(hold([RB])).toMatchObject({ buttons: 0 });
  });
});
