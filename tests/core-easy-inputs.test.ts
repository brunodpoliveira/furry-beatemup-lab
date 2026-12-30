// The easy inputs of the core (docs/styles/EASY.md, section 5), with the real content and through `step`.
// A chord is two attack buttons together. The stick chooses the slot.

import { describe, expect, it } from 'vitest';
import type { Button, EasySlot, Motion, Move, Style } from '../src/content/schema.ts';
import {
  BUTTON_ORDER, createGame, DUMMY, hashState, makeContext, PLAYER, pushBox, step,
  type ActiveMove, type FighterState, type GameEvent, type GameState, type InputMode, type Sign, type StepContext,
} from '../src/core/index.ts';
import { loadContext } from './helpers/context.ts';

const ctx = loadContext();
const { rules, styles, fighters } = ctx.content;
const { multiPressTicks } = rules.input;
const FULL_METER = rules.meter.bars * rules.meter.barPoints;
const CHORDS = ['special', 'hyper'] as const;
type Stick = readonly [x: Sign, z: Sign];

/** Each stick direction of each slot. The two diagonals of a side are in `side`. */
const STICKS: Readonly<Record<EasySlot, readonly Stick[]>> = {
  neutral: [[0, 0]],
  side: [[1, 0], [-1, 0], [1, 1], [1, -1], [-1, 1], [-1, -1]],
  up: [[0, -1]],
  down: [[0, 1]],
};
const SLOTS = Object.keys(STICKS) as EasySlot[];

function move(id: string | undefined): Move {
  const m = ctx.moveById.get(id ?? '');
  if (!m) throw new Error(`no move "${id}"`);
  return m;
}

function easyOf(style: Style): NonNullable<Style['easy']> {
  if (!style.easy) throw new Error(`the style "${style.id}" has no easy table`);
  return style.easy;
}

interface Options {
  readonly mode?: InputMode;
  readonly meter?: number;
  readonly context?: StepContext;
  /** The dummy touches the player. Else it is at its start point, out of the way. */
  readonly near?: boolean;
}

class Sim {
  state: GameState;
  readonly events: GameEvent[] = [];
  private readonly context: StepContext;

  constructor(style: Style, { mode = 'easy', meter = FULL_METER, context = ctx, near = false }: Options = {}) {
    this.context = context;
    const playerFighter = fighters.find((f) => f.styleId === style.id)!.id;
    this.state = createGame({ seed: 1, playerFighter, playerInputMode: mode, playerMeter: meter }, context);
    if (!near) return;
    const contact = this.state.fighters.reduce((sum, f) => sum + f.pos.x - pushBox(f, context).x0, 0);
    this.state.fighters[DUMMY]!.pos.x = this.f.pos.x + contact;
  }

  get f(): FighterState {
    return this.state.fighters[PLAYER]!;
  }

  get move(): ActiveMove {
    if (!this.f.move) throw new Error('no move plays');
    return this.f.move;
  }

  tick(count = 1): void {
    for (let i = 0; i < count; i++) this.run([]);
  }

  /** Sets the held input, then plays one tick. */
  hold([x, z]: Stick, ...buttons: Button[]): void {
    const mask = buttons.reduce((m, b) => m | (1 << BUTTON_ORDER.indexOf(b)), 0);
    this.run([{ kind: 'input', fighter: PLAYER, x, z, buttons: mask }]);
  }

  press(...buttons: Button[]): void {
    this.hold([0, 0], ...buttons);
  }

  /** Jumps, and lets the button go in the air. */
  jump(): void {
    this.press('jump');
    this.press();
    this.tick(4);
    expect(this.f).toMatchObject({ status: 'air', grounded: false });
  }

  /** The first normal of the chain hits, and its hit stop ends. The next tick is the first one that can cancel. */
  hitWithFirstNormal(style: Style): void {
    const first = move(easyOf(style).ground.auto[0]);
    this.press(...first.input.buttons);
    this.press();
    this.toEndOfHitStop();
    expect(this.started()).toEqual([first.id]);
  }

  toEndOfHitStop(): void {
    this.toHit();
    while (this.f.hitStop > 0) this.tick();
  }

  toHit(): void {
    for (let i = 0; this.move.result !== 'hit'; i++) {
      if (i > 60) throw new Error('the normal did not hit');
      this.tick();
    }
  }

  all(name: GameEvent['name']): GameEvent['detail'][] {
    return this.events.filter((e) => e.name === name && e.detail.fighter === PLAYER).map((e) => e.detail);
  }

  started(): unknown[] {
    return this.all('move_started').map((d) => d.moveId);
  }

  /** The `easy` key of each start. Undefined: the event has no such key. */
  easyKeys(): unknown[] {
    return this.all('move_started').map((d) => ('easy' in d ? d.easy : undefined));
  }

  private run(commands: Parameters<typeof step>[1]): void {
    const result = step(this.state, commands, this.context);
    this.state = result.state;
    this.events.push(...result.events);
  }
}

/** The normal or the command move that one button and the stick start for a free fighter on the ground. */
function singleOf(style: Style, button: Button, forward = false): Move {
  const moves = ctx.movesByStyle.get(style.id) ?? [];
  const found = moves.find((m) => (m.group === 'normal' || m.group === 'command') && m.stance === 'ground' && !m.onlyFrom
    && m.input.buttons.length === 1 && m.input.buttons[0] === button && (m.input.motion === 'none' || (forward && m.input.motion === 'forward')));
  if (!found) throw new Error(`no move for ${button}`);
  return found;
}

const byStyle = styles.map((s) => [s.id, s] as const);
const brawler = styles.find((s) => s.id === 'brawler')!;

describe.each(byStyle)('the easy inputs of %s', (_id, style) => {
  it('start the move of each slot, with each stick direction of the slot', () => {
    for (const stance of ['ground', 'air'] as const) {
      for (const chord of CHORDS) {
        const map = easyOf(style)[stance][chord];
        if (map.neutral === undefined) continue;
        for (const slot of SLOTS) {
          // A slot with no entry gives the move of `neutral`.
          const m = move(map[slot] ?? map.neutral);
          for (const stick of STICKS[slot]) {
            const at = `${stance} ${chord} ${slot} ${stick.join(',')}`;
            const sim = new Sim(style);
            if (stance === 'air') sim.jump();
            sim.hold(stick, ...rules.easy[chord]);
            expect(sim.all('move_started'), at).toEqual([{ fighter: PLAYER, moveId: m.id, cancelOf: null, easy: chord }]);
            expect(sim.all('motion_read'), at).toEqual([]);
            expect(sim.f.meter, at).toBe(FULL_METER - m.meterCost);
            sim.tick(20);
            // The two presses are used, so no other move comes from them.
            expect(sim.started(), at).toEqual([m.id]);
          }
        }
      }
    }
  });

  it('with the stick on the other side, turn the fighter first and start the move of the slot `side`', () => {
    for (const look of [1, -1] as const) {
      for (const chord of CHORDS) {
        const map = easyOf(style).ground[chord];
        const sim = new Sim(style);
        sim.f.facing = look;
        sim.hold([-look as Sign, 0], ...rules.easy[chord]);
        const at = `${chord}, looks to ${look}`;
        expect(sim.started(), at).toEqual([move(map.side ?? map.neutral).id]);
        expect(sim.easyKeys(), at).toEqual([chord]);
        expect(sim.all('facing_changed'), at).toEqual([{ fighter: PLAYER, facing: -look }]);
        const order = sim.events.map((e) => e.name).filter((n) => n === 'facing_changed' || n === 'move_started');
        expect(order, at).toEqual(['facing_changed', 'move_started']);
      }
    }
  });

  it('start no hyper with a meter below its cost', () => {
    const [a, b] = rules.easy.hyper;
    for (const slot of SLOTS) {
      const { hyper } = easyOf(style).ground;
      const cost = move(hyper[slot] ?? hyper.neutral).meterCost;
      expect(cost).toBeGreaterThan(0);
      for (const meter of [0, cost - 1]) {
        const sim = new Sim(style, { meter });
        sim.hold(STICKS[slot][0]!, a, b);
        sim.tick(20);
        expect(sim.all('move_started').length, slot).toBeGreaterThan(0);
        expect(sim.started().map((id) => move(String(id)).group), slot).not.toContain('hyper');
        expect(sim.easyKeys().every((key) => key === undefined), slot).toBe(true);
        // The normal of today can hit and give meter, but nothing costs meter.
        expect(sim.all('meter_changed').map((d) => d.cause), slot).not.toContain('cost');
      }
    }
  });

  it.each(CHORDS)('the second button of the chord "%s" can come up to `multiPressTicks` ticks late, in each order', (chord) => {
    const m = move(easyOf(style).ground[chord].neutral);
    const [a, b] = rules.easy[chord];
    for (const [first, second] of [[a, b], [b, a]] as const) {
      const normal = singleOf(style, first);
      for (const late of [1, multiPressTicks]) {
        const at = `${first}, then ${second} ${late} ticks late`;
        const sim = new Sim(style);
        sim.press(first);
        sim.tick(late - 1);
        expect(sim.started(), at).toEqual([normal.id]);
        sim.press(first, second);
        expect(sim.started(), at).toEqual([normal.id, m.id]);
        expect(sim.easyKeys(), at).toEqual([undefined, chord]);
        expect(sim.all('move_ended'), at).toEqual([{ fighter: PLAYER, moveId: normal.id, frames: late, reason: 'replace' }]);
        expect(sim.move, at).toMatchObject({ moveId: m.id });
      }
      const sim = new Sim(style);
      sim.press(first);
      sim.tick(multiPressTicks);
      sim.press(first, second);
      sim.tick(60);
      expect(sim.easyKeys(), `${first}, then ${second} too late`).toEqual(sim.started().map(() => undefined));
      expect(sim.all('move_ended').map((d) => d.reason)).not.toContain('replace');
    }
  });

  it('a late button also replaces a command move: hp with the stick to the side, then mp', () => {
    const command = singleOf(style, 'hp', true);
    expect(command.group).toBe('command');
    const { special } = easyOf(style).ground;
    for (const late of [1, multiPressTicks]) {
      const sim = new Sim(style);
      sim.hold([1, 0]);
      sim.hold([1, 0], 'hp');
      sim.tick(late - 1);
      sim.hold([1, 0], 'hp', 'mp');
      expect(sim.started(), `${late}`).toEqual([command.id, special.side]);
      expect(sim.easyKeys(), `${late}`).toEqual([undefined, 'special']);
      expect(sim.all('move_ended')[0], `${late}`).toMatchObject({ moveId: command.id, reason: 'replace' });
    }
  });

  it('keep the manual input of each special and each hyper', () => {
    // A part of a series has no manual input: only a link starts it.
    for (const m of (ctx.movesByStyle.get(style.id) ?? []).filter((x) => (x.group === 'special' || x.group === 'hyper') && x.onlyFrom !== 'link')) {
      const [easy, manual] = (['easy', 'manual'] as const).map((mode) => {
        const sim = new Sim(style, { mode });
        if (m.stance === 'air') sim.jump();
        playManual(sim, m);
        return sim;
      });
      expect(easy!.started(), m.id).toEqual([m.id]);
      expect(easy!.easyKeys(), m.id).toEqual([undefined]);
      expect(easy!.events, m.id).toEqual(manual!.events);
    }
  });

  it('do nothing for a manual fighter: the chord gives the normal of today', () => {
    for (const chord of CHORDS) {
      const [a, b] = rules.easy[chord];
      const normals = (ctx.movesByStyle.get(style.id) ?? []).filter((m) => m.group === 'normal' && m.stance === 'ground' && !m.onlyFrom);
      const first = normals.find((m) => m.input.buttons.every((x) => x === a || x === b))!;
      const sim = new Sim(style, { mode: 'manual' });
      sim.press(a, b);
      expect(sim.all('move_started')).toEqual([{ fighter: PLAYER, moveId: first.id, cancelOf: null }]);
      const late = new Sim(style, { mode: 'manual' });
      late.press(a);
      late.press(a, b);
      late.tick(20);
      expect(late.started()).toEqual([singleOf(style, a).id]);
      expect(late.all('meter_changed')).toEqual([]);
    }
  });
});

/** The stick directions of each motion for a fighter that looks to the right, each with its ticks. */
const MOTION_STEPS: Readonly<Record<Motion, readonly (readonly [Sign, Sign, number])[]>> = {
  none: [],
  forward: [[1, 0, 1]],
  qcf: [[0, 1, 2], [1, 1, 2], [1, 0, 1]],
  qcb: [[0, 1, 2], [-1, 1, 2], [-1, 0, 1]],
  rise: [[1, 0, 2], [0, 1, 2], [1, 1, 1]],
  'qcf-qcf': [[0, 1, 2], [1, 1, 2], [1, 0, 2], [0, 1, 2], [1, 1, 2], [1, 0, 1]],
  charge: [[-1, 0, rules.input.chargeTicks], [1, 0, 1]],
  full: [[1, 0, 2], [0, 1, 2], [-1, 0, 2], [0, -1, 1]],
};

/** The motion of the move, then its buttons. The held guard button keeps the facing and stops a dash. */
function playManual(sim: Sim, m: Move): void {
  let stick: Stick = [0, 0];
  for (const [x, z, ticks] of MOTION_STEPS[m.input.motion]) {
    stick = [x, z];
    sim.hold(stick, 'guard');
    sim.tick(ticks - 1);
  }
  sim.hold(stick, 'guard', ...m.input.buttons);
}

describe('an easy input in a cancel', () => {
  // The data of each style lets a normal cancel into a special, but a move of the type "grab" never comes from a cancel.
  const permitted = styles.filter((s) => move(easyOf(s).ground.special.neutral).type !== 'grab').map((s) => [s.id, s] as const);
  const [mp, hp] = rules.easy.special;

  it('has styles to test', () => {
    expect(permitted.map(([id]) => id)).toContain(brawler.id);
  });

  it.each(permitted)('%s: two buttons on one tick start the special after a hit', (_id, style) => {
    const sim = new Sim(style, { near: true });
    sim.hitWithFirstNormal(style);
    sim.press(mp, hp);
    const { auto, special } = easyOf(style).ground;
    expect(sim.all('move_started').at(-1)).toEqual({ fighter: PLAYER, moveId: special.neutral, cancelOf: auto[0], easy: 'special' });
    expect(sim.started()).toHaveLength(2);
  });

  it.each(permitted)('%s: the second button comes late, and no normal starts between', (_id, style) => {
    const { auto, special } = easyOf(style).ground;
    for (const [first, second] of [[mp, hp], [hp, mp]] as const) {
      for (const late of [1, multiPressTicks]) {
        const sim = new Sim(style, { near: true });
        sim.hitWithFirstNormal(style);
        sim.press(first);
        sim.tick(late - 1);
        expect(sim.started(), `${first} alone`).toEqual([auto[0]]);
        sim.press(first, second);
        expect(sim.started(), `${second} ${late} ticks late`).toEqual([auto[0], special.neutral]);
        expect(sim.easyKeys()).toEqual([undefined, 'special']);
      }
    }
  });

  it.each(byStyle)('%s: one chord button waits for `multiPressTicks` ticks, and lk does not wait', (_id, style) => {
    /** The ticks from the press on the first cancel tick to the start of the next move, and that move. */
    const wait = (button: Button, mode: InputMode): [number, unknown] => {
      const sim = new Sim(style, { near: true, mode });
      sim.hitWithFirstNormal(style);
      sim.press(button);
      for (let ticks = 0; ticks < 20; ticks++) {
        if (sim.started().length > 1) return [ticks, sim.started()[1]];
        sim.tick();
      }
      throw new Error(`${button} started no move`);
    };
    for (const button of ['mp', 'hp', 'mk', 'hk'] as const) {
      expect(wait(button, 'easy'), button).toEqual([multiPressTicks, singleOf(style, button).id]);
      expect(wait(button, 'manual'), button).toEqual([0, singleOf(style, button).id]);
    }
    expect(wait('lk', 'easy')).toEqual([0, singleOf(style, 'lk').id]);
  });

  /** The ticks that this button waits in an air normal that hit, before the next air normal starts. */
  function airWait(style: Style, button: Button): number {
    const first = move(easyOf(style).air.auto[0]);
    const next = (ctx.movesByStyle.get(style.id) ?? [])
      .find((m) => m.group === 'normal' && m.stance === 'air' && m.input.buttons.length === 1 && m.input.buttons[0] === button)!;
    const sim = new Sim(style);
    sim.jump();
    sim.press(...first.input.buttons);
    sim.press();
    // The dummy is far away, so the test gives the result of the hit.
    while (sim.move.frame < first.cancels[0]!.fromFrame) sim.tick();
    sim.move.result = 'hit';
    sim.press(button);
    let ticks = 0;
    for (; sim.started().length === 1 && ticks < 20; ticks++) sim.tick();
    expect(sim.started()).toEqual([first.id, next.id]);
    return ticks;
  }
  const airSpecials = styles.filter((s) => easyOf(s).air.special.neutral !== undefined);

  it('in the air, no chord button waits in a style with no air slot', () => {
    const none = styles.filter((s) => !airSpecials.includes(s) && easyOf(s).air.hyper.neutral === undefined);
    expect(none).toContain(brawler);
    for (const style of none) {
      for (const button of ['mp', 'hp', 'mk', 'hk'] as const) expect(airWait(style, button), `${style.id} ${button}`).toBe(0);
    }
  });

  it('in the air, a button of the chord "special" waits in a style with an air special', () => {
    expect(airSpecials.length).toBeGreaterThan(0);
    for (const style of airSpecials) {
      for (const button of rules.easy.special) expect(airWait(style, button), `${style.id} ${button}`).toBe(multiPressTicks);
      const hyperWait = easyOf(style).air.hyper.neutral === undefined ? 0 : multiPressTicks;
      for (const button of rules.easy.hyper) expect(airWait(style, button), `${style.id} ${button}`).toBe(hyperWait);
    }
  });

  it('the hit stop counts for the age of the press, so an early press does not wait after it', () => {
    const starts = (['easy', 'manual'] as const).map((mode) => {
      const sim = new Sim(brawler, { near: true, mode });
      sim.press('lp');
      sim.press();
      sim.toHit();
      expect(sim.f.hitStop).toBeGreaterThan(multiPressTicks);
      sim.press('mp');
      sim.tick(20);
      return sim.events.filter((e) => e.name === 'move_started').map((e) => [e.time, e.detail.moveId]);
    });
    expect(starts[0]).toHaveLength(2);
    expect(starts[0]).toEqual(starts[1]);
  });

  it('the slot comes from the stick at the tick of the press, and not from the stick at the start of the move', () => {
    const { ground } = easyOf(brawler);
    const sim = new Sim(brawler, { near: true });
    sim.press('lp');
    sim.press();
    sim.toHit();
    sim.hold([1, 0], mp, hp);
    sim.press();
    sim.tick(20);
    expect(sim.started()).toEqual([ground.auto[0], ground.special.side]);
  });
});

describe('the borrow, the table and the hash', () => {
  it('the chord of a move with borrow data starts the lent move', () => {
    const lender = ctx.content.styles.findIndex((s) => s.id === brawler.id);
    const found = styles.flatMap((style) => SLOTS.map((slot) => ({ style, slot, id: easyOf(style).ground.special[slot] })))
      .find(({ id }) => id !== undefined && move(id).buff?.borrow)!;
    const input = move(found.id);
    const lent = styles[lender]!.lends![input.buff!.borrow!.slot];
    const sim = new Sim(found.style);
    sim.f.buff = { move: ctx.content.moves.indexOf(input), ticksLeft: 100, style: lender };
    sim.hold(STICKS[found.slot][0]!, ...rules.easy.special);
    expect(sim.all('move_started')).toEqual([{ fighter: PLAYER, moveId: lent, cancelOf: null, easy: 'special' }]);
  });

  it('a style with no table has no easy input, and its presses do not wait', () => {
    const context = makeContext({ ...ctx.content, styles: styles.map((s) => ({ ...s, easy: undefined })) });
    const run = (mode: InputMode): GameEvent[] => {
      const sim = new Sim(brawler, { near: true, mode, context });
      sim.hitWithFirstNormal(brawler);
      sim.press('mp');
      sim.press('mp', 'hp');
      sim.tick(40);
      return sim.events;
    };
    expect(run('easy')).toEqual(run('manual'));
  });

  it('two runs with the same inputs give the same hash on each tick', () => {
    const run = (): { hashes: string[]; keys: unknown[] } => {
      const sim = new Sim(brawler);
      const hashes: string[] = [];
      for (const chord of CHORDS) {
        const [a, b] = rules.easy[chord];
        sim.press(a);
        sim.press(a, b);
        sim.press();
        for (let i = 0; i < 100; i++) {
          sim.tick();
          hashes.push(hashState(sim.state));
        }
      }
      return { hashes, keys: sim.easyKeys() };
    };
    const first = run();
    expect(first.keys).toEqual([undefined, 'special', undefined, 'hyper']);
    expect(run()).toEqual(first);
  });
});
