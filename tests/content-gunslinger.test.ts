// The gunslinger move list (GDD, section 26, and docs/styles/gunslinger.md). The tables here are a copy of the design, and not
// of content/moves.json. The last blocks play the moves with real inputs through `step`.

import { describe, expect, it } from 'vitest';
import type { Button, Hit, Motion, Move } from '../src/content/schema.ts';
import {
  BUTTON_ORDER, createGame, DUMMY, PLAYER, step,
  type Command, type DummyMode, type Facing, type FighterState, type GameEvent, type GameState, type InputMode, type Sign,
} from '../src/core/index.ts';
import { loadContext } from './helpers/context.ts';

const ctx = loadContext();
const { fighters, rules, styles } = ctx.content;
const mesquite = ctx.fighterById.get('hare')!;
const fox = ctx.fighterById.get('fox')!;
const style = styles.find((s) => s.id === 'gunslinger')!;
const listed = style.moves;

function move(id: string): Move {
  const m = ctx.moveById.get(id);
  if (!m) throw new Error(`no move "${id}"`);
  return m;
}

type Shot = NonNullable<Hit['shot']>;
/** A box of the design, in centimetres: the near and the far edge, the low and the high edge. The last value is the reach, in planes. */
const cm = (x0: number, x1: number, y0: number, y1: number, reach: Hit['box']['reach'] = 0): Hit['box'] =>
  ({ x: x0 * 100, y: y0 * 100, w: (x1 - x0) * 100, h: (y1 - y0) * 100, reach });

type Frames = readonly [startup: number, active: number, recovery: number];
/** One hit window: first frame, last frame, box, reach down, damage, stun on hit, stun on guard, direction of the shot. */
type Window = readonly [number, number, Hit['box'], number, number, number, number, Shot?];
type Gives = readonly [form: string, frame: number];

// id, name, button, frames, damage, box, reach down, stun on hit, stun on guard, shot, form. The order is the chain.
type NormalRow = readonly [string, string, Button, Frames, number, Hit['box'], number, number, number, (Shot | undefined)?, Gives?];
const GROUND: readonly NormalRow[] = [
  ['snap-shot', 'Snap shot', 'lp', [5, 2, 9], 25, cm(15, 90, 110, 130), 4500, 14, 9, 'forward'],
  ['dust-scuff', 'Dust scuff', 'lk', [6, 3, 9], 30, cm(10, 95, 10, 50), 0, 15, 9],
  ['hip-shot', 'Hip shot', 'mp', [7, 2, 14], 42, cm(15, 125, 90, 115), 3000, 18, 12, 'forward'],
  ['jig-kick', 'Jig kick', 'mk', [8, 4, 14], 52, cm(10, 115, 70, 110), 1000, 20, 13],
  ['both-barrels', 'Both barrels', 'hp', [10, 2, 18], 72, cm(20, 160, 100, 145), 4000, 23, 11, 'forward', ['fold', 18]],
  ['deep-curtsy', 'Deep curtsy', 'hk', [12, 4, 18], 85, cm(10, 135, 30, 95), 2000, 25, 13, undefined, ['bow', 22]],
];

// id, name, button, frames with the landing recovery, damage, box, stun on hit, stun on guard, shot. The order is the chain.
type AirRow = readonly [string, string, Button, Frames, number, Hit['box'], number, number, Shot?];
const AIR: readonly AirRow[] = [
  ['air-snap', 'Air snap', 'lp', [4, 6, 4], 25, cm(0, 95, 60, 100), 14, 10, 'forward'],
  ['hop-knee', 'Hop knee', 'lk', [5, 6, 4], 30, cm(0, 80, 30, 80), 14, 10],
  ['skeet-shot', 'Skeet shot', 'mp', [6, 6, 5], 42, cm(0, 135, 50, 100), 18, 13, 'forward'],
  ['high-step', 'High step', 'mk', [7, 6, 5], 50, cm(0, 105, 25, 75), 18, 13],
  ['plumb-shot', 'Plumb shot', 'hp', [8, 6, 6], 65, cm(15, 75, -90, 100), 20, 16, 'down'],
  ['hoedown', 'Hoedown', 'hk', [9, 6, 6], 75, cm(0, 115, -10, 70), 20, 16],
];

interface FollowRow {
  readonly id: string;
  readonly name: string;
  readonly button: Button;
  readonly strength: Move['strength'];
  readonly needs: string;
  readonly gives?: Gives;
  readonly frames: Frames;
  readonly windows: readonly Window[];
  /** The last frame of the cancel into a hyper. */
  readonly hyperTo: number;
  /** The first frame, the last frame and the speed of the step. */
  readonly step?: readonly [number, number, number];
}
const UNFOLD = cm(25, 200, 100, 130);
const LINE = cm(40, 300, 110, 135);
const FOLLOW: readonly FollowRow[] = [
  { id: 'skim-shot', name: 'Skim shot', button: 'lp', strength: 'special', needs: 'bow', gives: ['fold', 17], frames: [9, 2, 18], hyperTo: 19,
    windows: [[10, 11, cm(30, 240, 15, 45), 0, 40, 23, 11, 'forward']] },
  { id: 'upbeat', name: 'Upbeat', button: 'lk', strength: 'medium', needs: 'bow', gives: ['span', 15], frames: [6, 3, 18], hyperTo: 17, step: [1, 6, 300],
    windows: [[7, 9, cm(10, 100, 40, 150), 0, 38, 24, 12]] },
  { id: 'rafter-shot', name: 'Rafter shot', button: 'hp', strength: 'special', needs: 'bow', frames: [10, 3, 24], hyperTo: 21, step: [2, 9, 700],
    windows: [[11, 13, cm(10, 90, 30, 240), 0, 75, 0, 16, 'up']] },
  { id: 'unfold', name: 'Unfold', button: 'lp', strength: 'special', needs: 'fold', gives: ['span', 20], frames: [8, 6, 18], hyperTo: 22,
    windows: [[9, 10, UNFOLD, 4500, 22, 14, 10, 'forward'], [13, 14, UNFOLD, 4500, 26, 23, 11, 'forward']] },
  { id: 'wind-down', name: 'Wind-down', button: 'lk', strength: 'medium', needs: 'fold', gives: ['bow', 17], frames: [7, 4, 18], hyperTo: 19,
    windows: [[8, 11, cm(10, 115, 20, 100), 0, 40, 25, 13]] },
  { id: 'swing-doors', name: 'Swing doors', button: 'hp', strength: 'special', needs: 'fold', frames: [11, 3, 24], hyperTo: 22,
    windows: [[12, 14, cm(25, 220, 100, 135), 4500, 85, 0, 16, 'forward'], [12, 14, cm(-220, -25, 100, 135), 4500, 85, 0, 16, 'back']] },
  { id: 'sight-line', name: 'Sight line', button: 'lp', strength: 'special', needs: 'span', gives: ['bow', 18], frames: [10, 2, 18], hyperTo: 20,
    windows: [[11, 12, LINE, 4500, 45, 23, 11, 'forward']] },
  { id: 'sashay', name: 'Sashay', button: 'lk', strength: 'medium', needs: 'span', gives: ['fold', 18], frames: [8, 4, 18], hyperTo: 20, step: [1, 8, 700],
    windows: [[9, 12, cm(10, 120, 60, 110), 1000, 40, 25, 13]] },
  { id: 'closing-time', name: 'Closing time', button: 'hp', strength: 'special', needs: 'span', frames: [12, 10, 25], hyperTo: 30,
    windows: [[13, 14, LINE, 4500, 28, 14, 12, 'forward'], [17, 18, LINE, 4500, 28, 14, 12, 'forward'], [21, 22, LINE, 4500, 50, 0, 16, 'forward']] },
];

// id, name, button, frames, damage, box, reach down, stun on hit, stun on guard, shot, form, step
type SpecialRow = readonly [string, string, Button, Frames, number, Hit['box'], number, number, number, (Shot | undefined)?, Gives?, (readonly [number, number, number])?];
const SPECIALS: readonly SpecialRow[] = [
  ['long-report-l', 'Long report', 'lp', [11, 2, 20], 55, cm(40, 240, 110, 135), 4500, 20, 14, 'forward'],
  ['long-report-m', 'Long report', 'mp', [13, 2, 22], 60, cm(40, 290, 110, 135), 4500, 20, 14, 'forward'],
  ['long-report-h', 'Long report', 'hp', [15, 2, 24], 65, cm(40, 340, 110, 135), 4500, 20, 14, 'forward'],
  ['promenade-l', 'Promenade', 'lk', [9, 3, 18], 40, cm(10, 105, 10, 55), 0, 24, 12, undefined, ['bow', 18], [3, 9, 800]],
  // The build added the reach down: without it, this push goes over a crouch and over the slimes.
  ['promenade-m', 'Promenade', 'mk', [10, 3, 18], 45, cm(10, 95, 90, 140), 2500, 24, 12, undefined, ['fold', 19], [3, 10, 900]],
  ['promenade-h', 'Promenade', 'hk', [12, 3, 18], 50, cm(10, 130, 70, 115), 1000, 24, 12, undefined, ['span', 21], [3, 12, 950]],
];

/** The shots of Powder reel: first frame, last frame, box, reach down, damage, direction. */
const REEL_LINE = cm(30, 300, 110, 135, 2);
const REEL: readonly (readonly [number, number, Hit['box'], number, number, Shot])[] = [
  [9, 10, cm(30, 300, 15, 60, 2), 0, 40, 'forward'], [14, 15, cm(30, 300, 90, 140, 2), 3000, 40, 'forward'],
  [20, 21, cm(25, 260, 100, 135, 2), 4500, 40, 'forward'], [20, 21, cm(-260, -25, 100, 135, 2), 4500, 40, 'back'],
  [26, 27, REEL_LINE, 4500, 40, 'forward'], [31, 32, cm(-300, -30, 110, 135, 2), 4500, 40, 'back'],
  [36, 37, REEL_LINE, 4500, 40, 'forward'], [44, 48, cm(30, 340, 60, 160, 2), 0, 100, 'forward'],
];

const chainIds = GROUND.map((r) => r[0]);
const airIds = AIR.map((r) => r[0]);
const HYPERS = ['powder-reel', 'brass-hail', 'full-broadside'];
const strengthOf = (b: Button): string => (b.startsWith('l') ? 'light' : b.startsWith('m') ? 'medium' : 'heavy');
const formOf = (gives?: Gives, needs?: string): Move['form'] =>
  (gives || needs ? { ...(needs ? { needs } : {}), ...(gives ? { gives: gives[0], fromFrame: gives[1] } : {}) } : undefined);
const stepOf = (row?: readonly [number, number, number]): Move['selfMotion'] => (row ? [{ fromFrame: row[0], toFrame: row[1], vx: row[2], vy: 0 }] : []);
const factsOf = ({ fromFrame, toFrame, box, reachDown = 0, damage, hitStun, blockStun, shot }: Hit): unknown[] =>
  [fromFrame, toFrame, box, reachDown, damage, hitStun, blockStun, shot];
const both = ['hit', 'guard'];

describe('gunslinger: the tables of the design', () => {
  it('has 34 moves and 30 names in the order of the design, and no name of another style', () => {
    const ids = [
      ...chainIds, ...airIds, 'high-salute', 'sawdust-sweep', 'skim-shot', 'upbeat', 'rafter-shot', 'unfold', 'wind-down', 'closed-hold', 'swing-doors',
      'sight-line', 'sashay', 'closing-time', ...SPECIALS.map((r) => r[0]), 'twirl-out', ...HYPERS,
    ];
    expect(ids).toHaveLength(34);
    expect(listed).toEqual(ids);
    const names = new Set(ids.map((id) => move(id).name));
    expect(names.size).toBe(30);
    const others = ctx.content.moves.filter((m) => !listed.includes(m.id));
    expect(others.length + ids.length).toBe(ctx.content.moves.length);
    expect(others.filter((m) => names.has(m.name)).map((m) => m.id)).toEqual([]);
  });

  it('gives each move an input of its own in its form', () => {
    const inputs = listed.map(move).map((m) => `${m.stance} ${m.form?.needs ?? ''} ${m.input.motion} ${[...m.input.buttons].sort().join('+')}`);
    expect(new Set(inputs).size).toBe(listed.length);
    expect(listed.filter((id) => move(id).onlyFrom)).toEqual([]);
  });

  it('Mesquite has the body of the fox, and the health and the movement of the design', () => {
    expect(mesquite).toMatchObject({ name: 'Mesquite', species: 'rabbit', bodyType: 'normal', bodyPlan: 'biped', styleId: 'gunslinger', health: 950 });
    expect(mesquite.boxes).toEqual(fox.boxes);
    expect(ctx.movementByFighter.get('hare')).toEqual({
      ...rules.movement, walkSpeedX: 420, dashSpeed: 950, dashTicks: 16, backdashSpeed: 850, backdashTicks: 13, jumpSpeedX: 420,
    });
  });

  it('has three forms of 30 ticks, and it lends the three records of the long shot', () => {
    expect(style.forms).toEqual([['bow', 'Bow'], ['fold', 'Fold'], ['span', 'Span']].map(([id, name]) => ({ id, name, ticks: 30 })));
    expect(style.lends).toEqual(['long-report-l', 'long-report-m', 'long-report-h']);
  });

  it.each(GROUND.map((r) => [r[0], r] as const))('%s', (id, [, name, button, frames, damage, box, down, hitStun, blockStun, shot, gives]) => {
    const m = move(id);
    const [startup, active, recovery] = frames;
    expect(m).toMatchObject({
      name, type: 'strike', group: 'normal', stance: 'ground', strength: strengthOf(button), startup, active, recovery,
      chainStep: chainIds.indexOf(id) + 1, input: { motion: 'none', buttons: [button] }, endsOnLanding: false, selfMotion: [],
    });
    expect(m.hits.map(factsOf)).toEqual([[startup + 1, startup + active, box, down, damage, hitStun, blockStun, shot]]);
    expect(m.form).toEqual(formOf(gives));
    expect(m.cancels).toEqual(['chain', 'command', 'special', 'hyper'].map((into) => ({ into, on: both, fromFrame: startup + 1, toFrame: startup + active + recovery })));
  });

  it.each(AIR.map((r) => [r[0], r] as const))('%s', (id, [, name, button, frames, damage, box, hitStun, blockStun, shot]) => {
    const m = move(id);
    const chainStep = airIds.indexOf(id) + 1;
    const [startup, active, recovery] = frames;
    expect(m).toMatchObject({
      name, type: 'strike', group: 'normal', stance: 'air', strength: strengthOf(button), startup, active, recovery, chainStep,
      input: { motion: 'none', buttons: [button] }, endsOnLanding: true,
    });
    // The window of a shot is the first three active frames.
    expect(m.hits.map(factsOf)).toEqual([[startup + 1, startup + (shot ? 3 : active), box, 0, damage, hitStun, blockStun, shot]]);
    expect(m.hits[0]).toMatchObject({ push: 400, knockdown: chainStep >= 5 });
    expect(m.hits[0]!.spike).toEqual(chainStep >= 5 ? { vx: 40, speedDown: 1500, bounceSpeed: 1500 } : undefined);
    const window = { fromFrame: startup + 1, toFrame: 44 };
    expect(m.cancels).toEqual([{ into: 'chain', on: both, ...window }, { into: 'jump', on: ['hit'], ...window }]);
  });

  it('the two command normals', () => {
    const [salute, sweep] = [move('high-salute'), move('sawdust-sweep')];
    for (const [m, button, frames] of [[salute, 'hp', [9, 3, 25]], [sweep, 'hk', [11, 5, 25]]] as const) {
      expect(m).toMatchObject({ type: 'strike', group: 'command', strength: 'heavy', stance: 'ground', input: { motion: 'forward', buttons: [button] } });
      expect([m.startup, m.active, m.recovery]).toEqual(frames);
    }
    expect(salute.hits.map(factsOf)).toEqual([[10, 12, cm(10, 80, 60, 220), 0, 70, 0, 16, 'up']]);
    expect(salute.hits[0]).toMatchObject({ launch: { vx: 300, vy: 1300 }, knockdown: false, push: 300 });
    expect(salute.cancels).toEqual([{ into: 'jump', on: ['hit'], fromFrame: 13, toFrame: 37 }]);
    expect(sweep.hits.map(factsOf)).toEqual([[12, 16, cm(5, 130, 0, 35, 1), 0, 70, 0, 16, undefined]]);
    expect(sweep.hits[0]).toMatchObject({ launch: null, knockdown: true, push: 300 });
    expect(sweep.cancels).toEqual([]);
  });

  it.each(FOLLOW.map((r) => [r.id, r] as const))('%s', (id, row) => {
    const m = move(id);
    const [startup, active, recovery] = row.frames;
    expect(m).toMatchObject({
      name: row.name, type: id === 'sashay' ? 'rush' : 'strike', group: 'command', stance: 'ground', strength: row.strength, startup, active, recovery,
      chainStep: null, input: { motion: 'none', buttons: [row.button] }, safe: [],
    });
    expect(m.form).toEqual(formOf(row.gives, row.needs));
    expect(m.hits.map(factsOf)).toEqual(row.windows.map((w) => (w.length === 8 ? w : [...w, undefined])));
    expect(m.selfMotion).toEqual(stepOf(row.step));
    const hyper = { into: 'hyper', on: both, fromFrame: startup + 1, toFrame: row.hyperTo };
    expect(m.cancels).toEqual(id === 'rafter-shot' ? [{ into: 'jump', on: ['hit'], fromFrame: 14, toFrame: 37 }, hyper] : [hyper]);
    expect(row.hyperTo).toBe(startup + active + 8);
  });

  it('the finishers: a launcher in Bow, and a knockdown in Fold and in Span', () => {
    expect(move('rafter-shot').hits[0]).toMatchObject({ launch: { vx: 250, vy: 1350 }, knockdown: false });
    expect(move('swing-doors').hits.map((h) => [h.knockdown, h.push])).toEqual([[true, 700], [true, 700]]);
    expect(move('closing-time').hits.map((h) => [h.knockdown, h.push])).toEqual([[false, 120], [false, 120], [true, 700]]);
  });

  it.each(SPECIALS.map((r) => [r[0], r] as const))('%s', (id, [, name, button, frames, damage, box, down, hitStun, blockStun, shot, gives, steps]) => {
    const m = move(id);
    const [startup, active, recovery] = frames;
    expect(m).toMatchObject({
      name, type: shot ? 'strike' : 'rush', group: 'special', strength: 'special', stance: 'ground', startup, active, recovery,
      input: { motion: 'qcf', buttons: [button] }, safe: [],
    });
    expect(m.hits.map(factsOf)).toEqual([[startup + 1, startup + active, box, down, damage, hitStun, blockStun, shot]]);
    expect(m.hits[0]!.push).toBe(shot ? 400 : 240);
    expect(m.form).toEqual(formOf(gives));
    expect(m.selfMotion).toEqual(stepOf(steps));
    expect(m.cancels).toEqual([{ into: 'hyper', on: both, fromFrame: startup + 1, toFrame: startup + active + 8 }]);
  });

  it('the two grabs', () => {
    expect(move('closed-hold')).toMatchObject({
      name: 'Closed hold', type: 'grab', group: 'command', startup: 8, active: 1, recovery: 26, input: { motion: 'none', buttons: ['mk'] },
      form: { needs: 'fold' }, cancels: [],
      grab: {
        rangeTmm: 9500, damage: 30, holdTicks: 24, pull: { ticks: 4, x: 6000, y: 0 },
        holdHits: { count: 2, firstTick: 8, gapTicks: 8, damage: 35 }, throw: { vx: 600, vy: 900 },
      },
    });
    expect(move('twirl-out')).toMatchObject({
      name: 'Twirl out', type: 'grab', group: 'throw', startup: 5, active: 1, recovery: 24, input: { motion: 'none', buttons: ['lp', 'lk'] }, cancels: [],
      grab: {
        rangeTmm: 7500, damage: 30, holdTicks: 20, pull: { ticks: 4, x: 6000, y: 0 }, holdHits: { count: 1, firstTick: 12, damage: 60 }, throw: { vx: 650, vy: 850 },
      },
    });
  });

  it('the three hypers have the inputs, the costs and the freezes of the hyper design', () => {
    const facts = HYPERS.map(move).map((m) => [m.input.motion, m.input.buttons.join('+'), m.hyperKind, m.meterCost, m.freezeTicks, m.startup, m.active, m.recovery, m.cancels.length]);
    expect(facts).toEqual([
      ['qcf', 'lp+mp', 'martial', 1000, 30, 8, 40, 34, 0], ['qcf', 'lk+mk', 'beatdown', 1000, 30, 8, 24, 32, 0], ['qcf', 'hp+hk', 'beam', 2000, 45, 10, 48, 34, 0],
    ]);
    const [reel, hail, broadside] = HYPERS.map(move);
    expect(reel!.hits.map(({ fromFrame, toFrame, box, reachDown = 0, damage, shot }) => [fromFrame, toFrame, box, reachDown, damage, shot])).toEqual(REEL);
    expect(reel!.hits.at(-1)!.launch).toEqual({ vx: 500, vy: 1100 });
    expect(reel!.safe).toEqual([{ fromFrame: 1, toFrame: 8, against: 'all' }]);
    expect(hail).toMatchObject({
      type: 'rush', endsOnGuard: true, hits: [{ fromFrame: 9, toFrame: 32, damage: 30, grabs: true, blockStun: 22 }], selfMotion: stepOf([5, 32, 1100]),
      grab: { holdTicks: 40, attackerWaits: true, pull: { x: 5500 }, holdHits: { count: 6, firstTick: 6, gapTicks: 6, damage: 45 }, throw: { vx: 500, vy: 900 } },
    });
    expect(broadside).toMatchObject({ type: 'beam', beam: { box: cm(40, 700, 50, 180, 2), hitEveryTicks: 3, hit: { reachDown: 2000, damage: 28, hitStun: 14, blockStun: 12, push: 60 } } });
  });

  it('the damage of the hypers before the scale is 300, 300 and 448', () => {
    const front = REEL.filter((r) => r[5] === 'forward').reduce((sum, r) => sum + r[4], 0);
    const { hits, grab } = move('brass-hail');
    const { active, beam } = move('full-broadside');
    expect([front, hits[0]!.damage + grab!.holdHits!.count * grab!.holdHits!.damage, Math.ceil(active / beam!.hitEveryTicks) * beam!.hit.damage]).toEqual([300, 300, 448]);
  });
});

describe('gunslinger: the pattern and the balance', () => {
  const givers = listed.map(move).filter((m) => m.form?.gives);

  it('each move that gives a form has the pattern of the design', () => {
    expect(givers.map((m) => m.id)).toEqual(['both-barrels', 'deep-curtsy', 'skim-shot', 'upbeat', 'unfold', 'wind-down', 'sight-line', 'sashay', 'promenade-l', 'promenade-m', 'promenade-h']);
    for (const m of givers) {
      const last = m.hits.at(-1)!;
      const active = m.active - (last.fromFrame - m.hits[0]!.fromFrame);
      expect([m.recovery, m.form!.fromFrame, last.hitStun, last.blockStun], m.id).toEqual([18, m.startup + m.active + 6, 21 + active, 9 + active]);
    }
  });

  it('no normal gives a link: the best advantage at the plain end is less than the fastest startup', () => {
    const advantage = (m: Move): number => m.hits[0]!.hitStun - (m.active + m.recovery - 1);
    const ground = chainIds.map(move);
    expect(ground.map(advantage)).toEqual([4, 4, 3, 3, 4, 4]);
    expect(Math.max(...ground.map(advantage))).toBeLessThan(Math.min(...ground.map((m) => m.startup)));
  });

  it('the full chain does 306 damage, 15 percent less than the 360 of the brawler', () => {
    expect(GROUND.reduce((sum, r) => sum + r[4], 0)).toBe(306);
  });

  it('has no projectile', () => {
    expect(listed.filter((id) => move(id).projectile)).toEqual([]);
  });
});

// --- the moves in play ------------------------------------------------------------------------------------------

const mask = (buttons: readonly Button[]): number => buttons.reduce((m, b) => m | (1 << BUTTON_ORDER.indexOf(b)), 0);
const STEPS: Readonly<Partial<Record<Motion, readonly (readonly [Sign, Sign])[]>>> = { forward: [[1, 0]], qcf: [[0, 1], [1, 1], [1, 0]] };
const BAR = rules.meter.barPoints;
/** The start of each combo of the design: 0.6 m from the dummy. */
const START = 6000;

interface SimOptions {
  readonly distance?: number;
  readonly dummy?: string;
  readonly facing?: Facing;
  readonly mode?: DummyMode;
  readonly inputMode?: InputMode;
  readonly bars?: number;
}

/** Plays real inputs of Mesquite through `step`. The two fighters are on one plane. */
class Sim {
  state: GameState;
  readonly events: GameEvent[] = [];

  constructor({ distance = START, dummy = 'dummy', facing = 1, mode = 'stand', inputMode = 'manual', bars = 0 }: SimOptions = {}) {
    this.state = createGame({ seed: 1, playerFighter: 'hare', dummyFighter: dummy, playerInputMode: inputMode, playerMeter: bars * BAR }, ctx);
    this.f.pos.x = rules.room.lengthTmm >> 1;
    this.f.facing = facing;
    this.dummy.pos.x = this.f.pos.x + facing * distance;
    this.dummy.facing = facing === 1 ? -1 : 1;
    this.tick(2, [{ kind: 'set-dummy-mode', mode }, { kind: 'set-dummy-height', height: mode === 'guard-all' ? 'match' : 'stand' }]);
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
      // No pistol makes an object.
      expect(this.state.projectiles).toEqual([]);
    }
  }

  /** `fwd` is relative to the facing. */
  hold(fwd: Sign, z: Sign, buttons: readonly Button[], ticks = 1): void {
    this.tick(ticks, [{ kind: 'input', fighter: PLAYER, x: (fwd * this.f.facing || 0) as Sign, z, buttons: mask(buttons) }]);
  }

  press(...buttons: Button[]): void {
    this.hold(0, 0, buttons);
    this.hold(0, 0, []);
  }

  motion(m: Move): void {
    for (const [x, z] of STEPS[m.input.motion] ?? []) this.hold(x, z, [], 2);
  }

  /** The buttons of a move, with the stick on the last step of its motion. */
  finish(m: Move): void {
    const [x, z] = STEPS[m.input.motion]?.at(-1) ?? [0, 0];
    this.hold(x, z, m.input.buttons);
    this.hold(0, 0, []);
  }

  input(m: Move): void {
    this.motion(m);
    this.finish(m);
  }

  until(done: () => boolean, what: string): void {
    for (let i = 0; !done(); i++) {
      if (i > 800) throw new Error(`${what} did not come`);
      this.tick();
    }
  }

  untilHit(id: string, count = 1): void {
    this.until(() => this.hits().filter(([m]) => m === id).length >= count, `hit ${count} of ${id}`);
  }

  settle(): void {
    this.until(() => this.state.fighters.every((f) => f.grounded && (f.status === 'neutral' || f.status === 'guard'))
      && this.state.beams.length === 0 && this.dummy.combo.hits === 0, 'the end');
  }

  /** Presses these ground normals. Each one must hit. Each press comes `late` ticks after the first possible one. */
  chain(ids: readonly string[], late = 0): void {
    for (const [i, id] of ids.entries()) {
      if (i > 0) this.untilFree(late);
      this.press(...move(id).input.buttons);
      this.untilHit(id);
    }
  }

  untilFree(late: number): void {
    this.until(() => this.f.hitStop === 0, 'the end of the hit stop');
    this.tick(late);
  }

  /** Waits for this form, then presses the button of its follow move `late` ticks after the first possible tick. */
  follow(form: string, id: string, late = 0): void {
    this.until(() => this.f.form === style.forms!.findIndex((f) => f.id === form), `the form ${form}`);
    this.tick(late);
    this.press(...move(id).input.buttons);
    expect(this.started().at(-1)).toBe(id);
  }

  /** The motion of a special or a hyper goes in the hit stop of the last hit. The buttons come `late` ticks after the first possible tick. */
  cancelInto(id: string, late = 0): void {
    this.motion(move(id));
    this.untilFree(late);
    this.finish(move(id));
    this.until(() => this.started().at(-1) === id, `the start of ${id}`);
  }

  all(name: GameEvent['name']): GameEvent[] {
    return this.events.filter((e) => e.name === name);
  }

  started(): unknown[] {
    return this.all('move_started').filter((e) => e.detail.fighter === PLAYER).map((e) => e.detail.moveId);
  }

  /** The moves and the damage of the hits of the player. */
  hits(): (readonly [unknown, unknown])[] {
    return this.all('hit').filter((e) => e.detail.attacker === PLAYER).map((e) => [e.detail.moveId, e.detail.damage]);
  }

  /** The forms that started and that ended, in order. */
  forms(): string[] {
    return this.events.flatMap((e) => (e.name === 'form_started' ? [`+${e.detail.form}`] : e.name === 'form_ended' ? [`-${e.detail.form} ${e.detail.reason}`] : []));
  }

  shots(): { time: number; moveId: string; hit: number; direction: unknown; box: Record<'x0' | 'x1' | 'y0' | 'y1', number> }[] {
    return this.all('shot_fired').map((e) => ({ time: e.time, ...e.detail }) as never);
  }
}

/** One `combo_ended` event with the hits and the damage of the result line, and the damage of each hit. */
function expectCombo(sim: Sim, ids: readonly string[], damage: readonly number[], total: number): void {
  sim.settle();
  expect(sim.hits().map((h) => h[1])).toEqual(damage);
  expect(sim.hits().map((h) => h[0]).filter((id, i, all) => id !== all[i - 1])).toEqual(ids);
  expect(sim.all('combo_ended').map((e) => [e.detail.hits, e.detail.damage])).toEqual([[damage.length, total]]);
}

const LATE = [0, 1, 2, 3];
// All hits of a hyper have one scale, the one of its first hit. It is 60 percent in combo 3, 70 in combo 4 and 80 in combo 5.
const RESULTS: { name: string; bars: number; play: (sim: Sim, late: number) => void; ids: string[]; damage: number[]; total: number }[] = [
  {
    name: 'combo 1, the chain into the flow', bars: 0,
    play: (sim, late) => {
      sim.chain(chainIds.slice(0, 5), late);
      sim.follow('fold', 'unfold', late);
      sim.follow('span', 'sight-line', late);
      sim.follow('bow', 'rafter-shot', late);
    },
    ids: ['snap-shot', 'dust-scuff', 'hip-shot', 'jig-kick', 'both-barrels', 'unfold', 'sight-line', 'rafter-shot'],
    damage: [25, 30, 37, 41, 50, 13, 13, 18, 22], total: 249,
  },
  {
    name: 'combo 2, the kick route', bars: 0,
    play: (sim, late) => {
      sim.chain(['hip-shot', 'jig-kick', 'deep-curtsy'], late);
      sim.follow('bow', 'upbeat', late);
      sim.follow('span', 'sashay', late);
      sim.follow('fold', 'swing-doors', late);
    },
    ids: ['hip-shot', 'jig-kick', 'deep-curtsy', 'upbeat', 'sashay', 'swing-doors'],
    damage: [42, 52, 76, 30, 28, 51], total: 279,
  },
  {
    name: 'combo 3, the flow into the martial hyper', bars: 1,
    play: (sim, late) => {
      sim.chain(['hip-shot', 'jig-kick', 'both-barrels'], late);
      sim.follow('fold', 'unfold', late);
      sim.untilHit('unfold', 2);
      sim.cancelInto('powder-reel', late);
    },
    ids: ['hip-shot', 'jig-kick', 'both-barrels', 'unfold', 'powder-reel'],
    damage: [42, 52, 64, 17, 18, 24, 24, 24, 24, 24, 60], total: 373,
  },
  {
    name: 'combo 4, the long shot into the beam', bars: 2,
    play: (sim, late) => {
      sim.chain(['hip-shot', 'jig-kick', 'both-barrels'], late);
      sim.cancelInto('long-report-h', late);
      sim.untilHit('long-report-h');
      sim.cancelInto('full-broadside', late);
    },
    ids: ['hip-shot', 'jig-kick', 'both-barrels', 'long-report-h', 'full-broadside'],
    damage: [42, 52, 64, 52, ...Array<number>(16).fill(19)], total: 514,
  },
  {
    name: 'combo 5, the beatdown', bars: 1,
    play: (sim, late) => {
      sim.chain(['hip-shot', 'jig-kick', 'both-barrels'], late);
      sim.cancelInto('brass-hail', late);
    },
    ids: ['hip-shot', 'jig-kick', 'both-barrels', 'brass-hail'],
    damage: [42, 52, 64, 24, 36, 36, 36, 36, 36, 36], total: 398,
  },
];

describe('gunslinger: the combos of the design, with real inputs', () => {
  for (const { name, bars, play, ids, damage, total } of RESULTS) {
    it.each(LATE)(`${name}: ${damage.length} hits and ${total} damage, each press %i ticks late`, (late) => {
      for (const facing of [1, -1] as const) {
        const sim = new Sim({ bars, facing });
        play(sim, late);
        expectCombo(sim, ids, damage, total);
      }
    });
  }

  it.each(LATE)('the air route: 9 hits and 270 damage, with the spike and the bounce, each press %i ticks late', (late) => {
    const sim = new Sim();
    let hits = 1;
    const press = (button: Button): void => {
      sim.untilFree(late);
      sim.press(button);
    };
    const strike = (button: Button): void => {
      press(button);
      hits += 1;
      sim.until(() => sim.hits().length >= hits, `hit ${hits} (${button}), ${late} late`);
    };
    sim.input(move('high-salute'));
    sim.until(() => sim.hits().length === 1 && sim.f.hitStop === 0 && (sim.f.move?.frame ?? 0) >= 13, 'the jump cancel');
    press('jump');
    for (const button of ['lp', 'lk', 'mp', 'mk'] as const) strike(button);
    press('jump');
    for (const button of ['lk', 'mk', 'hk'] as const) strike(button);
    sim.until(() => sim.all('bounced').length === 1, 'the bounce');
    sim.until(() => sim.f.grounded && sim.f.status === 'neutral', 'the landing');
    // The body goes over the pistol at the top of the bounce. The player waits for it to come down.
    sim.until(() => sim.dummy.vel.y < 0 && sim.dummy.pos.y < 16000, 'the fall');
    sim.press('lp');
    expect(sim.all('jumped').map((e) => e.detail.kind)).toEqual(['follow', 'air']);
    expectCombo(sim, ['high-salute', 'air-snap', 'hop-knee', 'skeet-shot', 'high-step', 'hop-knee', 'high-step', 'hoedown', 'snap-shot'],
      [70, 25, 27, 33, 35, 18, 25, 30, 7], 270);
  });
});

describe('gunslinger: the signature test, with no target', () => {
  const far = (): Sim => new Sim({ distance: 40000 });
  const HP: readonly Button[] = ['hp'];

  it('a miss gives the form, and the form ends after its 30 ticks', () => {
    const sim = far();
    sim.press(...HP);
    const at = sim.all('move_started')[0]!.time;
    sim.settle();
    const [shot, ...others] = sim.shots();
    expect(others).toEqual([]);
    // The move starts on frame 1, so frame n comes n - 1 ticks after the start.
    expect(shot).toMatchObject({ moveId: 'both-barrels', direction: 'forward' });
    expect(shot!.time - at).toBe(sim.all('move_active')[0]!.time - at);
    expect(shot!.box.x1 - shot!.box.x0).toBe(14000);
    const [started, ended] = [sim.all('form_started')[0]!, sim.all('form_ended')[0]!];
    expect(started.detail).toEqual({ fighter: PLAYER, moveId: 'both-barrels', form: 'fold', ticks: 30 });
    // The shot is on frame 11, and the form is on frame 18.
    expect(started.time - shot!.time).toBe(7);
    expect(ended.time - started.time).toBe(30);
    expect(sim.forms()).toEqual(['+fold', '-fold time']);
    expect(sim.all('move_ended')[0]).toMatchObject({ time: ended.time, detail: { moveId: 'both-barrels', reason: 'done' } });
    expect(sim.hits()).toEqual([]);
  });

  it('the shot of Fold gives Span, and the kick of Span gives no form, because the flow used Fold', () => {
    const sim = far();
    sim.press(...HP);
    sim.follow('fold', 'unfold');
    expect(sim.forms()).toEqual(['+fold', '-fold move']);
    sim.follow('span', 'sashay');
    sim.settle();
    const shots = sim.shots().filter((s) => s.moveId === 'unfold');
    expect(shots.map((s) => s.time - shots[0]!.time)).toEqual([0, 4]);
    expect(sim.forms()).toEqual(['+fold', '-fold move', '+span', '-span move']);
    const { startup, active, recovery } = move('sashay');
    expect(sim.all('move_ended').at(-1)!.detail).toMatchObject({ moveId: 'sashay', frames: startup + active + recovery, reason: 'done' });
  });

  it('the guard ends the form at the plain end of the move', () => {
    const sim = far();
    sim.hold(0, 0, ['guard', ...HP]);
    sim.hold(0, 0, ['guard'], 60);
    expect(sim.forms()).toEqual(['+fold', '-fold guard']);
    expect(sim.all('move_ended')[0]!.detail).toMatchObject({ moveId: 'both-barrels', frames: 30, reason: 'done' });
    expect(sim.f.status).toBe('guard');
  });

  it('no free fighter starts a follow move: each button gives its normal', () => {
    for (const button of ['lp', 'lk', 'mp', 'mk', 'hp', 'hk'] as const) {
      const sim = far();
      sim.press(button);
      expect(sim.started()).toEqual([GROUND.find((r) => r[2] === button)![0]]);
    }
  });

  it('after the third form, the flow ends: the longest flow has three forms', () => {
    const sim = far();
    sim.press(...HP);
    sim.follow('fold', 'unfold');
    sim.follow('span', 'sight-line');
    sim.follow('bow', 'skim-shot');
    sim.settle();
    expect(sim.forms()).toEqual(['+fold', '-fold move', '+span', '-span move', '+bow', '-bow move']);
  });
});

/** The form and the shortest flow from a free fighter that gives it. */
const ENTRIES: Readonly<Record<string, string>> = { bow: 'deep-curtsy', fold: 'both-barrels', span: 'promenade-h' };

describe('gunslinger: the shots in play', () => {
  const marked = listed.map(move).filter((m) => m.hits.some((h) => h.shot));

  it('the marks are on the moves of the design', () => {
    expect(marked.map((m) => m.id)).toEqual([
      'snap-shot', 'hip-shot', 'both-barrels', 'air-snap', 'skeet-shot', 'plumb-shot', 'high-salute', 'skim-shot', 'rafter-shot', 'unfold', 'swing-doors',
      'sight-line', 'closing-time', 'long-report-l', 'long-report-m', 'long-report-h', 'powder-reel',
    ]);
  });

  it.each(marked.map((m) => m.id))('%s gives one event for each marked window, with the box of the design on each side', (id) => {
    const m = move(id);
    const rows = [
      ...GROUND.map((r) => [r[0], [[r[9], r[5]]]] as const), ...AIR.map((r) => [r[0], [[r[8], r[5]]]] as const), ['high-salute', [['up', cm(10, 80, 60, 220)]]] as const,
      ...FOLLOW.map((r) => [r.id, r.windows.map((w) => [w[7], w[2]] as const)] as const), ...SPECIALS.map((r) => [r[0], [[r[9], r[5]]]] as const),
      ['powder-reel', REEL.map((r) => [r[5], r[2]] as const)] as const,
    ];
    const windows = rows.find(([row]) => row === id)![1];
    for (const facing of [1, -1] as const) {
      const sim = new Sim({ distance: 45000, facing, bars: 1 });
      if (m.stance === 'air') {
        sim.press('jump');
        sim.until(() => !sim.f.grounded && sim.f.vel.y < 0, 'the top of the jump');
      }
      if (m.form?.needs) {
        sim.input(move(ENTRIES[m.form.needs]!));
        sim.follow(m.form.needs, id);
      } else sim.input(m);
      sim.settle();
      const shots = sim.shots().filter((s) => s.moveId === id);
      expect(shots.map((s) => [s.hit, s.direction, s.box.x1 - s.box.x0, s.box.y1 - s.box.y0])).toEqual(windows.map(([direction, box], i) => [i, direction, box!.w, box!.h]));
    }
  });

  it('swing doors hits a target on each side, and the push goes away from the fighter', () => {
    for (const side of [1, -1] as const) {
      const sim = new Sim({ distance: 45000 });
      sim.press('hp');
      sim.until(() => sim.f.form >= 0, 'the form');
      const { x } = sim.f.pos;
      sim.dummy.pos.x = x + side * 15000;
      sim.press('hp');
      sim.untilHit('swing-doors');
      sim.settle();
      expect(sim.hits()).toEqual([['swing-doors', 85]]);
      expect((sim.dummy.pos.x - x) * side).toBeGreaterThan(15000);
    }
  });

  it('closed hold takes a target that guards, for 96 damage: 30 with the grab, and then two hits', () => {
    const sim = new Sim({ mode: 'guard-all' });
    sim.press('hp');
    sim.follow('fold', 'closed-hold', 12);
    sim.settle();
    expect(sim.all('guarded')).toHaveLength(1);
    expect(sim.all('grab_connected')).toHaveLength(1);
    expect(sim.hits()).toEqual([['closed-hold', 35], ['closed-hold', 31]]);
    expect(sim.all('combo_ended').map((e) => e.detail.damage)).toEqual([96]);
  });

  it.each(fighters.map((f) => f.id))('each ground move with an input of its own touches %s', (dummy) => {
    for (const id of listed.filter((x) => move(x).stance === 'ground' && !move(x).form?.needs)) {
      const sim = new Sim({ dummy, distance: 45000, bars: 2 });
      sim.motion(move(id));
      sim.dummy.pos.x = sim.f.pos.x + 7000;
      sim.finish(move(id));
      sim.settle();
      expect(sim.started(), id).toEqual([id]);
      expect(sim.hits().length + sim.all('grab_connected').length, id).toBeGreaterThan(0);
    }
  });
});

describe('gunslinger: the easy mode', () => {
  it('repeated presses of LP play the auto list, and then each press starts the shot of the form', () => {
    const { auto } = style.easy!.ground;
    const sim = new Sim({ inputMode: 'easy' });
    const next = [...auto, 'unfold', 'sight-line', 'skim-shot'];
    for (const [i, id] of next.entries()) {
      if (i > 0) sim.untilFree(0);
      if (i >= auto.length) sim.until(() => sim.f.form >= 0, 'a form');
      sim.press('lp');
      expect(sim.started()).toEqual(next.slice(0, i + 1));
      sim.untilHit(id, move(id).hits.length);
    }
    expect(sim.all('move_started').map((e) => e.detail.easy)).toEqual([undefined, 'auto', 'auto', 'auto', 'auto', undefined, undefined, undefined]);
    // The skim shot gives Fold, and the flow used it. So the flow ends here.
    expect(sim.forms()).toEqual(['+fold', '-fold move', '+span', '-span move', '+bow', '-bow move']);
    expectCombo(sim, next, [25, 30, 37, 41, 50, 13, 13, 18, 12], 239);
  });
});
