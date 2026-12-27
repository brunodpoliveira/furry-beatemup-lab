// The structural driver of the training room and the check of its scenario (milestone M2).
import { describe, expect, it } from 'vitest';
import type { GameEvent } from '../src/core/index.ts';
import { checkTraining, findScenario, runScenario, type SimResult } from '../src/drivers/index.ts';
import { loadContext } from '../tools/content.ts';

const ctx = loadContext();
const scenario = findScenario('training');
const moves = ctx.movesByStyle.get('brawler') ?? [];
const run = (seed: number): SimResult => runScenario(scenario, seed, { ctx });
const first = run(1);

/** The same run with changed events. */
function edited(change: (e: GameEvent) => GameEvent | null): SimResult {
  return { ...first, events: first.events.map(change).filter((e) => e !== null) };
}

function moveOrder(result: SimResult): unknown[] {
  return result.events.filter((e) => e.name === 'move_started').map((e) => e.detail.moveId);
}

describe('the training driver', () => {
  it('does the whole script, with time left at the end', () => {
    const problems: string[] = [];
    // `pnpm fb run training --seeds A..B` does a wide sweep.
    for (let seed = 1; seed <= 5; seed++) {
      const result = seed === 1 ? first : run(seed);
      problems.push(...(scenario.check?.(result) ?? ['no check']).map((f) => `seed ${seed}: ${f}`));
      const lastInput = result.inputs.at(-1)?.tick ?? 0;
      if (lastInput > scenario.ticks - 300) problems.push(`seed ${seed}: the last input is at tick ${lastInput}`);
    }
    expect(problems).toEqual([]);
  }, 60_000);

  it('is structural, and it sends only input and training commands with no cheat', () => {
    expect(scenario.makeDriver?.(1).structural).toBe(true);
    const kinds = new Set(first.inputs.map((c) => c.command.kind));
    expect([...kinds].sort()).toEqual(['input', 'set-dummy-mode', 'set-meter-mode', 'training-reset']);
    expect(first.events.some((e) => e.name === 'driver_assist')).toBe(false);
  });

  it('gives the same run for the same seed, and a different order for a different seed', () => {
    expect(run(1).hash).toBe(first.hash);
    expect(moveOrder(run(2))).not.toEqual(moveOrder(first));
  });

  it('never changes the generator of the core', () => {
    const quiet = runScenario({ ...scenario, ticks: 1 }, 1, { ctx, replay: [] });
    expect(first.finalState.rng).toEqual(quiet.finalState.rng);
  });

  it('replays its inputs to the same hash', () => {
    expect(runScenario(scenario, 1, { ctx, replay: first.inputs }).hash).toBe(first.hash);
  });
});

describe('the check of the training scenario', () => {
  const check = (result: SimResult): string[] => checkTraining(result, moves);

  it('passes the real run', () => {
    expect(moves).toHaveLength(30);
    expect(check(first)).toEqual([]);
  });

  it('finds a move that did not start, did not hit or did not grab', () => {
    expect(check(edited((e) => (e.name === 'move_started' && e.detail.moveId === 'jab' ? null : e)))).toContain('jab did not start');
    expect(check(edited((e) => (e.name === 'hit' && e.detail.moveId === 'drop-kick' ? null : e)))).toContain('drop-kick did not hit');
    expect(check(edited((e) => (e.name === 'grab_connected' ? null : e)))).toEqual(['scruff-toss did not grab', 'no throw of a dummy that guards']);
  });

  it('finds a wrong startup and a missing active frame', () => {
    const late = edited((e) => (e.name === 'move_active' && e.detail.moveId === 'tail-sweep' ? { ...e, time: e.time + 1 } : e));
    expect(check(late).join()).toMatch(/tail-sweep at tick \d+: the startup is 11 ticks, the data has 10/);
    const none = edited((e) => (e.name === 'move_active' && e.detail.moveId === 'tail-sweep' ? null : e));
    expect(check(none).join()).toMatch(/tail-sweep at tick \d+: no active frame/);
  });

  it('finds a combo that is too short', () => {
    const failures = check(edited((e) => (e.name === 'combo_ended' ? { ...e, detail: { ...e.detail, hits: 2 } } : e)));
    expect(failures).toEqual([
      'no combo with a chain of 3 normals, a special and the hyper has 5 hits or more',
      'no combo with the launcher, a jump and 2 air normals has 3 hits or more',
    ]);
  });

  it('finds hits that miss with the fighter facing left', () => {
    const failures = check(edited((e) => (e.name === 'facing_changed' ? null : e)));
    expect(failures).toEqual(['no projectile hit with the fighter facing left', 'no back motion hit with the fighter facing left']);
  });

  it('finds a rejected command and a fighter that is not free at the end', () => {
    const rejected = edited((e) => (e.name === 'run_finished' ? { ...e, name: 'command_rejected' } : e));
    expect(check(rejected).join()).toMatch(/1 command_rejected events/);
    const finalState = structuredClone(first.finalState);
    const [player] = finalState.fighters;
    if (player) player.status = 'hitstun';
    expect(check({ ...first, finalState })).toEqual(['the run ends with the fighters in hitstun and neutral']);
  });
});
