// The overnight runner: one tick does one task, then exits (AGENT-WORKFLOW.md, section 5).
// It keeps no state in memory. Everything lives in queue/, runs/ and git.
// Start it through tools/runner/run-next.sh, which holds the slot lock.

import { spawnSync } from 'node:child_process';
import {
  appendFileSync, closeSync, existsSync, mkdirSync, openSync, readdirSync, readFileSync, readlinkSync, renameSync, rmSync,
  unlinkSync, writeFileSync,
} from 'node:fs';
import { homedir } from 'node:os';
import { join, resolve } from 'node:path';
import { freeDiskGb, freeRamGb, lowerOomPriority } from '../lib/gate.ts';
import {
  criticVerdict, isNight, parseTask, pathOwned, pickTask, QUEUE_STATES, reportField, RUNNER_LIMITS, serializeTask,
  tokensOfResult, tokensSince, windowStart, type LedgerLine, type QueueState, type Task,
} from './queue.ts';

const REPO = resolve(process.env.FB_REPO ?? process.cwd());
const QUEUE = join(REPO, 'queue');
const RUNS = join(REPO, 'runs');
const LOCKS = join(REPO, 'tools', 'locks');
const LEDGER = join(RUNS, 'runner-tokens.jsonl');
const NIGHT_REPORT = join(RUNS, 'NIGHT-REPORT.md');
const WORKTREES = resolve(process.env.FB_WORKTREES ?? join(homedir(), 'worktrees', 'furry-beatemup'));
const CLAUDE = process.env.FB_CLAUDE ?? 'claude';
const CO_AUTHOR = process.env.FB_CO_AUTHOR ?? 'Co-Authored-By: Claude <noreply@anthropic.com>';
const PROOF_TIMEOUT_MIN = 20;
const CRITIC_TIMEOUT_MIN = 20;
// Bruno raised this limit from 10 to 20 on 2026-12-28: a full verify took 8.5 minutes at a load of 16 to 18.
const MERGE_VERIFY_TIMEOUT_MIN = 20;

// --- Small helpers ---------------------------------------------------------

function log(msg: string): void {
  console.log(`[${new Date().toISOString()}] ${msg}`);
}

function stamp(d = new Date()): string {
  const p = (n: number): string => String(n).padStart(2, '0');
  return `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}${p(d.getSeconds())}`;
}

function sleepMs(ms: number): void {
  Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);
}

interface Exec {
  status: number | null;
  out: string;
}

function run(cmd: string, args: string[], cwd: string, opts: { logFile?: string; timeoutMs?: number; input?: string } = {}): Exec {
  const r = spawnSync(cmd, args, {
    cwd, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, timeout: opts.timeoutMs, input: opts.input,
    env: { ...process.env, FORCE_COLOR: '0', CI: '1' },
  });
  const out = `${r.stdout ?? ''}${r.stderr ?? ''}${r.error ? `\n${r.error.message}` : ''}`;
  if (opts.logFile) writeFileSync(opts.logFile, out);
  return { status: r.status, out };
}

function git(args: string[], cwd = REPO): Exec {
  return run('git', args, cwd);
}

function gitOk(args: string[], cwd = REPO): string {
  const r = git(args, cwd);
  if (r.status !== 0) throw new Error(`git ${args.join(' ')} failed: ${r.out.trim()}`);
  return r.out.trim();
}

function processAlive(pid: number): boolean {
  try {
    return readFileSync(`/proc/${pid}/cmdline`, 'utf8').includes('run-next');
  } catch {
    return false;
  }
}

/** A lock folder. mkdir is atomic. A lock whose owner is dead is taken over. */
function withLock<T>(name: string, fn: () => T, waitS = 300): T {
  mkdirSync(LOCKS, { recursive: true });
  const dir = join(LOCKS, `${name}.lockdir`);
  const deadline = Date.now() + waitS * 1000;
  for (;;) {
    try {
      mkdirSync(dir);
      writeFileSync(join(dir, 'pid'), String(process.pid));
      break;
    } catch {
      let owner = Number.NaN;
      try {
        owner = Number(readFileSync(join(dir, 'pid'), 'utf8') || 'NaN');
      } catch {
        // The owner removed the lock, or did not write its pid yet.
      }
      if (!Number.isNaN(owner) && owner !== process.pid && !processAlive(owner)) {
        rmSync(dir, { recursive: true, force: true });
        continue;
      }
      if (Date.now() > deadline) throw new Error(`lock "${name}" is still held after ${waitS} s`);
      sleepMs(1000);
    }
  }
  try {
    return fn();
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

// --- Queue files -----------------------------------------------------------

function queueDir(state: QueueState): string {
  return join(QUEUE, state);
}

function listTasks(state: QueueState): { tasks: Task[]; broken: { file: string; error: string }[] } {
  const tasks: Task[] = [];
  const broken: { file: string; error: string }[] = [];
  const dir = queueDir(state);
  if (!existsSync(dir)) return { tasks, broken };
  for (const name of readdirSync(dir).filter((n) => n.endsWith('.md')).sort()) {
    const file = join(dir, name);
    try {
      tasks.push(parseTask(file, readFileSync(file, 'utf8')));
    } catch (err) {
      broken.push({ file, error: (err as Error).message });
    }
  }
  return { tasks, broken };
}

function relQueue(file: string): string {
  return file.slice(REPO.length + 1);
}

function isTracked(path: string): boolean {
  return git(['ls-files', '--error-unmatch', '--', path]).status === 0;
}

/** Commits only these queue paths, so other work in the checkout stays out of the commit. */
function commitQueue(paths: string[], message: string): void {
  withLock('repo', () => {
    const rel = [...new Set(paths.map(relQueue))].filter((p) => existsSync(join(REPO, p)) || isTracked(p));
    if (rel.length === 0) return;
    gitOk(['add', '-A', '--', ...rel]);
    const r = git(['commit', '-q', '-m', `${message}\n\n${CO_AUTHOR}`, '--', ...rel]);
    if (r.status !== 0 && !/nothing to commit|no changes added/.test(r.out)) log(`WARN queue commit failed: ${r.out.trim()}`);
  });
}

/**
 * Moves a task file to review/, done/ or failed/ with a runner report appended.
 * It commits the move only when Bruno authorized the merge of the task (commit rule of 2026-12-08).
 * Else the move stays in the working tree.
 */
function finishTask(file: string, firstPath: string, state: 'review' | 'done' | 'failed', report: string[], commit: boolean): string {
  const text = readFileSync(file, 'utf8');
  const name = file.split('/').at(-1) ?? 'task.md';
  const target = join(queueDir(state), name);
  mkdirSync(queueDir(state), { recursive: true });
  writeFileSync(target, `${text.trimEnd()}\n\n## Runner report (${new Date().toISOString()})\n\n${report.map((l) => `- ${l}`).join('\n')}\n`);
  if (file !== target) unlinkSync(file);
  if (commit) {
    commitQueue([firstPath, file, ...QUEUE_STATES.map((s) => join(queueDir(s), name))], `queue: ${name.replace(/\.md$/, '')} ${state}`);
  }
  return target;
}

function nightReport(line: string): void {
  mkdirSync(RUNS, { recursive: true });
  if (!existsSync(NIGHT_REPORT)) writeFileSync(NIGHT_REPORT, '# Runner report\n\nOne line for each task: time | task | result | minutes | tokens | run folder | reason\n\n');
  appendFileSync(NIGHT_REPORT, `- ${line}\n`);
}

function readLedger(): LedgerLine[] {
  if (!existsSync(LEDGER)) return [];
  return readFileSync(LEDGER, 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l) as LedgerLine);
}

function addLedger(taskId: string, role: LedgerLine['role'], tokens: number): void {
  mkdirSync(RUNS, { recursive: true });
  appendFileSync(LEDGER, `${JSON.stringify({ time: new Date().toISOString(), taskId, role, tokens })}\n`);
}

// --- Worktrees -------------------------------------------------------------

function worktreePath(id: string): string {
  return join(WORKTREES, id);
}

/** Kills every process whose working folder is inside the worktree (an orphan builder or proof run). */
function killInWorktree(wt: string): number {
  let killed = 0;
  for (const pid of readdirSync('/proc').filter((n) => /^\d+$/.test(n))) {
    let cwd = '';
    try {
      cwd = readlinkSync(`/proc/${pid}/cwd`);
    } catch {
      continue;
    }
    if ((cwd === wt || cwd.startsWith(`${wt}/`)) && Number(pid) !== process.pid) {
      try {
        process.kill(Number(pid), 'SIGKILL');
        killed++;
      } catch {
        // Gone already.
      }
    }
  }
  return killed;
}

/**
 * Saves the work that a builder did not commit, as a patch in the run folder of the task.
 * A blocked builder commits nothing, and its worktree goes away. `git apply` brings the work back.
 */
function saveUncommitted(id: string, wt: string): void {
  try {
    if (git(['status', '--porcelain'], wt).out.trim() === '') return;
    git(['add', '-A'], wt);
    const diff = spawnSync('git', ['diff', '--cached', '--binary', 'HEAD'], { cwd: wt, encoding: 'utf8', maxBuffer: 256 * 1024 * 1024 });
    if (diff.status !== 0 || diff.stdout === '') return;
    const dir = join(RUNS, `task-${id}`);
    mkdirSync(dir, { recursive: true });
    const file = join(dir, `uncommitted-${new Date().toISOString().replace(/[:.]/g, '-')}.patch`);
    writeFileSync(file, diff.stdout);
    log(`task ${id}: saved the work that was not committed to ${file}`);
  } catch {
    // The patch is a help only. A failure here never stops the runner.
  }
}

function removeWorktree(id: string, deleteBranch: boolean): void {
  const wt = worktreePath(id);
  const killed = killInWorktree(wt);
  if (killed > 0) log(`killed ${killed} process(es) left in ${wt}`);
  if (existsSync(wt)) saveUncommitted(id, wt);
  if (existsSync(wt)) git(['worktree', 'remove', '--force', wt]);
  git(['worktree', 'prune']);
  if (deleteBranch) git(['branch', '-D', `task/${id}`]);
}

// --- Recovery of tasks left in doing/ ---------------------------------------

interface Current {
  pid: number;
  startedAt: string;
  timeoutMin: number;
  firstPath: string;
}

function currentFile(id: string): string {
  return join(RUNS, `task-${id}`, 'current.json');
}

function recoverStale(): void {
  for (const task of listTasks('doing').tasks) {
    const id = task.meta.id;
    let cur: Current | undefined;
    try {
      cur = JSON.parse(readFileSync(currentFile(id), 'utf8')) as Current;
    } catch {
      cur = undefined;
    }
    const ageMin = cur ? (Date.now() - new Date(cur.startedAt).getTime()) / 60000 : Infinity;
    const alive = cur !== undefined && processAlive(cur.pid);
    if (alive && ageMin <= 2 * task.meta.timeout_min) continue;
    if (alive && cur) {
      log(`task ${id} runs ${ageMin.toFixed(0)} min, over 2x its limit. Killing pid ${cur.pid}.`);
      try {
        process.kill(cur.pid, 'SIGKILL');
      } catch {
        // Gone already.
      }
    }
    const why = alive ? `ran over 2x its ${task.meta.timeout_min} min limit` : 'its runner stopped (killed, crash or reboot)';
    removeWorktree(id, true);
    rmSync(currentFile(id), { force: true });
    const firstPath = cur?.firstPath ?? join(queueDir('todo'), task.file.split('/').at(-1) ?? '');
    if ((task.meta.requeued ?? 0) >= 1) {
      finishTask(task.file, firstPath, 'failed', [`Result: FAILED`, `Reason: ${why}, for the second time`], task.meta.merge === 'authorized');
      nightReport(`${new Date().toISOString()} | ${id} | FAILED | - | - | - | ${why}, second time`);
      log(`task ${id} failed: ${why}, second time`);
    } else {
      const target = join(queueDir('todo'), task.file.split('/').at(-1) ?? '');
      writeFileSync(target, serializeTask({ ...task.meta, requeued: 1 }, task.body));
      unlinkSync(task.file);
      nightReport(`${new Date().toISOString()} | ${id} | REQUEUED | - | - | - | ${why}`);
      log(`task ${id} back to todo: ${why}`);
    }
  }
}

// --- One tick --------------------------------------------------------------

function gatesOk(): string | null {
  const night = isNight(new Date());
  const limits = night ? RUNNER_LIMITS.night : RUNNER_LIMITS.day;
  // FB_RUNNER_MIN_RAM_GB is for the self-test only.
  const minRam = Number(process.env.FB_RUNNER_MIN_RAM_GB ?? limits.minFreeRamGb);
  const ram = freeRamGb();
  const disk = freeDiskGb(REPO);
  if (disk < RUNNER_LIMITS.minFreeDiskGb) return `free disk ${disk.toFixed(1)} GB is under ${RUNNER_LIMITS.minFreeDiskGb} GB`;
  if (ram < minRam) return `free RAM ${ram.toFixed(1)} GB is under ${minRam} GB (${night ? 'night' : 'day'})`;
  // No token cap: the bottoms-up rule (Bruno, 2026-12-06), kept here by the agent (docs/PROJECT.md). The ledger records the usage.
  return null;
}

/** Under the queue lock: recover, fail broken or blocked tasks, pick one, move it to doing/. */
function claimTask(): { task: Task; firstPath: string } | undefined {
  return withLock('queue', () => {
    recoverStale();
    const todo = listTasks('todo');
    for (const b of todo.broken) {
      finishTask(b.file, b.file, 'failed', ['Result: FAILED', `Reason: the task file is not valid: ${b.error}`], false);
      log(`task file ${b.file} failed: ${b.error}`);
    }
    for (const t of todo.tasks.filter((x) => x.openQuestions !== '')) {
      finishTask(t.file, t.file, 'failed', ['Result: FAILED (question)', `Open question for Bruno: ${t.openQuestions.replace(/\n/g, ' ')}`],
        t.meta.merge === 'authorized');
      nightReport(`${new Date().toISOString()} | ${t.meta.id} | QUESTION | - | - | - | ${t.openQuestions.replace(/\n/g, ' ')}`);
      log(`task ${t.meta.id} has an open question. Moved to failed/.`);
    }
    const ready = listTasks('todo').tasks;
    // A task in review/ still holds its paths: its branch is not merged yet.
    const busy = [...listTasks('doing').tasks, ...listTasks('review').tasks];
    const doneIds = new Set(listTasks('done').tasks.map((t) => t.meta.id));
    const task = pickTask(ready, busy, doneIds);
    if (!task) return undefined;
    const name = task.file.split('/').at(-1) ?? '';
    const target = join(queueDir('doing'), name);
    mkdirSync(queueDir('doing'), { recursive: true });
    renameSync(task.file, target);
    mkdirSync(join(RUNS, `task-${task.meta.id}`), { recursive: true });
    const cur: Current = { pid: process.pid, startedAt: new Date().toISOString(), timeoutMin: task.meta.timeout_min, firstPath: task.file };
    writeFileSync(currentFile(task.meta.id), JSON.stringify(cur));
    return { task: parseTask(target, readFileSync(target, 'utf8')), firstPath: task.file };
  });
}

const BUILDER_TOOLS = [
  'Read', 'Edit', 'Write', 'Glob', 'Grep', 'TodoWrite',
  'Bash(pnpm verify:*)', 'Bash(pnpm fb:*)', 'Bash(pnpm exec:*)', 'Bash(pnpm test:*)', 'Bash(pnpm lint:*)', 'Bash(pnpm typecheck:*)',
  'Bash(git status:*)', 'Bash(git diff:*)', 'Bash(git add:*)', 'Bash(git commit:*)', 'Bash(git log:*)', 'Bash(git show:*)',
  'Bash(ls:*)', 'Bash(cat:*)', 'Bash(head:*)', 'Bash(tail:*)', 'Bash(wc:*)', 'Bash(grep:*)', 'Bash(find:*)', 'Bash(mkdir:*)',
  'Bash(test:*)', 'Bash(python3 ~/.claude/skills/ste-writing/ste-lint.py:*)',
];
const BUILDER_DENIED = ['Bash(git push:*)', 'Bash(git checkout:*)', 'Bash(git switch:*)', 'Bash(git reset:*)', 'Bash(git rebase:*)', 'WebFetch', 'WebSearch'];
const CRITIC_TOOLS = ['Read', 'Glob', 'Grep', 'Bash(git diff:*)', 'Bash(git log:*)', 'Bash(git show:*)', 'Bash(cat:*)', 'Bash(ls:*)'];

function claudeArgs(prompt: string, tools: string[], denied: string[], mode: string): string[] {
  const args = ['-p', prompt, '--output-format', 'json', '--no-session-persistence', '--strict-mcp-config', '--permission-mode', mode];
  if (process.env.FB_RUNNER_MODEL) args.push('--model', process.env.FB_RUNNER_MODEL);
  args.push('--allowedTools', ...tools);
  if (denied.length > 0) args.push('--disallowedTools', ...denied);
  return args;
}

interface ClaudeRun {
  ok: boolean;
  timedOut: boolean;
  text: string;
  tokens: number;
  why: string;
}

/**
 * The environment for claude -p without the variables of a parent Claude session (CLAUDE*, ANTHROPIC_*).
 * So a tick from a session and a tick from the systemd timer act the same. The CLI logs in from ~/.claude/.credentials.json.
 */
function cleanClaudeEnv(): NodeJS.ProcessEnv {
  const env: NodeJS.ProcessEnv = {};
  for (const [k, v] of Object.entries(process.env)) if (!/^(CLAUDE|ANTHROPIC_)/.test(k)) env[k] = v;
  return { ...env, CI: '1' };
}

function runClaude(role: LedgerLine['role'], taskId: string, cwd: string, args: string[], timeoutMin: number, outFile: string): ClaudeRun {
  const out = openSync(outFile, 'w');
  const err = openSync(outFile.replace(/\.json$/, '.stderr.log'), 'w');
  const r = spawnSync('timeout', ['--kill-after=60s', `${timeoutMin}m`, CLAUDE, ...args], {
    cwd, stdio: ['ignore', out, err], env: cleanClaudeEnv(),
  });
  closeSync(out);
  closeSync(err);
  if (r.status === 124 || r.status === 137) {
    return { ok: false, timedOut: true, text: '', tokens: 0, why: `${role} timed out after ${timeoutMin} min` };
  }
  let json: { result?: string; is_error?: boolean } | undefined;
  try {
    json = JSON.parse(readFileSync(outFile, 'utf8')) as { result?: string; is_error?: boolean };
  } catch {
    json = undefined;
  }
  const tokens = tokensOfResult(json);
  addLedger(taskId, role, tokens);
  if (!json) return { ok: false, timedOut: false, text: '', tokens, why: `${role} gave no JSON (exit ${r.status}), see ${outFile}` };
  if (json.is_error) return { ok: false, timedOut: false, text: json.result ?? '', tokens, why: `${role} ended with an error: ${(json.result ?? '').slice(0, 300)}` };
  return { ok: true, timedOut: false, text: json.result ?? '', tokens, why: '' };
}

function builderPrompt(task: Task, wt: string): string {
  const text = readFileSync(task.file, 'utf8');
  return `ROLE: builder. You are a runner task in the furry beat-em-up repo. Nobody watches this run. Nobody can answer a question.

You work in the git worktree ${wt} on the branch task/${task.meta.id}. The main branch is not here.

Rules:
1. Read CLAUDE.md, docs/PROJECT.md and docs/CONTRACT.md first.
2. Change only the paths in the "owns" list of the task. Never edit queue/.
3. If the task needs a decision that the docs do not hold, do not guess. Stop, and report STATUS: question with the question in QUESTIONS.
4. Run every proof command of the task. All must pass.
5. Commit your work on this branch: git add the owned paths, then git commit. End the commit message with the line:
   ${CO_AUTHOR}
6. Never push. Never switch branches.
7. End your final message with the report block from CLAUDE.md (STATUS, RUNS, FILES, METRICS, QUESTIONS, OPEN, LEAD-REQUESTS).

The task file:

${text}`;
}

function criticPrompt(task: Task, diff: string, proofs: string): string {
  return `ROLE: critic. You review one runner task of the furry beat-em-up repo. You are read-only. You change no file.

Check the change against the task's Goal and Acceptance, CLAUDE.md and docs/CONTRACT.md. Check that the proof results are real.
Fail the task for: an acceptance item that is not met, a broken rule in CLAUDE.md, changes outside the goal, missing tests for new core rules, or fake proof.
Do not fail it for style alone.

The last line of your answer must be one of:
VERDICT: PASS
VERDICT: FAIL - <the reasons, in one line>

The task file:

${readFileSync(task.file, 'utf8')}

The proof results (the runner ran them again):

${proofs}

The diff against main (git diff main...HEAD), maybe cut at 80000 characters:

${diff.slice(0, 80000)}`;
}

interface Outcome {
  state: 'review' | 'done' | 'failed';
  reason: string;
  question?: string;
}

function work(task: Task, attempt: string): Outcome {
  const id = task.meta.id;
  const branch = `task/${id}`;
  const wt = worktreePath(id);

  // 1. Worktree and dependencies.
  mkdirSync(WORKTREES, { recursive: true });
  removeWorktree(id, true);
  const add = git(['worktree', 'add', '-q', '-b', branch, wt, 'main']);
  if (add.status !== 0) return { state: 'failed', reason: `cannot make the worktree: ${add.out.trim()}` };
  const install = run('pnpm', ['install', '--offline', '--frozen-lockfile'], wt, { logFile: join(attempt, 'install.log'), timeoutMs: 10 * 60000 });
  if (install.status !== 0) return { state: 'failed', reason: 'pnpm install --offline failed, see install.log' };

  // 2. Builder.
  log(`task ${id}: builder starts (limit ${task.meta.timeout_min} min)`);
  const b = runClaude('builder', id, wt, claudeArgs(builderPrompt(task, wt), BUILDER_TOOLS, BUILDER_DENIED, 'acceptEdits'),
    task.meta.timeout_min, join(attempt, 'builder.json'));
  writeFileSync(join(attempt, 'builder-report.md'), b.text);
  if (!b.ok) return { state: 'failed', reason: b.why };
  const status = reportField(b.text, 'STATUS')?.toLowerCase();
  if (status === 'question') {
    return { state: 'failed', reason: 'the builder stopped with a question', question: reportField(b.text, 'QUESTIONS') ?? '(see builder-report.md)' };
  }
  if (status !== 'done') return { state: 'failed', reason: `the builder reported STATUS: ${status ?? '(none)'}` };

  // 3. Commits and owned paths.
  const commits = Number(gitOk(['rev-list', '--count', `main..${branch}`]));
  if (commits === 0) return { state: 'failed', reason: 'the builder made no commit' };
  const dirty = gitOk(['status', '--porcelain'], wt);
  if (dirty) return { state: 'failed', reason: `the builder left uncommitted changes: ${dirty.split('\n').slice(0, 5).join(', ')}` };
  const changed = gitOk(['diff', '--name-only', `main...${branch}`]).split('\n').filter(Boolean);
  const unowned = changed.filter((p) => !pathOwned(p, task.meta.owns));
  if (unowned.length > 0) return { state: 'failed', reason: `changes outside "owns": ${unowned.join(', ')}` };

  // 4. Proof, again, by the runner.
  const proofLines: string[] = [];
  for (const [i, cmd] of task.meta.proof.entries()) {
    const p = run('bash', ['-c', cmd], wt, { logFile: join(attempt, `proof-${i + 1}.log`), timeoutMs: PROOF_TIMEOUT_MIN * 60000 });
    proofLines.push(`$ ${cmd}\nexit ${p.status}\n${p.out.split('\n').slice(-25).join('\n')}`);
    if (p.status !== 0) return { state: 'failed', reason: `proof failed: "${cmd}" (exit ${p.status}), see proof-${i + 1}.log` };
  }
  writeFileSync(join(attempt, 'proof.md'), proofLines.join('\n\n'));

  // 5. Critic.
  log(`task ${id}: critic starts`);
  const diff = gitOk(['diff', `main...${branch}`]);
  const c = runClaude('critic', id, wt, claudeArgs(criticPrompt(task, diff, proofLines.join('\n\n')), CRITIC_TOOLS, [], 'dontAsk'),
    CRITIC_TIMEOUT_MIN, join(attempt, 'critic.json'));
  writeFileSync(join(attempt, 'critic-report.md'), c.text);
  if (!c.ok) return { state: 'failed', reason: c.why };
  const verdict = criticVerdict(c.text);
  if (!verdict.pass) return { state: 'failed', reason: `the critic failed it: ${verdict.reason}` };

  // 6. A trial merge in the worktree, never in the main checkout, and verify there.
  //    The runner lands it only when the task says "merge: authorized" (Bruno, 2026-12-08). Else the branch waits for Bruno.
  const trial = trialMerge(task, wt, attempt);
  if (typeof trial === 'string') return { state: 'failed', reason: trial };
  if (task.meta.merge !== 'authorized') {
    return { state: 'review', reason: `reviewed. The trial merge with main ${trial.base.slice(0, 7)} is CLEAN (${trial.summary}). Not merged: the branch ${branch} waits for Bruno (pnpm runner merge ${id}).` };
  }
  return land(id, trial);
}

interface Trial {
  base: string;
  commit: string;
  summary: string;
}

/**
 * Merges the task branch into main on a detached HEAD in the worktree wt, then runs pnpm verify there.
 * The main checkout does not change. Returns the reason as text when the merge or verify fails.
 */
function trialMerge(task: Task, wt: string, attempt: string): Trial | string {
  const id = task.meta.id;
  const base = gitOk(['rev-parse', 'main']);
  const checkout = git(['checkout', '-q', '--detach', base], wt);
  if (checkout.status !== 0) return `cannot check out main in the worktree: ${checkout.out.trim()}`;
  const merge = git(['merge', '--no-ff', '-m', `runner: merge ${id}: ${task.meta.title}\n\n${CO_AUTHOR}`, `task/${id}`], wt);
  if (merge.status !== 0) {
    git(['merge', '--abort'], wt);
    return `the merge with main failed: ${merge.out.trim().split('\n').slice(-3).join(' ')}`;
  }
  const install = run('pnpm', ['install', '--offline', '--frozen-lockfile'], wt, { logFile: join(attempt, 'merge-install.log'), timeoutMs: 10 * 60000 });
  if (install.status !== 0) return 'pnpm install --offline failed after the trial merge, see merge-install.log';
  const v = run('pnpm', ['-s', 'verify'], wt, { logFile: join(attempt, 'merge-verify.log'), timeoutMs: MERGE_VERIFY_TIMEOUT_MIN * 60000 });
  if (v.status !== 0) return 'verify of the trial merge was DIRTY, see merge-verify.log. main did not change.';
  return { base, commit: gitOk(['rev-parse', 'HEAD'], wt), summary: v.out.trim().split('\n').at(-1) ?? '' };
}

/** Moves main by a fast-forward to the trial merge. main moves only to a merge that passed verify, so no revert is needed. */
function land(id: string, trial: Trial): Outcome {
  const wait = (why: string): Outcome => ({ state: 'review', reason: `${why}. Not merged: the branch task/${id} waits (pnpm runner merge ${id}).` });
  return withLock('repo', (): Outcome => {
    const head = git(['symbolic-ref', '--short', 'HEAD']).out.trim();
    if (head !== 'main') return wait(`the main checkout is on "${head}", not main`);
    if (existsSync(join(REPO, '.git', 'MERGE_HEAD'))) return wait('the main checkout has a merge in progress');
    if (gitOk(['rev-parse', 'main']) !== trial.base) return wait('main moved after the trial merge');
    const ff = git(['merge', '--ff-only', '-q', trial.commit]);
    if (ff.status !== 0) return wait(`the fast-forward of main failed: ${ff.out.trim().split('\n').slice(-3).join(' ')}`);
    return { state: 'done', reason: `merged, verify of the merge CLEAN (${trial.summary})` };
  });
}

/**
 * pnpm runner merge <id>: Bruno merges a task from review/. He runs it himself, so it is his word for this merge.
 * A new trial merge with the main of now, verify, a fast-forward of main, then the task goes to done/ and the queue is committed.
 */
function mergeCommand(id: string | undefined): number {
  if (!id) {
    console.error('usage: pnpm runner merge <task id>');
    return 2;
  }
  const task = listTasks('review').tasks.find((t) => t.meta.id === id);
  if (!task) {
    console.error(`no task ${id} in queue/review/`);
    return 1;
  }
  const attempt = join(RUNS, `task-${id}`, `${stamp()}-merge`);
  mkdirSync(attempt, { recursive: true });
  const wt = worktreePath(id);
  removeWorktree(id, false);
  mkdirSync(WORKTREES, { recursive: true });
  const add = git(['worktree', 'add', '-q', '--detach', wt, 'main']);
  let outcome: Outcome;
  if (add.status !== 0) {
    outcome = { state: 'review', reason: `cannot make the worktree: ${add.out.trim()}` };
  } else {
    const trial = trialMerge(task, wt, attempt);
    outcome = typeof trial === 'string' ? { state: 'review', reason: trial } : land(id, trial);
  }
  removeWorktree(id, outcome.state === 'done');
  if (outcome.state === 'done') {
    withLock('queue', () => finishTask(task.file, task.file, 'done', ['Result: DONE (merged by Bruno)', `Reason: ${outcome.reason}`, `Run folder: ${relQueue(attempt)}`], true));
  }
  nightReport(`${new Date().toISOString()} | ${id} | ${outcome.state === 'done' ? 'MERGED' : 'NOT MERGED'} | - | - | ${relQueue(attempt)} | ${outcome.reason}`);
  console.log(`task ${id}: ${outcome.state === 'done' ? 'merged' : 'NOT merged'}. ${outcome.reason}`);
  return outcome.state === 'done' ? 0 : 1;
}

function tick(): number {
  lowerOomPriority();
  if (existsSync(join(QUEUE, 'PAUSE'))) {
    log('queue/PAUSE exists. Nothing starts.');
    return 0;
  }
  for (const s of QUEUE_STATES) mkdirSync(queueDir(s), { recursive: true });
  const gate = gatesOk();
  if (gate) {
    log(`no task starts: ${gate}`);
    return 0;
  }
  const claimed = claimTask();
  if (!claimed) {
    log('no ready task in queue/todo.');
    return 0;
  }
  const { task, firstPath } = claimed;
  const id = task.meta.id;
  const attempt = join(RUNS, `task-${id}`, stamp());
  mkdirSync(attempt, { recursive: true });
  const t0 = Date.now();
  log(`task ${id} starts: ${task.meta.title}`);

  let outcome: Outcome;
  try {
    outcome = work(task, attempt);
  } catch (err) {
    outcome = { state: 'failed', reason: `runner error: ${(err as Error).message}` };
  }
  const minutes = ((Date.now() - t0) / 60000).toFixed(1);
  const tokens = readLedger().filter((l) => l.taskId === id && new Date(l.time).getTime() >= t0).reduce((s, l) => s + l.tokens, 0);
  removeWorktree(id, outcome.state === 'done');

  withLock('queue', () => {
    finishTask(task.file, firstPath, outcome.state, [
      `Result: ${outcome.state === 'done' ? 'DONE' : outcome.state === 'review' ? 'REVIEW (not merged)' : outcome.question ? 'FAILED (question)' : 'FAILED'}`,
      `Reason: ${outcome.reason}`,
      ...(outcome.question ? [`Open question for Bruno: ${outcome.question}`] : []),
      `Run folder: ${relQueue(attempt)}`,
      `Time: ${minutes} min. Tokens: ${(tokens / 1e6).toFixed(2)} M.`,
      ...(outcome.state === 'failed' ? [`The branch task/${id} stays for review.`] : []),
    ], task.meta.merge === 'authorized');
    rmSync(currentFile(id), { force: true });
  });
  writeJson(join(attempt, 'summary.json'), {
    clean: outcome.state !== 'failed', state: outcome.state, mode: 'runner-task', task: id, minutes: Number(minutes), tokens,
    failures: outcome.state === 'failed' ? [outcome.reason] : [],
  });
  nightReport(`${new Date().toISOString()} | ${id} | ${outcome.state.toUpperCase()}${outcome.question ? ' (question)' : ''} | ${minutes} | ${(tokens / 1e6).toFixed(2)} M | ${relQueue(attempt)} | ${outcome.reason}`);
  log(`task ${id} ${outcome.state}: ${outcome.reason}`);
  return 0;
}

function writeJson(path: string, value: unknown): void {
  writeFileSync(path, `${JSON.stringify(value, null, 2)}\n`);
}

function status(): number {
  for (const s of QUEUE_STATES) {
    const { tasks, broken } = listTasks(s);
    console.log(`${s.padEnd(7)} ${tasks.map((t) => t.meta.id).join(', ') || '-'}${broken.length ? ` (+${broken.length} broken)` : ''}`);
  }
  const used = tokensSince(readLedger(), windowStart(new Date()));
  console.log(`tokens  ${(used / 1e6).toFixed(2)} M since ${windowStart(new Date()).toLocaleString()} (no cap)`);
  console.log(`window  ${isNight(new Date()) ? 'night' : 'day'}. Paused: ${existsSync(join(QUEUE, 'PAUSE')) ? 'yes' : 'no'}`);
  return 0;
}

const command = process.argv[2] ?? 'tick';
try {
  process.exitCode = command === 'status' ? status() : command === 'merge' ? mergeCommand(process.argv[3]) : tick();
} catch (err) {
  log(`ERROR ${(err as Error).stack ?? String(err)}`);
  process.exitCode = 1;
}
