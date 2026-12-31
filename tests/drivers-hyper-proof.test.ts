// The hypers of the scenarios (drivers-planes.test.ts has their check), the reach of a grab with a run, and the hypers of the bots in a fight (task 0734).
import { describe, expect, it } from 'vitest';
import { createCabinet, DEFAULT_GAMES, makeCabinetPlayer, makeDemoPilot, stepCabinet, tickLimit } from '../src/arcade/index.ts';
import type { Move } from '../src/content/schema.ts';
import {
  BUTTON_ORDER, createGame, DUMMY, PLAYER, step, type Command, type GameEvent, type GameState, type InputState,
} from '../src/core/index.ts';
import { findScenario, keyFrameCommands, makeKeyPlayer, SCENARIOS } from '../src/drivers/index.ts';
import { hitSpans, isInSpans } from '../src/drivers/reach.ts';
import { hyperHeads, runsToGrab } from '../src/drivers/signature.ts';
import { loadArcadeContext } from './helpers/arcade-context.ts';
import { loadContext } from './helpers/context.ts';

const ctx = loadContext();
const movesOf = (fighter: string): readonly Move[] => ctx.movesByStyle.get(ctx.fighterById.get(fighter)!.styleId)!;
const byPlayer = (e: GameEvent): boolean => (e.detail.fighter ?? e.detail.attacker) === PLAYER;

// --- the reach --------------------------------------------------------------------------------------------------

describe('the reach of a grab with a run', () => {
  const runners = [...new Set(ctx.content.fighters.map((f) => f.styleId))]
    .flatMap((styleId) => (ctx.movesByStyle.get(styleId) ?? []).filter(runsToGrab)
      .map((m) => [m.id, m, ctx.content.fighters.find((f) => f.styleId === styleId)!.id] as const));

  /** The distance on the tick of the start, and true when the grab took the dummy. */
  function play(m: Move, fighter: string, gap: number): { readonly distance: number; readonly took: boolean } {
    let state: GameState = createGame({ seed: 1, playerFighter: fighter, playerMeter: 3000 }, ctx);
    const [player, dummy] = [state.fighters[PLAYER]!, state.fighters[DUMMY]!];
    dummy.pos.x = player.pos.x + gap;
    let distance = -1;
    let took = false;
    const tick = (commands: Command[] = []): void => {
      const result = step(state, commands, ctx);
      state = result.state;
      if (result.events.some((e) => e.name === 'move_started' && e.detail.moveId === m.id)) {
        distance = state.fighters[DUMMY]!.pos.x - state.fighters[PLAYER]!.pos.x;
      }
      took ||= result.events.some((e) => e.name === 'grab_connected' && e.detail.moveId === m.id);
    };
    const mask = m.input.buttons.reduce((all, b) => all | (1 << BUTTON_ORDER.indexOf(b)), 0);
    for (const [x, z, buttons] of [[0, 1, 0], [1, 1, 0], [1, 0, 0], [0, 0, mask], [0, 0, 0]] as const) {
      tick([{ kind: 'input', fighter: PLAYER, x, z, buttons }]);
    }
    for (let i = 0; i < m.freezeTicks + m.startup + m.active + 5; i++) tick();
    return { distance, took };
  }

  it('is in the content', () => {
    expect(runners.length).toBeGreaterThan(0);
  });

  it.each(runners)('of %s is the reach that the core gives, to the exact far edge', (_, m, fighter) => {
    const spans = hitSpans(m, { scalePermille: 1000, gravity: 50, y: 0, speedY: 0 }, { halfW: 2000, h: 17000 });
    const far = Math.max(...spans.map((s) => s.far));
    expect(far).toBeGreaterThan(m.grab?.rangeTmm ?? 0);
    const plays = Array.from({ length: 41 }, (_x, i) => play(m, fighter, far - 1000 + i * 75));
    expect(new Set(plays.map((p) => p.took))).toEqual(new Set([true, false]));
    for (const { distance, took } of plays) {
      // The range of a grab has its last unit in it. The spans have open edges, so the driver never uses that unit.
      expect(took, `from ${distance}, the far edge is ${far}`).toBe(distance <= far);
      if (distance !== far) expect(isInSpans(spans, distance)).toBe(took);
    }
  });
});

// --- the scenarios ----------------------------------------------------------------------------------------------

describe('the scripts with real inputs', () => {
  // tests/helpers/seed-one.ts proves that the check of each of these scenarios has the check of the hypers.
  const names = SCENARIOS.map((s) => s.name).filter((name) => name.startsWith('training-keys'));

  it('covers the three hypers of ten styles, in the order of their buttons', () => {
    const heads = names.map((name) => hyperHeads(movesOf(findScenario(name).fighters?.playerFighter ?? 'fox')));
    expect(heads.map((list) => list.map((m) => m.input.buttons.join('+')))).toEqual(Array(10).fill(['lp+mp', 'lk+mk', 'hp+hk']));
    expect(new Set(heads.flat().map((m) => m.id)).size).toBe(30);
  });
});

// --- the bots in a fight ----------------------------------------------------------------------------------------

/** The key player in a room where the training keys do nothing, as in the cabinet. */
function fight(fighter: string, seed: number, dummyMode: GameState['training']['dummyMode'], ticks: number): GameEvent[] {
  const player = makeKeyPlayer(seed);
  let state = createGame({ seed, playerFighter: fighter, playerMeter: 3000 }, ctx);
  state.training.dummyMode = dummyMode;
  let held: InputState = { x: 0, z: 0, buttons: 0 };
  const events: GameEvent[] = [];
  for (let i = 0; i < ticks; i++) {
    const next = keyFrameCommands(player.next(state, ctx), held, state);
    held = next.held;
    const result = step(state, next.commands.filter((c) => c.kind === 'input'), ctx);
    state = result.state;
    events.push(...result.events);
  }
  return events;
}

const startsOf = (events: readonly GameEvent[], ids: ReadonlySet<unknown>): GameEvent[] =>
  events.filter((e) => e.name === 'move_started' && byPlayer(e) && ids.has(e.detail.moveId));

describe('the key player in a fight', () => {
  const MARTIAL = new Set(['beatdown', 'martial']);

  it.each(['fox', 'quad', 'slime', 'wolf'])('uses the hypers of %s with the meter for them, and each beatdown and martial hyper comes from a cancel', (fighter) => {
    const heads = hyperHeads(movesOf(fighter));
    const all = [1, 2, 3].flatMap((seed) => {
      const events = fight(fighter, seed, 'stand', 3600);
      expect(events.filter((e) => e.name === 'meter_short')).toEqual([]);
      return startsOf(events, new Set(heads.map((m) => m.id)));
    });
    expect(all.length).toBeGreaterThanOrEqual(3);
    const inChain = new Set(heads.filter((m) => MARTIAL.has(m.hyperKind ?? '')).map((m) => m.id));
    for (const e of all.filter((s) => inChain.has(String(s.detail.moveId)))) expect(e.detail.cancelOf, `tick ${e.time}`).not.toBeNull();
  });

  it.each(['quad', 'slime', 'bear', 'wolf'])('takes a grab of %s against an opponent that guards, and the grab connects', (fighter) => {
    const grabs = new Set(hyperHeads(movesOf(fighter)).filter((m) => m.type === 'grab').map((m) => m.id));
    const events = fight(fighter, 1, 'guard-all', 3600);
    expect(events.filter((e) => e.name === 'meter_short')).toEqual([]);
    expect(startsOf(events, grabs).length).toBeGreaterThan(0);
    expect(events.some((e) => e.name === 'grab_connected' && grabs.has(String(e.detail.moveId)))).toBe(true);
  });
});

describe('the bots of the cabinet', () => {
  const arcade = loadArcadeContext();
  let total = 0;

  it.each([1, 2, 3, 4, 5])('start a hyper in the games of seed %i, and no input comes with too little meter', (seed) => {
    // The loop of `runArcade`. That function does not give the events of the core, and a replay of its inputs takes the time of a second run.
    const player = makeCabinetPlayer(seed, arcade);
    const pilot = makeDemoPilot(arcade.core);
    let state = createCabinet(arcade);
    let games = 0;
    let hypers = 0;
    let short = 0;
    while (state.tick < tickLimit(arcade, DEFAULT_GAMES) && !(games >= DEFAULT_GAMES && state.screen.phase === 'attract')) {
      const isGame = state.screen.phase === 'playing';
      const result = stepCabinet(state, { ...player.next(state), demo: pilot.commands(state), key: null }, arcade);
      pilot.note(result.events);
      state = result.state;
      games += result.events.filter((e) => e.name === 'game_finished').length;
      if (isGame) hypers += result.coreEvents.filter((e) => e.name === 'freeze_started' && byPlayer(e)).length;
      short += result.coreEvents.filter((e) => e.name === 'meter_short').length;
    }
    expect(games).toBe(DEFAULT_GAMES);
    expect(short).toBe(0);
    expect(hypers).toBeGreaterThan(0);
    total += hypers;
  });

  it('start 5 hypers or more in these runs', () => {
    expect(total).toBeGreaterThanOrEqual(5);
  });
});
