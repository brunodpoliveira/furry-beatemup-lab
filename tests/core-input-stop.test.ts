// A hit stop and a freeze do not use the life of an input (GDD, section 4, "Input buffer" and "Motion window").
// The tests play the real content through `step`. The tests of the reader are in core-input.test.ts.
import { describe, expect, it } from 'vitest';
import type { Button, CancelTarget, Move } from '../src/content/schema.ts';
import {
  BUTTON_ORDER, createGame, DUMMY, PLAYER, pushBox, step,
  type Command, type FighterState, type GameEvent, type GameState, type Sign,
} from '../src/core/index.ts';
import { loadContext } from './helpers/context.ts';
import { noteState, withHashes } from './helpers/state-check.ts';

const ctx = loadContext();
const { rules } = ctx.content;
const { bufferTicks, motionStepTicks } = rules.input;
const FIGHTER = 'fox';
const style = ctx.movesByStyle.get(ctx.fighterById.get(FIGHTER)!.styleId)!;

type Strength = 'light' | 'medium' | 'heavy';
type Place = readonly [fwd: Sign, z: Sign];
const REST: Place = [0, 0];
const DOWN: Place = [0, 1];
const DOWN_FORWARD: Place = [1, 1];
const FORWARD: Place = [1, 0];
const QCF = [DOWN, DOWN_FORWARD, FORWARD];

const mask = (buttons: readonly Button[]): number => buttons.reduce((m, b) => m | (1 << BUTTON_ORDER.indexOf(b)), 0);
const cancelsInto = (m: Move, into: CancelTarget): boolean => m.cancels.some((c) => c.into === into && c.on.includes('hit'));
const only = <T>(value: T | undefined, what: string): T => {
  if (value === undefined) throw new Error(`the content has no ${what}`);
  return value;
};

const ground = style.filter((m) => m.group === 'normal' && m.stance === 'ground' && m.chainStep !== null)
  .sort((a, b) => a.chainStep! - b.chainStep!);
/** The first ground normal of this strength that cancels into the chain and into a special, and the next step of its chain. */
function pairOf(strength: Strength): readonly [first: Move, next: Move] {
  const first = only(ground.find((m) => m.strength === strength && cancelsInto(m, 'chain') && cancelsInto(m, 'special')), `${strength} normal`);
  return [first, only(ground.find((m) => m.chainStep! > first.chainStep!), `normal after ${first.id}`)];
}
const [HEAVY] = pairOf('heavy');
const HEAVY_STOP = rules.hit.hitStop.heavy;
const isPunch = (m: Move): boolean => m.input.buttons.length === 1 && ['lp', 'mp', 'hp'].includes(m.input.buttons[0]!);
const qcfs = style.filter((m) => m.group === 'special' && m.stance === 'ground' && m.input.motion === 'qcf' && isPunch(m));
/** A quarter turn special. Its button gives no next step of the chain of the heavy normal. */
const SPECIAL = only(qcfs.find((m) => !m.input.buttons.includes(HEAVY.input.buttons[0]!)), 'QCF special with a punch');

/** The input of one fighter from a step on. The first step of a script has the index 0. */
interface Key {
  readonly at: number;
  readonly ticks: number;
  readonly place?: Place;
  readonly buttons?: readonly Button[];
}

/** Two fighters face each other. A script gives the inputs of a fighter for each step. */
class Sim {
  state: GameState;
  readonly events: GameEvent[] = [];
  readonly hashes: string[] = [];

  /** `gap`: the distance between the two push boxes. */
  constructor(gap = 500) {
    this.state = createGame({ seed: 1, playerFighter: FIGHTER, dummyFighter: FIGHTER }, ctx);
    const [player, other] = [this.at(PLAYER), this.at(DUMMY)];
    const half = [player, other].map((f) => f.pos.x - pushBox(f, ctx).x0).reduce((a, b) => a + b, 0);
    player.pos.x = 30000;
    other.pos.x = 30000 + half + gap;
  }

  at(place: number): FighterState {
    return this.state.fighters[place]!;
  }

  /** Plays `steps` steps. With two keys on one step, the buttons add up, and the last place counts. */
  play(steps: number, scripts: readonly (readonly [fighter: number, keys: readonly Key[]])[]): this {
    for (let t = 0; t < steps; t++) {
      const commands = scripts.map(([fighter, keys]): Command => {
        const now = keys.filter((k) => t >= k.at && t < k.at + k.ticks);
        const [fwd, z] = now.findLast((k) => k.place)?.place ?? REST;
        return { kind: 'input', fighter, x: (fwd * this.at(fighter).facing || 0) as Sign, z, buttons: mask(now.flatMap((k) => k.buttons ?? [])) };
      });
      const result = step(this.state, commands, ctx);
      this.state = result.state;
      this.events.push(...result.events);
      noteState(this.state, this.hashes); // It refuses a float.
    }
    return this;
  }

  all(name: GameEvent['name'], fighter = PLAYER): GameEvent[] {
    return this.events.filter((e) => e.name === name && (e.detail.fighter ?? e.detail.attacker) === fighter);
  }

  started(): unknown[] {
    return this.all('move_started').map((e) => e.detail.moveId);
  }
}

const press = (m: Move, at: number): Key => ({ at, ticks: 3, buttons: m.input.buttons });
/** A quarter turn forward, 2 steps for each direction. The button of the special comes on step `at`, with forward held. */
const special = (m: Move, at: number): Key[] => [...QCF.map((place, i): Key => ({ at: at - 6 + 2 * i, ticks: 2, place })), { ...press(m, at), place: FORWARD }];
/** Both fighters are near, and only the player acts. */
const near = (keys: readonly Key[], steps = 90): Sim => new Sim().play(steps, [[PLAYER, keys]]);

const hits = new Map<string, GameEvent>();
/** The step of the hit of a normal. Its press is on step 0, and the hit stop has the ticks of its strength. Each normal runs one time. */
function hitStep(m: Move): number {
  const hit = hits.get(m.id) ?? only(near([press(m, 0)]).all('hit')[0], `hit of ${m.id}`);
  hits.set(m.id, hit);
  expect(hit.detail.hitStop).toBe(rules.hit.hitStop[m.strength]);
  return hit.time;
}

const range = (first: number, last: number): number[] => Array.from({ length: last - first + 1 }, (_, i) => first + i);

describe('a press near a hit', () => {
  it.each(['light', 'medium', 'heavy'] as const)('test 1: a %s normal, then the next chain button from the step of the hit to the end of the hit stop', (strength) => {
    const [first, next] = pairOf(strength);
    const hit = hitStep(first);
    for (const n of range(0, rules.hit.hitStop[strength])) {
      expect(near([press(first, 0), press(next, hit + n)]).started(), `${n} steps after the hit`).toEqual([first.id, next.id]);
    }
  });

  it.each(['medium', 'heavy'] as const)('test 2: a %s normal, then the next chain button before the hit, inside the buffer', (strength) => {
    const [first, next] = pairOf(strength);
    const hit = hitStep(first);
    for (const n of range(1, bufferTicks - 1)) {
      expect(near([press(first, 0), press(next, hit - n)]).started(), `${n} steps before the hit`).toEqual([first.id, next.id]);
    }
  });

  it('test 3: the buffer is not longer', () => {
    const [first, next] = pairOf('heavy');
    const at = hitStep(first) - bufferTicks;
    expect(at).toBeGreaterThan(0);
    expect(near([press(first, 0), press(next, at)]).started()).toEqual([first.id]);
  });

  it('test 4: a quarter turn with its button from the step of the hit to the end of the hit stop starts the special', () => {
    const hit = hitStep(HEAVY);
    for (const n of range(0, HEAVY_STOP)) {
      expect(near([press(HEAVY, 0), ...special(SPECIAL, hit + n)]).started(), `${n} steps after the hit`).toEqual([HEAVY.id, SPECIAL.id]);
    }
  });
});

describe('the shape of an input keeps real ticks', () => {
  it('test 5: a step of a motion that comes too late in the hit stop does not count', () => {
    expect(HEAVY_STOP).toBeGreaterThanOrEqual(motionStepTicks + 2);
    const hit = hitStep(HEAVY);
    for (const [late, want] of [[motionStepTicks, [HEAVY.id, SPECIAL.id]], [motionStepTicks + 1, [HEAVY.id]]] as const) {
      const sim = near([
        press(HEAVY, 0),
        { at: hit - 1, ticks: 2, place: DOWN },
        { at: hit + 1, ticks: late, place: DOWN_FORWARD },
        { ...press(SPECIAL, hit + 1 + late), place: FORWARD },
      ]);
      expect(sim.started(), `${late} ticks`).toEqual(want);
    }
  });

  it('a quarter turn that the stick completes in the hit stop, after a chain button, starts the special of that button', () => {
    // The core chooses the move on the first free tick, from the stick history of that tick.
    const [first] = pairOf('medium');
    const cases = ground.filter((m) => m.chainStep! > first.chainStep!)
      .flatMap((m) => qcfs.filter((s) => s.input.buttons[0] === m.input.buttons[0]).map((s) => [m, s] as const));
    const [next, turned] = only(cases[0], 'chain step that shares its button with a QCF special');
    const hit = hitStep(first);
    const turn = (from: number): Key[] => QCF.map((place, i) => ({ at: from + 2 * i, ticks: 2, place }));
    const stop = rules.hit.hitStop.medium;
    expect(stop).toBeGreaterThan(7);
    expect(near([press(first, 0), press(next, hit + 1), ...turn(hit + 2)]).started()).toEqual([first.id, turned.id]);
    // The same turn after the hit stop is too late: the normal of the button is the move of the first free tick.
    expect(near([press(first, 0), press(next, hit + 1), ...turn(hit + stop + 1)]).started()).toEqual([first.id, next.id]);
  });
});

/** The second fighter starts a hyper far away. `keys` are the inputs of the player from the first freeze tick. */
function freeze(keys: readonly Key[]): { sim: Sim; first: number; free: number } {
  const hyper = only(style.find((m) => m.group === 'hyper' && m.stance === 'ground' && m.input.motion === 'qcf' && m.onlyFrom !== 'link'), 'hyper');
  const sim = new Sim(60000);
  Object.assign(sim.at(DUMMY), { control: 'player', meter: hyper.meterCost });
  const turns = QCF.map((place, i): Key => ({ at: 2 * i, ticks: 2, place }));
  sim.play(7, [[DUMMY, [...turns, { ...press(hyper, 6), place: FORWARD }]]]);
  expect(sim.all('freeze_started', DUMMY).map((e) => [e.time, e.detail.ticks])).toEqual([[6, hyper.freezeTicks]]);
  expect(sim.state.freeze).toBe(hyper.freezeTicks);
  sim.play(hyper.freezeTicks + 10, [[PLAYER, keys], [DUMMY, []]]);
  return { sim, first: 7, free: 7 + hyper.freezeTicks };
}

describe('a freeze and no stop', () => {
  const [LIGHT] = pairOf('light');

  it('test 6: a press on tick 2 of the freeze starts its normal on the first tick after the freeze', () => {
    const { sim, first, free } = freeze([press(LIGHT, 1)]);
    expect(free - first).toBeGreaterThan(bufferTicks + 2);
    expect(sim.all('move_started').map((e) => [e.time, e.detail.moveId])).toEqual([[free, LIGHT.id]]);
  });

  it('test 7: with no stop, a press lives for bufferTicks and not longer', () => {
    // The heavy normal hits nothing, so it has no cancel. The fighter is free on the tick after its end.
    const far = (keys: readonly Key[]): Sim => new Sim(60000).play(90, [[PLAYER, [press(HEAVY, 0), ...keys]]]);
    const free = only(far([]).all('move_ended')[0], 'end of the move').time + 1;
    expect(far([press(LIGHT, free - bufferTicks)]).all('move_started').map((e) => [e.time, e.detail.moveId])).toEqual([[0, HEAVY.id], [free, LIGHT.id]]);
    const late = far([press(LIGHT, free - bufferTicks - 1)]);
    expect(late.started()).toEqual([HEAVY.id]);
    expect(late.all('hit')).toEqual([]);
    expect(late.at(PLAYER).input.stopTicks).toBe(0);
  });

  it('test 8: two runs with the same inputs give the same hash', () => {
    const hit = hitStep(HEAVY);
    const chain = (): Sim => near([press(HEAVY, 0), ...special(SPECIAL, hit + 2)]);
    const frozen = (): Sim => freeze([press(LIGHT, 1)]).sim;
    for (const run of [chain, frozen]) {
      const [one, two] = [withHashes(run), withHashes(run)];
      expect(one.at(PLAYER).input.stopTicks).toBeGreaterThan(0);
      expect(one.hashes).toEqual(two.hashes);
      expect(one.events).toEqual(two.events);
    }
  });
});
