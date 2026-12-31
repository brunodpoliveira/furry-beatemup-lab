// The run of each scenario with seed 1. Each scenario runs with this seed in one test file only, because a run is slow.
// `testSeedOne` gives that file the tests that each such run must pass: the state copy of each tick, the golden hash, the check of the
// scenario and the rules of the bots. determinism.test.ts proves that each scenario is in one file, and that each file has these tests.
import { isDeepStrictEqual } from 'node:util';
import { describe, expect, it } from 'vitest';
import {
  BUTTON_ORDER, createGame, DUMMY, flightOf, hashState, PLAYER, snapshot,
  type Command, type GameEvent, type GameState, type InputState, type StepContext,
} from '../../src/core/index.ts';
import {
  findScenario, keyFrameCommands, makeKeyPlayer, runScenario, SCENARIOS, withOpponent, type KeyFrame, type Scenario, type SimResult,
} from '../../src/drivers/index.ts';
import { checkHypers } from '../../src/drivers/signature.ts';
import { copyFault, isDeepCopy } from './copy-check.ts';
import { storedHashes } from './golden.ts';

/** The files that run a scenario with seed 1 for their own tests. */
const OWN_FILES: Readonly<Record<string, readonly string[]>> = {
  'drivers-training.test.ts': ['training'],
  'drivers-keys.test.ts': ['training-keys'],
  'drivers-styles.test.ts': ['training-keys-dragon', 'training-keys-bear', 'training-keys-sergal', 'training-keys-protogen', 'training-keys-wolf'],
  'drivers-roster.test.ts': ['roster', 'species'],
  'drivers-easy.test.ts': ['easy-keys'],
};
/** This file has each other scenario. So a new scenario is in these tests with no change here. */
const REST = 'drivers-planes.test.ts';
export const SEED_ONE_FILES: readonly string[] = [...Object.keys(OWN_FILES), REST];

/** The names of the scenarios that a file runs with seed 1. */
export const scenariosOf = (file: string): readonly string[] =>
  OWN_FILES[file] ?? (file === REST ? SCENARIOS.map((s) => s.name).filter((name) => !Object.values(OWN_FILES).flat().includes(name)) : []);

const GUARD = 1 << BUTTON_ORDER.indexOf('guard');
const PLANE_BUTTONS = ['plane-back', 'plane-front'].map((name) => 1 << BUTTON_ORDER.findIndex((b) => b === name));

interface BareUp {
  readonly fighter: number;
  readonly from: number;
  last: number;
}

export interface SeedOne {
  readonly result: SimResult;
  /** Each push to Up with no guard button of a fighter outside a flight. `last` is the last tick of the hold. */
  readonly bareUps: readonly BareUp[];
  /** The ticks whose state copy the run checked, and the first fault of a copy. */
  readonly copies: { ticks: number; fault: string };
}

const memo = new Map<string, SeedOne>();

/**
 * One run with seed 1. On each tick, it looks at the held input of each fighter with the state that the bot saw, and at the copy of that
 * state. The first caller can give `look`, and it sees the state of each tick before the step and the commands of that tick.
 */
export function seedOne(name: string, ctx: StepContext, look?: (state: GameState, commands: readonly Command[]) => void): SeedOne {
  const known = memo.get(name);
  if (known) {
    if (look) throw new Error(`the run of ${name} is over, so nothing can look at it`);
    return known;
  }
  const scenario = findScenario(name);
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
        look?.(state, commands);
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
  const run = { result: runScenario({ ...scenario, makeDriver }, 1, { ctx }), bareUps, copies };
  memo.set(name, run);
  return run;
}

export interface PageRun {
  readonly frames: readonly KeyFrame[];
  readonly commands: readonly (readonly Command[])[];
  /** The first difference between the game of the page and the run of the scenario, or ''. */
  readonly fault: string;
}

/**
 * The game of the page with `bot=1`, next to a run of the scenario. The page starts with `config`, and on each tick it asks its key player
 * for the keys. The two start with the same state, and they give the same commands on each tick. So they play the same game, and the test
 * does not step that game a second time.
 */
export function besidePage(config: Parameters<typeof createGame>[0], ctx: StepContext): { look: (state: GameState, commands: readonly Command[]) => void; page: PageRun } {
  const player = makeKeyPlayer(config.seed);
  const page = { frames: [] as KeyFrame[], commands: [] as (readonly Command[])[], fault: '' };
  let held: InputState = { x: 0, z: 0, buttons: 0 };
  const look = (state: GameState, commands: readonly Command[]): void => {
    if (page.frames.length === 0 && hashState(state) !== hashState(createGame(withOpponent(config, ctx), ctx))) page.fault = 'the page starts with another state';
    const frame = player.next(state, ctx);
    const next = keyFrameCommands(frame, held, state);
    held = next.held;
    page.frames.push(frame);
    page.commands.push(next.commands);
    if (!page.fault && !isDeepStrictEqual(next.commands, commands)) page.fault = `tick ${state.tick}: the page gives other commands`;
  };
  return { look, page };
}

/** The pushes to Up with no guard button that a script has on purpose: a move starts from each one, and no jump. Each other scenario has none. */
const plannedUps = (name: string, ctx: StepContext): number => {
  // The full turn with no guard button.
  if (name === 'training-keys-bear') return 1;
  if (name !== 'easy-keys') return 0;
  // The slot `up` of each ground chord, on the tick of the stick and 3 ticks after it. An empty slot gives the move of `neutral`.
  const chords = ctx.content.styles.flatMap(({ easy }) => (easy ? [easy.ground.special, easy.ground.hyper, easy.ground.special2] : []));
  return chords.filter((slots) => slots?.up ?? slots?.neutral).length * 2;
};

/** The plane changes of the player in the part of the script that has this tick: from the reset before it to the reset after it. */
function changesNear(events: readonly GameEvent[], tick: number): string[] {
  const resets = events.filter((e) => e.name === 'training_reset' && e.detail.cause === 'command').map((e) => e.time);
  const from = resets.findLast((t) => t <= tick) ?? 0;
  const to = resets.find((t) => t > tick) ?? Infinity;
  return events.filter((e) => e.name === 'plane_changed' && e.detail.fighter === PLAYER && e.time >= from && e.time < to)
    .map((e) => `${e.detail.from} to ${e.detail.to}`);
}

/** The tests of each scenario of a file with seed 1. */
export function testSeedOne(file: string, ctx: StepContext): void {
  const names = scenariosOf(file);
  const stored = storedHashes();
  const run = (name: string): SeedOne => seedOne(name, ctx);
  const { startPlane } = ctx.content.rules.planes;

  describe.each(names)('the scenario %s with seed 1', (name) => {
    const scenario = findScenario(name);

    // The files have each scenario of the game, so a new part of the state that a scenario uses is in this check too.
    it('gets a good copy of the state of each tick', () => {
      const { copies } = run(name);
      expect(copies.fault).toBe('');
      expect(copies.ticks).toBe(scenario.ticks);
    });

    // determinism.test.ts has the other seeds.
    it('matches its stored golden hash', () => {
      expect(stored[`${name}@1`]).toBeDefined();
      expect(run(name).result.hash).toBe(stored[`${name}@1`]);
    });

    if (scenario.check) it('passes the check of the scenario', () => {
      expect(scenario.check?.(run(name).result)).toEqual([]);
    });

    it('has no bot that holds Up with no guard button outside a flight, but for a move that wins over the jump', () => {
      const { bareUps, result: { events } } = run(name);
      expect(bareUps).toHaveLength(plannedUps(name, ctx));
      const { jumpStartTicks } = ctx.content.rules.movement;
      for (const { fighter, from, last } of bareUps) {
        const mine = events.filter((e) => e.detail.fighter === fighter && e.time >= from && e.time <= last + jumpStartTicks + 1);
        expect(mine.some((e) => e.name === 'move_started' && e.time <= last), `tick ${from}`).toBe(true);
        expect(mine.filter((e) => e.name === 'jumped'), `tick ${from}`).toEqual([]);
      }
    });

    if (name.startsWith('training')) it('lets the player pass the dummy with one plane change away and one back', () => {
      const { events } = run(name).result;
      const turns = events.filter((e) => e.name === 'facing_changed' && e.detail.fighter === PLAYER && e.detail.facing === -1);
      const passes = turns.map((e) => changesNear(events, e.time)).filter((ways) => ways.length > 0);
      expect(passes.length).toBeGreaterThan(0);
      for (const ways of passes) {
        expect([[`${startPlane} to 0`, `0 to ${startPlane}`], [`${startPlane} to 2`, `2 to ${startPlane}`]]).toContainEqual(ways);
      }
      const count = (event: GameEvent['name']): number => events.filter((e) => e.name === event).length;
      expect(count('plane_changed')).toBe(2 * passes.length);
      expect(count('plane_change_started')).toBe(count('plane_changed'));
      expect(count('plane_change_refused')).toBe(0);
      expect(events.filter((e) => e.name === 'plane_change_ended').every((e) => e.detail.reason === 'done')).toBe(true);
    });

    if (['training', 'training-keys', 'roster'].includes(name)) it('presses a plane button with the stick in the middle and no other button', () => {
      const { events, inputs } = run(name).result;
      const presses = inputs.flatMap(({ command: c }) => (c.kind === 'input' && PLANE_BUTTONS.some((bit) => (c.buttons & bit) !== 0) ? [c] : []));
      expect(presses.length).toBeGreaterThan(0);
      for (const { fighter, x, z, buttons } of presses) {
        expect({ fighter, x, z }).toEqual({ fighter: PLAYER, x: 0, z: 0 });
        expect(PLANE_BUTTONS).toContain(buttons);
      }
      if (name === 'training') expect(events.some((e) => e.name === 'plane_changed' && e.detail.fighter === DUMMY)).toBe(false);
    });

    if (['training', 'training-keys', 'training-keys-slime', 'roster'].includes(name)) it('sets the height match for each guard check, and stand after it', () => {
      const { events } = run(name).result;
      const dummy: Record<string, unknown> = { 'dummy-mode': 'stand', 'dummy-height': 'stand' };
      let guards = 0;
      for (const { name: event, time, detail } of events) {
        if (event === 'training_setting_changed') dummy[String(detail.setting)] = detail.value;
        if (event !== 'move_started' || detail.fighter !== PLAYER) continue;
        const isGuard = dummy['dummy-mode'] === 'guard-all';
        expect(dummy['dummy-height'], `the height at tick ${time}`).toBe(isGuard ? 'match' : 'stand');
        if (isGuard) guards += 1;
      }
      expect(guards).toBeGreaterThan(0);
      expect(events.filter((e) => e.name === 'guard_failed')).toEqual([]);
    });

    if (name.startsWith('training-keys')) it('has the check of the hypers in the check of the scenario', () => {
      const { result } = run(name);
      const { styleId } = ctx.fighterById.get(scenario.fighters?.playerFighter ?? 'fox')!;
      expect(checkHypers(result.events, ctx.movesByStyle.get(styleId)!)).toEqual([]);
      const noShort = { ...result, events: result.events.filter((e) => e.name !== 'meter_short') };
      expect(scenario.check!(noShort).join()).toContain('must give the only meter_short');
    });
  });
}
