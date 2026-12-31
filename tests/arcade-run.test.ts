// The headless run of the arcade loop: the bot player, the checks and the replay (docs/ARCADE.md, section 18).
import { describe, expect, it } from 'vitest';
import {
  checkArcadeRun, checkCounts, checkCredits, checkGames, checkOrder, checkPhaseTimes, checkReplay, checkScores, checkTable, COIN_MODES,
  createCabinet, effectiveContext, EMPTY_SETTINGS, gamesOf, makeCabinetPlayer, replayArcade, rosterOf, runArcade, selectCount, stepCabinet, tickLimit,
  type ArcadeContext, type ArcadeRun, type CabinetEvent, type CabinetEventDetails, type CabinetEventName, type CabinetState, type HeldInput,
  type SettingsRecord, type StoredRun,
} from '../src/arcade/index.ts';
import { makeContext, stableStringify } from '../src/core/index.ts';
import { LAYOUTS } from '../src/shell/input.ts';
import { loadArcadeContext } from './helpers/arcade-context.ts';

/** The real content with four fighters on the select screen. A new fighter of the content changes no test here. */
const real = loadArcadeContext();
const { data, core: { content } } = real;
const full: ArcadeContext = {
  ...real, core:makeContext({ ...content, fighters: content.fighters.filter((f) => ['fox', 'dummy', 'quad', 'slime', 'tentacle'].includes(f.id)) }),
};
/** The real data with a game of 5 seconds and a move list of 1 second, so a test is fast. The scores of the first table are lower too. */
const ctx: ArcadeContext = {
  ...full,
  data: { ...data, game: { ...data.game, ticks: 300, listTicks: 60 }, table: data.table.map((row) => ({ ...row, score: row.score / 100 })) },
};

const free = runArcade({ seed: 1 }, ctx);
const two = runArcade({ seed: 2, coinMode: 'two', fighterId: 'quad' }, ctx);
/** The run of seed 7 in the default coin mode. Two tests read it. */
const seven = runArcade({ seed: 7 }, ctx);

function named<N extends CabinetEventName>(run: ArcadeRun, name: N): CabinetEventDetails[N][] {
  return run.events.filter((e) => e.name === name).map((e) => e.detail as CabinetEventDetails[N]);
}

/** The run with some of its events changed. Null takes an event out. */
function withEvents(run: ArcadeRun, change: (event: CabinetEvent) => CabinetEvent | null): ArcadeRun {
  return { ...run, events: run.events.map(change).filter((e) => e !== null) };
}

function withRecord(run: ArcadeRun, change: Partial<CabinetState['record']>): ArcadeRun {
  return { ...run, state: { ...run.state, record: { ...run.state.record, ...change } } };
}

function deepFreeze<T>(value: T): T {
  if (typeof value === 'object' && value !== null && !Object.isFrozen(value)) {
    Object.freeze(value);
    Object.values(value).forEach(deepFreeze);
  }
  return value;
}

describe('the bot player', () => {
  it.each(COIN_MODES)('plays two games and comes back to the attract mode in the coin mode %s', (coinMode) => {
    // In a game of 5 seconds, some seeds land no hit. This one lands a hit in each game.
    const run = coinMode === seven.coinMode ? seven : runArcade({ seed: 7, coinMode }, ctx);
    expect(run.finished).toBe(true);
    expect(gamesOf(run)).toHaveLength(2);
    expect(run.state.screen.phase).toBe('attract');
    expect(run.state.record.coinMode).toBe(coinMode);
    expect(checkArcadeRun(run, ctx)).toEqual([]);
  });

  it.each([['free', 0, 0], ['one', 2, 2], ['two', 4, 2]] as const)('in the mode %s, puts %i coins in and uses %i credits for two games', (coinMode, coins, credits) => {
    const run = runArcade({ seed: 5, coinMode }, ctx);
    expect(named(run, 'coin_in')).toHaveLength(coins);
    expect(named(run, 'credit_used')).toHaveLength(credits);
    expect(run.state.credits).toBe(0);
  });

  it.each(rosterOf(full))('takes the fighter %s when the caller names it', (fighterId) => {
    const run = runArcade({ seed: 3, fighterId }, ctx);
    expect(gamesOf(run).map((g) => g.fighterId)).toEqual([fighterId, fighterId]);
    expect(Math.min(...gamesOf(run).map((g) => g.score))).toBeGreaterThan(0);
  });

  it('refuses a fighter that is not on the select screen', () => {
    expect(() => makeCabinetPlayer(1, ctx, 'dummy')).toThrow('"dummy" is not on the select screen');
  });

  it('gives its three letters for each score in the table', () => {
    const entries = named(free, 'table_changed');
    expect(free.name).toMatch(/^[A-Z]{3}$/);
    expect(entries.length).toBeGreaterThan(0);
    expect(entries.every((e) => e.name === free.name)).toBe(true);
  });

  it('gives no name when the score is not in the table', () => {
    const high: ArcadeContext = { ...ctx, data: { ...ctx.data, table: ctx.data.table.map((row) => ({ ...row, score: 9_000_000 })) } };
    const run = runArcade({ seed: 1 }, high);
    expect(named(run, 'game_finished').map((g) => g.rank)).toEqual([0, 0]);
    expect(run.trail).not.toContain('initials');
    expect(checkArcadeRun(run, high)).toEqual([]);
  });

  it('changes the letters, the waits and the fighters with the seed', () => {
    const short: ArcadeContext = { ...ctx, data: { ...ctx.data, game: { ...ctx.data.game, ticks: 5, timeUpTicks: 2 } } };
    const runs = [1, 2, 3, 4, 5, 6, 7, 8].map((seed) => runArcade({ seed, games: 1 }, short));
    expect(new Set(runs.map((r) => r.name)).size).toBeGreaterThan(5);
    expect(new Set(runs.map((r) => r.inputs[0]?.tick)).size).toBeGreaterThan(5);
    expect(new Set(runs.flatMap((r) => gamesOf(r).map((g) => g.fighterId))).size).toBeGreaterThan(1);
    // Some seeds skip the power-on, and some see all of it.
    expect(new Set(runs.map((r) => r.trail.includes('notice'))).size).toBe(2);
  });

  it('never writes the state, and it never presses SERVICE', () => {
    const player = makeCabinetPlayer(1, ctx);
    let state = deepFreeze(createCabinet(ctx));
    const seen: HeldInput[] = [];
    for (let i = 0; i < 2000; i++) {
      const input = player.next(state);
      seen.push(input);
      state = deepFreeze(stepCabinet(state, { ...input, demo: [], key: null }, ctx).state);
    }
    expect(state.trail).toContain('playing');
    expect(seen.some((input) => input.service)).toBe(false);
  });

  it('goes back to the dummy when the fingers are lost: a full game has no quiet time near the wait limit of the fingers', () => {
    // Without the way back, this run held the stick against a wall for 402 ticks.
    const run = runArcade({ seed: 1, fighterId: 'quad', games: 1 }, full);
    const start = run.events.find((e) => e.name === 'game_started')?.time ?? 0;
    const ticks = [start, ...run.inputs.map((i) => i.tick).filter((t) => t > start && t < start + data.game.ticks), start + data.game.ticks];
    expect(Math.max(...ticks.map((t, i) => t - (ticks[i - 1] ?? t)))).toBeLessThan(300);
    expect(checkArcadeRun(run, full)).toEqual([]);
  });
});

describe('the run', () => {
  it('gives the same run two times for the same seed, and another one for another seed', () => {
    expect(runArcade({ seed: 1 }, ctx)).toEqual(free);
    expect(seven.hash).not.toBe(free.hash);
  });

  it('ends on the first tick of the attract mode after its games', () => {
    expect(free.finished).toBe(true);
    expect(free.state.tick).toBe(free.ticks);
    expect(free.state.screen).toMatchObject({ phase: 'attract', ticks: 0 });
  });

  it('plays the number of games that the caller wants', () => {
    const run = runArcade({ seed: 1, games: 3 }, ctx);
    expect(gamesOf(run)).toHaveLength(3);
    expect(checkArcadeRun(run, ctx)).toEqual([]);
  });

  it('keeps the full trail, also when the trail of the cabinet is shorter', () => {
    const small: ArcadeContext = { ...ctx, data: { ...ctx.data, trailMax: 4 } };
    const run = runArcade({ seed: 1 }, small);
    expect(run.state.trail).toHaveLength(4);
    expect(run.trail).toEqual(free.trail);
    expect(checkOrder(run, small)).toEqual([]);
  });

  it('stops at the tick limit, and the check says so', () => {
    const run = runArcade({ seed: 1, maxTicks: 700 }, ctx);
    expect(run.ticks).toBe(700);
    expect(run.finished).toBe(false);
    expect(checkGames(run, ctx).join()).toContain('did not end in 700 ticks');
  });

  it('has a tick limit above the time of a good run', () => {
    expect(tickLimit(full, 2)).toBe(630 + 2 * (2640 + selectCount(full) * 60 + 600 + 3720 + 1200 + 240 + 1800));
    expect(free.ticks).toBeLessThan(tickLimit(ctx, 2));
  });

  it('gives the same hash from the stored inputs, also after JSON', () => {
    expect(replayArcade(free, ctx)).toBe(free.hash);
    const stored = JSON.parse(JSON.stringify({ coinMode: two.coinMode, ticks: two.ticks, inputs: two.inputs })) as ArcadeRun;
    expect(replayArcade(stored, ctx)).toBe(two.hash);
  });

  it('stores the commands of the demo, so the replay needs no bot', () => {
    // A slow look at the attract mode shows the demo. One of these seeds has it.
    let seen: ArcadeRun | undefined;
    for (const seed of [1, 2, 3, 4, 5, 6]) {
      const run = runArcade({ seed, games: 1 }, ctx);
      if (run.inputs.some((i) => i.demo.length > 0)) {
        seen = run;
        break;
      }
    }
    expect(seen?.trail).toContain('demo');
    if (seen) expect(replayArcade(seen, ctx)).toBe(seen.hash);
  });

  it('has only integers in the final state', () => {
    expect(() => stableStringify(two.state)).not.toThrow();
  });
});

describe('a run with settings', () => {
  const settings: SettingsRecord = {
    ...EMPTY_SETTINGS, keys: { layout: 'custom', custom: LAYOUTS.classic }, game: { ...EMPTY_SETTINGS.game, ticks: 400, opponent: 'quad' },
  };
  const run = runArcade({ seed: 6, settings }, ctx);

  it('plays each game for the chosen time, and passes each check', () => {
    expect(run.finished).toBe(true);
    expect(run.state.settings).toEqual(settings);
    expect(run.state.record.counts.playTicks).toBe(2 * 400);
    expect(checkArcadeRun(run, ctx)).toEqual([]);
  });

  it('gives the same hash in its replay, also after JSON', () => {
    expect(replayArcade(run, ctx)).toBe(run.hash);
    const { coinMode, ticks, inputs } = run;
    expect(replayArcade(JSON.parse(JSON.stringify({ coinMode, settings, ticks, inputs })) as StoredRun, ctx)).toBe(run.hash);
  });

  it('gives another hash without its settings', () => {
    const { coinMode, ticks, inputs } = run;
    expect(replayArcade({ coinMode, ticks, inputs }, ctx)).not.toBe(run.hash);
  });

  it('has a tick limit and a phase limit from the chosen time', () => {
    const long = { ...settings, game: { ...settings.game, ticks: 1800 } };
    expect(tickLimit(effectiveContext({ settings: long }, ctx), 2)).toBe(tickLimit(ctx, 2) + 2 * (1800 - 300));
    expect(checkPhaseTimes({ ...run, settings: EMPTY_SETTINGS }, ctx).join()).toContain('stuck: playing lasted 520 ticks');
  });
});

describe('the checks', () => {
  it('find nothing in a good run', () => {
    expect(checkArcadeRun(free, ctx)).toEqual([]);
    expect(checkArcadeRun(two, ctx)).toEqual([]);
  });

  it('order: find a phase that cannot come after the one before it', () => {
    const trail = free.trail.filter((entry) => entry !== 'playing');
    expect(checkOrder({ ...free, trail, state: { ...free.state, trail } }, ctx)).toContain('order: gameover came after setup');
  });

  it('order: find a run that does not start with the logo', () => {
    const trail = free.trail.slice(1);
    expect(checkOrder({ ...free, trail, state: { ...free.state, trail } }, ctx).join()).toContain('and not with logo');
  });

  it('order: find a trail that is not the one of the events', () => {
    expect(checkOrder({ ...free, state: { ...free.state, trail: ['logo'] } }, ctx)).toEqual(['order: the trail of the cabinet is not the trail of its events']);
  });

  it('order: let only a paid mode go from the demo to the title', () => {
    const trail = ['logo', 'title', 'demo', 'title'] as const;
    const run = { ...free, trail, state: { ...free.state, trail } };
    expect(checkOrder({ ...run, coinMode: 'one' }, ctx)).toEqual([]);
    expect(checkOrder(run, ctx)).toEqual(['order: title came after demo']);
  });

  it('time: find a phase that is too long', () => {
    const late = withEvents(free, (e) => (e.name === 'phase_changed' && e.detail.to === 'gameover' ? { ...e, time: e.time + 5000 } : e));
    expect(checkPhaseTimes(late, ctx).join()).toMatch(/stuck: playing lasted \d+ ticks from tick \d+, the limit is 480/);
  });

  it('time: find a last phase that does not end', () => {
    expect(checkPhaseTimes({ ...free, ticks: free.ticks + 5000 }, ctx)).toHaveLength(1);
  });

  it('games: find a game with no game_finished', () => {
    const problems = checkGames(withEvents(free, (e) => (e.name === 'game_finished' ? null : e)), ctx).join();
    expect(problems).toContain('the game before it has no game_finished');
    expect(problems).toContain('the last game has no game_finished');
    expect(problems).toContain('0 games ended, and the run wants 2');
  });

  it('games: find a game_finished with no game', () => {
    expect(checkGames(withEvents(free, (e) => (e.name === 'game_started' ? null : e)), ctx).join()).toContain('has no game');
  });

  const noScore = withEvents(free, (e) => (e.name === 'game_finished' ? { ...e, detail: { ...e.detail, score: 0 } } : e));

  it('score: find a score of 0', () => {
    expect(checkScores(noScore, ctx)).toHaveLength(2);
  });

  it('score: let a fighter with no moves end with 0, and never below', () => {
    const noMoves: ArcadeContext = { ...ctx, core: { ...ctx.core, movesByStyle: new Map() } };
    expect(checkScores(noScore, noMoves)).toEqual([]);
    const below = withEvents(free, (e) => (e.name === 'game_finished' ? { ...e, detail: { ...e.detail, score: -1 } } : e));
    expect(checkScores(below, noMoves)).toHaveLength(2);
  });

  it('table: find a table with another name', () => {
    const table = free.state.record.table.map((row) => (row.name === free.name ? { ...row, name: 'ZZZ' } : row));
    expect(checkTable(withRecord(free, { table }), ctx).join()).toContain('table: it has');
  });

  it('table: find a wrong rank', () => {
    const wrong = withEvents(free, (e) => (e.name === 'game_finished' ? { ...e, detail: { ...e.detail, rank: 0 } } : e));
    expect(checkTable(wrong, ctx).join()).toContain('has the rank 0');
  });

  it.each(['coinsIn', 'creditsUsed', 'gamesStarted', 'gamesFinished', 'playTicks', 'bestScore'] as const)('counts: find a wrong %s', (key) => {
    const { counts } = two.state.record;
    const problems = checkCounts(withRecord(two, { counts: { ...counts, [key]: counts[key] + 1 } }), ctx);
    expect(problems).toEqual([`counts: ${key} is ${counts[key] + 1}, and the events give ${counts[key]}`]);
  });

  it('credits: find a number below 0 and a number above the limit', () => {
    expect(checkCredits({ ...two, credits: { min: -1, max: 1 } }, ctx)).toEqual(['credits: they went down to -1']);
    expect(checkCredits({ ...two, credits: { min: 0, max: 10 } }, ctx)).toEqual(['credits: they went up to 10, the limit is 9']);
  });

  it('replay: find an input that is not the one of the run', () => {
    // The START that opens the first select screen. The START in the power-on can come so late that it changes nothing after it.
    const opened = free.events.find((e) => e.name === 'phase_changed' && e.detail.to === 'select')?.time;
    const start = free.inputs.findIndex((input) => input.tick === opened);
    expect(free.inputs[start]?.start).toBe(true);
    expect(checkReplay({ ...free, inputs: free.inputs.toSpliced(start, 1) }, ctx).join()).toContain('replay: the stored inputs give the hash');
  });
});
