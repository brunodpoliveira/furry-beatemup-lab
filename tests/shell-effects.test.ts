// The flat shapes of each effect (src/shell/look/fx-shapes.ts), and how `effects.ts` draws them.

import * as THREE from 'three';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { STRENGTHS, type Button, type Move, type Strength } from '../src/content/schema.ts';
import {
  bodyScale, BUTTON_ORDER, createGame, DUMMY, hurtBox, placeBox, PLAYER, planeZ, step, type GameEvent, type GameState, type WorldBox,
} from '../src/core/index.ts';
import {
  beamLook, CHURCH_MOVES, CRASH_LOOKS, DEVICE_LOOKS, FLASH_TONES, HOLD_LOOKS, HOLD_SHOTS, shotLook, STRIKE_LOOKS, TWIN_SHOTS, type Tones,
} from '../src/shell/anim/shot-looks.ts';
import {
  createEffects, createPainter, devicesOf, drawOrder, dustOf, EFFECT_TICKS, effectAge, effectParts, effectsOf, followChange, type Effect,
} from '../src/shell/effects.ts';
import { CAMERA_FOV, createFeel, feelCues, type FeelCue } from '../src/shell/feel.ts';
import { beamParts, hasBurst } from '../src/shell/look/beam.ts';
import {
  DUST_TONES, FX_TICKS, FX_WHITE, fxParts, fxSize, GUARD_TONES, SPARK_SIZES, SPARK_TONES, STRIKE_END_TICKS, STYLE_TICKS, STYLE_TONES, styleParts,
  type FxCue, type FxKind, type FxPart, type StyleFx,
} from '../src/shell/look/fx-shapes.ts';
import { hyperTone, luminance, PATTERN_TONES, patternTones, shownHue } from '../src/shell/look/hyper-back.ts';
import { createView, type View } from '../src/shell/view.ts';
import { loadContext } from './helpers/context.ts';
import { corners, edgesAt, flashPart, inside, insideRow, rgbOf, SMALL_PART } from './helpers/flash-limit.ts';
import { expectOk, expectSame } from './helpers/same.ts';

const ctx = loadContext();
const KINDS: readonly FxKind[] = ['hit', 'guarded', 'dust'];
const SEEDS = Array.from({ length: 10 }, (_, i) => 100 + i);

function cueOf(kind: FxKind, more: Partial<FxCue> = {}): FxCue {
  return { kind: kind === 'dust' ? 'land' : kind === 'hit' ? 'hit' : 'guard', tick: 100, fighter: DUMMY, dir: 1, strength: 'heavy', repeat: false, ...more };
}

function bounds(parts: readonly FxPart[]): { left: number; right: number; width: number; height: number } {
  const all = parts.flatMap(corners);
  const [xs, ys] = [all.map(([x]) => x), all.map(([, y]) => y)];
  const [left, right] = [Math.min(...xs), Math.max(...xs)];
  return { left, right, width: right - left, height: Math.max(...ys) - Math.min(...ys) };
}
function area(p: FxPart): number {
  const points = corners(p);
  return Math.abs(points.reduce((sum, [x, y], i) => {
    const [nx, ny] = points[(i + 1) % points.length] ?? [0, 0];
    return sum + x * ny - nx * y;
  }, 0)) / 2;
}
const allArea = (parts: readonly FxPart[]): number => parts.reduce((sum, p) => sum + area(p), 0);

function game(tick = 100): GameState {
  const state = createGame({ seed: 1 }, ctx);
  state.tick = tick;
  return state;
}
const event = (name: GameEvent['name'], detail: Record<string, unknown>): GameEvent => ({ time: 99, name, detail });
const blow = (name: 'hit' | 'guarded', moveId = 'roundhouse', attacker = PLAYER): GameEvent =>
  event(name, { attacker, target: attacker === PLAYER ? DUMMY : PLAYER, moveId, damage: 20, chip: 0, hitStop: 9 });

/** The height of the picture at the fighters in metres, at the start of a fight. */
function pictureHeight(): number {
  const { eye, look } = createFeel(ctx, game()).camera();
  return 2 * Math.hypot(eye.x - look.x, eye.y - look.y, eye.z - look.z) * Math.tan((CAMERA_FOV * Math.PI) / 360);
}

describe('the drawings of an effect', () => {
  it('gives equal parts at tick 2k and at tick 2k + 1, and other parts at tick 2k + 2', () => {
    for (const kind of KINDS) {
      for (let age = 0; age < FX_TICKS[kind]; age += 2) {
        const parts = fxParts(kind, cueOf(kind), age);
        expect(parts.length, `${kind} ${age}`).toBeGreaterThan(0);
        expectSame(fxParts(kind, cueOf(kind), age + 1), parts, `${kind} ${age + 1}`);
        expect(fxParts(kind, cueOf(kind), age + 2)).not.toEqual(parts);
      }
      expect(fxParts(kind, cueOf(kind), -1)).toEqual([]);
      expect(fxParts(kind, cueOf(kind), FX_TICKS[kind])).toEqual([]);
      expect(EFFECT_TICKS[kind]).toBe(FX_TICKS[kind]);
    }
  });

  it('starts each new hit with one white shape for 2 ticks, and then shows the bands', () => {
    for (const strength of STRENGTHS) {
      const cue = cueOf('hit', { strength });
      for (const age of [0, 1]) expect(fxParts('hit', cue, age).map((p) => p.color)).toEqual([FX_WHITE]);
      const { light, strong } = SPARK_TONES[strength];
      expect(new Set(fxParts('hit', cue, 2).map((p) => p.color))).toEqual(new Set([FX_WHITE, light, strong]));
    }
  });

  it('gives a hit with no flash a star with all its bands from the first drawing, for each strength', () => {
    for (const strength of STRENGTHS) {
      const { light, strong } = SPARK_TONES[strength];
      const parts = fxParts('hit', cueOf('hit', { strength, small: true }), 0);
      expect(new Set(parts.map((p) => p.color))).toEqual(new Set([FX_WHITE, light, strong]));
      const white = parts.filter((p) => p.color === FX_WHITE).reduce((sum, p) => sum + area(p), 0);
      expect(white).toBeLessThan(0.5 * allArea(parts));
    }
    expect(fxSize({ repeat: false, armor: false, small: true })).toBeCloseTo(0.6);
  });

  it('has a white core over a light tone over a strong tone', () => {
    for (const [kind, { light, strong }] of [['hit', SPARK_TONES.heavy], ['guarded', GUARD_TONES], ['dust', DUST_TONES]] as const) {
      const parts = fxParts(kind, cueOf(kind), 2);
      const layer = (color: number): number => Math.max(...parts.filter((p) => p.color === color).map((p) => p.layer));
      expect(layer(FX_WHITE), kind).toBeGreaterThan(layer(light));
      expect(layer(light), kind).toBeGreaterThan(layer(strong));
      expect(new Set(parts.map((p) => p.color)).size, kind).toBe(3);
    }
  });

  it('ends small', () => {
    for (const kind of KINDS) {
      const sizes = Array.from({ length: FX_TICKS[kind] }, (_, age) => allArea(fxParts(kind, cueOf(kind), age)));
      expect(sizes.at(-1), kind).toBeGreaterThan(0);
      expect(sizes.at(-1), kind).toBeLessThan(0.12 * Math.max(...sizes));
    }
  });

  it('gives each strength its own tones, warm for a hit and cold for a guard', () => {
    const rgb = (color: number): THREE.Color => new THREE.Color().setHex(color, THREE.LinearSRGBColorSpace);
    const pairs = STRENGTHS.map((s) => `${SPARK_TONES[s].light} ${SPARK_TONES[s].strong}`);
    expect(new Set(pairs).size).toBe(STRENGTHS.length);
    for (const s of STRENGTHS) for (const c of Object.values(SPARK_TONES[s])) expect(rgb(c).r).toBeGreaterThan(rgb(c).b);
    for (const c of Object.values(GUARD_TONES)) expect(rgb(c).b).toBeGreaterThan(2 * rgb(c).r);
  });
});

/** One row for each way that an effect of the second part can look. */
const pillar = STRIKE_LOOKS['beacon-pillar-m'];
if (!pillar) throw new Error('no look of the pillar');
const drain = { kind: 'drained', to: { x: -0.9, y: 0.1, z: 0 } } as const;
const STYLES: readonly StyleFx[] = [
  { kind: 'armor', armorLeft: 2 }, { kind: 'armor', armorLeft: 1 }, { kind: 'armor', armorLeft: 0 },
  ...(['warp_sink', 'warp_out', 'warp_in'] as const).flatMap((kind) => [{ kind, inAir: false }, { kind, inAir: true }]),
  { kind: 'air_dash', dir: 1 }, { kind: 'air_dash_ended', dir: 1 },
  ...(['plain', 'flight', 'borrow'] as const).flatMap((buff) => [{ kind: 'buff_started', buff }, { kind: 'buff_ended', buff }] as const),
  { ...drain, health: true, meter: false }, { ...drain, health: true, meter: true },
  ...['glint-bolt-l', 'night-needle-l', 'creeping-fault-l'].map((id) => ({ kind: 'shot_spark', dir: 1, look: shotLook(id) }) as const),
  { kind: 'projectile_ended', look: shotLook('fox-fire-l') },
  // The size of the hit box of the pillar.
  { kind: 'strike', look: pillar, w: 0.8, h: 2.6 },
  { kind: 'launched' }, { kind: 'knocked_down' }, { kind: 'freeze_started' },
  { kind: 'plane_arc', dir: 1, way: 1 }, { kind: 'plane_arc', dir: 1, way: -1 },
  { kind: 'guard_failed', level: 'low' }, { kind: 'guard_failed', level: 'over' },
  // The lowest and the highest hit box of a beam that a body does not draw.
  ...[0.4, 1.2].map((h) => ({ kind: 'beam_started', dir: 1, tones: beamLook('nine-tail-flare').tones, h }) as const),
  // The larger freeze, and the objects of the hypers.
  { kind: 'freeze_started', big: true },
  ...(['crash', 'shock'] as const).map((kind) => ({ kind, tones: tonesIn(CRASH_LOOKS['summit-collapse-2']), w: 4, h: 1 })),
  { kind: 'flock', tones: tonesIn(HOLD_LOOKS['moonless-hour']) },
  // The largest body that grows, and the largest body that loses a lump.
  { kind: 'grown', dir: 1, tones: { light: 0xa0ff70, strong: 0x2f9919 }, w: 1.41, h: 1.25 },
  { kind: 'shed', dir: 1, tones: { light: 0xa0ff70, strong: 0x2f9919 }, w: 1.14, h: 1.01 },
  // The longest shot of one pistol, the longest one of two pistols, and a shot up. Then the start of a form.
  { kind: 'shot_fired', dir: 1, way: 'along', length: 3, wide: 0.25, twin: false, calm: false, tones: FLASH_TONES },
  { kind: 'shot_fired', dir: 1, way: 'along', length: 3.1, wide: 1, twin: true, calm: true, tones: FLASH_TONES },
  { kind: 'shot_fired', dir: 1, way: 'up', length: 2.1, wide: 0.8, twin: true, calm: false, tones: FLASH_TONES },
  { kind: 'form_started' },
  // The devices of the tech style: the longest ring of lamps, its burst in the largest hit box, and the doors of the drop.
  { kind: 'lamps', dir: 1, tones: tonesIn(DEVICE_LOOKS['dynamo-crown-h']), r: 0.83, hits: [13, 18, 23] },
  { kind: 'lamps_out', tones: tonesIn(DEVICE_LOOKS['dynamo-crown-h']), w: 2.2, h: 2.4 },
  { kind: 'shutters', dir: 1, tones: tonesIn(DEVICE_LOOKS['volt-drop-h']) },
  { kind: 'shot_spark', dir: 1, look: shotLook('volt-drop-h') },
];
function tonesIn(look: { readonly tones: Tones } | undefined): Tones {
  if (!look) throw new Error('no look');
  return look.tones;
}
const nameOf = (fx: StyleFx): string => JSON.stringify(fx);
/** The core of an effect. Most of them have a white one. The objects of the hypers have a light core in the tones of their row. */
const coreOf = (fx: StyleFx): number => (fx.kind === 'crash' || fx.kind === 'shock' || fx.kind === 'flock' ? fx.tones.core ?? FX_WHITE : FX_WHITE);
/** These stand still between their first and their last drawings, because the picture of a hyper has few changes to spare (rule L17). */
const STILL: ReadonlySet<StyleFx['kind']> = new Set(['beam_started', 'shock'] as const);

describe('the drawings of the other effects', () => {
  it('has a row for each kind', () => {
    expect([...new Set(STYLES.map((fx) => fx.kind))].sort()).toEqual(Object.keys(STYLE_TICKS).sort());
  });

  it('gives equal parts at tick 2k and at tick 2k + 1, and other parts at tick 2k + 2', () => {
    for (const fx of STYLES) {
      const life = STYLE_TICKS[fx.kind];
      for (let age = 0; age < life; age += 2) {
        const parts = styleParts(fx, age);
        expect(parts.length, `${nameOf(fx)} ${age}`).toBeGreaterThan(0);
        expectSame(styleParts(fx, age + 1), parts, `${nameOf(fx)} ${age + 1}`);
        if (!STILL.has(fx.kind) || age >= life - 4) expect(styleParts(fx, age + 2), `${nameOf(fx)} ${age}`).not.toEqual(parts);
      }
      expect(styleParts(fx, -1)).toEqual([]);
      expect(styleParts(fx, life)).toEqual([]);
    }
  });

  it('has a light core over a light tone over a strong tone in each drawing. The core is white, but not in an object of a hyper', () => {
    for (const fx of STYLES) {
      const tone = coreOf(fx);
      for (let age = 0; age < STYLE_TICKS[fx.kind]; age += 2) {
        const parts = styleParts(fx, age);
        // Two parts with one outline and one place are bands of one shape.
        const bandsOf = (p: FxPart): FxPart[] => parts.filter((q) => q.outline === p.outline && q.x === p.x && q.y === p.y && q.turn === p.turn);
        const cores = parts.filter((p) => p.color === tone && bandsOf(p).length === 3);
        if (fx.kind !== 'launched') expect(cores.length, `${nameOf(fx)} ${age}`).toBeGreaterThan(0);
        for (const core of cores) {
          const row = bandsOf(core).sort((a, b) => a.layer - b.layer);
          const [low = core, middle = core] = row;
          expectOk(row.at(-1) === core, () => `${nameOf(fx)} ${age}: the core is not over the bands`);
          expectOk(area(core) < area(middle) && area(middle) < area(low), () => `${nameOf(fx)} ${age}: a band is not larger than the one over it`);
        }
        expect(parts.some((p) => p.color === tone)).toBe(true);
      }
    }
  });

  it('ends small. A freeze goes away with the rays, so it keeps its ring and its needles. Only the pool before a warp stays open, and the next effect closes it from the same size', () => {
    for (const fx of STYLES) {
      const sizes = Array.from({ length: STYLE_TICKS[fx.kind] }, (_, age) => allArea(styleParts(fx, age)));
      if (fx.kind !== 'warp_sink' && fx.kind !== 'freeze_started') expect(sizes.at(-1), nameOf(fx)).toBeLessThan(0.12 * Math.max(...sizes));
    }
    for (const inAir of [false, true]) {
      const pool = (parts: readonly FxPart[]): number => Math.max(...parts.map(area));
      expect(pool(styleParts({ kind: 'warp_out', inAir }, 0))).toBeCloseTo(pool(styleParts({ kind: 'warp_sink', inAir }, STYLE_TICKS.warp_sink - 1)));
    }
  });

  it('keeps the pillar as wide as its hit box on each active frame, for an odd count of ticks too', () => {
    const strike = { kind: 'strike', look: pillar, w: 0.8, h: 2.6 } as const;
    for (const active of [5, 6]) {
      const life = active + STRIKE_END_TICKS;
      const wide = Array.from({ length: life }, (_, age) => bounds(styleParts(strike, age, life).filter((p) => p.plane === 'behind')));
      for (const { width, height } of wide.slice(0, active)) {
        expect(width).toBeCloseTo(0.8);
        expect(height).toBeCloseTo(2.6);
      }
      expect(wide.at(-1)?.width).toBeLessThan(0.1);
    }
  });

  it('shows more cracks with less armor, and shards when no armor is left', () => {
    const plate = (armorLeft: number, age: number): readonly FxPart[] => styleParts({ kind: 'armor', armorLeft }, age);
    const cracks = [2, 1, 0].map((left) => plate(left, 0).filter((p) => p.outline.length === 5).length);
    expect(cracks).toEqual([3, 6, 9]);
    expect(plate(1, 8).some((p) => p.outline.length === 6)).toBe(true);
    expect(plate(0, 8).every((p) => p.outline.length === 3)).toBe(true);
  });

  it('gives the left picture of a dash as the mirror of the right one', () => {
    for (const kind of ['air_dash', 'air_dash_ended'] as const) {
      const [right, left] = [bounds(styleParts({ kind, dir: 1 }, 6)), bounds(styleParts({ kind, dir: -1 }, 6))];
      expect(left.left).toBeCloseTo(-right.right);
      expect(left.right).toBeCloseTo(-right.left);
    }
  });
});

describe('the size and the side of a spark', () => {
  const bandsOf = (strength: Strength, tick: number): FxPart[] =>
    fxParts('hit', cueOf('hit', { strength, tick }), 2).filter((p) => p.color === SPARK_TONES[strength].strong && p.layer > 0);

  it('gives a heavy spark 25 to 40 percent of the picture height, with its streaks and with no streaks', () => {
    const height = pictureHeight();
    for (const tick of SEEDS) {
      const star = bounds(bandsOf('heavy', tick)).height / height;
      expect(star).toBeGreaterThan(0.25);
      expect(star).toBeLessThan(0.4);
      for (let age = 2; age < FX_TICKS.hit; age++) {
        expect(bounds(fxParts('hit', cueOf('hit', { tick }), age)).height / height).toBeLessThan(0.4);
      }
    }
  });

  it('grows with the strength, and one more hit of a beam is smaller', () => {
    const heights = STRENGTHS.map((s) => bounds(bandsOf(s, 100)).height);
    expect([...heights].sort((a, b) => a - b)).toEqual(heights);
    expect(new Set(heights).size).toBe(STRENGTHS.length);
    expect(fxSize({ repeat: true, armor: false })).toBeLessThan(fxSize({ repeat: false, armor: true }));
    expect(fxSize({ repeat: false, armor: true })).toBeLessThan(fxSize({ repeat: false, armor: false }));
  });

  it('opens away from the attacker, and the left picture is the mirror of the right one', () => {
    for (const tick of SEEDS) {
      const right = bounds(fxParts('hit', cueOf('hit', { tick, dir: 1 }), 4));
      const left = bounds(fxParts('hit', cueOf('hit', { tick, dir: -1 }), 4));
      expect(right.right).toBeGreaterThan(1.3 * -right.left);
      expect(left.left).toBeCloseTo(-right.right);
      expect(left.right).toBeCloseTo(-right.left);
    }
  });

  /** One event of the floor for each kind of dust. */
  const FLOOR: readonly (readonly [FeelCue['kind'], GameEvent])[] = [
    ['land', event('landed', { fighter: PLAYER })], ['jump', event('jumped', { fighter: PLAYER, kind: 'ground' })],
    ['dash', event('dash_started', { fighter: PLAYER, back: false })], ['bounce', event('bounced', { fighter: PLAYER, by: DUMMY, speed: 1500 })],
    ['fall', event('knocked_down', { target: PLAYER })],
  ];
  const dustCue = (floor: GameEvent, flashes = true): FeelCue => {
    const [cue] = feelCues([floor], game(), new Map(), ctx, [], flashes);
    if (!cue) throw new Error('no cue');
    return cue;
  };
  const growth = (cue: FeelCue): number[] => {
    const heights = Array.from({ length: FX_TICKS.dust / 2 }, (_, d) => Math.max(...fxParts('dust', cue, 2 * d).map((p) => p.scaleX)));
    return heights.map((h) => h / Math.max(...heights));
  };

  it('makes only the dust of a fall smaller with no flash before it, and it grows more slowly', () => {
    for (const [kind, floor] of FLOOR) {
      const cue = dustCue(floor);
      const small = kind === 'fall';
      expect(cue, kind).toMatchObject({ kind, small });
      expect(dustOf([{ ...cue, power: 400 }])[0]?.size, kind).toBeCloseTo(small ? 0.7 : 0.9);
      expect(growth(cue)[0], kind).toBeCloseTo(small ? 0.45 : 0.6);
    }
  });

  it('makes each dust cloud small with the large flashes off', () => {
    for (const [kind, floor] of FLOOR) {
      const cue = dustCue(floor, false);
      expect(dustOf([{ ...cue, power: 400 }])[0]?.size, kind).toBeCloseTo(0.7);
      expect(growth(cue)[0], kind).toBeCloseTo(0.45);
    }
  });

  it('sends the streaks of a guard back to the attacker, and the dust of a dash behind the body', () => {
    const middle = (parts: readonly FxPart[]): number => parts.reduce((sum, p) => sum + p.x, 0) / parts.length;
    for (const dir of [1, -1] as const) {
      expect(middle(fxParts('guarded', cueOf('guarded', { dir }), 4)) * dir).toBeLessThan(0);
      expect(middle(fxParts('dust', cueOf('dust', { kind: 'dash', dir }), 4)) * dir).toBeLessThan(0);
    }
    const land = bounds(fxParts('dust', cueOf('dust', { dir: 0 }), 8));
    expect(Math.abs(land.left + land.right)).toBeLessThan(0.2 * land.width);
  });
});

describe('the start of a beam', () => {
  /** The beams with a burst. The others, and the next parts of a chain, have none (`shell-hyper-looks.test.ts`). */
  const beams = ctx.content.moves.filter((m) => m.beam && hasBurst(beamLook(m.id)) && m.onlyFrom !== 'link');
  /** A room where the target is so near that it stands behind the near side of the beam. `near` is that side, in metres. */
  function room(facing: 1 | -1, moveId: string): { state: GameState; near: number } {
    const state = game();
    const [player, dummy] = state.fighters;
    const beam = ctx.moveById.get(moveId)?.beam;
    if (!player || !dummy || !beam) throw new Error('no fighters or no beam');
    player.pos = { x: 60000, y: 0, z: 15000 };
    player.facing = facing;
    dummy.pos = { x: 60000 + facing * 5000, y: 0, z: 15000 };
    const box = placeBox(beam.box, player.pos, facing, bodyScale(player, ctx), ctx);
    return { state, near: (facing === 1 ? box.x0 : box.x1) / 10000 };
  }
  const started = (moveId: string): GameEvent => event('beam_started', { id: 1, owner: PLAYER, moveId });

  it.each([1, -1] as const)('keeps each part of the burst in front of the near side of the hit box at each age, for the facing %i', (facing) => {
    expect(beams.length).toBeGreaterThan(0);
    const church = CHURCH_MOVES as Set<string>;
    const check = (id: string): void => {
      const { state, near } = room(facing, id);
      const [burst] = effectsOf([started(id)], state, new Map(), ctx);
      if (!burst) throw new Error(`no burst for ${id}`);
      for (let age = 0; age < EFFECT_TICKS.beam_started; age++) {
        const parts = effectParts(burst, age);
        expect(parts.length).toBeGreaterThan(0);
        for (const part of parts) {
          const before = (x: number): number => (burst.at.x / 10000 + x - near) * facing;
          expectOk(before(part.x) > 0, () => `${id} ${age}: the part at ${part.x} is behind the near side`);
          for (const [x] of corners(part)) expectOk(before(x) >= -1e-9, () => `${id} ${age}: the corner at ${x} is behind the near side`);
        }
        const { core = FX_WHITE, light, strong, rim } = beamLook(id).tones;
        expect(new Set(parts.map((p) => p.color)), id).toEqual(new Set([core, light, strong, ...(rim === undefined ? [] : [rim])]));
      }
    };
    for (const { id } of beams) check(id);
    // The rim of a beam of the church is wider than its strong band.
    const [first] = beams;
    try {
      church.add(first?.id ?? '');
      check(first?.id ?? '');
    } finally {
      church.clear();
    }
  });

  it('is louder than the beam: the burst is taller than the hit box of each beam', () => {
    for (const { id, beam } of beams) {
      const [burst] = effectsOf([started(id)], room(1, id).state, new Map(), ctx);
      if (!burst || !beam) throw new Error(`no burst for ${id}`);
      expect(bounds(effectParts(burst, 0)).height, id).toBeGreaterThan(1.32 * (beam.box.h / 10000));
    }
  });

  it.each([1, -1] as const)('keeps the star of a beam hit on a near target before the attacker, for the facing %i', (facing) => {
    const id = 'lumen-lance-m';
    const { state, near } = room(facing, id);
    const at = (moveId: string, s = state): number => (effectsOf([blow('hit', moveId)], s, new Map(), ctx)[0]?.at.x ?? 0) / 10000;
    expect((at(id) - near) * facing).toBeCloseTo(SPARK_SIZES.special.radius);
    // The star of a beam hyper is smaller, so its place is nearer.
    const hyper = room(facing, 'nine-tail-flare');
    const [star] = effectsOf([blow('hit', 'nine-tail-flare')], hyper.state, new Map(), ctx);
    expect(star?.size).toBeLessThan(1);
    expect((at('nine-tail-flare', hyper.state) - hyper.near) * facing).toBeCloseTo(SPARK_SIZES.hyper.radius * (star?.size ?? 0));
    // A strike keeps its place, and so does a beam on a far target.
    expect((at('jab') - near) * facing).toBeLessThan(0);
    const [, dummy] = state.fighters;
    if (!dummy) throw new Error('no dummy');
    dummy.pos.x = 60000 + facing * 30000;
    expect(at(id)).toBeCloseTo(6 + facing * 2.75);
  });
});

describe('the flash limit (rule L17)', () => {
  it('keeps the white drawing of each hit a small part of the picture, also with a body of 1.7 m at 40 percent of the height', () => {
    for (const height of [pictureHeight(), 1.7 / 0.4]) {
      const picture = height ** 2 * (4 / 3);
      for (const strength of STRENGTHS) {
        for (const tick of SEEDS) expect(allArea(fxParts('hit', cueOf('hit', { strength, tick }), 0)) / picture, strength).toBeLessThan(SMALL_PART);
      }
    }
  });

  it('changes a large part of the picture between light and dark at most 3 times, for each other effect', () => {
    // No effect is longer than 30 ticks, and the player cannot start one kind again in that time. So its life stands for one second.
    const height = pictureHeight();
    const flickers = STYLES.map((fx) => {
      const drawings = Array.from({ length: STYLE_TICKS[fx.kind] / 2 }, (_, d) => styleParts(fx, 2 * d));
      return [nameOf(fx), flashPart(drawings, { height })] as const;
    });
    expect(flickers.filter(([, part]) => part >= SMALL_PART)).toEqual([]);
  });

  it('measures the parts as the painter draws them: a disc that goes on and off counts from its fourth change', () => {
    const disc: FxPart = {
      outline: [[-1, -1], [1, -1], [1, 1], [-1, 1]], color: FX_WHITE, x: 0, y: 0, z: 0, plane: 'over', turn: 0, scaleX: 1, scaleY: 1, layer: 0,
    };
    const drawings = (changes: number, gap = 1): FxPart[][] => Array.from({ length: changes * gap }, (_, i) => (Math.floor(i / gap) % 2 === 0 ? [disc] : []));
    const height = 4;
    expect(flashPart(drawings(3), { height })).toBe(0);
    // The square is 4 m2 of a picture of 21.3 m2. The grid adds at most one row on each side.
    expect(flashPart(drawings(4), { height })).toBeGreaterThan(0.18);
    expect(flashPart(drawings(4), { height })).toBeLessThan(0.21);
    // Four changes in more than one second are no flash.
    expect(flashPart(drawings(4, 10), { height })).toBe(0);
    // A part of a nearer plane hides the changes.
    expect(flashPart(drawings(4).map((parts) => [{ ...disc, layer: 1 }, ...parts]), { height })).toBe(0);
    // The worst picture of a long row: two squares that are farther apart than one picture is wide.
    const far = drawings(4).map((parts) => parts.flatMap((p) => [p, { ...p, x: 9 }]));
    expect(flashPart(far, { height, from: -2.6, to: 11 })).toBeCloseTo(flashPart(drawings(4), { height }));
  });

  it('changes a large part of the picture between light and dark at most 3 times in 60 ticks, in a whole hyper with its ring', () => {
    const half = pictureHeight() / 2;
    const tones = PATTERN_TONES.map(({ light }) => light);
    const center = { x: -0.15, y: -0.05 };
    const ring = Array.from({ length: STYLE_TICKS.freeze_started / 2 }, (_, d) => [...styleParts({ kind: 'freeze_started' }, 2 * d)]
      .sort((a, b) => b.layer - a.layer).map((p) => {
        const points = corners(p);
        const { left, right, height } = bounds([p]);
        const low = Math.min(...points.map(([, y]) => y));
        return { light: luminance(rgbOf(p.color)), points, left, right, low, high: low + height };
      }));
    const FREEZE = 30;
    /** The light at a point in the freeze: the ring over the rays. */
    const freezeLight = (x: number, y: number, tick: number): number => {
      const [px, py] = [(x - center.x) * half, (y - center.y) * half];
      return ring[tick / 2]?.find((p) => px >= p.left && px <= p.right && py >= p.low && py <= p.high && inside(p.points, px, py))?.light
        ?? tones[hyperTone('rays', { x, y }, tick, center, 1)] ?? 0;
    };
    // The dark room of now, and a pale stage. The shortest hyper (a grab that misses) and a long one. The lines start at each part of their round.
    const cases = [0.01, 0.6].flatMap((stage) => [48, 88].flatMap((acts) => [0, 16, 32, 48, 64, 80].map((clock) => ({ stage, acts, clock }))));
    const bad = cases.map(() => 0);
    let all = 0;
    for (let x = -1.75; x <= 1.75; x += 0.07) {
      for (let y = -0.97; y < 1; y += 0.07) {
        // The cases share the light of a point: the freeze is the same in each one, and the lines depend only on the sum of clock and tick.
        const freeze = Array.from({ length: FREEZE / 2 }, (_, d) => freezeLight(x, y, 2 * d));
        const lines: number[] = [];
        cases.forEach(({ stage, acts, clock }, c) => {
          let [last, way] = [stage, 0];
          const turns: number[] = [];
          for (let tick = 0; tick <= FREEZE + acts; tick += 2) {
            let light = stage;
            if (tick < FREEZE) light = freeze[tick / 2] ?? 0;
            else if (tick < FREEZE + acts) light = lines[clock + tick] ??= tones[hyperTone('lines', { x, y }, clock + tick, center, 1)] ?? 0;
            if (Math.abs(light - last) < 0.1) continue;
            const now = Math.sign(light - last);
            if (now !== way) turns.push(tick);
            [last, way] = [light, now];
          }
          if (turns.some((at, i) => (turns[i + 3] ?? Infinity) - at < 60)) bad[c]! += 1;
        });
        all++;
      }
    }
    const flickers = cases.map((c, i) => ({ ...c, part: bad[i]! / all }));
    expect(flickers.filter(({ part }) => part >= SMALL_PART)).toEqual([]);
  });

  describe('the whole picture of a beam', () => {
    /** The parts of an effect at its place, in metres from the middle of the near side of the hit box. */
    const placed = (effect: Effect, from: { x: number; y: number }, age: number): FxPart[] => effectParts(effect, age).map((p) => ({
      ...p, x: (effect.at.x - from.x) / 10000 + p.x * effect.size, y: (effect.at.y - from.y) / 10000 + p.y * effect.size,
      scaleX: p.scaleX * effect.size, scaleY: p.scaleY * effect.size,
    }));

    /** Keeps the value of each key. The marks are the same for each length, and the beam is the same for each kind of mark. */
    const shared = (): ((key: string, make: () => FxPart[][]) => FxPart[][]) => {
      const kept = new Map<string, FxPart[][]>();
      return (key, make) => {
        const value = kept.get(key) ?? make();
        kept.set(key, value);
        return value;
      };
    };
    const beamOnce = shared();
    const marksOnce = shared();
    const beamMove = (moveId: string): { active: number; beam: NonNullable<Move['beam']> } => {
      const move = ctx.moveById.get(moveId);
      if (!move?.beam) throw new Error(`no beam: ${moveId}`);
      return { active: move.active, beam: move.beam };
    };

    /** One picture for each tick, as the page draws them: the beam, its start burst, and the marks of its hits on a target 1 m in front. */
    function pictures(moveId: string, length: number, name: 'hit' | 'guarded', start = 100): FxPart[][] {
      const beam = beamOnce(`${moveId} ${length}`, () => beamPictures(moveId, length));
      return marksOnce(`${moveId} ${name} ${start}`, () => markPictures(moveId, name, start)).map((marks, tick) => [...(beam[tick] ?? []), ...marks]);
    }

    /** The beam on each tick of its life. The core counts the life down before the first picture. */
    function beamPictures(moveId: string, length: number): FxPart[][] {
      const { active, beam } = beamMove(moveId);
      return Array.from({ length: active - 1 }, (_, tick) => [...beamParts(beamLook(moveId), { length, height: beam.box.h / 10000 }, active - tick - 1)]);
    }

    /** The start burst and the marks of the hits on each tick. */
    function markPictures(moveId: string, name: 'hit' | 'guarded', start: number): FxPart[][] {
      const { active, beam: { box, hitEveryTicks } } = beamMove(moveId);
      const state = game();
      const [player, dummy] = state.fighters;
      if (!player || !dummy) throw new Error('no fighters');
      player.pos = { x: 20000, y: 0, z: 15000 };
      const near = { x: player.pos.x + box.x, y: box.y + box.h / 2 };
      // The near side of the dummy is 1 m from the near side of the hit box.
      dummy.pos = { x: 0, y: 0, z: 15000 };
      dummy.pos.x = near.x + 10000 - hurtBox(dummy, ctx).x0;
      const effects: Effect[] = [];
      let recent: FeelCue[] = [];
      return Array.from({ length: active + EFFECT_TICKS.hit }, (_, tick) => {
        state.tick = start + tick;
        const events: GameEvent[] = [];
        if (tick === 0) events.push(event('beam_started', { id: 1, owner: PLAYER, moveId }));
        if (tick < active && tick % hitEveryTicks === 0) events.push(blow(name, moveId));
        const cues = feelCues(events, state, new Map(), ctx, recent);
        recent = [...recent, ...cues];
        effects.push(...effectsOf(events, state, new Map(), ctx, cues));
        return effects.flatMap((e) => placed(e, near, state.tick - e.bornTick));
      });
    }

    it('changes a large part of the picture between light and dark at most 3 times in one second, for each beam move and each length', () => {
      const seen = new Set<string>();
      const beams = ctx.content.moves.filter(({ id, beam, active }) => {
        const key = JSON.stringify([beamLook(id), beam, active]);
        return beam !== null && !seen.has(key) && seen.add(key);
      });
      expect(beams.length).toBeGreaterThanOrEqual(5);
      const height = pictureHeight();
      const flickers = beams.flatMap(({ id }) => [2.4, 4, 8].flatMap((length) => (['hit', 'guarded'] as const).map((name) => {
        // The paths of the chips depend on the tick of the first hit.
        const parts = [100, 105].map((start) => flashPart(pictures(id, length, name, start), { height, from: -1.2, to: length + 1.2, perSecond: 60 }));
        return { id, length, name, part: Math.max(...parts) };
      })));
      expect(flickers.filter(({ part }) => part >= SMALL_PART)).toEqual([]);
    });

    it('burns with one star while it hits: the stars after the first white drawing have one shape, one size and one angle', () => {
      const stars = pictures('nine-tail-flare', 4, 'hit').slice(2, 48).map((parts) => {
        const core = parts.filter((p) => p.plane === 'over' && p.color === FX_WHITE && p.layer > 0).sort((a, b) => a.scaleX - b.scaleX).at(-1);
        return [core?.outline, core?.scaleX.toFixed(4), core?.turn];
      });
      expect(stars[0]?.[0]).toBeDefined();
      for (const star of stars) expect(star).toEqual(stars[0]);
      // The first white drawing is as large as that of each other hyper hit.
      const cue = cueOf('hit', { strength: 'hyper' });
      expect(fxParts('hit', { ...cue, beam: true }, 0)).toEqual(fxParts('hit', cue, 0));
      expect(allArea(fxParts('hit', { ...cue, beam: true }, 2))).toBeLessThan(allArea(fxParts('hit', cue, 2)));
    });

    it('has its start burst behind the bands, so a burst that gets small shows no other tone over the white core', () => {
      const [start] = pictures('prism-flood', 4, 'hit');
      const beam = beamParts(beamLook('prism-flood'), { length: 4, height: 1.2 }, 59);
      const burst = (start ?? []).slice(beam.length).filter((p) => p.plane === 'near');
      // The prism has a rim, so its burst has 4 bands.
      expect(burst).toHaveLength(4);
      expect(Math.max(...burst.map(drawOrder))).toBeLessThan(Math.min(...beam.map(drawOrder)));
    });
  });

  it('gives a beam that hits each 3 ticks one white drawing', () => {
    let recent: FeelCue[] = [];
    let white = 0;
    for (let tick = 100; tick < 160; tick += 3) {
      const [cue] = feelCues([blow('hit', 'nine-tail-flare')], game(tick), new Map(), ctx, recent);
      if (!cue) throw new Error('no cue');
      recent = [...recent, cue];
      if (fxParts('hit', cue, 0).every((p) => p.color === FX_WHITE)) white++;
    }
    expect(recent).toHaveLength(20);
    expect(white).toBe(1);
  });
});

describe('the flash of a shot with no object, and the start of a form', () => {
  const marked = ctx.content.moves.flatMap((move) => move.hits.flatMap((hit, i) => (hit.shot ? [{ move, hit, i, shot: hit.shot }] : [])));

  /** The room, the box of the event and the flash of one hit window. The box comes from the core function that fills the event. */
  function fire(moveId: string, i: number, facing: 1 | -1): { box: WorldBox; flash: Effect; all: Effect[] } {
    const state = createGame({ seed: 1, playerFighter: 'hare' }, ctx);
    const player = state.fighters[PLAYER];
    const hit = ctx.moveById.get(moveId)?.hits[i];
    if (!player || !hit) throw new Error(`no hit window ${i} of ${moveId}`);
    player.facing = facing;
    player.pos.y = 10000;
    const box = placeBox(hit.box, player.pos, facing, bodyScale(player, ctx), ctx);
    const all = effectsOf([event('shot_fired', { fighter: PLAYER, moveId, hit: i, direction: hit.shot, box })], state, new Map(), ctx);
    if (!all[0]) throw new Error('no flash');
    return { box, flash: all[0], all };
  }
  /** The flat box round the drawing in core units. */
  function fireBox(flash: Effect, age: number, flashes = true): { x0: number; x1: number; y0: number; y1: number } {
    const points = effectParts(flash, age, flashes).flatMap(corners);
    const [xs, ys] = [points.map(([x]) => flash.at.x + x * 10000), points.map(([, y]) => flash.at.y + y * 10000)];
    return { x0: Math.min(...xs), x1: Math.max(...xs), y0: Math.min(...ys), y1: Math.max(...ys) };
  }

  it('goes from the near edge to the far edge of the box of the event on each of its ticks, for each shot of the content and the four directions', () => {
    expect(new Set(marked.map((m) => m.shot))).toEqual(new Set(['forward', 'back', 'up', 'down']));
    for (const { move, i, shot } of marked) {
      for (const facing of [1, -1] as const) {
        const { box, flash, all } = fire(move.id, i, facing);
        expect(all.map((e) => e.kind)).toEqual(['shot_fired']);
        for (let age = 0; age < STYLE_TICKS.shot_fired; age++) {
          const seen = fireBox(flash, age);
          const name = `${move.id} ${i} ${shot} ${facing} ${age}`;
          const [near, far, shownNear, shownFar] = shot === 'up' ? [box.y0, box.y1, seen.y0, seen.y1] : shot === 'down' ? [box.y1, box.y0, seen.y1, seen.y0]
            : (shot === 'forward') === (facing === 1) ? [box.x0, box.x1, seen.x0, seen.x1] : [box.x1, box.x0, seen.x1, seen.x0];
          expect(shownFar, name).toBeCloseTo(far, 3);
          expect(shownNear, name).toBeCloseTo(near, 3);
        }
      }
    }
  });

  it('keeps the tip at the far edge with the tones of the church, whose rim is the longest band', () => {
    const church = CHURCH_MOVES as Set<string>;
    try {
      church.add('sight-line');
      const { box, flash } = fire('sight-line', 0, 1);
      expect(fireBox(flash, 0).x1).toBeCloseTo(box.x1, 3);
    } finally {
      church.clear();
    }
  });

  it('gives a box of 1.4 m and a box of 3.4 m flashes of two different lengths', () => {
    const state = createGame({ seed: 1, playerFighter: 'hare' }, ctx);
    const long = [14000, 34000].map((w) => {
      const box = { x0: 60000, x1: 60000 + w, y0: 10000, y1: 12500, z0: 14000, z1: 16000 };
      const [flash] = effectsOf([event('shot_fired', { fighter: PLAYER, moveId: 'long-report-h', hit: 0, direction: 'forward', box })], state, new Map(), ctx);
      if (!flash) throw new Error('no flash');
      const { x0, x1 } = fireBox(flash, 0);
      return x1 - x0;
    });
    expect(long[0]).toBeCloseTo(14000, 3);
    expect(long[1]).toBeCloseTo(34000, 3);
  });

  it('gives two flashes for two shots on one tick, one to each side', () => {
    const [front, back] = [fire('swing-doors', 0, 1), fire('swing-doors', 1, 1)];
    const events = [front, back].map(({ box }, i) => event('shot_fired', { fighter: PLAYER, moveId: 'swing-doors', hit: i, direction: i === 0 ? 'forward' : 'back', box }));
    expect(effectsOf(events, createGame({ seed: 1, playerFighter: 'hare' }, ctx), new Map(), ctx).map((e) => e.dir)).toEqual([1, -1]);
  });

  it('has two tongues for two pistols, and a thinner one in a hyper', () => {
    const tips = (moveId: string, i: number): number => effectParts(fire(moveId, i, 1).flash, 0).filter((p) => p.color === FLASH_TONES.strong).length - 1;
    expect([tips('snap-shot', 0), tips('both-barrels', 0), tips('closing-time', 0), tips('closing-time', 2)]).toEqual([1, 2, 1, 2]);
    const high = (moveId: string): number => {
      const { y0, y1 } = fireBox(fire(moveId, 0, 1).flash, 0);
      return y1 - y0;
    };
    expect(high('powder-reel')).toBeLessThan(0.6 * high('sight-line'));
    // Each row names a hit window with a mark.
    for (const [id, rows] of Object.entries(TWIN_SHOTS)) for (const i of rows ?? []) expect(marked.some((m) => m.move.id === id && m.i === i), id).toBe(true);
  });

  it('gives each hit in the hold of a pistol grab one flash of 0.4 m that ends at the middle of the target, and other holds none', () => {
    const kinds = (moveId: string, facing: 1 | -1): Effect[] => {
      const state = game();
      const [player, dummy] = state.fighters;
      if (!player || !dummy) throw new Error('no fighters');
      dummy.pos.x = player.pos.x + facing * 6000;
      return effectsOf([event('hit', { ...blow('hit', moveId).detail, hold: true, hitStop: 0 })], state, new Map(), ctx).filter((e) => e.kind === 'shot_fired');
    };
    for (const id of HOLD_SHOTS) {
      expect(ctx.moveById.get(id)?.grab?.holdHits, id).toBeDefined();
      for (const facing of [1, -1] as const) {
        const [flash, ...others] = kinds(id, facing);
        if (!flash) throw new Error('no flash');
        expect(others).toEqual([]);
        const { x0, x1 } = fireBox(flash, 0);
        expect(x1 - x0).toBeCloseTo(4000, 3);
        expect(facing === 1 ? x1 : x0).toBeCloseTo((game().fighters[PLAYER]?.pos.x ?? 0) + facing * 6000, 3);
      }
    }
    expect(kinds('longest-night', 1)).toEqual([]);
  });

  it('is small and calm with the large flashes off, and its tip still shows the far edge of the box, for each shot of the content', () => {
    /** The area of the drawing at an age in square metres. The parts of one tongue lie on each other, so only the strong parts count. */
    const areaOf = (flash: Effect, age: number, flashes: boolean): number => effectParts(flash, age, flashes).filter((p) => p.color === FLASH_TONES.strong)
      .reduce((sum, p) => {
        const points = corners(p);
        const twice = points.reduce((s, [x, y], i) => {
          const [nx, ny] = points[(i + 1) % points.length] ?? [0, 0];
          return s + x * ny - nx * y;
        }, 0);
        return sum + Math.abs(twice) / 2;
      }, 0);
    for (const { move, i } of marked) {
      for (const facing of [1, -1] as const) {
        const { flash } = fire(move.id, i, facing);
        const name = `${move.id} ${i} ${facing}`;
        const [off, on] = [fireBox(flash, 0, false), fireBox(flash, 0)];
        // The same reach along the way of the shot, and a thin line across it.
        const along = flash.way === 'along' ? (['x0', 'x1'] as const) : (['y0', 'y1'] as const);
        for (const edge of along) expect(off[edge], name).toBeCloseTo(on[edge], 3);
        expect(areaOf(flash, 0, false), name).toBeLessThan(0.75 * areaOf(flash, 0, true));
        // Calm: no white, no burst, and one drawing for the whole life.
        const first = effectParts(flash, 0, false);
        expect(first.some((p) => p.color === 0xffffff), name).toBe(false);
        expect(effectParts(flash, 0).some((p) => p.color === 0xffffff), name).toBe(true);
        for (let age = 1; age < STYLE_TICKS.shot_fired; age++) expect(effectParts(flash, age, false), name).toEqual(first);
      }
    }
  });

  it('follows the setting of the view at once, and each other effect stays the same', () => {
    vi.stubGlobal('window', { location: { search: '?flashes=0' }, devicePixelRatio: 1, __fb: { errors: [] } });
    try {
      const view = createView({} as HTMLCanvasElement, ctx, { boxes: false, renderer: { render: () => undefined, setSize: () => undefined } });
      const effects = createEffects(view.scene, ctx);
      const old = new Set(view.scene.children);
      const { box } = fire('sight-line', 0, 1);
      const state = createGame({ seed: 1, playerFighter: 'hare' }, ctx);
      effects.note([event('shot_fired', { fighter: PLAYER, moveId: 'sight-line', hit: 0, direction: 'forward', box })], state, []);
      const whites = (): number => {
        effects.draw(state.tick);
        const meshes = view.scene.children.filter((o) => !old.has(o)).flatMap((o) => o.children as THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>[]);
        return meshes.filter((m) => m.visible && m.material.color.getHex() === 0xffffff).length;
      };
      expect(whites()).toBe(0);
      view.setLook({ dot: 2, flashes: true });
      expect(whites()).toBeGreaterThan(0);
      view.setLook({ dot: 2, flashes: false });
      expect(whites()).toBe(0);
    } finally {
      vi.unstubAllGlobals();
    }
    const [glint] = effectsOf([event('form_started', { fighter: PLAYER, moveId: 'both-barrels', form: 'fold', ticks: 30 })], game(), new Map(), ctx);
    if (!glint) throw new Error('no glint');
    expect(effectParts(glint, 0, false)).toEqual(effectParts(glint, 0));
  });

  it('shows one small glint for each hand at the start of a form', () => {
    const effects = effectsOf([event('form_started', { fighter: PLAYER, moveId: 'both-barrels', form: 'fold', ticks: 30 })], game(), new Map(), ctx);
    expect(effects.map((e) => [e.kind, e.hand])).toEqual([['form_started', 0], ['form_started', 1]]);
    for (const [x, y] of effects.flatMap((e) => effectParts(e, 0)).flatMap(corners)) expect(Math.hypot(x, y)).toBeLessThan(0.2);
  });

  it('gives a style with no shot no new effect: only the marked moves and the forms start one', () => {
    let state = createGame({ seed: 1 }, ctx);
    const kinds = new Set<string>();
    for (let i = 0; i < 400; i++) {
      const button = (['lp', 'lk', 'mp', 'mk', 'hp', 'hk'] as const)[Math.floor(i / 60) % 6] ?? 'lp';
      const result = step(state, [{ kind: 'input', fighter: PLAYER, x: 0, z: 0, buttons: i % 60 === 0 ? 1 << BUTTON_ORDER.indexOf(button) : 0 }], ctx);
      state = result.state;
      for (const e of effectsOf(result.events, state, new Map(), ctx)) kinds.add(e.kind);
    }
    for (const kind of ['shot_fired', 'form_started']) expect(kinds.has(kind), kind).toBe(false);
    const owners = ctx.content.styles.filter((s) => s.forms || s.moves.some((id) => marked.some((m) => m.move.id === id))).map((s) => s.id);
    expect(owners).toEqual(['gunslinger']);
  });
});

describe('the arc and the dust of a plane change', () => {
  interface Tick {
    readonly events: readonly GameEvent[];
    /** The parts of all live effects, as shapes in the picture, in metres from its middle at the distance of the fighters. */
    readonly parts: readonly FxPart[];
  }

  /** The parts of an effect as the camera shows them. */
  function inPicture(effect: Effect, tick: number, camera: THREE.PerspectiveCamera, height: number): FxPart[] {
    return effectParts(effect, tick - effect.bornTick).map((p) => {
      const outline = corners(p).map(([x, y]) => {
        const local = p.plane === 'floor' ? new THREE.Vector3(x, 0.012, p.z - y) : new THREE.Vector3(x, y, p.z + 0.35);
        const { x: px, y: py } = local.multiplyScalar(effect.size)
          .add(new THREE.Vector3(effect.at.x, effect.at.y, effect.at.z).multiplyScalar(1 / 10000)).project(camera);
        return [(px * height * camera.aspect) / 2, (py * height) / 2] as const;
      });
      return { ...p, outline, x: 0, y: 0, z: 0, turn: 0, scaleX: 1, scaleY: 1 };
    });
  }

  /** Plays 4 changes in a row in 68 ticks from a plane, with the presses of `buttons`, and 20 ticks more. */
  function playChanges(plane: number, buttons: readonly Button[]): { ticks: Tick[]; height: number } {
    let state = createGame({ seed: 1 }, ctx);
    const player = state.fighters[PLAYER];
    if (!player) throw new Error('no player');
    player.pos.z = planeZ(plane, ctx);
    const feel = createFeel(ctx, state);
    const height = pictureHeight();
    const live: Effect[] = [];
    const ticks = Array.from({ length: 88 }, (_, i) => {
      const button = i % 17 === 0 ? buttons[i / 17] : undefined;
      const result = step(state, [{ kind: 'input', fighter: PLAYER, x: 0, z: 0, buttons: button ? 1 << BUTTON_ORDER.indexOf(button) : 0 }], ctx);
      state = result.state;
      const cues = feel.note(result.events, state);
      live.push(...dustOf(cues), ...effectsOf(result.events, state, new Map(), ctx, cues));
      const { eye, look } = feel.camera();
      const camera = new THREE.PerspectiveCamera(CAMERA_FOV, 4 / 3, 0.1, 200);
      camera.position.set(eye.x, eye.y, eye.z);
      camera.lookAt(look.x, look.y, look.z);
      camera.updateMatrixWorld(true);
      return { events: result.events, parts: live.flatMap((e) => inPicture(e, state.tick, camera, height)) };
    });
    return { ticks, height };
  }
  const WAYS = [[1, ['plane-front', 'plane-back', 'plane-back', 'plane-front']], [2, ['plane-back', 'plane-front', 'plane-back', 'plane-front']]] as const;

  /** The part of the 4:3 picture that the parts cover. */
  function covered(parts: readonly FxPart[], height: number): number {
    const STEP = 0.04;
    const shapes = parts.map((p) => ({ points: corners(p) }));
    let count = 0;
    for (let y = -height / 2; y < height / 2; y += STEP) {
      // The edges of each shape on this row: a point is in the shape when an odd number of them is at its right side.
      const rows = shapes.map((s) => edgesAt(s.points, y)).filter((edges) => edges.length > 0);
      if (rows.length === 0) continue;
      for (let x = (-height * 2) / 3; x < (height * 2) / 3; x += STEP) if (rows.some((edges) => insideRow(edges, x))) count++;
    }
    return (count * STEP * STEP) / (height ** 2 * (4 / 3));
  }

  it.each(WAYS)('never covers more than 5 percent of the picture, and gives no large flash (rule L17), for 4 changes from the plane %i', (plane, buttons) => {
    const { ticks, height } = playChanges(plane, buttons);
    expect(ticks.filter((t) => t.events.some((e) => e.name === 'plane_changed'))).toHaveLength(4);
    // A drawing lasts 2 ticks, so each second tick shows each drawing.
    const parts = ticks.filter((_, i) => i % 2 === 0).map((t) => covered(t.parts, height));
    expect(Math.max(...parts)).toBeGreaterThan(0.005);
    expect(Math.max(...parts)).toBeLessThan(0.05);
    expect(flashPart(ticks.map((t) => t.parts), { height, perSecond: 60 })).toBeLessThan(SMALL_PART);
    // The arc ends with the travel, and the dust of the last change ends 18 ticks after its start.
    expect(ticks.slice(69).every((t) => t.parts.length === 0)).toBe(true);
  });

  /** The event of the start of a change, the state after it, and its arc. */
  function start(facing: 1 | -1 = 1, to = 2): { state: GameState; events: GameEvent[]; arc: Effect } {
    const state = game();
    const player = state.fighters[PLAYER];
    if (!player) throw new Error('no player');
    Object.assign(player, { facing, status: 'plane', planeTo: to, ticksLeft: 16 });
    const events = [event('plane_change_started', { fighter: PLAYER, from: 1, to })];
    const [arc] = effectsOf(events, state, new Map(), ctx);
    if (!arc) throw new Error('no arc');
    return { state, events, arc };
  }

  it.each([[1, 0], [1, 2], [-1, 0], [-1, 2]] as const)('lies flat from the old plane to the new one, on the side of the facing %i, to the plane %i', (facing, to) => {
    const { arc } = start(facing, to);
    expect(arc.at.z).toBe(planeZ(1, ctx));
    const way = to === 0 ? 1 : -1;
    const drawings = [0, 2, 4, 6].map((age) => effectParts(arc, age));
    for (const parts of drawings) {
      expect(parts.every((p) => p.plane === 'floor')).toBe(true);
      expect(new Set(parts.map((p) => p.color)).size).toBe(3);
      for (const p of parts) expect(p.x * facing).toBeGreaterThan(0);
    }
    /** The middles of the first and of the last piece along the way, from 0 at the old plane to 1 at the new one. */
    const ends = drawings.map((parts) => parts.map((p) => p.y * way)).map((ys) => [Math.min(...ys), Math.max(...ys)] as const);
    expect(ends[1]?.[0]).toBeCloseTo(0.05);
    expect(ends[1]?.[1]).toBeCloseTo(0.95);
    // It goes on to the new plane, and it ends there.
    expect(ends[0]?.[1]).toBeLessThan(0.6);
    expect(ends[3]?.[0]).toBeGreaterThan(0.8);
  });

  it('waits for the travel, and a freeze holds it', () => {
    const { state, events } = start();
    const player = state.fighters[PLAYER];
    if (!player) throw new Error('no player');
    const scene = new THREE.Scene();
    const effects = createEffects(scene, ctx);
    /** The places of the parts of the arc, or an empty text. The cues are empty, so there is no dust. */
    const shown = (): string => {
      effects.draw(state.tick);
      const places: string[] = [];
      scene.traverse((o) => {
        if (o instanceof THREE.Mesh && o.visible) places.push(`${o.position.x.toFixed(3)} ${o.position.z.toFixed(3)}`);
      });
      return places.join(', ');
    };
    effects.note(events, state, []);
    const seen = [shown()];
    const next = (moves: boolean): void => {
      state.tick++;
      if (moves) player.ticksLeft--;
      effects.note([], state, []);
      seen.push(shown());
    };
    for (let tick = 2; tick <= 6; tick++) next(true);
    expect(seen.map((s) => s !== '')).toEqual([false, false, false, true, true, true]);
    for (let i = 0; i < 30; i++) next(false);
    expect(new Set(seen.slice(5)).size).toBe(1);
    for (let tick = 7; tick <= 11; tick++) next(true);
    expect(seen.slice(-5).every((s) => s !== '')).toBe(true);
    next(true);
    expect(scene.children).toEqual([]);
  });

  it('goes away when the change ends early, in the startup and in the travel', () => {
    for (const ticksLeft of [15, 10]) {
      const { state, events, arc } = start();
      const player = state.fighters[PLAYER];
      if (!player) throw new Error('no player');
      const scene = new THREE.Scene();
      const effects = createEffects(scene, ctx);
      effects.note(events, state, []);
      state.tick += 16 - ticksLeft;
      player.ticksLeft = ticksLeft;
      expect(followChange(arc, state, ctx)).toBe(arc);
      effects.note([], state, []);
      effects.draw(state.tick);
      expect(scene.children).toHaveLength(effectAge(arc, state.tick) === null ? 0 : 1);
      state.tick++;
      player.status = 'hitstun';
      effects.note([], state, []);
      for (let i = 0; i < 12; i++) {
        effects.draw(state.tick + i);
        expect(scene.children).toEqual([]);
      }
    }
  });
});

describe('the drops and the lump of a new step of the mass', () => {
  /** The effects of one change of the mass, in a room of two fighters. */
  function change(fighter: number, stepFrom: number, stepTo: number, playerFighter = 'slime', dummyFighter = 'dummy'): Effect[] {
    const state = createGame({ seed: 1, playerFighter, dummyFighter }, ctx);
    return effectsOf([event('mass_changed', { fighter, from: 1, to: 2, cause: 'command', stepFrom, stepTo, moveId: null })], state, new Map(), ctx);
  }

  it('gives a ring of drops for a larger step, one lump for a smaller step, and nothing for the same step', () => {
    expect(change(PLAYER, 1, 2).map((e) => e.kind)).toEqual(['grown']);
    expect(change(PLAYER, 3, 2).map((e) => e.kind)).toEqual(['shed']);
    expect(change(PLAYER, 2, 2)).toEqual([]);
    // One shape has 3 bands.
    const [grown, shed] = [change(PLAYER, 1, 2)[0], change(PLAYER, 3, 2)[0]];
    if (!grown || !shed) throw new Error('no effect');
    expect(effectParts(grown, 0)).toHaveLength(3 * 11);
    for (let age = 0; age < EFFECT_TICKS.shed; age++) expect(effectParts(shed, age)).toHaveLength(3);
  });

  it('starts the drops round the body and sends them out, over the floor', () => {
    const [grown] = change(PLAYER, 1, 2);
    if (!grown?.box) throw new Error('no drops');
    const [first, later] = [bounds(effectParts(grown, 0)), bounds(effectParts(grown, 8))];
    expect(first.width).toBeGreaterThan(grown.box.w / 10000);
    expect(later.width).toBeGreaterThan(first.width);
    for (let age = 0; age < EFFECT_TICKS.grown; age++) for (const p of effectParts(grown, age)) expect(p.y).toBeGreaterThan(0);
  });

  it('drops the lump behind the body, from its top to the floor, for each facing', () => {
    for (const dir of [1, -1] as const) {
      const [shed] = change(PLAYER, 3, 2);
      if (!shed) throw new Error('no lump');
      const places = [0, 4, 8, 12].map((age) => effectParts({ ...shed, dir }, age)[0]);
      for (const p of places) expect((p?.x ?? 0) * dir).toBeLessThan(0);
      const heights = places.map((p) => p?.y ?? 0);
      expect(heights[0]).toBeGreaterThan(0.6);
      expect([...heights].sort((a, b) => b - a)).toEqual(heights);
      expect(heights.at(-1)).toBeLessThan(0.2);
    }
  });

  it('has the hue of the body: green for the slime, pink for the cat, another hue for a twin, and grey for a plain dummy', () => {
    const hueOf = (effects: readonly Effect[]): number => {
      const hsl = { h: 0, s: 0, l: 0 };
      new THREE.Color(effects[0]?.tones?.strong ?? 0).getHSL(hsl, THREE.SRGBColorSpace);
      return hsl.h * 360;
    };
    expect(hueOf(change(PLAYER, 1, 2))).toBeCloseTo(shownHue('slime', 0), -1);
    expect(hueOf(change(PLAYER, 1, 2, 'slime-cat'))).toBeCloseTo(shownHue('slime-cat', 0), -1);
    expect(hueOf(change(DUMMY, 1, 2, 'slime', 'slime'))).toBeCloseTo(shownHue('slime', 1), -1);
    expect(change(DUMMY, 1, 2, 'fox', 'slime')[0]?.tones).toEqual(STYLE_TONES.smoke);
  });
});

describe('the room in a hyper', () => {
  beforeEach(() => {
    const pen = { measureText: () => ({ width: 40 }), strokeText: () => undefined, fillText: () => undefined };
    vi.stubGlobal('window', { location: { search: '?greybox=1' }, devicePixelRatio: 1, __fb: { errors: [] } });
    vi.stubGlobal('document', { createElement: () => ({ width: 0, height: 0, getContext: () => pen }) });
  });
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  /** The flat pattern and the room: the first group of the scene. */
  function parts(view: View): { back: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>; room: THREE.Object3D } {
    const back = view.scene.children.find((o) => o.name === 'hyper back');
    const room = view.scene.children.find((o) => o instanceof THREE.Group);
    if (!back || !room) throw new Error('no pattern or no room');
    return { back: back as THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>, room };
  }

  it('stays in a hyper with the large flashes off, and the setting works at once', () => {
    const renderer = { render: () => undefined, setSize: () => undefined };
    const view = createView({} as HTMLCanvasElement, ctx, { boxes: false, renderer, look: { dot: 2, flashes: false } });
    const { back, room } = parts(view);
    const state = createGame({ seed: 1 }, ctx);
    const f = state.fighters[PLAYER];
    if (!f) throw new Error('no player');
    f.move = { moveId: 'nine-tail-flare', frame: 1, result: 'whiff', hitLog: [], landedAtFrame: 0, armorLeft: 0, buttons: [], openGroups: [] };
    const feel = createFeel(ctx, state);
    const seen = (): boolean[] => [20, 0].flatMap((freeze) => {
      state.freeze = freeze;
      view.draw(state, feel);
      return [room.visible, back.visible];
    });
    expect(seen()).toEqual([true, false, true, false]);
    view.setLook({ dot: 2, flashes: true });
    expect(seen()).toEqual([false, true, false, true]);
  });

  it('gives its place to the pattern, with the tones of the fighter that acts, and comes back', () => {
    const view = createView({} as HTMLCanvasElement, ctx, { boxes: false, renderer: { render: () => undefined, setSize: () => undefined } });
    const { back, room } = parts(view);
    const draw = (owner: number | null, dummyFighter: string, freeze: number): void => {
      const state = createGame({ seed: 1, dummyFighter }, ctx);
      const f = owner === null ? undefined : state.fighters[owner];
      if (f) f.move = { moveId: 'nine-tail-flare', frame: 1, result: 'whiff', hitLog: [], landedAtFrame: 0, armorLeft: 0, buttons: [], openGroups: [] };
      state.freeze = freeze;
      view.draw(state, createFeel(ctx, state));
      expect([room.visible, back.visible]).toEqual([owner === null, owner !== null]);
    };
    const tones = (): unknown => back.material.uniforms.tones?.value;
    const expected = (hue: number): THREE.Vector3[] => patternTones(hue).map(({ r, g, b }) => new THREE.Vector3(r, g, b));
    draw(null, 'dummy', 0);
    draw(PLAYER, 'dummy', 20);
    expect(back.material.uniforms.isRays?.value).toBe(true);
    expect(tones()).toEqual(expected(shownHue('fox', 0)));
    draw(PLAYER, 'dummy', 0);
    expect(back.material.uniforms.isRays?.value).toBe(false);
    // The second fox is blue, so its pattern is orange. Each other dummy is blue grey.
    draw(DUMMY, 'fox', 20);
    expect(tones()).toEqual(expected(shownHue('fox', 1)));
    draw(DUMMY, 'dummy', 20);
    const [, , light] = tones() as THREE.Vector3[];
    expect(light?.x).toBeGreaterThan(2 * (light?.z ?? 1));
    draw(null, 'dummy', 0);
    // The pattern is behind each other object, and it never hides one.
    expect(back.renderOrder).toBeLessThan(0);
    expect([back.material.depthTest, back.material.depthWrite, back.material.transparent]).toEqual([false, false, false]);
  });
});

describe('the devices of the tech style', () => {
  const CROWNS = ['dynamo-crown-l', 'dynamo-crown-m', 'dynamo-crown-h'] as const;
  const DROPS = ['volt-drop-l', 'volt-drop-m', 'volt-drop-h'] as const;
  const moveOf = (id: string): Move => ctx.moveById.get(id) ?? ((): never => { throw new Error(`no move ${id}`); })();
  const lengthOf = (m: Move): number => m.startup + m.active + m.recovery;

  /** A room where the player is on a frame of a move. The dummy is 0.8 m in front, on the same plane. */
  function room(id: string, frame: number, facing: 1 | -1 = 1): GameState {
    const state = createGame({ seed: 1, playerFighter: 'protogen' }, ctx);
    state.tick = 100;
    const [player, dummy] = state.fighters;
    if (!player || !dummy) throw new Error('no fighters');
    const inAir = moveOf(id).stance === 'air';
    Object.assign(player, { facing, status: 'move', grounded: !inAir, pos: { x: 60000, y: inAir ? 12000 : 0, z: 15000 } });
    player.move = { moveId: id, frame, result: 'whiff', hitLog: [], landedAtFrame: 0, armorLeft: 0, buttons: [], openGroups: [] };
    dummy.pos = { x: 60000 + facing * 8000, y: 0, z: 15000 };
    return state;
  }
  /** The device of the player and its parts of now. */
  function device(state: GameState): { effect: Effect; parts: readonly FxPart[] } | null {
    const [effect, ...others] = devicesOf(state, ctx);
    expect(others).toEqual([]);
    return effect ? { effect, parts: effectParts(effect, state.tick - effect.bornTick) } : null;
  }
  /** The white cores of the lamps. A lamp is as wide as it is high, and a line of light is not. A mirror gives a width below 0. */
  const lampsIn = (parts: readonly FxPart[]): FxPart[] => parts.filter((p) => p.color === FX_WHITE && p.outline.length === 6 && Math.abs(p.scaleX) === p.scaleY);

  /** Plays a move from its first frame. It draws each tick, and it gives the parts that are in the scene. */
  function play(id: string): { state: GameState; hitStop: number; lamps: boolean; burst: boolean; meshes: THREE.Mesh[]; frame: number; picture: string }[] {
    let state = room(id, 1);
    const scene = new THREE.Scene();
    const effects = createEffects(scene, ctx);
    let blast = Infinity;
    // The longest crown is 58 frames with four hit stops. After it, the dust of the fall ends too.
    return Array.from({ length: 200 }, () => {
      const result = step(state, [], ctx);
      state = result.state;
      effects.note(result.events, state);
      effects.draw(state.tick);
      const meshes: THREE.Mesh[] = [];
      scene.traverse((o) => {
        if (o instanceof THREE.Mesh && o.visible) meshes.push(o);
      });
      const f = state.fighters[PLAYER];
      const frame = f?.move?.frame ?? 0;
      if (frame === moveOf(id).hits.at(-1)?.fromFrame) blast = Math.min(blast, state.tick);
      const now = device(state);
      return {
        state, hitStop: f?.hitStop ?? 0, lamps: now?.effect.kind === 'lamps', burst: state.tick >= blast && state.tick < blast + EFFECT_TICKS.lamps_out, meshes, frame,
        picture: JSON.stringify(now?.parts ?? []),
      };
    });
  }

  it('shows six lamps in each ring frame of the crown, and no ring from the blast on, for both facings', () => {
    for (const id of CROWNS) {
      const m = moveOf(id);
      const blast = m.hits.at(-1)?.fromFrame ?? 0;
      const ring = m.hits.slice(0, -1);
      expect(ring.length, id).toBeGreaterThan(0);
      for (const facing of [1, -1] as const) {
        for (let frame = 1; frame <= lengthOf(m); frame++) {
          const now = device(room(id, frame, facing));
          const name = `${id} frame ${frame} facing ${facing}`;
          if (frame >= blast) expect(now, name).toBeNull();
          else expect(now?.effect.kind, name).toBe('lamps');
          if (!ring.some((h) => frame >= h.fromFrame && frame <= h.toFrame)) continue;
          const lamps = lampsIn(now?.parts ?? []);
          expect(lamps, name).toHaveLength(6);
          // The ring goes round the body: lamps on both sides, before the body and behind it.
          expect(Math.min(...lamps.map((p) => p.x)), name).toBeLessThan(-0.5);
          expect(Math.max(...lamps.map((p) => p.x)), name).toBeGreaterThan(0.5);
          expect(new Set(lamps.map((p) => p.plane)), name).toEqual(new Set(['near', 'behind']));
        }
      }
    }
  });

  it('keeps the ring in the hit box of the crown, at the height of the chest', () => {
    for (const id of CROWNS) {
      const state = room(id, moveOf(id).hits[0]?.fromFrame ?? 0);
      const player = state.fighters[PLAYER];
      const now = device(state);
      if (!player || !now) throw new Error('no ring');
      const box = placeBox(moveOf(id).hits[0]!.box, player.pos, player.facing, bodyScale(player, ctx), ctx);
      const { left, right } = bounds(now.parts);
      expect(now.effect.at.x + left * 10000).toBeGreaterThan(box.x0 - 1000);
      expect(now.effect.at.x + right * 10000).toBeLessThan(box.x1 + 1000);
      expect(now.effect.at.y / 10000).toBeGreaterThan(0.8);
      expect(now.effect.at.y / 10000).toBeLessThan(1.3);
    }
  });

  it('turns the ring faster after each hit window, and the other way for the other facing', () => {
    const fx = (dir: 1 | -1): StyleFx => ({ kind: 'lamps', dir, tones: tonesIn(DEVICE_LOOKS['dynamo-crown-h']), r: 0.83, hits: [13, 18, 23] });
    /** The angle of the first lamp in the flat ring, for the facing to the right. */
    const angle = (age: number): number => {
      const [lamp] = lampsIn(styleParts(fx(1), age));
      return Math.atan2((lamp?.y ?? 0) / 0.26, lamp?.x ?? 0);
    };
    const turn = (from: number): number => (angle(from + 2) - angle(from) + 2 * Math.PI) % (2 * Math.PI);
    const turns = [8, 14, 20, 24].map(turn);
    turns.slice(1).forEach((now, i) => expect(now).toBeGreaterThan(1.2 * (turns[i] ?? Infinity)));
    const xs = (dir: 1 | -1): number[] => lampsIn(styleParts(fx(dir), 14)).map((p) => p.x);
    xs(-1).forEach((x, i) => expect(x).toBeCloseTo(-(xs(1)[i] ?? NaN)));
  });

  it('draws the ring flat in a played crown, a hit stop holds it, and the lamps burst one time on the first frame of the blast', () => {
    for (const id of CROWNS) {
      const ticks = play(id);
      const blast = moveOf(id).hits.at(-1)?.fromFrame ?? 0;
      let held = 0;
      ticks.forEach(({ state, hitStop, lamps, burst, meshes, frame, picture }, i) => {
        expect(lamps, `${id} frame ${frame}`).toBe(frame > 0 && frame < blast);
        if (lamps || burst) {
          expect(meshes.length).toBeGreaterThan(0);
          for (const { material } of meshes) expectOk((material as THREE.Material).opacity === 1 && (material as THREE.Material).blending === THREE.NoBlending, () => `${id} ${state.tick}: a part is transparent`);
        }
        const before = ticks[i - 1];
        if (!lamps || !before || before.frame !== frame) return;
        held++;
        expect(hitStop + before.hitStop, `${id} frame ${frame}`).toBeGreaterThan(0);
        expect(picture).toBe(before.picture);
      });
      expect(held, id).toBeGreaterThan(0);
      // The effects end: the scene is empty at the end.
      expect(ticks.at(-1)?.meshes.length, id).toBe(0);
    }
    // With no target, only the burst of the lamps is in the scene after the ring.
    const state = room('dynamo-crown-l', 14);
    const [, dummy] = state.fighters;
    if (!dummy) throw new Error('no dummy');
    dummy.pos.x += 40000;
    const scene = new THREE.Scene();
    const effects = createEffects(scene, ctx);
    let now = state;
    const counts = Array.from({ length: 14 }, () => {
      effects.note([], now);
      effects.draw(now.tick);
      const seen = [now.fighters[PLAYER]?.move?.frame, scene.children.length];
      now = step(now, [], ctx).state;
      return seen;
    });
    // The burst lives for 10 ticks from frame 15.
    expect(counts.map(([, n]) => n)).toEqual([1, ...Array.from({ length: 10 }, () => 1), 0, 0, 0]);
    expect(counts.slice(0, 2).map(([frame]) => frame)).toEqual([14, 15]);
  });

  it('opens two doors at the start place of the drop, before its first active frame, and they go away', () => {
    for (const id of DROPS) {
      const m = moveOf(id);
      const shot = m.projectile;
      if (!shot) throw new Error('no shot');
      for (const facing of [1, -1] as const) {
        const seen = Array.from({ length: m.startup + m.active + (m.airRecovery ?? 0) }, (_, i) => {
          const state = room(id, i + 1, facing);
          const now = device(state);
          if (now) {
            const { x0, x1 } = { x0: bounds(now.parts).left, x1: bounds(now.parts).right };
            expect(now.effect).toMatchObject({ kind: 'shutters', at: { x: 60000 + facing * shot.offset.x, y: 12000 + shot.offset.y } });
            expect(x0 + x1, `${id} ${i + 1}: one door on each side`).toBeCloseTo(0);
          }
          return now !== null;
        });
        expect(seen[0]).toBe(false);
        expect(seen[m.startup - 1], 'the doors open before the shot').toBe(true);
        expect(seen[m.startup], 'the first active frame').toBe(true);
        expect(seen.at(-1)).toBe(false);
      }
      // After a landing, there is no shot from the feet.
      const landed = room(id, m.startup);
      Object.assign(landed.fighters[PLAYER] ?? {}, { grounded: true });
      expect(device(landed)).toBeNull();
    }
  });

  it('takes a device away at once when a hit ends the move', () => {
    for (const [id, frame] of [['dynamo-crown-h', 15], ['volt-drop-m', 10]] as const) {
      const state = room(id, frame);
      const scene = new THREE.Scene();
      const effects = createEffects(scene, ctx);
      effects.note([], state);
      effects.draw(state.tick);
      expect(scene.children, id).toHaveLength(1);
      Object.assign(state.fighters[PLAYER] ?? {}, { move: null, status: 'hitstun', ticksLeft: 20 });
      state.tick++;
      effects.note([], state);
      effects.draw(state.tick);
      expect(scene.children, id).toEqual([]);
    }
  });

  it('gives no device to a move with no row', () => {
    for (const id of ['glint-bolt-l', 'beacon-pillar-m', 'jab']) expect(devicesOf(room(id, 5), ctx), id).toEqual([]);
    for (const id of Object.keys(DEVICE_LOOKS)) expect(ctx.moveById.has(id), id).toBe(true);
  });
});

describe('the drawn effects', () => {
  const visible = (scene: THREE.Scene): THREE.Mesh[] => {
    const meshes: THREE.Mesh[] = [];
    scene.traverse((o) => {
      if (o instanceof THREE.Mesh && o.visible) meshes.push(o);
    });
    return meshes;
  };

  /** The events that start an effect of each kind. */
  const at = { x: 60000, y: 0, z: 15000 };
  const mine = (name: GameEvent['name'], more: Record<string, unknown> = {}): GameEvent => event(name, { fighter: PLAYER, target: DUMMY, owner: PLAYER, ...more });
  const armored = (armorLeft: number): GameEvent =>
    event('hit', { attacker: DUMMY, target: PLAYER, moveId: 'jab', damage: 30, hitStop: 9, armor: 'move', armorLeft });
  const SETS: readonly (readonly GameEvent[])[] = [
    [blow('hit')], [blow('guarded')], [mine('landed')], [armored(1)], [armored(0)],
    [mine('move_started', { moveId: 'eventide-step-l', cancelOf: null })],
    [mine('warped', { moveId: 'eventide-step-h', from: at, to: { ...at, y: 17000 } })],
    [mine('dash_started', { back: false, air: true })], [mine('air_dash_ended', { reason: 'time' })],
    ...['whetted-fang-l', 'burner-lift-l', 'sheepskin-l'].flatMap((moveId) => [[mine('buff_started', { moveId })], [mine('buff_ended', { moveId, reason: 'time' })]]),
    [event('drained', { attacker: PLAYER, target: DUMMY, moveId: 'hunger-lunge-m', health: 15, meter: 200 })],
    [mine('projectile_spawned', { id: 1, moveId: 'glint-bolt-l' }), mine('projectile_ended', { id: 1, reason: 'wall' })],
    [mine('move_active', { moveId: 'beacon-pillar-l', frame: 13 })],
    [mine('launched', { vx: 0, vy: 900 })], [mine('knocked_down')],
    [mine('beam_started', { id: 1, moveId: 'nine-tail-flare' })], [mine('freeze_started', { moveId: 'nine-tail-flare', ticks: 30 })],
    [mine('plane_change_started', { from: 1, to: 2 })],
    [mine('freeze_started', { moveId: 'moonless-hour', ticks: 45 })],
    [mine('move_active', { moveId: 'summit-collapse-2', frame: 1 })],
    [event('grab_connected', { attacker: PLAYER, target: DUMMY, moveId: 'moonless-hour', hide: false, holdTicks: 66 })],
    ...['low', 'over'].map((level) => [event('guard_failed', { attacker: PLAYER, target: DUMMY, moveId: 'shin-kick', level })]),
    [mine('mass_changed', { from: 1, to: 2, cause: 'feed', stepFrom: 1, stepTo: 2 })],
    [mine('mass_changed', { from: 2, to: 1, cause: 'knockdown', stepFrom: 2, stepTo: 1 })],
    [mine('shot_fired', { moveId: 'both-barrels', hit: 0, direction: 'forward', box: { x0: 62000, x1: 76000, y0: 10000, y1: 14500, z0: 14000, z1: 16000 } })],
    [mine('form_started', { moveId: 'both-barrels', form: 'fold', ticks: 30 })],
  ];

  it('draws each part with its full color on each tick, for each kind of effect: no part is transparent', () => {
    const seen = new Set<string>();
    for (const events of SETS) {
      const state = game();
      const scene = new THREE.Scene();
      const effects = createEffects(scene, ctx);
      const cues = feelCues(events, state, new Map(), ctx);
      const made = [...dustOf(cues), ...effectsOf(events, state, new Map(), ctx, cues)];
      for (const { kind } of made) seen.add(kind);
      effects.note(events, state);
      // The arc of a plane change starts after its dust, so an effect can have its first tick later.
      const life = Math.max(...made.map((e) => e.bornTick - state.tick + (e.ticks ?? EFFECT_TICKS[e.kind])));
      for (let age = 0; age < life; age++) {
        effects.draw(state.tick + age);
        const meshes = visible(scene);
        const parts = made.flatMap((e) => effectParts(e, state.tick + age - e.bornTick));
        expect(parts.length).toBeGreaterThan(0);
        expect(meshes).toHaveLength(parts.length);
        meshes.forEach((mesh, i) => {
          const material = mesh.material as THREE.MeshBasicMaterial;
          const name = (): string => `${made.map((e) => e.kind).join(', ')}, age ${age}, part ${i}`;
          expectOk(material.opacity === 1 && material.blending === THREE.NoBlending, () => `${name()} is transparent`);
          expectOk(material.color.getHex() === parts[i]?.color, () => `${name()} has the color ${material.color.getHexString()}`);
          expectOk(mesh.geometry.getAttribute('position').count === parts[i]?.outline.length, () => `${name()} has another outline`);
        });
      }
      effects.draw(state.tick + life);
      expect(scene.children).toEqual([]);
    }
    // The shock comes from a later hit window and not from an event. `shell-hyper-looks.test.ts` draws it in a played hyper.
    // The devices come from the state of a move, and the burst of the lamps from a later hit window. Their own tests above draw them.
    expect([...seen, 'shock', 'lamps', 'lamps_out', 'shutters'].sort()).toEqual(Object.keys(EFFECT_TICKS).sort());
  });

  it('lays the parts on the floor flat, and keeps the parts behind a body before the wall', () => {
    const group = new THREE.Group();
    const paint = createPainter();
    paint(group, fxParts('dust', cueOf('dust'), 4).slice(0, 1).flatMap((p) => [{ ...p, plane: 'floor' as const, y: 0.5 }, { ...p, plane: 'behind' as const }]), -0.1);
    const [floor, behind] = group.children;
    if (!floor || !behind) throw new Error('no meshes');
    group.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(floor);
    expect(box.max.y - box.min.y).toBeCloseTo(0);
    expect(floor.position.z).toBeCloseTo(-0.5);
    expect(behind.position.z).toBeGreaterThan(-0.1);
  });

  it('puts the spark away from an attacker on the right side too', () => {
    const state = game();
    const [player, dummy] = state.fighters;
    if (!player || !dummy) throw new Error('no fighters');
    player.pos = { x: 70000, y: 0, z: 15000 };
    dummy.pos = { x: 61000, y: 0, z: 15000 };
    player.facing = -1;
    const scene = new THREE.Scene();
    const effects = createEffects(scene, ctx);
    effects.note([blow('hit')], state);
    effects.draw(state.tick + 4);
    const [spark] = scene.children;
    if (!spark) throw new Error('no spark');
    const box = new THREE.Box3().setFromObject(spark);
    expect(spark.position.x - box.min.x).toBeGreaterThan(1.3 * (box.max.x - spark.position.x));
    expect(box.max.y - box.min.y).toBeGreaterThan(2 * SPARK_SIZES.heavy.radius - 0.01);
  });
});
