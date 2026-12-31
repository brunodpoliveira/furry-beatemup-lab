// The sound cues (src/shell/sound-cues.ts), and the player (src/shell/sound.ts) when the browser gives no sound.

import { describe, expect, it } from 'vitest';
import {
  BUTTON_ORDER, createGame, DUMMY, hashState, PLAYER, step, type Command, type GameEvent, type GameState, type Sign,
} from '../src/core/index.ts';
import type { Button } from '../src/content/schema.ts';
import { createFeel, feelCues } from '../src/shell/feel.ts';
import {
  beamPan, cueGain, HUMS, HYPER_SOUNDS, LIMIT, limitSample, RECIPES, SOUND_NAMES, soundCues, soundLength, type SoundCue, type SoundName,
} from '../src/shell/sound-cues.ts';
import { createSound, playCue, startHum, type Desk } from '../src/shell/sound.ts';
import { loadContext } from './helpers/context.ts';
import { testContext } from './helpers/bundle.ts';

const ctx = loadContext();
const ROOM = ctx.content.rules.room.lengthTmm;

function game(change: (state: GameState) => void = () => undefined): GameState {
  const state = createGame({ seed: 1 }, ctx);
  state.tick = 100;
  change(state);
  return state;
}

const event = (name: GameEvent['name'], detail: Record<string, unknown>): GameEvent => ({ time: 99, name, detail });
const hit = (moveId: string, damage: number): GameEvent => event('hit', { attacker: PLAYER, target: DUMMY, moveId, damage, hitStop: 9 });
const active = (moveId: string): GameEvent => event('move_active', { fighter: PLAYER, moveId, frame: 5 });

const cuesOf = (events: readonly GameEvent[], state = game(), skipped = false): SoundCue[] =>
  soundCues(events, feelCues(events, state, new Map(), ctx), state, ctx, skipped);
const names = (...events: GameEvent[]): SoundName[] => cuesOf(events).map((c) => c.name);
const strengthOf = (e: GameEvent): number => cuesOf([e])[0]?.strength ?? 0;

describe('the sound cues', () => {
  it.each([
    ['a light hit', hit('jab', 30), 'hit-light'],
    ['a medium hit', hit('cross', 55), 'hit-medium'],
    ['a heavy hit', hit('hook', 85), 'hit-heavy'],
    ['a special strike', hit('rising-fang-h', 130), 'hit-heavy'],
    ['the hit of the fire ball', hit('fox-fire-l', 70), 'fire-hit'],
    ['a hit of the beam', hit('nine-tail-flare', 22), 'beam-hit'],
    ['a light hit that armor takes', event('hit', { ...hit('jab', 30).detail, armor: true }), 'hit-armor'],
    ['a medium hit that armor takes', event('hit', { ...hit('cross', 55).detail, armor: true }), 'hit-armor'],
    ['a guarded hit', event('guarded', { attacker: PLAYER, target: DUMMY, moveId: 'jab', chip: 0, hitStop: 6 }), 'guard'],
    ['a grab that misses', event('grab_missed', { attacker: PLAYER, moveId: 'scruff-toss' }), 'whiff'],
    ['a jump', event('jumped', { fighter: PLAYER, vx: 0, kind: 'ground' }), 'jump'],
    ['a jump in the air', event('jumped', { fighter: PLAYER, vx: 0, kind: 'air' }), 'jump'],
    ['a landing', event('landed', { fighter: PLAYER }), 'land'],
    ['a dash', event('dash_started', { fighter: PLAYER, back: false }), 'dash'],
    ['a knockdown', event('knocked_down', { target: DUMMY }), 'fall'],
    ['a floor bounce', event('bounced', { fighter: DUMMY, by: PLAYER, speed: 900 }), 'bounce'],
    ['a throw', event('grab_connected', { attacker: PLAYER, target: DUMMY, moveId: 'scruff-toss' }), 'throw'],
    ['the start of the fire ball', event('projectile_spawned', { id: 1, owner: PLAYER, moveId: 'fox-fire-l' }), 'fire'],
    ['the start of the beam', event('beam_started', { id: 1, owner: PLAYER, moveId: 'nine-tail-flare' }), 'beam'],
    ['a plane change, at the middle of its travel', event('plane_changed', { fighter: PLAYER, from: 1, to: 2 }), 'plane-change'],
    ['a plane change that cannot start', event('plane_change_refused', { fighter: PLAYER, side: 'back' }), 'plane-refused'],
    ['the freeze of the hyper', event('freeze_started', { fighter: PLAYER, moveId: 'nine-tail-flare', ticks: 30 }), 'freeze'],
  ] as const)('gives one sound for %s', (_, e, name) => {
    expect(names(e)).toEqual([name]);
  });

  it('gives a whiff only for a strike that does not connect', () => {
    expect(names(active('jab'))).toEqual(['whiff']);
    expect(names(active('dash-kicks-l'))).toEqual(['whiff']);
    expect(names(active('jab'), hit('jab', 30))).toEqual(['hit-light']);
    expect(names(active('jab'), event('hit', { ...hit('jab', 30).detail, armor: true }))).toEqual(['hit-armor']);
    expect(names(active('fox-fire-l'))).toEqual([]);
    expect(names(active('nine-tail-flare'))).toEqual([]);
  });

  it('keeps the whiff of a strike when an older fire ball hits on the same tick', () => {
    expect(names(active('jab'), hit('fox-fire-l', 70))).toEqual(['fire-hit', 'whiff']);
  });

  it('gives no second sound for a launch', () => {
    expect(names(event('launched', { target: DUMMY, vx: 0, vy: 1300 }), hit('sky-upper', 80))).toEqual(['hit-heavy']);
  });

  it('gives no landing for a launched body, because its fall comes on the next tick', () => {
    const state = game((s) => {
      const dummy = s.fighters[DUMMY];
      if (dummy) dummy.status = 'launched';
    });
    expect(cuesOf([event('landed', { fighter: DUMMY })], state)).toEqual([]);
  });

  it('gives no sound for an event with no sound', () => {
    expect(names(event('meter_changed', { fighter: PLAYER }), event('got_up', { target: DUMMY }), event('training_reset', { cause: 'command' }))).toEqual([]);
    // Each plane change has one sound: that of `plane_changed`.
    expect(names(event('plane_change_started', { fighter: PLAYER, from: 1, to: 2 }), event('plane_change_ended', { fighter: PLAYER, plane: 2, reason: 'done' }))).toEqual([]);
  });

  it('gets stronger from a light hit to a special', () => {
    const rises = (values: readonly number[]): boolean => values.every((v, i) => i === 0 || v > (values[i - 1] ?? 0));
    expect(rises([hit('jab', 30), hit('cross', 55), hit('hook', 85), hit('rising-fang-h', 130)].map(strengthOf))).toBe(true);
    expect(rises(['jab', 'cross', 'hook'].map((id) => strengthOf(active(id))))).toBe(true);
    expect(rises([0, 300, 700, 1000].map(cueGain))).toBe(true);
    expect(cueGain(5000)).toBe(1);
  });

  it('gives the stereo position from the place on the stage', () => {
    const panOf = (x: number): number | undefined => cuesOf([active('jab')], game((s) => {
      const player = s.fighters[PLAYER];
      if (player) player.pos.x = x;
    }))[0]?.pan;
    expect([0, ROOM / 4, ROOM / 2, ROOM, ROOM * 2].map(panOf)).toEqual([-1, -0.5, 0, 1, 1]);
  });

  it('puts a hit at the contact point, on the side of the target', () => {
    const state = game((s) => {
      const [player, dummy] = s.fighters;
      if (player) player.pos.x = ROOM / 2 - 5000;
      if (dummy) dummy.pos.x = ROOM / 2 + 5000;
    });
    expect(cuesOf([hit('jab', 30)], state)[0]?.pan).toBeGreaterThan(0);
  });

  it('gives no cue for a skipped tick', () => {
    const events = [hit('jab', 30), event('landed', { fighter: PLAYER }), event('beam_started', { id: 1, owner: PLAYER, moveId: 'nine-tail-flare' })];
    expect(cuesOf(events)).toHaveLength(3);
    expect(cuesOf(events, game(), true)).toEqual([]);
  });

  it('gives the same cues for the same events, and does not change the state', () => {
    const state = game();
    const hash = hashState(state);
    expect(cuesOf([hit('hook', 85)], state)).toEqual(cuesOf([hit('hook', 85)], state));
    expect(hashState(state)).toBe(hash);
  });
});

describe('the sounds of the five new styles', () => {
  const spawned = (moveId: string): GameEvent => event('projectile_spawned', { id: 1, owner: PLAYER, moveId });
  const buff = (name: 'buff_started' | 'buff_ended', moveId: string, reason?: string): GameEvent => event(name, { fighter: PLAYER, moveId, reason });
  const moveArmor = (moveId: string, damage: number, armorLeft: number): GameEvent => event('hit', { ...hit(moveId, damage).detail, armor: 'move', armorLeft });
  const place = { x: 50000, y: 0, z: 15000 };

  it.each([
    ['a hit that the armor of a move takes', moveArmor('jab', 30, 1), 'armor'],
    ['the last hit that the armor of a move takes', moveArmor('hook', 85, 0), 'armor'],
    ['a warp', event('warped', { fighter: PLAYER, moveId: 'eventide-step-l', from: place, to: place }), 'warp'],
    ['a dash in the air', event('dash_started', { fighter: PLAYER, back: false, air: true }), 'air-dash'],
    ['a dash in the air that uses all its ticks', event('air_dash_ended', { fighter: PLAYER, reason: 'time' }), 'air-stop'],
    ['a dash in the air that a move ends', event('air_dash_ended', { fighter: PLAYER, reason: 'move' }), 'air-stop'],
    ['the start of a buff', buff('buff_started', 'whetted-fang-l'), 'buff'],
    ['the start of a borrow', buff('buff_started', 'sheepskin-l'), 'buff'],
    ['the end of a buff', buff('buff_ended', 'whetted-fang-l', 'time'), 'buff-end'],
    ['the start of a flight', buff('buff_started', 'burner-lift-l'), 'flight'],
    ['the end of a flight', buff('buff_ended', 'burner-lift-l', 'landing'), 'flight-end'],
    ['a drain', event('drained', { attacker: PLAYER, target: DUMMY, moveId: 'hunger-lunge-m', health: 15, meter: 0 }), 'drain'],
    ['the column of the pillar', active('beacon-pillar-m'), 'pillar'],
    ['the start of a needle', spawned('night-needle-l'), 'dart'],
    ['the start of a needle from the air', spawned('falling-needle-l'), 'dart'],
    ['the hit of a needle', hit('night-needle-l', 35), 'dart-hit'],
    ['the start of a bolt', spawned('glint-bolt-l'), 'bolt'],
    ['the hit of a bolt', hit('slant-bolt-l', 50), 'bolt-hit'],
    ['the start of the fault', spawned('creeping-fault-l'), 'quake'],
    ['the hit of the fault', hit('creeping-fault-l', 70), 'quake-hit'],
  ] as const)('gives one sound for %s', (_, e, name) => {
    expect(names(e)).toEqual([name]);
  });

  it('gives only the start sound when a new buff replaces the old one', () => {
    expect(names(buff('buff_ended', 'whetted-fang-l', 'replaced'), buff('buff_started', 'whetted-fang-m'))).toEqual(['buff']);
    expect(names(buff('buff_ended', 'sheepskin-l', 'replaced'), buff('buff_started', 'whetted-fang-m'))).toEqual(['buff']);
  });

  it('gives no stop sound for a dash that ends with a jump, a hit or a landing: they have their own', () => {
    for (const reason of ['jump', 'hit', 'landing']) expect(names(event('air_dash_ended', { fighter: PLAYER, reason })), reason).toEqual([]);
  });

  it('puts the sound of the pillar at its box, and gives no whiff with it', () => {
    const [pillar] = cuesOf([active('beacon-pillar-h')], game((s) => {
      const player = s.fighters[PLAYER];
      if (player) player.pos.x = ROOM / 2;
    }));
    expect(pillar?.name).toBe('pillar');
    expect(pillar?.pan).toBeGreaterThan(0);
    expect(names(active('beacon-pillar-m'), hit('beacon-pillar-m', 85))).toEqual(['hit-heavy', 'pillar']);
  });

  it('gives the armor of a body and the armor of a move two different sounds', () => {
    expect(names(event('hit', { ...hit('jab', 30).detail, armor: true }))).toEqual(['hit-armor']);
    expect(names(moveArmor('jab', 30, 2))).toEqual(['armor']);
  });
});

describe('the sounds of a shot with no object and of a form', () => {
  const fired = (moveId: string, more: Record<string, unknown> = {}): GameEvent => event('shot_fired', { fighter: PLAYER, moveId, hit: 0, direction: 'forward', ...more });
  const ended = (reason: string): GameEvent => event('form_ended', { fighter: PLAYER, form: 'fold', reason });

  it.each([
    ['a shot of a light move', fired('snap-shot'), 'shot'],
    ['a shot of a medium move', fired('hip-shot'), 'shot'],
    ['a shot of a heavy move', fired('both-barrels'), 'shot-heavy'],
    ['a shot of a special', fired('long-report-l'), 'shot-heavy'],
    ['a shot of a hyper', fired('powder-reel'), 'shot-heavy'],
    ['the start of a form', event('form_started', { fighter: PLAYER, moveId: 'both-barrels', form: 'fold', ticks: 30 }), 'form'],
    ['the end of the time of a form', ended('time'), 'form-end'],
  ] as const)('gives one sound for %s', (_, e, name) => {
    expect(names(e)).toEqual([name]);
  });

  it('gives two shots on one tick one sound: the strongest one', () => {
    expect(names(fired('swing-doors'), fired('swing-doors', { hit: 1, direction: 'back' }))).toEqual(['shot-heavy']);
    expect(names(fired('snap-shot'), fired('both-barrels', { fighter: DUMMY }))).toEqual(['shot-heavy']);
  });

  it('gives no whiff with a shot, and keeps the sound of its hit', () => {
    expect(names(active('snap-shot'), fired('snap-shot'))).toEqual(['shot']);
    expect(names(active('snap-shot'), fired('snap-shot'), hit('snap-shot', 25))).toEqual(['hit-light', 'shot']);
    expect(names(active('jig-kick'))).toEqual(['whiff']);
    // The shot of one fighter does not take the whiff of the other one.
    expect(names(active('jab'), fired('snap-shot', { fighter: DUMMY }))).toEqual(['whiff', 'shot']);
  });

  it('gives no sound for a form that a move, a hit or the guard ends', () => {
    for (const reason of ['move', 'hit', 'guard']) expect(names(ended(reason)), reason).toEqual([]);
  });

  it('makes the heavy shot longer and lower, and the clicks short: the second click of a form is higher', () => {
    expect(soundLength('shot-heavy')).toBeGreaterThan(soundLength('shot'));
    const low = (name: SoundName): number => Math.min(...RECIPES[name].filter((l) => l.source !== 'noise').map((l) => l.to));
    expect(low('shot-heavy')).toBeLessThan(low('shot'));
    const [first, second] = RECIPES.form;
    expect(second?.delay).toBe(0.035);
    expect(second?.from).toBeGreaterThan(first?.from ?? Infinity);
    for (const name of ['form', 'form-end'] as const) expect(soundLength(name), name).toBeLessThan(0.06);
  });
});

describe('the sounds of a new step of the mass', () => {
  const changed = (stepFrom: number, stepTo: number): GameEvent =>
    event('mass_changed', { fighter: PLAYER, from: 2 * stepFrom - 2, to: 2 * stepTo - 2, cause: 'command', stepFrom, stepTo, moveId: null });

  it('gives one sound for a larger step, one for a smaller step, and none for the same step', () => {
    expect(names(changed(1, 2))).toEqual(['grow']);
    expect(names(changed(3, 2))).toEqual(['shrink']);
    expect(names(changed(2, 2))).toEqual([]);
  });

  it('rises for a larger step, and is short and low for a smaller one', () => {
    const waves = (name: SoundName) => RECIPES[name].filter((l) => l.source !== 'noise');
    for (const { from, to } of waves('grow')) expect(to).toBeGreaterThan(from);
    for (const { from, to } of RECIPES.shrink) expect(to).toBeLessThan(from);
    expect(Math.max(...waves('shrink').map((l) => l.from))).toBeLessThan(200);
    expect(soundLength('shrink')).toBeLessThan(0.15);
    expect(soundLength('shrink')).toBeLessThan(soundLength('grow'));
  });
});

describe('the sounds of a low hit, of an overhead and of a guard that fails', () => {
  const started = (fighter: number, moveId: string): GameEvent => event('move_started', { fighter, moveId, cancelOf: null });

  it('gives one sound at the start of a low hit and of an overhead of a fighter that no person of this page controls', () => {
    expect(names(started(DUMMY, 'tail-sweep'))).toEqual(['low-sign']);
    expect(names(started(DUMMY, 'drop-kick'))).toEqual(['over-sign']);
    for (const id of ['jab', 'side-kick', 'fox-fire-l']) expect(names(started(DUMMY, id)), id).toEqual([]);
  });

  it('gives no such sound for a move of a fighter that a person of this page controls', () => {
    for (const id of ['tail-sweep', 'drop-kick']) {
      expect(names(started(PLAYER, id)), id).toEqual([]);
      expect(soundCues([started(DUMMY, id)], [], game(), ctx, false, [PLAYER, DUMMY]), id).toEqual([]);
      expect(soundCues([started(PLAYER, id)], [], game(), ctx, false, []), id).toHaveLength(1);
    }
  });

  it('gives one sound for a guard that fails, at the target, and the sound of the hit stays', () => {
    const failed = event('guard_failed', { attacker: PLAYER, target: DUMMY, moveId: 'shin-kick', level: 'low' });
    const state = game((s) => s.fighters.forEach((f, i) => (f.pos.x = i === DUMMY ? ROOM : 0)));
    expect(cuesOf([failed], state)).toMatchObject([{ name: 'guard-failed', pan: 1 }]);
    expect(names(failed, hit('shin-kick', 35))).toEqual(['hit-light', 'guard-failed']);
  });

  it('has a low tone for a low hit and a high tone for an overhead, and both are short', () => {
    const pitches = (name: SoundName): number[] => RECIPES[name].flatMap((l) => [l.from, l.to]);
    expect(Math.max(...pitches('low-sign'))).toBeLessThan(400);
    expect(Math.min(...pitches('over-sign'))).toBeGreaterThan(1000);
    for (const name of ['low-sign', 'over-sign'] as const) expect(soundLength(name), name).toBeLessThan(0.12);
  });
});

describe('the sounds of a real game', () => {
  const small = testContext();
  type Hold = readonly [x: Sign, z: Sign, buttons: readonly Button[], ticks: number];
  interface Played {
    readonly cues: SoundCue[];
    readonly events: GameEvent[];
    readonly state: GameState;
  }

  /** Plays the holds near the dummy. Gives the cues of each tick. */
  function play(holds: readonly Hold[], meter = 0): Played[] {
    let state = createGame({ seed: 1 }, small);
    const [player, dummy] = state.fighters;
    if (player && dummy) {
      player.pos.x = dummy.pos.x - 6000;
      player.meter = meter;
    }
    const feel = createFeel(small, state);
    const ticks: Played[] = [];
    for (const [x, z, buttons, length] of holds) {
      const mask = buttons.reduce((m, b) => m | (1 << BUTTON_ORDER.indexOf(b)), 0);
      for (let i = 0; i < length; i++) {
        const commands: Command[] = i === 0 ? [{ kind: 'input', fighter: PLAYER, x, z, buttons: mask }] : [];
        const { state: next, events } = step(state, commands, small);
        state = next;
        ticks.push({ cues: soundCues(events, feel.note(events, state), state, small), events, state });
      }
    }
    return ticks;
  }

  it('starts the sound of a hit on the tick of the hit, in the hit stop', () => {
    const ticks = play([[0, 0, ['lp'], 2], [0, 0, [], 30]]);
    const at = ticks.findIndex((t) => t.events.some((e) => e.name === 'hit'));
    expect(at).toBeGreaterThan(0);
    expect(ticks[at]?.cues.map((c) => c.name)).toEqual(['hit-light']);
    expect(ticks[at]?.state.fighters[DUMMY]?.hitStop).toBeGreaterThan(0);
    expect(ticks.flatMap((t) => t.cues)).toHaveLength(1);
  });

  it('keeps the beam sound while the beam lives, with 17 hits', () => {
    const qcf: Hold[] = [[0, 1, [], 2], [1, 1, [], 2], [1, 0, [], 2]];
    const ticks = play([...qcf, ...qcf, [0, 0, ['lp'], 2], [0, 0, [], 130]], 1000);
    const count = (name: SoundName): number => ticks.flatMap((t) => t.cues).filter((c) => c.name === name).length;
    expect([count('freeze'), count('beam'), count('beam-hit')]).toEqual([1, 1, 17]);
    // The beam goes away on the last one of its 50 ticks.
    const held = ticks.map((t) => beamPan(t.state, small) !== null);
    expect(held.filter(Boolean)).toHaveLength(49);
    expect(held.at(-1)).toBe(false);
  });
});

describe('the sounds of the hypers', () => {
  interface Played {
    readonly cues: SoundCue[];
    readonly events: readonly GameEvent[];
    readonly state: GameState;
  }

  /** Plays a hyper from its real input with the real content, and its dummy at a distance in metres. Gives the cues of each tick. */
  function play(id: string, metres = 0.9, meter = 3000): Played[] {
    const move = ctx.moveById.get(id);
    const fighter = ctx.content.fighters.find((f) => ctx.styleById.get(f.styleId)?.moves.includes(id));
    if (!move || !fighter) throw new Error(`no fighter for ${id}`);
    let state = createGame({ seed: 1, playerFighter: fighter.id, playerMeter: meter }, ctx);
    const [player, dummy] = state.fighters;
    if (!player || !dummy) throw new Error('no fighters');
    dummy.pos.x = player.pos.x + player.facing * Math.round(metres * 10000);
    const bits = move.input.buttons.reduce((mask, b) => mask | (1 << BUTTON_ORDER.indexOf(b)), 0);
    const inputs: Readonly<Record<number, readonly [Sign, Sign, number]>> = { 0: [0, 1, 0], 3: [1, 1, 0], 6: [1, 0, 0], 9: [1, 0, bits], 11: [0, 0, 0] };
    const feel = createFeel(ctx, state);
    return Array.from({ length: 260 }, (_, i) => {
      const input = inputs[i];
      const { state: next, events } = step(state, input ? [{ kind: 'input', fighter: PLAYER, x: input[0], z: input[1], buttons: input[2] }] : [], ctx);
      state = next;
      return { cues: soundCues(events, feel.note(events, state), state, ctx), events, state };
    });
  }
  const named = (ticks: readonly Played[], name: SoundName): SoundCue[] => ticks.flatMap((t) => t.cues).filter((c) => c.name === name);
  const at = (ticks: readonly Played[], test: (e: GameEvent) => boolean): Played[] => ticks.filter((t) => t.events.some(test));

  it('gives one sound when the meter is too low for a hyper, only for a fighter that a person of this page controls', () => {
    const short = (fighter: number): GameEvent => event('meter_short', { fighter, moveId: 'nine-tail-flare', meter: 0, cost: 1000 });
    expect(names(short(PLAYER))).toEqual(['meter-short']);
    expect(names(short(DUMMY))).toEqual([]);
    const ticks = play('nine-tail-flare', 0.9, 999);
    expect([named(ticks, 'meter-short').length, named(ticks, 'freeze').length]).toEqual([1, 0]);
    expect(named(play('nine-tail-flare'), 'meter-short')).toEqual([]);
  });

  const holdHit = (moveId: string): GameEvent => event('hit', { ...hit(moveId, 30).detail, hitStop: 0, hold: true });
  it.each([
    ['meter-short', event('meter_short', { fighter: PLAYER, moveId: 'wildfire-chase', meter: 1000, cost: 2000 })],
    ['freeze-big', event('freeze_started', { fighter: PLAYER, moveId: 'wildfire-chase', ticks: 45 })],
    ['flurry', holdHit('wildfire-chase')],
    ['spin', active('sawmill-spin')],
    ['crash', active('summit-collapse-2')],
    ['howl', event('beam_started', { id: 1, owner: PLAYER, moveId: 'caldera-vent' })],
  ] as const)('has the new sound %s, and an event of a hyper starts it', (name, e) => {
    expect(SOUND_NAMES).toContain(name);
    expect(names(e)).toEqual([name]);
  });

  it('gives the larger sound to each freeze of 45 ticks, and the sound of before to each one of 30 ticks', () => {
    const heads = ctx.content.moves.filter((m) => m.freezeTicks > 0);
    expect(heads).toHaveLength(30);
    for (const { id, freezeTicks } of heads) {
      expect(names(event('freeze_started', { fighter: PLAYER, moveId: id, ticks: freezeTicks })), id).toEqual([freezeTicks === 45 ? 'freeze-big' : 'freeze']);
    }
  });

  // The rows of section 7 of the design. A row with the words "as now", or with no sound for its hold hits, keeps the heavy hit.
  const HOLDS: readonly (readonly [string, SoundName])[] = [
    ['wildfire-chase', 'flurry'], ['bramble-frenzy', 'hit-heavy'], ['undergrowth-maul', 'flurry'], ['sinkhole-feast', 'drain'],
    ['mooring-knot', 'hit-heavy'], ['heartwood-crush', 'hit-heavy'], ['cordwood-stack', 'quake-hit'], ['longest-night', 'flurry'],
    ['moonless-hour', 'flurry'], ['lean-season', 'drain'], ['midwinter-marrow', 'drain'], ['brass-hail', 'shot'],
  ];

  it('knows each hyper with hits in a hold', () => {
    const holds = ctx.content.moves.filter((m) => m.group === 'hyper' && m.grab?.holdHits).map((m) => m.id);
    expect(HOLDS.map(([id]) => id).sort()).toEqual(holds.sort());
  });

  it.each(HOLDS)('%s: each hit in the hold gives the sound of its row (%s), one time', (id, name) => {
    const hits = at(play(id), (e) => e.name === 'hit' && e.detail.hold === true);
    expect(hits).toHaveLength(ctx.moveById.get(id)?.grab?.holdHits?.count ?? -1);
    for (const { cues } of hits) expect(cues.map((c) => c.name)).toEqual([name]);
  });

  it.each([
    ['wildfire-chase', 'hit-heavy'], ['longest-night', 'hit-heavy'], ['sinkhole-feast', 'fire'], ['mooring-knot', 'quake-hit'],
    ['cordwood-stack', 'crash'], ['moonless-hour', 'fall'], ['brass-hail', 'shot-heavy'],
  ] as const)('%s: the end of the hold has the sound %s, and a hold that a hit breaks has none', (id, name) => {
    const [end, ...others] = at(play(id), (e) => e.name === 'grab_ended');
    expect(others).toEqual([]);
    expect(end?.cues.map((c) => c.name)).toContain(name);
    expect(names(event('grab_ended', { attacker: PLAYER, target: DUMMY, moveId: id, end: 'broken' }))).toEqual([]);
  });

  it('starts a beatdown with a dash and not with a whiff, and the flock comes with the sound of a warp', () => {
    for (const id of ['wildfire-chase', 'longest-night', 'lean-season', 'brass-hail']) expect(names(active(id)), id).toEqual(['dash']);
    expect(names(event('grab_connected', { attacker: PLAYER, target: DUMMY, moveId: 'moonless-hour' }))).toEqual(['warp']);
  });

  it.each([['with five hits', 0.7], ['with no hit', 9]] as const)('gives each of the five wells one sound, higher and farther each time, %s', (_, metres) => {
    const ticks = play('five-wells', metres);
    const wells = named(ticks, 'pillar');
    expect(wells).toHaveLength(5);
    expect(wells[0]?.pitch).toBe(1);
    wells.slice(1).forEach((well, i) => {
      expect(well.pitch ?? 1).toBeGreaterThan(wells[i]?.pitch ?? 1);
      expect(well.pan).toBeGreaterThan(wells[i]?.pan ?? 1);
    });
    // Each sound comes on the first frame of its window, also when a hit stop holds that frame.
    const frames = ticks.filter((t) => t.cues.some((c) => c.name === 'pillar')).map((t) => t.state.fighters[PLAYER]?.move?.frame);
    expect(frames).toEqual(ctx.moveById.get('five-wells')?.hits.map((h) => h.fromFrame));
  });

  it.each([['on a near target', 0.6], ['with no hit', 9]] as const)('gives the leap, the crash and the ring of Summit collapse one sound each, %s', (_, metres) => {
    const cues = play('summit-collapse', metres).flatMap((t) => t.cues.map((c) => c.name));
    const own = cues.filter((name) => name === 'jump' || name === 'crash' || name === 'quake-hit');
    expect(own).toEqual(['jump', 'crash', 'quake-hit']);
    expect(cues).not.toContain('whiff');
  });

  it('gives the helix of Riptide reel its own sound after the three lashes', () => {
    const [helix, ...others] = play('riptide-reel').filter((t) => t.cues.some((c) => c.name === 'pillar'));
    expect(others).toEqual([]);
    expect(helix?.state.fighters[PLAYER]?.move?.frame).toBe(43);
  });

  it('starts each of the three beams of Raster sweep with a bolt, higher each time, and with no long sound', () => {
    const ticks = play('raster-sweep');
    expect(named(ticks, 'bolt').map((c) => c.pitch ?? 1)).toEqual([1, 1.25, 1.5]);
    expect(ticks.some((t) => t.state.beams.length > 0)).toBe(true);
    expect(ticks.every((t) => beamPan(t.state, ctx) === null)).toBe(true);
  });

  it.each([
    ['nine-tail-flare', 'beam', 'beam', 'beam-hit'], ['caldera-vent', 'howl', 'howl', 'beam-hit'], ['hollow-belly-howl', 'howl', 'howl', 'drain'],
    ['flashover-ring', 'buff', 'howl', 'beam-hit'], ['thornball-tumble', 'spin', 'spin', 'hit-light'],
    ['full-broadside', 'shot-heavy', 'beam', 'beam-hit'],
  ] as const)('%s: starts with the sound %s, the long sound is %s, and each hit gives %s', (id, start, hum, blow) => {
    const ticks = play(id);
    expect(at(ticks, (e) => e.name === 'beam_started')[0]?.cues.map((c) => c.name)).toContain(start);
    expect(new Set(ticks.flatMap((t) => beamPan(t.state, ctx)?.hum ?? []))).toEqual(new Set([hum]));
    const hits = at(ticks, (e) => e.name === 'hit' && e.detail.moveId === id);
    expect(hits.length).toBeGreaterThan(5);
    for (const { cues } of hits) expect(cues.filter((c) => c.name === blow)).toHaveLength(1);
  });

  it('gives Powder reel one heavy shot for each tick with a shot, and a short sound for each hit', () => {
    const ticks = play('powder-reel');
    // Eight windows, and two of them start on one tick.
    expect(named(ticks, 'shot-heavy')).toHaveLength(7);
    const hits = at(ticks, (e) => e.name === 'hit');
    expect(hits).toHaveLength(6);
    for (const { cues } of hits) expect(cues.map((c) => c.name)).toContain('flurry');
    expect(named(ticks, 'whiff')).toEqual([]);
  });

  it('has a row only for a hyper, and a sound only for a hit window that the move has', () => {
    for (const [id, row] of Object.entries(HYPER_SOUNDS)) {
      const move = ctx.moveById.get(id);
      expect(move?.group, id).toBe('hyper');
      const windows = Math.max(move?.hits.length ?? 0, 1);
      for (const i of Object.keys(row?.windows ?? {})) expect(Number(i), id).toBeLessThan(windows);
    }
  });

  it('ends the blow of a flurry before the next one', () => {
    const gaps = HOLDS.filter(([, name]) => name === 'flurry').map(([id]) => ctx.moveById.get(id)?.grab?.holdHits?.gapTicks ?? 0);
    expect(soundLength('flurry')).toBeLessThan(Math.min(...gaps) / 60);
  });
});

describe('the recipes', () => {
  /** The lowest pitch of the waves of a sound. */
  const lowest = (name: SoundName): number => Math.min(...RECIPES[name].filter((l) => l.source !== 'noise').map((l) => l.to));

  it('has a different recipe for each sound, with values that WebAudio accepts', () => {
    expect(new Set(SOUND_NAMES.map((n) => JSON.stringify(RECIPES[n]))).size).toBe(SOUND_NAMES.length);
    for (const layer of SOUND_NAMES.flatMap((n) => RECIPES[n])) {
      // An exponential ramp cannot start or end at 0.
      expect(Math.min(layer.from, layer.to, layer.peak, layer.attack, layer.decay)).toBeGreaterThan(0);
    }
  });

  it('makes a stronger hit longer and lower', () => {
    expect(soundLength('hit-medium')).toBeGreaterThan(soundLength('hit-light'));
    expect(soundLength('hit-heavy')).toBeGreaterThan(soundLength('hit-medium'));
    expect(lowest('hit-medium')).toBeLessThan(lowest('hit-light'));
    expect(lowest('hit-heavy')).toBeLessThan(lowest('hit-medium'));
  });

  it('makes the armored hit dull: no part of it is as high as the lowest start of a light or a medium hit', () => {
    const starts = (name: SoundName): number[] => RECIPES[name].map((l) => Math.max(l.from, l.to));
    const noise = (name: SoundName): number[] => RECIPES[name].filter((l) => l.source === 'noise').map((l) => Math.max(l.from, l.to));
    for (const name of ['hit-light', 'hit-medium'] as const) {
      expect(Math.max(...noise('hit-armor')), name).toBeLessThan(Math.min(...noise(name)) / 2);
      expect(lowest('hit-armor'), name).toBeLessThan(lowest(name));
    }
    expect(Math.max(...starts('hit-armor'))).toBeLessThan(500);
    expect(soundLength('hit-armor')).toBeLessThan(0.2);
  });

  it('makes the sound of a plane change short, and that of a refused one short and dull', () => {
    for (const name of ['plane-change', 'plane-refused'] as const) expect(soundLength(name), name).toBeLessThan(0.12);
    const highest = (name: SoundName): number => Math.max(...RECIPES[name].map((l) => Math.max(l.from, l.to)));
    expect(highest('plane-refused')).toBeLessThan(500);
    expect(highest('plane-refused')).toBeLessThan(highest('plane-change') / 3);
    expect(lowest('plane-refused')).toBeLessThan(lowest('plane-change'));
  });

  it('never lets the limit reach the clip level', () => {
    for (let x = -20; x <= 20; x += 0.05) expect(Math.abs(limitSample(x))).toBeLessThanOrEqual(LIMIT);
    expect(LIMIT).toBeLessThan(1);
    expect(limitSample(0.3)).toBe(0.3);
    expect(limitSample(-0.9)).toBe(-limitSample(0.9));
    expect(limitSample(0.9)).toBeGreaterThan(limitSample(0.7));
  });
});

describe('the pitch of a cue and the long sounds', () => {
  /** A desk with nodes that only keep the pitches. */
  function fakeDesk(): { desk: Desk; from: number[]; to: number[]; held: number[] } {
    const [from, to, held]: number[][] = [[], [], []];
    const none = (): undefined => undefined;
    const quiet = { value: 0, setValueAtTime: none, linearRampToValueAtTime: none, exponentialRampToValueAtTime: none };
    const pitch = {
      set value(v: number) { held?.push(v); },
      setValueAtTime: (v: number) => from?.push(v),
      exponentialRampToValueAtTime: (v: number) => to?.push(v),
    };
    const node = (): object => {
      const n: Record<string, unknown> = { frequency: pitch, gain: quiet, pan: quiet, Q: quiet, start: none, stop: none };
      n.connect = (next: unknown) => next;
      return n;
    };
    const audio = { createOscillator: node, createBufferSource: node, createBiquadFilter: node, createGain: node, createStereoPanner: node };
    return { desk: { audio, input: node(), noise: {}, volume: node() } as unknown as Desk, from: from ?? [], to: to ?? [], held: held ?? [] };
  }

  it('multiplies each pitch of the recipe with the factor of the cue', () => {
    for (const pitch of [undefined, 1.5]) {
      const { desk, from, to } = fakeDesk();
      playCue(desk, { name: 'bolt', strength: 500, pan: 0, ...(pitch ? { pitch } : {}) }, 0);
      expect(from).toEqual(RECIPES.bolt.map((l) => l.from * (pitch ?? 1)));
      expect(to).toEqual(RECIPES.bolt.map((l) => l.to * (pitch ?? 1)));
    }
  });

  it('plays the parts of the long sound that the beam has, and each long sound is different', () => {
    const played = (['beam', 'spin', 'howl'] as const).map((hum) => {
      const { desk, held } = fakeDesk();
      startHum(desk, { pan: 0, hum }, 0);
      expect(held).toEqual(HUMS[hum].map((l) => l.from));
      return held.join(' ');
    });
    expect(new Set(played).size).toBe(3);
  });
});

describe('the player with no sound from the browser', () => {
  const cue: SoundCue = { name: 'hit-light', strength: 200, pan: 0 };
  const beam = { pan: 0, hum: 'beam' } as const;
  const noAudio = (): never => {
    throw new Error('no audio');
  };

  it('drops the cues before the first key press', () => {
    const sound = createSound({ on: true, volume: 70 }, noAudio);
    expect(() => sound.note([cue], beam)).not.toThrow();
    expect(sound.played).toBe(0);
  });

  it('does not throw when the browser has no audio', () => {
    const sound = createSound({ on: true, volume: 70 }, noAudio);
    expect(() => {
      sound.wake();
      sound.note([cue], beam);
      sound.toggle();
      sound.toggle();
    }).not.toThrow();
    expect(sound.played).toBe(0);
  });

  it('makes no audio context while the sound is off', () => {
    let made = 0;
    const sound = createSound({ on: false, volume: 70 }, () => {
      made += 1;
      return noAudio();
    });
    sound.wake();
    expect([made, sound.on]).toEqual([0, false]);
    sound.toggle();
    expect([made, sound.on]).toEqual([1, true]);
  });
});

// The lint scan of the module is in lint-pure-modules.test.ts.
