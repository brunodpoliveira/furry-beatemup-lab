// The marks of a low hit and of an overhead (src/shell/look/levels.ts), their drawings (src/shell/look/fx-shapes.ts), and how
// src/shell/effects.ts shows them and the word of a guard that failed.

import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import {
  BUTTON_ORDER, createGame, DUMMY, hashState, hurtBox, PLAYER, planeZ, step,
  type Command, type FighterState, type GameEvent, type GameState, type Sign, type StepContext,
} from '../src/core/index.ts';
import type { Button } from '../src/content/schema.ts';
import { createEffects, type Effects } from '../src/shell/effects.ts';
import { CAMERA_FOV, createFeel, feelCues } from '../src/shell/feel.ts';
import { FX_WHITE, LEVEL_TONES, LEVEL_WORDS, levelMarkParts, type FxPart } from '../src/shell/look/fx-shapes.ts';
import { levelMarks, markOf, standTop, type LevelMark, type MarkLevel } from '../src/shell/look/levels.ts';
import { seriesBundle, testBundle, testHit, testMove } from './helpers/bundle.ts';
import { loadContext } from './helpers/context.ts';
import { corners, flashPart } from './helpers/flash-limit.ts';
import { makeContext } from '../src/core/index.ts';

const ctx = loadContext();
const { moves } = ctx.content;
const LEVELS: readonly MarkLevel[] = ['low', 'over'];
const LIFE = 20;

function fighterOf(state: GameState, id = PLAYER): FighterState {
  const f = state.fighters[id];
  if (!f) throw new Error('no fighter');
  return f;
}

/** A state with the player on one frame of a move. */
function playing(moveId: string, frame: number, change: Partial<FighterState> = {}, context = ctx): GameState {
  const state = createGame({ seed: 1 }, context);
  const move = context.moveById.get(moveId);
  if (!move) throw new Error(`no move ${moveId}`);
  Object.assign(fighterOf(state), {
    status: 'move', grounded: move.stance !== 'air',
    move: { moveId, frame, result: 'whiff', hitLog: [], landedAtFrame: 0, armorLeft: 0, buttons: [], openGroups: [] },
    ...change,
  });
  return state;
}

/** A room that plays the core and the effects, one tick after the other. */
class Room {
  state: GameState;
  events: readonly GameEvent[] = [];
  readonly scene = new THREE.Scene();
  readonly effects: Effects;
  constructor(readonly context: StepContext = ctx, gap = 9000) {
    this.state = createGame({ seed: 1 }, context);
    fighterOf(this.state).pos.x = fighterOf(this.state, DUMMY).pos.x - gap;
    this.effects = createEffects(this.scene, context);
  }
  tick(...commands: Command[]): void {
    const result = step(this.state, commands, this.context);
    this.state = result.state;
    this.events = result.events;
    this.effects.note(result.events, this.state);
    this.effects.draw(this.state.tick);
  }
  hold(x: Sign, z: Sign, ...buttons: Button[]): void {
    this.tick({ kind: 'input', fighter: PLAYER, x, z, buttons: buttons.reduce((m, b) => m | (1 << BUTTON_ORDER.indexOf(b)), 0) });
  }
  until(name: GameEvent['name'], cap = 120): void {
    for (let i = 0; i < cap; i++) {
      this.tick();
      if (this.events.some((e) => e.name === name)) return;
    }
    throw new Error(`no ${name}`);
  }
  get marks(): readonly LevelMark[] {
    return levelMarks(this.state, this.context);
  }
  /** The groups in the scene that show the strong tone of a level. */
  shown(level: MarkLevel): THREE.Object3D[] {
    return this.scene.children.filter((group) => group.children.some((o) =>
      o instanceof THREE.Mesh && o.visible && (o.material as THREE.MeshBasicMaterial).color.getHex() === LEVEL_TONES[level].strong));
  }
}

const sizeOf = (parts: readonly FxPart[]): { wide: number; high: number } => {
  const all = parts.flatMap(corners);
  const [xs, ys] = [all.map(([x]) => x), all.map(([, y]) => y)];
  return { wide: Math.max(...xs) - Math.min(...xs), high: Math.max(...ys) - Math.min(...ys) };
};

describe('the mark of a move, from its data', () => {
  it('is low for each move with a low hit, over for each move with an overhead, and none for each other move', () => {
    for (const move of moves) {
      const levels = [...move.hits, ...(move.projectile ? [move.projectile.hit] : []), ...(move.beam ? [move.beam.hit] : [])].map((h) => h.level);
      expect(markOf(move), move.id).toBe(levels.find((l) => l === 'low' || l === 'over') ?? null);
    }
    expect(['tail-sweep', 'shin-kick', 'creeping-fault-l', 'jab', 'fox-fire-l', 'scruff-toss'].map((id) => markOf(ctx.moveById.get(id) ?? testMove())))
      .toEqual(['low', 'low', 'low', null, null, null]);
  });

  it('is over for each air normal of each style', () => {
    const air = moves.filter((m) => m.stance === 'air' && m.group === 'normal');
    expect(air.length).toBeGreaterThan(ctx.content.styles.length);
    expect(air.filter((m) => markOf(m) !== 'over').map((m) => m.id)).toEqual([]);
  });

  it('reads each hit of the move, not only the first one', () => {
    expect(markOf(testMove({ hits: [testHit(), testHit({ level: 'low' })] }))).toBe('low');
    expect(markOf(testMove({ hits: [testHit({ level: 'high' }), testHit({ level: 'over' })] }))).toBe('over');
  });
});

describe('the time and the place of a mark', () => {
  const sweep = ctx.moveById.get('tail-sweep');
  if (!sweep) throw new Error('no sweep');
  const last = sweep.startup + sweep.active;

  it('shows from the first startup frame to the last active frame', () => {
    const shown = Array.from({ length: last + sweep.recovery + 1 }, (_, frame) => frame).filter((frame) => levelMarks(playing(sweep.id, frame), ctx).length > 0);
    expect(shown).toEqual(Array.from({ length: last }, (_, i) => i + 1));
    expect(levelMarks(createGame({ seed: 1 }, ctx), ctx)).toEqual([]);
    expect(levelMarks(playing('jab', 1), ctx)).toEqual([]);
  });

  it('shows for the dummy too, one mark for each fighter', () => {
    const state = playing(sweep.id, 3);
    Object.assign(fighterOf(state, DUMMY), { status: 'move', move: structuredClone(fighterOf(state).move) });
    expect(levelMarks(state, ctx).map((m) => m.fighter)).toEqual([PLAYER, DUMMY]);
  });

  it.each([1, -1] as const)('puts the low mark on the floor before the feet, for the facing %i', (facing) => {
    for (const { id: playerFighter } of ctx.content.fighters) {
      const state = createGame({ seed: 1, playerFighter }, ctx);
      const f = fighterOf(state);
      Object.assign(f, { facing, status: 'move', move: fighterOf(playing(sweep.id, 2)).move });
      const [mark] = levelMarks(state, ctx);
      expect(mark).toMatchObject({ level: 'low', dir: facing, at: { y: 0, z: f.pos.z } });
      const front = hurtBox(f, ctx).x1 - f.pos.x;
      const ahead = ((mark?.at.x ?? 0) - f.pos.x) * facing;
      // The mark is 0.5 m long, so its near end is before the body.
      expect(ahead - 2500, playerFighter).toBeGreaterThan(front);
      expect(ahead - 2500, playerFighter).toBeLessThan(front + 1500);
    }
  });

  it('puts the overhead mark over the head, and it goes along with a body in the air', () => {
    const at = (y: number): LevelMark | undefined => levelMarks(playing('drop-kick', 2, { pos: { x: 50000, y, z: planeZ(2, ctx) } }), ctx)[0];
    const state = playing('drop-kick', 2);
    const top = standTop(fighterOf(state), ctx) - fighterOf(state).pos.y;
    expect(at(8000)).toMatchObject({ level: 'over', at: { x: 50000, z: planeZ(2, ctx) } });
    expect((at(12000)?.at.y ?? 0) - (at(8000)?.at.y ?? 0)).toBe(4000);
    // The point of the wedge is over the body.
    const low = Math.min(...levelMarkParts('over', 1, 0, LIFE).flatMap(corners).map(([, y]) => y));
    expect((at(8000)?.at.y ?? 0) / 10000 + low).toBeGreaterThan((8000 + top) / 10000);
  });

  it('ends with a landing before the last active frame', () => {
    expect(levelMarks(playing('drop-kick', 11), ctx)).toHaveLength(1);
    expect(levelMarks(playing('drop-kick', 11, { grounded: true }), ctx)).toEqual([]);
  });

  it('waits for the first frame of a part of a series', () => {
    const series = makeContext(seriesBundle((m) => (m.id === 's-chop-2' ? { ...m, hits: m.hits.map((h) => ({ ...h, level: 'low' })) } : m)));
    expect([0, 1].map((frame) => levelMarks(playing('s-chop-2', frame, {}, series), series).length)).toEqual([0, 1]);
  });
});

describe('the drawings of a mark', () => {
  const outer = (level: MarkLevel, dir: 1 | -1 = 1): readonly (readonly [number, number])[] =>
    corners(levelMarkParts(level, dir, 0, LIFE).find((p) => p.color === LEVEL_TONES[level].strong) as FxPart);

  it('has three tones in full bands and is 0.5 m wide', () => {
    for (const level of LEVELS) {
      const parts = levelMarkParts(level, 1, 0, LIFE);
      expect(parts.map((p) => p.color)).toEqual([LEVEL_TONES[level].strong, LEVEL_TONES[level].light, FX_WHITE]);
      expect(sizeOf(parts).wide).toBeCloseTo(0.5);
      expect(parts.map((p) => p.layer)).toEqual([...parts.map((p) => p.layer)].sort((a, b) => a - b));
    }
  });

  it('changes on each second tick, keeps its width, and ends small, for an even and for an odd life', () => {
    for (const level of LEVELS) {
      for (const life of [7, 8, 15, LIFE]) {
        for (let age = 0; age < life; age += 2) {
          const parts = levelMarkParts(level, 1, age, life);
          expect(parts).toHaveLength(3);
          if (age + 1 < life) expect(levelMarkParts(level, 1, age + 1, life)).toEqual(parts);
          expect(levelMarkParts(level, 1, age + 2, life)).not.toEqual(parts);
        }
        const wide = Array.from({ length: life }, (_, age) => sizeOf(levelMarkParts(level, 1, age, life)).wide);
        expect(wide.filter((w) => Math.abs(w - 0.5) < 1e-9).length).toBeGreaterThanOrEqual(life - 4);
        expect(wide.at(-1)).toBeLessThan(0.2);
        expect(levelMarkParts(level, 1, -1, life)).toEqual([]);
        expect(levelMarkParts(level, 1, life, life)).toEqual([]);
      }
    }
  });

  it('gives the two marks another place and another form, not only another tone', () => {
    expect(levelMarkParts('low', 1, 0, LIFE).every((p) => p.plane === 'floor')).toBe(true);
    expect(levelMarkParts('over', 1, 0, LIFE).every((p) => p.plane === 'over')).toBe(true);
    // The low mark has a notch, so it has one corner more.
    expect([outer('low').length, outer('over').length]).toEqual([4, 3]);
    // The low one points at the facing: one corner is the farthest one there. The other one has its one lowest corner in the middle.
    for (const dir of [1, -1] as const) {
      const tips = outer('low', dir).filter(([x]) => Math.abs(x * dir - 0.25) < 1e-9);
      expect(tips).toHaveLength(1);
      expect(tips[0]?.[1]).toBeCloseTo(0);
      const down = [...outer('over', dir)].sort((a, b) => a[1] - b[1]);
      expect(down[0]?.[0]).toBeCloseTo(0);
      expect(down[1]?.[1]).toBeCloseTo(down[2]?.[1] ?? NaN);
    }
  });

  it('gives the low mark cold tones and the overhead mark warm tones', () => {
    const [red, blue] = [(c: number): number => c >> 16, (c: number): number => c & 255];
    for (const c of [LEVEL_TONES.low.light, LEVEL_TONES.low.strong]) expect(blue(c)).toBeGreaterThan(2 * red(c));
    for (const c of [LEVEL_TONES.over.light, LEVEL_TONES.over.strong]) expect(red(c)).toBeGreaterThan(2 * blue(c));
  });
});

describe('the limit of the marks (rule L17)', () => {
  /** The parts of each mark of a state, in metres from the middle of the 4:3 picture, and the height of the picture there. */
  function inPicture(state: GameState): { marks: FxPart[][]; height: number } {
    const { eye, look } = createFeel(ctx, state).camera();
    const camera = new THREE.PerspectiveCamera(CAMERA_FOV, 4 / 3, 0.1, 200);
    camera.position.set(eye.x, eye.y, eye.z);
    camera.lookAt(look.x, look.y, look.z);
    camera.updateMatrixWorld(true);
    const height = 2 * camera.position.distanceTo(new THREE.Vector3(look.x, look.y, look.z)) * Math.tan((CAMERA_FOV * Math.PI) / 360);
    const marks = levelMarks(state, ctx).map(({ level, dir, age, life, at }) => levelMarkParts(level, dir, age, life).map((p) => {
      const outline = corners(p).map(([x, y]) => {
        const place = p.plane === 'floor' ? new THREE.Vector3(x, 0, -y) : new THREE.Vector3(x, y, 0);
        const { x: px, y: py } = place.add(new THREE.Vector3(at.x, at.y, at.z).divideScalar(10000)).project(camera);
        return [(px * height * camera.aspect) / 2, (py * height) / 2] as const;
      });
      return { ...p, outline, x: 0, y: 0, z: 0, turn: 0, scaleX: 1, scaleY: 1 };
    }));
    return { marks, height };
  }
  const areaOf = (points: readonly (readonly [number, number])[]): number => Math.abs(points.reduce((sum, [x, y], i) => {
    const [nx, ny] = points[(i + 1) % points.length] ?? [0, 0];
    return sum + x * ny - nx * y;
  }, 0)) / 2;

  it('covers less than 1 percent of the picture, on each plane', () => {
    for (const plane of [0, 1, 2]) {
      for (const [id, y] of [['tail-sweep', 0], ['drop-kick', 9000]] as const) {
        const state = playing(id, 1, { pos: { x: 55000, y, z: planeZ(plane, ctx) } });
        const { marks: [mark], height } = inPicture(state);
        const part = areaOf(mark?.[0]?.outline ?? []) / (height ** 2 * (4 / 3));
        expect(part, `${id} ${plane}`).toBeGreaterThan(0.0005);
        expect(part, `${id} ${plane}`).toBeLessThan(0.01);
      }
    }
  });

  it('gives no cue for a large flash and no flicker, for 6 marks in 60 ticks', () => {
    for (const id of ['tail-sweep', 'drop-kick']) {
      const pictures: FxPart[][] = [];
      let height = 1;
      for (let tick = 0; tick < 60; tick++) {
        const state = playing(id, (tick % 10) + 1);
        state.tick = 100 + tick;
        const events: GameEvent[] = tick % 10 === 0 ? [{ time: state.tick - 1, name: 'move_started', detail: { fighter: PLAYER, moveId: id, cancelOf: null } }] : [];
        expect(feelCues(events, state, new Map(), ctx)).toEqual([]);
        const seen = inPicture(state);
        height = seen.height;
        pictures.push(seen.marks.flat());
      }
      expect(pictures.every((p) => p.length === 3)).toBe(true);
      expect(flashPart(pictures, { height, perSecond: 60 })).toBeLessThan(0.01);
    }
  });
});

describe('the marks in a real game', () => {
  it('shows the low mark on each startup and active tick of a sweep, and the hit stop holds it', () => {
    const room = new Room();
    room.hold(1, 0);
    room.hold(1, 0, 'hk');
    const frames: number[] = [];
    let held = 0;
    for (let i = 0; i < 90; i++) {
      const { move, hitStop } = fighterOf(room.state);
      const isShown = room.shown('low').length > 0;
      const on = move?.moveId === 'tail-sweep' && move.frame <= 15;
      expect(isShown, `tick ${i}`).toBe(on);
      if (on) frames.push(move.frame);
      if (on && hitStop > 0) held++;
      room.tick();
    }
    expect(new Set(frames)).toEqual(new Set(Array.from({ length: 15 }, (_, i) => i + 1)));
    expect(held).toBeGreaterThan(5);
    expect(room.scene.children).toEqual([]);
  });

  it('shows the overhead mark for an air normal, over a fighter that moves, and removes it', () => {
    const room = new Room(ctx, 30000);
    room.hold(0, -1);
    for (let i = 0; i < 8; i++) room.tick();
    room.hold(0, 0, 'hk');
    room.until('move_active');
    const [group] = room.shown('over');
    const mark = room.marks[0];
    expect(mark?.level).toBe('over');
    expect(group?.position.y).toBeCloseTo((mark?.at.y ?? 0) / 10000);
    const before = group?.position.y;
    room.tick();
    expect(room.shown('over')[0]).toBe(group);
    expect(group?.position.y).not.toBe(before);
    room.until('landed');
    expect(room.shown('over')).toEqual([]);
  });

  it('never changes the state', () => {
    const state = playing('tail-sweep', 4);
    const hash = hashState(state);
    const effects = createEffects(new THREE.Scene(), ctx);
    effects.note([], state, []);
    effects.draw(state.tick);
    expect(hashState(state)).toBe(hash);
  });
});

describe('the word of a guard that failed', () => {
  /** The number of ticks that show the word of a level, from the tick of the event. */
  function wordTicks(room: Room, level: MarkLevel): number {
    let ticks = 0;
    // The attacker can show the mark of its move too. The word has more parts than a mark.
    const isWord = (): boolean => room.shown(level).some((g) => g.children.length > 3);
    while (isWord() && ticks < 100) {
      ticks++;
      room.tick();
    }
    return ticks;
  }

  it('is LOW for a low hit on a stand guard, for 30 ticks over the target', () => {
    expect(LEVEL_WORDS).toEqual({ low: 'LOW', over: 'OVERHEAD' });
    const room = new Room();
    room.tick({ kind: 'set-dummy-mode', mode: 'guard-all' });
    room.tick();
    room.hold(0, 0, 'lk');
    room.until('guard_failed');
    const word = room.shown('low').find((g) => g.children.length > 3);
    expect(word?.position.y).toBeGreaterThan(standTop(fighterOf(room.state, DUMMY), ctx) / 10000);
    const from = fighterOf(room.state, DUMMY).pos.x;
    for (let i = 0; i < 20; i++) room.tick();
    // The push of the hit moves the target, and the word goes along.
    expect(fighterOf(room.state, DUMMY).pos.x).not.toBe(from);
    expect(word?.position.x).toBeCloseTo(fighterOf(room.state, DUMMY).pos.x / 10000);
    expect(20 + wordTicks(room, 'low')).toBe(30);
  });

  it('is OVERHEAD for an overhead on a crouch guard, for 30 ticks', () => {
    const over = makeContext(testBundle({ moves: [testMove({ hits: [testHit({ level: 'over' })] })] }));
    const room = new Room(over, 6000);
    room.tick({ kind: 'set-dummy-mode', mode: 'guard-all' });
    room.tick({ kind: 'set-dummy-height', height: 'crouch' });
    room.tick();
    room.hold(0, 0, 'lp');
    room.until('guard_failed');
    expect(room.events.filter((e) => e.name === 'guard_failed').map((e) => e.detail.level)).toEqual(['over']);
    expect(wordTicks(room, 'over')).toBe(30);
  });

  it('shows one word for each body: a new one replaces the old one', () => {
    const scene = new THREE.Scene();
    const effects = createEffects(scene, ctx);
    const state = createGame({ seed: 1 }, ctx);
    const fail = (target: number, level: MarkLevel): GameEvent => ({ time: state.tick, name: 'guard_failed', detail: { attacker: 1 - target, target, moveId: 'shin-kick', level } });
    const count = (...events: GameEvent[]): number => {
      state.tick++;
      effects.note(events, state, []);
      effects.draw(state.tick);
      return scene.children.length;
    };
    expect([count(fail(DUMMY, 'low')), count(fail(DUMMY, 'over')), count(fail(PLAYER, 'low')), count()]).toEqual([1, 1, 2, 2]);
  });
});
