// The feel cues, the shakes, the flash and the camera (src/shell/feel.ts). All of it is pure.

import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { STRENGTHS } from '../src/content/schema.ts';
import { BUTTON_ORDER, createGame, DUMMY, hashState, PLAYER, planeZ, step, type Command, type GameEvent, type GameState } from '../src/core/index.ts';
import { findScenario, runScenario } from '../src/drivers/index.ts';
import { dustOf, effectAge, effectsOf, type Effect } from '../src/shell/effects.ts';
import {
  bodyFeel, CAMERA_FOV, CAMERA_STEP, createFeel, feelCues, FLASH_LIMIT, FLINCH_TICKS, hitPower, MAX_SHAKE_TICKS, nearBy, shakeAt, shakeSize, shakeTicks,
  trackProjectiles, type CameraPose, type CueKind, type FeelCue,
} from '../src/shell/feel.ts';
import { FX_WHITE, fxParts, fxSize } from '../src/shell/look/fx-shapes.ts';
import {
  DEFAULT_HUE, HYPER_BACK_GLSL, hyperPattern, hyperTone, luminance, MAIN_HUES, PATTERN_TONES, patternTones, shownHue,
} from '../src/shell/look/hyper-back.ts';
import { COLOR_SETS } from '../src/shell/rig/palette.ts';
import { toHsv } from '../src/shell/rig/tones.ts';
import { soundCues } from '../src/shell/sound-cues.ts';
import { loadContext } from './helpers/context.ts';
import { expectOk } from './helpers/same.ts';

const ctx = loadContext();
const M = 1 / 10000;
/** The ears of the drawn fox are this high over its feet, in metres. */
const HEAD = 1.95;

function game(tick = 100): GameState {
  const state = createGame({ seed: 1 }, ctx);
  state.tick = tick;
  return state;
}

const event = (name: GameEvent['name'], detail: Record<string, unknown>): GameEvent => ({ time: 99, name, detail });
const hit = (moveId: string, damage: number, hitStop = 9): GameEvent =>
  event('hit', { attacker: PLAYER, target: DUMMY, moveId, damage, hitStop });
const guarded = (moveId: string, chip: number, hitStop = 9): GameEvent =>
  event('guarded', { attacker: PLAYER, target: DUMMY, moveId, chip, hitStop });
const launched = (vy: number): GameEvent => event('launched', { target: DUMMY, vx: 0, vy });

const cuesOf = (events: readonly GameEvent[], state = game(), recent: readonly FeelCue[] = []): FeelCue[] =>
  feelCues(events, state, new Map(), ctx, recent);

function one(events: readonly GameEvent[]): FeelCue {
  const [cue] = cuesOf(events);
  if (!cue) throw new Error('no cue');
  return cue;
}

const size = (s: { x: number; y: number }): number => Math.hypot(s.x, s.y);
/** The largest shake in the life of a cue. */
const peak = (cue: FeelCue): number => Math.max(...Array.from({ length: 30 }, (_, i) => size(shakeAt([cue], cue.tick + i))));

const LIGHT = one([hit('jab', 30)]);
const MEDIUM = one([hit('cross', 55)]);
const HEAVY = one([hit('roundhouse', 95)]);
const SPECIAL = one([hit('rising-fang-h', 130)]);
const HYPER = one([hit('nine-tail-flare', 22)]);

describe('the cues', () => {
  it('gives the same list for the same events, and does not change the state', () => {
    const state = game();
    const hash = hashState(state);
    const events = [launched(1300), hit('sky-upper', 80, 12), event('dash_started', { fighter: PLAYER, back: false })];
    expect(cuesOf(events, state)).toEqual(cuesOf(events, state));
    expect(cuesOf(events, state).map((c) => c.kind)).toEqual(['hit', 'launch', 'dash']);
    expect(hashState(state)).toBe(hash);
  });

  it('gives more power for each step of strength, for any damage', () => {
    for (let i = 1; i < STRENGTHS.length; i++) {
      const [weak, strong] = [STRENGTHS[i - 1], STRENGTHS[i]];
      if (weak && strong) expect(hitPower(strong, 0)).toBeGreaterThan(hitPower(weak, 9999));
    }
    expect(hitPower('hyper', 9999)).toBeLessThanOrEqual(1000);
  });

  it('gives more power for more damage of the same strength', () => {
    expect(one([hit('hook', 85)]).power).toBeGreaterThan(one([hit('hook', 25)]).power);
  });

  it('tells a launcher and a spike from a plain hit in the air', () => {
    const kinds = (events: GameEvent[]): CueKind[] => cuesOf(events).map((c) => c.kind);
    expect(kinds([launched(1300), hit('sky-upper', 80)])).toEqual(['hit', 'launch']);
    expect(kinds([launched(-1500), hit('drop-kick', 32)])).toEqual(['hit', 'spike']);
    expect(kinds([launched(500), hit('air-jab', 30)])).toEqual(['hit']);
  });

  it('puts dust under a body that touches the floor or leaves it, and not under a jump in the air', () => {
    const floor = (name: GameEvent['name'], detail: object): FeelCue[] => cuesOf([event(name, { fighter: DUMMY, ...detail })]);
    for (const cues of [
      floor('landed', {}), floor('bounced', { by: PLAYER, speed: 1500 }), floor('dash_started', { back: true }),
      floor('jumped', { kind: 'ground' }), floor('jumped', { kind: 'follow' }), cuesOf([event('knocked_down', { target: DUMMY })]),
    ]) {
      expect(dustOf(cues)).toHaveLength(1);
      expect(cues[0]).toMatchObject({ fighter: DUMMY, at: { y: 0 } });
    }
    expect(floor('jumped', { kind: 'air' })).toEqual([]);
  });
});

describe('a new step of the mass', () => {
  const slimes = createGame({ seed: 1, playerFighter: 'slime' }, ctx);
  const changed = (from: number, to: number, stepFrom: number, stepTo: number): GameEvent =>
    event('mass_changed', { fighter: PLAYER, from, to, cause: 'command', stepFrom, stepTo, moveId: null });
  const at = (tick: number): GameState => ({ ...slimes, tick });
  const sizeAt = (cues: readonly FeelCue[], tick: number): number => bodyFeel(cues, PLAYER, tick).size ?? 1;
  const sizes = (cues: readonly FeelCue[]): number[] => Array.from({ length: 14 }, (_, age) => sizeAt(cues, 100 + age));

  it('gives 12 ticks of growth from the old size, with one overshoot to 1.08', () => {
    const cues = cuesOf([changed(1, 2, 1, 2)], at(100));
    expect(cues).toMatchObject([{ kind: 'grow', ticks: 12, fighter: PLAYER }]);
    const all = sizes(cues);
    expect(all[0]).toBeCloseTo(1 / 1.3);
    expect(Math.max(...all)).toBeCloseTo(1.08);
    const top = all.indexOf(Math.max(...all));
    for (let i = 1; i <= 12; i++) expect(Math.sign((all[i] ?? 0) - (all[i - 1] ?? 0)), `age ${i}`).toBe(i <= top ? 1 : -1);
    expect(all.slice(0, 12).every((s) => s !== 1)).toBe(true);
    expect(all.slice(12)).toEqual([1, 1]);
    // The other body keeps its size, and the body does not flash.
    expect(bodyFeel(cues, DUMMY, 100)).toEqual({ flash: null, shakeX: 0 });
    expect(bodyFeel(cues, PLAYER, 100)).toMatchObject({ flash: null, shakeX: 0 });
  });

  it('gives a loss in the same time, with one overshoot to 0.92', () => {
    const cues = cuesOf([changed(4, 3, 3, 2)], at(100));
    expect(cues.map((c) => c.kind)).toEqual(['shrink']);
    const all = sizes(cues);
    expect(all[0]).toBeCloseTo(1.6 / 1.3);
    expect(Math.min(...all)).toBeCloseTo(0.92);
    expect(all.slice(12)).toEqual([1, 1]);
  });

  it('gives no cue for a change of the points in the same step', () => {
    expect(cuesOf([changed(2, 3, 2, 2)], at(100))).toEqual([]);
  });

  it('goes on from the size of the picture when the step changes again', () => {
    const first = cuesOf([changed(1, 2, 1, 2)], at(100));
    // The size in the picture, as a part of the size of step 1.
    const before = sizeAt(first, 104) * 1.3;
    const second = cuesOf([changed(2, 4, 2, 3)], at(104), first);
    expect(sizeAt([...first, ...second], 104) * 1.6).toBeCloseTo(before);
    // Two changes on one tick that end at the old step do not move the size away from it.
    const both = cuesOf([changed(1, 2, 1, 2), changed(2, 1, 2, 1)], at(100));
    expect(sizeAt(both, 100)).toBeCloseTo(1);
  });

  it('ends with a reset of the room, which gives the start points with no event', () => {
    const feel = createFeel(ctx, at(99));
    feel.note([changed(1, 2, 1, 2)], at(100));
    expect(feel.body(PLAYER).size).toBeLessThan(1);
    feel.note([event('training_reset', { cause: 'command' })], at(101));
    expect(feel.body(PLAYER)).toEqual({ flash: null, shakeX: 0 });
  });
});

describe('the shake of the picture', () => {
  it('grows with the strength, in size and in time', () => {
    const all = [LIGHT, MEDIUM, HEAVY, SPECIAL, HYPER];
    for (let i = 1; i < all.length; i++) {
      const [weak, strong] = [all[i - 1], all[i]];
      if (!weak || !strong) continue;
      expect(peak(strong)).toBeGreaterThan(peak(weak));
      expect(strong.ticks).toBeGreaterThan(weak.ticks);
    }
    expect(peak(LIGHT)).toBeLessThan(0.02);
  });

  it('is smaller for a guarded hit than for a hit of the same move', () => {
    for (const [moveId, damage, chip] of [['jab', 30, 0], ['hook', 85, 0], ['rising-fang-h', 130, 13]] as const) {
      const guard = one([guarded(moveId, chip)]);
      expect(guard.kind).toBe('guard');
      expect(peak(guard)).toBeLessThan(peak(one([hit(moveId, damage)])));
      expect(guard.ticks).toBeLessThan(one([hit(moveId, damage)]).ticks);
    }
  });

  it('stops fully in at most 20 ticks', () => {
    for (let power = 0; power <= 1000; power += 10) expect(shakeTicks(power)).toBeLessThanOrEqual(MAX_SHAKE_TICKS);
    expect(MAX_SHAKE_TICKS).toBe(20);
    for (const cue of [LIGHT, HEAVY, HYPER]) expect(shakeAt([cue], cue.tick + cue.ticks, 200)).toEqual({ x: 0, y: 0 });
  });

  it('does not add up when two hits come together', () => {
    const sizes = [0, 1, 2, 3].map((i) => size(shakeAt([HEAVY, HEAVY, LIGHT], HEAVY.tick + i)));
    for (const s of sizes) expect(s).toBeLessThanOrEqual(shakeSize(HEAVY.power) * 1.2);
  });

  it('follows the percent value, and 0 gives no shake and no camera move toward the hit', () => {
    const launch = cuesOf([launched(1300), hit('sky-upper', 80)]);
    const at = launch[0]?.tick ?? 0;
    expect(size(shakeAt(launch, at, 200))).toBeCloseTo(2 * size(shakeAt(launch, at, 100)));
    expect(nearBy(launch, at)).toBeGreaterThan(0);
    for (let i = 0; i < 30; i++) {
      expect(shakeAt(launch, at + i, 0)).toEqual({ x: 0, y: 0 });
      expect(nearBy(launch, at + i, 0)).toBe(0);
      expect(bodyFeel(launch, DUMMY, at + i, 0).shakeX).toBeCloseTo(0);
    }
  });
});

describe('the body that takes the hit', () => {
  const flashTicks = (cue: FeelCue): number =>
    Array.from({ length: 30 }, (_, i) => bodyFeel([cue], DUMMY, cue.tick + i).flash).filter((f) => f !== null).length;

  it('goes white for 2 to 4 ticks, and a guard gives the other tint', () => {
    for (const cue of [LIGHT, MEDIUM, HEAVY, SPECIAL, HYPER]) {
      expect(bodyFeel([cue], DUMMY, cue.tick).flash).toBe('hit');
      expect(flashTicks(cue)).toBeGreaterThanOrEqual(2);
      expect(flashTicks(cue)).toBeLessThanOrEqual(4);
    }
    const guard = one([guarded('hook', 0)]);
    expect(bodyFeel([guard], DUMMY, guard.tick).flash).toBe('guard');
    expect(flashTicks(guard)).toBeLessThanOrEqual(4);
  });

  it('shakes in the hit stop only, and the attacker does not flash or shake', () => {
    const cue = one([hit('hook', 85, 12)]);
    const moves = Array.from({ length: 20 }, (_, i) => bodyFeel([cue], DUMMY, cue.tick + i).shakeX);
    expect(moves.slice(0, 12).every((x) => x !== 0)).toBe(true);
    expect(moves.some((x) => x > 0) && moves.some((x) => x < 0)).toBe(true);
    expect(moves.slice(12).every((x) => x === 0)).toBe(true);
    expect(bodyFeel([cue], PLAYER, cue.tick)).toEqual({ flash: null, shakeX: 0 });
  });

  it('does not stay white in a beam that hits every 3 ticks', () => {
    let live: FeelCue[] = [];
    const white: boolean[] = [];
    for (let t = 100; t < 151; t++) {
      if ((t - 100) % 3 === 0) live = [...live, ...cuesOf([hit('nine-tail-flare', 6, 16)], game(t), live)];
      white.push(bodyFeel(live, DUMMY, t).flash !== null);
    }
    expect(white.filter(Boolean).length).toBeLessThanOrEqual(5 * 4);
    expect(white.slice(4, 12).some(Boolean)).toBe(false);
    expect(live[0]?.repeat).toBe(false);
    expect(live.slice(1).every((c) => c.repeat)).toBe(true);
  });

  it('becomes white at most 3 times in each 60 ticks, in each beam and with the hits of two beams in a row (rule L17)', () => {
    const beams = ctx.content.moves.flatMap(({ id, active, beam }) => (beam ? [{ id, active, every: beam.hitEveryTicks }] : []));
    expect(beams.length).toBeGreaterThan(0);
    for (const { id, active, every } of beams) {
      for (const blow of [hit(id, 20, 16), guarded(id, 2, 16)]) {
        const feel = createFeel(ctx, game(100));
        const starts: number[] = [];
        let white = false;
        for (let t = 0; t < 2 * active + 60; t++) {
          feel.note(t < 2 * active && t % every === 0 ? [blow] : [], game(101 + t));
          const now = feel.body(DUMMY).flash !== null;
          if (now && !white) starts.push(t);
          white = now;
        }
        // The first hit makes the body white, and so do later ones: the beam stays loud.
        expect(starts[0], id).toBe(0);
        expect(starts.length, id).toBeGreaterThan(1);
        for (const from of starts) expect(starts.filter((t) => t >= from && t < from + 60).length, `${id} ${blow.name} ${starts.join(' ')}`).toBeLessThanOrEqual(3);
      }
    }
  });

  it('keeps the flash of each strong blow of a chain: a beam has a longer wait', () => {
    const first = one([hit('roundhouse', 95)]);
    expect(first.beam).toBe(false);
    expect(cuesOf([hit('roundhouse', 95)], game(114), [first])[0]?.flashTicks).toBe(first.flashTicks);
    const beam = one([hit('nine-tail-flare', 22)]);
    expect(beam.beam).toBe(true);
    expect(cuesOf([hit('nine-tail-flare', 22)], game(114), [beam])[0]?.flashTicks).toBe(0);
  });
});

describe('the flash limit of one body (rule L17)', () => {
  interface Frame {
    readonly cue: FeelCue | undefined;
    readonly white: boolean;
    /** The move of the picture and of the body from their places at rest. */
    readonly picture: { readonly x: number; readonly y: number };
    readonly body: number;
  }

  /** Plays the blows with the real feel, one tick after the other. Tick 0 has the first blow. */
  function playBlows(blows: ReadonlyMap<number, GameEvent>, ticks: number, percent = 100, flashes = true): Frame[] {
    const feel = createFeel(ctx, game(100), percent, flashes);
    const rest = feel.camera().look;
    return Array.from({ length: ticks }, (_, t) => {
      const event = blows.get(t);
      const [cue] = feel.note(event ? [event] : [], game(101 + t));
      const { flash, shakeX } = feel.body(DUMMY);
      const { look } = feel.camera();
      return { cue, white: flash === 'hit', picture: { x: look.x - rest.x, y: look.y - rest.y }, body: shakeX };
    });
  }
  const every = (gap: number, events: readonly GameEvent[]): Map<number, GameEvent> => new Map(events.map((e, i) => [i * gap, e]));
  const whiteStar = (cue: FeelCue): boolean => {
    const parts = fxParts('hit', cue, 0);
    return parts.length === 1 && parts[0]?.color === FX_WHITE;
  };
  /** For each blow: true for a full flash. The body and the star always agree. */
  function fullFlashes(frames: readonly Frame[]): boolean[] {
    return frames.flatMap(({ cue, white }) => {
      if (!cue) return [];
      expect(whiteStar(cue)).toBe(white);
      expect(fxSize(cue)).toBeCloseTo(white ? 1 : 0.6);
      return [white];
    });
  }

  it('gives four strong hits with 18 ticks between them at most 3 full flashes, and the first hit has one', () => {
    for (const moveId of ['roundhouse', 'rising-fang-h']) {
      const full = fullFlashes(playBlows(every(18, Array.from({ length: 4 }, () => hit(moveId, 95))), 72));
      expect(full, moveId).toEqual([true, true, true, false]);
    }
  });

  it('gives four strong hits with 20 ticks between them 3 full flashes: the fourth one is in the same second', () => {
    expect(fullFlashes(playBlows(every(20, Array.from({ length: 4 }, () => hit('roundhouse', 95))), 80))).toEqual([true, true, true, false]);
  });

  /** One hit in the hold of a grab, as the core gives it. */
  const holdHit = (moveId: string): GameEvent => event('hit', { ...hit(moveId, 30, 0).detail, hold: true });

  it('gives six hits in a hold 2 full flashes, and the blow at the end of the hold can have the third one', () => {
    const blows = every(8, Array.from({ length: 6 }, () => holdHit('roundhouse')));
    const full = fullFlashes(playBlows(new Map([...blows, [48, hit('rising-fang-h', 95)]]), 60));
    expect(full.slice(0, 6).filter(Boolean)).toHaveLength(2);
    expect(full[0]).toBe(true);
    expect(full[6]).toBe(true);
  });

  it('gives the dust of a slam its small cloud when the body had 3 flashes, and its large cloud with fewer or after the window', () => {
    const dust = (count: number, wait: number): FeelCue | undefined => {
      const blows = every(18, Array.from({ length: count }, () => hit('roundhouse', 95)));
      const at = (count - 1) * 18 + wait;
      return playBlows(new Map([...blows, [at, event('bounced', { fighter: DUMMY, by: PLAYER, speed: 1500 })]]), at + 1).at(-1)?.cue;
    };
    expect(dust(3, 6)).toMatchObject({ kind: 'bounce', small: true });
    expect(dust(2, 6)).toMatchObject({ kind: 'bounce', small: false });
    // The first of the three flashes leaves the window 64 ticks after its start.
    expect([27, 28].map((wait) => dust(3, wait)?.small)).toEqual([true, false]);
  });

  it('gives no flash with the large flashes off: no white body, no guard tint, no white first drawing, and each hit keeps its small star', () => {
    const blows = [hit('roundhouse', 95), guarded('hook', 0), hit('rising-fang-h', 130), hit('nine-tail-flare', 22, 16), holdHit('roundhouse')];
    const feel = createFeel(ctx, game(100), 100, false);
    let count = 0;
    for (let t = 0; t < 20 * blows.length; t++) {
      const blow = t % 20 === 0 ? blows[t / 20] : undefined;
      const events = blow ? [blow] : [];
      const state = game(101 + t);
      const [cue] = feel.note(events, state);
      expect(feel.body(DUMMY).flash).toBeNull();
      if (!cue) continue;
      count += 1;
      const kind = cue.kind === 'guard' ? 'guarded' : 'hit';
      expect(cue).toMatchObject({ flashTicks: 0, small: true });
      expect(fxSize(cue)).toBeCloseTo(0.6);
      expect(fxParts(kind, cue, 0).length).toBeGreaterThan(1);
      expect(whiteStar(cue)).toBe(false);
    }
    expect(count).toBe(blows.length);
    // The picture still shakes: the setting is for the light and not for the power.
    expect(playBlows(every(1, [hit('roundhouse', 95)]), 3, 100, false).some((f) => Math.abs(f.picture.x) > 0.02)).toBe(true);
  });

  it('gives the full flashes of a chain of light, medium, heavy and launcher to the strong hits', () => {
    const chain = [hit('jab', 30), hit('cross', 55), hit('roundhouse', 95), hit('sky-upper', 80)];
    expect(chain.map((e) => ctx.moveById.get(String(e.detail.moveId))?.strength)).toEqual(['light', 'medium', 'heavy', 'heavy']);
    expect(fullFlashes(playBlows(every(12, chain), 60))).toEqual([true, false, true, true]);
  });

  it('makes one decision for each hit of the bramble frenzy: the white body, the white first drawing and the full star, or none of them', () => {
    const id = 'bramble-frenzy';
    const holdHits = ctx.moveById.get(id)?.grab?.holdHits;
    if (!holdHits) throw new Error('no hits in the hold');
    const times = [0, ...Array.from({ length: holdHits.count }, (_, i) => holdHits.firstTick + i * holdHits.gapTicks)];
    const frames = playBlows(new Map(times.map((t) => [t, hit(id, 30, 0)])), 60);
    expect(fullFlashes(frames)).toEqual([true, false, false, true, false, false, true, false]);
    const cues = frames.flatMap(({ cue }) => (cue ? [cue] : []));
    expect(cues.filter((c) => c.repeat && c.flashTicks > 0)).toHaveLength(2);
    /** The size of the largest band as the page draws it: the size of the effect counts too. */
    const drawn = (cue: FeelCue): number => fxSize(cue) * Math.max(...fxParts('hit', cue, 2).filter((p) => p.layer > 0).map((p) => p.scaleX));
    const [first] = cues;
    if (!first) throw new Error('no cue');
    for (const cue of cues) {
      const flash = cue.flashTicks > 0;
      expect(drawn(cue)).toBeCloseTo((flash ? 1 : 0.6) * drawn(first));
      // A repeat with a flash has the star of a new blow, with all its streaks.
      if (flash) expect(fxParts('hit', cue, 2)).toEqual(fxParts('hit', { ...cue, repeat: false }, 2));
    }
  });

  it('gives the later flashes of a beam to the body only', () => {
    const frames = playBlows(every(3, Array.from({ length: 17 }, () => hit('nine-tail-flare', 22, 16))), 60);
    const flashes = frames.flatMap(({ cue }) => (cue && cue.flashTicks > 0 ? [cue] : []));
    expect(flashes.length).toBeGreaterThan(1);
    expect(flashes.map(whiteStar)).toEqual(flashes.map((_, i) => i === 0));
    expect(flashes.map(fxSize)).toEqual(flashes.map((_, i) => (i === 0 ? 1 : 0.6)));
  });

  it('never gives more than 3 full flashes in 64 ticks, at any gap and with any strength', () => {
    const moves = ['jab', 'cross', 'roundhouse', 'rising-fang-h'];
    for (let gap = 1; gap <= 45; gap += 2) {
      const frames = playBlows(every(gap, Array.from({ length: Math.ceil(200 / gap) }, (_, i) => hit(moves[(i * i + i) % 4] ?? 'jab', 50))), 200);
      const starts = frames.flatMap(({ cue }, t) => (cue && cue.flashTicks > 0 ? [t] : []));
      expect(starts[0]).toBe(0);
      for (const from of starts) expect(starts.filter((t) => t >= from && t < from + 64).length, `gap ${gap}`).toBeLessThanOrEqual(FLASH_LIMIT.most);
    }
    expect(FLASH_LIMIT).toMatchObject({ window: 64, most: 3, holdMost: 2 });
  });

  it('moves the picture and the body one time in a beam of 17 hits, and they come back slowly', () => {
    const beam = every(3, Array.from({ length: 17 }, () => hit('nine-tail-flare', 22, 16)));
    const last = 16 * 3;
    const frames = playBlows(beam, 90);
    /** How often a path turns back: one move out and one move back is one turn. */
    const turns = (path: readonly number[]): number => {
      const ways = path.map((x, i) => Math.sign(Math.round((x - (path[i - 1] ?? 0)) * 1e6))).filter((way) => way !== 0);
      return ways.filter((way, i) => i > 0 && way !== ways[i - 1]).length;
    };
    const [picture, body] = [frames.map((f) => f.picture.x), frames.map((f) => f.body)];
    for (const path of [picture, body]) {
      expect(path.every((x) => x >= -1e-9)).toBe(true);
      expect(turns(path)).toBe(1);
      expect(path.at(-1)).toBeCloseTo(0);
    }
    expect(frames.every((f) => Math.abs(f.picture.y) < 1e-9)).toBe(true);
    expect(picture[0]).toBeGreaterThan(0.05);
    expect(picture[8]).toBeGreaterThan(0.02);
    for (const x of body.slice(0, last)) expect(x).toBeCloseTo(0.04);
    // A hit of a strike still shakes to both sides.
    expect(turns(playBlows(every(1, [hit('roundhouse', 95, 12)]), 30).map((f) => f.picture.x))).toBeGreaterThan(2);
    for (const f of playBlows(beam, 90, 0)) {
      for (const move of [f.picture.x, f.picture.y, f.body]) expect(move).toBeCloseTo(0, 9);
    }
  });
});

describe('a hit that armor takes', () => {
  const armored = (moveId: string, damage: number, hitStop = 9): GameEvent =>
    event('hit', { ...hit(moveId, damage, hitStop).detail, armor: true });
  const moves = (cue: FeelCue, percent = 100): number[] =>
    Array.from({ length: 20 }, (_, i) => bodyFeel([cue], DUMMY, cue.tick + i, percent).shakeX);

  it('has its own mark on the cue, and only this hit has it', () => {
    expect(one([armored('jab', 30)])).toMatchObject({ kind: 'hit', armor: true, fighter: DUMMY, strength: 'light' });
    for (const cue of [LIGHT, one([guarded('jab', 0)]), one([event('landed', { fighter: DUMMY })])]) expect(cue.armor).toBe(false);
  });

  it('gives a short flinch: one lean away from the blow that goes back, and no flash', () => {
    const cue = one([armored('cross', 55)]);
    const path = moves(cue);
    expect(path.slice(0, FLINCH_TICKS).every((x, i) => x > 0 && (i === 0 || x < (path[i - 1] ?? 0)))).toBe(true);
    expect(path.slice(FLINCH_TICKS).every((x) => x === 0)).toBe(true);
    expect(FLINCH_TICKS).toBeLessThanOrEqual(10);
    for (let i = 0; i < 20; i++) expect(bodyFeel([cue], DUMMY, cue.tick + i).flash).toBeNull();
    expect(bodyFeel([cue], PLAYER, cue.tick)).toEqual({ flash: null, shakeX: 0 });
    // A normal hit of the same move goes to both sides, and it flashes.
    expect(moves(MEDIUM).some((x) => x < 0)).toBe(true);
    expect(moves(cue, 0).every((x) => x === 0)).toBe(true);
  });

  it('shakes the picture less than a normal hit of the same move', () => {
    expect(peak(one([armored('jab', 30)]))).toBeLessThan(peak(LIGHT));
    expect(peak(one([armored('cross', 55)]))).toBeLessThan(peak(MEDIUM));
  });

  it('keeps one spark for each hit event, in the order of the events', () => {
    const events = [armored('jab', 30), guarded('hook', 0)];
    const effects = effectsOf(events, game(), new Map(), ctx);
    expect(effects.map((e) => [e.kind, e.cue?.moveId, e.cue?.armor])).toEqual([['hit', 'jab', true], ['guarded', 'hook', false]]);
  });
});

describe('the feel of the five new styles', () => {
  const moveArmor = (moveId: string, damage: number, armorLeft: number): GameEvent =>
    event('hit', { ...hit(moveId, damage).detail, armor: 'move', armorLeft });

  it('shakes the picture less for a hit that the armor of a move takes, with no flash and no launch', () => {
    for (const [moveId, damage] of [['jab', 30], ['hook', 85], ['roundhouse', 95], ['rising-fang-h', 130]] as const) {
      const [cue, clean] = [one([moveArmor(moveId, damage, 1)]), one([hit(moveId, damage)])];
      expect(peak(cue), moveId).toBeLessThan(peak(clean));
      expect(cue.ticks, moveId).toBeLessThan(clean.ticks);
      expect(cue).toMatchObject({ armor: true, armorLeft: 1, flashTicks: 0 });
      expect(bodyFeel([cue], DUMMY, cue.tick).flash).toBeNull();
      expect(bodyFeel([cue], DUMMY, cue.tick).shakeX).toBeGreaterThan(0);
    }
    expect(cuesOf([launched(1300), moveArmor('sky-upper', 80, 0)]).map((c) => c.kind)).toEqual(['hit']);
  });

  it('knows the armor left of a move, and gives null for a clean hit and for the armor of a body', () => {
    expect(one([moveArmor('jab', 30, 0)]).armorLeft).toBe(0);
    expect(LIGHT.armorLeft).toBeNull();
    expect(one([event('hit', { ...hit('jab', 30).detail, armor: true })]).armorLeft).toBeNull();
  });

  it('gives a dash in the air its own cue at the body, with no dust and no shake', () => {
    for (const [back, dir] of [[false, 1], [true, -1]] as const) {
      const state = game();
      const player = state.fighters[PLAYER];
      if (!player) throw new Error('no player');
      player.pos.y = 9000;
      player.grounded = false;
      const cues = cuesOf([event('dash_started', { fighter: PLAYER, back, air: true })], state);
      expect(cues).toHaveLength(1);
      expect(cues[0]).toMatchObject({ kind: 'air-dash', fighter: PLAYER, dir });
      expect(cues[0]?.at.y).toBeGreaterThan(9000);
      expect(dustOf(cues)).toEqual([]);
      expect(shakeAt(cues, state.tick)).toEqual({ x: 0, y: 0 });
    }
  });

  it('follows a shot that goes down, and never puts its place under the floor', () => {
    const state = game();
    const move = ctx.moveById.get('falling-needle-l');
    const { speed = 0, speedY = 0 } = move?.projectile ?? {};
    expect(speedY).toBeLessThan(0);
    const place = (y: number): object | undefined => {
      state.projectiles = [{ id: 1, owner: PLAYER, moveId: 'falling-needle-l', pos: { x: 50000, y, z: 15000 }, facing: -1, ticksLeft: 9 }] as unknown as GameState['projectiles'];
      return trackProjectiles(state, ctx).get(1)?.pos;
    };
    expect(place(9000)).toEqual({ x: 50000 - speed, y: 9000 + speedY, z: 15000 });
    expect(place(1)).toEqual({ x: 50000 - speed, y: 0, z: 15000 });
  });
});

// --- the camera, in the real script of the bot ---------------------------------------------------------------------

interface Shown {
  readonly state: GameState;
  readonly events: readonly GameEvent[];
  readonly camera: CameraPose;
}

const scenario = findScenario('training-keys');
const botRun = runScenario(scenario, 1, { ctx });
const inputs = new Map<number, typeof botRun.inputs[number]['command'][]>();
for (const { tick, command } of botRun.inputs) inputs.set(tick, [...(inputs.get(tick) ?? []), command]);

/** One replay of the script, with a camera for each size of the shake. The cameras only read the states, so they share one game. */
function play(percents: readonly number[]): Shown[][] {
  let state = createGame({ seed: 1 }, ctx);
  const feels = percents.map((percent) => createFeel(ctx, state, percent));
  const shown = feels.map((feel): Shown[] => [{ state, events: [], camera: feel.camera() }]);
  for (let i = 0; i < scenario.ticks; i++) {
    const { state: next, events } = step(state, inputs.get(state.tick) ?? [], ctx);
    state = next;
    feels.forEach((feel, k) => {
      feel.note(events, next);
      shown[k]!.push({ state: next, events, camera: feel.camera() });
    });
  }
  return shown;
}

const [normal, strong, calm] = play([100, 200, 0]) as [Shown[], Shown[], Shown[]];

const isReset = (s: Shown): boolean => s.events.some((e) => e.name === 'training_reset' && e.detail.cause === 'command');
const isBlow = (s: Shown): boolean => s.events.some((e) => e.name === 'hit' || e.name === 'guarded');

/** The place of a point in the picture: -1 is the bottom or the left edge, 1 is the top or the right edge. */
function onScreen({ eye, look }: CameraPose, x: number, y: number, z: number, aspect = 16 / 9): THREE.Vector3 {
  const camera = new THREE.PerspectiveCamera(CAMERA_FOV, aspect, 0.1, 200);
  camera.position.set(eye.x, eye.y, eye.z);
  camera.lookAt(look.x, look.y, look.z);
  camera.updateMatrixWorld(true);
  return new THREE.Vector3(x, y, z).project(camera);
}

describe('the camera', () => {
  it('never moves more than 0.2 m in one tick, except on a reset by command', () => {
    for (const run of [normal, strong, calm]) {
      const steps = run.slice(1).flatMap((s, i) => {
        const [a, b] = [run[i]?.camera.eye, s.camera.eye];
        return a && !isReset(s) ? [Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z)] : [];
      });
      expect(Math.max(...steps)).toBeLessThanOrEqual(CAMERA_STEP + 1e-9);
    }
    expect(CAMERA_STEP).toBe(0.2);
  });

  it('shows the whole of both fighters under the display panels in the air combo', () => {
    // The air combo is the longest time with a body in the air between two resets.
    const from = normal.findIndex((s) => s.events.some((e) => e.name === 'bounced'));
    expect(from).toBeGreaterThan(0);
    let start = from;
    while (!normal[start]?.events.some((e) => e.name === 'move_started' && e.detail.moveId === 'sky-upper')) start--;
    let end = from;
    while (!normal[end]?.events.some((e) => e.name === 'knocked_down')) end++;
    let highest = 0;
    for (const s of normal.slice(start, end + 1)) {
      for (const f of s.state.fighters) {
        highest = Math.max(highest, f.pos.y * M);
        // The clock panel ends at 44 px of 720. The panels at the sides end at 220 px and start at 1000 px of 1280.
        const top = onScreen(s.camera, f.pos.x * M, f.pos.y * M + HEAD, f.pos.z * M);
        const feet = onScreen(s.camera, f.pos.x * M, f.pos.y * M - 0.1, f.pos.z * M);
        expect(top.y, `the head at tick ${s.state.tick}`).toBeLessThan(1 - (2 * 44) / 720);
        expect(feet.y, `the feet at tick ${s.state.tick}`).toBeGreaterThan(-0.63);
        expect(Math.abs(top.x)).toBeLessThan(0.5);
      }
      const floor = onScreen(s.camera, s.camera.look.x, 0, s.camera.look.z);
      expect(floor.y, `the floor at tick ${s.state.tick}`).toBeGreaterThan(-1);
    }
    // The fixed camera before this task showed 3.4 m under the clock panel.
    expect(highest + HEAD).toBeGreaterThan(4);
  });

  it('moves in for a launcher, and goes back', () => {
    const state = game();
    const cue = cuesOf([launched(1300), hit('sky-upper', 80)], state);
    expect(nearBy(cue, state.tick)).toBeGreaterThan(0);
    expect(nearBy(cue, state.tick + 40)).toBe(0);
  });

  it('is nearer in the freeze of a hyper, and back at its old distance after the hyper', () => {
    const at = normal.findIndex((s) => s.events.some((e) => e.name === 'freeze_started'));
    const inHyper = (s: Shown): boolean => s.state.fighters.some((f) => f.move && ctx.moveById.get(f.move.moveId)?.group === 'hyper');
    // The camera keeps its place in the whole hyper (rule L17), so it goes back later than after a launcher.
    const end = normal.findIndex((s, i) => i > at && !inHyper(s));
    const far = (run: Shown[], i: number): number => (run[i]?.camera.eye.z ?? 0) - (run[i]?.camera.look.z ?? 0);
    expect(far(normal, at + 24)).toBeLessThan(far(calm, at + 24) - 0.6);
    expect(far(normal, end + 80)).toBeCloseTo(far(calm, end + 80), 1);
  });

  it('has no shake 20 ticks after the last hit', () => {
    let quiet = 0;
    normal.forEach((s, i) => {
      quiet = isBlow(s) ? 0 : quiet + 1;
      const off = s.camera.look.x - (calm[i]?.camera.look.x ?? 0);
      if (quiet >= MAX_SHAKE_TICKS && !isReset(s)) expectOk(Math.abs(off) < 5e-10, () => `tick ${s.state.tick}: the camera is ${off} m off`);
    });
  });

  it('goes to its place at once on a reset by command', () => {
    const resets = normal.filter((s) => isReset(s) && s.state.tick > 1);
    expect(resets.length).toBeGreaterThan(5);
    for (const { state, camera } of resets) {
      const xs = state.fighters.map((f) => f.pos.x * M);
      expect(camera.look.x).toBeCloseTo((Math.min(...xs) + Math.max(...xs)) / 2, 9);
    }
  });

  it('reads the state and never writes it', () => {
    expect(hashState(normal.at(-1)?.state ?? game())).toBe(botRun.hash);
  });
});

describe('the framing of a fight', () => {
  /** The cabinet page and the training room. */
  const ASPECTS = [4 / 3, 16 / 9];
  const { lengthTmm, depthTmm } = ctx.content.rules.room;
  /** The two fighters at two places along the stage, at one depth. */
  const placed = (left: number, right: number, z = depthTmm / 2): GameState => {
    const state = game();
    state.fighters.forEach((f, i) => (f.pos = { x: i === PLAYER ? left : right, y: 0, z }));
    return state;
  };
  /** The largest distance of a drawn body from the middle of the picture. 1 is the edge. An arm or a tail goes out 0.6 m. */
  const widest = (camera: CameraPose, state: GameState, aspect: number): number => Math.max(...state.fighters.flatMap((f) =>
    [-0.6, 0.6].map((dx) => Math.abs(onScreen(camera, f.pos.x * M + dx, 1, f.pos.z * M, aspect).x))));

  it('gives a body of 1.7 m 38 to 42 percent of the picture height at the start of a fight', () => {
    const state = createGame({ seed: 1 }, ctx);
    const camera = createFeel(ctx, state).camera();
    for (const { pos } of state.fighters) {
      const [head, feet] = [1.7, 0].map((y) => onScreen(camera, pos.x * M, y, pos.z * M).y);
      const part = ((head ?? 0) - (feet ?? 0)) / 2;
      expect(part).toBeGreaterThan(0.38);
      expect(part).toBeLessThan(0.42);
    }
  });

  it('keeps the head of a standing fighter below the life bars, and the feet above the low panel', () => {
    // The bars of the look study end at 86 px of 720. The low panel starts at 578 px.
    for (const { id, bodyType } of ctx.content.fighters) {
      const state = createGame({ seed: 1, playerFighter: id }, ctx);
      const camera = createFeel(ctx, state).camera();
      const pos = state.fighters[PLAYER]?.pos ?? { x: 0, y: 0, z: 0 };
      const head = (HEAD * ctx.content.rules.bodyScalePermille[bodyType]) / 1000;
      expect(onScreen(camera, pos.x * M, head, pos.z * M).y, id).toBeLessThan(1 - (2 * 86) / 720);
      expect(onScreen(camera, pos.x * M, 0, pos.z * M).y, id).toBeGreaterThan(1 - (2 * 578) / 720);
    }
  });

  it('shows two fighters at the two walls, at each depth', () => {
    for (const z of [0, depthTmm / 2, depthTmm]) {
      const state = placed(0, lengthTmm, z);
      const camera = createFeel(ctx, state).camera();
      for (const aspect of ASPECTS) expect(widest(camera, state, aspect), `z ${z}`).toBeLessThan(1);
      for (const { pos } of state.fighters) {
        expect(onScreen(camera, pos.x * M, HEAD, z * M).y).toBeLessThan(1);
        expect(onScreen(camera, pos.x * M, 0, z * M).y).toBeGreaterThan(-1);
      }
    }
  });

  it('goes back in time when the two fighters walk to the walls, and comes near again', () => {
    let state = placed(50000, 70000);
    const feel = createFeel(ctx, state);
    const distance = (): number => feel.camera().eye.z - feel.camera().look.z;
    const start = distance();
    const speed = ctx.content.rules.movement.walkSpeedX;
    const walk = (way: 1 | -1, ticks: number): void => {
      for (let i = 0; i < ticks; i++) {
        state = structuredClone(state);
        state.tick++;
        state.fighters.forEach((f, side) => {
          f.vel.x = side === PLAYER ? -way * speed : way * speed;
          f.pos.x += f.vel.x;
        });
        feel.note([], state);
        expect(widest(feel.camera(), state, 4 / 3), `tick ${i}`).toBeLessThan(1);
      }
    };
    walk(1, 125);
    expect(distance()).toBeGreaterThan(2 * start);
    walk(-1, 125);
    for (let i = 0; i < 60; i++) {
      state.fighters.forEach((f) => (f.vel.x = 0));
      state.tick++;
      feel.note([], state);
    }
    expect(distance()).toBeCloseTo(start, 1);
  });
});

describe('a plane change', () => {
  interface Tick {
    readonly state: GameState;
    readonly events: readonly GameEvent[];
    readonly cues: readonly FeelCue[];
    readonly effects: readonly Effect[];
    readonly sounds: readonly string[];
    readonly camera: CameraPose;
    readonly body: ReturnType<typeof bodyFeel>;
  }

  /** Plays the core with one press on each tick of `presses`. Tick 1 is the first one. `apart` is the way between the fighters. */
  function playPresses(presses: Readonly<Record<number, 'plane-back' | 'plane-front'>>, ticks: number, apart = 20000, plane = 1): Tick[] {
    let state = createGame({ seed: 1 }, ctx);
    state.fighters.forEach((f, i) => (f.pos = { x: 60000 + (i === PLAYER ? -apart / 2 : apart / 2), y: 0, z: planeZ(i === PLAYER ? plane : 1, ctx) }));
    const feel = createFeel(ctx, state);
    return Array.from({ length: ticks }, (_, i) => {
      const button = presses[i + 1];
      const input = (buttons: number): Command => ({ kind: 'input', fighter: PLAYER, x: 0, z: 0, buttons });
      const result = step(state, [input(button ? 1 << BUTTON_ORDER.indexOf(button) : 0)], ctx);
      state = result.state;
      const { events } = result;
      const cues = feel.note(events, state);
      return {
        state, events, cues, effects: effectsOf(events, state, new Map(), ctx, cues), sounds: soundCues(events, cues, state, ctx).map((c) => c.name),
        camera: feel.camera(), body: feel.body(PLAYER),
      };
    });
  }
  const four = { 1: 'plane-front', 18: 'plane-back', 35: 'plane-back', 52: 'plane-front' } as const;

  it('starts with the dust of a dash at the feet, in the small cloud', () => {
    const [first] = playPresses({ 1: 'plane-front' }, 1);
    if (!first) throw new Error('no tick');
    const player = first.state.fighters[PLAYER];
    const [dust] = dustOf(first.cues);
    expect(first.cues).toHaveLength(1);
    expect(dust).toMatchObject({ kind: 'dust', at: { x: player?.pos.x, y: 0, z: planeZ(1, ctx) }, cue: { kind: 'plane-change', small: true, flashTicks: 0 } });
    // The drawings are those of the small cloud of a dash. The size is a little smaller (rule L17).
    const [dash] = cuesOf([event('dash_started', { fighter: PLAYER, back: false })], first.state).map((c) => ({ ...c, small: true }));
    if (!dash || !dust?.cue) throw new Error('no dust');
    expect(dust.size / (dustOf([dash])[0]?.size ?? 0)).toBeGreaterThan(0.75);
    expect(dust.size / (dustOf([dash])[0]?.size ?? 0)).toBeLessThan(1);
    for (let age = 0; age < 18; age += 2) expect(fxParts('dust', dust.cue, age)).toEqual(fxParts('dust', dash, age));
  });

  it('gives 4 arcs and 4 sounds for 4 changes in a row in 68 ticks, and no cue for a large flash', () => {
    const played = playPresses(four, 68);
    const named = (name: GameEvent['name']): number[] => played.flatMap((t, i) => (t.events.some((e) => e.name === name) ? [i + 1] : []));
    expect(named('plane_change_started')).toEqual([1, 18, 35, 52]);
    expect(named('plane_change_ended')).toEqual([17, 34, 51, 68]);
    const arcs = played.flatMap((t) => t.effects);
    expect(arcs.map((a) => a.kind)).toEqual(Array.from({ length: 4 }, () => 'plane_arc'));
    // Each arc shows on the ticks 4 to 11 of its change.
    const from = (played[0]?.state.tick ?? 0) - 1;
    arcs.forEach((arc, i) => {
      const shown = Array.from({ length: 68 }, (_, t) => t + 1).filter((t) => effectAge(arc, from + t) !== null);
      expect(shown).toEqual(Array.from({ length: 8 }, (_, t) => 17 * i + 4 + t));
    });
    expect(played.flatMap((t) => t.sounds)).toEqual(Array.from({ length: 4 }, () => 'plane-change'));
    expect(played.flatMap((t, i) => (t.sounds.length > 0 ? [i + 1] : []))).toEqual(named('plane_changed'));
    const cues = played.flatMap((t) => t.cues);
    expect(cues).toHaveLength(4);
    for (const cue of cues) expect(cue).toMatchObject({ flashTicks: 0, small: true, stopTicks: 0 });
    expect(played.every((t) => t.body.flash === null && t.body.shakeX === 0)).toBe(true);
  });

  it.each([20000, 50000, 110000])('does not move the camera, with %i between the fighters', (apart) => {
    const played = playPresses(four, 68, apart);
    expect(new Set(played.map((t) => t.state.fighters[PLAYER]?.pos.z)).size).toBeGreaterThan(8);
    const [first] = played;
    for (const { camera } of played) {
      for (const point of ['eye', 'look'] as const) {
        for (const axis of ['x', 'y', 'z'] as const) expect(camera[point][axis], `${point} ${axis}`).toBeCloseTo(first?.camera[point][axis] ?? NaN, 9);
      }
    }
  });

  it.each([[0, 'plane-back'], [2, 'plane-front']] as const)('gives a refused change from the plane %i one dull sound and a small shake of the body only', (plane, button) => {
    const played = playPresses({ 1: button }, 20, 20000, plane);
    expect(played[0]?.events.map((e) => e.name)).toEqual(['plane_change_refused']);
    expect(played.flatMap((t) => t.sounds)).toEqual(['plane-refused']);
    expect(played.flatMap((t) => [...t.effects, ...dustOf(t.cues)])).toEqual([]);
    const shakes = played.map((t) => t.body.shakeX);
    expect(shakes.some((x) => x > 0) && shakes.some((x) => x < 0)).toBe(true);
    expect(shakes.slice(8).every((x) => x === 0)).toBe(true);
    // At least one dot of the picture (1.2 cm), and not more than a light hit.
    const most = Math.max(...shakes.map(Math.abs));
    expect(most).toBeGreaterThan(0.012);
    expect(most).toBeLessThanOrEqual(bodyFeel([LIGHT], DUMMY, LIGHT.tick).shakeX);
    for (const { camera, body } of played) {
      expect(camera).toEqual(played[0]?.camera);
      expect(body.flash).toBeNull();
    }
    const cue = played[0]?.cues[0];
    if (!cue) throw new Error('no cue');
    expect(bodyFeel([cue], DUMMY, cue.tick).shakeX).toBe(0);
    expect(bodyFeel([cue], PLAYER, cue.tick, 0).shakeX).toBeCloseTo(0);
  });
});

describe('the pattern of a hyper', () => {
  const kindOf = (state: GameState): string => hyperPattern(state, ctx).kind;
  /** One fighter in a move, at a frame. */
  function playing(moveId: string, frame: number, freeze = 0): GameState {
    const state = game();
    const player = state.fighters[PLAYER];
    if (!player) throw new Error('no player');
    player.status = 'move';
    player.move = { moveId, frame, result: 'whiff', hitLog: [], landedAtFrame: 0, armorLeft: 0, buttons: [], openGroups: [] };
    state.freeze = freeze;
    return state;
  }

  it.each([['fox', 'beam'], ['bear', 'grab'], ['wolf', 'rush']] as const)('gives rays in the freeze, then lines, then none, for the hyper of the %s (%s)', (id, type) => {
    let state = createGame({ seed: 1, playerFighter: id, playerMeter: 3000 }, ctx);
    const styleId = state.fighters[PLAYER]?.styleId;
    const hyper = ctx.content.moves.find((m) => m.group === 'hyper' && ctx.styleById.get(styleId ?? '')?.moves.includes(m.id));
    if (!hyper) throw new Error('no hyper');
    expect(hyper.type).toBe(type);
    const seen: string[] = [];
    const agesOfRays: number[] = [];
    // The motion of the hyper: down, down-forward, forward, then its two buttons.
    const bits = hyper.input.buttons.reduce((mask, b) => mask | (1 << ['lp', 'mp', 'hp', 'lk', 'mk', 'hk'].indexOf(b)), 0);
    const sticks = [[0, 1], [1, 1], [1, 0]] as const;
    for (let i = 0; i < 260; i++) {
      const stick = sticks[Math.floor(i / 3)];
      const change = i % 3 === 0 && stick ? { x: stick[0], z: stick[1], buttons: 0 } : i === 9 ? { x: 1, z: 0, buttons: bits } as const : i === 11 ? { x: 0, z: 0, buttons: 0 } as const : null;
      state = step(state, change ? [{ kind: 'input', fighter: PLAYER, ...change }] : [], ctx).state;
      const pattern = hyperPattern(state, ctx);
      if (pattern.kind === 'rays') agesOfRays.push(pattern.tick);
      if (pattern.kind !== 'none') expect(pattern.fighter).toBe(PLAYER);
      if (state.beams.length > 0 || state.fighters[DUMMY]?.status === 'thrown') expect(pattern.kind).toBe('lines');
      if (seen.at(-1) !== pattern.kind) seen.push(pattern.kind);
    }
    expect(seen).toEqual(['none', 'rays', 'lines', 'none']);
    expect(agesOfRays).toEqual(Array.from({ length: hyper.freezeTicks }, (_, i) => i));
  });

  it('gives lines on each frame of each hyper, and none for each other move', () => {
    for (const { id, group } of ctx.content.moves) {
      expect(kindOf(playing(id, 9)), id).toBe(group === 'hyper' ? 'lines' : 'none');
      expect(kindOf(playing(id, 1, 20)), id).toBe(group === 'hyper' ? 'rays' : 'none');
    }
    expect(kindOf(game())).toBe('none');
  });

  it('belongs to the hyper that started last', () => {
    const state = playing('nine-tail-flare', 30, 20);
    const dummy = state.fighters[DUMMY];
    if (!dummy) throw new Error('no dummy');
    dummy.move = { moveId: 'longest-night', frame: 1, result: 'whiff', hitLog: [], landedAtFrame: 0, armorLeft: 0, buttons: [], openGroups: [] };
    expect(hyperPattern(state, ctx)).toEqual({ kind: 'rays', fighter: DUMMY, tick: 10 });
  });
});

describe('the tones of the pattern', () => {
  const POINTS = Array.from({ length: 41 }, (_, i) => -1.95 + i * 0.0973).flatMap((x) => Array.from({ length: 27 }, (_, k) => ({ x, y: -0.98 + k * 0.0747 })));
  const CENTER = { x: -0.3, y: -0.05 };
  const KINDS = ['rays', 'lines'] as const;

  it('changes at one point at most 3 times in 60 ticks (rule L17)', () => {
    for (const kind of KINDS) {
      let most = 0;
      for (const point of POINTS) {
        const tones = Array.from({ length: 200 }, (_, tick) => hyperTone(kind, point, tick, CENTER, 1));
        const changes = tones.flatMap((tone, i) => (i > 0 && tone !== tones[i - 1] ? [i] : []));
        // The first tick of 60 has no change of its own, so 4 changes in 60 ticks are at most 58 ticks apart.
        changes.forEach((at, i) => (most = Math.max(most, changes.filter((c, k) => k >= i && c - at <= 58).length)));
      }
      expect(most, kind).toBeGreaterThan(0);
      expect(most, kind).toBeLessThanOrEqual(3);
    }
  });

  it('shows all four tones, and changes on each second tick only', () => {
    for (const kind of KINDS) {
      expect(new Set(POINTS.map((p) => hyperTone(kind, p, 20, CENTER, 1))), kind).toEqual(new Set([0, 1, 2, 3]));
      for (const p of POINTS) for (const tick of [0, 6, 94, 1200]) expectOk(hyperTone(kind, p, tick + 1, CENTER, 1) === hyperTone(kind, p, tick, CENTER, 1), () => `${kind} ${p.x} ${p.y}: tick ${tick + 1}`);
    }
  });

  it('sends the lines against the facing, and the strong rays out from the fighter', () => {
    for (const p of POINTS) expect(hyperTone('lines', p, 40, CENTER, -1)).toBe(hyperTone('lines', { x: -p.x, y: p.y }, 40, CENTER, 1));
    const count = (tick: number): number => POINTS.filter((p) => hyperTone('rays', p, tick, CENTER, 1) === 1).length;
    expect(count(6)).toBeGreaterThan(2 * count(0));
    expect(count(12)).toBeGreaterThan(1.2 * count(6));
  });

  it('has the same tones in the shader text: one table feeds the two', () => {
    const js = HYPER_BACK_GLSL
      .replace(/^const float (\w+)\[ \d+ \] = float\[ \d+ \]\((.*)\);$/gm, 'const $1 = [$2];')
      .replace(/^float (\w+)\(([^)]*)\) \{/gm, (_, name: string, args: string) => `function ${name}(${args.replace(/\bfloat /g, '')}) {`)
      .replace(/^ {2}(?:float|int) (\w+) =/gm, '  const $1 =');
    const shader = new Function(`"use strict";
      const { floor, min, max, sqrt, atan2: atan, trunc: int } = Math;
      const fract = (v) => v - floor(v);
      const clamp = (v, a, b) => min(max(v, a), b);
      ${js}
      return { rayTone, lineTone };`)() as Record<'rayTone' | 'lineTone', (x: number, y: number, tick: number) => number>;
    let other = 0;
    for (const { x, y } of POINTS) {
      for (const tick of [0, 2, 8, 30, 58, 90]) {
        for (const facing of [1, -1] as const) {
          if (shader.rayTone(x - CENTER.x, y - CENTER.y, tick) !== hyperTone('rays', { x, y }, tick, CENTER, facing)) other++;
          if (shader.lineTone(x * facing, y, tick) !== hyperTone('lines', { x, y }, tick, CENTER, facing)) other++;
        }
      }
    }
    // The numbers of the text have 6 digits, so a point on the edge of two tones can differ.
    expect(other / (POINTS.length * 24)).toBeLessThan(0.001);
  });
});

describe('the hue of the pattern (rule L20)', () => {
  const between = (a: number, b: number): number => Math.abs(((a - b + 540) % 360) - 180);

  it('has a row for each fighter of the content, and a default for each other one', () => {
    expect(Object.keys(MAIN_HUES).sort()).toEqual(ctx.content.fighters.map((f) => f.id).sort());
    expect(shownHue('nobody', 0)).toBe(DEFAULT_HUE.hue);
  });

  it('is opposite to the hue that the fighter shows: blue for the fox, and orange for the second fox', () => {
    for (const { id } of ctx.content.fighters) {
      for (const set of COLOR_SETS.keys()) {
        const shown = shownHue(id, set);
        const [, , light] = patternTones(shown);
        if (!light) throw new Error('no light tone');
        expect(between(toHsv(light).h * 360, shown + 180), `${id} ${set}`).toBeLessThan(0.5);
      }
    }
    expect(shownHue('fox', 0) + 180).toBe(208);
    expect(between(shownHue('fox', 1) + 180, 35)).toBeLessThan(0.5);
    // A grey body has no hue to turn. In the second color set it is red.
    expect(shownHue('wolf', 1)).toBe(350);
  });

  it('has the same light in each hue, and the two dark tones are too near for a flash', () => {
    for (let hue = 0; hue < 360; hue += 15) {
      const lights = patternTones(hue).map(luminance);
      lights.forEach((light, i) => expect(light, `${hue}`).toBeCloseTo(PATTERN_TONES[i]?.light ?? -1, 4));
      const [deep = 0, strong = 1] = lights;
      expect(strong - deep).toBeLessThan(0.1);
    }
  });
});

describe('the floor shakes of the hypers', () => {
  interface Tick {
    readonly events: readonly GameEvent[];
    readonly cues: readonly FeelCue[];
    readonly state: GameState;
    /** The move of the picture from its place with no shake, in metres. */
    readonly shake: { readonly x: number; readonly y: number };
  }

  /** Plays a hyper from its real input, with the dummy at a distance in metres. */
  function playHyper(id: string, metres: number): Tick[] {
    const move = ctx.moveById.get(id);
    const fighter = ctx.content.fighters.find((f) => ctx.styleById.get(f.styleId)?.moves.includes(id));
    if (!move || !fighter) throw new Error(`no fighter for ${id}`);
    let state = createGame({ seed: 1, playerFighter: fighter.id, playerMeter: 3000 }, ctx);
    const [player, dummy] = state.fighters;
    if (!player || !dummy) throw new Error('no fighters');
    dummy.pos.x = player.pos.x + player.facing * Math.round(metres * 10000);
    const bits = move.input.buttons.reduce((mask, b) => mask | (1 << BUTTON_ORDER.indexOf(b)), 0);
    const inputs: Readonly<Record<number, readonly [0 | 1, 0 | 1, number]>> = { 0: [0, 1, 0], 3: [1, 1, 0], 6: [1, 0, 0], 9: [1, 0, bits], 11: [0, 0, 0] };
    const feel = createFeel(ctx, state);
    const live: FeelCue[] = [];
    return Array.from({ length: 260 }, (_, i) => {
      const input = inputs[i];
      const result = step(state, input ? [{ kind: 'input', fighter: PLAYER, x: input[0], z: input[1], buttons: input[2] }] : [], ctx);
      state = result.state;
      const cues = feel.note(result.events, state);
      live.push(...cues);
      return { events: result.events, cues, state, shake: shakeAt(live, state.tick) };
    });
  }
  const has = (t: Tick, name: GameEvent['name']): boolean => t.events.some((e) => e.name === name);

  it.each(['mooring-knot', 'cordwood-stack'])('%s: shakes the picture at each hit of the hold and at the slam that ends it', (id) => {
    const ticks = playHyper(id, 0.9);
    const blows = ticks.filter((t) => t.events.some((e) => e.name === 'hit' && e.detail.hold === true));
    expect(blows).toHaveLength(ctx.moveById.get(id)?.grab?.holdHits?.count ?? -1);
    for (const { shake } of blows) expect(size(shake)).toBeGreaterThan(0.02);
    const [end, ...others] = ticks.filter((t) => t.cues.some((c) => c.kind === 'slam'));
    expect(others).toEqual([]);
    if (!end) throw new Error('no slam');
    expect(has(end, 'grab_ended')).toBe(true);
    // The first move of a slam goes down.
    expect(end.shake.y).toBeLessThan(-0.05);
  });

  it('gives no slam cue for a hold that ends in another way, and none for a move that is not a hyper', () => {
    const ended = (moveId: string, end: string): CueKind[] =>
      cuesOf([event('grab_ended', { attacker: PLAYER, target: DUMMY, moveId, hide: false, end })]).map((c) => c.kind);
    expect(ended('cordwood-stack', 'slam')).toEqual(['slam']);
    expect(ended('cordwood-stack', 'broken')).toEqual([]);
    expect(ended('wildfire-chase', 'throw')).toEqual([]);
    expect(ended('scruff-toss', 'slam')).toEqual([]);
  });

  it.each([['on a near target', 0.6], ['with no hit', 9]] as const)('shakes the picture for the crash and for the ring of Summit collapse, one time each, %s', (_, metres) => {
    const ticks = playHyper('summit-collapse', metres);
    const breaks = ticks.filter((t) => t.cues.some((c) => c.kind === 'crash'));
    expect(breaks.map((t) => t.state.fighters[PLAYER]?.move?.frame)).toEqual([3, 16]);
    expect(breaks.flatMap((t) => t.cues.filter((c) => c.kind === 'crash').map((c) => c.window))).toEqual([0, 1]);
    for (const { shake } of breaks) expect(size(shake)).toBeGreaterThan(0.05);
    const [crash, ring] = breaks.flatMap((t) => t.cues.filter((c) => c.kind === 'crash'));
    if (!crash || !ring) throw new Error('no crash');
    expect(peak(crash)).toBeGreaterThan(peak(ring));
    expect(crash.ticks).toBeLessThanOrEqual(MAX_SHAKE_TICKS);
    expect(shakeAt([crash], crash.tick, 0).y).toBeCloseTo(0);
  });

  it('gives one cue for each later hit window of a hyper, with no flash, no dust and no shake', () => {
    const ticks = playHyper('five-wells', 0.7);
    const cues = ticks.flatMap((t) => t.cues.filter((c) => c.kind === 'window'));
    expect(cues.map((c) => c.window)).toEqual([1, 2, 3, 4]);
    expect(dustOf(cues)).toEqual([]);
    for (const cue of cues) {
      expect(cue).toMatchObject({ fighter: PLAYER, flashTicks: 0, stopTicks: 0 });
      expect(shakeAt([cue], cue.tick)).toEqual({ x: 0, y: 0 });
      expect(bodyFeel([cue], PLAYER, cue.tick)).toEqual({ flash: null, shakeX: 0 });
    }
  });

  it('tells a hit in a hold from another hit', () => {
    expect(one([event('hit', { ...hit('wildfire-chase', 35, 0).detail, hold: true })]).hold).toBe(true);
    expect(one([hit('wildfire-chase', 50)]).hold).toBe(false);
  });
});

describe('the module', () => {
  // The lint scan of the module is in lint-pure-modules.test.ts.
  it('keeps the place of a projectile that is gone', () => {
    const state = game();
    expect(trackProjectiles(state, ctx).size).toBe(0);
    const events = [
      event('projectile_spawned', { id: 7, owner: PLAYER, moveId: 'fox-fire-l' }), hit('fox-fire-l', 70),
      event('projectile_ended', { id: 7, reason: 'hit' }),
    ];
    const shot = ctx.moveById.get('fox-fire-l')?.projectile;
    expect(one(events).at.y).toBe(shot?.offset.y);
  });
});
