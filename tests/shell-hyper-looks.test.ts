// The looks of the hypers: the shape of each beam, the objects of a hyper, the marks in a series, and the flash limit of the whole picture.
// The whole picture comes from the real page parts: the core plays the hyper, and `view.ts` and `effects.ts` draw it with no graphics card.

import * as THREE from 'three';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import type { Move } from '../src/content/schema.ts';
import {
  bodyScale, BUTTON_ORDER, createGame, DUMMY, hurtBox, placeBox, PLAYER, step, type GameEvent, type GameState, type Sign,
} from '../src/core/index.ts';
import { BEAM_LOOKS, beamLook, CRASH_LOOKS, DEVICE_LOOKS, HOLD_LOOKS, SHOT_LOOKS, STRIKE_LOOKS, type DeviceLook } from '../src/shell/anim/shot-looks.ts';
import {
  beamBurstName, createEffects, effectAge, effectParts, effectsOf, followHold, framesOf, laterWindows, type Effect, type Frames,
} from '../src/shell/effects.ts';
import { CAMERA_FOV, createFeel } from '../src/shell/feel.ts';
import { beamParts } from '../src/shell/look/beam.ts';
import { FLOCK_END_TICKS, STYLE_TICKS, styleParts, type FxPart } from '../src/shell/look/fx-shapes.ts';
import { hyperPattern, hyperTone } from '../src/shell/look/hyper-back.ts';
import { createView } from '../src/shell/view.ts';
import { loadContext } from './helpers/context.ts';
import { corners, drawPicture, flashOf, GRID, gridOf, lightOf, SMALL_PART, type Picture } from './helpers/flash-limit.ts';
import { expectOk, expectSame } from './helpers/same.ts';

const ctx = loadContext();
const hypers = ctx.content.moves.filter((m) => m.group === 'hyper');
const heads = hypers.filter((m) => m.onlyFrom !== 'link');
function moveOf(id: string): Move {
  const move = ctx.moveById.get(id);
  if (!move) throw new Error(`no move ${id}`);
  return move;
}

interface Tick {
  readonly state: GameState;
  readonly events: readonly GameEvent[];
}

/** Plays a hyper from its real input, with the dummy at a distance in metres. It ends some ticks after the end of the hyper. */
function play(id: string, metres: number, most = 330): { first: GameState; ticks: Tick[] } {
  const move = moveOf(id);
  const fighter = ctx.content.fighters.find((f) => ctx.styleById.get(f.styleId)?.moves.includes(id));
  if (!fighter) throw new Error(`no fighter for ${id}`);
  const first = createGame({ seed: 1, playerFighter: fighter.id, playerMeter: 3000 }, ctx);
  const [player, dummy] = first.fighters;
  if (!player || !dummy) throw new Error('no fighters');
  dummy.pos.x = player.pos.x + player.facing * Math.round(metres * 10000);
  const bits = move.input.buttons.reduce((mask, b) => mask | (1 << ['lp', 'mp', 'hp', 'lk', 'mk', 'hk'].indexOf(b)), 0);
  const inputs = new Map([[0, [0, 1, 0]], [3, [1, 1, 0]], [6, [1, 0, 0]], [9, [1, 0, bits]], [11, [0, 0, 0]]] as const);
  const ticks: Tick[] = [];
  let state = first;
  let after = 0;
  for (let i = 0; i < most && after < 30; i++) {
    const input = inputs.get(i as 0);
    const [x, z, buttons] = input ?? [0, 0, 0];
    const result = step(state, input ? [{ kind: 'input', fighter: PLAYER, x, z, buttons }] : [], ctx);
    state = result.state;
    ticks.push({ state, events: result.events });
    if (i > 12 && !state.fighters[PLAYER]?.move) after++;
  }
  if (!ticks.some((t) => t.events.some((e) => e.name === 'move_started' && e.detail.moveId === id))) throw new Error(`${id} did not start`);
  return { first, ticks };
}

/**
 * Plays a combo of one fighter from real inputs, 0.6 m from the dummy. Each press comes on the first tick on which its move can start. A
 * motion goes in the hit stop of the hit before it.
 */
function playCombo(fighterId: string, ids: readonly string[]): { first: GameState; ticks: Tick[]; hits: number } {
  const first = createGame({ seed: 1, playerFighter: fighterId, playerMeter: 3000 }, ctx);
  const [player, dummy] = first.fighters;
  if (!player || !dummy) throw new Error('no fighters');
  dummy.pos.x = player.pos.x + player.facing * 6000;
  const forms = ctx.styleById.get(ctx.fighterById.get(fighterId)?.styleId ?? '')?.forms ?? [];
  const ticks: Tick[] = [];
  let state = first;
  const tick = (input?: readonly [x: Sign, z: Sign, buttons: number]): void => {
    const result = step(state, input ? [{ kind: 'input', fighter: PLAYER, x: input[0], z: input[1], buttons: input[2] }] : [], ctx);
    state = result.state;
    ticks.push({ state, events: result.events });
  };
  const until = (what: string, done: (f: GameState['fighters'][number]) => boolean): void => {
    for (let i = 0; !done(state.fighters[PLAYER]!); i++) {
      if (i > 300) throw new Error(`${what} did not come`);
      tick();
    }
  };
  const hitsOf = (id?: string): number =>
    ticks.flatMap((t) => t.events).filter((e) => e.name === 'hit' && e.detail.attacker === PLAYER && (!id || e.detail.moveId === id)).length;
  ids.forEach((id, i) => {
    const { input, form } = moveOf(id);
    const before = ids[i - 1];
    if (before) until(`the last hit of ${before}`, () => hitsOf(before) >= moveOf(before).hits.length);
    const isMotion = input.motion === 'qcf';
    if (isMotion) {
      for (const at of [[0, 1, 0], [1, 1, 0], [1, 0, 0]] as const) {
        tick(at);
        tick();
      }
    }
    until(`the start of ${id}`, (f) => f.hitStop === 0 && (!form?.needs || forms[f.form]?.id === form.needs));
    tick([isMotion ? 1 : 0, 0, input.buttons.reduce((mask, b) => mask | (1 << BUTTON_ORDER.indexOf(b)), 0)]);
    tick([0, 0, 0]);
  });
  until('the end', (f) => !f.move);
  for (let i = 0; i < 30; i++) tick();
  return { first, ticks, hits: hitsOf() };
}

/** Each effect of a played hyper, with the tick after which it came. The feel cues are those of the page. */
function effectsIn({ first, ticks }: { first: GameState; ticks: readonly Tick[] }): Effect[] {
  const feel = createFeel(ctx, first);
  let frames: Frames = new Map();
  return ticks.flatMap(({ state, events }) => {
    const all = [...effectsOf(events, state, new Map(), ctx, feel.note(events, state)), ...laterWindows(state, frames, ctx)];
    frames = framesOf(state);
    return all;
  });
}

function extent(parts: readonly FxPart[]): { x0: number; x1: number; y0: number; y1: number } {
  const points = parts.flatMap(corners);
  const [xs, ys] = [points.map(([x]) => x), points.map(([, y]) => y)];
  return { x0: Math.min(...xs), x1: Math.max(...xs), y0: Math.min(...ys), y1: Math.max(...ys) };
}

describe('the look of each hyper', () => {
  it('has a row for each hyper of the type beam and for each beam part, and no two hypers have one look', () => {
    const beams = hypers.filter((m) => m.type === 'beam');
    expect(beams.length).toBeGreaterThanOrEqual(10);
    expect(beams.filter((m) => !BEAM_LOOKS[m.id])).toEqual([]);
    const own = beams.filter((m) => m.onlyFrom !== 'link').map((m) => JSON.stringify(beamLook(m.id)));
    expect(new Set(own).size).toBe(own.length);
    // Only the rays share a shape, and the prism has one more band.
    const shapes = beams.filter((m) => m.onlyFrom !== 'link').map((m) => beamLook(m.id).shape);
    expect([...shapes].sort()).toEqual(['blast', 'breath', 'howl', 'none', 'ray', 'ray', 'ring', 'scan', 'storm', 'wave']);
    expect(beamLook('full-broadside').shape).toBe('blast');
    for (const id of ['raster-sweep-2', 'raster-sweep-3']) expect(beamLook(id)).toBe(beamLook('raster-sweep'));
  });

  it('has a row for the volley, for the wells, for each hit window of the crash and for the flock', () => {
    expect(SHOT_LOOKS['owl-light-volley']?.shape).toBe('dart');
    expect(STRIKE_LOOKS['five-wells']).toMatchObject({ shape: 'column', goo: true });
    for (const [id, look] of Object.entries(CRASH_LOOKS)) expect(look?.windows, id).toHaveLength(moveOf(id).hits.length);
    expect(CRASH_LOOKS['summit-collapse-2']?.windows).toEqual(['crash', 'shock']);
    for (const id of Object.keys(HOLD_LOOKS)) expect(moveOf(id).grab?.holdTicks, id).toBeGreaterThan(0);
    expect(Object.keys(HOLD_LOOKS)).toEqual(['moonless-hour']);
  });
});

describe('the shapes of the beams', () => {
  const beams = hypers.filter((m) => m.beam && beamLook(m.id).shape !== 'ray');
  /** The size of the beam of a move, as the view gives it. */
  const sizeOf = (m: Move): { length: number; height: number; body: number; life: number } => {
    const box = m.beam?.box ?? { x: 0, w: 0, h: 0 };
    return { length: box.w / 10000, height: box.h / 10000, body: -box.x / 10000, life: m.active };
  };

  it('changes on each second tick for the whole life, and stays near its hit box', () => {
    for (const m of beams) {
      const size = sizeOf(m);
      const look = beamLook(m.id);
      const last = Math.ceil(m.active / 2) * 2;
      for (let left = 2; left <= last; left += 2) {
        const parts = beamParts(look, size, left);
        expect(parts.length, m.id).toBeGreaterThan(0);
        expectSame(beamParts(look, size, left - 1), parts, `${m.id} ${left - 1}`);
        if (left < last) expect(beamParts(look, size, left + 2), `${m.id} ${left}`).not.toEqual(parts);
        const { x0, x1, y0, y1 } = extent(parts);
        // Only the ring and the ball go round the attacker.
        if (look.shape !== 'ring' && look.shape !== 'none') expect(x0, `${m.id} ${left}`).toBeGreaterThanOrEqual(-0.02);
        expect(x1, m.id).toBeLessThanOrEqual(size.length + 0.2);
        if (look.shape !== 'none') expect(Math.max(-y0, y1), m.id).toBeLessThan(0.8 * size.height);
      }
    }
  });

  it('has a light core and the tones of its row', () => {
    for (const m of beams) {
      const { core = 0xffffff, light, strong } = beamLook(m.id).tones;
      expect(new Set(beamParts(beamLook(m.id), sizeOf(m), 20).map((p) => p.color)), m.id).toEqual(new Set([core, light, strong]));
    }
  });

  it('keeps the middle of the ring open, and the ring is behind the bodies', () => {
    const ring = moveOf('flashover-ring');
    const size = sizeOf(ring);
    for (let left = 2; left <= ring.active - 8; left += 2) {
      const parts = beamParts(beamLook(ring.id), size, left);
      expect(parts.every((p) => p.plane === 'behind')).toBe(true);
      for (const [x, y] of parts.flatMap(corners)) expectOk(Math.hypot((x - size.body) / 3, y / (0.62 * size.height)) > 0.6, () => `${left}: a corner at ${x} ${y}`);
    }
    // The wall cuts the far side of the box, and the ring stays round the attacker.
    const cut = extent(beamParts(beamLook(ring.id), { ...size, length: 4 }, 10));
    expect((cut.x0 + cut.x1) / 2).toBeCloseTo(3, 1);
  });

  it('draws a burst at the start of the wave and of the storm only: a burst hides the start of the other shapes', () => {
    for (const { id } of beams) {
      const state = createGame({ seed: 1 }, ctx);
      const effects = effectsOf([{ time: 0, name: 'beam_started', detail: { id: 1, owner: PLAYER, moveId: id } }], state, new Map(), ctx);
      expect(effects.length, id).toBe(id === 'high-tide' || id === 'six-line-squall' ? 1 : 0);
    }
  });
});

describe('the burst at the start of a beam', () => {
  /** Plays a beam, stops its attacker some ticks after the start of the beam, and tells on which ticks the beam and its burst are there. */
  function cut(id: string, after: number): { reason: unknown; ticks: { beam: boolean; burst: boolean }[] } {
    const { ticks } = play(id, 1.2);
    const scene = new THREE.Scene();
    const effects = createEffects(scene, ctx);
    const start = ticks.findIndex((t) => t.events.some((e) => e.name === 'beam_started'));
    for (const { state, events } of ticks.slice(0, start + after)) {
      effects.note(events, state);
      effects.draw(state.tick);
    }
    let state = structuredClone(ticks[start + after - 1]?.state) as GameState;
    const owner = state.fighters[PLAYER];
    if (!owner) throw new Error('no attacker');
    // What a hit does to an attacker: the move ends, and the body is in hit stun.
    Object.assign(owner, { move: null, status: 'hitstun', ticksLeft: 30 });
    let reason: unknown = null;
    const seen = Array.from({ length: 6 }, () => {
      const result = step(state, [], ctx);
      state = result.state;
      reason = result.events.find((e) => e.name === 'beam_ended')?.detail.reason ?? reason;
      effects.note(result.events, state);
      effects.draw(state.tick);
      return { beam: state.beams.length > 0, burst: scene.children.some((o) => o.name === beamBurstName(PLAYER)) };
    });
    return { reason, ticks: seen };
  }

  it.each(['nine-tail-flare', 'high-tide', 'six-line-squall'])('ends with its beam when a hit stops the attacker: %s', (id) => {
    const { reason, ticks } = cut(id, 4);
    expect(reason).toBe('owner_hit');
    expect(ticks.at(-1)?.beam).toBe(false);
    for (const { beam, burst } of ticks) expect(burst).toBe(beam);
  });
});

describe('the objects of a hyper', () => {
  it('brings up five wells from near to far, each one in its hit box and one time', () => {
    const { first, ticks } = play('five-wells', 0.7);
    const wells = effectsIn({ first, ticks }).filter((e) => e.kind === 'strike');
    const { hits } = moveOf('five-wells');
    expect(wells).toHaveLength(hits.length);
    const player = first.fighters[PLAYER];
    if (!player) throw new Error('no player');
    wells.forEach((well, i) => {
      const hit = hits[i];
      const at = ticks.find((t) => t.state.tick === well.bornTick)?.state.fighters[PLAYER];
      if (!hit || !at) throw new Error('no hit');
      expect(at.move?.frame).toBe(hit.fromFrame);
      const box = placeBox(hit.box, at.pos, at.facing, bodyScale(at, ctx), ctx);
      expect(well.at.x).toBeCloseTo((box.x0 + box.x1) / 2);
      expect(well.box).toEqual({ w: box.x1 - box.x0, h: box.y1 - box.y0 });
      expect(well.bornTick).toBeGreaterThan(wells[i - 1]?.bornTick ?? 0);
    });
    // The hits hold the frame of the slime, so a hit stop came between two wells.
    expect((wells[1]?.bornTick ?? 0) - (wells[0]?.bornTick ?? 0)).toBeGreaterThan(5);
  });

  it('breaks the floor at the landing of the crash, and then the ring goes out to both ends of its hit box', () => {
    const effects = effectsIn(play('summit-collapse', 0.6));
    const breaks = effects.filter((e) => e.kind === 'crash' || e.kind === 'shock');
    expect(breaks.map((e) => e.kind)).toEqual(['crash', 'shock']);
    const shock = breaks[1];
    if (!shock?.box) throw new Error('no shock');
    const wide = shock.box.w / 10000;
    const ends = Array.from({ length: STYLE_TICKS.shock }, (_, age) => extent(effectParts(shock, age).filter((p) => p.plane === 'near')));
    const most = Math.max(...ends.map((e) => e.x1));
    expect(most).toBeGreaterThan(0.9 * (wide / 2));
    expect(most).toBeLessThan(1.05 * (wide / 2));
    // The outline of a stone is not a mirror, so the two sides differ by some centimetres.
    for (const { x0, x1 } of ends) expect(Math.abs(x0 + x1)).toBeLessThan(0.1);
  });

  it('turns the flock round the held target for the whole hold, and the room stays bright', () => {
    const { first, ticks } = play('moonless-hour', 1.2);
    const [flock, ...others] = effectsIn({ first, ticks }).filter((e) => e.kind === 'flock');
    if (!flock) throw new Error('no flock');
    expect(others).toEqual([]);
    const { holdTicks = 0 } = moveOf('moonless-hour').grab ?? {};
    let now = flock;
    let held = 0;
    for (const { state } of ticks.filter((t) => t.state.tick > flock.bornTick)) {
      now = followHold(now, state);
      const target = state.fighters[DUMMY];
      if (target?.status !== 'thrown') continue;
      held++;
      expect(now.at).toEqual(target.pos);
      expect(effectAge(now, state.tick)).not.toBeNull();
      // The pattern of the hyper is there, with its light tones, as for each other hyper.
      expect(hyperPattern(state, ctx).kind).toBe('lines');
    }
    expect(held).toBeGreaterThanOrEqual(holdTicks - 1);
    // The flock is a small part of the picture, and it does not make the room dark.
    const picture = pictureHeight() ** 2 * (4 / 3);
    for (let age = 0; age < STYLE_TICKS.flock; age += 2) {
      const moths = effectParts(flock, age).filter((p) => p.layer === 1);
      const area = moths.reduce((sum, p) => sum + Math.abs(p.scaleX * p.scaleY) * 1.3, 0);
      expect(area / picture).toBeLessThan(0.05);
    }
  });

  it('opens the flock at once when the hold ends early', () => {
    const state = createGame({ seed: 1 }, ctx);
    const target = state.fighters[DUMMY];
    if (!target) throw new Error('no target');
    Object.assign(target, { status: 'thrown', ticksLeft: 66 });
    state.tick = 200;
    const [flock] = effectsOf([{ time: 199, name: 'grab_connected', detail: { attacker: PLAYER, target: DUMMY, moveId: 'moonless-hour', hide: false, holdTicks: 66 } }], state, new Map(), ctx);
    if (!flock) throw new Error('no flock');
    state.tick = 210;
    // Something stopped the hold for 4 ticks.
    target.ticksLeft = 60;
    const held = followHold(flock, state);
    expect(held.bornTick).toBe(204);
    target.status = 'hitstun';
    const open = followHold(held, state);
    expect(state.tick - open.bornTick).toBe(66);
    expect(open.ticks).toBe(66 + FLOCK_END_TICKS);
    expect(followHold(open, { ...state, tick: 212 }).bornTick).toBe(open.bornTick);
  });
});

describe('the freeze of a hyper', () => {
  const freeze = (ticks: number): Effect => {
    const [effect] = effectsOf([{ time: 0, name: 'freeze_started', detail: { fighter: PLAYER, moveId: 'nine-tail-flare', ticks } }], createGame({ seed: 1 }, ctx), new Map(), ctx);
    if (!effect) throw new Error('no effect');
    return effect;
  };
  const reach = (parts: readonly FxPart[]): number => Math.max(...parts.flatMap(corners).map(([x, y]) => Math.hypot(x, y)));

  it('has the effect of now for 30 ticks, and a larger one for 45 ticks', () => {
    const [small, large] = [freeze(30), freeze(45)];
    for (let age = 0; age < 32; age++) expect(effectParts(small, age)).toEqual(styleParts({ kind: 'freeze_started' }, age));
    expect(effectAge(small, small.bornTick + 30)).toBeNull();
    expect(effectAge(large, large.bornTick + 44)).not.toBeNull();
    expect(effectAge(large, large.bornTick + 45)).toBeNull();
    for (const age of [0, 10, 20]) expect(reach(effectParts(large, age))).toBeGreaterThan(1.35 * reach(effectParts(small, age)));
    expect(new Set(heads.map((m) => m.freezeTicks))).toEqual(new Set([30, 45]));
  });
});

describe('the marks in a series', () => {
  it('draws the mark of each hit in a hold small, and away from the two bodies', () => {
    for (const id of ['bramble-frenzy', 'longest-night', 'moonless-hour']) {
      const { first, ticks } = play(id, 1.2);
      const feel = createFeel(ctx, first);
      let seen = 0;
      for (const { state, events } of ticks) {
        const cues = feel.note(events, state);
        const holds = events.filter((e) => e.name === 'hit' && e.detail.hold === true);
        if (holds.length === 0) continue;
        const [mark] = effectsOf(events, state, new Map(), ctx, cues).filter((e) => e.kind === 'hit');
        const [player, dummy] = state.fighters;
        if (!mark || !player || !dummy) throw new Error('no mark');
        seen++;
        expect(mark.size).toBeLessThanOrEqual(0.5);
        const body = hurtBox(dummy, ctx);
        const away = mark.at.x > body.x1 ? mark.at.x - body.x1 : body.x0 - mark.at.x;
        expect(away, id).toBeGreaterThan(0);
        // The mark is on the side of the target that is away from the attacker.
        if (player.pos.x !== dummy.pos.x) expect(Math.sign(mark.at.x - dummy.pos.x), id).toBe(Math.sign(dummy.pos.x - player.pos.x));
      }
      expect(seen, id).toBe(moveOf(id).grab?.holdHits?.count);
    }
  });

  it('keeps the full mark for a single blow, and draws a small one for each hit of a series, of a beam and of a hold', () => {
    const state = createGame({ seed: 1 }, ctx);
    const sizeOf = (moveId: string, hold = false): number => {
      const detail = { attacker: PLAYER, target: DUMMY, moveId, damage: 20, hitStop: 9, ...(hold ? { hold } : {}) };
      return effectsOf([{ time: 0, name: 'hit', detail }], state, new Map(), ctx)[0]?.size ?? 0;
    };
    for (const id of ['roundhouse', 'lumen-lance-m', 'longest-night']) expect(sizeOf(id), id).toBe(1);
    const series = ['nine-tail-flare', 'caldera-vent', 'thornball-tumble', 'thornball-tumble-2', 'flashover-ring', 'raster-sweep', 'fang-ladder', 'five-wells'];
    for (const id of [...series, 'owl-light-volley']) expect(sizeOf(id), id).toBe(0.42);
    expect(sizeOf('longest-night', true)).toBe(0.42);
  });
});

describe('the star of a hyper', () => {
  it('has one drawing from its start to its small end, behind the bodies, and it lives after the freeze is one second old', () => {
    const { first, ticks } = play('longest-night', 1.2);
    const star = effectsIn({ first, ticks }).find((e) => e.kind === 'hit');
    if (!star?.ticks) throw new Error('no star');
    const start = ticks.find((t) => t.events.some((e) => e.name === 'freeze_started'))?.state.tick ?? NaN;
    expect(star.bornTick + star.ticks - start).toBeGreaterThanOrEqual(60);
    const shape = (age: number): unknown => effectParts(star, age).map(({ x, y, scaleX, scaleY, color }) => [x, y, scaleX, scaleY, color]);
    for (let age = 0; age < star.ticks - 2; age++) expect(shape(age), `${age}`).toEqual(shape(0));
    expect(effectParts(star, star.ticks - 1).length).toBeGreaterThan(0);
    expect(effectParts(star, star.ticks - 1).every((p) => p.plane === 'behind')).toBe(true);
    // A hit outside a hyper keeps its white first drawing, over the bodies.
    const state = createGame({ seed: 1 }, ctx);
    const detail = { attacker: PLAYER, target: DUMMY, moveId: 'roundhouse', damage: 20, hitStop: 9 };
    const [plain] = effectsOf([{ time: 0, name: 'hit', detail }], state, new Map(), ctx);
    if (!plain) throw new Error('no effect');
    expect(effectParts(plain, 0)).toHaveLength(1);
    expect(effectParts(plain, 4).every((p) => p.plane === 'over')).toBe(true);
  });
});

/** The height of the picture at the fighters in metres, at the start of a fight. */
function pictureHeight(): number {
  const { eye, look } = createFeel(ctx, createGame({ seed: 1 }, ctx)).camera();
  return 2 * Math.hypot(eye.x - look.x, eye.y - look.y, eye.z - look.z) * Math.tan((CAMERA_FOV * Math.PI) / 360);
}

describe('the whole picture of a hyper (rule L17)', () => {
  beforeAll(() => {
    const pen = { measureText: () => ({ width: 40 }), strokeText: () => undefined, fillText: () => undefined };
    vi.stubGlobal('window', { location: { search: '?greybox=1' }, devicePixelRatio: 1, __fb: { errors: [] } });
    vi.stubGlobal('document', { createElement: () => ({ width: 0, height: 0, getContext: () => pen }) });
  });
  afterAll(() => {
    vi.unstubAllGlobals();
  });

  const height = pictureHeight();
  const half = height / 2;
  const edge = (height * 2) / 3;
  const grid = gridOf(-edge, edge);
  const rect = (x0: number, x1: number, y0: number, y1: number, color: number, layer: number): FxPart => ({
    outline: [[x0, y0], [x1, y0], [x1, y1], [x0, y1]], color, layer, x: 0, y: 0, z: 0, plane: 'floor', turn: 0, scaleX: 1, scaleY: 1,
  });
  /** The order of the pattern: before each effect. The order of the frame: after each one, because it is not in the picture. */
  const [BACK, FRAME] = [-90, 900];
  /** The color of the dark room. */
  const STAGE = 0x1a1a1a;
  const FRAMES = [rect(-edge - 1, edge + 1, half, 9, 0, FRAME), rect(-edge - 1, edge + 1, -9, -half, 0, FRAME)];

  /** The tone of a point that the pattern does not cover: it is outside the picture. */
  const NO_TONE = 255;
  const patterns = new Map<string, Uint8Array>();
  /**
   * The tone of the pattern at each point of the grid. Each hyper has the same lines on the same tick, and one drawing lasts 2 ticks. So
   * these tests ask `hyperTone` one time for each drawing.
   */
  function patternOf(kind: 'rays' | 'lines', tick: number, center: { readonly x: number; readonly y: number }, facing: 1 | -1): Uint8Array {
    // The lines do not read the center.
    const key = `${kind} ${tick} ${facing} ${kind === 'rays' ? `${center.x} ${center.y}` : ''}`;
    const known = patterns.get(key);
    if (known) return known;
    const cells = new Uint8Array(grid.wide * grid.tall).fill(NO_TONE);
    for (let j = 0; j < grid.tall; j++) {
      const y = GRID.low + j * GRID.step;
      if (y < -half || y >= half) continue;
      for (let i = 0; i < grid.wide; i++) cells[j * grid.wide + i] = hyperTone(kind, { x: (grid.from + i * GRID.step) / half, y: y / half }, tick, center, facing);
    }
    patterns.set(key, cells);
    return cells;
  }

  const isShot = (e: GameEvent): boolean => e.name === 'shot_fired' || e.name === 'form_started';

  /** The picture of a tick with this stage. In a hyper, the pattern replaces the stage, so the picture is the same for each stage. */
  type OnStage = (stage: Picture) => Picture;

  /**
   * One picture for each tick, on the grid from the middle of the picture: the pattern or the stage, the beams, the shots and the
   * effects. The camera is the real one of `feel.ts`, with its follow, its move toward the fighters and its shakes. The bodies are not in it.
   * `part` keeps only the effects of the events of `isOwn`, or only the other effects. These are the shots and the forms by default.
   */
  function pictures({ first, ticks }: { readonly first: GameState; readonly ticks: readonly Tick[] }, part: 'all' | 'shots' | 'others' = 'all', isOwn = isShot): OnStage[] {
    let parts: FxPart[] = [];
    let pattern: Picture | null = null;
    const corner = new THREE.Vector3();
    const render = (scene: THREE.Scene, camera: THREE.Camera): void => {
      parts = [];
      pattern = null;
      scene.updateMatrixWorld(true);
      camera.updateMatrixWorld(true);
      scene.traverseVisible((o) => {
        if (!(o instanceof THREE.Mesh)) return;
        const mesh = o as THREE.Mesh<THREE.BufferGeometry, THREE.Material>;
        const { material } = mesh;
        if (mesh.name === 'hyper back') {
          const { isRays, tick, facing, center, tones } = (material as THREE.ShaderMaterial).uniforms as Record<string, { value: unknown }>;
          const kind = isRays?.value ? 'rays' : 'lines';
          const tonesNow = (tones?.value as THREE.Vector3[]).map((v) => lightOf(new THREE.Color().setRGB(v.x, v.y, v.z, THREE.LinearSRGBColorSpace).getHex(THREE.LinearSRGBColorSpace)));
          const cells = patternOf(kind, tick?.value as number, center?.value as THREE.Vector2, facing?.value as 1);
          pattern = new Float64Array(cells.length);
          for (let cell = 0; cell < cells.length; cell++) pattern[cell] = tonesNow[cells[cell]!] ?? 0;
          return;
        }
        // Only the painter uses paints with no blending.
        if (!(material instanceof THREE.MeshBasicMaterial) || material.blending !== THREE.NoBlending) return;
        const points = mesh.geometry.getAttribute('position');
        const outline = Array.from({ length: points.count }, (_, i) => {
          corner.fromBufferAttribute(points as THREE.BufferAttribute, i).applyMatrix4(mesh.matrixWorld).project(camera);
          return [corner.x * edge, corner.y * half] as const;
        });
        parts.push({ ...rect(0, 0, 0, 0, material.color.getHex(), (mesh.renderOrder - 2) / 0.05), outline });
      });
      parts.push(...FRAMES);
    };
    const canvas = { style: {} } as HTMLCanvasElement;
    const view = createView(canvas, ctx, { boxes: false, renderer: { render, setSize: () => undefined } });
    view.resize(1024, 768);
    const feel = createFeel(ctx, first);
    const effects = createEffects(view.scene, ctx);
    return ticks.map(({ state, events }) => {
      const cues = feel.note(events, state);
      if (part === 'all') effects.note(events, state, cues);
      else effects.note(events.filter((e) => isOwn(e) === (part === 'shots')), state, part === 'shots' ? [] : cues);
      effects.draw(state.tick);
      view.draw(state, feel);
      const [now, shown] = [parts, pattern];
      if (!shown) return (stage) => drawPicture(now, grid, stage);
      const picture = drawPicture(now, grid, shown);
      return () => picture;
    });
  }

  /** Each hyper of the content that starts with an input. A new hyper is in this list with no change here. */
  const IDS = heads.map((m) => m.id);

  it('has each hyper of each style in the list', () => {
    const styles = ctx.content.styles.map((s) => s.moves.filter((id) => IDS.includes(id)).length);
    expect(styles.reduce((sum, n) => sum + n, 0)).toBe(IDS.length);
    expect(IDS.length).toBeGreaterThanOrEqual(27);
  });

  /** The part of the picture that flickers, in percent, for the dark room and for a pale stage. */
  function flickersOf(drawn: readonly OnStage[]): number[] {
    // The stage shows for one second before the first move, so the start of the picture is no change.
    return [STAGE, 0xcccccc].map((color) => {
      const stage = drawPicture([rect(-edge - 1, edge + 1, -half, half, color, BACK)], grid);
      const before = Array.from({ length: 60 }, () => stage);
      return Number((100 * flashOf([...before, ...drawn.map((on) => on(stage))], grid, height, 60)).toFixed(2));
    });
  }

  // The flash of a shot comes many times in one combo. The marks of the blows and the camera already flicker above the limit in a long
  // combo, so this test measures the flashes: with no other effect, and what they add. The hits are those of `content-gunslinger.test.ts`.
  it.each([
    ['the chain into the flow', 9, ['snap-shot', 'dust-scuff', 'hip-shot', 'jig-kick', 'both-barrels', 'unfold', 'sight-line', 'rafter-shot']],
    ['the list of the easy mode', 9, ['snap-shot', 'dust-scuff', 'hip-shot', 'jig-kick', 'both-barrels', 'unfold', 'sight-line', 'skim-shot']],
    ['the flow into three shots', 8, ['hip-shot', 'jig-kick', 'both-barrels', 'unfold', 'closing-time']],
    ['the flow into the martial hyper', 11, ['hip-shot', 'jig-kick', 'both-barrels', 'unfold', 'powder-reel']],
    ['the long shot into the beam', 20, ['hip-shot', 'jig-kick', 'both-barrels', 'long-report-h', 'full-broadside']],
  ] as const)('keeps the flashes of the shots in a combo below 2.8 percent of the picture, and they add less than 1 percent: %s', (_, count, ids) => {
    const combo = playCombo('hare', ids);
    expect(combo.hits).toBe(count);
    const [alone, all, old] = (['shots', 'all', 'others'] as const).map((part) => flickersOf(pictures(combo, part))) as [number[], number[], number[]];
    expect(Math.max(...alone), `${alone.join(' ')} percent`).toBeLessThan(100 * SMALL_PART);
    all.forEach((percent, i) => expect(percent - (old[i] ?? 0), `${all.join(' ')} percent, and ${old.join(' ')} with no shot`).toBeLessThan(1));
  });

  /** Plays a special of the tech style from its real input. For a move in the air, the fighter starts in the air. */
  function playSpecial(id: string, metres: number): { first: GameState; ticks: Tick[]; hits: number } {
    const { input, stance } = moveOf(id);
    const first = createGame({ seed: 1, playerFighter: 'protogen' }, ctx);
    const [player, dummy] = first.fighters;
    if (!player || !dummy) throw new Error('no fighters');
    dummy.pos = { ...player.pos, x: player.pos.x + player.facing * Math.round(metres * 10000) };
    if (stance === 'air') Object.assign(player, { status: 'air', grounded: false, pos: { ...player.pos, y: 14000 }, vel: { x: 0, y: 500, z: 0 } });
    const x = input.motion === 'qcb' ? -1 : 1;
    const bits = input.buttons.reduce((mask, b) => mask | (1 << BUTTON_ORDER.indexOf(b)), 0);
    // The guard button keeps the facing in a motion back.
    const lock = x === -1 ? 1 << BUTTON_ORDER.indexOf('guard') : 0;
    const inputs: readonly (readonly [Sign, Sign, number])[] = [[0, 1, lock], [x, 1, lock], [x, 0, lock], [x, 0, bits | lock], [0, 0, 0]];
    let state = first;
    const ticks = Array.from({ length: 130 }, (_, i) => {
      const now = inputs[i];
      const result = step(state, now ? [{ kind: 'input', fighter: PLAYER, x: now[0], z: now[1], buttons: now[2] }] : [], ctx);
      state = result.state;
      return { state, events: result.events };
    });
    return { first, ticks, hits: ticks.flatMap((t) => t.events).filter((e) => e.name === 'hit' && e.detail.moveId === id).length };
  }

  // The old marks of a blow that launches, and the shake of the camera, are above the limit with no device too. So this test measures the
  // device with its shot: with no other effect, and what they add.
  it.each([
    ['dynamo-crown-l', 0.8, 2], ['dynamo-crown-m', 0.8, 3], ['dynamo-crown-h', 0.8, 4],
    ['volt-drop-l', 0.6, 1], ['volt-drop-m', 1, 1], ['volt-drop-h', 1.4, 1],
  ] as const)('keeps a device and its shot below 2.8 percent of the picture, and they add less than that: %s', (id, metres, hits) => {
    const played = playSpecial(id, metres);
    expect(played.hits).toBe(hits);
    const isDevice = (e: GameEvent): boolean => e.name === 'projectile_spawned' || e.name === 'projectile_ended';
    const alone = flickersOf(pictures(played, 'shots', isDevice));
    const all = flickersOf(pictures(played));
    const looks = DEVICE_LOOKS as Partial<Record<string, DeviceLook>>;
    const look = looks[id];
    let old: number[] = [];
    try {
      delete looks[id];
      const ticks = played.ticks.map((t) => ({ ...t, state: { ...t.state, projectiles: [] } }));
      old = flickersOf(pictures({ first: played.first, ticks }, 'others', isDevice));
    } finally {
      if (look) looks[id] = look;
    }
    expect(Math.max(...alone), `${alone.join(' ')} percent`).toBeLessThan(100 * SMALL_PART);
    all.forEach((percent, i) => expect(percent - (old[i] ?? 0), `${all.join(' ')} percent, and ${old.join(' ')} with no device`).toBeLessThan(100 * SMALL_PART));
  });

  it.each(IDS)('changes less than 2.8 percent of the picture between light and dark more than 3 times in one second: %s', (id) => {
    const flickers = flickersOf(pictures(play(id, 1.2)));
    expect(Math.max(...flickers), `${flickers.join(' ')} percent`).toBeLessThan(100 * SMALL_PART);
  });

  it.each(IDS)('has one place of the camera from the end of the freeze to the end of the hyper, with both bodies in the picture: %s', (id) => {
    for (const metres of [0.7, 2.5]) {
      const { first, ticks } = play(id, metres);
      const feel = createFeel(ctx, first);
      const camera = new THREE.PerspectiveCamera(CAMERA_FOV, 4 / 3, 0.1, 200);
      const places: number[][] = [];
      const point = new THREE.Vector3();
      /** The points of a body that are not in the picture. */
      const outside: string[] = [];
      for (const { state, events } of ticks) {
        feel.note(events, state);
        const pattern = hyperPattern(state, ctx);
        if (pattern.kind !== 'lines') continue;
        const { eye, look, along } = feel.camera();
        if (!along) throw new Error('the effects do not go along with the shake');
        places.push([look.x - along.x, look.y - along.y, eye.z - look.z]);
        camera.position.set(eye.x, eye.y, eye.z);
        camera.lookAt(look.x, look.y, look.z);
        camera.updateMatrixWorld(true);
        for (const { pos } of state.fighters) {
          for (const dy of [0, 1.7]) {
            const { x, y } = point.set(pos.x / 10000, pos.y / 10000 + dy, pos.z / 10000).project(camera);
            if (!(Math.max(Math.abs(x), Math.abs(y)) < 1)) outside.push(`${metres} m, tick ${state.tick}: ${x} ${y}`);
          }
        }
      }
      expect(outside).toEqual([]);
      expect(places.length).toBeGreaterThan(20);
      for (const axis of [0, 1, 2]) {
        // The last centimetres of a long smooth move come in the first ticks after the freeze.
        const row = places.slice(8).map((p) => p[axis] ?? 0);
        expect(Math.max(...row) - Math.min(...row), `${metres} m, axis ${axis}`).toBeLessThan(0.1);
      }
    }
  });

  it('keeps the middle of the rays at one place of the picture for the whole freeze, also when the camera moves', () => {
    const { first, ticks } = play('nine-tail-flare', 1.2);
    const centers = new Set<string>();
    const render = (scene: THREE.Scene): void => {
      const back = scene.children.find((o) => o.name === 'hyper back' && o.visible) as THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial> | undefined;
      if (!back?.material.uniforms.isRays?.value) return;
      const { x, y } = back.material.uniforms.center?.value as THREE.Vector2;
      centers.add(`${x} ${y}`);
    };
    const view = createView({ style: {} } as HTMLCanvasElement, ctx, { boxes: false, renderer: { render, setSize: () => undefined } });
    view.resize(1024, 768);
    const feel = createFeel(ctx, first);
    const eyes = new Set<number>();
    for (const { state, events } of ticks) {
      feel.note(events, state);
      if (hyperPattern(state, ctx).kind === 'rays') eyes.add(feel.camera().eye.x);
      view.draw(state, feel);
    }
    expect(eyes.size).toBeGreaterThan(1);
    expect(centers.size).toBe(1);
  });
});
