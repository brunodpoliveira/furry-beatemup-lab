// `pnpm fb arcade`: headless runs of the whole arcade loop with a bot player (docs/ARCADE.md, section 18).

import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  checkArcade, checkArcadeRun, COIN_MODES, DEFAULT_GAMES, gamesOf, rosterOf, runArcade,
  type ArcadeContext, type ArcadeRun, type ArcadeRunOptions, type CoinMode, type PlayedGame,
} from '../src/arcade/index.ts';
import { makeArcadeContext } from '../src/shell/arcade/cabinet-sounds.ts';
import { CONTENT_DIR, loadContext } from './content.ts';
import { applyGates } from './lib/gate.ts';
import { gitInfo } from './lib/gitinfo.ts';
import { makeRunFolder, writeEvents, writeJson } from './lib/runfolder.ts';

const MAX_GAMES = 20;

/** The checked content with content/arcade.json. Throws with the problems when it is not CLEAN. */
export function loadArcadeContext(dir = CONTENT_DIR): ArcadeContext {
  const core = loadContext(dir);
  const { value, problems } = checkArcade(JSON.parse(readFileSync(join(dir, 'arcade.json'), 'utf8')), core.content);
  if (!value) throw new Error(`arcade.json is DIRTY: ${problems.join(' | ')}`);
  return makeArcadeContext(value, core);
}

export type ArcadeChoice = Omit<ArcadeRunOptions, 'seed'>;

/** Reads the options of the command, except for the seeds. Throws on a wrong one. */
export function arcadeChoice(args: readonly string[], ctx: ArcadeContext): ArcadeChoice {
  const flag = (name: string): string | undefined => {
    const i = args.indexOf(name);
    if (i < 0) return undefined;
    const value = args[i + 1];
    if (value === undefined || value.startsWith('--')) throw new Error(`${name} wants a value`);
    return value;
  };
  const coinMode = flag('--coin');
  if (coinMode !== undefined && !COIN_MODES.includes(coinMode as CoinMode)) throw new Error(`--coin wants ${COIN_MODES.join(', ')}, got "${coinMode}"`);
  const fighterId = flag('--fighter');
  const roster = rosterOf(ctx);
  if (fighterId !== undefined && !roster.includes(fighterId)) throw new Error(`--fighter wants ${roster.join(', ')}, got "${fighterId}"`);
  const games = Number(flag('--games') ?? DEFAULT_GAMES);
  if (!Number.isInteger(games) || games < 1 || games > MAX_GAMES) throw new Error(`--games wants an integer from 1 to ${MAX_GAMES}`);
  return { games, ...(coinMode !== undefined ? { coinMode: coinMode as CoinMode } : {}), ...(fighterId !== undefined ? { fighterId } : {}) };
}

export interface ArcadeOutcome {
  seed: number;
  clean: boolean;
  hash: string;
  ticks: number;
  /** The letters of the bot player. */
  name: string;
  games: PlayedGame[];
  failures: string[];
}

function countEvents(run: ArcadeRun): Record<string, number> {
  const counts: Record<string, number> = {};
  for (const e of run.events) counts[e.name] = (counts[e.name] ?? 0) + 1;
  return counts;
}

type Runner = (options: ArcadeRunOptions, ctx: ArcadeContext) => ArcadeRun;

/** One seed. A crash is a failure of this seed, and the sweep goes on. */
function judge(options: ArcadeRunOptions, ctx: ArcadeContext, runner: Runner): { outcome: ArcadeOutcome; run: ArcadeRun | null } {
  const { seed } = options;
  try {
    const run = runner(options, ctx);
    const failures = checkArcadeRun(run, ctx);
    return { run, outcome: { seed, clean: failures.length === 0, hash: run.hash, ticks: run.ticks, name: run.name, games: gamesOf(run), failures } };
  } catch (err) {
    const { message, stack } = err as Error;
    const at = stack?.split('\n').find((line) => line.trim().startsWith('at '))?.trim() ?? '';
    return { run: null, outcome: { seed, clean: false, hash: '', ticks: 0, name: '', games: [], failures: [`crash: ${message} ${at}`.trim()] } };
  }
}

/** Runs one seed or a range of seeds. Returns the run folder and the outcome of each seed. `runner` is for the tests. */
export function runArcadeAndRecord(
  seeds: readonly number[], choice: ArcadeChoice, ctx: ArcadeContext, parent?: string, runner: Runner = runArcade,
): { dir: string; clean: boolean; outcomes: ArcadeOutcome[] } {
  const sweep = seeds.length > 1;
  const dir = makeRunFolder(sweep ? 'arcade-sweep' : 'arcade', parent);
  const t0 = performance.now();
  const judged = seeds.map((seed) => {
    const { run, outcome } = judge({ ...choice, seed }, ctx, runner);
    return { outcome, run: sweep ? null : run };
  });
  const outcomes = judged.map((j) => j.outcome);
  const clean = outcomes.every((o) => o.clean);
  const head = {
    coin: choice.coinMode ?? ctx.data.coins.defaultMode, fighter: choice.fighterId ?? null, gamesWanted: choice.games ?? DEFAULT_GAMES,
    seconds: Number(((performance.now() - t0) / 1000).toFixed(1)),
  };
  if (sweep) {
    writeJson(join(dir, 'summary.json'), {
      clean, mode: 'arcade-sweep', seeds: `${seeds[0]}..${seeds.at(-1)}`, ...head,
      counts: { runs: outcomes.length, clean: outcomes.filter((o) => o.clean).length },
      failures: outcomes.flatMap((o) => o.failures.map((f) => `seed ${o.seed}: ${f}`)),
      outcomes,
    });
  } else {
    const run = judged[0]?.run;
    if (run) {
      writeEvents(dir, run.events);
      writeJson(join(dir, 'inputs.json'), {
        seed: run.seed, coinMode: run.coinMode, games: run.games, ticks: run.ticks, expectedHash: run.hash, ...gitInfo(), inputs: run.inputs,
      });
    }
    writeJson(join(dir, 'summary.json'), {
      mode: 'arcade', ...head, ...outcomes[0], trail: run?.trail ?? [], counts: run ? countEvents(run) : {},
      bookkeeping: run?.state.record.counts ?? null, table: run?.state.record.table ?? [],
    });
  }
  return { dir, clean, outcomes };
}

/** `pnpm fb arcade [--seed N | --seeds A..B] [--coin free|one|two] [--fighter <id>] [--games N]`. `fb.ts` reads the seeds. */
export function cmdArcade(args: readonly string[], seeds: readonly number[]): number {
  const wrong = seeds.find((seed) => !Number.isSafeInteger(seed) || seed < 0);
  if (wrong !== undefined) throw new Error('--seed wants an integer from 0');
  const ctx = loadArcadeContext();
  const choice = arcadeChoice(args, ctx);
  applyGates('fb arcade');
  const { dir, clean, outcomes } = runArcadeAndRecord(seeds, choice, ctx);
  for (const o of outcomes) {
    const games = o.games.map((g) => `${g.fighterId} ${g.score}${g.rank > 0 ? ` (rank ${g.rank})` : ''}`).join(', ');
    console.log(`${o.clean ? 'ok  ' : 'FAIL'} seed ${o.seed}: ${games || 'no game'}`);
    for (const f of o.failures) console.log(`  - ${f}`);
  }
  console.log(`${clean ? 'CLEAN' : 'DIRTY'} ${dir}`);
  return clean ? 0 : 1;
}
