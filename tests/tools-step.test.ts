// A step of `pnpm verify`: the hang rule, the hard cap and the CPU time (tools/lib/step.ts, docs/CONTRACT.md section 4).
import { spawnSync } from 'node:child_process';
import { describe, expect, it } from 'vitest';
import { budgetFailure, HANG_RULE, isHung, procTimes, runStep, selfCpuS, treeCpuS, type HangRule } from '../tools/lib/step.ts';

/** The rule of the game with short times, so a test is fast. The window is 1 s, and a step must use 0.1 s of CPU in it. */
const FAST: HangRule = { windowMs: 1000, minCpuS: 0.1, capMs: 20_000, pollMs: 200 };

/** A program that works for `ms` milliseconds. It uses 0.03 s of CPU and then sleeps for 0.04 s: that is 4 times the CPU that the rule wants. */
const busy = (ms: number): string => [
  'const cell = new Int32Array(new SharedArrayBuffer(4))', 'const cpu = () => { const { user, system } = process.cpuUsage(); return user + system; }',
  `const end = Date.now() + ${ms}`, 'while (Date.now() < end) { const from = cpu(); while (cpu() - from < 30000) {} Atomics.wait(cell, 0, 0, 40); }',
].join('; ');

describe('the hang rule of Bruno', () => {
  it('is less than 2 s of CPU in 60 s, with a hard cap of 15 minutes', () => {
    expect(HANG_RULE.minCpuS).toBe(2);
    expect(HANG_RULE.windowMs).toBe(60_000);
    expect(HANG_RULE.capMs).toBe(15 * 60_000);
    expect(HANG_RULE.pollMs).toBeLessThanOrEqual(10_000);
  });

  it('does not judge a step before one full window', () => {
    expect(isHung([], HANG_RULE)).toEqual({ hung: false, gainS: 0 });
    expect(isHung([{ t: 0, cpuS: 0 }, { t: 59_999, cpuS: 0 }], HANG_RULE).hung).toBe(false);
  });

  it('finds a step with no CPU use in the last window', () => {
    expect(isHung([{ t: 0, cpuS: 0 }, { t: 60_000, cpuS: 0 }], HANG_RULE)).toEqual({ hung: true, gainS: 0 });
    expect(isHung([{ t: 0, cpuS: 40 }, { t: 30_000, cpuS: 90 }, { t: 90_000, cpuS: 91.9 }], HANG_RULE).hung).toBe(true);
  });

  it('keeps a step that used 2 s of CPU or more in the last window', () => {
    expect(isHung([{ t: 0, cpuS: 0 }, { t: 60_000, cpuS: 2 }], HANG_RULE)).toEqual({ hung: false, gainS: 2 });
    expect(isHung([{ t: 0, cpuS: 0 }, { t: 600_000, cpuS: 500 }, { t: 660_000, cpuS: 503 }], HANG_RULE).hung).toBe(false);
  });

  it('compares with the newest sample that is one window old', () => {
    // The step worked for 5 minutes and then stopped. The old work does not hide the stop.
    const samples = [{ t: 0, cpuS: 0 }, { t: 300_000, cpuS: 400 }, { t: 330_000, cpuS: 400 }, { t: 360_000, cpuS: 400.5 }];
    expect(isHung(samples, HANG_RULE)).toEqual({ hung: true, gainS: 0.5 });
  });
});

describe('the CPU budget', () => {
  it('passes a run inside the budget, and a run with no CPU time', () => {
    expect(budgetFailure(299.9, 300)).toBeNull();
    expect(budgetFailure(300, 300)).toBeNull();
    expect(budgetFailure(null, 300)).toBeNull();
  });

  it('fails a run over the budget, with the two numbers in the text', () => {
    expect(budgetFailure(300.1, 300)).toBe('verify used 300.1 CPU s, over the budget of 300 CPU s');
  });
});

describe('the CPU time of a process', () => {
  it('reads the times of this process and no times of a process that is not there', () => {
    const own = procTimes('self');
    expect(own).not.toBeNull();
    expect(own?.ppid).toBeGreaterThan(0);
    expect(procTimes(2 ** 30)).toBeNull();
    expect(treeCpuS(2 ** 30)).toBeNull();
  });

  it('grows when this process works', () => {
    const before = selfCpuS() ?? 0;
    const end = Date.now() + 300;
    while (Date.now() < end) { /* Use the CPU. */ }
    expect((selfCpuS() ?? 0) - before).toBeGreaterThan(0.05);
    expect(treeCpuS(process.pid)).toBeGreaterThan(0);
  });
});

describe('a step', () => {
  it('gives the exit status and the log of a step that ends', async () => {
    const ok = await runStep('sh', ['-c', 'echo out; echo err >&2'], { rule: FAST });
    expect(ok).toMatchObject({ status: 0, killed: null, why: '' });
    expect(ok.log).toContain('out');
    expect(ok.log).toContain('err');
    const bad = await runStep('sh', ['-c', 'exit 3'], { rule: FAST });
    expect(bad).toMatchObject({ status: 3, killed: null });
  });

  it('gives no status for a program that is not there', async () => {
    const r = await runStep('/no/such/program', [], { rule: FAST });
    expect(r.status).toBeNull();
    expect(r.killed).toBeNull();
    expect(r.log).toMatch(/ENOENT/);
  });

  it('kills a step that uses no CPU, with each process under it', async () => {
    // The odd number is the mark of this test in the process list.
    const r = await runStep('sh', ['-c', 'sleep 31.4159 & wait'], { rule: FAST });
    expect(r.killed).toBe('hung');
    expect(r.status).toBeNull();
    expect(r.why).toMatch(/^hung: 0\.0 s of CPU in 1 s, killed after \d+ s$/);
    expect(r.ms).toBeLessThan(10_000);
    expect(spawnSync('pgrep', ['-f', 'sleep 31\\.4159'], { encoding: 'utf8' }).stdout.trim()).toBe('');
  });

  it('does not kill a step that works for longer than the window, and counts the CPU of a process under it', async () => {
    const r = await runStep('sh', ['-c', `node -e "${busy(2200)}"`], { rule: FAST });
    expect(r).toMatchObject({ status: 0, killed: null });
    expect(r.ms).toBeGreaterThan(2000);
    // The shell waits for node, so the time of node is in the step.
    expect(r.cpuS).toBeGreaterThan(0.3);
  });

  it('kills a step that works at the hard cap', async () => {
    const r = await runStep('node', ['-e', busy(30_000)], { rule: { ...FAST, capMs: 1000 } });
    expect(r.killed).toBe('cap');
    expect(r.status).toBeNull();
    expect(r.why).toBe('killed at the hard cap of 1 s');
    expect(r.ms).toBeLessThan(10_000);
  });
});
