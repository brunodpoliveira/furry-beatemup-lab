// A small, fixed content bundle for core tests. It does not read content/.
// Core tests use it so they do not break when the content agent changes the real data.
// Lead-owned. A task that needs a different move makes it in its own test with `testMove`.

import type { ContentBundle, FighterDef, Hit, Move, Rules } from '../../src/content/schema.ts';
import { makeContext, type StepContext } from '../../src/core/index.ts';

export function testRules(): Rules {
  return {
    tickHz: 60,
    room: { lengthTmm: 120000, depthTmm: 30000 },
    movement: {
      walkSpeedX: 400, walkSpeedZ: 267, lockWalkPermille: 600, dashTapTicks: 12, dashSpeed: 917, dashTicks: 18,
      backdashSpeed: 800, backdashTicks: 14, backdashSafeTicks: 6, jumpSpeedY: 1188, jumpSpeedX: 400, gravity: 54, friction: 60,
      airJumps: 1,
      followJump: { ticks: 10, gapTmm: 3500, belowTmm: 2000, minSpeedY: 1250, maxSpeedY: 1900, maxSpeedX: 1200 },
    },
    input: { bufferTicks: 6, motionStepTicks: 10, motionButtonTicks: 10, chargeTicks: 40, historySize: 32, multiPressTicks: 3 },
    hit: {
      hitStop: { light: 6, medium: 9, heavy: 12, special: 9, hyper: 16 },
      knockdownTicks: 30, getupTicks: 20, scaleFromHit: 3, scaleStepPermille: 100, scaleMinPermille: 300,
      gravityStepPermille: 80, chipPermille: 100, guardPushPermille: 500, airHitSpeedY: 500,
      hang: { speedY: 250, ticks: 16, gravityPermille: 500, carryXPermille: 1000 },
      armor: { cub: [], normal: [], large: ['light', 'medium'] },
    },
    meter: { barPoints: 1000, bars: 3, gain: { light: 30, medium: 50, heavy: 70, special: 80, hyper: 0 }, guardGainPermille: 500 },
    training: { resetTicks: 60, startGapTmm: 20000, wallGapTmm: 8000, dummyJumpGapTicks: 20 },
    bodyScalePermille: { cub: 750, normal: 1000, large: 1250 },
  };
}

export function testHit(overrides: Partial<Hit> = {}): Hit {
  return {
    fromFrame: 5, toFrame: 7, box: { x: 2000, y: 9000, w: 7000, h: 3000, depth: 3000 },
    damage: 30, hitStun: 14, blockStun: 10, push: 150, launch: null, knockdown: false,
    ...overrides,
  };
}

/** A light punch: startup 4, active 3 (frames 5 to 7), recovery 7. Change what the test needs. */
export function testMove(overrides: Partial<Move> = {}): Move {
  return {
    id: 't-jab', name: 'Test jab', type: 'strike', group: 'normal', strength: 'light', stance: 'ground',
    input: { motion: 'none', buttons: ['lp'] }, chainStep: 1,
    startup: 4, active: 3, recovery: 7, endsOnLanding: false, freezeTicks: 0, meterCost: 0,
    hits: [testHit()], selfMotion: [], safe: [],
    cancels: [
      { into: 'chain', on: ['hit', 'guard'], fromFrame: 5, toFrame: 14 },
      { into: 'command', on: ['hit', 'guard'], fromFrame: 5, toFrame: 14 },
      { into: 'special', on: ['hit', 'guard'], fromFrame: 5, toFrame: 14 },
      { into: 'hyper', on: ['hit', 'guard'], fromFrame: 5, toFrame: 14 },
    ],
    projectile: null, beam: null, grab: null,
    ...overrides,
  };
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
      hits: [testHit({ fromFrame: 9, toFrame: 13, box: { x: 1000, y: 6000, w: 6000, h: 12000, depth: 3000 }, damage: 80, hitStun: 0, blockStun: 18, push: 0, launch: { vx: 80, vy: 1300 } })],
      cancels: [{ into: 'jump', on: ['hit'], fromFrame: 14, toFrame: 35 }],
    }),
    testMove({
      id: 't-air', name: 'Test air punch', stance: 'air', startup: 4, active: 6, recovery: 4, endsOnLanding: true,
      hits: [testHit({ fromFrame: 5, toFrame: 10, box: { x: 1000, y: 2000, w: 6000, h: 5000, depth: 3000 } })],
      cancels: [{ into: 'chain', on: ['hit', 'guard'], fromFrame: 5, toFrame: 30 }],
    }),
    testMove({
      id: 't-air-heavy', name: 'Test air heavy', stance: 'air', strength: 'heavy', input: { motion: 'none', buttons: ['hp'] }, chainStep: 5,
      startup: 8, active: 6, recovery: 6, endsOnLanding: true,
      hits: [testHit({ fromFrame: 9, toFrame: 14, box: { x: 1000, y: 0, w: 6000, h: 7000, depth: 3000 }, damage: 75, hitStun: 20, knockdown: true })],
      cancels: [],
    }),
    testMove({
      id: 't-shot', name: 'Test shot', type: 'projectile', group: 'special', strength: 'special', input: { motion: 'qcf', buttons: ['lp'] }, chainStep: null,
      startup: 12, active: 1, recovery: 30, hits: [],
      cancels: [{ into: 'hyper', on: ['hit', 'guard'], fromFrame: 13, toFrame: 21 }],
      projectile: {
        offset: { x: 6000, y: 10000 }, speed: 600, lifeTicks: 120, max: 1,
        hit: { box: { x: -1500, y: -1500, w: 3000, h: 3000, depth: 3000 }, damage: 70, hitStun: 18, blockStun: 12, push: 200, launch: null, knockdown: false },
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
      hits: [testHit({ fromFrame: 10, toFrame: 15, box: { x: -8000, y: 6000, w: 16000, h: 4000, depth: 6000 }, damage: 80, hitStun: 20, push: 300 })],
      cancels: [],
    }),
    testMove({
      id: 't-rise', name: 'Test rising strike', group: 'special', strength: 'special', input: { motion: 'rise', buttons: ['hp'] }, chainStep: null,
      startup: 6, active: 10, recovery: 18, endsOnLanding: true,
      hits: [testHit({ fromFrame: 7, toFrame: 16, box: { x: 0, y: 6000, w: 6000, h: 14000, depth: 3000 }, damage: 130, hitStun: 0, push: 0, launch: { vx: 200, vy: 1200 }, knockdown: true })],
      selfMotion: [{ fromFrame: 7, toFrame: 7, vx: 150, vy: 1250 }],
      safe: [{ fromFrame: 1, toFrame: 6, against: 'all' }],
      cancels: [],
    }),
    testMove({
      id: 't-throw', name: 'Test throw', type: 'grab', group: 'throw', strength: 'medium', input: { motion: 'none', buttons: ['lp', 'lk'] }, chainStep: null,
      startup: 5, active: 1, recovery: 24, hits: [], cancels: [],
      grab: { rangeTmm: 7000, depthTmm: 3000, damage: 100, holdTicks: 20, throw: { vx: 500, vy: 700 } },
    }),
    testMove({
      id: 't-beam', name: 'Test beam', type: 'beam', group: 'hyper', strength: 'hyper', input: { motion: 'qcf-qcf', buttons: ['lp'] }, chainStep: null,
      startup: 8, active: 50, recovery: 30, freezeTicks: 30, meterCost: 1000, hits: [], cancels: [],
      beam: {
        box: { x: 5000, y: 8000, w: 60000, h: 5000, depth: 6000 }, hitEveryTicks: 3,
        hit: { damage: 22, hitStun: 12, blockStun: 10, push: 60, launch: null, knockdown: false },
      },
    }),
  ];
}

export function testFighter(id: string, overrides: Partial<FighterDef> = {}): FighterDef {
  return {
    id, name: id, species: 'fox', bodyType: 'normal', bodyPlan: 'biped', styleId: 'brawler', health: 1000,
    boxes: { stand: { w: 5000, h: 17000, depth: 2500 }, air: { w: 5000, h: 12000, depth: 2500 }, push: { w: 4500, depth: 2500 } },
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
    // The devour. It comes before the moves of its two buttons.
    testMove({
      ...grabs, id: 'p-devour', name: 'Plan devour', hits: [], cancels: [], input: { motion: 'none', buttons: ['mp', 'mk'] }, startup: 6, recovery: 20,
      grab: {
        rangeTmm: 8000, depthTmm: 3000, damage: 0, holdTicks: 40, attackerWaits: true, hide: true, pull: { ticks: 2, x: 0, y: 0 },
        holdHits: { count: 5, firstTick: 8, gapTicks: 8, damage: 15 }, throw: { vx: 700, vy: 900 },
      },
    }),
    // The grab at range with a pull, then a throw.
    testMove({
      ...grabs, id: 'p-reach', name: 'Plan reach', hits: [], cancels: [], input: { motion: 'none', buttons: ['mp'] }, startup: 8, recovery: 24,
      grab: {
        nearTmm: 5000, rangeTmm: 30000, depthTmm: 3000, damage: 40, holdTicks: 12, attackerWaits: true,
        pull: { ticks: 6, x: 6000, y: 0 }, throw: { vx: 400, vy: 800 },
      },
    }),
    // A grab of a target in the air, then a slam.
    testMove({
      ...grabs, id: 'p-air-reach', name: 'Plan air reach', hits: [], cancels: [], input: { motion: 'none', buttons: ['mk'] }, startup: 6, recovery: 24,
      grab: {
        rangeTmm: 20000, depthTmm: 3000, height: { y: 4000, h: 12000 }, targets: 'air', damage: 30, holdTicks: 8, attackerWaits: true,
        pull: { ticks: 4, x: 5000, y: 9000 }, slam: { vx: 100, speedDown: 1500, bounceSpeed: 1200 },
      },
    }),
    // A hold with hits on every target, then a release.
    testMove({
      ...grabs, id: 'p-snare', name: 'Plan snare', hits: [], cancels: [], input: { motion: 'none', buttons: ['hk'] }, startup: 7, recovery: 10,
      grab: {
        rangeTmm: 20000, depthTmm: 3000, height: { y: 0, h: 20000 }, targets: 'both', damage: 20, holdTicks: 30, attackerWaits: true,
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
      startup: 5, recovery: 24, grab: { rangeTmm: 9000, depthTmm: 3000, damage: 60, holdTicks: 10, throw: { vx: 300, vy: 600 } },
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

export function testContext(overrides: Partial<ContentBundle> = {}): StepContext {
  return makeContext(testBundle(overrides));
}
