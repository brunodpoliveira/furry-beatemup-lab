// Up on the stick is the jump. The tests play real inputs through `step`, with the small test bundle.
import { describe, expect, it } from 'vitest';
import type { Button } from '../src/content/schema.ts';
import {
  BUTTON_ORDER, createGame, DUMMY, flightOf, freshPresses, makeContext, PLAYER, step,
  type Facing, type FighterState, type GameEvent, type GameState, type Sign, type StepContext,
} from '../src/core/index.ts';
import { buffBundle, circleBundle, testContext } from './helpers/bundle.ts';
import { refuseFloats } from './helpers/state-check.ts';

const ctx = testContext();
const { input, movement } = ctx.content.rules;
const STUN = 30;

const mask = (buttons: readonly Button[]): number => buttons.reduce((m, b) => m | (1 << BUTTON_ORDER.indexOf(b)), 0);

/** The player looks to `facing`, and the dummy stands `gap` in front of it. */
class Sim {
  state: GameState;
  readonly events: GameEvent[] = [];
  readonly ctx: StepContext;

  constructor(options: { context?: StepContext; gap?: number; facing?: Facing } = {}) {
    const { context = ctx, gap = 45000, facing = 1 } = options;
    this.ctx = context;
    this.state = createGame({ seed: 1 }, context);
    this.f.pos.x = 60000;
    this.f.facing = facing;
    this.dummy.pos.x = 60000 + facing * gap;
  }

  get f(): FighterState {
    return this.state.fighters[PLAYER]!;
  }

  get dummy(): FighterState {
    return this.state.fighters[DUMMY]!;
  }

  /** Holds the stick and the buttons for `ticks` ticks. `x` is not relative to the facing. */
  hold(x: Sign, z: Sign, buttons: readonly Button[] = [], ticks = 1): this {
    for (let i = 0; i < ticks; i++) {
      const result = step(this.state, [{ kind: 'input', fighter: PLAYER, x, z, buttons: mask(buttons) }], this.ctx);
      this.state = result.state;
      this.events.push(...result.events);
      refuseFloats(this.state); // It refuses a float.
    }
    return this;
  }

  up(ticks = 1): this {
    return this.hold(0, -1, [], ticks);
  }

  rest(ticks = 1): this {
    return this.hold(0, 0, [], ticks);
  }

  stun(ticks = STUN): this {
    Object.assign(this.f, { status: 'hitstun', ticksLeft: ticks });
    return this;
  }

  /** [kind, tick] of each jump of the player. */
  get jumps(): [unknown, number][] {
    return this.events.filter((e) => e.name === 'jumped' && e.detail.fighter === PLAYER).map((e) => [e.detail.kind, e.time]);
  }

  get kinds(): unknown[] {
    return this.jumps.map(([kind]) => kind);
  }
}

describe('a push of the stick to Up', () => {
  it('makes one jump press, and a free fighter on the ground jumps on that tick', () => {
    const sim = new Sim().rest(3).up();
    expect(sim.jumps).toEqual([['ground', 3]]);
    expect(sim.f).toMatchObject({ status: 'air', grounded: false, vel: { x: 0 } });
    expect(sim.f.input.presses).toEqual([{ button: 'jump', tick: 3, used: true, stopTicks: 0 }]);
  });

  it.each([1, -1] as const)('with left or right, gives the same jump as the jump key to that side, facing %i', (facing) => {
    for (const x of [1, 0, -1] as const) {
      const stick = new Sim({ facing }).hold(x, -1);
      const key = new Sim({ facing }).hold(x, 0, ['jump']);
      expect(stick.f.vel.x).toBe(x * movement.jumpSpeedX);
      expect([stick.f.pos, stick.f.vel, stick.f.facing, stick.jumps]).toEqual([key.f.pos, key.f.vel, key.f.facing, key.jumps]);
    }
  });

  it('from a walk and with a diagonal: a change of x alone makes no new press', () => {
    const sim = new Sim().hold(1, 0, [], 5).hold(1, -1).hold(0, -1).hold(-1, -1);
    expect(sim.f.input.presses).toHaveLength(1);
    expect(sim.kinds).toEqual(['ground']);
  });

  it('makes no press and no jump with the guard button held, also after the guard button goes up', () => {
    const sim = new Sim().hold(0, 0, ['guard']).hold(0, -1, ['guard'], 10);
    expect(sim.f).toMatchObject({ status: 'guard', grounded: true });
    sim.up(10);
    expect(sim.f.status).toBe('neutral');
    // The two buttons on one tick, and then a new push with no guard button.
    expect(new Sim().hold(0, -1, ['guard'], 10).jumps).toEqual([]);
    expect(sim.jumps).toEqual([]);
    expect(sim.rest().up().kinds).toEqual(['ground']);
  });

  it('jumps when the guard button goes up on the tick of the push', () => {
    expect(new Sim().hold(0, 0, ['guard'], 3).up().kinds).toEqual(['ground']);
  });

  it('together with the jump key on one tick makes one press', () => {
    const sim = new Sim().hold(0, -1, ['jump'], 80);
    expect(sim.f.grounded).toBe(true);
    expect(sim.kinds).toEqual(['ground']);
  });

  it('loses against an attack button on the same tick, and the jump comes after the move', () => {
    const sim = new Sim().hold(0, -1, ['lp']);
    expect([sim.f.move?.moveId, sim.jumps]).toEqual(['t-jab', []]);
    sim.up(20);
    expect(sim.kinds).toEqual(['ground']);
  });

  it('jumps on tick 18 of a plane change', () => {
    const sim = new Sim().hold(0, 0, ['plane-front']).up(17);
    expect(sim.jumps).toEqual([['ground', 17]]);
  });
});

describe('the full turn', () => {
  const context = makeContext(circleBundle());
  const turn = [[1, 0], [0, 1], [-1, 0], [0, -1]] as const;

  it('gives its move and no jump with the guard button held', () => {
    const sim = new Sim({ context });
    for (const [x, z] of turn) sim.hold(x, z, ['guard'], 2);
    sim.hold(0, -1, ['guard', 'mk']);
    expect([sim.f.move?.moveId, sim.jumps]).toEqual(['c-whirl', []]);
  });

  it('jumps at Up with no guard button', () => {
    const sim = new Sim({ context });
    for (const [x, z] of turn) sim.hold(x, z, [], 2);
    expect(sim.kinds).toEqual(['ground']);
  });
});

describe('Up in a flight', () => {
  const context = makeContext(buffBundle());
  const flying = (): Sim => {
    const sim = new Sim({ context });
    Object.assign(sim.f, { status: 'air', grounded: false, buff: { move: context.content.moves.findIndex((m) => m.id === 'b-soar'), ticksLeft: 60, style: -1 } });
    sim.f.pos.y = 8000;
    return sim.rest();
  };

  it('makes no press: the fighter goes up, and the flight does not end', () => {
    const sim = flying().up(10);
    expect(sim.f.input.presses).toEqual([]);
    expect(sim.f.pos.y).toBe(8000 + 10 * flightOf(sim.f, context)!.speedY);
    expect(sim.events.filter((e) => e.name === 'buff_ended')).toEqual([]);
    expect(sim.jumps).toEqual([]);
  });

  it('gives no jump after the flight while the stick stays at Up, and a new push gives the air jump', () => {
    const sim = flying().up(62);
    expect(sim.f).toMatchObject({ buff: null, status: 'air' });
    expect(sim.jumps).toEqual([]);
    expect(sim.rest().up().kinds).toEqual(['air']);
  });

  it('the jump key still ends the flight, also with the stick at Up', () => {
    const sim = flying().up(3).hold(0, -1, ['jump']);
    expect(sim.events.filter((e) => e.name === 'buff_ended').map((e) => e.detail.reason)).toEqual(['input']);
    expect(sim.jumps).toEqual([]);
  });
});

describe('the life of the press', () => {
  /** The tick on which the fighter is free again. */
  const freeAt = (sim: Sim): number => sim.events.find((e) => e.name === 'status_changed' && e.detail.from === 'hitstun')!.time;

  it('stays in the buffer while the stick stays at Up, and goes when the stick leaves it', () => {
    const sim = new Sim().stun(100).up();
    for (let i = 0; i < 5 * input.bufferTicks; i++) expect(freshPresses(sim.up().f.input)).toEqual(['jump']);
    expect(freshPresses(sim.hold(1, -1, ['mk']).f.input)).toContain('jump'); // Up with right, and a button, are still Up.
    expect(freshPresses(sim.rest().f.input)).not.toContain('jump');
  });

  it('a short push stays for bufferTicks, as a press of the jump key', () => {
    const sim = new Sim().stun(100).up().rest(input.bufferTicks);
    expect(freshPresses(sim.f.input)).toEqual(['jump']);
    expect(sim.rest().f.input.presses).toEqual([]);
  });

  it('gives a jump on the first free tick after a hit stun of 30 ticks', () => {
    const sim = new Sim().stun().up(STUN + 5);
    expect(sim.jumps).toEqual([['ground', freeAt(sim)]]);
    expect(freeAt(sim)).toBeGreaterThanOrEqual(STUN - 1);
  });

  it('gives that jump also when so many buttons came in the hold that the push left the history', () => {
    const ticks = 2 * input.historySize;
    const sim = new Sim().stun(ticks);
    for (let i = 0; i < ticks; i++) sim.hold(0, -1, i % 2 ? ['mk'] : []);
    expect(sim.f.input.history.every((s) => s.tick > 0)).toBe(true);
    expect(sim.up(5).jumps).toEqual([['ground', freeAt(sim)]]);
  });

  it('a press of the jump key does not live longer in a hold of Up', () => {
    // The guard button is down at the push, so only the key makes a press.
    const sim = new Sim().stun().hold(0, -1, ['guard']).up(3).hold(0, -1, ['jump']).up(STUN + 5);
    expect(sim.f.status).toBe('neutral');
    expect(sim.jumps).toEqual([]);
  });

  it('a press that a jump used does not come back in a later stun', () => {
    const sim = new Sim().up(80);
    expect(sim.f.grounded).toBe(true);
    expect(sim.stun().up(STUN + 5).kinds).toEqual(['ground']);
  });
});

describe('one push, one jump', () => {
  it('a hold from the ground to the landing gives one jump, and no air jump', () => {
    const sim = new Sim().up(120);
    expect(sim.f).toMatchObject({ status: 'neutral', grounded: true });
    expect(sim.kinds).toEqual(['ground']);
    expect(sim.events.filter((e) => e.name === 'landed')).toHaveLength(1);
  });

  it('a new push in the air gives the air jump to the side of the stick', () => {
    const sim = new Sim().up(10).rest(2).hold(-1, -1);
    expect(sim.jumps).toEqual([['ground', 0], ['air', 12]]);
    expect(sim.f.vel.x).toBe(-movement.jumpSpeedX);
    // No jump is left, so a push that ends before the landing gives nothing.
    expect(sim.rest(2).up(2).rest(100).kinds).toEqual(['ground', 'air']);
  });
});

describe.each([1, -1] as const)('the jump cancel of a launcher, facing %i', (facing) => {
  /** The launcher, up to the tick before the first one that can take the cancel. */
  const launch = (z: Sign): Sim => {
    const sim = new Sim({ facing, gap: 5500 }).hold(facing, 0, ['hp']);
    for (let i = 0; (sim.f.move?.frame ?? 0) < 14 || sim.f.hitStop > 0; i++) {
      if (i > 100) throw new Error('the cancel did not come');
      expect(sim.jumps).toEqual([]);
      sim.hold(0, z);
    }
    return sim;
  };

  it('a held Up gives the follow jump on the first tick of the window, as the jump key does', () => {
    const [stick, key] = [launch(-1).up(), launch(0).hold(0, 0, ['jump'])];
    expect(stick.kinds).toEqual(['follow']);
    expect([stick.jumps, stick.f.pos, stick.f.vel]).toEqual([key.jumps, key.f.pos, key.f.vel]);
  });

  it('a new push in the window gives the follow jump on its tick', () => {
    const sim = launch(0).rest(3);
    const { tick } = sim.state;
    expect(sim.up().jumps).toEqual([['follow', tick]]);
  });
});
