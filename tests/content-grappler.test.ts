// The grappler move list (GDD, sections 7 and 22, and docs/styles/grappler.md). The tables here are a copy of the design,
// and not of content/moves.json. The last blocks play the moves with real inputs through `step`.

import { describe, expect, it } from 'vitest';
import type { Button, Hit, Motion, Move } from '../src/content/schema.ts';
import {
  BUTTON_ORDER, createGame, DUMMY, PLAYER, pushBox, step,
  type Command, type DummyMode, type Facing, type FighterState, type GameEvent, type GameState, type Sign,
} from '../src/core/index.ts';
import { loadContext } from './helpers/context.ts';

const ctx = loadContext();
const { fighters, rules, styles } = ctx.content;
const bear = ctx.fighterById.get('bear')!;
const fox = ctx.fighterById.get('fox')!;
const listed = styles.find((s) => s.id === 'grappler')?.moves ?? [];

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

// id, name, button, startup, active, recovery, damage, advantage on hit, advantage on guard. The order is the chain.
type NormalRow = readonly [string, string, Button, number, number, number, number, number, number];
const GROUND: readonly NormalRow[] = [
  ['cuff', 'Cuff', 'lp', 5, 3, 8, 35, 5, -1],
  ['root-kick', 'Root kick', 'lk', 6, 3, 10, 40, 4, -2],
  ['heavy-mitt', 'Heavy mitt', 'mp', 8, 4, 13, 60, 3, -4],
  ['trunk-knee', 'Trunk knee', 'mk', 9, 4, 15, 65, 3, -5],
  ['log-swing', 'Log swing', 'hp', 11, 5, 20, 85, 0, -8],
  ['felling-kick', 'Felling kick', 'hk', 13, 5, 22, 95, 0, -9],
];

// id, name, button, startup, active, landing recovery, damage. The order is the chain.
type AirRow = readonly [string, string, Button, number, number, number, number];
const AIR: readonly AirRow[] = [
  ['air-cuff', 'Air cuff', 'lp', 5, 6, 5, 35],
  ['knot-knee', 'Knot knee', 'lk', 6, 6, 5, 40],
  ['branch-swat', 'Branch swat', 'mp', 7, 6, 6, 55],
  ['belly-press', 'Belly press', 'mk', 8, 6, 6, 60],
  ['double-mitt', 'Double mitt', 'hp', 9, 6, 7, 80],
  ['den-drop', 'Den drop', 'hk', 10, 6, 7, 85],
];

// id, name, button, startup, active, recovery, damage, block stun
type CommandRow = readonly [string, string, Button, number, number, number, number, number];
const COMMAND: readonly CommandRow[] = [
  ['shoulder-hoist', 'Shoulder hoist', 'hp', 10, 5, 25, 85, 17],
  ['rolling-log', 'Rolling log', 'hk', 12, 6, 27, 80, 17],
];

interface SpecialRow {
  readonly id: string;
  readonly name: string;
  readonly type: Move['type'];
  readonly stance: Move['stance'];
  readonly motion: Motion;
  readonly buttons: readonly Button[];
  /** Startup, active and recovery, for L, M and H. */
  readonly frames: readonly (readonly [number, number, number])[];
  /** The damage of the whole move, for L, M and H. */
  readonly damage: readonly number[];
  readonly holdTicks: number;
  readonly targets: 'ground' | 'air';
  /** The near edge and the far edge of the range. Null: the hit box finds the target. */
  readonly range: readonly (readonly [number, number])[] | null;
}
const PUNCHES: readonly Button[] = ['lp', 'mp', 'hp'];
const KICKS: readonly Button[] = ['lk', 'mk', 'hk'];
const SPECIALS: readonly SpecialRow[] = [
  {
    id: 'deadfall-drop', name: 'Deadfall drop', type: 'grab', stance: 'ground', motion: 'full', buttons: PUNCHES,
    frames: [[5, 1, 36], [6, 1, 38], [7, 1, 40]], damage: [160, 180, 200], holdTicks: 40, targets: 'ground', range: [[0, 11000], [0, 10000], [0, 9000]],
  },
  {
    id: 'long-haul', name: 'Long haul', type: 'rush', stance: 'ground', motion: 'qcf', buttons: PUNCHES,
    frames: [[12, 8, 26], [14, 10, 28], [16, 12, 30]], damage: [115, 115, 115], holdTicks: 34, targets: 'ground', range: null,
  },
  {
    id: 'salmon-scoop', name: 'Salmon scoop', type: 'grab', stance: 'ground', motion: 'qcf', buttons: KICKS,
    frames: [[14, 1, 32], [20, 1, 34], [26, 1, 36]], damage: [120, 130, 140], holdTicks: 30, targets: 'ground', range: [[0, 8500], [0, 8500], [0, 8500]],
  },
  {
    id: 'canopy-catch', name: 'Canopy catch', type: 'grab', stance: 'ground', motion: 'rise', buttons: PUNCHES,
    frames: [[7, 1, 30], [8, 1, 32], [9, 1, 34]], damage: [110, 120, 130], holdTicks: 16, targets: 'air', range: [[0, 9000], [3000, 12000], [6000, 15000]],
  },
  {
    id: 'bough-breaker', name: 'Bough breaker', type: 'grab', stance: 'air', motion: 'qcf', buttons: PUNCHES,
    frames: [[6, 1, 16], [7, 1, 18], [8, 1, 20]], damage: [120, 135, 150], holdTicks: 10, targets: 'air', range: [[0, 9500], [0, 10500], [0, 11500]],
  },
];
const SUFFIXES = ['l', 'm', 'h'];

const strengthOf = (b: Button): string => (b.startsWith('l') ? 'light' : b.startsWith('m') ? 'medium' : 'heavy');
const specialIds = SPECIALS.flatMap((s) => SUFFIXES.map((x) => `${s.id}-${x}`));
const hyperIds = ['heartwood-crush', 'sawmill-spin', 'cordwood-stack'];
/** The damage before the scale: the hits, the connection of the grab and the hits of the hold. */
const fullDamage = (m: Move): number =>
  m.hits.reduce((n, h) => n + h.damage, 0) + (m.grab?.damage ?? 0) + (m.grab?.holdHits ? m.grab.holdHits.count * m.grab.holdHits.damage : 0);

describe('grappler: the tables of the design', () => {
  it('has 33 moves in the order of the design, with ids and names of its own', () => {
    const ids = [...GROUND, ...AIR, ...COMMAND].map((r) => r[0]).concat(specialIds, 'windthrow', hyperIds);
    expect(ids).toHaveLength(33);
    expect(listed).toEqual(ids);
    const others = styles.filter((s) => s.id !== 'grappler').flatMap((s) => s.moves).map(move);
    const names = new Set(others.map((m) => m.name));
    expect(ids.filter((id) => others.some((m) => m.id === id) || names.has(move(id).name))).toEqual([]);
  });

  it('gives each move an input of its own', () => {
    const inputs = listed.map(move).map((m) => `${m.stance} ${m.input.motion} ${[...m.input.buttons].sort().join('+')}`);
    expect(new Set(inputs).size).toBe(listed.length);
    expect(listed.filter((id) => move(id).onlyFrom)).toEqual([]);
  });

  it('Burl has the body, the health and the movement of the design', () => {
    expect(bear).toMatchObject({ name: 'Burl', species: 'bear', bodyType: 'large', bodyPlan: 'biped', styleId: 'grappler', health: 1200 });
    expect(bear.boxes).toEqual(fox.boxes);
    expect(ctx.movementByFighter.get('bear')).toEqual({
      ...rules.movement, walkSpeedX: 280, dashSpeed: 760, dashTicks: 18,
      backdashSpeed: 600, backdashTicks: 14, backdashSafeTicks: 4, jumpSpeedY: 1120, jumpSpeedX: 360,
    });
    expect(Math.max(...fighters.map((f) => f.health))).toBe(bear.health);
  });

  it.each(GROUND)('%s', (id, name, button, startup, active, recovery, damage) => {
    const m = move(id);
    expect(m).toMatchObject({
      name, type: 'strike', group: 'normal', stance: 'ground', strength: strengthOf(button), startup, active, recovery,
      chainStep: GROUND.findIndex((r) => r[0] === id) + 1, input: { motion: 'none', buttons: [button] }, endsOnLanding: false,
    });
    expect(onlyHit(m)).toMatchObject({ damage, fromFrame: startup + 1, toFrame: startup + active, launch: null, knockdown: false });
  });

  it.each(AIR)('%s', (id, name, button, startup, active, recovery, damage) => {
    const m = move(id);
    const chainStep = AIR.findIndex((r) => r[0] === id) + 1;
    expect(m).toMatchObject({
      name, type: 'strike', group: 'normal', stance: 'air', strength: strengthOf(button), startup, active, recovery, chainStep,
      input: { motion: 'none', buttons: [button] }, endsOnLanding: true,
    });
    const h = onlyHit(m);
    expect(h).toMatchObject({ damage, fromFrame: startup + 1, toFrame: startup + active, knockdown: chainStep >= 5 });
    // The two air finishers, and only they, have a spike with a bounce.
    expect(h.spike).toEqual(chainStep >= 5 ? { vx: 40, speedDown: 1500, bounceSpeed: 1500 } : undefined);
  });

  it.each(COMMAND)('%s', (id, name, button, startup, active, recovery, damage, blockStun) => {
    const m = move(id);
    expect(m).toMatchObject({
      name, type: 'strike', group: 'command', stance: 'ground', strength: 'heavy', chainStep: null, startup, active, recovery,
      input: { motion: 'forward', buttons: [button] },
    });
    const launch = id === 'shoulder-hoist' ? { vx: 100, vy: 1300 } : null;
    expect(onlyHit(m)).toMatchObject({ damage, blockStun, fromFrame: startup + 1, toFrame: startup + active, launch, knockdown: !launch });
  });

  for (const row of SPECIALS) {
    it.each(SUFFIXES)(`${row.id}-%s`, (x) => {
      const i = SUFFIXES.indexOf(x);
      const m = move(`${row.id}-${x}`);
      const [startup, active, recovery] = row.frames[i]!;
      expect(m).toMatchObject({
        name: row.name, type: row.type, group: 'special', strength: 'special', stance: row.stance, chainStep: null, startup, active, recovery,
        input: { motion: row.motion, buttons: [row.buttons[i]] }, grab: { holdTicks: row.holdTicks, attackerWaits: true },
      });
      expect(fullDamage(m)).toBe(row.damage[i]);
      expect(m.grab!.targets ?? 'ground').toBe(row.targets);
      expect(m.grab!.rangeTmm === undefined ? null : [m.grab!.nearTmm ?? 0, m.grab!.rangeTmm]).toEqual(row.range?.[i] ?? null);
      expect(m.armor).toBeUndefined();
    });
  }

  it('windthrow', () => {
    expect(move('windthrow')).toMatchObject({
      name: 'Windthrow', type: 'grab', group: 'throw', strength: 'medium', stance: 'ground', startup: 6, active: 1, recovery: 26,
      input: { motion: 'none', buttons: ['lp', 'lk'] }, grab: { rangeTmm: 8500, holdTicks: 22, throw: { vx: 450, vy: 800 } },
    });
    expect(fullDamage(move('windthrow'))).toBe(110);
  });

  it('heartwood crush: one record with the pair LP and MP, and its armor ends before the frame of the hold', () => {
    const m = move('heartwood-crush');
    expect(m).toMatchObject({
      name: 'Heartwood crush', type: 'grab', group: 'hyper', strength: 'hyper', stance: 'ground', startup: 3, active: 1, recovery: 44,
      freezeTicks: 30, meterCost: 1000, hyperKind: 'grab', input: { motion: 'qcf', buttons: ['lp', 'mp'] },
      armor: { fromFrame: 1, toFrame: 3, hits: 2, strengths: ['light', 'medium', 'heavy', 'special'] },
      grab: { rangeTmm: 13000, reach: 2, targets: 'both', damage: 120, holdTicks: 60, holdHits: { count: 6, firstTick: 8, gapTicks: 8, damage: 40 } },
    });
    expect(m.armor!.toFrame).toBeLessThan(m.startup + m.active);
  });
});

describe('grappler: cancels', () => {
  const both = ['hit', 'guard'];

  it.each(GROUND.map((r) => r[0]))('%s cancels into the chain, command normals, specials and the hyper', (id) => {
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
    expect(move('shoulder-hoist').cancels).toEqual([{ into: 'jump', on: ['hit'], fromFrame: 16, toFrame: 40 }]);
  });

  it('the other moves have no cancel', () => {
    for (const id of ['rolling-log', ...specialIds, 'windthrow', ...hyperIds]) expect(move(id).cancels, id).toEqual([]);
  });

  it('long haul is the only ground special that is not a grab, so it is the only one that a chain can cancel into', () => {
    const open = specialIds.map(move).filter((m) => m.stance === 'ground' && m.type !== 'grab').map((m) => m.id);
    expect(open).toEqual(SUFFIXES.map((x) => `long-haul-${x}`));
  });

  it('sawmill spin is the only hyper that is not a grab, so it is the only one that a chain can cancel into', () => {
    expect(hyperIds.filter((id) => move(id).type !== 'grab')).toEqual(['sawmill-spin']);
  });
});

describe('grappler: balance against the brawler', () => {
  const normalsOf = (style: string, stance: Move['stance']): Move[] =>
    styles.find((s) => s.id === style)!.moves.map(move)
      .filter((m) => m.group === 'normal' && m.stance === stance).sort((a, b) => a.chainStep! - b.chainStep!);
  const ground = normalsOf('grappler', 'ground');
  const foxGround = normalsOf('brawler', 'ground');
  /** The advantage at the first active frame (docs/CONTRACT.md, section 3). */
  const advantage = (m: Move, stun: 'hitStun' | 'blockStun'): number => onlyHit(m)[stun] - (m.active + m.recovery - 1);

  it('the full chain does 380 damage, 5.6 percent more than the 360 of the brawler', () => {
    const sum = (list: readonly Move[]): number => list.reduce((n, m) => n + onlyHit(m).damage, 0);
    expect([sum(ground), sum(foxGround)]).toEqual([380, 360]);
  });

  it('each ground normal starts 1 or 2 ticks later than the brawler normal on its button', () => {
    expect(ground.map((m, i) => m.startup - foxGround[i]!.startup)).toEqual([1, 1, 2, 2, 2, 2]);
  });

  it('the advantage: 0 or 1 tick better than the brawler on hit, and 0 to 2 ticks worse on guard', () => {
    expect(ground.map((m) => [advantage(m, 'hitStun'), advantage(m, 'blockStun')])).toEqual(GROUND.map((r) => [r[7], r[8]]));
    expect(ground.map((m, i) => advantage(m, 'hitStun') - advantage(foxGround[i]!, 'hitStun'))).toEqual([1, 1, 1, 1, 0, 0]);
    expect(ground.map((m, i) => advantage(m, 'blockStun') - advantage(foxGround[i]!, 'blockStun'))).toEqual([0, 0, -1, -1, -2, -2]);
  });

  it('each ground normal has the push of the brawler normal on its button', () => {
    expect(ground.map((m) => onlyHit(m).push)).toEqual(foxGround.map((m) => onlyHit(m).push));
  });

  it('a hit leaves enough stun for each later chain step, and the heavy kick for the light long haul', () => {
    for (const m of ground) {
      const later = ground.filter((o) => o.chainStep! > m.chainStep!).map((o) => o.startup);
      expect(onlyHit(m).hitStun, m.id).toBeGreaterThan(Math.max(0, ...later));
    }
    expect(onlyHit(move('felling-kick')).hitStun).toBeGreaterThan(move('long-haul-l').startup);
  });

  it('the light punch reaches 0.88 m and the heavy kick 1.44 m after the scale', () => {
    const reach = (id: string): number => ((onlyHit(move(id)).box.x + onlyHit(move(id)).box.w) * rules.bodyScalePermille.large) / 1000;
    expect([reach('cuff'), reach('felling-kick')]).toEqual([8750, 14375]);
  });

  it('each air normal starts 1 tick later than the one of the brawler', () => {
    const foxAir = normalsOf('brawler', 'air');
    expect(normalsOf('grappler', 'air').map((m, i) => m.startup - foxAir[i]!.startup)).toEqual([1, 1, 1, 1, 1, 1]);
  });

  it('the hyper does 360 damage before the scale, and the beam of the brawler 289', () => {
    expect(fullDamage(move('heartwood-crush'))).toBe(360);
    // The beam hits 17 times: content-brawler.test.ts counts the hits in the core.
    expect(move('nine-tail-flare').beam!.hit.damage * 17).toBe(289);
  });
});

// --- the moves in play ------------------------------------------------------------------------------------------

const mask = (buttons: readonly Button[]): number => buttons.reduce((m, b) => m | (1 << BUTTON_ORDER.indexOf(b)), 0);
const STEPS: Readonly<Partial<Record<Motion, readonly (readonly [Sign, Sign])[]>>> = {
  forward: [[1, 0]],
  qcf: [[0, 1], [1, 1], [1, 0]],
  // The turn of the signature test: left, down, right, up for a fighter that faces right.
  full: [[-1, 0], [0, 1], [1, 0], [0, -1]],
  rise: [[1, 0], [0, 1], [1, 1]],
};

interface SimOptions {
  dummy?: string;
  /** The distance between the two fighters. Default: `slack` after the contact of the push boxes. */
  distance?: number;
  slack?: number;
  facing?: Facing;
  mode?: DummyMode;
}

/** Plays real inputs of Burl through `step`. */
class Sim {
  state: GameState;
  readonly events: GameEvent[] = [];

  constructor(options: SimOptions = {}) {
    const { dummy = 'dummy', slack = 500, facing = 1, mode = 'stand' } = options;
    this.state = createGame({ seed: 1, playerFighter: 'bear', dummyFighter: dummy }, ctx);
    const half = [this.f, this.dummy].map((f) => f.pos.x - pushBox(f, ctx).x0).reduce((a, b) => a + b, 0);
    this.f.pos.x = 60000;
    this.f.facing = facing;
    this.dummy.pos.x = 60000 + facing * (options.distance ?? half + slack);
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

  /** The motion and the buttons of a move. The circle passes back, so GRD holds the facing. */
  input(m: Move): void {
    const lock: readonly Button[] = m.input.motion === 'full' ? ['guard'] : [];
    const steps = STEPS[m.input.motion] ?? [];
    for (const [x, z] of steps) this.hold(x, z, lock, 2);
    const [x, z] = steps.at(-1) ?? [0, 0];
    this.hold(x, z, [...lock, ...m.input.buttons]);
    this.hold(0, 0, []);
  }

  until(done: () => boolean, what: string): void {
    for (let i = 0; !done(); i++) {
      if (i > 400) throw new Error(`${what} did not come`);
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
    this.until(() => this.state.fighters.every((f) => f.grounded && (f.status === 'neutral' || f.status === 'guard')) && this.dummy.combo.hits === 0, 'the end');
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

  /** Puts a fighter in the air, `ahead` of the player and at this height, with this up speed. */
  lift(f: FighterState, ahead: number, y: number, vy = 0): void {
    f.pos.x = this.f.pos.x + this.f.facing * ahead;
    f.pos.y = y;
    f.vel = { x: 0, y: vy, z: 0 };
    f.grounded = false;
    f.status = 'air';
  }

  all(name: GameEvent['name']): GameEvent[] {
    return this.events.filter((e) => e.name === name);
  }

  started(): unknown[] {
    return this.all('move_started').filter((e) => e.detail.fighter === PLAYER).map((e) => e.detail.moveId);
  }

  /** The ids of the moves whose grab connected. */
  grabbed(): unknown[] {
    return this.all('grab_connected').filter((e) => e.detail.attacker === PLAYER).map((e) => e.detail.moveId);
  }

  /** [hits, damage] of each combo. */
  combos(): unknown[] {
    return this.all('combo_ended').map((e) => [e.detail.hits, e.detail.damage]);
  }

  /** The moves and the damage of the `hit` events of the player. The connection of a grab has no such event. */
  hits(): (readonly [unknown, unknown])[] {
    return this.all('hit').filter((e) => e.detail.attacker === PLAYER).map((e) => [e.detail.moveId, e.detail.damage]);
  }

  fill(bars = 1): this {
    this.f.meter = bars * rules.meter.barPoints;
    return this;
  }

  // --- an opponent that fights ---

  /** The dummy gets real inputs from now on. */
  wake(): this {
    this.dummy.control = 'player';
    return this;
  }

  /** One more opponent: a copy of the dummy, in this place of the depth. */
  addOpponent(offsetZ: number): FighterState {
    const id = this.state.fighters.length;
    const copy = structuredClone(this.dummy);
    this.state.fighters.push({ ...copy, id, pos: { ...copy.pos, z: copy.pos.z + offsetZ } });
    return this.state.fighters[id]!;
  }

  /** This opponent presses the buttons on one tick. */
  attack(buttons: readonly Button[], fighter: number = DUMMY): void {
    this.tick(1, [{ kind: 'input', fighter, x: 0, z: 0, buttons: mask(buttons) }]);
    this.tick(1, [{ kind: 'input', fighter, x: 0, z: 0, buttons: 0 }]);
  }

  /** The hits on the player, with their armor detail. */
  taken(): unknown[] {
    return this.all('hit').filter((e) => e.detail.target === PLAYER).map((e) => [e.detail.moveId, e.detail.damage, e.detail.armor]);
  }

  /** The end of the first move of the player. */
  end(): unknown {
    return this.all('move_ended').find((e) => e.detail.fighter === PLAYER)?.detail.reason;
  }
}

const chainIds = GROUND.map((r) => r[0]);
const isAirGrab = (m: Move): boolean => m.grab?.targets === 'air';
/** The ground moves that touch a standing body. */
const groundIds = listed.filter((id) => move(id).stance === 'ground' && !isAirGrab(move(id)));
const catchIds = SUFFIXES.map((x) => `canopy-catch-${x}`);
const breakerIds = SUFFIXES.map((x) => `bough-breaker-${x}`);
const dummies = fighters.map((f) => f.id);
/** The bodies that a combo with light and medium hits can hold. Armor lets the others go on (core-armor.test.ts). */
const soft = fighters.filter((f) => rules.hit.armor[f.bodyType].length === 0).map((f) => f.id);

describe.each([1, -1] as const)('grappler in play, facing %i', (facing) => {
  it.each(groundIds)('%s starts from its input and touches each body of the roster', (id) => {
    for (const dummy of dummies) {
      const sim = new Sim({ dummy, facing }).fill(2);
      sim.input(move(id));
      sim.settle();
      expect(sim.started(), dummy).toEqual([id]);
      expect(sim.hits().length, `${id} on ${dummy}`).toBeGreaterThan(0);
    }
  });

  it.each(catchIds)('%s takes each body of the roster out of the air', (id) => {
    for (const dummy of dummies) {
      const sim = new Sim({ dummy, facing, distance: 9000 });
      sim.input(move(id));
      sim.lift(sim.dummy, 8000, 15000, 200);
      sim.settle();
      expect(sim.started(), dummy).toEqual([id]);
      expect(sim.grabbed(), dummy).toEqual([id]);
    }
  });

  it.each(breakerIds)('%s takes each body of the roster in the air', (id) => {
    for (const dummy of dummies) {
      const sim = new Sim({ dummy, facing, distance: 15000 });
      sim.press('jump');
      sim.until(() => sim.f.pos.y > 5000, 'the jump');
      sim.input(move(id));
      sim.lift(sim.dummy, 8000, sim.f.pos.y, 200);
      sim.settle();
      expect(sim.started(), dummy).toEqual([id]);
      expect(sim.grabbed(), dummy).toEqual([id]);
    }
  });

  it.each(GROUND)('%s has the measured advantage of its table', (id, ...row) => {
    for (const [mode, name, advantage] of [['stand', 'hit', row[6]], ['guard-all', 'guarded', row[7]]] as const) {
      const sim = new Sim({ facing, mode });
      sim.input(move(id));
      sim.settle();
      expect(sim.all(name).map((e) => e.detail.advantage), mode).toEqual([advantage]);
    }
  });
});

describe('grappler in play: the command grab (sections 5.1 and 5.2 of the design)', () => {
  it.each([1, -1] as const)('the signature test: from 0.9 m, the light deadfall drop beats the guard and does 160 damage, facing %i', (facing) => {
    const sim = new Sim({ distance: 9000, mode: 'guard-all', facing });
    sim.input(move('deadfall-drop-l'));
    sim.settle();
    expect(sim.f.facing).toBe(facing);
    expect(sim.all('motion_read').map((e) => [e.detail.motion, e.detail.moveId])).toEqual([['full', 'deadfall-drop-l']]);
    expect(sim.grabbed()).toEqual(['deadfall-drop-l']);
    expect(sim.all('guarded')).toEqual([]);
    expect(sim.combos()).toEqual([[1, 160]]);
  });

  /** The grab missed one time, and the fighter is open for the recovery. */
  function expectMiss(sim: Sim, id: string): void {
    sim.settle();
    expect(sim.grabbed()).toEqual([]);
    const [missed, ended] = [sim.all('grab_missed'), sim.all('move_ended').find((e) => e.detail.moveId === id)!];
    expect(missed.map((e) => e.detail.moveId)).toEqual([id]);
    expect(ended.time - missed[0]!.time).toBe(move(id).recovery);
  }

  it('the signature test: from 1.2 m it misses, and Burl is open for 36 ticks', () => {
    const sim = new Sim({ distance: 12000, mode: 'guard-all' });
    sim.input(move('deadfall-drop-l'));
    expect(move('deadfall-drop-l').recovery).toBe(36);
    expectMiss(sim, 'deadfall-drop-l');
  });

  it('the signature test: a target in the air gets away', () => {
    const sim = new Sim({ distance: 9000 });
    sim.input(move('deadfall-drop-l'));
    sim.lift(sim.dummy, 9000, 3000, 900);
    expectMiss(sim, 'deadfall-drop-l');
  });

  /**
   * The stick of a player, and the light punch at the end. The stick does not follow the facing.
   * With no GRD, the punch comes on the tick of the last place, because a free fighter jumps from a push to Up.
   */
  function stick(sim: Sim, lock: readonly Button[], places: readonly (readonly [Sign, Sign])[]): void {
    const hold = ([x, z]: readonly [Sign, Sign], buttons: readonly Button[]): void =>
      sim.tick(2, [{ kind: 'input', fighter: PLAYER, x, z, buttons: mask([...lock, ...buttons]) }]);
    for (const place of lock.includes('guard') ? places : places.slice(0, -1)) hold(place, []);
    hold(places.at(-1)!, ['lp']);
    sim.press();
    sim.settle();
  }

  it('with no GRD, back turns the fighter, so the grab goes toward the last side of the circle', () => {
    const toTheTarget = [[-1, 0], [0, 1], [1, 0], [0, -1]] as const;
    const away = [[1, 0], [0, 1], [-1, 0], [0, -1]] as const;
    for (const [lock, places, facing, grabbed] of [
      [[], toTheTarget, 1, ['deadfall-drop-l']], [[], away, -1, []], [['guard'], away, 1, ['deadfall-drop-l']],
    ] as const) {
      const sim = new Sim({ distance: 9000 });
      stick(sim, lock, places);
      expect(sim.started()).toEqual(['deadfall-drop-l']);
      expect(sim.f.facing).toBe(facing);
      expect(sim.grabbed()).toEqual(grabbed);
    }
  });

  it('a QCB with GRD held does not give the grab any more', () => {
    const sim = new Sim({ distance: 9000 });
    stick(sim, ['guard'], [[0, 1], [-1, 1], [-1, 0]]);
    expect(sim.started()).toEqual(['cuff']);
  });

  it('a circle through the diagonals holds a QCF too, and the style gives the deadfall drop and not the long haul', () => {
    const sim = new Sim({ distance: 9000 });
    stick(sim, ['guard'], [[-1, 0], [-1, 1], [0, 1], [1, 1], [1, 0], [1, -1], [0, -1]]);
    expect(sim.started()).toEqual(['deadfall-drop-l']);
    expect(sim.grabbed()).toEqual(['deadfall-drop-l']);
  });

  it.each([...SUFFIXES.flatMap((x) => [`deadfall-drop-${x}`, `salmon-scoop-${x}`]), 'windthrow', 'heartwood-crush'])('%s beats the guard', (id) => {
    const sim = new Sim({ mode: 'guard-all' }).fill();
    sim.input(move(id));
    sim.settle();
    expect(sim.grabbed()).toEqual([id]);
    expect(sim.all('guarded')).toEqual([]);
  });

  it.each(['hitstun', 'blockstun'] as const)('a target in %s on the floor is safe from each ground grab', (status) => {
    for (const id of ['deadfall-drop-l', 'salmon-scoop-l', 'windthrow', 'heartwood-crush']) {
      const sim = new Sim().fill();
      sim.input(move(id));
      Object.assign(sim.dummy, { status, ticksLeft: 60 });
      sim.settle();
      expect(sim.all('grab_missed'), id).toHaveLength(1);
      expect(sim.grabbed(), id).toEqual([]);
    }
  });

  it('no chain cancels into a grab, also with a full bar', () => {
    // The QCF with LP and MP holds the input of a long haul too, and a chain can cancel into that one.
    for (const [id, next] of [
      ['deadfall-drop-l', []], ['salmon-scoop-l', []], ['canopy-catch-l', []], ['heartwood-crush', ['long-haul-l']], ['cordwood-stack', ['long-haul-h']],
    ] as const) {
      const sim = new Sim().fill(2);
      sim.press('hk');
      sim.untilHit('felling-kick');
      sim.input(move(id));
      // The recovery of the kick still plays here, and the press is not in the buffer any more.
      sim.tick(rules.input.bufferTicks + 1);
      expect(sim.f.status, id).toBe('move');
      expect(sim.started(), id).toEqual(['felling-kick', ...next]);
    }
  });
});

describe('grappler in play: the running grab (section 5.3 of the design)', () => {
  it.each([['l', 10800], ['m', 16200], ['h', 21600]] as const)('salmon scoop %s runs %i, and then it grabs one time', (x, distance) => {
    const id = `salmon-scoop-${x}`;
    const far = new Sim({ distance: 50000 });
    far.input(move(id));
    far.untilFrame(2);
    const from = far.f.pos.x;
    far.settle();
    expect(far.f.pos.x - from).toBe(distance);
    expect(far.all('grab_missed')).toHaveLength(1);
    // A target at the end of the run is in the range.
    const near = new Sim({ distance: distance + 8000 });
    near.input(move(id));
    near.settle();
    expect(near.combos()).toEqual([[1, fullDamage(move(id))]]);
  });

  it('the body armor takes a light and a medium hit in the run, and the grab connects', () => {
    for (const [button, id, damage] of [['lp', 'jab', 30], ['mp', 'cross', 55]] as const) {
      const sim = new Sim({ distance: 9000, dummy: 'fox' }).wake();
      sim.input(move('salmon-scoop-l'));
      sim.attack([button]);
      sim.settle();
      expect(sim.taken()).toEqual([[id, damage, true]]);
      expect(sim.grabbed()).toEqual(['salmon-scoop-l']);
    }
  });
});

describe('grappler in play: a grab in the air (section 5.4 of the design)', () => {
  it('canopy catch does not take a target on the floor', () => {
    for (const id of catchIds) {
      const sim = new Sim();
      sim.input(move(id));
      sim.settle();
      expect(sim.all('grab_missed'), id).toHaveLength(1);
    }
  });

  it('the light catch is near and low, and the heavy catch is far and high', () => {
    /** The catches that take a target at this place. */
    const takes = (ahead: number, y: number): string[] => catchIds.filter((id) => {
      const sim = new Sim({ distance: 20000 });
      sim.input(move(id));
      sim.untilFrame(move(id).startup);
      sim.lift(sim.dummy, ahead, y);
      sim.tick();
      return sim.grabbed().length === 1;
    });
    expect(takes(2000, 8000)).toEqual(['canopy-catch-l']);
    expect(takes(8000, 15000)).toEqual(catchIds);
    expect(takes(14000, 15000)).toEqual(['canopy-catch-h']);
    expect(takes(8000, 30000)).toEqual(['canopy-catch-h']);
  });

  it('canopy catch brings the target down, and the floor sends it up one time', () => {
    const sim = new Sim();
    sim.input(move('canopy-catch-l'));
    sim.lift(sim.dummy, 6000, 12000, 200);
    sim.settle();
    expect(sim.all('grab_ended').map((e) => e.detail.end)).toEqual(['slam']);
    expect(sim.all('bounced')).toHaveLength(1);
    expect(sim.combos()).toEqual([[1, 110]]);
  });

  it('bough breaker: the two bodies go down together, and Burl recovers after the landing', () => {
    const sim = new Sim({ distance: 15000 });
    sim.press('jump');
    sim.until(() => sim.f.pos.y > 5000, 'the jump');
    sim.input(move('bough-breaker-l'));
    sim.lift(sim.dummy, 8000, sim.f.pos.y, 200);
    sim.until(() => sim.dummy.status === 'thrown', 'the grab');
    sim.tick(2);
    const heights: number[] = [];
    while (sim.dummy.status === 'thrown') {
      expect(sim.dummy.pos.y).toBe(sim.f.pos.y);
      heights.push(sim.f.pos.y);
      sim.tick();
    }
    expect(heights.length).toBeGreaterThan(5);
    expect(heights).toEqual([...heights].sort((a, b) => b - a));
    sim.settle();
    expect(sim.combos()).toEqual([[1, 120]]);
    expect(sim.all('bounced')).toHaveLength(1);
    expect(sim.all('move_ended').map((e) => e.detail.reason)).toEqual(['land']);
  });

  it('bough breaker does not take a target on the floor', () => {
    const sim = new Sim({ distance: 7000 });
    sim.press('jump');
    sim.until(() => sim.f.vel.y < 0 && sim.f.pos.y < 9000, 'the fall');
    sim.input(move('bough-breaker-l'));
    sim.settle();
    expect(sim.started()).toEqual(['bough-breaker-l']);
    expect(sim.grabbed()).toEqual([]);
  });

  it('heartwood crush takes a target on the floor and one that jumps away', () => {
    for (const y of [0, 8000]) {
      const sim = new Sim({ distance: 9000 }).fill();
      sim.input(move('heartwood-crush'));
      if (y > 0) sim.lift(sim.dummy, 9000, y, 900);
      sim.settle();
      expect(sim.grabbed()).toEqual(['heartwood-crush']);
      // The connection does 120, and it has no `hit` event.
      expect(sim.hits().map((h) => h[1])).toEqual([40, 40, 40, 40, 40, 40]);
      expect(sim.combos()).toEqual([[7, 360]]);
    }
  });
});

describe('grappler in play: a grab on hit (section 5.5 of the design)', () => {
  it.each([['l', 10400, -19], ['m', 14000, -23], ['h', 18000, -27]] as const)('long haul %s goes %i, and it is %i on guard', (x, distance, advantage) => {
    const id = `long-haul-${x}`;
    const far = new Sim({ distance: 50000 });
    far.input(move(id));
    far.untilFrame(4);
    const from = far.f.pos.x;
    far.settle();
    expect(far.f.pos.x - from).toBe(distance);
    // The guard stops the strike, so no hold starts.
    const guarded = new Sim({ mode: 'guard-all' });
    guarded.input(move(id));
    guarded.settle();
    expect(guarded.grabbed()).toEqual([]);
    expect(guarded.all('guarded').map((e) => e.detail.advantage)).toEqual([advantage]);
  });

  it('long haul hits, holds, hits three times and tosses the target', () => {
    const sim = new Sim();
    sim.input(move('long-haul-l'));
    sim.settle();
    expect(sim.combos()).toEqual([[4, 40 + 25 + 22 + 20]]);
    expect(sim.all('grab_ended').map((e) => e.detail.end)).toEqual(['throw']);
  });

  it('a target in the air takes only the strike', () => {
    const sim = new Sim({ distance: 9000 });
    sim.input(move('long-haul-l'));
    sim.untilFrame(move('long-haul-l').startup);
    sim.lift(sim.dummy, 9000, 3000);
    sim.settle();
    expect(sim.hits()).toEqual([['long-haul-l', 40]]);
    expect(sim.grabbed()).toEqual([]);
  });
});

describe('grappler in play: the armor (section 5.6 of the design)', () => {
  const kick = move('roundhouse');

  /** This opponent plays its heavy kick, and the kick is on its last startup frame. */
  function readyKick(f: FighterState): void {
    Object.assign(f, {
      status: 'move', statusTicks: kick.startup, move: { moveId: kick.id, frame: kick.startup, result: 'whiff', hitLog: [], landedAtFrame: 0, armorLeft: 0, buttons: [], openGroups: [] },
    });
  }

  it('a heavy hit interrupts the running grab, because it has no armor of its own', () => {
    const sim = new Sim({ distance: 9000, dummy: 'fox' }).wake();
    sim.input(move('salmon-scoop-l'));
    readyKick(sim.dummy);
    sim.settle();
    expect(sim.taken()).toEqual([[kick.id, 95, undefined]]);
    expect(sim.end()).toBe('hit');
    expect(sim.grabbed()).toEqual([]);
  });

  it('heartwood crush takes a heavy kick in its startup, and the grab connects', () => {
    const sim = new Sim({ distance: 9000, dummy: 'fox' }).wake().fill();
    sim.input(move('heartwood-crush'));
    expect(sim.state.freeze).toBeGreaterThan(0);
    readyKick(sim.dummy);
    sim.settle();
    expect(sim.taken()).toEqual([[kick.id, 95, 'move']]);
    expect(sim.f.health).toBe(1200 - 95);
    expect(sim.grabbed()).toEqual(['heartwood-crush']);
    expect(sim.combos()).toContainEqual([7, 360]);
  });

  it('the move armor ends before the hold: the heavy kick of a second opponent breaks it, and its jab does not', () => {
    for (const [button, id, end] of [['hk', kick.id, 'broken'], ['lp', 'jab', 'slam']] as const) {
      const sim = new Sim({ distance: 7000, dummy: 'fox' }).wake().fill();
      // It is farther away than the first one, so the hyper takes the first one.
      const second = sim.addOpponent(2600);
      second.pos.x += 1500;
      sim.input(move('heartwood-crush'));
      sim.until(() => sim.dummy.status === 'thrown', 'the hold');
      sim.attack([button], second.id);
      sim.until(() => sim.all('grab_ended').length === 1, 'the end of the hold');
      expect(sim.taken().map((h) => (h as unknown[]).filter((_, i) => i !== 1)), id).toEqual([[id, end === 'broken' ? undefined : true]]);
      expect(sim.all('grab_ended')[0]!.detail.end, id).toBe(end);
    }
  });
});

describe('grappler in play: hyper 2 and hyper 3 (section 7.6 of the design of the hypers)', () => {
  /** The status of a hyper has this many ticks more than the count of the design, or fewer. */
  const LATE = 10;

  /** Plays a hyper alone to its end. `metres` is the distance between the places of the two fighters. */
  function play(id: string, metres: number, options: { dummy?: string; mode?: DummyMode } = {}): Sim {
    const sim = new Sim(options).fill(2);
    // The room is 12 m long. A target at the far end needs a player at the other end.
    if (metres > 5) sim.f.pos.x = 20000;
    sim.dummy.pos.x = sim.f.pos.x + metres * 10000;
    sim.input(move(id));
    sim.settle();
    expect(sim.started()).toEqual([id]);
    expect(sim.f.meter).toBe(2 * rules.meter.barPoints - move(id).meterCost);
    return sim;
  }
  const ticksOf = (sim: Sim): number => sim.all('move_ended')[0]!.time - sim.all('move_started')[0]!.time + 1;

  it('have the pairs, the costs and the kinds of the design', () => {
    expect(move('sawmill-spin')).toMatchObject({
      name: 'Sawmill spin', type: 'strike', group: 'hyper', hyperKind: 'martial', freezeTicks: 30, meterCost: 1000, startup: 8, active: 28, recovery: 32,
      input: { motion: 'qcf', buttons: ['lk', 'mk'] }, armor: { fromFrame: 1, toFrame: 36, hits: 3 },
    });
    expect(move('cordwood-stack')).toMatchObject({
      name: 'Cordwood stack', type: 'grab', group: 'hyper', hyperKind: 'grab', freezeTicks: 45, meterCost: 2000, startup: 8, active: 16, recovery: 44,
      input: { motion: 'qcf', buttons: ['hp', 'hk'] }, armor: { fromFrame: 1, toFrame: 24, hits: 2 },
      grab: { rangeTmm: 12000, targets: 'both', damage: 120, holdTicks: 84, holdHits: { count: 4, damage: 95 } },
    });
  });

  it.each([['dummy', 0.7], ['bear', 1], ['quad', 1], ['slime', 1]] as const)('sawmill spin: %s at %d m takes 3 hits and 300 damage', (dummy, metres) => {
    const sim = play('sawmill-spin', metres, { dummy });
    expect(sim.hits().map((h) => h[1])).toEqual([75, 75, 150]);
    expect(sim.combos()).toEqual([[3, 300]]);
    expect(ticksOf(sim)).toBeLessThanOrEqual(146 + LATE);
  });

  it('sawmill spin plays in full on a guard and on a miss', () => {
    const guard = play('sawmill-spin', 0.7, { mode: 'guard-all' });
    expect(guard.hits()).toEqual([]);
    expect(guard.all('guarded')).toHaveLength(3);
    expect(ticksOf(guard)).toBeLessThanOrEqual(146 + LATE);
    const miss = play('sawmill-spin', 7);
    expect([...miss.hits(), ...miss.all('guarded')]).toEqual([]);
    expect(ticksOf(miss)).toBe(30 + 8 + 28 + 32);
  });

  it.each([['dummy', 0.7], ['dummy', 2], ['bear', 1], ['quad', 1], ['slime', 1]] as const)('cordwood stack: %s at %d m takes 5 hits, 500 damage and a slam', (dummy, metres) => {
    const sim = play('cordwood-stack', metres, { dummy });
    // The connection does 120, and it has no `hit` event.
    expect(sim.hits().map((h) => h[1])).toEqual([95, 95, 95, 95]);
    expect(sim.combos()).toEqual([[5, 500]]);
    expect(sim.all('grab_ended').map((e) => e.detail.end)).toEqual(['slam']);
    expect(ticksOf(sim)).toBeLessThanOrEqual(198 + LATE);
  });

  it('cordwood stack beats the guard, and a miss is one grab_missed and the recovery', () => {
    expect(play('cordwood-stack', 1, { mode: 'guard-all' }).combos()).toEqual([[5, 500]]);
    const miss = play('cordwood-stack', 7);
    expect(miss.all('grab_missed')).toHaveLength(1);
    expect([...miss.hits(), ...miss.grabbed()]).toEqual([]);
    expect(ticksOf(miss)).toBe(45 + 8 + 16 + 44);
  });

  it.each([0, 1, 2, 3])('three quick normals cancel into sawmill spin: one combo of 6 hits, each press %i ticks late', (late) => {
    const sim = new Sim({ distance: 7000 }).fill();
    sim.chain(chainIds.slice(0, 3), late);
    sim.input(move('sawmill-spin'));
    sim.settle();
    expect(sim.started()).toEqual([...chainIds.slice(0, 3), 'sawmill-spin']);
    expect(sim.combos().map((c) => (c as number[])[0])).toEqual([6]);
  });
});

describe('grappler in play: the throw and the meter', () => {
  it('windthrow does 110 damage, and the target lands 2.1 m away', () => {
    const sim = new Sim({ mode: 'guard-all', slack: 0 });
    sim.input(move('windthrow'));
    sim.settle();
    expect(sim.combos()).toEqual([[1, 110]]);
    expect(Math.abs(sim.gap - 21000)).toBeLessThanOrEqual(1500);
  });

  // The core gives the meter for each hit, and for no connection of a grab.
  it.each([
    ['deadfall-drop-l', 80], ['salmon-scoop-m', 80], ['long-haul-h', 320], ['windthrow', 50],
  ] as const)('%s gives %i meter', (id, points) => {
    const sim = new Sim();
    sim.input(move(id));
    sim.settle();
    expect(sim.f.meter).toBe(points);
  });

  it('heartwood crush costs one bar and gives no meter', () => {
    const sim = new Sim().fill();
    sim.input(move('heartwood-crush'));
    sim.settle();
    expect(sim.f.meter).toBe(0);
  });

  it.each([['shoulder-hoist', -12], ['rolling-log', -15]] as const)('%s on guard: %i', (id, advantage) => {
    const sim = new Sim({ mode: 'guard-all' });
    sim.input(move(id));
    sim.settle();
    expect(sim.all('guarded').map((e) => e.detail.advantage)).toEqual([advantage]);
  });
});

describe('grappler in play: the combos (section 6 of the design)', () => {
  const START = 7000;
  const LATE = [0, 1, 2, 3];
  const launcher = move('shoulder-hoist');

  /** The launcher hits. Then the motion comes in its recovery, and the button comes `late` ticks after its last frame. */
  function launchThen(sim: Sim, id: string, late: number): void {
    const m = move(id);
    const steps = STEPS[m.input.motion]!;
    sim.input(launcher);
    sim.untilFrame(launcher.startup + launcher.active + launcher.recovery - 1 - steps.length);
    for (const [x, z] of steps) sim.hold(x, z, []);
    const [x, z] = steps.at(-1)!;
    if (late > 0) sim.hold(x, z, [], late);
    sim.hold(x, z, m.input.buttons);
    sim.hold(0, 0, []);
    sim.settle();
    expect(sim.started(), `${late} late`).toEqual([launcher.id, id]);
  }

  it.each(LATE)('combo 1, the chain into the haul: 10 hits and 341 damage, each press %i ticks late', (late) => {
    const sim = new Sim({ distance: START });
    sim.chain(chainIds, late);
    sim.input(move('long-haul-l'));
    sim.settle();
    const damage = [35, 40, 54, 52, 59, 57, 20, 10, 7, 7];
    expect(sim.hits()).toEqual([...chainIds, ...Array.from({ length: 4 }, () => 'long-haul-l')].map((id, i) => [id, damage[i]]));
    expect(sim.combos()).toEqual([[10, 341]]);
  });

  it.each(LATE)('combo 2, the launcher into the catch: 2 hits and 205 damage, the button %i ticks late', (late) => {
    const sim = new Sim({ distance: START });
    launchThen(sim, 'canopy-catch-m', late);
    expect(sim.hits()).toEqual([[launcher.id, 85], ['canopy-catch-m', 120]]);
    expect(sim.combos()).toEqual([[2, 205]]);
  });

  it.each(LATE)('combo 3, the launcher into the hyper: 8 hits and 445 damage, the button %i ticks late', (late) => {
    const sim = new Sim({ distance: START }).fill();
    launchThen(sim, 'heartwood-crush', late);
    // The connection does 120, and it has no `hit` event.
    expect(sim.hits().map((h) => h[1])).toEqual([85, 40, 40, 40, 40, 40, 40]);
    expect(sim.combos()).toEqual([[8, 445]]);
  });

  /** The launcher hits, and the jump cancel follows the target. */
  function followLaunch(sim: Sim, late: number): void {
    sim.input(launcher);
    sim.until(() => sim.hits().length === 1 && sim.f.hitStop === 0 && (sim.f.move?.frame ?? 0) >= 16, 'the jump cancel');
    sim.tick(late);
    sim.press('jump');
  }

  // At 3 ticks late, the two air routes do not connect. The air normals start later than the ones of the brawler.
  it.each([0, 1, 2])('the air route: 7 hits and 324 damage, with the spike and the bounce, each press %i ticks late', (late) => {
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
    followLaunch(sim, late);
    for (const button of ['lp', 'mp', 'mk'] as const) strike(button);
    press('jump');
    for (const button of ['mk', 'hp'] as const) strike(button);
    sim.until(() => sim.all('bounced').length === 1, 'the bounce');
    sim.until(() => sim.f.grounded && sim.f.status === 'neutral', 'the landing');
    // The body goes over the paw at the top of the bounce. The player waits for it to come down.
    sim.until(() => sim.dummy.vel.y < 0 && sim.dummy.pos.y < 16000, 'the fall');
    sim.press('lp');
    sim.settle();
    expect(sim.all('jumped').map((e) => e.detail.kind)).toEqual(['follow', 'air']);
    expect(sim.hits()).toEqual([
      ['shoulder-hoist', 85], ['air-cuff', 35], ['branch-swat', 49], ['belly-press', 48], ['belly-press', 42], ['double-mitt', 48], ['cuff', 17],
    ]);
    expect(sim.combos()).toEqual([[7, 324]]);
  });

  it.each([0, 1, 2])('the second air route, the follow jump into the bough breaker: 2 hits and 235 damage, each press %i ticks late', (late) => {
    const sim = new Sim({ distance: START });
    followLaunch(sim, late);
    sim.tick(late);
    sim.input(move('bough-breaker-h'));
    sim.settle();
    expect(sim.hits()).toEqual([[launcher.id, 85], ['bough-breaker-h', 150]]);
    expect(sim.combos()).toEqual([[2, 235]]);
  });

  it.each(soft)('the full chain is one combo of 6 hits on %s', (dummy) => {
    const sim = new Sim({ dummy });
    sim.chain(chainIds);
    sim.settle();
    expect(sim.combos()).toEqual([[6, 297]]);
  });
});
