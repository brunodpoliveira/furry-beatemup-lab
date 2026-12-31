// The drivers at a step of mass (GDD, section 7: "The mass"). Proposal, not confirmed by Bruno: each rule and each number.
// The tests give their own mass data to a fighter of the content, so a change of the content data does not change them.
import { describe, expect, it } from 'vitest';
import type { FighterDef, FighterMass, Move } from '../src/content/schema.ts';
import { createGame, DUMMY, makeContext, PLAYER, step, type GameEvent, type StepContext } from '../src/core/index.ts';
import {
  checkRange, checkSignatures, checkTrainingKeys, findScenario, kindsOf, makeTrainingDriver, makeTrainingKeysDriver, runScenario, signatureData, type Driver,
} from '../src/drivers/index.ts';
import { reachesFromStart } from '../src/drivers/holds.ts';
import { checkGrowth } from '../src/drivers/keys.ts';
import { hitSpans } from '../src/drivers/reach.ts';
import { goesOver } from '../src/drivers/roster.ts';
import { hasMassFor } from '../src/drivers/training.ts';
import { testFighter, testHit, testMass, testMove } from './helpers/bundle.ts';
import { loadContext } from './helpers/context.ts';

const { content, movesByStyle } = loadContext();
const POINTS = 2;
/** The ticks of the whole script of the slime with the moves that need mass. */
const SLIME_TICKS = 185 * 60;
/** Step 2 has a smaller body here, so a plan with the boxes of step 1 is too far away. */
const SMALL = testMass({ steps: [{ from: 0, scalePermille: 1000, speedPermille: 1000 }, { from: 2, scalePermille: 700, speedPermille: 1200 }] });

const defOf = (id: string): FighterDef => content.fighters.find((f) => f.id === id)!;
const isGroundNormal = (m: Move): boolean => m.group === 'normal' && m.stance === 'ground';
const normalsOf = (fighter: string): readonly Move[] => (movesByStyle.get(defOf(fighter).styleId) ?? []).filter((m) => isGroundNormal(m) && !m.onlyFrom);

/** The content with mass data for one fighter. Its style has only its ground normals, so the script of a driver is short. */
function contextWith(fighter: string, mass: FighterMass): StepContext {
  const normals = normalsOf(fighter).map((m) => m.id);
  return makeContext({
    ...content,
    fighters: content.fighters.map((f) => (f.id === fighter ? { ...f, mass } : f)),
    styles: content.styles.map((s) => (s.id === defOf(fighter).styleId ? { ...s, moves: normals } : s)),
  });
}

interface Play {
  readonly id: string;
  /** The distance between the two fighters at the start of the move. */
  readonly distance: number;
  readonly hit: boolean;
}

/** The same driver, and the player gets these points after each reset, because a reset gives the start points. */
function withPoints(driver: Driver, mass: number): Driver {
  return {
    name: driver.name,
    structural: driver.structural,
    commands(state, ctx, events) {
      const commands = driver.commands(state, ctx, events);
      return commands.some((c) => c.kind === 'training-reset') ? [...commands, { kind: 'set-mass', fighter: PLAYER, mass }] : commands;
    },
  };
}

/** The plays of the player in the script of a driver at step 2. */
function playsOf(driver: Driver, seed: number, fighter: string, ctx: StepContext): Play[] {
  let state = createGame({ seed, playerFighter: fighter }, ctx);
  const plays: { id: string; distance: number; hit: boolean }[] = [];
  const events: GameEvent[] = [];
  for (let tick = 0; tick < 1500; tick++) {
    const [player, dummy] = [state.fighters[PLAYER]!, state.fighters[DUMMY]!];
    const result = step(state, driver.commands(state, ctx, events), ctx);
    for (const { name, detail } of result.events) {
      if (name === 'move_started' && detail.fighter === PLAYER) {
        expect(player.mass).toBe(POINTS);
        plays.push({ id: String(detail.moveId), distance: Math.abs(dummy.pos.x - player.pos.x), hit: false });
      }
      if (name === 'hit' && detail.attacker === PLAYER) plays.at(-1)!.hit = true;
    }
    state = result.state;
  }
  return plays;
}

const DRIVERS = [['the key driver', makeTrainingKeysDriver], ['the structural driver', makeTrainingDriver]] as const;
const CASES = DRIVERS.flatMap(([name, make]) => ['fox', 'slime'].flatMap((fighter) =>
  ([['larger', testMass()], ['smaller', SMALL]] as const).map(([size, mass]) => ({ name, make, fighter, size, mass }))));

describe('the plan of a driver at step 2', () => {
  it.each(CASES)('$name hits with each ground normal of the $fighter with a $size body', ({ make, fighter, size, mass }) => {
    const ctx = contextWith(fighter, mass);
    const normals = normalsOf(fighter);
    const plays = [1, 2, 3, 4, 5].flatMap((seed) => {
      const all = playsOf(withPoints(make(seed), POINTS), seed, fighter, ctx);
      expect(new Set(all.map((p) => p.id)), `seed ${seed}`).toEqual(new Set(normals.map((m) => m.id)));
      return all;
    });
    expect(plays.filter((p) => !p.hit)).toEqual([]);
    // A larger body also uses its longer reach: some hits come from a place that step 1 does not reach.
    const half = defOf('dummy').boxes.stand.w >> 1;
    const farAtStepOne = (id: string): number => {
      const { box } = normals.find((m) => m.id === id)!.hits[0]!;
      return box.x + box.w + half;
    };
    expect(plays.some((p) => p.distance >= farAtStepOne(p.id))).toBe(size === 'larger');
  });

  // The slime has a grab with a run. At a large step, only a place behind the start point shows the run.
  it.each([2, 4])('does the whole script with real inputs for a slime with %i points', (points) => {
    const { styleId } = defOf('slime');
    const mass = testMass({ start: points });
    const moves = movesByStyle.get(styleId)!;
    // With 2 points, the bot eats for the moves of step 3. With 4 points, each move starts with no meal.
    const closed = moves.filter((m) => !hasMassFor(m, mass, points));
    expect(closed.map((m) => m.mass?.minStep)).toEqual(points === 4 ? [] : [3, 3, 3]);
    const ctx = makeContext({ ...content, fighters: content.fighters.map((f) => (f.id === 'slime' ? { ...f, mass } : f)) });
    // The opponent takes inputs, so the armor part plays too. `checkStuck` finds a walk that the two bodies stop.
    const result = runScenario({ ...findScenario('training-keys-slime'), ticks: SLIME_TICKS }, 1, { ctx });
    expect(checkTrainingKeys(result, moves)).toEqual([]);
    expect(checkSignatures(result, signatureData(result, ctx))).toEqual([]);
    expect(checkGrowth(result.events, moves, mass)).toEqual([]);
  });
});

describe('the mass at the moment of the pick', () => {
  const needs = (minStep?: number, cost?: number): Move =>
    testMove({ mass: { ...(minStep === undefined ? {} : { minStep }), ...(cost === undefined ? {} : { cost }) } });

  it('opens a move at its step and with its points, and a move with no mass data always', () => {
    const at = (m: Move): boolean[] => [0, 1, 2, 3, 4].map((points) => hasMassFor(m, testMass(), points));
    expect(at(needs(2))).toEqual([false, false, true, true, true]);
    expect(at(needs(3))).toEqual([false, false, false, false, true]);
    expect(at(needs(undefined, 3))).toEqual([false, false, false, true, true]);
    expect(at(testMove({}))).toEqual(Array(5).fill(true));
    expect(hasMassFor(testMove({}), undefined, 0)).toBe(true);
    expect(hasMassFor(needs(2), undefined, 9)).toBe(false);
  });

  /** The ids that need mass and that the player starts, when each reset is followed by the next number of points of this list. */
  function closedStarts(make: (seed: number) => Driver, start: number, after: number): Set<unknown> {
    // No grab feeds here. If one did, the key driver would eat and open the moves by itself.
    const moves = content.moves.map((m) => {
      if (!m.grab) return m;
      const { feed: _, ...grab } = m.grab;
      return { ...m, grab };
    });
    const ctx = makeContext({ ...content, moves, fighters: content.fighters.map((f) => (f.id === 'slime' ? { ...f, mass: { ...f.mass!, start } } : f)) });
    const { styleId } = defOf('slime');
    const closed = new Set(movesByStyle.get(styleId)!.filter((m) => m.mass).map((m) => m.id));
    const result = runScenario({ ...findScenario('training-keys-slime'), opponent: false, ticks: SLIME_TICKS, makeDriver: (seed) => withPoints(make(seed), after) }, 1, { ctx });
    return new Set(result.events.filter((e) => e.name === 'move_started' && e.detail.fighter === PLAYER && closed.has(String(e.detail.moveId))).map((e) => e.detail.moveId));
  }

  it.each(DRIVERS)('counts for %s, and not the points of the start', (_, make) => {
    // The script starts with no point, and each reset gives 4. So each move that needs mass gets its turn.
    expect(closedStarts(make, 0, 4).size).toBe(6);
    // The script starts with 4 points, and each reset gives 0. So none of them gets a turn.
    expect(closedStarts(make, 4, 0).size).toBe(0);
  });
});

describe('the reach of a grab at a step', () => {
  const grab = testMove({
    id: 'g', type: 'grab', group: 'throw', startup: 3, active: 1, hits: [], selfMotion: [{ fromFrame: 1, toFrame: 2, vx: 400, vy: 0 }],
    grab: { nearTmm: 2000, rangeTmm: 10000, damage: 0, holdTicks: 5, release: { stunTicks: 20 } },
  });
  const start = { scalePermille: 1250, gravity: 50, y: 0, speedY: 0 };
  const body = { halfW: 2000, h: 17000 };

  it('has the scale of the step, and not the scale of the body type. The run does not scale', () => {
    expect(hitSpans(grab, start, body)).toEqual([{ near: 2000, far: 10800 }]);
    expect(hitSpans(grab, { ...start, grabScalePermille: 1300 }, body)).toEqual([{ near: 2600, far: 13800 }]);
  });

  it('decides if the grab reaches from the start point', () => {
    expect([1000, 1200, 1300].map((scale) => reachesFromStart(grab, 12000, scale))).toEqual([false, true, true]);
    // With no event, a grab at range fails its check. The text has the scaled range of the throw.
    const run = { events: [], inputs: [] };
    expect(checkRange(run, [grab], { startGapTmm: 12000, walkSpeedX: 400 })).toEqual([]);
    expect(checkRange(run, [grab], { startGapTmm: 12000, walkSpeedX: 400, grabScalePermille: 1300 }))
      .toEqual(['g: no grab from farther than the range of the throw, 13000']);
  });
});

describe('the roster and the start points', () => {
  const small = testFighter('small', { mass: SMALL });
  const high = testMove({ hits: [testHit({ box: { x: 0, y: 14000, w: 8000, h: 2000, reach: 0 } })] });

  it('decide if a strike goes over the body of the target', () => {
    const fox = testFighter('fox');
    const at = (start: number): FighterDef => ({ ...small, mass: { ...SMALL, start } });
    // The stand box is 17000 high. At the scale 700, it is 11900 high, and the low edge of the strike is 9800.
    expect([goesOver(high, fox, at(0), content.rules), goesOver(high, fox, at(2), content.rules)]).toEqual([false, true]);
    expect(goesOver(high, at(2), at(2), content.rules)).toBe(false);
  });

  it('make a kind of its own for a fighter with mass data', () => {
    const twin = { ...small, id: 'twin' };
    const { players, dummies } = kindsOf([testFighter('fox'), small, twin]);
    expect([players, dummies].map((list) => list.map((f) => f.id))).toEqual([['fox', 'small'], ['fox', 'small']]);
  });
});
