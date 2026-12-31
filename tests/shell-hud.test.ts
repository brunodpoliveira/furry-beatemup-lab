// The display model of the training room and the hit effects (GDD, section 10). No DOM: only the pure part of hud.ts.

import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import {
  BUTTON_ORDER, createGame, DUMMY, hashState, makeContext, PLAYER, planeZ, step,
  type Command, type FighterState, type GameEvent, type GameState, type Sign,
} from '../src/core/index.ts';
import type { Button } from '../src/content/schema.ts';
import { createEffects, EFFECT_TICKS, effectAge, effectsOf, trackProjectiles, type Effect } from '../src/shell/effects.ts';
import { clockLine, clockModel, EMPTY_MEMORY, formLine, frameCells, HISTORY_ROWS, hudModel, keyLines, massLine, massPips, MAX_HELD, METER_FLASH_TICKS, METER_TEXT_TICKS, noteHud, nowLines, SIZE_WORD_TICKS, type HudMemory, type HudModel, type MoveRecord } from '../src/shell/hud.ts';
import { LAYOUTS } from '../src/shell/input.ts';
import { loadContext } from './helpers/context.ts';
import { circleBundle, testContext, testMove } from './helpers/bundle.ts';

const ctx = testContext();

/** A training room that feeds the display and the effects as main.ts does. */
class Room {
  state: GameState;
  memory: HudMemory = EMPTY_MEMORY;
  readonly effects: Effect[] = [];
  readonly events: GameEvent[] = [];

  constructor(gap = 6000) {
    this.state = createGame({ seed: 1 }, ctx);
    const [player, dummy] = this.state.fighters;
    if (player && dummy) player.pos.x = dummy.pos.x - gap;
  }

  tick(commands: readonly Command[] = []): void {
    const before = trackProjectiles(this.state, ctx);
    const result = step(this.state, commands, ctx);
    this.state = result.state;
    this.events.push(...result.events);
    this.memory = noteHud(this.memory, result.events, this.state, ctx);
    this.effects.push(...effectsOf(result.events, this.state, before, ctx));
  }

  run(ticks: number): void {
    for (let i = 0; i < ticks; i++) this.tick();
  }

  hold(x: Sign, z: Sign, buttons: readonly Button[] = [], ticks = 1): void {
    this.tick([{ kind: 'input', fighter: PLAYER, x, z, buttons: buttons.reduce((m, b) => m | (1 << BUTTON_ORDER.indexOf(b)), 0) }]);
    this.run(ticks - 1);
  }

  tap(...buttons: Button[]): void {
    this.hold(0, 0, buttons);
    this.hold(0, 0);
  }

  qcf(): void {
    this.hold(0, 1, [], 2);
    this.hold(1, 1, [], 2);
    this.hold(1, 0, [], 2);
  }

  until(done: () => boolean, cap = 300): void {
    for (let i = 0; !done(); i++) {
      if (i >= cap) throw new Error('the room never got there');
      this.tick();
    }
  }

  named(name: GameEvent['name']): GameEvent[] {
    return this.events.filter((e) => e.name === name);
  }

  get model(): HudModel {
    const model = hudModel(this.state, this.memory, ctx);
    if (!model) throw new Error('no model');
    return model;
  }
}

const phases = (model: HudModel): string => (model.frames?.cells ?? []).map((c) => c.phase[0]).join('');
const marks = (model: HudModel): number[] => (model.frames?.cells ?? []).flatMap((c, i) => (c.mark ? [i + 1] : []));

describe('the input history display', () => {
  it('shows the newest entry first, with arrows, button names and the ticks held', () => {
    const room = new Room(20000);
    room.hold(1, 0, [], 5);
    room.hold(1, 1, ['lp', 'guard'], 3);
    room.hold(0, 0, [], 2);
    expect(room.model.inputs).toEqual([
      { held: 2, arrow: '·', buttons: '' },
      { held: 3, arrow: '↘', buttons: 'LP+GRD' },
      { held: 5, arrow: '→', buttons: '' },
    ]);
  });

  it('names the two plane buttons PLB and PLF', () => {
    const room = new Room(20000);
    room.hold(0, 0, ['plane-back']);
    room.hold(0, 0, ['plane-front']);
    expect(room.model.inputs.map((row) => row.buttons)).toEqual(['PLF', 'PLB']);
  });

  it('shows the last 20 entries and caps a long hold', () => {
    const room = new Room(20000);
    for (let i = 0; i < 15; i++) {
      room.hold(0, 0, ['guard'], 1 + (i % 3));
      room.hold(0, 0, []);
    }
    expect(room.state.fighters[PLAYER]?.input.history).toHaveLength(30);
    expect(room.model.inputs).toHaveLength(HISTORY_ROWS);
    room.run(MAX_HELD + 50);
    expect(room.model.inputs[0]?.held).toBe(MAX_HELD);
  });
});

describe('the frame data display', () => {
  it('has one cell for each frame and marks the frame of the hit', () => {
    const room = new Room();
    room.tap('lp');
    room.until(() => room.state.fighters[PLAYER]?.status === 'neutral');
    expect(room.model.frames).toMatchObject({ name: 'Test jab', startup: 4, active: 3, recovery: 7 });
    expect(phases(room.model)).toBe('ssssaaarrrrrrr');
    expect(marks(room.model)).toEqual([5]);
    expect(room.model.frames?.cells.every((c) => c.played)).toBe(true);
    // 14 ticks of hit stun, and 9 of 14 frames left.
    expect(room.named('hit')[0]?.detail.advantage).toBe(5);
    expect(room.model.frames?.result).toBe('on hit: +5');
  });

  it('fills the cells while the move plays', () => {
    const room = new Room(20000);
    room.tap('lp');
    room.tick();
    expect(room.model.frames?.cells.filter((c) => c.played)).toHaveLength(3);
    expect(room.model.frames?.result).toBe('no hit');
  });

  it('shows a guarded hit as a guard mark with its advantage', () => {
    const room = new Room();
    room.tick([{ kind: 'set-dummy-mode', mode: 'guard-all' }]);
    room.run(2);
    room.tap('lp');
    room.until(() => room.named('guarded').length > 0);
    expect(room.model.frames?.cells[4]?.mark).toBe('guard');
    expect(room.model.frames?.result).toBe('on guard: +1');
    expect(room.model.combo.kind).toBe('none');
    expect(room.model.dummy.mode).toBe('guard all');
  });

  it('leaves the frames after a cancel not played, and starts the bar of the next move', () => {
    const room = new Room();
    room.tap('lp');
    room.until(() => room.named('hit').length > 0);
    const first = room.memory.last;
    room.tap('hp');
    room.until(() => room.named('move_started').length === 2);
    expect(room.named('move_ended')[0]?.detail.reason).toBe('cancel');
    expect(first?.marks).toEqual([{ frame: 5, contact: 'hit' }]);
    expect(room.model.frames).toMatchObject({ name: 'Test hook', result: 'no hit' });
  });

  it('counts the air frames of a move that ends on landing', () => {
    const room = new Room(20000);
    room.tap('jump');
    room.run(3);
    room.tap('lp');
    room.until(() => room.state.fighters[PLAYER]?.status === 'neutral');
    const { frames } = room.model;
    expect(phases(room.model)).toMatch(/^s{4}a{7,}r{4}$/);
    expect(frames?.cells.some((c) => c.phase === 'air')).toBe(true);
    expect(frames?.cells).toHaveLength(Number(room.named('move_ended')[0]?.detail.frames));
    expect(frames?.cells.every((c) => c.played)).toBe(true);
  });

  it('cuts the active cells when the landing comes first', () => {
    const move = testMove({ stance: 'air', active: 6, recovery: 4, endsOnLanding: true });
    const record: MoveRecord = { moveId: move.id, frame: 6, endedTick: null, recoveryFrom: 6, contact: null, advantage: null, marks: [] };
    expect(frameCells(move, record).map((c) => c.phase[0]).join('')).toBe('ssssarrrr');
  });

  it('gives a late projectile hit to its own move only', () => {
    const late = new Room(40000);
    late.qcf();
    late.tap('lp');
    late.until(() => late.named('hit').length > 0);
    expect(late.named('move_ended')).toHaveLength(1);
    expect(late.model.frames?.name).toBe('Test shot');
    expect(late.model.frames?.result).toMatch(/^on hit: \+/);
    expect(marks(late.model)).toEqual([]);

    const other = new Room(40000);
    other.qcf();
    other.tap('lp');
    other.until(() => other.named('move_ended').length > 0);
    other.tap('hp');
    other.until(() => other.named('hit').length > 0);
    expect(other.model.frames).toMatchObject({ name: 'Test hook', result: 'no hit' });
    expect(marks(other.model)).toEqual([]);
  });
});

describe('the combo, health, meter and motion displays', () => {
  it('shows the running combo with the scale of the next hit, then the totals', () => {
    const room = new Room();
    expect(room.model.combo.kind).toBe('none');
    room.tap('lp');
    room.until(() => room.named('hit').length === 1);
    expect(room.model.combo).toEqual({ kind: 'live', hits: 1, damage: 30, nextScalePercent: 100 });
    room.tap('hp');
    room.until(() => room.named('hit').length === 2);
    expect(room.model.combo).toEqual({ kind: 'live', hits: 2, damage: 115, nextScalePercent: 90 });
    expect(room.model.dummy).toMatchObject({ health: 885, healthMax: 1000 });
    room.until(() => room.named('combo_ended').length === 1);
    expect(room.model.combo).toEqual({ kind: 'ended', hits: 2, damage: 115, nextScalePercent: 100 });
    // The reset of the dummy after the combo keeps the totals. The reset key clears them.
    room.until(() => room.named('training_reset').length === 1);
    expect(room.model.combo.kind).toBe('ended');
    room.tick([{ kind: 'training-reset', dummyPlace: 'wall' }]);
    expect(room.model.combo.kind).toBe('none');
  });

  it('counts a grab in the combo and names it as the result', () => {
    const room = new Room();
    room.tap('lp', 'lk');
    room.until(() => room.named('grab_connected').length === 1);
    expect(room.model.frames).toMatchObject({ name: 'Test throw', result: 'grab' });
    expect(marks(room.model)).toEqual([6]);
    expect(room.model.combo).toMatchObject({ kind: 'live', hits: 1, damage: 100 });
    expect(room.model.accepted).toEqual({ input: 'LP+LK', name: 'Test throw' });
  });

  it('fills the three meter bars one after the other', () => {
    const room = new Room();
    const player = room.state.fighters[PLAYER];
    if (player) player.meter = 1250;
    expect(room.model.player).toMatchObject({ meter: 1250, fullBars: 1, bars: [1, 0.25, 0] });
    if (player) player.meter = 3000;
    expect(room.model.player).toMatchObject({ fullBars: 3, bars: [1, 1, 1] });
  });

  /** Two quarter circles and the light punch: the hyper of the test content. It costs one bar. */
  const hyperInput = (room: Room): void => {
    room.qcf();
    room.qcf();
    room.hold(0, 0, ['lp']);
  };
  const setMeter = (room: Room, meter: number): void => {
    const player = room.state.fighters[PLAYER];
    if (player) player.meter = meter;
  };

  it('flashes the meter bar for 20 ticks when the meter is too low for a hyper, and says what the hyper needs', () => {
    const room = new Room(20000);
    expect(room.model.player).toMatchObject({ meterFlash: false, meterNeeds: null });
    setMeter(room, 999);
    hyperInput(room);
    expect(room.named('meter_short')).toHaveLength(1);
    expect(room.named('freeze_started')).toEqual([]);
    const seen = Array.from({ length: METER_TEXT_TICKS + 10 }, () => {
      const { meterFlash, meterNeeds } = room.model.player;
      room.hold(0, 0);
      return { meterFlash, meterNeeds };
    });
    expect(seen.map((s) => s.meterFlash)).toEqual(seen.map((_, i) => i < METER_FLASH_TICKS));
    expect(seen.map((s) => s.meterNeeds)).toEqual(seen.map((_, i) => (i < METER_TEXT_TICKS ? 'HYPER NEEDS 1 BAR' : null)));
    expect(METER_FLASH_TICKS).toBe(20);
  });

  it('gives no flash for a hyper that starts, for the dummy, and after a reset by command or a new fighter', () => {
    const room = new Room(20000);
    setMeter(room, 1000);
    hyperInput(room);
    expect(room.named('freeze_started')).toHaveLength(1);
    expect(room.model.player.meterFlash).toBe(false);

    const { state } = new Room();
    const short = (fighter: number, cost: number): GameEvent => ({ time: 0, name: 'meter_short', detail: { fighter, moveId: 't-beam', meter: 0, cost } });
    const shown = (...events: GameEvent[]): object | undefined => {
      const player = hudModel(state, noteHud(EMPTY_MEMORY, events, state, ctx), ctx)?.player;
      return player && { flash: player.meterFlash, needs: player.meterNeeds };
    };
    expect(shown(short(PLAYER, 2000))).toEqual({ flash: true, needs: 'HYPER NEEDS 2 BARS' });
    const none = { flash: false, needs: null };
    expect(shown(short(DUMMY, 1000))).toEqual(none);
    expect(shown(short(PLAYER, 1000), { time: 0, name: 'training_reset', detail: { cause: 'command' } })).toEqual(none);
    expect(shown(short(PLAYER, 1000), { time: 0, name: 'fighter_changed', detail: { fighter: PLAYER, from: 'fox', to: 'fox' } })).toEqual(none);
  });

  it('shows the damage scale of the next normal after a hyper: the core gives that scale to the next normal', () => {
    const room = new Room(6000);
    room.tick([{ kind: 'set-dummy-mode', mode: 'stand' }]);
    setMeter(room, 1000);
    hyperInput(room);
    room.until(() => room.named('beam_ended').length === 1);
    const dummy = room.state.fighters[DUMMY];
    const player = room.state.fighters[PLAYER];
    if (!dummy || !player) throw new Error('no fighters');
    expect(dummy.combo.hits).toBeGreaterThan(5);
    // The hits of the hyper did not change this scale, so it is not that of the next normal.
    expect(dummy.combo.scalePermille).toBe(1000);
    const shown = room.model.combo.nextScalePercent;
    expect(shown).toBeLessThan(100);
    // The combo stays open for the test, and the fighter is free at once.
    dummy.status = 'hitstun';
    dummy.ticksLeft = 60;
    dummy.hitStop = 0;
    player.status = 'neutral';
    player.move = null;
    player.hitStop = 0;
    player.pos.x = dummy.pos.x - 6000;
    room.hold(0, 0);
    room.tap('lp');
    const before = room.named('hit').length;
    room.until(() => room.named('hit').length > before);
    const next = room.named('hit').at(-1)?.detail;
    expect(next).toMatchObject({ moveId: 't-jab', scalePermille: shown * 10 });
  });

  it('names the motion and the move that the parser accepted', () => {
    const room = new Room(40000);
    expect(room.model.accepted).toBeNull();
    room.qcf();
    room.tap('lp');
    expect(room.named('motion_read')[0]?.detail.motion).toBe('qcf');
    expect(room.model.accepted).toEqual({ input: 'quarter circle forward + LP', name: 'Test shot' });
  });

  it('names the two buttons of an easy start, and not the motion of the move', () => {
    const context = makeContext(circleBundle());
    const state = createGame({ seed: 1 }, context);
    const input = (easy: string): string | undefined => noteHud(EMPTY_MEMORY, [
      { time: 0, name: 'move_started', detail: { fighter: PLAYER, moveId: 'c-drop', cancelOf: null, easy } },
    ], state, context).accepted?.input;
    expect([input('special'), input('special2'), input('hyper')]).toEqual(['easy MP+HP', 'easy MP+MK', 'easy MK+HK']);
  });

  it('names the full circle', () => {
    const context = makeContext(circleBundle());
    const state = createGame({ seed: 1 }, context);
    const start: GameEvent = { time: 0, name: 'move_started', detail: { fighter: PLAYER, moveId: 'c-drop', cancelOf: null } };
    expect(noteHud(EMPTY_MEMORY, [start], state, context).accepted).toEqual({ input: 'full circle + MP', name: 'Circle drop' });
  });
});

describe('the buff, the flight, the armor and the borrow displays', () => {
  const full = loadContext();
  const { moves, styles } = full.content;
  const indexOf = (moveId: string): number => moves.findIndex((m) => m.id === moveId);
  /** A room of the real content with a change of the player. */
  function shown(change: (player: FighterState) => void, events: readonly GameEvent[] = []): HudModel {
    const state = createGame({ seed: 1, playerFighter: 'wolf' }, full);
    const player = state.fighters[PLAYER];
    if (!player) throw new Error('no player');
    change(player);
    const model = hudModel(state, noteHud(EMPTY_MEMORY, events, state, full), full);
    if (!model) throw new Error('no model');
    return model;
  }
  const inMove = (f: FighterState, moveId: string, frame: number, armorLeft: number): void => {
    f.status = 'move';
    f.move = { moveId, frame, armorLeft } as FighterState['move'];
  };
  const event = (name: GameEvent['name'], detail: Record<string, unknown>): GameEvent => ({ time: 0, name, detail: { fighter: PLAYER, ...detail } });

  it('shows nothing more for a fighter with no buff and no armor', () => {
    const { player, dummy } = shown(() => undefined);
    for (const { now } of [player, dummy]) {
      expect(now).toEqual({ doing: 'neutral', buff: null, borrow: null, armor: null });
      expect(nowLines(now)).toEqual([]);
    }
  });

  it('shows the name of a buff and its ticks left', () => {
    const { now } = shown((f) => { f.buff = { move: indexOf('whetted-fang-l'), ticksLeft: 217, style: -1 }; }).player;
    expect(now.buff).toEqual({ kind: 'buff', name: 'Whetted fang', ticksLeft: 217 });
    expect(nowLines(now)).toEqual(['buff Whetted fang', '  217 ticks left']);
  });

  it('shows the time left of a flight, and names the flight', () => {
    const { now } = shown((f) => {
      f.buff = { move: indexOf('burner-lift-h'), ticksLeft: 90, style: -1 };
      f.status = 'air';
    }).player;
    expect(now.doing).toBe('flight');
    expect(nowLines(now)).toEqual(['flight 90 ticks left']);
  });

  it('shows the style of a borrow and its lent move, for each strength and each style that lends', () => {
    for (const [style, { name, lends }] of styles.entries()) {
      if (!lends) continue;
      for (const [slot, strength] of ['l', 'm', 'h'].entries()) {
        const { now } = shown((f) => { f.buff = { move: indexOf(`sheepskin-${strength}`), ticksLeft: 12, style }; }).player;
        const lent = full.moveById.get(lends[slot] ?? '')?.name;
        expect(now.borrow).toEqual({ style: name, move: lent });
        expect(nowLines(now)).toEqual([`borrows ${name}`, `  ${lent}`, '  12 ticks left']);
      }
    }
  });

  it('shows the armor hits left of the move of now, until its armor frames are over', () => {
    const move = moves.find((m) => (m.armor?.hits ?? 0) > 1);
    if (!move?.armor) throw new Error('no move with armor');
    const { hits, toFrame } = move.armor;
    const at = (frame: number): HudModel['player']['now'] => shown((f) => inMove(f, move.id, frame, hits - 1)).player.now;
    expect(at(toFrame).armor).toEqual({ left: hits - 1, hits });
    expect(nowLines(at(toFrame))).toEqual([`armor ${hits - 1} / ${hits} hits left`]);
    expect(at(toFrame + 1).armor).toBeNull();
    expect(shown((f) => inMove(f, 'jab', 1, 0)).player.now.armor).toBeNull();
  });

  it('shows the same for the dummy', () => {
    const state = createGame({ seed: 1, dummyFighter: 'wolf' }, full);
    const dummy = state.fighters[DUMMY];
    if (dummy) dummy.buff = { move: indexOf('whetted-fang-l'), ticksLeft: 5, style: -1 };
    expect(hudModel(state, EMPTY_MEMORY, full)?.dummy.now.buff?.ticksLeft).toBe(5);
  });

  it('gives the dash in the air its own names', () => {
    expect(shown((f) => { f.airDashTicks = 4; f.status = 'air'; }).player.now.doing).toBe('air dash');
    const named = (back: boolean, air?: boolean): string | undefined => shown(() => undefined, [event('dash_started', { back, air })]).accepted?.name;
    expect([named(false), named(true), named(false, true), named(true, true)]).toEqual(['Dash', 'Back dash', 'Air dash', 'Air back dash']);
  });

  it('names the two forms of the guard, for the player and for the dummy', () => {
    const guards = (z: Sign): FighterState['status'] | string => shown((f) => {
      f.status = 'guard';
      f.input.held = { x: 0, z, buttons: 0 };
    }).player.now.doing;
    expect([guards(0), guards(-1), guards(1)]).toEqual(['guard', 'guard', 'low guard']);
    const room = new Room();
    room.tick([{ kind: 'set-dummy-mode', mode: 'guard-all' }]);
    room.run(3);
    expect(room.model.dummy.now.doing).toBe('guard');
    room.tick([{ kind: 'set-dummy-height', height: 'crouch' }]);
    room.run(3);
    expect(room.model.dummy.now.doing).toBe('low guard');
  });

  it('names a warp as the result of its move', () => {
    const start = event('move_started', { moveId: 'eventide-step-l', cancelOf: null });
    const warp = event('warped', { moveId: 'eventide-step-l' });
    expect(shown((f) => inMove(f, 'eventide-step-l', 9, 0), [start]).frames?.result).toBe('no hit');
    expect(shown((f) => inMove(f, 'eventide-step-l', 9, 0), [start, warp]).frames).toMatchObject({ name: 'Eventide step', result: 'warp' });
  });
});

describe('the mass display', () => {
  const full = loadContext();
  /** A room of the real content that takes the commands of a test. */
  class MassRoom {
    private state: GameState;
    private memory = EMPTY_MEMORY;

    constructor(playerFighter = 'slime', dummyFighter = 'dummy') {
      this.state = createGame({ seed: 1, playerFighter, dummyFighter }, full);
    }

    tick(...commands: Command[]): void {
      const result = step(this.state, commands, full);
      this.state = result.state;
      this.memory = noteHud(this.memory, result.events, this.state, full);
    }

    set(mass: number, fighter = PLAYER): void {
      this.tick({ kind: 'set-mass', fighter, mass });
    }

    get model(): HudModel {
      const model = hudModel(this.state, this.memory, full);
      if (!model) throw new Error('no model');
      return model;
    }

    get text(): string {
      const { mass } = this.model.player;
      return mass ? massLine(mass) : '';
    }
  }

  it('has the points, the maximum, the step and the step limits of each fighter with mass data, and null for each other fighter', () => {
    for (const { id, mass } of full.content.fighters) {
      const { player, dummy } = new MassRoom(id, id).model;
      const wanted = mass ? { points: mass.start, max: mass.max, step: 1, from: mass.steps.map((s) => s.from), change: null } : null;
      expect([player.mass, dummy.mass], id).toEqual([wanted, wanted]);
    }
    expect(new MassRoom().model.player.mass).toEqual({ points: 0, max: 6, step: 1, from: [0, 2, 4], change: null });
    expect(new MassRoom('fox').model.player.mass).toBeNull();
  });

  it('follows the points of the player and of the dummy', () => {
    const room = new MassRoom('slime', 'slime');
    const steps = [0, 1, 2, 3, 4, 5, 6].map((points) => {
      room.set(points);
      expect(room.model.player.mass?.points).toBe(points);
      return room.model.player.mass?.step;
    });
    expect(steps).toEqual([1, 1, 2, 2, 3, 3, 3]);
    expect(room.model.dummy.mass).toMatchObject({ points: 0, step: 1, change: null });
    room.set(2, DUMMY);
    expect(room.model.dummy.mass).toMatchObject({ points: 2, step: 2, change: 'up' });
  });

  it('shows SIZE UP or SIZE DOWN for 60 ticks after a new step, and the size at each other time', () => {
    const room = new MassRoom();
    room.set(1);
    expect(room.text).toBe('mass 1 / 6   size 1 of 3');
    room.set(3);
    for (let i = 0; i < 60; i++) {
      expect(room.text).toBe('mass 3 / 6   SIZE UP');
      room.tick();
    }
    expect(room.text).toBe('mass 3 / 6   size 2 of 3');
    room.set(0);
    expect(room.text).toBe('mass 0 / 6   SIZE DOWN');
    expect(SIZE_WORD_TICKS).toBe(60);
  });

  it('forgets the change after a reset by command and after a new fighter', () => {
    const room = new MassRoom();
    for (const command of [{ kind: 'training-reset', dummyPlace: 'wall' }, { kind: 'select-fighter', fighter: PLAYER, fighterId: 'slime-cat' }] as const) {
      room.set(4);
      expect(room.model.player.mass?.change).toBe('up');
      room.tick(command);
      expect(room.model.player.mass).toMatchObject({ points: 0, change: null });
    }
  });

  it('has one pip for each point, and a line before the first pip of each step above the first one', () => {
    const pips = massPips({ points: 3, max: 6, from: [0, 2, 4] });
    expect(pips.map((p) => p.full)).toEqual([true, true, true, false, false, false]);
    expect(pips.map((p) => p.starts)).toEqual([false, true, false, true, false, false]);
  });
});

describe('the form display', () => {
  const real = loadContext();
  /** The display of a fighter of the content with these fields of its forms. */
  function formsOf(playerFighter: string, fields: Partial<Pick<FighterState, 'form' | 'formTicks' | 'formsUsed'>> = {}): HudModel['player']['forms'] {
    const state = createGame({ seed: 1, playerFighter }, real);
    Object.assign(state.fighters[PLAYER] ?? {}, fields);
    const model = hudModel(state, EMPTY_MEMORY, real);
    if (!model) throw new Error('no model');
    return model.player.forms;
  }

  it('gives the name, the ticks left and the part of the time of the form that is on', () => {
    const forms = formsOf('hare', { form: 1, formTicks: 18, formsUsed: 2 });
    expect(forms?.now).toMatchObject({ name: 'Fold', ticksLeft: 18, part: 0.6 });
    expect(forms && formLine(forms)).toBe('Fold 18');
    expect(forms?.marks.map((m) => m.state)).toEqual(['free', 'on', 'free']);
  });

  it('gives the follow moves of each form with their buttons', () => {
    const moves = [0, 1, 2].map((form) => formsOf('hare', { form, formTicks: 30, formsUsed: 1 << form })?.now?.moves.map((m) => `${m.buttons} ${m.name}`));
    expect(moves).toEqual([
      ['LP Skim shot', 'LK Upbeat', 'HP Rafter shot'],
      ['LP Unfold', 'LK Wind-down', 'MK Closed hold', 'HP Swing doors'],
      ['LP Sight line', 'LK Sashay', 'HP Closing time'],
    ]);
  });

  it('gives one mark for each form: two used forms and one free form', () => {
    const forms = formsOf('hare', { formsUsed: 3 });
    expect(forms?.marks).toEqual([{ name: 'Bow', state: 'used' }, { name: 'Fold', state: 'used' }, { name: 'Span', state: 'free' }]);
    expect(forms?.now).toBeNull();
    expect(forms && formLine(forms)).toBe('no form');
  });

  it('gives no mark for each style with no forms', () => {
    const none = real.content.fighters.filter((f) => !real.styleById.get(f.styleId)?.forms);
    expect(none.length).toBe(real.content.fighters.length - 1);
    for (const { id } of none) expect(formsOf(id, { formsUsed: 3 }), id).toBeNull();
  });

  it('follows a real flow: the form starts, its time goes down, and its mark stays used', () => {
    let state = createGame({ seed: 1, playerFighter: 'hare' }, real);
    const seen: string[] = [];
    for (let i = 0; i < 80; i++) {
      state = step(state, [{ kind: 'input', fighter: PLAYER, x: 0, z: 0, buttons: i === 0 ? 1 << BUTTON_ORDER.indexOf('hp') : 0 }], real).state;
      const forms = hudModel(state, EMPTY_MEMORY, real)?.player.forms;
      if (forms) seen.push(formLine(forms));
    }
    const names = seen.filter((text, i) => text !== seen[i - 1]);
    expect(names[0]).toBe('no form');
    expect(names.slice(1, -1)).toEqual(Array.from({ length: names.length - 2 }, (_, i) => `Fold ${30 - i}`));
    expect(names.length).toBeGreaterThan(30);
    expect(names.at(-1)).toBe('no form');
    expect(hudModel(state, EMPTY_MEMORY, real)?.player.forms?.marks.map((m) => m.state)).toEqual(['free', 'used', 'free']);
  });
});

describe('the plane and the height displays', () => {
  const planes = (room: Room): string[] => [room.model.player.plane, room.model.dummy.plane];
  const { startupTicks, travelTicks, recoveryTicks } = ctx.content.rules.planes.change;
  const CHANGE_TICKS = startupTicks + travelTicks + recoveryTicks;

  it('shows the plane of each fighter as one word', () => {
    const room = new Room(20000);
    expect(planes(room)).toEqual(['middle', 'middle']);
    for (const [plane, word] of ['back', 'middle', 'front'].entries()) {
      const player = room.state.fighters[PLAYER];
      if (player) player.pos.z = planeZ(plane, ctx);
      expect(planes(room)).toEqual([word, 'middle']);
    }
  });

  it.each([['plane-back', 'plane-front', 'back'], ['plane-front', 'plane-back', 'front']] as const)('shows the two words with an arrow in each tick of a change with %s', (button, other, word) => {
    const room = new Room(20000);
    const seen: string[][] = [];
    room.hold(0, 0, [button]);
    for (let i = 0; i < CHANGE_TICKS; i++) {
      seen.push(planes(room));
      room.hold(0, 0);
    }
    expect(seen).toEqual(Array.from({ length: CHANGE_TICKS }, () => [`middle → ${word}`, 'middle']));
    expect(planes(room)).toEqual([word, 'middle']);
    room.tap(other);
    expect(planes(room)).toEqual([`${word} → middle`, 'middle']);
  });

  it('shows one word again when the guard ends a change', () => {
    const room = new Room(20000);
    room.hold(0, 0, ['plane-back']);
    expect(planes(room)[0]).toBe('middle → back');
    room.hold(0, 0, ['guard']);
    expect(room.named('plane_change_ended')[0]?.detail.reason).toBe('guard');
    expect(planes(room)[0]).toBe('middle');
  });

  it('shows the change of the dummy after a change of its plane setting', () => {
    const room = new Room(20000);
    room.tick([{ kind: 'set-dummy-plane', plane: 'front' }]);
    room.until(() => room.named('plane_change_started').length === 1);
    expect(planes(room)).toEqual(['middle', 'middle → front']);
    room.until(() => room.state.fighters[DUMMY]?.status === 'neutral');
    expect(planes(room)).toEqual(['middle', 'front']);
  });

  it('shows the height of the dummy as one word', () => {
    const room = new Room(20000);
    expect(room.model.dummy.height).toBe('stand');
    for (const height of ['crouch', 'match', 'stand'] as const) {
      room.tick([{ kind: 'set-dummy-height', height }]);
      expect(room.model.dummy.height).toBe(height);
    }
  });
});

describe('the names of the fighters', () => {
  /** The dummy settings at the start of a room. */
  const START = { dummyPlane: 'middle', dummyHeight: 'stand' } as const;

  it('shows the name of each fighter, and the new name after a change', () => {
    const room = new Room();
    expect([room.model.player.name, room.model.dummy.name]).toEqual(['fox', 'dummy']);
    room.tick([{ kind: 'select-fighter', fighter: DUMMY, fighterId: 'fox' }]);
    expect([room.model.player.name, room.model.dummy.name]).toEqual(['fox', 'fox']);
  });

  it('has both names in the key line, with the keys that change them', () => {
    const [first] = keyLines(true, 'Bracken', 'Dollop', START).split('\n');
    expect(first).toContain('next fighter: 5 player (Bracken)  6 dummy (Dollop)');
  });

  it.each([
    ['arrows', 'move ↑ ← ↓ →   punch A S D   kick Z X C   jump SPACE   guard + lock SHIFT   plane Q E   0 next key layout'],
    ['classic', 'move W A S D   punch U I O   kick J K L   jump SPACE   guard + lock SHIFT   plane Q E   0 next key layout'],
  ] as const)('names each key of the layout %s, and the key that changes the layout', (id, text) => {
    expect(keyLines(true, 'Bracken', 'Dollop', START, LAYOUTS[id])).toContain(text);
  });

  it('names the plane keys of a custom layout', () => {
    const { KeyQ: _back, KeyE: _front, ...others } = LAYOUTS.arrows;
    expect(keyLines(true, 'Bracken', 'Dollop', START, { ...others, KeyF: 'plane-back', KeyT: 'plane-front' })).toContain('   plane F T   ');
  });

  it('names the keys of the input mode, of the speed, of the move list and of the mass in the key line', () => {
    expect(keyLines(true, 'Bracken', 'Dollop', START).split('\n')[2])
      .toBe('7 easy or manual input   8 next speed   9 move list   dummy: [ plane (middle)  ] height (stand)   mass: - less  = more');
  });

  it('names the keys [ and ] with the values of the two dummy settings in the key line', () => {
    const room = new Room();
    for (const plane of ['back', 'middle', 'front', 'follow'] as const) {
      for (const height of ['stand', 'crouch', 'match'] as const) {
        room.tick([{ kind: 'set-dummy-plane', plane }, { kind: 'set-dummy-height', height }]);
        expect(keyLines(true, 'Bracken', 'Dollop', room.state.training)).toContain(`dummy: [ plane (${plane})  ] height (${height})`);
      }
    }
  });

  it('has the word of the input mode', () => {
    const room = new Room();
    expect(room.model.player.inputMode).toBe('MANUAL');
    room.tick([{ kind: 'set-input-mode', fighter: PLAYER, mode: 'easy' }]);
    expect(room.model.player.inputMode).toBe('EASY');
  });

  it('clears the frame data and the motion when the player changes, and keeps them when the dummy changes', () => {
    const room = new Room();
    room.tap('lp');
    room.until(() => room.named('move_ended').length === 1);
    room.tick([{ kind: 'select-fighter', fighter: DUMMY, fighterId: 'fox' }]);
    expect(room.model.frames?.name).toBe('Test jab');
    expect(room.model.accepted?.name).toBe('Test jab');
    room.tick([{ kind: 'select-fighter', fighter: PLAYER, fighterId: 'dummy' }]);
    expect(room.model.frames).toBeNull();
    expect(room.model.accepted).toBeNull();
  });
});

describe('the panel of the clock', () => {
  const turbo = { name: 'TURBO', ticksPerSecond: 72 };

  it('has the tick, the name of the speed and its ticks', () => {
    const room = new Room();
    room.run(3);
    const model = clockModel(room.state, turbo, false, false, 0);
    expect(model).toEqual({ tick: 3, speed: turbo, notes: [] });
    expect(clockLine(model)).toBe('tick 3  TURBO 72 ticks/s');
  });

  it('has the pause, the boxes with the sounds, and the freeze', () => {
    const state = { ...new Room().state, freeze: 5 };
    expect(clockLine(clockModel(state, turbo, true, true, 7))).toBe('tick 0  TURBO 72 ticks/s  PAUSED  boxes on  sounds 7  FREEZE');
  });
});

describe('the effects', () => {
  it('starts a hit effect on the near side of the target', () => {
    const room = new Room();
    room.tap('lp');
    room.until(() => room.named('hit').length === 1);
    expect(room.effects.map((e) => e.kind)).toEqual(['hit']);
    const [effect] = room.effects;
    const dummy = room.state.fighters[DUMMY];
    // The jab box is from 9000 to 12000, and the body is 5000 wide.
    expect(effect?.at).toEqual({ x: (dummy?.pos.x ?? 0) - 2500, y: 10500, z: dummy?.pos.z });
    expect(effect?.bornTick).toBe(room.state.tick);
  });

  it('keeps the place of a projectile that is gone', () => {
    const room = new Room(40000);
    room.qcf();
    room.tap('lp');
    room.until(() => room.named('projectile_ended').length === 1);
    expect(room.state.projectiles).toEqual([]);
    const end = room.effects.find((e) => e.kind === 'projectile_ended');
    expect(end?.at.y).toBe(10000);
    expect(Math.abs((end?.at.x ?? 0) - (room.state.fighters[DUMMY]?.pos.x ?? 0))).toBeLessThan(5000);
  });

  it('starts the freeze and the beam effects of a hyper, and the launch and the knockdown', () => {
    const hyper = new Room(20000);
    const player = hyper.state.fighters[PLAYER];
    if (player) player.meter = 1000;
    hyper.hold(0, 0, ['guard']);
    for (const [x, z] of [[0, 1], [1, 1], [1, 0], [0, 1], [1, 1], [1, 0]] as const) hyper.hold(x, z, ['guard'], 2);
    hyper.hold(0, 0, ['lp']);
    hyper.until(() => hyper.named('beam_started').length === 1);
    expect(hyper.effects.map((e) => e.kind)).toEqual(expect.arrayContaining(['freeze_started', 'beam_started']));

    const launch = new Room();
    launch.hold(1, 0, ['hp']);
    launch.hold(0, 0);
    launch.until(() => launch.named('knocked_down').length === 1);
    expect(launch.effects.map((e) => e.kind)).toEqual(['launched', 'hit', 'knocked_down']);
  });

  it('lives for a fixed count of ticks', () => {
    const effect: Effect = { kind: 'hit', at: { x: 0, y: 0, z: 0 }, size: 1, bornTick: 100 };
    expect(effectAge(effect, 99)).toBeNull();
    expect(effectAge(effect, 100)).toBe(0);
    expect(effectAge(effect, 100 + EFFECT_TICKS.hit - 1)).not.toBeNull();
    expect(effectAge(effect, 100 + EFFECT_TICKS.hit)).toBeNull();
  });

  it('removes each shape from the scene at the end of its life, and never changes the state', () => {
    const scene = new THREE.Scene();
    const effects = createEffects(scene, ctx);
    const room = new Room();
    room.tap('lp');
    room.until(() => room.named('hit').length === 1);
    const hash = hashState(room.state);
    effects.note(room.events, room.state);
    effects.draw(room.state.tick);
    expect(scene.children).toHaveLength(1);
    effects.draw(room.state.tick + EFFECT_TICKS.hit);
    expect(scene.children).toHaveLength(0);
    hudModel(room.state, room.memory, ctx);
    expect(hashState(room.state)).toBe(hash);
  });
});
