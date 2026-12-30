// The status before the status of now (`statusBefore`, `ticksBefore`). The poses of the shell read it, and no rule of the core does.
import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  createGame, DUMMY, PLAYER, setStatus, step, type Command, type FighterState, type GameEvent, type GameState, type Sign,
} from '../src/core/index.ts';
import { loadContext } from './helpers/context.ts';

const ctx = loadContext();
const playerOf = (s: GameState): FighterState => s.fighters[PLAYER]!;

/** Holds the stick and the buttons of the player for some ticks, and gives the state of each tick. */
function hold(state: GameState, ticks: number, x: Sign, z: Sign, buttons = 0): GameState[] {
  const input: Command = { kind: 'input', fighter: PLAYER, x, z, buttons };
  return Array.from({ length: ticks }, () => (state = step(state, [input], ctx).state));
}

describe('the status before the status of now', () => {
  it('is neutral with 0 ticks at the start of a game', () => {
    for (const f of createGame({ seed: 1 }, ctx).fighters) expect(f).toMatchObject({ statusBefore: 'neutral', ticksBefore: 0 });
  });

  it('changes only when the status changes', () => {
    const state = createGame({ seed: 1 }, ctx);
    const f = playerOf(state);
    const events: GameEvent[] = [];
    f.statusTicks = 9;
    setStatus(state, f, 'neutral', 3, events);
    expect(f).toMatchObject({ status: 'neutral', statusTicks: 9, statusBefore: 'neutral', ticksBefore: 0 });
    setStatus(state, f, 'crouch', 0, events);
    expect(f).toMatchObject({ status: 'crouch', statusTicks: 0, statusBefore: 'neutral', ticksBefore: 9 });
    f.statusTicks = 5;
    setStatus(state, f, 'move', 0, events);
    expect(f).toMatchObject({ status: 'move', statusTicks: 0, statusBefore: 'crouch', ticksBefore: 5 });
    expect(events).toHaveLength(2);
  });

  it('passes over a status that ended with 0 ticks: from Down to Up, the crouch is the status before the jump', () => {
    const down = hold(createGame({ seed: 1 }, ctx), 7, 0, 1).at(-1)!;
    const { state, events } = step(down, [{ kind: 'input', fighter: PLAYER, x: 0, z: -1, buttons: 0 }], ctx);
    expect(events.filter((e) => e.name === 'status_changed').map((e) => e.detail.to)).toEqual(['neutral', 'jumpstart']);
    expect(playerOf(state)).toMatchObject({ status: 'jumpstart', statusTicks: 1, statusBefore: 'crouch', ticksBefore: 7 });
  });

  it('is equal to the status of the tick before each change', () => {
    let state = createGame({ seed: 1 }, ctx);
    const states = [state];
    for (const [ticks, x, z, buttons] of [[5, 0, 1, 0], [3, 1, 0, 0], [30, 0, 0, 1], [6, 0, 1, 0], [60, 0, -1, 0], [2, 0, 1, 0], [9, 0, 0, 0]] as const) {
      states.push(...hold(state, ticks, x, z, buttons));
      state = states.at(-1)!;
    }
    const changes = states.slice(1).filter((s, i) => playerOf(s).status !== playerOf(states[i]!).status);
    expect(changes.length).toBeGreaterThanOrEqual(8);
    for (const s of changes) {
      const was = playerOf(states[s.tick - 1]!);
      expect(playerOf(s), `tick ${s.tick}`).toMatchObject({ statusBefore: was.status, ticksBefore: was.statusTicks });
    }
  });

  it('goes back to the start value with a reset of the room', () => {
    const state = hold(hold(createGame({ seed: 1 }, ctx), 8, 0, 1).at(-1)!, 2, 0, 0).at(-1)!;
    expect(playerOf(state)).toMatchObject({ statusBefore: 'crouch', ticksBefore: 8 });
    Object.assign(state.fighters[DUMMY]!, { statusBefore: 'hitstun', ticksBefore: 4 });
    const after = step(state, [{ kind: 'training-reset', dummyPlace: 'center' }], ctx).state;
    for (const f of after.fighters) expect(f).toMatchObject({ statusBefore: 'neutral', ticksBefore: 0 });
  });

  it('has no reader in the core: only three files write it', () => {
    const files = readdirSync('src/core', { recursive: true, encoding: 'utf8' }).filter((name) => name.endsWith('.ts'));
    expect(files.length).toBeGreaterThan(15);
    const uses = files.flatMap((name) => readFileSync(`src/core/${name}`, 'utf8').split('\n')
      .filter((line) => /statusBefore|ticksBefore/.test(line) && !/^\s*(\/\/|\/?\*)/.test(line)).map((line) => `${name}: ${line.trim()}`));
    expect(uses.sort()).toEqual([
      'contracts/types.ts: statusBefore: FighterStatus;',
      'contracts/types.ts: ticksBefore: number;',
      "game.ts: statusBefore: 'neutral',",
      'game.ts: ticksBefore: 0,',
      'status.ts: f.statusBefore = from;',
      'status.ts: f.ticksBefore = f.statusTicks;',
      "training.ts: f.statusBefore = 'neutral';",
      'training.ts: f.ticksBefore = 0;',
    ]);
  });
});
