// The content check of the body plan rules (task 0402): the run, the grabs and the moves from a run.
import { describe, expect, it } from 'vitest';
import { checkContent } from '../src/content/check.ts';
import type { ContentBundle, FighterDef, Move } from '../src/content/schema.ts';
import { planBundle, testFighter, testHit } from './helpers/bundle.ts';

function problems(bundle: ContentBundle): string {
  return checkContent({ ...bundle }).problems.map((p) => `${p.file}: ${p.message}`).join('\n');
}

/** The problems after a change of one move. The change can be wrong for the type on purpose. */
function moveWith(id: string, change: Readonly<Record<string, unknown>>): string {
  return problems(planBundle((m) => (m.id === id ? ({ ...m, ...change } as Move) : m)));
}

/** The problems after a change of the grab data of one move. A value `undefined` takes the field away. */
function grabWith(id: string, change: Readonly<Record<string, unknown>>): string {
  return problems(planBundle((m) => {
    if (m.id !== id) return m;
    const grab = Object.fromEntries(Object.entries({ ...m.grab, ...change }).filter(([, v]) => v !== undefined));
    return { ...m, grab } as unknown as Move;
  }));
}

function foxWith(movement: Readonly<Record<string, unknown>>): string {
  return problems({ ...planBundle(), fighters: [{ ...testFighter('fox'), movement } as FighterDef, testFighter('dummy')] });
}

it('the plan bundle is clean', () => {
  expect(problems(planBundle())).toBe('');
});

describe('the check of a grab', () => {
  it.each([
    ['a pull of 0 ticks', 'p-reach', { pull: { ticks: 0, x: 6000, y: 0 } }, /ticks/],
    ['a pull that is longer than the hold', 'p-reach', { pull: { ticks: 13, x: 6000, y: 0 } }, /p-reach: grab: the pull of 13 ticks is longer than the hold of 12/],
    ['a hold point under the floor', 'p-reach', { pull: { ticks: 6, x: 6000, y: -1 } }, /pull/],
    ['a hold hit after the hold', 'p-snare', { holdHits: { count: 4, firstTick: 16, gapTicks: 5, damage: 10 } }, /the last hold hit is on hold tick 31, after the hold of 30/],
    ['hold hits with no gap', 'p-snare', { holdHits: { count: 4, firstTick: 8, gapTicks: 0, damage: 10 } }, /gapTicks/],
    ['no end', 'p-reach', { throw: undefined }, /exactly one end .* it has none/],
    ['two ends', 'p-reach', { pin: {} }, /exactly one end .* it has throw, pin/],
    ['a release with no pull', 'p-snare', { pull: undefined }, /need a pull/],
    ['a slam with no bounce', 'p-air-reach', { slam: { vx: 0, speedDown: 1500, bounceSpeed: 0 } }, /bounceSpeed/],
    ['no range', 'p-reach', { rangeTmm: undefined }, /the type "grab" needs rangeTmm$/m],
    ['a near edge past the range', 'p-reach', { nearTmm: 30000 }, /nearTmm 30000 must be less than rangeTmm 30000/],
    ['air targets with no height', 'p-air-reach', { height: undefined }, /the targets "air" need a height/],
    ['an unknown target', 'p-reach', { targets: 'water' }, /targets/],
    ['a hide with no hold', 'p-devour', { holdTicks: 0, pull: undefined, holdHits: undefined }, /"hide" needs a hold/],
    ['a hold that is longer than the move of the attacker', 'p-devour', { attackerWaits: undefined }, /the hold of 40 ticks is longer than the move of the attacker/],
    ['a float', 'p-reach', { damage: 1.5 }, /damage/],
    ['an unknown field', 'p-reach', { swing: 1 }, /swing/],
    ['a strike with a range', 'p-pounce', { rangeTmm: 5000 }, /have no use/],
    ['a strike that does not wait', 'p-pounce', { attackerWaits: false }, /needs attackerWaits/],
  ] as const)('refuses %s', (_, id, change, message) => {
    expect(grabWith(id, change)).toMatch(message);
  });

  it('takes a hold with a pull when the recovery is long enough', () => {
    expect(grabWith('p-reach', { attackerWaits: undefined })).toBe('');
  });

  it('refuses a grab with no data, a grab of a projectile, and hit windows that do not fit', () => {
    expect(moveWith('p-reach', { grab: null })).toMatch(/needs "grab" data/);
    expect(moveWith('t-shot', { grab: { damage: 0, holdTicks: 5, throw: { vx: 0, vy: 1 } } })).toMatch(/is for the types/);
    expect(moveWith('t-jab', { hits: [testHit({ grabs: true })] })).toMatch(/"grabs" needs the "grab" data/);
    const window = { fromFrame: 7, toFrame: 16 };
    expect(moveWith('p-pounce', { hits: [testHit(window)] })).toMatch(/needs a hit window with "grabs"/);
    expect(moveWith('p-pounce', { hits: [testHit({ ...window, grabs: true, knockdown: true })] })).toMatch(/a hit that grabs has no launch/);
  });
});

describe('the check of a run', () => {
  it('takes a run, and refuses one that is not faster and longer', () => {
    expect(foxWith({ run: { jumpSpeedX: 900 } })).toBe('');
    expect(foxWith({ run: { jumpSpeedX: 400 } })).toMatch(/run.jumpSpeedX 400 must be more than movement.jumpSpeedX 400/);
    expect(foxWith({ run: { jumpSpeedX: 900 }, dashSpeed: 400 })).toMatch(/dashSpeed 400 is the speed of the run/);
    expect(foxWith({ run: { jumpSpeedX: 900 }, dashTicks: 10 })).toMatch(/dashTicks has no use with a run/);
  });

  it('refuses a move from a run in the air, and a style where nobody runs', () => {
    expect(moveWith('p-run-hook', { stance: 'air', endsOnLanding: true })).toMatch(/a move from a run starts on the ground/);
    expect(moveWith('p-run-hook', { onlyFrom: 'swim' })).toMatch(/onlyFrom/);
    expect(foxWith({})).toMatch(/starts only from a run, but no fighter of the style has a run/);
  });

  it('refuses two moves from a run with the same input', () => {
    expect(moveWith('p-run-hook', { input: { motion: 'none', buttons: ['lk'] } })).toMatch(/have the same input \(run none lk\)/);
  });
});

it('refuses a cancel into a group that has only grabs', () => {
  const bundle = planBundle();
  const moves = bundle.moves.filter((m) => m.group !== 'special' || m.type === 'grab');
  expect(problems({ ...bundle, moves, styles: [{ id: 'brawler', name: 'Brawler', moves: moves.map((m) => m.id) }] })).toMatch(/cancels into "special"/);
});
