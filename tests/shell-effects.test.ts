// The flat shapes of each effect (src/shell/look/fx-shapes.ts), and how `effects.ts` draws them.

import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { STRENGTHS, type Strength } from '../src/content/schema.ts';
import { bodyScale, createGame, DUMMY, placeBox, PLAYER, type GameEvent, type GameState } from '../src/core/index.ts';
import { beamLook, CHURCH_MOVES, shotLook, STRIKE_LOOKS } from '../src/shell/anim/shot-looks.ts';
import { createEffects, createPainter, dustOf, EFFECT_TICKS, effectParts, effectsOf } from '../src/shell/effects.ts';
import { CAMERA_FOV, createFeel, feelCues, type FeelCue } from '../src/shell/feel.ts';
import {
  DUST_TONES, FX_TICKS, FX_WHITE, fxParts, fxSize, GUARD_TONES, SPARK_SIZES, SPARK_TONES, STRIKE_END_TICKS, STYLE_TICKS, styleParts,
  type FxCue, type FxKind, type FxPart, type StyleFx,
} from '../src/shell/look/fx-shapes.ts';
import { loadContext } from '../tools/content.ts';

const ctx = loadContext();
const KINDS: readonly FxKind[] = ['hit', 'guarded', 'dust'];
const SEEDS = Array.from({ length: 10 }, (_, i) => 100 + i);

function cueOf(kind: FxKind, more: Partial<FxCue> = {}): FxCue {
  return { kind: kind === 'dust' ? 'land' : kind === 'hit' ? 'hit' : 'guard', tick: 100, fighter: DUMMY, dir: 1, strength: 'heavy', repeat: false, ...more };
}

/** The corners of a part after its scale, its turn and its place. */
function corners(p: FxPart): (readonly [number, number])[] {
  const [c, s] = [Math.cos(p.turn), Math.sin(p.turn)];
  return p.outline.map(([x, y]) => {
    const [sx, sy] = [x * p.scaleX, y * p.scaleY];
    return [p.x + sx * c - sy * s, p.y + sx * s + sy * c] as const;
  });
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
        expect(fxParts(kind, cueOf(kind), age + 1)).toEqual(parts);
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
  // The lowest and the highest hit box of a beam that a body does not draw.
  ...[0.4, 1.2].map((h) => ({ kind: 'beam_started', dir: 1, tones: beamLook('nine-tail-flare-l').tones, h }) as const),
];
const nameOf = (fx: StyleFx): string => JSON.stringify(fx);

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
        expect(styleParts(fx, age + 1)).toEqual(parts);
        expect(styleParts(fx, age + 2), `${nameOf(fx)} ${age}`).not.toEqual(parts);
      }
      expect(styleParts(fx, -1)).toEqual([]);
      expect(styleParts(fx, life)).toEqual([]);
    }
  });

  it('has a white core over a light tone over a strong tone in each drawing', () => {
    for (const fx of STYLES) {
      for (let age = 0; age < STYLE_TICKS[fx.kind]; age += 2) {
        const parts = styleParts(fx, age);
        // Two parts with one outline and one place are bands of one shape.
        const bandsOf = (p: FxPart): FxPart[] => parts.filter((q) => q.outline === p.outline && q.x === p.x && q.y === p.y && q.turn === p.turn);
        const cores = parts.filter((p) => p.color === FX_WHITE && bandsOf(p).length === 3);
        if (fx.kind !== 'launched') expect(cores.length, `${nameOf(fx)} ${age}`).toBeGreaterThan(0);
        for (const core of cores) {
          const row = bandsOf(core).sort((a, b) => a.layer - b.layer);
          expect(row.at(-1)).toBe(core);
          expect(area(core)).toBeLessThan(area(row[1] ?? core));
          expect(area(row[1] ?? core)).toBeLessThan(area(row[0] ?? core));
        }
        expect(parts.some((p) => p.color === FX_WHITE)).toBe(true);
      }
    }
  });

  it('ends small. Only the pool before a warp stays open, and the next effect closes it from the same size', () => {
    for (const fx of STYLES) {
      const sizes = Array.from({ length: STYLE_TICKS[fx.kind] }, (_, age) => allArea(styleParts(fx, age)));
      if (fx.kind !== 'warp_sink') expect(sizes.at(-1), nameOf(fx)).toBeLessThan(0.12 * Math.max(...sizes));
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
  const beams = ctx.content.moves.filter((m) => m.beam);
  /** A room where the target is so near that it stands behind the near side of the beam. `near` is that side, in metres. */
  function room(facing: 1 | -1, moveId: string): { state: GameState; near: number } {
    const state = game();
    const [player, dummy] = state.fighters;
    const beam = ctx.moveById.get(moveId)?.beam;
    if (!player || !dummy || !beam) throw new Error('no fighters or no beam');
    player.pos = { x: 60000, y: 0, z: 15000 };
    player.facing = facing;
    dummy.pos = { x: 60000 + facing * 5000, y: 0, z: 15000 };
    const box = placeBox(beam.box, player.pos, facing, bodyScale(player, ctx));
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
          expect((burst.at.x / 10000 + part.x - near) * facing, `${id} ${age}`).toBeGreaterThan(0);
          for (const [x] of corners(part)) expect((burst.at.x / 10000 + x - near) * facing, `${id} ${age}`).toBeGreaterThanOrEqual(-1e-9);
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
    const id = 'nine-tail-flare-l';
    const { state, near } = room(facing, id);
    const at = (moveId: string, s = state): number => (effectsOf([blow('hit', moveId)], s, new Map(), ctx)[0]?.at.x ?? 0) / 10000;
    expect((at(id) - near) * facing).toBeCloseTo(SPARK_SIZES.hyper.radius);
    // A strike keeps its place, and so does a beam on a far target.
    expect((at('jab') - near) * facing).toBeLessThan(0);
    const [, dummy] = state.fighters;
    if (!dummy) throw new Error('no dummy');
    dummy.pos.x = 60000 + facing * 30000;
    expect(at(id)).toBeCloseTo(6 + facing * 2.75);
  });
});

describe('the flash limit (rule L17)', () => {
  /**
   * WCAG 2.3.1 counts a flash only when it is larger than one quarter of a field of 341 x 256 pixels, on a screen of 1024 x 768.
   * That is 2.8 percent of the picture. The picture of the cabinet is 4 wide and 3 high.
   */
  const SMALL_PART = (341 * 256) / 4 / (1024 * 768);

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
    const picture = pictureHeight() ** 2 * (4 / 3);
    const step = 0.1;
    /** The part of the picture that changes more than 3 times, by effect. */
    const flickers = new Map<string, number>();
    const light = (color: number): number => {
      const { r, g, b } = new THREE.Color(color);
      return 0.2126 * r + 0.7152 * g + 0.0722 * b;
    };
    const inside = (points: readonly (readonly [number, number])[], x: number, y: number): boolean => {
      let odd = false;
      points.forEach(([x0, y0], i) => {
        const [x1, y1] = points[(i + 1) % points.length] ?? [0, 0];
        if (y0 > y !== y1 > y && x < x0 + ((y - y0) / (y1 - y0)) * (x1 - x0)) odd = !odd;
      });
      return odd;
    };
    for (const fx of STYLES) {
      const drawings = Array.from({ length: STYLE_TICKS[fx.kind] / 2 }, (_, d) =>
        [...styleParts(fx, 2 * d)].sort((a, b) => b.layer - a.layer).map((p) => ({ tone: light(p.color), points: corners(p), box: bounds([p]), low: Math.min(...corners(p).map(([, y]) => y)) })));
      let flicker = 0;
      for (let x = -2.6; x <= 2.6; x += step) {
        for (let y = -2.6; y <= 2.9; y += step) {
          // The room behind the effect is dark. A change of 0.1 or more in the luminance counts (WCAG 2.3.1).
          let [last, way, changes] = [0, 0, 0];
          for (const parts of drawings) {
            const tone = parts.find(({ points, box, low }) => x >= box.left && x <= box.right && y >= low && y <= low + box.height && inside(points, x, y))?.tone ?? 0;
            if (Math.abs(tone - last) < 0.1) continue;
            const now = Math.sign(tone - last);
            if (now !== way) changes++;
            [last, way] = [tone, now];
          }
          if (changes > 3) flicker += step * step;
        }
      }
      flickers.set(nameOf(fx), flicker / picture);
    }
    expect([...flickers].filter(([, part]) => part >= SMALL_PART)).toEqual([]);
  });

  it('gives a beam that hits each 3 ticks one white drawing', () => {
    let recent: FeelCue[] = [];
    let white = 0;
    for (let tick = 100; tick < 160; tick += 3) {
      const [cue] = feelCues([blow('hit', 'nine-tail-flare-l')], game(tick), new Map(), ctx, recent);
      if (!cue) throw new Error('no cue');
      recent = [...recent, cue];
      if (fxParts('hit', cue, 0).every((p) => p.color === FX_WHITE)) white++;
    }
    expect(recent).toHaveLength(20);
    expect(white).toBe(1);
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
    [mine('beam_started', { id: 1, moveId: 'nine-tail-flare-l' })], [mine('freeze_started', { moveId: 'nine-tail-flare-l', ticks: 30 })],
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
      const life = Math.max(...made.map((e) => e.ticks ?? EFFECT_TICKS[e.kind]));
      for (let age = 0; age < life; age++) {
        effects.draw(state.tick + age);
        const meshes = visible(scene);
        const parts = made.flatMap((e) => effectParts(e, age));
        expect(parts.length).toBeGreaterThan(0);
        expect(meshes).toHaveLength(parts.length);
        meshes.forEach((mesh, i) => {
          const material = mesh.material as THREE.MeshBasicMaterial;
          expect(material.opacity).toBe(1);
          expect(material.blending).toBe(THREE.NoBlending);
          expect(material.color.getHex()).toBe(parts[i]?.color);
          expect(mesh.geometry.getAttribute('position').count).toBe(parts[i]?.outline.length);
        });
      }
      effects.draw(state.tick + life);
      expect(scene.children).toEqual([]);
    }
    expect([...seen].sort()).toEqual(Object.keys(EFFECT_TICKS).sort());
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
