// pnpm verify [--changed]
// Typecheck, lint (with the import rules), content check, unit tests (with the determinism test),
// and one scenario run for each scenario. Writes runs/<stamp>-verify-<pid>/summary.json.

import { spawnSync } from 'node:child_process';
import { existsSync, writeFileSync } from 'node:fs';
import { loadavg } from 'node:os';
import { join } from 'node:path';
import { SCENARIOS } from '../src/drivers/index.ts';
import { loadAndCheckContent } from './content.ts';
import { applyGates } from './lib/gate.ts';
import { makeRunFolder, writeJson } from './lib/runfolder.ts';
import { runAndRecord } from './lib/scenario-run.ts';
import { budgetFailure, runStep, selfCpuS } from './lib/step.ts';

/**
 * The CPU seconds that one run can use. Wall time does not judge a run: this PC always has other jobs, and they make
 * each step slower (Bruno, 2026-12-28). `full` is the use of `main` on 2026-12-28 plus 50 percent: three runs used
 * 329.7, 327.6 and 345.8 CPU s, and the budget is the highest of them times 1.5. `changed` is one quarter of `full`,
 * as the two budgets were before (120 s and 30 s of wall time).
 * A step is killed only when it is hung or at the hard cap: see `HANG_RULE` in `lib/step.ts`.
 */
const VERIFY_CPU_BUDGET_S = { full: 519, changed: 130 };

interface StepOutcome {
  name: string;
  ok: boolean;
  ms: number;
  /** The CPU seconds of the step. null when the PC has no `/proc`. */
  cpuS: number | null;
  detail: string;
}

const changedMode = process.argv.includes('--changed');
applyGates('verify');
const dir = makeRunFolder(changedMode ? 'verify-changed' : 'verify');
const steps: StepOutcome[] = [];
// The load is in the summary as a fact about the run. It judges nothing.
const loadAtStart = Number(loadavg()[0]?.toFixed(2));
const cpuAtStart = selfCpuS();
const t0 = performance.now();

const cpuText = (cpuS: number | null): string => (cpuS === null ? '' : `, ${cpuS.toFixed(1)} CPU s`);

async function exec(name: string, cmd: string, args: string[]): Promise<void> {
  const r = await runStep(cmd, args, { env: { ...process.env, FORCE_COLOR: '0' } });
  writeFileSync(join(dir, `${name}.log`), r.log);
  const ok = r.status === 0;
  const detail = r.killed ? r.why : ok ? '' : `exit ${r.status}, see ${name}.log`;
  steps.push({ name, ok, ms: r.ms, cpuS: r.cpuS, detail });
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${name} (${r.ms} ms${cpuText(r.cpuS)})${detail ? `: ${detail}` : ''}`);
}

function inline(name: string, fn: () => string | null): void {
  const start = performance.now();
  const cpuBefore = selfCpuS();
  let detail: string | null;
  try {
    detail = fn();
  } catch (err) {
    detail = `error: ${(err as Error).message}`;
  }
  const cpuAfter = selfCpuS();
  const cpuS = cpuBefore === null || cpuAfter === null ? null : Number((cpuAfter - cpuBefore).toFixed(2));
  steps.push({ name, ok: detail === null, ms: Math.round(performance.now() - start), cpuS, detail: detail ?? '' });
  console.log(`${detail === null ? 'ok  ' : 'FAIL'} ${name} (${Math.round(performance.now() - start)} ms)${detail ? `: ${detail}` : ''}`);
}

/** The merge-base with main. On main it is HEAD. A diff against HEAD alone is empty after a commit on a task branch. */
function changedBase(): string {
  const r = spawnSync('git', ['merge-base', 'HEAD', 'main'], { encoding: 'utf8' });
  return r.status === 0 && r.stdout.trim() ? r.stdout.trim() : 'HEAD';
}

function changedFiles(base: string): string[] {
  const out = (args: string[]): string[] =>
    spawnSync('git', args, { encoding: 'utf8' }).stdout.split('\n').filter(Boolean);
  const files = new Set([...out(['diff', '--name-only', base]), ...out(['ls-files', '--others', '--exclude-standard'])]);
  return [...files].filter((f) => /\.(ts|js)$/.test(f) && !/^(lab|art|out)\//.test(f) && existsSync(f));
}

const bin = (name: string): string => join('node_modules', '.bin', name);

await exec('typecheck', bin('tsc'), ['--noEmit']);

if (changedMode) {
  const files = changedFiles(changedBase());
  if (files.length > 0) await exec('lint', bin('eslint'), ['--max-warnings', '0', ...files]);
  else steps.push({ name: 'lint', ok: true, ms: 0, cpuS: 0, detail: 'no changed files' });
} else {
  await exec('lint', bin('eslint'), ['--max-warnings', '0', '.']);
}

inline('content-check', () => {
  const { problems } = loadAndCheckContent();
  return problems.length === 0 ? null : problems.map((p) => `${p.file}: ${p.message}`).join(' | ');
});

await exec('unit-tests', bin('vitest'), changedMode ? ['run', '--changed', changedBase()] : ['run']);

const scenarioRuns: string[] = [];
for (const scenario of SCENARIOS) {
  inline(`scenario:${scenario.name}`, () => {
    const { dir: runDir, clean } = runAndRecord(scenario.name, [1], dir);
    scenarioRuns.push(runDir);
    return clean ? null : `DIRTY, see ${runDir}`;
  });
}

const totalS = (performance.now() - t0) / 1000;
const cpuNow = selfCpuS();
// The CPU seconds of this process and of each step that it waited for. null on a PC with no `/proc`: the budget is then not judged.
const cpuS = cpuAtStart === null || cpuNow === null ? null : Number((cpuNow - cpuAtStart).toFixed(1));
const budget = changedMode ? VERIFY_CPU_BUDGET_S.changed : VERIFY_CPU_BUDGET_S.full;
const budgetJudged = cpuS !== null;
const failures = steps.filter((s) => !s.ok).map((s) => `${s.name}: ${s.detail}`);
const overBudget = budgetFailure(cpuS, budget);
if (overBudget) failures.push(overBudget);
const clean = failures.length === 0;

writeJson(join(dir, 'summary.json'), {
  clean, mode: changedMode ? 'verify-changed' : 'verify', seconds: Number(totalS.toFixed(1)),
  cpuS, budgetCpuS: budget, budgetJudged, loadAtStart, steps, scenarioRuns, failures,
});
console.log(`${clean ? 'CLEAN' : 'DIRTY'} ${dir} (${totalS.toFixed(1)} s${cpuText(cpuS)})`);
process.exitCode = clean ? 0 : 1;
