// What makes a style special, read from its data, and the check that a run of the key driver shows it.
// Three of these things need an opponent that attacks: the armor of a move, a warp through a shot, and a drain that heals.
// No list here has a part of a series or a follow move, because the input of a free fighter starts neither.
// The proof of the forms of a style is here too: each form with its three ends.
// The proof of the hypers is here too: each one by its input, and by what its data says about a guard, a miss and a run.
// No function knows a move, a style or a fighter.

import type { FighterMovement, Move, Rules, Strength } from '../content/schema.ts';
import {
  ATTACK_BUTTONS, DUMMY, movementOf, PLAYER, type GameConfig, type GameEvent, type GameState, type StepContext, type TimedCommand,
} from '../core/index.ts';
import { freeStarts } from './combos.ts';

/** The armor frames of a move are of use when they last this long or longer. Shorter ones take a hit on 1 to 3 ticks only. */
const ARMOR_FRAMES = 10;

export type Lender = Pick<StepContext, 'styleById' | 'moveById'>;

/** Moves with armor that a player can time against a normal of the opponent: a strike from the ground, with no charge and no meter. */
export function armoredMoves(moves: readonly Move[]): Move[] {
  return freeStarts(moves).filter((m) => m.armor && m.armor.toFrame - m.armor.fromFrame >= ARMOR_FRAMES
    && m.stance === 'ground' && m.hits.length > 0 && m.meterCost === 0 && m.input.motion !== 'charge');
}

/** Moves that go through a shot: a warp forward on a safe frame. */
export function warpsThrough(moves: readonly Move[]): Move[] {
  return freeStarts(moves).filter(({ warp, safe, stance }) => warp && stance === 'ground' && warp.x > 0
    && safe.some((s) => s.against !== 'throw' && s.fromFrame <= warp.frame && s.toFrame >= warp.frame));
}

/** Moves with a hit that gives health. */
export function healingMoves(moves: readonly Move[]): Move[] {
  return freeStarts(moves).filter((m) => m.drain?.healPermille && m.stance === 'ground' && m.meterCost === 0);
}

export function flightMoves(moves: readonly Move[]): Move[] {
  return freeStarts(moves).filter((m) => m.buff?.flight);
}

export function borrowMoves(moves: readonly Move[]): Move[] {
  return freeStarts(moves).filter((m) => m.buff?.borrow);
}

/** The shots that a fighter fires in the air. */
export function airShots(moves: readonly Move[]): Move[] {
  return freeStarts(moves).filter((m) => m.projectile && m.stance === 'air');
}

/**
 * The shots that cover the floor under a flight: the data lets more than one of each be in the room. One such shot alone is no cover.
 * Proposal, not confirmed by Bruno.
 */
export function coverShots(moves: readonly Move[]): Move[] {
  const shots = airShots(moves).filter((m) => (m.projectile?.max ?? 0) > 1);
  return shots.length > 1 ? shots : [];
}

/** The move that a borrow gives to the input of `m` from this style, or undefined. */
export function lentMove(m: Move, styleId: string, ctx: Lender): Move | undefined {
  const slot = m.buff?.borrow?.slot;
  return slot === undefined ? undefined : ctx.moveById.get(ctx.styleById.get(styleId)?.lends?.[slot] ?? '');
}

/** True: the training script of the style needs an opponent that attacks. */
export function needsOpponent(moves: readonly Move[]): boolean {
  return armoredMoves(moves).length + warpsThrough(moves).length + healingMoves(moves).length > 0;
}

/** The hypers that an input starts, in the order of their buttons: LP+MP is hyper 1. The order of the lists of a style says nothing. */
export function hyperHeads(moves: readonly Move[]): Move[] {
  const order = (m: Move): number => Math.min(...m.input.buttons.map((b) => ATTACK_BUTTONS.indexOf(b)));
  return freeStarts(moves).filter((m) => m.group === 'hyper').sort((a, b) => order(a) - order(b));
}

/** True: a grab that looks for its target on more than one active frame, so it can run to it. */
export function runsToGrab(m: Move): boolean {
  return m.type === 'grab' && m.active > 1;
}

/** True: a hit and a guard both cut the active frames of this move, so only a miss shows all of them. */
export function needsMiss(m: Move): boolean {
  return m.endsOnGuard === true || runsToGrab(m);
}

/** The player of `createGame` when the config names none. */
const DEFAULT_PLAYER = 'fox';

/**
 * The config of a game with the key driver, for `createGame`. When the style of the player needs an opponent that attacks,
 * the dummy takes inputs, and the key driver gives them. If not, the config does not change.
 */
export function withOpponent(config: GameConfig, ctx: StepContext): GameConfig {
  const player = ctx.fighterById.get(config.playerFighter ?? DEFAULT_PLAYER);
  return needsOpponent(ctx.movesByStyle.get(player?.styleId ?? '') ?? []) ? { ...config, dummyControl: 'player' } : config;
}

/** A heavy normal of the opponent that only the armor of the move takes, not the armor of the body. */
export function hitsForArmor(opponent: readonly Move[], armored: Move, body: readonly Strength[]): Move[] {
  return opponent.filter((m) => m.group === 'normal' && m.stance === 'ground' && m.onlyFrom === undefined && m.input.motion === 'none'
    && armored.armor?.strengths.includes(m.strength) && !body.includes(m.strength));
}

// --- the check --------------------------------------------------------------------------------------------------

/** The run and the data that the check reads. */
export interface SignatureRun {
  readonly events: readonly GameEvent[];
  readonly inputs: readonly TimedCommand[];
}
export interface SignatureData {
  readonly moves: readonly Move[];
  readonly movement: FighterMovement;
  readonly rules: Rules;
  /** The walk speed of the dummy along the stage. */
  readonly dummyWalkX: number;
  readonly moveById: ReadonlyMap<string, Move>;
}

export function signatureData(result: { readonly finalState: GameState }, ctx: StepContext): SignatureData {
  const [player, dummy] = [result.finalState.fighters[PLAYER], result.finalState.fighters[DUMMY]];
  if (!player || !dummy) throw new Error('the check of the signatures needs two fighters');
  return {
    moves: ctx.movesByStyle.get(player.styleId) ?? [], movement: movementOf(player, ctx), rules: ctx.content.rules,
    dummyWalkX: movementOf(dummy, ctx).walkSpeedX, moveById: ctx.moveById,
  };
}

/** One play of a move of the player: its start, its end, and the events from the one to the other. */
interface Play {
  readonly id: string;
  readonly start: number;
  readonly events: readonly GameEvent[];
}

function playsOf(events: readonly GameEvent[]): Play[] {
  return events.flatMap((e, i) => {
    if (e.name !== 'move_started' || e.detail.fighter !== PLAYER) return [];
    const id = String(e.detail.moveId);
    const end = events.findIndex((x, k) => k > i && x.name === 'move_ended' && x.detail.fighter === PLAYER);
    return [{ id, start: e.time, events: events.slice(i, end < 0 ? undefined : end + 1) }];
  });
}

const isHitBy = (e: GameEvent, fighter: number, id?: string): boolean =>
  e.name === 'hit' && e.detail.attacker === fighter && (id === undefined || e.detail.moveId === id);

/** Each thing that the data of the style makes possible, and that did not come. */
export function checkSignatures(run: SignatureRun, data: SignatureData): string[] {
  const { events } = run;
  const { moves, movement } = data;
  const plays = playsOf(events);
  const failures: string[] = [];
  const ask = (wanted: boolean, came: () => boolean, failure: string): void => {
    if (wanted && !came()) failures.push(failure);
  };

  ask(armoredMoves(moves).length > 0, () => plays.some((p) => {
    const taken = p.events.findIndex((e) => isHitBy(e, DUMMY) && e.detail.armor === 'move');
    return taken >= 0 && p.events.slice(taken).some((e) => isHitBy(e, PLAYER, p.id));
  }), 'no move with armor took a hit and then hit');
  ask(warpsThrough(moves).length > 0, () => events.some((e) => e.name === 'warped' && e.detail.fighter === PLAYER && goesThroughShot(e, run, data)),
    'no warp went through a shot');
  ask(healingMoves(moves).length > 0, () => events.some((e) => e.name === 'drained' && e.detail.attacker === PLAYER && Number(e.detail.health) > 0),
    'no drain gave health');
  ask(borrowMoves(moves).length > 0, () => {
    const own = new Set(moves.map((m) => m.id));
    return events.some((e) => isHitBy(e, PLAYER) && !own.has(String(e.detail.moveId)));
  }, 'no borrowed move hit');
  const flights = flightsOf(events, moves);
  ask(flightMoves(moves).length > 0 && airShots(moves).length > 0, () => flights.some((shots) => shots.some((s) => s.hit)), 'no shot from a flight hit');
  const cover = coverShots(moves);
  ask(flightMoves(moves).length > 0 && cover.length > 0, () => flights.some((shots) => cover.every((m) => shots.some((s) => s.moveId === m.id))
    && shots.some((s) => s.hit && cover.some((m) => m.id === s.moveId))), `no flight had each of the shots ${cover.map((m) => m.id).join(', ')} and a hit of one of them`);
  ask(movement.airDash !== undefined, () => events.some((e, i) => e.name === 'air_dash_ended' && e.detail.fighter === PLAYER && e.detail.reason === 'move'
    && plays.some((p) => p.start === e.time && events.indexOf(p.events[0]!) > i && isAirNormal(data.moveById.get(p.id)) && p.events.some((x) => isHitBy(x, PLAYER, p.id)))),
  'no dash in the air went into an air normal that hit');
  return failures;
}

/**
 * The proof of each hyper of the style. Each one starts by its input, with its freeze. The other questions come from the data:
 * a move with `endsOnGuard` stops at a guard and misses one time, a grab takes a dummy that guards, and a grab with a run uses
 * the run and misses one time. With an empty meter, the input of the first hyper gives the only `meter_short` of the run.
 */
export function checkHypers(events: readonly GameEvent[], moves: readonly Move[]): string[] {
  const heads = hyperHeads(moves);
  const plays = playsOf(events);
  const failures = heads.flatMap((m) => {
    const ask = (wanted: boolean, came: (p: Play) => boolean, failure: string): string[] =>
      (wanted && !plays.some((p) => p.id === m.id && came(p)) ? [`${m.id}: ${failure}`] : []);
    return [
      ...ask(true, (p) => startsByInput(p, m, events), 'no start by its input with its freeze'),
      ...ask(m.endsOnGuard === true, (p) => did(p, 'guarded') && !did(p, 'hit') && !did(p, 'grab_connected'), 'no guard stopped it before its hold'),
      ...ask(m.type === 'grab', takesGuard, 'it took no dummy that guards'),
      ...ask(runsToGrab(m), connectsLate, 'its run took no target'),
      ...ask(needsMiss(m), (p) => misses(p, m), 'no miss from far away'),
    ];
  });
  const [first] = heads;
  const short = events.filter((e) => e.name === 'meter_short' && e.detail.fighter === PLAYER)
    .map((e) => `${String(e.detail.moveId)} with ${String(e.detail.meter)}`);
  if (first && short.join() !== `${first.id} with 0`) {
    failures.push(`the input of ${first.id} with an empty meter must give the only meter_short, and the run has [${short.join(', ')}]`);
  }
  return failures;
}

/**
 * The proof of the forms of a style. The player gets into each form that a move gives. A follow move, the time and the guard button each
 * end it one time or more. A style with no forms owes nothing.
 */
export function checkForms(events: readonly GameEvent[], moves: readonly Move[]): string[] {
  const mine = events.filter((e) => e.detail.fighter === PLAYER);
  const needOf = new Map(moves.map((m) => [m.id, m.form?.needs]));
  return [...new Set(moves.flatMap((m) => m.form?.gives ?? []))].flatMap((form) => {
    if (!mine.some((e) => e.name === 'form_started' && e.detail.form === form)) return [`the form ${form} did not start`];
    const ends = (reason: string): GameEvent[] =>
      mine.filter((e) => e.name === 'form_ended' && e.detail.form === form && e.detail.reason === reason);
    const isFollowed = ends('move').some((end) =>
      mine.some((e) => e.name === 'move_started' && e.time === end.time && needOf.get(String(e.detail.moveId)) === form));
    return [
      ...(isFollowed ? [] : [`no follow move started in the form ${form}`]),
      ...['time', 'guard'].filter((reason) => ends(reason).length === 0).map((reason) => `the form ${form} did not end with the reason ${reason}`),
    ];
  });
}

/** True: the player did this to the dummy in the play. */
function did({ events }: Play, name: GameEvent['name']): boolean {
  return events.some((e) => e.name === name && e.detail.attacker === PLAYER);
}

/** True: `motion_read` and `freeze_started` of the move come on the tick of its start. */
function startsByInput({ start }: Play, m: Move, events: readonly GameEvent[]): boolean {
  const own = events.filter((e) => e.time === start && e.detail.fighter === PLAYER && e.detail.moveId === m.id);
  return own.some((e) => e.name === 'motion_read' && e.detail.motion === m.input.motion)
    && own.some((e) => e.name === 'freeze_started' && e.detail.ticks === m.freezeTicks);
}

/** True: the grab of this play took a dummy with the status `guard`. */
function takesGuard({ events }: Play): boolean {
  const start = events.find((e) => e.name === 'grab_connected' && e.detail.attacker === PLAYER);
  return start !== undefined && events.some((e) => e.name === 'status_changed' && e.time === start.time && e.detail.fighter === DUMMY
    && e.detail.from === 'guard' && e.detail.to === 'thrown');
}

/** True: the grab of this play connected after its first active frame, so its run took the target. */
function connectsLate({ events }: Play): boolean {
  const active = events.find((e) => e.name === 'move_active' && e.detail.fighter === PLAYER);
  const start = events.find((e) => e.name === 'grab_connected' && e.detail.attacker === PLAYER);
  return active !== undefined && start !== undefined && start.time > active.time;
}

/** True: the move touched nobody and came to its end. A grab tells its miss one time. */
function misses(p: Play, m: Move): boolean {
  return !did(p, 'hit') && !did(p, 'guarded') && !did(p, 'grab_connected') && p.events.at(-1)?.detail.reason === 'done'
    && p.events.filter((e) => e.name === 'grab_missed').length === (m.type === 'grab' ? 1 : 0);
}

function isAirNormal(m: Move | undefined): boolean {
  return m?.group === 'normal' && m.stance === 'air';
}

/** A shot of the player from a flight. */
interface FlightShot {
  readonly moveId: string;
  /** True: the shot ended with a hit. */
  readonly hit: boolean;
}

/** The shots of the player that started between the start and the end of each flight, one list for each flight. */
export function flightsOf(events: readonly GameEvent[], moves: readonly Move[]): FlightShot[][] {
  const lifts = new Set(flightMoves(moves).map((m) => m.id));
  const flights: FlightShot[][] = [];
  let flies = false;
  for (const [i, e] of events.entries()) {
    if (e.detail.fighter === PLAYER && e.name === 'buff_started') {
      flies = lifts.has(String(e.detail.moveId));
      if (flies) flights.push([]);
    } else if (e.detail.fighter === PLAYER && e.name === 'buff_ended') flies = false;
    else if (flies && e.name === 'projectile_spawned' && e.detail.owner === PLAYER) {
      const end = events.slice(i).find((x) => x.name === 'projectile_ended' && x.detail.id === e.detail.id);
      flights.at(-1)?.push({ moveId: String(e.detail.moveId), hit: end?.detail.reason === 'hit' });
    }
  }
  return flights;
}

/**
 * True: at the tick of the warp, a shot of the dummy is between the old and the new place of the player, and it never hits.
 * No event tells the place of a shot. It comes from the start point of the dummy, the ticks of its walk and the speed of the shot.
 */
function goesThroughShot(warp: GameEvent, { events, inputs }: SignatureRun, { rules, dummyWalkX, moveById }: SignatureData): boolean {
  const reset = events.findLast((e) => e.name === 'training_reset' && e.detail.cause === 'command' && e.time <= warp.time);
  const shot = events.findLast((e) => e.name === 'projectile_spawned' && e.detail.owner === DUMMY && e.time <= warp.time);
  const data = moveById.get(String(shot?.detail.moveId))?.projectile;
  if (!reset || !shot || !data || shot.time < reset.time) return false;
  const end = events.find((e) => e.name === 'projectile_ended' && e.detail.id === shot.detail.id);
  if (end && (end.time <= warp.time || end.detail.reason === 'hit' || end.detail.reason === 'guard')) return false;

  const start = events.findLast((e) => e.name === 'move_started' && e.detail.fighter === DUMMY && e.time <= shot.time);
  let walk = 0;
  let x = 0;
  let since = reset.time;
  for (const { tick, command } of [...inputs, { tick: start?.time ?? shot.time, command: null }]) {
    if (tick < reset.time || tick > (start?.time ?? shot.time)) continue;
    if (command && (command.kind !== 'input' || command.fighter !== DUMMY)) continue;
    walk += x * (tick - since);
    since = tick;
    x = command ? command.x : 0;
  }
  const dummyX = ((rules.room.lengthTmm + rules.training.startGapTmm) >> 1) + walk * dummyWalkX;
  const shotX = dummyX - data.offset.x - data.speed * (warp.time - shot.time + 1);
  const { from, to } = warp.detail as { from: { x: number }; to: { x: number } };
  // The walk can be one tick longer or shorter than the inputs say.
  return shotX > from.x + dummyWalkX && shotX < to.x - dummyWalkX;
}
