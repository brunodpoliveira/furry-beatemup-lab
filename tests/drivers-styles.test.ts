// The drivers with each style of the tasks 0413 to 0417: the scenarios, the signatures, the forms of the ground combo and the reach.
import { describe, expect, it } from 'vitest';
import {
  BUTTON_ORDER, createGame, DUMMY, makeContext, PLAYER, type GameEvent,
} from '../src/core/index.ts';
import {
  checkComboParts, checkSignatures, checkTrainingKeys, findScenario, MIN_HOLD_TICKS, runScenario, signatureData, withOpponent, type SimResult,
} from '../src/drivers/index.ts';
import {
  cancelTicks, CHAIN, chainEnds, comboHypers, comboTicks, freeStarts, fullFormFits, fullTicks, isFollow, linkSpecials, shortForm, waysInto,
} from '../src/drivers/combos.ts';
import type { Driver } from '../src/drivers/driver.ts';
import { GROUND_COMBO } from '../src/drivers/holds.ts';
import { checkStuck, checkTurns, measureMoves, STATUS_CAP } from '../src/drivers/keys.ts';
import { hitSpans, isInSpans } from '../src/drivers/reach.ts';
import { withFlightEntries } from '../src/drivers/scenarios.ts';
import { checkForms } from '../src/drivers/signature.ts';
import { flowPlans } from '../src/drivers/training.ts';
import { inputFromKeys, KEYMAP } from '../src/shell/input.ts';
import type { Move } from '../src/content/schema.ts';
import { loadContext } from './helpers/context.ts';
import { besidePage, seedOne, testSeedOne, type PageRun } from './helpers/seed-one.ts';

const ctx = loadContext();
const { rules } = ctx.content;
/** The fighter of each new scenario. */
const FIGHTERS = ['dragon', 'bear', 'sergal', 'protogen', 'wolf'] as const;
/** The fighter of the style with forms. drivers-planes.test.ts has its seed 1 and determinism.test.ts has 2 and 3, so this file plays seed 4. */
const DANCER = 'hare';
const ALL = [...FIGHTERS, DANCER] as const;
type Fighter = (typeof ALL)[number];
const seedOf = (fighter: Fighter): number => (fighter === DANCER ? 4 : 1);

function movesOf(fighter: string): readonly Move[] {
  return ctx.movesByStyle.get(ctx.fighterById.get(fighter)!.styleId)!;
}

interface Played {
  readonly result: SimResult;
  readonly page: PageRun;
}
const memo = new Map<Fighter, Played>();

type Look = ReturnType<typeof besidePage>['look'];

/** One run with another seed than 1. `look` sees the state of each tick before the step and the commands of that tick. */
function otherSeed(name: string, seed: number, look: Look): SimResult {
  const scenario = findScenario(name);
  const makeDriver = (s: number): Driver => {
    const driver = scenario.makeDriver!(s);
    return {
      name: driver.name,
      structural: driver.structural,
      commands(state, context, events) {
        const commands = driver.commands(state, context, events);
        look(state, commands);
        return commands;
      },
    };
  };
  return runScenario({ ...scenario, makeDriver }, seed, { ctx });
}

/** One run of the scenario with the seed of the fighter, and the keys of the page player for the same game. The tests read it. */
function play(fighter: Fighter): Played {
  const known = memo.get(fighter);
  if (known) return known;
  const [seed, name] = [seedOf(fighter), `training-keys-${fighter}`];
  const { look, page } = besidePage({ seed, playerFighter: fighter }, ctx);
  const played = { result: seed === 1 ? seedOne(name, ctx, look).result : otherSeed(name, seed, look), page };
  memo.set(fighter, played);
  return played;
}

/** The check of the signatures of a run with changed events. */
function signatures(fighter: Fighter, change: (e: GameEvent) => GameEvent | null = (e) => e): string[] {
  const { result } = play(fighter);
  return checkSignatures({ ...result, events: result.events.map(change).filter((e) => e !== null) }, signatureData(result, ctx));
}

function changed(e: GameEvent, detail: GameEvent['detail']): GameEvent {
  return { ...e, detail: { ...e.detail, ...detail } };
}

// The keys of the page come from the same runs, so these come before the tests of each run.
ALL.forEach(play);
testSeedOne('drivers-styles.test.ts', ctx);

describe('the key driver with a new style', () => {
  it('pushes Up in a flight with no guard button, so the test of the pushes to Up sees that push', () => {
    const guard = 1 << BUTTON_ORDER.indexOf('guard');
    const ups = play('protogen').result.inputs
      .filter(({ command: c }) => c.kind === 'input' && c.fighter === PLAYER && c.z === -1 && (c.buttons & guard) === 0);
    expect(ups.length).toBeGreaterThan(0);
  });

  it.each(ALL)('gives the page the same game as the scenario of %s, and a replay gives the same hash', (fighter) => {
    const { result, page } = play(fighter);
    const scenario = findScenario(`training-keys-${fighter}`);
    expect(page.frames).toHaveLength(scenario.ticks);
    expect(page.fault).toBe('');
    expect(scenario.fighters).toEqual({ playerFighter: fighter });
    expect(runScenario(scenario, seedOf(fighter), { ctx, replay: result.inputs }).hash).toBe(result.hash);
  });

  it.each(ALL)('has human limits with %s', (fighter) => {
    const { frames } = play(fighter).page;
    const lengths = (values: readonly (string | boolean)[]): { value: string | boolean; ticks: number }[] => {
      const out: { value: string | boolean; ticks: number }[] = [];
      for (const value of values) {
        const last = out.at(-1);
        if (last?.value === value) last.ticks += 1;
        else out.push({ value, ticks: 1 });
      }
      return out.slice(1, -1);
    };
    for (const code of Object.keys(KEYMAP)) {
      expect(lengths(frames.map((f) => f.keys.has(code))).filter((r) => r.ticks < MIN_HOLD_TICKS), code).toEqual([]);
    }
    const sticks = lengths(frames.map((f) => {
      const { x, z } = inputFromKeys(f.keys);
      return `${x},${z}`;
    }));
    expect(sticks.filter((r) => r.value !== '0,0' && r.ticks < MIN_HOLD_TICKS)).toEqual([]);
  });

  it('lets each grab of the grappler connect, on the ground and in the air', () => {
    const { result } = play('bear');
    const grabs = movesOf('bear').filter((m) => m.type === 'grab');
    const came = new Set(result.events.filter((e) => e.name === 'grab_connected' && e.detail.attacker === PLAYER).map((e) => e.detail.moveId));
    expect(grabs.filter((m) => !came.has(m.id)).map((m) => m.id)).toEqual([]);
    expect(grabs.some((m) => m.grab?.targets === 'air')).toBe(true);
    // The check finds one that is missing.
    const lost = grabs.find((m) => m.grab?.targets === 'air')!.id;
    const events = result.events.filter((e) => !(e.name === 'grab_connected' && e.detail.moveId === lost));
    const { cannot = [] } = findScenario('training-keys-bear');
    expect(checkTrainingKeys({ ...result, events }, movesOf('bear'), cannot)).toContain(`${lost}: no hold`);
  });

  it('does the full turn of a grab with the guard button, and with no guard button in the startup of a jump', () => {
    const { result } = play('bear');
    const moves = movesOf('bear');
    expect(checkTurns(result, moves)).toEqual([]);
    const startup = result.events.find((e) => e.name === 'status_changed' && e.detail.fighter === PLAYER && e.detail.from === 'jumpstart' && e.detail.to === 'move')!;
    const start = result.events.find((e) => e.name === 'move_started' && e.time === startup.time)!;
    expect(moves.find((m) => m.id === start.detail.moveId)).toMatchObject({ type: 'grab', input: { motion: 'full' } });
    const noFree = 'no grab came from a full turn with no guard button and the button 3 ticks after Up';
    // A jump after the grab, or another time between Up and the button, is a failure.
    const jumped: GameEvent = { time: start.time, name: 'jumped', detail: { fighter: PLAYER, vx: 0, kind: 'ground' } };
    expect(checkTurns({ ...result, events: result.events.flatMap((e) => (e === start ? [e, jumped] : [e])) }, moves)).toEqual([noFree]);
    const inputs = result.inputs.map((i) => (i.command.kind === 'input' && i.command.z === -1 && i.tick === start.time - 3 ? { ...i, tick: i.tick + 1 } : i));
    expect(checkTurns({ ...result, inputs }, moves)).toEqual([noFree]);
    // With no guard button in the whole run, the first way is missing.
    const free = result.inputs.map((i) => (i.command.kind === 'input' ? { ...i, command: { ...i.command, buttons: 0 } } : i));
    expect(checkTurns({ ...result, inputs: free }, moves)).toEqual(['no grab came from a full turn with the guard button']);
    // A style with no such grab owes nothing.
    expect(checkTurns({ events: [], inputs: [] }, movesOf('fox'))).toEqual([]);
  });
});

describe('the key driver with a style that has forms', () => {
  const moves = movesOf(DANCER);
  const { result } = play(DANCER);
  const follows = moves.filter(isFollow);
  const forms = [...new Set(moves.flatMap((m) => m.form?.gives ?? []))];
  const mine = result.events.filter((e) => e.detail.fighter === PLAYER);
  const ids = (list: readonly Move[]): string[] => list.map((m) => m.id);
  const edited = (change: (e: GameEvent) => GameEvent | null): GameEvent[] => result.events.map(change).filter((e) => e !== null);
  const isEnd = (e: GameEvent, form: string | undefined, reason: string): boolean =>
    e.name === 'form_ended' && e.detail.fighter === PLAYER && e.detail.form === form && e.detail.reason === reason;

  it('passes the check of the scenario, and starts each move', () => {
    const scenario = findScenario(`training-keys-${DANCER}`);
    expect(scenario.check!(result)).toEqual([]);
    expect(scenario.cannot).toEqual([]);
    const started = new Set(mine.filter((e) => e.name === 'move_started').map((e) => e.detail.moveId));
    expect(moves).toHaveLength(34);
    expect(ids(moves).filter((id) => !started.has(id))).toEqual([]);
  });

  it('starts each follow move on the tick that ends its form', () => {
    expect(follows.length).toBeGreaterThan(0);
    for (const m of follows) {
      const starts = mine.filter((e) => e.name === 'move_started' && e.detail.moveId === m.id);
      expect(starts.length, m.id).toBeGreaterThan(0);
      for (const { time } of starts) expect(mine.some((e) => e.time === time && isEnd(e, m.form!.needs, 'move')), `${m.id} at tick ${time}`).toBe(true);
    }
  });

  it('gets into each form, and ends it with a move, with its time and with the guard button', () => {
    expect(forms).toHaveLength(3);
    for (const form of forms) {
      expect(mine.some((e) => e.name === 'form_started' && e.detail.form === form), form).toBe(true);
      for (const reason of ['move', 'time', 'guard']) expect(mine.some((e) => isEnd(e, form, reason)), `${form} ${reason}`).toBe(true);
    }
  });

  it('has a check that finds a form with no start, with no follow move and with an end that is missing', () => {
    const [form] = forms;
    expect(checkForms(result.events, moves)).toEqual([]);
    expect(checkForms(edited((e) => (e.name === 'form_started' && e.detail.form === form ? null : e)), moves)).toEqual([`the form ${form} did not start`]);
    expect(checkForms(edited((e) => (isEnd(e, form, 'move') ? null : e)), moves)).toEqual([`no follow move started in the form ${form}`]);
    for (const reason of ['time', 'guard']) {
      const events = edited((e) => (isEnd(e, form, reason) ? null : e));
      expect(checkForms(events, moves)).toEqual([`the form ${form} did not end with the reason ${reason}`]);
      // The check of the scenario has this check.
      expect(checkTrainingKeys({ ...result, events }, moves, [])).toContain(`the form ${form} did not end with the reason ${reason}`);
    }
    // A style with no forms owes nothing.
    expect(checkForms([], movesOf('fox'))).toEqual([]);
  });

  it('measures the wait in a form, and it measures the recovery of a move only when its form did not end by time', () => {
    const plays = measureMoves(result.events, moves);
    const waited = plays.filter((p) => p.endAfterForm !== null);
    expect(waited.length).toBeGreaterThanOrEqual(forms.length);
    for (const p of waited) {
      expect(p.endAfterForm, p.moveId).toBe(true);
      expect(p.phases.recovery, p.moveId).toBeUndefined();
    }
    // The guard button ends the form at the plain end of the move, so each free giver has a full recovery too.
    for (const m of freeStarts(moves).filter((x) => x.form?.gives !== undefined)) {
      expect(plays.some((p) => p.moveId === m.id && p.phases.recovery === m.recovery), m.id).toBe(true);
    }
    const late = edited((e) => (e.name === 'form_started' ? changed(e, { ticks: Number(e.detail.ticks) + 1 }) : e));
    expect(checkTrainingKeys({ ...result, events: late }, moves, []).join('\n')).toMatch(/ at tick \d+: the move did not end with the time of its form/);
  });

  it('has a short form with all the parts of the full ground combo, and no follow move is in a combo', () => {
    expect(fullFormFits(moves, rules, STATUS_CAP)).toBe(false);
    const form = shortForm(moves, rules, STATUS_CAP)!;
    expect(form.normals).toHaveLength(CHAIN);
    expect(form.special).not.toBeNull();
    const parts = [...form.normals, form.special!, ...form.hypers, ...comboHypers(moves), ...linkSpecials(moves), ...chainEnds(moves).flatMap((e) => [e.normal, e.special])];
    expect(ids(parts.filter(isFollow))).toEqual([]);
  });

  it('knows the moves of a free player and the ways into each form', () => {
    expect(ids(freeStarts(moves).filter(isFollow))).toEqual([]);
    expect(freeStarts(moves).length + follows.length).toBe(moves.length);
    for (const m of follows) {
      const ways = waysInto(m, moves);
      expect(ways.length, m.id).toBeGreaterThan(0);
      for (const way of ways) {
        expect(way, m.id).toHaveLength(1);
        expect(way[0]!.form, m.id).toMatchObject({ gives: m.form!.needs });
      }
    }
  });

  it('finds a longer way when only a follow move gives the form, and none when no move or only a paid move gives it', () => {
    const m = follows[0]!;
    const target = m.form!.needs;
    const isFreeGiver = (x: Move): boolean => !isFollow(x) && x.form?.gives === target;
    const noFree = moves.filter((x) => !isFreeGiver(x));
    const ways = waysInto(m, noFree);
    expect(ways.length).toBeGreaterThan(0);
    for (const way of ways) {
      expect(way).toHaveLength(2);
      expect(isFollow(way[0]!)).toBe(false);
      expect(way[1]!.form).toMatchObject({ needs: way[0]!.form!.gives, gives: target });
    }
    expect(waysInto(m, moves.filter((x) => x.form?.gives !== target))).toEqual([]);
    expect(waysInto(m, moves.map((x) => (x.form?.gives === target ? { ...x, meterCost: 1000 } : x)))).toEqual([]);
  });

  it('plans a flow only from the distances where each of its moves reaches the dummy', () => {
    const state = createGame({ seed: 1, playerFighter: DANCER }, ctx);
    const noWalk = (): number[] => [0];
    for (const m of follows) {
      const plans = flowPlans(m, moves, state, ctx, noWalk);
      expect(plans.length, m.id).toBeGreaterThan(0);
      for (const { distances } of plans) expect(distances.length, m.id).toBeGreaterThan(0);
    }
    // A follow move with a box that no body touches has no plan.
    const strike = follows.find((m) => m.hits.length > 0)!;
    const high = { ...strike, hits: strike.hits.map((h) => ({ ...h, box: { ...h.box, y: 90000 }, reachDown: undefined })) };
    expect(flowPlans(high, moves, state, ctx, noWalk)).toEqual([]);
  });
});

describe('the opponent of the key driver', () => {
  const dummyControl = (fighter: string): string =>
    createGame(withOpponent({ seed: 1, playerFighter: fighter }, ctx), ctx).fighters[DUMMY]!.control;

  it('is there only for a style that needs one', () => {
    expect(['fox', 'quad', 'tentacle', 'protogen'].map(dummyControl)).toEqual(Array(4).fill('dummy'));
    // The rolling boil has armor.
    expect(dummyControl('slime')).toBe('player');
    expect(['dragon', 'bear', 'sergal', 'wolf'].map(dummyControl)).toContain('player');
    expect(['dragon', 'sergal', 'wolf'].map(dummyControl)).toEqual(['player', 'player', 'player']);
  });

  it('reads the style of the default player when the config names no fighter', () => {
    const { styleId } = ctx.fighterById.get('dragon')!;
    // Only the default player of `createGame` gets the style of the dragon.
    const { fighterId } = createGame({ seed: 1 }, ctx).fighters[PLAYER]!;
    const fighters = ctx.content.fighters.map((f) => (f.id === fighterId ? { ...f, styleId } : f));
    expect(withOpponent({ seed: 1 }, makeContext({ ...ctx.content, fighters }))).toEqual({ seed: 1, dummyControl: 'player' });
    expect(withOpponent({ seed: 1 }, ctx)).toEqual({ seed: 1 });
  });
});

describe('the check of the signatures', () => {
  it.each(FIGHTERS)('passes the real run of %s', (fighter) => {
    expect(signatures(fighter)).toEqual([]);
  });

  it('finds an armor that took no hit, and one with no hit after it', () => {
    const failure = 'no move with armor took a hit and then hit';
    expect(signatures('dragon', (e) => (e.name === 'hit' && e.detail.armor === 'move' ? null : e))).toEqual([failure]);
    expect(signatures('dragon', (e) => (e.name === 'hit' && e.detail.attacker === PLAYER ? null : e))).toContain(failure);
  });

  it('finds a warp with no shot, and a shot that hit', () => {
    const failure = 'no warp went through a shot';
    expect(signatures('sergal', (e) => (e.name === 'projectile_spawned' && e.detail.owner === DUMMY ? null : e))).toContain(failure);
    expect(signatures('sergal', (e) => (e.name === 'projectile_ended' ? changed(e, { reason: 'hit' }) : e))).toContain(failure);
  });

  it('finds a dash in the air with no normal after it', () => {
    expect(signatures('sergal', (e) => (e.name === 'air_dash_ended' ? changed(e, { reason: 'done' }) : e)))
      .toEqual(['no dash in the air went into an air normal that hit']);
  });

  it('finds a flight with no shot that hit', () => {
    expect(signatures('protogen', (e) => (e.name === 'buff_started' ? null : e))).toEqual(['no shot from a flight hit']);
  });

  it('excuses a flight with no hit only for the light drop that leaves after the time of the flight and ends on the floor', () => {
    const { cannot = [] } = findScenario('training-keys-protogen');
    expect(cannot.map((c) => c.what)).toEqual(['flight-shot:volt-drop-l']);
    const none = 'no shot from a flight hit';
    const e = (name: GameEvent['name'], detail: GameEvent['detail']): GameEvent => ({ time: 0, name, detail });
    const shot = (moveId: string, reason: string): GameEvent[] =>
      [e('projectile_spawned', { id: 7, owner: PLAYER, moveId }), e('projectile_ended', { id: 7, reason })];
    const start = e('buff_started', { fighter: PLAYER });
    const end = (reason: string): GameEvent => e('buff_ended', { fighter: PLAYER, reason });
    const landed = e('landed', { fighter: PLAYER });
    const left = (events: readonly GameEvent[]): string[] => withFlightEntries([none, 'other'], events, cannot);
    expect(left([start, end('time'), ...shot('volt-drop-l', 'floor'), landed])).toEqual(['other']);
    // Another shot, another end of the flight, another end of the shot, or a shot after the landing gives no excuse.
    expect(left([start, end('time'), ...shot('volt-drop-m', 'floor'), landed])).toEqual([none, 'other']);
    expect(left([start, end('hit'), ...shot('volt-drop-l', 'floor'), landed])).toEqual([none, 'other']);
    expect(left([start, end('time'), ...shot('volt-drop-l', 'time'), landed])).toEqual([none, 'other']);
    expect(left([start, end('time'), landed, ...shot('volt-drop-l', 'floor')])).toEqual([none, 'other']);
    expect(withFlightEntries([none], [start, end('time'), ...shot('volt-drop-l', 'floor')], [])).toEqual([none]);
    // The entry is wrong when the drop hits from a flight.
    const wrong = withFlightEntries([], [start, ...shot('volt-drop-l', 'hit'), end('time'), landed], cannot);
    expect(wrong).toHaveLength(1);
    expect(wrong[0]).toContain('flight-shot:volt-drop-l came');
  });

  it('finds a drain that gives no health, and a borrow that does not hit', () => {
    expect(signatures('wolf', (e) => (e.name === 'drained' ? changed(e, { health: 0 }) : e))).toEqual(['no drain gave health']);
    const own = new Set(movesOf('wolf').map((m) => m.id));
    expect(signatures('wolf', (e) => (e.name === 'hit' && !own.has(String(e.detail.moveId)) ? null : e))).toContain('no borrowed move hit');
  });
});

describe('the forms of the ground combo', () => {
  const fits = (fighter: string): boolean => fullFormFits(movesOf(fighter), rules, STATUS_CAP);

  /** The short form has the chain of 3 normals and a special, so it is a full ground combo too. */
  const shortIsFull = (fighter: string): boolean => {
    const form = shortForm(movesOf(fighter), rules, STATUS_CAP);
    return form !== null && form.normals.length >= CHAIN && form.special !== null;
  };

  it('are one full form for a style that has the time for it, and two parts for the others', () => {
    expect(['fox', ...FIGHTERS].filter(fits)).toEqual(['fox', 'sergal', 'protogen']);
    // No special of these two styles is a link of the full form, but their short form has all the parts.
    expect(FIGHTERS.filter((f) => !fits(f) && shortIsFull(f))).toEqual(['dragon', 'wolf']);
    for (const fighter of ['dragon', 'wolf']) expect(linkSpecials(movesOf(fighter)), fighter).toEqual([]);
    for (const fighter of FIGHTERS) {
      const listed = findScenario(`training-keys-${fighter}`).cannot?.some((c) => c.what === GROUND_COMBO) ?? false;
      expect(listed, fighter).toBe(!fits(fighter) && !shortIsFull(fighter));
      if (!fits(fighter)) expect(chainEnds(movesOf(fighter)).length, fighter).toBeGreaterThan(0);
    }
  });

  it('have the ticks that the causes of the scenarios name', () => {
    // The three quickest normals, the quickest special that goes into the hyper, and the hyper. No press is late.
    const least = (fighter: string, into: (moves: readonly Move[]) => readonly Move[]): number[] => {
      const moves = movesOf(fighter);
      const ticks = (list: readonly Move[]): number[] => list.map((m) => cancelTicks(m, rules)).sort((a, b) => a - b);
      const normals = moves.filter((m) => m.group === 'normal' && m.stance === 'ground' && m.onlyFrom === undefined);
      const chain = ticks(normals).slice(0, 3).reduce((a, b) => a + b, 0);
      return [chain, ...ticks(into(moves)).slice(0, 1), fullTicks(comboHypers(moves)[0]!, rules)];
    };
    // The bear waits for the hold of its only special that a chain can start. No cancel comes before the end of the hold.
    const haul = least('bear', (moves) => moves.filter((m) => m.group === 'special' && m.stance === 'ground' && m.type !== 'grab'));
    const { holdTicks } = ctx.moveById.get('long-haul-l')!.grab!;
    expect([...haul, holdTicks]).toEqual([43, 22, 146, 34]);
    expect([...haul, holdTicks].reduce((a, b) => a + b, 0)).toBeGreaterThan(STATUS_CAP);
    // These three have no cause now: their hypers are short enough.
    expect(least('dragon', (moves) => moves.filter((m) => m.input.motion === 'charge'))).toEqual([45, 22, 124]);
    expect(least('sergal', linkSpecials)).toEqual([37, 10, 146]);
    expect(least('wolf', () => [])).toEqual([39, 154]);
  });

  /** The moves of the bear with no hyper but its grabs. No cancel goes into a grab. */
  const noHyperCancel = movesOf('bear').filter((m) => m.group !== 'hyper' || m.type === 'grab');

  it('must come in the run when the full form cannot', () => {
    const { result } = play('bear');
    const { cannot = [] } = findScenario('training-keys-bear');
    const none = { ...result, events: result.events.filter((e) => e.name !== 'combo_ended') };
    expect(checkComboParts(result, movesOf('bear'), cannot)).toEqual([]);
    expect(checkComboParts(none, movesOf('bear'), cannot))
      .toEqual(['no combo with a chain of 3 normals and a special', 'no combo with a ground normal and the hyper']);
    // The scenario asks for them, and a style with no entry does not need them.
    expect(findScenario('training-keys-bear').check!(none)).toContain('no combo with a ground normal and the hyper');
    expect(checkComboParts(none, movesOf('bear'), [])).toEqual([]);
    // A style with no hyper that a cancel can start owes the chain only.
    expect(checkComboParts(none, noHyperCancel, cannot)).toEqual(['no combo with a chain of 3 normals and a special']);
  });

  it('keep the short form under the cap, and it is null with no hyper that a cancel can start or that fits after one normal', () => {
    expect(comboHypers(noHyperCancel)).toEqual([]);
    expect(shortForm(noHyperCancel, rules, STATUS_CAP)).toBeNull();
    // The quickest normal, the quickest hyper that a cancel can start, and its two buttons as late as they can come. The short form keeps one tick free under the cap.
    const wolf = movesOf('wolf');
    const least = Math.min(...wolf.filter((m) => m.group === 'normal' && m.stance === 'ground').flatMap((m) => comboHypers(wolf).map((hyper) => comboTicks([m], hyper, rules))));
    expect(least).toBeLessThan(STATUS_CAP);
    expect(shortForm(wolf, rules, least)).toBeNull();
    expect(shortForm(wolf, rules, least + 1)?.normals).toHaveLength(1);
    for (const fighter of ['dragon', 'sergal', 'wolf']) expect(findScenario(`training-keys-${fighter}`).cannot, fighter).toEqual([]);
    for (const fighter of ['dragon', 'bear', 'sergal', 'wolf']) {
      const form = shortForm(movesOf(fighter), rules, STATUS_CAP)!;
      const links = [...form.normals, ...(form.special ? [form.special] : [])];
      expect(form.normals.length, fighter).toBeGreaterThan(0);
      expect(comboTicks(links, form.hyper, rules), fighter).toBeLessThan(STATUS_CAP);
    }
  });
});

describe('the reach of a move', () => {
  const start = { scalePermille: 1000, gravity: 50, y: 0, speedY: 0 };
  const body = { halfW: 2000, h: 17000 };
  const jab = movesOf('fox').find((m) => m.group === 'normal' && m.stance === 'ground')!;

  it('is the box of the first hit and the half body of the target', () => {
    const { box } = jab.hits[0]!;
    expect(hitSpans(jab, start, body)).toEqual([{ near: box.x - 2000, far: box.x + box.w + 2000 }]);
    const [span] = hitSpans(jab, start, body);
    expect([span!.near, span!.near + 1, span!.far - 1, span!.far].map((d) => isInSpans([span!], d))).toEqual([false, true, true, false]);
  });

  it('is empty for a box over the head of the target, and larger for a large fighter', () => {
    expect(hitSpans(jab, start, { halfW: 2000, h: 1 })).toEqual([]);
    expect(hitSpans(jab, { ...start, scalePermille: 1250 }, body)[0]!.far).toBeGreaterThan(hitSpans(jab, start, body)[0]!.far);
  });

  it('of a grab is its own range', () => {
    const grab = movesOf('bear').find((m) => m.grab?.nearTmm)!;
    expect(hitSpans(grab, start, body)).toEqual([{ near: grab.grab!.nearTmm, far: grab.grab!.rangeTmm }]);
  });
});

// The structural driver waited about 400 ticks for the hit of an air shot that its input cannot start on the ground,
// and it played a combo that is longer than the cap of a status.
describe('the structural driver with a new style', () => {
  it.each(ALL.flatMap((fighter) => [1, 3, 4].map((seed) => [fighter, seed] as const)))(
    'plays the whole script of %s with no stuck state, seed %i', (fighter, seed) => {
      const result = runScenario({ ...findScenario('training'), ticks: 7000 }, seed, { ctx, playerFighter: fighter });
      expect(checkStuck(result)).toEqual([]);
      expect(result.events.filter((e) => e.name === 'command_rejected')).toEqual([]);
      const started = new Set(result.events.filter((e) => e.name === 'move_started' && e.detail.fighter === PLAYER).map((e) => e.detail.moveId));
      expect(movesOf(fighter).filter((m) => !started.has(m.id)).map((m) => m.id)).toEqual([]);
    });
});
