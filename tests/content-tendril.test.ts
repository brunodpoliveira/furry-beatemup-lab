// The tendril move list (GDD, sections 7 and 19). The tables here are a copy of the GDD, and not of content/moves.json.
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
const tentacle = ctx.fighterById.get('tentacle')!;
const listed = styles.find((s) => s.id === 'tendril')?.moves ?? [];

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

const farEdge = (m: Move): number => onlyHit(m).box.x + onlyHit(m).box.w;

// id, name, button, chain step, startup, active, recovery, damage
type NormalRow = readonly [string, string, Button, number, number, number, number, number];
const GROUND: readonly NormalRow[] = [
  ['feeler-flick', 'Feeler flick', 'lp', 1, 5, 3, 8, 30],
  ['toe-lash', 'Toe lash', 'lk', 2, 6, 3, 10, 30],
  ['long-spar', 'Long spar', 'mp', 3, 7, 4, 13, 50],
  ['keel-prod', 'Keel prod', 'mk', 4, 8, 4, 16, 55],
  ['cross-lash', 'Cross lash', 'hp', 5, 10, 5, 20, 80],
  ['fathom-sweep', 'Fathom sweep', 'hk', 6, 12, 5, 22, 90],
];

// id, name, button, chain step, startup, active, damage. The recovery is "until landing".
type AirRow = readonly [string, string, Button, number, number, number, number];
const AIR: readonly AirRow[] = [
  ['drift-jab', 'Drift jab', 'lp', 1, 4, 6, 30],
  ['hanging-coil', 'Hanging coil', 'lk', 2, 5, 6, 30],
  ['swell-slap', 'Swell slap', 'mp', 3, 6, 6, 50],
  ['trailing-lash', 'Trailing lash', 'mk', 4, 7, 6, 50],
  ['anchor-drop', 'Anchor drop', 'hp', 5, 9, 6, 70],
  ['six-heel-stamp', 'Six-heel stamp', 'hk', 6, 10, 6, 75],
];

// id, name, button, startup, active, recovery, damage
type CommandRow = readonly [string, string, Button, number, number, number, number];
const COMMAND: readonly CommandRow[] = [
  ['buoy-toss', 'Buoy toss', 'hp', 9, 5, 24, 75],
  ['seabed-scythe', 'Seabed scythe', 'hk', 11, 5, 26, 75],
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
  { id: 'undertow-line', name: 'Undertow line', type: 'grab', motion: 'qcf', buttons: PUNCHES, startup: [14, 17, 20], damage: [40, 70, 110] },
  { id: 'bulkhead-shove', name: 'Bulkhead shove', type: 'strike', motion: 'qcf', buttons: KICKS, startup: [13, 15, 17], damage: [75, 90, 105] },
  { id: 'kelp-helix', name: 'Kelp helix', type: 'strike', motion: 'rise', buttons: PUNCHES, startup: [5, 6, 7], damage: [80, 100, 120] },
  { id: 'eddy-wheel', name: 'Eddy wheel', type: 'strike', motion: 'qcb', buttons: KICKS, startup: [10, 12, 14], damage: [70, 85, 100] },
];
const SUFFIXES = ['l', 'm', 'h'];
/** The three strengths of the grab at range: the reach, the length of the hold and the end of it. */
const LINES: readonly (readonly [string, number, number, string])[] = [
  ['undertow-line-l', 24000, 16, 'release'], ['undertow-line-m', 28000, 20, 'slam'], ['undertow-line-h', 32000, 22, 'throw'],
];

const strengthOf = (b: Button): string => (b.startsWith('l') ? 'light' : b.startsWith('m') ? 'medium' : 'heavy');
const specialIds = SPECIALS.flatMap((s) => SUFFIXES.map((x) => `${s.id}-${x}`));
const hyperIds = ['six-line-squall', 'mooring-knot', 'riptide-reel'];
const airTicks = (vy: number): number => Math.round((2 * vy) / rules.movement.gravity);

describe('tendril: the GDD tables', () => {
  it('has 30 moves with ids and names of its own', () => {
    const ids = [...GROUND, ...AIR, ...COMMAND].map((r) => r[0]).concat(specialIds, 'coil-heave', hyperIds);
    expect(ids).toHaveLength(30);
    expect([...listed].sort()).toEqual([...ids].sort());
    const others = styles.filter((s) => s.id !== 'tendril').flatMap((s) => s.moves).map(move);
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
    expect(onlyHit(m)).toMatchObject({ damage, fromFrame: startup + 1, toFrame: startup + active, knockdown: id === 'seabed-scythe' });
    expect(onlyHit(m).launch !== null).toBe(id === 'buoy-toss');
  });

  for (const row of SPECIALS) {
    it.each(SUFFIXES)(`${row.id}-%s`, (x) => {
      const i = SUFFIXES.indexOf(x);
      const m = move(`${row.id}-${x}`);
      expect(m).toMatchObject({
        name: row.name, type: row.type, group: 'special', strength: 'special', stance: 'ground', chainStep: null,
        startup: row.startup[i], input: { motion: row.motion, buttons: [row.buttons[i]] },
      });
      expect(m.type === 'grab' ? m.grab?.damage : onlyHit(m).damage).toBe(row.damage[i]);
    });
  }

  it('six-line squall: one record with the pair LP and MP', () => {
    const m = move('six-line-squall');
    expect(m).toMatchObject({
      name: 'Six-line squall', type: 'beam', group: 'hyper', strength: 'hyper', stance: 'ground',
      startup: 9, active: 48, freezeTicks: 30, meterCost: 1000, hyperKind: 'beam',
      input: { motion: 'qcf', buttons: ['lp', 'mp'] }, beam: { box: { x: 3000, w: 37000 }, hitEveryTicks: 4, hit: { damage: 25 } },
    });
  });
});

describe('tendril: the grab at range', () => {
  it('only the undertow line, the throw and one hyper hold a target, and nothing hides it', () => {
    expect(listed.filter((id) => move(id).grab).sort()).toEqual([...LINES.map(([id]) => id), 'coil-heave', 'mooring-knot'].sort());
    expect(listed.filter((id) => move(id).grab?.hide)).toEqual([]);
  });

  it.each(LINES)('%s: reaches %i, pulls the target, and has an end of its own', (id, rangeTmm, holdTicks, end) => {
    const grab = move(id).grab!;
    expect(grab).toMatchObject({ rangeTmm, holdTicks, attackerWaits: true });
    expect((['throw', 'slam', 'release', 'pin'] as const).filter((e) => grab[e])).toEqual([end]);
    expect(grab.pull!.x).toBeLessThan(rangeTmm / 2);
    // It reaches farther than each strike of the style that costs no bar, and more than two times as far as the throws of the other styles.
    const strikes = listed.map(move).filter((m) => m.hits.length > 0 && m.group !== 'hyper');
    expect(rangeTmm).toBeGreaterThan(Math.max(...strikes.map(farEdge)));
    const throws = styles.flatMap((s) => s.moves).map(move).filter((m) => m.group === 'throw');
    expect(rangeTmm).toBeGreaterThan(2 * Math.max(...throws.map((m) => m.grab!.rangeTmm!)));
  });

  it('only the medium one takes a target in the air, and it takes one on the ground too', () => {
    expect(LINES.map(([id]) => move(id).grab?.targets ?? 'ground')).toEqual(['ground', 'both', 'ground']);
    expect(move('undertow-line-m').grab?.slam?.bounceSpeed).toBeGreaterThan(0);
  });

  it('the light one leaves time for the first normal of the chain', () => {
    const m = move('undertow-line-l');
    const advantage = m.grab!.release!.stunTicks - m.recovery;
    expect(advantage).toBe(8);
    expect(advantage).toBeGreaterThan(move('feeler-flick').startup);
  });

  it('coil heave: 100 damage, and a throw to 2 m', () => {
    const m = move('coil-heave');
    expect(m).toMatchObject({
      name: 'Coil heave', type: 'grab', group: 'throw', stance: 'ground', startup: 6, recovery: 26,
      input: { motion: 'none', buttons: ['lp', 'lk'] }, grab: { damage: 60, holdHits: { count: 2, damage: 20 } },
    });
  });
});

describe('tendril: cancels (GDD, section 7)', () => {
  const both = ['hit', 'guard'];

  it.each(GROUND.map((r) => r[0]))('%s cancels into the chain, command normals, specials and the hyper', (id) => {
    const m = move(id);
    const window = { on: both, fromFrame: m.startup + 1, toFrame: m.startup + m.active + m.recovery };
    expect(m.cancels).toEqual(['chain', 'command', 'special', 'hyper'].map((into) => ({ into, ...window })));
  });

  it.each(AIR.map((r) => r[0]))('%s cancels into the air chain for the rest of a jump, and into the double jump on hit', (id) => {
    const m = move(id);
    const window = { fromFrame: m.startup + 1, toFrame: airTicks(rules.movement.jumpSpeedY) };
    expect(m.cancels).toEqual([{ into: 'chain', on: both, ...window }, { into: 'jump', on: ['hit'], ...window }]);
  });

  it('the launcher cancels into the jump, on hit, in its recovery frames', () => {
    expect(move('buoy-toss').cancels).toEqual([{ into: 'jump', on: ['hit'], fromFrame: 15, toFrame: 38 }]);
  });

  it.each(specialIds)('%s cancels into the hyper until recovery frame 8', (id) => {
    const m = move(id);
    // The recovery of a move that leaves the floor starts at its landing.
    const rise = m.selfMotion.find((s) => s.vy > 0);
    const firstRecovery = m.endsOnLanding && rise ? rise.fromFrame + airTicks(rise.vy) : m.startup + m.active + 1;
    expect(m.cancels).toEqual([{ into: 'hyper', on: both, fromFrame: m.startup + 1, toFrame: firstRecovery + 7 }]);
  });

  it('the other moves have no cancel', () => {
    for (const id of ['seabed-scythe', 'coil-heave', ...hyperIds]) expect(move(id).cancels).toEqual([]);
  });
});

describe('tendril: balance and bodies', () => {
  const groundOf = (style: string): Move[] =>
    styles.find((s) => s.id === style)!.moves.map(move)
      .filter((m) => m.group === 'normal' && m.stance === 'ground').sort((a, b) => a.chainStep! - b.chainStep!);
  const ground = groundOf('tendril');
  const foxGround = groundOf('brawler');
  /** The advantage at the first active frame (docs/CONTRACT.md, section 3). */
  const advantage = (m: Move, stun: 'hitStun' | 'blockStun'): number => onlyHit(m)[stun] - (m.active + m.recovery - 1);

  it('the full chain has the damage of the brawler within 15 percent', () => {
    const sum = (list: readonly Move[]): number => list.reduce((n, m) => n + onlyHit(m).damage, 0);
    expect(sum(ground)).toBe(335);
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

  it('has the strong point of the design: each normal reaches farther than the brawler normal on its button', () => {
    const foxNormals = styles.find((s) => s.id === 'brawler')!.moves.map(move).filter((m) => m.group === 'normal');
    for (const m of listed.map(move).filter((x) => x.group === 'normal')) {
      const same = foxNormals.find((o) => o.stance === m.stance && o.chainStep === m.chainStep)!;
      // The heavy air kick goes down around the body. It gives the reach to the front for a box behind it.
      if (m.id === 'six-heel-stamp') expect(onlyHit(m).box.x).toBeLessThan(-tentacle.boxes.air.w / 2);
      else expect(farEdge(m), m.id).toBeGreaterThan(farEdge(same));
    }
  });

  it('has the weak points of the design: slower ground normals with less damage, no projectile and no safe frames', () => {
    for (const [i, m] of ground.entries()) {
      expect(m.startup, m.id).toBeGreaterThan(foxGround[i]!.startup);
      expect(onlyHit(m).damage, m.id).toBeLessThanOrEqual(onlyHit(foxGround[i]!).damage);
    }
    expect(listed.filter((id) => move(id).type === 'projectile' || move(id).safe.length > 0)).toEqual([]);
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
        if (m.group === 'normal') expect(box.y + box.h, m.id).toBeLessThanOrEqual(tentacle.boxes.stand.h);
      }
    }
  });

  it.each(SUFFIXES)('eddy wheel %s: reaches past the body in front and behind, in a wide band', (x) => {
    const { box } = onlyHit(move(`eddy-wheel-${x}`));
    expect(box.x).toBeLessThan(-tentacle.boxes.stand.w / 2);
    expect(box.x + box.w).toBeGreaterThan(tentacle.boxes.stand.w / 2);
    expect([box.reach, onlyHit(move('fathom-sweep')).box.reach]).toEqual([1, 0]);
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
    this.state = createGame({ seed: 1, playerFighter: 'tentacle', dummyFighter: dummy }, ctx);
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

  /** Presses the ground chain up to `steps` normals. Each one must hit. */
  chain(steps: number): void {
    for (const [id, , button] of GROUND.slice(0, steps)) {
      // The hit stop of a medium hit is longer than the input buffer.
      this.until(() => this.f.hitStop === 0, 'the end of the hit stop');
      this.hold(0, 0, [button]);
      this.hold(0, 0, []);
      this.until(() => this.f.move?.moveId === id && this.f.move.result === 'hit', id);
    }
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
}

const groundIds = listed.filter((id) => move(id).stance === 'ground');
const dummies = fighters.map((f) => f.id);
/** The bodies that a combo with light and medium hits can hold. Armor lets the others go on (core-armor.test.ts). */
const soft = fighters.filter((f) => rules.hit.armor[f.bodyType].length === 0).map((f) => f.id);
/** The first large fighter of the content. */
const large = fighters.find((f) => f.bodyType === 'large')!.id;

describe.each([1, -1] as const)('tendril in play, facing %i', (facing) => {
  it.each(groundIds)('%s starts from its input and touches each body of the roster', (id) => {
    for (const dummy of dummies) {
      const sim = new Sim({ dummy, facing }).fill(2);
      sim.input(move(id));
      sim.settle();
      expect(sim.started(), dummy).toEqual([id]);
      expect(sim.all('hit').length + sim.all('grab_connected').length, `${id} on ${dummy}`).toBeGreaterThan(0);
    }
  });

  it.each(LINES)('%s takes a target from far, and also a target that guards', (id, rangeTmm, holdTicks, end) => {
    for (const dummy of dummies) {
      for (const mode of ['stand', 'guard-all'] as const) {
        const sim = new Sim({ dummy, facing, mode });
        // The motion ends with a few ticks of a walk forward.
        sim.dummy.pos.x = sim.f.pos.x + facing * rangeTmm;
        sim.input(move(id));
        sim.until(() => sim.dummy.status === 'thrown', 'the hold');
        expect(sim.gap).toBeGreaterThan(20000);
        sim.until(() => sim.dummy.status !== 'thrown', 'the end of the hold');
        expect(sim.all('grab_connected')[0]!.detail).toMatchObject({ moveId: id, hide: false, holdTicks });
        expect(sim.all('grab_ended').map((e) => e.detail)).toMatchObject([{ moveId: id, end }]);
        // The pull brought the target near.
        expect(sim.gap).toBeLessThan(10000);
        expect(sim.dummy.status).toBe(end === 'release' ? 'hitstun' : 'launched');
        sim.settle();
        expect(sim.all('bounced')).toHaveLength(end === 'slam' ? 1 : 0);
        if (end === 'throw') expect(sim.gap).toBeGreaterThan(35000);
        else expect(sim.gap).toBeLessThan(15000);
      }
    }
  });
});

describe('tendril in play: the grab at range', () => {
  /** The dummy hangs in the air in front of the player when the line comes out. */
  function onAirTarget(id: string): Sim {
    const sim = new Sim();
    sim.dummy.pos = { ...sim.dummy.pos, x: sim.f.pos.x + 18000, y: 9000 };
    sim.dummy.grounded = false;
    sim.dummy.vel = { x: 0, y: 700, z: 0 };
    sim.dummy.status = 'air';
    sim.input(move(id));
    sim.settle();
    return sim;
  }

  it('only the medium one takes a target out of the air', () => {
    const [light, medium, heavy] = LINES.map(([id]) => onAirTarget(id));
    expect(medium!.all('grab_ended').map((e) => e.detail.end)).toEqual(['slam']);
    expect(medium!.all('bounced')).toHaveLength(1);
    for (const sim of [light!, heavy!]) {
      expect(sim.all('grab_missed')).toHaveLength(1);
      expect(sim.all('grab_connected')).toEqual([]);
    }
  });

  it.each(soft)('light line, then the full chain, is one combo on %s', (dummy) => {
    for (const late of [0, 1, 2]) {
      const sim = new Sim({ dummy, slack: 12000 });
      sim.input(move('undertow-line-l'));
      sim.until(() => sim.dummy.status === 'hitstun', 'the release');
      sim.until(() => sim.f.status === 'neutral', 'the end of the recovery');
      sim.tick(late);
      sim.chain(GROUND.length);
      sim.settle();
      expect(sim.combos(), `${late} late`).toEqual([1 + GROUND.length]);
    }
  });

  it.each(dummies)('a ground normal hits %s in the bounce of the medium line', (dummy) => {
    const sim = new Sim({ dummy, slack: 12000 });
    sim.input(move('undertow-line-m'));
    sim.until(() => sim.all('bounced').length === 1, 'the bounce');
    sim.until(() => sim.f.status === 'neutral', 'the end of the recovery');
    // The bounce goes over the long spar. The player waits for the body to come down.
    sim.until(() => sim.dummy.vel.y < 0 && sim.dummy.pos.y < 14000, 'the fall');
    expect(sim.dummy.status).toBe('launched');
    sim.hold(0, 0, ['mp']);
    sim.settle();
    expect(sim.combos()).toEqual([2]);
  });

  it.each(dummies)('the hyper continues the combo after the light and the medium line on %s', (dummy) => {
    for (const id of ['undertow-line-l', 'undertow-line-m']) {
      const sim = new Sim({ dummy, slack: 12000 }).fill();
      sim.input(move(id));
      // The motion comes in the hold, and the button comes with the end of it.
      sim.until(() => sim.dummy.status === 'thrown' && sim.dummy.ticksLeft === 10, 'the end of the hold');
      sim.input(move('six-line-squall'));
      sim.settle();
      expect(sim.started()).toEqual([id, 'six-line-squall']);
      expect(sim.combos(), id).toHaveLength(1);
      expect(sim.combos()[0] as number, id).toBeGreaterThanOrEqual(1 + 5);
    }
  });

  it('does not come from a chain: a target in hit stun is safe, and the buttons give no grab', () => {
    const sim = new Sim();
    sim.chain(1);
    sim.input(move('undertow-line-l'));
    sim.settle();
    expect(sim.all('grab_connected')).toEqual([]);
  });

  it('a miss leaves the tentacle creature open for half a second or more', () => {
    for (const [id] of LINES) expect(move(id).recovery, id).toBeGreaterThanOrEqual(30);
  });
});

describe('tendril in play: hyper 2 and hyper 3 (section 7.4 of the design of the hypers)', () => {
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
    sim.until(() => sim.dummy.combo.hits === 0, 'the end of the combo');
    expect(sim.started()).toEqual([id]);
    expect(sim.f.meter).toBe(2 * rules.meter.barPoints - move(id).meterCost);
    return sim;
  }
  const ticksOf = (sim: Sim): number => sim.all('move_ended')[0]!.time - sim.all('move_started')[0]!.time + 1;
  const results = (sim: Sim): unknown[] => sim.all('combo_ended').map((e) => [e.detail.hits, e.detail.damage]);

  it('have the pairs, the costs and the kinds of the design', () => {
    expect(move('mooring-knot')).toMatchObject({
      name: 'Mooring knot', type: 'grab', group: 'hyper', hyperKind: 'grab', freezeTicks: 30, meterCost: 1000, startup: 10, active: 1, recovery: 38,
      input: { motion: 'qcf', buttons: ['lk', 'mk'] },
      grab: { rangeTmm: 34000, targets: 'both', damage: 40, holdTicks: 62, holdHits: { count: 6, damage: 45 } },
    });
    expect(move('riptide-reel')).toMatchObject({
      name: 'Riptide reel', type: 'strike', group: 'hyper', hyperKind: 'martial', freezeTicks: 45, meterCost: 2000, startup: 10, active: 38, recovery: 34,
      input: { motion: 'qcf', buttons: ['hp', 'hk'] },
    });
  });

  it.each([['dummy', 0.7], ['dummy', 3], ['bear', 1], ['quad', 1], ['slime', 1]] as const)('mooring knot: %s at %d m takes 7 hits, 310 damage and a slam', (dummy, metres) => {
    const sim = play('mooring-knot', metres, { dummy });
    expect(results(sim)).toEqual([[7, 310]]);
    expect(sim.all('hit').filter((e) => e.detail.hold === true).map((e) => e.detail.damage)).toEqual(Array.from({ length: 6 }, () => 45));
    expect(sim.all('grab_ended').map((e) => e.detail.end)).toEqual(['slam']);
    expect(ticksOf(sim)).toBeLessThanOrEqual(142 + LATE);
  });

  it('mooring knot beats the guard, and a miss is one grab_missed and the recovery', () => {
    expect(results(play('mooring-knot', 1, { mode: 'guard-all' }))).toEqual([[7, 310]]);
    const miss = play('mooring-knot', 7);
    expect(miss.all('grab_missed')).toHaveLength(1);
    expect([...miss.all('hit'), ...miss.all('grab_connected')]).toEqual([]);
    expect(ticksOf(miss)).toBe(30 + 10 + 1 + 38);
  });

  it.each([['dummy', 0.7], ['bear', 1], ['quad', 1], ['slime', 1]] as const)('riptide reel: %s at %d m takes 4 hits and 450 damage', (dummy, metres) => {
    const sim = play('riptide-reel', metres, { dummy });
    expect(sim.all('hit').map((e) => e.detail.damage)).toEqual([85, 85, 100, 180]);
    expect(results(sim)).toEqual([[4, 450]]);
    expect(ticksOf(sim)).toBeLessThanOrEqual(191 + LATE);
  });

  it('riptide reel plays in full on a guard and on a miss', () => {
    const guard = play('riptide-reel', 0.7, { mode: 'guard-all' });
    expect(guard.all('hit')).toEqual([]);
    expect(guard.all('guarded')).toHaveLength(4);
    expect(ticksOf(guard)).toBeLessThanOrEqual(191 + LATE);
    const miss = play('riptide-reel', 7);
    expect([...miss.all('hit'), ...miss.all('guarded')]).toEqual([]);
    expect(ticksOf(miss)).toBe(45 + 10 + 38 + 34);
  });
});

describe('tendril in play: position, guard and combos', () => {
  it.each(SUFFIXES)('bulkhead shove %s pushes the target far away', (x) => {
    const sim = new Sim();
    const before = sim.gap;
    sim.input(move(`bulkhead-shove-${x}`));
    sim.settle();
    expect(sim.gap - before).toBeGreaterThan(6000);
  });

  it('coil heave beats the guard, and the target lands 2 m away', () => {
    const sim = new Sim({ mode: 'guard-all' });
    sim.input(move('coil-heave'));
    sim.settle();
    expect(sim.all('grab_ended')[0]!.detail).toMatchObject({ moveId: 'coil-heave', end: 'throw' });
    // The damage scale takes a part of the last hit.
    expect(sim.all('combo_ended')[0]!.detail).toMatchObject({ hits: 3, damage: 98 });
    expect(Math.abs(sim.gap - 20000)).toBeLessThanOrEqual(1000);
  });

  it('six-line squall alone hits a standing target 12 times for 300 damage', () => {
    const sim = new Sim().fill();
    sim.input(move('six-line-squall'));
    sim.settle();
    expect(sim.all('hit').map((e) => e.detail.damage)).toEqual(Array.from({ length: 12 }, () => 25));
    expect(sim.all('combo_ended').map((e) => e.detail.damage)).toEqual([300]);
    expect(sim.f.meter).toBe(0);
  });

  it('the guard stops the hyper', () => {
    const sim = new Sim({ mode: 'guard-all' }).fill();
    sim.input(move('six-line-squall'));
    sim.settle();
    expect(sim.all('hit')).toEqual([]);
    expect(sim.all('guarded').length).toBeGreaterThan(0);
  });

  it.each(soft)('the full chain is one combo of 6 hits on %s', (dummy) => {
    const sim = new Sim({ dummy });
    sim.chain(GROUND.length);
    sim.settle();
    expect(sim.combos()).toEqual([6]);
  });

  it('the full chain on the large body: armor takes four hits, and the two heavy ones are a combo', () => {
    const sim = new Sim({ dummy: large });
    sim.chain(GROUND.length);
    sim.settle();
    expect(sim.combos()).toEqual([1, 1, 1, 1, 2]);
  });

  it.each(soft)('chain, eddy wheel, hyper is one combo on %s', (dummy) => {
    const sim = new Sim({ dummy }).fill();
    sim.chain(3);
    sim.input(move('eddy-wheel-l'));
    sim.until(() => sim.f.move?.moveId === 'eddy-wheel-l' && sim.f.move.result === 'hit', 'the eddy wheel');
    sim.input(move('six-line-squall'));
    sim.settle();
    expect(sim.combos()).toHaveLength(1);
    expect(sim.combos()[0] as number).toBeGreaterThanOrEqual(4 + 8);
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
    sim.input(move('buoy-toss'));
    hits = 1;
    sim.until(() => sim.all('hit').length === 1 && sim.f.hitStop === 0 && (sim.f.move?.frame ?? 0) >= 15, 'the jump cancel');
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
