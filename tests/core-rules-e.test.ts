// Rule 2 of the roster styles (docs/styles/CORE-RULES.md, section 4): the circle motion, the value `full` of MOTIONS.
// The moves are `circleMoves` of the test bundle.
import { describe, expect, it } from 'vitest';
import { CONTENT_FILES, type Button } from '../src/content/schema.ts';
import {
  BUTTON_ORDER, createGame, DUMMY, makeContext, PLAYER, step,
  type Command, type DummyMode, type Facing, type FighterState, type GameEvent, type GameState, type Sign, type StepContext,
} from '../src/core/index.ts';
import { circleBundle, testFighter, testRules } from './helpers/bundle.ts';
import { noteState, withHashes } from './helpers/state-check.ts';

const ctx = makeContext(circleBundle());
const { circleStepTicks, motionButtonTicks, motionStepTicks } = ctx.content.rules.input;

type Place = readonly [x: Sign, z: Sign];
/** The eight directions of the stick in turn order, as the player holds it. */
const RIGHT: Place = [1, 0];
const DOWN: Place = [0, 1];
const LEFT: Place = [-1, 0];
const UP: Place = [0, -1];
const MAIN = [RIGHT, DOWN, LEFT, UP];
const EIGHT: readonly Place[] = [RIGHT, [1, 1], DOWN, [-1, 1], LEFT, [-1, -1], UP, [1, -1]];

const from = <T>(list: readonly T[], start: number): T[] => [...list.slice(start), ...list.slice(0, start)];
const NAMES = ['right', 'down', 'left', 'up'] as const;
/** The four starts and the two ways. */
const TURNS = ([['down', MAIN, NAMES], ['up', [...MAIN].reverse(), [...NAMES].reverse()]] as const)
  .flatMap(([, places, names]) => places.map((_, i) => [from<string>(names, i).join(', '), from(places, i)] as const));

const mask = (buttons: readonly Button[]): number => buttons.reduce((m, b) => m | (1 << BUTTON_ORDER.indexOf(b)), 0);

/** The player plays real inputs through `step`. The dummy stands `gap` in front of it. */
class Sim {
  state: GameState;
  readonly events: GameEvent[] = [];
  readonly hashes: string[] = [];
  readonly ctx: StepContext;

  constructor(options: { context?: StepContext; gap?: number; facing?: Facing; mode?: DummyMode } = {}) {
    const { context = ctx, gap = 45000, facing = 1, mode = 'stand' } = options;
    this.ctx = context;
    this.state = createGame({ seed: 1 }, context);
    this.f.pos.x = 60000;
    this.f.facing = facing;
    this.dummy.pos.x = 60000 + facing * gap;
    this.dummy.facing = facing === 1 ? -1 : 1;
    this.tick(2, [{ kind: 'set-dummy-mode', mode }]);
  }

  get f(): FighterState {
    return this.state.fighters[PLAYER]!;
  }

  get dummy(): FighterState {
    return this.state.fighters[DUMMY]!;
  }

  tick(count = 1, commands: Command[] = []): void {
    for (let i = 0; i < count; i++) {
      const result = step(this.state, i === 0 ? commands : [], this.ctx);
      this.state = result.state;
      this.events.push(...result.events);
      noteState(this.state, this.hashes); // It refuses a float.
    }
  }

  /** The stick as the player holds it, not relative to the facing. */
  hold([x, z]: Place, buttons: readonly Button[] = [], ticks = 1): void {
    this.tick(ticks, [{ kind: 'input', fighter: PLAYER, x, z, buttons: mask(buttons) }]);
  }

  /**
   * Each place for `ticks` ticks, then the button with the last place held. The button comes `ticks` ticks after that place.
   * With `onPush`, it comes on the tick of the last place. A free fighter with no GRD jumps from a push to Up, and a button on that tick wins.
   */
  turn(places: readonly Place[], button: Button, options: { ticks?: number; lock?: boolean; onPush?: boolean } = {}): void {
    const { ticks = 2, lock = true, onPush = false } = options;
    const held: Button[] = lock ? ['guard'] : [];
    for (const place of onPush ? places.slice(0, -1) : places) this.hold(place, held, ticks);
    this.hold(places.at(-1)!, [...held, button]);
    this.hold([0, 0]);
  }

  until(done: () => boolean, what: string, cap = 300): void {
    for (let i = 0; !done(); i++) {
      if (i >= cap) throw new Error(`the room never got there: ${what}`);
      this.tick();
    }
  }

  /** The fighter is on the last startup frame of this move. Its first active frame plays on the next tick. */
  ready(f: FighterState, moveId: string): void {
    const m = this.ctx.moveById.get(moveId)!;
    Object.assign(f, {
      status: 'move', statusTicks: m.startup,
      move: { moveId, frame: m.startup, result: 'whiff', hitLog: [], landedAtFrame: 0, armorLeft: 0, buttons: [], openGroups: [] },
    });
  }

  lift(y: number): void {
    Object.assign(this.f, { status: 'air', grounded: false, vel: { x: 0, y: 0, z: 0 } });
    this.f.pos.y = y;
  }

  all(name: GameEvent['name']): GameEvent[] {
    return this.events.filter((e) => e.name === name);
  }

  /** [motion, move id] of each motion that the parser read. */
  read(): unknown[] {
    return this.all('motion_read').map((e) => [e.detail.motion, e.detail.moveId]);
  }
}

const DROP = [['full', 'c-drop']];
const WHIRL = [['full', 'c-whirl']];

describe('rule 2: the circle motion', () => {
  it('test 1: right, down, left, up, then the button in 10 ticks', () => {
    const sim = new Sim();
    for (const place of MAIN) sim.hold(place, ['guard'], 3);
    sim.hold(UP, ['guard'], motionButtonTicks - 3); // The button comes on the last tick that is in time.
    sim.hold(UP, ['guard', 'mk']);
    expect(sim.read()).toEqual(WHIRL);
    const start = sim.state.tick - 1;
    expect(sim.f.input.history.at(-2)!.tick).toBe(start - motionButtonTicks);
  });

  it('test 1: a button one tick later gives no motion', () => {
    const sim = new Sim();
    for (const place of MAIN) sim.hold(place, ['guard'], 3);
    sim.hold(UP, ['guard'], motionButtonTicks - 2);
    sim.hold(UP, ['guard', 'mk']);
    sim.tick(20);
    expect(sim.read()).toEqual([]);
  });

  it('test 2: the other way, right, up, left, down', () => {
    const sim = new Sim();
    sim.turn([RIGHT, UP, LEFT, DOWN], 'mk');
    expect(sim.read()).toEqual(WHIRL);
  });

  it('test 3: a start at down', () => {
    const sim = new Sim();
    sim.turn([DOWN, LEFT, UP, RIGHT], 'mk');
    expect(sim.read()).toEqual(WHIRL);
  });

  it('the table of the turns has eight different ones', () => {
    expect(new Set(TURNS.map(([name]) => name)).size).toBe(8);
  });

  describe.each([1, -1] as const)('with the facing %i', (facing) => {
    it.each(TURNS)('tests 1 to 3: %s', (_, places) => {
      const sim = new Sim({ facing });
      sim.turn(places, 'mk');
      expect(sim.read()).toEqual(WHIRL);
      expect(sim.f.facing).toBe(facing);
    });

    it.each(TURNS)('test 4: only three main directions of %s', (_, places) => {
      const sim = new Sim({ facing });
      sim.turn(places.slice(0, 3), 'mk');
      sim.tick(20);
      expect(sim.read()).toEqual([]);
    });
  });

  it.each([
    ['the same three directions two times', [RIGHT, DOWN, LEFT, DOWN, RIGHT]],
    ['a jump over the middle', [RIGHT, LEFT, DOWN, UP]],
    ['only the diagonals', [[1, 1], [-1, 1], [-1, -1], [1, -1]]],
  ] as const)('test 4: %s is no turn', (_, places) => {
    const sim = new Sim();
    sim.turn(places, 'mk');
    sim.tick(20);
    expect(sim.read()).toEqual([]);
  });

  it.each([1, 2, 3])('test 5: step %i comes circleStepTicks after the one before, or one tick later', (late) => {
    for (const [ticks, want] of [[circleStepTicks, WHIRL], [circleStepTicks + 1, []]] as const) {
      const sim = new Sim();
      MAIN.forEach((place, i) => {
        if (i === 0 && late === 1) {
          // The time of a hold of the first direction does not count, so the stick goes to rest after one tick.
          sim.hold(place, ['guard']);
          sim.hold([0, 0], ['guard'], ticks - 1);
        } else sim.hold(place, ['guard'], i === late - 1 ? ticks : 2);
      });
      sim.hold(UP, ['guard', 'mk']);
      sim.tick(20);
      expect(sim.read(), `${ticks} ticks`).toEqual(want);
    }
  });

  it('test 5: the time of the turn is circleStepTicks and not motionStepTicks, and the longest turn from a tap lasts 36 ticks', () => {
    expect(circleStepTicks).toBeGreaterThan(motionStepTicks);
    const sim = new Sim();
    // The time of a hold of the first direction does not count, so the stick goes to rest after one tick.
    sim.hold(RIGHT, ['guard']);
    sim.hold([0, 0], ['guard'], circleStepTicks - 1);
    for (const place of [DOWN, LEFT]) sim.hold(place, ['guard'], circleStepTicks);
    sim.hold(UP, ['guard']);
    sim.hold(UP, ['guard', 'mk']);
    expect(sim.read()).toEqual(WHIRL);
    const ticks = sim.f.input.history.map((s) => s.tick);
    expect(ticks[4]! - ticks[0]!).toBe(36);
  });

  describe.each([true, false])('test 6: a turn through the eight directions, with GRD %s', (lock) => {
    /** With no GRD, a free fighter jumps from Up in the turn. So the turn comes in a freeze, and the move starts after it. */
    const play = (places: readonly Place[], ticks: number): Sim => {
      const sim = new Sim();
      if (!lock) sim.state.freeze = places.length * ticks + 2; // The turn, its button and the release.
      sim.turn(places, 'mk', { lock, ticks });
      expect(sim.state.freeze).toBe(0);
      if (!lock) {
        expect(sim.read()).toEqual([]);
        sim.tick();
      }
      expect(sim.all('jumped')).toEqual([]);
      return sim;
    };

    it.each(NAMES)('from %s, each way', (name) => {
      const start = EIGHT.indexOf(MAIN[NAMES.indexOf(name)]!);
      for (const list of [EIGHT, [...EIGHT].reverse()]) {
        expect(play(from(list, list.indexOf(EIGHT[start]!)), 2).read()).toEqual(WHIRL);
      }
    });

    // A faster turn from a back diagonal with GRD goes back two times in `dashTapTicks`. That is a back dash (GDD, section 5).
    it.each([1, 3, 5, 7])('from the diagonal %i with 3 ticks for each place, each way', (start) => {
      for (const list of [EIGHT, [...EIGHT].reverse()]) {
        expect(play(from(list, list.indexOf(EIGHT[start]!)), 3).read()).toEqual(WHIRL);
      }
    });
  });

  it('a stick in the middle between two main directions does not break the turn', () => {
    const sim = new Sim();
    sim.turn([RIGHT, [0, 0], DOWN, [0, 0], LEFT, [0, 0], UP], 'mk');
    expect(sim.read()).toEqual(WHIRL);
  });

  it('one turn gives one move, and the same button again gives none', () => {
    const sim = new Sim();
    sim.turn(MAIN, 'mk');
    sim.until(() => sim.f.move === null, 'the end of the move');
    sim.hold([0, 0], ['mk']);
    sim.tick(5);
    expect(sim.read()).toEqual(WHIRL);
  });
});

describe('rule 2, the edge cases', () => {
  it.each([
    ['right, down, left, up', MAIN, -1],
    ['left, down, right, up', [LEFT, DOWN, RIGHT, UP], 1],
  ] as const)('facing: with no GRD, %s goes toward the last side of the turn', (_, places, side) => {
    const sim = new Sim({ gap: 9000 });
    sim.turn(places, 'mp', { lock: false, onPush: true });
    expect(sim.read()).toEqual(DROP);
    expect(sim.f.facing).toBe(side);
    sim.tick(20);
    // The dummy is on the right.
    expect(sim.all('grab_connected')).toHaveLength(side === 1 ? 1 : 0);
  });

  it('other motions: a turn through the diagonals holds a QCF and a QCB too, and the move that the style lists first wins', () => {
    for (const list of [EIGHT, [...EIGHT].reverse()]) {
      const sim = new Sim();
      sim.turn(list, 'mp');
      expect(sim.read()).toEqual(DROP);
    }
    for (const [places, id] of [[EIGHT.slice(2, 5), ['qcb', 'c-sweep']], [EIGHT.slice(0, 3).reverse(), ['qcf', 'c-poke']]] as const) {
      const sim = new Sim();
      sim.turn(places, 'mp');
      expect(sim.read()).toEqual([id]);
    }
  });

  it('guard: the fighter guards for the time of the turn, and the turn still counts after the guard stun', () => {
    const sim = new Sim({ gap: 6000 });
    sim.hold(RIGHT, ['guard'], 2);
    sim.ready(sim.dummy, 't-jab');
    sim.hold(DOWN, ['guard'], 8);
    expect(sim.all('guarded')).toHaveLength(1);
    sim.hold(LEFT, ['guard'], 8);
    sim.hold(UP, ['guard'], 2);
    sim.until(() => sim.f.status !== 'blockstun', 'the end of the guard stun');
    sim.hold(UP, ['guard', 'mp']);
    expect(sim.read()).toEqual(DROP);
  });

  it('guard: a grab with this motion beats the guard', () => {
    const sim = new Sim({ gap: 9000, mode: 'guard-all' });
    sim.turn(MAIN, 'mp');
    sim.tick(30);
    expect(sim.all('grab_connected').map((e) => e.detail.moveId)).toEqual(['c-drop']);
    expect(sim.all('guarded')).toEqual([]);
  });

  it('a grab: a throw takes a fighter that guards in its turn, and the turn starts no move in the hold', () => {
    const sim = new Sim({ gap: 6000 });
    sim.hold(RIGHT, ['guard'], 2);
    sim.hold(DOWN, ['guard'], 2);
    sim.ready(sim.dummy, 't-throw');
    sim.hold(LEFT, ['guard'], 2);
    expect(sim.all('grab_connected').map((e) => e.detail.target)).toEqual([PLAYER]);
    sim.hold(UP, ['guard'], 2);
    sim.hold(UP, ['guard', 'mp']);
    sim.tick(10);
    expect(sim.read()).toEqual([]);
  });

  it('armor: a hit that the body armor takes does not stop the turn', () => {
    const context = makeContext(circleBundle([testFighter('fox', { bodyType: 'large' }), testFighter('dummy')]));
    const sim = new Sim({ context, gap: 7000 });
    // With no GRD, or the guard takes the hit. The turn ends on the side of the dummy.
    sim.hold(LEFT, [], 2);
    sim.ready(sim.dummy, 't-jab');
    sim.hold(DOWN, [], 8);
    expect(sim.all('hit').map((e) => [e.detail.target, e.detail.armor])).toEqual([[PLAYER, true]]);
    sim.hold(RIGHT, [], 2);
    sim.hold(UP, ['mp']); // The button comes with the push to Up, or the fighter jumps.
    expect(sim.read()).toEqual(DROP);
  });

  it('hit stop: a turn and its button in the hit stop start the move after it', () => {
    const sim = new Sim({ gap: 6000 });
    sim.ready(sim.f, 't-hook');
    sim.tick();
    expect(sim.f.hitStop).toBe(ctx.content.rules.hit.hitStop.heavy);
    sim.turn(MAIN, 'mk');
    expect(sim.f.hitStop).toBeGreaterThan(0);
    expect(sim.read()).toEqual([]);
    sim.until(() => sim.f.hitStop === 0, 'the end of the hit stop');
    sim.tick();
    expect(sim.read()).toEqual(WHIRL);
    expect(sim.all('move_started').at(-1)!.detail).toMatchObject({ moveId: 'c-whirl', cancelOf: 't-hook' });
  });

  it('freeze: a turn and its button in a freeze start the move after it', () => {
    const sim = new Sim();
    sim.state.freeze = 12;
    sim.turn(MAIN, 'mk');
    expect(sim.state.freeze).toBeGreaterThan(0);
    expect(sim.read()).toEqual([]);
    sim.until(() => sim.state.freeze === 0, 'the end of the freeze');
    sim.tick();
    expect(sim.read()).toEqual(WHIRL);
  });

  it.each([1, -1] as const)('the air: the motion starts a move in the air, and the facing %i stays with no GRD', (facing) => {
    const sim = new Sim({ facing });
    sim.lift(30000);
    sim.turn(MAIN, 'mk', { lock: false });
    expect(sim.read()).toEqual([['full', 'c-air-whirl']]);
    expect(sim.f.facing).toBe(facing);
  });

  it('the air: a move of the ground does not start there', () => {
    const sim = new Sim();
    sim.lift(30000);
    sim.turn(MAIN, 'mp');
    sim.tick(5);
    expect(sim.read()).toEqual([]);
  });
});

describe('rule 2, the data', () => {
  it('rules.json needs circleStepTicks, and it is 1 or more', () => {
    const { input, ...rules } = testRules();
    const { circleStepTicks: _, ...old } = input;
    const { error } = CONTENT_FILES.rules.safeParse({ ...rules, input: old });
    expect(error?.issues.map((i) => i.path.join('.'))).toEqual(['input.circleStepTicks']);
    expect(CONTENT_FILES.rules.parse({ ...rules, input: { ...input, circleStepTicks: 9 } }).input.circleStepTicks).toBe(9);
    expect(CONTENT_FILES.rules.safeParse({ ...rules, input: { ...input, circleStepTicks: 0 } }).success).toBe(false);
  });

  it('the parser reads circleStepTicks of the content', () => {
    const rules = testRules();
    const context = makeContext({ ...circleBundle(), rules: { ...rules, input: { ...rules.input, circleStepTicks: 3 } } });
    for (const [ticks, want] of [[3, WHIRL], [4, []]] as const) {
      const sim = new Sim({ context });
      sim.turn(MAIN, 'mk', { ticks });
      sim.tick(5);
      expect(sim.read()).toEqual(want);
    }
  });
});

describe('determinism', () => {
  it('two runs with the same inputs give the same hash on each tick, with the circle motion in the run', () => {
    const run = (): Sim => {
      const sim = new Sim({ gap: 9000 });
      sim.turn(EIGHT, 'mp');
      sim.until(() => sim.f.status === 'neutral' && sim.dummy.status === 'neutral', 'two free fighters');
      sim.turn([LEFT, DOWN, RIGHT, UP], 'mk', { lock: false, onPush: true });
      sim.tick(60);
      return sim;
    };
    const [one, two] = [withHashes(run), withHashes(run)];
    expect(one.read()).toEqual([...DROP, ...WHIRL]);
    expect(one.hashes).toEqual(two.hashes);
    expect(one.events).toEqual(two.events);
  });
});
