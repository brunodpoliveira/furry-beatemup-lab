// The feel cues, the shakes, the flash and the camera (src/shell/feel.ts). All of it is pure.

import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { STRENGTHS } from '../src/content/schema.ts';
import { createGame, DUMMY, hashState, PLAYER, step, type GameEvent, type GameState } from '../src/core/index.ts';
import { findScenario, runScenario } from '../src/drivers/index.ts';
import { dustOf, effectsOf } from '../src/shell/effects.ts';
import {
  bodyFeel, CAMERA_FOV, CAMERA_STEP, createFeel, feelCues, FLINCH_TICKS, hitPower, MAX_SHAKE_TICKS, nearBy, shakeAt, shakeSize, shakeTicks,
  trackProjectiles, type CameraPose, type CueKind, type FeelCue,
} from '../src/shell/feel.ts';
import { loadContext } from '../tools/content.ts';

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
const HYPER = one([hit('nine-tail-flare-l', 22)]);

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
      if ((t - 100) % 3 === 0) live = [...live, ...cuesOf([hit('nine-tail-flare-l', 6, 16)], game(t), live)];
      white.push(bodyFeel(live, DUMMY, t).flash !== null);
    }
    expect(white.filter(Boolean).length).toBeLessThanOrEqual(5 * 4);
    expect(white.slice(4, 12).some(Boolean)).toBe(false);
    expect(live[0]?.repeat).toBe(false);
    expect(live.slice(1).every((c) => c.repeat)).toBe(true);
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

function play(percent: number): Shown[] {
  let state = createGame({ seed: 1 }, ctx);
  const feel = createFeel(ctx, state, percent);
  const shown: Shown[] = [{ state, events: [], camera: feel.camera() }];
  for (let i = 0; i < scenario.ticks; i++) {
    const result = step(state, inputs.get(state.tick) ?? [], ctx);
    state = result.state;
    feel.note(result.events, state);
    shown.push({ state, events: result.events, camera: feel.camera() });
  }
  return shown;
}

const normal = play(100);
const strong = play(200);
const calm = play(0);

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

  it('is nearer in the freeze of a hyper, and back at its old distance later', () => {
    const at = normal.findIndex((s) => s.events.some((e) => e.name === 'freeze_started'));
    const far = (run: Shown[], i: number): number => (run[i]?.camera.eye.z ?? 0) - (run[i]?.camera.look.z ?? 0);
    expect(far(normal, at + 24)).toBeLessThan(far(calm, at + 24) - 0.6);
    expect(far(normal, at + 80)).toBeCloseTo(far(calm, at + 80), 1);
  });

  it('has no shake 20 ticks after the last hit', () => {
    let quiet = 0;
    normal.forEach((s, i) => {
      quiet = isBlow(s) ? 0 : quiet + 1;
      if (quiet >= MAX_SHAKE_TICKS && !isReset(s)) expect(s.camera.look.x).toBeCloseTo(calm[i]?.camera.look.x ?? 0, 9);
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
