// The checks of the holds, the grab at range and the list of the things that a style cannot do (task 0412).
// determinism.test.ts runs the scenarios of the new fighters with the golden seeds. This file uses one other seed.
import { describe, expect, it } from 'vitest';
import type { GameEvent } from '../src/core/index.ts';
import {
  checkCannotNames, checkHolds, checkRange, checkTrainingKeys, findScenario, measureMoves, needNames, runScenario,
  type CannotDo, type SimResult,
} from '../src/drivers/index.ts';
import { loadContext } from './helpers/context.ts';

const ctx = loadContext();
const scenario = findScenario('training-keys-tentacle');
const real = runScenario(scenario, 4, { ctx });
const moves = ctx.movesByStyle.get('tendril') ?? [];
const START = { startGapTmm: ctx.content.rules.training.startGapTmm, walkSpeedX: ctx.content.rules.movement.walkSpeedX };

/** The same run with changed events. */
function edited(change: (e: GameEvent) => GameEvent | null): SimResult {
  return { ...real, events: real.events.map(change).filter((e) => e !== null) };
}

const withDetail = (e: GameEvent, detail: Record<string, unknown>): GameEvent => ({ ...e, detail: { ...e.detail, ...detail } });
const of = (e: GameEvent, name: string, moveId: string): boolean => e.name === name && e.detail.moveId === moveId;

describe('the check of the holds', () => {
  const check = (change: (e: GameEvent) => GameEvent | null): string => checkHolds(edited(change).events, moves).join('\n');

  it('passes the real run, which has a pull, a slam and a throw at range', () => {
    expect(scenario.check?.(real)).toEqual([]);
    const ends = real.events.filter((e) => e.name === 'grab_ended' && String(e.detail.moveId).startsWith('undertow-line')).map((e) => e.detail.end);
    expect([...new Set(ends)].sort()).toEqual(['release', 'slam', 'throw']);
  });

  it('finds a move with no hold', () => {
    expect(check((e) => (of(e, 'grab_connected', 'coil-heave') ? null : e))).toBe('coil-heave: no hold');
  });

  it('finds a wrong end, a late end and no end', () => {
    expect(check((e) => (of(e, 'grab_ended', 'undertow-line-l') ? withDetail(e, { end: 'broken' }) : e)))
      .toMatch(/undertow-line-l: the hold at tick \d+ ends with broken, the data has release/);
    expect(check((e) => (of(e, 'grab_ended', 'undertow-line-l') ? { ...e, time: e.time + 1 } : e))).toMatch(/ends after 17 ticks, the data has 16/);
    expect(check((e) => (of(e, 'grab_ended', 'undertow-line-l') ? null : e))).toMatch(/undertow-line-l: the hold at tick \d+ has no end/);
  });

  it('finds a wrong hide flag', () => {
    expect(check((e) => (of(e, 'grab_connected', 'coil-heave') ? withDetail(e, { hide: true }) : e))).toMatch(/coil-heave: .* has a wrong hide flag, the data has false/);
  });

  it('finds a hit of the hold that is missing or late', () => {
    const isLast = (e: GameEvent): boolean => of(e, 'hit', 'coil-heave') && e.detail.hold === true && e.detail.comboHits === 3;
    expect(check((e) => (isLast(e) ? null : e))).toMatch(/has hits on the hold ticks \[10\], the data has \[10,20\]/);
    expect(check((e) => (isLast(e) ? { ...e, time: e.time + 1 } : e))).toMatch(/has hits on the hold ticks \[10,21\], the data has \[10,20\]/);
  });

  it('finds an end that does nothing to the target', () => {
    expect(check((e) => (e.name === 'bounced' ? null : e))).toMatch(/undertow-line-m: .* has no bounce after the slam/);
    expect(check((e) => (e.name === 'status_changed' && e.detail.to === 'launched' ? null : e))).toMatch(/undertow-line-h: .* does not leave the target in launched/);
  });
});

describe('the frame data of a move with a hold', () => {
  it('leaves the ticks of the hold out, and the recovery starts after them', () => {
    const play = measureMoves(real.events, moves).find((p) => p.moveId === 'undertow-line-h' && p.recoveryAfterHold !== null);
    expect(play).toMatchObject({ phases: { startup: 20, active: 1, recovery: 36 }, recoveryAfterHold: true });
    const late = edited((e) => (of(e, 'move_recovery', 'undertow-line-h') ? { ...e, time: e.time + 1 } : e));
    expect(checkTrainingKeys(late, moves).join('\n')).toMatch(/undertow-line-h at tick \d+: the recovery did not start after the hold/);
  });
});

describe('the check of the grab at range', () => {
  it('passes the real run, and finds a grab that came from near', () => {
    expect(checkRange(real, moves, START)).toEqual([]);
    // With a start gap that is not longer than the throw, no grab is a grab at range.
    const near = checkRange(real, moves, { ...START, startGapTmm: 9000 });
    expect(near).toContain('undertow-line-l: no grab from farther than the range of the throw, 9000');
  });

  it('finds a grab that did not connect', () => {
    const failures = checkRange(edited((e) => (of(e, 'grab_connected', 'undertow-line-m') ? { ...e, name: 'grab_missed' } : e)), moves, START);
    expect(failures).toEqual(['undertow-line-m: no grab from farther than the range of the throw, 9000']);
  });
});

describe('the list of the things that a style cannot do', () => {
  const entry = (what: string): CannotDo[] => [{ what, cause: 'a test' }];
  const checkWith = (result: SimResult, cannot: readonly CannotDo[]): string[] =>
    [...checkTrainingKeys(result, moves, cannot), ...checkRange(result, moves, START, cannot)];

  it.each(['hit:long-spar', 'hold:undertow-line-m', 'range:undertow-line-m', 'ground-combo', 'air-combo'])('fails when %s comes and the list has it', (what) => {
    expect(checkWith(real, entry(what))).toEqual([`${what} came, and the list of the scenario says that it cannot. Remove the entry: a test`]);
  });

  it('passes when the thing does not come, and fails with no entry', () => {
    const noHit = edited((e) => (of(e, 'hit', 'long-spar') ? null : e));
    expect(checkWith(noHit, [])).toContain('long-spar did not hit');
    expect(checkWith(noHit, entry('hit:long-spar'))).not.toContain('long-spar did not hit');
    const noCombo = edited((e) => (e.name === 'combo_ended' ? withDetail(e, { hits: 2 }) : e));
    expect(checkWith(noCombo, [])).toHaveLength(3);
    expect(checkWith(noCombo, [...entry('air-combo'), ...entry('ground-combo')])).toEqual([]);
  });

  it('finds an entry with a name that the check does not know', () => {
    expect(checkCannotNames(moves, entry('hit:jab'))).toEqual(['the list of the scenario names "hit:jab", and the check does not ask for it']);
    expect(checkCannotNames(moves, needNames(moves).flatMap(entry))).toEqual([]);
  });
});
