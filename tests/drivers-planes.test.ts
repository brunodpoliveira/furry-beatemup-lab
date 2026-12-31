// The scenarios with no test file of their own, with seed 1: tests/helpers/seed-one.ts has the tests of each run. The bots change the plane
// with the two plane buttons. They push Up in a flight, with the guard button, or for a move that wins over the jump.
// The check of the hypers is here too, because it reads the run of the quad.
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import type { Move } from '../src/content/schema.ts';
import type { GameEvent } from '../src/core/index.ts';
import type { SimResult } from '../src/drivers/index.ts';
import { checkHypers, hyperHeads, needsMiss, runsToGrab } from '../src/drivers/signature.ts';
import { loadContext } from './helpers/context.ts';
import { seedOne, testSeedOne } from './helpers/seed-one.ts';

const ctx = loadContext();

testSeedOne('drivers-planes.test.ts', ctx);

describe('the walk in depth', () => {
  it('no bot, and no other file of the source, the content and the tests, has the walk speed in depth', () => {
    // An import of the data script also loads the TypeScript compiler, so this reads the key in its text.
    const key = /DEPTH_WALK_KEY = '(\w+)'/.exec(readFileSync('tools/planes-data.ts', 'utf8'))?.[1] ?? '';
    expect(key).toMatch(/^walkSpeed.$/);
    const files = ['src', 'content', 'tests'].flatMap((folder) => readdirSync(folder, { recursive: true, encoding: 'utf8' }).map((file) => join(folder, file)))
      .filter((file) => /\.(ts|json)$/.test(file));
    expect(files).toEqual(expect.arrayContaining(['src/drivers/keys.ts', 'content/rules.json', 'tests/helpers/bundle.ts']));
    expect(files.filter((file) => readFileSync(file, 'utf8').includes(key))).toEqual([]);
  });
});

describe('the check of the hypers', () => {
  const run = (name: string): SimResult => seedOne(name, ctx).result;
  const movesOf = (fighter: string): readonly Move[] => ctx.movesByStyle.get(ctx.fighterById.get(fighter)!.styleId)!;
  const moves = movesOf('quad');
  const [first] = hyperHeads(moves);
  const beatdown = moves.find((m) => m.endsOnGuard)!;
  const grab = moves.find((m) => m.group === 'hyper' && runsToGrab(m))!;
  const failures = (change: (e: GameEvent) => GameEvent | null): string[] =>
    checkHypers(run('training-keys-quad').events.map(change).filter((e) => e !== null), moves);
  const lost = (name: GameEvent['name'], m: Move) => (e: GameEvent): GameEvent | null => (e.name === name && e.detail.moveId === m.id ? null : e);

  it('finds a start with no motion and a start with no freeze', () => {
    for (const m of hyperHeads(moves)) {
      const failure = `${m.id}: no start by its input with its freeze`;
      expect(failures(lost('motion_read', m))).toEqual([failure]);
      expect(failures(lost('freeze_started', m))).toEqual([failure]);
    }
  });

  it('finds a beatdown with no guard proof and with no miss', () => {
    expect(failures(lost('guarded', beatdown))).toContain(`${beatdown.id}: no guard stopped it before its hold`);
    expect(failures((e) => (e.name === 'move_ended' && e.detail.moveId === beatdown.id ? { ...e, detail: { ...e.detail, reason: 'replace' } } : e)))
      .toEqual([`${beatdown.id}: no miss from far away`]);
  });

  it('finds a grab that took no guard, whose run took no target, and that did not miss', () => {
    expect(failures((e) => (e.name === 'status_changed' && e.detail.from === 'guard' && e.detail.to === 'thrown'
      ? { ...e, detail: { ...e.detail, from: 'neutral' } } : e))).toEqual([`${grab.id}: it took no dummy that guards`]);
    expect(failures(lost('move_active', grab))).toEqual([`${grab.id}: its run took no target`]);
    expect(failures(lost('grab_missed', grab))).toEqual([`${grab.id}: no miss from far away`]);
  });

  it('finds a second meter_short and one with some meter', () => {
    const wrong = `the input of ${first!.id} with an empty meter must give the only meter_short`;
    const { events } = run('training-keys-quad');
    const short = events.find((e) => e.name === 'meter_short')!;
    expect(checkHypers([...events, short], moves).join()).toContain(wrong);
    expect(failures((e) => (e === short ? { ...e, detail: { ...e.detail, meter: 10 } } : e)).join()).toContain(wrong);
  });

  it('asks for a miss only of a beatdown and of a grab with a run', () => {
    const fox = movesOf('fox');
    expect(fox.filter(needsMiss).every((m) => m.endsOnGuard === true)).toBe(true);
    expect(moves.filter(needsMiss)).toEqual([beatdown, grab].sort((a, b) => moves.indexOf(a) - moves.indexOf(b)));
  });
});
