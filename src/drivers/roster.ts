// The structural driver of the roster (task 0401) and the check of its scenario.
// For each pair of a player kind and a dummy kind (`kindsOf`), the player walks, changes its plane, dashes, jumps and guards.
// A player with moves also does its chain and its launcher on the dummy, and hits the guard of the dummy.

import type { Button, FighterDef, Move, Rules, Style } from '../content/schema.ts';
import { DUMMY, movementOf, mulPermille, planeOf, PLAYER, stableStringify, type GameEvent, type Sign } from '../core/index.ts';
import type { Driver } from './driver.ts';
import { checkStuck } from './keys.ts';
import type { SimResult } from './sim.ts';
import { bothFree, contactOf, hasLaunch, planesBeside, TrainingBot, type Script } from './training.ts';

/** The fighters that stand for all fighters of a content. */
export interface FighterKinds {
  readonly players: readonly FighterDef[];
  readonly dummies: readonly FighterDef[];
}

/**
 * The first fighter of each kind, in the order of the content. A player kind is the style, the body plan, the body type,
 * the boxes, the movement and the mass data of a fighter. A dummy kind is the body plan, the body type, the boxes and the mass data.
 */
export function kindsOf(fighters: readonly FighterDef[]): FighterKinds {
  const firsts = (kindOf: (f: FighterDef) => unknown): FighterDef[] => {
    const kinds = new Map<string, FighterDef>();
    for (const f of fighters) {
      const key = stableStringify(kindOf(f));
      if (!kinds.has(key)) kinds.set(key, f);
    }
    return [...kinds.values()];
  };
  return {
    players: firsts(({ styleId, bodyPlan, bodyType, boxes, movement = {}, mass = null }) => ({ styleId, bodyPlan, bodyType, boxes, movement, mass })),
    dummies: firsts(({ bodyPlan, bodyType, boxes, mass = null }) => ({ bodyPlan, bodyType, boxes, mass })),
  };
}

/**
 * The scale that `bodyScale` of the core gives to a fighter at its start points of mass. The check has only the data of a fighter.
 * Each reset gives the start points, and the chain comes right after a reset.
 */
function startScale({ bodyType, mass }: FighterDef, { bodyScalePermille }: Rules): number {
  const step = mass?.steps.findLast((s) => s.from <= mass.start);
  return mulPermille(bodyScalePermille[bodyType], step?.scalePermille ?? 1000);
}

/**
 * True: each hit box of a ground strike is over the standing body of the target, so the strike cannot touch it.
 * The two fighters have their start points of mass. The scale of the attacker changes the low edge of the box, and `reachDown` too.
 * The core uses the same rounding.
 */
export function goesOver(m: Move, attacker: FighterDef, target: FighterDef, rules: Rules): boolean {
  const top = mulPermille(target.boxes.stand.h, startScale(target, rules));
  return m.hits.every((h) => mulPermille(h.box.y - (h.reachDown ?? 0), startScale(attacker, rules)) >= top);
}

/** The normals of the ground, in the order of the chain series. */
export function groundNormals(moves: readonly Move[]): readonly Move[] {
  return moves
    .filter((m) => m.group === 'normal' && m.stance === 'ground')
    .sort((a, b) => (a.chainStep ?? 0) - (b.chainStep ?? 0));
}

/** The normals of the ground that the data lets touch the target, in the order of the chain series. */
function chainOf(moves: readonly Move[], attacker: FighterDef, target: FighterDef, rules: Rules): readonly Move[] {
  return groundNormals(moves).filter((m) => !goesOver(m, attacker, target, rules));
}

/** The first launcher that a free fighter can start. A follow move needs a form, so it is none. */
export function launcherOf(moves: readonly Move[]): Move | undefined {
  return moves.find((m) => hasLaunch(m) && m.form?.needs === undefined);
}

class RosterBot extends TrainingBot {
  override readonly name = 'roster';

  protected override *run(): Script {
    const { players, dummies } = kindsOf(this.ctx.content.fighters);
    const pairs = players.flatMap((player) => dummies.map((dummy) => [player.id, dummy.id] as const));
    for (const [player, dummy] of this.shuffle(pairs)) {
      yield [
        { kind: 'select-fighter', fighter: PLAYER, fighterId: player },
        { kind: 'select-fighter', fighter: DUMMY, fighterId: dummy },
      ];
      for (const part of [this.walkPart(), this.dashPart(), this.jumpPart(), this.guardPart(), ...this.runParts(), ...this.hitParts()]) {
        yield* part;
        yield* this.settle();
      }
    }
  }

  /** Away from the dummy, one plane change to each side and back, then into the push box of the dummy. */
  private *walkPart(): Script {
    const home = planeOf(this.player.pos.z, this.ctx);
    yield* this.hold(-1, 0, [], this.int(10, 20));
    for (const plane of this.shuffle(planesBeside(this.player, this.ctx))) {
      yield* this.changePlane(plane);
      yield* this.changePlane(home);
    }
    yield* this.hold(1, 0, []);
    yield* this.until(() => this.dummy.pos.x - this.player.pos.x <= contactOf(this.state, this.ctx).x);
    // The bodies touch here, so this part of the walk pushes the dummy.
    yield* this.wait(this.int(5, 10));
    yield* this.hold(0, 0, []);
  }

  /** The back dash with the lock, then the dash. The two fighters do not touch before it. */
  private *dashPart(): Script {
    yield* this.reset();
    yield* this.doubleTap(-1, ['guard']);
    yield* this.until(() => this.player.status === 'backdash');
    yield* this.hold(0, 0, []);
    yield* this.settle();
    yield* this.doubleTap(1, []);
    yield* this.until(() => this.player.status === 'dash');
    yield* this.hold(0, 0, []);
  }

  private *doubleTap(forward: Sign, buttons: readonly Button[]): Script {
    const x = (forward * this.player.facing) as Sign;
    yield* this.hold(0, 0, buttons, movementOf(this.player, this.ctx).dashTapTicks);
    yield* this.hold(x, 0, buttons, 2);
    yield* this.hold(0, 0, buttons, 2);
    yield* this.hold(x, 0, buttons);
  }

  /** A jump toward the dummy and a jump in the air. */
  private *jumpPart(): Script {
    yield* this.reset();
    yield* this.hold(1, 0, ['jump'], 2);
    // The stick on the tick of the jump gives its direction.
    yield* this.hold(1, 0, []);
    yield* this.untilAir();
    yield* this.wait(this.int(12, 20));
    yield* this.hold(0, 0, ['jump'], 2);
    yield* this.hold(0, 0, []);
  }

  private *guardPart(): Script {
    yield* this.hold(0, 0, ['guard'], this.int(10, 20));
    yield* this.hold(-1, 0, ['guard'], this.int(5, 10));
    yield* this.hold(0, 0, []);
  }

  private runParts(): Script[] {
    return movementOf(this.player, this.ctx).run ? [this.runPart()] : [];
  }

  /** A run that is longer than a dash, then a jump from it. */
  private *runPart(): Script {
    const { dashTicks } = movementOf(this.player, this.ctx);
    yield* this.reset();
    yield* this.doubleTap(1, []);
    yield* this.until(() => this.player.status === 'dash');
    yield* this.wait(dashTicks + this.int(2, 8));
    yield* this.hold(this.player.facing, 0, ['jump'], 2);
    // Without the stick forward on the tick of the jump, it is no jump from a run.
    yield* this.hold(this.player.facing, 0, []);
    yield* this.untilAir();
    yield* this.hold(0, 0, []);
  }

  private hitParts(): Script[] {
    const moves = this.moves();
    const def = (id: string): FighterDef => {
      const found = this.ctx.fighterById.get(id);
      if (!found) throw new Error(`unknown fighter "${id}"`);
      return found;
    };
    const chain = chainOf(moves, def(this.player.fighterId), def(this.dummy.fighterId), this.ctx.content.rules);
    const launcher = launcherOf(moves);
    return [
      ...(chain.length > 0 ? [this.chainPart(chain, 'stand'), this.chainPart(chain, 'guard-all')] : []),
      ...(launcher ? [this.launchPart(launcher)] : []),
    ];
  }

  /** The whole chain, from near contact. A guard does not stop the chain. */
  private *chainPart(chain: readonly Move[], mode: 'stand' | 'guard-all'): Script {
    yield* this.reset();
    // With `match`, the guard of the dummy stops each level.
    yield [{ kind: 'set-dummy-mode', mode }, ...(mode === 'guard-all' ? [{ kind: 'set-dummy-height', height: 'match' } as const] : [])];
    yield* this.walkTo(contactOf(this.state, this.ctx).x + this.int(200, 700));
    const result = mode === 'stand' ? 'hit' : 'guard';
    for (const [i, m] of chain.entries()) {
      if (i > 0) yield* this.untilCancel();
      yield* this.press(m.input.buttons);
      yield* this.until(() => this.player.move?.moveId === m.id && this.player.move.result === result);
    }
    yield* this.settle();
    yield [{ kind: 'set-dummy-mode', mode: 'stand' }, { kind: 'set-dummy-height', height: 'stand' }];
  }

  private *launchPart(launcher: Move): Script {
    yield* this.reset();
    yield* this.walkTo(contactOf(this.state, this.ctx).x + this.int(300, 1500));
    yield* this.input(launcher);
  }
}

/** A new bot for one run. */
export function makeRosterDriver(seed: number): Driver {
  return new RosterBot(seed);
}

// --- the check of the scenario ----------------------------------------------------------------------------------

/** The content that the check needs. */
export interface RosterContent {
  readonly rules: Rules;
  readonly fighters: readonly FighterDef[];
  readonly styles: readonly Style[];
  readonly moves: readonly Move[];
}

/** What one pair did. */
export interface PairPlay {
  readonly player: string;
  readonly dummy: string;
  readonly events: GameEvent[];
}

/** The events of each pair. A pair starts when the player changes and the dummy changes on one tick. */
export function pairPlays(events: readonly GameEvent[]): PairPlay[] {
  const plays: PairPlay[] = [];
  let player = '';
  for (const e of events) {
    if (e.name === 'fighter_changed') {
      if (e.detail.fighter === PLAYER) player = String(e.detail.to);
      else plays.push({ player, dummy: String(e.detail.to), events: [] });
    } else {
      plays.at(-1)?.events.push(e);
    }
  }
  return plays;
}

/** The failures of one finished roster run. */
export function checkRoster(result: SimResult, content: RosterContent): string[] {
  const failures: string[] = [];
  const plays = pairPlays(result.events);
  const moveById = new Map(content.moves.map((m) => [m.id, m]));
  const { players, dummies } = kindsOf(content.fighters);
  for (const player of players) {
    const ids = content.styles.find((s) => s.id === player.styleId)?.moves ?? [];
    const moves = ids.map((id) => moveById.get(id)).filter((m) => m !== undefined);
    for (const dummy of dummies) {
      const armored = (m: Move): boolean => content.rules.hit.armor[dummy.bodyType].includes(m.strength);
      const chain = chainOf(moves, player, dummy, content.rules);
      const mine = plays.filter((p) => p.player === player.id && p.dummy === dummy.id);
      if (mine.length !== 1) failures.push(`${player.id} against ${dummy.id}: ${mine.length} plays, and not 1`);
      for (const p of mine) failures.push(...[
        ...checkPair(p, chain, launcherOf(moves), armored), ...checkPlanes(p, content.rules), ...(player.movement?.run ? checkRun(p) : []),
      ].map((f) => `${player.id} against ${dummy.id}: ${f}`));
    }
  }
  const rejected = result.events.filter((e) => e.name === 'command_rejected');
  if (rejected.length > 0) failures.push(`${rejected.length} command_rejected events, the first at tick ${rejected[0]?.time}`);
  if (!bothFree(result.finalState)) failures.push(`the run ends with the fighters in ${result.finalState.fighters.map((f) => f.status).join(' and ')}`);
  return [...failures, ...checkStuck(result)];
}

/** A fighter with a run did it, and jumped from it. */
function checkRun({ events }: PairPlay): string[] {
  const mine = events.filter((e) => e.detail.fighter === PLAYER);
  return [
    ...(mine.some((e) => e.name === 'dash_started' && e.detail.run === true) ? [] : ['no run']),
    ...(mine.some((e) => e.name === 'jumped' && e.detail.kind === 'run') ? [] : ['no jump from a run']),
  ];
}

/** One whole plane change from the start plane to each side, and one back. */
function checkPlanes({ events }: PairPlay, { planes: { startPlane, zTmm } }: Rules): string[] {
  const mine = events.filter((e) => e.detail.fighter === PLAYER);
  const done = mine.filter((e) => e.name === 'plane_change_started')
    .filter((start) => mine.find((e) => e.name === 'plane_change_ended' && e.time > start.time)?.detail.reason === 'done')
    .map((e) => `${e.detail.from} to ${e.detail.to}`);
  return [startPlane - 1, startPlane + 1].filter((n) => zTmm[n] !== undefined)
    .flatMap((n) => [`${startPlane} to ${n}`, `${n} to ${startPlane}`])
    .filter((way) => !done.includes(way)).map((way) => `no plane change from ${way}`);
}

function checkPair({ events }: PairPlay, chain: readonly Move[], launcher: Move | undefined, armored: (m: Move) => boolean): string[] {
  const failures: string[] = [];
  const need = (ok: boolean, what: string): void => {
    if (!ok) failures.push(what);
  };
  const has = (name: GameEvent['name'], detail: Readonly<Record<string, unknown>>): boolean =>
    events.some((e) => e.name === name && Object.entries(detail).every(([k, v]) => e.detail[k] === v));

  // The walk away from the dummy turns the player, and the walk back turns it again.
  need(has('facing_changed', { fighter: PLAYER, facing: -1 }) && has('facing_changed', { fighter: PLAYER, facing: 1 }), 'the player did not walk both ways');
  need(has('dash_started', { fighter: PLAYER, back: false }), 'no dash');
  need(has('dash_started', { fighter: PLAYER, back: true }), 'no back dash');
  need(has('jumped', { fighter: PLAYER, kind: 'ground' }) && has('landed', { fighter: PLAYER }), 'no jump with a landing');
  need(has('jumped', { fighter: PLAYER, kind: 'air' }), 'no jump in the air');
  need(has('status_changed', { fighter: PLAYER, to: 'guard' }), 'no guard');

  if (chain.length > 0) {
    // An armored hit gives no stun, so a new combo starts after it. Without armor, this is the full chain.
    const rest = chain.length - 1 - chain.findLastIndex(armored);
    const what = rest === chain.length ? 'the full chain' : 'the chain after the armor';
    need(rest === 0 || has('combo_ended', { target: DUMMY, hits: rest }), `no combo of ${what}, ${rest} hits`);
    for (const m of chain) {
      need(has('hit', { attacker: PLAYER, moveId: m.id }), `${m.id} did not hit`);
      need(!events.some((e) => e.name === 'hit' && e.detail.moveId === m.id && (e.detail.armor === true) !== armored(m)),
        `the armor ${armored(m) ? 'did not take' : 'took'} ${m.id}`);
      need(has('guarded', { attacker: PLAYER, moveId: m.id }), `the dummy did not guard ${m.id}`);
    }
  }
  if (launcher) {
    need(has('hit', { attacker: PLAYER, moveId: launcher.id }), `${launcher.id} did not hit`);
    if (armored(launcher)) return failures;
    for (const name of ['launched', 'knocked_down', 'got_up'] as const) need(has(name, { target: DUMMY }), `no ${name} of the dummy`);
  }
  return failures;
}
