// The feral move list (GDD, sections 7 and 17). The tables here are a copy of the GDD, and not of content/moves.json.
// The last blocks play the moves with real inputs through `step`, on each body of the roster.

import { describe, expect, it } from 'vitest';
import type { Button, Hit, Motion, Move } from '../src/content/schema.ts';
import {
  BUTTON_ORDER, createGame, DUMMY, PLAYER, pushBox, step,
  type Command, type DummyMode, type Facing, type FighterState, type GameEvent, type GameState, type Sign,
} from '../src/core/index.ts';
import { loadContext } from './helpers/context.ts';

const ctx = loadContext();
const { fighters, rules, styles } = ctx.content;
const quad = ctx.fighterById.get('quad')!;
const listed = styles.find((s) => s.id === 'feral')?.moves ?? [];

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
  ['nip', 'Nip', 'lp', 1, 4, 3, 7, 30],
  ['paw-swat', 'Paw swat', 'lk', 2, 5, 3, 8, 35],
  ['raking-claw', 'Raking claw', 'mp', 3, 6, 4, 12, 50],
  ['shoulder-bump', 'Shoulder bump', 'mk', 4, 7, 4, 13, 60],
  ['deep-bite', 'Deep bite', 'hp', 5, 9, 4, 19, 90],
  ['buck-kick', 'Buck kick', 'hk', 6, 11, 5, 20, 90],
];

// id, name, button, chain step, startup, active, damage. The recovery is "until landing".
type AirRow = readonly [string, string, Button, number, number, number, number];
const AIR: readonly AirRow[] = [
  ['air-nip', 'Air nip', 'lp', 1, 4, 6, 30],
  ['paw-tap', 'Paw tap', 'lk', 2, 5, 6, 35],
  ['air-rake', 'Air rake', 'mp', 3, 6, 6, 50],
  ['brush-flick', 'Brush flick', 'mk', 4, 7, 6, 55],
  ['jaw-slam', 'Jaw slam', 'hp', 5, 8, 6, 75],
  ['four-paw-stomp', 'Four-paw stomp', 'hk', 6, 9, 6, 80],
];

// id, name, button, startup, active, recovery, damage
type CommandRow = readonly [string, string, Button, number, number, number, number];
const COMMAND: readonly CommandRow[] = [
  ['snout-heave', 'Snout heave', 'hp', 8, 5, 22, 80],
  ['ankle-snap', 'Ankle snap', 'hk', 10, 4, 24, 80],
];
const FROM_RUN: readonly CommandRow[] = [
  ['passing-bite', 'Passing bite', 'mp', 6, 6, 13, 55],
  ['belly-slide', 'Belly slide', 'mk', 7, 12, 20, 65],
  ['full-tilt-pounce', 'Full-tilt pounce', 'hk', 8, 10, 22, 45],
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
  { id: 'thicket-ram', name: 'Thicket ram', type: 'rush', motion: 'qcf', buttons: PUNCHES, startup: [9, 11, 13], damage: [75, 95, 115] },
  { id: 'pinning-pounce', name: 'Pinning pounce', type: 'rush', motion: 'qcf', buttons: KICKS, startup: [10, 12, 14], damage: [40, 40, 40] },
  { id: 'treetop-snap', name: 'Treetop snap', type: 'strike', motion: 'rise', buttons: PUNCHES, startup: [5, 6, 7], damage: [85, 105, 125] },
  { id: 'brush-whirl', name: 'Brush whirl', type: 'strike', motion: 'qcb', buttons: KICKS, startup: [10, 12, 14], damage: [75, 90, 105] },
];
const SUFFIXES = ['l', 'm', 'h'];
/** The bites of each pounce. */
const BITES: readonly (readonly [string, number])[] = [
  ['full-tilt-pounce', 3], ['pinning-pounce-l', 2], ['pinning-pounce-m', 3], ['pinning-pounce-h', 4],
];

const strengthOf = (b: Button): string => (b.startsWith('l') ? 'light' : b.startsWith('m') ? 'medium' : 'heavy');
const specialIds = SPECIALS.flatMap((s) => SUFFIXES.map((x) => `${s.id}-${x}`));
const hyperIds = ['bramble-frenzy'];
const airTicks = (vy: number): number => Math.round((2 * vy) / rules.movement.gravity);

describe('feral: the GDD tables', () => {
  it('has 31 moves with ids and names of its own', () => {
    const ids = [...GROUND, ...AIR, ...COMMAND, ...FROM_RUN].map((r) => r[0]).concat(specialIds, 'jaw-fling', hyperIds);
    expect(ids).toHaveLength(31);
    expect([...listed].sort()).toEqual([...ids].sort());
    const others = styles.filter((s) => s.id !== 'feral').flatMap((s) => s.moves).map(move);
    const names = new Set(others.map((m) => m.name));
    expect(ids.filter((id) => others.some((m) => m.id === id) || names.has(move(id).name))).toEqual([]);
  });

  it('gives each move an input of its own, and only the run shares buttons', () => {
    const inputs = listed.map(move).map((m) => `${m.onlyFrom ?? m.stance} ${m.input.motion} ${[...m.input.buttons].sort().join('+')}`);
    expect(new Set(inputs).size).toBe(listed.length);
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
    expect(onlyHit(m)).toMatchObject({ damage, fromFrame: startup + 1, toFrame: startup + active, knockdown: id === 'ankle-snap' });
    expect(onlyHit(m).launch !== null).toBe(id === 'snout-heave');
  });

  it.each(FROM_RUN)('%s starts only from the run', (id, name, button, startup, active, recovery, damage) => {
    const m = move(id);
    expect(m).toMatchObject({
      name, type: 'rush', group: 'command', stance: 'ground', onlyFrom: 'run', strength: strengthOf(button), startup, active, recovery,
      input: { motion: 'none', buttons: [button] },
    });
    expect(onlyHit(m)).toMatchObject({ damage, knockdown: id === 'belly-slide' });
  });

  it('only the moves of the table need the run, and the fighter has a run', () => {
    expect(listed.filter((id) => move(id).onlyFrom).sort()).toEqual(FROM_RUN.map((r) => r[0]).sort());
    expect(quad.movement?.run).toBeDefined();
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

  it.each(BITES)('%s: a hit starts a hold with %i bites, and the hold ends in a pin', (id, count) => {
    const m = move(id);
    expect(onlyHit(m).grabs).toBe(true);
    expect(m.grab).toMatchObject({ attackerWaits: true, damage: 0, holdHits: { count, gapTicks: 8, damage: 25 }, pin: {} });
  });

  it('only the pounces, the throw and the hyper hold a target', () => {
    expect(listed.filter((id) => move(id).grab).sort()).toEqual([...BITES.map(([id]) => id), 'jaw-fling', ...hyperIds].sort());
  });

  it('jaw fling: 100 damage, and a throw to 2 m', () => {
    const m = move('jaw-fling');
    expect(m).toMatchObject({
      name: 'Jaw fling', type: 'grab', group: 'throw', stance: 'ground', startup: 5, recovery: 24,
      input: { motion: 'none', buttons: ['lp', 'lk'] }, grab: { damage: 60, holdHits: { count: 2, damage: 20 } },
    });
    const { pull, throw: toss } = m.grab!;
    expect(Math.abs(pull!.x + toss!.vx * airTicks(toss!.vy) - 20000)).toBeLessThanOrEqual(1000);
  });

  it('bramble frenzy: one record with the pair LP and MP', () => {
    const m = move('bramble-frenzy');
    expect(m).toMatchObject({
      name: 'Bramble frenzy', type: 'rush', group: 'hyper', strength: 'hyper', stance: 'ground',
      startup: 8, active: 24, recovery: 32, freezeTicks: 30, meterCost: 1000, hyperKind: 'beatdown', endsOnGuard: true,
      input: { motion: 'qcf', buttons: ['lp', 'mp'] },
      grab: { reach: 2, targets: 'both', holdTicks: 40, attackerWaits: true, holdHits: { count: 7, firstTick: 6, gapTicks: 5, damage: 35 }, throw: {} },
    });
    expect(onlyHit(m)).toMatchObject({ damage: 50, grabs: true });
  });
});

describe('feral: cancels (GDD, section 7)', () => {
  const both = ['hit', 'guard'];

  it.each(GROUND.map((r) => r[0]))('%s cancels into the chain, command normals, specials and the hyper', (id) => {
    const m = move(id);
    const window = { on: both, fromFrame: m.startup + 1, toFrame: m.startup + m.active + m.recovery };
    expect(m.cancels).toEqual(['chain', 'command', 'special', 'hyper'].map((into) => ({ into, ...window })));
  });

  it.each(AIR.map((r) => r[0]))('%s cancels into the air chain for the rest of a jump, and into the double jump on hit', (id) => {
    const m = move(id);
    const window = { fromFrame: m.startup + 1, toFrame: airTicks(quad.movement!.jumpSpeedY!) };
    expect(m.cancels).toEqual([{ into: 'chain', on: both, ...window }, { into: 'jump', on: ['hit'], ...window }]);
  });

  it('the launcher cancels into the jump, on hit, in its recovery frames', () => {
    expect(move('snout-heave').cancels).toEqual([{ into: 'jump', on: ['hit'], fromFrame: 14, toFrame: 35 }]);
  });

  it('passing bite cancels into a special and the hyper', () => {
    expect(move('passing-bite').cancels.map((c) => c.into)).toEqual(['special', 'hyper']);
  });

  it.each(specialIds)('%s cancels into the hyper until recovery frame 8, and a pounce does it only on guard', (id) => {
    const m = move(id);
    const rise = m.selfMotion.find((s) => s.vy > 0);
    const firstRecovery = m.endsOnLanding && rise ? rise.fromFrame + airTicks(rise.vy) : m.startup + m.active + 1;
    const on = id.startsWith('pinning-pounce') ? ['guard'] : both;
    expect(m.cancels).toEqual([{ into: 'hyper', on, fromFrame: m.startup + 1, toFrame: firstRecovery + 7 }]);
  });

  it('the other moves have no cancel', () => {
    for (const id of ['ankle-snap', 'belly-slide', 'full-tilt-pounce', 'jaw-fling', ...hyperIds]) expect(move(id).cancels).toEqual([]);
  });
});

describe('feral: balance and bodies', () => {
  const brawler = styles.find((s) => s.id === 'brawler')!.moves.map(move);
  const groundOf = (list: readonly Move[]): Move[] =>
    list.filter((m) => m.group === 'normal' && m.stance === 'ground').sort((a, b) => a.chainStep! - b.chainStep!);
  const ground = groundOf(listed.map(move));
  const foxGround = groundOf(brawler);
  /** The advantage at the first active frame (docs/CONTRACT.md, section 3). */
  const advantage = (m: Move, stun: 'hitStun' | 'blockStun'): number => onlyHit(m)[stun] - (m.active + m.recovery - 1);

  it('the full chain has the damage of the brawler within 15 percent', () => {
    const sum = (list: readonly Move[]): number => list.reduce((n, m) => n + onlyHit(m).damage, 0);
    expect(sum(ground)).toBe(355);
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

  it('the first active frame of each normal is 5 or later', () => {
    for (const m of listed.map(move).filter((x) => x.group === 'normal')) expect(m.startup + 1, m.id).toBeGreaterThanOrEqual(5);
  });

  it('has the weak points of the design: a short reach, no projectile, no beam and no safe frames', () => {
    const pastBody = (list: readonly Move[], w: number): number => Math.max(...list.map((m) => onlyHit(m).box.x + onlyHit(m).box.w - (w >> 1)));
    expect(pastBody(ground, quad.boxes.stand.w)).toBeLessThan(pastBody(foxGround, ctx.fighterById.get('fox')!.boxes.stand.w));
    for (const m of listed.map(move)) {
      expect(['strike', 'rush', 'grab']).toContain(m.type);
      expect(m.safe).toEqual([]);
    }
  });

  it('each ground move is as low as each standing body with no reach down, and a normal is not higher than the fighter', () => {
    const lowest = Math.min(...fighters.map((f) => f.boxes.stand.h));
    for (const m of listed.map(move).filter((x) => x.stance === 'ground')) {
      for (const { box, reachDown } of m.hits) {
        expect(box.y, m.id).toBeLessThan(lowest);
        expect(reachDown, m.id).toBeUndefined();
        if (m.group === 'normal') expect(box.y + box.h, m.id).toBeLessThanOrEqual(quad.boxes.stand.h);
      }
    }
  });

  it.each(SUFFIXES)('brush whirl %s: reaches past the body in front and behind, in a wide band', (x) => {
    const { box } = onlyHit(move(`brush-whirl-${x}`));
    expect(box.x).toBeLessThan(-quad.boxes.stand.w / 2);
    expect(box.x + box.w).toBeGreaterThan(quad.boxes.stand.w / 2);
    expect([box.reach, onlyHit(move('buck-kick')).box.reach]).toEqual([1, 0]);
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

  constructor(options: { dummy?: string; slack?: number; facing?: Facing; mode?: DummyMode } = {}) {
    const { dummy = 'dummy', slack = 500, facing = 1, mode = 'stand' } = options;
    this.state = createGame({ seed: 1, playerFighter: 'quad', dummyFighter: dummy }, ctx);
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

  get gap(): number {
    return Math.abs(this.dummy.pos.x - this.f.pos.x);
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

  /** The motion and the buttons of a move. A move from the run gets its run first. */
  input(m: Move, runTo = 9500): void {
    if (m.onlyFrom) {
      this.hold(1, 0, [], 2);
      this.hold(0, 0, [], 2);
      this.hold(1, 0, []);
      this.until(() => this.gap <= runTo, 'the end of the run');
      this.hold(1, 0, m.input.buttons);
    } else {
      this.lock = m.input.motion === 'qcb' ? ['guard'] : [];
      const steps = STEPS[m.input.motion] ?? [];
      for (const [x, z] of steps) this.hold(x, z, [], 2);
      const [x, z] = steps.at(-1) ?? [0, 0];
      this.hold(x, z, m.input.buttons);
      this.lock = [];
    }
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

  fill(): this {
    this.f.meter = rules.meter.barPoints;
    return this;
  }
}

const groundIds = listed.filter((id) => move(id).stance === 'ground');
const dummies = fighters.map((f) => f.id);
/** The bodies that a combo with light and medium hits can hold. Armor lets the others go on (core-armor.test.ts). */
const soft = fighters.filter((f) => rules.hit.armor[f.bodyType].length === 0).map((f) => f.id);
/** The first large fighter of the content. */
const large = fighters.find((f) => f.bodyType === 'large')!.id;

describe.each([1, -1] as const)('feral in play, facing %i', (facing) => {
  it.each(groundIds)('%s starts from its input and touches each body of the roster', (id) => {
    const m = move(id);
    for (const dummy of dummies) {
      const sim = new Sim({ dummy, facing, slack: m.onlyFrom ? 30000 : 500 }).fill();
      const contact = sim.gap - (m.onlyFrom ? 30000 : 500);
      sim.input(m, contact + 2500);
      sim.settle();
      expect(sim.started(), dummy).toEqual([id]);
      expect(sim.all('hit').length + sim.all('grab_connected').length, `${id} on ${dummy}`).toBeGreaterThan(0);
    }
  });

  it.each(BITES)('%s pins the target, and all its bites count in one combo', (id, count) => {
    for (const dummy of dummies) {
      const m = move(id);
      const sim = new Sim({ dummy, facing, slack: m.onlyFrom ? 30000 : 500 });
      sim.input(m, sim.gap - 27500);
      sim.until(() => sim.all('grab_ended').length > 0, 'the end of the hold');
      expect(sim.all('grab_ended')[0]!.detail).toMatchObject({ moveId: id, end: 'pin' });
      expect(sim.dummy).toMatchObject({ status: 'knockdown', pos: { x: sim.f.pos.x, y: 0 } });
      sim.settle();
      expect(sim.all('combo_ended').map((e) => e.detail.hits)).toEqual([1 + count]);
    }
  });
});

describe('feral in play: guard and combos', () => {
  it.each([...BITES.map(([id]) => id), ...hyperIds])('the guard stops %s', (id) => {
    const m = move(id);
    const sim = new Sim({ mode: 'guard-all', slack: m.onlyFrom ? 30000 : 500 }).fill();
    sim.input(m, sim.gap - 27500);
    sim.settle();
    expect(sim.all('guarded')).toHaveLength(1);
    expect(sim.all('guarded')[0]!.detail.advantage as number).toBeLessThan(-5);
    expect(sim.all('grab_connected')).toEqual([]);
  });

  describe('bramble frenzy is a beatdown (section 7 of the design of the hypers)', () => {
    const hyper = move('bramble-frenzy');
    /** The ticks of the status `move`: the first frame plays on the tick of the start. */
    const ticksOf = (sim: Sim): number => sim.all('move_ended')[0]!.time - sim.all('move_started')[0]!.time + 1;
    function play(slack: number, mode: DummyMode = 'stand', lift = 0): Sim {
      const sim = new Sim({ slack, mode }).fill();
      sim.input(hyper);
      if (lift > 0) {
        sim.until(() => sim.f.move?.frame === hyper.startup, 'the end of the startup');
        Object.assign(sim.dummy, { status: 'air', grounded: false, vel: { x: 0, y: 0, z: 0 } });
        sim.dummy.pos.y = lift;
      }
      sim.settle();
      expect(sim.started()).toEqual([hyper.id]);
      return sim;
    }

    it.each([500, 10000, 25000])('a guard at the distance %i stops the run at once, and no hold comes', (slack) => {
      const sim = play(slack, 'guard-all');
      expect(sim.all('guarded').map((e) => [e.detail.chip, e.detail.advantage])).toEqual([[5, 22 - hyper.recovery]]);
      expect(sim.all('move_recovery')[0]!.time - sim.all('guarded')[0]!.time).toBeLessThanOrEqual(17);
      expect([...sim.all('grab_connected'), ...sim.all('hit')]).toEqual([]);
    });

    it('a miss is a run and a recovery, with no hit', () => {
      const sim = play(60000);
      expect([...sim.all('hit'), ...sim.all('guarded'), ...sim.all('grab_connected')]).toEqual([]);
      expect(ticksOf(sim)).toBe(30 + 8 + 24 + 32);
    });

    it.each([[500, 0], [10000, 0], [25000, 0], [500, 4000]])('a hit at the distance %i and the height %i gives the 7 hits of the hold, 295 damage and a throw', (slack, height) => {
      const sim = play(slack, 'stand', height);
      expect(sim.all('hit').map((e) => e.detail.damage)).toEqual([50, 35, 35, 35, 35, 35, 35, 35]);
      expect(sim.all('combo_ended').map((e) => [e.detail.hits, e.detail.damage])).toEqual([[8, 295]]);
      expect(sim.all('grab_ended').map((e) => e.detail.end)).toEqual(['throw']);
      expect(ticksOf(sim)).toBeLessThanOrEqual(151);
    });
  });

  it('jaw fling beats the guard', () => {
    const sim = new Sim({ mode: 'guard-all' });
    sim.input(move('jaw-fling'));
    sim.settle();
    expect(sim.all('grab_ended')[0]!.detail).toMatchObject({ moveId: 'jaw-fling', end: 'throw' });
    expect(sim.all('combo_ended')[0]!.detail.damage).toBeGreaterThanOrEqual(98);
  });

  it('a move of the run does not start from a stand: the same buttons give the normals', () => {
    for (const [id, button] of [['raking-claw', 'mp'], ['shoulder-bump', 'mk'], ['buck-kick', 'hk']] as const) {
      const sim = new Sim();
      sim.hold(0, 0, [button]);
      expect(sim.started()).toEqual([id]);
    }
  });

  it('the forward command normals are free in the run on HP, and HK gives the pounce', () => {
    for (const [button, id] of [['hp', 'snout-heave'], ['hk', 'full-tilt-pounce']] as const) {
      const sim = new Sim({ slack: 40000 });
      sim.hold(1, 0, [], 2);
      sim.hold(0, 0, [], 2);
      sim.hold(1, 0, [], 5);
      sim.hold(1, 0, [button]);
      expect(sim.started()).toEqual([id]);
    }
  });

  it('chain, pounce: armor breaks the combo of the chain, and the pounce still takes the large body', () => {
    const sim = new Sim({ dummy: large });
    for (const [id, , button] of GROUND.slice(0, 3)) {
      sim.hold(0, 0, [button]);
      sim.hold(0, 0, []);
      sim.until(() => sim.f.move?.moveId === id && sim.f.move.result === 'hit', id);
    }
    sim.input(move('pinning-pounce-l'));
    sim.settle();
    expect(sim.all('combo_ended').map((e) => e.detail.hits)).toEqual([1, 1, 1, 1 + 2]);
  });

  it.each(soft)('chain, pounce: the chain goes into the hold on %s', (dummy) => {
    const sim = new Sim({ dummy });
    for (const [id, , button] of GROUND.slice(0, 3)) {
      sim.hold(0, 0, [button]);
      sim.hold(0, 0, []);
      sim.until(() => sim.f.move?.moveId === id && sim.f.move.result === 'hit', id);
    }
    sim.input(move('pinning-pounce-l'));
    sim.settle();
    expect(sim.all('combo_ended').map((e) => e.detail.hits)).toEqual([3 + 1 + 2]);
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
    sim.input(move('snout-heave'));
    hits = 1;
    sim.until(() => sim.all('hit').length === 1 && sim.f.hitStop === 0 && (sim.f.move?.frame ?? 0) >= 14, 'the jump cancel');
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
        expect(sim.all('combo_ended').map((e) => e.detail.hits)).toEqual([8]);
      }
    }
  });

  it('a ground normal can hit the target in the bounce', () => {
    const sim = airCombo('dummy', 'hp', 0);
    sim.until(() => sim.f.grounded && sim.f.status === 'neutral', 'the landing');
    sim.hold(0, 0, ['lp']);
    sim.settle();
    expect(sim.all('combo_ended').map((e) => e.detail.hits)).toEqual([9]);
  });
});
