// The plane change: its 17 ticks, its way in depth and its events (docs/CONTRACT.md, "The plane change").
// Its limits are in core-plane-limits.test.ts. Each test plays through `step`.
import { describe, expect, it } from 'vitest';
import type { Button } from '../src/content/schema.ts';
import {
  BUTTON_ORDER, createGame, DUMMY, makeContext, PLAYER, step,
  type Command, type FighterState, type GameEvent, type GameState, type Sign, type StepContext,
} from '../src/core/index.ts';
import { loadContext } from './helpers/context.ts';
import { testBundle, testContext, testRules } from './helpers/bundle.ts';
import { refuseFloats } from './helpers/state-check.ts';

const ctx = testContext();
const FAR_X = 100000; // A place for the other fighter where it touches nobody.

interface Held {
  readonly x?: Sign;
  readonly z?: Sign;
  readonly buttons?: readonly Button[];
}

function inputOf(fighter: number, { x = 0, z = 0, buttons = [] }: Held): Command {
  return { kind: 'input', fighter, x, z, buttons: buttons.reduce((m, b) => m | (1 << BUTTON_ORDER.indexOf(b)), 0) };
}

/** Ticks count from 1. `trace[n]` is the player after the tick n, and `trace[0]` is the player at the start. */
class Sim {
  state: GameState;
  readonly events: GameEvent[] = [];
  readonly trace: FighterState[] = [];

  constructor(readonly context: StepContext = ctx, playerFighter = 'fox') {
    this.state = createGame({ seed: 1, playerFighter, dummyControl: 'player' }, context);
    this.other.pos.x = FAR_X;
    this.trace.push(this.player);
  }

  get player(): FighterState {
    return this.state.fighters[PLAYER]!;
  }

  get other(): FighterState {
    return this.state.fighters[DUMMY]!;
  }

  /** One tick with these commands. */
  send(...commands: Command[]): this {
    const result = step(this.state, commands, this.context);
    this.state = result.state;
    this.events.push(...result.events);
    this.trace.push(this.player);
    refuseFloats(this.state); // It refuses a float.
    return this;
  }

  /** `count` ticks with this held input of the player. */
  hold(held: Held, count = 1): this {
    for (let i = 0; i < count; i++) this.send(inputOf(PLAYER, held));
    return this;
  }

  /** The events of the plane change, with the number of their tick. */
  planeEvents(): [tick: number, name: string, detail: GameEvent['detail']][] {
    return this.events.filter((e) => e.name.startsWith('plane_')).map((e) => [e.time + 1, e.name, e.detail]);
  }

  named(name: GameEvent['name']): GameEvent[] {
    return this.events.filter((e) => e.name === name);
  }
}

describe('the 17 ticks of a plane change', () => {
  it('goes from the middle plane to the front plane with the times and the places of the design', () => {
    const sim = new Sim().hold({ buttons: ['plane-front'] }).hold({}, 17);
    expect(sim.trace.slice(1, 12).map((f) => f.pos.z)).toEqual([
      15000, 15000, 15000, 16250, 17500, 18750, 20000, 21250, 22500, 23750, 25000,
    ]);
    expect(sim.trace.slice(12).every((f) => f.pos.z === 25000)).toBe(true);
    expect(sim.trace.slice(1, 18).map((f) => [f.status, f.planeTo])).toEqual(Array(17).fill(['plane', 2]));
    expect(sim.trace[18]).toMatchObject({ status: 'neutral', planeTo: -1, vel: { x: 0, y: 0, z: 0 } });
    expect(sim.planeEvents()).toEqual([
      [1, 'plane_change_started', { fighter: PLAYER, from: 1, to: 2 }],
      [7, 'plane_changed', { fighter: PLAYER, from: 1, to: 2 }],
      [17, 'plane_change_ended', { fighter: PLAYER, plane: 2, reason: 'done' }],
    ]);
    expect(sim.named('status_changed').map((e) => [e.time + 1, e.detail.to])).toEqual([[1, 'plane'], [18, 'neutral']]);
  });

  it.each([[[]], [['guard']]] as Button[][][])('goes to the back plane from a free status with the held buttons %j', (held) => {
    const sim = new Sim().hold({ buttons: held });
    expect(sim.player.status).toBe(held.length > 0 ? 'guard' : 'neutral');
    sim.hold({ buttons: [...held, 'plane-back'] }).hold({ buttons: held }, 10);
    expect(sim.player).toMatchObject({ status: 'plane', planeTo: 0, pos: { z: 5000 } });
    expect(sim.planeEvents().map(([tick, name, detail]) => [tick, name, detail.from, detail.to])).toEqual([
      [2, 'plane_change_started', 1, 0], [8, 'plane_changed', 1, 0],
    ]);
  });

  it.each([
    [14000, 'plane-front', 1, 2, 25000], [16001, 'plane-back', 1, 0, 5000], [27000, 'plane-back', 2, 1, 15000], [2600, 'plane-front', 0, 1, 15000],
  ] as const)('arrives exactly from the z %i with %s', (z, button, from, to, end) => {
    const sim = new Sim();
    sim.player.pos.z = z;
    sim.hold({ buttons: [button] }).hold({}, 10);
    expect(sim.trace[3]?.pos.z).toBe(z);
    expect(sim.trace[10]?.pos.z).not.toBe(end);
    expect(sim.trace[11]?.pos.z).toBe(end);
    expect(sim.planeEvents()).toEqual([
      [1, 'plane_change_started', { fighter: PLAYER, from, to }], [7, 'plane_changed', { fighter: PLAYER, from, to }],
    ]);
  });

  it('arrives exactly with each fighter of the content', () => {
    const real = loadContext();
    for (const { id } of real.content.fighters) {
      const sim = new Sim(real, id).hold({ buttons: ['plane-back'] }).hold({}, 17).hold({ buttons: ['plane-front'] }).hold({}, 17)
        .hold({ buttons: ['plane-front'] }).hold({}, 17);
      expect([11, 29, 47].map((tick) => sim.trace[tick]?.pos.z), id).toEqual([5000, 15000, 25000]);
    }
  });

  it('takes its times from the rules', () => {
    const rules = testRules();
    rules.planes.change = { startupTicks: 2, travelTicks: 5, recoveryTicks: 4 };
    const sim = new Sim(makeContext(testBundle({ rules }))).hold({ buttons: ['plane-front'] }).hold({}, 11);
    expect(sim.trace.slice(1, 9).map((f) => f.pos.z)).toEqual([15000, 15000, 17000, 19000, 21000, 23000, 25000, 25000]);
    expect(sim.planeEvents().map(([tick, name]) => [tick, name])).toEqual([
      [1, 'plane_change_started'], [5, 'plane_changed'], [11, 'plane_change_ended'],
    ]);
    expect(sim.trace.map((f) => f.status)).toEqual(['neutral', ...Array<string>(11).fill('plane'), 'neutral']);
  });
});

describe('the inputs in a plane change', () => {
  it('does not walk or turn with the stick, and does both on tick 18', () => {
    // The stick is at Down in the change, because Up is a jump press (tests/core-up-jump.test.ts). It leaves Down on tick 18,
    // because a crouching fighter does not walk (tests/core-crouch.test.ts).
    const sim = new Sim().hold({ x: -1, z: 1, buttons: ['plane-front'] }).hold({ x: -1, z: 1 }, 16);
    const start = sim.trace[0]!;
    expect(sim.trace.every((f) => f.pos.x === start.pos.x && f.facing === start.facing)).toBe(true);
    expect(sim.player.pos.z).toBe(25000);
    sim.hold({ x: -1 });
    expect(sim.player).toMatchObject({ status: 'neutral', facing: -1, pos: { x: start.pos.x - 400, z: 25000 } });
  });

  it('gives no guard for a held guard button before tick 18', () => {
    const sim = new Sim().hold({ buttons: ['guard'] }).hold({ buttons: ['guard', 'plane-front'] }).hold({ buttons: ['guard'] }, 16);
    expect(sim.trace.slice(2).every((f) => f.status === 'plane')).toBe(true);
    expect(sim.hold({ buttons: ['guard'] }).player.status).toBe('guard');
  });

  it('does not guard a hit with the guard button held', () => {
    const sim = strike(['guard']);
    expect(sim.named('guarded')).toEqual([]);
    expect(sim.named('hit')).toHaveLength(1);
  });

  it('starts a second change on tick 18 from a press on tick 14', () => {
    const sim = new Sim().hold({ buttons: ['plane-front'] }).hold({}, 12).hold({ buttons: ['plane-back'] }).hold({}, 21);
    expect(sim.trace.slice(1).every((f, i) => f.status === (i < 34 ? 'plane' : 'neutral'))).toBe(true);
    expect(sim.planeEvents().filter(([, name]) => name !== 'plane_changed')).toEqual([
      [1, 'plane_change_started', { fighter: PLAYER, from: 1, to: 2 }],
      [17, 'plane_change_ended', { fighter: PLAYER, plane: 2, reason: 'done' }],
      [18, 'plane_change_started', { fighter: PLAYER, from: 2, to: 1 }],
      [34, 'plane_change_ended', { fighter: PLAYER, plane: 1, reason: 'done' }],
    ]);
    expect(sim.player.pos.z).toBe(15000);
  });

  it('starts one change for a button that stays held', () => {
    const sim = new Sim().hold({ buttons: ['plane-back'] }, 40);
    expect(sim.named('plane_change_started')).toHaveLength(1);
  });

  it('jumps on tick 18 from a press on tick 14, and never from a press on tick 5', () => {
    const early = new Sim().hold({ buttons: ['plane-front'] }).hold({}, 3).hold({ buttons: ['jump'] }).hold({}, 20);
    expect(early.named('jumped')).toEqual([]);
    const late = new Sim().hold({ buttons: ['plane-front'] }).hold({}, 12).hold({ buttons: ['jump'] }).hold({}, 6);
    expect(late.named('jumped').map((e) => e.time + 1)).toEqual([18]);
  });
});

/** The other fighter hits the player on tick 5 of a plane change, with a jab from the old plane. */
function strike(held: readonly Button[] = []): Sim {
  const sim = new Sim().hold({ buttons: held });
  sim.other.pos.x = sim.player.pos.x + 6000;
  sim.send(inputOf(PLAYER, { buttons: [...held, 'plane-front'] }), inputOf(DUMMY, { buttons: ['lp'] }));
  return sim.hold({ buttons: held }, 4);
}

describe('the end of a plane change from outside', () => {
  // Each tick of the change is in core-plane-hits.test.ts.
  it('ends with a hit, and the fighter goes back to the plane that it left', () => {
    const sim = strike();
    expect(sim.named('hit').map((e) => [e.time, e.detail.target])).toEqual([[5, PLAYER]]);
    expect(sim.trace.at(-2)?.pos.z).toBe(16250);
    expect(sim.player).toMatchObject({ status: 'hitstun', planeTo: -1, pos: { z: 15000 } });
    sim.hold({});
    expect(sim.player.hitStop).toBeGreaterThan(0);
    expect(sim.player.planeTo).toBe(-1);
    sim.hold({}, 40);
    expect(sim.player).toMatchObject({ status: 'neutral', planeTo: -1, pos: { z: 15000 } });
    expect(sim.named('plane_changed')).toEqual([]);
  });

  it.each([2, 8, 14])('puts the fighter on the start plane with a reset after tick %i', (ticks) => {
    const sim = new Sim().hold({ buttons: ['plane-front'] }).hold({}, ticks - 1);
    sim.send({ kind: 'training-reset', dummyPlace: 'center' });
    expect(sim.player).toMatchObject({ status: 'neutral', planeTo: -1, pos: { z: 15000 }, vel: { x: 0, y: 0, z: 0 } });
    const events = sim.planeEvents().length;
    sim.hold({}, 20);
    expect(sim.player).toMatchObject({ status: 'neutral', planeTo: -1, pos: { z: 15000 } });
    expect(sim.planeEvents()).toHaveLength(events);
  });
});
