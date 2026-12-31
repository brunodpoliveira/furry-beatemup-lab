// The poses of the style `gunslinger` on the body of its fighter, against the boxes, the shots and the forms of the core (task 0765).
// `shell-anim.test.ts` checks the clips and the frame map of every style.
import { describe, expect, it } from 'vitest';
import type { Move } from '../src/content/schema.ts';
import { createGame, DUMMY, PLAYER, step, type Command, type FighterState, type GameState } from '../src/core/index.ts';
import { motionFrame, poseOf } from '../src/shell/anim/animate.ts';
import { GUNSLINGER_FORMS } from '../src/shell/anim/gunslinger-moves.ts';
import { buttonBit } from '../src/shell/input.ts';
import { rotate } from '../src/shell/rig/math.ts';
import type { Sample } from '../src/shell/rig/sampler.ts';
import type { Joint } from '../src/shell/rig/skeleton.ts';
import { loadContext } from './helpers/context.ts';

const ctx = loadContext();
const M = 1 / 10000;
/** The metres of the model for one metre of the skeleton. The model of this fighter is 1.7 m high with its ears. */
const MODEL = 0.924;
const NEAR = 0.1;
/** A hit box can go farther than the body. Then the part that hits is at this distance or more. */
const REACH = 0.9;
/** The most that the firing hand is away from the box of its shot, in metres (the design, section 7.1). */
const HAND_MAX = 0.25;
/** The least part of the forearm that goes in the direction of the shot: 1 is the exact direction. */
const BARREL_MIN = 0.95;
/** No pose moves the body farther than this from the place of the fighter in the core, in metres. */
const DRIFT_MAX = 0.4;
/** The ticks of the push at the end of the hold of a grab. */
const PUSH_TICKS = 4;

const LIMBS: readonly Joint[] = ['handEndL', 'handEndR', 'forearmL', 'forearmR', 'shinL', 'shinR', 'footL', 'footR', 'toeL', 'toeR'];
const SIDES = ['L', 'R'] as const;

const style = ctx.content.styles.find((s) => s.id === ctx.fighterById.get('hare')?.styleId);
const forms = style?.forms ?? [];
const MOVES: readonly Move[] = (style?.moves ?? []).map((id) => {
  const move = ctx.moveById.get(id);
  if (!move) throw new Error(`no move ${id}`);
  return move;
});
const moveById = (id: string): Move => MOVES.find((m) => m.id === id) ?? ((): never => { throw new Error(`no move ${id}`); })();
const range = (from: number, to: number): number[] => Array.from({ length: to - from + 1 }, (_, i) => from + i);
const plainEnd = (m: Move): number => m.startup + m.active + m.recovery;

const newGame = (): GameState => createGame({ seed: 1, playerFighter: 'hare' }, ctx);
function pair(state: GameState): [FighterState, FighterState] {
  const [player, dummy] = [state.fighters[PLAYER], state.fighters[DUMMY]];
  if (!player || !dummy) throw new Error('no fighters');
  return [player, dummy];
}
const [base] = pair(newGame());

/** The fighter on a frame of a move. `form` is the place of the form in the list of the style, or -1. */
function inMove(move: Move, frame: number, form = -1): FighterState {
  const air = move.stance === 'air';
  return {
    ...base, status: 'move', grounded: !air, pos: { x: 0, y: air ? 9000 : 0, z: 0 }, form,
    move: { moveId: move.id, frame, result: 'whiff', hitLog: [], landedAtFrame: 0, armorLeft: 0, buttons: [], openGroups: [] },
  };
}
/** The fighter on a tick of the hold of a move that waits for it. */
function inHold(move: Move, tick: number): FighterState {
  const f = inMove(move, move.startup + move.active);
  return { ...f, move: f.move && { ...f.move, result: 'hit' }, waitTicks: (move.grab?.holdTicks ?? 0) + 1 - tick };
}

const stand = poseOf(base, ctx);
const originX = (stand.pos.footL.x + stand.pos.footR.x) / 2;
const floor = Math.min(stand.pos.toeL.y, stand.pos.toeR.y);
interface Place { readonly x: number; readonly y: number }
/** The place of a joint in metres from `pos`. x goes along the facing. */
const placeOf = (s: Sample, j: Joint): Place => ({ x: (s.pos[j].x - originX) * MODEL, y: (s.pos[j].y - floor) * MODEL });
const distance = (s: Sample, a: Joint, b: Joint): number => MODEL * Math.hypot(s.pos[a].x - s.pos[b].x, s.pos[a].y - s.pos[b].y, s.pos[a].z - s.pos[b].z);
/** The largest distance of a joint between two poses, in metres. The tail lags, so it does not count. */
const gap = (a: Sample, b: Sample): number => Math.max(...(Object.keys(a.pos) as Joint[]).filter((j) => !j.startsWith('tail'))
  .map((j) => Math.hypot(a.pos[j].x - b.pos[j].x, a.pos[j].y - b.pos[j].y, a.pos[j].z - b.pos[j].z)));

const edges = ({ x, y, w, h }: { x: number; y: number; w: number; h: number }): { x0: number; x1: number; y0: number; y1: number } =>
  ({ x0: x * M, x1: (x + w) * M, y0: y * M, y1: (y + h) * M });
const away = (v: number, low: number, high: number): number => Math.max(low - v, v - high, 0);
/** The way of the barrel for each direction of a shot. */
const WAYS = { forward: [1, 0], back: [-1, 0], up: [0, 1], down: [0, -1] } as const;

/** The hands of a pose, with the distance to a box and the part of the forearm that goes in the direction of the shot. */
function guns(s: Sample, box: Parameters<typeof edges>[0], way: keyof typeof WAYS): { far: number; aim: number; off: number }[] {
  const { x0, x1, y0, y1 } = edges(box);
  return SIDES.map((side) => {
    const hand = placeOf(s, `handEnd${side}`);
    const [from, to] = [s.pos[`forearm${side}`], s.pos[`hand${side}`]];
    const length = Math.hypot(to.x - from.x, to.y - from.y, to.z - from.z);
    const [dx, dy] = WAYS[way];
    return {
      far: Math.hypot(away(hand.x, x0, x1), away(hand.y, y0, y1)), off: away(hand.y, y0, y1),
      aim: ((to.x - from.x) * dx + (to.y - from.y) * dy) / length,
    };
  });
}
const SHOTS = MOVES.flatMap((m) => m.hits.flatMap((hit, i) => (hit.shot ? [{ m, hit, i, way: hit.shot }] : [])));

describe('the shots of the gunslinger', () => {
  it('are the shots of the design: 17 moves with 28 windows', () => {
    expect(new Set(SHOTS.map(({ m }) => m.id)).size).toBe(17);
    expect(SHOTS).toHaveLength(28);
  });

  it('have the firing hand at the box on the first frame, and the barrel in the direction of the shot', () => {
    const misses = SHOTS.filter(({ m, hit, way }) => !guns(poseOf(inMove(m, hit.fromFrame), ctx), hit.box, way)
      .some((g) => g.far <= HAND_MAX && g.off < 0.03 && g.aim > BARREL_MIN))
      .map(({ m, hit, i, way }) => `${m.id} ${i} ${way} ${JSON.stringify(guns(poseOf(inMove(m, hit.fromFrame), ctx), hit.box, way).map((g) => Object.values(g).map((v) => v.toFixed(2))))}`);
    expect(misses).toEqual([]);
  });

  it('come from the two hands together where the two pistols fire as one', () => {
    for (const [id, window] of [['both-barrels', 0], ['rafter-shot', 0], ['closing-time', 2], ['powder-reel', 7]] as const) {
      const hit = moveById(id).hits[window];
      if (!hit?.shot) throw new Error(`no shot ${id}`);
      for (const g of guns(poseOf(inMove(moveById(id), hit.fromFrame), ctx), hit.box, hit.shot)) {
        expect(g.far, id).toBeLessThanOrEqual(HAND_MAX);
        expect(g.aim, id).toBeGreaterThan(0.9);
      }
    }
  });
});

describe('the strikes and the body of the gunslinger', () => {
  it('put a limb in the hit box of each strike on each active frame, and on each hit of the hold', () => {
    const misses: string[] = [];
    let checked = 0;
    for (const m of MOVES) {
      for (const { fromFrame, toFrame, box, shot } of m.hits) {
        if (shot) continue;
        const { x0, x1, y0, y1 } = edges(box);
        const check = (f: FighterState, reach: number, what: string): void => {
          checked++;
          const s = poseOf(f, ctx);
          const near = LIMBS.map((j) => placeOf(s, j)).filter((p) => p.x > x0 - NEAR && p.x < x1 + NEAR && p.y > y0 - NEAR && p.y < y1 + NEAR);
          if (!near.some((p) => p.x > reach)) misses.push(`${m.id} ${what}: ${near.map((p) => `${p.x.toFixed(2)},${p.y.toFixed(2)}`).join(' ')}`);
        };
        // On the first frame, it is in the far half of the box, or near to that half.
        for (const frame of range(fromFrame, toFrame)) check(inMove(m, frame), frame === fromFrame ? Math.min((x0 + x1) / 2, REACH) - NEAR : x0 - NEAR, `frame ${frame}`);
      }
    }
    expect(misses).toEqual([]);
    expect(checked).toBeGreaterThan(70);
  });

  it('put a hand or a foot at the target on each hit of the hold of Brass hail', () => {
    const m = moveById('brass-hail');
    const { count = 0, firstTick = 0, gapTicks = 0 } = m.grab?.holdHits ?? {};
    expect(count).toBe(6);
    for (const i of range(0, count - 1)) {
      const s = poseOf(inHold(m, firstTick + i * gapTicks), ctx);
      const far = Math.min(...LIMBS.map((j) => Math.abs(placeOf(s, j).x - (m.grab?.pull?.x ?? 0) * M)));
      expect(far, `hit ${i}`).toBeLessThan(0.2);
    }
  });

  it('keep the two pistols at the start of Full broadside for all its frames', () => {
    const m = moveById('full-broadside');
    if (!m.beam) throw new Error('no beam');
    const { x0, y0, y1 } = edges(m.beam.box);
    for (const frame of range(m.startup + 1, m.startup + m.active)) {
      const s = poseOf(inMove(m, frame), ctx);
      for (const side of SIDES) {
        const hand = placeOf(s, `handEnd${side}`);
        expect(Math.abs(hand.x - x0), `frame ${frame}`).toBeLessThan(0.3);
        expect(away(hand.y, y0, y1), `frame ${frame}`).toBe(0);
      }
      expect(distance(s, 'handEndL', 'handEndR'), `frame ${frame}`).toBeLessThan(0.3);
    }
  });

  it('keep the body within 0.4 m of the place of the fighter on each frame, and on each tick of the hold', () => {
    for (const m of MOVES) {
      const holds = m.grab?.attackerWaits ? range(0, m.grab.holdTicks).map((tick) => inHold(m, tick)) : [];
      for (const f of [...range(1, plainEnd(m)).map((frame) => inMove(m, frame)), ...holds]) {
        expect(Math.abs(placeOf(poseOf(f, ctx), 'hips').x), `${m.id} frame ${f.move?.frame} ${f.waitTicks}`).toBeLessThan(DRIFT_MAX);
      }
    }
  });

  it.each([
    { id: 'twirl-out', form: -1, buttons: ['lp', 'lk'] }, { id: 'closed-hold', form: 1, buttons: ['mk'] },
  ] as const)('keep a hand at the held target of $id, where the core puts it', ({ id, form, buttons }) => {
    const m = moveById(id);
    let state = newGame();
    const [player, dummy] = pair(state);
    dummy.pos.x = player.pos.x + 6500;
    // A follow move needs its form, so the fighter stands in the form that Both barrels gives.
    if (form >= 0) Object.assign(player, { ...inMove(moveById('both-barrels'), plainEnd(moveById('both-barrels')), form), pos: player.pos, formTicks: 10, formsUsed: 1 << form });
    const mask = [...buttons].reduce((sum, b) => sum | buttonBit(b), 0);
    let held = 0;
    for (const tick of range(1, 70)) {
      const press: Command[] = tick <= 2 ? [{ kind: 'input', fighter: PLAYER, x: 0, z: 0, buttons: tick === 1 ? mask : 0 }] : [];
      state = step(state, press, ctx).state;
      const [attacker, target] = pair(state);
      if (target.status !== 'thrown') continue;
      held++;
      if (held > (m.grab?.holdTicks ?? 0) - PUSH_TICKS) continue;
      const s = poseOf(attacker, ctx);
      const x = (target.pos.x - attacker.pos.x) * attacker.facing * M;
      expect(Math.min(...SIDES.map((side) => Math.abs(placeOf(s, `handEnd${side}`).x - x))), `tick ${tick}`).toBeLessThan(0.3);
    }
    expect(held).toBeGreaterThanOrEqual(m.grab?.holdTicks ?? Infinity);
  });
});

const GIVERS = MOVES.filter((m) => m.form?.gives !== undefined);
const indexOf = (id: string | undefined): number => forms.findIndex((form) => form.id === id);
/** A pose of each form on each tick that it can last after the plain end. */
const poses = (id: string): Sample[] => {
  const m = GIVERS.find((x) => x.form?.gives === id);
  if (!m) throw new Error(`no move gives ${id}`);
  return range(0, 60).map((ticks) => poseOf(inMove(m, plainEnd(m) + ticks, indexOf(id)), ctx));
};

describe('the three forms', () => {
  it('have a motion each', () => {
    expect(forms.map((form) => form.id)).toEqual(['bow', 'fold', 'span']);
    expect(Object.keys(GUNSLINGER_FORMS)).toEqual(['bow', 'fold', 'span']);
  });

  it('Bow is low: the head is 0.35 m lower than in the stand, one knee is near the floor, and the lead pistol points to the front at the hip', () => {
    for (const s of poses('bow')) {
      expect(placeOf(stand, 'head').y - placeOf(s, 'head').y).toBeGreaterThanOrEqual(0.35);
      expect(Math.min(placeOf(s, 'shinL').y, placeOf(s, 'shinR').y)).toBeLessThanOrEqual(0.15);
      expect(Math.abs(placeOf(s, 'handEndL').y - placeOf(s, 'hips').y)).toBeLessThan(0.2);
      expect(s.pos.handL.x - s.pos.forearmL.x).toBeGreaterThan(0.23);
    }
  });

  it('Fold is closed: the two hands are at most 0.30 m apart in front of the chest, and each pistol points to one side', () => {
    for (const s of poses('fold')) {
      expect(distance(s, 'handEndL', 'handEndR')).toBeLessThanOrEqual(0.3);
      const front = rotate({ x: 0, y: 0, z: 1 }, s.rot.chest);
      for (const side of SIDES) {
        const [hand, chest] = [s.pos[`handEnd${side}`], s.pos.chest];
        expect((hand.x - chest.x) * front.x + (hand.y - chest.y) * front.y + (hand.z - chest.z) * front.z).toBeGreaterThan(0.1);
        expect(Math.abs(hand.y - chest.y)).toBeLessThan(0.3);
      }
      expect(Math.sign(s.pos.handL.x - s.pos.forearmL.x)).toBe(-Math.sign(s.pos.handR.x - s.pos.forearmR.x));
    }
  });

  it('Span is wide: the two hands are at least 1.10 m apart along the stage, and the chest turns to the camera', () => {
    for (const s of poses('span')) {
      expect(placeOf(s, 'handEndL').x - placeOf(s, 'handEndR').x).toBeGreaterThanOrEqual(1.1);
      expect(rotate({ x: 0, y: 0, z: 1 }, s.rot.chest).z).toBeGreaterThan(0.9);
    }
  });

  it('show after the plain end with a small sway, also for a longer form time, and the clip shows with the form -1', () => {
    for (const m of GIVERS) {
      const form = indexOf(m.form?.gives);
      const motion = GUNSLINGER_FORMS[m.form?.gives ?? ''];
      const end = plainEnd(m);
      const first = poseOf(inMove(m, end, form), ctx);
      for (const ticks of range(1, 60)) {
        const f = inMove(m, end + ticks, form);
        expect(motionFrame(f, ctx).motion, m.id).toBe(motion);
        expect(gap(poseOf(f, ctx), first), `${m.id} ${ticks}`).toBeLessThan(0.1);
      }
      expect(gap(poseOf(inMove(m, end + 12, form), ctx), first), m.id).toBeGreaterThan(0.01);
      for (const frame of range(1, end)) {
        const plain = motionFrame(inMove(m, frame), ctx);
        expect(plain.motion.name, m.id).toBe(m.id);
        if (frame < (m.form?.fromFrame ?? 0)) expect(motionFrame(inMove(m, frame, form), ctx), m.id).toEqual(plain);
      }
    }
  });

  it('come from the clip of the move with no jump of the pose, from the form frame to the plain end', () => {
    for (const m of GIVERS) {
      const [form, from] = [indexOf(m.form?.gives), m.form?.fromFrame ?? 0];
      expect(gap(poseOf(inMove(m, from, form), ctx), poseOf(inMove(m, from), ctx)), m.id).toBeLessThan(0.01);
      const way = range(from, plainEnd(m) + 1).map((frame) => poseOf(inMove(m, frame, form), ctx));
      way.slice(1).forEach((s, i) => expect(gap(s, way[i] ?? s), `${m.id} ${from + i + 1}`).toBeLessThan(0.3));
    }
  });

  it('are the first pose of each follow move', () => {
    const follows = MOVES.filter((m) => m.form?.needs !== undefined);
    expect(follows).toHaveLength(10);
    for (const m of follows) {
      const [first] = poses(m.form?.needs ?? '');
      if (!first) throw new Error('no pose');
      expect(gap(poseOf(inMove(m, 0), ctx), first), m.id).toBeLessThan(0.01);
    }
  });

  it('show in the game from the plain end until the form time is over', () => {
    let state = newGame();
    const [player, dummy] = pair(state);
    dummy.pos.x = player.pos.x + 40000;
    const m = moveById('both-barrels');
    const shown: string[] = [];
    for (const tick of range(1, 80)) {
      const buttons = tick === 1 ? buttonBit('hp') : 0;
      state = step(state, tick <= 2 ? [{ kind: 'input', fighter: PLAYER, x: 0, z: 0, buttons }] : [], ctx).state;
      const [f] = pair(state);
      if (f.move && f.move.frame > plainEnd(m)) shown.push(motionFrame(f, ctx).motion.name);
    }
    // The form has 30 ticks from frame 18, and the last one of them ends the move.
    expect(shown).toEqual(Array<string>(17).fill('fold'));
  });
});
