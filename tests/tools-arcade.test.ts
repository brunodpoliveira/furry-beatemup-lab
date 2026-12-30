// `pnpm fb arcade`: the options, the run folder and the sweep (docs/ARCADE.md, section 18).
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { replayArcade, rosterOf, runArcade, type ArcadeContext, type ArcadeRun } from '../src/arcade/index.ts';
import { arcadeChoice, cmdArcade, loadArcadeContext, runArcadeAndRecord } from '../tools/arcade.ts';
import { GOLDEN_FILE, GOLDEN_SEEDS, main } from '../tools/fb.ts';
import { readSummary } from '../tools/lib/runfolder.ts';
import * as golden from './helpers/golden.ts';

const full = loadArcadeContext();
/** The real data with a game of 5 seconds, so a test is fast. */
const ctx: ArcadeContext = { ...full, data: { ...full.data, game: { ...full.data.game, ticks: 300 } } };

let parent = '';
beforeAll(() => {
  parent = mkdtempSync(join(tmpdir(), 'fb-arcade-'));
});
afterAll(() => rmSync(parent, { recursive: true, force: true }));

/** Runs a command of `fb` with no text on the screen. Gives the exit code and the text. */
async function quiet(args: string[]): Promise<{ code: number; text: string }> {
  const log = vi.spyOn(console, 'log').mockImplementation(() => undefined);
  try {
    const code = await main(args);
    return { code, text: log.mock.calls.flat().join('\n') };
  } finally {
    log.mockRestore();
  }
}

it('the golden hashes of `fb hashes` have the place and the seeds that the tests read', () => {
  expect({ file: golden.GOLDEN_FILE, seeds: golden.GOLDEN_SEEDS }).toEqual({ file: GOLDEN_FILE, seeds: GOLDEN_SEEDS });
});

describe('the options', () => {
  it('have two games, and no coin mode and no fighter, as the default', () => {
    expect(arcadeChoice([], ctx)).toEqual({ games: 2 });
  });

  it('read the coin mode, the fighter and the games', () => {
    expect(arcadeChoice(['--seed', '3', '--coin', 'two', '--fighter', 'quad', '--games', '4'], ctx)).toEqual({ coinMode: 'two', fighterId: 'quad', games: 4 });
  });

  it.each([
    [['--coin', 'three'], '--coin wants free, one, two'],
    [['--coin'], '--coin wants a value'],
    [['--fighter', 'dummy'], `--fighter wants ${rosterOf(full).join(', ')}, got "dummy"`],
    [['--games', '0'], '--games wants an integer from 1 to 20'],
    [['--games', 'x'], '--games wants an integer from 1 to 20'],
  ])('refuse %j', (args, message) => {
    expect(() => arcadeChoice(args, ctx)).toThrow(message);
  });

  it('refuse a seed that is not an integer', () => {
    expect(() => cmdArcade([], [Number.NaN])).toThrow('--seed wants an integer');
  });

  it('are in the help text of fb', async () => {
    expect((await quiet(['help'])).text).toContain('arcade [--seed N | --seeds A..B] [--coin free|one|two] [--fighter <id>] [--games N]');
  });
});

describe('the run folder', () => {
  it('of one seed has the summary, the event log and the inputs', async () => {
    const { dir, clean } = runArcadeAndRecord([3], { coinMode: 'two', fighterId: 'quad' }, ctx, parent);
    expect(clean).toBe(true);
    const summary = readSummary(dir);
    expect(summary).toMatchObject({ clean: true, mode: 'arcade', seed: 3, coin: 'two', fighter: 'quad', failures: [] });
    expect(summary.trail).toContain('playing');
    expect(summary.counts).toMatchObject({ coin_in: 4, credit_used: 2, game_started: 2, game_finished: 2 });
    expect(summary.bookkeeping).toMatchObject({ coinsIn: 4, creditsUsed: 2, gamesStarted: 2, gamesFinished: 2, playTicks: 600 });
    const events = readFileSync(join(dir, 'events.jsonl'), 'utf8').trim().split('\n').map((line) => JSON.parse(line) as { name: string });
    expect(events.filter((e) => e.name === 'game_finished')).toHaveLength(2);
    expect(await quiet(['triage', dir])).toEqual({ code: 0, text: `CLEAN ${dir} (arcade)` });
  });

  it('has inputs that give the hash of the summary again', () => {
    const { dir, outcomes } = runArcadeAndRecord([4], {}, ctx, join(parent, 'replay'));
    const stored = JSON.parse(readFileSync(join(dir, 'inputs.json'), 'utf8')) as ArcadeRun & { expectedHash: string };
    expect(stored.expectedHash).toBe(outcomes[0]?.hash);
    expect(replayArcade(stored, ctx)).toBe(stored.expectedHash);
  });

  it('of a sweep has one row for each seed', () => {
    const { dir, clean } = runArcadeAndRecord([1, 2, 3], { games: 1 }, ctx, parent);
    expect(clean).toBe(true);
    const summary = readSummary(dir);
    expect(summary).toMatchObject({ clean: true, mode: 'arcade-sweep', seeds: '1..3', counts: { runs: 3, clean: 3 } });
    const rows = summary.outcomes as { seed: number; hash: string; games: { score: number }[] }[];
    expect(rows.map((r) => r.seed)).toEqual([1, 2, 3]);
    expect(rows.every((r) => r.hash.length === 14 && r.games.length === 1)).toBe(true);
    expect(existsSync(join(dir, 'events.jsonl'))).toBe(false);
  });

  it('of a crash in one seed is DIRTY, names the seed, and has the rows of the other seeds', async () => {
    const { dir, clean, outcomes } = runArcadeAndRecord([1, 2], { games: 1 }, ctx, join(parent, 'crash'), (options, on) => {
      if (options.seed === 1) throw new Error('a test crash');
      return runArcade(options, on);
    });
    expect(clean).toBe(false);
    expect(outcomes.map((o) => o.clean)).toEqual([false, true]);
    const { code, text } = await quiet(['triage', dir]);
    expect(code).toBe(1);
    expect(text).toContain('DIRTY');
    expect(text).toContain('seed 1: crash: a test crash');
  });

  it('of one run with a problem is DIRTY and keeps its event log', () => {
    const { dir, clean } = runArcadeAndRecord([1], { maxTicks: 200 }, ctx, join(parent, 'short'));
    expect(clean).toBe(false);
    expect(readSummary(dir).failures.join()).toContain('did not end in 200 ticks');
    expect(existsSync(join(dir, 'events.jsonl'))).toBe(true);
  });
});
