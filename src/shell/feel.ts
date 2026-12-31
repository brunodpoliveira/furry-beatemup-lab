// The feel of a hit. This module turns the core events into cues: what happened, where, how strong and for how many ticks.
// The camera, the flash, the body shake, the sparks and the dust all read the same cues. A sound can read them too.
// Pure: no DOM, no clock, no random source and no Three.js. It reads the core state and never writes it.
// Every value comes from ticks, so a paused page holds its picture, and the same events give the same picture.

import type { Move, Strength } from '../content/schema.ts';
import {
  bodyScale, clamp, currentMove, hurtBox, massScale, placeBox, step,
  type Facing, type FighterState, type GameEvent, type GameState, type StepContext, type Vec3,
} from '../core/index.ts';
import { CRASH_LOOKS } from './anim/shot-looks.ts';

/** Core lengths are tenths of a millimetre. The camera and the shakes use metres. */
const M = 1 / 10000;

// --- the cues ---------------------------------------------------------------------------------------------------

/**
 * hit, guard: one hit on a body. launch, spike: the same hit also sends the body up or down. hyper: the first frame of a hyper.
 * land, fall, bounce, jump, dash: a body and the floor. air-dash: a dash that touches no floor.
 * plane-change: a body starts to go to another plane. plane-refused: there is no plane on that side.
 * Of a hyper only. slam: a hold ends with a slam. crash: a hit window that breaks the floor (`CRASH_LOOKS`). window: another hit window
 * after the first one starts. Proposal, not confirmed by Bruno.
 * grow, shrink: a body gets to another step of its mass. Proposal, not confirmed by Bruno.
 */
export type CueKind = 'hit' | 'guard' | 'launch' | 'spike' | 'hyper' | 'land' | 'fall' | 'bounce' | 'jump' | 'dash' | 'air-dash'
  | 'plane-change' | 'plane-refused' | 'slam' | 'crash' | 'window' | 'grow' | 'shrink';

export interface FeelCue {
  readonly kind: CueKind;
  /** The state tick of the first frame that shows it. */
  readonly tick: number;
  /** The time that the camera or the dust uses, in ticks. */
  readonly ticks: number;
  /** The place in core units: the contact point of a hit, or the floor under the body. */
  readonly at: Vec3;
  /** The body that the cue is about: the target of a hit. */
  readonly fighter: number;
  /** From 0 to 1000. */
  readonly power: number;
  /** Along the stage: away from the attacker for a hit, the way of a dash, and the facing for a plane change. 0: no direction. */
  readonly dir: -1 | 0 | 1;
  /** The move that caused it, and its strength. Null for a cue of the floor. */
  readonly moveId: string | null;
  readonly strength: Strength | null;
  /** The ticks that the body stays white or tinted. 0: no flash. */
  readonly flashTicks: number;
  /**
   * The star of this blow has no white first drawing, and it is smaller: a blow with no flash, and each later hit of a beam.
   * For a cue of the floor: its dust is the small cloud.
   */
  readonly small: boolean;
  /** The ticks of the hit stop. The body shakes in them. */
  readonly stopTicks: number;
  /** One more hit of the same move, soon after the last one. A beam gives many. It is a rumble, not a new blow. */
  readonly repeat: boolean;
  /** A beam gave this hit. */
  readonly beam: boolean;
  /** A hit in the hold of a grab. */
  readonly hold: boolean;
  /** A cue of the floor with no cloud: another cloud of the same hyper is there. The sound still comes. */
  readonly noDust?: true;
  /** A cue of the floor while a hyper plays, or a hit of a hyper in `effects.ts`. Its dust or its star stands still (rule L17). */
  readonly calm?: true;
  /** A hit of a hyper, and more blows of the same hyper follow. It does not move the picture. */
  readonly more?: true;
  /** The place of the hit window in the data of the move, from 0. Only for `crash` and `window`. */
  readonly window?: number;
  /** The size that the body shows at the start of the cue, as a part of its new size. Only for `grow` and `shrink`. */
  readonly sizeFrom?: number;
  /** True: the armor of the body or of its move took this hit. The body flinches one time: it does not flash and it does not shake. */
  readonly armor: boolean;
  /** The hits that the armor of the move can still take after this one. Null: the armor of a move did not take this hit. */
  readonly armorLeft: number | null;
}

/** No shake is longer than this. */
export const MAX_SHAKE_TICKS = 20;
/** A second hit of the same move in fewer ticks than this is a repeat. */
export const REPEAT_TICKS = 12;
/**
 * The flash limit of one body (rule L17), in ticks. Proposal, not confirmed by Bruno. A body gets at most `most` flashes in each
 * `window`. A blow gets a flash only when the last one is as old as its gap: the strong hits get the flashes of a fast combo.
 */
export const FLASH_LIMIT = {
  window: 64,
  most: 3,
  /** For the hits in a hold. The last flash stays free for the slam at its end: its launch mark and its dust are one large light change. */
  holdMost: 2,
  /** For a hit, by its strength. */
  gap: { light: 40, medium: 40, heavy: 12, special: 12, hyper: 12 } satisfies Readonly<Record<Strength, number>>,
  /** For one more hit or guard of the same beam. */
  beamGap: 20,
  guardGap: 12,
} as const;

/** The damage adds at most `DAMAGE_PART`. It is less than one step of this table, so a stronger move is always stronger. */
const BASE_POWER: Readonly<Record<Strength, number>> = { light: 150, medium: 320, heavy: 500, special: 670, hyper: 840 };
const DAMAGE_PART = 150;
const GUARD_PART = 0.4;
const FLASH: Readonly<Record<Strength, number>> = { light: 2, medium: 3, heavy: 4, special: 4, hyper: 4 };
const GUARD_FLASH = 3;
/** An armored hit has this part of the power of a normal hit. */
const ARMOR_PART = 0.6;
/** The body in a beam leans away from it by this much in metres. */
const BEAM_LEAN = 0.04;
/** The lean holds for this many ticks after each hit. It is longer than the time between two hits of a beam. */
const BEAM_HOLD_TICKS = 8;
/** Then the body comes back in this many ticks. */
const BEAM_BACK_TICKS = 6;
/** The time of the flinch of an armored body in ticks, and its size in metres for a power of 0 and of 1000. */
export const FLINCH_TICKS = 8;
const FLINCH_SIZE = [0.05, 0.12] as const;

/** The strength of one hit, from 0 to 1000. `damage` is the damage that the hit did, or the chip damage. */
export function hitPower(strength: Strength, damage: number, guarded = false): number {
  const power = BASE_POWER[strength] + clamp(damage, 0, DAMAGE_PART);
  return Math.round(guarded ? power * GUARD_PART : power);
}

/** The last known place of a projectile. `projectile_ended` has only the id, and the state no longer has the object. */
export interface ProjectileTrack {
  readonly owner: number;
  readonly moveId: string;
  readonly pos: Vec3;
}
export type ProjectileTracks = ReadonlyMap<number, ProjectileTrack>;

/** The place after one more tick of flight. A projectile moves before it ends. */
function flown(pos: Vec3, facing: Facing, move: Move): Vec3 {
  const { speed = 0, speedY = 0 } = move.projectile ?? {};
  // A shot that goes down ends at the floor and not under it.
  return { ...pos, x: pos.x + facing * speed, y: Math.max(0, pos.y + speedY) };
}

/** The place where the shot of a move starts, or null for a move with no shot. */
export function shotStart(owner: FighterState, move: Move): Vec3 | null {
  if (!move.projectile) return null;
  const { x, y } = move.projectile.offset;
  return { x: owner.pos.x + owner.facing * x, y: owner.pos.y + y, z: owner.pos.z };
}

/** The place where each projectile of the state is on the next tick. */
export function trackProjectiles(state: GameState, ctx: StepContext): ProjectileTracks {
  const tracks = new Map<number, ProjectileTrack>();
  for (const p of state.projectiles) {
    const move = ctx.moveById.get(p.moveId);
    if (move) tracks.set(p.id, { owner: p.owner, moveId: p.moveId, pos: flown(p.pos, p.facing, move) });
  }
  return tracks;
}

/** The tracks with the projectiles that start on this tick. One can end on the tick that makes it, so no state ever shows it. */
export function withSpawned(before: ProjectileTracks, events: readonly GameEvent[], state: GameState, ctx: StepContext): ProjectileTracks {
  const tracks = new Map(before);
  for (const { name, detail } of events) {
    if (name !== 'projectile_spawned') continue;
    const owner = state.fighters[Number(detail.owner)];
    const move = ctx.moveById.get(String(detail.moveId));
    const start = owner && move ? shotStart(owner, move) : null;
    if (!owner || !move || !start) continue;
    tracks.set(Number(detail.id), { owner: owner.id, moveId: move.id, pos: flown(start, owner.facing, move) });
  }
  return tracks;
}

/** The place where a hit touches: the near side of the target, at the height of the thing that hits. */
export function contactPoint(attacker: FighterState, target: FighterState, move: Move, tracks: ProjectileTracks, ctx: StepContext): Vec3 {
  const body = hurtBox(target, ctx);
  const shot = move.projectile ? [...tracks.values()].find((t) => t.owner === attacker.id && t.moveId === move.id) : undefined;
  let fromX = attacker.pos.x;
  let y = (body.y0 + body.y1) / 2;
  if (shot) {
    fromX = shot.pos.x;
    y = shot.pos.y;
  } else {
    const frame = attacker.move?.moveId === move.id ? attacker.move.frame : 0;
    const box = move.beam?.box ?? (move.hits.find((h) => frame >= h.fromFrame && frame <= h.toFrame) ?? move.hits[0])?.box;
    if (box) {
      const placed = placeBox(box, attacker.pos, attacker.facing, bodyScale(attacker, ctx), ctx);
      y = (Math.max(placed.y0, body.y0) + Math.min(placed.y1, body.y1)) / 2;
    }
  }
  return { x: clamp(fromX, body.x0, body.x1), y: clamp(y, body.y0, body.y1), z: target.pos.z };
}

const FLOOR_CUES: Readonly<Partial<Record<GameEvent['name'], { kind: CueKind; power: number }>>> = {
  bounced: { kind: 'bounce', power: 900 },
  knocked_down: { kind: 'fall', power: 700 },
  landed: { kind: 'land', power: 400 },
  jumped: { kind: 'jump', power: 350 },
  dash_started: { kind: 'dash', power: 300 },
  // The dust of a dash (the rule S12 of the planes design), with less power. Proposal, not confirmed by Bruno.
  // With the power of a dash, the clouds of 4 changes in a row flicker over more of the picture than rule L17 permits.
  plane_change_started: { kind: 'plane-change', power: 40 },
};
/**
 * A plane change that cannot start: the power of its cue, and the small shake of the body in metres and in ticks (rule S14).
 * Proposal, not confirmed by Bruno.
 */
const REFUSED = { power: 250, size: 0.024, ticks: 8 } as const;
// Proposal, not confirmed by Bruno: the shakes of the floor in a hyper. They also come when the blow hits nobody.
const SLAM_POWER = 900;
/** The burst round the body, and then the ring that goes out. */
const CRASH_POWER = { crash: 950, shock: 700 } as const;
const AIR_DASH_POWER = 300;
/**
 * A body that gets to another step of its mass. The picture goes from the old size to the new one in `ticks`. It goes past the new size one
 * time, by the part `over`, at the age `peak`. The boxes of the core change at once. Proposal, not confirmed by Bruno.
 */
export const GROWTH = { ticks: 12, peak: 8, over: 0.08, power: 500 } as const;
const DUST_TICKS = 18;
/**
 * In a hyper and in the second after it, a new cloud is at least this far from each cloud of the last second, in core units. A body that
 * bounces, lands and falls at one place makes three clouds, and the place then goes light and dark again and again (rule L17).
 */
const DUST_APART = 25000;
/** The camera stays near for these ticks. Then it goes back. */
const NEAR_TICKS = { launch: 12, spike: 14, hyper: 24 } as const;

/** How the hit sends the body: the `launched` event of the same tick and the data of the move tell it. */
function sendOf(events: readonly GameEvent[], target: number, move: Move): 'launch' | 'spike' | null {
  const vy = events.find((e) => e.name === 'launched' && e.detail.target === target)?.detail.vy;
  if (typeof vy !== 'number') return null;
  if (vy < 0) return 'spike';
  // Each hit on a body in the air gives `launched`. Only a move with launch data is a launcher.
  const hits = [...move.hits, move.projectile?.hit, move.beam?.hit];
  return hits.some((h) => h?.launch) ? 'launch' : null;
}

/** A blow of a hyper on the floor under a body. It has no flash of its own. */
function floorCue(kind: 'slam' | 'crash' | 'window', power: number, f: FighterState, move: Move, tick: number): FeelCue {
  return {
    kind, tick, ticks: shakeTicks(power), at: { x: f.pos.x, y: 0, z: f.pos.z }, fighter: f.id, power, dir: 0, moveId: move.id, strength: move.strength,
    flashTicks: 0, small: false, stopTicks: 0, repeat: false, beam: false, hold: false, armor: false, armorLeft: null,
  };
}

/** The cue of one hit window of a hyper, or null when the window has none. The first window has one only when it breaks the floor. */
function windowCue(f: FighterState, move: Move, i: number, tick: number): FeelCue | null {
  if (move.group !== 'hyper') return null;
  const crash = CRASH_LOOKS[move.id]?.windows[i];
  if (crash) return { ...floorCue('crash', CRASH_POWER[crash], f, move, tick), window: i };
  return i > 0 ? { ...floorCue('window', 0, f, move, tick), window: i } : null;
}

/** True for a strike of a hyper with a later hit window or a next part. A beam and a hold have one push for all their hits. */
function moreFollow(attacker: FighterState, move: Move): boolean {
  if (move.group !== 'hyper' || move.beam) return false;
  const frame = attacker.move?.moveId === move.id ? attacker.move.frame : Infinity;
  return move.link !== undefined || move.hits.some((h) => h.fromFrame > frame);
}

/** The move and the frame that each fighter plays, as one text. */
type Frames = ReadonlyMap<number, string>;
const framesOf = (state: GameState): Frames =>
  new Map(state.fighters.flatMap((f) => (f.move ? [[f.id, `${f.move.moveId} ${f.move.frame}`] as const] : [])));

/**
 * The cues of the hit windows after the first one. No event tells their start, so they come from the frame of the move. `before` has the
 * frames of the tick before: a hit stop or a freeze holds a frame, and its cue must come one time.
 */
function laterWindowCues(state: GameState, before: Frames, ctx: StepContext): FeelCue[] {
  const now = framesOf(state);
  return state.fighters.flatMap((f) => {
    const move = f.move && ctx.moveById.get(f.move.moveId);
    if (!move || now.get(f.id) === before.get(f.id)) return [];
    return move.hits.flatMap((hit, i) => (i > 0 && hit.fromFrame === f.move?.frame ? windowCue(f, move, i, state.tick) ?? [] : []));
  });
}

/** The flashes of a body in the window of the flash limit. `recent` holds the cues of at least the last `FLASH_LIMIT.window` ticks. */
function flashesOf(target: number, tick: number, recent: readonly FeelCue[]): readonly FeelCue[] {
  return recent.filter((c) => c.fighter === target && c.flashTicks > 0 && tick - c.tick < FLASH_LIMIT.window);
}

/** True when a new blow gives its body a flash. `inHold`: it is a hit in the hold of a grab. */
function getsFlash(move: Move, target: number, guarded: boolean, inHold: boolean, tick: number, recent: readonly FeelCue[]): boolean {
  const { most, holdMost, gap, beamGap, guardGap } = FLASH_LIMIT;
  const flashes = flashesOf(target, tick, recent);
  if (flashes.length >= (inHold ? holdMost : most)) return false;
  const inBeam = move.beam !== null && recent.some((c) => c.fighter === target && c.moveId === move.id && (c.kind === 'hit' || c.kind === 'guard'));
  const wait = inBeam ? beamGap : guarded ? guardGap : gap[move.strength];
  // The tint of a guard is no white flash, so only a blow of the same move waits for it.
  return !flashes.some((c) => (c.kind === 'hit' || c.moveId === move.id) && tick - c.tick < wait);
}

/**
 * The cues that start on this tick. `state` is the state after the tick. `before` is `trackProjectiles` of the state before it.
 * `recent` holds the cues of the last ticks. It tells a new blow from one more hit of a beam.
 * With `flashes` false, there is no large flash: each blow is small, its body does not change its color, and each dust cloud is small.
 */
export function feelCues(
  events: readonly GameEvent[], state: GameState, before: ProjectileTracks, ctx: StepContext, recent: readonly FeelCue[] = [], flashes = true,
): FeelCue[] {
  const cues: FeelCue[] = [];
  const tracks = withSpawned(before, events, state, ctx);
  const plain = { tick: state.tick, moveId: null, strength: null, flashTicks: 0, small: false, stopTicks: 0, repeat: false, beam: false, hold: false, armor: false, armorLeft: null } as const;
  for (const { name, detail } of events) {
    const move = ctx.moveById.get(String(detail.moveId));
    if (name === 'hit' || name === 'guarded') {
      const attacker = state.fighters[Number(detail.attacker)];
      const target = state.fighters[Number(detail.target)];
      if (!attacker || !target || !move) continue;
      const guarded = name === 'guarded';
      const { strength } = move;
      const moveArmor = detail.armor === 'move';
      const armor = moveArmor || detail.armor === true;
      const full = hitPower(strength, Number(guarded ? detail.chip : detail.damage), guarded);
      const power = armor ? Math.round(full * ARMOR_PART) : full;
      const same = recent.filter((c) => c.moveId === move.id && c.fighter === target.id && (c.kind === 'hit' || c.kind === 'guard'));
      const flash = flashes && !armor && getsFlash(move, target.id, guarded, detail.hold === true, state.tick, [...recent, ...cues]);
      const repeat = same.some((c) => state.tick - c.tick < REPEAT_TICKS);
      const cue: FeelCue = {
        kind: guarded ? 'guard' : 'hit', tick: state.tick, ticks: shakeTicks(power),
        at: contactPoint(attacker, target, move, tracks, ctx), fighter: target.id, power,
        dir: target.pos.x === attacker.pos.x ? attacker.facing : target.pos.x > attacker.pos.x ? 1 : -1,
        moveId: move.id, strength,
        flashTicks: !flash ? 0 : guarded ? GUARD_FLASH : FLASH[strength],
        // The star of a beam burns with one size, so only the body gets the later flashes.
        small: !flash || (move.beam !== null && repeat),
        stopTicks: Number(detail.hitStop),
        repeat,
        beam: move.beam !== null,
        hold: detail.hold === true,
        armor, armorLeft: moveArmor ? Number(detail.armorLeft) : null,
        ...(moreFollow(attacker, move) ? { more: true } as const : {}),
      };
      cues.push(cue);
      const send = guarded || armor ? null : sendOf(events, target.id, move);
      if (send) cues.push({ ...cue, kind: send, ticks: NEAR_TICKS[send], flashTicks: 0, stopTicks: 0 });
    } else if (name === 'freeze_started') {
      const f = state.fighters[Number(detail.fighter)];
      if (!f || !move) continue;
      cues.push({
        ...plain, kind: 'hyper', ticks: NEAR_TICKS.hyper, at: { ...f.pos }, fighter: f.id, power: BASE_POWER[move.strength], dir: 0,
        moveId: move.id, strength: move.strength,
      });
    } else if (name === 'grab_ended') {
      const target = state.fighters[Number(detail.target)];
      if (target && move?.group === 'hyper' && detail.end === 'slam') cues.push(floorCue('slam', SLAM_POWER, target, move, state.tick));
    } else if (name === 'move_active') {
      const f = state.fighters[Number(detail.fighter)];
      const cue = f && move ? windowCue(f, move, 0, state.tick) : null;
      if (cue) cues.push(cue);
    } else if (name === 'mass_changed') {
      const f = state.fighters[Number(detail.fighter)];
      const steps = Number(detail.stepTo) - Number(detail.stepFrom);
      if (!f || steps === 0) continue;
      const scaleOf = (points: unknown): number => massScale({ fighterId: f.fighterId, mass: Number(points) }, ctx);
      // The last change can still show. Then this one goes on from the size of the picture.
      const sizeFrom = (bodySize([...recent, ...cues], f.id, state.tick) * scaleOf(detail.from)) / scaleOf(detail.to);
      cues.push({
        ...plain, kind: steps > 0 ? 'grow' : 'shrink', power: GROWTH.power, ticks: GROWTH.ticks, at: { ...f.pos }, fighter: f.id, dir: 0, sizeFrom,
      });
    } else if (name === 'plane_change_refused') {
      const f = state.fighters[Number(detail.fighter)];
      if (f) cues.push({ ...plain, kind: 'plane-refused', power: REFUSED.power, ticks: REFUSED.ticks, at: { ...f.pos }, fighter: f.id, dir: 0 });
    } else {
      const floor = FLOOR_CUES[name];
      const f = state.fighters[Number(detail.fighter ?? detail.target)];
      // A jump in the air touches no floor.
      if (!floor || !f || (name === 'jumped' && detail.kind === 'air')) continue;
      const isChange = floor.kind === 'plane-change';
      const dir = floor.kind === 'dash' || isChange ? ((detail.back === true ? -f.facing : f.facing) as Facing) : 0;
      if (name === 'dash_started' && detail.air === true) {
        // It touches no floor, so it gives no dust. The place is the middle of the body.
        const body = hurtBox(f, ctx);
        const at = { x: f.pos.x, y: Math.round((body.y0 + body.y1) / 2), z: f.pos.z };
        cues.push({ ...plain, kind: 'air-dash', power: AIR_DASH_POWER, ticks: DUST_TICKS, at, fighter: f.id, dir });
        continue;
      }
      // The dust of a fall comes with a hit. A body with no flash left in the window gets no large light cloud: it would be one more flash.
      // A fighter can change its plane 3.5 times in one second, so that dust is always the small cloud.
      const small = !flashes || floor.kind === 'fall' || isChange || flashesOf(f.id, state.tick, [...recent, ...cues]).length >= FLASH_LIMIT.most;
      const cue: FeelCue = { ...plain, ...floor, small, ticks: DUST_TICKS, at: { x: f.pos.x, y: 0, z: f.pos.z }, fighter: f.id, dir };
      const calm = inHyper(state, ctx) || recent.some((c) => c.strength === 'hyper' || c.calm);
      const near = [...recent, ...cues].some((c) => c.calm && !c.noDust && Math.abs(c.at.x - cue.at.x) < DUST_APART);
      cues.push(!calm ? cue : near ? { ...cue, calm, noDust: true } : { ...cue, calm });
    }
  }
  return cues;
}

/** The age of a cue in ticks, or null before its start and after `ticks`. */
function ageOf(cue: FeelCue, tick: number, ticks: number): number | null {
  const age = tick - cue.tick;
  return age >= 0 && age < ticks ? age : null;
}

// --- the shake of the picture -----------------------------------------------------------------------------------

export interface Shake {
  readonly x: number;
  readonly y: number;
}

/** The time of a shake in ticks. */
export function shakeTicks(power: number): number {
  return Math.min(MAX_SHAKE_TICKS, 4 + Math.round((power / 1000) * 14));
}

/** The largest move of the picture in metres. A light hit stays under 2 cm. */
export function shakeSize(power: number): number {
  const p = power / 1000;
  return 0.12 * p * p + 0.03 * p;
}

/** The cues that shake the picture. Those of the floor shake it up and down. */
const SHAKES: ReadonlySet<CueKind> = new Set<CueKind>(['hit', 'guard', 'slam', 'crash']);
const FLOOR_SHAKES: ReadonlySet<CueKind> = new Set<CueKind>(['slam', 'crash']);

/**
 * A blow of a hyper pushes the picture one time, away from the attacker, and then the picture comes back. Proposal, not confirmed by Bruno.
 * A shake to all sides moves each edge of the picture many times in one second (rule L17). The push holds for this many ticks, so the hits
 * of a hold move the picture out one time and back one time.
 */
const HYPER_PUSH_HOLD = 10;

/** The size of the push of a hyper at an age in ticks. */
const pushSize = ({ power, ticks }: FeelCue, age: number): number =>
  shakeSize(power) * Math.min(1, (ticks - age) / Math.max(1, ticks - HYPER_PUSH_HOLD));

/** The shake of the picture at one tick, in metres. Of all live cues, the largest one counts: shakes do not add up. */
export function shakeAt(cues: readonly FeelCue[], tick: number, percent = 100): Shake {
  let best: Shake = { x: 0, y: 0 };
  let most = 0;
  for (const c of cues) {
    if (!SHAKES.has(c.kind)) continue;
    const age = ageOf(c, tick, c.ticks);
    if (age === null || c.more) continue;
    // Each hit of the beam of a hyper keeps the push at its full size, so the picture comes back one time, after the last hit.
    const isPush = c.strength === 'hyper';
    const size = ((isPush ? pushSize(c, age) : shakeSize(c.power) * (c.repeat ? 0.5 : 1) * (1 - age / c.ticks)) * percent) / 100;
    // A beam moves the picture one time, and the picture comes back slowly. A new move for each hit makes it vibrate.
    if (size <= most || (c.beam && c.repeat && c.strength !== 'hyper')) continue;
    most = size;
    if (c.beam) {
      best = { x: size * (c.dir || 1), y: 0 };
      continue;
    }
    // One push down, and a slow way back.
    if (FLOOR_SHAKES.has(c.kind)) {
      best = { x: 0, y: -size };
      continue;
    }
    if (isPush) {
      best = { x: size * (c.dir || 1), y: 0 };
      continue;
    }
    // The first move goes with the blow. Two different speeds keep the path from being a line.
    best = { x: size * Math.cos(age * 1.9) * (c.dir || 1), y: size * 0.6 * Math.sin(age * 2.6 + 0.8) };
  }
  return best;
}

// --- the body that takes the hit --------------------------------------------------------------------------------

export type Flash = 'hit' | 'guard';

export interface BodyFeel {
  /** hit: the body is white. guard: a short blue tint. */
  readonly flash: Flash | null;
  /** The move of the drawn body along the stage in metres. The core position does not change. */
  readonly shakeX: number;
  /** The size of the drawn body as a part of the size of its body box, while a new step of the mass shows. Default: 1. */
  readonly size?: number;
}

/** The size of a body at an age of its growth or of its loss, in ticks. 1 is the new size. */
function growthSize({ kind, sizeFrom = 1 }: FeelCue, age: number): number {
  const { ticks, peak, over } = GROWTH;
  const past = kind === 'grow' ? 1 + over : 1 - over;
  if (age >= peak) return past + ((1 - past) * (age - peak)) / (ticks - peak);
  // Fast at the start, then slow.
  const left = 1 - age / peak;
  return past + (sizeFrom - past) * left * left;
}

/** The size that a body shows as a part of the size of its body box. The last change of its step counts. */
function bodySize(cues: readonly FeelCue[], fighter: number, tick: number): number {
  const last = cues.findLast((c) => c.fighter === fighter && (c.kind === 'grow' || c.kind === 'shrink'));
  const age = last ? ageOf(last, tick, last.ticks) : null;
  return last && age !== null ? growthSize(last, age) : 1;
}

export function bodyFeel(cues: readonly FeelCue[], fighter: number, tick: number, percent = 100): BodyFeel {
  let flash: Flash | null = null;
  let shakeX = 0;
  /** A shake goes to the two sides. Each side lasts 2 ticks. */
  const sideOf = (age: number): 1 | -1 => ((age >> 1) % 2 === 0 ? 1 : -1);
  for (const c of cues) {
    if (c.fighter !== fighter) continue;
    if (c.kind === 'plane-refused') {
      const age = ageOf(c, tick, c.ticks);
      if (age !== null) shakeX = (sideOf(age) * REFUSED.size * (1 - age / c.ticks) * percent) / 100;
      continue;
    }
    if (c.kind !== 'hit' && c.kind !== 'guard') continue;
    if (c.beam) {
      // The body leans away from the beam, and it stays there until the hits end.
      const held = ageOf(c, tick, BEAM_HOLD_TICKS + BEAM_BACK_TICKS);
      const lean = held === null ? 0 : BEAM_LEAN * Math.min(1, (BEAM_HOLD_TICKS + BEAM_BACK_TICKS - held) / BEAM_BACK_TICKS);
      if (held !== null) shakeX = ((c.dir || 1) * lean * percent) / 100;
      if (ageOf(c, tick, c.flashTicks) !== null) flash = c.kind;
      continue;
    }
    if (c.armor) {
      // One lean away from the blow, and back. A normal hit shakes the body to both sides.
      const leaned = ageOf(c, tick, FLINCH_TICKS);
      if (leaned === null) continue;
      const lean = (FLINCH_SIZE[0] + (FLINCH_SIZE[1] - FLINCH_SIZE[0]) * (c.power / 1000)) * (c.repeat ? 0.5 : 1);
      shakeX = ((c.dir || 1) * lean * (1 - leaned / FLINCH_TICKS) * percent) / 100;
      continue;
    }
    if (ageOf(c, tick, c.flashTicks) !== null) flash = c.kind;
    const age = ageOf(c, tick, c.stopTicks);
    if (age === null) continue;
    const size = (0.015 + 0.05 * (c.power / 1000)) * (c.repeat ? 0.5 : 1) * (1 - age / c.stopTicks);
    shakeX = (sideOf(age) * (c.dir || 1) * size * percent) / 100;
  }
  const size = bodySize(cues, fighter, tick);
  return { flash, shakeX, ...(size === 1 ? {} : { size }) };
}

// --- the camera -------------------------------------------------------------------------------------------------

/** The vertical angle of the picture in degrees. */
export const CAMERA_FOV = 30;
/** The camera never moves more than this in one tick, in metres. A reset by command is the exception. */
export const CAMERA_STEP = 0.2;
/** The part of the step that the follow move can use. The rest is always there for the shake. */
const FOLLOW_STEP = 0.14;

const HALF = Math.tan((CAMERA_FOV * Math.PI) / 360);
/**
 * The framing of a fight. Proposal, not confirmed by Bruno. He chose the dot of 2 pixels, and that option has fighters at 40 percent.
 * Lengths are in metres. A part of the picture counts from its middle: 1 is the top edge.
 */
export const VIEW = {
  /** At rest, a standing body of `bodyHeight` has this part of the picture height (rule L11). One line changes the size later. */
  bodyHeight: 1.7,
  bodyPart: 0.4,
  /** At rest, the camera looks at a point of this height. */
  aim: 0.85,
  /** The camera is higher than its aim by this much for each metre that it is away along the floor. */
  slope: 1.25 / 11,
  /** The parts that stay free for the bodies. The top part ends under the life bars of the look study: they end at 0.76. */
  freeTop: 0.74,
  freeLow: 0.57,
  /** For an air combo, the camera goes back to this distance at most, to keep the floor in the picture. Above that, it goes up. */
  airDist: 15,
  /** The width of the narrowest picture for a height of 1. The cabinet has 4 to 3, and the training room is wider. */
  aspect: 4 / 3,
  /** The space from the place of a fighter to the edge at its side. A tail and an arm need it. */
  side: 0.8,
} as const;
/** The distance that gives a standing body its size. */
const REST = VIEW.bodyHeight / VIEW.bodyPart / 2 / HALF;
/** The head and the ears of the normal body are this high over its feet. */
const HEAD = 2;
/** The camera aims at the place of a fighter in this many ticks. This is the time that the smooth move is late. */
const LEAD_TICKS = 8;
const STIFF = 2 / LEAD_TICKS;
/** The camera moves in by this much, in metres. A spike gets less, because the body falls to the low edge of the free picture. */
const NEAR_BY: Readonly<Partial<Record<CueKind, number>>> = { launch: 0.8, spike: 0.5, hyper: 1.2 };

/** The place and the target of the camera in metres. */
export interface CameraPose {
  readonly eye: Vec3;
  readonly look: Vec3;
  /**
   * In a hyper: the shake that is in `eye` and in `look`. The effects go along with it, so they stand still in the picture as the pattern
   * does, and the shake moves only the bodies (rule L17). Proposal, not confirmed by Bruno.
   */
  readonly along?: { readonly x: number; readonly y: number };
}

interface Aim {
  /** The point that the camera looks at. */
  readonly x: number;
  readonly y: number;
  /** The distance from that point to the camera. */
  readonly dist: number;
}

interface Rig extends Aim {
  readonly speed: Aim;
  readonly shake: Shake;
}

const STILL: Aim = { x: 0, y: 0, dist: 0 };

/** How much the camera wants to be nearer, in metres. */
export function nearBy(cues: readonly FeelCue[], tick: number, percent = 100): number {
  const wants = cues.map((c) => (ageOf(c, tick, c.ticks) === null ? 0 : (NEAR_BY[c.kind] ?? 0)));
  return (Math.max(0, ...wants) * percent) / 100;
}

/** The aim that shows all fighters. */
function cameraGoal(state: GameState, near: number, ctx: StepContext): Aim {
  if (state.fighters.length === 0) return { x: 0, y: VIEW.aim, dist: REST };
  const middle = (ctx.content.rules.room.depthTmm * M) / 2;
  const front = Math.max(...ctx.content.rules.planes.zTmm);
  const xs = state.fighters.map((f) => f.pos.x * M);
  const x = (Math.min(...xs) + Math.max(...xs)) / 2;
  let top = 0;
  let low = Infinity;
  let wide = 0;
  for (const f of state.fighters) {
    const y = f.pos.y * M;
    const next = f.grounded ? y : Math.max(0, y + f.vel.y * M * LEAD_TICKS);
    top = Math.max(top, Math.max(y, next) + (HEAD * bodyScale(f, ctx)) / 1000);
    low = Math.min(low, y, next);
    // A body at the front of the belt is nearer to the camera, so it needs more distance. Each body gets the distance of the front plane.
    // So a plane change does not move the camera in depth (rule S15 of the planes design. Proposal, not confirmed by Bruno).
    const nextX = clamp(f.pos.x + f.vel.x * LEAD_TICKS, 0, ctx.content.rules.room.lengthTmm) * M;
    const away = Math.max(Math.abs(f.pos.x * M - x), Math.abs(nextX - x));
    wide = Math.max(wide, (away + VIEW.side) / (HALF * VIEW.aspect) + Math.max(f.pos.z, front) * M - middle);
  }
  // Back, until the floor and the top both fit. Then up. The two fighters always fit, in height and in width.
  const back = Math.min(top / (VIEW.freeTop + VIEW.freeLow) / HALF, VIEW.airDist);
  const both = (top - low) / (VIEW.freeTop + LOW_EDGE) / HALF;
  const full = Math.max(back, REST);
  // The move toward a hit does not lift the aim: the feet stay in the free part.
  const y = Math.max(VIEW.aim, top - VIEW.freeTop * Math.max(both, wide, full) * HALF);
  return { x, y, dist: Math.max(both, wide, full - near) };
}

/** True while a fighter plays a hyper, from its freeze to its last recovery frame. The pattern of `look/hyper-back.ts` has the same time. */
const inHyper = (state: GameState, ctx: StepContext): boolean => state.fighters.some((f) => currentMove(f, ctx)?.group === 'hyper');

/** The camera keeps its place for this time after a hyper, until the last dust is gone. The return of the stage is one change by itself. */
const HOLD_AFTER = 20;

/** At the low edge, the feet of the fighters can be this far from the middle of the picture. */
const LOW_EDGE = 0.9;

/** The space that the bodies need, in metres. `near` is how far the nearest body is before the middle of the belt. */
interface Span {
  readonly left: number;
  readonly right: number;
  readonly top: number;
  readonly low: number;
  readonly near: number;
}

/** The space of the bodies of a state, and of `more`. With `lead`, it has the places that the bodies have after the delay of the camera too. */
function spanOf(state: GameState, ctx: StepContext, lead: boolean, more: Span | null = null): Span {
  const { room, planes } = ctx.content.rules;
  const front = Math.max(...planes.zTmm);
  const ticks = lead ? LEAD_TICKS : 0;
  let { left, right, top, low, near } = more ?? { left: Infinity, right: -Infinity, top: 0, low: Infinity, near: -Infinity };
  for (const f of state.fighters) {
    const x = f.pos.x * M;
    const nextX = clamp(f.pos.x + f.vel.x * ticks, 0, room.lengthTmm) * M;
    const y = f.pos.y * M;
    const nextY = f.grounded ? y : Math.max(0, y + f.vel.y * M * ticks);
    left = Math.min(left, x - VIEW.side, nextX - VIEW.side);
    right = Math.max(right, x + VIEW.side, nextX + VIEW.side);
    top = Math.max(top, Math.max(y, nextY) + (HEAD * bodyScale(f, ctx)) / 1000);
    low = Math.min(low, y, nextY);
    near = Math.max(near, (Math.max(f.pos.z, front) - room.depthTmm / 2) * M);
  }
  return { left, right, top, low, near };
}

const holds = (a: Span, b: Span): boolean => b.left >= a.left && b.right <= a.right && b.top <= a.top && b.low >= a.low && b.near <= a.near;

/** The camera looks at most this many ticks ahead. The longest hyper of the content takes 240 ticks. */
const AHEAD_TICKS = 320;

/**
 * The space of the bodies from now to the end of the hyper. It plays a copy of the game with the inputs of now, so the state does not
 * change. When the player or the target does another thing later, `Feel` makes the space larger.
 */
function spanAhead(state: GameState, ctx: StepContext): Span {
  let span = spanOf(state, ctx, false);
  let now = state;
  for (let i = 0, after = 0; i < AHEAD_TICKS && after < HOLD_AFTER; i++) {
    const result = step(now, [], ctx);
    // A reset of the room puts the bodies at other places.
    if (result.events.some((e) => e.name === 'training_reset')) break;
    now = result.state;
    span = spanOf(now, ctx, false, span);
    after = inHyper(now, ctx) ? 0 : after + 1;
  }
  return span;
}

/**
 * The aim that shows a space, as near as possible to the aim `from`. Proposal, not confirmed by Bruno. In a hyper, the camera goes to one
 * place at the start and stays there, because each move of it sends the edges of all effects over the picture (rule L17).
 */
function aimAt({ left, right, top, low, near }: Span, from: Aim): Aim {
  const dist = Math.max(from.dist, (right - left) / 2 / (HALF * VIEW.aspect) + near, (top - low) / (VIEW.freeTop + LOW_EDGE) / HALF);
  const [wide, high] = [(dist - near) * HALF * VIEW.aspect, dist * HALF];
  return { x: clamp(from.x, right - wide, left + wide), y: clamp(from.y, top - VIEW.freeTop * high, low + LOW_EDGE * high), dist };
}

/** What the camera holds in a hyper: its aim, and the space that this aim shows. */
interface Held {
  readonly aim: Aim;
  readonly span: Span;
}

function hold(held: Held | null, goal: Aim, state: GameState, ctx: StepContext): Held {
  if (!held) {
    const span = spanAhead(state, ctx);
    // The middle of the space, so the place along the stage does not depend on the zoom, and the zoom depends on `percent`.
    return { span, aim: aimAt(span, { ...goal, x: (span.left + span.right) / 2 }) };
  }
  if (holds(held.span, spanOf(state, ctx, false))) return held;
  const span = spanOf(state, ctx, true, held.span);
  return { span, aim: aimAt(span, held.aim) };
}

/** One tick of a smooth move: it speeds up and slows down, and it does not go past a goal that stands still. */
function ease(value: number, speed: number, goal: number): number {
  return speed + STIFF * STIFF * (goal - value) - 2 * STIFF * speed;
}

function stepRig(rig: Rig, goal: Aim, shake: Shake, tilt: { sin: number; cos: number }): Rig {
  const x = ease(rig.x, rig.speed.x, goal.x);
  const y = ease(rig.y, rig.speed.y, goal.y);
  const dist = ease(rig.dist, rig.speed.dist, goal.dist);
  // The move along the stage comes first, so a move toward a hit never makes it late. The other two share the rest of the step.
  const along = clamp(x, -FOLLOW_STEP, FOLLOW_STEP);
  const rest = Math.sqrt(FOLLOW_STEP ** 2 - along ** 2);
  const other = Math.hypot(y + dist * tilt.sin, dist * tilt.cos);
  const k = other > rest ? rest / other : 1;
  const speed = { x: along, y: y * k, dist: dist * k };
  // The shake gets what the follow move leaves.
  const free = CAMERA_STEP - Math.hypot(along, other * k);
  const [sx, sy] = [shake.x - rig.shake.x, shake.y - rig.shake.y];
  const jump = Math.hypot(sx, sy);
  const s = jump > free ? free / jump : 1;
  return {
    x: rig.x + speed.x, y: rig.y + speed.y, dist: rig.dist + speed.dist, speed,
    shake: s === 1 ? shake : { x: rig.shake.x + sx * s, y: rig.shake.y + sy * s },
  };
}

// --- the whole feel of the page --------------------------------------------------------------------------------

/** The longest time in this module: a flash counts for the flash limit. An older cue changes nothing. */
const KEEP_TICKS = FLASH_LIMIT.window;

export interface Feel {
  /** Takes the events of one tick, and the state after it. Call it one time for each tick. Gives the new cues. */
  note(events: readonly GameEvent[], state: GameState): readonly FeelCue[];
  camera(): CameraPose;
  body(fighter: number): BodyFeel;
}

/**
 * `percent` is the URL option `shake`: the size of the shakes and of the move toward a hit. The camera always follows the fighters.
 * `flashes` is the setting of the large flashes (`look/settings.ts`).
 */
export function createFeel(ctx: StepContext, first: GameState, percent = 100, flashes = true): Feel {
  const middle = (ctx.content.rules.room.depthTmm * M) / 2;
  const slant = Math.hypot(1, VIEW.slope);
  const tilt = { sin: VIEW.slope / slant, cos: 1 / slant };
  const still = (state: GameState): Rig => ({ ...cameraGoal(state, 0, ctx), speed: STILL, shake: { x: 0, y: 0 } });

  let tick = first.tick;
  let live: readonly FeelCue[] = [];
  let tracks = trackProjectiles(first, ctx);
  let rig = still(first);
  /** Null: no hyper plays. */
  let held: Held | null = null;
  /** The tick when the camera follows the fighters again. */
  let holdUntil = 0;
  let frames = framesOf(first);

  return {
    note(events, state) {
      tick = state.tick;
      const reset = events.some((e) => e.name === 'training_reset' && e.detail.cause === 'command');
      const recent = reset ? [] : live.filter((c) => tick - c.tick < KEEP_TICKS);
      const cues = [...feelCues(events, state, tracks, ctx, recent, flashes), ...laterWindowCues(state, frames, ctx)];
      frames = framesOf(state);
      tracks = trackProjectiles(state, ctx);
      live = [...recent, ...cues];
      const goal = cameraGoal(state, nearBy(live, tick, percent), ctx);
      if (inHyper(state, ctx)) holdUntil = tick + HOLD_AFTER;
      // The dust of the last fall also ends before the camera goes back.
      else if (held && cues.some((c) => c.calm)) holdUntil = Math.max(holdUntil, tick + HOLD_AFTER);
      if (reset) holdUntil = 0;
      held = tick >= holdUntil ? null : hold(held, goal, state, ctx);
      rig = reset ? still(state) : stepRig(rig, held?.aim ?? goal, shakeAt(live, tick, percent), tilt);
      return cues;
    },
    camera() {
      const look = { x: rig.x + rig.shake.x, y: rig.y + rig.shake.y, z: middle };
      const eye = { x: look.x, y: look.y + rig.dist * tilt.sin, z: look.z + rig.dist * tilt.cos };
      return held ? { look, eye, along: rig.shake } : { look, eye };
    },
    body: (fighter) => bodyFeel(live, fighter, tick, percent),
  };
}
