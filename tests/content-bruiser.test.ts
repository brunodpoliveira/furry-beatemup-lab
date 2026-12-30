// The bruiser move list (GDD, sections 7 and 21, and docs/styles/bruiser.md). The tables here are a copy of the design,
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
const dragon = ctx.fighterById.get('dragon')!;
const fox = ctx.fighterById.get('fox')!;
const listed = styles.find((s) => s.id === 'bruiser')?.moves ?? [];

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
  ['stone-knuckle', 'Stone knuckle', 'lp', 6, 3, 9, 40, 5, -1],
  ['pebble-kick', 'Pebble kick', 'lk', 7, 3, 10, 45, 5, -2],
  ['shale-palm', 'Shale palm', 'mp', 8, 4, 14, 65, 3, -4],
  ['ridge-kick', 'Ridge kick', 'mk', 9, 4, 16, 75, 3, -5],
  ['boulder-swing', 'Boulder swing', 'hp', 12, 5, 21, 100, 0, -8],
  ['landslip-kick', 'Landslip kick', 'hk', 14, 5, 23, 110, 0, -9],
];

// id, name, button, startup, active, landing recovery, damage. The order is the chain.
type AirRow = readonly [string, string, Button, number, number, number, number];
const AIR: readonly AirRow[] = [
  ['air-knuckle', 'Air knuckle', 'lp', 5, 6, 5, 35],
  ['scree-knee', 'Scree knee', 'lk', 6, 6, 5, 40],
  ['shale-chop', 'Shale chop', 'mp', 7, 6, 6, 60],
  ['ridge-stamp', 'Ridge stamp', 'mk', 8, 6, 6, 65],
  ['boulder-drop', 'Boulder drop', 'hp', 9, 6, 7, 90],
  ['crater-stomp', 'Crater stomp', 'hk', 10, 6, 7, 95],
];

// id, name, button, startup, active, recovery, damage, block stun
type CommandRow = readonly [string, string, Button, number, number, number, number, number];
const COMMAND: readonly CommandRow[] = [
  ['crust-lifter', 'Crust lifter', 'hp', 11, 5, 26, 95, 17],
  ['tremor-stomp', 'Tremor stomp', 'hk', 13, 5, 28, 90, 17],
];

interface SpecialRow {
  readonly id: string;
  readonly name: string;
  readonly type: Move['type'];
  readonly motion: Motion;
  readonly buttons: readonly Button[];
  /** Startup, active and recovery, for L, M and H. */
  readonly frames: readonly (readonly [number, number, number])[];
  readonly damage: readonly (readonly number[])[];
  /** The first frame, the last frame and the hits of the move armor. */
  readonly armor: readonly (readonly [number, number, number])[] | null;
}
const PUNCHES: readonly Button[] = ['lp', 'mp', 'hp'];
const KICKS: readonly Button[] = ['lk', 'mk', 'hk'];
const SPECIALS: readonly SpecialRow[] = [
  {
    id: 'rubble-run', name: 'Rubble run', type: 'rush', motion: 'charge', buttons: PUNCHES,
    frames: [[12, 14, 26], [14, 18, 28], [16, 22, 30]], damage: [[60, 60], [70, 70], [60, 60, 60]], armor: [[5, 26, 1], [5, 32, 1], [5, 38, 2]],
  },
  {
    id: 'standing-stone', name: 'Standing stone', type: 'strike', motion: 'qcf', buttons: PUNCHES,
    frames: [[18, 6, 30], [22, 6, 32], [26, 6, 34]], damage: [[120], [135], [150]], armor: [[4, 24, 1], [4, 28, 2], [4, 32, 3]],
  },
  {
    id: 'creeping-fault', name: 'Creeping fault', type: 'projectile', motion: 'qcf', buttons: KICKS,
    frames: [[16, 1, 26], [18, 1, 28], [20, 1, 30]], damage: [[70], [80], [90]], armor: null,
  },
  {
    id: 'tumbling-crag', name: 'Tumbling crag', type: 'rush', motion: 'rise', buttons: KICKS,
    frames: [[25, 17, 24], [27, 19, 26], [29, 21, 28]], damage: [[120], [140], [160]], armor: null,
  },
];
const SUFFIXES = ['l', 'm', 'h'];
const ARMOR_STRENGTHS = ['light', 'medium', 'heavy', 'special'];

const strengthOf = (b: Button): string => (b.startsWith('l') ? 'light' : b.startsWith('m') ? 'medium' : 'heavy');
const specialIds = SPECIALS.flatMap((s) => SUFFIXES.map((x) => `${s.id}-${x}`));
/** Caldera vent comes first: the drivers take the first hyper of the list, and only this one fits in the full ground combo. */
const hyperIds = ['caldera-vent', 'bedrock-breaker', 'summit-collapse', 'summit-collapse-2'];
const airTicks = (vy: number): number => Math.round((2 * vy) / rules.movement.gravity);

describe('bruiser: the tables of the design', () => {
  it('has 31 records in the order of the design, with ids and names of its own', () => {
    const ids = [...GROUND, ...AIR, ...COMMAND].map((r) => r[0]).concat(specialIds, 'quarry-toss', hyperIds);
    expect(ids).toHaveLength(31);
    expect(listed).toEqual(ids);
    const others = styles.filter((s) => s.id !== 'bruiser').flatMap((s) => s.moves).map(move);
    const names = new Set(others.map((m) => m.name));
    expect(ids.filter((id) => others.some((m) => m.id === id) || names.has(move(id).name))).toEqual([]);
  });

  it('gives each move an input of its own', () => {
    const parts = listed.filter((id) => move(id).onlyFrom);
    // The second part of the leap has no input of its own: the first part goes into it.
    expect(parts).toEqual(['summit-collapse-2']);
    const starts = listed.filter((id) => !parts.includes(id)).map(move);
    const inputs = starts.map((m) => `${m.stance} ${m.input.motion} ${[...m.input.buttons].sort().join('+')}`);
    expect(new Set(inputs).size).toBe(starts.length);
  });

  it('Scoria has the body, the health and the movement of the design', () => {
    expect(dragon).toMatchObject({ name: 'Scoria', species: 'dragon', bodyType: 'large', bodyPlan: 'biped', styleId: 'bruiser', health: 1100 });
    expect(dragon.boxes).toEqual(fox.boxes);
    expect(ctx.movementByFighter.get('dragon')).toEqual({
      ...rules.movement, walkSpeedX: 300, dashSpeed: 780, dashTicks: 18,
      backdashSpeed: 650, backdashTicks: 14, backdashSafeTicks: 4, jumpSpeedY: 1100, jumpSpeedX: 340,
    });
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
    const launch = id === 'crust-lifter' ? { vx: 300, vy: 1300 } : null;
    expect(onlyHit(m)).toMatchObject({ damage, blockStun, fromFrame: startup + 1, toFrame: startup + active, launch, knockdown: !launch });
  });

  for (const row of SPECIALS) {
    it.each(SUFFIXES)(`${row.id}-%s`, (x) => {
      const i = SUFFIXES.indexOf(x);
      const m = move(`${row.id}-${x}`);
      const [startup, active, recovery] = row.frames[i]!;
      expect(m).toMatchObject({
        name: row.name, type: row.type, group: 'special', strength: 'special', stance: 'ground', chainStep: null, startup, active, recovery,
        input: { motion: row.motion, buttons: [row.buttons[i]] },
      });
      expect(m.projectile ? [m.projectile.hit.damage] : m.hits.map((h) => h.damage)).toEqual(row.damage[i]);
      const armor = row.armor?.[i];
      expect(m.armor).toEqual(armor && { fromFrame: armor[0], toFrame: armor[1], hits: armor[2], strengths: ARMOR_STRENGTHS });
    });
  }

  it('quarry toss', () => {
    expect(move('quarry-toss')).toMatchObject({
      name: 'Quarry toss', type: 'grab', group: 'throw', strength: 'medium', stance: 'ground', startup: 7, active: 1, recovery: 28,
      input: { motion: 'none', buttons: ['lp', 'lk'] },
      grab: { rangeTmm: 8500, damage: 120, holdTicks: 24, throw: { vx: 400, vy: 700 } },
    });
  });

  it('bedrock breaker: one record with the pair LP and MP', () => {
    const m = move('bedrock-breaker');
    expect(m).toMatchObject({
      name: 'Bedrock breaker', type: 'strike', group: 'hyper', strength: 'hyper', stance: 'ground', startup: 12, active: 28, recovery: 40,
      freezeTicks: 30, meterCost: 1000, hyperKind: 'martial', input: { motion: 'qcf', buttons: ['lp', 'mp'] },
      armor: { fromFrame: 1, toFrame: 40, hits: 3, strengths: ARMOR_STRENGTHS },
    });
    expect(m.hits.map((h) => [h.fromFrame, h.toFrame, h.damage])).toEqual([[13, 15, 75], [21, 23, 75], [29, 31, 75], [37, 40, 105]]);
  });
});

describe('bruiser: cancels', () => {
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
    expect(move('crust-lifter').cancels).toEqual([{ into: 'jump', on: ['hit'], fromFrame: 17, toFrame: 42 }]);
  });

  it.each(specialIds)('%s cancels into the hyper until recovery frame 8', (id) => {
    const m = move(id);
    // The recovery of a move that leaves the floor starts at its landing.
    const rise = m.selfMotion.find((s) => s.vy > 0);
    const firstRecovery = m.endsOnLanding && rise ? rise.fromFrame + airTicks(rise.vy) : m.startup + m.active + 1;
    expect(m.cancels).toEqual([{ into: 'hyper', on: both, fromFrame: m.startup + 1, toFrame: firstRecovery + 7 }]);
  });

  it('the other moves have no cancel', () => {
    for (const id of ['tremor-stomp', 'quarry-toss', ...hyperIds]) expect(move(id).cancels).toEqual([]);
  });
});

describe('bruiser: balance against the brawler', () => {
  const groundOf = (style: string): Move[] =>
    styles.find((s) => s.id === style)!.moves.map(move)
      .filter((m) => m.group === 'normal' && m.stance === 'ground').sort((a, b) => a.chainStep! - b.chainStep!);
  const ground = groundOf('bruiser');
  const foxGround = groundOf('brawler');
  /** The advantage at the first active frame (docs/CONTRACT.md, section 3). */
  const advantage = (m: Move, stun: 'hitStun' | 'blockStun'): number => onlyHit(m)[stun] - (m.active + m.recovery - 1);

  it('the full chain does 435 damage, 20.8 percent more than the 360 of the brawler', () => {
    const sum = (list: readonly Move[]): number => list.reduce((n, m) => n + onlyHit(m).damage, 0);
    expect([sum(ground), sum(foxGround)]).toEqual([435, 360]);
  });

  it('each ground normal starts 2 or 3 ticks later than the brawler normal on its button, and it does more damage', () => {
    expect(ground.map((m, i) => m.startup - foxGround[i]!.startup)).toEqual([2, 2, 2, 2, 3, 3]);
    for (const [i, m] of ground.entries()) expect(onlyHit(m).damage, m.id).toBeGreaterThan(onlyHit(foxGround[i]!).damage);
  });

  it('the advantage: 0 to 2 ticks better than the brawler on hit, and 0 to 2 ticks worse on guard', () => {
    expect(ground.map((m) => [advantage(m, 'hitStun'), advantage(m, 'blockStun')])).toEqual(GROUND.map((r) => [r[7], r[8]]));
    expect(ground.map((m, i) => advantage(m, 'hitStun') - advantage(foxGround[i]!, 'hitStun'))).toEqual([1, 2, 1, 1, 0, 0]);
    expect(ground.map((m, i) => advantage(m, 'blockStun') - advantage(foxGround[i]!, 'blockStun'))).toEqual([0, 0, -1, -1, -2, -2]);
  });

  it('a hit leaves enough stun for each later chain step', () => {
    for (const m of ground) {
      const later = ground.filter((o) => o.chainStep! > m.chainStep!).map((o) => o.startup);
      expect(onlyHit(m).hitStun, m.id).toBeGreaterThan(Math.max(0, ...later));
    }
  });

  it('the light punch reaches 0.94 m and the heavy kick 1.50 m after the scale', () => {
    const reach = (id: string): number => ((onlyHit(move(id)).box.x + onlyHit(move(id)).box.w) * rules.bodyScalePermille.large) / 1000;
    expect([reach('stone-knuckle'), reach('landslip-kick')]).toEqual([9375, 15000]);
  });

  it('each air normal starts 1 tick later than the one of the brawler', () => {
    const foxAir = styles.find((s) => s.id === 'brawler')!.moves.map(move).filter((m) => m.group === 'normal' && m.stance === 'air');
    for (const [i, [id, , , startup]] of AIR.entries()) expect(startup, id).toBe(foxAir.find((m) => m.chainStep === i + 1)!.startup + 1);
  });

  it('the hyper does 330 damage before the scale, and the beam of the brawler 289', () => {
    expect(move('bedrock-breaker').hits.reduce((n, h) => n + h.damage, 0)).toBe(330);
    const flare = move('nine-tail-flare');
    // The beam hits 17 times: content-brawler.test.ts counts the hits in the core.
    expect(flare.beam!.hit.damage * 17).toBe(289);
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
  /** The distance between the two fighters. Default: `slack` after the contact of the push boxes. */
  distance?: number;
  slack?: number;
  facing?: Facing;
  mode?: DummyMode;
}

/** Plays real inputs of Scoria through `step`. */
class Sim {
  state: GameState;
  readonly events: GameEvent[] = [];
  /** The stick and the buttons that stay held between two inputs. The stick is relative to the facing. */
  private rest: { fwd: Sign; buttons: readonly Button[] } = { fwd: 0, buttons: [] };

  constructor(options: SimOptions = {}) {
    const { dummy = 'dummy', slack = 500, facing = 1, mode = 'stand' } = options;
    this.state = createGame({ seed: 1, playerFighter: 'dragon', dummyFighter: dummy }, ctx);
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

  /** The distance between the two fighters. Below 0: the dummy is behind the player. */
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
    this.tick(ticks, [{ kind: 'input', fighter: PLAYER, x, z, buttons: mask([...new Set([...this.rest.buttons, ...buttons])]) }]);
  }

  /** From now on, back and GRD stay held between two presses. */
  startCharge(): void {
    this.rest = { fwd: -1, buttons: ['guard'] };
  }

  /** The stick goes from back to forward, and the button comes with it. */
  release(button: Button): void {
    this.rest = { fwd: 0, buttons: [] };
    this.hold(1, 0, ['guard', button]);
    this.hold(0, 0, []);
  }

  press(...buttons: Button[]): void {
    this.hold(this.rest.fwd, 0, buttons);
    this.hold(this.rest.fwd, 0, []);
  }

  /** The motion and the buttons of a move. */
  input(m: Move): void {
    if (m.input.motion === 'charge') {
      this.startCharge();
      this.hold(-1, 0, [], rules.input.chargeTicks);
      this.release(m.input.buttons[0]!);
      return;
    }
    const steps = STEPS[m.input.motion] ?? [];
    for (const [x, z] of steps) this.hold(x, z, [], 2);
    const [x, z] = steps.at(-1) ?? [0, 0];
    this.hold(x, z, m.input.buttons);
    this.hold(0, 0, []);
  }

  until(done: () => boolean, what: string): void {
    for (let i = 0; !done(); i++) {
      if (i > 400) throw new Error(`${what} did not come`);
      this.tick();
    }
  }

  untilFrame(frame: number, f: () => FighterState = () => this.f): void {
    this.until(() => f().move?.frame === frame, `frame ${frame}`);
  }

  /** The move of the player has a hit, and the hit stop is `left` ticks from its end. */
  untilHit(id: string, left = Infinity): void {
    this.until(() => this.f.move?.moveId === id && this.f.move.result === 'hit' && this.f.hitStop <= left, `the hit of ${id}`);
  }

  settle(): void {
    this.until(() => this.state.fighters.every((f) => f.grounded && (f.status === 'neutral' || f.status === 'guard'))
      && this.state.projectiles.length === 0 && this.dummy.combo.hits === 0, 'the end');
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

  /** These opponents press the buttons on one tick. */
  attack(buttons: readonly Button[], ...ids: number[]): void {
    const press = (held: readonly Button[]): Command[] => ids.map((fighter) => ({ kind: 'input', fighter, x: 0, z: 0, buttons: mask(held) }));
    this.tick(1, press(buttons));
    this.tick(1, press([]));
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

/** The moves that an input starts. A part comes from the move before it. */
const groundIds = listed.filter((id) => move(id).stance === 'ground' && !move(id).onlyFrom);
/** The move and the part that it goes into. */
const seriesOf = (id: string): string[] => [id, ...(move(id).link ? [move(id).link!.to] : [])];
const chainIds = GROUND.map((r) => r[0]);
const dummies = fighters.map((f) => f.id);
/** The bodies that a combo with light and medium hits can hold. Armor lets the others go on (core-armor.test.ts). */
const soft = fighters.filter((f) => rules.hit.armor[f.bodyType].length === 0).map((f) => f.id);
/** The heavy leap goes over a near target, so it starts from farther away. */
const slackOf = (id: string): number => (id === 'tumbling-crag-h' ? 14000 : 500);

describe.each([1, -1] as const)('bruiser in play, facing %i', (facing) => {
  it.each(groundIds)('%s starts from its input and touches each body of the roster', (id) => {
    for (const dummy of dummies) {
      const sim = new Sim({ dummy, facing, slack: slackOf(id) }).fill(2);
      sim.input(move(id));
      sim.settle();
      expect(sim.started(), dummy).toEqual(seriesOf(id));
      expect(sim.hits().length + sim.all('grab_connected').length, `${id} on ${dummy}`).toBeGreaterThan(0);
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

describe('bruiser in play: the armor (sections 5.1 and 5.2 of the design)', () => {
  /** An opponent with the brawler style, at this distance. */
  const against = (distance: number): Sim => new Sim({ distance, dummy: 'fox' }).wake();

  it('5.1, body armor: a light and a medium hit do their damage, and the normal of Scoria goes on', () => {
    for (const [button, id, damage] of [['lp', 'jab', 30], ['mp', 'cross', 55]] as const) {
      const sim = against(7000);
      sim.press('hk');
      sim.attack([button], DUMMY);
      sim.settle();
      expect(sim.taken()).toEqual([[id, damage, true]]);
      expect(sim.end()).toBe('done');
      expect(sim.hits()).toEqual([['landslip-kick', 110]]);
    }
  });

  it('5.1, body armor: a heavy hit interrupts a normal', () => {
    const sim = against(9000);
    sim.attack(['hk'], DUMMY);
    sim.press('hk');
    sim.settle();
    expect(sim.taken()).toEqual([['roundhouse', 95, undefined]]);
    expect(sim.end()).toBe('hit');
    expect(sim.hits()).toEqual([]);
  });

  /** The opponents start their heavy kick. Scoria starts this move 4 ticks later, so its motion comes first. */
  function signature(id: string, opponents: number): Sim {
    const sim = against(10000).fill();
    if (opponents > 1) {
      // Side by side in the depth, so their push boxes do not touch.
      sim.dummy.pos.z -= 2600;
      sim.addOpponent(5200);
    }
    // With GRD held, a double motion starts no dash.
    for (const [x, z] of STEPS[move(id).input.motion]!) sim.hold(x, z, ['guard']);
    sim.hold(0, 0, []);
    const { x } = sim.f.pos;
    sim.attack(['hk'], ...sim.state.fighters.slice(1).map((f) => f.id));
    sim.tick(2);
    sim.hold(0, 0, move(id).input.buttons);
    sim.hold(0, 0, []);
    expect(sim.f.pos.x).toBe(x);
    const [kick, own] = [sim.all('move_started').find((e) => e.detail.moveId === 'roundhouse')!, sim.all('move_started').find((e) => e.detail.moveId === id)!];
    expect(own.time - kick.time).toBe(4);
    return sim;
  }

  it('the signature test: the light standing stone takes a heavy kick, and its fists land on frame 19', () => {
    const sim = signature('standing-stone-l', 1);
    sim.until(() => sim.hits().length === 1, 'the fists');
    expect(sim.f.move).toMatchObject({ moveId: 'standing-stone-l', frame: 19, armorLeft: 0 });
    sim.settle();
    expect(sim.taken()).toEqual([['roundhouse', 95, 'move']]);
    expect(sim.f.health).toBe(1100 - 95);
    expect(sim.end()).toBe('done');
    expect(sim.hits()).toEqual([['standing-stone-l', 120]]);
  });

  it('the signature test: the heavy standing stone takes two heavy kicks of two opponents, and it hits both', () => {
    const sim = signature('standing-stone-h', 2);
    sim.settle();
    expect(sim.taken()).toEqual([['roundhouse', 95, 'move'], ['roundhouse', 95, 'move']]);
    expect(sim.end()).toBe('done');
    expect(sim.hits()).toEqual([['standing-stone-h', 150], ['standing-stone-h', 150]]);
  });

  it('the light standing stone has armor for one hit only: the second kick interrupts it', () => {
    const sim = signature('standing-stone-l', 2);
    sim.settle();
    expect(sim.taken().map((h) => (h as unknown[])[2])).toEqual(['move', undefined]);
    expect(sim.end()).toBe('hit');
    expect(sim.hits()).toEqual([]);
  });

  it('the signature test: a throw beats the armor', () => {
    const sim = against(7000);
    for (const [x, z] of STEPS.qcf!) sim.hold(x, z, []);
    sim.hold(0, 0, ['lp']);
    sim.attack(['lp', 'lk'], DUMMY);
    sim.until(() => sim.f.status === 'thrown', 'the throw');
    const ended = sim.all('move_ended').find((e) => e.detail.fighter === PLAYER)!;
    // The throw connects in the armor frames.
    expect(ended.detail).toMatchObject({ moveId: 'standing-stone-l', reason: 'hit' });
    expect(ended.detail.frames).toBeGreaterThanOrEqual(4);
    expect(sim.hits()).toEqual([]);
  });

  it.each(SUFFIXES)('rubble run %s takes a heavy kick and runs through the opponent', (x) => {
    const sim = against(9000);
    sim.startCharge();
    sim.hold(-1, 0, [], rules.input.chargeTicks);
    sim.release(PUNCHES[SUFFIXES.indexOf(x)]!);
    sim.until(() => (sim.f.move?.frame ?? 0) >= 4, 'frame 4');
    // The kick is on its last startup frame.
    const kick = move('roundhouse');
    Object.assign(sim.dummy, {
      status: 'move', statusTicks: kick.startup, move: { moveId: kick.id, frame: kick.startup, result: 'whiff', hitLog: [], landedAtFrame: 0, armorLeft: 0, buttons: [], openGroups: [] },
    });
    sim.dummy.pos.x = sim.f.pos.x + 12000;
    sim.settle();
    expect(sim.taken()).toEqual([[kick.id, 95, 'move']]);
    expect(sim.end()).toBe('done');
    expect(sim.hits()).toHaveLength(move(`rubble-run-${x}`).hits.length);
  });

  it('bedrock breaker takes a heavy kick in its startup and still does its 4 hits', () => {
    const sim = signature('bedrock-breaker', 1);
    sim.settle();
    expect(sim.taken()).toEqual([['roundhouse', 95, 'move']]);
    expect(sim.hits()).toHaveLength(4);
  });
});

describe('bruiser in play: hyper 2 and hyper 3 (section 7.5 of the design of the hypers)', () => {
  /** The status of a hyper has this many ticks more than the count of the design, or fewer. */
  const LATE = 10;

  /** Plays a hyper alone to its end. `metres` is the distance between the places of the two fighters. Below 0: the target is behind. */
  function play(id: string, metres: number, options: { dummy?: string; mode?: DummyMode; during?: (sim: Sim) => void } = {}): Sim {
    const { during, ...rest } = options;
    const sim = new Sim(rest).fill(2);
    // The room is 12 m long. A target at the far end needs a player at the other end.
    if (metres > 5) sim.f.pos.x = 20000;
    sim.dummy.pos.x = sim.f.pos.x + metres * 10000;
    sim.input(move(id));
    during?.(sim);
    sim.settle();
    expect(sim.started()).toEqual(seriesOf(id));
    expect(sim.f.meter).toBe(2 * rules.meter.barPoints - move(id).meterCost);
    return sim;
  }
  const ticksOf = (sim: Sim): number => sim.all('move_ended').at(-1)!.time - sim.all('move_started')[0]!.time + 1;
  const damages = (sim: Sim): unknown[] => sim.hits().map((h) => h[1]);

  it('have the pairs, the costs and the kinds of the design', () => {
    expect(move('caldera-vent')).toMatchObject({
      name: 'Caldera vent', type: 'beam', group: 'hyper', hyperKind: 'beam', freezeTicks: 30, meterCost: 1000, startup: 14, active: 44, recovery: 36,
      input: { motion: 'qcf', buttons: ['lk', 'mk'] }, beam: { hitEveryTicks: 4, hit: { damage: 27 } },
    });
    expect(move('summit-collapse')).toMatchObject({
      name: 'Summit collapse', group: 'hyper', hyperKind: 'martial', freezeTicks: 45, meterCost: 2000, endsOnLanding: true,
      input: { motion: 'qcf', buttons: ['hp', 'hk'] }, safe: [{ fromFrame: 1, toFrame: 40 }],
    });
    expect(move('summit-collapse-2')).toMatchObject({ onlyFrom: 'link', freezeTicks: 0, meterCost: 0, armor: { fromFrame: 1, toFrame: 18, hits: 3 } });
  });

  it.each([['dummy', 0.7], ['dummy', 3], ['bear', 1], ['quad', 1], ['slime', 1]] as const)('caldera vent: %s at %d m takes 11 hits and 297 damage', (dummy, metres) => {
    const sim = play('caldera-vent', metres, { dummy });
    expect(damages(sim)).toEqual(Array.from({ length: 11 }, () => 27));
    expect(sim.combos()).toEqual([[11, 297]]);
    expect(ticksOf(sim)).toBeLessThanOrEqual(124 + LATE);
  });

  it('caldera vent: the guard takes chip damage for each hit, and the beam plays in full on a miss', () => {
    const guard = play('caldera-vent', 1, { mode: 'guard-all' });
    expect(guard.hits()).toEqual([]);
    expect(guard.all('guarded')).toHaveLength(11);
    expect(Math.min(...guard.all('guarded').map((e) => e.detail.chip as number))).toBeGreaterThan(0);
    expect(ticksOf(guard)).toBeLessThanOrEqual(124 + LATE);
    const miss = play('caldera-vent', 9);
    expect([...miss.hits(), ...miss.all('guarded')]).toEqual([]);
    expect(ticksOf(miss)).toBe(30 + 14 + 44 + 36);
  });

  it('caldera vent: a light hit on Scoria does not end the beam', () => {
    const sim = play('caldera-vent', 1.5, {
      dummy: 'fox',
      during: (s) => {
        // The second opponent stands behind Scoria, out of the beam.
        const behind = s.addOpponent(0);
        Object.assign(behind, { control: 'player', facing: s.f.facing });
        behind.pos.x = s.f.pos.x - 7000;
        s.untilFrame(20);
        s.attack(['lp'], behind.id);
      },
    });
    expect(sim.taken()).toEqual([['jab', 30, true]]);
    expect(sim.all('move_ended').find((e) => e.detail.moveId === 'caldera-vent')!.detail.reason).toBe('done');
    expect(sim.hits()).toHaveLength(11);
  });

  it.each([['dummy', 0.6], ['dummy', 1], ['bear', 1], ['quad', 1], ['slime', 1]] as const)('summit collapse: %s at %d m takes the three hits and 470 damage', (dummy, metres) => {
    const sim = play('summit-collapse', metres, { dummy });
    expect(sim.hits()).toEqual([['summit-collapse', 70], ['summit-collapse-2', 240], ['summit-collapse-2', 160]]);
    expect(sim.combos()).toEqual([[3, 470]]);
    expect(ticksOf(sim)).toBeLessThanOrEqual(210 + LATE);
  });

  it('summit collapse plays in full on a guard and on a miss', () => {
    const guard = play('summit-collapse', 0.6, { mode: 'guard-all' });
    expect(guard.hits()).toEqual([]);
    expect(guard.all('guarded')).toHaveLength(3);
    expect(ticksOf(guard)).toBeLessThanOrEqual(210 + LATE);
    const miss = play('summit-collapse', 9);
    expect([...miss.hits(), ...miss.all('guarded')]).toEqual([]);
    expect(ticksOf(miss)).toBeLessThan(ticksOf(guard));
  });

  it('the ring of summit collapse takes a target 3.5 m behind, and not one at the top of a jump', () => {
    expect(play('summit-collapse', -3.5).hits()).toEqual([['summit-collapse-2', 160]]);
    const { jumpSpeedY, gravity } = rules.movement;
    const jumper = play('summit-collapse', -3.5, {
      during: (s) => {
        const ring = move('summit-collapse-2').hits[1]!;
        s.until(() => s.f.move?.moveId === 'summit-collapse-2' && s.f.move.frame === ring.fromFrame - 1, 'the ring');
        Object.assign(s.dummy, { status: 'air', grounded: false, vel: { x: 0, y: 0, z: 0 } });
        s.dummy.pos.y = Math.round(jumpSpeedY ** 2 / (2 * gravity));
      },
    });
    expect(jumper.hits()).toEqual([]);
  });
});

describe('bruiser in play: the charge motion (section 5.3 of the design)', () => {
  it.each([1, -1] as const)('back and GRD for 40 ticks, then forward and a punch, facing %i', (facing) => {
    for (const [i, button] of PUNCHES.entries()) {
      const sim = new Sim({ facing });
      sim.startCharge();
      sim.hold(-1, 0, [], rules.input.chargeTicks);
      sim.release(button);
      expect(sim.f.facing).toBe(facing);
      expect(sim.started()).toEqual([`rubble-run-${SUFFIXES[i]}`]);
    }
  });

  it('after a full charge, a quarter circle and a punch gives the run, because it comes first in the style list', () => {
    for (const [ticks, id] of [[rules.input.chargeTicks, 'rubble-run-l'], [rules.input.chargeTicks - 1, 'standing-stone-l']] as const) {
      const sim = new Sim();
      sim.hold(-1, 0, ['guard'], ticks);
      sim.input(move('standing-stone-l'));
      expect(sim.started(), `${ticks} ticks`).toEqual([id]);
    }
  });

  it('a hold that is one tick too short gives the normal of the button', () => {
    const sim = new Sim();
    sim.startCharge();
    sim.hold(-1, 0, [], rules.input.chargeTicks - 1);
    sim.release('lp');
    expect(sim.started()).toEqual(['stone-knuckle']);
  });

  it.each([['l', 15000], ['m', 22000], ['h', 31000]] as const)('rubble run %s goes %i forward', (x, distance) => {
    const sim = new Sim({ distance: 50000 });
    sim.startCharge();
    sim.hold(-1, 0, [], rules.input.chargeTicks);
    sim.release(PUNCHES[SUFFIXES.indexOf(x)]!);
    const from = sim.f.pos.x;
    sim.settle();
    expect(Math.abs(sim.f.pos.x - from - distance)).toBeLessThanOrEqual(500);
  });
});

describe('bruiser in play: the ground quake (section 5.4 of the design)', () => {
  const quakes = ['tremor-stomp', 'creeping-fault-l', 'creeping-fault-m', 'creeping-fault-h'];

  it.each(quakes)('%s knocks down a target that is far to the side in the depth', (id) => {
    const sim = new Sim({ distance: 12000 });
    // A normal of Scoria has the reach 0, and it finds no target at 0.5 m or more.
    sim.dummy.pos.z += 7100;
    sim.input(move(id));
    sim.settle();
    expect(sim.hits()).toHaveLength(1);
    expect(sim.all('knocked_down')).toHaveLength(1);
  });

  it.each(quakes)('a target in the air is over %s', (id) => {
    const sim = new Sim({ distance: 12000 });
    const m = move(id);
    sim.input(m);
    sim.untilFrame(m.startup - 6);
    Object.assign(sim.dummy, { grounded: false, status: 'air', pos: { ...sim.dummy.pos, y: 5000 }, vel: { x: 0, y: 900, z: 0 } });
    sim.settle();
    expect(sim.hits()).toEqual([]);
  });

  it.each([['l', 18000], ['m', 27000], ['h', 37800]] as const)('creeping fault %s runs %i along the floor', (x, distance) => {
    const sim = new Sim({ distance: 58000 });
    sim.input(move(`creeping-fault-${x}`));
    sim.until(() => sim.state.projectiles.length === 1, 'the quake');
    const speed = move(`creeping-fault-${x}`).projectile!.speed;
    const start = sim.state.projectiles[0]!.pos.x - speed;
    let last = start;
    while (sim.state.projectiles[0]) {
      last = sim.state.projectiles[0].pos.x;
      expect(sim.state.projectiles[0].pos.y).toBe(0);
      sim.tick();
    }
    expect(last + speed - start).toBe(distance);
    expect(sim.all('projectile_ended').map((e) => e.detail.reason)).toEqual(['life']);
  });
});

describe('bruiser in play: the leap (section 5.5 of the design)', () => {
  it.each([['l', 12000], ['m', 21000], ['h', 31000]] as const)('tumbling crag %s leaves the floor on frame 9, goes %i and recovers after the landing', (x, distance) => {
    const id = `tumbling-crag-${x}`;
    const sim = new Sim({ distance: 58000 });
    sim.input(move(id));
    const from = sim.f.pos.x;
    sim.until(() => !sim.f.grounded, 'the leap');
    expect(sim.f.move).toMatchObject({ moveId: id, frame: 9 });
    sim.settle();
    expect(Math.abs(sim.f.pos.x - from - distance)).toBeLessThanOrEqual(600);
    const [landed, ended] = [sim.all('landed')[0]!, sim.all('move_ended')[0]!];
    expect(ended.detail.reason).toBe('land');
    expect(ended.time - landed.time).toBe(move(id).recovery - 1);
  });

  it('goes over a low sweep of the opponent, and lands on it', () => {
    const sim = new Sim({ distance: 13000, dummy: 'fox' }).wake();
    sim.input(move('tumbling-crag-l'));
    sim.untilFrame(8);
    // Tail sweep: forward and HK.
    sim.tick(1, [{ kind: 'input', fighter: DUMMY, x: sim.dummy.facing, z: 0, buttons: mask(['hk']) }]);
    sim.tick(1, [{ kind: 'input', fighter: DUMMY, x: 0, z: 0, buttons: 0 }]);
    sim.settle();
    expect(sim.all('move_started').map((e) => e.detail.moveId)).toEqual(['tumbling-crag-l', 'tail-sweep']);
    expect(sim.taken()).toEqual([]);
    expect(sim.hits()).toEqual([['tumbling-crag-l', 120]]);
  });

  it('the heavy one goes over a target that is near', () => {
    const sim = new Sim({ slack: 500 });
    sim.input(move('tumbling-crag-h'));
    sim.settle();
    expect(sim.hits()).toEqual([]);
    expect(sim.gap).toBeLessThan(0);
  });

  it('on guard, the hyper cancels its landing recovery', () => {
    const sim = new Sim({ mode: 'guard-all', distance: 12000 }).fill();
    sim.input(move('tumbling-crag-l'));
    sim.until(() => sim.f.move?.result === 'guard', 'the guard');
    // The motion comes in the fall, and the button comes with the landing.
    sim.untilFrame(33);
    for (const [x, z] of STEPS.qcf!) sim.hold(x, z, []);
    sim.until(() => sim.f.grounded, 'the landing');
    sim.press('lp', 'mp');
    sim.settle();
    expect(sim.started()).toEqual(['tumbling-crag-l', 'bedrock-breaker']);
    const [landed, hyper] = [sim.all('landed')[0]!, sim.all('move_started')[1]!];
    expect(hyper.time).toBeGreaterThan(landed.time);
    expect(hyper.detail.cancelOf).toBe('tumbling-crag-l');
  });
});

describe('bruiser in play: the throw and the guard', () => {
  it('quarry toss beats the guard, does 120 damage and throws the target 1.8 m away', () => {
    const sim = new Sim({ mode: 'guard-all', slack: 0 });
    sim.input(move('quarry-toss'));
    sim.settle();
    expect(sim.combos()).toEqual([[1, 120]]);
    expect(Math.abs(sim.gap - 18000)).toBeLessThanOrEqual(1000);
  });

  it('bedrock breaker alone hits a standing target 4 times for 330 damage', () => {
    const sim = new Sim().fill();
    sim.input(move('bedrock-breaker'));
    sim.settle();
    expect(sim.hits().map((h) => h[1])).toEqual([75, 75, 75, 105]);
    expect(sim.combos()).toEqual([[4, 330]]);
    expect(sim.f.meter).toBe(0);
  });

  it('the guard stops the hyper, and each hit does its chip', () => {
    const sim = new Sim({ mode: 'guard-all' }).fill();
    sim.input(move('bedrock-breaker'));
    sim.settle();
    expect(sim.hits()).toEqual([]);
    expect(sim.all('guarded').map((e) => e.detail.chip)).toEqual([7, 7, 7, 10]);
  });

  // The first active frame of the last hit gives these numbers. A target at the end of the reach gives a better one.
  it.each([
    ['crust-lifter', -13], ['tremor-stomp', -15], ['rubble-run-l', -15], ['rubble-run-m', -19], ['rubble-run-h', -17],
    ['standing-stone-l', -15], ['standing-stone-m', -17], ['standing-stone-h', -19],
  ] as const)('%s on guard: %i', (id, advantage) => {
    const sim = new Sim({ mode: 'guard-all' });
    sim.input(move(id));
    sim.settle();
    expect(sim.all('guarded')).toHaveLength(move(id).hits.length);
    expect(sim.all('guarded').at(-1)!.detail.advantage).toBe(advantage);
  });
});

describe('bruiser in play: the combos (section 6 of the design)', () => {
  const START = 7000;
  const LATE = [0, 1, 2, 3];

  /** One combo, with these moves in the order of the hits, this damage of each hit and this sum. */
  function expectCombo(sim: Sim, late: number, moves: readonly string[], damage: readonly number[], sum: number): void {
    sim.settle();
    expect(sim.hits(), `${late} late`).toEqual(moves.map((id, i) => [id, damage[i]]));
    expect(sim.combos(), `${late} late`).toEqual([[moves.length, sum]]);
  }

  it.each(LATE)('combo 1, the chain into the pillar: 7 hits and 399 damage, each press %i ticks late', (late) => {
    const sim = new Sim({ distance: START });
    sim.chain(chainIds, late);
    sim.input(move('standing-stone-l'));
    expectCombo(sim, late, [...chainIds, 'standing-stone-l'], [40, 45, 58, 60, 70, 66, 60], 399);
  });

  it.each(LATE)('combo 2, the pillar into the hyper: 8 hits and 599 damage, each press %i ticks late', (late) => {
    const sim = new Sim({ distance: START }).fill();
    const chain = ['ridge-kick', 'boulder-swing', 'landslip-kick'];
    sim.chain(chain, late);
    sim.input(move('standing-stone-l'));
    sim.untilHit('standing-stone-l');
    sim.tick(late);
    sim.input(move('bedrock-breaker'));
    const hyper = Array.from({ length: 4 }, () => 'bedrock-breaker');
    expectCombo(sim, late, [...chain, 'standing-stone-l', ...hyper], [75, 100, 99, 96, 52, 52, 52, 73], 599);
  });

  it.each(LATE)('combo 3, the charge in the chain: 8 hits and 393 damage, each press %i ticks late', (late) => {
    const sim = new Sim({ distance: START });
    // Back and GRD are held from the first press on.
    sim.startCharge();
    sim.chain(chainIds, late);
    sim.until(() => sim.f.hitStop === 0, 'the end of the hit stop');
    sim.tick(late);
    sim.release('lp');
    expectCombo(sim, late, [...chainIds, 'rubble-run-l', 'rubble-run-l'], [40, 45, 58, 60, 70, 66, 30, 24], 393);
  });

  // At 3 ticks late, the target falls under the spike. The air normals start later than the ones of the brawler.
  it.each([0, 1, 2])('the air route: 7 hits and 355 damage, with the spike and the bounce, each press %i ticks late', (late) => {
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
    sim.input(move('crust-lifter'));
    sim.until(() => sim.hits().length === 1 && sim.f.hitStop === 0 && (sim.f.move?.frame ?? 0) >= 17, 'the jump cancel');
    press('jump');
    for (const button of ['lp', 'mp', 'mk'] as const) strike(button);
    press('jump');
    for (const button of ['mk', 'hp'] as const) strike(button);
    sim.until(() => sim.all('bounced').length === 1, 'the bounce');
    sim.until(() => sim.f.grounded && sim.f.status === 'neutral', 'the landing');
    // The body goes over the fist at the top of the bounce. The player waits for it to come down.
    sim.until(() => sim.dummy.vel.y < 0 && sim.dummy.pos.y < 16000, 'the fall');
    sim.press('lp');
    expect(sim.all('jumped').map((e) => e.detail.kind)).toEqual(['follow', 'air']);
    expectCombo(sim, late, ['crust-lifter', 'air-knuckle', 'shale-chop', 'ridge-stamp', 'ridge-stamp', 'boulder-drop', 'stone-knuckle'],
      [95, 35, 54, 52, 45, 54, 20], 355);
  });

  it.each(soft)('the full chain is one combo of 6 hits on %s', (dummy) => {
    const sim = new Sim({ dummy });
    sim.chain(chainIds);
    sim.settle();
    expect(sim.combos()).toEqual([[6, 339]]);
  });
});
