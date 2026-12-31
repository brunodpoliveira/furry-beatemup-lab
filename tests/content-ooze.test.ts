// The ooze move list (GDD, sections 7 and 18). The tables here are a copy of the GDD, and not of content/moves.json.
// The last blocks play the moves with real inputs through `step`, on each body of the roster.

import { describe, expect, it } from 'vitest';
import type { Button, Hit, Motion, Move } from '../src/content/schema.ts';
import { hasBody } from '../src/core/context.ts';
import {
  BUTTON_ORDER, createGame, DUMMY, hurtBox, PLAYER, pushBox, step,
  type Command, type DummyMode, type Facing, type FighterState, type GameEvent, type GameState, type Sign,
} from '../src/core/index.ts';
import { loadContext } from './helpers/context.ts';

const ctx = loadContext();
const { fighters, rules, styles } = ctx.content;
const slime = ctx.fighterById.get('slime')!;
const fox = ctx.fighterById.get('fox')!;
const listed = styles.find((s) => s.id === 'ooze')?.moves ?? [];

function move(id: string): Move {
  const m = ctx.moveById.get(id);
  if (!m) throw new Error(`no move "${id}"`);
  return m;
}

function onlyHit(m: Move): Hit {
  const h = m.hits[0];
  if (!h || m.hits.length !== 1) throw new Error(`${m.id} must have one hit window`);
  return h;
}

// id, name, button, chain step, startup, active, recovery, damage
type NormalRow = readonly [string, string, Button, number, number, number, number, number];
const GROUND: readonly NormalRow[] = [
  ['goo-prod', 'Goo prod', 'lp', 1, 5, 3, 8, 35],
  ['puddle-lap', 'Puddle lap', 'lk', 2, 6, 3, 10, 40],
  ['taffy-reach', 'Taffy reach', 'mp', 3, 7, 4, 14, 60],
  ['belly-bulge', 'Belly bulge', 'mk', 4, 8, 4, 16, 65],
  ['syrup-lash', 'Syrup lash', 'hp', 5, 11, 5, 20, 95],
  ['tidal-slump', 'Tidal slump', 'hk', 6, 13, 6, 22, 105],
];

// id, name, button, chain step, startup, active, damage. The recovery is "until landing".
type AirRow = readonly [string, string, Button, number, number, number, number];
const AIR: readonly AirRow[] = [
  ['side-blot', 'Side blot', 'lp', 1, 5, 6, 30],
  ['low-drip', 'Low drip', 'lk', 2, 6, 6, 35],
  ['sky-ladle', 'Sky ladle', 'mp', 3, 7, 6, 55],
  ['skirt-flare', 'Skirt flare', 'mk', 4, 8, 6, 55],
  ['gob-hammer', 'Gob hammer', 'hp', 5, 9, 6, 80],
  ['splat-drop', 'Splat drop', 'hk', 6, 10, 6, 85],
];

// id, name, button, startup, active, recovery, damage
type CommandRow = readonly [string, string, Button, number, number, number, number];
const COMMAND: readonly CommandRow[] = [
  ['geyser-hoist', 'Geyser hoist', 'hp', 10, 5, 24, 85],
  ['slick-spill', 'Slick spill', 'hk', 12, 6, 26, 85],
];

interface SpecialRow {
  readonly id: string;
  readonly name: string;
  readonly type: Move['type'];
  readonly motion: Motion;
  readonly buttons: readonly Button[];
  readonly startup: readonly number[];
  readonly damage: readonly number[];
}
const PUNCHES: readonly Button[] = ['lp', 'mp', 'hp'];
const KICKS: readonly Button[] = ['lk', 'mk', 'hk'];
const SPECIALS: readonly SpecialRow[] = [
  { id: 'gulp-lunge', name: 'Gulp lunge', type: 'rush', motion: 'qcf', buttons: PUNCHES, startup: [11, 13, 15], damage: [40, 40, 40] },
  { id: 'slab-drop', name: 'Slab drop', type: 'rush', motion: 'qcf', buttons: KICKS, startup: [15, 18, 21], damage: [90, 110, 130] },
  { id: 'cellar-spout', name: 'Cellar spout', type: 'strike', motion: 'rise', buttons: PUNCHES, startup: [6, 7, 8], damage: [85, 105, 125] },
  { id: 'puddle-ring', name: 'Puddle ring', type: 'strike', motion: 'qcb', buttons: KICKS, startup: [11, 13, 15], damage: [75, 90, 105] },
];
const SUFFIXES = ['l', 'm', 'h'];
// Proposal, not confirmed by Bruno: the two specials that need mass, and each of their numbers.
const SPIT = {
  id: 'curd-spit', buttons: PUNCHES, startup: [14, 16, 18], recovery: [26, 28, 30], speed: [450, 600, 750],
} as const;
const BOIL = {
  id: 'rolling-boil', buttons: KICKS, startup: [14, 16, 18], active: [16, 24, 32], recovery: [26, 28, 30], speed: [420, 480, 540], damage: [45, 42, 40],
} as const;
const spitIds = SUFFIXES.map((x) => `${SPIT.id}-${x}`);
const boilIds = SUFFIXES.map((x) => `${BOIL.id}-${x}`);
/** The hits inside the body of each devour, after the hit or the grab that starts it. */
const DEVOURS: readonly (readonly [string, number])[] = [
  ['gulp-lunge-l', 3], ['gulp-lunge-m', 4], ['gulp-lunge-h', 5], ['swallow-whole', 3],
];

const strengthOf = (b: Button): string => (b.startsWith('l') ? 'light' : b.startsWith('m') ? 'medium' : 'heavy');
const specialIds = SPECIALS.flatMap((s) => SUFFIXES.map((x) => `${s.id}-${x}`));
/** The hypers in the order of their slots. */
const hyperIds = ['high-tide', 'five-wells', 'sinkhole-feast'];
const airTicks = (vy: number): number => Math.round((2 * vy) / rules.movement.gravity);

describe('ooze: the GDD tables', () => {
  it('has 36 moves with ids and names of its own', () => {
    const ids = [...GROUND, ...AIR, ...COMMAND].map((r) => r[0]).concat(specialIds, spitIds, boilIds, 'swallow-whole', hyperIds);
    expect(ids).toHaveLength(36);
    expect([...listed].sort()).toEqual([...ids].sort());
    const others = styles.filter((s) => s.id !== 'ooze').flatMap((s) => s.moves).map(move);
    const names = new Set(others.map((m) => m.name));
    expect(ids.filter((id) => others.some((m) => m.id === id) || names.has(move(id).name))).toEqual([]);
  });

  it('gives each move an input of its own', () => {
    const inputs = listed.map(move).map((m) => `${m.stance} ${m.input.motion} ${[...m.input.buttons].sort().join('+')}`);
    expect(new Set(inputs).size).toBe(listed.length);
    expect(listed.filter((id) => move(id).onlyFrom)).toEqual([]);
  });

  it.each(GROUND)('%s', (id, name, button, chainStep, startup, active, recovery, damage) => {
    const m = move(id);
    expect(m).toMatchObject({
      name, type: 'strike', group: 'normal', stance: 'ground', strength: strengthOf(button), chainStep, startup, active, recovery,
      input: { motion: 'none', buttons: [button] }, endsOnLanding: false,
    });
    expect(onlyHit(m)).toMatchObject({ damage, fromFrame: startup + 1, toFrame: startup + active });
  });

  it.each(AIR)('%s', (id, name, button, chainStep, startup, active, damage) => {
    const m = move(id);
    expect(m).toMatchObject({
      name, type: 'strike', group: 'normal', stance: 'air', strength: strengthOf(button), chainStep, startup, active,
      input: { motion: 'none', buttons: [button] }, endsOnLanding: true,
    });
    const h = onlyHit(m);
    expect(h).toMatchObject({ damage, fromFrame: startup + 1, toFrame: startup + active, knockdown: chainStep >= 5 });
    // The two air finishers, and only they, have a spike with a bounce.
    expect((h.spike?.bounceSpeed ?? 0) > 0).toBe(chainStep >= 5);
  });

  it.each(COMMAND)('%s', (id, name, button, startup, active, recovery, damage) => {
    const m = move(id);
    expect(m).toMatchObject({
      name, type: 'strike', group: 'command', stance: 'ground', strength: 'heavy', chainStep: null, startup, active, recovery,
      input: { motion: 'forward', buttons: [button] },
    });
    expect(onlyHit(m)).toMatchObject({ damage, fromFrame: startup + 1, toFrame: startup + active, knockdown: id === 'slick-spill' });
    expect(onlyHit(m).launch !== null).toBe(id === 'geyser-hoist');
  });

  for (const row of SPECIALS) {
    it.each(SUFFIXES)(`${row.id}-%s`, (x) => {
      const i = SUFFIXES.indexOf(x);
      const m = move(`${row.id}-${x}`);
      expect(m).toMatchObject({
        name: row.name, type: row.type, group: 'special', strength: 'special', stance: 'ground', chainStep: null,
        startup: row.startup[i], input: { motion: row.motion, buttons: [row.buttons[i]] },
      });
      expect(onlyHit(m).damage).toBe(row.damage[i]);
    });
  }

  it.each(SUFFIXES)('curd-spit-%s: one slow shot, from step 2, for one point', (x) => {
    const i = SUFFIXES.indexOf(x);
    const m = move(`${SPIT.id}-${x}`);
    expect(m).toMatchObject({
      name: 'Curd spit', type: 'projectile', group: 'special', strength: 'special', stance: 'ground', chainStep: null,
      startup: SPIT.startup[i], active: 1, recovery: SPIT.recovery[i], input: { motion: 'qcb', buttons: [SPIT.buttons[i]] },
      mass: { minStep: 2, cost: 1 }, hits: [], selfMotion: [],
    });
    expect(m.projectile).toMatchObject({
      offset: { x: 5000, y: 4500 }, speed: SPIT.speed[i], lifeTicks: 80, max: 1,
      hit: { box: { x: -2500, y: -2500, w: 5000, h: 5000, reach: 0 }, damage: 80, hitStun: 24, blockStun: 16, push: 400, launch: null, knockdown: false },
    });
  });

  it.each(SUFFIXES)('rolling-boil-%s: a roll with armor and one hit each 8 frames, from step 3', (x) => {
    const i = SUFFIXES.indexOf(x);
    const m = move(`${BOIL.id}-${x}`);
    const [startup, active] = [BOIL.startup[i]!, BOIL.active[i]!];
    const end = startup + active;
    expect(m).toMatchObject({
      name: 'Rolling boil', type: 'rush', group: 'special', strength: 'special', stance: 'ground', chainStep: null,
      startup, active, recovery: BOIL.recovery[i], input: { motion: 'rise', buttons: [BOIL.buttons[i]] },
      selfMotion: [{ fromFrame: startup + 1, toFrame: end, vx: BOIL.speed[i], vy: 0 }],
      armor: { fromFrame: 10, toFrame: end, hits: 1, strengths: ['light', 'medium'] },
    });
    expect(m.mass).toEqual({ minStep: 3 });
    expect(m.hits).toHaveLength(active / 8);
    m.hits.forEach((h, k) => {
      const isLast = k === m.hits.length - 1;
      expect(h).toMatchObject({
        fromFrame: startup + 1 + 8 * k, toFrame: startup + 8 * (k + 1), box: { x: -2000, y: 0, w: 9500, h: 8500, reach: 0 }, damage: BOIL.damage[i],
        ...(isLast ? { blockStun: 18, push: 400, launch: { vx: 300, vy: 1000 }, knockdown: true } : { hitStun: 18, blockStun: 14, push: 60, launch: null, knockdown: false }),
      });
    });
  });

  it('high tide: one record with the pair LP and MP', () => {
    const m = move('high-tide');
    expect(m).toMatchObject({
      name: 'High tide', type: 'beam', group: 'hyper', strength: 'hyper', stance: 'ground',
      startup: 10, active: 52, freezeTicks: 30, meterCost: 1000, hyperKind: 'beam',
      input: { motion: 'qcf', buttons: ['lp', 'mp'] }, beam: { box: { y: 0, w: 45000 }, hitEveryTicks: 4, hit: { damage: 23 } },
    });
  });

  it('five wells: five columns with the pair LK and MK, each one 0.7 m farther', () => {
    const m = move('five-wells');
    expect(m).toMatchObject({
      name: 'Five wells', type: 'strike', group: 'hyper', strength: 'hyper', stance: 'ground', hyperKind: 'martial',
      startup: 12, active: 25, recovery: 26, freezeTicks: 30, meterCost: 1000, input: { motion: 'qcf', buttons: ['lk', 'mk'] },
    });
    expect(m.hits).toHaveLength(5);
    m.hits.forEach((h, i) => {
      expect(h).toMatchObject({
        fromFrame: 13 + 5 * i, toFrame: 15 + 5 * i, box: { x: 2000 + 7000 * i, y: 0, w: 8000, h: 16000, reach: 2 }, damage: 60,
        launch: i === 4 ? { vx: 400, vy: 1100 } : { vx: 1400, vy: 400 }, knockdown: i === 4,
      });
    });
  });

  it('sinkhole feast: a grab with a run and the pair HP and HK', () => {
    expect(move('sinkhole-feast')).toMatchObject({
      name: 'Sinkhole feast', type: 'grab', group: 'hyper', strength: 'hyper', stance: 'ground', hyperKind: 'grab', hits: [],
      startup: 10, active: 12, recovery: 36, freezeTicks: 45, meterCost: 2000, input: { motion: 'qcf', buttons: ['hp', 'hk'] },
      selfMotion: [{ fromFrame: 11, toFrame: 22, vx: 600, vy: 0 }],
      grab: {
        rangeTmm: 14000, reach: 2, height: { y: 0, h: 18000 }, targets: 'both', damage: 60, holdTicks: 70, attackerWaits: true, hide: true,
        holdHits: { count: 10, firstTick: 8, gapTicks: 6, damage: 40 }, throw: { vx: 600, vy: 1000 },
      },
    });
  });
});

describe('ooze: the devour', () => {
  it('only the gulp lunge, the throw and one hyper hold a target, and all hide it', () => {
    const holders = listed.filter((id) => move(id).grab);
    expect([...holders].sort()).toEqual([...DEVOURS.map(([id]) => id), 'sinkhole-feast'].sort());
    for (const id of holders) {
      const { hide, pull, holdHits } = move(id).grab!;
      expect([id, hide, pull?.x, pull?.y]).toEqual([id, true, 0, 0]);
      expect(holdHits?.firstTick, id).toBeGreaterThan(pull?.ticks ?? Infinity);
    }
  });

  it.each(DEVOURS)('%s: the target is inside the body for %i hits, and then it flies out', (id, count) => {
    const { grab } = move(id);
    // The hold point is the place of the slime, on the floor.
    expect(grab).toMatchObject({ hide: true, attackerWaits: true, pull: { x: 0, y: 0 }, holdHits: { count, gapTicks: 9, damage: 20 } });
    expect(grab?.throw?.vx).toBeGreaterThan(0);
    // The target is inside before the first hit.
    expect(grab?.holdHits?.firstTick).toBeGreaterThan(grab?.pull?.ticks ?? Infinity);
  });

  it('gulp lunge is a strike first', () => {
    for (const x of SUFFIXES) {
      expect(onlyHit(move(`gulp-lunge-${x}`)).grabs).toBe(true);
      expect(move(`gulp-lunge-${x}`).grab?.damage).toBe(0);
    }
  });

  it('swallow whole: 100 damage, and a throw to 2 m', () => {
    const m = move('swallow-whole');
    expect(m).toMatchObject({
      name: 'Swallow whole', type: 'grab', group: 'throw', stance: 'ground', startup: 6, recovery: 26,
      input: { motion: 'none', buttons: ['lp', 'lk'] }, grab: { damage: 40 },
    });
    const { pull, throw: toss } = m.grab!;
    expect(Math.abs(pull!.x + toss!.vx * airTicks(toss!.vy) - 20000)).toBeLessThanOrEqual(1000);
  });
});

// Proposal, not confirmed by Bruno: each number.
describe('ooze: the mass data', () => {
  const slimes = fighters.filter((f) => f.styleId === 'ooze');

  it('each of the three slimes has the points, the three steps and the loss of the GDD, and no other fighter has mass data', () => {
    expect(slimes.map((f) => f.id)).toEqual(['slime', 'slime-cat', 'slime-dragon']);
    for (const f of slimes) {
      expect(f.mass, f.id).toEqual({
        start: 0,
        max: 6,
        steps: [
          { from: 0, scalePermille: 1000, speedPermille: 1000 },
          { from: 2, scalePermille: 1300, speedPermille: 850 },
          { from: 4, scalePermille: 1600, speedPermille: 700 },
        ],
        loss: { knockdown: 1 },
      });
    }
    expect(fighters.filter((f) => f.mass)).toEqual(slimes);
  });

  it('four records feed one point: the gulp lunges and the throw', () => {
    const feeds = ctx.content.moves.filter((m) => m.grab?.feed !== undefined).map((m) => [m.id, m.grab!.feed]);
    expect(feeds).toEqual(DEVOURS.map(([id]) => [id, 1]));
  });

  it('only the two specials need a step, and only the spit costs a point', () => {
    expect(listed.filter((id) => move(id).mass).map((id) => [id, move(id).mass])).toEqual([
      ...spitIds.map((id) => [id, { minStep: 2, cost: 1 }]), ...boilIds.map((id) => [id, { minStep: 3 }]),
    ]);
  });
});

describe('ooze: cancels (GDD, section 7)', () => {
  const both = ['hit', 'guard'];

  it.each(GROUND.map((r) => r[0]))('%s cancels into the chain, command normals, specials and the hyper', (id) => {
    const m = move(id);
    const window = { on: both, fromFrame: m.startup + 1, toFrame: m.startup + m.active + m.recovery };
    expect(m.cancels).toEqual(['chain', 'command', 'special', 'hyper'].map((into) => ({ into, ...window })));
  });

  it.each(AIR.map((r) => r[0]))('%s cancels into the air chain for the rest of a jump, and into the double jump on hit', (id) => {
    const m = move(id);
    const window = { fromFrame: m.startup + 1, toFrame: airTicks(slime.movement!.jumpSpeedY!) };
    expect(m.cancels).toEqual([{ into: 'chain', on: both, ...window }, { into: 'jump', on: ['hit'], ...window }]);
  });

  it('the launcher cancels into the jump, on hit, in its recovery frames', () => {
    expect(move('geyser-hoist').cancels).toEqual([{ into: 'jump', on: ['hit'], fromFrame: 16, toFrame: 39 }]);
  });

  it.each(boilIds)('%s cancels into the hyper from its last hit until recovery frame 8, on hit only', (id) => {
    const m = move(id);
    expect(m.cancels).toEqual([{ into: 'hyper', on: ['hit'], fromFrame: m.hits.at(-1)!.fromFrame, toFrame: m.startup + m.active + 8 }]);
  });

  it.each([...specialIds, ...spitIds])('%s cancels into the hyper until recovery frame 8', (id) => {
    const m = move(id);
    // The recovery of a move that leaves the floor starts at its landing.
    const rise = m.selfMotion.find((s) => s.vy > 0);
    const firstRecovery = m.endsOnLanding && rise ? rise.fromFrame + airTicks(rise.vy) : m.startup + m.active + 1;
    expect(m.cancels).toEqual([{ into: 'hyper', on: both, fromFrame: m.startup + 1, toFrame: firstRecovery + 7 }]);
  });

  it('the other moves have no cancel', () => {
    for (const id of ['slick-spill', 'swallow-whole', ...hyperIds]) expect(move(id).cancels).toEqual([]);
  });
});

describe('ooze: balance and bodies', () => {
  const groundOf = (style: string): Move[] =>
    styles.find((s) => s.id === style)!.moves.map(move)
      .filter((m) => m.group === 'normal' && m.stance === 'ground').sort((a, b) => a.chainStep! - b.chainStep!);
  const ground = groundOf('ooze');
  const foxGround = groundOf('brawler');
  /** The advantage at the first active frame (docs/CONTRACT.md, section 3). */
  const advantage = (m: Move, stun: 'hitStun' | 'blockStun'): number => onlyHit(m)[stun] - (m.active + m.recovery - 1);

  it('the full chain has the damage of the brawler within 15 percent', () => {
    const sum = (list: readonly Move[]): number => list.reduce((n, m) => n + onlyHit(m).damage, 0);
    expect(sum(ground)).toBe(400);
    expect(Math.abs(sum(ground) - sum(foxGround)) / sum(foxGround)).toBeLessThanOrEqual(0.15);
  });

  it('each normal has the advantage of the brawler normal on its button, within 1 tick', () => {
    for (const [i, m] of ground.entries()) {
      for (const stun of ['hitStun', 'blockStun'] as const) {
        expect(Math.abs(advantage(m, stun) - advantage(foxGround[i]!, stun)), `${m.id} ${stun}`).toBeLessThanOrEqual(1);
      }
    }
  });

  it('a hit leaves enough stun for each later chain step', () => {
    for (const m of ground) {
      const later = ground.filter((o) => o.chainStep! > m.chainStep!).map((o) => o.startup);
      expect(onlyHit(m).hitStun, m.id).toBeGreaterThan(Math.max(0, ...later));
    }
  });

  it('has the strong point of the design: each ground normal but the belly reaches farther past the body than the fox does', () => {
    const past = (m: Move, w: number): number => onlyHit(m).box.x + onlyHit(m).box.w - w / 2;
    const longest = Math.max(...ground.map((m) => past(m, slime.boxes.stand.w)));
    expect(longest).toBeGreaterThan(Math.max(...foxGround.map((m) => past(m, fox.boxes.stand.w))));
    // From the position of the fighter, each normal but the belly bulge reaches farther.
    for (const [i, m] of ground.entries()) {
      if (m.id !== 'belly-bulge') expect(past(m, 0), m.id).toBeGreaterThan(past(foxGround[i]!, 0));
    }
  });

  it('has the weak points of the design: each normal is slower than the one of the brawler, and a projectile needs mass', () => {
    for (const [i, m] of ground.entries()) {
      expect(m.startup, m.id).toBeGreaterThan(foxGround[i]!.startup);
      expect(m.active + m.recovery, m.id).toBeGreaterThan(foxGround[i]!.active + foxGround[i]!.recovery - 1);
    }
    // At the start points, the slime has no projectile. Each one needs step 2 and costs a point.
    const shots = listed.map(move).filter((m) => m.type === 'projectile');
    expect(shots.map((m) => m.id)).toEqual(spitIds);
    expect(shots.filter((m) => (m.mass?.minStep ?? 1) < 2 || !m.mass?.cost)).toEqual([]);
  });

  it('only the heavy puddle ring has safe frames, and a throw still takes it', () => {
    expect(listed.filter((id) => move(id).safe.length > 0)).toEqual(['puddle-ring-h']);
    expect(move('puddle-ring-h').safe).toEqual([{ fromFrame: 5, toFrame: 12, against: 'strike' }]);
  });

  it('the first active frame of each normal is 5 or later', () => {
    for (const m of listed.map(move).filter((x) => x.group === 'normal')) expect(m.startup + 1, m.id).toBeGreaterThanOrEqual(5);
  });

  it('each ground move is as low as each standing body with no reach down, and a normal is not higher than the fighter', () => {
    const lowest = Math.min(...fighters.map((f) => f.boxes.stand.h));
    for (const m of listed.map(move).filter((x) => x.stance === 'ground')) {
      for (const { box, reachDown } of [...m.hits, ...(m.beam ? [{ box: m.beam.box, reachDown: m.beam.hit.reachDown }] : [])]) {
        expect(box.y, m.id).toBeLessThan(lowest);
        expect(reachDown, m.id).toBeUndefined();
        if (m.group === 'normal') expect(box.y + box.h, m.id).toBeLessThanOrEqual(slime.boxes.stand.h);
      }
    }
  });

  it.each(SUFFIXES)('puddle ring %s: reaches past the body in front and behind, in a wide band', (x) => {
    const { box } = onlyHit(move(`puddle-ring-${x}`));
    expect(box.x).toBeLessThan(-slime.boxes.stand.w / 2);
    expect(box.x + box.w).toBeGreaterThan(slime.boxes.stand.w / 2);
    expect([box.reach, onlyHit(move('tidal-slump')).box.reach]).toEqual([1, 0]);
  });
});

// --- the moves in play ------------------------------------------------------------------------------------------

const mask = (buttons: readonly Button[]): number => buttons.reduce((m, b) => m | (1 << BUTTON_ORDER.indexOf(b)), 0);
const STEPS: Readonly<Partial<Record<Motion, readonly (readonly [Sign, Sign])[]>>> = {
  forward: [[1, 0]],
  qcf: [[0, 1], [1, 1], [1, 0]],
  qcb: [[0, 1], [-1, 1], [-1, 0]],
  rise: [[1, 0], [0, 1], [1, 1]],
};

/** Plays real inputs through `step`. `slack` is the space between the two push boxes. */
class Sim {
  state: GameState;
  readonly events: GameEvent[] = [];
  private lock: readonly Button[] = [];

  constructor(options: { player?: string; dummy?: string; slack?: number; facing?: Facing; mode?: DummyMode; dummyControl?: 'dummy' | 'player' } = {}) {
    const { player = 'slime', dummy = 'dummy', slack = 500, facing = 1, mode = 'stand', dummyControl = 'dummy' } = options;
    this.state = createGame({ seed: 1, playerFighter: player, dummyFighter: dummy, dummyControl }, ctx);
    const half = [this.f, this.dummy].map((f) => f.pos.x - pushBox(f, ctx).x0).reduce((a, b) => a + b, 0);
    this.f.pos.x = 60000;
    this.f.facing = facing;
    this.dummy.pos.x = 60000 + facing * (half + slack);
    this.dummy.facing = facing === 1 ? -1 : 1;
    this.tick(2, [{ kind: 'set-dummy-mode', mode }]);
  }

  get f(): FighterState {
    return this.state.fighters[PLAYER]!;
  }

  get dummy(): FighterState {
    return this.state.fighters[DUMMY]!;
  }

  tick(count = 1, commands: Command[] = []): void {
    for (let i = 0; i < count; i++) {
      const result = step(this.state, i === 0 ? commands : [], ctx);
      this.state = result.state;
      this.events.push(...result.events);
    }
  }

  /** `fwd` is relative to the facing. */
  hold(fwd: Sign, z: Sign, buttons: readonly Button[], ticks = 1): void {
    this.tick(ticks, [{ kind: 'input', fighter: PLAYER, x: (fwd * this.f.facing || 0) as Sign, z, buttons: mask([...this.lock, ...buttons]) }]);
  }

  /** The motion and the buttons of a move. */
  input(m: Move): void {
    this.lock = m.input.motion === 'qcb' ? ['guard'] : [];
    const steps = STEPS[m.input.motion] ?? [];
    for (const [x, z] of steps) this.hold(x, z, [], 2);
    const [x, z] = steps.at(-1) ?? [0, 0];
    this.hold(x, z, m.input.buttons);
    this.lock = [];
    this.hold(0, 0, []);
  }

  until(done: () => boolean, what: string): void {
    for (let i = 0; !done(); i++) {
      if (i > 400) throw new Error(`${what} did not come`);
      this.tick();
    }
  }

  settle(): void {
    this.until(() => [this.f, this.dummy].every((f) => f.grounded && (f.status === 'neutral' || f.status === 'guard')), 'the end');
  }

  all(name: GameEvent['name']): GameEvent[] {
    return this.events.filter((e) => e.name === name);
  }

  started(): unknown[] {
    return this.all('move_started').map((e) => e.detail.moveId);
  }

  combos(): unknown[] {
    return this.all('combo_ended').map((e) => e.detail.hits);
  }

  fill(bars = 1): this {
    this.f.meter = bars * rules.meter.barPoints;
    return this;
  }

  /** Gives the slime the least points that start this move. */
  feedFor(m: Move): this {
    const points = Math.max(slime.mass!.steps[(m.mass?.minStep ?? 1) - 1]!.from, m.mass?.cost ?? 0);
    if (points > 0) this.tick(1, [{ kind: 'set-mass', fighter: PLAYER, mass: points }]);
    return this;
  }
}

const groundIds = listed.filter((id) => move(id).stance === 'ground');
const dummies = fighters.map((f) => f.id);
/** The bodies that a combo with light and medium hits can hold. Armor lets the others go on (core-armor.test.ts). */
const soft = fighters.filter((f) => rules.hit.armor[f.bodyType].length === 0).map((f) => f.id);
/** The first large fighter of the content. */
const large = fighters.find((f) => f.bodyType === 'large')!.id;

describe.each([1, -1] as const)('ooze in play, facing %i', (facing) => {
  it.each(groundIds)('%s starts from its input and touches each body of the roster', (id) => {
    for (const dummy of dummies) {
      // Two bars pay for each hyper.
      const sim = new Sim({ dummy, facing }).fill(2).feedFor(move(id));
      sim.input(move(id));
      sim.settle();
      expect(sim.started(), dummy).toEqual([id]);
      expect(sim.all('hit').length + sim.all('grab_connected').length, `${id} on ${dummy}`).toBeGreaterThan(0);
    }
  });

  it.each(DEVOURS)('%s hides the target inside the slime, hits it there and spits it out in front', (id, count) => {
    for (const dummy of dummies) {
      const sim = new Sim({ dummy, facing });
      sim.input(move(id));
      sim.until(() => sim.all('hit').some((e) => e.detail.hold === true), 'the first hit of the hold');
      expect(sim.all('grab_connected')[0]!.detail).toMatchObject({ moveId: id, hide: true });
      while (sim.dummy.status === 'thrown') {
        expect(hasBody(sim.dummy, ctx)).toBe(false);
        expect(sim.dummy.pos).toEqual(sim.f.pos);
        sim.tick();
      }
      expect(sim.all('grab_ended').map((e) => e.detail)).toMatchObject([{ moveId: id, end: 'throw', hide: true }]);
      expect(hasBody(sim.dummy, ctx)).toBe(true);
      sim.settle();
      expect(sim.all('hit').filter((e) => e.detail.hold === true)).toHaveLength(count);
      // The hit or the grab that starts the hold counts too.
      expect(sim.combos()).toEqual([1 + count]);
      expect((sim.dummy.pos.x - sim.f.pos.x) * facing).toBeGreaterThan(10000);
    }
  });
});

// Proposal, not confirmed by Bruno: each number.
describe('ooze in play: the mass', () => {
  const sizeOf = (f: FighterState): number[] => {
    const { x0, x1, y0, y1 } = hurtBox(f, ctx);
    return [x1 - x0, y1 - y0];
  };
  const setMass = (sim: Sim, mass: number): void => sim.tick(1, [{ kind: 'set-mass', fighter: PLAYER, mass }]);

  /** Walks to the dummy with the stick, until the space between the two push boxes is 0.05 m or less. Then the stick goes back. */
  function walkToDummy(sim: Sim): void {
    const space = (): number => {
      const [me, other] = [pushBox(sim.f, ctx), pushBox(sim.dummy, ctx)];
      return Math.max(other.x0 - me.x1, me.x0 - other.x1);
    };
    sim.hold(1, 0, []);
    sim.until(() => space() <= 500, 'the dummy');
    sim.hold(0, 0, [], 2);
  }

  /** The way of a walk of 60 ticks, away from the dummy. */
  function walk(sim: Sim): number {
    const from = sim.f.pos.x;
    sim.hold(-1, 0, [], 60);
    return Math.abs(sim.f.pos.x - from);
  }

  it.each(['slime', 'slime-cat', 'slime-dragon'])('%s eats four times and grows two steps, and then it walks more slowly', (player) => {
    const sim = new Sim({ player });
    expect(sizeOf(sim.f)).toEqual([8800, 7800]);
    const sizes: number[][] = [];
    for (let i = 0; i < 4; i++) {
      walkToDummy(sim);
      sim.input(move('gulp-lunge-l'));
      sim.settle();
      sizes.push(sizeOf(sim.f));
    }
    expect(sim.started()).toEqual(Array.from({ length: 4 }, () => 'gulp-lunge-l'));
    expect(sim.all('grab_ended').map((e) => e.detail.end)).toEqual(['throw', 'throw', 'throw', 'throw']);
    const fed = { fighter: PLAYER, cause: 'feed', moveId: 'gulp-lunge-l' };
    expect(sim.all('mass_changed').map((e) => e.detail)).toEqual([
      { ...fed, from: 0, to: 1, stepFrom: 1, stepTo: 1 }, { ...fed, from: 1, to: 2, stepFrom: 1, stepTo: 2 },
      { ...fed, from: 2, to: 3, stepFrom: 2, stepTo: 2 }, { ...fed, from: 3, to: 4, stepFrom: 2, stepTo: 3 },
    ]);
    expect(sizes).toEqual([[8800, 7800], [11440, 10140], [11440, 10140], [14080, 12480]]);
    expect([walk(sim), walk(new Sim({ player }))]).toEqual([10920, 15600]);
  });

  it.each(DEVOURS)('%s feeds one point', (id) => {
    const sim = new Sim();
    sim.input(move(id));
    sim.settle();
    expect(sim.all('mass_changed').map((e) => e.detail)).toMatchObject([{ from: 0, to: 1, cause: 'feed', moveId: id }]);
  });

  it('a knockdown at 4 points takes one point, and the body has the size of step 2 on that tick', () => {
    const sim = new Sim({ dummyControl: 'player' });
    setMass(sim, 4);
    expect(sizeOf(sim.f)).toEqual([14080, 12480]);
    // The fox kicks low: forward and HK, the tail sweep.
    const foxInput = (x: Sign, buttons: readonly Button[]): void =>
      sim.tick(1, [{ kind: 'input', fighter: DUMMY, x, z: 0, buttons: mask(buttons) }]);
    foxInput(sim.dummy.facing, []);
    foxInput(sim.dummy.facing, ['hk']);
    foxInput(0, []);
    sim.until(() => sim.all('knocked_down').length > 0, 'the knockdown');
    expect(sizeOf(sim.f)).toEqual([11440, 10140]);
    sim.settle();
    const seen = sim.events.filter((e) => e.name === 'knocked_down' || (e.name === 'mass_changed' && e.detail.cause !== 'command'));
    expect(seen.map((e) => [e.name, e.time])).toEqual([['knocked_down', seen[0]!.time], ['mass_changed', seen[0]!.time]]);
    expect(seen[0]!.detail.target).toBe(PLAYER);
    expect(seen[1]!.detail).toEqual({ fighter: PLAYER, from: 4, to: 3, cause: 'knockdown', stepFrom: 3, stepTo: 2, moveId: null });
  });

  /** The slime with these points, and the dummy at this distance in metres. */
  function at(mass: number, metres: number, options: ConstructorParameters<typeof Sim>[0] = {}): Sim {
    const sim = new Sim(options);
    sim.dummy.pos.x = sim.f.pos.x + metres * 10000;
    if (mass > 0) setMass(sim, mass);
    return sim;
  }
  const spent = (sim: Sim): unknown[] => sim.all('mass_changed').filter((e) => e.detail.cause !== 'command').map((e) => e.detail);
  const damages = (sim: Sim): unknown[] => sim.all('hit').map((e) => e.detail.damage);

  it('curd spit at 3 m with 2 points: one point, one shot and one hit of 80. The same input again starts no spit', () => {
    const sim = at(2, 3);
    sim.input(move('curd-spit-l'));
    // The shot flies longer than the move plays.
    sim.until(() => sim.all('projectile_ended').length > 0, 'the end of the shot');
    sim.settle();
    expect(sim.started()).toEqual(['curd-spit-l']);
    expect(spent(sim)).toEqual([{ fighter: PLAYER, from: 2, to: 1, cause: 'cost', stepFrom: 2, stepTo: 1, moveId: 'curd-spit-l' }]);
    expect(sim.all('projectile_spawned')).toHaveLength(1);
    expect(damages(sim)).toEqual([80]);
    sim.input(move('curd-spit-l'));
    sim.settle();
    expect(sim.started().filter((id) => id === 'curd-spit-l')).toHaveLength(1);
    expect(sim.all('projectile_spawned')).toHaveLength(1);
    expect(sim.f.mass).toBe(1);
  });

  it.each([['l', 2], ['m', 3], ['h', 4]] as const)('rolling boil %s at 1.5 m with 4 points: %i hits, and the last one knocks down', (x, count) => {
    const sim = at(4, 1.5);
    sim.input(move(`rolling-boil-${x}`));
    sim.settle();
    expect(sim.started()).toEqual([`rolling-boil-${x}`]);
    expect(sim.combos()).toEqual([count]);
    expect(damages(sim)).toEqual({ l: [45, 45], m: [42, 42, 37], h: [40, 40, 36, 32] }[x]);
    expect(sim.all('knocked_down')).toHaveLength(1);
    // The roll costs nothing.
    expect(spent(sim)).toEqual([]);
  });

  it('a light normal in the armor frames does not stop the roll', () => {
    const sim = at(4, 1.5, { dummyControl: 'player' });
    sim.input(move('rolling-boil-h'));
    sim.until(() => sim.f.move?.frame === 12, 'the armor');
    // The fox stands near enough for its jab.
    sim.dummy.pos.x = sim.f.pos.x + 11000;
    sim.tick(1, [{ kind: 'input', fighter: DUMMY, x: 0, z: 0, buttons: mask(['lp']) }]);
    sim.tick(1, [{ kind: 'input', fighter: DUMMY, x: 0, z: 0, buttons: 0 }]);
    sim.settle();
    const taken = sim.all('hit').filter((e) => e.detail.target === PLAYER);
    expect(taken.map((e) => e.detail.armor)).toEqual(['move']);
    const after = sim.all('hit').filter((e) => e.detail.target === DUMMY && e.detail.moveId === 'rolling-boil-h' && e.time >= taken[0]!.time);
    expect(after.length).toBeGreaterThan(0);
    expect(sim.all('move_ended').filter((e) => e.detail.fighter === PLAYER).map((e) => e.detail.reason)).toEqual(['done']);
  });

  it.each([...spitIds.map((id) => [id, 1] as const), ...boilIds.map((id) => [id, 3] as const)])('%s does not start with %i points', (id, points) => {
    for (const mass of [0, points]) {
      const sim = at(mass, 1);
      sim.input(move(id));
      sim.settle();
      expect(sim.started(), `${mass} points`).not.toContain(id);
      expect(sim.f.mass, `${mass} points`).toBe(mass);
    }
  });
});

describe('ooze in play: guard and combos', () => {
  it.each(SUFFIXES)('the guard stops gulp lunge %s, and the slime is late after it', (x) => {
    const sim = new Sim({ mode: 'guard-all' });
    sim.input(move(`gulp-lunge-${x}`));
    sim.settle();
    expect(sim.all('guarded')).toHaveLength(1);
    expect(sim.all('guarded')[0]!.detail.advantage as number).toBeLessThan(-5);
    expect(sim.all('grab_connected')).toEqual([]);
  });

  it('swallow whole beats the guard', () => {
    const sim = new Sim({ mode: 'guard-all' });
    sim.input(move('swallow-whole'));
    sim.settle();
    expect(sim.all('grab_ended')[0]!.detail).toMatchObject({ moveId: 'swallow-whole', end: 'throw' });
    // The damage scale takes a part of the last two hits.
    expect(sim.all('combo_ended')[0]!.detail.damage).toBeGreaterThanOrEqual(94);
  });

  function fullChain(dummy: string): Sim {
    const sim = new Sim({ dummy });
    for (const [id, , button] of GROUND) {
      // The hit stop of a medium hit is longer than the input buffer.
      sim.until(() => sim.f.hitStop === 0, 'the end of the hit stop');
      sim.hold(0, 0, [button]);
      sim.hold(0, 0, []);
      sim.until(() => sim.f.move?.moveId === id && sim.f.move.result === 'hit', id);
    }
    sim.settle();
    return sim;
  }

  it.each(soft)('the full chain is one combo of 6 hits on %s', (dummy) => {
    expect(fullChain(dummy).combos()).toEqual([6]);
  });

  it('the full chain on the large body: armor takes four hits, and the two heavy ones are a combo', () => {
    expect(fullChain(large).combos()).toEqual([1, 1, 1, 1, 2]);
  });

  it.each(soft)('chain, gulp lunge: the chain goes into the hold on %s', (dummy) => {
    const sim = new Sim({ dummy });
    for (const [id, , button] of GROUND.slice(0, 3)) {
      sim.hold(0, 0, [button]);
      sim.hold(0, 0, []);
      sim.until(() => sim.f.move?.moveId === id && sim.f.move.result === 'hit', id);
    }
    sim.input(move('gulp-lunge-l'));
    sim.settle();
    expect(sim.combos()).toEqual([3 + 1 + 3]);
  });

  it('high tide alone hits a standing target 13 times for 299 damage', () => {
    const sim = new Sim().fill();
    sim.input(move('high-tide'));
    sim.settle();
    expect(sim.all('hit').map((e) => e.detail.damage)).toEqual(Array.from({ length: 13 }, () => 23));
    expect(sim.all('combo_ended').map((e) => e.detail.damage)).toEqual([299]);
    expect(sim.f.meter).toBe(0);
  });

  describe('hyper 2 and hyper 3 (section 7 of the design of the hypers)', () => {
    /** Plays a hyper alone to its end. `metres` is the distance between the places of the two fighters, and `lift` puts the target in the air. */
    function play(id: string, options: { dummy?: string; mode?: DummyMode; metres?: number; lift?: number } = {}): Sim {
      const { metres, lift = 0, ...rest } = options;
      const sim = new Sim(rest).fill(2);
      if (metres !== undefined) sim.dummy.pos.x = sim.f.pos.x + metres * 10000;
      sim.input(move(id));
      if (lift > 0) {
        sim.until(() => sim.f.move?.frame === move(id).startup, 'the end of the startup');
        Object.assign(sim.dummy, { status: 'air', grounded: false, vel: { x: 0, y: 0, z: 0 } });
        sim.dummy.pos.y = lift;
      }
      sim.settle();
      expect(sim.started()).toEqual([id]);
      expect(sim.f.meter).toBe(2 * rules.meter.barPoints - move(id).meterCost);
      return sim;
    }
    const ticksOf = (sim: Sim): number => sim.all('move_ended')[0]!.time - sim.all('move_started')[0]!.time + 1;
    const results = (sim: Sim): unknown[] => sim.all('combo_ended').map((e) => [e.detail.hits, e.detail.damage]);

    it.each([['dummy', 0.7], ['bear', 1], ['quad', 1], ['slime', 0.85]] as const)('five wells: %s at %d m takes five hits and 300 damage', (dummy, metres) => {
      const sim = play('five-wells', { dummy, metres });
      expect(sim.all('hit').map((e) => e.detail.damage)).toEqual([60, 60, 60, 60, 60]);
      expect(results(sim)).toEqual([[5, 300]]);
      expect(ticksOf(sim)).toBeLessThanOrEqual(173 + 10);
    });

    it('five wells: a target at 3.5 m takes one hit', () => {
      expect(results(play('five-wells', { metres: 3.5 }))).toEqual([[1, 60]]);
    });

    it('five wells plays in full on a guard and on a miss', () => {
      const guard = play('five-wells', { metres: 0.7, mode: 'guard-all' });
      expect(guard.all('hit')).toEqual([]);
      expect(guard.all('guarded').length).toBeGreaterThan(0);
      expect(guard.all('guarded').at(-1)!.detail.advantage as number).toBeLessThan(-5);
      expect(ticksOf(guard)).toBeLessThanOrEqual(173 + 10);
      const miss = play('five-wells', { metres: 7 });
      expect([...miss.all('hit'), ...miss.all('guarded')]).toEqual([]);
      expect(ticksOf(miss)).toBe(30 + 12 + 25 + 26);
    });

    it.each([['dummy', 0.7, 0], ['dummy', 1.8, 0], ['dummy', 1, 6000], ['bear', 1, 0], ['quad', 1, 0]] as const)(
      'sinkhole feast takes %s at %d m and the height %i: 11 hits, 460 damage and a throw', (dummy, metres, lift) => {
        const sim = play('sinkhole-feast', { dummy, metres, lift });
        expect(results(sim)).toEqual([[11, 460]]);
        expect(sim.all('hit').filter((e) => e.detail.hold === true).map((e) => e.detail.damage)).toEqual(Array.from({ length: 10 }, () => 40));
        expect(sim.all('grab_ended').map((e) => e.detail)).toMatchObject([{ end: 'throw', hide: true }]);
        expect(ticksOf(sim)).toBeLessThanOrEqual(174 + 10);
      });

    it('sinkhole feast beats the guard, and a miss is one grab_missed and the recovery', () => {
      expect(results(play('sinkhole-feast', { metres: 1, mode: 'guard-all' }))).toEqual([[11, 460]]);
      const miss = play('sinkhole-feast', { metres: 7 });
      expect(miss.all('grab_missed')).toHaveLength(1);
      expect([...miss.all('hit'), ...miss.all('grab_connected')]).toEqual([]);
      expect(ticksOf(miss)).toBe(45 + 10 + 12 + 36);
    });
  });

  it.each(dummies)('high tide after a gulp lunge hits %s in the same combo', (dummy) => {
    const sim = new Sim({ dummy }).fill();
    sim.input(move('gulp-lunge-m'));
    // The motion comes in the hold, and the button comes with the end of it.
    sim.until(() => sim.dummy.status === 'thrown' && sim.dummy.ticksLeft === 10, 'the end of the hold');
    sim.input(move('high-tide'));
    sim.settle();
    expect(sim.started()).toEqual(['gulp-lunge-m', 'high-tide']);
    expect(sim.combos()).toHaveLength(1);
    expect(sim.combos()[0] as number).toBeGreaterThanOrEqual(1 + 4 + 3);
  });

  /** Launcher, follow jump, four air normals, double jump, two air normals, an air finisher. Each press comes `late` ticks after the first possible tick. */
  function airCombo(dummy: string, finisher: Button, late: number): Sim {
    const sim = new Sim({ dummy });
    let hits = 0;
    const press = (button: Button): void => {
      sim.until(() => sim.f.hitStop === 0, 'the end of the hit stop');
      sim.tick(late);
      sim.hold(0, 0, [button]);
    };
    const strike = (button: Button): void => {
      press(button);
      hits += 1;
      sim.until(() => sim.all('hit').length >= hits, `hit ${hits} (${button}) on ${dummy}, ${late} late`);
    };
    sim.input(move('geyser-hoist'));
    hits = 1;
    sim.until(() => sim.all('hit').length === 1 && sim.f.hitStop === 0 && (sim.f.move?.frame ?? 0) >= 16, 'the jump cancel');
    press('jump');
    for (const button of ['lp', 'lk', 'mp', 'mk'] as const) strike(button);
    press('jump');
    strike('lp');
    strike('mk');
    strike(finisher);
    return sim;
  }

  it.each(soft)('the air combo of round 6 has 8 hits on %s, with the spike and the bounce', (dummy) => {
    for (const finisher of ['hp', 'hk'] as const) {
      for (const late of [0, 1, 2, 3]) {
        const sim = airCombo(dummy, finisher, late);
        expect(sim.all('jumped').filter((e) => e.detail.fighter === PLAYER).map((e) => e.detail.kind)).toEqual(['follow', 'air']);
        sim.until(() => sim.all('bounced').length === 1, 'the bounce');
        sim.settle();
        expect(sim.combos()).toEqual([8]);
      }
    }
  });

  // The light normals are low and fast: the player must wait before a press. The medium ones work at the first free tick.
  it.each(soft)('a medium ground normal hits %s in the bounce', (dummy) => {
    for (const finisher of ['hp', 'hk'] as const) {
      for (const button of ['mp', 'mk'] as const) {
        const sim = airCombo(dummy, finisher, 0);
        sim.until(() => sim.f.grounded && sim.f.status === 'neutral', 'the landing');
        sim.hold(0, 0, [button]);
        sim.settle();
        expect(sim.combos(), `${finisher}, ${button}`).toEqual([9]);
      }
    }
  });
});
