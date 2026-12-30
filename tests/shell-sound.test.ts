// The sound cues (src/shell/sound-cues.ts), and the player (src/shell/sound.ts) when the browser gives no sound.

import { describe, expect, it } from 'vitest';
import {
  BUTTON_ORDER, createGame, DUMMY, hashState, PLAYER, step, type Command, type GameEvent, type GameState, type Sign,
} from '../src/core/index.ts';
import type { Button } from '../src/content/schema.ts';
import { createFeel, feelCues } from '../src/shell/feel.ts';
import {
  beamPan, cueGain, LIMIT, limitSample, RECIPES, SOUND_NAMES, soundCues, soundLength, type SoundCue, type SoundName,
} from '../src/shell/sound-cues.ts';
import { createSound } from '../src/shell/sound.ts';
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

describe('the player with no sound from the browser', () => {
  const cue: SoundCue = { name: 'hit-light', strength: 200, pan: 0 };
  const noAudio = (): never => {
    throw new Error('no audio');
  };

  it('drops the cues before the first key press', () => {
    const sound = createSound({ on: true, volume: 70 }, noAudio);
    expect(() => sound.note([cue], 0)).not.toThrow();
    expect(sound.played).toBe(0);
  });

  it('does not throw when the browser has no audio', () => {
    const sound = createSound({ on: true, volume: 70 }, noAudio);
    expect(() => {
      sound.wake();
      sound.note([cue], 0);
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
