// The poses of the style `beamtech` on the body of its fighter, against the boxes and the flight of the core (task 0613).
// `shell-anim.test.ts` checks the clips and the frame map of every style.
import { describe, expect, it } from 'vitest';
import type { Move } from '../src/content/schema.ts';
import { flightOf } from '../src/core/buff.ts';
import {
  bodyScale, createGame, DUMMY, PLAYER, step, type Command, type FighterState, type GameState,
} from '../src/core/index.ts';
import { motionFrame, moveFrame, poseOf } from '../src/shell/anim/animate.ts';
import { BEAMTECH_MOVE_CLIPS } from '../src/shell/anim/beamtech-moves.ts';
import { PLAIN_MOVE } from '../src/shell/anim/plain-move.ts';
import { AIR_DASH, FLIGHT, STATUS_CLIPS } from '../src/shell/anim/statuses.ts';
import { buttonBit } from '../src/shell/input.ts';
import type { Sample } from '../src/shell/rig/sampler.ts';
import type { Joint } from '../src/shell/rig/skeleton.ts';
import { loadContext } from './helpers/context.ts';

const ctx = loadContext();
const M = 1 / 10000;
/** The metres of the model for one metre of the skeleton. The model of this fighter is 1.7 m high with its ears. */
const MODEL = 0.916;
const NEAR = 0.1;
/** A hit box can go farther than the body. Then the part that hits is at this distance or more. */
const REACH = 0.9;
/** No pose moves the body farther than this from the place of the fighter in the core, in metres. */
const DRIFT_MAX = 0.4;
/** The ticks of the pull and the push at the end of the hold of the throw. */
const PUSH_TICKS = 5;

const LIMBS: readonly Joint[] = ['handEndL', 'handEndR', 'forearmL', 'forearmR', 'shinL', 'shinR', 'footL', 'footR', 'toeL', 'toeR'];
const HANDS = ['handEndL', 'handEndR'] as const;

const styleOf = ctx.content.styles.find((s) => s.id === ctx.fighterById.get('protogen')?.styleId);
const MOVES: readonly Move[] = (styleOf?.moves ?? []).map((id) => {
  const move = ctx.moveById.get(id);
  if (!move) throw new Error(`no move ${id}`);
  return move;
});
const moveById = (id: string): Move => MOVES.find((m) => m.id === id) ?? ((): never => { throw new Error(`no move ${id}`); })();
const range = (from: number, to: number): number[] => Array.from({ length: to - from + 1 }, (_, i) => from + i);

const newGame = (): GameState => createGame({ seed: 1, playerFighter: 'protogen' }, ctx);
function pair(state: GameState): [FighterState, FighterState] {
  const [player, dummy] = [state.fighters[PLAYER], state.fighters[DUMMY]];
  if (!player || !dummy) throw new Error('no fighters');
  return [player, dummy];
}
const [base] = pair(newGame());

const activeMove = (move: Move, frame: number): FighterState['move'] => ({ moveId: move.id, frame, result: 'whiff', hitLog: [], landedAtFrame: 0, armorLeft: 0, buttons: [], openGroups: [] });

/** The fighter on a frame of a move. It is in the air when the move needs it. */
function inMove(move: Move, frame: number): FighterState {
  const air = move.stance === 'air' || move.selfMotion.some((s) => s.vy > 0 && frame >= s.fromFrame);
  return { ...base, status: 'move', grounded: !air, pos: { x: 0, y: air ? 9000 : 0, z: 0 }, move: activeMove(move, frame) };
}

const stand = poseOf(base, ctx);
const originX = (stand.pos.footL.x + stand.pos.footR.x) / 2;
const floor = Math.min(stand.pos.toeL.y, stand.pos.toeR.y);
/** The place of a joint in metres from `pos`. x goes along the facing. */
const placeOf = (s: Sample, j: Joint): { x: number; y: number } => ({ x: (s.pos[j].x - originX) * MODEL, y: (s.pos[j].y - floor) * MODEL });
/** The largest distance of a joint between two poses, in metres. The tail lags, so it does not count. */
const gap = (a: Sample, b: Sample): number => Math.max(...(Object.keys(a.pos) as Joint[]).filter((j) => !j.startsWith('tail'))
  .map((j) => Math.hypot(a.pos[j].x - b.pos[j].x, a.pos[j].y - b.pos[j].y, a.pos[j].z - b.pos[j].z)));

type Stick = -1 | 0 | 1;
const input = (x: Stick, z: Stick, buttons = 0): Command => ({ kind: 'input', fighter: PLAYER, x, z, buttons });

describe('the poses of the beamtech style', () => {
  it('have a clip for each record of the style: no record uses the plain move pose', () => {
    const news = ['dynamo-crown', 'volt-drop'].flatMap((id) => ['l', 'm', 'h'].map((x) => `${id}-${x}`));
    expect(MOVES.map((m) => m.id)).toEqual(expect.arrayContaining(news));
    for (const m of MOVES) {
      const clip = BEAMTECH_MOVE_CLIPS[m.id];
      expect(clip, m.id).toBeDefined();
      expect(clip, m.id).not.toBe(PLAIN_MOVE);
      for (const frame of [1, m.startup + 1]) {
        const own = moveFrame(inMove(m, frame), m);
        expect(own, m.id).not.toBeNull();
        expect(motionFrame(inMove(m, frame), ctx).motion, m.id).toBe(own?.motion);
      }
    }
  });

  it('put a limb in the hit box of each strike on each active frame', () => {
    const scale = (bodyScale(base, ctx) / 1000) * M;
    const misses: string[] = [];
    let checked = 0;
    // Beacon pillar hits at a distance from the body. It has a test of its own.
    for (const m of MOVES.filter((x) => !x.id.startsWith('beacon-pillar'))) {
      for (const { fromFrame, toFrame, box } of m.hits) {
        const [x0, x1, y0, y1] = [box.x * scale, (box.x + box.w) * scale, box.y * scale, (box.y + box.h) * scale];
        for (const frame of range(fromFrame, toFrame)) {
          checked++;
          const s = poseOf(inMove(m, frame), ctx);
          const near = LIMBS.map((j) => placeOf(s, j)).filter((p) => p.x > x0 - NEAR && p.x < x1 + NEAR && p.y > y0 - NEAR && p.y < y1 + NEAR);
          // On the first frame, it is in the far half of the box, or near to that half.
          const reach = frame === fromFrame ? Math.min((x0 + x1) / 2, REACH) - NEAR : x0 - NEAR;
          if (!near.some((p) => p.x > reach)) misses.push(`${m.id} frame ${frame}: ${near.map((p) => `${p.x.toFixed(2)},${p.y.toFixed(2)}`).join(' ')}`);
        }
      }
    }
    expect(misses).toEqual([]);
    expect(checked).toBeGreaterThan(60);
  });

  it('put a paw flat on the floor in front of the body while the column of light stands', () => {
    for (const id of ['beacon-pillar-l', 'beacon-pillar-m', 'beacon-pillar-h']) {
      const m = moveById(id);
      for (const frame of range(m.startup + 1, m.startup + m.active)) {
        const hand = placeOf(poseOf(inMove(m, frame), ctx), 'handEndR');
        expect(hand.y, `${id} frame ${frame}`).toBeLessThan(0.1);
        expect(hand.x, `${id} frame ${frame}`).toBeGreaterThan(0.35);
      }
    }
  });

  it('put a paw where each bolt starts, on the ground and in the air, and a foot where each drop starts', () => {
    const shots = MOVES.filter((m) => m.projectile);
    const isDrop = (m: Move): boolean => m.id.startsWith('volt-drop');
    expect([shots.filter((m) => !isDrop(m)).length, shots.filter(isDrop).length]).toEqual([6, 3]);
    for (const m of shots) {
      const at = { x: (m.projectile?.offset.x ?? 0) * M, y: (m.projectile?.offset.y ?? 0) * M };
      const s = poseOf(inMove(m, m.startup + 1), ctx);
      const from = isDrop(m) ? (['footL', 'footR'] as const) : HANDS;
      const far = Math.min(...from.map((j) => placeOf(s, j)).map((p) => Math.hypot(p.x - at.x, p.y - at.y)));
      expect(far, `${m.id}: ${from.map((j) => JSON.stringify(placeOf(s, j))).join(' ')}`).toBeLessThan(0.15);
    }
  });

  it('open both arms to the two sides on each hit of the crown, with the feet on the floor', () => {
    for (const id of ['dynamo-crown-l', 'dynamo-crown-m', 'dynamo-crown-h']) {
      const m = moveById(id);
      for (const { fromFrame } of m.hits) {
        const s = poseOf(inMove(m, fromFrame), ctx);
        expect(placeOf(s, 'handEndL').x, `${id} frame ${fromFrame}`).toBeGreaterThan(0.3);
        expect(placeOf(s, 'handEndR').x, `${id} frame ${fromFrame}`).toBeLessThan(-0.3);
        expect(Math.min(placeOf(s, 'toeL').y, placeOf(s, 'toeR').y), `${id} frame ${fromFrame}`).toBeLessThan(0.05);
      }
    }
  });

  it('keep both paws at the start of each beam, for all its frames', () => {
    // The sweep has one arm, and the ring comes from the whole body. They have tests of their own.
    const beams = MOVES.filter((m) => m.beam && !m.id.startsWith('raster-sweep') && m.id !== 'flashover-ring');
    // Three strengths of the lance, and hyper 1.
    expect(beams.length).toBe(4);
    expect(MOVES.filter((m) => m.beam)).toHaveLength(8);
    for (const m of beams) {
      const box = m.beam?.box;
      if (!box) throw new Error('no box');
      for (const frame of range(m.startup + 1, m.startup + m.active)) {
        const s = poseOf(inMove(m, frame), ctx);
        for (const j of HANDS) {
          const p = placeOf(s, j);
          expect(Math.abs(p.x - box.x * M), `${m.id} frame ${frame} ${j}`).toBeLessThan(0.3);
          expect(p.y, `${m.id} frame ${frame} ${j}`).toBeGreaterThan(box.y * M);
          expect(p.y, `${m.id} frame ${frame} ${j}`).toBeLessThan((box.y + box.h) * M);
        }
      }
    }
  });

  it('keep the front paw at the start of each beam of the sweep, and the paw goes up from beam to beam', () => {
    const heights = ['raster-sweep', 'raster-sweep-2', 'raster-sweep-3'].map((id) => {
      const m = moveById(id);
      const box = m.beam?.box;
      if (!box) throw new Error('no box');
      const paws = range(m.startup + 1, m.startup + m.active).map((frame) => placeOf(poseOf(inMove(m, frame), ctx), 'handEndL'));
      for (const p of paws) {
        expect(Math.abs(p.x - box.x * M), id).toBeLessThan(0.3);
        expect(p.y, id).toBeGreaterThan(box.y * M);
        expect(p.y, id).toBeLessThan((box.y + box.h) * M);
      }
      return paws.map((p) => p.y);
    });
    heights.slice(1).forEach((h, i) => expect(Math.min(...h)).toBeGreaterThan(Math.max(...(heights[i] ?? [])) + 0.15));
  });

  it('go from one beam of the sweep to the next with no jump of the pose', () => {
    for (const [from, to] of [['raster-sweep', 'raster-sweep-2'], ['raster-sweep-2', 'raster-sweep-3']] as const) {
      const m = moveById(from);
      const last = poseOf(inMove(m, m.startup + m.active + m.recovery - 1), ctx);
      expect(gap(last, poseOf(inMove(moveById(to), 1), ctx)), to).toBeLessThan(0.35);
    }
  });

  it('open the body to both sides, off the floor, while the ring burns', () => {
    const m = moveById('flashover-ring');
    for (const frame of range(m.startup + 1, m.startup + m.active)) {
      const s = poseOf(inMove(m, frame), ctx);
      const xs = LIMBS.map((j) => placeOf(s, j).x);
      expect(Math.max(...xs), `frame ${frame}`).toBeGreaterThan(0.4);
      expect(Math.min(...xs), `frame ${frame}`).toBeLessThan(-0.4);
      expect(Math.min(placeOf(s, 'toeL').y, placeOf(s, 'toeR').y), `frame ${frame}`).toBeGreaterThan(0.1);
    }
  });

  it('keep the body within 0.4 m of the place of the fighter on each frame', () => {
    for (const m of MOVES) {
      for (const frame of range(1, m.startup + m.active + m.recovery)) {
        expect(Math.abs(placeOf(poseOf(inMove(m, frame), ctx), 'hips').x), `${m.id} frame ${frame}`).toBeLessThan(DRIFT_MAX);
      }
    }
  });

  it('are back in the pose of the fall when an air recovery ends', () => {
    const recovers = MOVES.filter((m) => m.airRecovery !== undefined);
    // Six normals, three bolts and three drops.
    expect(recovers.length).toBe(12);
    const falling = poseOf({ ...base, status: 'air', grounded: false, pos: { x: 0, y: 9000, z: 0 }, vel: { x: 0, y: -100, z: 0 } }, ctx);
    for (const m of recovers) expect(gap(poseOf(inMove(m, m.startup + m.active + (m.airRecovery ?? 0)), ctx), falling), m.id).toBeLessThan(0.15);
  });
});

describe('the flight', () => {
  const RISE: readonly Command[] = [input(1, 0), input(0, 1), input(1, 1), input(1, 1, buttonBit('mk')), input(0, 0)];
  /** Plays Burner lift with real inputs, then the stick for each tick. Gives the state of the player on each tick. */
  function fly(ticks: number, stick: (tick: number) => Command = () => input(0, 0)): FighterState[] {
    let state = newGame();
    return range(1, ticks).map((tick) => {
      state = step(state, [RISE[tick - 1] ?? stick(tick)], ctx).state;
      return pair(state)[0];
    });
  }
  const free = (states: readonly FighterState[]): FighterState[] => states.filter((f) => f.status === 'air' && flightOf(f, ctx));
  const shows = (f: FighterState): unknown => motionFrame(f, ctx).motion;

  it('starts from the last pose of the lift with no jump of the pose', () => {
    const states = fly(60);
    const first = states.findIndex((f) => f.status === 'air' && flightOf(f, ctx));
    const [last, flying] = [states[first - 1], states[first]];
    if (!last || !flying) throw new Error('no flight');
    expect(last.move?.moveId).toBe('burner-lift-m');
    expect(shows(flying)).toBe(FLIGHT.still.level.motion);
    expect(gap(poseOf(last, ctx), poseOf(flying, ctx))).toBeLessThan(0.1);
  });

  it('leaves the floor with no jump of the hips from one tick to the next', () => {
    const lift = fly(60).filter((f) => f.move?.moveId === 'burner-lift-m');
    expect(lift.length).toBeGreaterThan(15);
    const heights = lift.map((f) => placeOf(poseOf(f, ctx), 'hips').y + f.pos.y * M);
    heights.slice(1).forEach((y, i) => expect(Math.abs(y - (heights[i] ?? Infinity)), `frame ${i + 2}`).toBeLessThan(0.16));
  });

  it('lifts the feet off the floor before the flight starts, for each strength', () => {
    for (const id of ['burner-lift-l', 'burner-lift-m', 'burner-lift-h']) {
      const m = moveById(id);
      const f = { ...inMove(m, m.startup + 1), pos: { x: 0, y: 2900, z: 0 } };
      const s = poseOf(f, ctx);
      expect(Math.min(...(['toeL', 'toeR'] as const).map((j) => placeOf(s, j).y)) + f.pos.y * M, id).toBeGreaterThan(0.05);
    }
  });

  it('has a pose for each way that the stick moves the fighter, with real inputs', () => {
    const ways = [
      [0, 0, 'still', 'level'], [1, 0, 'ahead', 'level'], [0, -1, 'still', 'up'], [0, 1, 'still', 'down'], [1, -1, 'ahead', 'up'], [1, 1, 'ahead', 'down'],
    ] as const;
    for (const [x, z, along, height] of ways) {
      const f = free(fly(30, () => input(x, z))).at(-1);
      expect(f && shows(f), `${along} ${height}`).toBe(FLIGHT[along][height].motion);
    }
  });

  it('shows the flight back when the fighter moves away from its facing, for both facings', () => {
    const f = free(fly(30)).at(-1);
    if (!f) throw new Error('no flight');
    for (const facing of [1, -1] as const) {
      expect(shows({ ...f, facing, vel: { x: -420 * facing, y: 0, z: 0 } })).toBe(FLIGHT.back.level.motion);
      expect(shows({ ...f, facing, vel: { x: 420 * facing, y: 320, z: 0 } })).toBe(FLIGHT.ahead.up.motion);
    }
  });

  it('leans into the motion, and the legs trail behind it', () => {
    const lean = (along: keyof typeof FLIGHT): { head: number; feet: number } => {
      const f = free(fly(30)).at(-1);
      if (!f) throw new Error('no flight');
      const s = poseOf({ ...f, vel: { x: { ahead: 420, still: 0, back: -420 }[along], y: 0, z: 0 } }, ctx);
      return { head: s.pos.head.x - s.pos.hips.x, feet: (s.pos.footL.x + s.pos.footR.x) / 2 - s.pos.hips.x };
    };
    expect(lean('ahead').head).toBeGreaterThan(lean('still').head + 0.15);
    expect(lean('ahead').feet).toBeLessThan(lean('still').feet - 0.2);
    expect(lean('back').head).toBeLessThan(lean('still').head - 0.1);
    expect(lean('back').feet).toBeGreaterThan(lean('still').feet + 0.15);
  });

  it('ends in the pose of the fall, and an air dash in the flight shows the air dash', () => {
    const states = fly(240);
    const end = states.findIndex((f, i) => i > 20 && !flightOf(f, ctx));
    const after = states[end];
    const before = states[end - 1];
    if (!after || !before) throw new Error('the flight does not end');
    expect(shows(after)).toBe(STATUS_CLIPS.air.motion);
    expect(gap(poseOf(before, ctx), poseOf(after, ctx))).toBeLessThan(0.45);
    expect(shows({ ...before, airDashTicks: 5, vel: { x: 950, y: 0, z: 0 } })).toBe(AIR_DASH.motion);
  });
});

describe('the throw', () => {
  it('keeps both paws at the held target, where the core puts it, until the push', () => {
    const m = moveById('static-hurl');
    const holdTicks = m.grab?.holdTicks ?? 0;
    let state = newGame();
    const [player, dummy] = pair(state);
    dummy.pos.x = player.pos.x + 6000;
    let held = 0;
    for (const tick of range(1, 60)) {
      state = step(state, [input(0, 0, tick === 1 ? buttonBit('lp') | buttonBit('lk') : 0)], ctx).state;
      const [attacker, target] = pair(state);
      if (target.status !== 'thrown') continue;
      held++;
      if (held > holdTicks - PUSH_TICKS) continue;
      const s = poseOf(attacker, ctx);
      for (const j of HANDS) {
        const hand = placeOf(s, j);
        expect(Math.abs(hand.x - (target.pos.x - attacker.pos.x) * attacker.facing * M), `tick ${tick} ${j}`).toBeLessThan(0.3);
        expect(hand.y - (target.pos.y - attacker.pos.y) * M, `tick ${tick} ${j}`).toBeGreaterThan(0.9);
      }
    }
    expect(held).toBeGreaterThanOrEqual(holdTicks);
  });
});
