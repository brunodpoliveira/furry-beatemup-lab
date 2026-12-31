// The auto step of the easy mode (docs/styles/EASY.md, section 6), with the real content and through `step`.
// Repeated presses of one attack button go through the auto list of the style. A step opens no new cancel.

import { describe, expect, it } from 'vitest';
import { PLANE_BUTTONS, type Button, type CancelCause, type Move, type Style } from '../src/content/schema.ts';
import {
  BUTTON_ORDER, createGame, DUMMY, makeContext, PLAYER, pushBox, step,
  type Command, type FighterState, type GameEvent, type GameState, type InputMode, type StepContext,
} from '../src/core/index.ts';
import { loadContext } from './helpers/context.ts';
import { noteState, withHashes } from './helpers/state-check.ts';

const ctx = loadContext();
const { rules, styles, fighters } = ctx.content;
const { multiPressTicks } = rules.input;
const FULL_METER = rules.meter.bars * rules.meter.barPoints;
const JUMP = 'jump';
const STANCES = ['ground', 'air'] as const;

function move(id: string | undefined): Move {
  const m = ctx.moveById.get(id ?? '');
  if (!m) throw new Error(`no move "${id}"`);
  return m;
}

function easyOf(styleId: string): NonNullable<Style['easy']> {
  const easy = ctx.styleById.get(styleId)?.easy;
  if (!easy) throw new Error(`the style "${styleId}" has no easy table`);
  return easy;
}

const fighterOf = (styleId: string): string => fighters.find((f) => f.styleId === styleId)!.id;

interface Options {
  readonly mode?: InputMode;
  readonly context?: StepContext;
  /** The dummy touches the player. Else it is at its start point, out of the way. */
  readonly near?: boolean;
}

class Sim {
  state: GameState;
  readonly events: GameEvent[] = [];
  readonly hashes: string[] = [];
  private readonly context: StepContext;

  constructor(fighterId: string, { mode = 'easy', context = ctx, near = false }: Options = {}) {
    this.context = context;
    this.state = createGame({ seed: 1, playerFighter: fighterId, playerInputMode: mode, playerMeter: FULL_METER }, context);
    if (!near) return;
    const contact = this.state.fighters.reduce((sum, f) => sum + f.pos.x - pushBox(f, context).x0, 0);
    this.state.fighters[DUMMY]!.pos.x = this.f.pos.x + contact;
  }

  get f(): FighterState {
    return this.state.fighters[PLAYER]!;
  }

  run(...commands: Command[]): void {
    const result = step(this.state, commands, this.context);
    this.state = result.state;
    this.events.push(...result.events);
    noteState(this.state, this.hashes);
  }

  tick(count = 1): void {
    for (let i = 0; i < count; i++) this.run();
  }

  /** Sets the held buttons, then plays one tick. */
  press(...buttons: Button[]): void {
    this.run({ kind: 'input', fighter: PLAYER, x: 0, z: 0, buttons: buttons.reduce((m, b) => m | (1 << BUTTON_ORDER.indexOf(b)), 0) });
  }

  /** One press of the button, and its release on the next tick. */
  tap(button: Button): void {
    this.press(button);
    this.press();
  }

  /** Plays ticks until this is true. False: it did not come in 60 ticks. */
  until(done: () => boolean): boolean {
    for (let i = 0; i < 60 && !done(); i++) this.tick();
    return done();
  }

  /** The fighter plays this move now. The move is on this frame, and it has this result. */
  force(m: Move, frame: number, result: CancelCause): void {
    if (m.stance === 'air') {
      this.tap(JUMP);
      this.tick(4);
      expect(this.f).toMatchObject({ status: 'air', grounded: false });
    }
    this.f.status = 'move';
    this.f.statusTicks = 100;
    this.f.chainUsed = [m.id];
    // With no open group, no other move replaces this one.
    this.f.move = { moveId: m.id, frame, result, hitLog: [], landedAtFrame: 0, armorLeft: 0, buttons: [], openGroups: [] };
  }

  all(name: GameEvent['name']): GameEvent['detail'][] {
    return this.events.filter((e) => e.name === name && e.detail.fighter === PLAYER).map((e) => e.detail);
  }

  started(): unknown[] {
    return this.all('move_started').map((d) => d.moveId);
  }

  autoSteps(): unknown[] {
    return this.all('move_started').filter((d) => d.easy === 'auto').map((d) => d.moveId);
  }

  hasHit(moveId: string): boolean {
    return this.events.some((e) => e.name === 'hit' && e.detail.attacker === PLAYER && e.detail.moveId === moveId);
  }
}

/** The events of the starts when each entry of the list comes from the entry before it. The first one is a manual start. */
function startsOf(auto: readonly string[]): unknown[] {
  return auto.filter((id) => id !== JUMP).map((moveId, i) => (
    { fighter: PLAYER, moveId, cancelOf: auto[i - 1] ?? null, ...(i > 0 ? { easy: 'auto' } : {}) }
  ));
}

/** True: the ground list ends with the follow jump, so the air list comes after it. The list of a style with forms can end on the ground. */
const hasJump = (fighterId: string): boolean => easyOf(ctx.fighterById.get(fighterId)!.styleId).ground.auto.includes(JUMP);

/**
 * Presses `lp` one time for each entry of the two lists, on the tick after the hit of the entry before it.
 * With no follow jump in the ground list, it plays the ground list only.
 */
function playLists(fighterId: string, options: Options = {}): Sim {
  const { ground, air } = easyOf(ctx.fighterById.get(fighterId)!.styleId);
  const sim = new Sim(fighterId, { near: true, ...options });
  for (const entry of [...ground.auto, ...(hasJump(fighterId) ? air.auto : [])]) {
    sim.tap('lp');
    if (!sim.until(() => (entry === JUMP ? sim.all('jumped').length > 0 : sim.hasHit(entry)))) break;
  }
  return sim;
}

describe('repeated presses of lp', () => {
  it.each(fighters.map((f) => f.id))('%s: go through the ground list, the follow jump of the list and the air list', (fighterId) => {
    const { ground, air } = easyOf(ctx.fighterById.get(fighterId)!.styleId);
    const sim = playLists(fighterId);
    const jumps = hasJump(fighterId);
    expect(sim.all('move_started')).toEqual([...startsOf(ground.auto), ...(jumps ? startsOf(air.auto) : [])]);
    expect(sim.all('jumped').map((d) => d.kind)).toEqual(jumps ? ['follow'] : []);
    // No step is a hyper, and no step costs meter. No step reads a motion.
    expect(sim.started().map((id) => move(String(id)).group)).not.toContain('hyper');
    expect(sim.all('meter_changed').map((d) => d.cause)).not.toContain('cost');
    expect(sim.all('motion_read')).toEqual([]);
  });

  it.each(fighters.map((f) => f.id).filter((id) => !hasJump(id)))('%s: go through the air list after the launcher and its jump', (fighterId) => {
    const { styleId } = ctx.fighterById.get(fighterId)!;
    const { auto } = easyOf(styleId).air;
    const launcher = ctx.movesByStyle.get(styleId)!.find((m) => m.stance === 'ground' && !m.form?.needs && m.cancels.some((c) => c.into === 'jump'))!;
    expect(launcher.input.motion).toBe('forward');
    const sim = new Sim(fighterId, { near: true });
    const stick = { kind: 'input', fighter: PLAYER, x: sim.f.facing, z: 0 } as const;
    sim.run({ ...stick, buttons: launcher.input.buttons.reduce((m, b) => m | (1 << BUTTON_ORDER.indexOf(b)), 0) });
    sim.press();
    expect(sim.until(() => sim.hasHit(launcher.id))).toBe(true);
    sim.until(() => sim.f.hitStop === 0 && sim.f.move!.frame >= launcher.cancels[0]!.fromFrame);
    sim.tap(JUMP);
    for (const entry of auto) {
      sim.tap('lp');
      expect(sim.until(() => sim.hasHit(entry)), entry).toBe(true);
    }
    expect(sim.all('move_started')).toEqual([{ fighter: PLAYER, moveId: launcher.id, cancelOf: null }, ...startsOf(auto)]);
  });

  it.each(fighters.map((f) => f.id))('%s: give a manual fighter the result of a style with no easy table', (fighterId) => {
    const { auto } = easyOf(ctx.fighterById.get(fighterId)!.styleId).ground;
    const context = makeContext({ ...ctx.content, styles: styles.map((s) => ({ ...s, easy: undefined })) });
    const manual = playLists(fighterId, { mode: 'manual' });
    expect(manual.started()).toEqual([auto[0]]);
    expect(manual.events).toEqual(playLists(fighterId, { mode: 'manual', context }).events);
    // An easy fighter with no table has no auto list.
    expect(playLists(fighterId, { context }).events).toEqual(manual.events);
  });

  it('give the same hash on each tick of two runs', () => {
    const run = (): Sim => playLists('fox');
    const first = withHashes(run);
    expect(first.autoSteps().length).toBeGreaterThan(5);
    expect(withHashes(run).hashes).toEqual(first.hashes);
  });
});

describe('the cancel rules of a step', () => {
  it.each(styles.map((s) => s.id))('%s: a step starts only where the cancel data has the result of the move', (styleId) => {
    for (const stance of STANCES) {
      const { auto } = easyOf(styleId)[stance];
      auto.slice(0, -1).forEach((id, i) => {
        const from = move(id);
        const entry = auto[i + 1]!;
        const group = entry === JUMP ? JUMP : move(entry).group;
        const cancel = from.cancels.find((c) => c.into === (group === 'normal' ? 'chain' : group))!;
        for (const result of ['hit', 'guard', 'whiff'] as const) {
          for (const frame of [cancel.fromFrame - 1, cancel.fromFrame, cancel.toFrame]) {
            const sim = new Sim(fighterOf(styleId));
            sim.force(from, frame, result);
            const jumps = sim.all('jumped').length;
            sim.press('lp');
            const starts = cancel.on.includes(result) && frame >= cancel.fromFrame;
            const at = `${id} to ${entry}, ${result}, frame ${frame}`;
            expect(sim.all('move_started'), at).toEqual(starts && entry !== JUMP ? [{ fighter: PLAYER, moveId: entry, cancelOf: id, easy: 'auto' }] : []);
            expect(sim.all('jumped').length - jumps, at).toBe(starts && entry === JUMP ? 1 : 0);
          }
        }
      });
    }
  });

  it.each(styles.map((s) => s.id))('%s: a normal that hits nothing gives no step', (styleId) => {
    const sim = new Sim(fighterOf(styleId));
    for (let i = 0; i < 30; i++) sim.tap('lp');
    expect(sim.started().length).toBeGreaterThan(1);
    expect(sim.all('move_started').every((d) => d.cancelOf === null && !('easy' in d))).toBe(true);
  });

  it('a guarded normal gives the next normal, and a guarded launcher gives no jump', () => {
    const { auto } = easyOf('brawler').ground;
    const sim = new Sim('fox', { near: true });
    sim.run({ kind: 'set-dummy-mode', mode: 'guard-all' });
    // The list has a low hit, so the dummy holds Down for it.
    sim.run({ kind: 'set-dummy-height', height: 'match' });
    sim.tick(2);
    for (const entry of auto) {
      sim.tap('lp');
      sim.until(() => sim.events.some((e) => e.name === 'guarded' && e.detail.moveId === entry));
    }
    expect(sim.events.filter((e) => e.name === 'hit')).toEqual([]);
    expect(sim.events.filter((e) => e.name === 'guarded').map((e) => e.detail.moveId)).toEqual(auto.slice(0, -1));
    expect(sim.all('move_started').slice(0, auto.length - 1)).toEqual(startsOf(auto));
    expect(sim.all('jumped')).toEqual([]);
  });

  it.each(styles.map((s) => s.id))('%s: the last entry and a move that is not in the list give no step', (styleId) => {
    const table = easyOf(styleId);
    for (const stance of STANCES) {
      const { auto } = table[stance];
      const others = ctx.movesByStyle.get(styleId)!.filter((m) => m.stance === stance && !auto.includes(m.id));
      const last = auto.at(-1)!;
      const from = [...others, ...(last === JUMP ? [] : [move(last)])].filter((m) => m.cancels.length > 0);
      expect(from.length, stance).toBeGreaterThan(0);
      for (const m of from) {
        for (const frame of new Set(m.cancels.map((c) => c.fromFrame))) {
          const sim = new Sim(fighterOf(styleId));
          sim.force(m, frame, 'hit');
          const jumps = sim.all('jumped').length;
          sim.press('lp');
          expect(sim.autoSteps(), m.id).toEqual([]);
          expect(sim.all('jumped'), m.id).toHaveLength(jumps);
        }
      }
    }
  });
});

describe('the presses of a step', () => {
  const { auto, special } = easyOf('brawler').ground;
  const [mp, hp] = rules.easy.special;
  /** A normal of the list with the input `mp`. The same button again has no manual chain from it. */
  const from = auto.find((id) => move(id).input.buttons.includes(mp))!;
  const next = auto[auto.indexOf(from) + 1]!;

  function afterHit(): Sim {
    const sim = new Sim('fox');
    sim.force(move(from), move(from).cancels[0]!.fromFrame, 'hit');
    return sim;
  }

  it('one press gives one step', () => {
    const sim = playLists('fox');
    expect(sim.f.input.presses.filter((p) => !p.used)).toEqual([]);
    const held = new Sim('fox', { near: true });
    held.press('lp');
    held.press();
    held.until(() => held.hasHit(auto[0]!));
    // The button stays down, so there is no new press.
    held.press('lp');
    held.tick(60);
    expect(held.started()).toEqual(auto.slice(0, 2));
  });

  it('a chord button waits for `multiPressTicks` ticks', () => {
    const sim = afterHit();
    sim.press(mp);
    sim.tick(multiPressTicks - 1);
    expect(sim.started()).toEqual([]);
    sim.tick();
    expect(sim.all('move_started')).toEqual([{ fighter: PLAYER, moveId: next, cancelOf: from, easy: 'auto' }]);
  });

  it('the other chord button in that time gives the special, and no step', () => {
    const sim = afterHit();
    sim.press(mp);
    sim.press(mp, hp);
    sim.tick(10);
    expect(sim.all('move_started')).toEqual([{ fighter: PLAYER, moveId: special.neutral, cancelOf: from, easy: 'special' }]);
  });

  it('a manual cancel comes before a step', () => {
    const sim = new Sim('fox');
    sim.force(move(auto[0]), move(auto[0]).cancels[0]!.fromFrame, 'hit');
    sim.press('mk');
    sim.tick(multiPressTicks);
    const manual = ctx.movesByStyle.get('brawler')!.find((m) => m.stance === 'ground' && m.group === 'normal' && m.input.buttons[0] === 'mk')!;
    expect(manual.id).not.toBe(auto[1]);
    expect(sim.all('move_started')).toEqual([{ fighter: PLAYER, moveId: manual.id, cancelOf: auto[0] }]);
  });

  it('the guard button gives no step', () => {
    const sim = new Sim('fox');
    sim.force(move(auto[0]), move(auto[0]).cancels[0]!.fromFrame, 'hit');
    sim.press('guard');
    sim.tick(3);
    expect(sim.started()).toEqual([]);
  });

  it.each(PLANE_BUTTONS)('the button %s gives no step, and an attack button after it still gives one', (button) => {
    const sim = new Sim('fox');
    sim.force(move(auto[0]), move(auto[0]).cancels[0]!.fromFrame, 'hit');
    sim.press(button);
    sim.tick(3);
    expect(sim.started()).toEqual([]);
    sim.press(button, 'lp');
    expect(sim.all('move_started')).toEqual([{ fighter: PLAYER, moveId: auto[1], cancelOf: auto[0], easy: 'auto' }]);
  });
});
