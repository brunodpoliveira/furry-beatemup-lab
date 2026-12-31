// A step of `pnpm verify` as a child process: its log, its CPU time, and the hang rule.
// The PC always has other jobs (Bruno, 2026-12-28), so wall time does not judge a step. CPU time does.

import { spawn } from 'node:child_process';
import { readdirSync, readFileSync } from 'node:fs';

/** `/proc` counts CPU time in clock ticks. Linux gives 100 ticks for each second to user space. */
const TICKS_PER_S = 100;

export interface HangRule {
  /** A step is hung when it used less than `minCpuS` CPU seconds in the last `windowMs`. */
  readonly windowMs: number;
  readonly minCpuS: number;
  /** No step runs longer than this. */
  readonly capMs: number;
  /** The time between two reads of the CPU time. */
  readonly pollMs: number;
}

/** Less than 2 s of CPU in 60 s is a hung job (the global rule of Bruno). The hard cap is 15 minutes. */
export const HANG_RULE: HangRule = { windowMs: 60_000, minCpuS: 2, capMs: 15 * 60_000, pollMs: 5_000 };

export interface StepResult {
  /** The exit status. null when the step did not start or a signal ended it. */
  readonly status: number | null;
  readonly log: string;
  readonly ms: number;
  /** The CPU seconds of the step and of each process that it waited for. null when `/proc` is not there. */
  readonly cpuS: number | null;
  /** hung: the hang rule killed the step. cap: the hard cap killed it. */
  readonly killed: 'hung' | 'cap' | null;
  /** The text of the kill, or '' when nothing killed the step. */
  readonly why: string;
}

interface ProcTimes {
  readonly ppid: number;
  /** utime + stime: the CPU ticks of the process itself. */
  readonly own: number;
  /** cutime + cstime: the CPU ticks of the children that it waited for. */
  readonly waited: number;
}

/** The fields of `/proc/<pid>/stat` that this file uses. null when the process is gone or `/proc` is not there. */
export function procTimes(pid: number | 'self'): ProcTimes | null {
  let text: string;
  try {
    text = readFileSync(`/proc/${pid}/stat`, 'utf8');
  } catch {
    return null;
  }
  // The name of a program can have spaces and brackets, so the fields start after the last ")".
  const fields = text.slice(text.lastIndexOf(')') + 2).split(' ');
  const at = (i: number): number => Number(fields[i] ?? 0);
  return { ppid: at(1), own: at(11) + at(12), waited: at(13) + at(14) };
}

/** The CPU seconds that this process and each child that it waited for used until now. null when `/proc` is not there. */
export function selfCpuS(): number | null {
  const t = procTimes('self');
  return t ? (t.own + t.waited) / TICKS_PER_S : null;
}

/** The CPU seconds of the children that this process waited for until now. null when `/proc` is not there. */
function waitedCpuS(): number | null {
  const t = procTimes('self');
  return t ? t.waited / TICKS_PER_S : null;
}

/**
 * The CPU seconds of a process and of each live process under it. null when `/proc` is not there or the process is gone.
 * A process that ended moves its time to the parent that waited for it, so the sum does not lose it.
 */
export function treeCpuS(root: number): number | null {
  let pids: number[];
  try {
    pids = readdirSync('/proc').filter((name) => /^\d+$/.test(name)).map(Number);
  } catch {
    return null;
  }
  const times = new Map<number, ProcTimes>();
  for (const pid of pids) {
    const t = procTimes(pid);
    if (t) times.set(pid, t);
  }
  if (!times.has(root)) return null;
  const children = new Map<number, number[]>();
  for (const [pid, t] of times) children.set(t.ppid, [...(children.get(t.ppid) ?? []), pid]);
  let ticks = 0;
  const open = [root];
  while (open.length > 0) {
    const pid = open.pop() as number;
    const t = times.get(pid);
    if (!t) continue;
    ticks += t.own + t.waited;
    open.push(...(children.get(pid) ?? []));
  }
  return ticks / TICKS_PER_S;
}

/** True when the newest sample shows less CPU gain than the rule wants, against the newest sample that is one window old. */
export function isHung(samples: readonly { readonly t: number; readonly cpuS: number }[], rule: HangRule): { hung: boolean; gainS: number } {
  const last = samples.at(-1);
  if (!last) return { hung: false, gainS: 0 };
  const old = samples.findLast((s) => last.t - s.t >= rule.windowMs);
  if (!old) return { hung: false, gainS: last.cpuS };
  const gainS = last.cpuS - old.cpuS;
  return { hung: gainS < rule.minCpuS, gainS };
}

/** The failure text of a run that used more CPU than its budget. null inside the budget, and null when the CPU time is not known. */
export function budgetFailure(cpuS: number | null, budgetCpuS: number): string | null {
  if (cpuS === null || cpuS <= budgetCpuS) return null;
  return `verify used ${cpuS.toFixed(1)} CPU s, over the budget of ${budgetCpuS} CPU s`;
}

/**
 * Runs one step and waits for it. The step gets its own process group, so a kill reaches each process under it.
 * The log holds stdout and stderr in the order in which they came. Only a test gives `cpuOf`: with it, the load of the PC does not decide the test.
 */
export function runStep(cmd: string, args: readonly string[], options: { env?: NodeJS.ProcessEnv; rule?: HangRule; cpuOf?: (pid: number) => number | null } = {}): Promise<StepResult> {
  const rule = options.rule ?? HANG_RULE;
  const cpuOf = options.cpuOf ?? treeCpuS;
  return new Promise((resolve) => {
    const start = performance.now();
    const waitedBefore = waitedCpuS();
    const child = spawn(cmd, [...args], { env: options.env, detached: true, stdio: ['ignore', 'pipe', 'pipe'] });
    let log = '';
    child.stdout.on('data', (chunk: Buffer) => { log += chunk.toString('utf8'); });
    child.stderr.on('data', (chunk: Buffer) => { log += chunk.toString('utf8'); });

    const samples: { t: number; cpuS: number }[] = [];
    let peak = 0;
    let killed: StepResult['killed'] = null;
    let why = '';
    const kill = (reason: 'hung' | 'cap', text: string): void => {
      if (killed) return;
      killed = reason;
      why = text;
      try {
        if (child.pid !== undefined) process.kill(-child.pid, 'SIGKILL');
      } catch {
        child.kill('SIGKILL');
      }
    };
    // A Ctrl-C or a kill of verify must not leave the step alive: it has its own process group.
    const stop = (): void => {
      try {
        if (child.pid !== undefined) process.kill(-child.pid, 'SIGKILL');
      } catch { /* The step ended before the signal. */ }
      process.exit(130);
    };
    process.once('SIGINT', stop);
    process.once('SIGTERM', stop);

    const timer = setInterval(() => {
      const t = performance.now() - start;
      if (t >= rule.capMs) {
        kill('cap', `killed at the hard cap of ${Math.round(rule.capMs / 1000)} s`);
        return;
      }
      const now = child.pid === undefined ? null : cpuOf(child.pid);
      if (now === null) return;
      // A process that leaves the tree takes its time with it, so the sum can fall. The peak does not.
      peak = Math.max(peak, now);
      samples.push({ t, cpuS: peak });
      const { hung, gainS } = isHung(samples, rule);
      if (hung) kill('hung', `hung: ${gainS.toFixed(1)} s of CPU in ${Math.round(rule.windowMs / 1000)} s, killed after ${Math.round(t / 1000)} s`);
    }, rule.pollMs);

    const finish = (status: number | null, extra: string): void => {
      clearInterval(timer);
      process.removeListener('SIGINT', stop);
      process.removeListener('SIGTERM', stop);
      const waitedAfter = waitedCpuS();
      const cpuS = waitedBefore === null || waitedAfter === null ? null : Number((waitedAfter - waitedBefore).toFixed(2));
      resolve({ status: killed ? null : status, log: `${log}${extra}`, ms: Math.round(performance.now() - start), cpuS, killed, why });
    };
    child.once('error', (err) => finish(null, `${err.message}\n`));
    child.once('close', (status) => finish(status, ''));
  });
}
