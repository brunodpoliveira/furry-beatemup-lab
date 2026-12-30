// The startup of a jump from the ground. Each test has 4 ticks of startup, as the rules of the content. The test bundle has 0.
// The tests play real inputs through `step`, with the small test bundle.
import { describe, expect, it } from 'vitest';
import type { Button, ContentBundle } from '../src/content/schema.ts';
import {
  BUTTON_ORDER, createGame, DUMMY, makeContext, PLAYER, step,
  type Command, type Facing, type FighterState, type GameConfig, type GameEvent, type GameState, type Sign, type StepContext,
} from '../src/core/index.ts';
import { circleBundle, hyperBundle, planBundle, testBundle } from './helpers/bundle.ts';
import { refuseFloats } from './helpers/state-check.ts';

const START = 4;

/** The bundle with a jump startup of 4 ticks. */
function withStartup(bundle: ContentBundle): ContentBundle {
  return { ...bundle, rules: { ...bundle.rules, movement: { ...bundle.rules.movement, jumpStartTicks: START } } };
}

const ctx = makeContext(withStartup(testBundle()));
const { movement, training } = ctx.content.rules;

const mask = (buttons: readonly Button[]): number => buttons.reduce((m, b) => m | (1 << BUTTON_ORDER.indexOf(b)), 0);

interface Options {
  context?: StepContext;
  gap?: number;
  facing?: Facing;
  config?: Partial<GameConfig>;
}

/** The player looks to `facing`, and the dummy stands `gap` in front of it and looks at it. */
class Sim {
  state: GameState;
  readonly events: GameEvent[] = [];
  readonly ctx: StepContext;

  constructor({ context = ctx, gap = 45000, facing = 1, config = {} }: Options = {}) {
    this.ctx = context;
    this.state = createGame({ seed: 1, ...config }, context);
    this.f.pos.x = 60000;
    this.f.facing = facing;
    this.dummy.pos.x = 60000 + facing * gap;
    this.dummy.facing = facing === 1 ? -1 : 1;
  }

  get f(): FighterState {
    return this.state.fighters[PLAYER]!;
  }

  get dummy(): FighterState {
    return this.state.fighters[DUMMY]!;
  }

  run(...commands: Command[]): this {
    const result = step(this.state, commands, this.ctx);
    this.state = result.state;
    this.events.push(...result.events);
    refuseFloats(this.state); // It refuses a float.
    return this;
  }

  /** Holds the stick and the buttons for `ticks` ticks. `x` is not relative to the facing. */
  hold(x: Sign, z: Sign, buttons: readonly Button[] = [], ticks = 1): this {
    for (let i = 0; i < ticks; i++) this.run({ kind: 'input', fighter: PLAYER, x, z, buttons: mask(buttons) });
    return this;
  }

  rest(ticks = 1): this {
    return this.hold(0, 0, [], ticks);
  }

  find(name: GameEvent['name'], fighter = PLAYER): GameEvent[] {
    return this.events.filter((e) => e.name === name && e.detail.fighter === fighter);
  }

  /** [kind, tick] of each jump of the player. */
  get jumps(): [unknown, number][] {
    return this.find('jumped').map((e) => [e.detail.kind, e.time]);
  }

  /** [move id, tick] of each move that the player started. */
  get moves(): [unknown, number][] {
    return this.find('move_started').map((e) => [e.detail.moveId, e.time]);
  }

  /** The statuses that the player got, in order. */
  get statuses(): unknown[] {
    return this.find('status_changed').map((e) => e.detail.to);
  }
}

/** The quarter circle forward, up to the tick before the jump press. */
const quarter = (options: Options = {}): Sim => {
  const { facing = 1 } = options;
  return new Sim(options).hold(0, 1).hold(facing, 1).hold(facing, 0);
};

describe('the startup', () => {
  it.each([['the jump key', 0, ['jump']], ['Up on the stick', -1, []]] as const)('comes from %s: 4 ticks on the ground, and the jump on tick 5', (_, z, buttons) => {
    const sim = new Sim().rest(3);
    for (let tick = 1; tick <= START; tick++) {
      sim.hold(0, z, buttons);
      expect(sim.f, `tick ${tick}`).toMatchObject({ status: 'jumpstart', grounded: true, pos: { y: 0 }, vel: { y: 0 } });
      expect(sim.jumps).toEqual([]);
    }
    sim.hold(0, z, buttons);
    expect(sim.jumps).toEqual([['ground', 3 + START]]);
    expect(sim.f).toMatchObject({ status: 'air', grounded: false, moveFromRun: 0 });
    expect(sim.f.pos.y).toBeGreaterThan(0);
    expect(sim.hold(0, z, buttons, 80).statuses).toEqual(['jumpstart', 'air', 'neutral']);
    expect(sim.jumps).toHaveLength(1);
  });

  it('starts from the crouch, the guard and the dash', () => {
    for (const sim of [new Sim().hold(0, 1), new Sim().rest().hold(0, 0, ['guard']), new Sim().hold(1, 0).rest().hold(1, 0)]) {
      expect(['crouch', 'guard', 'dash']).toContain(sim.f.status);
      const { tick } = sim.state;
      expect(sim.hold(0, 0, ['jump']).f.status).toBe('jumpstart');
      expect(sim.rest(START).jumps).toEqual([['ground', tick + START]]);
    }
  });

  it('gives the same jump as a jump with 0 ticks, 4 ticks later', () => {
    const [late, now] = [new Sim().hold(1, -1, [], 1 + START), new Sim({ context: makeContext(testBundle()) }).hold(1, -1)];
    expect([late.f.pos, late.f.vel]).toEqual([now.f.pos, now.f.vel]);
    expect(now.jumps).toEqual([['ground', 0]]);
    expect(now.statuses).toEqual(['air']);
  });
});

describe('the stick in the startup', () => {
  it.each([1, -1] as const)('gives the direction on tick 5, facing %i', (facing) => {
    const other = facing === 1 ? -1 : 1;
    // Up with forward, and the stick goes to the other side on tick 3.
    const sim = new Sim({ facing }).hold(facing, -1, [], 2).hold(other, -1, [], 3);
    expect(sim.jumps).toEqual([['ground', START]]);
    expect(sim.f.vel.x).toBe(other * movement.jumpSpeedX);
    // Only the stick of tick 5 counts.
    expect(new Sim({ facing }).hold(facing, -1, [], START).hold(0, -1).f.vel.x).toBe(0);
    expect(new Sim({ facing }).hold(0, -1, [], START).hold(facing, -1).f.vel.x).toBe(facing * movement.jumpSpeedX);
  });

  it('does not change the speed along the stage, and does not turn the fighter', () => {
    const walk = new Sim().hold(1, 0, [], 5);
    const dash = new Sim().hold(1, 0).rest().hold(1, 0, [], 3);
    for (const [sim, speed] of [[walk, movement.walkSpeedX], [dash, movement.dashSpeed], [new Sim().rest(), 0]] as const) {
      const { x } = sim.f.pos;
      sim.hold(1, -1);
      for (let tick = 1; tick <= START; tick++) {
        expect(sim.f).toMatchObject({ status: 'jumpstart', facing: 1, vel: { x: speed }, pos: { x: x + tick * speed } });
        sim.hold(-1, -1);
      }
      expect(sim.f).toMatchObject({ status: 'air', facing: 1 });
      expect(sim.find('facing_changed')).toEqual([]);
    }
  });

  it('gives no crouch, no guard and no plane change', () => {
    for (const [z, buttons] of [[1, []], [0, ['guard']], [0, ['plane-back']]] as const) {
      const sim = new Sim().hold(0, 0, ['jump']);
      for (let tick = 2; tick <= START; tick++) expect(sim.hold(0, z, buttons).f.status).toBe('jumpstart');
      expect(sim.hold(0, z, buttons).statuses).toEqual(['jumpstart', 'air']);
    }
  });
});

describe('a press in the startup', () => {
  it.each([1, -1] as const)('of a special starts it on each of the 4 ticks, and no jump comes, facing %i', (facing) => {
    for (let tick = 1; tick <= START; tick++) {
      const sim = quarter({ facing }).hold(facing, -1, [], tick - 1);
      expect(sim.f.status).toBe(tick === 1 ? 'neutral' : 'jumpstart');
      const now = sim.state.tick;
      sim.hold(facing, -1, ['lp']);
      expect(sim.f).toMatchObject({ status: 'move', grounded: true, facing, vel: { x: 0 } });
      expect(sim.moves).toEqual([['t-shot', now]]);
      if (tick === 1) continue; // Then the jump press is still in the buffer, as with 0 ticks.
      expect(sim.hold(facing, -1, [], 60).jumps).toEqual([]);
    }
  });

  it('of a special on tick 5 comes too late: the fighter leaves the ground', () => {
    const sim = quarter().hold(1, -1, [], START).hold(1, -1, ['lp']);
    expect([sim.jumps.length, sim.moves]).toEqual([1, []]);
  });

  it('of a hyper starts it, also with the second button on a later tick', () => {
    const context = makeContext(withStartup(hyperBundle()));
    const config = { playerMeter: 1000 };
    expect(quarter({ context, config }).hold(1, -1).hold(1, -1, ['lp', 'mp']).f.move?.moveId).toBe('h-strike');
    const sim = quarter({ context, config }).hold(1, -1).hold(1, -1, ['lp']).hold(1, -1, ['lp', 'mp']);
    expect(sim.moves.map(([id]) => id)).toEqual(['t-shot', 'h-strike']);
    expect(sim.hold(1, -1, [], 100).jumps).toEqual([]);
  });

  it('of a grab with a full turn that ends at Up starts it, 3 ticks after the push', () => {
    const sim = new Sim({ context: makeContext(withStartup(circleBundle())) });
    for (const [x, z] of [[1, 0], [0, 1], [-1, 0]] as const) sim.hold(x, z, [], 2);
    sim.hold(0, -1, [], 3);
    expect(sim.f.status).toBe('jumpstart');
    expect(sim.hold(0, -1, ['mp']).f.move?.moveId).toBe('c-drop');
    expect(sim.hold(0, -1, [], 60).jumps).toEqual([]);
  });

  it.each([['special', ['mp', 'hp'], 't-rise'], ['hyper', ['mk', 'hk'], 't-beam']] as const)('of the easy chord %s starts the move of its slot up', (_, buttons, id) => {
    const bundle = withStartup(testBundle());
    const easy = { special: { neutral: 't-shot', up: 't-rise' }, hyper: { neutral: 't-beam' }, auto: [] };
    const context = makeContext({ ...bundle, styles: bundle.styles.map((s) => ({ ...s, easy: { ground: easy, air: { special: {}, hyper: {}, auto: [] } } })) });
    const config = { playerInputMode: 'easy', playerMeter: 1000 } as const;
    const sim = new Sim({ context, config }).hold(0, -1, [], 3).hold(0, -1, buttons);
    expect(sim.f.move?.moveId).toBe(id);
    expect(sim.find('jumped')).toEqual([]);
    // The two buttons can come on two ticks.
    const late = new Sim({ context, config }).hold(0, -1).hold(0, -1, [buttons[0]]).hold(0, -1, buttons);
    expect(late.moves).toEqual([[id, 2]]);
    // In the manual mode, the same buttons wait.
    expect(new Sim({ context }).hold(0, -1, [], 3).hold(0, -1, buttons).f.status).toBe('jumpstart');
  });

  it('of a normal waits, and the air normal starts after tick 5', () => {
    for (let tick = 2; tick <= START; tick++) {
      const sim = new Sim().hold(0, -1, [], tick - 1).hold(0, -1, ['lp']).hold(0, -1, [], START + 1 - tick);
      expect(sim.moves).toEqual([]);
      expect(sim.jumps).toEqual([['ground', START]]);
      expect(sim.hold(0, -1).moves).toEqual([['t-air', START + 1]]); // Tick 6: the core selects a move before it moves a fighter.
    }
  });

  it('of a command move or a throw starts nothing on the ground', () => {
    for (const buttons of [['hp'], ['lp', 'lk']] as const) {
      const sim = new Sim().hold(1, -1).hold(1, 0, buttons).hold(1, 0, [], START - 2);
      expect([sim.f.status, sim.moves]).toEqual(['jumpstart', []]);
    }
  });

  it('of a normal on the tick of the jump press starts its ground move', () => {
    expect(new Sim().hold(0, -1, ['lp']).moves).toEqual([['t-jab', 0]]);
  });
});

describe('an attack on a fighter in the startup', () => {
  /** The dummy attacks on tick 0. The player pushes Up on tick `jumpAt`, or never. */
  function attacked(buttons: readonly Button[], jumpAt: number): Sim {
    const sim = new Sim({ gap: 6000, config: { dummyControl: 'player' } });
    for (let tick = 0; tick < 12; tick++) {
      sim.run(
        { kind: 'input', fighter: PLAYER, x: 0, z: tick >= jumpAt ? -1 : 0, buttons: 0 },
        { kind: 'input', fighter: DUMMY, x: 0, z: 0, buttons: tick === 0 ? mask(buttons) : 0 },
      );
    }
    return sim;
  }

  it('gives the hit and the hit stun of a standing fighter, and no jump comes', () => {
    const [stands, jumps] = [attacked(['lp'], Infinity), attacked(['lp'], 2)];
    const hitOf = (sim: Sim): GameEvent[] => sim.events.filter((e) => e.name === 'hit');
    expect(hitOf(stands)).toHaveLength(1);
    expect(hitOf(jumps)).toEqual(hitOf(stands));
    expect(jumps.statuses).toEqual(['jumpstart', 'hitstun']);
    expect([jumps.f.ticksLeft, jumps.f.pos, jumps.f.vel]).toEqual([stands.f.ticksLeft, stands.f.pos, stands.f.vel]);
    // The stick stays at Up, but the jump used that push.
    expect(jumps.hold(0, -1, [], 60).jumps).toEqual([]);
    expect(jumps.f.status).toBe('neutral');
  });

  it('can be a throw', () => {
    const sim = attacked(['lp', 'lk'], 3);
    expect(sim.statuses).toEqual(['jumpstart', 'thrown']);
    expect(sim.jumps).toEqual([]);
  });
});

describe('a jump with no startup', () => {
  /** The launcher hits. The player stands on the first tick that can take the jump cancel. */
  const launch = (context = ctx): Sim => {
    const sim = new Sim({ context, gap: 5500 }).hold(1, 0, ['hp']);
    for (let i = 0; (sim.f.move?.frame ?? 0) < 14 || sim.f.hitStop > 0; i++) {
      if (i > 100) throw new Error('the cancel did not come');
      sim.rest();
    }
    return sim;
  };

  it('is the follow jump: it comes on the tick of the press', () => {
    const sim = launch();
    const { tick } = sim.state;
    expect(sim.hold(0, -1).jumps).toEqual([['follow', tick]]);
    expect(sim.statuses).toEqual(['move', 'air']);
  });

  it('is each other jump cancel', () => {
    const bundle = withStartup(testBundle());
    const { rules } = bundle;
    const followJump = { ...rules.movement.followJump, ticks: 0 };
    const sim = launch(makeContext({ ...bundle, rules: { ...rules, movement: { ...rules.movement, followJump } } }));
    const { tick } = sim.state;
    expect(sim.hold(0, -1).jumps).toEqual([['ground', tick]]);
  });

  it('is the air jump: it comes on the tick of the press', () => {
    const sim = new Sim().hold(0, -1, [], START + 1).rest(10);
    const { tick } = sim.state;
    expect(sim.hold(-1, -1).jumps).toEqual([['ground', START], ['air', tick]]);
    expect(sim.f.vel.x).toBe(-movement.jumpSpeedX);
  });
});

describe('a jump from a run', () => {
  const context = makeContext(withStartup(planBundle()));
  const { jumpSpeedX } = context.fighterById.get('fox')!.movement!.run!;
  const running = (facing: Facing): Sim => new Sim({ context, facing }).hold(facing, 0).rest().hold(facing, 0, [], 10);

  it.each([1, -1] as const)('keeps the speed of the run for 4 ticks and its longer reach after them, facing %i', (facing) => {
    const sim = running(facing);
    const { tick } = sim.state;
    for (let i = 0; i < START; i++) expect(sim.hold(facing, -1).f).toMatchObject({ status: 'jumpstart', vel: { x: facing * movement.dashSpeed } });
    sim.hold(facing, -1);
    expect(sim.jumps).toEqual([['run', tick + START]]);
    expect(sim.f).toMatchObject({ vel: { x: facing * jumpSpeedX }, moveFromRun: 0 });
  });

  it('is a normal jump to the side of the stick when the stick is not forward on tick 5', () => {
    for (const x of [0, -1] as const) {
      const sim = running(1).hold(1, -1, [], START).hold(x, -1);
      expect(sim.jumps.map(([kind]) => kind)).toEqual(['ground']);
      expect(sim.f.vel.x).toBe(x * movement.jumpSpeedX);
    }
  });
});

describe('the dummy of the mode jump', () => {
  it('has the same startup for each jump', () => {
    const sim = new Sim().run({ kind: 'set-dummy-mode', mode: 'jump' });
    for (let i = 0; i < 160; i++) sim.run();
    const statuses = sim.find('status_changed', DUMMY);
    const [starts, jumps, lands] = ['jumpstart', 'air', 'neutral'].map((to) => statuses.filter((e) => e.detail.to === to).map((e) => e.time));
    expect(starts![0]).toBe(training.dummyJumpGapTicks);
    expect(jumps!.length).toBeGreaterThanOrEqual(2);
    expect(jumps).toEqual(starts!.slice(0, jumps!.length).map((t) => t + START));
    expect(sim.find('jumped', DUMMY).map((e) => [e.time, e.detail.vx])).toEqual(jumps!.map((t) => [t, 0]));
    expect(starts![1]! - lands![0]!).toBe(training.dummyJumpGapTicks);
  });
});
