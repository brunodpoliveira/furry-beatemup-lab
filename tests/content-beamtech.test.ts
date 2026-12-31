// The beamtech move list (GDD, sections 7 and 24, and docs/styles/beamtech.md). The tables here are a copy of the design,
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
const diode = ctx.fighterById.get('protogen')!;
const fox = ctx.fighterById.get('fox')!;
const listed = styles.find((s) => s.id === 'beamtech')?.moves ?? [];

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
  ['spark-jab', 'Spark jab', 'lp', 5, 3, 8, 25, 4, -1],
  ['heel-tap', 'Heel tap', 'lk', 6, 3, 9, 30, 4, -2],
  ['arc-palm', 'Arc palm', 'mp', 7, 4, 13, 45, 2, -4],
  ['coil-kick', 'Coil kick', 'mk', 8, 4, 15, 55, 2, -5],
  ['halo-swing', 'Halo swing', 'hp', 10, 5, 19, 75, 0, -7],
  ['comet-heel', 'Comet heel', 'hk', 12, 5, 21, 85, 0, -8],
];

// id, name, button, startup, active, landing recovery, air recovery, damage. The order is the chain.
type AirRow = readonly [string, string, Button, number, number, number, number, number];
const AIR: readonly AirRow[] = [
  ['air-spark', 'Air spark', 'lp', 4, 6, 4, 8, 25],
  ['glide-knee', 'Glide knee', 'lk', 5, 6, 4, 8, 30],
  ['air-arc', 'Air arc', 'mp', 6, 6, 5, 10, 45],
  ['glide-kick', 'Glide kick', 'mk', 7, 6, 5, 10, 50],
  ['zenith-smash', 'Zenith smash', 'hp', 8, 6, 6, 14, 70],
  ['nadir-kick', 'Nadir kick', 'hk', 9, 6, 6, 14, 75],
];

// id, name, button, startup, active, recovery, damage, block stun
type CommandRow = readonly [string, string, Button, number, number, number, number, number];
const COMMAND: readonly CommandRow[] = [
  ['uplink-palm', 'Uplink palm', 'hp', 9, 5, 23, 70, 16],
  ['ground-loop', 'Ground loop', 'hk', 11, 5, 25, 70, 16],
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
  /** The damage of one hit, for L, M and H. */
  readonly damage: readonly (number | null)[];
}
const PUNCHES: readonly Button[] = ['lp', 'mp', 'hp'];
const KICKS: readonly Button[] = ['lk', 'mk', 'hk'];
const SPECIALS: readonly SpecialRow[] = [
  {
    id: 'glint-bolt', name: 'Glint bolt', type: 'projectile', stance: 'ground', motion: 'qcf', buttons: PUNCHES,
    frames: [[10, 1, 22], [12, 1, 24], [14, 1, 26]], damage: [50, 50, 50],
  },
  {
    id: 'lumen-lance', name: 'Lumen lance', type: 'beam', stance: 'ground', motion: 'qcf', buttons: KICKS,
    frames: [[14, 12, 28], [16, 16, 30], [18, 20, 32]], damage: [22, 22, 22],
  },
  {
    id: 'beacon-pillar', name: 'Beacon pillar', type: 'strike', stance: 'ground', motion: 'rise', buttons: PUNCHES,
    frames: [[12, 6, 24], [14, 6, 26], [16, 6, 28]], damage: [80, 85, 90],
  },
  {
    id: 'burner-lift', name: 'Burner lift', type: 'self', stance: 'ground', motion: 'rise', buttons: KICKS,
    frames: [[8, 1, 6], [10, 1, 8], [12, 1, 10]], damage: [null, null, null],
  },
  {
    // The damage is one hit of the ring. `CROWN_HITS` has the other hits.
    id: 'dynamo-crown', name: 'Dynamo crown', type: 'strike', stance: 'ground', motion: 'qcb', buttons: KICKS,
    frames: [[9, 8, 24], [11, 13, 26], [13, 18, 28]], damage: [24, 24, 24],
  },
  {
    id: 'slant-bolt', name: 'Slant bolt', type: 'projectile', stance: 'air', motion: 'qcf', buttons: PUNCHES,
    frames: [[10, 1, 8], [11, 1, 8], [12, 1, 8]], damage: [45, 45, 45],
  },
  {
    id: 'volt-drop', name: 'Volt drop', type: 'projectile', stance: 'air', motion: 'qcf', buttons: KICKS,
    frames: [[9, 1, 8], [10, 1, 8], [11, 1, 8]], damage: [55, 55, 55],
  },
];
/** Dynamo crown, for L, M and H: the first and the last frame of each hit of the ring and then of the blast, the damage of the blast, and the sum with no scale. */
const CROWN_HITS = [
  ['l', [[10, 12], [15, 17]], 50, 74],
  ['m', [[12, 14], [17, 19], [22, 24]], 55, 103],
  ['h', [[14, 16], [19, 21], [24, 26], [29, 31]], 60, 132],
] as const;
const SUFFIXES = ['l', 'm', 'h'];

const strengthOf = (b: Button): string => (b.startsWith('l') ? 'light' : b.startsWith('m') ? 'medium' : 'heavy');
const idsOf = (id: string): string[] => SUFFIXES.map((x) => `${id}-${x}`);
const specialIds = SPECIALS.flatMap((s) => idsOf(s.id));
const hyperIds = ['prism-flood', 'raster-sweep', 'raster-sweep-2', 'raster-sweep-3', 'flashover-ring'];
const chainIds = GROUND.map((r) => r[0]);

describe('beamtech: the tables of the design', () => {
  it('has the name Tech, and the id stays beamtech', () => {
    expect(styles.filter((s) => s.id === 'beamtech' || s.name === 'Tech').map((s) => [s.id, s.name])).toEqual([['beamtech', 'Tech']]);
  });

  it('has 41 records in the order of the design, with ids and names of its own', () => {
    const ids = [...GROUND, ...AIR, ...COMMAND].map((r) => r[0]).concat(specialIds, 'static-hurl', hyperIds);
    expect(ids).toHaveLength(41);
    expect(listed).toEqual(ids);
    const others = styles.filter((s) => s.id !== 'beamtech').flatMap((s) => s.moves).map(move);
    const names = new Set(others.map((m) => m.name));
    expect(ids.filter((id) => others.some((m) => m.id === id) || names.has(move(id).name))).toEqual([]);
  });

  it('gives each move an input of its own', () => {
    const parts = listed.filter((id) => move(id).onlyFrom);
    // The second and the third beam of the sweep have no input of their own: the part before each one goes into it.
    expect(parts).toEqual(['raster-sweep-2', 'raster-sweep-3']);
    const starts = listed.filter((id) => !parts.includes(id)).map(move);
    const inputs = starts.map((m) => `${m.stance} ${m.input.motion} ${[...m.input.buttons].sort().join('+')}`);
    expect(new Set(inputs).size).toBe(starts.length);
  });

  it('Diode has the body, the health and the movement of the design', () => {
    expect(diode).toMatchObject({ name: 'Diode', species: 'protogen', bodyType: 'normal', bodyPlan: 'biped', styleId: 'beamtech', health: 900 });
    expect(diode.boxes).toEqual(fox.boxes);
    expect(ctx.movementByFighter.get('protogen')).toEqual({
      ...rules.movement, walkSpeedX: 360, dashSpeed: 850, dashTicks: 16,
      backdashSpeed: 850, backdashTicks: 14, jumpSpeedY: 1150, jumpSpeedX: 360,
      airDash: { speed: 950, backSpeed: 850, ticks: 10, max: 2 },
    });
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
    const launch = id === 'uplink-palm' ? { vx: 300, vy: 1300 } : null;
    expect(onlyHit(m)).toMatchObject({ damage, blockStun, fromFrame: startup + 1, toFrame: startup + active, launch, knockdown: !launch });
  });

  for (const row of SPECIALS) {
    it.each(SUFFIXES)(`${row.id}-%s`, (x) => {
      const i = SUFFIXES.indexOf(x);
      const m = move(`${row.id}-${x}`);
      const [startup, active, recovery] = row.frames[i]!;
      expect(m).toMatchObject({
        name: row.name, type: row.type, group: 'special', strength: 'special', stance: row.stance, chainStep: null, startup, active, recovery,
        input: { motion: row.motion, buttons: [row.buttons[i]] },
      });
      const hit = m.projectile?.hit ?? m.beam?.hit ?? m.hits[0];
      expect(hit?.damage ?? null).toBe(row.damage[i]);
    });
  }

  it.each(CROWN_HITS)('dynamo crown %s: the ring pulls and the blast sends away, over both sides of Diode', (x, frames, blastDamage, sum) => {
    const { hits } = move(`dynamo-crown-${x}`);
    expect(hits.map((h) => [h.fromFrame, h.toFrame])).toEqual(frames);
    for (const h of hits.slice(0, -1)) {
      expect(h).toMatchObject({
        box: { x: -9000, y: 2000, w: 18000, h: 21000, reach: 1 }, level: 'mid', damage: 24, blockStun: 12, push: 0, launch: { vx: -150, vy: 420 }, knockdown: false,
      });
    }
    expect(hits.at(-1)).toMatchObject({
      box: { x: -11000, y: 1000, w: 22000, h: 24000, reach: 1 }, level: 'mid', damage: blastDamage, blockStun: 16, push: 500, launch: { vx: 500, vy: 900 }, knockdown: true,
    });
    expect(hits.reduce((n, h) => n + h.damage, 0)).toBe(sum);
  });

  it.each([['l', 120], ['m', 320], ['h', 520]] as const)('volt drop %s sinks at 330 and goes forward at %i', (x, speed) => {
    expect(move(`volt-drop-${x}`)).toMatchObject({
      airRecovery: 16, endsOnLanding: true,
      projectile: {
        offset: { x: 3000, y: 3500 }, speed, speedY: -330, lifeTicks: 90, max: 2,
        hit: { box: { x: -1800, y: -1800, w: 3600, h: 3600, reach: 0 }, level: 'mid', blockStun: 14, launch: { vx: 100, vy: 650 }, knockdown: true },
      },
    });
  });

  it('static hurl', () => {
    expect(move('static-hurl')).toMatchObject({
      name: 'Static hurl', type: 'grab', group: 'throw', strength: 'medium', stance: 'ground', startup: 6, active: 1, recovery: 26,
      input: { motion: 'none', buttons: ['lp', 'lk'] },
      grab: {
        rangeTmm: 7500, damage: 40, holdTicks: 24,
        holdHits: { count: 2, firstTick: 8, gapTicks: 8, damage: 20 }, throw: { vx: 700, vy: 900 },
      },
    });
  });

  it('prism flood: one record with the pair LP and MP', () => {
    const m = move('prism-flood');
    expect(m).toMatchObject({
      name: 'Prism flood', type: 'beam', group: 'hyper', strength: 'hyper', stance: 'ground', startup: 10, active: 60, recovery: 36,
      freezeTicks: 30, meterCost: 1000, hyperKind: 'beam', input: { motion: 'qcf', buttons: ['lp', 'mp'] }, safe: [],
      beam: { box: { x: 4000, y: 5000, w: 80000, h: 12000, reach: 2 }, hitEveryTicks: 3, hit: { damage: 15 } },
    });
  });
});

describe('beamtech: cancels', () => {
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
    expect(move('uplink-palm').cancels).toEqual([{ into: 'jump', on: ['hit'], fromFrame: 15, toFrame: 37 }]);
  });

  it.each(['glint-bolt', 'lumen-lance', 'beacon-pillar', 'dynamo-crown'].flatMap(idsOf))('%s cancels into the hyper until recovery frame 8', (id) => {
    const m = move(id);
    expect(m.cancels).toEqual([{ into: 'hyper', on: both, fromFrame: m.startup + 1, toFrame: m.startup + m.active + 8 }]);
  });

  it('the other moves have no cancel', () => {
    for (const id of ['ground-loop', ...idsOf('burner-lift'), ...idsOf('slant-bolt'), ...idsOf('volt-drop'), 'static-hurl', ...hyperIds]) expect(move(id).cancels, id).toEqual([]);
  });
});

describe('beamtech: balance against the brawler', () => {
  const normalsOf = (style: string, stance: Move['stance']): Move[] =>
    styles.find((s) => s.id === style)!.moves.map(move)
      .filter((m) => m.group === 'normal' && m.stance === stance).sort((a, b) => a.chainStep! - b.chainStep!);
  const ground = normalsOf('beamtech', 'ground');
  const foxGround = normalsOf('brawler', 'ground');
  /** The advantage at the first active frame (docs/CONTRACT.md, section 3). */
  const advantage = (m: Move, stun: 'hitStun' | 'blockStun'): number => onlyHit(m)[stun] - (m.active + m.recovery - 1);

  it('the full chain does 315 damage, 12.5 percent less than the 360 of the brawler', () => {
    const sum = (list: readonly Move[]): number => list.reduce((n, m) => n + onlyHit(m).damage, 0);
    expect([sum(ground), sum(foxGround)]).toEqual([315, 360]);
  });

  it('each ground normal starts 1 tick later than the one of the brawler, and each air normal at the same time', () => {
    expect(ground.map((m, i) => m.startup - foxGround[i]!.startup)).toEqual([1, 1, 1, 1, 1, 1]);
    const foxAir = normalsOf('brawler', 'air');
    expect(normalsOf('beamtech', 'air').map((m, i) => m.startup - foxAir[i]!.startup)).toEqual([0, 0, 0, 0, 0, 0]);
  });

  it('the advantage: on guard, the light normals are as the ones of the brawler, and the others are 1 tick worse', () => {
    expect(ground.map((m) => [advantage(m, 'hitStun'), advantage(m, 'blockStun')])).toEqual(GROUND.map((r) => [r[7], r[8]]));
    expect(ground.map((m, i) => advantage(m, 'hitStun') - advantage(foxGround[i]!, 'hitStun'))).toEqual([0, 1, 0, 0, 0, 0]);
    expect(ground.map((m, i) => advantage(m, 'blockStun') - advantage(foxGround[i]!, 'blockStun'))).toEqual([0, 0, -1, -1, -1, -1]);
  });

  it('each ground normal has the push of the brawler normal on its button', () => {
    expect(ground.map((m) => onlyHit(m).push)).toEqual(foxGround.map((m) => onlyHit(m).push));
  });

  it('a hit leaves enough stun for each later chain step', () => {
    for (const m of ground) {
      const later = ground.filter((o) => o.chainStep! > m.chainStep!).map((o) => o.startup);
      expect(onlyHit(m).hitStun, m.id).toBeGreaterThan(Math.max(0, ...later));
    }
  });

  it('the bolt recovers 4 ticks sooner than the fox fire, and does 20 damage less', () => {
    for (const x of SUFFIXES) {
      const [bolt, fire] = [move(`glint-bolt-${x}`), move(`fox-fire-${x}`)];
      expect([fire.recovery - bolt.recovery, fire.projectile!.hit.damage - bolt.projectile!.hit.damage]).toEqual([4, 20]);
    }
  });

  it('the crown starts as fast as the brawler special with the same input', () => {
    for (const x of SUFFIXES) {
      expect(move(`crescent-tail-${x}`).input).toEqual(move(`dynamo-crown-${x}`).input);
      expect(move(`dynamo-crown-${x}`).startup).toBe(move(`crescent-tail-${x}`).startup);
    }
  });

  it('the hyper does 300 damage before the scale, and the one of the brawler does 289', () => {
    // A beam hits on its first active tick, then one time every `hitEveryTicks`.
    const sum = (id: string): number => {
      const { active, beam } = move(id);
      return Math.ceil(active / beam!.hitEveryTicks) * beam!.hit.damage;
    };
    expect(sum('prism-flood')).toBe(300);
    expect(sum('nine-tail-flare')).toBe(289);
  });

  it('a jump of the fox with an air normal reaches the ceiling of the flight', () => {
    const { jumpSpeedY, gravity } = ctx.movementByFighter.get('fox')!;
    const apex = Math.floor(jumpSpeedY ** 2 / (2 * gravity));
    const tops = normalsOf('brawler', 'air').map((m) => apex + onlyHit(m).box.y + onlyHit(m).box.h);
    expect(Math.max(...tops)).toBeGreaterThan(move('burner-lift-l').buff!.flight!.maxYTmm);
  });

  it('has the longest beams of the roster', () => {
    const far = (m: Move): number => m.beam!.box.x + m.beam!.box.w;
    const beams = ctx.content.moves.filter((m) => m.beam);
    const others = beams.filter((m) => !listed.includes(m.id));
    expect(far(move('prism-flood'))).toBeGreaterThan(Math.max(...others.map(far)));
    expect(others.filter((m) => m.group === 'special')).toEqual([]);
  });

  it('no move of the style has safe frames or armor', () => {
    expect(listed.map(move).filter((m) => m.safe.length > 0 || m.armor).map((m) => m.id)).toEqual([]);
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

interface SimOptions {
  dummy?: string;
  /** The distance between the two fighters. Default: 0.05 m after the contact of the push boxes. */
  distance?: number;
  facing?: Facing;
  mode?: DummyMode;
}

/** Plays real inputs of Diode through `step`. */
class Sim {
  state: GameState;
  readonly events: GameEvent[] = [];

  constructor(options: SimOptions = {}) {
    const { dummy = 'dummy', facing = 1, mode = 'stand' } = options;
    this.state = createGame({ seed: 1, playerFighter: 'protogen', dummyFighter: dummy }, ctx);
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
    for (const [x, z] of STEPS[m.input.motion] ?? []) this.hold(x, z, this.lock(m), 2);
  }

  /** A free player holds GRD for a motion back, so the facing stays. In a cancel, the move before it holds the facing. */
  private lock(m: Move): readonly Button[] {
    return m.input.motion === 'qcb' && this.f.status !== 'move' ? ['guard'] : [];
  }

  /** The buttons of a move, with the stick on the last step of its motion. */
  finish(m: Move): void {
    const [x, z] = STEPS[m.input.motion]?.at(-1) ?? [0, 0];
    this.hold(x, z, [...m.input.buttons, ...this.lock(m)]);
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

  /** The burner lift, to the first tick that Diode is free in the flight. */
  fly(x: string, distance: number): void {
    this.inputAt(move(`burner-lift-${x}`), distance);
    this.until(() => this.f.status === 'air', 'a free fighter in flight');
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

  /** The frames and the reason of the end of each move of the player. */
  ended(): unknown[] {
    return this.all('move_ended').filter((e) => e.detail.fighter === PLAYER).map((e) => [e.detail.frames, e.detail.reason]);
  }

  /** [hits, damage] of each combo. */
  combos(): unknown[] {
    return this.all('combo_ended').map((e) => [e.detail.hits, e.detail.damage]);
  }

  /** The moves and the damage of the hits of the player. */
  hits(): (readonly [unknown, unknown])[] {
    return this.all('hit').filter((e) => e.detail.attacker === PLAYER).map((e) => [e.detail.moveId, e.detail.damage]);
  }

  /** The reasons of the ends of the flights. */
  flightEnds(): unknown[] {
    return this.all('buff_ended').map((e) => e.detail.reason);
  }

  fill(bars = 1): this {
    this.f.meter = bars * rules.meter.barPoints;
    return this;
  }

  /** The next tick is the first active frame of this move of the opponent, which fights now. */
  strikeNow(m: Move): void {
    Object.assign(this.dummy, {
      control: 'player', status: 'move', statusTicks: m.startup,
      move: { moveId: m.id, frame: m.startup, result: 'whiff', hitLog: [], landedAtFrame: 0, armorLeft: 0, buttons: [], openGroups: [] },
    });
  }
}

const dummies = fighters.map((f) => f.id);
/** The ground moves with a hit or a grab that an input starts. A part comes from the move before it. */
const groundIds = listed.filter((id) => move(id).stance === 'ground' && move(id).type !== 'self' && !move(id).onlyFrom);
/** The move and the parts that come after it. */
function seriesOf(id: string): string[] {
  const { link } = move(id);
  return [id, ...(link ? seriesOf(link.to) : [])];
}
/** The bodies that a combo with light and medium hits can hold. Armor lets the others go on (core-armor.test.ts). */
const soft = fighters.filter((f) => rules.hit.armor[f.bodyType].length === 0).map((f) => f.id);
/** The distance to the target where a move does its work, when it is not near. */
const PLACES: Readonly<Record<string, number>> = {
  'beacon-pillar-m': 21000, 'beacon-pillar-h': 33000, 'slant-bolt-l': 12000, 'slant-bolt-m': 15000, 'slant-bolt-h': 27000,
  'volt-drop-l': 8000, 'volt-drop-m': 12000, 'volt-drop-h': 16000,
};
const { airDash } = diode.movement!;
const FLIGHT = { speedX: 420, speedY: 320, maxYTmm: 22000 };

describe.each([1, -1] as const)('beamtech in play, facing %i', (facing) => {
  it.each(groundIds)('%s starts from its input and touches each body of the roster', (id) => {
    for (const dummy of dummies) {
      const sim = new Sim({ dummy, facing }).fill(2);
      sim.inputAt(move(id), PLACES[id] ?? sim.gap);
      sim.settle();
      expect(sim.started(), dummy).toEqual(seriesOf(id));
      expect(sim.hits().length + sim.all('grab_connected').length, `${id} on ${dummy}`).toBeGreaterThan(0);
    }
  });

  it.each([...idsOf('slant-bolt').map((id) => [id, 45] as const), ...idsOf('volt-drop').map((id) => [id, 55] as const)])('%s starts in the air and touches each body of the roster', (id, damage) => {
    for (const dummy of dummies) {
      const sim = new Sim({ dummy, facing, distance: PLACES[id]! });
      sim.jump(20);
      sim.input(move(id));
      sim.settle();
      expect(sim.started(), dummy).toEqual([id]);
      expect(sim.hits(), `${id} on ${dummy}`).toEqual([[id, damage]]);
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
    for (const id of ['glint-bolt-l', 'lumen-lance-l']) {
      const sim = new Sim({ facing });
      sim.hold(1, 0, [], 3);
      sim.input(move(id));
      sim.settle();
      expect(sim.started()).toEqual([id]);
    }
  });

  it('the signature test: the flight of 180 ticks, with a light bolt from the ceiling', () => {
    const sim = new Sim({ facing });
    sim.inputAt(move('burner-lift-m'), 30000);
    sim.untilFrame(11);
    expect(sim.f.grounded).toBe(false);
    expect(sim.all('buff_started').map((e) => e.detail)).toEqual([{ fighter: PLAYER, moveId: 'burner-lift-m', ticks: 180, style: null }]);
    const start = sim.all('buff_started')[0]!.time;
    const { y } = sim.f.pos;
    // The design says about 0.3 m.
    expect(Math.abs(y - 3000)).toBeLessThanOrEqual(500);
    for (let i = 0; i < 60; i++) {
      sim.tick();
      expect(sim.f.pos.y).toBe(y);
    }
    sim.hold(0, -1, [], 65);
    expect(sim.f.pos.y).toBe(FLIGHT.maxYTmm);
    sim.input(move('slant-bolt-l'));
    sim.until(() => sim.all('projectile_spawned').length === 1, 'the bolt');
    const shot = sim.all('projectile_spawned')[0]!.time;
    sim.until(() => sim.f.status === 'air', 'the end of the shot');
    expect(sim.all('move_ended').at(-1)!.time - shot).toBe(14);
    expect(sim.f.buff).not.toBeNull();
    expect(sim.f.grounded).toBe(false);
    sim.until(() => sim.all('projectile_ended').length === 1, 'the end of the bolt');
    expect(sim.hits()).toEqual([['slant-bolt-l', 45]]);
    sim.until(() => sim.all('buff_ended').length === 1, 'the end of the flight');
    expect(sim.all('buff_ended')[0]).toMatchObject({ time: start + 181, detail: { moveId: 'burner-lift-m', reason: 'time' } });
    const high = sim.f.pos.y;
    sim.tick(5);
    expect(sim.f.pos.y).toBeLessThan(high);
    sim.settle();
    expect(sim.all('buff_ended')).toHaveLength(1);
  });
});

describe('beamtech in play: the beam (section 5.1 of the design)', () => {
  it.each([['l', 34000, 3, 63], ['m', 49000, 4, 80], ['h', 64000, 5, 95]] as const)('lumen lance %s reaches %i and hits %i times, one hit every 4 ticks', (x, far, hits, damage) => {
    const id = `lumen-lance-${x}`;
    // The body of the target has a half width of 0.25 m. The push of the first hits must not take it out of the beam.
    const sim = new Sim();
    sim.inputAt(move(id), far - 2000);
    sim.settle();
    expect(sim.combos()).toEqual([[hits, damage]]);
    const times = sim.all('hit').map((e) => e.time);
    expect(times.map((t) => t - times[0]!)).toEqual(times.map((_, i) => 4 * i));
    const miss = new Sim();
    // The wall must not stop the target nearer than this.
    miss.f.pos.x = 20000;
    miss.inputAt(move(id), far + 2600);
    miss.settle();
    expect(miss.hits()).toEqual([]);
  });

  it('prism flood hits 20 times for 300 damage, near and at 8 m', () => {
    for (const distance of [6000, 80000]) {
      const sim = new Sim().fill();
      sim.f.pos.x = 20000;
      sim.inputAt(move('prism-flood'), distance);
      sim.settle();
      expect(sim.hits().map((h) => h[1])).toEqual(Array.from({ length: 20 }, () => 15));
      expect(sim.combos()).toEqual([[20, 300]]);
      expect(sim.f.meter).toBe(0);
    }
  });

  it('a hit on Diode ends the beam', () => {
    const sim = new Sim({ dummy: 'fox' });
    sim.inputAt(move('lumen-lance-h'), 8000);
    sim.untilFrame(18);
    // The opponent stands beside the beam. Its kick has the reach 1, and it comes on the first tick of the beam.
    sim.strikeNow(move('crescent-tail-l'));
    sim.dummy.pos.z = sim.f.pos.z + 6000;
    sim.settle();
    expect(sim.all('beam_ended').map((e) => e.detail.reason)).toEqual(['owner_hit']);
    expect(sim.ended()).toEqual([[19, 'hit']]);
  });

  it('a target over the beam takes no hit: a jump beats the lance', () => {
    const sim = new Sim();
    sim.inputAt(move('lumen-lance-l'), 20000);
    sim.untilFrame(14);
    Object.assign(sim.dummy, { status: 'air', grounded: false, vel: { x: 0, y: 400, z: 0 } });
    sim.dummy.pos.y = 14000;
    sim.settle();
    expect(sim.hits()).toEqual([]);
  });
});

describe('beamtech in play: a strike at a distance (section 5.2 of the design)', () => {
  it.each([['l', 9000, 80], ['m', 21000, 85], ['h', 33000, 90]] as const)('beacon pillar %s stands at %i, and only there', (x, place, damage) => {
    const id = `beacon-pillar-${x}`;
    for (const distance of [6000, 9000, 15000, 21000, 27000, 33000, 40000]) {
      const sim = new Sim();
      sim.inputAt(move(id), distance);
      sim.settle();
      // The half width of the column is 0.40 m, and the half width of the body is 0.25 m.
      const touches = Math.abs(distance - place) < 6500;
      expect(sim.hits(), `${id} at ${distance}`).toEqual(touches ? [[id, damage]] : []);
      expect(sim.all('knocked_down'), `${id} at ${distance}`).toHaveLength(touches ? 1 : 0);
    }
  });

  it.each([['l', 9000], ['m', 21000], ['h', 33000]] as const)('beacon pillar %s takes a target at the height of a jump', (x, place) => {
    const sim = new Sim();
    const m = move(`beacon-pillar-${x}`);
    sim.inputAt(m, place);
    sim.untilFrame(m.startup);
    Object.assign(sim.dummy, { status: 'air', grounded: false, vel: { x: 0, y: 0, z: 0 } });
    sim.dummy.pos.y = 20000;
    sim.settle();
    expect(sim.hits()).toHaveLength(1);
  });
});

describe('beamtech in play: the shots (section 5.3 of the design)', () => {
  /** The path of the one shot in the room: its steps, and the reason of its end. */
  function flight(sim: Sim, seen: (x: number) => void = () => {}): { steps: (readonly [number, number])[]; reason: unknown } {
    sim.until(() => sim.state.projectiles.length === 1, 'the shot');
    const steps: (readonly [number, number])[] = [];
    let last = { ...sim.state.projectiles[0]!.pos };
    for (;;) {
      sim.tick();
      const shot = sim.state.projectiles[0];
      if (!shot) break;
      steps.push([shot.pos.x - last.x, shot.pos.y - last.y]);
      last = { ...shot.pos };
      seen(last.x);
    }
    return { steps, reason: sim.all('projectile_ended')[0]!.detail.reason };
  }

  it.each([['l', 600, -600, 'floor'], ['m', 800, -400, 'life'], ['h', 1000, -200, 'life']] as const)('slant bolt %s goes %i forward and %i up for each tick, and from the ceiling it ends by its %s', (x, vx, vy, reason) => {
    const sim = new Sim();
    sim.f.pos.x = 5000;
    sim.fly('h', 110000);
    sim.hold(0, -1, [], 65);
    sim.input(move(`slant-bolt-${x}`));
    const shot = flight(sim);
    expect(shot.steps.every(([dx, dy]) => dx === vx && dy === vy)).toBe(true);
    expect(shot.reason).toBe(reason);
    // From a jump, the floor ends each bolt.
    const low = new Sim({ distance: 58000 });
    low.jump(20);
    low.input(move(`slant-bolt-${x}`));
    expect(flight(low).reason).toBe('floor');
  });

  it.each([['l', 120, 11600], ['m', 320, 26000], ['h', 520, 40400]] as const)('volt drop %s goes %i forward and 330 down for each tick, and from the ceiling the floor ends it about %i ahead', (x, vx, ahead) => {
    const sim = new Sim();
    sim.f.pos.x = 5000;
    sim.fly('h', 110000);
    sim.hold(0, -1, [], 65);
    expect(sim.f.pos.y).toBe(FLIGHT.maxYTmm);
    sim.input(move(`volt-drop-${x}`));
    sim.until(() => sim.state.projectiles.length === 1, 'the drop');
    const from = sim.f.pos.x;
    let last = sim.state.projectiles[0]!.pos.x;
    const steps = flight(sim, (shotX) => { last = shotX; });
    expect(steps.steps.every(([dx, dy]) => dx === vx && dy === -330)).toBe(true);
    expect(steps.reason).toBe('floor');
    // The design counts from the ceiling. The motion takes Diode a little down first, so the drop lands up to 0.3 m nearer.
    expect(ahead - (last - from)).toBeGreaterThanOrEqual(0);
    expect(ahead - (last - from)).toBeLessThan(3000);
  });

  it.each([['l', 63000], ['m', 85500], ['h', 108000]] as const)('glint bolt %s flies %i along the stage at one height', (x, distance) => {
    const sim = new Sim();
    const m = move(`glint-bolt-${x}`);
    sim.input(m);
    // The bolt starts at the left wall, and the target is out of its way.
    sim.f.pos.x = 3000;
    sim.dummy.pos.x = 60000;
    sim.dummy.pos.z = 27000;
    sim.f.pos.z = 5000;
    const shot = flight(sim);
    // The first and the last tick of its life are not in the steps.
    expect((shot.steps.length + 2) * m.projectile!.speed).toBe(distance);
    expect(shot.steps.every(([, dy]) => dy === 0)).toBe(true);
    expect(shot.reason).toBe('life');
  });

  it('the wall of shots: the three bolts are in the room at the same time, and each record has one', () => {
    const sim = new Sim();
    sim.f.pos.x = 3000;
    sim.dummy.pos.x = 117000;
    for (const x of SUFFIXES) {
      sim.until(() => sim.f.status === 'neutral', 'a free fighter');
      sim.input(move(`glint-bolt-${x}`));
    }
    sim.until(() => sim.all('projectile_spawned').length === 3, 'the third bolt');
    expect(sim.state.projectiles.map((p) => p.moveId)).toEqual(idsOf('glint-bolt'));
    const again = new Sim({ distance: 58000 });
    again.input(move('glint-bolt-l'));
    again.until(() => again.f.status === 'neutral', 'a free fighter');
    again.input(move('glint-bolt-l'));
    // The bolt is still in the room, so the punch gives the normal.
    expect(again.started()).toEqual(['glint-bolt-l', 'spark-jab']);
  });
});

describe('beamtech in play: the lift and the flight (sections 5.4 and 5.5 of the design)', () => {
  it.each([['l', 15, 120, 2928], ['m', 19, 180, 3472], ['h', 23, 240, 3800]] as const)('burner lift %s has no hit. It has %i frames, and it gives a flight of %i ticks from the height %i', (x, frames, ticks, height) => {
    const sim = new Sim();
    sim.input(move(`burner-lift-${x}`));
    sim.until(() => sim.all('buff_started').length === 1, 'the flight');
    expect(sim.f.pos.y).toBe(height);
    sim.settle();
    expect(sim.all('hit')).toEqual([]);
    expect(sim.f.meter).toBe(0);
    expect(sim.ended()).toEqual([[frames, 'done']]);
    const [start, end] = [sim.all('buff_started')[0]!, sim.all('buff_ended')[0]!];
    expect(start.detail.ticks).toBe(ticks);
    expect([end.time - start.time, end.detail.reason]).toEqual([ticks + 1, 'time']);
  });

  it('the stick moves Diode in flight: 420 along the stage and 320 up and down', () => {
    const sim = new Sim();
    sim.fly('h', 50000);
    const from = { ...sim.f.pos };
    sim.hold(1, -1, [], 10);
    expect(sim.f.pos).toMatchObject({ x: from.x + 4200, y: from.y + 3200 });
    sim.hold(0, 1, [], 5);
    expect(sim.f.pos).toMatchObject({ x: from.x + 4200, y: from.y + 1600 });
    expect(move('burner-lift-h').buff!.flight).toEqual(FLIGHT);
  });

  it('a press of JMP, the floor and a hit end the flight', () => {
    const jump = new Sim();
    jump.fly('l', 50000);
    jump.press('jump');
    expect(jump.flightEnds()).toEqual(['input']);
    const floor = new Sim();
    floor.fly('l', 50000);
    floor.hold(0, 1, [], 15);
    expect(floor.flightEnds()).toEqual(['landing']);
    // The stick is still at Down, so the free fighter crouches after the landing.
    expect(floor.f).toMatchObject({ grounded: true, status: 'crouch' });
    const hit = new Sim({ dummy: 'fox' });
    hit.fly('l', 8000);
    // GRD is held, and there is no guard in flight.
    hit.hold(0, 0, ['guard'], 3);
    expect(hit.f.status).toBe('air');
    hit.strikeNow(move('crescent-tail-l'));
    hit.settle();
    expect(hit.flightEnds()).toEqual(['hit']);
    expect(hit.all('guarded')).toEqual([]);
    expect(hit.all('hit').map((e) => e.detail.target)).toEqual([PLAYER]);
  });

  it.each([['hit', 'stand'], ['guard', 'guard-all']] as const)('a ground normal cancels into the lift on %s', (result, mode) => {
    const sim = new Sim({ mode });
    sim.press('mp');
    sim.until(() => sim.f.move?.result === result, `the ${result}`);
    sim.input(move('burner-lift-l'));
    sim.settle();
    expect(sim.started()).toEqual(['arc-palm', 'burner-lift-l']);
    expect(sim.all('buff_started')).toHaveLength(1);
  });
});

describe('beamtech in play: the air dash (section 5.6 of the design)', () => {
  it.each([[1, 9500], [-1, -8500]] as const)('the taps %i move Diode %i along the stage at one height, in a jump and in flight', (fwd, distance) => {
    for (const flies of [false, true]) {
      const sim = new Sim({ distance: 40000 });
      if (flies) sim.fly('h', 40000);
      else sim.jump(12);
      sim.taps(fwd);
      const { y } = sim.f.pos;
      // The tick that starts the dash is the first of its ticks.
      const from = sim.f.pos.x - sim.f.vel.x;
      sim.hold(0, 0, [], airDash!.ticks - 1);
      expect(sim.f.pos).toMatchObject({ x: from + distance, y });
      expect(sim.all('air_dash_ended').map((e) => e.detail.reason)).toEqual(['time']);
      expect(sim.f.buff !== null).toBe(flies);
      sim.tick(3);
      if (flies) expect(sim.f.pos.y).toBe(y);
      else expect(sim.f.pos.y).toBeLessThan(y);
    }
  });

  it('one time in the air has two air dashes, and the landing gives them back', () => {
    const sim = new Sim({ distance: 50000 });
    const dashes = (): number => sim.all('dash_started').filter((e) => e.detail.air === true).length;
    sim.fly('h', 50000);
    for (let i = 0; i < 3; i++) {
      sim.taps(1);
      sim.hold(0, 0, [], airDash!.ticks);
    }
    expect(sim.f.grounded).toBe(false);
    expect(dashes()).toBe(2);
    sim.settle();
    sim.jump(12);
    sim.taps(1);
    expect(dashes()).toBe(3);
  });
});

describe('beamtech in play: a move that ends in the air (section 5.7 of the design)', () => {
  it.each(AIR)('%s ends after its air recovery, in a jump and in flight, and it can start again', (id, _name, button, startup, active, _recovery, airRecovery) => {
    for (const flies of [false, true]) {
      const sim = new Sim({ distance: 40000 });
      if (flies) sim.fly('h', 40000);
      else sim.jump(1);
      const { y } = sim.f.pos;
      sim.press(button);
      sim.until(() => sim.f.status === 'air', 'the end of the move');
      expect(sim.f.grounded).toBe(false);
      expect(sim.ended().at(-1)).toEqual([startup + active + airRecovery, 'done']);
      if (flies) expect(sim.f.pos.y).toBe(y);
      sim.press(button);
      expect(sim.started().slice(-2)).toEqual([id, id]);
      expect(sim.f.airJumpsUsed).toBe(0);
    }
  });

  it.each([
    ['slant-bolt-l', 25], ['slant-bolt-m', 26], ['slant-bolt-h', 27], ['volt-drop-l', 26], ['volt-drop-m', 27], ['volt-drop-h', 28],
  ] as const)('%s ends after %i frames, and the flight goes on', (id, frames) => {
    const sim = new Sim();
    sim.fly('h', 50000);
    sim.hold(0, -1, [], 30);
    sim.input(move(id));
    sim.until(() => sim.f.status === 'air', 'the end of the shot');
    expect(sim.ended().at(-1)).toEqual([frames, 'done']);
    expect(sim.f.buff).not.toBeNull();
    sim.press('lp');
    expect(sim.started().at(-1)).toBe('air-spark');
  });

  it('in flight, a low glide kick touches a standing target', () => {
    const sim = new Sim();
    sim.fly('m', 8000);
    sim.press('mk');
    sim.settle();
    expect(sim.hits()).toEqual([['glide-kick', 50]]);
  });
});

describe('beamtech in play: the throw, the guard and the meter', () => {
  it('static hurl beats the guard, and its three hits do 78 damage with the scale', () => {
    const sim = new Sim({ mode: 'guard-all' });
    sim.input(move('static-hurl'));
    sim.settle();
    expect(sim.all('guarded')).toEqual([]);
    expect(sim.combos()).toEqual([[3, 78]]);
    // The design says about 3.0 m.
    expect(Math.abs(sim.gap - 30000)).toBeLessThanOrEqual(1500);
  });

  it.each([
    ['uplink-palm', -11], ['ground-loop', -13], ['beacon-pillar-l', -13], ['beacon-pillar-m', -15], ['beacon-pillar-h', -17],
  ] as const)('%s on guard: %i', (id, advantage) => {
    const sim = new Sim({ mode: 'guard-all' });
    sim.inputAt(move(id), PLACES[id] ?? sim.gap);
    sim.settle();
    expect(sim.all('guarded').map((e) => e.detail.advantage)).toEqual([advantage]);
  });

  it.each([
    ['glint-bolt-h', 1, 5], ['lumen-lance-l', 3, 2], ['lumen-lance-m', 4, 2], ['lumen-lance-h', 5, 2], ['prism-flood', 20, 1],
  ] as const)('the guard stops each of the hits of %s: %i hits with a chip of %i', (id, hits, chip) => {
    const sim = new Sim({ mode: 'guard-all' }).fill();
    sim.input(move(id));
    sim.settle();
    expect(sim.hits()).toEqual([]);
    expect(sim.all('guarded').map((e) => e.detail.chip)).toEqual(Array.from({ length: hits }, () => chip));
  });

  it.each([['glint-bolt-l', 80], ['lumen-lance-h', 400], ['beacon-pillar-l', 80], ['dynamo-crown-l', 160], ['dynamo-crown-h', 320]] as const)('%s gives %i meter', (id, points) => {
    const sim = new Sim();
    sim.input(move(id));
    sim.settle();
    expect(sim.f.meter).toBe(points);
  });

  it('the slowest moves are the hypers: 137 ticks at most with the freeze, because a beam gives no hit stop to its owner', () => {
    const lengths = groundIds.map((id) => {
      const sim = new Sim().fill(2);
      sim.inputAt(move(id), PLACES[id] ?? sim.gap);
      sim.settle();
      // The first frame plays on the tick of the start.
      return [id, sim.all('move_ended').at(-1)!.time - sim.all('move_started')[0]!.time + 1] as const;
    });
    const slowest = [...lengths].sort((a, b) => b[1] - a[1]).slice(0, 3);
    expect(slowest).toEqual([['flashover-ring', 137], ['prism-flood', 136], ['raster-sweep', 121]]);
  });
});

// Proposal, not confirmed by Bruno: the two specials of the second design of the style.
describe('beamtech in play: dynamo crown and volt drop', () => {
  it.each(CROWN_HITS.flatMap(([x, frames, , sum]) => [1, -1].map((side) => [x, side, frames.length, sum] as const)))(
    'dynamo crown %s, with the dummy on the side %i: the ring pulls it in, and the blast sends it away', (x, side, hits, sum) => {
      const sim = new Sim();
      sim.inputAt(move(`dynamo-crown-${x}`), side * 8000);
      const start = sim.gap;
      expect(start * side).toBe(8000);
      sim.until(() => sim.hits().length === hits - 1 && sim.f.hitStop === 0, 'the last hit of the ring');
      // The hit of the blast comes one or more ticks after the pull.
      sim.until(() => sim.f.move!.frame === move(`dynamo-crown-${x}`).hits.at(-1)!.fromFrame - 1, 'the frame before the blast');
      expect(sim.gap * side).toBeLessThan(8000);
      expect(sim.gap * side).toBeGreaterThan(0);
      expect(sim.all('landed').filter((e) => e.detail.fighter === DUMMY)).toEqual([]);
      sim.settle();
      expect(sim.hits()).toHaveLength(hits);
      expect(sim.hits().reduce((n, h) => n + Number(h[1]), 0)).toBeLessThanOrEqual(sum);
      expect(sim.all('knocked_down').map((e) => e.detail.target)).toEqual([DUMMY]);
      expect(sim.gap * side).toBeGreaterThan(15000);
    });

  it.each([1, -1])('dynamo crown l on guard, with the dummy on the side %i: two guarded hits, 7 chip damage, and a frame advantage of -10', (side) => {
    const sim = new Sim({ mode: 'guard-all' });
    sim.inputAt(move('dynamo-crown-l'), side * 8000);
    sim.settle();
    expect(sim.hits()).toEqual([]);
    expect(sim.all('guarded').map((e) => e.detail.chip)).toEqual([2, 5]);
    // The frame advantage of docs/CONTRACT.md, section 3.
    expect(sim.all('guarded').at(-1)!.detail.advantage).toBe(-10);
  });

  it('the light crown takes a target over the head of Diode: it stops a jump at Diode', () => {
    const sim = new Sim();
    sim.inputAt(move('dynamo-crown-l'), 5000);
    sim.untilFrame(9);
    Object.assign(sim.dummy, { status: 'air', grounded: false, vel: { x: 0, y: 0, z: 0 } });
    sim.dummy.pos.y = 20000;
    sim.settle();
    expect(sim.hits().map((h) => h[0])).toEqual(['dynamo-crown-l', 'dynamo-crown-l']);
  });

  it('volt drop: three drops in one flight, and one of the two far ones hits the dummy, which lies', () => {
    const sim = new Sim();
    sim.fly('h', 20000);
    sim.hold(0, -1, [], 65);
    expect(sim.f.pos.y).toBe(FLIGHT.maxYTmm);
    for (const x of SUFFIXES) {
      sim.input(move(`volt-drop-${x}`));
      sim.until(() => sim.f.status === 'air', 'the end of the drop');
    }
    expect(sim.flightEnds()).toEqual([]);
    expect(sim.all('projectile_spawned').map((e) => e.detail.moveId)).toEqual(idsOf('volt-drop'));
    sim.settle();
    const reasonOf = (id: string): unknown => {
      const shot = sim.all('projectile_spawned').find((e) => e.detail.moveId === id)!.detail.id;
      return sim.all('projectile_ended').find((e) => e.detail.id === shot)!.detail.reason;
    };
    expect(reasonOf('volt-drop-l')).toBe('floor');
    const far = [reasonOf('volt-drop-m'), reasonOf('volt-drop-h')];
    expect(far).toContain('hit');
    expect(far.every((r) => r === 'hit' || r === 'floor')).toBe(true);
    expect(sim.all('knocked_down').map((e) => e.detail.target)).toContain(DUMMY);
  });

  it('volt drop: two drops of one record are in the room at one time, and a third press starts no drop', () => {
    const sim = new Sim();
    sim.fly('h', 50000);
    sim.hold(0, -1, [], 65);
    const m = move('volt-drop-m');
    for (let i = 0; i < 2; i++) {
      sim.input(m);
      sim.until(() => sim.f.status === 'air', 'the end of the drop');
    }
    expect(sim.state.projectiles.map((p) => p.moveId)).toEqual(['volt-drop-m', 'volt-drop-m']);
    sim.input(m);
    expect(sim.state.projectiles).toHaveLength(2);
    // The button gives the normal.
    expect(sim.started()).toEqual(['burner-lift-h', 'volt-drop-m', 'volt-drop-m', 'glide-kick']);
    sim.settle();
    expect(sim.all('projectile_spawned')).toHaveLength(2);
    expect(sim.all('projectile_ended').map((e) => e.detail.reason)).toEqual(['floor', 'floor']);
  });

  it('the guard stops a drop, with a chip of 5', () => {
    const sim = new Sim({ mode: 'guard-all', distance: PLACES['volt-drop-m']! });
    sim.jump(20);
    sim.input(move('volt-drop-m'));
    sim.settle();
    expect(sim.hits()).toEqual([]);
    expect(sim.all('guarded').map((e) => e.detail.chip)).toEqual([5]);
  });
});

describe('beamtech in play: hyper 2 and hyper 3 (section 7.8 of the design of the hypers)', () => {
  /** The status of a hyper has this many ticks more than the count of the design, or fewer. */
  const LATE = 10;
  const PARTS = ['raster-sweep', 'raster-sweep-2', 'raster-sweep-3'];

  /** Plays a hyper alone to its end. `metres` is the distance between the places of the two fighters. Below 0: the target is behind. */
  function play(id: string, metres: number, options: { dummy?: string; mode?: DummyMode; during?: (sim: Sim) => void } = {}): Sim {
    const { during, ...rest } = options;
    const sim = new Sim(rest).fill(2);
    // The room is 12 m long. A target at the far end needs a player at the other end.
    if (metres > 5) sim.f.pos.x = 20000;
    sim.inputAt(move(id), metres * 10000);
    during?.(sim);
    sim.settle();
    expect(sim.started()).toEqual(seriesOf(id));
    expect(sim.f.meter).toBe(2 * rules.meter.barPoints - move(id).meterCost);
    return sim;
  }
  /** The ticks of the status `move`: the first frame plays on the tick of the start. */
  const ticksOf = (sim: Sim): number => sim.all('move_ended').at(-1)!.time - sim.all('move_started')[0]!.time + 1;
  const equal = (count: number, damage: number): number[] => Array.from({ length: count }, () => damage);

  it('have the pairs, the costs and the kinds of the design', () => {
    expect(seriesOf('raster-sweep')).toEqual(PARTS);
    const [low, level, high] = PARTS.map(move);
    expect(low).toMatchObject({
      name: 'Raster sweep', type: 'beam', group: 'hyper', hyperKind: 'martial', freezeTicks: 30, meterCost: 1000, startup: 8, active: 15, recovery: 2,
      input: { motion: 'qcf', buttons: ['lk', 'mk'] }, beam: { box: { x: 4000, y: 0, w: 60000, h: 6000 }, hitEveryTicks: 3, hit: { damage: 20 } },
    });
    expect(level).toMatchObject({
      type: 'beam', freezeTicks: 0, meterCost: 0, startup: 2, active: 15, recovery: 2, beam: { box: { x: 4000, y: 3000, w: 60000, h: 9000 }, hitEveryTicks: 3, hit: { damage: 20 } },
    });
    expect(high).toMatchObject({
      type: 'beam', freezeTicks: 0, meterCost: 0, startup: 2, active: 15, recovery: 30, beam: { box: { x: 4000, y: 6000, w: 60000, h: 18000 }, hitEveryTicks: 3, hit: { damage: 20 } },
    });
    expect(move('flashover-ring')).toMatchObject({
      name: 'Flashover ring', type: 'beam', group: 'hyper', hyperKind: 'beam', freezeTicks: 45, meterCost: 2000, startup: 12, active: 40, recovery: 40,
      input: { motion: 'qcf', buttons: ['hp', 'hk'] }, beam: { box: { x: -30000, y: 0, w: 60000, h: 20000 }, hitEveryTicks: 4, hit: { damage: 44 } },
    });
  });

  it.each([['dummy', 0.7], ['dummy', 5], ['bear', 1], ['quad', 1], ['slime', 1]] as const)('raster sweep: %s at %d m takes 15 hits and 300 damage, 5 from each beam', (dummy, metres) => {
    const sim = play('raster-sweep', metres, { dummy });
    expect(sim.hits()).toEqual(PARTS.flatMap((id) => equal(5, 20).map((damage) => [id, damage])));
    expect(sim.combos()).toEqual([[15, 300]]);
    expect(ticksOf(sim)).toBeLessThanOrEqual(121 + LATE);
  });

  it('raster sweep: the third beam hits a target at the top of its jump, and the first two go under it', () => {
    const { jumpSpeedY, gravity } = rules.movement;
    const sim = play('raster-sweep', 3, {
      during: (s) => {
        s.until(() => s.f.move?.moveId === 'raster-sweep', 'the first beam');
        // It stays at the top of the jump until the third beam.
        while (s.all('hit').length === 0 && s.all('move_ended').length < 3) {
          Object.assign(s.dummy, { status: 'air', grounded: false, vel: { x: 0, y: 0, z: 0 } });
          s.dummy.pos.y = Math.round(jumpSpeedY ** 2 / (2 * gravity));
          s.tick();
        }
      },
    });
    expect(sim.hits().length).toBeGreaterThan(0);
    expect(new Set(sim.hits().map((h) => h[0]))).toEqual(new Set(['raster-sweep-3']));
  });

  it('raster sweep: the guard takes chip damage for each hit, and the three beams play in full on a miss', () => {
    const guard = play('raster-sweep', 1, { mode: 'guard-all' });
    expect(guard.hits()).toEqual([]);
    expect(guard.all('guarded')).toHaveLength(15);
    expect(Math.min(...guard.all('guarded').map((e) => e.detail.chip as number))).toBeGreaterThan(0);
    expect(ticksOf(guard)).toBeLessThanOrEqual(121 + LATE);
    const miss = play('raster-sweep', 9);
    expect([...miss.hits(), ...miss.all('guarded')]).toEqual([]);
    expect(ticksOf(miss)).toBe(30 + 25 + 19 + 47);
  });

  it.each([['dummy', 0.7], ['dummy', 2.5], ['dummy', -2.5], ['bear', 1], ['quad', 1], ['slime', 1]] as const)('flashover ring: %s at %d m takes 10 hits and 440 damage, and goes away from Diode', (dummy, metres) => {
    const sim = play('flashover-ring', metres, { dummy });
    expect(sim.hits().map((h) => h[1])).toEqual(equal(10, 44));
    expect(sim.combos()).toEqual([[10, 440]]);
    expect(Math.sign(sim.gap)).toBe(Math.sign(metres));
    expect(Math.abs(sim.gap)).toBeGreaterThan(Math.abs(metres) * 10000);
    expect(ticksOf(sim)).toBeLessThanOrEqual(137 + LATE);
  });

  it('flashover ring takes one target 2.5 m in front and one 2.5 m behind with the same ring', () => {
    const sim = new Sim().fill(2);
    const behind = structuredClone(sim.dummy);
    behind.id = sim.state.fighters.length;
    sim.state.fighters.push(behind);
    sim.inputAt(move('flashover-ring'), 25000);
    sim.state.fighters[behind.id]!.pos.x = sim.f.pos.x - 25000;
    sim.settle();
    for (const target of [DUMMY, behind.id]) expect(sim.all('hit').filter((e) => e.detail.target === target), `target ${target}`).toHaveLength(10);
  });

  it('flashover ring: the guard takes chip damage for each hit, and the ring plays in full on a miss', () => {
    const guard = play('flashover-ring', 1, { mode: 'guard-all' });
    expect(guard.hits()).toEqual([]);
    expect(guard.all('guarded')).toHaveLength(10);
    expect(Math.min(...guard.all('guarded').map((e) => e.detail.chip as number))).toBeGreaterThan(0);
    expect(ticksOf(guard)).toBeLessThanOrEqual(137 + LATE);
    const miss = play('flashover-ring', 5);
    expect([...miss.hits(), ...miss.all('guarded')]).toEqual([]);
    expect(ticksOf(miss)).toBe(45 + 12 + 40 + 40);
  });
});

describe('beamtech in play: the combos (section 6 of the design)', () => {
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

  it.each(LATE)('combo 1, the chain into the lance: 9 hits and 267 damage, each press %i ticks late', (late) => {
    const sim = new Sim({ distance: START });
    sim.chain(chainIds, late);
    cancelInto(sim, move('lumen-lance-l'), late);
    expectCombo(sim, [...chainIds, ...times(3, 'lumen-lance-l')], [25, 30, 40, 44, 52, 51, 11, 8, 6], 267);
  });

  it.each(LATE)('combo 2, the bolt into the hyper: 24 hits and 407 damage, each press %i ticks late', (late) => {
    const sim = new Sim({ distance: START }).fill();
    const chain = ['arc-palm', 'coil-kick', 'halo-swing'];
    sim.chain(chain, late);
    cancelInto(sim, move('glint-bolt-h'), late);
    // The bolt does not stop its owner, so the motion comes before its hit. A motion waits at most `motionButtonTicks` for
    // its button, so it starts on frame 9 and not sooner.
    sim.untilFrame(9);
    for (const [x, z] of STEPS.qcf!) sim.hold(x, z, []);
    sim.untilHit('glint-bolt-h');
    sim.tick(late);
    sim.finish(move('prism-flood'));
    expectCombo(sim, [...chain, 'glint-bolt-h', ...times(20, 'prism-flood')], [45, 55, 67, 40, ...Array.from({ length: 20 }, () => 10)], 407);
  });

  it.each(LATE)('combo 3, the pillar into the hyper: 21 hits and 385 damage, each press %i ticks late', (late) => {
    const sim = new Sim().fill();
    sim.inputAt(move('beacon-pillar-m'), 21000);
    sim.untilHit('beacon-pillar-m');
    sim.until(() => sim.f.hitStop <= 6, 'the hit stop');
    for (const [x, z] of STEPS.qcf!) sim.hold(x, z, []);
    sim.tick(late);
    sim.finish(move('prism-flood'));
    expectCombo(sim, ['beacon-pillar-m', ...times(20, 'prism-flood')], [85, ...Array.from({ length: 20 }, () => 15)], 385);
  });

  it.each(LATE)('combo A, two normals into the crown: 6 hits and 192 damage, each press %i ticks late', (late) => {
    const sim = new Sim({ distance: START });
    const chain = ['arc-palm', 'coil-kick'];
    sim.chain(chain, late);
    cancelInto(sim, move('dynamo-crown-h'), late);
    expectCombo(sim, [...chain, ...times(4, 'dynamo-crown-h')], [45, 55, 21, 19, 16, 36], 192);
  });

  it.each(LATE)('combo B, the crown into the hyper: 22 hits and 334 damage, each press %i ticks late', (late) => {
    const sim = new Sim().fill();
    sim.inputAt(move('dynamo-crown-l'), START);
    sim.until(() => sim.hits().length === 2, 'the blast');
    cancelInto(sim, move('prism-flood'), late);
    expectCombo(sim, [...times(2, 'dynamo-crown-l'), ...times(20, 'prism-flood')], [24, 50, ...Array.from({ length: 20 }, () => 13)], 334);
  });

  it.each(LATE)('the air route: 9 hits and 271 damage, with the spike and the bounce, each press %i ticks late', (late) => {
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
    sim.input(move('uplink-palm'));
    sim.until(() => sim.hits().length === 1 && sim.f.hitStop === 0 && (sim.f.move?.frame ?? 0) >= 15, 'the jump cancel');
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
    expectCombo(sim, ['uplink-palm', 'air-spark', 'glide-knee', 'air-arc', 'glide-kick', 'glide-knee', 'glide-kick', 'zenith-smash', 'spark-jab'],
      [70, 25, 27, 36, 35, 18, 25, 28, 7], 271);
  });

  it.each(soft)('the full chain is one combo of 6 hits on %s', (dummy) => {
    const sim = new Sim({ dummy });
    sim.chain(chainIds);
    sim.settle();
    expect(sim.combos()).toEqual([[6, 242]]);
  });
});
