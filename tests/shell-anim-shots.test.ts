// The looks of the shots (src/shell/anim/shot-looks.ts), the effects of the five new styles (src/shell/effects.ts), and how the
// view draws a shot, a flight and a lent move of another body plan.

import * as THREE from 'three';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Move } from '../src/content/schema.ts';
import {
  bodyScale, createGame, DUMMY, hashState, PLAYER, placeBox, type Facing, type FighterState, type GameEvent, type GameState,
} from '../src/core/index.ts';
import { motionFrame, moveFrame, poseOf } from '../src/shell/anim/animate.ts';
import {
  BEAM_LOOKS, beamLook, CHURCH_MOVES, CHURCH_TONES, DEFAULT_BEAM, DEFAULT_SHOT, shotAngle, shotLook, SHOT_LOOKS, STRIKE_LOOKS,
} from '../src/shell/anim/shot-looks.ts';
import { createEffects, effectAge, effectParts, effectsOf, type Effect, type EffectKind } from '../src/shell/effects.ts';
import { createFeel, feelCues } from '../src/shell/feel.ts';
import { BEAM_BANDS, beamParts } from '../src/shell/look/beam.ts';
import { FX_WHITE, shotParts, type FxPart } from '../src/shell/look/fx-shapes.ts';
import type { LoadedModel } from '../src/shell/rig/registry.ts';
import { createView, type View } from '../src/shell/view.ts';
import { loadContext } from './helpers/context.ts';
import { expectOk } from './helpers/same.ts';

const ctx = loadContext();
const M = 1 / 10000;
const { moves, styles } = ctx.content;
/** The styles whose shots have a look of their own. */
const NEW_STYLES = ['beamtech', 'bruiser', 'grappler', 'shadow', 'leech', 'ooze'];

function moveOf(id: string): Move {
  const move = ctx.moveById.get(id);
  if (!move) throw new Error(`no move ${id}`);
  return move;
}
const shotsOf = (isNew: boolean): string[] =>
  styles.filter((s) => NEW_STYLES.includes(s.id) === isNew).flatMap((s) => s.moves).filter((id) => moveOf(id).projectile);

/** A room with the player at a place in the air, or on the floor for y 0. */
function game(facing: Facing = 1, y = 0): GameState {
  const state = createGame({ seed: 1 }, ctx);
  state.tick = 100;
  const [player, dummy] = state.fighters;
  if (!player || !dummy) throw new Error('no fighters');
  Object.assign(player, { facing, grounded: y === 0, pos: { x: 60000, y, z: 15000 } });
  dummy.pos = { x: 60000 + facing * 9000, y: 0, z: 15000 };
  return state;
}
function fighterOf(state: GameState, id: number): FighterState {
  const f = state.fighters[id];
  if (!f) throw new Error('no fighter');
  return f;
}

const event = (name: GameEvent['name'], detail: Record<string, unknown>): GameEvent => ({ time: 99, name, detail });
const effectsFrom = (events: readonly GameEvent[], state = game()): Effect[] => effectsOf(events, state, new Map(), ctx);
function one(events: readonly GameEvent[], state = game()): Effect {
  const effects = effectsFrom(events, state);
  expect(effects).toHaveLength(1);
  return effects[0] as Effect;
}
/** The relative luminance of a color, from 0 to 1. */
function luminance(color: number): number {
  const { r, g, b } = new THREE.Color(color);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
/** True when the mesh shows the full color of its paint: no part is transparent. */
const isFlat = ({ material }: THREE.Mesh): boolean =>
  material instanceof THREE.MeshBasicMaterial && material.opacity === 1 && material.blending === THREE.NoBlending;
/** The highest layer of the parts with this color. */
const layerOf = (parts: readonly FxPart[], color: number): number => Math.max(...parts.filter((p) => p.color === color).map((p) => p.layer));

/** The number of frames that show the effect. */
const lifeOf = (e: Effect): number => Array.from({ length: 200 }, (_, i) => effectAge(e, e.bornTick + i)).filter((a) => a !== null).length;

describe('the looks of the shots', () => {
  it('has a row for each move with a shot of the five new styles and of the slime, and no other row', () => {
    const shots = shotsOf(true);
    expect(shots.length).toBeGreaterThan(0);
    expect(shots.filter((id) => !SHOT_LOOKS[id])).toEqual([]);
    expect(Object.keys(SHOT_LOOKS).sort()).toEqual([...shots].sort());
  });

  it('keeps the ball for the old styles', () => {
    const shots = shotsOf(false);
    expect(shots).toContain('fox-fire-l');
    for (const id of shots) expect(shotLook(id), id).toBe(DEFAULT_SHOT);
  });

  it('gives a needle a thin body with a dark violet band and a light core, and the fault a low wave', () => {
    const needle = shotLook('night-needle-l');
    expect(needle.shape).toBe('dart');
    expect(needle.length).toBeGreaterThan(5 * needle.height);
    // The look rule L14 puts the light at the core. The dark tone of the shadow is the band round it.
    expect(luminance(needle.tones.strong)).toBeLessThan(0.1);
    expect(luminance(needle.tones.light)).toBeGreaterThan(3 * luminance(needle.tones.strong));
    expect(needle.tones.core).toBeUndefined();
    const fault = shotLook('creeping-fault-l');
    expect(fault.shape).toBe('wave');
    expect(fault.height).toBeLessThan(0.5);
  });

  it('gives the lump of the slime a look of its own, about as large as its hit box', () => {
    const ids = ['curd-spit-l', 'curd-spit-m', 'curd-spit-h'];
    const lump = shotLook('curd-spit-l');
    for (const id of ids) {
      expect(shotLook(id)).toBe(lump);
      const box = moveOf(id).projectile?.hit.box;
      if (!box) throw new Error('no shot');
      expect(Math.abs(lump.height - box.h * M), id).toBeLessThan(0.1);
      expect(Math.abs(lump.length - box.w * M), id).toBeLessThan(0.15);
    }
    const others = [DEFAULT_SHOT, ...Object.keys(SHOT_LOOKS).filter((id) => !ids.includes(id)).map(shotLook)];
    for (const { tones } of others) expect([tones.light, tones.strong]).not.toEqual([lump.tones.light, lump.tones.strong]);
  });

  it('gives the drop a look of its own: a round spark, near to the size of its hit box, with its trail over it', () => {
    const ids = ['volt-drop-l', 'volt-drop-m', 'volt-drop-h'];
    const drop = shotLook('volt-drop-l');
    for (const id of ids) {
      expect(shotLook(id)).toBe(drop);
      const box = moveOf(id).projectile?.hit.box;
      if (!box) throw new Error('no shot');
      expect(Math.abs(drop.height - box.h * M), id).toBeLessThan(0.1);
      expect(Math.abs(drop.length - box.w * M), id).toBeLessThan(0.1);
      // The path goes down, so the trail behind the spark is over it.
      expect(shotAngle(moveOf(id)), id).toBeLessThan(-0.5);
    }
    const others = Object.keys(SHOT_LOOKS).filter((id) => !ids.includes(id));
    for (const id of others) {
      expect(shotLook(id).sinks, id).toBeUndefined();
      expect(shotLook(id).tones, id).not.toEqual(drop.tones);
      expect(shotParts(shotLook(id), 0).map((p) => p.outline), id).not.toEqual(shotParts(drop, 0).map((p) => p.outline));
    }
    for (let tick = 0; tick < 12; tick += 2) {
      const { x0, x1 } = extent(shotParts(drop, tick));
      // The trail is behind, and nothing goes far before the spark.
      expect(-x0).toBeGreaterThan(1.3 * x1);
      expect(x1).toBeLessThan(0.36);
    }
    // The start of the drop sends its rays down, and the start of a bolt sends them ahead.
    const middle = (id: string): number[] => {
      const { x0, x1, y0, y1 } = extent(effectParts(one([event('projectile_spawned', { id: 4, owner: PLAYER, moveId: id })]), 2));
      return [x0 + x1, y0 + y1];
    };
    expect(middle('volt-drop-l')[1]).toBeLessThan(-0.2);
    expect(middle('glint-bolt-l')[0]).toBeGreaterThan(0.2);
  });

  it('draws each shot in flat bands with the lightest tone at the core, and it changes on each second tick', () => {
    for (const id of ['fox-fire-l', ...Object.keys(SHOT_LOOKS)]) {
      const look = shotLook(id);
      const { light, strong } = look.tones;
      for (let tick = 0; tick < 12; tick += 2) {
        const parts = shotParts(look, tick);
        expect(new Set(parts.map((p) => p.color)), id).toEqual(new Set([FX_WHITE, light, strong]));
        expect(shotParts(look, tick + 1)).toEqual(parts);
        expect(shotParts(look, tick + 2), id).not.toEqual(parts);
      }
      expect(luminance(light), id).toBeGreaterThan(luminance(strong));
      expect(layerOf(shotParts(look, 0), FX_WHITE)).toBeGreaterThan(layerOf(shotParts(look, 0), light));
      expect(layerOf(shotParts(look, 0), light)).toBeGreaterThan(layerOf(shotParts(look, 0), strong));
    }
  });

  it('shows each effect of a move of the church with a dark core and a hot edge, and no other effect (rule W5)', () => {
    const ids = CHURCH_MOVES as Set<string>;
    const { core = 0, light, strong, rim = 0 } = CHURCH_TONES;
    const church = new Set([core, light, strong, rim]);
    const state = game();
    const shotId = 'glint-bolt-l';
    const strikeId = 'beacon-pillar-l';
    const spawned = [event('projectile_spawned', { id: 4, owner: PLAYER, moveId: shotId })];
    const ended = [...spawned, event('projectile_ended', { id: 4, reason: 'wall' })];
    const active = [event('move_active', { fighter: PLAYER, moveId: strikeId, frame: 13 })];
    const hit = [event('hit', { attacker: PLAYER, target: DUMMY, moveId: 'jab', damage: 30, hitStop: 9 })];
    const colors = (): Set<number>[] => [
      ...[...effectsFrom(ended, state), ...effectsFrom(active, state), ...effectsFrom(hit, state)].map((e) => new Set(effectParts(e, 2).map((p) => p.color))),
      new Set(shotParts(shotLook(shotId), 0).map((p) => p.color)),
    ];
    try {
      for (const id of [shotId, strikeId, 'jab']) ids.add(id);
      const all = colors();
      expect(all).toHaveLength(5);
      for (const set of all) expect(set).toEqual(church);
      const parts = shotParts(shotLook(shotId), 0);
      const layers = [rim, strong, light, core].map((c) => layerOf(parts.filter((p) => p.outline.length > 8), c));
      expect([...layers].sort((a, b) => a - b)).toEqual(layers);
      expect(luminance(core)).toBeLessThan(luminance(light));
      expect(luminance(strong)).toBeLessThan(luminance(rim));
    } finally {
      ids.clear();
    }
    for (const set of colors()) expect(set.has(FX_WHITE) && !set.has(core)).toBe(true);
  });

  it('points a shot along its path', () => {
    expect(shotAngle(moveOf('night-needle-l'))).toBe(0);
    expect(shotAngle(moveOf('jab'))).toBe(0);
    for (const id of ['falling-needle-l', 'slant-bolt-l']) {
      const { speed, speedY = 0 } = moveOf(id).projectile ?? { speed: 0 };
      expect(shotAngle(moveOf(id)), id).toBeLessThan(0);
      expect(Math.tan(shotAngle(moveOf(id)))).toBeCloseTo(speedY / speed);
    }
  });

  it('names only strikes with a hit box in the table of the strikes', () => {
    expect(Object.keys(STRIKE_LOOKS)).toEqual(['beacon-pillar-l', 'beacon-pillar-m', 'beacon-pillar-h', 'five-wells']);
    for (const id of Object.keys(STRIKE_LOOKS)) expect(moveOf(id).hits.length, id).toBeGreaterThan(0);
  });
});

/** The box round some parts, in the metres of their group. */
function extent(parts: readonly FxPart[]): { x0: number; x1: number; y0: number; y1: number } {
  const points = parts.flatMap((p) => p.outline.map(([x, y]) => {
    const [sx, sy] = [x * p.scaleX, y * p.scaleY];
    return [p.x + sx * Math.cos(p.turn) - sy * Math.sin(p.turn), p.y + sx * Math.sin(p.turn) + sy * Math.cos(p.turn)] as const;
  }));
  const [xs, ys] = [points.map(([x]) => x), points.map(([, y]) => y)];
  return { x0: Math.min(...xs), x1: Math.max(...xs), y0: Math.min(...ys), y1: Math.max(...ys) };
}

describe('the looks of the beams', () => {
  const beams = moves.filter((m) => m.beam);
  const size = { length: 6, height: 0.5 };
  /** The parts that go along the whole beam. */
  const bandsOf = (parts: readonly FxPart[]): FxPart[] => parts.filter((p) => p.scaleX > size.length / 2);

  it('gives each move with a beam its row or the default row, and has no other row', () => {
    expect(beams.length).toBeGreaterThan(0);
    for (const { id } of beams) expect(beamLook(id), id).toBe(BEAM_LOOKS[id] ?? DEFAULT_BEAM);
    for (const id of Object.keys(BEAM_LOOKS)) expect(moveOf(id).beam, id).not.toBeNull();
    expect(beamLook('a-beam-with-no-row')).toBe(DEFAULT_BEAM);
  });

  it('has the lightest tone at the core of each row', () => {
    for (const { tones: { core = FX_WHITE, light, strong } } of [DEFAULT_BEAM, ...Object.values(BEAM_LOOKS).flatMap((l) => l ?? [])]) {
      expect(luminance(core)).toBeGreaterThan(luminance(light));
      expect(luminance(light)).toBeGreaterThan(luminance(strong));
    }
  });

  it('draws three bands with teeth, at most 1.32 times as tall as the hit box', () => {
    const look = beamLook('nine-tail-flare');
    const bands = bandsOf(beamParts(look, size, 30));
    expect(bands.map((p) => p.color)).toEqual([look.tones.strong, look.tones.light, FX_WHITE]);
    expect(BEAM_BANDS.map((b) => b.tall)).toEqual([1.32, 0.98, 0.56]);
    bands.forEach((band, i) => {
      const { y0, y1 } = extent([band]);
      expect(y1 - y0).toBeCloseTo((BEAM_BANDS[i]?.tall ?? 0) * size.height);
      // The top edge goes up and down.
      expect(new Set(band.outline.filter(([, y]) => y > 0).map(([, y]) => y.toFixed(3))).size).toBeGreaterThan(3);
      if (i > 0) expect(band.layer).toBeGreaterThan(bands[i - 1]?.layer ?? Infinity);
    });
  });

  it('starts at the hit box and never behind it, and it has a burst at its far end', () => {
    for (const height of [0.4, 0.5, 1.2]) {
      for (const length of [0.1, 0.8, 6]) {
        for (let left = 0; left <= 40; left++) {
          expect(extent(beamParts(DEFAULT_BEAM, { length, height }, left)).x0, `${height} ${length} ${left}`).toBeGreaterThanOrEqual(-1e-9);
        }
      }
    }
    const parts = beamParts(DEFAULT_BEAM, size, 30);
    // The three stars of the burst. They end with the beam, so no part goes past the hit box.
    const ends = parts.filter((p) => p.x > size.length / 2);
    expect(ends).toHaveLength(3);
    expect(extent(ends).y1 - extent(ends).y0).toBeGreaterThan(1.32 * size.height);
    expect(extent(parts).x1).toBeCloseTo(size.length);
    expect((ends[0]?.x ?? 0) + (ends[0]?.scaleX ?? 0)).toBeLessThanOrEqual(size.length);
    expect(beamParts(DEFAULT_BEAM, { ...size, length: 0 }, 30)).toEqual([]);
  });

  it('lets the burst grow round one middle, up to 1.15 times the hit box at the end of the beam (rule L17)', () => {
    // The last beam is shorter than its burst is wide. There, the burst stays before the attacker.
    for (const [height, length] of [[0.4, 6], [0.5, 6], [1.2, 6], [1.2, 2]] as const) {
      // The three stars of the burst are the last parts.
      const bursts = Array.from({ length: 30 }, (_, i) => beamParts(DEFAULT_BEAM, { length, height }, 60 - 2 * i).at(-3));
      const sizes = bursts.map((p) => p?.scaleX ?? 0);
      const full = 1.15 * height;
      expect(new Set(bursts.map((p) => `${p?.x.toFixed(6)} ${p?.turn}`))).toEqual(new Set([`${Math.max(length - full, full).toFixed(6)} 0`]));
      expect(Math.max(...sizes)).toBeCloseTo(full);
      // It grows in each drawing. The last two drawings are thin, and the one before them has the full size.
      expect(sizes[27]).toBeCloseTo(full);
      expect(sizes.slice(1, 28).every((s, i) => s > (sizes[i] ?? 0))).toBe(true);
      expect(sizes[0]).toBeGreaterThan(0.69 * full);
    }
  });

  it('moves the teeth away from the attacker, slowly, and they are not deeper in metres in a tall beam (rule L17)', () => {
    /** The places of the peaks and the depth of the teeth on the top edge, in metres. */
    const teeth = (height: number, left: number): { peaks: number[]; deep: number } => {
      const [band] = bandsOf(beamParts(DEFAULT_BEAM, { length: 6, height }, left));
      const top = (band?.outline ?? []).filter(([, y]) => y > 0).map(([x, y]) => [x * (band?.scaleX ?? 0), y * (band?.scaleY ?? 0)] as const);
      const ys = top.map(([, y]) => y);
      const peaks = top.filter(([, y], i) => y > (ys[i - 1] ?? Infinity) && y > (ys[i + 1] ?? Infinity)).map(([x]) => x);
      return { peaks, deep: Math.max(...ys) - Math.min(...ys) };
    };
    const [before, after] = [teeth(0.5, 40), teeth(0.5, 38)];
    expect(before.peaks.length).toBeGreaterThan(10);
    before.peaks.slice(0, 10).forEach((x, i) => {
      const way = (after.peaks[i] ?? 0) - x;
      expect(way).toBeGreaterThan(0);
      expect(way).toBeLessThan(0.01);
    });
    expect(before.deep).toBeGreaterThan(0.1);
    expect(teeth(1.2, 40).deep).toBeCloseTo(before.deep);
    expect(teeth(0.4, 40).deep).toBeLessThan(before.deep);
  });

  it('changes on each second tick, and gets thin at its end', () => {
    for (let left = 2; left <= 40; left += 2) {
      const parts = beamParts(DEFAULT_BEAM, size, left);
      expect(beamParts(DEFAULT_BEAM, size, left - 1)).toEqual(parts);
      expect(beamParts(DEFAULT_BEAM, size, left + 2)).not.toEqual(parts);
    }
    const tall = (left: number): number => bandsOf(beamParts(DEFAULT_BEAM, size, left))[0]?.scaleY ?? 0;
    expect(tall(1)).toBeLessThan(tall(3));
    expect(tall(3)).toBeLessThan(tall(5));
    expect(tall(5)).toBe(tall(40));
  });

  it('keeps the limit of the height for a beam of the church, with the rim round the strong band (rule W5)', () => {
    const parts = bandsOf(beamParts({ shape: 'ray', tones: CHURCH_TONES }, size, 30));
    const { rim, strong, light, core } = CHURCH_TONES;
    expect(parts.map((p) => p.color)).toEqual([rim, strong, light, core]);
    expect(extent(parts).y1 - extent(parts).y0).toBeLessThanOrEqual(1.32 * size.height + 1e-9);
  });
});

describe('the effects of the five new styles', () => {
  const started = (moveId: string, name: 'buff_started' | 'buff_ended' = 'buff_started', reason?: string): GameEvent =>
    event(name, { fighter: PLAYER, moveId, reason });

  it('shows stone for a hit that the armor of a move takes, and the old spark for the armor of a body', () => {
    const hit = { attacker: DUMMY, target: PLAYER, moveId: 'jab', damage: 30, hitStop: 9 };
    expect(one([event('hit', { ...hit, armor: 'move', armorLeft: 1 })])).toMatchObject({ kind: 'armor', cue: { armorLeft: 1 } });
    expect(one([event('hit', { ...hit, armor: true })]).kind).toBe('hit');
    expect(one([event('hit', hit)]).kind).toBe('hit');
  });

  it('opens the pool of a warp for the ticks before the warp frame, at the feet', () => {
    const state = game();
    const { warp } = moveOf('eventide-step-l');
    const sink = one([event('move_started', { fighter: PLAYER, moveId: 'eventide-step-l', cancelOf: null })], state);
    expect(sink).toMatchObject({ kind: 'warp_sink', at: fighterOf(state, PLAYER).pos });
    expect(lifeOf(sink)).toBe((warp?.frame ?? 0) - 1);
    expect(effectsFrom([event('move_started', { fighter: PLAYER, moveId: 'jab', cancelOf: null })])).toEqual([]);
  });

  it('shows both ends of a warp, and the far end lives until the move ends', () => {
    const [from, to] = [{ x: 60000, y: 0, z: 15000 }, { x: 82000, y: 17000, z: 15000 }];
    const move = moveOf('eventide-step-h');
    const [out, come] = effectsFrom([event('warped', { fighter: PLAYER, moveId: move.id, from, to })]);
    expect([out?.kind, out?.at, come?.kind, come?.at]).toEqual(['warp_out', from, 'warp_in', to]);
    expect(come && lifeOf(come)).toBe(move.startup + move.active + move.recovery - (move.warp?.frame ?? 0) + 1);
  });

  it.each([1, -1] as const)('sends the lines of a dash in the air with the dash, for the facing %i', (facing) => {
    const state = game(facing, 9000);
    const dash = (back: boolean): Effect => one([event('dash_started', { fighter: PLAYER, back, air: true })], state);
    expect(dash(false)).toMatchObject({ kind: 'air_dash', dir: facing });
    expect(dash(true).dir).toBe(-facing);
    expect(dash(false).at.y).toBeGreaterThan(9000);
    const end = one([event('air_dash_ended', { fighter: PLAYER, reason: 'time' })], state);
    expect(end).toMatchObject({ kind: 'air_dash_ended', dir: facing });
    expect(effectsFrom([event('dash_started', { fighter: PLAYER, back: false })], state)).toEqual([]);
  });

  it.each([['whetted-fang-l', 'plain'], ['burner-lift-l', 'flight'], ['sheepskin-l', 'borrow']] as const)(
    'gives the buff of %s its own start and end', (moveId, buff) => {
      expect(one([started(moveId)])).toMatchObject({ kind: 'buff_started', buff });
      for (const reason of ['time', 'hit', 'landing', 'input']) expect(one([started(moveId, 'buff_ended', reason)])).toMatchObject({ kind: 'buff_ended', buff });
    });

  it('shows only the start when a new buff replaces the old one', () => {
    expect(one([started('sheepskin-l', 'buff_ended', 'replaced'), started('whetted-fang-m')])).toMatchObject({ kind: 'buff_started', buff: 'plain' });
  });

  it('sends the drain from the body of the target to the body of the attacker', () => {
    const state = game();
    const drained = (health: number, meter: number): Effect =>
      one([event('drained', { attacker: PLAYER, target: DUMMY, moveId: 'hunger-lunge-m', health, meter })], state);
    const effect = drained(15, 0);
    expect(effect).toMatchObject({ kind: 'drained', drain: { health: true, meter: false } });
    expect([effect.at.x, effect.to?.x]).toEqual([fighterOf(state, DUMMY).pos.x, fighterOf(state, PLAYER).pos.x]);
    expect(Math.min(effect.at.y, effect.to?.y ?? 0)).toBeGreaterThan(0);
    expect(drained(0, 200).drain).toEqual({ health: false, meter: true });
  });

  it('reads the place of a target from the state, so the effect goes with a body in a hold', () => {
    const state = game();
    fighterOf(state, DUMMY).pos = { x: 71000, y: 8000, z: 14000 };
    const effect = one([event('drained', { attacker: PLAYER, target: DUMMY, moveId: 'hunger-lunge-m', health: 15, meter: 0 })], state);
    expect(effect.at).toMatchObject({ x: 71000, z: 14000 });
    expect(effect.at.y).toBeGreaterThan(8000);
  });

  it.each([1, -1] as const)('puts the spark of a new shot at its start place, for the facing %i, and none for a ball', (facing) => {
    const state = game(facing);
    const spawned = (moveId: string): GameEvent => event('projectile_spawned', { id: 4, owner: PLAYER, moveId });
    const { offset } = moveOf('glint-bolt-l').projectile ?? { offset: { x: 0, y: 0 } };
    expect(one([spawned('glint-bolt-l')], state)).toMatchObject({ kind: 'shot_spark', dir: facing, at: { x: 60000 + facing * offset.x, y: offset.y } });
    expect(effectsFrom([spawned('fox-fire-l')], state)).toEqual([]);
  });

  it.each([1, -1] as const)('fills the hit box of the pillar with light, for the facing %i', (facing) => {
    const state = game(facing);
    const move = moveOf('beacon-pillar-m');
    const player = fighterOf(state, PLAYER);
    const effect = one([event('move_active', { fighter: PLAYER, moveId: move.id, frame: move.startup + 1 })], state);
    const [hit] = move.hits;
    if (!hit) throw new Error('no hit');
    const box = placeBox(hit.box, player.pos, facing, bodyScale(player, ctx), ctx);
    expect(effect).toMatchObject({ kind: 'strike', at: { x: (box.x0 + box.x1) / 2, y: box.y0 }, box: { w: box.x1 - box.x0, h: box.y1 - box.y0 } });
    expect(Math.sign(effect.at.x - player.pos.x)).toBe(facing);
    // The light is there on each active frame.
    expect(lifeOf(effect)).toBeGreaterThanOrEqual(move.active);
    expect(effectsFrom([event('move_active', { fighter: PLAYER, moveId: 'jab', frame: 5 })], state)).toEqual([]);
  });

  it('makes a shape for each new effect, removes it at its end, and never changes the state', () => {
    const at = { x: 60000, y: 0, z: 15000 };
    const armor = (armorLeft: number): GameEvent => event('hit', { attacker: DUMMY, target: PLAYER, moveId: 'jab', damage: 30, hitStop: 9, armor: 'move', armorLeft });
    const sets: readonly (readonly GameEvent[])[] = [
      [armor(2)], [armor(1)], [armor(0)],
      [event('move_started', { fighter: PLAYER, moveId: 'eventide-step-l', cancelOf: null })],
      [event('warped', { fighter: PLAYER, moveId: 'eventide-step-h', from: at, to: { ...at, y: 17000 } })],
      [event('dash_started', { fighter: PLAYER, back: false, air: true })],
      [event('air_dash_ended', { fighter: PLAYER, reason: 'time' })],
      ...['whetted-fang-l', 'burner-lift-l', 'sheepskin-l'].flatMap((id) => [[started(id)], [started(id, 'buff_ended', 'time')]]),
      [event('drained', { attacker: PLAYER, target: DUMMY, moveId: 'hunger-lunge-m', health: 15, meter: 200 })],
      ...['night-needle-l', 'glint-bolt-l', 'creeping-fault-l'].map((moveId) => [event('projectile_spawned', { id: 1, owner: PLAYER, moveId })]),
      [event('move_active', { fighter: PLAYER, moveId: 'beacon-pillar-l', frame: 13 })],
    ];
    const seen = new Set<EffectKind>();
    for (const events of sets) {
      const state = game(1, 9000);
      const hash = hashState(state);
      const scene = new THREE.Scene();
      const effects = createEffects(scene, ctx);
      const made = effectsFrom(events, state);
      made.forEach((e) => seen.add(e.kind));
      effects.note(events, state, feelCues(events, state, new Map(), ctx));
      const life = Math.max(...made.map(lifeOf));
      for (let i = 0; i < life; i++) {
        effects.draw(state.tick + i);
        expect(scene.children.length).toBeGreaterThan(0);
        scene.traverse((o) => {
          expectOk([...o.position.toArray(), ...o.scale.toArray()].every(Number.isFinite), () => `${made.map((e) => e.kind).join(', ')}, tick ${i}: a place or a scale is no number`);
          if (o instanceof THREE.Mesh && o.visible) expectOk(isFlat(o), () => `${made.map((e) => e.kind).join(', ')}, tick ${i}: a part is not flat`);
        });
      }
      effects.draw(state.tick + life);
      expect(scene.children).toEqual([]);
      expect(hashState(state)).toBe(hash);
    }
    expect([...seen].sort()).toEqual([
      'air_dash', 'air_dash_ended', 'armor', 'buff_ended', 'buff_started', 'drained', 'shot_spark', 'strike', 'warp_in', 'warp_out', 'warp_sink',
    ]);
  });
});

describe('the view of a shot and of a flight', () => {
  beforeEach(() => {
    const context2d = { measureText: () => ({ width: 100 }), strokeText: () => undefined, fillText: () => undefined };
    vi.stubGlobal('window', { location: { search: '?greybox=1' }, devicePixelRatio: 1, __fb: { errors: [] } });
    vi.stubGlobal('document', { createElement: () => ({ width: 0, height: 0, getContext: () => context2d }) });
  });
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  const renderer = { render: () => undefined, setPixelRatio: () => undefined, setSize: () => undefined };
  const makeView = (): View => createView({} as HTMLCanvasElement, ctx, { boxes: false, renderer });
  const draw = (view: View, state: GameState): void => view.draw(state, createFeel(ctx, state));
  /** The objects that `change` adds to the scene of a room that the view drew before. */
  function added(state: GameState, change: () => void): { view: View; objects: THREE.Object3D[] } {
    const view = makeView();
    draw(view, state);
    const old = new Set(view.scene.children);
    change();
    draw(view, state);
    return { view, objects: view.scene.children.filter((o) => !old.has(o)) };
  }
  const shoot = (state: GameState, moveId: string, facing: Facing): void => {
    state.projectiles = [{ id: 1, owner: PLAYER, moveId, pos: { x: 65000, y: 9000, z: 15000 }, facing, ticksLeft: 20 }];
  };

  it.each([1, -1] as const)('turns a shot along its path and mirrors it, for the facing %i', (facing) => {
    for (const id of ['falling-needle-l', 'night-needle-l', 'slant-bolt-l', 'creeping-fault-l', 'volt-drop-l']) {
      const state = game();
      const { objects: [shot] } = added(state, () => shoot(state, id, facing));
      if (!shot) throw new Error(`no shot for ${id}`);
      shot.updateMatrixWorld(true);
      const { speed, speedY = 0 } = moveOf(id).projectile ?? { speed: 0 };
      const front = new THREE.Vector3(1, 0, 0).applyMatrix4(shot.children[0]?.matrixWorld ?? new THREE.Matrix4()).sub(shot.position);
      expect(front.x, id).toBeCloseTo((facing * speed) / Math.hypot(speed, speedY));
      expect(front.y, id).toBeCloseTo(speedY / Math.hypot(speed, speedY));
      expect(shot.position.y).toBeCloseTo(9000 * M);
      const meshes = shot.children[0]?.children ?? [];
      expect(meshes, id).toHaveLength(shotParts(shotLook(id), 20).length);
      for (const mesh of meshes) expect(isFlat(mesh as THREE.Mesh), id).toBe(true);
    }
  });

  const fireBeam = (state: GameState): void => {
    state.beams = [{ id: 1, owner: PLAYER, moveId: 'nine-tail-flare', ticksLeft: 30, nextHitIn: 3 }];
  };

  it.each([1, -1] as const)('draws a beam from its hit box away from the attacker, and stops it at the wall, for the facing %i', (facing) => {
    const state = game(facing);
    const player = fighterOf(state, PLAYER);
    const wall = facing === 1 ? ctx.content.rules.room.lengthTmm : 0;
    const { box } = moveOf('nine-tail-flare').beam ?? {};
    if (!box) throw new Error('no beam');
    // In the first picture, the beam is 1 m before the wall at its end. In the second one, the wall cuts it.
    player.pos.x = wall - facing * (box.x + box.w + 10000);
    const { view, objects } = added(state, () => fireBeam(state));
    expect(objects).toHaveLength(1);
    const [beam] = objects;
    const lastX = (): number => {
      beam?.updateMatrixWorld(true);
      // The first mesh is the edge band. Its outline goes from x 0 to 1.
      return new THREE.Vector3(1, 0, 0).applyMatrix4(beam?.children[0]?.matrixWorld ?? new THREE.Matrix4()).x;
    };
    expect(beam?.position.x).toBeCloseTo((player.pos.x + facing * box.x) * M);
    expect(beam?.position.y).toBeCloseTo((box.y + box.h / 2) * M);
    expect(lastX()).toBeCloseTo((wall - facing * 10000) * M);
    for (const mesh of beam?.children ?? []) expect(isFlat(mesh as THREE.Mesh)).toBe(true);
    player.pos.x = wall - facing * 20000;
    draw(view, state);
    expect(lastX()).toBeCloseTo(wall * M);
    state.beams = [];
    draw(view, state);
    expect(view.scene.children).not.toContain(beam);
  });

  it.each([true, false])('hides the beam only when the body is its own beam: %s', async (drawsBeam) => {
    vi.stubGlobal('window', { location: { search: '' }, devicePixelRatio: 1, __fb: { errors: [] } });
    const model: LoadedModel = {
      make: () => ({ object: new THREE.Group(), show: () => undefined, setTint: () => undefined, drawsBeam }), dispose: () => undefined,
    };
    const view = createView({} as HTMLCanvasElement, ctx, { boxes: false, renderer, load: () => Promise.resolve(model) });
    const state = game();
    await vi.waitFor(() => {
      draw(view, state);
      expect(view.loading()).toBe(false);
    });
    const old = new Set(view.scene.children);
    fireBeam(state);
    draw(view, state);
    const [beam] = view.scene.children.filter((o) => !old.has(o));
    expect(beam?.visible).toBe(!drawsBeam);
    // The burst at its start obeys the same rule.
    const effects = createEffects(view.scene, ctx);
    const before = new Set(view.scene.children);
    effects.note([event('beam_started', { id: 1, owner: PLAYER, moveId: 'nine-tail-flare' })], state, []);
    effects.draw(state.tick);
    const bursts = view.scene.children.filter((o) => !before.has(o));
    expect(bursts).toHaveLength(1);
    draw(view, state);
    expect(bursts[0]?.visible).toBe(!drawsBeam);
  });

  it('takes a shot out of the scene at its end, and makes a new one when its id has another move', () => {
    const state = game();
    const { view, objects } = added(state, () => shoot(state, 'night-needle-l', 1));
    expect(objects).toHaveLength(1);
    shoot(state, 'fox-fire-l', 1);
    draw(view, state);
    expect(view.scene.children).not.toContain(objects[0]);
    state.projectiles = [];
    draw(view, state);
    expect(added(game(), () => undefined).objects).toEqual([]);
    expect(view.scene.children).toHaveLength(makeRoomSize());
  });
  /** The number of objects of a room with two plain bodies. */
  function makeRoomSize(): number {
    const view = makeView();
    draw(view, game());
    return view.scene.children.length;
  }

  it('shows fire at the feet only in a flight, and the floor shadow stays on the floor', () => {
    const state = game(1, 12000);
    const player = fighterOf(state, PLAYER);
    player.status = 'air';
    const { view, objects } = added(state, () => {
      player.buff = { move: moves.findIndex((m) => m.id === 'burner-lift-l'), ticksLeft: 60, style: -1 };
    });
    expect(objects).toHaveLength(1);
    const [fire] = objects;
    expect(fire?.children).toHaveLength(2);
    for (const flame of fire?.children ?? []) {
      expect(flame.position.x).toBeCloseTo(6, 0);
      expect(flame.position.y).toBeGreaterThan(1);
      expect(flame.position.y).toBeLessThan(1.3);
      expect(flame.children).toHaveLength(3);
      for (const mesh of flame.children) expect(isFlat(mesh as THREE.Mesh)).toBe(true);
    }
    const shadows = view.scene.children.filter((o) => o instanceof THREE.Mesh && o.geometry instanceof THREE.CircleGeometry && o.visible);
    const shadow = shadows.find((o) => Math.abs(o.position.x - 6) < 0.01);
    expect(shadow?.position.y).toBeLessThan(0.02);
    player.buff = { move: moves.findIndex((m) => m.id === 'whetted-fang-l'), ticksLeft: 60, style: -1 };
    draw(view, state);
    expect(view.scene.children).not.toContain(fire);
  });
});

describe('a lent move of another body plan', () => {
  const lent = styles.flatMap((s) => s.lends ?? []);
  const inMove = (move: Move, frame: number): FighterState => ({
    ...fighterOf(game(), PLAYER), status: 'move', move: { moveId: move.id, frame, landedFrame: null, hold: null } as unknown as FighterState['move'],
  });

  it('shows a plain blow of a biped on its active frames', () => {
    const plain = lent.map(moveOf).filter((move) => !moveFrame(inMove(move, 1), move));
    expect(plain.length).toBeGreaterThan(0);
    for (const move of plain) {
      const total = move.startup + move.active + move.recovery;
      const poses = Array.from({ length: total }, (_, i) => JSON.stringify(poseOf(inMove(move, i + 1), ctx)));
      expect(new Set(poses).size, move.id).toBeGreaterThan(3);
      // The first active frame is a blow: no frame of the startup and no frame after the active part looks like it.
      const others = [...poses.slice(0, move.startup), ...poses.slice(move.startup + move.active)];
      expect(others, move.id).not.toContain(poses[move.startup]);
    }
  });

  it('keeps the clip of a lent move that a biped has', () => {
    const own = lent.map(moveOf).filter((move) => moveFrame(inMove(move, 1), move));
    expect(own.map((m) => m.id)).toContain('fox-fire-l');
    for (const move of own) expect(motionFrame(inMove(move, 1), ctx).motion).toBe(moveFrame(inMove(move, 1), move)?.motion);
  });
});

// The lint scan of the modules is in lint-pure-modules.test.ts.
