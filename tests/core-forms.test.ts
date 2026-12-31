// The forms of a style: a move that gives a form, a move that needs one, and the events `form_started` and `form_ended` (GDD, section 7;
// task 0761). Proposal, not confirmed by Bruno: each rule and each number. The numbers in the names are those of the tests in the design text.
import { describe, expect, it } from 'vitest';
import { checkContent } from '../src/content/check.ts';
import type { Button, ContentBundle, Move, Style } from '../src/content/schema.ts';
import {
  BUTTON_ORDER, createGame, DUMMY, hashState, makeContext, PLAYER, snapshot, step,
  type Command, type FighterState, type GameEvent, type GameState, type StepContext,
} from '../src/core/index.ts';
import { formBundle, formMoves, TEST_FORMS, testFighter, testHit, testMove, testMoves } from './helpers/bundle.ts';

const X = 60000;
/** So far away that no box of these tests touches it. */
const FAR = 40000;
/** So near that each box and the grab touch it. */
const NEAR = 7000;
/** The form frame and the plain end of each test move that gives a form. */
const FORM_FRAME = 14;
const PLAIN_END = 26;
const LOW = TEST_FORMS[0]!;
const WIDE = TEST_FORMS[1]!;

const maskOf = (buttons: readonly Button[]): number => buttons.reduce((mask, b) => mask | (1 << BUTTON_ORDER.indexOf(b)), 0);
const contextWith = (id: string, change: (m: Move) => Move): StepContext => makeContext(formBundle((m) => (m.id === id ? change(m) : m)));
/** The move with a box so short that it misses an opponent whose jab reaches it. */
const short = (m: Move): Move => ({ ...m, hits: [testHit({ fromFrame: 7, toFrame: 8, box: { x: 0, y: 9000, w: 100, h: 3000, reach: 0 } })] });

interface Options {
  context?: StepContext;
  /** The place of the dummy from the player, along the stage. */
  gap?: number;
  /** The dummy takes `input` commands, as a player does. */
  fights?: boolean;
  /** The buttons that the player holds in the whole test. */
  held?: readonly Button[];
}

/** Plays real inputs through `step`. */
class Sim {
  state: GameState;
  readonly events: GameEvent[] = [];
  readonly hashes: string[] = [];
  readonly ctx: StepContext;
  held: readonly Button[];

  constructor({ context = makeContext(formBundle()), gap = FAR, fights = false, held = [] }: Options = {}) {
    this.ctx = context;
    this.held = held;
    this.state = createGame({ seed: 1, dummyControl: fights ? 'player' : 'dummy' }, context);
    this.player.pos.x = X;
    this.dummy.pos.x = X + gap;
  }

  get player(): FighterState {
    return this.state.fighters[PLAYER]!;
  }

  get dummy(): FighterState {
    return this.state.fighters[DUMMY]!;
  }

  tick(...commands: Command[]): GameEvent[] {
    const { state, events } = step(this.state, commands, this.ctx);
    this.state = state;
    this.events.push(...events);
    this.hashes.push(hashState(state));
    return events;
  }

  wait(ticks: number): this {
    for (let i = 0; i < ticks; i++) this.tick();
    return this;
  }

  /** Presses this button on one tick, and lets it go on the next tick. The first frame of its move plays on the tick of the press. */
  press(button: Button, fighter = PLAYER): this {
    const held = fighter === PLAYER ? this.held : [];
    this.tick({ kind: 'input', fighter, x: 0, z: 0, buttons: maskOf([...held, button]) });
    this.tick({ kind: 'input', fighter, x: 0, z: 0, buttons: maskOf(held) });
    return this;
  }

  /** The motion down, down-forward, forward with this button, and then no input. */
  qcf(button: Button): this {
    this.tick({ kind: 'input', fighter: PLAYER, x: 0, z: 1, buttons: 0 });
    this.tick({ kind: 'input', fighter: PLAYER, x: 1, z: 1, buttons: 0 });
    this.tick({ kind: 'input', fighter: PLAYER, x: 1, z: 0, buttons: maskOf([button]) });
    this.tick({ kind: 'input', fighter: PLAYER, x: 0, z: 0, buttons: 0 });
    return this;
  }

  /** Plays until the move of the player is on this frame. */
  toFrame(frame: number): this {
    for (let i = 0; i < 100 && this.player.move?.frame !== frame; i++) this.tick();
    expect(this.player.move?.frame).toBe(frame);
    return this;
  }

  named(name: GameEvent['name']): GameEvent[] {
    return this.events.filter((e) => e.name === name);
  }

  details(name: GameEvent['name']): GameEvent['detail'][] {
    return this.named(name).map((e) => e.detail);
  }

  /** The ids of the moves that the player started. */
  moves(): unknown[] {
    return this.details('move_started').filter((d) => d.fighter === PLAYER).map((d) => d.moveId);
  }

  /** The reasons of each `form_ended`. */
  ends(): unknown[] {
    return this.details('form_ended').map((d) => d.reason);
  }

  /** The ticks from the start of this move to the event. The first frame is 1. */
  frameOf(moveId: string, e: GameEvent): number {
    return e.time - this.named('move_started').findLast((s) => s.detail.moveId === moveId)!.time + 1;
  }
}

/** A fighter that is in the form `low` on this frame of `o-enter`, after a miss. */
const inLow = (frame = FORM_FRAME, options: Options = {}): Sim => new Sim(options).press('mp').toFrame(frame);

it('the test content passes the content check', () => {
  expect(checkContent({ ...formBundle() }).problems).toEqual([]);
});

describe('1 and 2: a move that gives a form, with no more input', () => {
  it('starts the form on the form frame after a miss, with the ticks of the data', () => {
    const sim = inLow();
    expect(sim.details('form_started')).toEqual([{ fighter: PLAYER, moveId: 'o-enter', form: 'low', ticks: LOW.ticks }]);
    expect(sim.frameOf('o-enter', sim.named('form_started')[0]!)).toBe(FORM_FRAME);
    expect(sim.player).toMatchObject({ status: 'move', form: 0, formTicks: LOW.ticks, formsUsed: 1 });
  });

  it('ends the form after its time, and the move ends on the same tick and not before', () => {
    const sim = inLow().wait(60);
    const [start] = sim.named('form_started');
    const [end] = sim.named('form_ended');
    expect(end!.detail).toEqual({ fighter: PLAYER, form: 'low', reason: 'time' });
    expect(end!.time - start!.time).toBe(LOW.ticks);
    expect(sim.named('move_ended')).toEqual([
      { time: end!.time, name: 'move_ended', detail: { fighter: PLAYER, moveId: 'o-enter', frames: FORM_FRAME + LOW.ticks, reason: 'done' } },
    ]);
    expect(sim.events.filter((e) => e.time === end!.time).map((e) => e.name)).toEqual(['form_ended', 'move_ended', 'status_changed']);
    expect(sim.player).toMatchObject({ status: 'neutral', form: -1, formTicks: 0, move: null });
  });

  it('keeps the plain end of the move when the form time is over before it', () => {
    const context = makeContext({ ...formBundle(), styles: formBundle().styles.map((s) => (s.forms ? { ...s, forms: [{ ...LOW, ticks: 5 }, WIDE] } : s)) });
    const sim = new Sim({ context }).press('mp').wait(60);
    expect(sim.frameOf('o-enter', sim.named('form_ended')[0]!)).toBe(FORM_FRAME + 5);
    expect(sim.details('move_ended')).toMatchObject([{ frames: PLAIN_END, reason: 'done' }]);
  });

  it('does not walk, turn, jump, dash or crouch in the form', () => {
    const sim = inLow(PLAIN_END);
    const { pos, facing } = sim.player;
    for (const x of [-1, 0, -1, 1, 0, 1] as const) sim.tick({ kind: 'input', fighter: PLAYER, x, z: x === 0 ? 1 : 0, buttons: maskOf(['jump']) });
    expect(sim.player).toMatchObject({ status: 'move', form: 0, pos, facing });
    expect(sim.named('jumped')).toEqual([]);
    expect(sim.named('dash_started')).toEqual([]);
  });
});

describe('3: a follow move', () => {
  it.each([FORM_FRAME, PLAIN_END - 1, PLAIN_END, FORM_FRAME + LOW.ticks - 1])('starts on the tick after frame %i of the move before it', (frame) => {
    const sim = inLow(frame);
    const events = sim.tick({ kind: 'input', fighter: PLAYER, x: 0, z: 0, buttons: maskOf(['lp']) });
    expect(events.map((e) => [e.name, e.detail])).toEqual([
      ['form_ended', { fighter: PLAYER, form: 'low', reason: 'move' }],
      ['move_ended', { fighter: PLAYER, moveId: 'o-enter', frames: frame, reason: 'cancel' }],
      ['move_started', { fighter: PLAYER, moveId: 'o-open', cancelOf: 'o-enter' }],
    ]);
    expect(sim.player).toMatchObject({ status: 'move', form: -1, formTicks: 0, formsUsed: 1, move: { moveId: 'o-open', frame: 1 } });
  });

  it('starts from a press in the buffer on the first tick after the form frame', () => {
    const sim = inLow(FORM_FRAME - 4).press('lp').wait(10);
    const start = sim.named('move_started').find((e) => e.detail.moveId === 'o-open')!;
    expect(start.time).toBe(sim.named('form_started')[0]!.time + 1);
  });

  it.each(['stand', 'guard-all'] as const)('starts also after a contact with a dummy in the mode %s', (mode) => {
    const sim = new Sim({ gap: NEAR });
    sim.tick({ kind: 'set-dummy-mode', mode });
    sim.wait(3).press('mp').toFrame(FORM_FRAME).press('lp');
    expect(sim.named(mode === 'stand' ? 'hit' : 'guarded')).toHaveLength(1);
    expect(sim.moves()).toEqual(['o-enter', 'o-open']);
  });
});

describe('4: the button of a follow move with no fitting form', () => {
  it('starts no follow move from a free fighter', () => {
    expect(new Sim().press('lp').wait(30).moves()).toEqual(['t-jab']);
    // No other move has LK or MK alone.
    expect(new Sim().press('lk').wait(30).press('mk').wait(30).moves()).toEqual([]);
  });

  it('starts none in the other form', () => {
    // `o-kick` needs `wide`, and `o-end` needs `low`.
    expect(inLow().press('lk').wait(5).moves()).toEqual(['o-enter']);
    const wide = new Sim().qcf('hk').toFrame(FORM_FRAME);
    expect(wide.player.form).toBe(1);
    expect(wide.press('hp').wait(5).moves()).toEqual(['o-step']);
  });

  it('starts none before the form', () => {
    // The press leaves the buffer before the form frame.
    expect(new Sim().press('mp').wait(2).press('mk').wait(60).moves()).toEqual(['o-enter']);
  });

  it('starts none after the form: the press gives the normal of the free fighter', () => {
    const sim = inLow().wait(LOW.ticks);
    expect(sim.ends()).toEqual(['time']);
    expect(sim.press('lp').moves()).toEqual(['o-enter', 't-jab']);
  });
});

describe('5: a normal and a follow move on the same button', () => {
  it.each([FORM_FRAME, PLAIN_END + 3])('gives the follow move on frame %i', (frame) => {
    expect(inLow(frame).press('lp').moves()).toEqual(['o-enter', 'o-open']);
    expect(inLow(frame).press('hp').moves()).toEqual(['o-enter', 'o-end']);
  });

  it('gives the follow move also when the normal could start by the chain', () => {
    const context = contextWith('o-enter', (m) => ({ ...m, cancels: [{ into: 'chain', on: ['whiff'], fromFrame: 7, toFrame: PLAIN_END }] }));
    // Before the form, HP is the next step of the chain. In the form, it is the follow move.
    expect(inLow(FORM_FRAME - 1, { context }).press('hp').moves()).toEqual(['o-enter', 't-hook']);
    expect(inLow(FORM_FRAME, { context }).press('hp').moves()).toEqual(['o-enter', 'o-end']);
  });

  it('starts no normal after the plain end in a form that has no follow move on its button', () => {
    const sim = new Sim().qcf('hk').toFrame(PLAIN_END + 2).press('hp').press('mp').wait(3);
    expect(sim.player).toMatchObject({ form: 1, move: { moveId: 'o-step' } });
    expect(sim.moves()).toEqual(['o-step']);
  });

  it('puts the follow moves first in their group', () => {
    // The style lists `t-upper` before them. The hyper and the specials keep their place before the group.
    const moves = makeContext(formBundle()).movesByStyle.get('brawler')!;
    expect(moves.filter((m) => m.group === 'command').map((m) => m.id)).toEqual(['o-open', 'o-end', 'o-hold', 'o-sink', 'o-kick', 't-upper']);
    expect([...new Set(moves.map((m) => m.group))]).toEqual(['hyper', 'special', 'throw', 'command', 'normal']);
  });
});

describe('6: a hit on a fighter in a form', () => {
  it.each<[string, readonly Button[]]>([['no button', []], ['the guard button', ['guard']]])('connects and ends the form with %s held', (_name, held) => {
    // The jab of the dummy hits on its frame 5. The guard would end the form on frame 26, so the hit comes before it.
    const sim = inLow(FORM_FRAME, { gap: 9500, fights: true, held, context: contextWith('o-enter', short) });
    sim.press('lp', DUMMY).wait(8);
    expect(sim.named('guarded')).toEqual([]);
    const [hit] = sim.named('hit');
    expect(hit!.detail).toMatchObject({ attacker: DUMMY, target: PLAYER });
    expect(sim.named('form_ended')).toEqual([{ time: hit!.time, name: 'form_ended', detail: { fighter: PLAYER, form: 'low', reason: 'hit' } }]);
    expect(sim.details('move_ended').filter((d) => d.fighter === PLAYER)).toMatchObject([{ moveId: 'o-enter', reason: 'hit' }]);
    expect(sim.player).toMatchObject({ status: 'hitstun', form: -1, formTicks: 0 });
  });

  it('connects after the plain end too', () => {
    const sim = inLow(PLAIN_END, { gap: 9500, fights: true, context: contextWith('o-enter', short) });
    sim.press('lp', DUMMY).wait(8);
    expect(sim.ends()).toEqual(['hit']);
  });

  it('a grab ends the form with the reason hit too', () => {
    const sim = inLow(FORM_FRAME, { gap: 5000, fights: true, context: contextWith('o-enter', short) });
    sim.tick({ kind: 'input', fighter: DUMMY, x: 0, z: 0, buttons: maskOf(['lp', 'lk']) });
    sim.wait(8);
    expect(sim.named('grab_connected')).toHaveLength(1);
    expect(sim.ends()).toEqual(['hit']);
  });
});

describe('7: the guard button', () => {
  it('held from the start of the move ends the form on the plain end, and the fighter guards a hit on the next tick', () => {
    const sim = new Sim({ held: ['guard'], gap: 9500, fights: true, context: contextWith('o-enter', short) });
    sim.press('mp');
    // The jab of the dummy is active from its frame 5: on the tick after the plain end.
    sim.toFrame(PLAIN_END - 4).press('lp', DUMMY).wait(6);
    const [end] = sim.named('form_ended');
    expect(end!.detail).toEqual({ fighter: PLAYER, form: 'low', reason: 'guard' });
    expect(sim.frameOf('o-enter', end!)).toBe(PLAIN_END);
    expect(sim.details('move_ended')).toContainEqual({ fighter: PLAYER, moveId: 'o-enter', frames: PLAIN_END, reason: 'done' });
    expect(sim.named('guarded').map((e) => e.time)).toEqual([end!.time + 1]);
    expect(sim.named('hit')).toEqual([]);
  });

  it('pressed after the plain end ends the form and the move on that tick', () => {
    const sim = inLow(PLAIN_END + 5);
    const events = sim.tick({ kind: 'input', fighter: PLAYER, x: 0, z: 0, buttons: maskOf(['guard']) });
    expect(events.map((e) => [e.name, e.detail.reason])).toEqual([['form_ended', 'guard'], ['move_ended', 'done'], ['status_changed', undefined]]);
  });

  it('pressed and let go before the plain end changes nothing', () => {
    expect(inLow().press('guard').wait(60).ends()).toEqual(['time']);
  });
});

describe('8 and 9: each form comes one time in a flow', () => {
  /** `o-enter` gives `low`, `o-open` gives `wide`, and `o-sink` gives `low` again. */
  const threeMoves = (): Sim => inLow().press('lp').toFrame(FORM_FRAME).press('lp').wait(2);

  it('a used form does not start again, and the move ends at its plain end', () => {
    const sim = threeMoves().wait(60);
    expect(sim.moves()).toEqual(['o-enter', 'o-open', 'o-sink']);
    expect(sim.details('form_started').map((d) => d.form)).toEqual(['low', 'wide']);
    expect(sim.ends()).toEqual(['move', 'move']);
    expect(sim.details('move_ended').at(-1)).toEqual({ fighter: PLAYER, moveId: 'o-sink', frames: PLAIN_END, reason: 'done' });
    expect(sim.player.formsUsed).toBe(3);
  });

  it('starts no follow move of the used form', () => {
    expect(threeMoves().toFrame(FORM_FRAME).press('mk').wait(3).moves()).toEqual(['o-enter', 'o-open', 'o-sink']);
  });

  it('the same form starts again in a new flow', () => {
    const sim = threeMoves().wait(60).press('mp').wait(30);
    expect(sim.details('form_started').map((d) => d.form)).toEqual(['low', 'wide', 'low']);
    expect(sim.player.formsUsed).toBe(1);
  });
});

describe('10: a stop in the form', () => {
  /** The number of ticks that the form takes, with this change on one tick of it. */
  const ticksWith = (stop: (sim: Sim) => void): number => {
    const sim = inLow(PLAIN_END + 2);
    stop(sim);
    sim.wait(80);
    expect(sim.ends()).toEqual(['time']);
    return sim.named('form_ended')[0]!.time - sim.named('form_started')[0]!.time;
  };

  it('a hit stop and a freeze do not use the form time', () => {
    expect(ticksWith(() => undefined)).toBe(LOW.ticks);
    expect(ticksWith((sim) => {
      sim.player.hitStop = 9;
    })).toBe(LOW.ticks + 9);
    expect(ticksWith((sim) => {
      sim.state.freeze = 20;
    })).toBe(LOW.ticks + 20);
  });

  it('on the form frame gives one form', () => {
    const sim = inLow();
    sim.player.hitStop = 5;
    expect(sim.wait(80).named('form_started')).toHaveLength(1);
  });
});

describe('11: a cancel in the form', () => {
  it('before the plain end starts the special, and the form ends with move and stays used', () => {
    const sim = inLow(FORM_FRAME).qcf('lp');
    expect(sim.moves()).toEqual(['o-enter', 't-shot']);
    expect(sim.ends()).toEqual(['move']);
    expect(sim.details('move_started').at(-1)).toMatchObject({ cancelOf: 'o-enter' });
    expect(sim.player.formsUsed).toBe(1);
  });

  it('after the plain end starts nothing', () => {
    // QCF and LK is `t-rush`. LK alone is no follow move of this form.
    const sim = inLow(PLAIN_END).qcf('lk').wait(4);
    expect(sim.moves()).toEqual(['o-enter']);
    expect(sim.player.form).toBe(0);
  });

  it('into a jump ends the form with move', () => {
    const context = contextWith('o-enter', (m) => ({ ...m, cancels: [{ into: 'jump', on: ['whiff'], fromFrame: 7, toFrame: PLAIN_END }] }));
    const sim = inLow(FORM_FRAME, { context }).press('jump');
    expect(sim.ends()).toEqual(['move']);
    expect(sim.player).toMatchObject({ status: 'air', form: -1, formTicks: 0 });
  });

  it('before the form frame gives no form', () => {
    const sim = new Sim().press('mp').wait(4).qcf('lp').wait(60);
    expect(sim.moves()).toEqual(['o-enter', 't-shot']);
    expect(sim.named('form_started')).toEqual([]);
  });
});

describe('12: a follow move of the type grab', () => {
  it('starts in the form and takes a target that guards', () => {
    const sim = new Sim({ gap: NEAR });
    sim.tick({ kind: 'set-dummy-mode', mode: 'guard-all' });
    // The block stun of 11 ticks is over before the grab is active.
    sim.wait(3).press('mp').toFrame(PLAIN_END).press('mk').wait(8);
    expect(sim.named('guarded')).toHaveLength(1);
    expect(sim.moves()).toEqual(['o-enter', 'o-hold']);
    expect(sim.details('grab_connected')).toMatchObject([{ attacker: PLAYER, target: DUMMY, moveId: 'o-hold' }]);
  });

  it('starts by no cancel rule', () => {
    const context = contextWith('o-enter', (m) => ({ ...m, cancels: [{ into: 'command', on: ['whiff'], fromFrame: 1, toFrame: PLAIN_END }] }));
    const sim = new Sim({ context }).press('mp').wait(2).press('mk').press('lp').wait(2);
    expect(sim.moves()).toEqual(['o-enter']);
  });
});

describe('13: armor in the form', () => {
  it('of the move keeps the form', () => {
    const context = contextWith('o-enter', (m) => ({ ...short(m),armor: { fromFrame: 1, toFrame: PLAIN_END, hits: 1, strengths: ['light'] } }));
    const sim = inLow(FORM_FRAME, { context, gap: 9500, fights: true }).press('lp', DUMMY).wait(60);
    expect(sim.details('hit')).toMatchObject([{ target: PLAYER, armor: 'move' }]);
    expect(sim.ends()).toEqual(['time']);
  });

  it('of the body keeps the form after the plain end, and the advantage counts no ticks for the target', () => {
    const fighters = [testFighter('fox', { bodyType: 'large' }), testFighter('dummy', { styleId: 'plain' })];
    const context = makeContext(formBundle((m) => (m.id === 'o-enter' ? short(m) : m), fighters));
    const sim = inLow(PLAIN_END, { context, gap: 9500, fights: true }).press('lp', DUMMY).wait(60);
    // The jab hits on its frame 5 of 14, so its fighter needs 9 more ticks. The target is after its plain end, so it needs 0.
    expect(sim.details('hit')).toMatchObject([{ target: PLAYER, armor: true, advantage: -9 }]);
    expect(sim.ends()).toEqual(['time']);
  });
});

describe('14: a reset of the room in a form', () => {
  it('gives the three fields their start values, with no form event', () => {
    const sim = inLow();
    sim.tick({ kind: 'training-reset', dummyPlace: 'center' });
    expect(sim.player).toMatchObject({ status: 'neutral', move: null, form: -1, formTicks: 0, formsUsed: 0 });
    expect(sim.named('form_ended')).toEqual([]);
    const { form, formTicks, formsUsed } = createGame({ seed: 1 }, sim.ctx).fighters[PLAYER]!;
    expect({ form, formTicks, formsUsed }).toEqual({ form: -1, formTicks: 0, formsUsed: 0 });
  });
});

describe('15: the copy of the state and the hash', () => {
  it('the copy has the three fields, and each of them changes the hash', () => {
    const { state } = inLow();
    const copy = snapshot(state);
    expect(copy.fighters[PLAYER]).toMatchObject({ form: 0, formTicks: LOW.ticks, formsUsed: 1 });
    expect(hashState(copy)).toBe(hashState(state));
    for (const field of ['form', 'formTicks', 'formsUsed'] as const) {
      const other = snapshot(state);
      other.fighters[PLAYER]![field] += 1;
      expect(hashState(other)).not.toBe(hashState(state));
    }
  });

  it('two runs with the same inputs have the same hash on each tick', () => {
    const play = (): Sim => inLow().press('lp').toFrame(FORM_FRAME).press('lk').wait(40);
    const [one, two] = [play(), play()];
    expect(one.moves()).toEqual(['o-enter', 'o-open', 'o-kick']);
    expect(one.hashes).toEqual(two.hashes);
    expect(one.events).toEqual(two.events);
  });
});

describe('16: the content check', () => {
  const problemsOf = (bundle: ContentBundle): string[] => checkContent({ ...bundle }).problems.map((p) => p.message);
  const problemsWith = (id: string, change: (m: Move) => object): string[] => problemsOf(formBundle((m) => (m.id === id ? { ...m, ...change(m) } : m)));
  const problemsOfStyle = (change: (s: Style) => object): string[] =>
    problemsOf({ ...formBundle(), styles: formBundle().styles.map((s) => (s.id === 'brawler' ? { ...s, ...change(s) } : s)) });

  it('refuses two forms with the same id', () => {
    expect(problemsOfStyle(() => ({ forms: [LOW, WIDE, LOW] }))).toEqual(['brawler: forms: two forms have the id "low"']);
  });

  it('refuses more than eight forms, and a form with no time', () => {
    expect(problemsOfStyle(() => ({ forms: Array.from({ length: 9 }, (_, i) => ({ ...LOW, id: `low-${i}` })) }))).toHaveLength(1);
    expect(problemsOfStyle(() => ({ forms: [LOW, { ...WIDE, ticks: 0 }] }))).toHaveLength(1);
  });

  it('refuses a name that is no form of the style, also of a second style with the move', () => {
    expect(problemsWith('o-end', () => ({ form: { needs: 'high' } }))).toEqual(['brawler: "o-end" needs the form "high", and the style has no such form']);
    expect(problemsWith('o-step', () => ({ form: { gives: 'high', fromFrame: FORM_FRAME } })))
      .toEqual(['brawler: "o-step" gives the form "high", and the style has no such form']);
    const bundle = formBundle();
    const styles = bundle.styles.map((s) => (s.id === 'plain' ? { ...s, moves: [...s.moves, 'o-end'] } : s));
    expect(problemsOf({ ...bundle, styles })).toEqual(['plain: "o-end" needs the form "low", and the style has no such form']);
  });

  it('refuses a form that no move gives, and a form that no move needs', () => {
    const without = (...ids: string[]) => (s: Style): object => ({ moves: s.moves.filter((id) => !ids.includes(id)) });
    expect(problemsOfStyle(without('o-step', 'o-open'))).toEqual(['brawler: forms: no move of the style gives the form "wide"']);
    expect(problemsOfStyle(without('o-sink', 'o-kick'))).toEqual(['brawler: forms: no move of the style needs the form "wide"']);
  });

  it.each<[string, string, (m: Move) => object, string]>([
    ['no value', 'o-enter', () => ({ form: {} }), 'form: it needs "needs" or "gives"'],
    ['gives with no form frame', 'o-enter', () => ({ form: { gives: 'low' } }), 'form: "gives" and "fromFrame" come together'],
    ['a form frame with no gives', 'o-end', () => ({ form: { needs: 'low', fromFrame: 14 } }), 'form: "gives" and "fromFrame" come together'],
    ['a form frame on the last active frame', 'o-enter', () => ({ form: { gives: 'low', fromFrame: 8 } }), 'form: fromFrame 8 is not after the last active frame 8'],
    ['a form frame after the plain end', 'o-enter', () => ({ form: { gives: 'low', fromFrame: 27 } }), 'form: fromFrame 27 is after the last frame 26'],
    ['a move that needs the form that it gives', 'o-open', () => ({ form: { needs: 'wide', gives: 'wide', fromFrame: 14 } }),
      'form: "needs" and "gives" must be two different forms, and both are "wide"'],
    ['a move from a run that needs a form', 'o-end', () => ({ onlyFrom: 'run' }), 'form: a move that needs a form has no "onlyFrom", and it has "run"'],
    ['a normal that needs a form', 'o-end', () => ({ group: 'normal', chainStep: 6 }), 'form: a move that needs a form has no chainStep'],
    ['a grab that gives a form', 'o-hold', () => ({ form: { needs: 'low', gives: 'wide', fromFrame: 14 } }),
      'form: "gives" is only for the types "strike" and "rush", and not for "grab"'],
    ['a move that ends on landing', 'o-step', () => ({ endsOnLanding: true, selfMotion: [{ fromFrame: 1, toFrame: 1, vx: 0, vy: 600 }] }),
      'form: a move that ends on landing has no fixed last frame, so it gives no form'],
    ['a move in the air', 'o-end', () => ({ stance: 'air', endsOnLanding: true }), 'form: only a move with the stance "ground" has form data'],
  ])('refuses %s', (_name, id, change, problem) => {
    expect(problemsWith(id, change)).toContain(`${id}: ${problem}`);
  });

  it.each([[9], [26]])('takes the form frame %i: the first and the last recovery frame', (fromFrame) => {
    expect(problemsWith('o-enter', () => ({ form: { gives: 'low', fromFrame } }))).toEqual([]);
  });

  it('refuses a lent move with form data', () => {
    expect(problemsOfStyle(() => ({ lends: ['o-step', 't-shot', 't-rush'] })))
      .toEqual(['brawler: lends: "o-step" has form data, and the style that borrows it can have no such form']);
  });

  it('refuses two follow moves of one form with the same input', () => {
    expect(problemsWith('o-end', (m) => ({ input: { ...m.input, buttons: ['lp'] } })))
      .toEqual(['brawler: "o-end" and "o-open" have the same input (ground in the form low none lp)']);
  });

  it('does not count a follow move as the target of a cancel', () => {
    const noCommand = formBundle((m) => (m.id === 'o-enter' ? { ...m, cancels: [{ into: 'command', on: ['hit'], fromFrame: 7, toFrame: 26 }] } : m));
    const styles = noCommand.styles.map((s) => ({ ...s, moves: s.moves.filter((id) => id !== 't-upper') }));
    expect(problemsOf({ ...noCommand, styles })).toContain('brawler: "o-enter" cancels into "command", but the style has no such move');
  });
});

describe('17: a style with no forms', () => {
  it('gives no form event, and the forms of another style change no event of its moves', () => {
    const plain = [testFighter('fox', { styleId: 'plain' }), testFighter('dummy', { styleId: 'plain' })];
    const play = (context: StepContext): Sim => new Sim({ context, gap: NEAR }).press('lp').wait(20).press('hp').wait(40).qcf('lp').wait(60);
    const sim = play(makeContext(formBundle(undefined, plain)));
    const alone = play(makeContext({ ...formBundle(undefined, plain), moves: testMoves(), styles: [{ id: 'plain', name: 'Plain', moves: testMoves().map((m) => m.id) }] }));
    expect(sim.named('hit').length).toBeGreaterThan(1);
    expect(sim.events.filter((e) => e.name.startsWith('form_'))).toEqual([]);
    expect(sim.events).toEqual(alone.events);
    expect(sim.player).toMatchObject({ form: -1, formTicks: 0, formsUsed: 0 });
  });

  it('gives no form for a move with a form that its style does not have', () => {
    const own = [...testMoves(), ...formMoves()].map((m) => m.id);
    const sim = new Sim({ context: makeContext({ ...formBundle(), styles: [{ id: 'brawler', name: 'Brawler', moves: own }, { id: 'plain', name: 'Plain', moves: [] }] }) });
    sim.press('mp').wait(60);
    expect(sim.named('form_started')).toEqual([]);
    expect(sim.details('move_ended')).toMatchObject([{ frames: PLAIN_END, reason: 'done' }]);
  });
});

describe('a form and a series', () => {
  it('the next part starts when the form ends by its time', () => {
    const part = testMove({
      id: 'o-part', name: 'Form enter', strength: 'medium', group: 'command', chainStep: null, onlyFrom: 'link', input: { motion: 'none', buttons: ['mp'] }, cancels: [],
    });
    const bundle = formBundle((m) => (m.id === 'o-enter' ? { ...m, group: 'command', chainStep: null, link: { to: 'o-part' } } : m));
    const styles = bundle.styles.map((s) => (s.forms ? { ...s, moves: [...s.moves, part.id] } : s));
    const content = { ...bundle, moves: [...bundle.moves, part], styles };
    expect(checkContent(content).problems).toEqual([]);
    const sim = new Sim({ context: makeContext(content) }).press('mp').wait(60);
    const [end] = sim.named('form_ended');
    expect(end!.detail.reason).toBe('time');
    expect(sim.named('move_started').at(-1)).toMatchObject({ time: end!.time, detail: { moveId: 'o-part', linkOf: 'o-enter' } });
  });
});
