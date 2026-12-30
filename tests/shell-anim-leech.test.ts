// The poses of the style `leech` on the body of its fighter, against the boxes and the holds of the core (task 0616).
// `shell-anim.test.ts` checks the clips and the frame map of every style.
import { describe, expect, it } from 'vitest';
import type { Move } from '../src/content/schema.ts';
import { hasBody } from '../src/core/context.ts';
import {
  bodyScale, createGame, DUMMY, PLAYER, step, type Command, type FighterState, type GameState,
} from '../src/core/index.ts';
import { motionFrame, poseOf } from '../src/shell/anim/animate.ts';
import { buttonBit } from '../src/shell/input.ts';
import { add, rotate } from '../src/shell/rig/math.ts';
import type { Sample } from '../src/shell/rig/sampler.ts';
import type { Joint } from '../src/shell/rig/skeleton.ts';
import { loadContext } from './helpers/context.ts';

const ctx = loadContext();
const M = 1 / 10000;
/** The metres of the model for one metre of the skeleton. The model of this fighter is 1.7 m high with its ears. */
const MODEL = 0.964;
const NEAR = 0.1;
/** A hit box can go farther than the body. Then the part that hits is at this distance or more. */
const REACH = 0.9;
/** No pose moves the body farther than this from the place of the fighter in the core, in metres. */
const DRIFT_MAX = 0.4;
/** In the last ticks of a hold, the jaws open and the target leaves. */
const RELEASE_TICKS = 5;

const LIMBS: readonly Joint[] = ['handEndL', 'handEndR', 'forearmL', 'forearmR', 'shinL', 'shinR', 'footL', 'footR', 'toeL', 'toeR'];
const HANDS = ['handEndL', 'handEndR'] as const;

const styleOf = ctx.content.styles.find((s) => s.id === ctx.fighterById.get('wolf')?.styleId);
const MOVES: readonly Move[] = (styleOf?.moves ?? []).map((id) => {
  const move = ctx.moveById.get(id);
  if (!move) throw new Error(`no move ${id}`);
  return move;
});
const moveById = (id: string): Move => MOVES.find((m) => m.id === id) ?? ((): never => { throw new Error(`no move ${id}`); })();
const range = (from: number, to: number): number[] => Array.from({ length: to - from + 1 }, (_, i) => from + i);

const newGame = (playerFighter = 'wolf', dummyFighter = 'dummy'): GameState => createGame({ seed: 1, playerFighter, dummyFighter }, ctx);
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

/** The hold ticks of the hits of a hold. */
const holdHitTicks = ({ grab }: Move): number[] => {
  const { count = 0, firstTick = 0, gapTicks = 0 } = grab?.attackerWaits ? (grab.holdHits ?? {}) : {};
  return range(0, count - 1).map((i) => firstTick + i * gapTicks);
};
/** The fighter on a tick of the hold of a move that waits for it. The core keeps it on the last active frame. */
function inHold(move: Move, tick: number): FighterState {
  const f = inMove(move, move.startup + move.active);
  return { ...f, move: f.move && { ...f.move, result: 'hit' }, waitTicks: (move.grab?.holdTicks ?? 0) + 1 - tick };
}

const stand = poseOf(base, ctx);
const originX = (stand.pos.footL.x + stand.pos.footR.x) / 2;
const floor = Math.min(stand.pos.toeL.y, stand.pos.toeR.y);
interface Place {
  readonly x: number;
  readonly y: number;
}
/** A point of the skeleton in metres from `pos`. x goes along the facing. */
const placed = (p: Place): Place => ({ x: (p.x - originX) * MODEL, y: (p.y - floor) * MODEL });
const placeOf = (s: Sample, j: Joint): Place => placed(s.pos[j]);
/** The end of the muzzle. The rig has no joint there: it is in front of the joint of the head and a little over it. */
const jawsOf = (s: Sample): Place => placed(add(s.pos.head, rotate({ x: 0, y: 0.06, z: 0.2 }, s.rot.head)));

const input = (x: -1 | 0 | 1, z: -1 | 0 | 1, buttons = 0): Command => ({ kind: 'input', fighter: PLAYER, x, z, buttons });
/** The motion forward, down, down-forward with a button. */
const rise = (button: Parameters<typeof buttonBit>[0]): Command[] => [input(1, 0), input(0, 1), input(1, 1), input(1, 1, buttonBit(button)), input(0, 0)];

/** Plays commands with the target 0.6 m away, and gives the state of each tick. */
function play(ticks: number, commandAt: (tick: number) => Command | undefined, start = newGame()): GameState[] {
  let state = start;
  const [player, dummy] = pair(state);
  dummy.pos.x = player.pos.x + 6000;
  return range(1, ticks).map((tick) => {
    const command = commandAt(tick);
    return (state = step(state, command ? [command] : [], ctx).state);
  });
}

describe('the poses of the leech style', () => {
  it('put a limb or the jaws in the hit box on each active frame, and the jaws on each hit of a hold', () => {
    const scale = (bodyScale(base, ctx) / 1000) * M;
    const misses: string[] = [];
    let checked = 0;
    for (const m of MOVES) {
      for (const { fromFrame, toFrame, box } of m.hits) {
        const [x0, x1, y0, y1] = [box.x * scale, (box.x + box.w) * scale, box.y * scale, (box.y + box.h) * scale];
        const check = (f: FighterState, reach: number, what: string, jawsOnly = false): void => {
          checked++;
          const s = poseOf(f, ctx);
          // Only a rush bites.
          const parts = [...(jawsOnly ? [] : LIMBS.map((j) => placeOf(s, j))), ...(m.type === 'rush' ? [jawsOf(s)] : [])];
          const near = parts.filter((p) => p.x > x0 - NEAR && p.x < x1 + NEAR && p.y > y0 - NEAR && p.y < y1 + NEAR);
          if (!near.some((p) => p.x > reach)) misses.push(`${m.id} ${what}: ${parts.map((p) => `${p.x.toFixed(2)},${p.y.toFixed(2)}`).join(' ')}`);
        };
        for (const frame of range(fromFrame, toFrame)) {
          // On the first frame, it is in the far half of the box, or near to that half.
          check(inMove(m, frame), frame === fromFrame ? Math.min((x0 + x1) / 2, REACH) - NEAR : x0 - NEAR, `frame ${frame}`);
        }
        // Each hit of a hold is a bite, and the body of the held target starts 0.3 m in front of its place.
        for (const tick of holdHitTicks(m)) check(inHold(m, tick), (m.grab?.pull?.x ?? 0) * M - 0.3, `hold tick ${tick}`, true);
      }
    }
    expect(misses).toEqual([]);
    // The hyper is one move, and not three equal ones.
    expect(checked).toBeGreaterThan(190);
  });

  it('put the jaws in the hit box in each bite of the lunges', () => {
    for (const m of MOVES.filter((x) => x.type === 'rush' && x.group === 'special')) {
      for (const { fromFrame, box } of m.hits) {
        const jaws = jawsOf(poseOf(inMove(m, fromFrame), ctx));
        expect(jaws.x, `${m.id} frame ${fromFrame}`).toBeGreaterThan(0.4);
        expect(jaws.y, `${m.id} frame ${fromFrame}`).toBeGreaterThan(box.y * M);
        expect(jaws.y, `${m.id} frame ${fromFrame}`).toBeLessThan((box.y + box.h) * M);
      }
    }
  });

  it('keep the body within 0.4 m of the place of the fighter on each frame', () => {
    for (const m of MOVES) {
      for (const frame of range(1, m.startup + m.active + m.recovery)) {
        expect(Math.abs(placeOf(poseOf(inMove(m, frame), ctx), 'hips').x), `${m.id} frame ${frame}`).toBeLessThan(DRIFT_MAX);
      }
      for (const tick of m.grab?.attackerWaits ? range(0, m.grab.holdTicks) : []) {
        expect(Math.abs(placeOf(poseOf(inHold(m, tick), ctx), 'hips').x), `${m.id} hold tick ${tick}`).toBeLessThan(DRIFT_MAX);
      }
    }
  });

  it('show another pose for each of the first four hits of the hyper', () => {
    const m = moveById('lean-season');
    const poses = holdHitTicks(m).slice(0, 4).map((tick) => JSON.stringify(poseOf(inHold(m, tick), ctx).rot.chest));
    expect(new Set(poses).size).toBe(4);
  });

  it('show a stop after a guard or a miss of the hyper, and the throw of the jaws after a hit', () => {
    const m = moveById('lean-season');
    const lastActive = m.startup + m.active;
    const lean = (f: FighterState): number => placeOf(poseOf(f, ctx), 'chest').x - placeOf(poseOf(f, ctx), 'hips').x;
    // The body leans to the target in the run. At the stop, the hips are back and the front foot is in front of them.
    expect(lean(inMove(m, m.startup + 1))).toBeGreaterThan(lean(inMove(m, lastActive)) + 0.15);
    const stop = poseOf(inMove(m, lastActive), ctx);
    expect(placeOf(stop, 'footL').x - placeOf(stop, 'hips').x).toBeGreaterThan(0.3);
    // After the last bite, the head goes down under the target, and then it goes up with it.
    const holdTicks = m.grab?.holdTicks ?? 0;
    const jaws = range((holdHitTicks(m).at(-1) ?? 0) + 1, holdTicks).map((tick) => jawsOf(poseOf(inHold(m, tick), ctx)).y);
    expect(jaws.at(-1)).toBeGreaterThan(Math.max(...jaws) - 0.05);
    expect(Math.max(...jaws)).toBeGreaterThan(Math.min(...jaws) + 0.3);
  });

  it('lift the feet off the floor in the lunge, and the claw over the head in the rising claw', () => {
    const lunge = poseOf(inMove(moveById('hunger-lunge-l'), 10), ctx);
    expect(Math.min(placeOf(lunge, 'toeL').y, placeOf(lunge, 'toeR').y)).toBeGreaterThan(0.1);
    const fang = moveById('whetted-fang-l');
    for (const frame of range(fang.startup + 6, fang.startup + fang.active)) {
      const s = poseOf(inMove(fang, frame), ctx);
      expect(placeOf(s, 'handEndR').y, `frame ${frame}`).toBeGreaterThan(placeOf(s, 'headTop').y);
    }
  });

  it('leave the floor in the rising claw with no jump of the hips from one tick to the next', () => {
    const states = play(60, (tick) => rise('lp')[tick - 1]).map((s) => pair(s)[0]).filter((f) => f.move?.moveId === 'whetted-fang-l');
    expect(states.some((f) => !f.grounded)).toBe(true);
    const heights = states.map((f) => placeOf(poseOf(f, ctx), 'hips').y + f.pos.y * M);
    heights.slice(1).forEach((y, i) => expect(Math.abs(y - (heights[i] ?? Infinity)), `tick ${i + 2}`).toBeLessThan(0.25));
  });
});

describe('the first clips of hyper 2 and hyper 3', () => {
  it('keep the jaws and both paws at the held target on each hit of Midwinter marrow, and the body is almost still', () => {
    const m = moveById('midwinter-marrow');
    const at = (m.grab?.pull?.x ?? 0) * M;
    const ticks = holdHitTicks(m);
    expect(ticks).toHaveLength(10);
    for (const tick of ticks) {
      const s = poseOf(inHold(m, tick), ctx);
      const jaws = jawsOf(s);
      expect(at - jaws.x, `the jaws on tick ${tick}`).toBeGreaterThan(0);
      expect(at - jaws.x, `the jaws on tick ${tick}`).toBeLessThan(0.3);
      expect(jaws.y, `the jaws on tick ${tick}`).toBeGreaterThan(1.1);
      expect(jaws.y, `the jaws on tick ${tick}`).toBeLessThan(1.5);
      for (const j of HANDS) expect(Math.abs(placeOf(s, j).x - at), `${j} on tick ${tick}`).toBeLessThan(0.3);
    }
    const hips = range(ticks[0] ?? 0, ticks.at(-1) ?? 0).map((tick) => placeOf(poseOf(inHold(m, tick), ctx), 'hips').x);
    expect(Math.max(...hips) - Math.min(...hips)).toBeLessThan(0.06);
  });

  it('keep the jaws in the height of the beam while Hollowbelly howl sounds, after the head goes back', () => {
    const m = moveById('hollow-belly-howl');
    const box = m.beam?.box;
    if (!box) throw new Error('no box');
    const jaws = (frame: number): Place => jawsOf(poseOf(inMove(m, frame), ctx));
    for (const frame of range(m.startup + 1, m.startup + m.active)) {
      expect(jaws(frame).x, `frame ${frame}`).toBeGreaterThan(box.x * M);
      expect(jaws(frame).y, `frame ${frame}`).toBeGreaterThan(box.y * M);
      expect(jaws(frame).y, `frame ${frame}`).toBeLessThan((box.y + box.h) * M);
    }
    expect(jaws(m.startup - 3).x).toBeLessThan(jaws(m.startup + 1).x - 0.4);
  });
});

describe('the two holds', () => {
  const HOLDS = [
    { id: 'rag-shake', commands: [input(0, 0, buttonBit('lp') | buttonBit('lk')), input(0, 0)] },
    { id: 'sheepskin-l', commands: rise('lk') },
  ];

  it.each(HOLDS)('keep the jaws and both paws at the held target, where the core puts it: $id', ({ id, commands }) => {
    const { grab } = moveById(id);
    if (!grab?.pull) throw new Error('no pull');
    let held = 0;
    for (const state of play(90, (tick) => commands[tick - 1])) {
      const [attacker, target] = pair(state);
      if (target.status !== 'thrown') continue;
      expect(attacker.move?.moveId).toBe(id);
      const tick = grab.holdTicks - target.ticksLeft;
      held++;
      if (tick <= grab.pull.ticks || tick > grab.holdTicks - RELEASE_TICKS) continue;
      const s = poseOf(attacker, ctx);
      expect(motionFrame(attacker, ctx).motion.name).toBe(`${id} hold`);
      const at = { x: (target.pos.x - attacker.pos.x) * attacker.facing * M, y: (target.pos.y - attacker.pos.y) * M };
      // The body box of the target is about 0.3 m to each side of its place. The jaws are in its near half, at the neck.
      const jaws = jawsOf(s);
      expect(at.x - jaws.x, `the jaws on tick ${tick}`).toBeGreaterThan(0);
      expect(at.x - jaws.x, `the jaws on tick ${tick}`).toBeLessThan(0.3);
      expect(jaws.y - at.y, `the jaws on tick ${tick}`).toBeGreaterThan(1.15);
      expect(jaws.y - at.y, `the jaws on tick ${tick}`).toBeLessThan(1.5);
      for (const j of HANDS) expect(Math.abs(placeOf(s, j).x - at.x), `${j} on tick ${tick}`).toBeLessThan(0.3);
    }
    expect(held).toBeGreaterThanOrEqual(grab.holdTicks);
  });

  it('shake the target from one side to the other on each hit', () => {
    const { grab } = moveById('rag-shake');
    const { firstTick = 0, gapTicks = 0, count = 0 } = grab?.holdHits ?? {};
    const sides = play(60, (tick) => HOLDS[0]?.commands[tick - 1]).flatMap((state) => {
      const [attacker, target] = pair(state);
      const tick = (grab?.holdTicks ?? 0) - target.ticksLeft;
      const hit = target.status === 'thrown' && range(0, count - 1).some((i) => tick === firstTick + i * gapTicks);
      return hit ? [Math.sign(poseOf(attacker, ctx).pos.headTop.z - poseOf(attacker, ctx).pos.head.z)] : [];
    });
    expect(sides).toHaveLength(3);
    expect(sides[1]).toBe(-(sides[0] ?? 0));
    expect(sides[2]).toBe(sides[0]);
  });

  it('a lent move shows the clip of the style that lends it', () => {
    const start = newGame('wolf', 'protogen');
    const again = 100;
    const states = play(140, (tick) => rise('hk')[tick - 1] ?? rise('lk')[tick - again], start);
    const lent = states.map((s) => pair(s)[0]).find((f) => f.move && !MOVES.some((m) => m.id === f.move?.moveId));
    expect(lent?.move?.moveId).toBe('lumen-lance-l');
    expect(lent && motionFrame(lent, ctx).motion.name).toBe('lumen-lance-l');
    // No move of the style hides a fighter.
    expect(states.every((s) => s.fighters.every((f) => hasBody(f, ctx)))).toBe(true);
  });
});
