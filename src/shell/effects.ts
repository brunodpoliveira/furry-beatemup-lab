// The hit effects and the dust: flat shapes in the scene of the view (GDD, section 11).
// The first part is pure: `effectsOf` turns the events of one tick into effect records, and `effectParts` gives the flat parts of a
// record at an age (`look/fx-shapes.ts`). The painter shows such parts, and `view.ts` uses it for the shots and the flames.
// The marks of a low hit and of an overhead have no record: they come from the state of each tick (`look/levels.ts`).
// Each effect lives for a fixed count of ticks. Nothing here writes the core state.

import * as THREE from 'three';
import {
  bodyScale, currentMove, hurtBox, placeBox, planeZ, PLAYER, type FighterState, type GameEvent, type GameState, type StepContext, type Vec3, type WorldBox,
} from '../core/index.ts';
import type { Buff, Move } from '../content/schema.ts';
import {
  beamLook, CRASH_LOOKS, DEVICE_LOOKS, FLASH_TONES, HOLD_LOOKS, HOLD_SHOTS, isTwinShot, shotLook, STRIKE_LOOKS, tonesOf, type Tones,
} from './anim/shot-looks.ts';
import { feelCues, shotStart, trackProjectiles, withSpawned, type CueKind, type FeelCue, type ProjectileTracks } from './feel.ts';
import { hasBurst } from './look/beam.ts';
import {
  FLOCK_END_TICKS, FX_TICKS, fxParts, fxSize, fxTicks, GOO_END_TICKS, GUARD_SIZES, levelMarkParts, SHUTTER_TICKS, SPARK_SIZES, STRIKE_END_TICKS,
  STYLE_TICKS, STYLE_TONES, styleParts, type BuffKind, type FlashWay, type FxCue, type FxKind, type FxPart, type FxPlane, type Outline, type StyleFx, type StyleKind,
} from './look/fx-shapes.ts';
import { shownHue } from './look/hyper-back.ts';
import { levelMarks, standTop, type LevelMark, type MarkLevel } from './look/levels.ts';

export { trackProjectiles, type ProjectileTrack, type ProjectileTracks } from './feel.ts';

/** Core lengths are tenths of a millimetre. The view uses metres. */
const M = 1 / 10000;

type Beam = NonNullable<Move['beam']>;

// --- the records (pure) -----------------------------------------------------------------------------------------

/**
 * armor: the armor of a move takes a hit. warp_sink: a body starts to go into the floor. warp_out, warp_in: the two ends of a warp.
 * shot_spark: a shot starts. strike: a strike with a row in `STRIKE_LOOKS` fills its box.
 * crash, shock: a strike with a row in `CRASH_LOOKS` breaks the floor. flock: a hold with a row in `HOLD_LOOKS`.
 * plane_arc: a body travels to another plane. guard_failed: the word over a body whose guard did not stop the level of a hit.
 * grown, shed: a body gets to a larger or to a smaller step of its mass.
 * shot_fired: the flash of a shot with no object, from the near edge of its hit box to the far one.
 * form_started: the glint on one weapon at the start of a form.
 * lamps, shutters: the device of a move with a row in `DEVICE_LOOKS` (`devicesOf`). lamps_out: the lamps burst at the last hit window.
 */
export type EffectKind = FxKind | StyleKind;

/** The life of each effect in ticks. The data of the move gives the life of a warp and of a strike (`Effect.ticks`). */
export const EFFECT_TICKS: Readonly<Record<EffectKind, number>> = { ...FX_TICKS, ...STYLE_TICKS };

export function buffKind({ flight, borrow }: Pick<Buff, 'flight' | 'borrow'>): BuffKind {
  return flight ? 'flight' : borrow ? 'borrow' : 'plain';
}

export interface Effect {
  readonly kind: EffectKind;
  /** The place in core units. */
  readonly at: Vec3;
  /** 1 for a normal size. A stronger hit has a larger shape. */
  readonly size: number;
  /** The state tick of the first frame that shows it. */
  readonly bornTick: number;
  /** The cue of a hit, a guard, armor, a dust cloud or a dash in the air. */
  readonly cue?: FeelCue;
  /** A life in ticks that replaces `EFFECT_TICKS`. */
  readonly ticks?: number;
  /** The way that the effect goes along the stage. */
  readonly dir?: -1 | 1;
  /** The other end of a drain or of the arc of a plane change. */
  readonly to?: Vec3;
  /** The drain took health, meter, or both. */
  readonly drain?: { readonly health: boolean; readonly meter: boolean };
  readonly buff?: BuffKind;
  /** The move of a shot, of a strike or of a beam. Its look is in `anim/shot-looks.ts`. */
  readonly moveId?: string;
  /** The size of the box of a strike or of a beam, or of a body with a new step of its mass, in core units. */
  readonly box?: { readonly w: number; readonly h: number };
  /** The fighter that starts a beam. */
  readonly owner?: number;
  /** The freeze is as long as that of a hyper for two bars. */
  readonly big?: boolean;
  /** The fighter that changes its plane, whose guard failed, or that a hold has. */
  readonly fighter?: number;
  /** The tones of the body that grows or loses a lump. */
  readonly tones?: Tones;
  /** The level that beat the guard. */
  readonly level?: MarkLevel;
  /** The way of a flash. Its `box` has the length along this way as `w`, and the size across it as `h`. */
  readonly way?: FlashWay;
  /** Two pistols fire together. */
  readonly twin?: boolean;
  /** A flash in a hyper or in a hold: it is thinner. */
  readonly calm?: boolean;
  /** The hand of a glint: 0 or 1. */
  readonly hand?: number;
  /** The ages at which a hit window makes the ring of lamps faster. */
  readonly hits?: readonly number[];
}

/** The name of the group of the burst at the start of a beam. `view.ts` hides it for a body that is its own beam. */
export const beamBurstName = (owner: number): string => `beam burst ${owner}`;

/** The name of the group of a glint on the weapon of one hand. `view.ts` puts it on the hand of a figure that has hands. */
export const glintName = (fighter: number, hand: number): string => `form glint ${fighter} ${hand}`;

/**
 * The name of the group of the ring of a freeze. `view.ts` keeps its place and its size in the picture, as it does for the rays behind it.
 * The camera comes nearer in the freeze, and a ring that closes at the same time then changes each point at its edge many times (rule L17).
 */
export const FREEZE_RING_NAME = 'freeze ring';

/**
 * The key in `userData` of the scene for the setting of the large flashes (`look/settings.ts`). `view.ts` writes it, because a page gives
 * the setting to its view. False: the flash of a shot is small and calm. Each other value: the flash has its full look.
 */
export const LARGE_FLASHES = 'largeFlashes';

/** The body box of a fighter that stands, also when it crouches, lies or is in the air now. The figure has this size. */
export const standBox = (f: FighterState, ctx: StepContext): WorldBox => hurtBox({ ...f, grounded: true, status: 'neutral' }, ctx);

/** The color set of a twin of the player: an index of `COLOR_SETS` in `rig/palette.ts`. */
export const TWIN_SET = 1;
/** The saturation and the lightness (HSL) of the two tones of a part that comes off a body. Proposal, not confirmed by Bruno. */
const BODY_TONES = { light: [1, 0.72], strong: [0.72, 0.35] } as const;

/** The tones of a part that comes off a body. They have the hue that the body shows. A dummy that is no twin of the player is grey. */
function bodyTones(f: FighterState, state: GameState): Tones {
  const isPlayer = f.id === PLAYER;
  if (!isPlayer && f.fighterId !== state.fighters[PLAYER]?.fighterId) return STYLE_TONES.smoke;
  const hue = shownHue(f.fighterId, isPlayer ? 0 : TWIN_SET) / 360;
  const tone = ([sat, lightness]: readonly [number, number]): number =>
    new THREE.Color().setHSL(hue, sat, lightness, THREE.SRGBColorSpace).getHex(THREE.SRGBColorSpace);
  return { light: tone(BODY_TONES.light), strong: tone(BODY_TONES.strong) };
}

/** The size of the stone plate of an armored hit. It grows with the power of the blow. */
function plateSize(cue: FeelCue): number {
  return (0.6 + 1.1 * (cue.power / 1000)) * (cue.repeat ? 0.6 : 1);
}

/** The middle of the near side of the hit box of a beam, and the size of the box. */
function beamStart(owner: FighterState, { box }: Beam, ctx: StepContext): { at: Vec3; box: { w: number; h: number } } {
  const { x0, x1, y0, y1 } = placeBox(box, owner.pos, owner.facing, bodyScale(owner, ctx), ctx);
  return { at: { x: owner.facing === 1 ? x0 : x1, y: (y0 + y1) / 2, z: owner.pos.z }, box: { w: x1 - x0, h: y1 - y0 } };
}

/**
 * The place of the mark of a beam hit. A near target stands behind the near side of the beam, and there the mark would hide the face of
 * the attacker. So the middle of the mark is at least its own radius in front of `nearX`. Only its thin streaks and its chips can go back.
 */
function beforeBeam({ at, kind, strength }: FeelCue, size: number, nearX: number, facing: -1 | 1): Vec3 {
  const radius = kind === 'guard' ? GUARD_SIZES[strength ?? 'medium'] : SPARK_SIZES[strength ?? 'medium'].radius;
  const least = nearX + (facing * radius * size) / M;
  return { ...at, x: facing === 1 ? Math.max(at.x, least) : Math.min(at.x, least) };
}

// Proposal, not confirmed by Bruno: the marks in a hyper with many blows, and the larger freeze.
/** A mark of a hit in a series has this part of its size, so the poses stay visible. */
const SERIES_SIZE = 0.42;
/**
 * The mark of a hit in a hold is at this part of the height of the target, and this far behind it, in core units. It is over the head,
 * because an attacker on a target that lies on the floor is there with its own head.
 */
const HOLD_MARK = { up: 1.2, away: 2500 } as const;
/** A freeze of this many ticks, or a longer one, has the larger effect. */
const BIG_FREEZE_TICKS = 45;

/** True for a hit of a hyper with many blows: a hold, some hit windows, a part of a series, a volley, or a beam. */
function inSeries({ group, hits, beam, projectile, link, onlyFrom }: Move, hold: boolean): boolean {
  return group === 'hyper'
    && (hold || hits.length > 1 || link !== undefined || onlyFrom === 'link' || beam !== null || projectile?.volley !== undefined);
}

/** The spark and the end of each shot of a volley are as small as the marks of a series. */
const shotSize = (move: Move | undefined): Partial<Effect> => (move && inSeries(move, false) ? { size: SERIES_SIZE } : {});

/** The place of the mark of a hit in a hold: over and behind the head of the target, away from the two bodies. */
function besideTarget(target: FighterState, dir: number, ctx: StepContext): Vec3 {
  const { x0, x1, y0, y1 } = hurtBox(target, ctx);
  return { x: dir === -1 ? x0 - HOLD_MARK.away : x1 + HOLD_MARK.away, y: Math.round(y0 + (y1 - y0) * HOLD_MARK.up), z: target.pos.z };
}

// Proposal, not confirmed by Bruno: the flash of a shot with no object, and the start of a form.
/** The flash of a `shot_fired` event. Its two ends are the near edge and the far edge of the box of the event, so it shows the range. */
function shotFlash(f: FighterState, { detail: d }: GameEvent, move: Move | undefined, tick: number): Effect {
  const { x0, x1, y0, y1, z0, z1 } = d.box as WorldBox;
  const [w, h] = [x1 - x0, y1 - y0];
  const way = d.direction === 'up' || d.direction === 'down' ? d.direction : 'along';
  const dir = d.direction === 'back' ? (-f.facing as -1 | 1) : f.facing;
  const at = way === 'along' ? { x: dir === 1 ? x0 : x1, y: (y0 + y1) / 2 } : { x: (x0 + x1) / 2, y: way === 'up' ? y0 : y1 };
  const moveId = String(d.moveId);
  return {
    kind: 'shot_fired', at: { ...at, z: (z0 + z1) / 2 }, size: 1, bornTick: tick, moveId, dir, way, box: way === 'along' ? { w, h } : { w: h, h: w },
    twin: isTwinShot(moveId, Number(d.hit)),
    // The shots of a hyper come fast, so each one is thin (rule L17).
    calm: move?.group === 'hyper',
  };
}

/** The flash of a hit in a hold, in core units: a shot at no distance. It ends at the middle of the target. */
const HOLD_FLASH = { w: 4000, h: 2000 } as const;
/** The places of the two glints on a body with no hands: this far from its middle in core units, and at this part of its height. */
const GLINT_AT = { away: 3000, up: 0.65 } as const;

/** The effect of one hit window of a strike with a row in `STRIKE_LOOKS` or in `CRASH_LOOKS`, and the burst of a ring of lamps. */
function windowEffect(f: FighterState, move: Move, i: number, tick: number, ctx: StepContext): Effect | null {
  const hit = move.hits[i];
  const crash = CRASH_LOOKS[move.id]?.windows[i];
  const strike = STRIKE_LOOKS[move.id];
  const lampsOut = DEVICE_LOOKS[move.id]?.shape === 'lamps' && i === move.hits.length - 1;
  if (!hit || (!crash && !strike && !lampsOut)) return null;
  const box = placeBox(hit.box, f.pos, f.facing, bodyScale(f, ctx), ctx);
  const place = { size: 1, bornTick: tick, moveId: move.id, box: { w: box.x1 - box.x0, h: box.y1 - box.y0 } };
  const x = (box.x0 + box.x1) / 2;
  if (lampsOut) return { ...place, kind: 'lamps_out', at: { x, y: (box.y0 + box.y1) / 2, z: f.pos.z } };
  return {
    ...place, kind: crash ?? 'strike', at: { x, y: box.y0, z: f.pos.z }, ...(crash ? {} : { ticks: hit.toFrame - hit.fromFrame + 1 + (strike?.goo ? GOO_END_TICKS : STRIKE_END_TICKS) }),
  };
}

/** The move and the frame that each fighter plays, as one text. */
export type Frames = ReadonlyMap<number, string>;
export const framesOf = (state: GameState): Frames =>
  new Map(state.fighters.flatMap((f) => (f.move ? [[f.id, `${f.move.moveId} ${f.move.frame}`] as const] : [])));

/**
 * The effects of the hit windows after the first one. No event tells their start, so they come from the frame of the move. `before` has the
 * frames of the tick before: a hit stop or a freeze holds a frame, and its effect must come one time.
 */
export function laterWindows(state: GameState, before: Frames, ctx: StepContext): Effect[] {
  const now = framesOf(state);
  return state.fighters.flatMap((f) => {
    const move = f.move && ctx.moveById.get(f.move.moveId);
    if (!move || now.get(f.id) === before.get(f.id)) return [];
    return move.hits.flatMap((hit, i) => (i > 0 && hit.fromFrame === f.move?.frame ? windowEffect(f, move, i, state.tick, ctx) ?? [] : []));
  });
}

// Proposal, not confirmed by Bruno: the devices.
/** The ring of lamps is at this part of the height of the standing body. Its width is this part of the width of its first hit box. */
const RING_AT = { up: 0.6, wide: 0.92 } as const;

/**
 * The devices of now: one for each fighter that plays a move with a row in `DEVICE_LOOKS`. A device is a picture of the state, as the
 * marks of `look/levels.ts` are. It reads the frame of the move, so a hit stop holds it, and it goes away when a hit ends the move.
 */
export function devicesOf(state: GameState, ctx: StepContext): Effect[] {
  return state.fighters.flatMap((f) => {
    const move = currentMove(f, ctx);
    const device = move && f.move ? deviceOf(f, move, f.move.frame, state.tick, ctx) : null;
    return device && effectAge(device, state.tick) !== null ? [device] : [];
  });
}

function deviceOf(f: FighterState, move: Move, frame: number, tick: number, ctx: StepContext): Effect | null {
  const look = DEVICE_LOOKS[move.id];
  /** An effect that is new on the frame `from`. */
  const since = (from: number): Pick<Effect, 'size' | 'moveId' | 'dir' | 'fighter' | 'bornTick'> =>
    ({ size: 1, moveId: move.id, dir: f.facing, fighter: f.id, bornTick: tick - (frame - from) });
  if (look?.shape === 'lamps') {
    const [first, last] = [move.hits[0], move.hits.at(-1)];
    if (!first || !last) return null;
    const { x0, x1 } = placeBox(first.box, f.pos, f.facing, bodyScale(f, ctx), ctx);
    const { y0, y1 } = standBox(f, ctx);
    // The ring is there from frame 1 to the frame before the last hit window.
    return {
      ...since(1), kind: 'lamps', at: { ...f.pos, y: y0 + (y1 - y0) * RING_AT.up }, ticks: last.fromFrame - 1,
      box: { w: (x1 - x0) * RING_AT.wide, h: y1 - y0 }, hits: move.hits.slice(0, -1).map((h) => h.fromFrame - 1),
    };
  }
  const at = look ? shotStart(f, move) : null;
  // After a landing, the feet are not at the start place of the shot.
  if (!at || (move.stance === 'air' && f.grounded)) return null;
  const { before, after } = SHUTTER_TICKS;
  return { ...since(move.startup + 1 - before), kind: 'shutters', at, ticks: before + move.active + after };
}

/** The middle of the word of a guard that failed is this far over the standing body, in core units. Proposal, not confirmed by Bruno. */
const WORD_ABOVE = 5000;

/** The cues that send dust up from the floor. */
const DUST: ReadonlySet<CueKind> = new Set<CueKind>(['land', 'fall', 'bounce', 'jump', 'dash', 'plane-change']);

/** The dust clouds of the cues of one tick. The cloud of a small cue is smaller and grows more slowly: no large light flash (rule L17). */
export function dustOf(cues: readonly FeelCue[]): Effect[] {
  return cues.filter((c) => DUST.has(c.kind) && !c.noDust).map((cue) => {
    const size = 0.5 + (cue.small ? 0.5 : 1) * (cue.power / 1000);
    return { kind: 'dust', at: cue.at, size, bornTick: cue.tick, cue };
  });
}

/**
 * The effects that start on this tick, without the dust. `state` is the state after the tick, and `before` is
 * `trackProjectiles` of the state before it. `cues` are the feel cues of the tick.
 */
export function effectsOf(
  events: readonly GameEvent[], state: GameState, before: ProjectileTracks, ctx: StepContext,
  cues: readonly FeelCue[] = feelCues(events, state, before, ctx),
): Effect[] {
  const effects: Effect[] = [];
  const tracks = withSpawned(before, events, state, ctx);
  // One cue for each hit event, in the same order.
  const blows = cues.filter((c) => c.kind === 'hit' || c.kind === 'guard');
  const put = (kind: EffectKind, at: Vec3, more: Partial<Effect> = {}): void => {
    effects.push({ kind, at: { ...at }, size: 1, bornTick: state.tick, ...more });
  };
  /** The middle of the body. For a held body, it is the place of the hold. */
  const middle = (f: FighterState): Vec3 => {
    const box = hurtBox(f, ctx);
    return { x: f.pos.x, y: (box.y0 + box.y1) / 2, z: f.pos.z };
  };
  for (const e of events) {
    const d = e.detail;
    const move = ctx.moveById.get(String(d.moveId));
    const fighter = state.fighters[Number(d.fighter)];
    switch (e.name) {
      case 'hit':
      case 'guarded': {
        const blow = blows.shift();
        const attacker = state.fighters[Number(d.attacker)];
        const series = move !== undefined && inSeries(move, d.hold === true);
        // The marks of a series have no white first drawing, and one shape. So they do not flicker beside the bodies (rule L17).
        // The star of each hyper stands still. The body still goes white.
        const calm = move?.group === 'hyper' ? { calm: true } as const : {};
        const cue = blow && { ...blow, ...calm, ...(series ? { repeat: true, small: true } : {}) };
        const size = cue ? (series ? SERIES_SIZE : fxSize(cue)) : 1;
        const held = series && d.hold === true ? state.fighters[Number(d.target)] : undefined;
        const at = cue && held ? besideTarget(held, cue.dir, ctx)
          : cue && attacker && move?.beam ? beforeBeam(cue, size, beamStart(attacker, move.beam, ctx).at.x, attacker.facing) : cue?.at;
        if (cue?.armorLeft === null && at) put(e.name, at, { size, cue, ticks: fxTicks(e.name, cue) });
        else if (cue) put('armor', cue.at, { size: plateSize(cue), cue });
        const shot = d.hold === true && HOLD_SHOTS.has(String(d.moveId)) ? state.fighters[Number(d.target)] : undefined;
        if (shot && attacker) {
          const dir = shot.pos.x === attacker.pos.x ? attacker.facing : shot.pos.x > attacker.pos.x ? 1 : -1;
          const { x, y, z } = middle(shot);
          put('shot_fired', { x: x - dir * HOLD_FLASH.w, y, z }, { dir, box: HOLD_FLASH, moveId: String(d.moveId), calm: true });
        }
        break;
      }
      case 'move_started':
        // The pose of a warp goes into the floor from frame 1 to the frame of the warp.
        if (fighter && move?.warp && move.warp.frame > 1) put('warp_sink', fighter.pos, { ticks: move.warp.frame - 1 });
        break;
      case 'warped':
        put('warp_out', d.from as Vec3);
        // The pose comes up in the rest of the move.
        put('warp_in', d.to as Vec3, move?.warp ? { ticks: Math.max(1, move.startup + move.active + move.recovery - move.warp.frame + 1) } : {});
        break;
      case 'dash_started': {
        const cue = cues.find((c) => c.kind === 'air-dash' && c.fighter === d.fighter);
        if (cue && d.air === true) put('air_dash', cue.at, { cue, dir: cue.dir === -1 ? -1 : 1 });
        break;
      }
      case 'air_dash_ended':
        if (fighter) put(e.name, middle(fighter), { dir: (fighter.vel.x || fighter.facing) < 0 ? -1 : 1 });
        break;
      case 'buff_started':
      case 'buff_ended':
        // After `replaced`, the start of the new buff comes on the same tick. It is the only one that shows.
        if (fighter && move?.buff && d.reason !== 'replaced') put(e.name, fighter.pos, { buff: buffKind(move.buff) });
        break;
      case 'drained': {
        const [attacker, target] = [state.fighters[Number(d.attacker)], state.fighters[Number(d.target)]];
        if (attacker && target) put(e.name, middle(target), { to: middle(attacker), drain: { health: Number(d.health) > 0, meter: Number(d.meter) > 0 } });
        break;
      }
      case 'projectile_spawned': {
        const owner = state.fighters[Number(d.owner)];
        const at = owner && move ? shotStart(owner, move) : null;
        if (owner && move && at && shotLook(move.id).spark) put('shot_spark', at, { dir: owner.facing, moveId: move.id, ...shotSize(move) });
        break;
      }
      case 'move_active': {
        const first = fighter && move ? windowEffect(fighter, move, 0, state.tick, ctx) : null;
        if (first) effects.push(first);
        break;
      }
      case 'shot_fired':
        if (fighter) effects.push(shotFlash(fighter, e, move, state.tick));
        break;
      case 'form_started': {
        if (!fighter) break;
        const { y0, y1 } = hurtBox(fighter, ctx);
        for (const hand of [0, 1]) {
          const x = fighter.pos.x + (hand === 0 ? -1 : 1) * GLINT_AT.away;
          put(e.name, { x, y: y0 + (y1 - y0) * GLINT_AT.up, z: fighter.pos.z }, { fighter: fighter.id, hand });
        }
        break;
      }
      case 'grab_connected': {
        const target = state.fighters[Number(d.target)];
        const look = HOLD_LOOKS[String(d.moveId)];
        if (target && look) put(look.shape, target.pos, { moveId: String(d.moveId), fighter: target.id, ticks: Number(d.holdTicks) + FLOCK_END_TICKS });
        break;
      }
      case 'launched': {
        // Each hit on a body in the air gives this event. The arrows are for a launcher and a throw only.
        const target = state.fighters[Number(d.target)];
        const blow = blows.find((c) => c.fighter === target?.id);
        const launcher = cues.some((c) => c.kind === 'launch' && c.fighter === target?.id);
        // A series of a hyper has none: arrows for its blows hide the bodies and flicker (rule L17).
        // The end of a hold sends the target too. It gives no `hit`.
        const cause = events.find((h) => (h.name === 'hit' || h.name === 'grab_ended') && h.detail.target === d.target);
        const by = ctx.moveById.get(String(cause?.detail.moveId));
        if (target && !(by && inSeries(by, cause?.name === 'grab_ended')) && (launcher || !blow)) put(e.name, target.pos);
        break;
      }
      case 'knocked_down': {
        // In a hyper, the pattern hides the floor. The cloud of the fall shows, and a ring on no floor only adds to the flicker (rule L17).
        const target = state.fighters[Number(d.target)];
        // The same is true just after the hyper: the cue of the fall is calm then.
        const inHyper = state.fighters.some((f) => f.move && ctx.moveById.get(f.move.moveId)?.group === 'hyper')
          || cues.some((c) => c.kind === 'fall' && c.calm && c.fighter === target?.id);
        if (target && !inHyper) put(e.name, target.pos);
        break;
      }
      case 'projectile_ended': {
        const track = tracks.get(Number(d.id));
        if (track) put(e.name, track.pos, { moveId: track.moveId, ...shotSize(ctx.moveById.get(track.moveId)) });
        break;
      }
      case 'beam_started': {
        const owner = state.fighters[Number(d.owner)];
        // The next part of a chain goes on with the light of the first one. A burst for each part flickers (rule L17).
        if (!owner || !move?.beam || !hasBurst(beamLook(move.id)) || move.onlyFrom === 'link') break;
        const { at, box } = beamStart(owner, move.beam, ctx);
        put(e.name, at, { dir: owner.facing, moveId: move.id, box, owner: owner.id, ticks: Math.max(EFFECT_TICKS.beam_started, move.active) });
        break;
      }
      case 'freeze_started': {
        // The larger effect lives as long as its freeze.
        const ticks = Number(d.ticks);
        if (fighter) put(e.name, middle(fighter), ticks >= BIG_FREEZE_TICKS ? { ticks, big: true } : {});
        break;
      }
      case 'plane_change_started': {
        // The arc shows in the travel, after the startup. It bends to the side that the fighter faces, and the dust is on the other side.
        if (!fighter) break;
        const { startupTicks, travelTicks } = ctx.content.rules.planes.change;
        put('plane_arc', fighter.pos, {
          bornTick: state.tick + startupTicks, ticks: travelTicks, to: { ...fighter.pos, z: planeZ(Number(d.to), ctx) },
          dir: fighter.facing, fighter: fighter.id,
        });
        break;
      }
      case 'mass_changed': {
        const steps = Number(d.stepTo) - Number(d.stepFrom);
        if (!fighter || steps === 0) break;
        const { x0, x1, y0, y1 } = standBox(fighter, ctx);
        put(steps > 0 ? 'grown' : 'shed', fighter.pos, { dir: fighter.facing, box: { w: x1 - x0, h: y1 - y0 }, tones: bodyTones(fighter, state) });
        break;
      }
      case 'guard_failed': {
        const target = state.fighters[Number(d.target)];
        if (target) put(e.name, { ...target.pos, y: standTop(target, ctx) + WORD_ABOVE }, { fighter: target.id, level: d.level === 'over' ? 'over' : 'low' });
        break;
      }
      default:
    }
  }
  return effects;
}

/**
 * The arc of a plane change after one more tick. A freeze or a hit stop holds the change, so it holds the arc too. Null: the change is
 * over, for example after a guard in the startup or a hit. Then there is no arc.
 */
export function followChange(arc: Effect, state: GameState, ctx: StepContext): Effect | null {
  const f = state.fighters[arc.fighter ?? -1];
  if (f?.status !== 'plane') return null;
  const { travelTicks, recoveryTicks } = ctx.content.rules.planes.change;
  // The first tick of the travel leaves `travelTicks + recoveryTicks - 1` ticks.
  const bornTick = state.tick + f.ticksLeft - (travelTicks + recoveryTicks - 1);
  return bornTick === arc.bornTick ? arc : { ...arc, bornTick };
}

/** The word of a guard that failed after one more tick. It goes along with its body, and it keeps its height when the body falls. */
export function followTarget(word: Effect, state: GameState): Effect {
  const f = state.fighters[word.fighter ?? -1];
  if (!f || (f.pos.x === word.at.x && f.pos.z === word.at.z)) return word;
  return { ...word, at: { x: f.pos.x, y: word.at.y, z: f.pos.z } };
}

const lifeOf = (effect: Effect): number => effect.ticks ?? EFFECT_TICKS[effect.kind];

/**
 * The flock of a hold after one more tick. It goes with the held target, and what stops the ticks of the hold also stops the flock.
 * When the hold ends early, the flock opens at once.
 */
export function followHold(flock: Effect, state: GameState): Effect {
  const f = state.fighters[flock.fighter ?? -1];
  if (!f) return flock;
  const holdTicks = lifeOf(flock) - FLOCK_END_TICKS;
  const held = f.status === 'thrown';
  const bornTick = held ? state.tick - (holdTicks - f.ticksLeft) : Math.min(flock.bornTick, state.tick - holdTicks);
  return { ...flock, bornTick, at: held ? { ...f.pos } : flock.at };
}

/** The part of the life that is over, from 0 to below 1, or null when the effect is not alive at this tick. */
export function effectAge(effect: Effect, tick: number): number | null {
  const age = tick - effect.bornTick;
  const life = lifeOf(effect);
  return age >= 0 && age < life ? age / life : null;
}

/** An effect with no cue shows as a medium blow to the right. */
const PLAIN_CUE: FxCue = { kind: 'hit', tick: 0, fighter: 0, dir: 1, strength: 'medium', repeat: false };
/** A warp to a place over this height opens in the air and not on the floor, in core units. */
const FLOOR_NEAR = 500;

/** What the drawings of an effect read, in metres. The spark, the guard mark and the dust read their cue. */
function styleOf(kind: StyleKind, effect: Effect, flashes: boolean): StyleFx {
  const { at, dir = 1, to = at, drain, buff = 'plain', moveId = '', box, cue, level = 'low', big = false } = effect;
  switch (kind) {
    case 'armor': return { kind, armorLeft: cue?.armorLeft ?? 0 };
    case 'warp_sink':
    case 'warp_out':
    case 'warp_in': return { kind, inAir: at.y >= FLOOR_NEAR };
    case 'air_dash':
    case 'air_dash_ended': return { kind, dir };
    case 'buff_started':
    case 'buff_ended': return { kind, buff };
    case 'drained': {
      const way = { x: (to.x - at.x) * M, y: (to.y - at.y) * M, z: (to.z - at.z) * M };
      return { kind, to: way, health: drain?.health ?? false, meter: drain?.meter ?? false };
    }
    case 'shot_spark': return { kind, dir, look: shotLook(moveId) };
    case 'projectile_ended': return { kind, look: shotLook(moveId) };
    case 'strike': {
      const look = STRIKE_LOOKS[moveId];
      if (!look || !box) throw new Error(`the strike "${moveId}" has no look or no box`);
      return { kind, look: { ...look, tones: tonesOf(moveId, look.tones) }, w: box.w * M, h: box.h * M };
    }
    case 'beam_started': {
      if (!box) throw new Error(`the beam "${moveId}" has no box`);
      return { kind, dir, tones: beamLook(moveId).tones, h: box.h * M };
    }
    case 'crash':
    case 'shock': {
      const look = CRASH_LOOKS[moveId];
      if (!look || !box) throw new Error(`the crash "${moveId}" has no look or no box`);
      return { kind, tones: tonesOf(moveId, look.tones), w: box.w * M, h: box.h * M };
    }
    case 'flock': {
      const look = HOLD_LOOKS[moveId];
      if (!look) throw new Error(`the hold "${moveId}" has no look`);
      return { kind, tones: tonesOf(moveId, look.tones) };
    }
    case 'grown':
    case 'shed': {
      const { tones } = effect;
      if (!box || !tones) throw new Error(`the effect "${kind}" has no box or no tones`);
      return { kind, dir, tones, w: box.w * M, h: box.h * M };
    }
    case 'freeze_started': return { kind, big };
    case 'shot_fired': {
      const { way = 'along', twin = false, calm = false } = effect;
      if (!box) throw new Error(`the shot of "${moveId}" has no box`);
      return { kind, dir, way, length: box.w * M, wide: box.h * M, twin, calm, quiet: !flashes, tones: tonesOf(moveId, FLASH_TONES) };
    }
    case 'lamps':
    case 'lamps_out':
    case 'shutters': {
      const look = DEVICE_LOOKS[moveId];
      if (!look || (kind !== 'shutters' && !box)) throw new Error(`the device of "${moveId}" has no look or no box`);
      const tones = tonesOf(moveId, look.tones);
      const { w, h } = { w: (box?.w ?? 0) * M, h: (box?.h ?? 0) * M };
      if (kind === 'lamps_out') return { kind, tones, w, h };
      return kind === 'lamps' ? { kind, dir, tones, r: w / 2, hits: effect.hits ?? [] } : { kind, dir, tones };
    }
    case 'plane_arc': return { kind, dir, way: (at.z - to.z) * M };
    case 'guard_failed': return { kind, level };
    default: return { kind };
  }
}

/**
 * The flat parts of an effect at an age in ticks, for a size of 1. After its life, there are none. `flashes` is the setting of the large
 * flashes. Only the flash of a shot reads it here: the cue of a hit, of a guard and of the dust has it already (`feel.ts`).
 */
export function effectParts(effect: Effect, age: number, flashes = true): readonly FxPart[] {
  const { kind, cue = PLAIN_CUE } = effect;
  if (kind === 'hit' || kind === 'guarded' || kind === 'dust') return fxParts(kind, cue, age);
  return styleParts(styleOf(kind, effect, flashes), age, lifeOf(effect));
}

// --- the painter ------------------------------------------------------------------------------------------------

/** Each plane: its place in the draw order, its way toward the camera in metres, and true when a nearer body hides it. */
const PLANES: Readonly<Record<FxPlane, { readonly order: number; readonly z: number; readonly hidden: boolean }>> = {
  floor: { order: 2, z: 0, hidden: true },
  behind: { order: 3, z: -0.35, hidden: true },
  // The dust is over the feet of its own body.
  near: { order: 4, z: 0.35, hidden: true },
  over: { order: 5, z: 0, hidden: false },
};
/** The place of a part in the draw order. A part with a higher number covers a part with a lower one. */
export const drawOrder = ({ plane, layer }: Pick<FxPart, 'plane' | 'layer'>): number => PLANES[plane].order + layer * 0.05;
/** The parts on the floor are this far over it, and a part behind a body is this far before the wall, in metres. */
const GAP = 0.012;

/** Shows the parts as the meshes of `group`. `wallZ` is the z of the wall from the group: a part behind a body stays before the wall. */
export type FxPainter = (group: THREE.Object3D, parts: readonly FxPart[], wallZ?: number) => void;

/** All parts of one painter share the geometries and the paints. */
export function createPainter(): FxPainter {
  const outlines = new Map<Outline, THREE.BufferGeometry>();
  const paints = new Map<string, THREE.Material>();

  function outlineGeometry(outline: Outline): THREE.BufferGeometry {
    const found = outlines.get(outline) ?? new THREE.ShapeGeometry(new THREE.Shape(outline.map(([x, y]) => new THREE.Vector2(x, y))));
    outlines.set(outline, found);
    return found;
  }

  /**
   * A flat paint. `transparent` only puts the part in the later draw list, so it comes after the shadows and the beams.
   * With `NoBlending`, each dot has the full color.
   */
  function paint(color: number, depthTest: boolean): THREE.Material {
    const key = `${color} ${depthTest}`;
    const found = paints.get(key) ?? new THREE.MeshBasicMaterial({
      color, transparent: true, blending: THREE.NoBlending, depthTest, depthWrite: false, side: THREE.DoubleSide,
    });
    paints.set(key, found);
    return found;
  }

  return (group, parts, wallZ = -Infinity) => {
    while (group.children.length < parts.length) group.add(new THREE.Mesh());
    group.children.forEach((child, i) => {
      const mesh = child as THREE.Mesh;
      const p = parts[i];
      mesh.visible = p !== undefined;
      if (!p) return;
      const { z, hidden } = PLANES[p.plane];
      mesh.geometry = outlineGeometry(p.outline);
      mesh.material = paint(p.color, hidden);
      mesh.renderOrder = drawOrder(p);
      if (p.plane === 'floor') mesh.position.set(p.x, GAP, p.z - p.y);
      else mesh.position.set(p.x, p.y, p.plane === 'behind' ? Math.max(p.z + z, wallZ + GAP) : p.z + z);
      mesh.rotation.set(p.plane === 'floor' ? -Math.PI / 2 : 0, 0, p.turn);
      mesh.scale.set(p.scaleX, p.scaleY, 1);
    });
  };
}

export interface Effects {
  /** Takes the events of one tick, the state after it and the feel cues of the tick. */
  note(events: readonly GameEvent[], state: GameState, cues?: readonly FeelCue[]): void;
  /** Puts the shapes of the live effects in the scene. Call it before the view draws. */
  draw(tick: number): void;
}

export function createEffects(scene: THREE.Scene, ctx: StepContext): Effects {
  const paint = createPainter();
  /** The live effects. The group is null before the first draw. */
  const live = new Map<Effect, THREE.Group | null>();
  let tracks: ProjectileTracks = new Map();
  let frames: Frames = new Map();
  /** The marks of the last tick, and the group of each fighter that has one. */
  let marks: readonly LevelMark[] = [];
  const markGroups = new Map<number, THREE.Group>();

  /** The devices of the last tick, and the group of each fighter that has one. */
  let devices: readonly Effect[] = [];
  const deviceGroups = new Map<number, THREE.Group>();

  /** Puts the devices of now in the scene. */
  function drawDevices(tick: number): void {
    const shown = devices.filter((e) => effectAge(e, tick) !== null);
    for (const [fighter, group] of deviceGroups) {
      if (shown.some((e) => e.fighter === fighter)) continue;
      scene.remove(group);
      deviceGroups.delete(fighter);
    }
    for (const effect of shown) {
      const { at, bornTick, fighter = -1 } = effect;
      const group = deviceGroups.get(fighter) ?? new THREE.Group();
      if (!deviceGroups.has(fighter)) scene.add(group);
      deviceGroups.set(fighter, group);
      group.position.set(at.x * M, at.y * M, at.z * M);
      paint(group, effectParts(effect, tick - bornTick), -group.position.z);
    }
  }

  /** Puts the marks of now in the scene, at the places of their fighters. */
  function drawMarks(): void {
    for (const [fighter, group] of markGroups) {
      if (marks.some((m) => m.fighter === fighter)) continue;
      scene.remove(group);
      markGroups.delete(fighter);
    }
    for (const { fighter, level, at, dir, age, life } of marks) {
      const group = markGroups.get(fighter) ?? new THREE.Group();
      if (!markGroups.has(fighter)) scene.add(group);
      markGroups.set(fighter, group);
      group.position.set(at.x * M, at.y * M, at.z * M);
      paint(group, levelMarkParts(level, dir, age, life));
    }
  }

  return {
    note(events, state, cues = feelCues(events, state, tracks, ctx)) {
      for (const [effect, group] of [...live]) {
        if (effect.kind !== 'plane_arc' && effect.kind !== 'guard_failed' && effect.kind !== 'flock') continue;
        // One body shows one word at a time: the word of its last guard.
        const isOld = effect.kind === 'guard_failed' && events.some((e) => e.name === 'guard_failed' && e.detail.target === effect.fighter);
        const next = isOld ? null : effect.kind === 'plane_arc' ? followChange(effect, state, ctx)
          : effect.kind === 'flock' ? followHold(effect, state) : followTarget(effect, state);
        if (next === effect) continue;
        live.delete(effect);
        if (next) live.set(next, group);
        else if (group) scene.remove(group);
      }
      // A burst with no beam is one more light shape. A hit on the attacker ends the beam before the burst is at its end.
      const isOver = (e: Effect): boolean => e.kind === 'beam_started' && !state.beams.some((b) => b.owner === e.owner);
      for (const [effect, group] of events.some((e) => e.name === 'beam_ended') ? [...live] : []) {
        if (!isOver(effect)) continue;
        live.delete(effect);
        if (group) scene.remove(group);
      }
      const all = [...dustOf(cues), ...effectsOf(events, state, tracks, ctx, cues), ...laterWindows(state, frames, ctx)];
      // The rocks of a crash take the place of the dust, also of the dust of the landing. The two together flicker (rule L17).
      const isDust = (e: Effect): boolean => e.kind === 'dust' || e.kind === 'knocked_down';
      const breaks = [...all, ...live.keys()].some((e) => e.kind === 'crash' || e.kind === 'shock');
      for (const [effect, group] of breaks ? [...live] : []) {
        if (!isDust(effect)) continue;
        live.delete(effect);
        if (group) scene.remove(group);
      }
      const fresh = breaks ? all.filter((e) => !isDust(e)) : all;
      for (const effect of fresh) live.set(effect, null);
      frames = framesOf(state);
      tracks = trackProjectiles(state, ctx);
      marks = levelMarks(state, ctx);
      devices = devicesOf(state, ctx);
    },
    draw(tick) {
      drawMarks();
      drawDevices(tick);
      for (const [effect, old] of live) {
        // The arc of a plane change waits for the travel.
        if (effect.kind === 'plane_arc' && tick < effect.bornTick) continue;
        if (effectAge(effect, tick) === null) {
          if (old) scene.remove(old);
          live.delete(effect);
          continue;
        }
        const group = old ?? new THREE.Group();
        if (!old) {
          if (effect.owner !== undefined) group.name = beamBurstName(effect.owner);
          if (effect.kind === 'freeze_started') group.name = FREEZE_RING_NAME;
          if (effect.fighter !== undefined && effect.hand !== undefined) group.name = glintName(effect.fighter, effect.hand);
          group.scale.setScalar(effect.size);
          scene.add(group);
          live.set(effect, group);
        }
        group.position.set(effect.at.x * M, effect.at.y * M, effect.at.z * M);
        // In a hyper, `view.ts` moves the effect along with the shake of the camera, from this place.
        group.userData.effectAt = { x: group.position.x, y: group.position.y };
        // The wall of the room is at z 0.
        paint(group, effectParts(effect, tick - effect.bornTick, scene.userData[LARGE_FLASHES] !== false), -group.position.z / effect.size);
      }
    },
  };
}
