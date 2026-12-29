// The project CLI. Usage: pnpm fb <command> [args]

import { existsSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import type { TimedCommand } from '../src/core/index.ts';
import { findScenario, runScenario, SCENARIOS } from '../src/drivers/index.ts';
import { cmdArcade } from './arcade.ts';
import { cmdPerf, cmdShots } from './browser.ts';
import { loadAndCheckContent, loadContext } from './content.ts';
import { applyGates } from './lib/gate.ts';
import { gitInfo } from './lib/gitinfo.ts';
import { latestRun, readSummary } from './lib/runfolder.ts';
import { runAndRecord } from './lib/scenario-run.ts';

export const GOLDEN_FILE = join('tests', 'golden', 'hashes.json');
/** The (scenario, seed) pairs whose final hash `verify` compares. */
export const GOLDEN_SEEDS = [1, 2, 3];

const HELP = `pnpm fb <command>

  run <scenario> --seed N        one headless run, writes a run folder
  run <scenario> --seeds A..B    a seed sweep, writes one run folder
  replay <run folder | inputs.json>
                                 replays the recorded inputs and checks the final hash
  arcade [--seed N | --seeds A..B] [--coin free|one|two] [--fighter <id>] [--games N]
                                 the whole arcade loop with a bot player, writes one run folder
  triage [run folder]          prints CLEAN or DIRTY with reasons (default: newest run)
  content-check                  checks content/*.json
  hashes [--write]               prints the golden hashes, or writes ${GOLDEN_FILE}
  scenarios                      lists the scenarios
  shots [--page arcade.html] [--only a,b] [--shot name 'query' [--play 'steps']]
                                 PNG files of the shell in headless Chrome (browser lock)
                                 steps: 'down:ArrowRight wait:40 up:ArrowRight tap:KeyA wait:10'
  perf [--page arcade.html] [--seconds N] [--query 'p1=slime&p2=slime']
                                 the page runs in real time, frame time p95 under 16.7 ms (browser lock)`;

function flag(args: string[], name: string): string | undefined {
  const i = args.indexOf(name);
  return i >= 0 ? args[i + 1] : undefined;
}

function parseSeeds(args: string[]): number[] {
  const range = flag(args, '--seeds');
  if (range) {
    const m = /^(\d+)\.\.(\d+)$/.exec(range);
    if (!m) throw new Error(`--seeds wants A..B, got "${range}"`);
    const [a, b] = [Number(m[1]), Number(m[2])];
    if (b < a) throw new Error(`--seeds ${range}: B is less than A`);
    return Array.from({ length: b - a + 1 }, (_, i) => a + i);
  }
  return [Number(flag(args, '--seed') ?? '1')];
}

export function computeGoldenHashes(): Record<string, string> {
  const out: Record<string, string> = {};
  const ctx = loadContext();
  for (const scenario of SCENARIOS) {
    for (const seed of scenario.goldenSeeds ?? GOLDEN_SEEDS) out[`${scenario.name}@${seed}`] = runScenario(scenario, seed, { ctx }).hash;
  }
  return out;
}

function cmdRun(args: string[]): number {
  const name = args[0];
  if (!name) throw new Error('run needs a scenario name. See: pnpm fb scenarios');
  applyGates('fb run');
  const { dir, clean } = runAndRecord(name, parseSeeds(args));
  console.log(`${clean ? 'CLEAN' : 'DIRTY'} ${dir}`);
  return clean ? 0 : 1;
}

function cmdReplay(args: string[]): number {
  const target = args[0] ?? latestRun('run');
  if (!target) throw new Error('replay needs a run folder or an inputs.json file');
  const file = existsSync(target) && statSync(target).isDirectory() ? join(target, 'inputs.json') : target;
  const rec = JSON.parse(readFileSync(file, 'utf8')) as {
    scenario: string; seed: number; ticks: number; expectedHash: string; commit?: string; contentHash?: string; commands: TimedCommand[];
  };
  const scenario = { ...findScenario(rec.scenario), ticks: rec.ticks };
  const result = runScenario(scenario, rec.seed, { ctx: loadContext(), replay: rec.commands });
  const ok = result.hash === rec.expectedHash;
  console.log(`${ok ? 'MATCH' : 'MISMATCH'} ${rec.scenario} seed ${rec.seed}: expected ${rec.expectedHash}, got ${result.hash}`);
  if (!ok) {
    const now = gitInfo();
    if (rec.contentHash && rec.contentHash !== now.contentHash) console.log('  the content changed after the recording');
    if (rec.commit && rec.commit !== now.commit) console.log(`  the code changed after the recording (recorded at ${rec.commit}, now ${now.commit})`);
  }
  return ok ? 0 : 1;
}

function cmdTriage(args: string[]): number {
  const dir = args[0] ?? latestRun();
  if (!dir) throw new Error('no run folder found in runs/');
  const s = readSummary(dir);
  console.log(`${s.clean ? 'CLEAN' : 'DIRTY'} ${dir} (${s.mode})`);
  for (const f of s.failures) console.log(`  - ${f}`);
  return s.clean ? 0 : 1;
}

function cmdContentCheck(): number {
  const { problems } = loadAndCheckContent();
  if (problems.length === 0) {
    console.log('CLEAN content check');
    return 0;
  }
  console.log(`DIRTY content check: ${problems.length} problem(s)`);
  for (const p of problems) console.log(`  ${p.file}: ${p.message}`);
  return 1;
}

function cmdHashes(args: string[]): number {
  const hashes = computeGoldenHashes();
  if (args.includes('--write')) {
    writeFileSync(GOLDEN_FILE, `${JSON.stringify(hashes, null, 2)}\n`);
    console.log(`wrote ${GOLDEN_FILE}. Give the reason in the commit message.`);
  } else {
    console.log(JSON.stringify(hashes, null, 2));
  }
  return 0;
}

export function main(argv: string[]): number | Promise<number> {
  const [command, ...args] = argv;
  switch (command) {
    case 'run': return cmdRun(args);
    case 'arcade': return cmdArcade(args, parseSeeds(args));
    case 'replay': return cmdReplay(args);
    case 'triage': return cmdTriage(args);
    case 'content-check': return cmdContentCheck();
    case 'hashes': return cmdHashes(args);
    case 'shots': return cmdShots(args);
    case 'perf': return cmdPerf(args);
    case 'scenarios':
      for (const s of SCENARIOS) console.log(`${s.name.padEnd(12)} ${s.description}`);
      return 0;
    default:
      console.log(HELP);
      return command === undefined || command === 'help' ? 0 : 2;
  }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const fail = (err: unknown): void => {
    console.error(`ERROR: ${(err as Error).message}`);
    process.exitCode = 2;
  };
  try {
    Promise.resolve(main(process.argv.slice(2))).then((code) => {
      process.exitCode = code;
    }, fail);
  } catch (err) {
    fail(err);
  }
}
