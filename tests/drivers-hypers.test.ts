// The drivers and the new rules of the hypers: a series, a hold after a hit, a run that a guard stops, a volley, and three
// hypers in one style. Each test uses test content, because the real content does not use these rules yet.
import { describe, expect, it } from 'vitest';
import type { Box, Button, Move } from '../src/content/schema.ts';
import {
  BUTTON_ORDER, createGame, DUMMY, makeContext, PLAYER, step,
  type Command, type GameEvent, type GameState, type StepContext,
} from '../src/core/index.ts';
import { comboHypers, comboTicks, fullTicks, hypersThatFit, seriesOf, shortForm, withoutParts } from '../src/drivers/combos.ts';
import { checkRange, checkTraining, checkTrainingKeys, findScenario, measureMoves, runScenario, type SimResult } from '../src/drivers/index.ts';
import { STATUS_CAP } from '../src/drivers/keys.ts';
import { loadContext } from '../tools/content.ts';
import { contactBundle, contactMoves, hyperBundle, hyperReach, seriesBundle, seriesMoves, testBundle, testMove, testMoves } from './helpers/bundle.ts';

const START_X = 40000;
const LP_MP: readonly Button[] = ['lp', 'mp'];
const LK_MK: readonly Button[] = ['lk', 'mk'];
const HP_HK: readonly Button[] = ['hp', 'hk'];

const find = (moves: readonly Move[], id: string): Move => {
  const m = moves.find((x) => x.id === id);
  if (!m) throw new Error(`no move ${id}`);
  return m;
};

// --- the time of a move -----------------------------------------------------------------------------------------

/** One play of a move against a dummy `gap` ahead. It gives the ticks of the status `move`, and the events. */
function play(ctx: StepContext, id: string, gap: number, dummyY = 0): { readonly ticks: number; readonly events: readonly GameEvent[] } {
  let state: GameState = createGame({ seed: 1, playerMeter: 3000, dummyControl: 'player' }, ctx);
  const [player, dummy] = [state.fighters[PLAYER]!, state.fighters[DUMMY]!];
  player.pos.x = START_X;
  dummy.pos.x = START_X + gap;
  dummy.pos.z = player.pos.z;
  if (dummyY > 0) {
    dummy.pos.y = dummyY;
    dummy.status = 'air';
  }
  const events: GameEvent[] = [];
  const tick = (commands: Command[] = []): void => {
    const result = step(state, commands, ctx);
    state = result.state;
    events.push(...result.events);
  };
  const { buttons } = find(ctx.content.moves, id).input;
  const mask = buttons.reduce((m, b) => m | (1 << BUTTON_ORDER.indexOf(b)), 0);
  for (const [x, z, pressed] of [[0, 1, 0], [1, 1, 0], [1, 0, 0], [0, 0, mask], [0, 0, 0]] as const) {
    tick([{ kind: 'input', fighter: PLAYER, x, z, buttons: pressed }]);
  }
  for (let i = 0; i < 400; i++) tick();
  const changes = events.filter((e) => e.name === 'status_changed' && e.detail.fighter === PLAYER);
  const from = changes.findIndex((e) => e.detail.to === 'move');
  expect(events.find((e) => e.name === 'move_started')?.detail.moveId).toBe(id);
  return { ticks: changes[from + 1]!.time - changes[from]!.time, events };
}

/** The hits and the grabs of the player. */
const hitsOf = (events: readonly GameEvent[]): number =>
  events.filter((e) => (e.name === 'hit' || e.name === 'grab_connected') && e.detail.attacker === PLAYER).length;

describe('the time of a whole move', () => {
  const series = makeContext(seriesBundle());
  const contact = makeContext(contactBundle());

  it.each([
    ['a series of strikes', series, 's-chop'],
    ['a series with a leap', series, 's-leap'],
    ['a series with a beam', series, 's-ray'],
    ['a beatdown', contact, 'k-beat'],
    ['a grab with a run', contact, 'k-dive'],
  ] as const)('is never less than the real ticks of %s, at each distance', (_, ctx, id) => {
    const { rules, moves } = ctx.content;
    const bound = fullTicks(find(moves, id), rules, moves);
    const plays = [5000, 6000, 8000, 12000, 18000, 24000, 60000].map((gap) => play(ctx, id, gap));
    expect(plays.some((p) => hitsOf(p.events) > 0)).toBe(true);
    for (const { ticks } of plays) expect(ticks).toBeLessThanOrEqual(bound);
    // The number is no guess that is far too high.
    expect(Math.max(...plays.map((p) => p.ticks))).toBeGreaterThanOrEqual(bound - 20);
  });

  it('is never less than the real ticks of a leap that hits a target in the air', () => {
    const { rules, moves } = series.content;
    const bound = fullTicks(find(moves, 's-leap'), rules, moves);
    const plays = [2000, 4000, 6000, 9000].flatMap((y) => [5000, 7000].map((gap) => play(series, 's-leap', gap, y)));
    expect(plays.some((p) => hitsOf(p.events) > 0)).toBe(true);
    for (const { ticks } of plays) expect(ticks).toBeLessThanOrEqual(bound);
  });

  it('counts the freeze, the frames, the hit stop, the hold and each part', () => {
    const { rules } = series.content;
    const all = [...seriesMoves(), ...contactMoves()];
    // The freeze 30, the frames 12 and 20, and two hit stops of 16.
    expect(fullTicks(find(all, 's-chop'), rules, all)).toBe(30 + 12 + 20 + 2 * 16);
    // The freeze 30, the frames 58, one hit stop of 16 and the hold 30.
    expect(fullTicks(find(all, 'k-beat'), rules, all)).toBe(30 + 58 + 16 + 30);
    expect(fullTicks(find(all, 'k-dive'), rules, all)).toBe(48 + 20);
  });
});

// --- the lists --------------------------------------------------------------------------------------------------

describe('the lists of the combos', () => {
  const { rules } = testBundle();

  it('has the parts of a series in their order, and no part without its head', () => {
    const moves = seriesMoves();
    expect(seriesOf(find(moves, 's-chop'), moves).map((m) => m.id)).toEqual(['s-chop', 's-chop-2']);
    expect(withoutParts(moves).map((m) => m.id)).toEqual(['s-chop', 's-leap', 's-ray', 's-volley']);
    expect(() => seriesOf(find(moves, 's-chop'), withoutParts(moves))).toThrow('the series of "s-chop" has no new part "s-chop-2"');
  });

  it('leaves the grabs and the parts out of the hypers of a combo', () => {
    expect(comboHypers([...hyperBundle().moves, ...seriesMoves()]).map((m) => m.id))
      .toEqual(['t-beam', 'h-strike', 'h-strong', 's-chop', 's-leap', 's-ray']);
  });

  it('takes the first hyper that fits under the cap, in the order of the style', () => {
    const [chop, chop2, leap, leap2] = seriesMoves() as [Move, Move, Move, Move];
    const long = { ...chop, recovery: 400 };
    const jab = testMove();
    const ids = (moves: readonly Move[]): string[] => hypersThatFit([jab], moves, rules, STATUS_CAP).map((m) => m.id);
    expect(ids([chop, chop2, leap, leap2])).toEqual(['s-chop']);
    expect(ids([leap, leap2, chop, chop2])).toEqual(['s-leap']);
    expect(ids([long, chop2, leap, leap2])).toEqual(['s-leap']);
    expect(ids([long, chop2])).toEqual([]);
    // A long part makes its head too long.
    expect(ids([chop, { ...chop2, recovery: 400 }, leap, leap2])).toEqual(['s-leap']);
    expect(shortForm([jab, long, chop2, leap, leap2], rules, STATUS_CAP)?.hyper.id).toBe('s-leap');
  });

  it('counts the late button of a pair', () => {
    const [chop, chop2] = seriesMoves() as [Move, Move];
    const single = { ...chop, input: { ...chop.input, buttons: ['lp'] } } satisfies Move;
    const ticks = (m: Move): number => comboTicks([testMove()], m, rules, [m, chop2]);
    expect(ticks(chop) - ticks(single)).toBe(2);
  });
});

// --- three hypers in one style ----------------------------------------------------------------------------------

const real = loadContext();
const hyper = { group: 'hyper', strength: 'hyper', chainStep: null, cancels: [], freezeTicks: 30, meterCost: 1000 } satisfies Partial<Move>;
const reachAll: Box = { x: 0, y: 3000, w: 14000, h: 12000, depth: 4000, reach: 0 };

const pairInput = (buttons: readonly Button[]): Partial<Move> => ({ input: { motion: 'qcf', buttons: [...buttons] } });

/** The moves of a series with a new input for each part. */
const seriesWith = (head: string, buttons: readonly Button[]): Move[] => {
  const all = seriesMoves().map((m) => hyperReach({ ...m, hits: m.hits.map((h) => ({ ...h, box: reachAll })) }));
  return seriesOf(find(all, head), all).map((m) => ({ ...m, ...pairInput(buttons) }));
};
const contactWith = (id: string, buttons: readonly Button[]): Move => hyperReach({ ...find(contactMoves(), id), ...hyper, ...pairInput(buttons) });
const beam = (buttons: readonly Button[]): Move => ({ ...find(testMoves(), 't-beam'), ...pairInput(buttons) });
const volley = (buttons: readonly Button[]): Move => hyperReach({ ...find(seriesMoves(), 's-volley'), ...hyper, ...pairInput(buttons) });

/** The real style of the fox with other hypers. */
function withHypers(hypers: readonly Move[], change: (m: Move) => Move = (m) => m): StepContext {
  const { content } = real;
  const [style] = content.styles;
  if (!style) throw new Error('no style');
  const { easy: _easy, ...rest } = style;
  const own = style.moves.map((id) => find(content.moves, id)).filter((m) => m.group !== 'hyper').map(change);
  const ids = new Set(own.map((m) => m.id));
  return makeContext({
    ...content,
    moves: [...content.moves.filter((m) => !ids.has(m.id)), ...own, ...hypers],
    styles: [{ ...rest, moves: [...own, ...hypers].map((m) => m.id) }, ...content.styles.slice(1)],
  });
}

const SETS: Record<string, readonly Move[]> = {
  'a beam, a series of strikes and a beatdown': [beam(LP_MP), ...seriesWith('s-chop', LK_MK), contactWith('k-beat', HP_HK)],
  'a grab with a run, a volley and a series with a beam': [contactWith('k-dive', LP_MP), volley(LK_MK), ...seriesWith('s-ray', HP_HK)],
  'a series with a leap, a beatdown and a grab with a run': [...seriesWith('s-leap', LP_MP), contactWith('k-beat', LK_MK), contactWith('k-dive', HP_HK)],
};

interface Case {
  readonly ctx: StepContext;
  readonly moves: readonly Move[];
  readonly keys: SimResult;
}
const cases = new Map<string, Case>();

/** One run of the real-input script for each set, and the tests read it. */
function caseOf(name: string): Case {
  const known = cases.get(name);
  if (known) return known;
  const ctx = withHypers(SETS[name] ?? []);
  const scenario = findScenario('training-keys');
  const made = { ctx, moves: ctx.movesByStyle.get(ctx.content.styles[0]!.id)!, keys: runScenario(scenario, 1, { ctx }) };
  cases.set(name, made);
  return made;
}

describe.each(Object.keys(SETS))('a style with %s', (name) => {
  it('passes the script of the real inputs', () => {
    const { keys, moves } = caseOf(name);
    expect(checkTrainingKeys(keys, moves)).toEqual([]);
  });

  it('passes the structural script', () => {
    const { ctx, moves } = caseOf(name);
    expect(checkTraining(runScenario(findScenario('training'), 1, { ctx }), moves)).toEqual([]);
  });

  it('starts no part with an input', () => {
    const { keys, moves } = caseOf(name);
    const parts = new Set(moves.filter((m) => m.onlyFrom === 'link').map((m) => m.id));
    const starts = keys.events.filter((e) => e.name === 'move_started' && parts.has(String(e.detail.moveId)));
    for (const { detail } of starts) expect(detail.linkOf).toBeDefined();
    expect(new Set(starts.map((e) => e.detail.moveId))).toEqual(parts);
  });
});

// --- the checks find the errors ---------------------------------------------------------------------------------

describe('the checks of the new rules', () => {
  const [STRIKES, RUNS] = Object.keys(SETS) as [string, string];
  const of = (e: GameEvent, name: string, moveId: string): boolean => e.name === name && e.detail.moveId === moveId;
  const later = (e: GameEvent): GameEvent => ({ ...e, time: e.time + 1 });
  const without = (e: GameEvent, key: string): GameEvent => ({ ...e, detail: Object.fromEntries(Object.entries(e.detail).filter(([k]) => k !== key)) });

  /** The failures of the check after a change of the events. */
  function failuresOf(name: string, change: (e: GameEvent) => GameEvent | null, by: typeof checkTrainingKeys | typeof checkTraining = checkTrainingKeys): string {
    const { keys, moves } = caseOf(name);
    return by({ ...keys, events: keys.events.map(change).filter((e) => e !== null) }, moves).join('\n');
  }

  it('a series with a part that did not start, or that no link started, fails', () => {
    const missing = 's-chop: no play has all its parts in order: s-chop, s-chop-2';
    expect(failuresOf(STRIKES, (e) => (of(e, 'move_started', 's-chop-2') ? null : e))).toContain(missing);
    expect(failuresOf(STRIKES, (e) => (of(e, 'move_started', 's-chop-2') ? without(e, 'linkOf') : e))).toContain(missing);
    expect(failuresOf(STRIKES, (e) => e)).toBe('');
  });

  it('a volley with a missing or a late object fails', () => {
    const wrong = 's-volley: no play fired its 5 objects, one each 4 ticks';
    let count = 0;
    const third = (e: GameEvent): boolean => of(e, 'projectile_spawned', 's-volley') && count++ % 5 === 2;
    expect(failuresOf(RUNS, (e) => (third(e) ? null : e))).toContain(wrong);
    count = 0;
    expect(failuresOf(RUNS, (e) => (third(e) ? later(e) : e))).toContain(wrong);
  });

  it('the guard proof accepts the short form of a move with `endsOnGuard`, and it finds a late stop and no stop', () => {
    const { keys, moves } = caseOf(STRIKES);
    const plays = measureMoves(keys.events, moves).filter((p) => p.moveId === 'k-beat');
    const guarded = plays.filter((p) => p.recoveryAfterGuard !== null);
    expect(guarded.length).toBeGreaterThan(0);
    for (const p of guarded) expect(p).toMatchObject({ recoveryAfterGuard: true, phases: { startup: 8, recovery: 30 } });
    // The guard cut the active frames.
    for (const p of guarded) expect(p.phases.active).toBeUndefined();

    const starts = new Set(guarded.map((p) => p.start));
    let isGuarded = false;
    const late = (e: GameEvent): GameEvent => {
      if (of(e, 'move_started', 'k-beat')) isGuarded = starts.has(e.time);
      return isGuarded && of(e, 'move_recovery', 'k-beat') ? later(e) : e;
    };
    expect(failuresOf(STRIKES, late)).toMatch(/k-beat at tick \d+: the recovery did not start after the guard/);
    expect(failuresOf(STRIKES, (e) => (of(e, 'guarded', 'k-beat') ? null : e))).toContain('k-beat: nothing measured the stop on a guard');
  });

  it('a wrong startup of a part fails in the two checks', () => {
    const late = (e: GameEvent): GameEvent => (of(e, 'move_active', 's-chop-2') ? later(e) : e);
    expect(failuresOf(STRIKES, late)).toMatch(/s-chop-2 at tick \d+: the measured startup is 3 ticks, the data has 2/);
    expect(failuresOf(STRIKES, late, checkTraining)).toMatch(/s-chop-2 at tick \d+: the startup is 3 ticks, the data has 2/);
  });
});

// --- the pair ---------------------------------------------------------------------------------------------------

describe('the pair of a hyper', () => {
  // No special goes into a hyper here, so the combo is a chain of normals and then the hyper.
  const ctx = withHypers([beam(LP_MP), ...seriesWith('s-chop', LK_MK), contactWith('k-beat', HP_HK)], (m) => (
    m.group === 'special' ? { ...m, cancels: m.cancels.filter((c) => c.into !== 'hyper') } : m));
  const moves = ctx.movesByStyle.get(ctx.content.styles[0]!.id)!;
  const groups = new Map(moves.map((m) => [m.id, m.group]));
  const heads = new Map(withoutParts(moves).filter((m) => m.group === 'hyper').map((m) => [m.id, m.input.buttons]));

  /** For each hyper of a run: the ticks between its two buttons, and true when it comes after a normal. */
  function startsOf({ events, inputs }: SimResult): { gap: number; isAfterNormal: boolean }[] {
    return events.flatMap((e, i) => {
      const buttons = heads.get(String(e.detail.moveId));
      if (e.name !== 'move_started' || e.detail.fighter !== PLAYER || !buttons) return [];
      const presses = buttons.map((button) => {
        const bit = 1 << BUTTON_ORDER.indexOf(button);
        let [before, last] = [0, -1];
        for (const { tick, command } of inputs) {
          if (command.kind !== 'input' || command.fighter !== PLAYER || tick > e.time) continue;
          if ((command.buttons & bit) !== 0 && (before & bit) === 0) last = tick;
          before = command.buttons;
        }
        return last;
      });
      // The move that the hyper cancels, or that the special of the first button cancels.
      const own = events.slice(0, i).findLast((x) => x.name === 'move_ended' && x.detail.fighter === PLAYER);
      const replaced = own?.time === e.time && own.detail.reason === 'replace'
        ? events.slice(0, i).findLast((x) => x.name === 'move_started' && x.detail.fighter === PLAYER) : undefined;
      const from = (replaced ?? e).detail.cancelOf;
      return [{ gap: Math.abs(presses[0]! - presses[1]!), isAfterNormal: groups.get(String(from)) === 'normal' }];
    });
  }

  it('starts each hyper from a free status and after a normal, with the first button 0, 1 and 2 ticks early', () => {
    const starts = [1, 2, 3, 4, 5, 6].flatMap((seed) => {
      const result = runScenario(findScenario('training-keys'), seed, { ctx });
      return startsOf(result);
    });
    const gaps = (isAfterNormal: boolean): number[] => [...new Set(starts.filter((s) => s.isAfterNormal === isAfterNormal).map((s) => s.gap))].sort();
    expect(gaps(false)).toEqual([0, 1, 2]);
    expect(gaps(true)).toEqual([0, 1, 2]);
  });

  it('a grab at range with a pair passes the check of the range, also when the first button started a special', () => {
    const base = contactWith('k-dive', LP_MP);
    const grab: Move = { ...base, id: 'x-reach', selfMotion: [], active: 1, grab: { ...base.grab!, rangeTmm: 24000, pull: { ticks: 6, x: 6000, y: 0 } } };
    const context = withHypers([grab, beam(LK_MK)]);
    const { training, movement } = context.content.rules;
    const own = context.movesByStyle.get(context.content.styles[0]!.id)!;
    let replaced = 0;
    for (const seed of [1, 2, 3]) {
      const result = runScenario(findScenario('training-keys'), seed, { ctx: context });
      expect(checkRange(result, own, { startGapTmm: training.startGapTmm, walkSpeedX: movement.walkSpeedX })).toEqual([]);
      const starts = result.events.filter((e) => e.name === 'move_started' && e.detail.moveId === 'x-reach').map((e) => e.time);
      replaced += result.events.filter((e) => e.name === 'move_ended' && e.detail.reason === 'replace' && starts.includes(e.time)).length;
    }
    expect(replaced).toBeGreaterThan(0);
  });
});
