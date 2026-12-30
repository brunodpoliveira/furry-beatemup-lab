// The brawler move list (GDD, sections 7 and 8). The tables here are a copy of the GDD, and not of content/moves.json.
// The last block proves the rules that the proposal numbers must keep.

import { describe, expect, it } from 'vitest';
import type { Button, Hit, Motion, Move } from '../src/content/schema.ts';
import {
  BUTTON_ORDER, createGame, DUMMY, makeContext, PLAYER, pushBox, step, type Command, type DummyMode, type GameEvent, type Sign,
} from '../src/core/index.ts';
import { loadAndCheckContent } from '../tools/content.ts';

const { bundle, problems } = loadAndCheckContent();
if (!bundle) throw new Error(`content/ is not valid: ${JSON.stringify(problems)}`);
const { fighters, rules, styles } = bundle;
/** The other styles have their own test files. */
const others = new Set(styles.filter((s) => s.id !== 'brawler').flatMap((s) => s.moves));
/** Every record that no other style lists. So a record that no style lists is still a fault here. */
const moves = bundle.moves.filter((m) => !others.has(m.id));
const byId = new Map(moves.map((m) => [m.id, m]));

function move(id: string): Move {
  const m = byId.get(id);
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
  ['jab', 'Jab', 'lp', 1, 4, 3, 7, 30],
  ['shin-kick', 'Shin kick', 'lk', 2, 5, 3, 9, 35],
  ['cross', 'Cross', 'mp', 3, 6, 4, 12, 55],
  ['side-kick', 'Side kick', 'mk', 4, 7, 4, 14, 60],
  ['hook', 'Hook', 'hp', 5, 9, 5, 18, 85],
  ['roundhouse', 'Roundhouse', 'hk', 6, 11, 5, 20, 95],
];

// id, name, button, chain step, startup, active, damage. The recovery is "until landing".
type AirRow = readonly [string, string, Button, number, number, number, number];
const AIR: readonly AirRow[] = [
  ['air-jab', 'Air jab', 'lp', 1, 4, 6, 30],
  ['air-knee', 'Air knee', 'lk', 2, 5, 6, 35],
  ['air-elbow', 'Air elbow', 'mp', 3, 6, 6, 50],
  ['air-kick', 'Air kick', 'mk', 4, 7, 6, 55],
  ['hammer-fist', 'Hammer fist', 'hp', 5, 8, 6, 75],
  ['drop-kick', 'Drop kick', 'hk', 6, 9, 6, 80],
];

// id, name, button, startup, active, recovery, damage
type CommandRow = readonly [string, string, Button, number, number, number, number];
const COMMAND: readonly CommandRow[] = [
  ['sky-upper', 'Sky upper', 'hp', 8, 5, 22, 80],
  ['tail-sweep', 'Tail sweep', 'hk', 10, 5, 24, 80],
];

interface SpecialRow {
  readonly id: string;
  readonly name: string;
  readonly type: Move['type'];
  readonly motion: Motion;
  readonly buttons: readonly Button[];
  readonly startup: readonly number[];
  /** The damage of each hit, for L, M and H. */
  readonly damage: readonly (readonly number[])[];
}
const PUNCHES: readonly Button[] = ['lp', 'mp', 'hp'];
const KICKS: readonly Button[] = ['lk', 'mk', 'hk'];
const SPECIALS: readonly SpecialRow[] = [
  { id: 'fox-fire', name: 'Fox fire', type: 'projectile', motion: 'qcf', buttons: PUNCHES, startup: [12, 14, 16], damage: [[70], [70], [70]] },
  { id: 'rising-fang', name: 'Rising fang', type: 'strike', motion: 'rise', buttons: PUNCHES, startup: [4, 5, 6], damage: [[90], [110], [130]] },
  { id: 'dash-kicks', name: 'Dash kicks', type: 'rush', motion: 'qcf', buttons: KICKS, startup: [10, 12, 14], damage: [[35, 35], [35, 35, 35], [35, 35, 35, 35]] },
  { id: 'crescent-tail', name: 'Crescent tail', type: 'strike', motion: 'qcb', buttons: KICKS, startup: [9, 11, 13], damage: [[80], [95], [110]] },
];
const SUFFIXES = ['l', 'm', 'h'];

const strengthOf = (b: Button): string => (b.startsWith('l') ? 'light' : b.startsWith('m') ? 'medium' : 'heavy');
const specialIds = SPECIALS.flatMap((s) => SUFFIXES.map((x) => `${s.id}-${x}`));
/** The hypers in the order of their slots, and the parts of the series. */
const hyperIds = ['nine-tail-flare', 'fang-ladder', 'wildfire-chase'];
const partIds = ['fang-ladder-2', 'fang-ladder-3'];
/** Ticks in the air for a jump with this y speed: 44 for the jump of the rules, as in GDD section 5. */
const airTicks = (vy: number): number => Math.round((2 * vy) / rules.movement.gravity);
/** The distance between two fighters whose push boxes touch. */
const contact = fighters.find((f) => f.id === 'fox')?.boxes.push.w ?? 0;

describe('brawler: the GDD tables', () => {
  it('has the 32 moves, and the style lists each one', () => {
    const ids = [...GROUND, ...AIR, ...COMMAND].map((r) => r[0]).concat(specialIds, 'scruff-toss', hyperIds, partIds);
    expect(ids).toHaveLength(32);
    expect(moves.map((m) => m.id).sort()).toEqual([...ids].sort());
    expect([...(styles.find((s) => s.id === 'brawler')?.moves ?? [])].sort()).toEqual([...ids].sort());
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
    expect(onlyHit(m)).toMatchObject({ damage, fromFrame: startup + 1, toFrame: startup + active, knockdown: chainStep >= 5 });
  });

  it.each(COMMAND)('%s', (id, name, button, startup, active, recovery, damage) => {
    const m = move(id);
    expect(m).toMatchObject({
      name, type: 'strike', group: 'command', stance: 'ground', strength: 'heavy', chainStep: null, startup, active, recovery,
      input: { motion: 'forward', buttons: [button] },
    });
    expect(onlyHit(m)).toMatchObject({ damage, fromFrame: startup + 1, toFrame: startup + active });
  });

  it('only the hammer fist and the drop kick have a spike, and both have a bounce', () => {
    const spikes = moves.flatMap((m) => [...m.hits, m.projectile?.hit, m.beam?.hit].flatMap((h) => (h?.spike ? [{ id: m.id, ...h.spike }] : [])));
    expect(spikes.map((s) => s.id).sort()).toEqual(['drop-kick', 'hammer-fist']);
    for (const s of spikes) {
      // Faster to the floor than any jump goes up, and away from the fighter.
      expect(s.speedDown).toBeGreaterThan(rules.movement.jumpSpeedY);
      expect(s.bounceSpeed).toBeGreaterThan(0);
      expect(s.vx).toBeGreaterThan(0);
    }
  });

  it('sky upper launches, and tail sweep knocks down in a wide band', () => {
    expect(onlyHit(move('sky-upper')).launch).not.toBeNull();
    const sweep = onlyHit(move('tail-sweep'));
    expect(sweep.knockdown).toBe(true);
    expect([sweep.box.reach, onlyHit(move('roundhouse')).box.reach]).toEqual([1, 0]);
  });

  for (const row of SPECIALS) {
    it.each(SUFFIXES)(`${row.id}-%s`, (x) => {
      const i = SUFFIXES.indexOf(x);
      const m = move(`${row.id}-${x}`);
      expect(m).toMatchObject({
        name: row.name, type: row.type, group: 'special', strength: 'special', stance: 'ground', chainStep: null,
        startup: row.startup[i], input: { motion: row.motion, buttons: [row.buttons[i]] },
      });
      expect(m.projectile ? [m.projectile.hit.damage] : m.hits.map((h) => h.damage)).toEqual(row.damage[i]);
    });
  }

  it('scruff toss', () => {
    const m = move('scruff-toss');
    expect(m).toMatchObject({
      name: 'Scruff toss', type: 'grab', group: 'throw', stance: 'ground', startup: 5, recovery: 24,
      input: { motion: 'none', buttons: ['lp', 'lk'] }, grab: { damage: 100 },
    });
    // From contact, the target lands 2 m from the fighter (inside 0.1 m).
    const toss = m.grab?.throw ?? { vx: 0, vy: 0 };
    expect(Math.abs(contact + toss.vx * airTicks(toss.vy) - 20000)).toBeLessThanOrEqual(1000);
  });

  it('nine-tail flare: one record with the pair LP and MP', () => {
    const m = move('nine-tail-flare');
    expect(m).toMatchObject({
      name: 'Nine-tail flare', type: 'beam', group: 'hyper', strength: 'hyper', stance: 'ground',
      startup: 8, active: 50, freezeTicks: 30, meterCost: 1000, hyperKind: 'beam',
      input: { motion: 'qcf', buttons: ['lp', 'mp'] }, beam: { box: { w: 60000 }, hit: { damage: 17 } },
    });
  });

  it('fang ladder: three parts with the pair LK and MK, and each leap is higher', () => {
    const parts = ['fang-ladder', ...partIds].map(move);
    expect(parts[0]).toMatchObject({
      freezeTicks: 30, meterCost: 1000, hyperKind: 'martial', link: { to: 'fang-ladder-2' }, safe: [{ fromFrame: 1, toFrame: 8, against: 'strike' }],
    });
    expect(parts[1]).toMatchObject({ freezeTicks: 0, meterCost: 0, onlyFrom: 'link', link: { to: 'fang-ladder-3' } });
    expect(parts[2]).toMatchObject({ freezeTicks: 0, meterCost: 0, onlyFrom: 'link' });
    for (const m of parts) {
      expect(m).toMatchObject({ name: 'Fang ladder', type: 'strike', group: 'hyper', strength: 'hyper', stance: 'ground', endsOnLanding: true, input: { motion: 'qcf', buttons: ['lk', 'mk'] } });
    }
    expect(parts.map((m) => [m.startup, m.active, m.recovery])).toEqual([[6, 6, 2], [3, 6, 2], [3, 9, 26]]);
    // Each part leaps on its first active frame.
    expect(parts.map((m) => m.selfMotion)).toEqual([[300, 648], [300, 756], [200, 918]].map(([vx, vy], i) => {
      const frame = parts[i]!.startup + 1;
      return [{ fromFrame: frame, toFrame: frame, vx, vy }];
    }));
    expect(parts.map((m) => onlyHit(m).damage)).toEqual([80, 80, 130]);
    expect(parts.map((m) => onlyHit(m).launch)).toEqual([{ vx: 150, vy: 1000 }, { vx: 150, vy: 1100 }, { vx: 300, vy: 1150 }]);
    expect(parts.map((m) => onlyHit(m).knockdown)).toEqual([false, false, true]);
  });

  it('wildfire chase: a beatdown with the pair HP and HK', () => {
    const m = move('wildfire-chase');
    expect(m).toMatchObject({
      name: 'Wildfire chase', type: 'rush', group: 'hyper', strength: 'hyper', stance: 'ground', hyperKind: 'beatdown', endsOnGuard: true,
      startup: 8, active: 22, recovery: 34, freezeTicks: 45, meterCost: 2000, input: { motion: 'qcf', buttons: ['hp', 'hk'] },
      selfMotion: [{ fromFrame: 9, toFrame: 30, vx: 1300, vy: 0 }],
      grab: {
        reach: 2, targets: 'both', damage: 0, holdTicks: 60, attackerWaits: true,
        holdHits: { count: 12, firstTick: 5, gapTicks: 4, damage: 35 }, throw: { vx: 500, vy: 1000 },
      },
    });
    expect(onlyHit(m)).toMatchObject({ damage: 50, grabs: true, blockStun: 22 });
  });
});

describe('brawler: cancels (GDD, section 7)', () => {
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
    expect(move('sky-upper').cancels).toEqual([{ into: 'jump', on: ['hit'], fromFrame: 14, toFrame: 35 }]);
  });

  it.each(specialIds)('%s cancels into the hyper until recovery frame 8', (id) => {
    const m = move(id);
    // The recovery of a rising move starts at its landing.
    const rise = m.selfMotion.find((s) => s.vy > 0);
    const firstRecovery = m.endsOnLanding && rise ? rise.fromFrame + airTicks(rise.vy) : m.startup + m.active + 1;
    expect(m.cancels).toEqual([{ into: 'hyper', on: both, fromFrame: m.startup + 1, toFrame: firstRecovery + 7 }]);
    expect(m.recovery).toBeGreaterThanOrEqual(8);
  });

  it('the other moves have no cancel', () => {
    for (const id of ['tail-sweep', 'scruff-toss', ...hyperIds, ...partIds]) expect(move(id).cancels).toEqual([]);
  });
});

describe('brawler: move types', () => {
  it('fox fire: one at a time, slow, medium and fast', () => {
    const shots = SUFFIXES.map((x) => move(`fox-fire-${x}`).projectile);
    expect(shots.map((p) => p?.max)).toEqual([1, 1, 1]);
    const [l = 0, m = 0, h = 0] = shots.map((p) => p?.speed);
    expect(l).toBeLessThan(m);
    expect(m).toBeLessThan(h);
  });

  it.each(SUFFIXES)('dash kicks %s: moves forward, the hits combo, and only the last one knocks down', (x) => {
    const m = move(`dash-kicks-${x}`);
    expect(m.selfMotion.some((s) => s.vx > 0 && s.toFrame === m.startup + m.active)).toBe(true);
    expect(m.hits.map((h) => h.knockdown)).toEqual(m.hits.map((_, i) => i === m.hits.length - 1));
    for (const [i, next] of m.hits.slice(1).entries()) {
      const h = m.hits[i];
      if (!h) throw new Error('no hit');
      expect(next.fromFrame).toBeGreaterThan(h.toFrame);
      expect(h.hitStun).toBeGreaterThan(next.fromFrame - h.fromFrame);
    }
  });

  it.each(SUFFIXES)('rising fang %s: rises, and only the heavy one is safe for 6 frames', (x) => {
    const m = move(`rising-fang-${x}`);
    expect(m.endsOnLanding).toBe(true);
    expect(m.selfMotion.some((s) => s.vy > 0)).toBe(true);
    expect(m.safe).toEqual(x === 'h' ? [{ fromFrame: 1, toFrame: 6, against: 'all' }] : []);
  });

  it.each(SUFFIXES)('crescent tail %s: reaches in front and behind, in a wide band', (x) => {
    const { box } = onlyHit(move(`crescent-tail-${x}`));
    // Past the centre of a target that touches the fighter, on both sides.
    expect(box.x).toBeLessThan(-contact);
    expect(box.x + box.w).toBeGreaterThan(contact);
    expect([box.reach, onlyHit(move('roundhouse')).box.reach]).toEqual([1, 0]);
  });
});

describe('brawler in play: the beam hyper', () => {
  it('hits a standing target 17 times: 289 damage, because each hit of a hyper alone does its full damage', () => {
    const ctx = makeContext(bundle);
    let state = createGame({ seed: 1, playerFighter: 'fox', dummyFighter: 'dummy' }, ctx);
    const [player, dummy] = [state.fighters[PLAYER]!, state.fighters[DUMMY]!];
    dummy.pos.x = player.pos.x + player.facing * 10000;
    player.meter = ctx.content.rules.meter.barPoints;
    const events: GameEvent[] = [];
    const tick = (commands: Command[] = []): void => {
      const result = step(state, commands, ctx);
      state = result.state;
      events.push(...result.events);
    };
    const input = (x: Sign, z: Sign, buttons: number): Command => ({ kind: 'input', fighter: PLAYER, x: (x * player.facing || 0) as Sign, z, buttons });
    tick([{ kind: 'set-dummy-mode', mode: 'stand' }]);
    for (const [x, z] of [[0, 1], [1, 1], [1, 0]] as const) {
      tick([input(x, z, 0)]);
      tick();
    }
    tick([input(1, 0, (1 << BUTTON_ORDER.indexOf('lp')) | (1 << BUTTON_ORDER.indexOf('mp')))]);
    tick([input(0, 0, 0)]);
    for (let i = 0; i < 600; i++) tick();

    expect(events.filter((e) => e.name === 'move_started').map((e) => e.detail.moveId)).toEqual(['nine-tail-flare']);
    const hits = events.filter((e) => e.name === 'hit');
    expect(hits).toHaveLength(17);
    expect(hits.length * (move('nine-tail-flare').beam?.hit.damage ?? 0)).toBe(289);
    expect(hits.reduce((n, e) => n + Number(e.detail.damage), 0)).toBe(289);
  });
});

describe('brawler in play: hyper 2 and hyper 3 (section 7 of the design of the hypers)', () => {
  const ctx = makeContext(bundle);

  interface Played {
    /** The ticks of the status `move`, for all parts together. */
    readonly ticks: number;
    readonly damages: readonly unknown[];
    /** The hits and the damage of each combo. */
    readonly combos: readonly unknown[];
    all(name: GameEvent['name']): GameEvent[];
  }

  /** Plays a hyper alone with real inputs until both fighters are free. `slack` is the space between the two push boxes, and `lift` puts the target in the air. */
  function play(id: string, options: { slack?: number; mode?: DummyMode; dummy?: string; facing?: 1 | -1; lift?: number } = {}): Played {
    const { slack = 500, mode = 'stand', dummy: dummyFighter = 'dummy', facing = 1, lift = 0 } = options;
    const hyper = move(id);
    let state = createGame({ seed: 1, playerFighter: 'fox', dummyFighter }, ctx);
    const events: GameEvent[] = [];
    const tick = (commands: Command[] = []): void => {
      const result = step(state, commands, ctx);
      state = result.state;
      events.push(...result.events);
    };
    const [f, target] = [state.fighters[PLAYER]!, state.fighters[DUMMY]!];
    const half = [f, target].map((x) => x.pos.x - pushBox(x, ctx).x0).reduce((a, b) => a + b, 0);
    f.pos.x = 60000;
    f.facing = facing;
    f.meter = 2 * rules.meter.barPoints;
    target.pos.x = 60000 + facing * (half + slack);
    target.facing = facing === 1 ? -1 : 1;
    const input = (x: Sign, z: Sign, buttons: number): Command => ({ kind: 'input', fighter: PLAYER, x: (x * facing || 0) as Sign, z, buttons });
    tick([{ kind: 'set-dummy-mode', mode }]);
    for (const [x, z] of [[0, 1], [1, 1], [1, 0]] as const) {
      tick([input(x, z, 0)]);
      tick();
    }
    tick([input(1, 0, hyper.input.buttons.reduce((mask, b) => mask | (1 << BUTTON_ORDER.indexOf(b)), 0))]);
    tick([input(0, 0, 0)]);
    const until = (done: () => boolean): void => {
      for (let i = 0; !done(); i++) {
        if (i > 400) throw new Error(`${id} did not end`);
        tick();
      }
    };
    if (lift > 0) {
      until(() => state.fighters[PLAYER]!.move?.frame === hyper.startup);
      const lifted = state.fighters[DUMMY]!;
      Object.assign(lifted, { status: 'air', grounded: false, vel: { x: 0, y: 0, z: 0 } });
      lifted.pos.y = lift;
    }
    until(() => state.fighters.every((x) => x.grounded && (x.status === 'neutral' || x.status === 'guard')));
    const all = (name: GameEvent['name']): GameEvent[] => events.filter((e) => e.name === name);
    expect(all('move_started').map((e) => e.detail.moveId)).toEqual(id === 'fang-ladder' ? [id, ...partIds] : [id]);
    expect(state.fighters[PLAYER]!.meter).toBe(2 * rules.meter.barPoints - hyper.meterCost);
    return {
      all, damages: all('hit').map((e) => e.detail.damage), combos: all('combo_ended').map((e) => [e.detail.hits, e.detail.damage]),
      ticks: all('move_ended').at(-1)!.time - all('move_started')[0]!.time + 1,
    };
  }
  const sides = [1, -1] as const;

  it.each(['dummy', 'bear', 'quad', 'slime'])('all three parts of fang ladder hit %s in one combo: 290 damage', (dummy) => {
    for (const facing of sides) {
      for (const slack of [0, 500, 1500]) {
        const sim = play('fang-ladder', { dummy, facing, slack });
        expect(sim.damages, String(slack)).toEqual([80, 80, 130]);
        expect(sim.combos, String(slack)).toEqual([[3, 290]]);
        expect(sim.ticks, String(slack)).toBeLessThanOrEqual(206 + 10);
      }
    }
  });

  it('fang ladder plays its three parts on a guard and on a miss', () => {
    const guard = play('fang-ladder', { mode: 'guard-all' });
    expect(guard.damages).toEqual([]);
    // A guard takes no launch. So the first leap goes over the target, and the later parts are past it.
    expect(guard.all('guarded').map((e) => e.detail.chip)).toEqual([8]);
    expect(guard.all('move_ended').map((e) => e.detail.reason)).toEqual(['link', 'link', 'land']);
    expect(guard.ticks).toBeLessThanOrEqual(206 + 10);
    const miss = play('fang-ladder', { slack: 80000 });
    expect([...miss.damages, ...miss.all('guarded')]).toEqual([]);
    expect(miss.ticks).toBeLessThan(guard.ticks);
  });

  it.each([['dummy', 500, 0], ['dummy', 20000, 0], ['dummy', 500, 4000], ['bear', 500, 0], ['quad', 500, 0], ['slime', 500, 0]] as const)(
    'wildfire chase on %s at the distance %i and the height %i: 13 hits, 470 damage and a throw', (dummy, slack, lift) => {
      for (const facing of sides) {
        const sim = play('wildfire-chase', { dummy, slack, lift, facing });
        expect(sim.damages).toEqual([50, ...Array.from({ length: 12 }, () => 35)]);
        expect(sim.combos).toEqual([[13, 470]]);
        expect(sim.all('grab_ended').map((e) => e.detail.end)).toEqual(['throw']);
        expect(sim.ticks).toBeLessThanOrEqual(186 + 10);
      }
    });

  it.each([500, 10000, 20000])('a guard at the distance %i stops wildfire chase at once, and no hold comes', (slack) => {
    const sim = play('wildfire-chase', { slack, mode: 'guard-all' });
    expect(sim.all('guarded').map((e) => [e.detail.chip, e.detail.advantage])).toEqual([[5, 22 - 34]]);
    expect(sim.all('move_recovery')[0]!.time - sim.all('guarded')[0]!.time).toBeLessThanOrEqual(17);
    expect([...sim.all('grab_connected'), ...sim.all('hit')]).toEqual([]);
  });

  it('a miss of wildfire chase is a run and a recovery, with no hit', () => {
    const sim = play('wildfire-chase', { slack: 60000 });
    expect([...sim.all('hit'), ...sim.all('guarded'), ...sim.all('grab_connected')]).toEqual([]);
    expect(sim.ticks).toBe(45 + 8 + 22 + 34);
  });
});

describe('brawler: rules for the proposal numbers', () => {
  const ground = GROUND.map((r) => move(r[0]));
  const reach = (id: string): number => {
    const { box } = onlyHit(move(id));
    return box.x + box.w;
  };
  /** The advantage on guard at the first active frame (docs/CONTRACT.md, section 3). */
  const onGuard = (m: Move): number => onlyHit(m).blockStun - (m.active + m.recovery - 1);

  it.each(ground)('$id: a hit leaves enough stun for each later chain step', (m) => {
    const later = ground.filter((o) => (o.chainStep ?? 0) > (m.chainStep ?? 0));
    const chain = m.cancels.find((c) => c.into === 'chain');
    // The first cancel frame is the frame of the hit, so the whole hit stun counts.
    expect(chain?.fromFrame).toBe(onlyHit(m).fromFrame);
    expect(onlyHit(m).hitStun).toBeGreaterThan(Math.max(0, ...later.map((o) => o.startup)));
  });

  it('a light normal is at most 2 frames worse than even on guard, and a heavy one is negative', () => {
    for (const id of ['jab', 'shin-kick']) expect(onGuard(move(id))).toBeGreaterThanOrEqual(-2);
    for (const id of ['hook', 'roundhouse']) expect(onGuard(move(id))).toBeLessThan(0);
  });

  it.each([
    { stance: 'ground', punches: ['jab', 'cross', 'hook'], kicks: ['shin-kick', 'side-kick', 'roundhouse'] },
    { stance: 'air', punches: ['air-jab', 'air-elbow', 'hammer-fist'], kicks: ['air-knee', 'air-kick', 'drop-kick'] },
  ])('$stance: the reach grows with the strength, and a kick reaches more than its punch', ({ punches, kicks }) => {
    for (const list of [punches, kicks]) {
      const r = list.map(reach);
      expect(r).toEqual([...new Set(r)].sort((a, b) => a - b));
    }
    for (const [i, kick] of kicks.entries()) expect(reach(kick)).toBeGreaterThan(reach(punches[i] ?? ''));
  });

  it('no hit box is longer than 2.2 m, except the beam', () => {
    for (const m of moves) {
      for (const h of m.hits) expect(h.box.w).toBeLessThanOrEqual(22000);
      if (m.projectile) expect(m.projectile.hit.box.w).toBeLessThanOrEqual(22000);
    }
  });
});
