import { describe, expect, it } from 'vitest';
import { checkContent, levelHits } from '../src/content/check.ts';
import {
  BoxSchema, GrabSchema, HIT_LEVELS, HitSchema, HYPER_KINDS, MoveSchema, PLANE_BUTTONS,
  type Box, type ContentBundle, type FighterDef, type FighterMass, type HitLevel, type Move,
} from '../src/content/schema.ts';
import { TICK_HZ } from '../src/core/index.ts';
import { CONTENT_DIR, loadAndCheckContent, loadContext as loadChecked } from '../tools/content.ts';
import { levelOf, runMode } from '../tools/planes-data.ts';
import {
  buffMoves, circleMoves, contactMoves, hyperMoves, hyperReach, leechMoves, lentMoves, massBundle, massMoves, mobileMoves, planMoves, rosterMoves,
  seriesBundle, seriesMoves, testBundle, testFighter, testHit, testMass, testMove, testMoves, testRules,
} from './helpers/bundle.ts';
import { loadContext } from './helpers/context.ts';

function problemsOf(overrides: Partial<ContentBundle>): string[] {
  return checkContent({ ...testBundle(overrides) }).problems.map((p) => `${p.file}: ${p.message}`);
}

/** The test moves, with one of them changed. */
function withMove(id: string, change: Partial<Move>):ContentBundle['moves'] {
  return testMoves().map((m) => (m.id === id ? { ...m, ...change } : m));
}

it('the context that the other test files read, with no check, is the checked one', () => {
  expect(loadContext()).toStrictEqual(loadChecked());
});

describe('content check', () => {
  it('passes the real content', () => {
    const { bundle, problems } = loadAndCheckContent();
    expect(problems).toEqual([]);
    expect(bundle?.rules.tickHz).toBe(TICK_HZ);
  });

  it('passes the test bundle', () => {
    expect(problemsOf({})).toEqual([]);
  });

  it('reports a schema problem with the file name', () => {
    const { bundle, problems } = checkContent({ ...testBundle(), rules: { ...testRules(), tickHz: 30 } });
    expect(bundle).toBeNull();
    expect(problems[0]?.file).toBe('rules.json');
  });

  it('refuses an unknown key and a float', () => {
    expect(checkContent({ ...testBundle(), rules: { ...testRules(), extra: 1 } }).problems.length).toBeGreaterThan(0);
    expect(problemsOf({ moves: withMove('t-jab', { startup: 4.5 }) }).length).toBeGreaterThan(0);
  });

  it('refuses a duplicate id', () => {
    expect(problemsOf({ moves: [...testMoves(), testMove()] }).join(' ')).toMatch(/duplicate id "t-jab"/);
  });

  it('refuses a hit window outside the active frames', () => {
    expect(problemsOf({ moves: withMove('t-jab', { hits: [testHit({ fromFrame: 4, toFrame: 7 })] }) }).join(' ')).toMatch(/outside the active frames 5-7/);
  });

  it('refuses type data that does not fit the type', () => {
    expect(problemsOf({ moves: withMove('t-shot', { projectile: null }) }).join(' ')).toMatch(/"projectile" data/);
    expect(problemsOf({ moves: withMove('t-jab', { hits: [] }) }).join(' ')).toMatch(/needs at least one hit window/);
  });

  it('takes one plane button in the input of a move only with exactly one attack button', () => {
    const withButtons = (...buttons: Move['input']['buttons']): string[] => problemsOf({ moves: withMove('t-jab', { input: { motion: 'none', buttons } }) });
    const needsOne = 'moves.json: t-jab: a plane button in input.buttons needs exactly one attack button with it';
    const onlyOne = 'moves.json: t-jab: input.buttons has the two plane buttons, and a move can have only one of them';
    for (const plane of PLANE_BUTTONS) {
      expect(withButtons(plane, 'mp')).toEqual([]);
      expect(withButtons('mp', plane)).toEqual([]);
      expect(withButtons(plane)).toEqual([needsOne]);
      expect(withButtons(plane, 'lp', 'mp')).toEqual([needsOne]);
      expect(withButtons(plane, 'guard')).toContain(needsOne);
    }
    expect(withButtons(...PLANE_BUTTONS)).toEqual([onlyOne]);
    expect(withButtons(...PLANE_BUTTONS, 'mp')).toEqual([onlyOne]);
    for (const button of ['jump', 'guard'] as const) expect(withButtons('mp', button)).toEqual(['moves.json: t-jab: a move does not use the jump button or the guard button']);
  });

  it('has no plane button in the content yet, and refuses one in a chord of the easy input', () => {
    const planes: readonly string[] = PLANE_BUTTONS;
    expect(loadAndCheckContent().bundle?.moves.filter((m) => m.input.buttons.some((b) => planes.includes(b)))).toEqual([]);
    const { easy, ...rules } = testRules();
    expect(problemsOf({ rules: { ...rules, easy: { ...easy, special: ['mp', 'plane-back'] } } }).join(' ')).toMatch(/easy rule 8: easy.special needs two different attack buttons/);
  });

  it('refuses a hyper with no cost, and a cost on a move that is not a hyper', () => {
    expect(problemsOf({ moves: withMove('t-beam', { meterCost: 0 }) }).join(' ')).toMatch(/a hyper costs meter/);
    expect(problemsOf({ moves: withMove('t-jab', { meterCost: 500 }) }).join(' ')).toMatch(/only a hyper/);
  });

  it('takes a hyper of 1000 points with a freeze of 30 ticks or of 2000 points with 45 ticks, and refuses each other pair', () => {
    const withCost = (meterCost: number, freezeTicks: number): string[] => problemsOf({ moves: withMove('t-beam', { meterCost, freezeTicks }) });
    expect(withCost(1000, 30)).toEqual([]);
    expect(withCost(2000, 45)).toEqual([]);
    expect(withCost(1500, 30)).toEqual(['moves.json: t-beam: a hyper costs meter: 1000 or 2000 points, and not 1500']);
    expect(withCost(3000, 45)).toEqual(['moves.json: t-beam: a hyper costs meter: 1000 or 2000 points, and not 3000']);
    expect(withCost(1000, 45)).toEqual(['moves.json: t-beam: a hyper with the cost 1000 has a freeze of 30 ticks, and not 45']);
    expect(withCost(2000, 30)).toEqual(['moves.json: t-beam: a hyper with the cost 2000 has a freeze of 45 ticks, and not 30']);
  });

  it('takes each hyperKind in a hyper, and refuses another word and a kind on a move that is not a hyper', () => {
    // Each kind with data that fits it. `core-hyper-contact.test.ts` has the data that does not fit.
    const rush = {
      type: 'rush', beam: null, endsOnGuard: true, hits: [testHit({ fromFrame: 9, toFrame: 20, grabs: true })],
      grab: { damage: 0, holdTicks: 20, attackerWaits: true, throw: { vx: 300, vy: 700 } },
    } satisfies Partial<Move>;
    const grab = { type: 'grab', beam: null, grab: { rangeTmm: 9000, damage: 50, holdTicks: 20, throw: { vx: 300, vy: 700 } } } satisfies Partial<Move>;
    const data: Record<(typeof HYPER_KINDS)[number], Partial<Move>> = { beam: {}, beatdown: rush, grab, martial: {} };
    const beam = testMoves().find((m) => m.id === 't-beam')!;
    for (const hyperKind of HYPER_KINDS) {
      const second = hyperReach({ ...beam, id: 't-kind', input: { motion: 'qcf-qcf', buttons: ['lk'] }, ...data[hyperKind], hyperKind });
      expect(problemsOf({ moves: [...testMoves(), second] }), hyperKind).toEqual([]);
    }
    expect(problemsOf({ moves: withMove('t-jab', { hyperKind: 'beam' }) })).toEqual(['moves.json: t-jab: only a hyper has a hyperKind']);
    const moves = testMoves().map((m) => (m.id === 't-beam' ? { ...m, hyperKind: 'boost' } : m));
    expect(checkContent({ ...testBundle(), moves }).problems[0]?.message).toMatch(/hyperKind/);
  });

  describe('the reach of a box and of a grab', () => {
    const boxesOf = ({ hits, projectile, beam }: Move): Box[] =>
      [...hits.map((h) => h.box), ...(projectile ? [projectile.hit.box] : []), ...(beam ? [beam.box] : [])];

    /** Each move of the content with a box that reaches the next plane, and no other plane: a sweep, a spin, a quake or a ring. */
    const WIDE = [
      'tail-sweep', 'crescent-tail-l', 'crescent-tail-m', 'crescent-tail-h', 'brush-whirl-l', 'brush-whirl-m', 'brush-whirl-h',
      'skirt-flare', 'slick-spill', 'puddle-ring-l', 'puddle-ring-m', 'puddle-ring-h', 'seabed-scythe', 'eddy-wheel-l', 'eddy-wheel-m', 'eddy-wheel-h',
      'tremor-stomp', 'creeping-fault-l', 'creeping-fault-m', 'creeping-fault-h', 'rolling-log', 'ground-loop', 'hock-cut',
      'sawdust-sweep', 'dynamo-crown-l', 'dynamo-crown-m', 'dynamo-crown-h',
    ];

    it.each<[string, readonly string[], () => Move[]]>([
      ['the content', WIDE, () => loadAndCheckContent().bundle?.moves ?? []],
      ['the test helper', ['t-spin'], () => [
        ...testMoves(), ...planMoves(), ...rosterMoves(), ...mobileMoves(), ...buffMoves(), ...leechMoves(), ...lentMoves(), ...circleMoves(),
        ...hyperMoves(), ...contactMoves(), ...seriesMoves(), ...massMoves(),
      ]],
    ])('has the values of the rule in %s: 2 for a hyper, 1 for each box of a wide move, and 0 for each other box', (_name, wide, movesOf) => {
      const moves = movesOf();
      const [hypers, others] = [moves.filter((m) => m.group === 'hyper'), moves.filter((m) => m.group !== 'hyper')];
      for (const m of hypers) {
        for (const box of boxesOf(m)) expect(box.reach, m.id).toBe(2);
        if (m.grab) expect(m.grab.reach, m.id).toBe(2);
      }
      for (const m of others) {
        for (const box of boxesOf(m)) expect(box.reach, m.id).toBe(wide.includes(m.id) ? 1 : 0);
        if (m.grab) expect(m.grab, m.id).not.toHaveProperty('reach');
      }
      // Each case is there.
      expect(hypers.flatMap(boxesOf).length).toBeGreaterThan(0);
      expect(hypers.filter((m) => m.grab).length).toBeGreaterThan(0);
      expect(new Set(others.flatMap(boxesOf).map((box) => box.reach))).toEqual(new Set([0, 1]));
      expect(others.filter((m) => wide.includes(m.id) && boxesOf(m).length > 0)).toHaveLength(wide.length);
    });

    it('is 0, 1 or 2. A box needs it, and a grab can have it', () => {
      const { reach: _reach, ...box } = testHit().box;
      const { grab } = testMoves().find((m) => m.id === 't-throw')!;
      expect(BoxSchema.safeParse(box).success).toBe(false);
      expect(GrabSchema.safeParse(grab).success).toBe(true);
      for (const [reach, isRight] of [[0, true], [1, true], [2, true], [-1, false], [3, false], [0.5, false], ['1', false], [null, false]] as const) {
        expect(BoxSchema.safeParse({ ...box, reach }).success, `a box with ${reach}`).toBe(isRight);
        expect(GrabSchema.safeParse({ ...grab, reach }).success, `a grab with ${reach}`).toBe(isRight);
      }
    });

    // The two modes are done, and the schema refuses the old fields. So this reads the content and the test helper, and no test file.
    it.each(['reach', 'drop'])('stays the same when the data script runs again in the mode %s', (mode) => {
      const lines = runMode(mode, false, CONTENT_DIR, 'tests', true);
      expect(lines.at(-1)).toMatch(new RegExp(`^${mode}: 0 of \\d+ files to change$`));
      expect(lines.some((line) => line.startsWith('moves.json: '))).toBe(true);
    });
  });

  describe('the level of a hit', () => {
    /** Each level that a designer set by hand against the rule of the data script, with the move and the place of the hit as its key. */
    const BY_HAND: Readonly<Record<string, HitLevel>> = {};
    const moveOf = (id: string): Move => testMoves().find((m) => m.id === id)!;
    /** The problems of a jab with one hit window for each pair of a level and a box. */
    const withHits = (...hits: (readonly [HitLevel, { y: number; h: number }])[]): string[] =>
      problemsOf({ moves: withMove('t-jab', { hits: hits.map(([level, edges]) => testHit({ level, box: { ...testHit().box, ...edges } })) }) });
    const tooDeep = (where: string, edge: number): string => `${where}: the level "high" needs a low edge of 5000 or more, and the box has ${edge}`;
    const tooTall = (where: string, edge: number): string => `${where}: the level "low" needs a top edge of 10000 or less, and the box has ${edge}`;

    it('has the value of the five rules in each move of the content, or the value that a designer set by hand', () => {
      const all = (loadAndCheckContent().bundle?.moves ?? []).flatMap((m) => levelHits(m).map((found) => ({ m, found, key: `${m.id} ${found.where}` })));
      for (const { m, found, key } of all) expect(found.hit.level, key).toBe(BY_HAND[key] ?? levelOf(m, found));
      expect(new Set(all.map(({ found }) => found.hit.level))).toEqual(new Set(HIT_LEVELS));
      expect(new Set(all.map(({ found }) => found.kind))).toEqual(new Set(['window', 'projectile', 'beam']));
      const keys = all.map(({ key }) => key);
      expect(Object.keys(BY_HAND).filter((key) => !keys.includes(key))).toEqual([]);
    });

    it('stays the same when the data script runs again', () => {
      const lines = runMode('level', false);
      expect(lines.at(-1)).toMatch(/^level: 0 of \d+ files to change$/);
      expect(lines.find((line) => line.startsWith('moves.json: '))).toMatch(new RegExp(`set by hand ${Object.keys(BY_HAND).length}$`));
    });

    it('must be in the data of a hit window, a projectile and a beam, and it is one of the four words', () => {
      const { level: _window, ...hit } = testHit();
      const [shot, ray] = [moveOf('t-shot').projectile!, moveOf('t-beam').beam!];
      const { level: _shot, ...shotHit } = shot.hit;
      const { level: _ray, ...rayHit } = ray.hit;
      for (const level of [...HIT_LEVELS, 'top', null, undefined]) {
        const field = level === undefined ? {} : { level };
        const isRight = HIT_LEVELS.some((known) => known === level);
        expect(HitSchema.safeParse({ ...hit, ...field }).success, `a window with ${level}`).toBe(isRight);
        expect(MoveSchema.safeParse({ ...moveOf('t-shot'), projectile: { ...shot, hit: { ...shotHit, ...field } } }).success, `a projectile with ${level}`).toBe(isRight);
        expect(MoveSchema.safeParse({ ...moveOf('t-beam'), beam: { ...ray, hit: { ...rayHit, ...field } } }).success, `a beam with ${level}`).toBe(isRight);
      }
    });

    it('is mid in a test move whose hit has none, and stays as the test sets it', () => {
      for (const id of ['t-jab', 't-air', 't-shot', 't-beam']) expect(levelHits(moveOf(id)).map(({ hit }) => hit.level), id).toEqual(['mid']);
      const { level: _level, ...hit } = testHit();
      expect(testMove({ hits: [hit, testHit({ level: 'low' })] }).hits.map((h) => h.level)).toEqual(['mid', 'low']);
    });

    it('is not high with a low edge under 5000, and not low with a top edge above 10000', () => {
      expect(withHits(['high', { y: 5000, h: 1000 }], ['low', { y: 5000, h: 5000 }])).toEqual([]);
      expect(withHits(['mid', { y: 0, h: 1000 }], ['high', { y: 4999, h: 9000 }])).toEqual([`moves.json: t-jab: ${tooDeep('hits[1]', 4999)}`]);
      expect(withHits(['low', { y: 5000, h: 5001 }])).toEqual([`moves.json: t-jab: ${tooTall('hits[0]', 10001)}`]);
      for (const level of ['mid', 'over'] as const) expect(withHits([level, { y: 0, h: 20000 }])).toEqual([]);
    });

    it('is checked for a projectile at its start, and for a beam', () => {
      // The box of the shot is from -1500 to 1500, around the start point.
      const shot = (level: HitLevel, y: number): string[] => {
        const { projectile } = moveOf('t-shot');
        return problemsOf({ moves: withMove('t-shot', { projectile: { ...projectile!, offset: { x: 6000, y }, hit: { ...projectile!.hit, level } } }) });
      };
      expect([...shot('high', 6500), ...shot('low', 8500)]).toEqual([]);
      expect(shot('high', 6499)).toEqual([`moves.json: t-shot: ${tooDeep('projectile.hit', 4999)}`]);
      expect(shot('low', 8501)).toEqual([`moves.json: t-shot: ${tooTall('projectile.hit', 10001)}`]);
      // The box of the beam is from 8000 to 13000.
      const { beam } = moveOf('t-beam');
      const ray = (level: HitLevel): string[] => problemsOf({ moves: withMove('t-beam', { beam: { ...beam!, hit: { ...beam!.hit, level } } }) });
      expect(ray('high')).toEqual([]);
      expect(ray('low')).toEqual([`moves.json: t-beam: ${tooTall('beam.hit', 13000)}`]);
    });

    it('is not high in an air move', () => {
      const air = (level: HitLevel): string[] =>
        problemsOf({ moves: withMove('t-air', { hits: [testHit({ level, box: { ...testHit().box, y: 12000 } })] }) });
      expect(air('high')).toEqual(['moves.json: t-air: hits[0]: a hit of an air move does not have the level "high"']);
      for (const level of ['mid', 'over'] as const) expect(air(level)).toEqual([]);
    });

    it('is not low in one hit and over in another hit of the same move', () => {
      const [low, tall] = [{ y: 0, h: 4000 }, { y: 6000, h: 6000 }];
      expect(withHits(['low', low], ['mid', tall], ['over', tall])).toEqual([
        'moves.json: t-jab: a move does not have a "low" hit and an "over" hit together: the target would need two guards',
      ]);
      expect(withHits(['low', low], ['mid', tall], ['high', tall])).toEqual([]);
      expect(withHits(['over', tall], ['mid', tall], ['high', tall])).toEqual([]);
    });
  });

  it('refuses two moves of a style with the same input', () => {
    const moves = [...testMoves(), testMove({ id: 't-jab-2' })];
    expect(problemsOf({ moves }).join(' ')).toMatch(/have the same input/);
  });

  it('refuses a style with an unknown move, and a fighter with an unknown style', () => {
    expect(problemsOf({ styles: [{ id: 'brawler', name: 'Brawler', moves: ['nothing'] }] }).join(' ')).toMatch(/unknown move "nothing"/);
    expect(problemsOf({ fighters: [testFighter('fox', { styleId: 'none' }), testFighter('dummy')] }).join(' ')).toMatch(/unknown style "none"/);
  });

  it('needs the fox and the dummy', () => {
    expect(problemsOf({ fighters: [testFighter('fox')] }).join(' ')).toMatch(/the fighter "dummy" is missing/);
  });

  it('refuses a window for the second button that is below 0, or not less than the startup of each normal', () => {
    const withWindow = (multiPressTicks: number): Partial<ContentBundle> =>
      ({ rules: { ...testRules(), input: { ...testRules().input, multiPressTicks } } });
    expect(problemsOf(withWindow(-1)).join(' ')).toMatch(/multiPressTicks/);
    expect(problemsOf(withWindow(0))).toEqual([]);
    expect(problemsOf(withWindow(3))).toEqual([]);
    // The startup of the jab is 4.
    expect(problemsOf(withWindow(4)).join(' ')).toMatch(/rules.json: input.multiPressTicks must be less than the startup of each normal: "t-jab" has 4/);
    expect(problemsOf(withWindow(5)).join(' ')).toMatch(/"t-jab" has 4/);
  });

  it('refuses a window for the second button that is not less than the startup of each command move and special', () => {
    // The window of the test rules is 3. A hyper and a throw can start faster, because no move replaces them.
    const problem = (id: string, group: string): string => `rules.json: input.multiPressTicks must be less than the startup of each ${group}: "${id}" has 3`;
    expect(problemsOf({ moves: withMove('t-upper', { startup: 3, active: 10 }) })).toEqual([problem('t-upper', 'command')]);
    expect(problemsOf({ moves: withMove('t-spin', { startup: 3, active: 12 }) })).toEqual([problem('t-spin', 'special')]);
    expect(problemsOf({ moves: withMove('t-throw', { startup: 3 }) })).toEqual([]);
    expect(problemsOf({ moves: withMove('t-beam', { startup: 3 }) })).toEqual([]);
  });

  it('refuses a follow jump that is not higher than a normal jump, and takes one that is off', () => {
    const withFollow = (change: Partial<ContentBundle['rules']['movement']['followJump']>): Partial<ContentBundle> => {
      const rules = testRules();
      Object.assign(rules.movement.followJump, change);
      return { rules };
    };
    expect(problemsOf(withFollow({ minSpeedY: 1188 })).join(' ')).toMatch(/rules.json: movement.followJump.minSpeedY must be more than movement.jumpSpeedY/);
    expect(problemsOf(withFollow({ maxSpeedY: 1249 })).join(' ')).toMatch(/maxSpeedY must not be less than minSpeedY/);
    expect(problemsOf(withFollow({ ticks: 0, gapTmm: 0, belowTmm: 0, minSpeedY: 0, maxSpeedY: 0, maxSpeedX: 0 }))).toEqual([]);
  });

  describe('the three planes', () => {
    /** The problems of the test rules with a change in `planes`. The change can break the schema. */
    const withPlanes = (change: Record<string, unknown>): string[] => {
      const rules = { ...testRules(), planes: { ...testRules().planes, ...change } };
      return checkContent({ ...testBundle(), rules }).problems.map((p) => `${p.file}: ${p.message}`);
    };

    it('refuses 2 values, 4 values and a start plane of 3', () => {
      for (const zTmm of [[5000, 15000], [3000, 11000, 19000, 27000]]) {
        expect(withPlanes({ zTmm }).join(' '), `${zTmm.length} values`).toMatch(/rules.json: .*planes.*zTmm/s);
      }
      expect(withPlanes({ startPlane: 3 }).join(' ')).toMatch(/rules.json: .*planes.*startPlane/s);
      for (const startPlane of [0, 1, 2]) expect(withPlanes({ startPlane })).toEqual([]);
    });

    it('refuses values that do not rise, and two different gaps', () => {
      const rise = 'rules.json: planes.zTmm must rise from the back plane to the front plane';
      expect(withPlanes({ zTmm: [25000, 15000, 5000] })).toEqual([rise]);
      expect(withPlanes({ zTmm: [15000, 15000, 15000] })).toEqual([rise]);
      expect(withPlanes({ zTmm: [5000, 15000, 26000] })).toEqual(['rules.json: planes.zTmm must have two equal gaps, and not 10000 and 11000']);
    });

    it('refuses a plane whose body band leaves the room, at the back and at the front', () => {
      const leaves = (n: number): string => `rules.json: planes.zTmm: the body band of the plane ${n} leaves the room`;
      expect(withPlanes({ zTmm: [2500, 15000, 27500] })).toEqual([]);
      expect(withPlanes({ zTmm: [2499, 14999, 27499] })).toEqual([leaves(0)]);
      expect(withPlanes({ zTmm: [2501, 15001, 27501] })).toEqual([leaves(2)]);
    });

    it('refuses a sum of the two bands above half the gap', () => {
      const wide = ['rules.json: planes: bodyBandTmm + hitBandTmm must not be more than half the gap 10000'];
      expect(withPlanes({ hitBandTmm: 2501 })).toEqual(wide);
      expect(withPlanes({ bodyBandTmm: 2501 })).toEqual(wide);
      expect(withPlanes({ bodyBandTmm: 2000, hitBandTmm: 3000 })).toEqual([]);
    });
  });

  describe('the crouch box', () => {
    /** The problems of a fox with this stand height, crouch height and body type. */
    const withHeights = (stand: number, crouch: number, bodyType: FighterDef['bodyType'] = 'normal'): string[] => {
      const { boxes } = testFighter('fox');
      const fox = testFighter('fox', { bodyType, boxes: { ...boxes, stand: { ...boxes.stand, h: stand }, crouch: { ...boxes.crouch, h: crouch } } });
      return problemsOf({ fighters: [fox, testFighter('dummy')] });
    };
    const low = (height: number): string[] => [`fighters.json: fox: boxes.crouch: the height ${height} after the body scale is less than crouch.minHeightTmm 7000 of the rules`];

    it('must be in the data of each fighter', () => {
      const { stand, air, push } = testFighter('fox').boxes;
      const fighters = [{ ...testFighter('fox'), boxes: { stand, air, push } }, testFighter('dummy')];
      expect(checkContent({ ...testBundle(), fighters }).problems.map((p) => p.message).join(' ')).toMatch(/crouch/);
    });

    it('is not higher than the stand box', () => {
      expect(withHeights(17000, 17000)).toEqual([]);
      expect(withHeights(17000, 17001)).toEqual(['fighters.json: fox: boxes.crouch: the height 17001 is more than the height 17000 of the stand box']);
    });

    it('has the least height after the body scale, when the stand box is above that height', () => {
      expect(withHeights(17000, 7000)).toEqual([]);
      expect(withHeights(17000, 6999)).toEqual(low(6999));
      // A cub has 750 permille, and a large body has 1250.
      expect(withHeights(17000, 9334, 'cub')).toEqual([]);
      expect(withHeights(17000, 9333, 'cub')).toEqual(low(6999));
      expect(withHeights(17000, 5600, 'large')).toEqual([]);
      expect(withHeights(17000, 5599, 'large')).toEqual(low(6998));
      // A body that stands at the least height or under it.
      expect(withHeights(7001, 6999)).toEqual(low(6999));
      expect(withHeights(7000, 6000)).toEqual([]);
      expect(withHeights(9000, 9000, 'cub')).toEqual([]);
    });

    it('has the values of the rule in the real content, and the data script changes nothing', () => {
      const { bundle } = loadAndCheckContent();
      expect(bundle?.rules.crouch).toEqual({ minHeightTmm: 7000 });
      const heights = { biped: 10500, quad: 7000, tentacle: 7100, slime: 7000 };
      for (const { id, bodyPlan, boxes: { stand, crouch } } of bundle?.fighters ?? []) expect(crouch, id).toEqual({ w: stand.w, h: heights[bodyPlan] });
      expect(runMode('crouch', false).at(-1)).toMatch(/^crouch: 0 of \d+ files to change$/);
    });
  });

  describe('the mass', () => {
    const problems = (bundle: ContentBundle): string[] => checkContent({ ...bundle }).problems.map((p) => `${p.file}: ${p.message}`);
    /** The problems with a change in the mass data of the fox. The change can break the schema. */
    const withMass = (change: Record<string, unknown>): string[] => {
      const mass = { ...testMass(), ...change } as FighterMass;
      return problems(massBundle(undefined, [testFighter('fox', { mass }), testFighter('dummy', { styleId: 'plain' })]));
    };
    const stepsFrom = (...points: number[]): FighterMass['steps'] => points.map((from) => ({ from, scalePermille: 1000, speedPermille: 1000 }));
    /** The problems with this mass data in the move `g-gate`. */
    const withGate = (mass: NonNullable<Move['mass']>): string[] => problems(massBundle((m) => (m.id === 'g-gate' ? { ...m, mass } : m)));

    it('passes with the mass data of the test bundle, and no fighter needs it', () => {
      expect(problems(massBundle())).toEqual([]);
      expect(withMass({ start: 6, loss: undefined })).toEqual([]);
      expect(problemsOf({})).toEqual([]);
    });

    it('refuses a value out of its range, no step and an unknown key', () => {
      const [step] = testMass().steps;
      const refused: [Record<string, unknown>, RegExp][] = [
        [{ start: -1 }, /start/], [{ max: 0 }, /max/], [{ steps: [] }, /steps/], [{ loss: { knockdown: -1 } }, /knockdown/], [{ extra: 1 }, /extra/],
        [{ steps: [{ ...step, scalePermille: 0 }] }, /scalePermille/], [{ steps: [{ ...step, speedPermille: 0 }] }, /speedPermille/],
      ];
      for (const [change, field] of refused) expect(withMass(change).join(' ')).toMatch(field);
      expect(withGate({ minStep: 0 }).join(' ')).toMatch(/minStep/);
      expect(withGate({ cost: 0 }).join(' ')).toMatch(/cost/);
      const noFeed = massBundle((m) => (m.id === 'g-gulp' && m.grab ? { ...m, grab: { ...m.grab, feed: 0 } } : m));
      expect(problems(noFeed).join(' ')).toMatch(/feed/);
    });

    it('refuses steps that are not in the order of "from"', () => {
      expect(withMass({ steps: stepsFrom(0, 4, 2) })).toEqual(['fighters.json: fox: mass.steps: "from" must rise, and 2 comes after 4']);
    });

    it('refuses a first step that does not have "from" 0', () => {
      expect(withMass({ steps: stepsFrom(1, 2, 4) })).toEqual(['fighters.json: fox: mass.steps: the first step must have "from" 0, and it has 1']);
    });

    it('refuses two steps with the same "from"', () => {
      expect(withMass({ steps: stepsFrom(0, 2, 2) })).toEqual(['fighters.json: fox: mass.steps: two steps have the same "from" 2']);
    });

    it('refuses a last "from" above the maximum', () => {
      expect(withMass({ steps: stepsFrom(0, 2, 6) })).toEqual([]);
      expect(withMass({ steps: stepsFrom(0, 2, 7) })).toEqual(['fighters.json: fox: mass.steps: the last "from" 7 must not be more than mass.max 6']);
    });

    it('refuses start points above the maximum', () => {
      expect(withMass({ start: 7 })).toEqual(['fighters.json: fox: mass.start 7 must not be more than mass.max 6']);
    });

    it('refuses the mass data of a move with no step and no cost', () => {
      expect(withGate({})).toEqual(['moves.json: g-gate: mass: it needs minStep or cost']);
    });

    it('refuses a move with mass data in the style of a fighter with none, for each such fighter', () => {
      const none = (moveId: string): string => `styles.json: brawler: "${moveId}" has mass data, but the fighter "dummy" has none`;
      const fighters = [testFighter('fox', { mass: testMass() }), testFighter('dummy')];
      expect(problems(massBundle(undefined, fighters))).toEqual([none('g-gate'), none('g-cost'), none('g-both')]);
    });

    it('refuses a minStep above the number of steps of a fighter of the style', () => {
      expect(withGate({ minStep: 3 })).toEqual([]);
      expect(withGate({ minStep: 4 })).toEqual(['styles.json: brawler: "g-gate" needs the step 4, but the fighter "fox" has 3']);
    });

    it('refuses a cost above the maximum of a fighter of the style', () => {
      expect(withGate({ cost: 6 })).toEqual([]);
      expect(withGate({ cost: 7 })).toEqual(['styles.json: brawler: "g-gate" costs 7 points of mass, but the fighter "fox" has at most 6']);
    });

    it('takes mass data in the first part of a series, and refuses it in a later part', () => {
      const fighters = [testFighter('fox', { mass: testMass() }), testFighter('dummy', { mass: testMass() })];
      const withSeries = (id: string, mass: NonNullable<Move['mass']>): string[] =>
        problems(seriesBundle((m) => (m.id === id ? { ...m, mass } : m), fighters));
      for (const mass of [{ minStep: 2 }, { cost: 1 }, { minStep: 2, cost: 1 }]) {
        expect(withSeries('s-chop', mass)).toEqual([]);
        expect(withSeries('s-chop-2', mass)).toEqual(['moves.json: s-chop-2: a part of a series has no mass data: only its head has minStep and cost']);
      }
    });

    it('refuses a lent move with mass data', () => {
      const bundle = massBundle();
      const lending = (lent: string): string[] =>
        problems({ ...bundle, styles: bundle.styles.map((s) => (s.id === 'brawler' ? { ...s, lends: ['t-shot', 't-shot', lent] } : s)) });
      expect(lending('t-rush')).toEqual([]);
      expect(lending('g-cost')).toEqual(['styles.json: brawler: lends: "g-cost" has mass data, and the fighter that borrows it can have none']);
    });
  });

  it('takes a hit with a spike or without one, and refuses a spike with no speed down or a bounce speed below 0', () => {
    const withSpike = (change: Record<string, unknown>): Partial<ContentBundle> => {
      const spike = { vx: 40, speedDown: 1500, bounceSpeed: 1400, ...change };
      return { moves: withMove('t-air-heavy', { hits: [testHit({ fromFrame: 9, toFrame: 14, spike })] }) };
    };
    expect(problemsOf(withSpike({}))).toEqual([]);
    expect(problemsOf(withSpike({ vx: -40, bounceSpeed: 0 }))).toEqual([]);
    expect(problemsOf(withSpike({ speedDown: 0 })).join(' ')).toMatch(/moves.json: .*speedDown/s);
    expect(problemsOf(withSpike({ speedDown: -1500 })).join(' ')).toMatch(/speedDown/);
    expect(problemsOf(withSpike({ bounceSpeed: -1 })).join(' ')).toMatch(/moves.json: .*bounceSpeed/s);
    expect(problemsOf(withSpike({ extra: 1 })).join(' ')).toMatch(/extra/);
  });

  it('refuses a cancel into a group that the style does not have', () => {
    const moves = testMoves().filter((m) => m.group !== 'hyper');
    expect(problemsOf({ moves }).join(' ')).toMatch(/cancels into "hyper"/);
  });
});
