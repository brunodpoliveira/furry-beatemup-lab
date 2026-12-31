// The leech move list (GDD, sections 7 and 25, and docs/styles/leech.md). The tables here are a copy of the design, and not
// of content/moves.json. The last blocks play the moves with real inputs through `step`.

import { describe, expect, it } from 'vitest';
import type { Button, Hit, Motion, Move } from '../src/content/schema.ts';
import {
  BUTTON_ORDER, createGame, DUMMY, PLAYER, pushBox, step,
  type Command, type DummyMode, type Facing, type FighterState, type GameEvent, type GameState, type Sign,
} from '../src/core/index.ts';
import { loadContext } from './helpers/context.ts';

const ctx = loadContext();
const { fighters, rules, styles } = ctx.content;
const tithe = ctx.fighterById.get('wolf')!;
const fox = ctx.fighterById.get('fox')!;
const listed = styles.find((s) => s.id === 'leech')?.moves ?? [];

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

/**
 * A box of the design, in centimetres: the near and the far edge, the low and the high edge. The last value is the reach, in planes.
 */
const cm = (x0: number, x1: number, y0: number, y1: number, reach: Hit['box']['reach'] = 0): Hit['box'] =>
  ({ x: x0 * 100, y: y0 * 100, w: (x1 - x0) * 100, h: (y1 - y0) * 100, reach });

// id, name, button, startup, active, recovery, damage, advantage on hit, advantage on guard, box, reach down.
// The order is the chain.
type NormalRow = readonly [string, string, Button, number, number, number, number, number, number, Hit['box'], number];
const GROUND: readonly NormalRow[] = [
  ['lean-jab', 'Lean jab', 'lp', 4, 3, 7, 30, 4, -1, cm(10, 75, 110, 135), 4500],
  ['heel-nick', 'Heel nick', 'lk', 5, 3, 9, 35, 3, -2, cm(10, 85, 15, 55), 0],
  ['hungry-paw', 'Hungry paw', 'mp', 6, 4, 12, 50, 2, -3, cm(10, 95, 105, 140), 4500],
  ['gaunt-kick', 'Gaunt kick', 'mk', 7, 4, 14, 55, 2, -4, cm(10, 105, 70, 110), 1000],
  ['famine-claw', 'Famine claw', 'hp', 9, 5, 18, 80, 0, -6, cm(10, 110, 100, 155), 4000],
  ['winter-heel', 'Winter heel', 'hk', 11, 5, 20, 95, 0, -7, cm(10, 125, 95, 160), 3500],
];

// id, name, button, startup, active, landing recovery, damage, box. The order is the chain.
type AirRow = readonly [string, string, Button, number, number, number, number, Hit['box']];
const AIR: readonly AirRow[] = [
  ['sky-nick', 'Sky nick', 'lp', 4, 6, 4, 30, cm(0, 75, 60, 100)],
  ['lean-knee', 'Lean knee', 'lk', 5, 6, 4, 35, cm(0, 80, 30, 80)],
  ['hungry-swipe', 'Hungry swipe', 'mp', 6, 6, 5, 50, cm(0, 85, 50, 100)],
  ['gaunt-spin', 'Gaunt spin', 'mk', 7, 6, 5, 55, cm(0, 95, 25, 75)],
  ['famine-drop', 'Famine drop', 'hp', 8, 6, 6, 75, cm(0, 90, 30, 110)],
  ['winter-stamp', 'Winter stamp', 'hk', 9, 6, 6, 80, cm(0, 110, -10, 70)],
];

// id, name, button, startup, active, recovery, damage, box
type CommandRow = readonly [string, string, Button, number, number, number, number, Hit['box']];
const COMMAND: readonly CommandRow[] = [
  ['hackle-raise', 'Hackle raise', 'hp', 8, 5, 22, 80, cm(5, 85, 60, 190)],
  ['hock-cut', 'Hock cut', 'hk', 10, 5, 24, 75, cm(5, 125, 0, 35, 1)],
];

interface SpecialRow {
  readonly id: string;
  readonly name: string;
  readonly type: Move['type'];
  readonly motion: Motion;
  readonly buttons: readonly Button[];
  /** Startup, active and recovery, for L, M and H. */
  readonly frames: readonly (readonly [number, number, number])[];
  /** The damage of each hit window, for L, M and H. */
  readonly damage: readonly (readonly number[])[];
  readonly box: Hit['box'];
  readonly drain: readonly Move['drain'][];
  readonly buff: readonly Move['buff'][];
}
const PUNCHES: readonly Button[] = ['lp', 'mp', 'hp'];
const KICKS: readonly Button[] = ['lk', 'mk', 'hk'];
const NONE = [undefined, undefined, undefined];
const SPECIALS: readonly SpecialRow[] = [
  {
    id: 'hunger-lunge', name: 'Hunger lunge', type: 'rush', motion: 'qcf', buttons: PUNCHES,
    frames: [[9, 10, 20], [10, 13, 22], [11, 16, 24]], damage: [[40, 40], [50, 50], [40, 40, 40]], box: cm(10, 100, 60, 140),
    drain: [{ healPermille: 300 }, { healPermille: 300 }, { healPermille: 300 }], buff: NONE,
  },
  {
    id: 'bone-picker', name: 'Bone picker', type: 'strike', motion: 'qcf', buttons: KICKS,
    frames: [[10, 5, 20], [12, 5, 22], [14, 5, 24]], damage: [[60], [70], [80]], box: cm(10, 140, 20, 90),
    drain: [{ meter: 100 }, { meter: 150 }, { meter: 200 }], buff: NONE,
  },
  {
    id: 'whetted-fang', name: 'Whetted fang', type: 'strike', motion: 'rise', buttons: PUNCHES,
    frames: [[5, 12, 24], [6, 13, 25], [7, 14, 26]], damage: [[70], [85], [100]], box: cm(0, 75, 60, 180), drain: NONE,
    buff: [
      { on: 'hit', ticks: 360, damagePermille: 1100, speedPermille: 1100 },
      { on: 'hit', ticks: 420, damagePermille: 1150, speedPermille: 1100 },
      { on: 'hit', ticks: 480, damagePermille: 1200, speedPermille: 1100 },
    ],
  },
  {
    id: 'sheepskin', name: 'Sheepskin', type: 'rush', motion: 'rise', buttons: KICKS,
    frames: [[10, 6, 24], [12, 6, 26], [14, 6, 28]], damage: [[30], [30], [30]], box: cm(20, 95, 30, 140),
    drain: [{ meter: 40 }, { meter: 40 }, { meter: 40 }],
    buff: [
      { on: 'hold', ticks: 480, borrow: { slot: 0 } }, { on: 'hold', ticks: 600, borrow: { slot: 1 } }, { on: 'hold', ticks: 720, borrow: { slot: 2 } },
    ],
  },
];
const SUFFIXES = ['l', 'm', 'h'];

const strengthOf = (b: Button): string => (b.startsWith('l') ? 'light' : b.startsWith('m') ? 'medium' : 'heavy');
const idsOf = (id: string): string[] => SUFFIXES.map((x) => `${id}-${x}`);
const specialIds = SPECIALS.flatMap((s) => idsOf(s.id));
const hyperIds = ['lean-season', 'midwinter-marrow', 'hollow-belly-howl'];
const chainIds = GROUND.map((r) => r[0]);

describe('leech: the tables of the design', () => {
  it('has 30 moves in the order of the design, with ids and names of its own', () => {
    const ids = [...GROUND, ...AIR, ...COMMAND].map((r) => r[0]).concat(specialIds, 'rag-shake', hyperIds);
    expect(ids).toHaveLength(30);
    expect(listed).toEqual(ids);
    const others = styles.filter((s) => s.id !== 'leech').flatMap((s) => s.moves).map(move);
    const names = new Set(others.map((m) => m.name));
    expect(ids.filter((id) => others.some((m) => m.id === id) || names.has(move(id).name))).toEqual([]);
  });

  it('gives each move an input of its own', () => {
    const inputs = listed.map(move).map((m) => `${m.stance} ${m.input.motion} ${[...m.input.buttons].sort().join('+')}`);
    expect(new Set(inputs).size).toBe(listed.length);
    expect(listed.filter((id) => move(id).onlyFrom)).toEqual([]);
  });

  it('Tithe has the body, the health and the movement of the design', () => {
    expect(tithe).toMatchObject({ name: 'Tithe', species: 'wolf', bodyType: 'normal', bodyPlan: 'biped', styleId: 'leech', health: 950 });
    expect(tithe.boxes).toEqual(fox.boxes);
    expect(ctx.movementByFighter.get('wolf')).toEqual({
      ...rules.movement, walkSpeedX: 420, dashSpeed: 917, dashTicks: 18,
      backdashSpeed: 800, backdashTicks: 14, backdashSafeTicks: 6, jumpSpeedY: 1188, jumpSpeedX: 400,
    });
  });

  it.each(GROUND.map((r) => [r[0], r] as const))('%s', (id, row) => {
    const [, name, button, startup, active, recovery, damage, , , box, reachDown] = row;
    const m = move(id);
    expect(m).toMatchObject({
      name, type: 'strike', group: 'normal', stance: 'ground', strength: strengthOf(button), startup, active, recovery,
      chainStep: chainIds.indexOf(id) + 1, input: { motion: 'none', buttons: [button] }, endsOnLanding: false,
    });
    const h = onlyHit(m);
    expect(h).toMatchObject({ damage, box, fromFrame: startup + 1, toFrame: startup + active, launch: null, knockdown: false });
    expect(h.reachDown ?? 0).toBe(reachDown);
  });

  it.each(AIR)('%s', (id, name, button, startup, active, recovery, damage, box) => {
    const m = move(id);
    const chainStep = AIR.findIndex((r) => r[0] === id) + 1;
    expect(m).toMatchObject({
      name, type: 'strike', group: 'normal', stance: 'air', strength: strengthOf(button), startup, active, recovery, chainStep,
      input: { motion: 'none', buttons: [button] }, endsOnLanding: true,
    });
    expect(m.airRecovery).toBeUndefined();
    const h = onlyHit(m);
    expect(h).toMatchObject({ damage, box, push: 400, fromFrame: startup + 1, toFrame: startup + active, knockdown: chainStep >= 5 });
    // The two air finishers, and only they, have a spike with a bounce.
    expect(h.spike).toEqual(chainStep >= 5 ? { vx: 40, speedDown: 1500, bounceSpeed: 1500 } : undefined);
  });

  it.each(COMMAND)('%s', (id, name, button, startup, active, recovery, damage, box) => {
    const m = move(id);
    expect(m).toMatchObject({
      name, type: 'strike', group: 'command', stance: 'ground', strength: 'heavy', chainStep: null, startup, active, recovery,
      input: { motion: 'forward', buttons: [button] },
    });
    const launch = id === 'hackle-raise' ? { vx: 300, vy: 1300 } : null;
    expect(onlyHit(m)).toMatchObject({ damage, box, blockStun: 16, fromFrame: startup + 1, toFrame: startup + active, launch, knockdown: !launch });
  });

  for (const row of SPECIALS) {
    it.each(SUFFIXES)(`${row.id}-%s`, (x) => {
      const i = SUFFIXES.indexOf(x);
      const m = move(`${row.id}-${x}`);
      const [startup, active, recovery] = row.frames[i]!;
      expect(m).toMatchObject({
        name: row.name, type: row.type, group: 'special', strength: 'special', stance: 'ground', chainStep: null, startup, active, recovery,
        input: { motion: row.motion, buttons: [row.buttons[i]] }, safe: [],
      });
      expect(m.hits.map((h) => h.damage)).toEqual(row.damage[i]);
      for (const h of m.hits) expect(h.box).toEqual(row.box);
      expect(m.hits[0]!.fromFrame).toBe(startup + 1);
      expect(m.hits.at(-1)!.toFrame).toBe(startup + active);
      expect(m.drain).toEqual(row.drain[i]);
      expect(m.buff).toEqual(row.buff[i]);
    });
  }

  it('rag shake', () => {
    expect(move('rag-shake')).toMatchObject({
      name: 'Rag shake', type: 'grab', group: 'throw', strength: 'medium', stance: 'ground', startup: 5, active: 1, recovery: 24,
      input: { motion: 'none', buttons: ['lp', 'lk'] }, drain: { meter: 30 },
      grab: {
        rangeTmm: 7500, damage: 40, holdTicks: 30, attackerWaits: true,
        holdHits: { count: 3, firstTick: 8, gapTicks: 8, damage: 20 }, throw: { vx: 450, vy: 750 },
      },
    });
  });

  it('lean season: one record with the pair LP and MP', () => {
    const m = move('lean-season');
    expect(m).toMatchObject({
      name: 'Lean season', type: 'rush', group: 'hyper', strength: 'hyper', stance: 'ground', startup: 8, active: 22, recovery: 30,
      freezeTicks: 30, meterCost: 1000, input: { motion: 'qcf', buttons: ['lp', 'mp'] }, safe: [], drain: { healPermille: 250 },
      hyperKind: 'beatdown', endsOnGuard: true,
      grab: {
        reach: 2, targets: 'both', damage: 0, holdTicks: 48, attackerWaits: true,
        holdHits: { count: 8, firstTick: 6, gapTicks: 5, damage: 30 }, throw: { vx: 400, vy: 900 },
      },
    });
    expect(onlyHit(m)).toMatchObject({ fromFrame: 9, toFrame: 30, damage: 30, grabs: true, launch: null, knockdown: false });
    expect(m.selfMotion).toEqual([{ fromFrame: 9, toFrame: 30, vx: 1100, vy: 0 }]);
  });

  it('the drain is on seven moves, and the style has no shot, no armor and no beam but one hyper', () => {
    const drains = listed.filter((id) => move(id).drain);
    expect(new Set(drains.map((id) => move(id).name)).size).toBe(7);
    expect(hyperIds.filter((id) => !drains.includes(id))).toEqual([]);
    expect(listed.map(move).filter((m) => m.projectile || m.armor || m.safe.length > 0)).toEqual([]);
    expect(listed.filter((id) => move(id).beam)).toEqual(['hollow-belly-howl']);
  });
});

describe('leech: cancels', () => {
  const both = ['hit', 'guard'];

  it.each(chainIds)('%s cancels into the chain, command normals, specials and the hyper', (id) => {
    const m = move(id);
    const window = { on: both, fromFrame: m.startup + 1, toFrame: m.startup + m.active + m.recovery };
    expect(m.cancels).toEqual(['chain', 'command', 'special', 'hyper'].map((into) => ({ into, ...window })));
  });

  it.each(AIR.map((r) => r[0]))('%s cancels into the air chain, and into the double jump on hit, to frame 44', (id) => {
    const m = move(id);
    const window = { fromFrame: m.startup + 1, toFrame: 44 };
    expect(m.cancels).toEqual([{ into: 'chain', on: both, ...window }, { into: 'jump', on: ['hit'], ...window }]);
  });

  it('the launcher cancels into the jump, on hit, in its recovery frames', () => {
    expect(move('hackle-raise').cancels).toEqual([{ into: 'jump', on: ['hit'], fromFrame: 14, toFrame: 35 }]);
  });

  it.each(['hunger-lunge', 'bone-picker'].flatMap(idsOf))('%s cancels into the hyper until recovery frame 8', (id) => {
    const m = move(id);
    expect(m.cancels).toEqual([{ into: 'hyper', on: both, fromFrame: m.startup + 1, toFrame: m.startup + m.active + 8 }]);
  });

  it('the other moves have no cancel', () => {
    for (const id of ['hock-cut', ...idsOf('sheepskin'), 'rag-shake', ...hyperIds]) expect(move(id).cancels, id).toEqual([]);
  });
});

describe('leech: balance against the brawler', () => {
  const normalsOf = (style: string, stance: Move['stance']): Move[] =>
    styles.find((s) => s.id === style)!.moves.map(move)
      .filter((m) => m.group === 'normal' && m.stance === stance).sort((a, b) => a.chainStep! - b.chainStep!);
  const ground = normalsOf('leech', 'ground');
  const foxGround = normalsOf('brawler', 'ground');
  const frames = (list: readonly Move[]): number[][] => list.map((m) => [m.startup, m.active, m.recovery]);
  const reach = (m: Move): number => onlyHit(m).box.x + onlyHit(m).box.w;
  /** The advantage at the first active frame (docs/CONTRACT.md, section 3). */
  const advantage = (m: Move, stun: 'hitStun' | 'blockStun'): number => onlyHit(m)[stun] - (m.active + m.recovery - 1);

  it('the full chain does 345 damage, 4.2 percent less than the 360 of the brawler', () => {
    const sum = (list: readonly Move[]): number => list.reduce((n, m) => n + onlyHit(m).damage, 0);
    expect([sum(ground), sum(foxGround)]).toEqual([345, 360]);
  });

  it('the normals have the frames of the brawler, and the air normals have its damage too', () => {
    expect(frames(ground)).toEqual(frames(foxGround));
    const [air, foxAir] = [normalsOf('leech', 'air'), normalsOf('brawler', 'air')];
    expect(frames(air)).toEqual(frames(foxAir));
    expect(air.map((m) => onlyHit(m).damage)).toEqual(foxAir.map((m) => onlyHit(m).damage));
  });

  it('each ground normal has the advantage and the push of the brawler normal on its button', () => {
    const facts = (m: Move): number[] => [advantage(m, 'hitStun'), advantage(m, 'blockStun'), onlyHit(m).push];
    expect(ground.map((m) => facts(m).slice(0, 2))).toEqual(GROUND.map((r) => [r[7], r[8]]));
    expect(ground.map(facts)).toEqual(foxGround.map(facts));
  });

  it('four ground normals are 5 to 10 cm shorter than the ones of the brawler, and no one is longer', () => {
    expect(foxGround.map((m, i) => reach(m) - reach(ground[i]!))).toEqual([500, 500, 0, 1000, 0, 1000]);
  });

  it('a hit leaves enough stun for each later chain step', () => {
    for (const m of ground) {
      const later = ground.filter((o) => o.chainStep! > m.chainStep!).map((o) => o.startup);
      expect(onlyHit(m).hitStun, m.id).toBeGreaterThan(Math.max(0, ...later));
    }
  });

  it('the rise special starts 1 tick later than the one of the brawler, and does 20 to 30 damage less', () => {
    const differences = SUFFIXES.map((x) => {
      const [fang, rising] = [move(`whetted-fang-${x}`), move(`rising-fang-${x}`)];
      return [fang.startup - rising.startup, onlyHit(rising).damage - onlyHit(fang).damage];
    });
    expect(differences).toEqual([[1, 20], [1, 25], [1, 30]]);
  });

  it('the hyper does 270 damage before the scale, and the one of the brawler does 289', () => {
    const { count, damage } = move('lean-season').grab!.holdHits!;
    expect(onlyHit(move('lean-season')).damage + count * damage).toBe(270);
    const { active, beam } = move('nine-tail-flare');
    expect(Math.ceil(active / beam!.hitEveryTicks) * beam!.hit.damage).toBe(289);
  });
});

// --- the moves in play ------------------------------------------------------------------------------------------

const mask = (buttons: readonly Button[]): number => buttons.reduce((m, b) => m | (1 << BUTTON_ORDER.indexOf(b)), 0);
const STEPS: Readonly<Partial<Record<Motion, readonly (readonly [Sign, Sign])[]>>> = {
  forward: [[1, 0]],
  qcf: [[0, 1], [1, 1], [1, 0]],
  rise: [[1, 0], [0, 1], [1, 1]],
};

interface SimOptions {
  dummy?: string;
  /** The distance between the two fighters. Default: 0.05 m after the contact of the push boxes. */
  distance?: number;
  facing?: Facing;
  mode?: DummyMode;
}

/** Plays real inputs of Tithe through `step`. */
class Sim {
  state: GameState;
  readonly events: GameEvent[] = [];

  constructor(options: SimOptions = {}) {
    const { dummy = 'dummy', facing = 1, mode = 'stand' } = options;
    this.state = createGame({ seed: 1, playerFighter: 'wolf', dummyFighter: dummy }, ctx);
    const half = [this.f, this.dummy].map((f) => f.pos.x - pushBox(f, ctx).x0).reduce((a, b) => a + b, 0);
    this.f.pos.x = 60000;
    this.f.facing = facing;
    this.dummy.pos.x = 60000 + facing * (options.distance ?? half + 500);
    this.dummy.facing = facing === 1 ? -1 : 1;
    // With `match`, the guard stops each level: the dummy holds Down for a low hit.
    this.tick(2, [{ kind: 'set-dummy-mode', mode }, { kind: 'set-dummy-height', height: mode === 'guard-all' ? 'match' : 'stand' }]);
  }

  get f(): FighterState {
    return this.state.fighters[PLAYER]!;
  }

  get dummy(): FighterState {
    return this.state.fighters[DUMMY]!;
  }

  /** The distance between the two fighters along the facing of the player. */
  get gap(): number {
    return (this.dummy.pos.x - this.f.pos.x) * this.f.facing;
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
    const x = (fwd * this.f.facing || 0) as Sign;
    this.tick(ticks, [{ kind: 'input', fighter: PLAYER, x, z, buttons: mask(buttons) }]);
  }

  press(...buttons: Button[]): void {
    this.hold(0, 0, buttons);
    this.hold(0, 0, []);
  }

  /** The stick steps of a move, with no button. */
  motion(m: Move): void {
    for (const [x, z] of STEPS[m.input.motion] ?? []) this.hold(x, z, [], 2);
  }

  /** The buttons of a move, with the stick on the last step of its motion. */
  finish(m: Move): void {
    const [x, z] = STEPS[m.input.motion]?.at(-1) ?? [0, 0];
    this.hold(x, z, m.input.buttons);
    this.hold(0, 0, []);
  }

  /** The motion and the buttons of a move. */
  input(m: Move): void {
    this.motion(m);
    this.finish(m);
  }

  /** The motion, then the target goes to this distance, then the buttons. So the walk of the motion does not count. */
  inputAt(m: Move, distance: number): void {
    this.motion(m);
    this.place(distance);
    this.finish(m);
  }

  /** Puts the target at this distance in front of the player. */
  place(distance: number): this {
    this.dummy.pos = { x: this.f.pos.x + this.f.facing * distance, y: 0, z: this.f.pos.z };
    return this;
  }

  until(done: () => boolean, what: string): void {
    for (let i = 0; !done(); i++) {
      if (i > 800) throw new Error(`${what} did not come`);
      this.tick();
    }
  }

  untilFrame(frame: number): void {
    this.until(() => this.f.move?.frame === frame, `frame ${frame}`);
  }

  untilHit(id: string): void {
    this.until(() => this.f.move?.moveId === id && this.f.move.result === 'hit', `the hit of ${id}`);
  }

  settle(): void {
    this.until(() => this.state.fighters.every((f) => f.grounded && (f.status === 'neutral' || f.status === 'guard'))
      && this.state.projectiles.length === 0 && this.state.beams.length === 0 && this.dummy.combo.hits === 0, 'the end');
  }

  /** Presses these ground normals. Each one must hit. Each press comes `late` ticks after the hit stop. */
  chain(ids: readonly string[], late = 0): void {
    for (const [i, id] of ids.entries()) {
      if (i > 0) {
        this.until(() => this.f.hitStop === 0, 'the end of the hit stop');
        this.tick(late);
      }
      this.press(...move(id).input.buttons);
      this.untilHit(id);
    }
  }

  all(name: GameEvent['name']): GameEvent[] {
    return this.events.filter((e) => e.name === name);
  }

  started(): unknown[] {
    return this.all('move_started').filter((e) => e.detail.fighter === PLAYER).map((e) => e.detail.moveId);
  }

  /** [hits, damage] of each combo. */
  combos(): unknown[] {
    return this.all('combo_ended').map((e) => [e.detail.hits, e.detail.damage]);
  }

  /** The moves and the damage of the hits of the player. */
  hits(): (readonly [unknown, unknown])[] {
    return this.all('hit').filter((e) => e.detail.attacker === PLAYER).map((e) => [e.detail.moveId, e.detail.damage]);
  }

  /** [health, meter] of each drain. */
  drains(): unknown[] {
    return this.all('drained').map((e) => [e.detail.health, e.detail.meter]);
  }

  /** The player is hurt, and each fighter has this meter. */
  hurt(player = 0, dummy = 0): this {
    this.f.health = 500;
    this.f.meter = player;
    this.dummy.meter = dummy;
    return this;
  }

  /** The target is in the air at this height. */
  lift(y: number): void {
    Object.assign(this.dummy, { status: 'air', grounded: false, vel: { x: 0, y: 0, z: 0 } });
    this.dummy.pos.y = y;
  }
}

const BAR = rules.meter.barPoints;
const { gain } = rules.meter;
const dummies = fighters.map((f) => f.id);
const groundIds = listed.filter((id) => move(id).stance === 'ground');
/** The bodies that a combo with light and medium hits can hold. Armor lets the others go on (core-armor.test.ts). */
const soft = fighters.filter((f) => rules.hit.armor[f.bodyType].length === 0).map((f) => f.id);

describe.each([1, -1] as const)('leech in play, facing %i', (facing) => {
  it.each(groundIds)('%s starts from its input and touches each body of the roster', (id) => {
    for (const dummy of dummies) {
      const sim = new Sim({ dummy, facing });
      sim.f.meter = 2 * BAR;
      sim.inputAt(move(id), sim.gap);
      sim.settle();
      expect(sim.started(), dummy).toEqual([id]);
      expect(sim.hits().length + sim.all('grab_connected').length, `${id} on ${dummy}`).toBeGreaterThan(0);
    }
  });

  it.each(GROUND.map((r) => [r[0], r[7], r[8]] as const))('%s has the measured advantage of its table: %i on hit and %i on guard', (id, onHit, onGuard) => {
    for (const [mode, name, advantage] of [['stand', 'hit', onHit], ['guard-all', 'guarded', onGuard]] as const) {
      const sim = new Sim({ facing, mode });
      sim.input(move(id));
      sim.settle();
      expect(sim.all(name).map((e) => e.detail.advantage), mode).toEqual([advantage]);
    }
  });

  it('a quarter circle after a walk forward stays a quarter circle, because it comes first in the style list', () => {
    for (const id of ['hunger-lunge-l', 'bone-picker-l']) {
      const sim = new Sim({ facing });
      sim.hold(1, 0, [], 3);
      sim.input(move(id));
      sim.settle();
      expect(sim.started()).toEqual([id]);
    }
  });
});

describe('leech in play: the drain (section 5.1 of the design)', () => {
  it.each([
    ['l', [40, 40], [12, 12]], ['m', [50, 50], [15, 15]], ['h', [40, 40, 36], [12, 12, 10]],
  ] as const)('hunger lunge %s: hits of %j give back %j health', (x, damage, health) => {
    const sim = new Sim().hurt();
    sim.input(move(`hunger-lunge-${x}`));
    sim.settle();
    expect(sim.hits().map((h) => h[1])).toEqual(damage);
    expect(sim.drains()).toEqual(health.map((h) => [h, 0]));
    expect(sim.f.health).toBe(500 + health.reduce((a, b) => a + b, 0));
    expect(sim.f.meter).toBe(damage.length * gain.special);
    expect(sim.all('knocked_down')).toHaveLength(1);
  });

  it('the health stops at the full 950', () => {
    const sim = new Sim();
    sim.f.health = 940;
    sim.input(move('hunger-lunge-m'));
    sim.settle();
    expect(sim.drains()).toEqual([[10, 0]]);
    expect(sim.f.health).toBe(950);
  });

  it.each([['l', 100], ['m', 150], ['h', 200]] as const)('bone picker %s moves %i meter points, or what the target has', (x, points) => {
    for (const has of [BAR, points - 30, 0]) {
      const sim = new Sim().hurt(0, has);
      sim.input(move(`bone-picker-${x}`));
      sim.settle();
      const taken = Math.min(points, has);
      expect([sim.f.meter, sim.dummy.meter]).toEqual([gain.special + taken, has - taken]);
      expect(sim.drains()).toEqual(taken > 0 ? [[0, taken]] : []);
    }
  });

  it('sheepskin takes 120 points in its three hits', () => {
    const sim = new Sim().hurt(0, BAR);
    sim.input(move('sheepskin-l'));
    sim.settle();
    expect(sim.drains()).toEqual([[0, 40], [0, 40], [0, 40]]);
    expect([sim.f.meter, sim.dummy.meter]).toEqual([3 * gain.special + 120, BAR - 120]);
  });

  it('rag shake beats the guard, takes 120 points, and does 94 damage with the scale', () => {
    const sim = new Sim({ mode: 'guard-all' }).hurt(0, BAR);
    sim.input(move('rag-shake'));
    sim.settle();
    expect(sim.all('guarded')).toEqual([]);
    expect(sim.combos()).toEqual([[4, 94]]);
    expect(sim.drains()).toEqual([[0, 30], [0, 30], [0, 30], [0, 30]]);
    // The connection of a grab gives no meter of its own. The three hold hits do.
    expect([sim.f.meter, sim.dummy.meter]).toEqual([3 * gain.medium + 120, BAR - 120]);
  });

  it('lean season alone: 9 hits, 270 damage and 63 health', () => {
    const sim = new Sim().hurt(BAR);
    sim.input(move('lean-season'));
    sim.settle();
    expect(sim.hits().map((h) => h[1])).toEqual(Array.from({ length: 9 }, () => 30));
    expect(sim.combos()).toEqual([[9, 270]]);
    expect(sim.drains()).toEqual(Array.from({ length: 9 }, () => [7, 0]));
    expect(sim.f.health).toBe(563);
    expect(sim.f.meter).toBe(0);
  });

  describe('lean season is a beatdown (section 7 of the design of the hypers)', () => {
    const hyper = move('lean-season');
    /** The ticks of the status `move`: the first frame plays on the tick of the start. */
    const ticksOf = (sim: Sim): number => sim.all('move_ended')[0]!.time - sim.all('move_started')[0]!.time + 1;
    function play(distance: number, mode: DummyMode = 'stand', height = 0): Sim {
      const sim = new Sim({ mode }).hurt(BAR);
      sim.inputAt(hyper, distance);
      if (height > 0) {
        sim.untilFrame(hyper.startup);
        sim.lift(height);
      }
      sim.settle();
      expect(sim.started()).toEqual([hyper.id]);
      return sim;
    }

    it.each([6000, 18000, 32000])('a guard at the distance %i stops the run at once, and no hold comes', (distance) => {
      const sim = play(distance, 'guard-all');
      expect(sim.all('guarded').map((e) => [e.detail.chip, e.detail.advantage])).toEqual([[3, 22 - hyper.recovery]]);
      expect(sim.all('move_recovery')[0]!.time - sim.all('guarded')[0]!.time).toBeLessThanOrEqual(17);
      expect([...sim.all('grab_connected'), ...sim.all('hit')]).toEqual([]);
    });

    it('a miss is a run of 2.42 m and a recovery, with no hit and no health', () => {
      const sim = new Sim().hurt(BAR);
      sim.inputAt(hyper, 70000);
      sim.untilFrame(1);
      const { x } = sim.f.pos;
      sim.settle();
      expect(sim.f.pos.x - x).toBe(24200);
      expect([...sim.all('hit'), ...sim.all('guarded'), ...sim.all('grab_connected'), ...sim.all('drained')]).toEqual([]);
      expect(ticksOf(sim)).toBe(30 + 8 + 22 + 30);
    });

    it.each([[6000, 0], [18000, 0], [32000, 0], [6000, 6000]])('a hit at the distance %i and the height %i gives the 8 hits of the hold, 270 damage and a throw', (distance, height) => {
      const sim = play(distance, 'stand', height);
      expect(sim.hits().map((h) => h[1])).toEqual(Array.from({ length: 9 }, () => 30));
      expect(sim.combos()).toEqual([[9, 270]]);
      expect(sim.all('grab_ended').map((e) => e.detail.end)).toEqual(['throw']);
      expect(ticksOf(sim)).toBeLessThanOrEqual(155);
    });
  });

  it.each(['hunger-lunge-h', 'bone-picker-h', 'whetted-fang-h', 'sheepskin-h', 'lean-season'])('a guarded %s drains nothing and starts no buff', (id) => {
    const sim = new Sim({ mode: 'guard-all' }).hurt(BAR, BAR);
    sim.input(move(id));
    sim.settle();
    expect(sim.hits()).toEqual([]);
    expect(sim.all('guarded')).toHaveLength(move(id).hits.length);
    for (const name of ['drained', 'buff_started', 'grab_connected'] as const) expect(sim.all(name), name).toEqual([]);
    expect([sim.f.health, sim.dummy.meter]).toEqual([500, BAR]);
  });
});

describe('leech in play: hyper 2 and hyper 3 (section 7.9 of the design of the hypers)', () => {
  /** The status of a hyper has this many ticks more than the count of the design, or fewer. */
  const LATE = 10;

  /** Plays a hyper alone to its end. Tithe is hurt and has 2 bars. `metres` is the distance between the places of the two fighters. */
  function play(id: string, metres: number, options: { dummy?: string; mode?: DummyMode } = {}): Sim {
    const sim = new Sim(options).hurt(2 * BAR, BAR);
    // The room is 12 m long. A target at the far end needs a player at the other end.
    if (metres > 5) sim.f.pos.x = 20000;
    sim.inputAt(move(id), metres * 10000);
    sim.settle();
    expect(sim.started()).toEqual([id]);
    return sim;
  }
  /** The ticks of the status `move`: the first frame plays on the tick of the start. */
  const ticksOf = (sim: Sim): number => sim.all('move_ended')[0]!.time - sim.all('move_started')[0]!.time + 1;
  const equal = <T>(count: number, value: T): T[] => Array.from({ length: count }, () => value);
  const damages = (sim: Sim): unknown[] => sim.hits().map((h) => h[1]);

  it('have the pairs, the costs and the kinds of the design', () => {
    expect(move('midwinter-marrow')).toMatchObject({
      name: 'Midwinter marrow', type: 'grab', group: 'hyper', hyperKind: 'grab', freezeTicks: 30, meterCost: 1000, startup: 8, active: 1, recovery: 34,
      input: { motion: 'qcf', buttons: ['lk', 'mk'] }, selfMotion: [], drain: { healPermille: 400, meter: 20 },
      grab: { rangeTmm: 11000, damage: 40, holdTicks: 64, holdHits: { count: 10, firstTick: 6, gapTicks: 6, damage: 28 }, throw: { vx: 300, vy: 700 } },
    });
    expect(move('midwinter-marrow').grab!.targets ?? 'ground').toBe('ground');
    expect(move('hollow-belly-howl')).toMatchObject({
      name: 'Hollowbelly howl', type: 'beam', group: 'hyper', hyperKind: 'beam', freezeTicks: 45, meterCost: 2000, startup: 14, active: 48, recovery: 36,
      input: { motion: 'qcf', buttons: ['hp', 'hk'] }, drain: { healPermille: 200, meter: 25 },
      beam: { box: { x: 2000, y: 2000, w: 50000, h: 14000 }, hitEveryTicks: 4, hit: { damage: 36 } },
    });
  });

  it.each([['dummy', 0.7], ['dummy', 1.05], ['bear', 1], ['quad', 1], ['slime', 1]] as const)('midwinter marrow: %s at %d m takes 11 hits and 320 damage, and each one drains', (dummy, metres) => {
    const sim = play('midwinter-marrow', metres, { dummy });
    // The connection does 40, and it has no `hit` event. It drains too.
    expect(damages(sim)).toEqual(equal(10, 28));
    expect(sim.combos()).toEqual([[11, 320]]);
    expect(sim.drains()).toEqual([[16, 20], ...equal(10, [11, 20])]);
    expect(sim.f.health).toBe(500 + 16 + 10 * 11);
    expect([sim.f.meter, sim.dummy.meter]).toEqual([BAR + 10 * gain.hyper + 11 * 20, BAR - 11 * 20]);
    expect(sim.all('grab_ended').map((e) => e.detail.end)).toEqual(['throw']);
    expect(ticksOf(sim)).toBeLessThanOrEqual(138 + LATE);
  });

  it('midwinter marrow beats the guard, and a miss is one grab_missed and the recovery, with no drain', () => {
    expect(play('midwinter-marrow', 1, { mode: 'guard-all' }).combos()).toEqual([[11, 320]]);
    const miss = play('midwinter-marrow', 2);
    expect(miss.all('grab_missed')).toHaveLength(1);
    expect([...miss.hits(), ...miss.all('grab_connected'), ...miss.all('drained')]).toEqual([]);
    expect(ticksOf(miss)).toBe(30 + 8 + 1 + 34);
  });

  it.each([['dummy', 0.7], ['dummy', 4], ['bear', 1], ['quad', 1], ['slime', 1]] as const)('hollow-belly howl: %s at %d m takes 12 hits and 432 damage, and each one drains', (dummy, metres) => {
    const sim = play('hollow-belly-howl', metres, { dummy });
    expect(damages(sim)).toEqual(equal(12, 36));
    expect(sim.combos()).toEqual([[12, 432]]);
    expect(sim.drains()).toEqual(equal(12, [7, 25]));
    expect(sim.f.health).toBe(500 + 12 * 7);
    expect([sim.f.meter, sim.dummy.meter]).toEqual([12 * gain.hyper + 12 * 25, BAR - 12 * 25]);
    expect(ticksOf(sim)).toBeLessThanOrEqual(143 + LATE);
  });

  it('hollow-belly howl: the guard takes chip damage and gives no drain, and the beam plays in full on a miss', () => {
    const guard = play('hollow-belly-howl', 1, { mode: 'guard-all' });
    expect([...guard.hits(), ...guard.all('drained')]).toEqual([]);
    expect(guard.all('guarded')).toHaveLength(12);
    expect(Math.min(...guard.all('guarded').map((e) => e.detail.chip as number))).toBeGreaterThan(0);
    expect(ticksOf(guard)).toBeLessThanOrEqual(143 + LATE);
    const miss = play('hollow-belly-howl', 9);
    expect([...miss.hits(), ...miss.all('guarded'), ...miss.all('drained')]).toEqual([]);
    expect(ticksOf(miss)).toBe(45 + 14 + 48 + 36);
  });
});

describe('leech in play: the timed buff (section 5.2 of the design)', () => {
  it.each([['l', 70, 360, 1100], ['m', 85, 420, 1150], ['h', 100, 480, 1200]] as const)('whetted fang %s: one hit of %i, then %i ticks with %i permille damage', (x, damage, ticks, permille) => {
    const id = `whetted-fang-${x}`;
    const sim = new Sim({ distance: 5000 });
    sim.input(move(id));
    sim.until(() => sim.all('buff_started').length === 1, 'the buff');
    const start = sim.all('buff_started')[0]!;
    expect(start.detail).toEqual({ fighter: PLAYER, moveId: id, ticks, style: null });
    // The hit that starts the buff has no buff yet.
    expect(sim.hits()).toEqual([[id, damage]]);
    sim.settle();
    sim.place(6000);
    sim.press('hp');
    sim.untilHit('famine-claw');
    expect(sim.hits().at(-1)).toEqual(['famine-claw', Math.trunc((80 * permille) / 1000)]);
    sim.until(() => sim.all('buff_ended').length === 1, 'the end of the buff');
    // A hit stop does not count: 9 ticks of the special and 12 of the heavy normal.
    expect(sim.all('buff_ended')[0]).toMatchObject({ time: start.time + ticks + 1 + 9 + 12, detail: { moveId: id, reason: 'time' } });
  });

  it('the buff makes the walk and the dash faster, and not the jump', () => {
    const sim = new Sim({ distance: 5000 });
    sim.input(move('whetted-fang-l'));
    sim.settle();
    sim.place(40000);
    const steps = (act: () => void): number => {
      const { x } = sim.f.pos;
      act();
      return sim.f.pos.x - x;
    };
    sim.hold(1, 0, []);
    expect(steps(() => sim.hold(1, 0, [], 5))).toBe(5 * 462);
    sim.hold(0, 0, [], 20);
    for (const fwd of [1, 0, 1] as const) sim.hold(fwd, 0, [], fwd === 0 ? 2 : 1);
    expect(sim.f.status).toBe('dash');
    expect(steps(() => sim.tick(5))).toBe(5 * 1008);
    sim.until(() => sim.f.status === 'neutral' && sim.f.vel.x === 0, 'the end of the dash');
    sim.press('jump');
    sim.until(() => !sim.f.grounded, 'the jump');
    expect(sim.f.vel.y).toBeGreaterThan(1188 - 3 * rules.movement.gravity);
    expect(sim.f.vel.y).toBeLessThanOrEqual(1188);
  });

  it('whetted fang is an answer to a jump: it takes a target in the air', () => {
    const sim = new Sim({ distance: 5000 });
    sim.motion(move('whetted-fang-m'));
    sim.finish(move('whetted-fang-m'));
    sim.lift(12000);
    sim.settle();
    expect(sim.hits()).toEqual([['whetted-fang-m', 85]]);
    expect(sim.all('buff_started')).toHaveLength(1);
  });

  it.each(SUFFIXES)('whetted fang %s cancels into the hyper after the landing only', (x) => {
    const id = `whetted-fang-${x}`;
    const sim = new Sim({ distance: 5000 }).hurt(BAR);
    sim.input(move(id));
    sim.untilHit(id);
    sim.input(move('lean-season'));
    sim.until(() => sim.f.grounded && sim.f.move !== null && sim.f.move.landedAtFrame > 0, 'the landing');
    expect(sim.started()).toEqual([id]);
    const landed = sim.f.move!.landedAtFrame;
    // The window goes to 8 frames after the landing, or 1 frame more or less.
    expect(Math.abs(move(id).cancels[0]!.toFrame - landed - 8)).toBeLessThanOrEqual(1);
    for (const [fwd, z] of STEPS.qcf!) sim.hold(fwd, z, []);
    sim.finish(move('lean-season'));
    sim.settle();
    expect(sim.started()).toEqual([id, 'lean-season']);
  });

  it('a borrow takes the place of the buff of whetted fang', () => {
    const sim = new Sim({ distance: 5000 });
    sim.input(move('whetted-fang-h'));
    sim.settle();
    sim.inputAt(move('sheepskin-l'), 6000);
    sim.until(() => sim.all('buff_started').length === 2, 'the borrow');
    expect(sim.all('buff_ended').map((e) => e.detail)).toEqual([{ fighter: PLAYER, moveId: 'whetted-fang-h', reason: 'replaced' }]);
    // The strike had the damage of the buff, and the hold hits do not.
    sim.settle();
    expect(sim.hits().slice(1).map((h) => h[1])).toEqual([36, 20, 18]);
  });
});

describe('leech in play: the borrow and the grab on hit (sections 5.3 and 5.4 of the design)', () => {
  const lenders = styles.filter((s) => s.lends).map((s) => [s.id, fighters.find((f) => f.styleId === s.id)!.id, s.lends!] as const);

  it('has a fighter for each style that lends, and only tendril lends nothing', () => {
    expect(styles.filter((s) => !s.lends).map((s) => s.id)).toEqual(['tendril']);
    expect(lenders).toHaveLength(9);
  });

  it.each(lenders)('against %s (%s), the same motion gives the lent move of each slot', (style, dummy, lends) => {
    for (const [i, x] of SUFFIXES.entries()) {
      const sim = new Sim({ dummy });
      sim.input(move(`sheepskin-${x}`));
      sim.settle();
      expect(sim.all('buff_started').map((e) => e.detail)).toEqual([{ fighter: PLAYER, moveId: `sheepskin-${x}`, ticks: [480, 600, 720][i], style }]);
      sim.f.pos.x = 60000;
      sim.inputAt(move(`sheepskin-${x}`), 9000);
      expect(sim.started()).toEqual([`sheepskin-${x}`, lends[i]]);
      expect(sim.all('motion_read').at(-1)!.detail).toMatchObject({ motion: 'rise', moveId: lends[i] });
      sim.settle();
    }
  });

  it('against tendril, the move does its three hits and starts no buff, and the motion gives the move again', () => {
    for (const dummy of fighters.filter((f) => f.styleId === 'tendril').map((f) => f.id)) {
      const sim = new Sim({ dummy }).hurt(0, BAR);
      sim.input(move('sheepskin-m'));
      sim.settle();
      expect(sim.hits()).toEqual([['sheepskin-m', 30], ['sheepskin-m', 20], ['sheepskin-m', 18]]);
      expect(sim.all('grab_connected')).toHaveLength(1);
      expect(sim.dummy.meter).toBe(BAR - 120);
      expect(sim.all('buff_started')).toEqual([]);
      expect(sim.f.buff).toBeNull();
      sim.inputAt(move('sheepskin-m'), sim.gap);
      expect(sim.started()).toEqual(['sheepskin-m', 'sheepskin-m']);
    }
  });

  it('a target in the air takes only the strike: no hold and no borrow', () => {
    const sim = new Sim();
    sim.input(move('sheepskin-l'));
    sim.untilFrame(10);
    sim.lift(1000);
    sim.settle();
    expect(sim.hits()).toEqual([['sheepskin-l', 30]]);
    expect([...sim.all('grab_connected'), ...sim.all('buff_started')]).toEqual([]);
  });

  it('the hold ends with a throw to about 1.4 m, and the target lies', () => {
    const sim = new Sim();
    sim.input(move('sheepskin-l'));
    sim.until(() => sim.all('knocked_down').length === 1, 'the fall');
    expect(sim.all('grab_ended').map((e) => e.detail.end)).toEqual(['throw']);
    expect(Math.abs(sim.gap - 14000)).toBeLessThanOrEqual(500);
  });

  it('a borrowed shot cancels into the hyper of Tithe', () => {
    const sim = new Sim().hurt(BAR);
    sim.input(move('sheepskin-h'));
    sim.settle();
    sim.inputAt(move('sheepskin-h'), 8000);
    sim.untilHit('fox-fire-h');
    for (const [fwd, z] of STEPS.qcf!) sim.hold(fwd, z, []);
    sim.finish(move('lean-season'));
    sim.settle();
    expect(sim.started()).toEqual(['sheepskin-h', 'fox-fire-h', 'lean-season']);
  });

  it('the mirror match: the borrowed bone picker drains the other Tithe', () => {
    const sim = new Sim({ dummy: 'wolf' }).hurt(0, BAR);
    sim.input(move('sheepskin-h'));
    sim.settle();
    sim.dummy.meter = BAR;
    sim.inputAt(move('sheepskin-h'), 8000);
    sim.settle();
    expect(sim.hits().at(-1)).toEqual(['bone-picker-h', 80]);
    expect(sim.drains().at(-1)).toEqual([0, 200]);
  });
});

describe('leech in play: the guard and the length of the moves', () => {
  it.each([
    ['hackle-raise', -10], ['hock-cut', -12], ['hunger-lunge-l', -9], ['hunger-lunge-m', -12], ['hunger-lunge-h', -13],
    ['bone-picker-l', -9], ['bone-picker-m', -11], ['bone-picker-h', -13], ['sheepskin-l', -15], ['sheepskin-m', -17], ['sheepskin-h', -19],
  ] as const)('%s on guard: %i after the last hit', (id, advantage) => {
    const sim = new Sim({ mode: 'guard-all' });
    sim.input(move(id));
    sim.settle();
    expect(sim.all('guarded').at(-1)!.detail.advantage).toBe(advantage);
  });

  it('the guard stops the one hit of the hyper, with a chip of 3', () => {
    const sim = new Sim({ mode: 'guard-all' }).hurt(BAR);
    sim.input(move('lean-season'));
    sim.settle();
    expect(sim.all('guarded').map((e) => e.detail.chip)).toEqual([3]);
  });

  it('the three longest moves are the hypers: 143 ticks at most on a near target, and 154 for the longest run, under the cap of 240', () => {
    // The first frame plays on the tick of the start.
    const ticksOf = (sim: Sim): number => sim.all('move_ended')[0]!.time - sim.all('move_started')[0]!.time + 1;
    const lengths = groundIds.map((id) => {
      const sim = new Sim().hurt(2 * BAR);
      sim.input(move(id));
      sim.settle();
      return [id, ticksOf(sim)] as const;
    });
    const longest = [...lengths].sort((a, b) => b[1] - a[1]).slice(0, 3);
    expect(longest).toEqual([['hollow-belly-howl', 143], ['midwinter-marrow', 137], ['lean-season', 133]]);
    // The hit on the last active frame gives the most ticks: 60 frames, a freeze of 30, one hit stop of 16 and the hold of 48.
    const last = new Sim().hurt(BAR);
    last.inputAt(move('lean-season'), 60000);
    last.untilFrame(29);
    last.place(12000);
    last.untilFrame(30);
    last.settle();
    expect(last.hits()).toHaveLength(9);
    expect(ticksOf(last)).toBe(154);
  });
});

describe('leech in play: the combos (section 6 of the design)', () => {
  const START = 6000;
  const LATE = [0, 1, 2, 3];
  const times = (count: number, id: string): string[] => Array.from({ length: count }, () => id);

  /** One combo, with these moves in the order of the hits, this damage of each hit and this sum. */
  function expectCombo(sim: Sim, moves: readonly string[], damage: readonly number[], sum: number): void {
    sim.settle();
    expect(sim.hits()).toEqual(moves.map((id, i) => [id, damage[i]]));
    expect(sim.combos()).toEqual([[moves.length, sum]]);
  }

  /** A motion and its button. The button comes `late` ticks after the hit stop. The motion takes 6 ticks. */
  function cancelInto(sim: Sim, m: Move, late: number): void {
    sim.until(() => sim.f.hitStop <= 6, 'the end of the hit stop');
    sim.tick(late);
    sim.input(m);
  }

  it.each(LATE)('combo 1, the chain into the meter drain: 7 hits and 307 damage, each press %i ticks late', (late) => {
    const sim = new Sim({ distance: START }).hurt(0, BAR);
    sim.chain(chainIds, late);
    cancelInto(sim, move('bone-picker-h'), late);
    expectCombo(sim, [...chainIds, 'bone-picker-h'], [30, 35, 45, 44, 56, 57, 40], 307);
    expect(sim.drains()).toEqual([[0, 200]]);
    const drained = sim.all('meter_changed').filter((e) => e.detail.cause === 'drain').map((e) => e.detail);
    expect(drained.map((d) => [d.fighter, Number(d.to) - Number(d.from)])).toEqual([[DUMMY, -200], [PLAYER, 200]]);
  });

  it.each(LATE)('combo 2, the chain into the borrow: 6 hits and 227 damage, each press %i ticks late', (late) => {
    const sim = new Sim({ distance: START });
    const chain = ['hungry-paw', 'gaunt-kick', 'famine-claw'];
    sim.chain(chain, late);
    cancelInto(sim, move('sheepskin-l'), late);
    expectCombo(sim, [...chain, ...times(3, 'sheepskin-l')], [50, 55, 72, 24, 14, 12], 227);
    expect(sim.all('grab_connected')).toHaveLength(1);
    expect(sim.all('buff_started').map((e) => [e.detail.ticks, e.detail.style])).toEqual([[480, 'brawler']]);
    const heavy = move('sheepskin-h');
    sim.input(heavy);
    sim.until(() => sim.all('projectile_spawned').length === 1, 'the shot');
    expect(sim.started().at(-1)).toBe('fox-fire-h');
    expect(sim.all('projectile_spawned')[0]!.detail).toMatchObject({ owner: PLAYER, moveId: 'fox-fire-h' });
    sim.until(() => sim.all('buff_ended').length === 1, 'the end of the borrow');
    sim.settle();
    sim.input(heavy);
    expect(sim.started().at(-1)).toBe('sheepskin-h');
  });

  it.each(LATE)('combo 3, the lunge into the hyper: 16 hits, 422 damage and 33 health, each press %i ticks late', (late) => {
    const sim = new Sim({ distance: START }).hurt(BAR);
    sim.chain(chainIds, late);
    cancelInto(sim, move('hunger-lunge-l'), late);
    sim.untilHit('hunger-lunge-l');
    sim.until(() => sim.f.hitStop <= 6, 'the hit stop');
    for (const [x, z] of STEPS.qcf!) sim.hold(x, z, []);
    sim.tick(late);
    sim.finish(move('lean-season'));
    expectCombo(sim, [...chainIds, 'hunger-lunge-l', ...times(9, 'lean-season')], [30, 35, 45, 44, 56, 57, 20, 15, 15, 15, 15, 15, 15, 15, 15, 15], 422);
    expect(sim.f.health).toBe(533);
  });

  it.each(LATE)('the air route: 9 hits and 306 damage, with the spike and the bounce, each press %i ticks late', (late) => {
    const sim = new Sim({ distance: START });
    let hits = 1;
    const press = (button: Button): void => {
      sim.until(() => sim.f.hitStop === 0, 'the end of the hit stop');
      sim.tick(late);
      sim.press(button);
    };
    const strike = (button: Button): void => {
      press(button);
      hits += 1;
      sim.until(() => sim.hits().length >= hits, `hit ${hits} (${button}), ${late} late`);
    };
    sim.input(move('hackle-raise'));
    sim.until(() => sim.hits().length === 1 && sim.f.hitStop === 0 && (sim.f.move?.frame ?? 0) >= 14, 'the jump cancel');
    press('jump');
    for (const button of ['lp', 'lk', 'mp', 'mk'] as const) strike(button);
    press('jump');
    for (const button of ['lk', 'mk', 'hp'] as const) strike(button);
    sim.until(() => sim.all('bounced').length === 1, 'the bounce');
    sim.until(() => sim.f.grounded && sim.f.status === 'neutral', 'the landing');
    // The body goes over the paw at the top of the bounce. The player waits for it to come down.
    sim.until(() => sim.dummy.vel.y < 0 && sim.dummy.pos.y < 16000, 'the fall');
    sim.press('lp');
    expect(sim.all('jumped').map((e) => e.detail.kind)).toEqual(['follow', 'air']);
    expectCombo(sim, ['hackle-raise', 'sky-nick', 'lean-knee', 'hungry-swipe', 'gaunt-spin', 'lean-knee', 'gaunt-spin', 'famine-drop', 'lean-jab'],
      [80, 30, 31, 40, 38, 21, 27, 30, 9], 306);
  });

  it.each(LATE)('the signature test: combo 1 in the time of the buff does 367 damage, each press %i ticks late', (late) => {
    const sim = new Sim({ distance: 5000 });
    sim.input(move('whetted-fang-h'));
    sim.settle();
    expect(sim.combos()).toEqual([[1, 100]]);
    expect(sim.all('buff_started').map((e) => e.detail.ticks)).toEqual([480]);
    sim.place(START);
    const before = sim.hits().length;
    sim.chain(chainIds, late);
    cancelInto(sim, move('bone-picker-h'), late);
    sim.settle();
    expect(sim.hits().slice(before).map((h) => h[1])).toEqual([36, 42, 54, 52, 67, 68, 48]);
    expect(sim.combos().at(-1)).toEqual([7, 367]);
  });

  it.each(soft)('the full chain is one combo of 6 hits on %s', (dummy) => {
    const sim = new Sim({ dummy });
    sim.chain(chainIds);
    sim.settle();
    expect(sim.combos()).toEqual([[6, 267]]);
  });
});
