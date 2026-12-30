// The real-input driver of the training room and the check of its scenario (milestone M4).
import { describe, expect, it } from 'vitest';
import {
  createGame, hashState, isActiveFrame, PLAYER, step,
  type Command, type GameEvent, type GameState, type InputState,
} from '../src/core/index.ts';
import { AIR_RHYTHM } from '../src/drivers/keys.ts';
import {
  checkTrainingKeys, findScenario, keyFrameCommands, makeKeyPlayer, makeTrainingKeysDriver, measureMoves, MIN_HOLD_TICKS, runScenario,
  trainingKeyCommand, type Driver, type KeyFrame, type SimResult,
} from '../src/drivers/index.ts';
import { inputFromKeys, KEYMAP, LAYOUTS } from '../src/shell/input.ts';
import { loadContext } from './helpers/context.ts';
import { GOLDEN_SEEDS, storedHashes } from './helpers/golden.ts';

const ctx = loadContext();
const scenario = findScenario('training-keys');
const moves = ctx.movesByStyle.get('brawler') ?? [];
const stored = storedHashes();

interface Watched {
  readonly result: SimResult;
  /** The most active frames that one play of each move had. */
  readonly active: ReadonlyMap<string, number>;
}

const runs = new Map<number, Watched>();

/** One run of the scenario for each seed, and the tests read it. The driver is the one of the scenario: this only looks at the states. */
function watch(seed: number): Watched {
  const known = runs.get(seed);
  if (known) return known;
  const active = new Map<string, number>();
  let count = 0;
  let lastFrame = 0;
  const look = (state: GameState): void => {
    const f = state.fighters[PLAYER];
    if (!f?.move) return;
    if (f.move.frame === 1) count = 0;
    // The hit stop repeats a frame.
    if (isActiveFrame(f, ctx) && f.move.frame !== lastFrame) count += 1;
    lastFrame = f.move.frame;
    active.set(f.move.moveId, Math.max(active.get(f.move.moveId) ?? 0, count));
  };
  const makeDriver = (s: number): Driver => {
    const driver = scenario.makeDriver?.(s) ?? scenario.driver;
    return {
      name: driver.name,
      structural: driver.structural,
      commands(state, context, events) {
        look(state);
        return driver.commands(state, context, events);
      },
    };
  };
  const watched = { result: runScenario({ ...scenario, makeDriver }, seed, { ctx }), active };
  runs.set(seed, watched);
  return watched;
}

const run = (seed: number): SimResult => watch(seed).result;
const first = run(1);

function deepFreeze<T>(value: T): T {
  if (typeof value === 'object' && value !== null && !Object.isFrozen(value)) {
    Object.freeze(value);
    Object.values(value).forEach(deepFreeze);
  }
  return value;
}

interface Played {
  readonly frames: readonly KeyFrame[];
  /** The commands of each tick. */
  readonly commands: readonly (readonly Command[])[];
  readonly final: GameState;
}

const memo = new Map<number, Played>();

/** Plays a run tick by tick, as the page does with `bot=1`. */
function playKeys(seed: number): Played {
  const known = memo.get(seed);
  if (known) return known;
  const player = makeKeyPlayer(seed);
  const frames: KeyFrame[] = [];
  const commands: (readonly Command[])[] = [];
  let held: InputState = { x: 0, z: 0, buttons: 0 };
  let state = createGame({ seed }, ctx);
  for (let i = 0; i < scenario.ticks; i++) {
    const frame = player.next(state, ctx);
    const next = keyFrameCommands(frame, held, state);
    held = next.held;
    state = step(state, next.commands, ctx).state;
    frames.push(frame);
    commands.push(next.commands);
  }
  const played = { frames, commands, final: state };
  memo.set(seed, played);
  return played;
}

/** The lengths of the runs of equal values. The first and the last run can be cut, so they are not there. */
function runLengths(values: readonly unknown[]): { value: unknown; ticks: number }[] {
  const out: { value: unknown; ticks: number }[] = [];
  for (const value of values) {
    const last = out.at(-1);
    if (last && last.value === value) last.ticks += 1;
    else out.push({ value, ticks: 1 });
  }
  return out.slice(1, -1);
}

function edited(change: (e: GameEvent) => GameEvent | null): SimResult {
  return { ...first, events: first.events.map(change).filter((e) => e !== null) };
}

describe('the key driver', () => {
  // `pnpm fb run training-keys --seeds 1..20` does the wide sweep.
  it.each([1, 2, 3, 4])('passes its check with seed %i', (seed) => {
    expect(scenario.check?.(run(seed)) ?? ['no check']).toEqual([]);
  });

  it.each(scenario.goldenSeeds ?? GOLDEN_SEEDS)('matches the stored golden hash of seed %i', (seed) => {
    expect(run(seed).hash).toBe(stored[`${scenario.name}@${seed}`]);
  });

  it('is not structural, and it sends no assist event', () => {
    expect(scenario.makeDriver?.(1).structural).toBe(false);
    expect(first.events.some((e) => e.name === 'driver_assist')).toBe(false);
  });

  it('never writes the state', () => {
    const driver = makeTrainingKeysDriver(2);
    let state = createGame({ seed: 2 }, ctx);
    for (let i = 0; i < 1500; i++) state = step(state, driver.commands(deepFreeze(state), ctx, []), ctx).state;
    expect(state.tick).toBe(1500);
  });

  it('has human limits, and its input commands come from the key layout', () => {
    for (const seed of [1, 2]) {
      const { frames, commands } = playKeys(seed);
      const inputs = commands.flatMap((list, i) => list.filter((c) => c.kind === 'input').map((command) => ({ command, keys: frames[i]?.keys })));
      expect(inputs.length).toBeGreaterThan(200);
      for (const { command, keys } of inputs) expect(command).toEqual({ kind: 'input', fighter: PLAYER, ...inputFromKeys(keys ?? new Set()) });
      expect(frames.flatMap((f) => [...f.keys]).every((code) => KEYMAP[code] !== undefined)).toBe(true);
      // Up is in the full turn and in a flight only, and the fox has neither.
      const used = Object.keys(KEYMAP).filter((code) => KEYMAP[code] !== 'up');
      expect(new Set(frames.flatMap((f) => [...f.keys]))).toEqual(new Set(used));

      for (const code of Object.keys(KEYMAP)) {
        const short = runLengths(frames.map((f) => f.keys.has(code))).filter((r) => r.ticks < MIN_HOLD_TICKS);
        expect(short, `seed ${seed}, key ${code}`).toEqual([]);
      }
      const sticks = runLengths(frames.map((f) => {
        const { x, z } = inputFromKeys(f.keys);
        return `${x},${z}`;
      }));
      expect(sticks.filter((r) => r.value !== '0,0' && r.ticks < MIN_HOLD_TICKS)).toEqual([]);
    }
  });

  it('changes its times with the seed', () => {
    const taps = (seed: number): number[] =>
      runLengths(playKeys(seed).frames.map((f) => f.keys.has('KeyU'))).filter((r) => r.value === true).map((r) => r.ticks);
    const [a, b] = [taps(1), taps(2)];
    expect(new Set([...a, ...b]).size).toBeGreaterThan(2);
    expect(a).not.toEqual(b);
  });

  it('presses the second button of the throw 0 to 2 ticks late, and the throw connects each time', () => {
    const seen = new Set<number>();
    for (const { events } of [first, run(2), run(3), run(4)]) {
      const throws = events.filter((e) => e.name === 'move_started' && e.detail.moveId === 'scruff-toss');
      expect(throws.length).toBeGreaterThanOrEqual(2);
      // A beatdown also grabs, after its hit.
      expect(events.filter((e) => e.name === 'grab_connected' && e.detail.moveId === 'scruff-toss')).toHaveLength(throws.length);
      for (const { time } of throws) {
        const replaced = events.find((e) => e.name === 'move_ended' && e.time === time && e.detail.reason === 'replace');
        seen.add(replaced ? Number(replaced.detail.frames) : 0);
      }
    }
    expect([...seen].sort()).toEqual([0, 1, 2]);
  });

  it('does the air combo of 7 hits and the spike with each press 0 to 3 ticks after the first possible tick, then hits the bounce', () => {
    const late = new Set<number>();
    for (const { events } of [first, run(2), run(3), run(4)]) {
      const from = events.findIndex((e) => e.name === 'jumped' && e.detail.kind === 'follow');
      const combo = events.slice(from, events.findIndex((e, i) => i > from && e.name === 'combo_ended'));
      expect(combo.filter((e) => e.name === 'hit').map((e) => e.detail.comboHits)).toEqual([2, 3, 4, 5, 6, 7, 8, 9]);
      expect(combo.filter((e) => e.name === 'jumped').map((e) => e.detail.kind)).toEqual(['follow', 'air']);
      const bounce = combo.findIndex((e) => e.name === 'bounced');
      expect(combo.slice(0, bounce).filter((e) => e.name === 'hit')).toHaveLength(7);
      expect(['hammer-fist', 'drop-kick']).toContain(combo.slice(0, bounce).findLast((e) => e.name === 'hit')!.detail.moveId);
      expect(combo.slice(bounce).filter((e) => e.name === 'hit').map((e) => moves.find((m) => m.id === e.detail.moveId)?.stance)).toEqual(['ground']);
      let possible = 0;
      // The hit in the bounce waits for the body, so it has no first possible tick.
      for (const { name, time, detail } of combo.slice(0, bounce)) {
        if (name === 'hit') possible = time + Number(detail.hitStop) + 1;
        if ((name === 'jumped' || name === 'move_started') && possible > 0) late.add(time - possible);
        if (name === 'jumped') possible = time + 1;
      }
    }
    expect(Math.min(...late)).toBe(0);
    expect(Math.max(...late)).toBe(AIR_RHYTHM[1]);
    expect(AIR_RHYTHM[1]).toBe(3);
  });

  it('gives the page the same game as the scenario, and a replay gives the same hash', () => {
    expect(hashState(playKeys(1).final)).toBe(first.hash);
    expect(runScenario(scenario, 1, { ctx, replay: first.inputs }).hash).toBe(first.hash);
  });
});

describe('the training keys', () => {
  it('7 gives the other input mode of the player', () => {
    let state = createGame({ seed: 1 }, ctx);
    for (const mode of ['easy', 'manual', 'easy']) {
      const command = trainingKeyCommand('Digit7', new Set(), state);
      expect(command).toEqual({ kind: 'set-input-mode', fighter: PLAYER, mode });
      state = step(state, command ? [command] : [], ctx).state;
      expect(state.fighters[PLAYER]?.inputMode).toBe(mode);
    }
  });

  it('[ goes through the planes of the dummy, and ] goes through its heights', () => {
    let state = createGame({ seed: 1 }, ctx);
    const press = (code: string): Command | null => {
      const command = trainingKeyCommand(code, new Set(), state);
      state = step(state, command ? [command] : [], ctx).state;
      return command;
    };
    for (const plane of ['front', 'back', 'follow', 'middle', 'front'] as const) {
      expect(press('BracketLeft')).toEqual({ kind: 'set-dummy-plane', plane });
      expect(state.training).toMatchObject({ dummyPlane: plane, dummyHeight: 'stand' });
    }
    for (const height of ['crouch', 'match', 'stand', 'crouch'] as const) {
      expect(press('BracketRight')).toEqual({ kind: 'set-dummy-height', height });
      expect(state.training).toMatchObject({ dummyPlane: 'front', dummyHeight: height });
    }
  });

  it('[ and ] are no game key of a layout', () => {
    for (const layout of Object.values(LAYOUTS)) {
      for (const code of ['BracketLeft', 'BracketRight']) expect(layout).not.toHaveProperty(code);
    }
  });

  it('give the commands of the training room', () => {
    const state = createGame({ seed: 1 }, ctx);
    const none = new Set<string>();
    expect(trainingKeyCommand('KeyR', none, state)).toEqual({ kind: 'training-reset', dummyPlace: 'center' });
    expect(trainingKeyCommand('KeyR', new Set(['ShiftLeft']), state)).toEqual({ kind: 'training-reset', dummyPlace: 'wall' });
    expect(trainingKeyCommand('KeyM', none, state)).toEqual({ kind: 'set-meter-mode', mode: 'refill' });
    state.training.meterMode = 'refill';
    expect(trainingKeyCommand('KeyM', none, state)).toEqual({ kind: 'set-meter-mode', mode: 'normal' });
    expect(['Digit1', 'Digit2', 'Digit3', 'Digit4'].map((code) => trainingKeyCommand(code, none, state)))
      .toEqual(['stand', 'jump', 'guard-all', 'guard-after-first'].map((mode) => ({ kind: 'set-dummy-mode', mode })));
    expect(['Digit5', 'KeyU', 'KeyB'].map((code) => trainingKeyCommand(code, none, state))).toEqual([null, null, null]);
  });
});

describe('the frame data', () => {
  it('has the active frames of the data for each move, also for a move that ends on landing', () => {
    // No event tells the end of the active frames in the air, so this test counts them in the states.
    // A late press can put the landing inside the active frames, so one run does not always have a full play of each air move.
    const active = new Map<string, number>();
    for (const [id, count] of [1, 2, 3, 4].flatMap((seed) => [...watch(seed).active])) active.set(id, Math.max(active.get(id) ?? 0, count));
    // The hit of a beatdown ends its run at once and starts its hold, so a run that hits is shorter than the data.
    const beatdowns = moves.filter((m) => m.hits.some((h) => h.grabs === true));
    for (const m of beatdowns) {
      expect(active.get(m.id), m.id).toBeGreaterThan(0);
      expect(active.get(m.id), m.id).toBeLessThanOrEqual(m.active);
    }
    const whole = moves.filter((m) => !beatdowns.includes(m));
    expect(whole).toHaveLength(31);
    expect(Object.fromEntries(whole.map((m) => [m.id, active.get(m.id)]))).toEqual(Object.fromEntries(whole.map((m) => [m.id, m.active])));
  });

  it('measures each phase of each move from the events', () => {
    const plays = measureMoves(first.events, moves);
    expect(new Set(plays.map((p) => p.moveId)).size).toBe(32);
    const hyper = plays.find((p) => p.moveId === 'nine-tail-flare' && p.phases.recovery !== undefined);
    expect(hyper?.phases).toEqual({ startup: 8, active: 50, recovery: 30 });
    const rush = plays.find((p) => p.moveId === 'dash-kicks-h' && p.phases.recovery !== undefined);
    expect(rush?.phases).toEqual({ startup: 14, active: 31, recovery: 22 });
    expect(rush?.hitFrames).toHaveLength(4);
  });
});

describe('the check of the scenario', () => {
  const check = (result: SimResult): string => checkTrainingKeys(result, moves).join('\n');
  const shift = (name: string, moveId: string) => (e: GameEvent): GameEvent =>
    (e.name === name && e.detail.moveId === moveId ? { ...e, time: e.time + 1 } : e);

  it('finds a wrong startup, active and recovery', () => {
    expect(check(edited(shift('move_active', 'nine-tail-flare')))).toMatch(/nine-tail-flare at tick \d+: the measured startup is 9 ticks, the data has 8/);
    expect(check(edited(shift('move_recovery', 'tail-sweep')))).toMatch(/tail-sweep at tick \d+: the measured active is 6 ticks, the data has 5/);
    expect(check(edited(shift('move_ended', 'tail-sweep')))).toMatch(/tail-sweep at tick \d+: the measured recovery is 25 ticks, the data has 24/);
    expect(check(edited(shift('move_recovery', 'air-jab')))).toMatch(/air-jab at tick \d+: the recovery did not start at the landing/);
  });

  it('finds a phase that nothing measured', () => {
    expect(check(edited((e) => (e.name === 'move_recovery' && e.detail.moveId === 'hook' ? null : e)))).toMatch(/hook: nothing measured the active\nhook: nothing measured the recovery/);
  });

  it('finds a motion that did not hit with the fighter facing left', () => {
    const failures = check(edited((e) => (e.name === 'facing_changed' ? null : e)));
    for (const motion of ['forward', 'qcf', 'qcb', 'rise']) expect(failures).toContain(`no hit with the motion ${motion} and the fighter facing left`);
  });

  it('finds a missing combo', () => {
    const failures = check(edited((e) => (e.name === 'combo_ended' ? { ...e, detail: { ...e.detail, hits: 2 } } : e)));
    expect(failures).toMatch(/no combo with a chain of 3 normals, a special and the hyper/);
    expect(failures).toMatch(/no combo with the launcher, a jump and 2 air normals/);
  });

  it('finds an air combo without its follow jump, its double jump, its bounce or its last hit', () => {
    const missing = /no combo with the launcher, the follow jump, 4 air normals, the double jump, 2 air normals, the spike, the bounce and a ground normal has 9 hits or more/;
    expect(check(edited((e) => (e.name === 'bounced' ? null : e)))).toMatch(missing);
    expect(check(edited((e) => (e.name === 'hit' && e.detail.comboHits === 9 ? null : e)))).toMatch(missing);
    for (const kind of ['follow', 'air']) {
      expect(check(edited((e) => (e.name === 'jumped' && e.detail.kind === kind ? { ...e, detail: { ...e.detail, kind: 'ground' } } : e)))).toMatch(missing);
    }
    expect(check(edited((e) => (e.name === 'combo_ended' && e.detail.hits === 9 ? { ...e, detail: { ...e.detail, hits: 8 } } : e)))).toMatch(missing);
    expect(check(first)).toBe('');
  });

  it('finds a stuck fighter, a long wait and a script that did not end', () => {
    const lastStun = first.events.findLast((e) => e.name === 'status_changed' && e.detail.to === 'neutral');
    expect(check(edited((e) => (e === lastStun ? null : e)))).toMatch(/stuck: fighter \d is in \w+ for \d+ ticks/);
    expect(check({ ...first, inputs: first.inputs.filter((i) => i.tick < 500 || i.tick > 1000) })).toMatch(/stuck: the script waits/);
    expect(check({ ...first, ticks: (first.inputs.at(-1)?.tick ?? 0) + 10 })).toMatch(/the script did not end/);
  });
});
