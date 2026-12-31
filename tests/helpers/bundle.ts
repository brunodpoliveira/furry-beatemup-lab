// A small, fixed content bundle for core tests. It does not read content/.
// Core tests use it so they do not break when the content agent changes the real data.
// Lead-owned. A task that needs a different move makes it in its own test with `testMove`.

import type { Box, ContentBundle, FighterDef, FighterMass, Hit, HitLevel, Move, Rules, Style } from '../../src/content/schema.ts';
import { makeContext, type StepContext } from '../../src/core/index.ts';

export function testRules(): Rules {
  return {
    tickHz: 60,
    room: { lengthTmm: 120000, depthTmm: 30000 },
    planes: {
      zTmm: [5000, 15000, 25000], startPlane: 1, bodyBandTmm: 2500, hitBandTmm: 2500,
      change: { startupTicks: 3, travelTicks: 8, recoveryTicks: 6 },
    },
    movement: {
      walkSpeedX: 400, lockWalkPermille: 600, dashTapTicks: 12, dashSpeed: 917, dashTicks: 18,
      backdashSpeed: 800, backdashTicks: 14, backdashSafeTicks: 6, jumpStartTicks: 0, jumpSpeedY: 1188,jumpSpeedX: 400, gravity: 54, friction: 60,
      airJumps: 1,
      followJump: { ticks: 10, gapTmm: 3500, belowTmm: 2000, minSpeedY: 1250, maxSpeedY: 1900, maxSpeedX: 1200 },
    },
    input: { bufferTicks: 6, motionStepTicks: 10, motionButtonTicks: 10, chargeTicks: 40, circleStepTicks: 12, historySize: 32, multiPressTicks: 3 },
    easy: { special: ['mp', 'hp'], special2: ['mp', 'mk'], hyper: ['mk', 'hk'] },
    hit: {
      hitStop: { light: 6, medium: 9, heavy: 12, special: 9, hyper: 16 },
      knockdownTicks: 30, getupTicks: 20, scaleFromHit: 3, scaleStepPermille: 100, scaleMinPermille: 300, hyperScaleMinPermille: 500,
      gravityStepPermille: 80, chipPermille: 100, guardPushPermille: 500, airHitSpeedY: 500,
      hang: { speedY: 250, ticks: 16, gravityPermille: 500, carryXPermille: 1000 },
      armor: { cub: [], normal: [], large: ['light', 'medium'] },
    },
    meter: { barPoints: 1000, bars: 3, gain: { light: 30, medium: 50, heavy: 70, special: 80, hyper: 0 }, guardGainPermille: 500 },
    training: { resetTicks: 60, startGapTmm: 20000, wallGapTmm: 8000, dummyJumpGapTicks: 20, followTicks: 45 },
    bodyScalePermille: { cub: 750, normal: 1000, large: 1250 },
    crouch: { minHeightTmm: 7000 },
  };
}

export function testHit(overrides: Partial<Hit> = {}): Hit {
  return {
    fromFrame: 5, toFrame: 7, box: { x: 2000, y: 9000, w: 7000, h: 3000, reach: 0 }, level: 'mid',
    damage: 30, hitStun: 14, blockStun: 10, push: 150, launch: null, knockdown: false,
    ...overrides,
  };
}

type LevelOptional<H extends { level: HitLevel }> = Omit<H, 'level'> & Partial<Pick<H, 'level'>>;
type WithBuiltHit<T extends { hit: { level: HitLevel } }> = Omit<T, 'hit'> & { hit: LevelOptional<T['hit']> };

/** The values of a move that a test sets. A hit can have no level, and then `testMove` gives it `mid`. */
export type TestMoveValues = Partial<Omit<Move, 'hits' | 'projectile' | 'beam'>> & {
  hits?: LevelOptional<Hit>[];
  projectile?: WithBuiltHit<NonNullable<Move['projectile']>> | null;
  beam?: WithBuiltHit<NonNullable<Move['beam']>> | null;
};

function withLevel<H extends { level?: HitLevel }>(hit: H): H & { level: HitLevel } {
  return { ...hit, level: hit.level ?? 'mid' };
}

/**
 * Gives each box and the grab of a hyper the reach 2, by the rule of the mode `reach` of tools/planes-data.ts. Each other move
 * stays. `testMove` does it for its own moves. A test that makes a hyper from another move calls it.
 */
export function hyperReach(m: Move): Move {
  if (m.group !== 'hyper') return m;
  const toEachPlane = (box: Box): Box => ({ ...box, reach: 2 });
  return {
    ...m,
    hits: m.hits.map((h) => ({ ...h, box: toEachPlane(h.box) })),
    projectile: m.projectile && { ...m.projectile, hit: { ...m.projectile.hit, box: toEachPlane(m.projectile.hit.box) } },
    beam: m.beam && { ...m.beam, box: toEachPlane(m.beam.box) },
    grab: m.grab && { ...m.grab, reach: 2 },
  };
}

/** A light punch: startup 4, active 3 (frames 5 to 7), recovery 7. Change what the test needs. */
export function testMove({ hits = [testHit()], projectile = null, beam = null, ...overrides }: TestMoveValues = {}): Move {
  return hyperReach({
    id: 't-jab', name: 'Test jab', type: 'strike', group: 'normal', strength: 'light', stance: 'ground',
    input: { motion: 'none', buttons: ['lp'] }, chainStep: 1,
    startup: 4, active: 3, recovery: 7, endsOnLanding: false, freezeTicks: 0, meterCost: 0,
    selfMotion: [], safe: [],
    cancels: [
      { into: 'chain', on: ['hit', 'guard'], fromFrame: 5, toFrame: 14 },
      { into: 'command', on: ['hit', 'guard'], fromFrame: 5, toFrame: 14 },
      { into: 'special', on: ['hit', 'guard'], fromFrame: 5, toFrame: 14 },
      { into: 'hyper', on: ['hit', 'guard'], fromFrame: 5, toFrame: 14 },
    ],
    grab: null,
    ...overrides,
    hits: hits.map(withLevel),
    projectile: projectile && { ...projectile, hit: withLevel(projectile.hit) },
    beam: beam && { ...beam, hit: withLevel(beam.hit) },
  });
}

/** One move of each kind that the training room needs. */
export function testMoves(): Move[] {
  return [
    testMove(),
    testMove({
      id: 't-hook', name: 'Test hook', strength: 'heavy', input: { motion: 'none', buttons: ['hp'] }, chainStep: 5,
      startup: 9, active: 5, recovery: 18, hits: [testHit({ fromFrame: 10, toFrame: 14, damage: 85, hitStun: 22, blockStun: 16, push: 300 })],
      cancels: [
        { into: 'command', on: ['hit', 'guard'], fromFrame: 10, toFrame: 32 },
        { into: 'special', on: ['hit', 'guard'], fromFrame: 10, toFrame: 32 },
        { into: 'hyper', on: ['hit', 'guard'], fromFrame: 10, toFrame: 32 },
      ],
    }),
    testMove({
      id: 't-upper', name: 'Test launcher', group: 'command', strength: 'heavy', input: { motion: 'forward', buttons: ['hp'] }, chainStep: null,
      startup: 8, active: 5, recovery: 22,
      hits: [testHit({ fromFrame: 9, toFrame: 13, box: { x: 1000, y: 6000, w: 6000, h: 12000, reach: 0 }, damage: 80, hitStun: 0, blockStun: 18, push: 0, launch: { vx: 80, vy: 1300 } })],
      cancels: [{ into: 'jump', on: ['hit'], fromFrame: 14, toFrame: 35 }],
    }),
    testMove({
      id: 't-air', name: 'Test air punch', stance: 'air', startup: 4, active: 6, recovery: 4, endsOnLanding: true,
      hits: [testHit({ fromFrame: 5, toFrame: 10, box: { x: 1000, y: 2000, w: 6000, h: 5000, reach: 0 } })],
      cancels: [{ into: 'chain', on: ['hit', 'guard'], fromFrame: 5, toFrame: 30 }],
    }),
    testMove({
      id: 't-air-heavy', name: 'Test air heavy', stance: 'air', strength: 'heavy', input: { motion: 'none', buttons: ['hp'] }, chainStep: 5,
      startup: 8, active: 6, recovery: 6, endsOnLanding: true,
      hits: [testHit({ fromFrame: 9, toFrame: 14, box: { x: 1000, y: 0, w: 6000, h: 7000, reach: 0 }, damage: 75, hitStun: 20, knockdown: true })],
      cancels: [],
    }),
    testMove({
      id: 't-shot', name: 'Test shot', type: 'projectile', group: 'special', strength: 'special', input: { motion: 'qcf', buttons: ['lp'] }, chainStep: null,
      startup: 12, active: 1, recovery: 30, hits: [],
      cancels: [{ into: 'hyper', on: ['hit', 'guard'], fromFrame: 13, toFrame: 21 }],
      projectile: {
        offset: { x: 6000, y: 10000 }, speed: 600, lifeTicks: 120, max: 1,
        hit: { box: { x: -1500, y: -1500, w: 3000, h: 3000, reach: 0 }, damage: 70, hitStun: 18, blockStun: 12, push: 200, launch: null, knockdown: false },
      },
    }),
    testMove({
      id: 't-rush', name: 'Test rush', type: 'rush', group: 'special', strength: 'special', input: { motion: 'qcf', buttons: ['lk'] }, chainStep: null,
      startup: 10, active: 16, recovery: 20,
      hits: [
        testHit({ fromFrame: 11, toFrame: 16, damage: 35, hitStun: 16, push: 250 }),
        testHit({ fromFrame: 21, toFrame: 26, damage: 35, hitStun: 0, push: 300, knockdown: true }),
      ],
      selfMotion: [{ fromFrame: 8, toFrame: 26, vx: 500, vy: 0 }],
      cancels: [{ into: 'hyper', on: ['hit', 'guard'], fromFrame: 11, toFrame: 34 }],
    }),
    testMove({
      id: 't-spin', name: 'Test back spin', group: 'special', strength: 'special', input: { motion: 'qcb', buttons: ['lk'] }, chainStep: null,
      startup: 9, active: 6, recovery: 22,
      hits: [testHit({ fromFrame: 10, toFrame: 15, box: { x: -8000, y: 6000, w: 16000, h: 4000, reach: 1 }, damage: 80, hitStun: 20, push: 300 })],
      cancels: [],
    }),
    testMove({
      id: 't-rise', name: 'Test rising strike', group: 'special', strength: 'special', input: { motion: 'rise', buttons: ['hp'] }, chainStep: null,
      startup: 6, active: 10, recovery: 18, endsOnLanding: true,
      hits: [testHit({ fromFrame: 7, toFrame: 16, box: { x: 0, y: 6000, w: 6000, h: 14000, reach: 0 }, damage: 130, hitStun: 0, push: 0, launch: { vx: 200, vy: 1200 }, knockdown: true })],
      selfMotion: [{ fromFrame: 7, toFrame: 7, vx: 150, vy: 1250 }],
      safe: [{ fromFrame: 1, toFrame: 6, against: 'all' }],
      cancels: [],
    }),
    testMove({
      id: 't-throw', name: 'Test throw', type: 'grab', group: 'throw', strength: 'medium', input: { motion: 'none', buttons: ['lp', 'lk'] }, chainStep: null,
      startup: 5, active: 1, recovery: 24, hits: [], cancels: [],
      grab: { rangeTmm: 7000, damage: 100, holdTicks: 20, throw: { vx: 500, vy: 700 } },
    }),
    testMove({
      id: 't-beam', name: 'Test beam', type: 'beam', group: 'hyper', strength: 'hyper', input: { motion: 'qcf-qcf', buttons: ['lp'] }, chainStep: null,
      startup: 8, active: 50, recovery: 30, freezeTicks: 30, meterCost: 1000, hits: [], cancels: [],
      beam: {
        box: { x: 5000, y: 8000, w: 60000, h: 5000, reach: 2 }, hitEveryTicks: 3,
        hit: { damage: 22, hitStun: 12, blockStun: 10, push: 60, launch: null, knockdown: false },
      },
    }),
  ];
}

export function testFighter(id: string, overrides: Partial<FighterDef> = {}): FighterDef {
  return {
    id, name: id, species: 'fox', bodyType: 'normal', bodyPlan: 'biped', styleId: 'brawler', health: 1000,
    boxes: {
      stand: { w: 5000, h: 17000 }, crouch: { w: 5000, h: 10500 }, air: { w: 5000, h: 12000 }, push: { w: 4500 },
    },
    ...overrides,
  };
}

export function testBundle(overrides: Partial<ContentBundle> = {}): ContentBundle {
  const moves = overrides.moves ?? testMoves();
  return {
    rules: testRules(),
    moves,
    styles: [{ id: 'brawler', name: 'Brawler', moves: moves.map((m) => m.id) }],
    fighters: [testFighter('fox'), testFighter('dummy')],
    ...overrides,
  };
}

/** One move for each rule of the body plans (task 0402). The buttons do not collide with `testMoves`. */
export function planMoves(): Move[] {
  const special = { group: 'special', strength: 'special', chainStep: null, cancels: [] } as const;
  const grabs = { ...special, cancels: [], type: 'grab', active: 1, hits: [] } as const;
  return [
    // The devour. It comes before the moves of its two buttons. No easy chord has these two buttons.
    testMove({
      ...grabs, id: 'p-devour', name: 'Plan devour', hits: [], cancels: [], input: { motion: 'none', buttons: ['mp', 'hk'] }, startup: 6, recovery: 20,
      grab: {
        rangeTmm: 8000, damage: 0, holdTicks: 40, attackerWaits: true, hide: true, pull: { ticks: 2, x: 0, y: 0 },
        holdHits: { count: 5, firstTick: 8, gapTicks: 8, damage: 15 }, throw: { vx: 700, vy: 900 },
      },
    }),
    // The grab at range with a pull, then a throw.
    testMove({
      ...grabs, id: 'p-reach', name: 'Plan reach', hits: [], cancels: [], input: { motion: 'none', buttons: ['mp'] }, startup: 8, recovery: 24,
      grab: {
        nearTmm: 5000, rangeTmm: 30000, damage: 40, holdTicks: 12, attackerWaits: true,
        pull: { ticks: 6, x: 6000, y: 0 }, throw: { vx: 400, vy: 800 },
      },
    }),
    // A grab of a target in the air, then a slam.
    testMove({
      ...grabs, id: 'p-air-reach', name: 'Plan air reach', hits: [], cancels: [], input: { motion: 'none', buttons: ['mk'] }, startup: 6, recovery: 24,
      grab: {
        rangeTmm: 20000, height: { y: 4000, h: 12000 }, targets: 'air', damage: 30, holdTicks: 8, attackerWaits: true,
        pull: { ticks: 4, x: 5000, y: 9000 }, slam: { vx: 100, speedDown: 1500, bounceSpeed: 1200 },
      },
    }),
    // A hold with hits on every target, then a release.
    testMove({
      ...grabs, id: 'p-snare', name: 'Plan snare', hits: [], cancels: [], input: { motion: 'none', buttons: ['hk'] }, startup: 7, recovery: 10,
      grab: {
        rangeTmm: 20000, height: { y: 0, h: 20000 }, targets: 'both', damage: 20, holdTicks: 30, attackerWaits: true,
        pull: { ticks: 6, x: 6000, y: 0 }, holdHits: { count: 4, firstTick: 8, gapTicks: 5, damage: 10 }, release: { stunTicks: 20 },
      },
    }),
    // The pounce: a rush from a run. Its hit starts a hold with hits, then a pin.
    testMove({
      ...special, id: 'p-pounce', name: 'Plan pounce', cancels: [], type: 'rush', onlyFrom: 'run', input: { motion: 'none', buttons: ['lk'] },
      startup: 6, active: 10, recovery: 18,
      hits: [testHit({ fromFrame: 7, toFrame: 16, damage: 50, push: 0, grabs: true })],
      selfMotion: [{ fromFrame: 1, toFrame: 16, vx: 900, vy: 0 }],
      grab: {
        damage: 0, holdTicks: 26, attackerWaits: true, pull: { ticks: 3, x: 3000, y: 0 },
        holdHits: { count: 3, firstTick: 6, gapTicks: 8, damage: 20 }, pin: {},
      },
    }),
    // The standing normal of the pounce button, and a normal of the run.
    testMove({ id: 'p-low', name: 'Plan low kick', input: { motion: 'none', buttons: ['lk'] }, chainStep: 2 }),
    testMove({ id: 'p-run-hook', name: 'Plan run hook', onlyFrom: 'run', input: { motion: 'none', buttons: ['hp'] }, chainStep: 6, cancels: [] }),
    // A two-button throw of the run.
    testMove({
      ...grabs, id: 'p-run-toss', name: 'Plan run toss', hits: [], cancels: [], group: 'throw', onlyFrom: 'run', input: { motion: 'none', buttons: ['lp', 'mp'] },
      startup: 5, recovery: 24, grab: { rangeTmm: 9000, damage: 60, holdTicks: 10, throw: { vx: 300, vy: 600 } },
    }),
  ];
}

/** The test bundle with `planMoves`. The fox runs, and the dummy dashes. */
export function planBundle(change: (m: Move) => Move = (m) => m): ContentBundle {
  return testBundle({
    moves: [...testMoves(), ...planMoves()].map(change),
    fighters: [testFighter('fox', { movement: { run: { jumpSpeedX: 900 } } }), testFighter('dummy')],
  });
}

/**
 * One move for each new rule of the roster styles (docs/styles/CORE-RULES.md), and one for each data shape that only
 * those styles use. The inputs do not collide with `testMoves`.
 */
export function rosterMoves(): Move[] {
  const special = { group: 'special', strength: 'special', chainStep: null } as const;
  const grab = { ...special, type: 'grab', active: 1 } as const;
  return [
    // Move armor on the ground. The window ends before the hit. A light hit is not in the list.
    testMove({
      id: 'r-brace', name: 'Roster brace', group: 'command', strength: 'heavy', input: { motion: 'none', buttons: ['mp'] }, chainStep: null,
      startup: 14, active: 4, recovery: 20, cancels: [{ into: 'command', on: ['whiff', 'hit'], fromFrame: 5, toFrame: 38 }],
      hits: [testHit({ fromFrame: 15, toFrame: 18, box: { x: 0, y: 6000, w: 12000, h: 6000, reach: 0 }, damage: 90, hitStun: 22, push: 300 })],
      armor: { fromFrame: 5, toFrame: 10, hits: 1, strengths: ['medium', 'heavy', 'special'] },
    }),
    // Move armor in the air.
    testMove({
      id: 'r-air-brace', name: 'Roster air brace', group: 'command', strength: 'heavy', stance: 'air', input: { motion: 'none', buttons: ['mp'] }, chainStep: null,
      startup: 14, active: 6, recovery: 6, endsOnLanding: true, cancels: [],
      hits: [testHit({ fromFrame: 15, toFrame: 20, box: { x: 0, y: 0, w: 1000, h: 1000, reach: 0 } })],
      armor: { fromFrame: 1, toFrame: 40, hits: 2, strengths: ['heavy'] },
    }),
    // A grab in the group "special".
    testMove({
      ...grab, id: 'r-clinch', name: 'Roster clinch', input: { motion: 'qcf', buttons: ['mp'] }, startup: 5, recovery: 36, hits: [], cancels: [],
      grab: { rangeTmm: 11000, damage: 160, holdTicks: 40, attackerWaits: true, throw: { vx: 150, vy: 600 } },
    }),
    // A running grab.
    testMove({
      ...grab, id: 'r-scoop', name: 'Roster scoop', input: { motion: 'qcf', buttons: ['mk'] }, startup: 14, recovery: 32, hits: [], cancels: [],
      selfMotion: [{ fromFrame: 3, toFrame: 14, vx: 900, vy: 0 }],
      grab: { rangeTmm: 8500, damage: 120, holdTicks: 30, attackerWaits: true, throw: { vx: 200, vy: 700 } },
    }),
    // A grab from the floor that takes only targets in the air.
    testMove({
      ...grab, id: 'r-catch', name: 'Roster catch', input: { motion: 'rise', buttons: ['mp'] }, startup: 7, recovery: 30, hits: [], cancels: [],
      grab: {
        rangeTmm: 12000, height: { y: 6000, h: 18000 }, targets: 'air', damage: 110, holdTicks: 16, attackerWaits: true,
        pull: { ticks: 4, x: 5000, y: 14000 }, slam: { vx: 100, speedDown: 1700, bounceSpeed: 1100 },
      },
    }),
    // A grab in the air.
    testMove({
      ...grab, id: 'r-sky-lock', name: 'Roster sky lock', stance: 'air', input: { motion: 'qcf', buttons: ['mp'] }, startup: 6, recovery: 16,
      endsOnLanding: true, hits: [], cancels: [],
      grab: {
        rangeTmm: 9500, height: { y: -6000, h: 22000 }, targets: 'air', damage: 120, holdTicks: 10, attackerWaits: true,
        pull: { ticks: 2, x: 5000, y: 0 }, slam: { vx: 100, speedDown: 1800, bounceSpeed: 1000 },
      },
    }),
    // A grab in the group "hyper", for the ground and the air, with move armor from its first frame.
    testMove({
      ...grab, id: 'r-crush', name: 'Roster crush', group: 'hyper', strength: 'hyper', input: { motion: 'qcf-qcf', buttons: ['mp'] },
      startup: 3, recovery: 44, freezeTicks: 30, meterCost: 1000, hits: [], cancels: [],
      armor: { fromFrame: 1, toFrame: 4, hits: 2, strengths: ['light', 'medium', 'heavy', 'special'] },
      grab: {
        rangeTmm: 13000, reach: 2, height: { y: 0, h: 22000 }, targets: 'both', damage: 160, holdTicks: 60, attackerWaits: true,
        pull: { ticks: 4, x: 5500, y: 0 }, holdHits: { count: 6, firstTick: 8, gapTicks: 8, damage: 40 }, slam: { vx: 0, speedDown: 1900, bounceSpeed: 900 },
      },
    }),
    // A beam in the group "special".
    testMove({
      ...special, id: 'r-ray', name: 'Roster ray', type: 'beam', input: { motion: 'qcf', buttons: ['hp'] }, startup: 10, active: 12, recovery: 24, hits: [],
      cancels: [{ into: 'hyper', on: ['hit', 'guard'], fromFrame: 11, toFrame: 30 }],
      beam: {
        box: { x: 3000, y: 8000, w: 40000, h: 5000, reach: 0 }, hitEveryTicks: 4,
        hit: { damage: 20, hitStun: 16, blockStun: 12, push: 60, launch: null, knockdown: false },
      },
    }),
    // A special with the strength "light".
    testMove({
      ...special, id: 'r-flurry', name: 'Roster flurry', strength: 'light', input: { motion: 'qcf', buttons: ['hk'] }, startup: 6, active: 3, recovery: 14,
      hits: [testHit({ fromFrame: 7, toFrame: 9, damage: 20 })], cancels: [{ into: 'hyper', on: ['hit', 'guard'], fromFrame: 7, toFrame: 17 }],
    }),
  ];
}

/** The test bundle with `rosterMoves`, for bodies that have no armor of their own. `change` can change a move. */
export function rosterBundle(change: (m: Move) => Move = (m) => m, fighters?: ContentBundle['fighters']): ContentBundle {
  return testBundle({ moves: [...testMoves(), ...rosterMoves()].map(change), ...(fighters ? { fighters } : {}) });
}

/**
 * One move for each of the rules 3 to 7 (docs/styles/CORE-RULES.md): a move with no hit, the warp, the air recovery and the
 * shot at an angle. The inputs do not collide with `testMoves`.
 */
export function mobileMoves(): Move[] {
  const special = { group: 'special', strength: 'special', chainStep: null, hits: [], cancels: [] } satisfies Partial<Move>;
  const step = { ...special, type: 'self', startup: 8, active: 1, recovery: 10, safe: [{ fromFrame: 5, toFrame: 11, against: 'all' }] } satisfies Partial<Move>;
  const airNormal = { stance: 'air', strength: 'medium', startup: 4, active: 6, recovery: 5, endsOnLanding: true, airRecovery: 8 } as const;
  const airBox: Box = { x: 1000, y: 2000, w: 6000, h: 5000, reach: 0 };
  const shotHit: NonNullable<TestMoveValues['projectile']>['hit'] = {
    box: { x: -1000, y: -1000, w: 2000, h: 2000, reach: 0 }, damage: 30, hitStun: 14, blockStun: 10, push: 160, launch: null, knockdown: false,
  };
  return [
    // The warp: on the floor with a turn, up into the air, and in the air.
    testMove({ ...step, id: 'm-slip', name: 'Mobile slip', input: { motion: 'qcb', buttons: ['lp'] }, warp: { frame: 9, x: 22000, y: 0, turn: true } }),
    testMove({ ...step, id: 'm-rise', name: 'Mobile rise', input: { motion: 'qcb', buttons: ['mp'] }, warp: { frame: 9, x: 11000, y: 17000, turn: false } }),
    testMove({
      ...step, id: 'm-air-slip', name: 'Mobile air slip', stance: 'air', input: { motion: 'qcb', buttons: ['lp'] }, recovery: 5, endsOnLanding: true,
      safe: [], warp: { frame: 9, x: 8000, y: 3000, turn: false },
    }),
    // A move with no hit that only moves its fighter.
    testMove({
      ...step, id: 'm-glide', name: 'Mobile glide', input: { motion: 'qcf', buttons: ['mk'] }, safe: [], selfMotion: [{ fromFrame: 3, toFrame: 9, vx: 700, vy: 0 }],
    }),
    // Two air normals with an air recovery, in the order of the chain.
    testMove({
      ...airNormal, id: 'm-swipe', name: 'Mobile swipe', input: { motion: 'none', buttons: ['mp'] }, chainStep: 3,
      hits: [testHit({ fromFrame: 5, toFrame: 10, box: airBox })], cancels: [{ into: 'chain', on: ['hit', 'guard'], fromFrame: 5, toFrame: 18 }],
    }),
    testMove({
      ...airNormal, id: 'm-heel', name: 'Mobile heel', input: { motion: 'none', buttons: ['mk'] }, chainStep: 4,
      hits: [testHit({ fromFrame: 5, toFrame: 10, box: airBox })], cancels: [],
    }),
    // The shots: down from the floor, up from the floor, and down from the air.
    testMove({
      ...special, id: 'm-drop', name: 'Mobile drop', type: 'projectile', input: { motion: 'qcf', buttons: ['mp'] }, startup: 8, active: 1, recovery: 20,
      projectile: { offset: { x: 4000, y: 16000 }, speed: 500, speedY: -600, lifeTicks: 60, max: 1, hit: shotHit },
    }),
    testMove({
      ...special, id: 'm-climb', name: 'Mobile climb', type: 'projectile', input: { motion: 'qcf', buttons: ['hp'] }, startup: 8, active: 1, recovery: 20,
      projectile: { offset: { x: 4000, y: 500 }, speed: 500, speedY: 400, lifeTicks: 50, max: 1, hit: shotHit },
    }),
    testMove({
      ...special, id: 'm-dart', name: 'Mobile dart', type: 'projectile', stance: 'air', input: { motion: 'qcf', buttons: ['lp'] },
      startup: 8, active: 1, recovery: 6, endsOnLanding: true, airRecovery: 10,
      projectile: { offset: { x: 4000, y: 6000 }, speed: 700, speedY: -700, lifeTicks: 40, max: 1, hit: shotHit },
    }),
  ];
}

/** The test bundle with `mobileMoves`. The fox has the air dash of rule 6, and the dummy has none. `change` can change a move. */
export function mobileBundle(change: (m: Move) => Move = (m) => m, fighters?: ContentBundle['fighters']): ContentBundle {
  return testBundle({
    moves: [...testMoves(), ...mobileMoves()].map(change),
    fighters: fighters ?? [testFighter('fox', { movement: { airDash: { speed: 1100, backSpeed: 950, ticks: 9, max: 2 } } }), testFighter('dummy')],
  });
}

/**
 * Moves with a buff (docs/styles/CORE-RULES.md, rules 8 and 9): one for each start of a buff and each type that can give one, and
 * the flight. The inputs do not collide with `testMoves` and `mobileMoves`.
 */
export function buffMoves(): Move[] {
  const special = { group: 'special', strength: 'special', chainStep: null, hits: [], cancels: [] } satisfies Partial<Move>;
  const flight = { speedX: 420, speedY: 320, maxYTmm: 22000 };
  return [
    // A move with no hit and only a buff.
    testMove({
      ...special, id: 'b-focus', name: 'Buff focus', type: 'self', input: { motion: 'qcf', buttons: ['hk'] }, startup: 6, active: 2, recovery: 8,
      buff: { on: 'active', ticks: 60, damagePermille: 1200, speedPermille: 1100 },
    }),
    // Two hits. The first one with no guard starts the buff.
    testMove({
      ...special, id: 'b-fang', name: 'Buff fang', input: { motion: 'qcb', buttons: ['hp'] }, startup: 6, active: 8, recovery: 12,
      hits: [testHit({ fromFrame: 7, toFrame: 8, damage: 50, push: 0 }), testHit({ fromFrame: 13, toFrame: 14, damage: 50, push: 0 })],
      buff: { on: 'hit', ticks: 90, damagePermille: 1200 },
    }),
    testMove({
      ...special, id: 'b-dart', name: 'Buff dart', type: 'projectile', input: { motion: 'qcb', buttons: ['mk'] }, startup: 6, active: 1, recovery: 4,
      projectile: {
        offset: { x: 4000, y: 10000 }, speed: 500, lifeTicks: 90, max: 1,
        hit: { box: { x: -1000, y: -1000, w: 2000, h: 2000, reach: 0 }, damage: 50, hitStun: 20, blockStun: 12, push: 100, launch: null, knockdown: false },
      },
      buff: { on: 'hit', ticks: 90, damagePermille: 1200 },
    }),
    testMove({
      ...special, id: 'b-ray', name: 'Buff ray', type: 'beam', input: { motion: 'qcb', buttons: ['hk'] }, startup: 6, active: 12, recovery: 10,
      beam: { box: { x: 3000, y: 8000, w: 30000, h: 5000, reach: 0 }, hitEveryTicks: 4, hit: { damage: 50, hitStun: 16, blockStun: 12, push: 0, launch: null, knockdown: false } },
      buff: { on: 'hit', ticks: 90, damagePermille: 1200 },
    }),
    // The buff starts with the hold, and its hold hits use it.
    testMove({
      ...special, id: 'b-clinch', name: 'Buff clinch', type: 'grab', input: { motion: 'none', buttons: ['lk', 'mk'] }, startup: 5, active: 1, recovery: 20,
      grab: {
        rangeTmm: 9000, damage: 50, holdTicks: 30, attackerWaits: true, holdHits: { count: 2, firstTick: 10, gapTicks: 10, damage: 50 },
        throw: { vx: 300, vy: 600 },
      },
      buff: { on: 'hold', ticks: 80, damagePermille: 1200 },
    }),
    // The flight.
    testMove({
      ...special, id: 'b-soar', name: 'Buff soar', type: 'self', input: { motion: 'rise', buttons: ['mk'] }, startup: 10, active: 1, recovery: 8,
      selfMotion: [{ fromFrame: 3, toFrame: 3, vx: 0, vy: 650 }], buff: { on: 'active', ticks: 180, flight },
    }),
    // A plain buff in the air, so it can replace a flight.
    testMove({
      ...special, id: 'b-air-focus', name: 'Buff air focus', type: 'self', stance: 'air', input: { motion: 'qcf', buttons: ['hk'] },
      startup: 4, active: 1, recovery: 4, endsOnLanding: true, airRecovery: 4, buff: { on: 'active', ticks: 60, damagePermille: 1200 },
    }),
    // An air special that moves its fighter forward and down.
    testMove({
      ...special, id: 'b-swoop', name: 'Buff swoop', type: 'self', stance: 'air', input: { motion: 'qcf', buttons: ['lk'] },
      startup: 4, active: 6, recovery: 4, endsOnLanding: true, airRecovery: 6, selfMotion: [{ fromFrame: 5, toFrame: 10, vx: 500, vy: -300 }],
    }),
  ];
}

/**
 * The test bundle with `mobileMoves` and `buffMoves`. Each air move with no air recovery gets one, because the style has a
 * flight. The fox has an air dash. `change` can change a move.
 */
export function buffBundle(change: (m: Move) => Move = (m) => m, fighters?: ContentBundle['fighters']): ContentBundle {
  const withRecovery = (m: Move): Move => (m.stance === 'air' ? { ...m, airRecovery: m.airRecovery ?? 8 } : m);
  return testBundle({
    moves: [...testMoves(), ...mobileMoves(), ...buffMoves()].map(withRecovery).map(change),
    fighters: fighters ?? mobileBundle().fighters,
  });
}

/**
 * Moves with a drain or a borrow (docs/styles/CORE-RULES.md, rules 10 and 11): one drain for each type that hits, and three moves
 * that borrow. The inputs do not collide with `testMoves`.
 */
export function leechMoves(): Move[] {
  const special = { group: 'special', strength: 'special', chainStep: null, hits: [], cancels: [] } satisfies Partial<Move>;
  const bite = testHit({ fromFrame: 7, toFrame: 9, damage: 30, hitStun: 20, push: 0, grabs: true });
  const hold = {
    damage: 0, holdTicks: 30, attackerWaits: true, holdHits: { count: 2, firstTick: 10, gapTicks: 10, damage: 20 }, throw: { vx: 300, vy: 700 },
  } satisfies Move['grab'];
  const borrows = { ...special, type: 'rush', startup: 6, active: 3, recovery: 14, hits: [bite], grab: hold } satisfies Partial<Move>;
  return [
    // A health drain, and a meter drain. The chain of `t-jab` cancels into them.
    testMove({
      ...special, id: 'd-sip', name: 'Drain sip', input: { motion: 'qcf', buttons: ['hp'] }, startup: 6, active: 3, recovery: 12,
      hits: [testHit({ fromFrame: 7, toFrame: 9, damage: 40, push: 0 })], drain: { healPermille: 300 },
    }),
    testMove({
      ...special, id: 'd-pick', name: 'Drain pick', input: { motion: 'qcf', buttons: ['hk'] }, startup: 6, active: 3, recovery: 12,
      hits: [testHit({ fromFrame: 7, toFrame: 9, damage: 60, push: 0 })], drain: { meter: 200 },
    }),
    // Both drains in one move.
    testMove({
      ...special, id: 'd-gorge', name: 'Drain gorge', input: { motion: 'qcf', buttons: ['mp'] }, startup: 6, active: 3, recovery: 12,
      hits: [testHit({ fromFrame: 7, toFrame: 9, damage: 100, push: 0 })], drain: { healPermille: 500, meter: 50 },
    }),
    testMove({
      ...special, id: 'd-spit', name: 'Drain spit', type: 'projectile', input: { motion: 'qcf', buttons: ['mk'] }, startup: 6, active: 1, recovery: 4,
      projectile: {
        offset: { x: 4000, y: 10000 }, speed: 500, lifeTicks: 90, max: 1,
        hit: { box: { x: -1000, y: -1000, w: 2000, h: 2000, reach: 0 }, damage: 50, hitStun: 20, blockStun: 12, push: 100, launch: null, knockdown: false },
      },
      drain: { healPermille: 200, meter: 70 },
    }),
    testMove({
      ...special, id: 'd-ray', name: 'Drain ray', type: 'beam', input: { motion: 'qcb', buttons: ['hk'] }, startup: 6, active: 12, recovery: 10,
      beam: { box: { x: 3000, y: 8000, w: 30000, h: 5000, reach: 0 }, hitEveryTicks: 4, hit: { damage: 50, hitStun: 16, blockStun: 12, push: 0, launch: null, knockdown: false } },
      drain: { healPermille: 200, meter: 10 },
    }),
    // A grab with a hit for its connection and three hits in its hold.
    testMove({
      ...special, id: 'd-shake', name: 'Drain shake', type: 'grab', group: 'throw', strength: 'medium', input: { motion: 'none', buttons: ['lk', 'mk'] },
      startup: 5, active: 1, recovery: 24,
      grab: {
        rangeTmm: 7500, damage: 40, holdTicks: 30, attackerWaits: true, holdHits: { count: 3, firstTick: 8, gapTicks: 8, damage: 20 },
        throw: { vx: 450, vy: 750 },
      },
      drain: { meter: 30 },
    }),
    // An air normal that drains.
    testMove({
      id: 'd-peck', name: 'Drain peck', stance: 'air', input: { motion: 'none', buttons: ['mp'] }, chainStep: 3, startup: 4, active: 6, recovery: 4,
      endsOnLanding: true, cancels: [], hits: [testHit({ fromFrame: 5, toFrame: 10, box: { x: 1000, y: 0, w: 6000, h: 7000, reach: 0 }, damage: 50 })],
      drain: { healPermille: 400 },
    }),
    // On hit, grab: the hold starts the borrow. One move for each slot.
    testMove({ ...borrows, id: 'w-light', name: 'Borrow light', input: { motion: 'rise', buttons: ['lk'] }, buff: { on: 'hold', ticks: 240, borrow: { slot: 0 } }, drain: { meter: 40 } }),
    testMove({ ...borrows, id: 'w-medium', name: 'Borrow medium', input: { motion: 'rise', buttons: ['mk'] }, buff: { on: 'hold', ticks: 300, borrow: { slot: 1 } } }),
    testMove({ ...borrows, id: 'w-heavy', name: 'Borrow heavy', input: { motion: 'rise', buttons: ['hk'] }, buff: { on: 'hold', ticks: 360, borrow: { slot: 2 } } }),
    // A plain strike that borrows on its hit.
    testMove({
      ...special, id: 'w-nick', name: 'Borrow nick', input: { motion: 'qcb', buttons: ['mk'] }, startup: 6, active: 3, recovery: 10,
      hits: [testHit({ fromFrame: 7, toFrame: 9, damage: 40, push: 0 })], buff: { on: 'hit', ticks: 200, borrow: { slot: 0 } },
    }),
    // A plain buff, to replace a borrow and to be replaced.
    testMove({
      ...special, id: 'd-focus', name: 'Drain focus', type: 'self', input: { motion: 'qcb', buttons: ['mp'] }, startup: 6, active: 2, recovery: 8,
      buff: { on: 'active', ticks: 60, damagePermille: 1200 },
    }),
  ];
}

/** The moves of the style `lender`. It lends a shot, a strike with armor and a grab, so each slot shows another rule. */
export function lentMoves(): Move[] {
  const special = { group: 'special', strength: 'special', chainStep: null, hits: [], cancels: [] } satisfies Partial<Move>;
  return [
    testMove({
      ...special, id: 'l-shot', name: 'Lent shot', type: 'projectile', input: { motion: 'qcb', buttons: ['lp'] }, startup: 8, active: 1, recovery: 20,
      cancels: [{ into: 'hyper', on: ['whiff', 'hit', 'guard'], fromFrame: 9, toFrame: 29 }],
      projectile: {
        offset: { x: 4000, y: 10000 }, speed: 500, lifeTicks: 90, max: 1,
        hit: { box: { x: -1000, y: -1000, w: 2000, h: 2000, reach: 0 }, damage: 60, hitStun: 20, blockStun: 12, push: 100, launch: null, knockdown: false },
      },
    }),
    testMove({
      ...special, id: 'l-ram', name: 'Lent ram', type: 'rush', input: { motion: 'qcb', buttons: ['mp'] }, startup: 10, active: 4, recovery: 16,
      hits: [testHit({ fromFrame: 11, toFrame: 14, damage: 70 })], armor: { fromFrame: 1, toFrame: 14, hits: 1, strengths: ['light', 'heavy'] },
    }),
    testMove({
      ...special, id: 'l-clinch', name: 'Lent clinch', type: 'grab', input: { motion: 'qcb', buttons: ['hp'] }, startup: 5, active: 1, recovery: 24,
      grab: { rangeTmm: 9000, damage: 80, holdTicks: 20, throw: { vx: 400, vy: 700 } },
    }),
  ];
}

/**
 * The test bundle with the style `brawler` (`testMoves` and `leechMoves`), which lends `d-pick` three times, and the styles
 * `lender` (`lentMoves`) and `plain` (`t-air`), which lends nothing. The fox has the style `brawler`, and the dummy has `lender`.
 */
export function leechBundle(change: (m: Move) => Move = (m) => m, fighters?: ContentBundle['fighters']): ContentBundle {
  const own = [...testMoves(), ...leechMoves()];
  return testBundle({
    moves: [...own, ...lentMoves()].map(change),
    styles: [
      { id: 'plain', name: 'Plain', moves: ['t-air'] },
      { id: 'brawler', name: 'Brawler', moves: own.map((m) => m.id), lends: ['d-pick', 'd-pick', 'd-pick'] },
      { id: 'lender', name: 'Lender', moves: ['t-beam', ...lentMoves().map((m) => m.id)], lends: ['l-shot', 'l-ram', 'l-clinch'] },
    ],
    fighters: fighters ?? [testFighter('fox'), testFighter('dummy', { styleId: 'lender' })],
  });
}

/**
 * The moves for rule 2 (docs/styles/CORE-RULES.md), the motion `full`: a grab, a strike and a move in the air. `c-poke` has a
 * QCF and `c-sweep` a QCB, with the button of the grab, so they show which motion wins.
 */
export function circleMoves(): Move[] {
  const special = { group: 'special', strength: 'special', chainStep: null, cancels: [] } satisfies Partial<Move>;
  return [
    testMove({
      ...special, id: 'c-drop', name: 'Circle drop', type: 'grab', input: { motion: 'full', buttons: ['mp'] }, startup: 5, active: 1, recovery: 30, hits: [],
      grab: { rangeTmm: 11000, damage: 100, holdTicks: 20, attackerWaits: true, throw: { vx: 150, vy: 600 } },
    }),
    testMove({
      ...special, id: 'c-whirl', name: 'Circle whirl', input: { motion: 'full', buttons: ['mk'] }, startup: 6, active: 3, recovery: 12,
      hits: [testHit({ fromFrame: 7, toFrame: 9, damage: 60, hitStun: 20 })],
    }),
    testMove({
      ...special, id: 'c-air-whirl', name: 'Circle air whirl', stance: 'air', input: { motion: 'full', buttons: ['mk'] }, startup: 5, active: 6, recovery: 5,
      endsOnLanding: true, hits: [testHit({ fromFrame: 6, toFrame: 11, box: { x: 0, y: 0, w: 6000, h: 6000, reach: 0 } })],
    }),
    testMove({
      ...special, id: 'c-poke', name: 'Circle poke', input: { motion: 'qcf', buttons: ['mp'] }, startup: 6, active: 3, recovery: 12,
      hits: [testHit({ fromFrame: 7, toFrame: 9 })],
    }),
    testMove({
      ...special, id: 'c-sweep', name: 'Circle sweep', input: { motion: 'qcb', buttons: ['mp'] }, startup: 6, active: 3, recovery: 12,
      hits: [testHit({ fromFrame: 7, toFrame: 9 })],
    }),
  ];
}

/** The test bundle with `circleMoves`. The style lists the moves with the full turn first. */
export function circleBundle(fighters?: ContentBundle['fighters']): ContentBundle {
  return testBundle({ moves: [...testMoves(), ...circleMoves()], ...(fighters ? { fighters } : {}) });
}

/**
 * The hypers with one QCF and two buttons (GDD, section 7: "The input of a hyper"), and the moves that their tests need.
 * `h-quick` is a special that is short, and `h-poke` is a normal that cancels into a special and not into a hyper.
 */
export function hyperMoves(): Move[] {
  const hyper = { group: 'hyper', strength: 'hyper', chainStep: null, cancels: [], freezeTicks: 30, meterCost: 1000 } satisfies Partial<Move>;
  const special = { group: 'special', strength: 'special', chainStep: null } satisfies Partial<Move>;
  return [
    testMove({ ...hyper, id: 'h-strike', name: 'Hyper strike', hyperKind: 'martial', input: { motion: 'qcf', buttons: ['lp', 'mp'] } }),
    testMove({
      ...hyper, id: 'h-grab', name: 'Hyper grab', hyperKind: 'grab', type: 'grab', input: { motion: 'qcf', buttons: ['lk', 'mk'] }, active: 1, hits: [],
      grab: { rangeTmm: 9000, reach: 2, damage: 100, holdTicks: 20, attackerWaits: true, throw: { vx: 300, vy: 700 } },
    }),
    testMove({ ...hyper, id: 'h-strong', name: 'Hyper strong', input: { motion: 'qcf', buttons: ['hp', 'hk'] }, freezeTicks: 45, meterCost: 2000 }),
    testMove({ ...special, id: 'h-palm', name: 'Hyper palm', input: { motion: 'qcf', buttons: ['mp'] }, cancels: [] }),
    testMove({ ...special, id: 'h-quick', name: 'Hyper quick', input: { motion: 'qcf', buttons: ['hk'] }, cancels: [] }),
    testMove({
      id: 'h-poke', name: 'Hyper poke', input: { motion: 'none', buttons: ['hk'] }, chainStep: 6,
      cancels: [{ into: 'special', on: ['hit'], fromFrame: 5, toFrame: 14 }],
    }),
  ];
}

/** The test bundle with `hyperMoves`. `more` are moves of one test. */
export function hyperBundle(more: readonly Move[] = [], fighters?: ContentBundle['fighters']): ContentBundle {
  return testBundle({ moves: [...testMoves(), ...hyperMoves(), ...more], ...(fighters ? { fighters } : {}) });
}

/**
 * The moves for the contact of a hyper (GDD, section 7: "The contact of a hyper"): a beatdown, a run with two hit windows, and a
 * grab that runs. The inputs do not collide with `testMoves`.
 */
export function contactMoves(): Move[] {
  const special = { group: 'special', strength: 'special', chainStep: null, cancels: [] } satisfies Partial<Move>;
  return [
    testMove({
      ...special, id: 'k-beat', name: 'Contact beatdown', type: 'rush', group: 'hyper', strength: 'hyper', hyperKind: 'beatdown', endsOnGuard: true,
      input: { motion: 'qcf', buttons: ['lp', 'mp'] }, freezeTicks: 30, meterCost: 1000, startup: 8, active: 20, recovery: 30,
      hits: [testHit({ fromFrame: 9, toFrame: 28, damage: 50, hitStun: 30, blockStun: 22, push: 0, grabs: true })],
      selfMotion: [{ fromFrame: 9, toFrame: 28, vx: 1000, vy: 0 }],
      grab: { reach: 2, damage: 0, holdTicks: 30, attackerWaits: true, holdHits: { count: 4, firstTick: 5, gapTicks: 5, damage: 40 }, throw: { vx: 500, vy: 1000 } },
    }),
    // The second window has the last active frame, so a guard of the first one must close it.
    testMove({
      ...special, id: 'k-run', name: 'Contact run', type: 'rush', endsOnGuard: true, input: { motion: 'qcf', buttons: ['mp'] }, startup: 8, active: 20, recovery: 30,
      hits: [
        testHit({ fromFrame: 9, toFrame: 20, damage: 50, hitStun: 30, blockStun: 22, push: 0 }),
        testHit({ fromFrame: 21, toFrame: 28, damage: 50, hitStun: 30, blockStun: 22, push: 0 }),
      ],
      selfMotion: [{ fromFrame: 9, toFrame: 28, vx: 1000, vy: 0 }],
      cancels: [{ into: 'hyper', on: ['guard'], fromFrame: 9, toFrame: 40 }],
    }),
    testMove({
      ...special, id: 'k-dive', name: 'Contact dive', type: 'grab', input: { motion: 'qcf', buttons: ['mk'] }, startup: 6, active: 12, recovery: 30, hits: [],
      selfMotion: [{ fromFrame: 7, toFrame: 18, vx: 1000, vy: 0 }],
      grab: { rangeTmm: 8000, damage: 60, holdTicks: 20, attackerWaits: true, throw: { vx: 300, vy: 700 } },
    }),
  ];
}

/** The test bundle with `contactMoves`. `change` can change a move. */
export function contactBundle(change: (m: Move) => Move = (m) => m, fighters?: ContentBundle['fighters']): ContentBundle {
  return testBundle({ moves: [...testMoves(), ...contactMoves()].map(change), ...(fighters ? { fighters } : {}) });
}

/**
 * The moves for a series and a volley (GDD, section 7: "The series and the volley"): two strikes, a leap and a strike after its landing, a
 * beam and a strike, and a shot with five objects. Each part has the name and the input of its head. The inputs do not collide
 * with `testMoves`.
 */
export function seriesMoves(): Move[] {
  const hyper = { group: 'hyper', strength: 'hyper', chainStep: null, cancels: [] } satisfies Partial<Move>;
  const part = { ...hyper, onlyFrom: 'link' } satisfies Partial<Move>;
  const chop = { name: 'Series chop', input: { motion: 'qcf', buttons: ['lp', 'mp'] } } satisfies Partial<Move>;
  const leap = { name: 'Series leap', input: { motion: 'qcf', buttons: ['lk', 'mk'] } } satisfies Partial<Move>;
  const ray = { name: 'Series ray', input: { motion: 'qcf', buttons: ['hp', 'hk'] } } satisfies Partial<Move>;
  return [
    testMove({
      ...hyper, ...chop, id: 's-chop', hyperKind: 'martial', freezeTicks: 30, meterCost: 1000, startup: 5, active: 3, recovery: 4,
      hits: [testHit({ fromFrame: 6, toFrame: 8, damage: 80, hitStun: 40, push: 0 })], link: { to: 's-chop-2' },
    }),
    testMove({
      ...part, ...chop, id: 's-chop-2', startup: 2, active: 3, recovery: 15,
      hits: [testHit({ fromFrame: 3, toFrame: 5, damage: 100, hitStun: 30, push: 0 })],
    }),
    testMove({
      ...hyper, ...leap, id: 's-leap', hyperKind: 'martial', freezeTicks: 30, meterCost: 1000, startup: 6, active: 6, recovery: 3, endsOnLanding: true,
      hits: [testHit({ fromFrame: 7, toFrame: 12 })], selfMotion: [{ fromFrame: 7, toFrame: 7, vx: 300, vy: 648 }], link: { to: 's-leap-2' },
    }),
    testMove({ ...part, ...leap, id: 's-leap-2', startup: 3, active: 4, recovery: 20, hits: [testHit({ fromFrame: 4, toFrame: 7 })] }),
    testMove({
      ...hyper, ...ray, id: 's-ray', hyperKind: 'martial', type: 'beam', freezeTicks: 45, meterCost: 2000, startup: 8, active: 12, recovery: 1, hits: [],
      beam: {
        box: { x: 3000, y: 6000, w: 40000, h: 5000, reach: 2 }, hitEveryTicks: 3,
        hit: { damage: 20, hitStun: 20, blockStun: 12, push: 0, launch: null, knockdown: false },
      },
      link: { to: 's-ray-2' },
    }),
    testMove({ ...part, ...ray, id: 's-ray-2', startup: 4, active: 3, recovery: 20, hits: [testHit()] }),
    testMove({
      id: 's-volley', name: 'Series volley', type: 'projectile', group: 'special', strength: 'special', input: { motion: 'qcf', buttons: ['mp'] },
      chainStep: null, cancels: [], startup: 6, active: 17, recovery: 10, hits: [],
      projectile: {
        offset: { x: 4000, y: 10000 }, speed: 600, lifeTicks: 60, max: 5, volley: { count: 5, gapTicks: 4 },
        hit: { box: { x: -1000, y: -1000, w: 2000, h: 2000, reach: 0 }, damage: 20, hitStun: 20, blockStun: 12, push: 0, launch: null, knockdown: false },
      },
    }),
  ];
}

/** The test bundle with `seriesMoves`. `change` can change a move. */
export function seriesBundle(change: (m: Move) => Move = (m) => m, fighters?: ContentBundle['fighters']): ContentBundle {
  return testBundle({ moves: [...testMoves(), ...seriesMoves()].map(change), ...(fighters ? { fighters } : {}) });
}

/** Three steps: from 0, 2 and 4 points, with a maximum of 6. A knockdown takes 1 point. Change what the test needs. */
export function testMass(overrides: Partial<FighterMass> = {}): FighterMass {
  return {
    start: 0, max: 6,
    steps: [
      { from: 0, scalePermille: 1000, speedPermille: 1000 },
      { from: 2, scalePermille: 1300, speedPermille: 850 },
      { from: 4, scalePermille: 1600, speedPermille: 700 },
    ],
    loss: { knockdown: 1 },
    ...overrides,
  };
}

/**
 * The moves for the mass (GDD, section 7: "The mass"): a grab and a rush that feed, a move with a step, a move with a cost, and a
 * move with the two. The inputs do not collide with `testMoves`.
 */
export function massMoves(): Move[] {
  const special = { group: 'special', strength: 'special', chainStep: null, cancels: [] } satisfies Partial<Move>;
  return [
    testMove({
      ...special, id: 'g-gulp', name: 'Mass gulp', type: 'grab', input: { motion: 'qcf', buttons: ['mp'] }, startup: 5, active: 1, recovery: 24, hits: [],
      grab: { rangeTmm: 10000, damage: 40, holdTicks: 20, attackerWaits: true, throw: { vx: 300, vy: 700 }, feed: 1 },
    }),
    testMove({
      ...special, id: 'g-lunge', name: 'Mass lunge', type: 'rush', input: { motion: 'qcf', buttons: ['mk'] }, startup: 6, active: 6, recovery: 20,
      hits: [testHit({ fromFrame: 7, toFrame: 12, push: 0, grabs: true })], selfMotion: [{ fromFrame: 7, toFrame: 12, vx: 500, vy: 0 }],
      grab: { damage: 0, holdTicks: 20, attackerWaits: true, throw: { vx: 300, vy: 700 }, feed: 1 },
    }),
    testMove({ ...special, id: 'g-gate', name: 'Mass gate', input: { motion: 'qcb', buttons: ['mp'] }, mass: { minStep: 2 } }),
    testMove({ ...special, id: 'g-cost', name: 'Mass cost', input: { motion: 'qcb', buttons: ['hp'] }, mass: { cost: 1 } }),
    testMove({ ...special, id: 'g-both', name: 'Mass both', input: { motion: 'qcb', buttons: ['hk'] }, mass: { minStep: 2, cost: 1 } }),
  ];
}

/**
 * The test bundle with `massMoves`. The fox has mass data and the style with these moves. The dummy has no mass data, so it has the
 * style `plain` with `testMoves` only. `change` can change a move.
 */
export function massBundle(change: (m: Move) => Move = (m) => m, fighters?: ContentBundle['fighters']): ContentBundle {
  const own = [...testMoves(), ...massMoves()];
  return testBundle({
    moves: own.map(change),
    styles: [
      { id: 'brawler', name: 'Brawler', moves: own.map((m) => m.id) },
      { id: 'plain', name: 'Plain', moves: testMoves().map((m) => m.id) },
    ],
    fighters: fighters ?? [testFighter('fox', { mass: testMass() }), testFighter('dummy', { styleId: 'plain' })],
  });
}

/**
 * The moves with a shot mark (GDD, section 7: "The shot with no object"): one shot, a shot back and then one forward, two shots on the
 * same frames, a shot up, a shot down from the air, and a special. The inputs do not collide with `testMoves`.
 */
export function shotMoves(): Move[] {
  const normal = { cancels: [], startup: 6, active: 2, recovery: 14 } satisfies Partial<Move>;
  const special = { group: 'special', strength: 'special', chainStep: null, cancels: [] } satisfies Partial<Move>;
  // The low edge is under 10000, so the rule of tools/planes-data.ts gives the level "mid".
  const ahead: Box = { x: 1500, y: 9000, w: 14500, h: 3000, reach: 0 };
  const behind: Box = { ...ahead, x: -16000 };
  const shot = { fromFrame: 7, toFrame: 8, level: 'mid', reachDown: 4000 } satisfies Partial<Hit>;
  return [
    testMove({
      ...normal, id: 'f-snap', name: 'Fire snap', strength: 'medium', input: { motion: 'none', buttons: ['mp'] }, chainStep: 3,
      hits: [testHit({ ...shot, box: ahead, shot: 'forward' })],
    }),
    testMove({
      ...normal, id: 'f-twice', name: 'Fire twice', strength: 'medium', input: { motion: 'none', buttons: ['mk'] }, chainStep: 4, active: 8,
      hits: [testHit({ ...shot, box: behind, shot: 'back' }), testHit({ ...shot, fromFrame: 13, toFrame: 14, box: ahead, shot: 'forward' })],
    }),
    testMove({
      ...normal, id: 'f-doors', name: 'Fire doors', strength: 'heavy', input: { motion: 'none', buttons: ['hk'] }, chainStep: 6,
      hits: [testHit({ ...shot, box: ahead, shot: 'forward' }), testHit({ ...shot, box: behind, shot: 'back' })],
    }),
    testMove({
      ...special, id: 'f-rafter', name: 'Fire rafter', input: { motion: 'qcf', buttons: ['mk'] }, startup: 6, active: 2, recovery: 20,
      hits: [testHit({ ...shot, box: { x: 1000, y: 3000, w: 7000, h: 19000, reach: 0 }, shot: 'up' })],
    }),
    testMove({
      id: 'f-plumb', name: 'Fire plumb', stance: 'air', strength: 'medium', input: { motion: 'none', buttons: ['mp'] }, chainStep: 3, cancels: [],
      startup: 6, active: 4, recovery: 6, endsOnLanding: true,
      hits: [testHit({ fromFrame: 7, toFrame: 9, box: { x: 1500, y: -9000, w: 6000, h: 19000, reach: 0 }, level: 'over', shot: 'down' })],
    }),
    testMove({
      ...special, id: 'f-long', name: 'Fire long', input: { motion: 'qcf', buttons: ['mp'] }, startup: 6, active: 2, recovery: 20,
      hits: [testHit({ ...shot, damage: 60, box: { ...ahead, w: 22500 }, shot: 'forward' })],
    }),
  ];
}

/** The test bundle with `shotMoves`. `change` can change a move. */
export function shotBundle(change: (m: Move) => Move = (m) => m, fighters?: ContentBundle['fighters']): ContentBundle {
  return testBundle({ moves: [...testMoves(), ...shotMoves()].map(change), ...(fighters ? { fighters } : {}) });
}

/** The two forms of the test style (GDD, section 7: "The forms"). */
export const TEST_FORMS: NonNullable<Style['forms']> = [{ id: 'low', name: 'Low', ticks: 30 }, { id: 'wide', name: 'Wide', ticks: 24 }];

/**
 * The moves of a style with the two forms. `o-enter` and `o-step` give a form to a free fighter: `low` and `wide`. The follow moves of
 * `low` are on LP, HP and MK (a grab), and those of `wide` are on LP and LK. LP and HP are also the buttons of `t-jab` and `t-hook`.
 * The inputs do not collide with `testMoves`.
 */
export function formMoves(): Move[] {
  const follow = { group: 'command', strength: 'medium', chainStep: null, cancels: [], startup: 6, active: 2, recovery: 18 } satisfies Partial<Move>;
  const hit = { fromFrame: 7, toFrame: 8, hitStun: 23, blockStun: 11, push: 100 } satisfies Partial<Hit>;
  return [
    // The plain end is frame 26, and the form frame is 14. A miss can cancel too.
    testMove({
      id: 'o-enter', name: 'Form enter', strength: 'medium', input: { motion: 'none', buttons: ['mp'] }, chainStep: 3, startup: 6, active: 2, recovery: 18,
      hits: [testHit(hit)], form: { gives: 'low', fromFrame: 14 },
      cancels: [{ into: 'special', on: ['whiff', 'hit', 'guard'], fromFrame: 7, toFrame: 26 }],
    }),
    testMove({
      id: 'o-step', name: 'Form step', type: 'rush', group: 'special', strength: 'special', input: { motion: 'qcf', buttons: ['hk'] }, chainStep: null, cancels: [],
      startup: 6, active: 2, recovery: 18, hits: [testHit(hit)], selfMotion: [{ fromFrame: 1, toFrame: 6, vx: 300, vy: 0 }], form: { gives: 'wide', fromFrame: 14 },
    }),
    testMove({ ...follow, id: 'o-open', name: 'Form open', input: { motion: 'none', buttons: ['lp'] }, hits: [testHit(hit)], form: { needs: 'low', gives: 'wide', fromFrame: 14 } }),
    testMove({ ...follow, id: 'o-end', name: 'Form end', input: { motion: 'none', buttons: ['hp'] }, hits: [testHit(hit)], form: { needs: 'low' } }),
    testMove({
      ...follow, id: 'o-hold', name: 'Form hold', type: 'grab', active: 1, input: { motion: 'none', buttons: ['mk'] }, hits: [], form: { needs: 'low' },
      grab: { rangeTmm: 9500, damage: 30, holdTicks: 10, throw: { vx: 600, vy: 900 } },
    }),
    testMove({ ...follow, id: 'o-sink', name: 'Form sink', input: { motion: 'none', buttons: ['lp'] }, hits: [testHit(hit)], form: { needs: 'wide', gives: 'low', fromFrame: 14 } }),
    testMove({ ...follow, id: 'o-kick', name: 'Form kick', input: { motion: 'none', buttons: ['lk'] }, hits: [testHit(hit)], form: { needs: 'wide' } }),
  ];
}

/**
 * The test bundle with the style `brawler` (`testMoves` and `formMoves`), which has `TEST_FORMS`, and the style `plain` with
 * `testMoves` only. The fox has the forms, and the dummy has the style `plain`. `change` can change a move.
 */
export function formBundle(change: (m: Move) => Move = (m) => m, fighters?: ContentBundle['fighters']): ContentBundle {
  const own = [...testMoves(), ...formMoves()];
  return testBundle({
    moves: own.map(change),
    styles: [
      { id: 'brawler', name: 'Brawler', moves: own.map((m) => m.id), forms: TEST_FORMS },
      { id: 'plain', name: 'Plain', moves: testMoves().map((m) => m.id) },
    ],
    fighters: fighters ?? [testFighter('fox'), testFighter('dummy', { styleId: 'plain' })],
  });
}

export function testContext(overrides: Partial<ContentBundle> = {}): StepContext {
  return makeContext(testBundle(overrides));
}
