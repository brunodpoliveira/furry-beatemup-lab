// The proof of the hypers in the scenario runs, the reach of a grab with a run, and the hypers of the bots in a fight (task 0734).
import { describe, expect, it } from 'vitest';
import { createCabinet, runArcade, stepCabinet, type CabinetInput } from '../src/arcade/index.ts';
import type { Move } from '../src/content/schema.ts';
import {
  BUTTON_ORDER, createGame, DUMMY, PLAYER, step, type Command, type GameEvent, type GameState, type InputState,
} from '../src/core/index.ts';
import { findScenario, keyFrameCommands, makeKeyPlayer, runScenario, SCENARIOS, type SimResult } from '../src/drivers/index.ts';
import { hitSpans, isInSpans } from '../src/drivers/reach.ts';
import { checkHypers, hyperHeads, needsMiss, runsToGrab } from '../src/drivers/signature.ts';
import { loadArcadeContext } from '../tools/arcade.ts';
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

// --- the check --------------------------------------------------------------------------------------------------

describe('the check of the hypers', () => {
  const runs = new Map<string, SimResult>();
  const run = (name: string): SimResult => {
    const result = runs.get(name) ?? runScenario(findScenario(name), 1, { ctx });
    runs.set(name, result);
    return result;
  };
  const moves = movesOf('quad');
  const [first] = hyperHeads(moves);
  const beatdown = moves.find((m) => m.endsOnGuard)!;
  const grab = moves.find((m) => m.group === 'hyper' && runsToGrab(m))!;
  const failures = (change: (e: GameEvent) => GameEvent | null): string[] =>
    checkHypers(run('training-keys-quad').events.map(change).filter((e) => e !== null), moves);
  const lost = (name: GameEvent['name'], m: Move) => (e: GameEvent): GameEvent | null => (e.name === name && e.detail.moveId === m.id ? null : e);

  const names = SCENARIOS.map((s) => s.name).filter((name) => name.startsWith('training-keys'));

  it('covers the three hypers of nine styles, in the order of their buttons', () => {
    const heads = names.map((name) => hyperHeads(movesOf(findScenario(name).fighters?.playerFighter ?? 'fox')));
    expect(heads.map((list) => list.map((m) => m.input.buttons.join('+')))).toEqual(Array(9).fill(['lp+mp', 'lk+mk', 'hp+hk']));
    expect(new Set(heads.flat().map((m) => m.id)).size).toBe(27);
  });

  it.each(names)('is a part of the check of %s', (name) => {
    const { events } = run(name);
    const { check } = findScenario(name);
    const own = movesOf(findScenario(name).fighters?.playerFighter ?? 'fox');
    expect(checkHypers(events, own)).toEqual([]);
    const noShort = { ...run(name), events: events.filter((e) => e.name !== 'meter_short') };
    expect(check!(noShort).join()).toContain('must give the only meter_short');
  });

  it('finds a start with no motion and a start with no freeze', () => {
    for (const m of hyperHeads(moves)) {
      const failure = `${m.id}: no start by its input with its freeze`;
      expect(failures(lost('motion_read', m))).toEqual([failure]);
      expect(failures(lost('freeze_started', m))).toEqual([failure]);
    }
  });

  it('finds a beatdown with no guard proof and with no miss', () => {
    expect(failures(lost('guarded', beatdown))).toContain(`${beatdown.id}: no guard stopped it before its hold`);
    expect(failures((e) => (e.name === 'move_ended' && e.detail.moveId === beatdown.id ? { ...e, detail: { ...e.detail, reason: 'replace' } } : e)))
      .toEqual([`${beatdown.id}: no miss from far away`]);
  });

  it('finds a grab that took no guard, whose run took no target, and that did not miss', () => {
    expect(failures((e) => (e.name === 'status_changed' && e.detail.from === 'guard' && e.detail.to === 'thrown'
      ? { ...e, detail: { ...e.detail, from: 'neutral' } } : e))).toEqual([`${grab.id}: it took no dummy that guards`]);
    expect(failures(lost('move_active', grab))).toEqual([`${grab.id}: its run took no target`]);
    expect(failures(lost('grab_missed', grab))).toEqual([`${grab.id}: no miss from far away`]);
  });

  it('finds a second meter_short and one with some meter', () => {
    const wrong = `the input of ${first!.id} with an empty meter must give the only meter_short`;
    const { events } = run('training-keys-quad');
    const short = events.find((e) => e.name === 'meter_short')!;
    expect(checkHypers([...events, short], moves).join()).toContain(wrong);
    expect(failures((e) => (e === short ? { ...e, detail: { ...e.detail, meter: 10 } } : e)).join()).toContain(wrong);
  });

  it('asks for a miss only of a beatdown and of a grab with a run', () => {
    const fox = movesOf('fox');
    expect(fox.filter(needsMiss).every((m) => m.endsOnGuard === true)).toBe(true);
    expect(moves.filter(needsMiss)).toEqual([beatdown, grab].sort((a, b) => moves.indexOf(a) - moves.indexOf(b)));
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
    const { inputs, ticks } = runArcade({ seed }, arcade);
    let state = createCabinet(arcade);
    let next = 0;
    let hypers = 0;
    let short = 0;
    while (state.tick < ticks) {
      const record = inputs[next];
      let input: CabinetInput = { ...state.held, demo: [], key: null };
      if (record?.tick === state.tick) {
        const { tick: _tick, ...now } = record;
        input = now;
        next += 1;
      }
      const isGame = state.screen.phase === 'playing';
      const result = stepCabinet(state, input, arcade);
      state = result.state;
      if (isGame) hypers += result.coreEvents.filter((e) => e.name === 'freeze_started' && byPlayer(e)).length;
      short += result.coreEvents.filter((e) => e.name === 'meter_short').length;
    }
    expect(short).toBe(0);
    expect(hypers).toBeGreaterThan(0);
    total += hypers;
  });

  it('start 5 hypers or more in these runs', () => {
    expect(total).toBeGreaterThanOrEqual(5);
  });
});
