// `fb shots` and `fb perf`: the shell in headless Chrome (docs/CONTRACT.md, section 7).
// Both start a Vite dev server on a free port and take the machine-wide browser lock.

import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { chromium, type Browser, type Page } from 'playwright-core';
import { createServer } from 'vite';
import type { ShellHook } from '../src/shell/hook.ts';
import { applyGates } from './lib/gate.ts';
import { withMachineLock } from './lib/lock.ts';
import { makeRunFolder, writeJson } from './lib/runfolder.ts';
import { percentile, timingJudged } from './lib/scenario-run.ts';

export const FRAME_BUDGET_MS = 16.7;
const VIEWPORT = { width: 1280, height: 720 };
const READY_TIMEOUT_MS = 30_000;

export interface Shot {
  readonly name: string;
  readonly query: string;
  /**
   * Real key input before the picture, as steps with a space between them:
   * `down:ArrowRight`, `up:ArrowRight`, `tap:KeyA` (down, 3 ticks, up) and `wait:30` (30 ticks of the game clock).
   * The codes are those of the key layout `arrows`.
   * The page pauses with the P key after the last step.
   */
  readonly play?: string;
}

const PLAY_STEP = /^(down|up|tap):[A-Za-z0-9]+$|^wait:\d{1,4}$/;

async function waitTicks(page: Page, ticks: number): Promise<void> {
  const from = await page.evaluate(() => window.__fb?.tick ?? 0);
  await page.waitForFunction((target) => (window.__fb?.tick ?? 0) >= target, from + ticks, { timeout: 20_000 + ticks * 50 });
}

/** Plays the steps of a shot with real key events. */
async function play(page: Page, steps: string): Promise<void> {
  for (const step of steps.split(/\s+/).filter(Boolean)) {
    const [kind, value] = step.split(':') as [string, string];
    if (kind === 'down') await page.keyboard.down(value);
    else if (kind === 'up') await page.keyboard.up(value);
    else if (kind === 'wait') await waitTicks(page, Number(value));
    else {
      await page.keyboard.down(value);
      await waitTicks(page, 3);
      await page.keyboard.up(value);
    }
  }
  await page.keyboard.press('KeyP');
}

/** The standard shot set. Every shell task looks at all of them. */
export function standardShots(): Shot[] {
  return [
    { name: 'start', query: 'seed=1&pause=1' },
    { name: 'boxes', query: 'seed=1&pause=1&boxes=1' },
  ];
}

const DEFAULT_PAGE = 'index.html';

/** The option `--page <file>`: an HTML file at the root of the repo. */
export function pageOf(args: readonly string[]): string {
  const i = args.indexOf('--page');
  if (i < 0) return DEFAULT_PAGE;
  const file = args[i + 1] ?? '';
  if (!/^[a-z0-9-]+\.html$/.test(file) || !existsSync(file)) throw new Error('--page wants an HTML file at the root of the repo, for example --page arcade.html');
  return file;
}

/** The page in `summary.json`. The summary of the default page has no such field. */
const pageField = (file: string): { page?: string } => (file === DEFAULT_PAGE ? {} : { page: file });

function chromePath(): string {
  return process.env.FB_CHROME ?? '/usr/bin/google-chrome';
}

/** Call `applyGates` before this, and before the run folder is made: a refused run leaves no empty folder. */
async function withShell<T>(file: string, fn: (open: (query: string) => Promise<{ page: Page; problems: string[] }>) => Promise<T>): Promise<T> {
  return withMachineLock('browser', async () => {
    const server = await createServer({ server: { port: 0, host: '127.0.0.1', strictPort: false, hmr: false }, logLevel: 'error', clearScreen: false });
    let browser: Browser | undefined;
    try {
      await server.listen();
      const base = server.resolvedUrls?.local[0];
      if (!base) throw new Error('the Vite server gave no URL');
      browser = await chromium.launch({ executablePath: chromePath(), headless: true, args: ['--mute-audio', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader', '--use-angle=gl'] });
      const context = await browser.newContext({ viewport: VIEWPORT, deviceScaleFactor: 1 });
      return await fn(async (query) => {
        const page = await context.newPage();
        const problems: string[] = [];
        page.on('pageerror', (e) => problems.push(`page error: ${e.message}`));
        page.on('console', (m) => {
          if (m.type() === 'error') problems.push(`console error: ${m.text()}`);
        });
        await page.goto(`${base}${file === DEFAULT_PAGE ? '' : file}?${query}`);
        await page.waitForFunction(() => window.__fb?.ready === true, undefined, { timeout: READY_TIMEOUT_MS })
          .catch(() => problems.push(`the page was not ready after ${READY_TIMEOUT_MS / 1000} s`));
        return { page, problems };
      });
    } finally {
      await browser?.close();
      await server.close();
    }
  });
}

const readHook = (page: Page): Promise<ShellHook | undefined> => page.evaluate(() => window.__fb);

function skipOf(query: string): number {
  return Number(new URLSearchParams(query).get('skip') ?? '0');
}

/**
 * `pnpm fb shots [--page arcade.html] [--only a,b] [--shot name 'query']`: PNG files of the shell in a run folder.
 * The standard shots are for `index.html`. Another page takes only the shots of `--shot`.
 */
export async function cmdShots(args: string[]): Promise<number> {
  const htmlFile = pageOf(args);
  let shots = htmlFile === DEFAULT_PAGE ? standardShots() : [];
  const only = args.indexOf('--only');
  if (only >= 0) {
    const names = new Set((args[only + 1] ?? '').split(','));
    shots = shots.filter((s) => names.has(s.name));
  }
  for (let i = args.indexOf('--shot'); i >= 0; i = args.indexOf('--shot', i + 1)) {
    const name = args[i + 1];
    const query = args[i + 2];
    if (!name || !query || !/^[a-z0-9-]+$/.test(name)) throw new Error("--shot wants a kebab-case name and a query, for example --shot far 'seed=1&skip=120&pause=1'");
    const steps = args[i + 3] === '--play' ? args[i + 4] : undefined;
    if (steps !== undefined && !steps.split(/\s+/).filter(Boolean).every((x) => PLAY_STEP.test(x))) {
      throw new Error("--play wants steps such as 'down:ArrowRight wait:40 up:ArrowRight tap:KeyA wait:10'");
    }
    shots.push({ name, query: query.replace(/^\?/, ''), ...(steps !== undefined ? { play: steps } : {}) });
  }
  if (htmlFile !== DEFAULT_PAGE && shots.length === 0) throw new Error(`${htmlFile} has no standard shots. Name one with --shot name 'query'`);
  applyGates('fb shots');
  const dir = makeRunFolder('shots');
  const t0 = Date.now();
  const results = await withShell(htmlFile, async (open) => {
    const out: { name: string; query: string; file: string; tick: number | null; sounds: number | null; statuses: string[]; problems: string[] }[] = [];
    for (const shot of shots) {
      const { page, problems } = await open(shot.query);
      const file = join(dir, `${shot.name}.png`);
      if (shot.play !== undefined) {
        await play(page, shot.play).catch((e: unknown) => problems.push(`play: ${e instanceof Error ? e.message : String(e)}`));
      }
      // Two more frames, so the picture has the state that the hook reports.
      await page.evaluate(() => new Promise<void>((done) => requestAnimationFrame(() => requestAnimationFrame(() => done()))));
      await page.screenshot({ path: file });
      const hook = await readHook(page);
      if (hook) {
        problems.push(...hook.errors.map((e) => `shell error: ${e}`));
        const q = new URLSearchParams(shot.query);
        if (q.get('pause') === '1' && hook.tick !== skipOf(shot.query)) problems.push(`tick is ${hook.tick}, the skip is ${skipOf(shot.query)}`);
      } else problems.push('no window.__fb hook');
      out.push({ name: shot.name, query: shot.query, file, tick: hook?.tick ?? null, sounds: hook?.sounds ?? null, statuses: hook?.statuses ?? [], problems });
      await page.close();
    }
    return out;
  });
  const failures = results.flatMap((r) => r.problems.map((p) => `${r.name}: ${p}`));
  const clean = failures.length === 0;
  writeJson(join(dir, 'summary.json'), { clean, mode: 'shots', ...pageField(htmlFile), seconds: (Date.now() - t0) / 1000, shots: results, failures });
  for (const r of results) console.log(`${r.problems.length === 0 ? 'ok  ' : 'FAIL'} ${r.name.padEnd(10)} tick ${r.tick} sounds ${r.sounds} ${r.statuses.join(',')} ${r.file}`);
  for (const f of failures) console.log(`  - ${f}`);
  console.log(`${clean ? 'CLEAN' : 'DIRTY'} ${dir}`);
  return clean ? 0 : 1;
}

/**
 * `pnpm fb perf [--page arcade.html] [--seconds N] [--query 'p1=slime&p2=slime']`: the page runs in real time.
 * The frame time p95 must stay under 16.7 ms. `--query` replaces the query of the page, for a run with other fighters on the screen.
 */
export async function cmdPerf(args: string[]): Promise<number> {
  const htmlFile = pageOf(args);
  const i = args.indexOf('--seconds');
  const seconds = i >= 0 ? Number(args[i + 1]) : 20;
  if (!Number.isInteger(seconds) || seconds < 5 || seconds > 120) throw new Error('--seconds wants an integer from 5 to 120');
  const q = args.indexOf('--query');
  const query = q >= 0 ? args[q + 1] : 'seed=1&bot=1&boxes=1';
  if (query === undefined || query === '' || query.startsWith('--')) throw new Error("--query wants a query such as 'p1=slime&p2=slime&seed=1'");
  applyGates('fb perf');
  const dir = makeRunFolder('perf');
  const result = await withShell(htmlFile, async (open) => {
    const { page, problems } = await open(query);
    const start = await readHook(page);
    await page.waitForTimeout(seconds * 1000);
    const end = await readHook(page);
    await page.screenshot({ path: join(dir, 'end.png') });
    await page.close();
    return { problems, start, end };
  });
  const failures = [...result.problems];
  const frames = result.end?.frameMs ?? [];
  const p95 = frames.length > 0 ? percentile(frames, 95) : Number.NaN;
  const max = frames.length > 0 ? Math.max(...frames) : Number.NaN;
  const ticks = (result.end?.tick ?? 0) - (result.start?.tick ?? 0);
  const judged = timingJudged();
  if (result.end) failures.push(...result.end.errors.map((e) => `shell error: ${e}`));
  if (frames.length < seconds * 20) failures.push(`only ${frames.length} frames in ${seconds} s`);
  if (ticks < seconds * 30) failures.push(`the clock advanced ${ticks} ticks in ${seconds} s, expected about ${seconds * 60}`);
  if (judged && !(p95 <= FRAME_BUDGET_MS)) failures.push(`frame p95 ${p95.toFixed(2)} ms is over ${FRAME_BUDGET_MS} ms`);
  const clean = failures.length === 0;
  writeJson(join(dir, 'summary.json'), {
    clean, mode: 'perf', ...pageField(htmlFile), query, seconds, frames: frames.length, ticks,
    frameMsP95: p95, frameMsMax: max, budgetMs: FRAME_BUDGET_MS, timingJudged: judged, failures,
  });
  console.log(`frames ${frames.length}, ticks ${ticks}, p95 ${p95.toFixed(3)} ms, max ${max.toFixed(3)} ms${judged ? '' : ' (not judged: high load)'}`);
  for (const f of failures) console.log(`  - ${f}`);
  console.log(`${clean ? 'CLEAN' : 'DIRTY'} ${dir}`);
  return clean ? 0 : 1;
}
