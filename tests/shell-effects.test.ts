// The spark of a hit, the mark of a guard and the dust (src/shell/look/fx-shapes.ts), and how `effects.ts` draws them.

import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { STRENGTHS, type Strength } from '../src/content/schema.ts';
import { createGame, DUMMY, PLAYER, type GameEvent, type GameState } from '../src/core/index.ts';
import { createEffects, EFFECT_TICKS } from '../src/shell/effects.ts';
import { CAMERA_FOV, createFeel, feelCues, type FeelCue } from '../src/shell/feel.ts';
import {
  DUST_TONES, FX_TICKS, FX_WHITE, fxParts, fxSize, GUARD_TONES, SPARK_SIZES, SPARK_TONES, type FxCue, type FxKind, type FxPart,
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

  it('draws each part with its full color on each tick: no part is transparent', () => {
    for (const [kind, name, detail] of [['hit', 'hit'], ['guarded', 'guarded'], ['dust', 'landed', { fighter: PLAYER }]] as const) {
      const state = game();
      const scene = new THREE.Scene();
      const effects = createEffects(scene, ctx);
      const events = [name === 'landed' ? event(name, detail) : blow(name)];
      const [cue] = feelCues(events, state, new Map(), ctx);
      if (!cue) throw new Error('no cue');
      effects.note(events, state);
      for (let age = 0; age < FX_TICKS[kind]; age++) {
        effects.draw(state.tick + age);
        const meshes = visible(scene);
        const parts = fxParts(kind, cue, age);
        expect(meshes).toHaveLength(parts.length);
        meshes.forEach((mesh, i) => {
          const material = mesh.material as THREE.MeshBasicMaterial;
          expect(material.opacity).toBe(1);
          expect(material.blending).toBe(THREE.NoBlending);
          expect(material.color.getHex()).toBe(parts[i]?.color);
          expect(mesh.geometry.getAttribute('position').count).toBe(parts[i]?.outline.length);
        });
      }
      effects.draw(state.tick + FX_TICKS[kind]);
      expect(scene.children).toEqual([]);
    }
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
