// A held first direction still starts a motion (GDD, section 4, "Motion window"). The tests play the real content through `step`.
// The motion table of the reader is in core-input.test.ts.
import { describe, expect, it } from 'vitest';
import type { Button, Motion, Move } from '../src/content/schema.ts';
import {
  BUTTON_ORDER, createGame, DUMMY, PLAYER, step,
  type Command, type FighterState, type GameState, type Sign,
} from '../src/core/index.ts';
import { loadContext } from './helpers/context.ts';
import { noteState, withHashes } from './helpers/state-check.ts';

const ctx = loadContext();
const { circleStepTicks, motionStepTicks } = ctx.content.rules.input;
const HOLD = 30;

type Place = readonly [x: Sign, z: Sign];
/** The player faces right, so right is forward. */
const FORWARD: Place = [1, 0];
const DOWN_FORWARD: Place = [1, 1];
const DOWN: Place = [0, 1];
const BACK: Place = [-1, 0];
const UP: Place = [0, -1];

const mask = (buttons: readonly Button[]): number => buttons.reduce((m, b) => m | (1 << BUTTON_ORDER.indexOf(b)), 0);

/** The player of a style stands far from the dummy and faces it. */
class Sim {
  state: GameState;
  readonly started: string[] = [];
  readonly hashes: string[] = [];

  /** For a move that needs mass, the fighter gets the most points that it can have. */
  constructor(styleId: string, move?: Move) {
    const fighter = ctx.content.fighters.find((f) => f.styleId === styleId);
    if (!fighter) throw new Error(`no fighter has the style ${styleId}`);
    this.state = createGame({ seed: 1, playerFighter: fighter.id }, ctx);
    if (move?.mass) this.f.mass = fighter.mass!.max;
    expect(this.f.styleId).toBe(styleId);
    this.f.pos.x = 30000;
    this.f.facing = 1;
    this.state.fighters[DUMMY]!.pos.x = 100000;
  }

  get f(): FighterState {
    return this.state.fighters[PLAYER]!;
  }

  hold([x, z]: Place, buttons: readonly Button[] = [], ticks = 2): void {
    const command: Command = { kind: 'input', fighter: PLAYER, x, z, buttons: mask(buttons) };
    for (let i = 0; i < ticks; i++) {
      const result = step(this.state, i === 0 ? [command] : [], ctx);
      this.state = result.state;
      noteState(this.state, this.hashes);
      for (const e of result.events) {
        if (e.name === 'move_started' && e.detail.fighter === PLAYER) this.started.push(String(e.detail.moveId));
      }
    }
  }

  /** Holds the first direction for `HOLD` ticks. No move starts, and a walk moves the fighter. */
  start(place: Place): void {
    const { x } = this.f.pos;
    this.hold(place, [], HOLD);
    expect(this.started).toEqual([]);
    if (place === FORWARD) expect(this.f.pos.x).toBeGreaterThan(x);
  }
}

/** The moves of a style for the ground, in the order in which the core looks at them. No move needs a run or meter. */
function groundMoves(styleId: string, motion: Motion): readonly Move[] {
  return ctx.movesByStyle.get(styleId)!.filter((m) => m.stance === 'ground' && m.input.motion === motion && !m.onlyFrom && m.meterCost === 0);
}

/** One case for each move: the style, the move id and the move. */
function casesOf(motion: Motion): [styleId: string, moveId: string, move: Move][] {
  return ctx.content.styles.flatMap(({ id }) => groundMoves(id, motion).map((m): [string, string, Move] => [id, m.id, m]));
}

const sharesButton = (a: Move, b: Move): boolean => a.input.buttons.some((button) => b.input.buttons.includes(button));
const isPunch = (m: Move): boolean => m.input.buttons.every((b) => b === 'lp' || b === 'mp' || b === 'hp');

const RISES = casesOf('rise').filter(([, , m]) => m.group === 'special');
const QCFS = casesOf('qcf').filter(([, , m]) => m.group === 'special');
const FULLS = casesOf('full').filter(([, , m]) => m.group === 'special');
const COMMANDS = casesOf('forward').filter(([, , m]) => m.group === 'command');
/** Each QCF special that has a button of a rise special of its style. */
const SHARED = QCFS.filter(([styleId, , m]) => groundMoves(styleId, 'rise').some((rise) => sharesButton(rise, m)));

describe('a walk, then a motion', () => {
  it('has cases of each kind, and the hold is longer than each step time', () => {
    for (const list of [RISES, QCFS, FULLS, COMMANDS, SHARED]) expect(list.length).toBeGreaterThan(0);
    expect(HOLD).toBeGreaterThan(Math.max(motionStepTicks, circleStepTicks));
  });

  it.each(RISES)('test 7, %s: a walk, down, down-forward with the button starts %s', (styleId, moveId, move) => {
    const sim = new Sim(styleId, move);
    sim.start(FORWARD);
    sim.hold(DOWN);
    sim.hold(DOWN_FORWARD, move.input.buttons);
    expect(sim.started).toEqual([moveId]);
  });

  it.each(COMMANDS)('test 8, %s: a walk and the button starts the command normal %s', (styleId, moveId, move) => {
    const sim = new Sim(styleId);
    sim.start(FORWARD);
    sim.hold(FORWARD, move.input.buttons);
    expect(sim.started).toEqual([moveId]);
  });

  it.each(SHARED)('test 9, %s: a walk, then a quarter turn forward with the button starts %s, and not the rise special', (styleId, moveId, move) => {
    const sim = new Sim(styleId);
    sim.start(FORWARD);
    sim.hold(DOWN);
    sim.hold(DOWN_FORWARD);
    sim.hold(FORWARD, move.input.buttons);
    expect(sim.started).toEqual([moveId]);
  });

  it.each(ctx.content.styles.map((s) => s.id))('test 10, %s: each QCF special comes before each rise special of its stance with the same button', (styleId) => {
    const moves = ctx.movesByStyle.get(styleId)!.filter((m) => m.group === 'special');
    const wrong = moves.flatMap((rise, i) => (rise.input.motion !== 'rise' ? [] : moves.slice(i + 1)
      .filter((m) => m.input.motion === 'qcf' && m.stance === rise.stance && sharesButton(m, rise))
      .map((m) => `${rise.id} comes before ${m.id}`)));
    expect(wrong).toEqual([]);
  });

  it.each(FULLS)('test 13, %s: a walk, then GRD and the other three main directions with the button starts %s', (styleId, moveId, move) => {
    // GRD adds a sample, so a short hold with GRD does not test the new rule. The long one does.
    for (const guardTicks of [2, HOLD]) {
      const sim = new Sim(styleId);
      sim.start(FORWARD);
      sim.hold(FORWARD, ['guard'], guardTicks);
      sim.hold(DOWN, ['guard']);
      sim.hold(BACK, ['guard']);
      sim.hold(UP, ['guard', ...move.input.buttons]);
      expect(sim.started, `GRD for ${guardTicks} ticks`).toEqual([moveId]);
    }
  });
});

describe('down held, then a motion', () => {
  it.each(QCFS.filter(([, , m]) => isPunch(m)))('test 11, %s: down-forward, forward with the punch starts %s', (styleId, moveId, move) => {
    const sim = new Sim(styleId);
    sim.start(DOWN);
    sim.hold(DOWN_FORWARD);
    sim.hold(FORWARD, move.input.buttons);
    expect(sim.started).toEqual([moveId]);
  });
});

describe('determinism', () => {
  it('test 12: two runs with the same inputs give the same hash on each tick', () => {
    const [styleId, moveId, move] = RISES[0]!;
    const run = (): Sim => {
      const sim = new Sim(styleId);
      sim.start(FORWARD);
      sim.hold(DOWN);
      sim.hold(DOWN_FORWARD, move.input.buttons);
      sim.hold([0, 0], [], 60);
      return sim;
    };
    const [one, two] = [withHashes(run), withHashes(run)];
    expect(one.started).toEqual([moveId]);
    expect(one.hashes).toEqual(two.hashes);
  });
});
