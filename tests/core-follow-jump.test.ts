// The follow jump does not pass its target (GDD, section 5). From `followJump.gapTmm` on, the fighter goes beside the target.
// The first blocks use the small test bundle. The last block plays the auto combo of each style with the real content.
import { describe, expect, it } from 'vitest';
import type { Box, Button, Move } from '../src/content/schema.ts';
import {
  BUTTON_ORDER, createGame, DUMMY, hashState, PLAYER, pushBox, step,
  type Command, type Facing, type FighterState, type GameEvent, type GameState, type Sign, type StepContext,
} from '../src/core/index.ts';
import { loadContext } from './helpers/context.ts';
import { testContext, testFighter, testHit, testMove, testMoves, testRules } from './helpers/bundle.ts';

const OFF = { followTicks: 0, followSpeedX: 0, followStopX: 0 };
const LAUNCH_X = 300;
const SIDES = [1, -1] as const;

const airMove = (change: Partial<Move>): Move => testMove({ stance: 'air', chainStep: null, startup: 2, active: 2, recovery: 2, endsOnLanding: true, cancels: [], hits: [], ...change });
const reach: Box = { x: -2000, y: -9000, w: 12000, h: 30000, reach: 0 };

/** The launcher of the bundle with the x speed of the real launchers, and one air move for each thing that ends the rule. */
const MOVES: Move[] = [
  ...testMoves().filter((m) => m.stance === 'ground')
    .map((m) => (m.id === 't-upper' ? { ...m, hits: m.hits.map((h) => ({ ...h, launch: { vx: LAUNCH_X, vy: 1300 } })) } : m)),
  airMove({ id: 'f-hit', input: { motion: 'none', buttons: ['lp'] }, hits: [testHit({ fromFrame: 3, toFrame: 4, box: reach })] }),
  airMove({
    id: 'f-spike', strength: 'heavy', input: { motion: 'none', buttons: ['hp'] },
    hits: [testHit({ fromFrame: 3, toFrame: 4, box: reach, spike: { speedDown: 1500, vx: 40, bounceSpeed: 1500 } })],
  }),
  airMove({
    id: 'f-fly', type: 'self', group: 'special', strength: 'special', input: { motion: 'none', buttons: ['mk'] },
    buff: { on: 'active', ticks: 60, flight: { speedX: 420, speedY: 320, maxYTmm: 22000 } },
  }),
  airMove({
    id: 'f-swoop', type: 'self', group: 'special', strength: 'special', input: { motion: 'none', buttons: ['hk'] },
    selfMotion: [{ fromFrame: 2, toFrame: 3, vx: 700, vy: 0 }],
  }),
  // It needs two buttons, so it comes before the move of one of them.
  airMove({
    id: 'f-warp', type: 'self', group: 'special', strength: 'special', input: { motion: 'none', buttons: ['lp', 'lk'] },
    warp: { frame: 2, x: -3000, y: 1000, turn: false },
  }),
  airMove({
    id: 'f-grab', type: 'grab', group: 'special', strength: 'special', active: 1, input: { motion: 'none', buttons: ['lk'] },
    grab: {
      rangeTmm: 12000, height: { y: -9000, h: 30000 }, targets: 'air', damage: 50, holdTicks: 10, attackerWaits: true,
      pull: { ticks: 2, x: 5000, y: 0 }, slam: { vx: 100, speedDown: 1800, bounceSpeed: 1000 },
    },
  }),
  airMove({ id: 'f-miss',input: { motion: 'none', buttons: ['mp'] } }),
];
const fighters = [testFighter('fox', { movement: { airDash: { speed: 1100, backSpeed: 950, ticks: 9, max: 2 } } }), testFighter('dummy')];
const ctx = testContext({ moves: MOVES, fighters });
const { followJump } = ctx.content.rules.movement;
const { lengthTmm } = ctx.content.rules.room;

const mask = (buttons: readonly Button[]): number => buttons.reduce((m, b) => m | (1 << BUTTON_ORDER.indexOf(b)), 0);

interface Options {
  readonly context?: StepContext;
  readonly facing?: Facing;
  /** The place of the attacker in `state.fighters`. */
  readonly place?: 0 | 1;
}

/** The attacker plays real inputs through `step`. The target stands 5500 in front of it. */
class Sim {
  state: GameState;
  readonly events: GameEvent[] = [];
  readonly facing: Facing;
  private readonly place: 0 | 1;
  private readonly ctx: StepContext;

  constructor({ context = ctx, facing = 1, place = PLAYER }: Options = {}) {
    this.ctx = context;
    this.facing = facing;
    this.place = place;
    this.state = createGame({ seed: 1, playerFighter: 'fox', dummyFighter: 'fox', dummyControl: 'player' }, context);
    this.f.pos.x = 60000;
    this.f.facing = facing;
    this.target.pos.x = 60000 + facing * 5500;
    this.target.facing = facing === 1 ? -1 : 1;
  }

  get f(): FighterState {
    return this.state.fighters[this.place]!;
  }

  get target(): FighterState {
    return this.state.fighters[1 - this.place]!;
  }

  /** The distance to the target along the stage. Below 0: the attacker passed it. */
  get gap(): number {
    return this.facing * (this.target.pos.x - this.f.pos.x);
  }

  run(...commands: Command[]): void {
    const result = step(this.state, commands, this.ctx);
    this.state = result.state;
    this.events.push(...result.events);
  }

  tick(count = 1): void {
    for (let i = 0; i < count; i++) this.run();
  }

  hold(fwd: Sign, ...buttons: Button[]): void {
    this.run({ kind: 'input', fighter: this.place, x: (fwd * this.facing || 0) as Sign, z: 0, buttons: mask(buttons) });
  }

  until(done: () => boolean, what: string): this {
    for (let i = 0; !done(); i++) {
      if (i > 200) throw new Error(`${what} did not come`);
      this.tick();
    }
    return this;
  }

  /** The launcher, until `late` ticks after the first tick that can take the jump cancel. */
  launch(late = 0): this {
    this.hold(1, 'hp');
    this.hold(0);
    this.until(() => (this.f.move?.frame ?? 0) >= 14 && this.f.hitStop === 0, 'the jump cancel');
    this.tick(late);
    return this;
  }

  /** The follow jump, and its first tick. */
  jump(): this {
    this.hold(0, 'jump');
    expect(this.events.filter((e) => e.name === 'jumped').map((e) => e.detail.kind)).toEqual(['follow']);
    return this;
  }

  /** Until the attacker goes beside its target. */
  beside(): this {
    return this.until(() => this.gap <= followJump.gapTmm, 'the target');
  }

  follow(): Pick<FighterState, 'followTicks' | 'followSpeedX' | 'followStopX'> {
    const { followTicks, followSpeedX, followStopX } = this.f;
    return { followTicks, followSpeedX, followStopX };
  }
}

describe('beside the target', () => {
  it.each(SIDES)('from the gap of the rules on, the fighter has the x speed of the target, facing %i', (facing) => {
    const sim = new Sim({ facing }).launch().jump();
    while (sim.gap > followJump.gapTmm) {
      expect(sim.f.vel.x * facing).toBeGreaterThan(LAUNCH_X);
      sim.tick();
    }
    const { gap } = sim;
    let ticks = 0;
    for (; !sim.target.grounded; ticks++) {
      expect(sim.f.vel.x).toBe(facing * LAUNCH_X);
      expect(sim.gap).toBe(gap);
      sim.tick();
    }
    expect(ticks).toBeGreaterThan(10);
    expect(() => hashState(sim.state)).not.toThrow();
  });

  it.each(SIDES)('the fighter stops when the target lands first, and it never passes it, facing %i', (facing) => {
    for (let late = 0; late <= 20; late++) {
      const sim = new Sim({ facing }).launch(late).jump();
      let landedFirst = 0;
      while (!sim.f.grounded) {
        if (sim.target.grounded) landedFirst += 1;
        expect(sim.gap, `${late} ticks late`).toBeGreaterThan(followJump.gapTmm - followJump.maxSpeedX);
        sim.tick();
      }
      expect(landedFirst).toBeGreaterThan(0);
      expect(sim.f.facing * (sim.target.pos.x - sim.f.pos.x)).toBeGreaterThan(0);
    }
  });

  it('a move that hits nothing keeps the rule', () => {
    const sim = new Sim().launch().jump();
    sim.hold(0, 'mp');
    sim.beside();
    expect(sim.f.vel.x).toBe(LAUNCH_X);
  });

  it.each(SIDES)('is the same in each place of state.fighters, facing %i', (facing) => {
    const path = (place: 0 | 1): unknown[] => {
      const sim = new Sim({ facing, place }).launch(3).jump();
      return Array.from({ length: 60 }, () => {
        sim.tick();
        return [sim.f.pos, sim.f.vel, sim.f.status, sim.follow(), sim.target.pos];
      });
    };
    expect(path(1)).toEqual(path(0));
  });

  it('off: with 0 ticks, the jump is a normal jump with no rule', () => {
    const rules = testRules();
    rules.movement.followJump.ticks = 0;
    const sim = new Sim({ context: testContext({ rules, moves: MOVES, fighters }) }).launch();
    const { x } = sim.f.pos;
    sim.hold(0, 'jump');
    expect(sim.events.filter((e) => e.name === 'jumped').map((e) => e.detail.kind)).toEqual(['ground']);
    expect(sim.follow()).toEqual(OFF);
    sim.tick(30);
    expect(sim.f.pos.x).toBe(x + 31 * rules.movement.jumpSpeedX);
  });
});

describe('a target at a wall', () => {
  const BODIES = ['normal', 'large'] as const;
  const cases = SIDES.flatMap((facing) => BODIES.flatMap((body) => BODIES.map((targetBody) => ({ facing, body, targetBody }))));

  // 0: the target is at the wall at the start of the jump. Else it comes there in the jump, before or after the fighter is near.
  it.each(cases)('$facing: a $body fighter does not pass a $targetBody target', ({ facing, body, targetBody }) => {
    for (const toWall of [0, 100, 1000, 2500, 4000, 6000]) {
      const sim = new Sim({ facing }).launch();
      sim.f.bodyType = body;
      sim.target.bodyType = targetBody;
      const half = sim.target.pos.x - pushBox(sim.target, ctx).x0;
      const wall = facing === 1 ? lengthTmm - half : half;
      const move = wall - facing * toWall - sim.target.pos.x;
      sim.f.pos.x += move;
      sim.target.pos.x += move;
      sim.jump();
      let atWall = 0;
      while (!sim.f.grounded) {
        const at = `${toWall} to the wall`;
        expect(sim.gap, at).toBeGreaterThan(followJump.gapTmm - followJump.maxSpeedX);
        if (sim.target.pos.x === wall && sim.gap <= followJump.gapTmm) {
          atWall += 1;
          const { x } = sim.f.pos;
          sim.tick();
          // On the floor, the two bodies push each other apart.
          if (!sim.f.grounded) expect(sim.f.pos.x, at).toBe(x);
        } else {
          sim.tick();
        }
      }
      expect(atWall, `${toWall} to the wall`).toBeGreaterThan(5);
      expect(sim.target.pos.x).toBe(wall);
    }
  });
});

describe('the end of the rule', () => {
  /** The place of the fighter for the next ticks is its place plus its own speed: nothing of the rule is left. */
  function goesOn(sim: Sim): void {
    expect(sim.follow()).toEqual(OFF);
    sim.until(() => sim.f.hitStop === 0, 'the end of the hit stop');
    const { x } = sim.f.vel;
    for (let i = 0; i < 5 && !sim.f.grounded; i++) {
      const before = sim.f.pos.x;
      sim.tick();
      expect(sim.f.pos.x - before).toBe(x);
    }
  }

  // Each end comes one time before the fighter is beside the target, and one time after it.
  const starts = [['on the way to the target', false], ['beside the target', true]] as const;
  const start = (near: boolean): Sim => {
    const sim = new Sim().launch().jump();
    if (near) sim.beside();
    expect(sim.follow()).toMatchObject({ followSpeedX: LAUNCH_X });
    if (near) expect(sim.f.followTicks).toBe(0);
    else expect(sim.f.followTicks).toBeGreaterThan(5);
    sim.hold(0);
    return sim;
  };

  it.each(starts)('a hit in the air, %s', (_, near) => {
    const sim = start(near);
    sim.hold(0, 'lp');
    sim.until(() => sim.target.combo.hits === 2, 'the hit');
    expect(sim.f.hangTicks).toBeGreaterThan(0);
    expect(sim.f.vel.x).toBe(sim.target.vel.x);
    goesOn(sim);
  });

  it.each(starts)('a spike, %s', (_, near) => {
    const sim = start(near);
    sim.hold(0, 'hp');
    sim.until(() => sim.target.spikesTaken === 1, 'the spike');
    expect(sim.f.vel.x).toBe(0);
    goesOn(sim);
  });

  it.each(starts)('a dash in the air, %s', (_, near) => {
    const sim = start(near);
    for (const x of [1, 0, 1] as const) sim.hold(x);
    expect(sim.f).toMatchObject({ airDashesUsed: 1, vel: { x: 1100 } });
    goesOn(sim);
  });

  it.each(starts)('a double jump, %s', (_, near) => {
    const sim = start(near);
    sim.hold(-1, 'jump');
    expect(sim.f).toMatchObject({ airJumpsUsed: 1, vel: { x: -ctx.content.rules.movement.jumpSpeedX } });
    goesOn(sim);
  });

  it.each(starts)('a flight, %s', (_, near) => {
    const sim = start(near);
    sim.hold(0, 'mk');
    sim.until(() => sim.f.buff !== null, 'the flight');
    expect(sim.f.vel.x).toBe(0);
    goesOn(sim);
  });

  it.each(starts)('a self motion of an air move, %s', (_, near) => {
    const sim = start(near);
    sim.hold(0, 'hk');
    sim.until(() => sim.f.vel.x === 700, 'the self motion');
    goesOn(sim);
  });

  it.each(starts)('a grab, %s', (_, near) => {
    const sim = start(near);
    sim.hold(0, 'lk');
    sim.until(() => sim.target.status === 'thrown', 'the grab');
    expect(sim.f.vel.x).toBe(0);
    goesOn(sim);
  });

  it.each(starts)('a warp, %s', (_, near) => {
    const sim = start(near);
    sim.hold(0, 'lp', 'lk');
    sim.until(() => sim.events.some((e) => e.name === 'warped'), 'the warp');
    expect(sim.f.vel.x).toBe(0);
    goesOn(sim);
  });

  it('not a hit that the armor of the fighter takes', () => {
    const sim = start(true);
    sim.f.bodyType = 'large';
    Object.assign(sim.target, { status: 'air', hitStop: 0 });
    sim.run({ kind: 'input', fighter: DUMMY, x: 0, z: 0, buttons: mask(['lp']) });
    sim.until(() => sim.events.some((e) => e.name === 'hit' && e.detail.armor === true), 'the armored hit');
    expect(sim.f.status).toBe('air');
    expect(sim.follow()).toMatchObject({ followTicks: 0, followSpeedX: LAUNCH_X });
  });

  it.each(starts)('a hit on the fighter, %s', (_, near) => {
    const sim = start(near);
    Object.assign(sim.target, { status: 'air', hitStop: 0 });
    sim.run({ kind: 'input', fighter: DUMMY, x: 0, z: 0, buttons: mask(['lp']) });
    sim.until(() => sim.f.status === 'launched', 'the hit on the fighter');
    expect(sim.f.vel.x).toBeLessThan(0);
    goesOn(sim);
  });

  it('a landing', () => {
    const sim = start(false);
    Object.assign(sim.f, { pos: { ...sim.f.pos, y: 300 }, vel: { ...sim.f.vel, y: -400 } });
    sim.tick();
    expect(sim.f).toMatchObject({ grounded: true, status: 'neutral', vel: { x: 0 } });
    expect(sim.follow()).toEqual(OFF);
  });

  it.each(starts)('a reset of the room, %s', (_, near) => {
    const sim = start(near);
    sim.run({ kind: 'training-reset', dummyPlace: 'center' });
    const { x } = sim.f.pos;
    expect(sim.follow()).toEqual(OFF);
    sim.tick(20);
    expect(sim.f.pos.x).toBe(x);
  });
});

describe('the auto combo of each style in the easy mode', () => {
  const real = loadContext();
  const { styles } = real.content;
  const PRESS_GAPS = [8, 10, 12, 14, 15, 16, 18];
  /**
   * The gunslinger plays its list of 5 hits and three shots of its forms at most. A shot must start at most 5 ticks after its form does. At a
   * press each 16 or 18 ticks, one press comes later than that, so the combo ends before the second or the third shot.
   */
  const fullCombo = (styleId: string, every: number): number => (styleId === 'feral' ? 13 : styleId !== 'gunslinger' ? 11 : every === 16 ? 7 : every === 18 ? 8 : 9);
  /** True: the auto list of the ground ends with the follow jump. The list of a style with forms can end on the ground. */
  const hasJump = (styleId: string): boolean => real.styleById.get(styleId)!.easy!.ground.auto.includes('jump');

  /** One press of `lp` each `every` ticks, from the contact of the two bodies. It gives the hits of the first combo and the faults. */
  function mash(fighterId: string, every: number, side: Facing): { hits: unknown; faults: string[] } {
    let state = createGame({ seed: 1, playerFighter: fighterId, playerInputMode: 'easy' }, real);
    const [me, you] = [state.fighters[PLAYER]!, state.fighters[DUMMY]!];
    const contact = [me, you].reduce((sum, f) => sum + f.pos.x - pushBox(f, real).x0, 0);
    me.pos.x = real.content.rules.room.lengthTmm >> 1;
    you.pos.x = me.pos.x + side * contact;
    me.facing = side;
    you.facing = side === 1 ? -1 : 1;
    const faults: string[] = [];
    let hits: unknown = 0;
    let landings = 0;
    // The combo ends when the dummy lies on the floor. The fighter lands before that, or some ticks later.
    for (let tick = 0; tick < 500 && (hits === 0 || !state.fighters[PLAYER]!.grounded); tick++) {
      const phase = tick % every;
      const commands: Command[] = phase === 0 || phase === 2
        ? [{ kind: 'input', fighter: PLAYER, x: 0, z: 0, buttons: phase === 0 ? mask(['lp']) : 0 }] : [];
      const result = step(state, commands, real);
      state = result.state;
      for (const e of result.events) {
        if (e.name === 'combo_ended' && hits === 0) hits = e.detail.hits;
        if (e.name !== 'landed' || e.detail.fighter !== PLAYER) continue;
        landings += 1;
        const [f, d] = [state.fighters[PLAYER]!, state.fighters[DUMMY]!];
        const now = Math.sign(d.pos.x - f.pos.x);
        if (now !== side) faults.push('it is on the other side');
        if (now !== f.facing) faults.push('it looks away');
      }
    }
    if (landings === 0 && hasJump(real.fighterById.get(fighterId)!.styleId)) faults.push('no landing');
    const [f, d] = [state.fighters[PLAYER]!, state.fighters[DUMMY]!];
    if (Math.sign(d.pos.x - f.pos.x) !== f.facing) faults.push('it looks away at the end');
    return { hits, faults };
  }

  it.each(styles.map((s) => s.id))('%s: the full combo at each press speed, and the fighter looks at the dummy after each landing', (styleId) => {
    const fighterId = real.content.fighters.find((f) => f.styleId === styleId)!.id;
    const bad = PRESS_GAPS.flatMap((every) => SIDES.flatMap((side) => {
      const { hits, faults } = mash(fighterId, every, side);
      return hits === fullCombo(styleId, every) && faults.length === 0 ? [] : [`${every} ticks, side ${side}: ${hits} hits ${faults.join(', ')}`];
    }));
    expect(bad).toEqual([]);
  });
});
