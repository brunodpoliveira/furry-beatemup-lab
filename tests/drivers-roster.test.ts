// The structural driver of the roster, the check of its scenario, and the fighter ids of a run (task 0401).
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { GameEvent } from '../src/core/index.ts';
import { checkRoster, findScenario, runScenario, type SimResult } from '../src/drivers/index.ts';
import { checkStuck } from '../src/drivers/keys.ts';
import { loadContext } from '../tools/content.ts';
import { GOLDEN_FILE } from '../tools/fb.ts';

const stored = JSON.parse(readFileSync(GOLDEN_FILE, 'utf8')) as Record<string, string>;
const ctx = loadContext();
const scenario = findScenario('roster');
const first = runScenario(scenario, 1, { ctx });
const check = (result: SimResult): string[] => checkRoster(result, ctx.content);
const NEW_IDS = ['quad', 'slime', 'tentacle'];

/** The same run with changed events. */
function edited(change: (e: GameEvent) => GameEvent | null): SimResult {
  return { ...first, events: first.events.map(change).filter((e) => e !== null) };
}

describe('the roster driver', () => {
  it('plays each pair of fighters, with time left at the end', () => {
    expect(check(first)).toEqual([]);
    expect(first.events.filter((e) => e.name === 'fighter_changed')).toHaveLength(2 * ctx.content.fighters.length ** 2);
    expect(first.inputs.at(-1)?.tick ?? 0).toBeLessThan(scenario.ticks - 300);
  });

  // This file runs seed 1. determinism.test.ts runs the other golden seeds.
  it.each([1])('matches the stored golden hash of seed %i', (seed) => {
    expect(first.hash).toBe(stored[`${scenario.name}@${seed}`]);
  });

  it('is structural, and it replays to the same hash', () => {
    expect(scenario.makeDriver?.(1).structural).toBe(true);
    expect(runScenario(scenario, 1, { ctx, replay: first.inputs }).hash).toBe(first.hash);
  });
});

describe('the check of the roster scenario', () => {
  it('finds a hit, a guard and a fall that did not come', () => {
    const noHit = check(edited((e) => (e.name === 'hit' && e.detail.moveId === 'jab' ? null : e)));
    expect(noHit).toContain('fox against slime: jab did not hit');
    expect(check(edited((e) => (e.name === 'guarded' ? null : e)))).toContain('fox against quad: the dummy did not guard jab');
    expect(check(edited((e) => (e.name === 'knocked_down' ? null : e)))).toContain('fox against tentacle: no knocked_down of the dummy');
  });

  it('finds a movement that did not come, and a pair that is missing', () => {
    expect(check(edited((e) => (e.name === 'dash_started' && e.detail.back === false ? null : e)))).toContain('slime against quad: no dash');
    expect(check(edited((e) => (e.name === 'jumped' ? null : e)))).toContain('quad against fox: no jump in the air');
    expect(check(edited((e) => (e.name === 'dash_started' && e.detail.run === true ? null : e)))).toContain('quad against fox: no run');
    expect(check(edited((e) => (e.name === 'jumped' && e.detail.kind === 'run' ? null : e)))).toContain('quad against fox: no jump from a run');
    const missing = check(edited((e) => (e.name === 'fighter_changed' && e.detail.to === 'tentacle' ? null : e)));
    expect(missing).toContain('tentacle against tentacle: 0 plays, and not 1');
  });
});

describe('a run with other fighters', () => {
  it('starts with the ids of the scenario, and the options win over them', () => {
    const idle = { ...findScenario('idle'), ticks: 1, fighters: { playerFighter: 'quad', dummyFighter: 'slime' } };
    const ids = (r: SimResult): string[] => r.finalState.fighters.map((f) => f.fighterId);
    expect(ids(runScenario(idle, 1, { ctx }))).toEqual(['quad', 'slime']);
    expect(ids(runScenario(idle, 1, { ctx, dummyFighter: 'tentacle' }))).toEqual(['quad', 'tentacle']);
  });

  // `training-keys` with a new fighter as the player is the scenario of that fighter. determinism.test.ts runs it with the
  // same seeds, and its check asks for no stuck state and no rejected command too.
  it.each(NEW_IDS.flatMap((id) => [
    { name: 'training', choice: { dummyFighter: id } },
    { name: 'training', choice: { playerFighter: id } },
    { name: 'training-keys', choice: { dummyFighter: id } },
  ]))('has no stuck state in $name with $choice', ({ name, choice }) => {
    const script = findScenario(name);
    // A slow fighter needs more time for the script of `training-keys`. The scenario keeps its own ticks and hashes.
    const result = runScenario({ ...script, ticks: Math.max(script.ticks, 7500) }, 1, { ctx, ...choice });
    expect(checkStuck(result)).toEqual([]);
    expect(result.events.filter((e) => e.name === 'command_rejected')).toEqual([]);
  });

  it.each(NEW_IDS)('the scenario of %s plays the script of `training-keys` with that fighter, and it has a check', (id) => {
    const own = findScenario(`training-keys-${id}`);
    expect(own.fighters).toEqual({ playerFighter: id });
    expect(own.makeDriver).toBe(findScenario('training-keys').makeDriver);
    expect(own.check).toBeDefined();
  });
});
