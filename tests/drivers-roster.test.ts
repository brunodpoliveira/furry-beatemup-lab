// The structural driver of the roster, the check of its scenario, and the fighter ids of a run (task 0401).
import { describe, expect, it } from 'vitest';
import { createGame, makeContext, step, type GameEvent } from '../src/core/index.ts';
import type { FighterDef } from '../src/content/schema.ts';
import { checkRoster, checkSpecies, fighterKeyCommand, findScenario, kindsOf, runScenario, speciesPairs, type SimResult } from '../src/drivers/index.ts';
import { checkGrowth, checkStuck } from '../src/drivers/keys.ts';
import { loadContext } from './helpers/context.ts';
import { storedHashes } from './helpers/golden.ts';
import { seedOne, testSeedOne } from './helpers/seed-one.ts';
import { testFighter } from './helpers/bundle.ts';

const stored = storedHashes();
const ctx = loadContext();
const scenario = findScenario('roster');
const first = seedOne('roster', ctx).result;
const check = (result: SimResult): string[] => checkRoster(result, ctx.content);
const NEW_IDS = ['quad', 'slime', 'tentacle'];
/** The first large fighter of the content. */
const LARGE = ctx.content.fighters.find((f) => f.bodyType === 'large')!.id;
/** The large fighter with the style `grappler`. */
const LARGE_GRAPPLER = ctx.content.fighters.find((f) => f.bodyType === 'large' && f.styleId === 'grappler')!.id;
/** The fighter with an air dash and the style `shadow`. Its style has moves of the type `self` and shots from the air. */
const AIR_DASHER = ctx.content.fighters.find((f) => f.movement?.airDash && f.styleId === 'shadow')!.id;
/** The fighter with a flight. Its style has beams, shots from the air and moves of the type `self`. */
const FLYER = ctx.content.fighters.find((f) => ctx.movesByStyle.get(f.styleId)!.some((m) => m.buff?.flight))!.id;
/** The fighter with a borrow. Its style has drains, a damage buff and a rush that grabs on hit. */
const BORROWER = ctx.content.fighters.find((f) => ctx.movesByStyle.get(f.styleId)!.some((m) => m.buff?.borrow))!.id;
/** A large fighter with the style of the fox. The content has none, so it is in this context only. */
const LARGE_BRAWLER = 'large-fox';
const brawlerCtx = makeContext({
  ...ctx.content, fighters: [...ctx.content.fighters, { ...ctx.fighterById.get('fox')!, id: LARGE_BRAWLER, bodyType: 'large' }],
});

/** The same run with changed events. */
function edited(change: (e: GameEvent) => GameEvent | null): SimResult {
  return { ...first, events: first.events.map(change).filter((e) => e !== null) };
}

testSeedOne('drivers-roster.test.ts', ctx);

describe('the roster driver', () => {
  it('plays each pair of kinds, with time left at the end', () => {
    expect(check(first)).toEqual([]);
    const { players, dummies } = kindsOf(ctx.content.fighters);
    expect(first.events.filter((e) => e.name === 'fighter_changed')).toHaveLength(2 * players.length * dummies.length);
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

  it.each([['1 to 0', 1, 0], ['0 to 1', 0, 1], ['1 to 2', 1, 2], ['2 to 1', 2, 1]] as const)('finds a plane change from %s that did not come', (way, from, to) => {
    const without = edited((e) => (e.name === 'plane_change_started' && e.detail.from === from && e.detail.to === to ? null : e));
    const { players, dummies } = kindsOf(ctx.content.fighters);
    expect(check(without).sort()).toEqual(players.flatMap((p) => dummies.map((d) => `${p.id} against ${d.id}: no plane change from ${way}`)).sort());
  });

  it('finds a plane change that did not reach its end', () => {
    expect(check(edited((e) => (e.name === 'plane_change_ended' ? { ...e, detail: { ...e.detail, reason: 'guard' } } : e))))
      .toContain('fox against quad: no plane change from 1 to 0');
  });

  it('finds an armor that did not work, and one that nobody has', () => {
    const none = check(edited((e) => (e.name === 'hit' ? { ...e, detail: { ...e.detail, armor: undefined } } : e)));
    expect(none).toContain(`fox against ${LARGE}: the armor did not take jab`);
    expect(none.filter((f) => !f.includes(`against ${LARGE}`))).toEqual([]);
    const all = check(edited((e) => (e.name === 'hit' ? { ...e, detail: { ...e.detail, armor: true } } : e)));
    expect(all).toContain(`fox against ${LARGE}: the armor took hook`);
    expect(all).toContain('fox against quad: the armor took jab');
    expect(all).toContain(`${LARGE_GRAPPLER} against fox: the armor took cuff`);
    expect(all).toContain(`${LARGE} against fox: the armor took stone-knuckle`);
  });

  it('asks for the combo of the heavy normals after the armor', () => {
    expect(check(edited((e) => (e.name === 'combo_ended' && e.detail.hits === 2 ? null : e)))).toContain(`fox against ${LARGE}: no combo of the chain after the armor, 2 hits`);
    expect(check(edited((e) => (e.name === 'combo_ended' && e.detail.hits === 6 ? null : e)))).toContain(`${LARGE} against quad: no combo of the full chain, 6 hits`);
  });
});

describe('the species scenario', () => {
  const species = findScenario('species');
  const partners = { player: 'fox', dummy: 'dummy' };
  const run = seedOne('species', ctx).result;
  const checkRun = (events: SimResult['events']): string[] => checkSpecies({ ...run, events }, ctx.content, partners);
  const ids = ctx.content.fighters.map((f) => f.id);

  // determinism.test.ts runs the golden seeds of this scenario, and it checks each one.
  it('plays each fighter one time as the player and one time as the dummy', () => {
    expect(checkRun(run.events)).toEqual([]);
    const pairs = speciesPairs(ctx.content.fighters, partners).map((p) => `${p.player} ${p.dummy}`);
    expect(pairs).toEqual([...ids.map((id) => `${id} dummy`), ...ids.map((id) => `fox ${id}`)]);
    const selected = (place: number): unknown[] => run.events
      .filter((e) => e.name === 'fighter_changed' && e.detail.fighter === place).map((e) => e.detail.to);
    const dummies = selected(1);
    expect(selected(0).map((player, i) => `${player} ${dummies[i]}`).sort()).toEqual(pairs.sort());
  });

  it('is structural, and it replays to the same hash', () => {
    expect(species.makeDriver?.(1).structural).toBe(true);
    expect(runScenario(species, 1, { ctx, replay: run.inputs }).hash).toBe(run.hash);
  });

  it('finds each hit that did not come', () => {
    const failures = checkRun(run.events.filter((e) => e.name !== 'hit'));
    for (const id of ids) {
      expect(failures.some((f) => f.startsWith(`${id} against dummy: the hits are []`)), id).toBe(true);
      expect(failures.some((f) => f.startsWith(`fox against ${id}: the hits are []`)), id).toBe(true);
    }
  });

  it('finds a hit of another move, a play that is missing and a stuck state', () => {
    expect(checkRun(run.events.map((e) => (e.name === 'hit' ? { ...e, detail: { ...e.detail, moveId: 'cross' } } : e))))
      .toContain('wolf against dummy: the hits are [cross], and not one lean-jab');
    expect(checkRun(run.events.filter((e) => !(e.name === 'fighter_changed' && e.detail.to === 'tent-kraken'))))
      .toContain('fox against tent-kraken: 0 plays, and not 1');
    // The dummy goes into hit stun and never comes out.
    const hit = run.events.findIndex((e) => e.name === 'status_changed' && e.detail.fighter === 1 && e.detail.to === 'hitstun');
    const stuck = run.events.filter((e, i) => i <= hit || e.name !== 'status_changed' || e.detail.fighter !== 1);
    expect(checkRun(stuck).join()).toContain('stuck: fighter 1 is in hitstun');
  });
});

describe('the kinds of a content', () => {
  const fox = testFighter('fox');
  const ids = (...others: FighterDef[]): { players: string[]; dummies: string[] } => {
    const { players, dummies } = kindsOf([fox, ...others]);
    return { players: players.map((f) => f.id), dummies: dummies.map((f) => f.id) };
  };
  const box = fox.boxes;

  it('are ten players and five dummies in the roster, and the fox stands for the training dummy', () => {
    const { players, dummies } = kindsOf(ctx.content.fighters);
    expect(players.map((f) => f.id)).toEqual(['fox', 'quad', 'slime', 'tentacle', FLYER, BORROWER, LARGE, AIR_DASHER, LARGE_GRAPPLER, 'hare']);
    expect(dummies.map((f) => f.id)).toEqual(['fox', 'quad', 'slime', 'tentacle', LARGE]);
  });

  it('are one kind for two fighters with the same data, with any id, name, species, health and order of the keys', () => {
    const twin = testFighter('twin', {
      name: 'Twin', species: 'slime', health: 5, movement: {},
      boxes: { push: { w: 4500 }, air: { ...box.air }, crouch: { h: 10500, w: 5000 }, stand: { ...box.stand } },
    });
    expect(ids(twin)).toEqual({ players: ['fox'], dummies: ['fox'] });
  });

  it.each([
    ['style', { styleId: 'other' }, false],
    ['movement', { movement: { walkSpeedX: 401 } }, false],
    ['body plan', { bodyPlan: 'quad' }, true],
    ['body type', { bodyType: 'large' }, true],
    ['standing box', { boxes: { ...box, stand: { ...box.stand, h: 17001 } } }, true],
    ['crouch box', { boxes: { ...box, crouch: { ...box.crouch, h: 10501 } } }, true],
    ['box in the air',{ boxes: { ...box, air: { ...box.air, w: 5001 } } }, true],
    ['push box', { boxes: { ...box, push: { ...box.push, w: 4501 } } }, true],
  ] as const)('are two player kinds after a change of the %s', (_, change, isDummyKind) => {
    expect(ids(testFighter('other', change))).toEqual({ players: ['fox', 'other'], dummies: isDummyKind ? ['fox', 'other'] : ['fox'] });
  });
});

describe('the keys 5 and 6', () => {
  it.each([['Digit5', 0], ['Digit6', 1]] as const)('%s goes through each fighter of the content and back to the first one', (code, place) => {
    let state = createGame({ seed: 1 }, ctx);
    const start = state.fighters[place]!.fighterId;
    const seen: string[] = [];
    do {
      const command = fighterKeyCommand(code, state, ctx);
      state = step(state, command ? [command] : [], ctx).state;
      seen.push(state.fighters[place]!.fighterId);
    } while (seen.at(-1) !== start && seen.length < 100);
    expect([...seen].sort()).toEqual(ctx.content.fighters.map((f) => f.id).sort());
    expect(seen).toHaveLength(18);
  });
});

describe('a run with other fighters', () => {
  it('starts with the ids of the scenario, and the options win over them', () => {
    const idle = { ...findScenario('idle'), ticks: 1, fighters: { playerFighter: 'quad', dummyFighter: 'slime' } };
    const ids = (r: SimResult): string[] => r.finalState.fighters.map((f) => f.fighterId);
    expect(ids(runScenario(idle, 1, { ctx }))).toEqual(['quad', 'slime']);
    expect(ids(runScenario(idle, 1, { ctx, dummyFighter: 'tentacle' }))).toEqual(['quad', 'tentacle']);
  });

  /** The ticks of the script of `training-keys` for the fighters whose runs two tests read. The large one has the longest range of the two. */
  const LONG_TICKS: Readonly<Record<string, number>> = { [AIR_DASHER]: 9000, [LARGE]: 8500 };
  const longRuns = new Map<string, SimResult>();
  /** The script of `training-keys` with this fighter as the player. Each pair of a fighter and a seed runs one time. */
  function longRun(playerFighter: string, seed: number): SimResult {
    const key = `${playerFighter}@${seed}`;
    const result = longRuns.get(key) ?? runScenario({ ...findScenario('training-keys'), ticks: LONG_TICKS[playerFighter]! }, seed, { ctx, playerFighter });
    longRuns.set(key, result);
    return result;
  }

  // `training-keys` with a new fighter as the player is the scenario of that fighter. determinism.test.ts runs it with the
  // same seeds, and its check asks for no stuck state and no rejected command too.
  // The large fighters have no scenario of their own, so they play the script here. One has the style of the fox.
  it.each([
    ...[...NEW_IDS, LARGE].flatMap((id) => [
      { name: 'training', choice: { dummyFighter: id } },
      { name: 'training', choice: { playerFighter: id } },
      { name: 'training-keys', choice: { dummyFighter: id } },
    ]),
    { name: 'training-keys', choice: { playerFighter: LARGE } },
    { name: 'training-keys', choice: { playerFighter: LARGE_BRAWLER } },
    { name: 'training', choice: { playerFighter: AIR_DASHER } },
    { name: 'training-keys', choice: { playerFighter: AIR_DASHER } },
  ])('has no stuck state in $name with $choice', ({ name, choice }) => {
    const script = findScenario(name);
    // A slow fighter needs more time for the script of `training-keys`. The scenario keeps its own ticks and hashes.
    const player = name === 'training-keys' && 'playerFighter' in choice ? choice.playerFighter : undefined;
    const result = player !== undefined && player in LONG_TICKS ? longRun(player, 1) : runScenario({ ...script, ticks: Math.max(script.ticks, 8500) }, 1, { ctx: brawlerCtx, ...choice });
    expect(result.ticks).toBeGreaterThanOrEqual(8500);
    expect(checkStuck(result)).toEqual([]);
    expect(result.events.filter((e) => e.name === 'command_rejected')).toEqual([]);
  });

  // The cabinet can pick this fighter, and its demo plays with the key driver. Its longest move is its hyper: 66 frames, a
  // freeze of 30 ticks and 7 hit stops of 16. That is 208 ticks, and the cap of a status is 240. A chain of three, a
  // special and the hyper take 255 ticks or more in one status `move`, so the driver plays that combo in two parts (`combos.ts`).
  it.each([1, 2, 3])('the key driver plays the whole script of the fighter with the air dash, and no move is longer than 240 ticks, seed %i', (seed) => {
    const moves = ctx.movesByStyle.get(ctx.fighterById.get(AIR_DASHER)!.styleId)!;
    const result = longRun(AIR_DASHER, seed);
    expect(result.inputs.at(-1)?.tick ?? 0).toBeLessThan(9000 - 300);
    expect(result.finalState.fighters.map((f) => f.status)).toEqual(['neutral', 'neutral']);
    expect(result.events.filter((e) => e.name === 'command_rejected')).toEqual([]);
    const plays = result.events.filter((e) => e.detail.fighter === 0 && (e.name === 'move_started' || e.name === 'move_ended'));
    expect(moves.filter((m) => !plays.some((e) => e.detail.moveId === m.id)).map((m) => m.id)).toEqual([]);
    const tooLong = plays.filter((e, i) => e.name === 'move_ended' && e.time - plays[i - 1]!.time > 240).map((e) => e.detail.moveId);
    expect(tooLong).toEqual([]);
  });

  it.each([1, 2, 3])('the key driver plays the whole script of the fighter with the flight, with no stuck state, seed %i', (seed) => {
    const moves = ctx.movesByStyle.get(ctx.fighterById.get(FLYER)!.styleId)!;
    // The script of this fighter takes about 8300 ticks, and a run needs 300 quiet ticks after it.
    const result = runScenario({ ...findScenario('training-keys'), ticks: 9000 }, seed, { ctx, playerFighter: FLYER });
    expect(checkStuck(result)).toEqual([]);
    expect(result.finalState.fighters.map((f) => f.status)).toEqual(['neutral', 'neutral']);
    expect(result.events.filter((e) => e.name === 'command_rejected')).toEqual([]);
    const started = new Set(result.events.filter((e) => e.name === 'move_started' && e.detail.fighter === 0).map((e) => e.detail.moveId));
    expect(moves.filter((m) => !started.has(m.id)).map((m) => m.id)).toEqual([]);
    // One start of each lift from the start points, or more. Each flight ends before the script goes on.
    const count = (name: GameEvent['name']): number => result.events.filter((e) => e.name === name).length;
    expect(count('buff_started')).toBeGreaterThanOrEqual(3);
    expect(count('buff_ended')).toBe(count('buff_started'));
  });

  it.each([1, 2, 3])('the key driver plays the whole script of the fighter with the borrow, with no stuck state, seed %i', (seed) => {
    const moves = ctx.movesByStyle.get(ctx.fighterById.get(BORROWER)!.styleId)!;
    const result = runScenario({ ...findScenario('training-keys'), ticks: 9000 }, seed, { ctx, playerFighter: BORROWER });
    expect(checkStuck(result)).toEqual([]);
    expect(result.finalState.fighters.map((f) => f.status)).toEqual(['neutral', 'neutral']);
    expect(result.events.filter((e) => e.name === 'command_rejected')).toEqual([]);
    const started = new Set(result.events.filter((e) => e.name === 'move_started' && e.detail.fighter === 0).map((e) => e.detail.moveId));
    expect(moves.filter((m) => !started.has(m.id)).map((m) => m.id)).toEqual([]);
  });

  it('the key driver does each move with the charge motion, to the right and to the left, and it hits', () => {
    const charged = (ctx.movesByStyle.get(ctx.fighterById.get(LARGE)!.styleId) ?? []).filter((m) => m.input.motion === 'charge').map((m) => m.id);
    expect(charged).toHaveLength(3);
    for (const seed of [1, 2, 3]) {
      const { events } = longRun(LARGE, seed);
      const hits = new Set(events.filter((e) => e.name === 'hit').map((e) => e.detail.moveId));
      expect(charged.filter((id) => !hits.has(id)), `seed ${seed}`).toEqual([]);
      // Each one from the start points, one of them from the other side, and one more in the combo with the hyper.
      const read = events.filter((e) => e.name === 'motion_read' && e.detail.motion === 'charge');
      const inCombo = read.filter((r) => events.some((e) => e.name === 'move_started' && e.time === r.time && e.detail.cancelOf !== null));
      expect(inCombo, `seed ${seed}`).toHaveLength(1);
      expect(read.length - inCombo.length, `seed ${seed}`).toBe(charged.length + 1);
    }
  });

  // The key driver turns through the diagonals and does one more from the other side, and one more with no guard button.
  // The structural driver uses the four main directions.
  it.each([1, 2, 3].flatMap((seed) => [['training-keys', 1, 1, seed], ['training', 0, 0, seed]] as const))(
    '%s does each move with the circle motion, and it grabs, with %i more to the left and %i more with no guard button, seed %i', (name, left, free, seed) => {
      const circles = ctx.movesByStyle.get(ctx.fighterById.get(LARGE_GRAPPLER)!.styleId)!.filter((m) => m.input.motion === 'full').map((m) => m.id);
      expect(circles).toHaveLength(3);
      const result = runScenario({ ...findScenario(name), ticks: 10_500 }, seed, { ctx, playerFighter: LARGE_GRAPPLER });
      const of = (event: GameEvent['name']): GameEvent[] => result.events.filter((e) => e.name === event && circles.includes(String(e.detail.moveId)));
      expect(circles.filter((id) => !of('grab_connected').some((e) => e.detail.moveId === id))).toEqual([]);
      expect(of('grab_missed')).toEqual([]);
      const read = of('motion_read');
      expect(new Set(read.map((e) => e.detail.motion))).toEqual(new Set(['full']));
      // Each one from the start points, `left` from the other side, and `free` in the startup of a jump, where the turn with no guard ends.
      expect(read).toHaveLength(circles.length + left + free);
      const inStartup = result.events.filter((e) => e.name === 'status_changed' && e.detail.fighter === 0 && e.detail.from === 'jumpstart' && e.detail.to === 'move');
      expect(inStartup.map((e) => read.some((r) => r.time === e.time))).toEqual(Array(free).fill(true));
      const facingAt = (tick: number): unknown => result.events.findLast((e) => e.time <= tick
        && ((e.name === 'facing_changed' && e.detail.fighter === 0) || (e.name === 'training_reset' && e.detail.cause === 'command')))?.detail.facing ?? 1;
      expect(read.filter((e) => facingAt(e.time) === -1)).toHaveLength(left);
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

// Proposal, not confirmed by Bruno: the moves that need mass.
describe('the growth of the slime with real inputs', () => {
  const slime = findScenario('training-keys-slime');
  const { mass, styleId } = ctx.fighterById.get('slime')!;
  const moves = ctx.movesByStyle.get(styleId)!;
  const spits = moves.filter((m) => m.mass?.cost).map((m) => m.id);
  const rolls = moves.filter((m) => m.mass?.minStep === 3).map((m) => m.id);
  /** Seed 1 is in drivers-planes.test.ts, and the seeds 2 and 3 are in determinism.test.ts. */
  const result = runScenario(slime, 4, { ctx });
  const { events } = result;
  const hitsOf = (id: string): GameEvent[] => events.filter((e) => e.name === 'hit' && e.detail.attacker === 0 && e.detail.moveId === id);
  const changes = events.filter((e) => e.name === 'mass_changed' && e.detail.fighter === 0);

  it('passes its check, and its list names nothing that the style cannot do', () => {
    expect(slime.cannot).toEqual([]);
    expect(slime.check!(result)).toEqual([]);
  });

  it('eats to step 2 and to step 3, and no key sets the mass', () => {
    const fed = changes.filter((e) => e.detail.cause === 'feed').map((e) => e.detail.stepTo);
    expect(fed).toContain(2);
    expect(fed).toContain(3);
    expect(changes.filter((e) => e.detail.cause === 'command')).toEqual([]);
    expect(result.inputs.filter((i) => i.command.kind === 'set-mass')).toEqual([]);
  });

  it('hits with each spit and each roll, and each roll hits before the first spit', () => {
    expect([spits.length, rolls.length]).toEqual([3, 3]);
    const firstCost = changes.find((e) => e.detail.cause === 'cost')!.time;
    for (const id of spits) expect(hitsOf(id).length, id).toBeGreaterThan(0);
    for (const id of rolls) expect(hitsOf(id)[0]?.time, id).toBeLessThan(firstCost);
  });

  it('has a check that finds a meal that did not come, and a roll that came too late', () => {
    const growth = (change: (e: GameEvent) => boolean): string[] => checkGrowth(events.filter(change), moves, mass);
    expect(growth(() => true)).toEqual([]);
    expect(growth((e) => e.detail.cause !== 'feed')).toEqual(['no meal took the player to step 2', 'no meal took the player to step 3']);
    expect(growth((e) => !(e.name === 'hit' && e.detail.moveId === rolls[0]))).toEqual([`${rolls[0]} did not hit before a cost took the player under step 3`]);
    // The hits of the roll come after the spits.
    const hits = hitsOf(rolls[0]!);
    expect(checkGrowth([...events.filter((e) => !hits.includes(e)), ...hits], moves, mass)).toEqual([`${rolls[0]} did not hit before a cost took the player under step 3`]);
    expect(checkGrowth([], ctx.movesByStyle.get('brawler')!, undefined)).toEqual([]);
  });
});
