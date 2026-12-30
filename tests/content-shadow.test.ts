// The shadow move list (GDD, sections 7 and 23, and docs/styles/shadow.md). The tables here are a copy of the design,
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
const sergal = ctx.fighterById.get('sergal')!;
const fox = ctx.fighterById.get('fox')!;
const listed = styles.find((s) => s.id === 'shadow')?.moves ?? [];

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
  ['dusk-flick', 'Dusk flick', 'lp', 4, 3, 6, 25, 5, 0],
  ['shade-stamp', 'Shade stamp', 'lk', 4, 3, 8, 30, 3, -1],
  ['sliver-claw', 'Sliver claw', 'mp', 5, 4, 11, 45, 2, -2],
  ['veil-kick', 'Veil kick', 'mk', 6, 4, 13, 50, 2, -3],
  ['eclipse-palm', 'Eclipse palm', 'hp', 8, 5, 17, 75, 0, -6],
  ['midnight-heel', 'Midnight heel', 'hk', 10, 5, 19, 85, 0, -7],
];

// id, name, button, startup, active, landing recovery, air recovery, damage. The order is the chain.
type AirRow = readonly [string, string, Button, number, number, number, number, number];
const AIR: readonly AirRow[] = [
  ['air-flick', 'Air flick', 'lp', 4, 6, 4, 6, 25],
  ['shade-knee', 'Shade knee', 'lk', 4, 6, 4, 6, 30],
  ['air-sliver', 'Air sliver', 'mp', 5, 6, 5, 8, 45],
  ['veil-spin', 'Veil spin', 'mk', 6, 6, 5, 8, 50],
  ['eclipse-drop', 'Eclipse drop', 'hp', 7, 6, 6, 12, 65],
  ['midnight-axe', 'Midnight axe', 'hk', 8, 6, 6, 12, 70],
];

// id, name, button, startup, active, recovery, damage, block stun
type CommandRow = readonly [string, string, Button, number, number, number, number, number];
const COMMAND: readonly CommandRow[] = [
  ['moonrise-claw', 'Moonrise claw', 'hp', 7, 5, 21, 65, 15],
  ['dusk-slide', 'Dusk slide', 'hk', 9, 6, 22, 60, 15],
];

interface SpecialRow {
  readonly id: string;
  readonly name: string;
  readonly type: Move['type'];
  readonly strength: Move['strength'];
  readonly stance: Move['stance'];
  readonly motion: Motion;
  readonly buttons: readonly Button[];
  /** Startup, active and recovery, for L, M and H. */
  readonly frames: readonly (readonly [number, number, number])[];
  readonly damage: readonly (readonly number[])[];
}
const PUNCHES: readonly Button[] = ['lp', 'mp', 'hp'];
const KICKS: readonly Button[] = ['lk', 'mk', 'hk'];
const SPECIALS: readonly SpecialRow[] = [
  {
    id: 'night-needle', name: 'Night needle', type: 'projectile', strength: 'special', stance: 'ground', motion: 'qcf', buttons: PUNCHES,
    frames: [[9, 1, 18], [10, 1, 19], [11, 1, 20]], damage: [[35], [35], [35]],
  },
  {
    id: 'murmuration', name: 'Murmuration', type: 'rush', strength: 'light', stance: 'ground', motion: 'qcf', buttons: KICKS,
    frames: [[8, 16, 20], [9, 20, 22], [10, 24, 24]], damage: [4, 5, 6].map((hits) => Array.from({ length: hits }, () => 20)),
  },
  {
    id: 'skyward-gyre', name: 'Skyward gyre', type: 'strike', strength: 'special', stance: 'ground', motion: 'rise', buttons: PUNCHES,
    frames: [[4, 12, 24], [5, 14, 26], [6, 16, 28]], damage: [[30, 45], [30, 30, 45], [30, 30, 30, 40]],
  },
  {
    id: 'eventide-step', name: 'Eventide step', type: 'self', strength: 'special', stance: 'ground', motion: 'rise', buttons: KICKS,
    frames: [[8, 1, 10], [8, 1, 10], [8, 1, 10]], damage: [[], [], []],
  },
  {
    id: 'falling-needle', name: 'Falling needle', type: 'projectile', strength: 'special', stance: 'air', motion: 'qcf', buttons: PUNCHES,
    frames: [[8, 1, 6], [8, 1, 6], [8, 1, 6]], damage: [[30], [30], [30]],
  },
];
const SUFFIXES = ['l', 'm', 'h'];

const strengthOf = (b: Button): string => (b.startsWith('l') ? 'light' : b.startsWith('m') ? 'medium' : 'heavy');
const idsOf = (id: string): string[] => SUFFIXES.map((x) => `${id}-${x}`);
const specialIds = SPECIALS.flatMap((s) => idsOf(s.id));
const hyperIds = ['longest-night', 'owl-light-volley', 'moonless-hour'];
const chainIds = GROUND.map((r) => r[0]);
const airTicks = (vy: number): number => Math.round((2 * vy) / rules.movement.gravity);

describe('shadow: the tables of the design', () => {
  it('has 33 moves in the order of the design, with ids and names of its own', () => {
    const ids = [...GROUND, ...AIR, ...COMMAND].map((r) => r[0]).concat(specialIds, 'nightfall-toss', hyperIds);
    expect(ids).toHaveLength(33);
    expect(listed).toEqual(ids);
    const others = styles.filter((s) => s.id !== 'shadow').flatMap((s) => s.moves).map(move);
    const names = new Set(others.map((m) => m.name));
    expect(ids.filter((id) => others.some((m) => m.id === id) || names.has(move(id).name))).toEqual([]);
  });

  it('gives each move an input of its own', () => {
    const inputs = listed.map(move).map((m) => `${m.stance} ${m.input.motion} ${[...m.input.buttons].sort().join('+')}`);
    expect(new Set(inputs).size).toBe(listed.length);
    expect(listed.filter((id) => move(id).onlyFrom)).toEqual([]);
  });

  it('Gloam has the body, the health and the movement of the design', () => {
    expect(sergal).toMatchObject({ name: 'Gloam', species: 'sergal', bodyType: 'normal', bodyPlan: 'biped', styleId: 'shadow', health: 850 });
    expect(sergal.boxes).toEqual(fox.boxes);
    expect(ctx.movementByFighter.get('sergal')).toEqual({
      ...rules.movement, walkSpeedX: 460, dashSpeed: 1050, dashTicks: 16,
      backdashSpeed: 900, backdashTicks: 12, backdashSafeTicks: 6, jumpSpeedY: 1240, jumpSpeedX: 460,
      airDash: { speed: 1100, backSpeed: 950, ticks: 9, max: 2 },
    });
    expect(Math.min(...fighters.map((f) => f.health))).toBe(sergal.health);
  });

  it.each(GROUND)('%s', (id, name, button, startup, active, recovery, damage) => {
    const m = move(id);
    expect(m).toMatchObject({
      name, type: 'strike', group: 'normal', stance: 'ground', strength: strengthOf(button), startup, active, recovery,
      chainStep: chainIds.indexOf(id) + 1, input: { motion: 'none', buttons: [button] }, endsOnLanding: false,
    });
    expect(onlyHit(m)).toMatchObject({ damage, fromFrame: startup + 1, toFrame: startup + active, launch: null, knockdown: false });
  });

  it.each(AIR)('%s', (id, name, button, startup, active, recovery, airRecovery, damage) => {
    const m = move(id);
    const chainStep = AIR.findIndex((r) => r[0] === id) + 1;
    expect(m).toMatchObject({
      name, type: 'strike', group: 'normal', stance: 'air', strength: strengthOf(button), startup, active, recovery, airRecovery, chainStep,
      input: { motion: 'none', buttons: [button] }, endsOnLanding: true,
    });
    const h = onlyHit(m);
    expect(h).toMatchObject({ damage, push: 400, fromFrame: startup + 1, toFrame: startup + active, knockdown: chainStep >= 5 });
    // The two air finishers, and only they, have a spike with a bounce.
    expect(h.spike).toEqual(chainStep >= 5 ? { vx: 40, speedDown: 1500, bounceSpeed: 1500 } : undefined);
  });

  it.each(COMMAND)('%s', (id, name, button, startup, active, recovery, damage, blockStun) => {
    const m = move(id);
    expect(m).toMatchObject({
      name, type: 'strike', group: 'command', stance: 'ground', strength: 'heavy', chainStep: null, startup, active, recovery,
      input: { motion: 'forward', buttons: [button] },
    });
    const launch = id === 'moonrise-claw' ? { vx: 300, vy: 1300 } : null;
    expect(onlyHit(m)).toMatchObject({ damage, blockStun, fromFrame: startup + 1, toFrame: startup + active, launch, knockdown: !launch });
  });

  for (const row of SPECIALS) {
    it.each(SUFFIXES)(`${row.id}-%s`, (x) => {
      const i = SUFFIXES.indexOf(x);
      const m = move(`${row.id}-${x}`);
      const [startup, active, recovery] = row.frames[i]!;
      expect(m).toMatchObject({
        name: row.name, type: row.type, group: 'special', strength: row.strength, stance: row.stance, chainStep: null, startup, active, recovery,
        input: { motion: row.motion, buttons: [row.buttons[i]] },
      });
      expect(m.projectile ? [m.projectile.hit.damage] : m.hits.map((h) => h.damage)).toEqual(row.damage[i]);
    });
  }

  it('the hits of the murmuration come every 4 ticks and fill the active frames', () => {
    for (const m of idsOf('murmuration').map(move)) {
      expect(m.hits.map((h) => [h.fromFrame, h.toFrame])).toEqual(m.hits.map((_, i) => [m.startup + 1 + 4 * i, m.startup + 4 + 4 * i]));
      expect(m.hits.at(-1)!.toFrame).toBe(m.startup + m.active);
    }
  });

  it('nightfall toss', () => {
    expect(move('nightfall-toss')).toMatchObject({
      name: 'Nightfall toss', type: 'grab', group: 'throw', strength: 'medium', stance: 'ground', startup: 5, active: 1, recovery: 24,
      input: { motion: 'none', buttons: ['lp', 'lk'] },
      grab: { rangeTmm: 7500, damage: 90, holdTicks: 18, pull: { ticks: 4, x: 6000, y: 0 }, throw: { vx: 517, vy: 810 } },
    });
  });

  it('longest night: one record with the pair LP and MP', () => {
    const m = move('longest-night');
    expect(m).toMatchObject({
      name: 'Longest night', type: 'rush', group: 'hyper', strength: 'hyper', stance: 'ground', startup: 6, active: 20, recovery: 30,
      freezeTicks: 30, meterCost: 1000, input: { motion: 'qcf', buttons: ['lp', 'mp'] }, safe: [{ fromFrame: 1, toFrame: 8, against: 'all' }],
      hyperKind: 'beatdown', endsOnGuard: true,
      grab: {
        reach: 2, targets: 'both', damage: 0, holdTicks: 44, attackerWaits: true,
        holdHits: { count: 10, firstTick: 4, gapTicks: 4, damage: 26 }, throw: { vx: 500, vy: 1100 },
      },
    });
    expect(onlyHit(m)).toMatchObject({ fromFrame: 7, toFrame: 26, damage: 40, grabs: true, launch: null, knockdown: false });
    expect(m.selfMotion).toEqual([{ fromFrame: 7, toFrame: 26, vx: 1400, vy: 0 }]);
  });
});

describe('shadow: cancels', () => {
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
    expect(move('moonrise-claw').cancels).toEqual([{ into: 'jump', on: ['hit'], fromFrame: 13, toFrame: 33 }]);
  });

  it.each(['night-needle', 'murmuration', 'skyward-gyre'].flatMap(idsOf))('%s cancels into the hyper until recovery frame 8', (id) => {
    const m = move(id);
    // The recovery of a move that leaves the floor starts at its landing.
    const rise = m.selfMotion.find((s) => s.vy > 0);
    const firstRecovery = m.endsOnLanding && rise ? rise.fromFrame + airTicks(rise.vy) : m.startup + m.active + 1;
    expect(m.cancels).toEqual([{ into: 'hyper', on: both, fromFrame: m.startup + 1, toFrame: firstRecovery + 7 }]);
  });

  it('the other moves have no cancel', () => {
    for (const id of ['dusk-slide', ...idsOf('eventide-step'), ...idsOf('falling-needle'), 'nightfall-toss', ...hyperIds]) expect(move(id).cancels, id).toEqual([]);
  });
});

describe('shadow: balance against the brawler', () => {
  const normalsOf = (style: string, stance: Move['stance']): Move[] =>
    styles.find((s) => s.id === style)!.moves.map(move)
      .filter((m) => m.group === 'normal' && m.stance === stance).sort((a, b) => a.chainStep! - b.chainStep!);
  const ground = normalsOf('shadow', 'ground');
  const foxGround = normalsOf('brawler', 'ground');
  /** The advantage at the first active frame (docs/CONTRACT.md, section 3). */
  const advantage = (m: Move, stun: 'hitStun' | 'blockStun'): number => onlyHit(m)[stun] - (m.active + m.recovery - 1);

  it('the full chain does 310 damage, 13.9 percent less than the 360 of the brawler', () => {
    const sum = (list: readonly Move[]): number => list.reduce((n, m) => n + onlyHit(m).damage, 0);
    expect([sum(ground), sum(foxGround)]).toEqual([310, 360]);
  });

  it('the light punch starts as fast as the jab, and each other normal starts 1 tick sooner than the one of the brawler', () => {
    expect(ground.map((m, i) => m.startup - foxGround[i]!.startup)).toEqual([0, -1, -1, -1, -1, -1]);
    const foxAir = normalsOf('brawler', 'air');
    expect(normalsOf('shadow', 'air').map((m, i) => m.startup - foxAir[i]!.startup)).toEqual([0, -1, -1, -1, -1, -1]);
    expect(Math.min(...ctx.content.moves.filter((m) => m.group === 'normal').map((m) => m.startup))).toBe(4);
  });

  it('the advantage: 0 or 1 tick better than the brawler, on hit and on guard', () => {
    expect(ground.map((m) => [advantage(m, 'hitStun'), advantage(m, 'blockStun')])).toEqual(GROUND.map((r) => [r[7], r[8]]));
    expect(ground.map((m, i) => advantage(m, 'hitStun') - advantage(foxGround[i]!, 'hitStun'))).toEqual([1, 0, 0, 0, 0, 0]);
    expect(ground.map((m, i) => advantage(m, 'blockStun') - advantage(foxGround[i]!, 'blockStun'))).toEqual([1, 1, 1, 1, 0, 0]);
  });

  it('each ground normal has the push of the brawler normal on its button, and its reach within 5 cm', () => {
    const reach = (m: Move): number => onlyHit(m).box.x + onlyHit(m).box.w;
    expect(ground.map((m) => onlyHit(m).push)).toEqual(foxGround.map((m) => onlyHit(m).push));
    for (const [i, m] of ground.entries()) expect(Math.abs(reach(m) - reach(foxGround[i]!)), m.id).toBeLessThanOrEqual(500);
  });

  it('a hit leaves enough stun for each later chain step', () => {
    for (const m of ground) {
      const later = ground.filter((o) => o.chainStep! > m.chainStep!).map((o) => o.startup);
      expect(onlyHit(m).hitStun, m.id).toBeGreaterThan(Math.max(0, ...later));
    }
  });

  it('the hyper does 300 damage before the scale, 11 more than the beam of the brawler, and no hyper has a shorter startup', () => {
    const hyper = move('longest-night');
    const { count, damage } = hyper.grab!.holdHits!;
    expect(onlyHit(hyper).damage + count * damage).toBe(300);
    // The beam hits 17 times: content-brawler.test.ts counts the hits in the core.
    expect(move('nine-tail-flare').beam!.hit.damage * 17).toBe(289);
    // A grab hyper is no strike: it needs a near target. A part of a series is no start of a hyper: only a link starts it.
    const others = ctx.content.moves.filter((m) => m.group === 'hyper' && m.type !== 'grab' && m.onlyFrom !== 'link' && m !== hyper);
    // Only hyper 2 of the brawler is as fast: the design gives the two moves the same startup.
    expect(others.filter((m) => m.startup <= hyper.startup).map((m) => [m.id, m.startup])).toEqual([['fang-ladder', hyper.startup]]);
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

/** Plays real inputs of Gloam through `step`. */
class Sim {
  state: GameState;
  readonly events: GameEvent[] = [];

  constructor(options: SimOptions = {}) {
    const { dummy = 'dummy', facing = 1, mode = 'stand' } = options;
    this.state = createGame({ seed: 1, playerFighter: 'sergal', dummyFighter: dummy }, ctx);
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
    this.dummy.pos.x = this.f.pos.x + this.f.facing * distance;
    this.finish(m);
  }

  /** Two taps forward, or two taps back with GRD held. The last tap is on the last tick. */
  taps(fwd: Sign): void {
    const lock: readonly Button[] = fwd === -1 ? ['guard'] : [];
    this.hold(0, 0, lock);
    this.hold(fwd, 0, lock, 2);
    this.hold(0, 0, lock, 2);
    this.hold(fwd, 0, lock);
  }

  until(done: () => boolean, what: string): void {
    for (let i = 0; !done(); i++) {
      if (i > 600) throw new Error(`${what} did not come`);
      this.tick();
    }
  }

  untilFrame(frame: number): void {
    this.until(() => this.f.move?.frame === frame, `frame ${frame}`);
  }

  untilHit(id: string): void {
    this.until(() => this.f.move?.moveId === id && this.f.move.result === 'hit', `the hit of ${id}`);
  }

  /** A jump straight up, to this tick of it. */
  jump(tick: number): void {
    this.press('jump');
    this.until(() => this.f.status === 'air' && this.f.statusTicks >= tick, `tick ${tick} of the jump`);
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

  /** The next tick is the first active frame of this move of the opponent. */
  strikeNow(m: Move): void {
    Object.assign(this.dummy, {
      control: 'player', status: 'move', statusTicks: m.startup,
      move: { moveId: m.id, frame: m.startup, result: 'whiff', hitLog: [], landedAtFrame: 0, armorLeft: 0, buttons: [], openGroups: [] },
    });
  }

  /** The hits on the player. */
  taken(): unknown[] {
    return this.all('hit').filter((e) => e.detail.target === PLAYER).map((e) => e.detail.moveId);
  }
}

const dummies = fighters.map((f) => f.id);
/** The ground moves with a hit or a grab. */
const groundIds = listed.filter((id) => move(id).stance === 'ground' && move(id).type !== 'self');
/** The bodies that a combo with light and medium hits can hold. Armor lets the others go on (core-armor.test.ts). */
const soft = fighters.filter((f) => rules.hit.armor[f.bodyType].length === 0).map((f) => f.id);
const { airDash } = sergal.movement!;

describe.each([1, -1] as const)('shadow in play, facing %i', (facing) => {
  it.each(groundIds)('%s starts from its input and touches each body of the roster', (id) => {
    for (const dummy of dummies) {
      const sim = new Sim({ dummy, facing }).fill(2);
      sim.input(move(id));
      sim.settle();
      expect(sim.started(), dummy).toEqual([id]);
      expect(sim.hits().length + sim.all('grab_connected').length, `${id} on ${dummy}`).toBeGreaterThan(0);
    }
  });

  it.each(idsOf('falling-needle'))('%s starts in the air and touches each body of the roster', (id) => {
    for (const dummy of dummies) {
      const sim = new Sim({ dummy, facing, distance: 9000 });
      // The dart leaves low over the floor, at the end of the jump.
      sim.jump(28);
      sim.input(move(id));
      sim.settle();
      expect(sim.started(), dummy).toEqual([id]);
      expect(sim.hits(), `${id} on ${dummy}`).toEqual([[id, 30]]);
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

  it('a quarter circle after a walk forward stays a quarter circle, because it comes first in the style list', () => {
    for (const id of ['night-needle-l', 'murmuration-l']) {
      const sim = new Sim({ facing });
      sim.hold(1, 0, [], 3);
      sim.input(move(id));
      sim.settle();
      expect(sim.started()).toEqual([id]);
    }
  });
});

describe('shadow in play: the teleport (section 5.1 of the design, and the signature test)', () => {
  it.each([1, -1] as const)('the light step: from 1.0 m, Gloam is 1.2 m behind the target and faces it, facing %i', (facing) => {
    const sim = new Sim({ facing });
    sim.inputAt(move('eventide-step-l'), 10000);
    sim.untilFrame(8);
    expect(sim.all('warped')).toEqual([]);
    expect(sim.gap).toBe(10000);
    const from = { ...sim.f.pos };
    sim.tick();
    expect(sim.all('warped').map((e) => e.detail)).toEqual([
      { fighter: PLAYER, moveId: 'eventide-step-l', from, to: { ...from, x: from.x + facing * 22000 } },
    ]);
    expect(sim.f).toMatchObject({ facing: -facing, grounded: true, move: { frame: 9 } });
    // The target is 1.2 m in front of Gloam now, and it still looks away.
    expect(sim.gap).toBe(12000);
    expect(sim.dummy.facing).toBe(-facing);
    sim.settle();
    expect(sim.all('move_ended').map((e) => [e.detail.frames, e.detail.reason])).toEqual([[19, 'done']]);
    expect(sim.f.meter).toBe(0);
  });

  it.each([['eventide-step-m', 11000, 1], ['eventide-step-h', 22000, -1]] as const)('%s goes %i forward and 1.7 m up, and Gloam is free in the air after frame 19', (id, x, facing) => {
    const sim = new Sim();
    sim.inputAt(move(id), 10000);
    sim.untilFrame(8);
    const from = sim.f.pos.x;
    sim.tick();
    expect(sim.f).toMatchObject({ facing, grounded: false, pos: { x: from + x, y: 17000 } });
    sim.untilFrame(18);
    sim.tick();
    expect(sim.f).toMatchObject({ status: 'air', move: null, grounded: false });
    expect(sim.f.pos.y).toBeGreaterThan(10000);
  });

  it('after the medium step, QCF and LP give the light falling needle', () => {
    const sim = new Sim();
    sim.inputAt(move('eventide-step-m'), 10000);
    sim.untilFrame(12);
    sim.input(move('falling-needle-l'));
    sim.settle();
    expect(sim.started()).toEqual(['eventide-step-m', 'falling-needle-l']);
    expect(sim.all('projectile_spawned')).toHaveLength(1);
  });

  it.each(['eventide-step-m', 'eventide-step-h'])('after %s, two taps forward give an air dash', (id) => {
    const sim = new Sim();
    sim.inputAt(move(id), 10000);
    sim.until(() => sim.f.status === 'air', 'the end of the step');
    sim.taps(1);
    expect(sim.f).toMatchObject({ status: 'air', airDashesUsed: 1, vel: { x: sim.f.facing * airDash!.speed, y: 0 } });
    expect(sim.all('dash_started').at(-1)!.detail).toEqual({ fighter: PLAYER, back: false, air: true });
  });

  // The kick hits in front and behind for 6 frames, so it covers both places of the light step.
  const spin = move('crescent-tail-l');

  /** The opponent has its first active frame on this frame of the step. */
  function stepAgainst(m: Move, frame: number, distance: number): Sim {
    const sim = new Sim({ dummy: 'fox' });
    sim.inputAt(move('eventide-step-l'), distance);
    sim.untilFrame(frame - 1);
    sim.strikeNow(m);
    sim.settle();
    return sim;
  }

  it('a strike that is active in the frames 5 to 11 does not touch Gloam', () => {
    expect(spin.active).toBe(6);
    for (const frame of [5, 6]) expect(stepAgainst(spin, frame, 10000).taken(), `frames ${frame} to ${frame + 5}`).toEqual([]);
  });

  it('Gloam is open on frame 4 and on frame 12', () => {
    const before = stepAgainst(spin, 4, 10000);
    expect(before.taken()).toEqual([spin.id]);
    expect(before.all('warped')).toEqual([]);
    const after = stepAgainst(spin, 7, 10000);
    expect(after.taken()).toEqual([spin.id]);
    expect(after.all('warped')).toHaveLength(1);
    expect(after.all('move_ended').find((e) => e.detail.fighter === PLAYER)!.detail).toMatchObject({ frames: 12, reason: 'hit' });
  });

  it('a throw does not take Gloam on frame 5, and it does on frame 4', () => {
    for (const [frame, grabs] of [[4, 1], [5, 0]] as const) {
      expect(stepAgainst(move('scruff-toss'), frame, 6000).all('grab_connected'), `frame ${frame}`).toHaveLength(grabs);
    }
  });

  it.each([['stand', 'hit'], ['guard-all', 'guard']] as const)('a ground normal cancels into the step, with the dummy in the mode %s', (mode, result) => {
    const sim = new Sim({ mode });
    sim.press('mp');
    sim.until(() => sim.f.move?.result === result, `the ${result}`);
    sim.input(move('eventide-step-l'));
    sim.settle();
    expect(sim.started()).toEqual(['sliver-claw', 'eventide-step-l']);
    expect(sim.all('move_started')[1]!.detail.cancelOf).toBe('sliver-claw');
    expect(sim.all('warped')).toHaveLength(1);
  });

  it('the walls stop the step', () => {
    const sim = new Sim();
    sim.f.pos.x = rules.room.lengthTmm - 10000;
    sim.dummy.pos.x = 20000;
    sim.input(move('eventide-step-l'));
    sim.settle();
    expect(pushBox(sim.f, ctx).x1).toBe(rules.room.lengthTmm);
  });
});

describe('shadow in play: the air dash (section 5.2 of the design)', () => {
  it.each([[1, 9900], [-1, -8550]] as const)('the taps %i move Gloam %i along the stage at one height', (fwd, distance) => {
    const sim = new Sim({ distance: 40000 });
    sim.jump(15);
    sim.taps(fwd);
    const { y } = sim.f.pos;
    // The tick that starts the dash is the first of its ticks.
    const from = sim.f.pos.x - sim.f.vel.x;
    sim.tick(airDash!.ticks - 1);
    expect(sim.f.pos).toMatchObject({ x: from + distance, y });
    expect(sim.f.facing).toBe(1);
    expect(sim.all('air_dash_ended').map((e) => e.detail.reason)).toEqual(['time']);
    sim.tick();
    expect(sim.f.pos.y).toBeLessThan(y);
  });

  it('one jump has two air dashes, and the landing gives them back', () => {
    const sim = new Sim({ distance: 50000 });
    const dashes = (): number => sim.all('dash_started').filter((e) => e.detail.air === true).length;
    sim.jump(15);
    for (let i = 0; i < 3; i++) {
      sim.taps(1);
      sim.hold(0, 0, [], airDash!.ticks);
    }
    expect(sim.f.grounded).toBe(false);
    expect(dashes()).toBe(2);
    sim.settle();
    sim.jump(15);
    sim.taps(1);
    expect(dashes()).toBe(3);
  });
});

describe('shadow in play: a move that ends in the air (section 5.3 of the design)', () => {
  it.each(AIR)('%s ends after its air recovery, and it can start again in the same jump', (id, _name, button, startup, active, _recovery, airRecovery) => {
    const sim = new Sim({ distance: 40000 });
    sim.jump(1);
    sim.press(button);
    sim.until(() => sim.f.status === 'air', 'the end of the move');
    expect(sim.f.grounded).toBe(false);
    expect(sim.all('move_ended').map((e) => [e.detail.frames, e.detail.reason])).toEqual([[startup + active + airRecovery, 'done']]);
    sim.press(button);
    expect(sim.started()).toEqual([id, id]);
    expect(sim.f.airJumpsUsed).toBe(0);
  });

  it('after a falling needle, an air dash and an air normal follow in the same jump', () => {
    const sim = new Sim({ distance: 50000 });
    sim.jump(2);
    sim.input(move('falling-needle-h'));
    sim.until(() => sim.f.status === 'air', 'the end of the shot');
    expect(sim.all('move_ended').map((e) => [e.detail.frames, e.detail.reason])).toEqual([[19, 'done']]);
    sim.taps(1);
    sim.press('lp');
    expect(sim.f.grounded).toBe(false);
    expect(sim.started()).toEqual(['falling-needle-h', 'air-flick']);
    expect(sim.all('air_dash_ended').map((e) => e.detail.reason)).toEqual(['move']);
  });
});

describe('shadow in play: the shots (section 5.4 of the design)', () => {
  /** The flight of the one shot in the room: its steps, and the reason of its end. */
  function flight(sim: Sim): { steps: (readonly [number, number])[]; start: number; reason: unknown } {
    sim.until(() => sim.state.projectiles.length === 1, 'the shot');
    const start = sim.state.projectiles[0]!.pos.x;
    const steps: (readonly [number, number])[] = [];
    let last = { ...sim.state.projectiles[0]!.pos };
    for (;;) {
      sim.tick();
      const shot = sim.state.projectiles[0];
      if (!shot) break;
      steps.push([shot.pos.x - last.x, shot.pos.y - last.y]);
      last = { ...shot.pos };
    }
    return { steps, start, reason: sim.all('projectile_ended')[0]!.detail.reason };
  }

  it.each([['l', 700, -700, 'floor'], ['m', 900, -450, 'life'], ['h', 1100, -200, 'life']] as const)('falling needle %s goes %i forward and %i up for each tick, and it ends by its %s', (x, vx, vy, reason) => {
    const sim = new Sim({ distance: 58000 });
    // The dart leaves near the top of the jump.
    sim.jump(9);
    sim.input(move(`falling-needle-${x}`));
    const shot = flight(sim);
    expect(shot.steps.every(([dx, dy]) => dx === vx && dy === vy)).toBe(true);
    expect(shot.reason).toBe(reason);
    // Low over the floor, the floor ends each dart.
    const low = new Sim({ distance: 58000 });
    low.jump(29);
    low.input(move(`falling-needle-${x}`));
    expect(flight(low).reason).toBe('floor');
  });

  it.each([['l', 36000], ['m', 44000], ['h', 52000]] as const)('night needle %s flies %i along the stage at one height', (x, distance) => {
    const sim = new Sim({ distance: 58000 });
    const m = move(`night-needle-${x}`);
    sim.f.pos.x -= 40000;
    sim.dummy.pos.x = 118000;
    sim.input(m);
    const shot = flight(sim);
    // The first and the last tick of its life are not in the steps.
    expect((shot.steps.length + 2) * m.projectile!.speed).toBe(distance);
    expect(shot.steps.every(([, dy]) => dy === 0)).toBe(true);
    expect(shot.reason).toBe('life');
  });
});

describe('shadow in play: the rushes and the spin (section 5.5 of the design)', () => {
  it.each([['l', 11000, 4, 74], ['m', 15000, 5, 88], ['h', 19500, 6, 100]] as const)('murmuration %s goes %i forward and hits %i times', (x, distance, hits, damage) => {
    const id = `murmuration-${x}`;
    const far = new Sim({ distance: 50000 });
    far.input(move(id));
    far.untilFrame(4);
    const from = far.f.pos.x;
    far.settle();
    expect(far.f.pos.x - from).toBe(distance);
    const near = new Sim();
    near.input(move(id));
    near.settle();
    expect(near.combos()).toEqual([[hits, damage]]);
    expect(near.all('launched')).toHaveLength(1);
  });

  it.each([['l', 2, 75], ['m', 3, 100], ['h', 4, 119]] as const)('skyward gyre %s hits %i times and launches the target', (x, hits, damage) => {
    const sim = new Sim();
    sim.input(move(`skyward-gyre-${x}`));
    sim.settle();
    expect(sim.combos()).toEqual([[hits, damage]]);
    expect(sim.all('launched').at(-1)!.detail).toMatchObject({ vx: 200, vy: 1296 });
    expect(sim.all('knocked_down')).toHaveLength(1);
  });

  describe('longest night is a beatdown (section 7 of the design of the hypers)', () => {
    const hyper = move('longest-night');
    /** The ticks of the status `move`: the first frame plays on the tick of the start. */
    const ticksOf = (sim: Sim): number => sim.all('move_ended')[0]!.time - sim.all('move_started')[0]!.time + 1;
    function play(distance: number, mode: DummyMode = 'stand', height = 0): Sim {
      const sim = new Sim({ mode }).fill();
      sim.inputAt(hyper, distance);
      if (height > 0) {
        sim.untilFrame(hyper.startup);
        Object.assign(sim.dummy, { status: 'air', grounded: false, vel: { x: 0, y: 0, z: 0 } });
        sim.dummy.pos.y = height;
      }
      sim.settle();
      expect(sim.started()).toEqual([hyper.id]);
      return sim;
    }

    it.each([6000, 20000, 36000])('a guard at the distance %i stops the run at once, and no hold comes', (distance) => {
      const sim = play(distance, 'guard-all');
      expect(sim.all('guarded').map((e) => [e.detail.chip, e.detail.advantage])).toEqual([[4, 22 - hyper.recovery]]);
      expect(sim.all('move_recovery')[0]!.time - sim.all('guarded')[0]!.time).toBeLessThanOrEqual(17);
      expect([...sim.all('grab_connected'), ...sim.all('hit')]).toEqual([]);
    });

    it('a miss is a run of 2.8 m and a recovery, with no hit', () => {
      const sim = new Sim().fill();
      sim.inputAt(hyper, 70000);
      sim.untilFrame(1);
      const { x } = sim.f.pos;
      sim.settle();
      expect(sim.f.pos.x - x).toBe(28000);
      expect([...sim.all('hit'), ...sim.all('guarded'), ...sim.all('grab_connected')]).toEqual([]);
      expect(ticksOf(sim)).toBe(30 + 6 + 20 + 30);
    });

    it.each([[6000, 0], [20000, 0], [36000, 0], [6000, 6000]])('a hit at the distance %i and the height %i gives the 10 hits of the hold, 300 damage and a throw', (distance, height) => {
      const sim = play(distance, 'stand', height);
      expect(sim.hits().map((h) => h[1])).toEqual([40, ...Array.from({ length: 10 }, () => 26)]);
      expect(sim.combos()).toEqual([[11, 300]]);
      expect(sim.all('grab_ended').map((e) => e.detail.end)).toEqual(['throw']);
      expect(sim.f.meter).toBe(0);
      // The most is 56 frames, a freeze of 30, one hit stop of 16 and the hold of 44. The form with 7 hit windows took 208 ticks.
      expect(ticksOf(sim)).toBeLessThanOrEqual(147);
    });
  });

  it('dusk slide goes 0.66 m along the floor and knocks the target down', () => {
    const sim = new Sim({ distance: 14000 });
    sim.input(move('dusk-slide'));
    sim.settle();
    expect(sim.hits()).toEqual([['dusk-slide', 60]]);
    expect(sim.all('knocked_down')).toHaveLength(1);
    const far = new Sim({ distance: 50000 });
    far.input(move('dusk-slide'));
    far.untilFrame(4);
    const from = far.f.pos.x;
    far.settle();
    expect(far.f.pos.x - from).toBe(6600);
  });
});

describe('shadow in play: hyper 2 and hyper 3 (section 7.7 of the design of the hypers)', () => {
  /** The status of a hyper has this many ticks more than the count of the design, or fewer. */
  const LATE = 10;

  /** Plays a hyper alone to its end. `metres` is the distance between the places of the two fighters. */
  function play(id: string, metres: number, options: { dummy?: string; mode?: DummyMode } = {}): Sim {
    const sim = new Sim(options).fill(2);
    // The room is 12 m long. A target at the far end needs a player at the other end.
    if (metres > 5) sim.f.pos.x = 20000;
    sim.inputAt(move(id), metres * 10000);
    sim.settle();
    expect(sim.started()).toEqual([id]);
    expect(sim.f.meter).toBe(2 * rules.meter.barPoints - move(id).meterCost);
    return sim;
  }
  /** The ticks of the status `move`: the first frame plays on the tick of the start. */
  const ticksOf = (sim: Sim): number => sim.all('move_ended')[0]!.time - sim.all('move_started')[0]!.time + 1;
  const damages = (sim: Sim): unknown[] => sim.hits().map((h) => h[1]);
  const equal = (count: number, damage: number): number[] => Array.from({ length: count }, () => damage);

  it('have the pairs, the costs and the kinds of the design', () => {
    expect(move('owl-light-volley')).toMatchObject({
      name: 'Owl-light volley', type: 'projectile', group: 'hyper', hyperKind: 'martial', freezeTicks: 30, meterCost: 1000, startup: 8, active: 40, recovery: 28,
      input: { motion: 'qcf', buttons: ['lk', 'mk'] },
      projectile: { speed: 1800, lifeTicks: 34, max: 10, volley: { count: 10, gapTicks: 4 }, hit: { damage: 28 } },
    });
    expect(move('moonless-hour')).toMatchObject({
      name: 'Moonless hour', type: 'grab', group: 'hyper', hyperKind: 'grab', freezeTicks: 45, meterCost: 2000, startup: 8, active: 14, recovery: 36,
      input: { motion: 'qcf', buttons: ['hp', 'hk'] }, selfMotion: [{ fromFrame: 9, toFrame: 22, vx: 1500, vy: 0 }],
      grab: { rangeTmm: 8000, damage: 40, holdTicks: 66, pull: { ticks: 2 }, holdHits: { count: 14, firstTick: 6, gapTicks: 4, damage: 32 }, pin: {} },
    });
    expect(move('moonless-hour').grab!.targets ?? 'ground').toBe('ground');
    expect(move('moonless-hour').grab!.hide).toBeUndefined();
  });

  it.each([['dummy', 0.7], ['dummy', 4], ['bear', 1], ['quad', 1], ['slime', 1]] as const)('owl-light volley: %s at %d m takes 10 needles and 280 damage', (dummy, metres) => {
    const sim = play('owl-light-volley', metres, { dummy });
    const spawned = sim.all('projectile_spawned').map((e) => e.time);
    expect(spawned.map((t) => t - spawned[0]!)).toEqual(equal(10, 4).map((gap, i) => gap * i));
    expect(damages(sim)).toEqual(equal(10, 28));
    expect(sim.combos()).toEqual([[10, 280]]);
    expect(ticksOf(sim)).toBeLessThanOrEqual(106 + LATE);
  });

  it('owl-light volley: the guard takes chip damage for each needle, and a miss throws all the needles', () => {
    const guard = play('owl-light-volley', 1, { mode: 'guard-all' });
    expect(guard.hits()).toEqual([]);
    expect(guard.all('guarded')).toHaveLength(10);
    expect(Math.min(...guard.all('guarded').map((e) => e.detail.chip as number))).toBeGreaterThan(0);
    expect(ticksOf(guard)).toBeLessThanOrEqual(106 + LATE);
    const miss = play('owl-light-volley', 9);
    expect([...miss.hits(), ...miss.all('guarded')]).toEqual([]);
    expect(miss.all('projectile_spawned')).toHaveLength(10);
    expect(miss.all('projectile_ended').map((e) => e.detail.reason)).toEqual(Array.from({ length: 10 }, () => 'life'));
    expect(ticksOf(miss)).toBe(30 + 8 + 40 + 28);
  });

  it.each([['dummy', 0.7], ['dummy', 2.5], ['bear', 1], ['quad', 1], ['quad', 2.5], ['slime', 1]] as const)('moonless hour: %s at %d m takes 15 hits, 488 damage and a pin', (dummy, metres) => {
    const sim = play('moonless-hour', metres, { dummy });
    // The connection does 40, and it has no `hit` event.
    expect(damages(sim)).toEqual(equal(14, 32));
    expect(sim.combos()).toEqual([[15, 488]]);
    expect(sim.all('grab_ended').map((e) => e.detail.end)).toEqual(['pin']);
    expect(ticksOf(sim)).toBeLessThanOrEqual(170 + LATE);
  });

  it('moonless hour beats the guard, and a miss is a run of 2.1 m, one grab_missed and the recovery', () => {
    expect(play('moonless-hour', 1, { mode: 'guard-all' }).combos()).toEqual([[15, 488]]);
    const sim = new Sim().fill(2);
    sim.f.pos.x = 20000;
    sim.inputAt(move('moonless-hour'), 70000);
    sim.untilFrame(1);
    const { x } = sim.f.pos;
    sim.settle();
    expect(sim.f.pos.x - x).toBe(21000);
    expect(sim.all('grab_missed')).toHaveLength(1);
    expect([...sim.hits(), ...sim.all('grab_connected')]).toEqual([]);
    expect(ticksOf(sim)).toBe(45 + 8 + 14 + 36);
  });
});

describe('shadow in play: the safe frames (section 5.6 of the design)', () => {
  const spin = move('crescent-tail-l');

  /** The opponent has its first active frame on this frame of the move. Its kick has 6 active frames. */
  function against(id: string, frame: number): Sim {
    const sim = new Sim({ dummy: 'fox' }).fill();
    sim.inputAt(move(id), 7000);
    if (frame > 1) sim.untilFrame(frame - 1);
    sim.strikeNow(spin);
    sim.settle();
    return sim;
  }

  it('no strike touches the heavy skyward gyre on its frames 1 to 6, and one touches the light one', () => {
    const heavy = against('skyward-gyre-h', 3);
    expect(heavy.taken()).toEqual([spin.id]);
    // The kick is active on the frames 3 to 8. Frame 7 is the first one that it touches.
    expect(heavy.all('move_ended').find((e) => e.detail.fighter === PLAYER)!.detail.frames).toBe(7);
    const light = against('skyward-gyre-l', 3);
    expect(light.taken()).toEqual([spin.id]);
    expect(light.all('move_ended').find((e) => e.detail.fighter === PLAYER)!.detail.frames).toBe(3);
  });

  it('longest night goes through a strike and takes no hit', () => {
    const sim = against('longest-night', 3);
    expect(sim.taken()).toEqual([]);
    expect(sim.hits()).toHaveLength(11);
  });
});

describe('shadow in play: a special with a light strength (section 5.7 of the design)', () => {
  it('each hit of the murmuration has the hit stop and the meter of a light hit', () => {
    const sim = new Sim();
    sim.input(move('murmuration-l'));
    sim.settle();
    expect(sim.all('hit').map((e) => e.detail.hitStop)).toEqual([6, 6, 6, 6]);
    expect(sim.f.meter).toBe(120);
  });

  it('the armor of a large body takes each hit of the murmuration, and the needle interrupts', () => {
    for (const { id: dummy } of fighters.filter((f) => f.bodyType === 'large')) {
      const rush = new Sim({ dummy });
      rush.input(move('murmuration-h'));
      rush.settle();
      expect(rush.hits().length, dummy).toBeGreaterThan(0);
      expect(rush.all('hit').every((e) => e.detail.armor === true), dummy).toBe(true);
      expect(rush.all('launched'), dummy).toEqual([]);
      const needle = new Sim({ dummy });
      needle.input(move('night-needle-l'));
      needle.settle();
      expect(needle.all('hit').map((e) => e.detail.armor), dummy).toEqual([undefined]);
    }
  });
});

describe('shadow in play: the throw, the guard and the meter', () => {
  it('nightfall toss beats the guard and does 90 damage', () => {
    const sim = new Sim({ mode: 'guard-all' });
    sim.input(move('nightfall-toss'));
    sim.settle();
    expect(sim.all('guarded')).toEqual([]);
    expect(sim.combos()).toEqual([[1, 90]]);
    expect(Math.abs(sim.gap - 21500)).toBeLessThanOrEqual(1500);
  });

  it.each([['l', 26, -35], ['m', 30, -41], ['h', 32, -45]] as const)('skyward gyre %s lands %i ticks after its last guarded hit, and it is %i on guard', (x, ticks, advantage) => {
    const sim = new Sim({ mode: 'guard-all' });
    sim.input(move(`skyward-gyre-${x}`));
    sim.settle();
    const last = sim.all('guarded').at(-1)!;
    expect(sim.all('guarded')).toHaveLength(move(`skyward-gyre-${x}`).hits.length);
    expect(sim.all('landed')[0]!.time - last.time - Number(last.detail.hitStop)).toBe(ticks);
    expect(last.detail.advantage).toBe(advantage);
  });

  it('the guard stops the hyper, and its one hit does its chip', () => {
    const sim = new Sim({ mode: 'guard-all' }).fill();
    sim.input(move('longest-night'));
    sim.settle();
    expect(sim.hits()).toEqual([]);
    expect(sim.all('guarded').map((e) => e.detail.chip)).toEqual([4]);
  });

  // The first active frame of the last hit gives these numbers. A target at the end of the reach gives a better one.
  it.each([
    ['moonrise-claw', -10], ['dusk-slide', -12], ['murmuration-l', -12], ['murmuration-m', -14], ['murmuration-h', -16],
  ] as const)('%s on guard: %i', (id, advantage) => {
    const sim = new Sim({ mode: 'guard-all' });
    sim.input(move(id));
    sim.settle();
    expect(sim.all('guarded')).toHaveLength(move(id).hits.length);
    expect(sim.all('guarded').at(-1)!.detail.advantage).toBe(advantage);
  });

  it.each([['night-needle-l', 80], ['skyward-gyre-h', 320], ['nightfall-toss', 0]] as const)('%s gives %i meter', (id, points) => {
    const sim = new Sim();
    sim.input(move(id));
    sim.settle();
    expect(sim.f.meter).toBe(points);
  });

  it.each(SUFFIXES)('skyward gyre %s on guard: the hyper cancels its landing recovery, and not its flight', (x) => {
    const id = `skyward-gyre-${x}`;
    const sim = new Sim({ mode: 'guard-all' }).fill();
    sim.input(move(id));
    sim.until(() => sim.f.move?.result === 'guard' && sim.f.vel.y < -600, 'the fall');
    // The motion comes in the fall, and the button comes with the landing.
    for (const [sx, z] of STEPS.qcf!) sim.hold(sx, z, []);
    sim.hold(1, 0, ['lp', 'mp']);
    sim.until(() => sim.f.grounded, 'the landing');
    sim.press('lp', 'mp');
    sim.settle();
    expect(sim.started()).toEqual([id, 'longest-night']);
    const [landed, hyper] = [sim.all('landed')[0]!, sim.all('move_started')[1]!];
    expect(hyper.time).toBeGreaterThanOrEqual(landed.time);
    expect(hyper.detail.cancelOf).toBe(id);
  });
});

describe('shadow in play: the combos (section 6 of the design)', () => {
  const START = 6000;
  const LATE = [0, 1, 2, 3];
  const times = (count: number, id: string): string[] => Array.from({ length: count }, () => id);

  /** One combo, with these moves in the order of the hits, this damage of each hit and this sum. */
  function expectCombo(sim: Sim, moves: readonly string[], damage: readonly number[], sum: number): void {
    sim.settle();
    expect(sim.hits()).toEqual(moves.map((id, i) => [id, damage[i]]));
    expect(sim.combos()).toEqual([[moves.length, sum]]);
  }

  /** A quarter circle and its button. The button comes `late` ticks after the hit stop. The motion takes 6 ticks. */
  function cancelInto(sim: Sim, m: Move, late: number): void {
    sim.until(() => sim.f.hitStop <= 6, 'the end of the hit stop');
    sim.tick(late);
    sim.input(m);
  }

  it.each(LATE)('combo 1, the chain into the rush: 12 hits and 280 damage, each press %i ticks late', (late) => {
    const sim = new Sim({ distance: START });
    sim.chain(chainIds, late);
    cancelInto(sim, move('murmuration-h'), late);
    expectCombo(sim, [...chainIds, ...times(6, 'murmuration-h')], [25, 30, 40, 40, 52, 51, 10, 8, 6, 6, 6, 6], 280);
  });

  it.each(LATE)('combo 2, the needle into the hyper: 15 hits and 398 damage, each press %i ticks late', (late) => {
    const sim = new Sim({ distance: START }).fill();
    const chain = ['sliver-claw', 'veil-kick', 'eclipse-palm'];
    sim.chain(chain, late);
    cancelInto(sim, move('night-needle-h'), late);
    // The needle does not stop its owner, so the motion comes before its hit. A motion waits at most `motionButtonTicks` for its buttons.
    sim.tick(3);
    for (const [x, z] of STEPS.qcf!) sim.hold(x, z, []);
    sim.untilHit('night-needle-h');
    sim.tick(late);
    sim.finish(move('longest-night'));
    expectCombo(sim, [...chain, 'night-needle-h', ...times(11, 'longest-night')], [45, 50, 67, 28, 28, 18, 18, 18, 18, 18, 18, 18, 18, 18, 18], 398);
  });

  it.each(LATE)('combo 3, the rush into the launcher: 7 hits and 187 damage, each press %i ticks late', (late) => {
    const sim = new Sim({ distance: START });
    const [rush, launcher] = [move('murmuration-l'), move('moonrise-claw')];
    sim.chain(['sliver-claw', 'veil-kick'], late);
    cancelInto(sim, rush, late);
    // Forward is held for the last 2 frames. The button comes `late` ticks after the first free tick.
    sim.untilFrame(rush.startup + rush.active + rush.recovery - 2);
    sim.motion(launcher);
    if (late > 0) sim.hold(1, 0, [], late);
    sim.finish(launcher);
    expectCombo(sim, ['sliver-claw', 'veil-kick', ...times(4, rush.id), launcher.id], [45, 50, 18, 16, 14, 12, 32], 187);
  });

  it.each(LATE)('the air route: 9 hits and 264 damage, with the spike and the bounce, each press %i ticks late', (late) => {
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
    sim.input(move('moonrise-claw'));
    sim.until(() => sim.hits().length === 1 && sim.f.hitStop === 0 && (sim.f.move?.frame ?? 0) >= 13, 'the jump cancel');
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
    expectCombo(sim, ['moonrise-claw', 'air-flick', 'shade-knee', 'air-sliver', 'veil-spin', 'shade-knee', 'veil-spin', 'eclipse-drop', 'dusk-flick'],
      [65, 25, 27, 36, 35, 18, 25, 26, 7], 264);
  });

  it.each(soft)('the full chain is one combo of 6 hits on %s', (dummy) => {
    const sim = new Sim({ dummy });
    sim.chain(chainIds);
    sim.settle();
    expect(sim.combos()).toEqual([[6, 238]]);
  });

  // The same combos with each cancel press in the hit stop: `late` ticks after the tick of the hit (GDD, section 4, "Input buffer").
  // Combo 2 is not here. Its hyper motion comes right after the button of the needle, so the two quarter circles are complete
  // on the first free tick, and the hyper starts in place of the needle. `core-input-stop.test.ts` tests that rule.

  /** A press in the hit stop of the last hit. `sim` is right after the tick of that hit. */
  function pressAtHit(sim: Sim, late: number, ...buttons: Button[]): void {
    sim.tick(late);
    expect(sim.f.hitStop).toBeGreaterThan(0);
    sim.press(...buttons);
  }

  /** `chain` with each press after the first one in the hit stop. */
  function chainAtHit(sim: Sim, ids: readonly string[], late: number): void {
    for (const [i, id] of ids.entries()) {
      const { buttons } = move(id).input;
      if (i > 0) pressAtHit(sim, late, ...buttons);
      else sim.press(...buttons);
      if (i < ids.length - 1) sim.untilHit(id);
    }
  }

  /** `cancelInto` with the button in the hit stop of `from`, which did not hit yet. The motion takes 6 ticks, so it starts before the hit. */
  function cancelAtHit(sim: Sim, from: Move, m: Move, late: number): void {
    const frame = onlyHit(from).fromFrame - 6 + late;
    sim.until(() => sim.f.move?.moveId === from.id && sim.f.move.frame === frame, `frame ${frame} of ${from.id}`);
    sim.motion(m);
    expect([sim.f.move?.moveId, sim.f.move?.result, sim.f.hitStop]).toEqual([from.id, 'hit', rules.hit.hitStop[from.strength] - late]);
    sim.finish(m);
  }

  it.each(LATE)('combo 1 with each press in the hit stop, %i ticks after the hit', (late) => {
    const sim = new Sim({ distance: START });
    chainAtHit(sim, chainIds, late);
    cancelAtHit(sim, move('midnight-heel'), move('murmuration-h'), late);
    expectCombo(sim, [...chainIds, ...times(6, 'murmuration-h')], [25, 30, 40, 40, 52, 51, 10, 8, 6, 6, 6, 6], 280);
  });

  it.each(LATE)('combo 3 with each press in the hit stop, %i ticks after the hit', (late) => {
    const sim = new Sim({ distance: START });
    const [rush, launcher] = [move('murmuration-l'), move('moonrise-claw')];
    chainAtHit(sim, ['sliver-claw', 'veil-kick'], late);
    cancelAtHit(sim, move('veil-kick'), rush, late);
    // The launcher is no cancel: it starts after the end of the rush, as in the first form.
    sim.until(() => sim.f.move?.moveId === rush.id && sim.f.move.frame === rush.startup + rush.active + rush.recovery - 2, 'the end of the rush');
    sim.motion(launcher);
    if (late > 0) sim.hold(1, 0, [], late);
    sim.finish(launcher);
    expectCombo(sim, ['sliver-claw', 'veil-kick', ...times(4, rush.id), launcher.id], [45, 50, 18, 16, 14, 12, 32], 187);
  });

  it.each(LATE)('the air route with each press in the hit stop, %i ticks after the hit', (late) => {
    const sim = new Sim({ distance: START });
    let hits = 0;
    const untilNextHit = (what: string): void => {
      hits += 1;
      sim.until(() => sim.hits().length >= hits, `hit ${hits} (${what}), ${late} late`);
    };
    /** The jump cancel in the hit stop, then the air normals. The first one comes after the jump, and each other one in a hit stop. */
    const jumpInto = (buttons: readonly Button[]): void => {
      const jumps = sim.all('jumped').length;
      pressAtHit(sim, late, 'jump');
      sim.until(() => sim.all('jumped').length > jumps, 'the jump');
      sim.tick(late);
      for (const [i, button] of buttons.entries()) {
        if (i > 0) pressAtHit(sim, late, button);
        else sim.press(button);
        untilNextHit(button);
      }
    };
    sim.input(move('moonrise-claw'));
    untilNextHit('the launcher');
    jumpInto(['lp', 'lk', 'mp', 'mk']);
    jumpInto(['lk', 'mk', 'hp']);
    sim.until(() => sim.all('bounced').length === 1, 'the bounce');
    sim.until(() => sim.f.grounded && sim.f.status === 'neutral', 'the landing');
    sim.until(() => sim.dummy.vel.y < 0 && sim.dummy.pos.y < 16000, 'the fall');
    sim.press('lp');
    expect(sim.all('jumped').map((e) => e.detail.kind)).toEqual(['follow', 'air']);
    expectCombo(sim, ['moonrise-claw', 'air-flick', 'shade-knee', 'air-sliver', 'veil-spin', 'shade-knee', 'veil-spin', 'eclipse-drop', 'dusk-flick'],
      [65, 25, 27, 36, 35, 18, 25, 26, 7], 264);
  });

  it.each(soft)('the full chain with each press in the hit stop is one combo of 6 hits on %s', (dummy) => {
    for (const late of LATE) {
      const sim = new Sim({ dummy });
      chainAtHit(sim, chainIds, late);
      sim.settle();
      expect(sim.combos(), `${late} ticks after the hit`).toEqual([[6, 238]]);
    }
  });
});
