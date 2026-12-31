import { describe, expect, it } from 'vitest';
import type { Move } from '../src/content/schema.ts';
import {
  createGame, DUMMY, makeContext, PLAYER, step,
  type Command, type FighterState, type FighterStatus, type GameState, type InputState,
} from '../src/core/index.ts';
import { keyFrameCommands, makeKeyPlayer } from '../src/drivers/keys.ts';
import { withOpponent } from '../src/drivers/signature.ts';
import { LOW_TICKS, lowPart, motionFrame, moveFrame, planeSide, poseOf, type MoveFrame, type PlanClips } from '../src/shell/anim/animate.ts';
import { BEAMTECH_MOVE_CLIPS } from '../src/shell/anim/beamtech-moves.ts';
import { BRUISER_MOVE_CLIPS } from '../src/shell/anim/bruiser-moves.ts';
import { lastFrame, moveMotions, type MoveClip, type MoveClips } from '../src/shell/anim/clip.ts';
import { GRAPPLER_MOVE_CLIPS } from '../src/shell/anim/grappler-moves.ts';
import { GUNSLINGER_MOVE_CLIPS } from '../src/shell/anim/gunslinger-moves.ts';
import { LEECH_MOVE_CLIPS } from '../src/shell/anim/leech-moves.ts';
import { MOVE_CLIPS } from '../src/shell/anim/moves.ts';
import { createPoseClock, type PoseClock } from '../src/shell/anim/pose-clock.ts';
import { quadMoveFrame, quadPoseOf } from '../src/shell/anim/quad-animate.ts';
import { QUAD_MOVE_CLIPS } from '../src/shell/anim/quad-moves.ts';
import { QUAD_CLIPS } from '../src/shell/anim/quad-statuses.ts';
import { slimeMoveFrame, slimePoseOf } from '../src/shell/anim/slime-animate.ts';
import { SLIME_MOVE_CLIPS } from '../src/shell/anim/slime-moves.ts';
import { SLIME_CLIPS } from '../src/shell/anim/slime-statuses.ts';
import { SHADOW_MOVE_CLIPS } from '../src/shell/anim/shadow-moves.ts';
import { AIR_DASH, AIR_DASH_BACK, FLIGHT, GUARD_WALK, GUARD_WALK_BACK, PLANE_BACK, STATUS_CLIPS, WALK } from '../src/shell/anim/statuses.ts';
import { tentacleMoveFrame, tentaclePoseOf } from '../src/shell/anim/tentacle-animate.ts';
import { TENTACLE_CALM, TENTACLE_MOVE_CLIPS } from '../src/shell/anim/tentacle-moves.ts';
import { TENTACLE_CLIPS } from '../src/shell/anim/tentacle-statuses.ts';
import { buttonBit } from '../src/shell/input.ts';
import { length, rotate, sub, type Vec } from '../src/shell/rig/math.ts';
import { STAND } from '../src/shell/rig/poses.ts';
import { QUAD_STAND } from '../src/shell/rig/quad-poses.ts';
import { sampleQuad } from '../src/shell/rig/quad-sampler.ts';
import { sample, type Key, type Motion, type Sample } from '../src/shell/rig/sampler.ts';
import { BODIES, type Joint } from '../src/shell/rig/skeleton.ts';
import { SLIME_STAND } from '../src/shell/rig/slime-poses.ts';
import { sampleSlime } from '../src/shell/rig/slime-sampler.ts';
import { TENTACLE_STAND } from '../src/shell/rig/tentacle-poses.ts';
import { sampleTentacle } from '../src/shell/rig/tentacle-sampler.ts';
import { CHAIN_NAMES } from '../src/shell/rig/tentacle-skeleton.ts';
import { loadContext } from './helpers/context.ts';
import { expectOk } from './helpers/same.ts';

/** The styles that have a pose clip for each move. The task for the poses of a style adds its style here. */
const STYLES_WITH_CLIPS = ['brawler', 'bruiser', 'grappler', 'feral', 'ooze', 'tendril', 'shadow', 'beamtech', 'leech', 'gunslinger'] as const;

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
  gunslinger: styleRig(GUNSLINGER_MOVE_CLIPS, moveFrame, { ...STAND.keys[0], root: { x: 0, y: 0, yaw: 55 } }, (motion, frame) => sample(motion, frame, BODY)),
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

  it('show the stand for a jump startup, and a clip of its own for each other status', () => {
    expect(STATUS_CLIPS.jumpstart).toBe(STATUS_CLIPS.neutral);
    expect(new Set([...Object.values(STATUS_CLIPS), PLANE_BACK]).size).toBe(STATUSES.length);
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
      ...[...Object.values(STATUS_CLIPS), PLANE_BACK, WALK, GUARD_WALK, GUARD_WALK_BACK, AIR_DASH, AIR_DASH_BACK].map((c) => c.motion),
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

/** A body plan with its pose as points in metres, x to the front and z to the camera. The tail is not in the points. */
interface Plan {
  readonly id: string;
  readonly clips: PlanClips<unknown>;
  pointsOf(f: FighterState): Vec[];
  /** How far the body leans to the camera. */
  leanOf(f: FighterState): number;
  /** The most that a point moves in one tick of a change from or to the crouch, in metres. The tip of a long arm goes the farthest. */
  readonly step: number;
  /** The most that a point is away from the stand at the end of a plane change. The arms of the tentacle sway on a clock of their own. */
  readonly sway: number;
}
const joints = (pos: Readonly<Record<string, Vec>>): Vec[] => Object.entries(pos).filter(([j]) => !j.startsWith('tail')).map(([, p]) => p);
const PLANS: readonly Plan[] = [
  {
    id: 'fox', step: 0.75, sway: 0.01,
    clips: { status: STATUS_CLIPS, walk: WALK, guardWalk: GUARD_WALK, guardWalkBack: GUARD_WALK_BACK, planeBack: PLANE_BACK } as PlanClips<unknown>,
    pointsOf: (f) => joints(poseOf(f, ctx).pos),
    leanOf: (f) => { const { pos } = poseOf(f, ctx); return pos.head.z - pos.hips.z; },
  },
  {
    id: 'quad', step: 0.35, sway: 0.01, clips: QUAD_CLIPS as PlanClips<unknown>,
    pointsOf: (f) => joints(quadPoseOf(f, ctx).pos),
    leanOf: (f) => { const { pos } = quadPoseOf(f, ctx); return pos.head.z - pos.hips.z; },
  },
  {
    id: 'slime', step: 0.25, sway: 0.05, clips: SLIME_CLIPS as PlanClips<unknown>,
    pointsOf: (f) => [...slimePoseOf(f, ctx).points],
    leanOf: (f) => { const { points } = slimePoseOf(f, ctx); return (points.at(-1)?.z ?? 0) - (points[0]?.z ?? 0); },
  },
  {
    id: 'tentacle', step: 0.7, sway: 0.3, clips: TENTACLE_CLIPS as PlanClips<unknown>,
    pointsOf: (f) => { const s = tentaclePoseOf(f, ctx); return [s.core, ...CHAIN_NAMES.flatMap((name) => s.chains[name].points)]; },
    leanOf: (f) => rotate({ x: 0, y: 1, z: 0 }, tentaclePoseOf(f, ctx).rot).z,
  },
];
const playerOf = (s: GameState): FighterState => {
  const f = s.fighters[PLAYER];
  if (!f) throw new Error('no player');
  return f;
};
/** The held stick and buttons for a number of ticks. */
type Hold = readonly [ticks: number, x: -1 | 0 | 1, z: -1 | 0 | 1, ...buttons: Parameters<typeof buttonBit>[0][]];
/** The rules with no jump startup: the status `air` comes right after the crouch. */
const noStartup = makeContext({
  ...ctx.content, rules: { ...ctx.content.rules, movement: { ...ctx.content.rules.movement, jumpStartTicks: 0 } },
});
const HURT: readonly FighterStatus[] = ['hitstun', 'blockstun', 'launched', 'knockdown', 'getup', 'thrown'];
interface WayOut { readonly name: string; readonly low: number; readonly crouchTicks: number }
/**
 * The way out of the crouch of one fighter in the step from `before` to `s`, into a status that is no hit, with the low part on the first
 * tick of that status. The freeze of a hyper holds its first pose, so it does not count.
 */
function wayOut(before: GameState, s: GameState, id: number): WayOut[] {
  const [was, f] = [before.fighters[id], s.fighters[id]];
  if (!was || !f || was.status !== 'crouch' || f.status === 'crouch' || HURT.includes(f.status) || s.freeze > 0) return [];
  return [{ name: `tick ${s.tick}, crouch ${was.statusTicks} to ${f.status}`, low: lowPart(f, ctx), crouchTicks: was.statusTicks }];
}
/** The start of a game with one fighter. The dummy stands far away. `prepare` can change that. */
function startPlan(id: string, prepare: (s: GameState) => void = () => {}, rules = ctx): GameState {
  const state = createGame({ seed: 1, playerFighter: id }, rules);
  const dummy = state.fighters[DUMMY];
  if (dummy) dummy.pos.x = playerOf(state).pos.x + 60000;
  prepare(state);
  return state;
}
/** Plays the holds from a state, and gives the state of each tick, one after the other. A long run does not keep them all. */
function* playOn(state: GameState, holds: readonly Hold[], rules = ctx): Generator<GameState, void> {
  for (const [ticks, x, z, ...buttons] of holds) {
    const held: Command = { kind: 'input', fighter: PLAYER, x, z, buttons: buttons.reduce((mask, b) => mask | buttonBit(b), 0) };
    for (let i = 0; i < ticks; i++) yield (state = step(state, [held], rules).state);
  }
}
/** Plays the holds with one fighter, and gives the state of each tick. */
const playPlan = (id: string, holds: readonly Hold[], prepare?: (s: GameState) => void, rules = ctx): GameState[] =>
  [...playOn(startPlan(id, prepare, rules), holds, rules)];
/** The most that a part of the body moves from one state to the next one. The place of the fighter does not count. */
function moved(plan: Plan, a: FighterState, b: FighterState): number {
  const [p, q] = [plan.pointsOf(a), plan.pointsOf(b)];
  return Math.max(...p.map((v, i) => length(sub(q[i] ?? v, v))));
}
const PLANE_RULE = ctx.content.rules.planes.change;
const PLANE_TICKS = PLANE_RULE.startupTicks + PLANE_RULE.travelTicks + PLANE_RULE.recoveryTicks;

describe.each(PLANS)('the crouch and the plane change of the fighter $id', (plan) => {
  const make = (over: Partial<FighterState> = {}): FighterState => ({ ...playerOf(createGame({ seed: 1, playerFighter: plan.id }, ctx)), pos: { x: 50000, y: 0, z: 15000 }, ...over });

  it('goes down in 4 ticks from the stand, and stays down', () => {
    const down = playPlan(plan.id, [[20, 0, 0], [60, 0, 1]]).map(playerOf).filter((f) => f.status === 'crouch');
    expect(down.length).toBeGreaterThan(50);
    expect(LOW_TICKS).toBeGreaterThanOrEqual(3);
    expect(LOW_TICKS).toBeLessThanOrEqual(5);
    expect(down.slice(0, 6).map((f) => lowPart(f, ctx))).toEqual([0.25, 0.5, 0.75, 1, 1, 1]);
    expect(new Set(down.slice(4).map((f) => lowPart(f, ctx)))).toEqual(new Set([1]));
    // The held pose is a closed loop.
    const round = lastFrame(plan.clips.status.crouch.motion) / 2;
    expect(moved(plan, make({ status: 'crouch', statusTicks: 5 }), make({ status: 'crouch', statusTicks: 5 + round }))).toBeLessThan(1e-9);
    const top = (f: FighterState): number => Math.max(...plan.pointsOf(f).map((p) => p.y));
    const heights = down.slice(0, 4).map(top);
    heights.slice(1).forEach((h, i) => expect(h).toBeLessThan(heights[i] ?? 0));
    for (const f of down.slice(4)) expect(top(f)).toBeLessThan(0.75 * top(make()));
  });

  it('starts the next status from the low pose, with no jump of a part', () => {
    const next: Readonly<Record<string, Hold>> = {
      neutral: [12, 0, 0], guard: [12, 0, 0, 'guard'], jumpstart: [12, 0, -1], air: [12, 0, 0, 'jump'], plane: [12, 0, 0, 'plane-front'], move: [12, 0, 0, 'lp'],
    };
    for (const [status, hold] of Object.entries(next)) {
      const fs = playPlan(plan.id, [[20, 0, 0], [30, 0, 1], hold], undefined, status === 'air' ? noStartup : ctx).map(playerOf);
      const first = fs.findIndex((f, i) => i >= 50 && f.status === status);
      expect(first, status).toBeGreaterThan(0);
      const [low, now] = [fs[first - 1], fs[first]] as [FighterState, FighterState];
      expect(low.status, status).toBe('crouch');
      expect(lowPart(now, ctx), status).toBeGreaterThan(0.5);
      // The same tick after another status shows the clip with no way out of the crouch.
      const cut = moved(plan, low, { ...now, statusBefore: 'neutral' });
      expect(moved(plan, low, now), status).toBeLessThan(0.65 * cut);
      // The travel of a plane change starts after its startup, and it is a jump of its own. So is the first tick in the air after a jump startup.
      const own = status === 'plane' ? PLANE_RULE.startupTicks : status === 'jumpstart' ? ctx.content.rules.movement.jumpStartTicks : LOW_TICKS + 2;
      for (const i of range(first - 1, first + own - 2)) {
        expect(moved(plan, fs[i] as FighterState, fs[i + 1] as FighterState), `${status} ${i - first}`).toBeLessThan(plan.step);
      }
    }
  });

  it('shows no low start in the air after the jump startup, because the body stood up in it', () => {
    const fs = playPlan(plan.id, [[20, 0, 0], [30, 0, 1], [12, 0, 0, 'jump']]).map(playerOf);
    expect(fs.filter((f) => f.status === 'jumpstart').map((f) => lowPart(f, ctx))).toEqual([0.75, 0.5, 0.25, 0]);
    const air = fs.find((f) => f.status === 'air');
    if (!air) throw new Error('no jump');
    expect(lowPart(air, ctx)).toBe(0);
  });

  it('starts from a body that is half down after a crouch of 2 ticks', () => {
    const fs = playPlan(plan.id, [[20, 0, 0], [2, 0, 1], [6, 0, 0]]).map(playerOf);
    expect(fs.slice(20).map((f) => f.status)).toEqual(['crouch', 'crouch', ...Array<string>(6).fill('neutral')]);
    expect(fs.slice(20).map((f) => lowPart(f, ctx))).toEqual([0.25, 0.5, 0.375, 0.25, 0.125, 0, 0, 0]);
  });

  it('starts from the stand after a short status between the crouch and this one: the state keeps only one status before', () => {
    const fs = playPlan(plan.id, [[20, 0, 0], [30, 0, 1], [2, 0, 0], [6, 0, 0, 'guard']]).map(playerOf);
    expect(fs.slice(50).map((f) => [f.status, lowPart(f, ctx)])).toEqual([
      ['neutral', 0.75], ['neutral', 0.5], ...Array.from({ length: 6 }, () => ['guard', 0]),
    ]);
  });

  it('loses no way out of the crouch with the bot script', () => {
    let state = createGame(withOpponent({ seed: 1, playerFighter: plan.id, dummyFighter: 'dummy' }, ctx), ctx);
    const player = makeKeyPlayer(1);
    let held: InputState = { x: 0, z: 0, buttons: 0 };
    const ways: WayOut[] = [];
    for (let i = 0; i < 6000; i++) {
      const before = state;
      const next = keyFrameCommands(player.next(state, ctx), held, state);
      held = next.held;
      state = step(state, next.commands, ctx).state;
      ways.push(...wayOut(before, state, PLAYER));
    }
    expect(ways.length).toBeGreaterThan(5);
    expect(ways.filter(({ low }) => low === 0)).toEqual([]);
  });

  it('goes through the crouch of a quarter circle into the special with no jump of a part', () => {
    const fs = playPlan(plan.id, [[20, 0, 0], [4, 0, 1], [3, 1, 1], [3, 1, 0], [20, 1, 0, 'lp']]).map(playerOf);
    const special = fs.findIndex((f) => f.status === 'move');
    expect(ctx.moveById.get(fs[special]?.move?.moveId ?? '')?.input.motion).toBe('qcf');
    expect(fs.slice(20, special).some((f) => f.status === 'crouch')).toBe(true);
    for (const i of range(20, special + 1)) expect(moved(plan, fs[i - 1] as FighterState, fs[i] as FighterState), String(i)).toBeLessThan(plan.step);
  });

  it.each(['manual', 'easy'] as const)('starts from the low pose also after a move, a jump and a plane change, with the input mode %s', (inputMode) => {
    const before: Readonly<Record<string, readonly Hold[]>> = {
      move: [[3, 0, 0, 'lp'], [70, 0, 1]], jump: [[3, 0, 0, 'jump'], [80, 0, 1]], plane: [[3, 0, 0, 'plane-front'], [40, 0, 1]], walk: [[30, 1, 0], [20, 0, 1]],
    };
    for (const [name, holds] of Object.entries(before)) {
      const fs = playPlan(plan.id, [[20, 0, 0], ...holds, [10, 0, 0]], (s) => { playerOf(s).inputMode = inputMode; }).map(playerOf);
      const up = fs.slice(-10);
      expect(fs.at(-11)?.status, name).toBe('crouch');
      expect(up.slice(0, 5).map((f) => lowPart(f, ctx)), name).toEqual([0.75, 0.5, 0.25, 0, 0]);
      // The way down starts from the stand.
      const down = fs.findLastIndex((f, i) => f.status === 'crouch' && fs[i - 1]?.status !== 'crouch');
      expect(lowPart(fs[down] as FighterState, ctx), name).toBe(0.25);
    }
  });

  it('starts from the low pose also after an attack that hit: its hit stop is no hit on this fighter', () => {
    const fs = playPlan(plan.id, [[20, 0, 0], [3, 0, 0, 'lp'], [60, 0, 0], [20, 0, 1], [10, 0, 0]], (s) => {
      const dummy = s.fighters[DUMMY];
      if (dummy) dummy.pos.x = playerOf(s).pos.x + 9000;
    }).map(playerOf);
    expect(fs.at(-1)?.input.stopTicks).toBeGreaterThan(0);
    expect(fs.at(-11)?.status).toBe('crouch');
    expect(fs.slice(-10, -5).map((f) => lowPart(f, ctx))).toEqual([0.75, 0.5, 0.25, 0, 0]);
  });

  it('shows no low start when a move ends and the stick left Down before that', () => {
    // The runs are equal until the release, so each release goes on from one run that holds Down.
    const down = playPlan(plan.id, [[20, 0, 0], [20, 0, 1], [30, 0, 1, 'lp']]);
    for (const release of range(1, 30)) {
      const same = down.slice(0, 40 + release);
      const fs = [...same, ...playOn(same.at(-1) as GameState, [[60, 0, 0]])].map(playerOf);
      const ended = fs.findIndex((f, i) => i > 0 && f.status === 'neutral' && fs[i - 1]?.status === 'move');
      if (ended > 0) expect(lowPart(fs[ended] as FighterState, ctx), String(release)).toBe(0);
    }
  });

  it.each(['manual', 'easy'] as const)('never shows a low start after a status that was not low, with the input mode %s', (inputMode) => {
    // The true answer comes from the status of each tick. The state keeps one status before this one, and for an older one the pose says 0.
    let seed = 7;
    const random = (n: number): number => (seed = (seed * 48271) % 2147483647) % n;
    const buttons = ['lp', 'hk', 'jump', 'guard', 'plane-front', 'plane-back'] as const;
    const holds = range(1, 260).map((): Hold => {
      const button = buttons[random(24)];
      return [1 + random(40),([0, 0, 1, -1] as const)[random(4)] ?? 0, ([1, 1, 0, 1, -1] as const)[random(5)] ?? 0, ...(button ? [button] : [])];
    });
    const from = startPlan(plan.id, (s) => {
      const dummy = s.fighters[DUMMY];
      if (dummy) dummy.pos.x = playerOf(s).pos.x + 9000;
      playerOf(s).inputMode = inputMode;
    });
    let start = 0;
    let known = 0;
    /** The status of now came right after a crouch that started from the stand. */
    let direct = false;
    let crouchFrom = 0;
    let before: FighterState | null = null;
    let i = -1;
    const check = (f: FighterState, before: FighterState): void => {
      if (f.status !== before.status || f.statusTicks < before.statusTicks) {
        const part = Math.min(1, before.statusTicks / LOW_TICKS);
        direct = before.status === 'crouch' && crouchFrom === 0;
        start = before.status === 'crouch' ? Math.min(1, start + part) : start * (1 - part);
        if (f.status === 'crouch') crouchFrom = start;
      }
      const ticks = f.statusTicks;
      const truth = f.status === 'crouch' ? Math.min(1, start + ticks / LOW_TICKS) : start * Math.max(0, 1 - ticks / LOW_TICKS);
      const shown = lowPart(f, ctx);
      const name = (): string => `tick ${i}, ${before.status} to ${f.status}: ${shown} and not ${truth}`;
      expectOk(shown <= truth + 1e-9, name);
      if (ticks < LOW_TICKS && direct && f.status !== 'move' && !HURT.includes(f.status)) {
        known += 1;
        expectOk(Math.abs(shown - truth) < 5e-10, name);
      }
    };
    for (const s of playOn(from, holds)) {
      const f = playerOf(s);
      i += 1;
      if (before) check(f, before);
      before = f;
    }
    expect(known).toBeGreaterThan(40);
  });

  it('shows the exact first active pose of a move from the crouch, and a hit at once', () => {
    const fs = playPlan(plan.id, [[20, 0, 0], [30, 0, 1], [30, 0, 0, 'lp']]).map(playerOf);
    const active = fs.filter((f) => f.move && f.move.frame > (ctx.moveById.get(f.move.moveId)?.startup ?? Infinity));
    expect(active.length).toBeGreaterThan(0);
    for (const f of active) expect(lowPart(f, ctx)).toBe(0);
    const crouch = fs[45] as FighterState;
    for (const status of HURT) {
      for (const statusTicks of [0, 1, 2]) {
        expect(lowPart({ ...crouch, status, statusTicks, ticksLeft: 12, statusBefore: 'crouch', ticksBefore: 25 }, ctx), status).toBe(0);
      }
    }
  });

  it('winds up, travels and settles on the ticks of the rule, and ends in the stand', () => {
    const marks = [0, PLANE_RULE.startupTicks, PLANE_RULE.startupTicks + PLANE_RULE.travelTicks, PLANE_TICKS];
    for (const { motion, clock } of [plan.clips.status.plane, plan.clips.planeBack]) {
      expect(clock).toBe('span');
      const frames = motion.keys.map((k) => k.f);
      expect(frames).toEqual(expect.arrayContaining(marks));
      expect(frames.at(-1)).toBe(PLANE_TICKS);
      // A pose between the start and the end of the travel is the loud one.
      expect(frames.some((f) => f > (marks[1] ?? 0) && f < (marks[2] ?? 0))).toBe(true);
    }
    for (const planeTo of [0, 2]) {
      const end = make({ status: 'plane', statusTicks: PLANE_TICKS, ticksLeft: 0, planeTo, pos: { x: 50000, y: 0, z: planeTo ? 25000 : 5000 } });
      expect(moved(plan, end, make({ statusTicks: 0 })), String(planeTo)).toBeLessThan(plan.sway);
    }
  });

  it('leans to the plane that it goes to, for both facings and for each way between the planes', () => {
    const { zTmm } = ctx.content.rules.planes;
    const middle = PLANE_RULE.startupTicks + 2;
    for (const facing of [1, -1] as const) {
      for (const [from, button, side] of [[1, 'plane-front', 1], [1, 'plane-back', -1], [0, 'plane-front', 1], [2, 'plane-back', -1]] as const) {
        const fs = playPlan(plan.id, [[5, 0, 0], [3, 0, 0, button], [30, 0, 0]], (s) => {
          const [me, dummy] = s.fighters;
          if (!me || !dummy) throw new Error('no fighters');
          me.pos.z = zTmm[from] ?? 0;
          me.facing = facing;
          dummy.pos.x = me.pos.x + 60000 * facing;
        }).map(playerOf).filter((f) => f.status === 'plane');
        const name = `${button} from ${from}, facing ${facing}`;
        expect(fs.length, name).toBeGreaterThanOrEqual(PLANE_TICKS - 1);
        // The side is the same on each tick, also in the recovery on the middle plane.
        expect(new Set(fs.map((f) => planeSide(f, ctx))), name).toEqual(new Set([side]));
        expect(plan.leanOf(fs[middle - 1] as FighterState) * side, name).toBeGreaterThan(0.08);
      }
    }
  });

  it('puts no part more than 0.02 m under the floor', () => {
    const states: FighterState[] = [
      ...range(1, 60).map((statusTicks) => make({ status: 'crouch', statusTicks })),
      ...[0, 2].flatMap((planeTo) => range(1, PLANE_TICKS).map((t) => make({ status: 'plane', statusTicks: t, ticksLeft: PLANE_TICKS - t, planeTo }))),
    ];
    // The skin of the biped is 0.05 m under its ankle in the stand, and that is its floor. The other bodies have the floor at 0.
    // The paws of the quadruped bend, so `shell-anim-quad.test.ts` checks the vertices of its model.
    const stand = make({ statusTicks: 0 });
    const floor = plan.id === 'fox' ? Math.min(poseOf(stand, ctx).pos.footL.y, poseOf(stand, ctx).pos.footR.y) - 0.05 : 0;
    if (plan.id === 'quad') return;
    for (const f of states) expect(Math.min(...plan.pointsOf(f).map((p) => p.y)), `${f.status} ${f.planeTo} ${f.statusTicks}`).toBeGreaterThan(floor - 0.02);
  });

  it('shows a new pose on each second tick (the look rule L21)', () => {
    const states = playPlan(plan.id, [[20, 0, 0], [12, 0, 1], [3, 0, 0, 'plane-front'], [20, 0, 0]]);
    const clock = createPoseClock(true);
    const shown = states.map((s) => { clock.note(s); return playerOf(clock.shown(s, PLAYER)); });
    for (const status of ['crouch', 'plane'] as const) {
      const ticks = states.flatMap((s, i) => (playerOf(s).status === status ? [i] : []));
      expect(ticks.length).toBeGreaterThan(8);
      ticks.forEach((i, tick) => expect(plan.pointsOf(shown[i] as FighterState), `${status} ${tick}`).toEqual(plan.pointsOf(playerOf(states[i - (tick % 2)] as GameState))));
    }
  });
});

describe('two fighters that attack with seeded random keys', () => {
  let seed = 11;
  const random = (n: number): number => (seed = (seed * 48271) % 2147483647) % n;
  let state = createGame({ seed: 1, playerFighter: 'fox', dummyFighter: 'quad', dummyControl: 'player' }, ctx);
  const until = [0, 0];
  const held: Command[] = [];
  const ways: WayOut[] = [];
  /** Each fighter on the first tick of a hit that found it in the crouch. */
  const hits: FighterState[] = [];
  for (let tick = 0; tick < 8000; tick++) {
    for (const id of [PLAYER, DUMMY]) {
      if (tick < (until[id] ?? 0)) continue;
      until[id] = tick + 1 + random(14);
      const button = random(16);
      held[id] = {
        kind: 'input', fighter: id, x: ([0, 1, -1] as const)[random(3)] ?? 0, z: ([1, 1, 0, -1] as const)[random(4)] ?? 0,
        buttons: button < 10 ? 1 << button : 0,
      };
    }
    const before = state;
    state = step(state, held, ctx).state;
    ways.push(...[PLAYER, DUMMY].flatMap((id) => wayOut(before, state, id)));
    hits.push(...state.fighters.filter((f) => HURT.includes(f.status) && before.fighters[f.id]?.status === 'crouch'));
  }

  it('lose no way out of the crouch, and each one starts at least as low as the crouch was long', () => {
    expect(ways.length).toBeGreaterThan(80);
    expect(ways.filter(({ low }) => low === 0)).toEqual([]);
    // The shortest startup of a move has less time for the way up, so its first tick is a little higher.
    for (const { name, low, crouchTicks } of ways) {
      if (!name.endsWith('move')) expect(low, name).toBeCloseTo(0.75 * Math.min(1, crouchTicks / LOW_TICKS), 9);
    }
  });

  it('show each hit on a crouching fighter at once', () => {
    expect(hits.length).toBeGreaterThan(0);
    for (const f of hits) expect(lowPart(f, ctx), f.status).toBe(0);
  });
});

describe('the crouch of the biped', () => {
  it('has the top of the head at 57 to 67 percent of the stand, inside its box, with one hand near the floor', () => {
    const top = (over: Partial<FighterState>): number => poseOf(fighter(over), ctx).pos.headTop.y;
    const { boxes } = ctx.content.fighters.find((x) => x.id === 'fox') ?? {};
    for (const statusTicks of range(LOW_TICKS, 60)) {
      const over = { status: 'crouch', statusTicks } as const;
      const part = top(over) / top({ statusTicks: 0 });
      expect(part, String(statusTicks)).toBeGreaterThanOrEqual(0.57);
      expect(part, String(statusTicks)).toBeLessThanOrEqual(0.67);
      expect(top(over)).toBeLessThan(((boxes?.crouch?.h ?? 0) / 10000) * 1.1);
      const { pos } = poseOf(fighter(over), ctx);
      expect(Math.min(pos.handEndL.y, pos.handEndR.y)).toBeLessThan(0.2);
      // Both feet hold the floor.
      expect(Math.max(pos.toeL.y, pos.toeR.y)).toBeLessThan(0.05);
    }
  });

  it('holds the exact first pose of a hyper in its freeze, also from the crouch', () => {
    const states = playPlan('fox', [[20, 0, 0], [4, 0, 1], [3, 1, 1], [1, 1, 0], [40, 0, 0, 'lp', 'mp']], fullMeter);
    const frozen = states.filter((s) => s.freeze > 0).map(playerOf);
    expect(frozen.length).toBeGreaterThan(10);
    for (const f of frozen) expect(lowPart(f, ctx)).toBe(0);
  });
});

// The lint scan of the pose modules is in lint-pure-modules.test.ts.
