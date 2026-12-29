// The checks of one arcade run (docs/ARCADE.md, section 18). Each check gives a list of problems. An empty list is a good run.

import { rankOf } from './cabinet.ts';
import { firstRecord, setupTicks, type ArcadeData, type AttractPage, type Counts, type ScoreRow } from './data.ts';
import { CREDIT_USE_TICKS } from './player.ts';
import { effectiveContext } from './readout.ts';
import { selectCount } from './roster.ts';
import { replayArcade, trailEntryOf, type ArcadeRun } from './run.ts';
import type { ArcadeContext, CabinetEventDetails, CabinetEventName, GameChoice, TrailEntry } from './types.ts';

export interface PlayedGame extends GameChoice {
  readonly fighterId: string;
  readonly score: number;
  /** From 1, or 0 when the score is not in the table. */
  readonly rank: number;
}

type Check = (run: ArcadeRun, ctx: ArcadeContext) => string[];

function details<N extends CabinetEventName>(run: ArcadeRun, name: N): CabinetEventDetails[N][] {
  return run.events.filter((e) => e.name === name).map((e) => e.detail as CabinetEventDetails[N]);
}

/** The finished games of a run, in their order. */
export function gamesOf(run: ArcadeRun): PlayedGame[] {
  const out: PlayedGame[] = [];
  let started: CabinetEventDetails['game_started'] = { fighterId: '', inputMode: 'manual', speed: 'normal' };
  for (const event of run.events) {
    if (event.name === 'game_started') started = event.detail;
    if (event.name === 'game_finished') out.push({ ...started, ...event.detail });
  }
  return out;
}

/** What can come after each entry of the trail: the table of section 3. A credit takes each page of the attract mode to the title. `data` has the settings of the run. */
function legalNext(entry: TrailEntry, paid: boolean, data: ArcadeData): readonly TrailEntry[] {
  switch (entry) {
    case 'logo': return ['selftest', 'title'];
    case 'selftest': return ['notice', 'title'];
    case 'notice': return ['title'];
    case 'select': return [data.play.setup ? 'setup' : 'playing'];
    case 'setup': return ['playing'];
    case 'playing': return ['gameover'];
    case 'gameover': return ['initials', 'title'];
    case 'initials': return ['scores'];
    case 'service': return ['logo'];
    default: {
      const pages = data.attract.pages.map((p) => p.page);
      const after = pages[(pages.indexOf(entry) + 1) % pages.length] ?? 'title';
      return [after, 'select', 'service', ...(paid && entry !== 'title' ? ['title' as const] : [])];
    }
  }
}

function isPaidRun(run: ArcadeRun, data: ArcadeData): boolean {
  return (data.coins.modes.find((m) => m.id === run.coinMode)?.coinsPerCredit ?? 0) > 0;
}

export const checkOrder: Check = (run, ctx) => {
  const { data } = effectiveContext(run, ctx);
  const problems: string[] = [];
  if (run.trail[0] !== 'logo') problems.push(`order: the run starts with ${run.trail[0]}, and not with logo`);
  for (const [i, to] of run.trail.entries()) {
    const from = run.trail[i - 1];
    if (from !== undefined && !legalNext(from, isPaidRun(run, data), data).includes(to)) problems.push(`order: ${to} came after ${from}`);
  }
  if (run.state.trail.join() !== run.trail.slice(-data.trailMax).join()) problems.push('order: the trail of the cabinet is not the trail of its events');
  return problems;
};

/** The most ticks of a phase or a page. The service menu has no limit. The data of `ctx` has the settings of the run. */
function phaseLimit(entry: TrailEntry, paid: boolean, ctx: ArcadeContext): number {
  const { data } = ctx;
  switch (entry) {
    case 'logo': return data.powerOn.logoTicks;
    case 'selftest': return data.powerOn.selftestTicks;
    case 'notice': return data.powerOn.noticeTicks;
    case 'select': return selectCount(ctx) * data.select.countTicks;
    case 'setup': return setupTicks(data);
    case 'playing': return data.game.ticks + data.game.listTicks + data.game.timeUpTicks;
    case 'gameover': return data.game.gameoverTicks;
    case 'initials': return data.initials.ticks;
    case 'service': return Infinity;
    default: {
      const ticks = data.attract.pages.find((p) => p.page === (entry satisfies AttractPage))?.ticks ?? 0;
      // A credit holds the title page. The bot player uses it at once.
      return paid && entry === 'title' ? ticks + CREDIT_USE_TICKS : ticks;
    }
  }
}

/** No phase and no page lasts longer than its limit. The end of the run closes the last one. */
export const checkPhaseTimes: Check = (run, context) => {
  const ctx = effectiveContext(run, context);
  const problems: string[] = [];
  let entry: TrailEntry = 'logo';
  let from = 0;
  const close = (to: number): void => {
    const limit = phaseLimit(entry, isPaidRun(run, ctx.data), ctx);
    if (to - from > limit) problems.push(`stuck: ${entry} lasted ${to - from} ticks from tick ${from}, the limit is ${limit}`);
  };
  for (const event of run.events) {
    const next = trailEntryOf(event);
    if (next === null) continue;
    close(event.time + 1);
    entry = next;
    from = event.time + 1;
  }
  close(run.ticks);
  return problems;
};

/** The run came to its end, and each game that started ended with `game_finished` before the next one. */
export const checkGames: Check = (run) => {
  const problems: string[] = [];
  if (!run.finished) problems.push(`games: the run did not end in ${run.ticks} ticks. It stopped in ${run.state.screen.phase}`);
  let open = false;
  let done = 0;
  for (const { name, time } of run.events) {
    if (name === 'game_started') {
      if (open) problems.push(`games: a game started at tick ${time}, and the game before it has no game_finished`);
      open = true;
    } else if (name === 'game_finished') {
      if (!open) problems.push(`games: game_finished at tick ${time} has no game`);
      open = false;
      done += 1;
    }
  }
  if (open) problems.push('games: the last game has no game_finished');
  if (done !== run.games) problems.push(`games: ${done} games ended, and the run wants ${run.games}`);
  return problems;
};

/** The score of a fighter that has moves is above 0. */
export const checkScores: Check = (run, { core }) => gamesOf(run).flatMap(({ fighterId, score }, i) => {
  const styleId = core.fighterById.get(fighterId)?.styleId ?? '';
  const least = (core.movesByStyle.get(styleId)?.length ?? 0) > 0 ? 1 : 0;
  return score >= least ? [] : [`score: game ${i + 1} with ${fighterId} ended with ${score}`];
});

/** Each score of the table has the name of the bot on its place, and no other row changed. */
export const checkTable: Check = (run, { data }) => {
  const problems: string[] = [];
  let table: readonly ScoreRow[] = firstRecord(data).table;
  for (const [i, { fighterId, score, rank }] of gamesOf(run).entries()) {
    const right = rankOf(score, table);
    if (rank !== right) problems.push(`table: game ${i + 1} has the rank ${rank}, and the score ${score} gives ${right}`);
    if (right > 0) table = table.toSpliced(right - 1, 0, { name: run.name, score, fighterId }).slice(0, table.length);
  }
  const text = (rows: readonly ScoreRow[]): string => rows.map((r) => `${r.name} ${r.score} ${r.fighterId}`).join(', ');
  const now = text(run.state.record.table);
  if (now !== text(table)) problems.push(`table: it has ${now}. The games give ${text(table)}`);
  return problems;
};

/** The counts of the bookkeeping are the sums of the events. */
export const checkCounts: Check = (run, ctx) => {
  const { data } = effectiveContext(run, ctx);
  const games = gamesOf(run);
  const wanted: Counts = {
    coinsIn: details(run, 'coin_in').length,
    creditsUsed: details(run, 'credit_used').length,
    gamesStarted: details(run, 'game_started').length,
    gamesFinished: games.length,
    playTicks: games.length * data.game.ticks,
    bestScore: Math.max(0, ...games.map((g) => g.score)),
  };
  const { counts } = run.state.record;
  return (Object.keys(wanted) as (keyof Counts)[])
    .filter((key) => counts[key] !== wanted[key])
    .map((key) => `counts: ${key} is ${counts[key]}, and the events give ${wanted[key]}`);
};

export const checkCredits: Check = ({ credits }, { data }) => {
  const { creditLimit } = data.coins;
  return [
    ...(credits.min < 0 ? [`credits: they went down to ${credits.min}`] : []),
    ...(credits.max > creditLimit ? [`credits: they went up to ${credits.max}, the limit is ${creditLimit}`] : []),
  ];
};

/** The stored inputs give the same final state. */
export const checkReplay: Check = (run, ctx) => {
  const hash = replayArcade(run, ctx);
  return hash === run.hash ? [] : [`replay: the stored inputs give the hash ${hash}, and the run has ${run.hash}`];
};

/** All problems of one run. */
export function checkArcadeRun(run: ArcadeRun, ctx: ArcadeContext): string[] {
  return [checkOrder, checkPhaseTimes, checkGames, checkScores, checkTable, checkCounts, checkCredits, checkReplay].flatMap((check) => check(run, ctx));
}
