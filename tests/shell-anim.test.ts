import { describe, expect, it } from 'vitest';
import type { Move } from '../src/content/schema.ts';
import {
  createGame, DUMMY, PLAYER, step,
  type Command, type FighterState, type FighterStatus, type GameState,
} from '../src/core/index.ts';
import { motionFrame, moveFrame, poseOf, type MoveFrame } from '../src/shell/anim/animate.ts';
import { BEAMTECH_MOVE_CLIPS } from '../src/shell/anim/beamtech-moves.ts';
import { BRUISER_MOVE_CLIPS } from '../src/shell/anim/bruiser-moves.ts';
import { lastFrame, moveMotions, type MoveClip, type MoveClips } from '../src/shell/anim/clip.ts';
import { GRAPPLER_MOVE_CLIPS } from '../src/shell/anim/grappler-moves.ts';
import { LEECH_MOVE_CLIPS } from '../src/shell/anim/leech-moves.ts';
import { MOVE_CLIPS } from '../src/shell/anim/moves.ts';
import { createPoseClock, type PoseClock } from '../src/shell/anim/pose-clock.ts';
import { quadMoveFrame } from '../src/shell/anim/quad-animate.ts';
import { QUAD_MOVE_CLIPS } from '../src/shell/anim/quad-moves.ts';
import { slimeMoveFrame } from '../src/shell/anim/slime-animate.ts';
import { SLIME_MOVE_CLIPS } from '../src/shell/anim/slime-moves.ts';
import { SHADOW_MOVE_CLIPS } from '../src/shell/anim/shadow-moves.ts';
import { AIR_DASH, AIR_DASH_BACK, FLIGHT, GUARD_WALK, GUARD_WALK_BACK, STATUS_CLIPS, WALK } from '../src/shell/anim/statuses.ts';
import { tentacleMoveFrame } from '../src/shell/anim/tentacle-animate.ts';
import { TENTACLE_CALM, TENTACLE_MOVE_CLIPS } from '../src/shell/anim/tentacle-moves.ts';
import { buttonBit } from '../src/shell/input.ts';
import { rotate, type Vec } from '../src/shell/rig/math.ts';
import { STAND } from '../src/shell/rig/poses.ts';
import { QUAD_STAND } from '../src/shell/rig/quad-poses.ts';
import { sampleQuad } from '../src/shell/rig/quad-sampler.ts';
import { sample, type Key, type Motion, type Sample } from '../src/shell/rig/sampler.ts';
import { BODIES, type Joint } from '../src/shell/rig/skeleton.ts';
import { SLIME_STAND } from '../src/shell/rig/slime-poses.ts';
import { sampleSlime } from '../src/shell/rig/slime-sampler.ts';
import { TENTACLE_STAND } from '../src/shell/rig/tentacle-poses.ts';
import { sampleTentacle } from '../src/shell/rig/tentacle-sampler.ts';
import { loadContext } from '../tools/content.ts';

/** The styles that have a pose clip for each move. The task for the poses of a style adds its style here. */
const STYLES_WITH_CLIPS = ['brawler', 'bruiser', 'grappler', 'feral', 'ooze', 'tendril', 'shadow', 'beamtech', 'leech'] as const;

const ctx = loadContext();
const BODY = BODIES.normal;
const movesOf = (id: string): readonly Move[] => {
  const style = ctx.content.styles.find((s) => s.id === id);
  if (!style) throw new Error(`no style ${id}`);
  return style.moves.map(moveById);
};

/** The compiler wants every status here, so a new status needs a clip. */
const STATUSES = Object.keys({
  neutral: 0, dash: 0, backdash: 0, air: 0, guard: 0, move: 0, hitstun: 0, blockstun: 0, launched: 0, knockdown: 0, getup: 0, thrown: 0,
  plane: 0, jumpstart: 0, crouch: 0,
} satisfies Record<FighterStatus, 0>) as FighterStatus[];

function fighter(over: Partial<FighterState> = {}): FighterState {
  const f = createGame({ seed: 1 }, ctx).fighters[PLAYER];
  if (!f) throw new Error('no player');
  return { ...f, ...over };
}

function moveById(id: string): Move {
  const m = ctx.moveById.get(id);
  if (!m) throw new Error(`no move ${id}`);
  return m;
}

/** A fighter on a frame of a move. It is in the air when the move needs it. */
function inMove(move: Move, frame: number): FighterState {
  const rises = move.selfMotion.some((s) => s.vy > 0 && frame >= s.fromFrame);
  const air = move.stance === 'air' || rises;
  return fighter({
    status: 'move', grounded: !air, pos: { x: 0, y: air ? 9000 : 0, z: 0 },
    move: { moveId: move.id, frame, result: 'whiff', hitLog: [], landedAtFrame: 0, armorLeft: 0, buttons: [], openGroups: [] },
  });
}

const range = (from: number, to: number): number[] => Array.from({ length: to - from + 1 }, (_, i) => from + i);
/** The part of a pose that the samples of all body plans have. */
type AnySample = { readonly rot: Readonly<Record<string, unknown>>; readonly pos: Readonly<Record<'handL' | 'footR', Vec>> };
/** The rotations of a pose without the tail. The tail lags behind the key pose. */
const bodyOf = (s: AnySample): unknown => ({ ...s.rot, tail1: null, tail2: null });

/** The clips of a style with the sampler of its body plan. */
interface StyleRig {
  readonly clipIds: readonly string[];
  /** The key poses of a clip as text, one for each phase of the move. A hold is not a phase of its own. */
  keysOf(id: string): string[];
  motionsOf(move: Move): readonly { readonly name: string; readonly keys: readonly { readonly f: number }[] }[];
  /** The first active key pose of the clip, with no motion before it. */
  firstActive(move: Move): AnySample;
  shown(move: Move, frame: number): AnySample;
  /** The pose at any frame of the motion before the landing. */
  at(move: Move, frame: number): AnySample;
  readonly stance: AnySample;
}

function styleRig<P>(clips: MoveClips<P>, frameOf: MoveFrame<P>, stand: Key<P>, sampleAt: (motion: Motion<P>, frame: number) => AnySample): StyleRig {
  const clipOf = (id: string): MoveClip<P> => {
    const clip = clips[id];
    if (!clip) throw new Error(`no clip for ${id}`);
    return clip;
  };
  const motionAt = (move: Move, frame: number): { motion: Motion<P>; frame: number } => {
    const at = frameOf(inMove(move, frame), move);
    if (!at) throw new Error(`no motion for ${move.id}`);
    return at;
  };
  return {
    clipIds: Object.keys(clips),
    keysOf(id) {
      const { startup, active, between, last, fall, recovery } = clipOf(id);
      return [startup, active, between, last, fall, recovery].flatMap((p) => p ?? []).map((k) => JSON.stringify([k.root, k.pose]));
    },
    motionsOf(move) {
      const { main, landing, hold, after } = moveMotions(clipOf(move.id), move);
      return [main, landing, hold, after].filter((m) => m !== null);
    },
    firstActive(move) {
      const { root, pose } = clipOf(move.id).active[0];
      return sampleAt({ name: 'key', keys: [{ f: 0, root, pose }] }, 0);
    },
    shown(move, frame) {
      const at = motionAt(move, frame);
      return sampleAt(at.motion, at.frame);
    },
    at: (move, frame) => sampleAt(motionAt(move, 1).motion, frame),
    stance: sampleAt({ name: 'end', keys: [stand] }, 0),
  };
}

const RIGS: Readonly<Record<(typeof STYLES_WITH_CLIPS)[number], StyleRig>> = {
  brawler: styleRig(MOVE_CLIPS, moveFrame, { ...STAND.keys[0], root: { x: 0, y: 0, yaw: 55 } }, (motion, frame) => sample(motion, frame, BODY)),
  bruiser: styleRig(BRUISER_MOVE_CLIPS, moveFrame, { ...STAND.keys[0], root: { x: 0, y: 0, yaw: 55 } }, (motion, frame) => sample(motion, frame, BODY)),
  grappler: styleRig(GRAPPLER_MOVE_CLIPS, moveFrame, { ...STAND.keys[0], root: { x: 0, y: 0, yaw: 55 } }, (motion, frame) => sample(motion, frame, BODY)),
  shadow: styleRig(SHADOW_MOVE_CLIPS, moveFrame, { ...STAND.keys[0], root: { x: 0, y: 0, yaw: 55 } }, (motion, frame) => sample(motion, frame, BODY)),
  beamtech: styleRig(BEAMTECH_MOVE_CLIPS, moveFrame, { ...STAND.keys[0], root: { x: 0, y: 0, yaw: 55 } }, (motion, frame) => sample(motion, frame, BODY)),
  leech: styleRig(LEECH_MOVE_CLIPS, moveFrame, { ...STAND.keys[0], root: { x: 0, y: 0, yaw: 55 } }, (motion, frame) => sample(motion, frame, BODY)),
  feral: styleRig(QUAD_MOVE_CLIPS, quadMoveFrame, QUAD_STAND.keys[0], (motion, frame) => {
    const s = sampleQuad(motion, frame, BODY);
    // The turn of a leg between two key poses can change the last digit of a rotation. So the rotations have 9 decimals here.
    const round = (n: number): number => Math.round(n * 1e9) / 1e9 + 0;
    return { ...s, rot: Object.fromEntries(Object.entries(s.rot).map(([j, q]) => [j, [q.x, q.y, q.z, q.w].map(round)])) };
  }),
  // The slime has no limbs. Its whole sample is the pose: the body, its sizes and the pseudopod. The top is the hand, and the base is the foot.
  ooze: styleRig(SLIME_MOVE_CLIPS, slimeMoveFrame, SLIME_STAND.keys[0], (motion, frame) => {
    const s = sampleSlime(motion, frame, BODY);
    const [foot, hand] = [s.points[0], s.points.at(-1)];
    if (!foot || !hand) throw new Error('the slime has no points');
    const rounded = JSON.parse(JSON.stringify(s, (_, v: unknown) => (typeof v === 'number' ? Math.round(v * 1e9) / 1e9 + 0 : v))) as Record<string, unknown>;
    return { rot: rounded, pos: { handL: hand, footR: foot } };
  }),
  // The whole sample is the pose: the core and the six chains. The stand of a move has arms with no sway, because the sway has its own clock.
  tendril: styleRig(TENTACLE_MOVE_CLIPS, tentacleMoveFrame, { ...TENTACLE_STAND.keys[0], pose: TENTACLE_CALM }, (motion, frame) => {
    const s = sampleTentacle(motion, frame, BODY);
    const [foot, hand] = [s.chains.legFR.points.at(-1), s.chains.armL.points.at(-1)];
    if (!foot || !hand) throw new Error('the tentacle has no points');
    const rounded = JSON.parse(JSON.stringify(s, (_, v: unknown) => (typeof v === 'number' ? Math.round(v * 1e9) / 1e9 + 0 : v))) as Record<string, unknown>;
    return { rot: rounded, pos: { handL: hand, footR: foot } };
  }),
};
/** Each style with its rig and its moves. */
const STYLES = STYLES_WITH_CLIPS.map((id) => ({ id, rig: RIGS[id], moves: movesOf(id) }));

describe('the clips', () => {
  it('cover each fighter status', () => {
    expect(Object.keys(STATUS_CLIPS).sort()).toEqual([...STATUSES].sort());
    for (const status of STATUSES) expect(STATUS_CLIPS[status].motion.keys.length).toBeGreaterThan(0);
  });

  it('show the stand for a crouch and a jump startup, and the dash for a plane change', () => {
    expect(STATUS_CLIPS.crouch).toBe(STATUS_CLIPS.neutral);
    expect(STATUS_CLIPS.jumpstart).toBe(STATUS_CLIPS.neutral);
    expect(STATUS_CLIPS.plane).toBe(STATUS_CLIPS.dash);
  });

  it.each(STYLES)('cover each move of the style $id, and no other move', ({ rig, moves }) => {
    expect([...rig.clipIds].sort()).toEqual(moves.map((m) => m.id).sort());
  });

  it.each(STYLES)('have 4 to 8 different key poses for each move of the style $id', ({ rig }) => {
    for (const id of rig.clipIds) {
      const keys = rig.keysOf(id);
      expect(new Set(keys).size, id).toBeGreaterThanOrEqual(4);
      expect(new Set(keys).size, id).toBeLessThanOrEqual(8);
    }
  });

  it('have rising frame numbers', () => {
    const motions = [
      ...[...Object.values(STATUS_CLIPS), WALK, GUARD_WALK, GUARD_WALK_BACK, AIR_DASH, AIR_DASH_BACK].map((c) => c.motion),
      ...Object.values(FLIGHT).flatMap((row) => Object.values(row).map((c) => c.motion)),
      ...STYLES.flatMap(({ rig, moves }) => moves.flatMap((m) => rig.motionsOf(m))),
    ];
    for (const { name, keys } of motions) keys.slice(1).forEach((k, i) => expect(k.f, name).toBeGreaterThan(keys[i]?.f ?? Infinity));
  });
});

describe('the frame map of a move', () => {
  it.each(STYLES)('gives the first active pose at frame startup + 1, and not before: $id', ({ rig: { shown, firstActive }, moves }) => {
    for (const m of moves) {
      expect(bodyOf(shown(m, m.startup + 1)), m.id).toEqual(bodyOf(firstActive(m)));
      expect(bodyOf(shown(m, m.startup)), m.id).not.toEqual(bodyOf(firstActive(m)));
    }
  });

  it.each(STYLES)('follows a change of the frame data: $id', ({ rig: { shown, firstActive }, moves }) => {
    for (const m of moves) {
      const slow: Move = {
        ...m, startup: m.startup + 5, active: m.active + 3, recovery: m.recovery + 4,
        hits: m.hits.map((h) => ({ ...h, fromFrame: h.fromFrame + 5, toFrame: h.toFrame + 5 })),
      };
      expect(bodyOf(shown(slow, slow.startup + 1)), m.id).toEqual(bodyOf(firstActive(slow)));
    }
  });

  it('plays the strike pose in each hit window of a rush', () => {
    const m = moveById('dash-kicks-h');
    const { shown } = RIGS.brawler;
    const poses = m.hits.map((h) => bodyOf(shown(m, h.fromFrame)));
    expect(poses[1]).toEqual(poses[0]);
    expect(poses[2]).toEqual(poses[0]);
    expect(poses[3]).not.toEqual(poses[0]);
    expect(bodyOf(shown(m, 21))).not.toEqual(poses[0]);
  });

  it.each(STYLES)('ends in the stance: $id', ({ rig: { at, stance }, moves }) => {
    // A move with a warp up ends in the air, where no fighter stands. `shell-anim-shadow.test.ts` checks its end.
    // A move that starts a flight also ends in the air. `shell-anim-beamtech.test.ts` checks its end.
    for (const m of moves.filter((x) => !x.endsOnLanding && !((x.warp?.y ?? 0) > 0) && !x.buff?.flight)) {
      const end = at(m, m.startup + m.active + m.recovery);
      expect(end.pos.handL.x, m.id).toBeCloseTo(stance.pos.handL.x, 6);
      expect(end.pos.footR.x, m.id).toBeCloseTo(stance.pos.footR.x, 6);
    }
  });

  it('plays the landing from the landing frame', () => {
    const m = moveById('air-kick');
    const before = motionFrame(inMove(m, 30), ctx);
    const f = inMove(m, 31);
    const landed: FighterState = { ...f, grounded: true, move: f.move && { ...f.move, landedAtFrame: 30 } };
    const after = motionFrame(landed, ctx);
    expect(before.frame).toBe(30);
    expect(after.motion).not.toBe(before.motion);
    expect(after.frame).toBe(1);
    // The landing starts from the last pose of the fall.
    expect(bodyOf(sample(after.motion, 0, BODY))).toEqual(bodyOf(sample(before.motion, 30, BODY)));
  });
});

describe('the active pose', () => {
  /** About the metres of the model for one metre of the skeleton: the model is 1.7 m high with its ears. */
  const MODEL = 0.92;
  const NEAR = 0.1;
  const PARTS: readonly Joint[] = ['handEndL', 'handEndR', 'forearmL', 'forearmR', 'shinL', 'shinR', 'footL', 'footR', 'toeL', 'toeR'];
  const stand = poseOf(fighter({ grounded: true }), ctx);
  const originX = (stand.pos.footL.x + stand.pos.footR.x) / 2;
  const floor = Math.min(stand.pos.toeL.y, stand.pos.toeR.y);

  /** The parts that strike, in metres from `pos`. The tail of the model has no bones: it turns with the hips. */
  function parts(s: Sample): { x: number; y: number }[] {
    const tail = rotate({ x: 0, y: -0.55, z: -0.5 }, s.rot.hips);
    const points: Vec[] = [...PARTS.map((j) => s.pos[j]), { x: s.pos.hips.x + tail.x, y: s.pos.hips.y + tail.y, z: 0 }];
    return points.map((p) => ({ x: (p.x - originX) * MODEL, y: (p.y - floor) * MODEL }));
  }

  it('puts a hand, a foot or the tail in the hit box on each active frame', () => {
    // `shell-rig-quad.test.ts` and `shell-rig-slime.test.ts` check the styles `feral` and `ooze` in the same way, on the vertices of the models.
    // `shell-anim-tentacle.test.ts` checks the style `tendril` on the points of the chains.
    const misses: string[] = [];
    for (const m of movesOf('brawler')) {
      for (const { fromFrame, toFrame, box } of m.hits) {
        const [x0, x1, y0, y1] = [box.x, box.x + box.w, box.y, box.y + box.h].map((v) => v / 10000) as [number, number, number, number];
        for (const frame of range(fromFrame, toFrame)) {
          const near = parts(poseOf(inMove(m, frame), ctx)).filter((p) => p.x > x0 - NEAR && p.x < x1 + NEAR && p.y > y0 - NEAR && p.y < y1 + NEAR);
          // On the first frame, it is in the far half of the box, or near to that half.
          const reach = frame === fromFrame ? (x0 + x1) / 2 - NEAR : x0 - NEAR;
          if (!near.some((p) => p.x > reach)) misses.push(`${m.id} frame ${frame}`);
        }
      }
    }
    expect(misses).toEqual([]);
  });

  it('puts the hand at the fox fire', () => {
    const m = moveById('fox-fire-m');
    const offset = m.projectile?.offset ?? { x: 0, y: 0 };
    const near = parts(poseOf(inMove(m, m.startup + 1), ctx)).some((p) => Math.hypot(p.x - offset.x / 10000, p.y - offset.y / 10000) < 0.25);
    expect(near).toBe(true);
  });
});

describe('the clocks', () => {
  const at = (over: Partial<FighterState>): { motion: Motion; frame: number } => motionFrame(fighter(over), ctx);

  it('play the loops from statusTicks', () => {
    const vel = { x: 400, y: 0, z: 0 };
    for (const over of [{ status: 'neutral' }, { status: 'neutral', vel }, { status: 'guard' }, { status: 'guard', vel }] as const) {
      const round = lastFrame(at(over).motion) / 2;
      expect(at({ ...over, statusTicks: 5 }).frame - at({ ...over, statusTicks: 4 }).frame).toBe(1);
      expect(poseOf(fighter({ ...over, statusTicks: 3 }), ctx)).toEqual(poseOf(fighter({ ...over, statusTicks: 3 + round }), ctx));
    }
  });

  it('walk forward and back with the facing locked, for both facings', () => {
    for (const facing of [1, -1] as const) {
      expect(at({ status: 'guard', facing, vel: { x: 240 * facing, y: 0, z: 0 } }).motion).toBe(GUARD_WALK.motion);
      expect(at({ status: 'guard', facing, vel: { x: -240 * facing, y: 0, z: 0 } }).motion).toBe(GUARD_WALK_BACK.motion);
    }
    // The walk back is the walk forward, back in time.
    const legs = (motion: Motion, f: number): unknown => sample(motion, f, BODY).rot.thighL;
    expect(legs(GUARD_WALK_BACK.motion, 40)).toEqual(legs(GUARD_WALK.motion, 24));
  });

  it('show the apex of a jump at the apex', () => {
    const { motion, frame } = at({ status: 'air', grounded: false, vel: { x: 0, y: 0, z: 0 } });
    expect(frame).toBe(lastFrame(motion) / 2);
  });

  it('end a stun, a fall and a dash with the last key', () => {
    for (const status of ['dash', 'backdash', 'hitstun', 'blockstun', 'knockdown', 'getup'] as const) {
      const { motion, frame } = at({ status, ticksLeft: 0, statusTicks: 40 });
      expect(frame, status).toBe(lastFrame(motion));
      expect(at({ status, ticksLeft: 90 }).frame, status).toBe(0);
    }
  });
});

/** Steps the game with the held buttons, and gives the state of each tick. The dummy stands 0.6 m away. */
function play(ticks: number, commandsAt: (tick: number) => Command[], prepare: (s: GameState) => void = () => {}): GameState[] {
  let state = createGame({ seed: 1 }, ctx);
  const [player, dummy] = state.fighters;
  if (!player || !dummy) throw new Error('no fighters');
  dummy.pos.x = player.pos.x + 6000;
  prepare(state);
  return range(1, ticks).map((tick) => (state = step(state, commandsAt(tick), ctx).state));
}
const input = (x: 0 | 1, z: 0 | 1, buttons = 0): Command => ({ kind: 'input', fighter: PLAYER, x, z, buttons });
const HYPER: readonly Command[] = [input(0, 1), input(1, 1), input(1, 0), input(0, 0, buttonBit('lp') | buttonBit('mp'))];
const fullMeter = (s: GameState): void => {
  const player = s.fighters[PLAYER];
  if (player) player.meter = 1000;
};

describe('the pose in the game', () => {
  const poses = (s: GameState): Sample[] => s.fighters.map((f) => poseOf(f, ctx));
  const holds = (states: readonly GameState[]): void => {
    const first = states[0];
    if (!first) throw new Error('no states');
    for (const s of states) expect(poses(s)).toEqual(poses(first));
  };

  it('holds in hit stop', () => {
    const states = play(20, (tick) => (tick === 1 ? [input(0, 0, buttonBit('lp'))] : []));
    const from = states.findIndex((s) => (s.fighters[DUMMY]?.hitStop ?? 0) > 0);
    const stop = states.slice(from, from + 1 + ctx.content.rules.hit.hitStop.light);
    expect(stop.length).toBe(7);
    expect(stop[0]?.fighters[DUMMY]?.status).toBe('hitstun');
    holds(stop);
    expect(poses(states[from + 9] as GameState)).not.toEqual(poses(stop[0] as GameState));
  });

  it('holds in the freeze of the hyper', () => {
    const states = play(60, (tick) => HYPER.slice(tick - 1, tick), fullMeter);
    const frozen = states.filter((s) => s.freeze > 0);
    expect(frozen.length).toBe(moveById('nine-tail-flare').freezeTicks);
    holds(frozen);
    // It holds the first key pose of the clip, and not the stance.
    const key = MOVE_CLIPS['nine-tail-flare']?.startup[0];
    expect(key?.at).toBe(0);
    expect(poses(frozen[0] as GameState)[PLAYER]?.rot.forearmL).toEqual(key && sample({ name: 'key', keys: [{ f: 0, root: key.root, pose: key.pose }] }, 0, BODY).rot.forearmL);
  });
});

describe('the poses on twos (the look rule L21)', () => {
  const at = (s: GameState | undefined, id: number): FighterState => {
    const f = s?.fighters[id];
    if (!f) throw new Error('no fighter');
    return f;
  };
  const far = (s: GameState): void => { at(s, DUMMY).pos.x += 40000; };
  type Button = Parameters<typeof buttonBit>[0];
  /** One tap of each button, at its tick. */
  const taps = (...list: readonly (readonly [Button, number])[]) => (tick: number): Command[] =>
    list.flatMap(([button, on]) => (tick === on ? [input(0, 0, buttonBit(button))] : tick === on + 1 ? [input(0, 0)] : []));
  /** The fighter whose pose shows, on each tick. */
  const shownOf = (states: readonly GameState[], id: number, clock: PoseClock = createPoseClock(true)): FighterState[] =>
    states.map((s) => {
      clock.note(s);
      return at(clock.shown(s, id), id);
    });
  const posesOf = (states: readonly GameState[], id: number): Sample[] => shownOf(states, id).map((f) => poseOf(f, ctx));

  it('shows the pose of tick 2k on tick 2k + 1 of a move, from its first tick to its end', () => {
    // Tick 0 of a move is its frame 1. The move can start on each tick of the stand.
    for (const start of [1, 2, 3, 4]) {
      const states = play(60, taps(['hp', start]), far);
      const poses = posesOf(states, PLAYER);
      const ticks = states.flatMap((s, i) => (at(s, PLAYER).move ? [i] : []));
      const first = ticks[0] ?? -1;
      expect(at(states[first], PLAYER).move?.frame).toBe(1);
      expect(ticks.length).toBeGreaterThan(10);
      ticks.forEach((i, tick) => expect(poses[i], `${start} ${tick}`).toEqual(poseOf(at(states[i - (tick % 2)], PLAYER), ctx)));
      expect(poses[first + 2]).not.toEqual(poses[first + 1]);
    }
  });

  it('keeps the place of each tick in a jump', () => {
    const states = play(50, taps(['jump', 1]), far);
    const shown = shownOf(states, PLAYER);
    expect(shown.map((f) => f.pos)).toEqual(states.map((s) => at(s, PLAYER).pos));
    expect(shown.some((f, i) => f.vel.y !== at(states[i], PLAYER).vel.y)).toBe(true);
  });

  it('shows the first pose of a cancel on its first tick', () => {
    for (const second of [10, 11, 12, 13]) {
      const states = play(60, taps(['lp', 1], ['mp', second]));
      const shown = shownOf(states, PLAYER);
      const ids = states.map((s) => at(s, PLAYER).move?.moveId);
      expect(shown.map((f) => f.move?.moveId)).toEqual(ids);
      const cancel = ids.findIndex((id, i) => i > 0 && id !== undefined && ids[i - 1] !== undefined && id !== ids[i - 1]);
      expect(cancel, String(second)).toBeGreaterThan(0);
      expect(shown[cancel]?.move?.frame).toBe(1);
    }
  });

  it('shows a hit on its tick for the two fighters, holds it in the hit stop, and then goes on with the same beat', () => {
    const hitFrames: number[] = [];
    for (const button of ['lp', 'mp', 'hp', 'lk', 'mk', 'hk'] as const) {
      const states = play(40, taps([button, 1]));
      const from = states.findIndex((s) => at(s, DUMMY).hitStop > 0);
      expect(from, button).toBeGreaterThan(0);
      const end = from + at(states[from], DUMMY).hitStop;
      for (const id of [PLAYER, DUMMY]) {
        const shown = shownOf(states, id);
        const real = at(states[from], id);
        const hit = poseOf(real, ctx);
        for (const i of range(from, end)) expect(poseOf(shown[i] as FighterState, ctx), `${button} ${id} ${i}`).toEqual(hit);
        // The clip of a long stun can stand at its start. So this reads the state of the pose.
        expect(shown[end + 2]?.statusTicks, `${button} ${id}`).toBeGreaterThan(real.statusTicks);
      }
      const hitFrame = at(states[from], PLAYER).move?.frame ?? 0;
      hitFrames.push(hitFrame);
      shownOf(states, PLAYER).slice(end + 1).forEach((f, i) => {
        const frame = at(states[end + 1 + i], PLAYER).move?.frame;
        if (frame !== undefined) expect(f.move?.frame, button).toBe(Math.max(hitFrame, frame - ((frame - 1) % 2)));
      });
    }
    // An even frame is an odd tick of the move. So the hits of this test also come between two beats.
    expect(new Set(hitFrames.map((f) => f % 2)).size).toBe(2);
  });

  it('shows each new hit of a combo on its tick, also in the stun of the hit before', () => {
    const states = play(60, taps(['lp', 1], ['mp', 10]));
    const shown = shownOf(states, DUMMY);
    const hits = states.flatMap((s, i) => (i > 0 && at(s, DUMMY).combo.hits > at(states[i - 1], DUMMY).combo.hits ? [i] : []));
    expect(hits.length).toBeGreaterThan(1);
    for (const i of hits) expect(shown[i]).toEqual(at(states[i], DUMMY));
  });

  it('holds the pose of each fighter in the freeze of a hyper', () => {
    const states = play(60, (tick) => HYPER.slice(tick - 1, tick), fullMeter);
    const frozen = states.flatMap((s, i) => (s.freeze > 0 ? [i] : []));
    expect(frozen.length).toBe(moveById('nine-tail-flare').freezeTicks);
    for (const id of [PLAYER, DUMMY]) {
      const poses = posesOf(states, id);
      for (const i of frozen) expect(poses[i]).toEqual(poses[frozen[0] ?? -1]);
    }
    expect(shownOf(states, PLAYER)[frozen[0] ?? -1]?.move).toMatchObject({ moveId: 'nine-tail-flare', frame: 1 });
  });

  it('does not count a picture: not a second one of a tick, and not one of another game', () => {
    const states = play(20, taps(['hp', 1]), far);
    const once = shownOf(states, PLAYER);
    const other = createGame({ seed: 1 }, ctx);
    const clock = createPoseClock(true);
    // The select screen draws a copy of the state. The cabinet draws each fighter one time after the option `skip`.
    const again = states.map((s) => {
      clock.note(s);
      expect(clock.shown(other, PLAYER)).toBe(other);
      clock.shown({ ...s }, PLAYER);
      return at(clock.shown({ ...s }, PLAYER), PLAYER);
    });
    expect(again).toEqual(once);
  });

  it('starts again in a new game', () => {
    const clock = createPoseClock(true);
    shownOf(play(20, taps(['hp', 1]), far), PLAYER, clock);
    const states = play(20, taps(['hp', 1]), far);
    expect(shownOf(states, PLAYER, clock)).toEqual(shownOf(states, PLAYER));
  });

  it('moves a held body with the body that holds it', () => {
    const [first, second] = play(2, () => []);
    if (!first || !second) throw new Error('no states');
    const clock = createPoseClock(true);
    clock.note(first);
    at(second, PLAYER).pos.x += 300;
    clock.note(second);
    const shown = clock.shown(second, PLAYER);
    expect(at(shown, PLAYER).statusTicks).toBe(at(first, PLAYER).statusTicks);
    expect(at(shown, PLAYER).pos).toEqual(at(second, PLAYER).pos);
    expect(at(shown, DUMMY).pos.x - at(shown, PLAYER).pos.x).toBe(at(first, DUMMY).pos.x - at(first, PLAYER).pos.x);
  });

  it('shows each tick when it is off, and never changes a state', () => {
    const states = play(40, taps(['hp', 1]));
    const before = JSON.stringify(states);
    const off = createPoseClock(false);
    for (const s of states) {
      off.note(s);
      expect(off.shown(s, PLAYER)).toBe(s);
    }
    shownOf(states, PLAYER);
    expect(JSON.stringify(states)).toBe(before);
  });
});

describe('the floor rule', () => {
  it('puts no part of a pose under the floor, for each body type', () => {
    const lowOf = (s: Sample): number => Math.min(...Object.entries(s.pos).filter(([j]) => !j.startsWith('tail')).map(([, p]) => p.y));
    for (const bodyType of ['cub', 'normal', 'large'] as const) {
      const floor = lowOf(poseOf(fighter({ bodyType }), ctx));
      for (const status of STATUSES) {
        for (const ticks of range(0, 40)) {
          const s = poseOf(fighter({ bodyType, status, statusTicks: ticks, ticksLeft: 40 - ticks }), ctx);
          // The skin of the sole goes 5 cm under the ankle, so a toe that points down can go a little lower.
          expect(lowOf(s), `${bodyType} ${status} ${ticks}`).toBeGreaterThan(floor - 0.06);
        }
      }
    }
  });
});

// The lint scan of the pose modules is in lint-pure-modules.test.ts.
