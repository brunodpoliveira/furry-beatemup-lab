// The bots and the three planes: they change the plane with the two plane buttons. They push Up in a flight, with the guard button,
// or for a move that wins over the jump.
// This file runs each scenario with seed 1. So it also checks the golden hash of that run and the state copy of each tick in it.
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  BUTTON_ORDER, DUMMY, flightOf, PLAYER, pushBox, snapshot, type GameEvent, type GameState, type InputState, type StepContext,
} from '../src/core/index.ts';
import { findScenario, runScenario, SCENARIOS, type Scenario, type SimResult } from '../src/drivers/index.ts';
import { loadContext } from './helpers/context.ts';
import { copyFault, isDeepCopy } from './helpers/copy-check.ts';
import { storedHashes } from './helpers/golden.ts';

const ctx = loadContext();
const stored = storedHashes();
const { startPlane } = ctx.content.rules.planes;
const GUARD = 1 << BUTTON_ORDER.indexOf('guard');
const PLANE_BUTTONS = (1 << BUTTON_ORDER.indexOf('plane-back')) | (1 << BUTTON_ORDER.indexOf('plane-front'));

interface Watched {
  readonly result: SimResult;
  /** Each push to Up with no guard button of a fighter outside a flight. `last` is the last tick of the hold. */
  readonly bareUps: readonly BareUp[];
  /** The ticks whose state copy the run checked, and the first fault of a copy. */
  readonly copies: { ticks: number; fault: string };
}

interface BareUp {
  readonly fighter: number;
  readonly from: number;
  last: number;
}

/** The pushes to Up with no guard button that a script has on purpose: a move starts from each one, and no jump. Each other scenario has none. */
const PLANNED_UPS: Readonly<Record<string, number>> = {
  // The full turn with no guard button.
  'training-keys-bear': 1,
  // The slot `up` of the two chords of each style, on the tick of the stick and 3 ticks after it.
  'easy-keys': ctx.content.styles.length * 2 * 2,
};

const memo = new Map<string, Watched>();

/** One run with seed 1. On each tick, it looks at the held input of each fighter with the state that the bot saw, and at the copy of that state. */
function watch(scenario: Scenario): Watched {
  const known = memo.get(scenario.name);
  if (known) return known;
  const bareUps: BareUp[] = [];
  const copies = { ticks: 0, fault: '' };
  const makeDriver: Scenario['makeDriver'] = (seed) => {
    const driver = scenario.makeDriver?.(seed) ?? scenario.driver;
    return {
      name: driver.name,
      structural: driver.structural,
      commands(state, context, events) {
        copies.ticks += 1;
        if (!copies.fault) {
          const copy = snapshot(state);
          if (!isDeepCopy(state, copy)) copies.fault = `tick ${state.tick}: ${copyFault(state, copy) || 'the fast check and the check with text do not agree'}`;
        }
        const commands = driver.commands(state, context, events);
        for (const f of state.fighters) {
          let held: InputState = f.input.held;
          for (const c of commands) if (c.kind === 'input' && c.fighter === f.id) held = c;
          const flies = !f.grounded && flightOf(f, context) !== undefined;
          if (held.z !== -1 || (held.buttons & GUARD) !== 0 || flies) continue;
          const open = bareUps.findLast((up) => up.fighter === f.id);
          if (open?.last === state.tick - 1) open.last = state.tick;
          else bareUps.push({ fighter: f.id, from: state.tick, last: state.tick });
        }
        return commands;
      },
    };
  };
  const watched = { result: runScenario({ ...scenario, makeDriver }, 1, { ctx }), bareUps, copies };
  memo.set(scenario.name, watched);
  return watched;
}

/** The plane changes of the player in the part of the script that has this tick: from the reset before it to the reset after it. */
function changesNear(events: readonly GameEvent[], tick: number): string[] {
  const resets = events.filter((e) => e.name === 'training_reset' && e.detail.cause === 'command').map((e) => e.time);
  const from = resets.findLast((t) => t <= tick) ?? 0;
  const to = resets.find((t) => t > tick) ?? Infinity;
  return events.filter((e) => e.name === 'plane_changed' && e.detail.fighter === PLAYER && e.time >= from && e.time < to)
    .map((e) => `${e.detail.from} to ${e.detail.to}`);
}

describe('each scenario with seed 1', () => {
  // The list has each scenario of the game, so a new part of the state that a scenario uses is in this check too.
  it.each(SCENARIOS)('copies the state of each tick of the scenario $name', (scenario) => {
    const { copies } = watch(scenario);
    expect(copies.fault).toBe('');
    expect(copies.ticks).toBe(scenario.ticks);
  });

  // determinism.test.ts has the other seeds. It leaves seed 1 to this file.
  it.each(SCENARIOS)('matches the stored golden hash of $name@1', (scenario) => {
    expect(stored[`${scenario.name}@1`]).toBeDefined();
    expect(watch(scenario).result.hash).toBe(stored[`${scenario.name}@1`]);
  });

  it.each(SCENARIOS.filter((s) => s.check))('passes the check of its scenario in $name@1', (scenario) => {
    expect(scenario.check?.(watch(scenario).result)).toEqual([]);
  });
});

describe('the bots and the planes', () => {
  it.each(SCENARIOS)('$name: no bot holds Up with no guard button outside a flight, but for a move that wins over the jump', (scenario) => {
    const { bareUps, result: { events } } = watch(scenario);
    expect(bareUps).toHaveLength(PLANNED_UPS[scenario.name] ?? 0);
    const { jumpStartTicks } = ctx.content.rules.movement;
    for (const { fighter, from, last } of bareUps) {
      const mine = events.filter((e) => e.detail.fighter === fighter && e.time >= from && e.time <= last + jumpStartTicks + 1);
      expect(mine.some((e) => e.name === 'move_started' && e.time <= last), `tick ${from}`).toBe(true);
      expect(mine.filter((e) => e.name === 'jumped'), `tick ${from}`).toEqual([]);
    }
  });

  it('a bot pushes Up in a flight, so the test above sees that push', () => {
    const ups = watch(findScenario('training-keys-protogen')).result.inputs
      .filter(({ command: c }) => c.kind === 'input' && c.fighter === PLAYER && c.z === -1 && (c.buttons & GUARD) === 0);
    expect(ups.length).toBeGreaterThan(0);
  });

  it.each(SCENARIOS.filter((s) => s.name.startsWith('training')))('$name: the player passes the dummy with one plane change away and one back', (scenario) => {
    const { events } = watch(scenario).result;
    const turns = events.filter((e) => e.name === 'facing_changed' && e.detail.fighter === PLAYER && e.detail.facing === -1);
    const passes = turns.map((e) => changesNear(events, e.time)).filter((ways) => ways.length > 0);
    expect(passes.length).toBeGreaterThan(0);
    for (const ways of passes) {
      expect([[`${startPlane} to 0`, `0 to ${startPlane}`], [`${startPlane} to 2`, `2 to ${startPlane}`]]).toContainEqual(ways);
    }
    const count = (name: GameEvent['name']): number => events.filter((e) => e.name === name).length;
    expect(count('plane_changed')).toBe(2 * passes.length);
    expect(count('plane_change_started')).toBe(count('plane_changed'));
    expect(count('plane_change_refused')).toBe(0);
    expect(events.filter((e) => e.name === 'plane_change_ended').every((e) => e.detail.reason === 'done')).toBe(true);
  });

  it('a press of a plane button comes with the stick in the middle and no other button', () => {
    for (const name of ['training', 'training-keys', 'roster']) {
      const presses = watch(findScenario(name)).result.inputs.flatMap(({ command: c }) => (c.kind === 'input' && (c.buttons & PLANE_BUTTONS) !== 0 ? [c] : []));
      expect(presses.length, name).toBeGreaterThan(0);
      for (const { fighter, x, z, buttons } of presses) {
        expect({ fighter, x, z }).toEqual({ fighter: PLAYER, x: 0, z: 0 });
        expect([1 << BUTTON_ORDER.indexOf('plane-back'), 1 << BUTTON_ORDER.indexOf('plane-front')]).toContain(buttons);
      }
    }
    expect(watch(findScenario('training')).result.events.some((e) => e.name === 'plane_changed' && e.detail.fighter === DUMMY)).toBe(false);
  });

  it('no bot, and no other file of the source, the content and the tests, has the walk speed in depth', () => {
    // An import of the data script also loads the TypeScript compiler, so this reads the key in its text.
    const key = /DEPTH_WALK_KEY = '(\w+)'/.exec(readFileSync('tools/planes-data.ts', 'utf8'))?.[1] ?? '';
    expect(key).toMatch(/^walkSpeed.$/);
    const files = ['src', 'content', 'tests'].flatMap((folder) => readdirSync(folder, { recursive: true, encoding: 'utf8' }).map((file) => join(folder, file)))
      .filter((file) => /\.(ts|json)$/.test(file));
    expect(files).toEqual(expect.arrayContaining(['src/drivers/keys.ts', 'content/rules.json', 'tests/helpers/bundle.ts']));
    expect(files.filter((file) => readFileSync(file, 'utf8').includes(key))).toEqual([]);
  });
});

describe('the depth of a fighter', () => {
  it('is the z of a plane on each tick outside a plane change, and the room clamps it on no tick', () => {
    const { zTmm } = ctx.content.rules.planes;
    expect(zTmm).toEqual([5000, 15000, 25000]);
    const { depthTmm } = ctx.content.rules.room;
    const scenario = findScenario('training-keys');
    const wrong: string[] = [];
    const seen = new Set<number>();
    let stickInDepth = 0;
    const look = (state: GameState, context: StepContext): void => {
      for (const f of state.fighters) {
        const at = `tick ${state.tick}, fighter ${f.id}, ${f.status}, z ${f.pos.z}`;
        if (f.status !== 'plane') {
          seen.add(f.pos.z);
          if (!zTmm.includes(f.pos.z)) wrong.push(at);
        }
        // The clamp puts the push box exactly on an edge of the room. So a box inside the two edges was not clamped.
        const box = pushBox(f, context);
        if (box.z0 <= 0 || box.z1 >= depthTmm) wrong.push(`${at}: at the edge of the room`);
        if (f.grounded && f.input.held.z !== 0 && (f.status === 'neutral' || f.status === 'guard')) stickInDepth += 1;
      }
    };
    const makeDriver: Scenario['makeDriver'] = (seed) => {
      const driver = scenario.makeDriver?.(seed) ?? scenario.driver;
      return {
        name: driver.name,
        structural: driver.structural,
        commands(state, context, events) {
          look(state, context);
          return driver.commands(state, context, events);
        },
      };
    };
    const { finalState } = runScenario({ ...scenario, makeDriver }, 1, { ctx });
    look(finalState, ctx);
    expect(wrong).toEqual([]);
    // The bot used more than one plane, and it held Up or Down while a fighter was free. So the test can fail.
    expect(seen.size).toBeGreaterThan(1);
    expect(stickInDepth).toBeGreaterThan(0);
  });
});
