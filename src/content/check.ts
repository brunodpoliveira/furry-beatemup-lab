// content check: schema, unique ids, references, and domain rules.
// Pure: it takes the parsed JSON of each file. tools/content.ts reads the files.

import { z } from 'zod';
import {
  AUTO_JUMP, CONTENT_FILES, EASY_SLOTS, PLANE_BUTTONS,
  type Box, type Buff, type Button, type CancelTarget, type ContentBundle, type ContentKind, type EasyPart, type FighterDef, type FighterMass, type Grab,
  type Hit,
  type HitLevel, type Move, type Movement, type Rules, type ShotDirection, type Style,
} from './schema.ts';

export interface ContentProblem {
  readonly file: string;
  readonly message: string;
}

export interface ContentResult {
  readonly bundle: ContentBundle | null;
  readonly problems: readonly ContentProblem[];
}

/** The fighter ids that the training room needs (GDD, sections 3 and 9). */
export const REQUIRED_FIGHTERS = ['fox', 'dummy'] as const;

/** The cost of a hyper in points, and the ticks of its freeze. PROPOSED: each value. */
const HYPER_COSTS: ReadonlyMap<number, number> = new Map([[1000, 30], [2000, 45]]);

/** The lowest low edge of a hit with the level "high", and the highest top edge of one with the level "low". PROPOSED: each value. */
const HIGH_MIN_LOW_EDGE_TMM = 5000;
const LOW_MAX_TOP_EDGE_TMM = 10000;

/** One hit of a move that has a level, and the edges of its box above the feet. */
export interface LevelHit {
  readonly kind: 'window' | 'projectile' | 'beam';
  /** The place of the hit in the move, for a message. */
  readonly where: string;
  readonly hit: Pick<Hit, 'level'>;
  readonly lowEdge: number;
  readonly topEdge: number;
}

/**
 * The hits of a move that have a level: the hit windows in their order, the projectile and the beam. A grab has none, because no
 * guard stops it. The edges of a projectile are those at its start. `reachDown` does not change an edge: the strike is where the box is.
 */
export function levelHits({ hits, projectile, beam }: Pick<Move, 'hits' | 'projectile' | 'beam'>): LevelHit[] {
  const at = (kind: LevelHit['kind'], where: string, hit: LevelHit['hit'], { y, h }: Box, startY = 0): LevelHit =>
    ({ kind, where, hit, lowEdge: startY + y, topEdge: startY + y + h });
  return [
    ...hits.map((hit, i) => at('window', `hits[${i}]`, hit, hit.box)),
    ...(projectile ? [at('projectile', 'projectile.hit', projectile.hit, projectile.hit.box, projectile.offset.y)] : []),
    ...(beam ? [at('beam', 'beam.hit', beam.hit, beam.box)] : []),
  ];
}

/** The level fits the box and the stance. Proposal, not confirmed by Bruno. */
function checkLevels(m: Move, at: (message: string) => void): void {
  const all = levelHits(m);
  for (const { where, hit: { level }, lowEdge, topEdge } of all) {
    if (level === 'high' && m.stance === 'air') at(`${where}: a hit of an air move does not have the level "high"`);
    if (level === 'high' && lowEdge < HIGH_MIN_LOW_EDGE_TMM) {
      at(`${where}: the level "high" needs a low edge of ${HIGH_MIN_LOW_EDGE_TMM} or more, and the box has ${lowEdge}`);
    }
    if (level === 'low' && topEdge > LOW_MAX_TOP_EDGE_TMM) {
      at(`${where}: the level "low" needs a top edge of ${LOW_MAX_TOP_EDGE_TMM} or less, and the box has ${topEdge}`);
    }
  }
  const has = (level: HitLevel): boolean => all.some(({ hit }) => hit.level === level);
  if (has('low') && has('over')) at('a move does not have a "low" hit and an "over" hit together: the target would need two guards');
}

/**
 * The box of a shot goes the way of its mark, so the flash of the shell can show it. The schema has no mark on the hit of a
 * projectile and of a beam. Proposal, not confirmed by Bruno.
 */
function checkShot({ type }: Move, shot: ShotDirection, { x, w, h }: Box, at: (message: string) => void): void {
  if (type !== 'strike' && type !== 'rush') at(`"shot" is only for the types "strike" and "rush", and not for "${type}"`);
  if (shot === 'up' || shot === 'down') {
    if (h <= w) at(`the shot "${shot}" needs a box that is higher than long, and the box is ${w} long and ${h} high`);
    return;
  }
  if (w <= h) at(`the shot "${shot}" needs a box that is longer than high, and the box is ${w} long and ${h} high`);
  if (shot === 'forward' && x < 0) at(`the shot "forward" needs a near edge of 0 or more, and the box has ${x}`);
  if (shot === 'back' && x + w > 0) at(`the shot "back" needs the whole box behind the fighter, and the box ends at ${x + w}`);
}

function checkMove(m: Move, gravity: number, at:(message: string) => void): void {
  const total = m.startup + m.active + m.recovery;
  const firstActive = m.startup + 1;
  const lastActive = m.startup + m.active;
  const inRange = (what: string, from: number, to: number, max: number): void => {
    if (from > to) at(`${what}: fromFrame ${from} is after toFrame ${to}`);
    if (to > max) at(`${what}: toFrame ${to} is after the last frame ${max}`);
  };
  if ((m.group === 'normal') !== (m.chainStep !== null)) at('chainStep is for the group "normal", and only for it');
  if ((m.type === 'projectile') !== (m.projectile !== null)) at('"projectile" data is for the type "projectile", and only for it');
  if ((m.type === 'beam') !== (m.beam !== null)) at('"beam" data is for the type "beam", and only for it');
  if (m.type === 'grab' && !m.grab) at('the type "grab" needs "grab" data');
  if (m.grab && (m.type === 'projectile' || m.type === 'beam' || m.type === 'self')) at('"grab" data is for the types "grab", "strike" and "rush"');
  if (m.grab) checkGrab(m, m.grab, at);
  if (m.onlyFrom === 'run' && m.stance !== 'ground') at('a move from a run starts on the ground');
  if (m.type === 'strike' || m.type === 'rush') {
    if (m.hits.length === 0) at(`a ${m.type} needs at least one hit window`);
  } else if (m.type === 'self') {
    if (m.hits.length > 0) at('the type "self" has no hit');
    if (m.selfMotion.length === 0 && !m.warp && !m.buff) at('the type "self" needs a self motion or a warp or a buff, or it does nothing');
  } else if (m.hits.length > 0) {
    at(`a ${m.type} has no hit windows: its hit data is in its type data`);
  }
  if (m.endsOnGuard && m.type !== 'strike' && m.type !== 'rush') at('endsOnGuard is only for the types "strike" and "rush"');
  for (const [i, h] of m.hits.entries()) {
    if (h.fromFrame < firstActive || h.toFrame > lastActive) {
      at(`hits[${i}]: frames ${h.fromFrame}-${h.toFrame} are outside the active frames ${firstActive}-${lastActive}`);
    }
    if (h.fromFrame > h.toFrame) at(`hits[${i}]: fromFrame is after toFrame`);
    if (h.shot) checkShot(m, h.shot, h.box, (message) => at(`hits[${i}]: ${message}`));
    if (!h.grabs) continue;
    if (!m.grab) at(`hits[${i}]: "grabs" needs the "grab" data of the move`);
    if (h.launch || h.knockdown || h.spike) at(`hits[${i}]: a hit that grabs has no launch, no knockdown and no spike`);
  }
  checkLevels(m, at);
  // A move that ends on landing has no fixed last frame: its ranges may go past the active frames.
  const max = m.endsOnLanding ? Number.MAX_SAFE_INTEGER : total;
  for (const [i, s] of m.selfMotion.entries()) inRange(`selfMotion[${i}]`, s.fromFrame, s.toFrame, max);
  for (const [i, s] of m.safe.entries()) inRange(`safe[${i}]`, s.fromFrame, s.toFrame, max);
  if (m.armor) {
    inRange('armor', m.armor.fromFrame, m.armor.toFrame, max);
    if (new Set(m.armor.strengths).size !== m.armor.strengths.length) at('armor.strengths names a strength two times');
    if (m.armor.strengths.includes('hyper')) at('armor.strengths has "hyper", and a hyper always interrupts a move with armor');
  }
  if (m.warp) checkWarp(m, m.warp, at);
  if (m.buff) checkBuff(m, m.buff, gravity, at);
  if (m.drain) checkDrain(m, m.drain, at);
  if (m.mass && m.mass.minStep === undefined && m.mass.cost === undefined) at('mass: it needs minStep or cost');
  if (m.form) checkMoveForm(m, m.form, at);
  if (m.airRecovery !== undefined) checkAirRecovery(m, m.airRecovery, at);
  for (const [i, c] of m.cancels.entries()) {
    inRange(`cancels[${i}]`, c.fromFrame, c.toFrame, max);
    if (c.into === 'chain' && m.group !== 'normal') at(`cancels[${i}]: only a normal can cancel into the chain`);
  }
  if (isPart(m)) checkPart(m, at);
  else if (m.group === 'hyper') checkHyperCost(m, at);
  // Its beam ends on its last active frame. With no recovery, the next part would take the owner away before that.
  if (m.type === 'beam' && m.link && m.recovery === 0) at('a beam with a link needs a recovery of 1 or more');
  if (m.projectile?.volley) checkVolley(m, m.projectile.max, m.projectile.volley, at);
  if (m.group !== 'hyper' && m.hyperKind) at('only a hyper has a hyperKind');
  if (m.group === 'hyper' && m.hyperKind && !isPart(m)) checkHyperKind(m, m.hyperKind, at);
  if (m.group !== 'hyper' && !isPart(m) && (m.meterCost > 0 || m.freezeTicks > 0)) at('only a hyper has a meter cost or a freeze');
  if (m.stance === 'air' && !m.endsOnLanding) at('an air move ends on landing');
  if (m.stance === 'ground' && m.endsOnLanding && !m.selfMotion.some((s) => s.vy > 0)) {
    at('a ground move with endsOnLanding needs a self motion with vy above 0, or it never lands');
  }
  if (m.group === 'throw' && m.type !== 'grab') at('the group "throw" needs the type "grab"');
  if (new Set(m.input.buttons).size !== m.input.buttons.length) at('input.buttons names a button two times');
  checkButtons(m.input.buttons, at);
}

const isPlaneButton = (button: Button): boolean => PLANE_BUTTONS.some((b) => b === button);
const isAttackButton = (button: Button): boolean => button !== 'jump' && button !== 'guard' && !isPlaneButton(button);

/** A move uses attack buttons. One plane button can come with exactly one of them. Proposal, not confirmed by Bruno. */
function checkButtons(buttons: readonly Button[], at: (message: string) => void): void {
  if (buttons.includes('jump') || buttons.includes('guard')) at('a move does not use the jump button or the guard button');
  if (PLANE_BUTTONS.every((b) => buttons.includes(b))) at('input.buttons has the two plane buttons, and a move can have only one of them');
  else if (buttons.some(isPlaneButton) && buttons.filter(isAttackButton).length !== 1) at('a plane button in input.buttons needs exactly one attack button with it');
}

/** True: the move is a part of a series, and not its head. Only a link starts it. */
function isPart(m: Move): boolean {
  return m.onlyFrom === 'link';
}

/** The head of the series pays, freezes, and has the kind and the mass data. */
function checkPart(m: Move, at: (message: string) => void): void {
  if (m.meterCost > 0) at(`a part of a series costs no meter, and it has the cost ${m.meterCost}`);
  if (m.freezeTicks > 0) at(`a part of a series has no freeze, and it has ${m.freezeTicks} ticks`);
  if (m.cancels.length > 0) at('a part of a series has no cancel');
  if (m.hyperKind) at('a part of a series has no hyperKind: its head has it');
  if (m.mass) at('a part of a series has no mass data: only its head has minStep and cost');
}

/** The form data of one move. `checkForms` compares it with the forms of its style. Proposal, not confirmed by Bruno. */
function checkMoveForm(m: Move, { needs, gives, fromFrame }: NonNullable<Move['form']>, at: (message: string) => void): void {
  if (needs === undefined && gives === undefined) at('form: it needs "needs" or "gives"');
  if (m.stance !== 'ground') at('form: only a move with the stance "ground" has form data');
  if ((gives === undefined) !== (fromFrame === undefined)) at('form: "gives" and "fromFrame" come together');
  if (needs !== undefined) {
    if (needs === gives) at(`form: "needs" and "gives" must be two different forms, and both are "${needs}"`);
    if (m.chainStep !== null) at('form: a move that needs a form has no chainStep');
    if (m.onlyFrom) at(`form: a move that needs a form has no "onlyFrom", and it has "${m.onlyFrom}"`);
  }
  if (gives === undefined || fromFrame === undefined) return;
  if (m.type !== 'strike' && m.type !== 'rush') at(`form: "gives" is only for the types "strike" and "rush", and not for "${m.type}"`);
  if (m.endsOnLanding) at('form: a move that ends on landing has no fixed last frame, so it gives no form');
  const lastActive = m.startup + m.active;
  const last = lastActive + m.recovery;
  if (fromFrame <= lastActive) at(`form: fromFrame ${fromFrame} is not after the last active frame ${lastActive}`);
  if (fromFrame > last) at(`form: fromFrame ${fromFrame} is after the last frame ${last}`);
}

/** The forms of a style and its moves: each name is known, and each form has a move that gives it and a move that needs it. */
function checkForms({ forms = [] }: Style, moves: readonly Move[], at: (message: string) => void): void {
  const ids = forms.map((form) => form.id);
  for (const formId of new Set(ids)) {
    if (ids.indexOf(formId) !== ids.lastIndexOf(formId)) at(`forms: two forms have the id "${formId}"`);
    for (const part of ['gives', 'needs'] as const) {
      if (!moves.some((m) => m.form?.[part] === formId)) at(`forms: no move of the style ${part} the form "${formId}"`);
    }
  }
  for (const m of moves) {
    for (const part of ['gives', 'needs'] as const) {
      const formId = m.form?.[part];
      if (formId !== undefined && !ids.includes(formId)) at(`"${m.id}" ${part} the form "${formId}", and the style has no such form`);
    }
  }
}

function checkVolley(
  m: Move, max: number, { count, gapTicks }: NonNullable<NonNullable<Move['projectile']>['volley']>, at: (message: string) => void,
): void {
  const needs = (count - 1) * gapTicks + 1;
  if (m.active < needs) at(`volley: ${count} objects with a gap of ${gapTicks} need ${needs} active frames or more, and the move has ${m.active}`);
  if (max < count) at(`volley: projectile.max ${max} is less than the count ${count}`);
}

/** The links between all moves: each part has exactly one link to it, no link makes a loop, and a part is like the move before it. */
function checkLinks(moves: ReadonlyMap<string, Move>, at: (m: Move, message: string) => void): void {
  const before = new Map<string, Move[]>();
  for (const m of moves.values()) {
    if (!m.link) continue;
    const part = moves.get(m.link.to);
    if (!part) at(m, `link: unknown move "${m.link.to}"`);
    else if (!isPart(part)) at(m, `link: "${part.id}" needs "onlyFrom": "link"`);
    else before.set(part.id, [...(before.get(part.id) ?? []), m]);
  }
  for (const part of moves.values()) {
    if (!isPart(part)) continue;
    const from = before.get(part.id) ?? [];
    const [only] = from;
    if (!only || from.length > 1) {
      at(part, `a part of a series needs exactly one link to it, and it has ${from.map((m) => `"${m.id}"`).join(' and ') || 'none'}`);
      continue;
    }
    if (isInLoop(part, moves)) {
      at(part, 'the links make a loop, so nothing starts this part');
      continue;
    }
    // Each part before it has the same rule, so this compares each part with the head.
    const differs = [
      ...(['name', 'group', 'strength'] as const).filter((field) => part[field] !== only[field]),
      ...(inputKey(part) === inputKey(only) ? [] : ['input']),
    ];
    if (differs.length > 0) at(part, `a part has the name, the group, the strength and the input of its head, but "${only.id}" has another ${differs.join(' and ')}`);
  }
}

/** True: the links that start at this part come back to it. */
function isInLoop(part: Move, moves: ReadonlyMap<string, Move>): boolean {
  const seen = new Set<string>();
  let next = part.link?.to;
  while (next !== undefined && next !== part.id && !seen.has(next)) {
    seen.add(next);
    next = moves.get(next)?.link?.to;
  }
  return next === part.id;
}

function inputKey({ input }: Move): string {
  return `${input.motion} ${[...input.buttons].sort().join('+')}`;
}

function checkHyperCost({ meterCost, freezeTicks }: Move, at: (message: string) => void): void {
  const freeze = HYPER_COSTS.get(meterCost);
  if (freeze === undefined) at(`a hyper costs meter: ${[...HYPER_COSTS.keys()].join(' or ')} points, and not ${meterCost}`);
  else if (freezeTicks !== freeze) at(`a hyper with the cost ${meterCost} has a freeze of ${freeze} ticks, and not ${freezeTicks}`);
}

/** The kind fits the data. A martial hyper can have each form, so it has no rule. */
function checkHyperKind(m: Move, kind: NonNullable<Move['hyperKind']>, at: (message: string) => void): void {
  if ((kind === 'beam' || kind === 'grab') && m.type !== kind) at(`hyperKind "${kind}" needs the type "${kind}", and not "${m.type}"`);
  if (kind !== 'beatdown') return;
  if (m.type !== 'rush') at(`hyperKind "beatdown" needs the type "rush", and not "${m.type}"`);
  if (!m.endsOnGuard) at('hyperKind "beatdown" needs endsOnGuard');
  const first = Math.min(...m.hits.map((h) => h.fromFrame));
  if (!m.hits.some((h) => h.fromFrame === first && h.grabs)) at('hyperKind "beatdown" needs a first hit with "grabs"');
}

function checkWarp(m: Move, { frame }: NonNullable<Move['warp']>, at: (message: string) => void): void {
  // A move that ends on landing has no fixed last frame. But a landing takes the warp away, so an air recovery limits it.
  const last = m.startup + m.active + (m.endsOnLanding ? (m.airRecovery ?? Infinity) : m.recovery);
  if (frame > last) at(`warp: frame ${frame} is after the last frame ${last}`);
  if (m.beam || m.grab) at('a move with a warp has no "beam" data and no "grab" data');
  if (m.selfMotion.some((s) => s.vy !== 0 && s.fromFrame === frame)) at(`warp: it takes the speed of the self motion that starts on frame ${frame}`);
}

function checkAirRecovery(m: Move, ticks: number, at: (message: string) => void): void {
  if (m.stance !== 'air') at('airRecovery is only for a move with the stance "air"');
  // The core ends a move before the hits of that tick.
  const hitsAtTheEnd = m.type !== 'projectile' && m.type !== 'self';
  if (ticks === 0 && hitsAtTheEnd) at(`airRecovery 0 ends a ${m.type} before the hits of its last active frame, so it needs 1 or more`);
}

function checkDrain(m: Move, { healPermille, meter }: NonNullable<Move['drain']>, at: (message: string) => void): void {
  if (healPermille === undefined && meter === undefined) at('drain: it needs healPermille or meter');
  // A connection of a grab with a damage of 0 is not a hit.
  const neverHits = m.type === 'self' || (m.type === 'grab' && m.grab?.damage === 0 && !m.grab.holdHits);
  if (neverHits) at('drain: the move has no hit that drains');
}

function checkBuff(m: Move, { on, damagePermille, speedPermille, flight, borrow }: Buff, gravity: number, at: (message: string) => void): void {
  if (damagePermille === undefined && speedPermille === undefined && !flight && !borrow) at('buff: it has no effect');
  if (borrow && on === 'active') at('buff: a borrow needs a target, so it starts with "on": "hit" or "hold"');
  if (on === 'hit' && (m.type === 'self' || m.type === 'grab')) at(`buff: a move of the type "${m.type}" has no hit that starts it`);
  if (on === 'hold' && !m.grab) at('buff: only a move with "grab" data has a hold that starts it');
  if (!flight) return;
  if (on !== 'active') at('buff: a flight starts with "on": "active"');
  if (m.stance === 'ground' && m.endsOnLanding) at('buff: a fighter in flight does not land, so a ground move with a flight cannot end on landing');
  if (!m.selfMotion.some((s) => s.vy > 0 && s.fromFrame <= m.startup)) {
    at('buff: a flight needs a self motion with vy above 0 before the first active frame');
  } else if (m.stance === 'ground' && !isOffTheFloor(m, m.startup + 1, gravity)) {
    at(`buff: the fighter is not over the floor on the first active frame ${m.startup + 1}, so the flight cannot start there`);
  }
}

/** True: a ground move has its fighter over the floor on this frame. The same steps as `airTick` and `moveTick` of the core. */
function isOffTheFloor(m: Move, frame: number, gravity: number): boolean {
  let y = 0;
  let speed = 0;
  let inAir = false;
  for (let now = 1; now <= frame; now++) {
    if (inAir) {
      y += speed - (gravity >> 1);
      speed -= gravity;
      if (y <= 0 && speed < 0) {
        y = 0;
        inAir = false;
      }
    }
    const range = m.selfMotion.find((s) => now >= s.fromFrame && now <= s.toFrame);
    if (range?.fromFrame === now && range.vy !== 0) {
      speed = range.vy;
      inAir = true;
    }
    if (m.warp?.frame === now) {
      y += m.warp.y;
      speed = 0;
      inAir ||= m.warp.y > 0;
    }
  }
  return inAir && y > 0;
}

/** The rules between the values of one grab. */
function checkGrab(m: Move, g: Grab, at: (message: string) => void): void {
  if (m.type === 'grab') {
    if (g.rangeTmm === undefined) at('grab: the type "grab" needs rangeTmm');
    if ((g.nearTmm ?? 0) >= (g.rangeTmm ?? Infinity)) at(`grab: nearTmm ${g.nearTmm} must be less than rangeTmm ${g.rangeTmm}`);
    if ((g.targets ?? 'ground') !== 'ground' && !g.height) at(`grab: the targets "${g.targets}" need a height`);
  } else {
    if (!m.hits.some((h) => h.grabs)) at('the "grab" data of a strike or a rush needs a hit window with "grabs"');
    if (g.rangeTmm !== undefined || g.nearTmm !== undefined || g.height) {
      at('grab: the hit box of a strike or a rush finds the target, so rangeTmm, nearTmm and height have no use');
    }
    if (!g.attackerWaits) at('grab: a strike or a rush that grabs needs attackerWaits');
  }

  const ends = (['throw', 'slam', 'release', 'pin'] as const).filter((end) => g[end]);
  if (ends.length !== 1) at(`grab: it needs exactly one end of throw, slam, release and pin, and it has ${ends.join(', ') || 'none'}`);
  if ((g.release ?? g.pin) && !g.pull) at('grab: a release and a pin are at the attacker, so they need a pull');

  if (g.pull && g.pull.ticks > g.holdTicks) at(`grab: the pull of ${g.pull.ticks} ticks is longer than the hold of ${g.holdTicks}`);
  if (g.holdHits) {
    const last = g.holdHits.firstTick + (g.holdHits.count - 1) * g.holdHits.gapTicks;
    if (last > g.holdTicks) at(`grab: the last hold hit is on hold tick ${last}, after the hold of ${g.holdTicks}`);
  }
  if (g.hide && g.holdTicks === 0) at('grab: "hide" needs a hold');
  // The first recovery frame can play before the hold ends on that tick. A move that ends there looks like a broken hold.
  if (g.attackerWaits && m.recovery < 2) at(`grab: attackerWaits needs a recovery of 2 ticks or more, and the move has ${m.recovery}`);
  if (g.attackerWaits && (m.airRecovery ?? 2) < 2) at(`grab: attackerWaits needs an airRecovery of 2 ticks or more, and the move has ${m.airRecovery}`);
  // A target that follows the attacker, or that is inside it, needs an attacker that is still there.
  // A grab can connect on its last active frame, so only the recovery is sure.
  const ticksLeft = m.endsOnLanding ? 0 : m.recovery;
  if ((g.pull || g.holdHits || g.hide) && !g.attackerWaits && ticksLeft < g.holdTicks) {
    at(`grab: the hold of ${g.holdTicks} ticks is longer than the move of the attacker, so it needs attackerWaits`);
  }
}

/** The crouch box is not higher than the stand box. After the body scale, it has the least height of the rules if the stand box is above it. */
function checkCrouchBox({ boxes: { stand, crouch }, bodyType }: FighterDef, rules: Rules, at: (message: string) => void): void {
  if (crouch.h > stand.h) at(`boxes.crouch: the height ${crouch.h} is more than the height ${stand.h} of the stand box`);
  // The rounding of `mulPermille` in the core.
  const scaled = (h: number): number => Math.trunc((h * rules.bodyScalePermille[bodyType]) / 1000);
  const { minHeightTmm } = rules.crouch;
  if (scaled(crouch.h) < minHeightTmm && scaled(stand.h) > minHeightTmm) {
    at(`boxes.crouch: the height ${scaled(crouch.h)} after the body scale is less than crouch.minHeightTmm ${minHeightTmm} of the rules`);
  }
}

/** The rules between two movement values must stay true with the values of the fighter. */
function checkFighterMovement(own: NonNullable<FighterDef['movement']>, shared: Movement, at: (message: string) => void): void {
  const { ticks, minSpeedY } = shared.followJump;
  const jumpSpeedY = own.jumpSpeedY ?? shared.jumpSpeedY;
  if (ticks > 0 && jumpSpeedY >= minSpeedY) {
    at(`movement.jumpSpeedY ${jumpSpeedY} must be less than movement.followJump.minSpeedY ${minSpeedY} of the rules`);
  }
  const safe = own.backdashSafeTicks ?? shared.backdashSafeTicks;
  const ticksOfBackdash = own.backdashTicks ?? shared.backdashTicks;
  if (safe > ticksOfBackdash) at(`movement.backdashSafeTicks ${safe} must not be more than backdashTicks ${ticksOfBackdash}`);
  if (!own.run) return;
  const jumpSpeedX = own.jumpSpeedX ?? shared.jumpSpeedX;
  if (own.run.jumpSpeedX <= jumpSpeedX) at(`movement.run.jumpSpeedX ${own.run.jumpSpeedX} must be more than movement.jumpSpeedX ${jumpSpeedX}`);
  const dashSpeed = own.dashSpeed ?? shared.dashSpeed;
  const walkSpeedX = own.walkSpeedX ?? shared.walkSpeedX;
  if (dashSpeed <= walkSpeedX) at(`movement.dashSpeed ${dashSpeed} is the speed of the run: it must be more than walkSpeedX ${walkSpeedX}`);
  if (own.dashTicks !== undefined) at('movement.dashTicks has no use with a run');
}

/** The rules between the values of the mass of one fighter. */
function checkFighterMass({ start, max, steps }: FighterMass, at: (message: string) => void): void {
  if (start > max) at(`mass.start ${start} must not be more than mass.max ${max}`);
  const [first] = steps;
  if (first && first.from !== 0) at(`mass.steps: the first step must have "from" 0, and it has ${first.from}`);
  for (const [i, { from }] of steps.entries()) {
    const before = steps[i - 1];
    if (before && from === before.from) at(`mass.steps: two steps have the same "from" ${from}`);
    else if (before && from < before.from) at(`mass.steps: "from" must rise, and ${from} comes after ${before.from}`);
  }
  const last = steps.at(-1);
  if (last && last.from > max) at(`mass.steps: the last "from" ${last.from} must not be more than mass.max ${max}`);
}

/** Each fighter that has the move in its style has mass data, and it can get to the step and to the points of the move. */
function checkMoveMass(m: Move, users: readonly FighterDef[], at: (message: string) => void): void {
  if (!m.mass) return;
  const { minStep = 1, cost = 0 } = m.mass;
  for (const { id, mass } of users) {
    if (!mass) {
      at(`"${m.id}" has mass data, but the fighter "${id}" has none`);
      continue;
    }
    if (minStep > mass.steps.length) at(`"${m.id}" needs the step ${minStep}, but the fighter "${id}" has ${mass.steps.length}`);
    if (cost > mass.max) at(`"${m.id}" costs ${cost} points of mass, but the fighter "${id}" has at most ${mass.max}`);
  }
}

type Report = (message: string) => void;
/** Rule 1 for one entry. It gives the move, or undefined after a problem. */
type MoveAt = (where: string, moveId: string) => Move | undefined;

/** One map of an easy table. `where` is its place in a message, for example `ground.special2`. */
interface EasyMap { readonly where: string; readonly slots: EasyPart['special'] }
/** The maps of an easy part that can hold the families of each group. */
const EASY_MAPS = [['special', ['special', 'special2']], ['hyper', ['hyper']]] as const;

/** The moves of a family have the same name, group, stance, motion and `onlyFrom`. They are the strengths of one move. */
function familyOf(m: Move): string {
  return [m.name, m.group, m.stance, m.input.motion, m.onlyFrom ?? ''].join('|');
}

/** True: the data of `from` has a cancel that can start `to`. The same targets as `canCancelInto` of the core. */
function hasCancelTo(from: Move, to: Move | typeof AUTO_JUMP): boolean {
  const has = (into: CancelTarget): boolean => from.cancels.some((c) => c.into === into);
  if (to === AUTO_JUMP) return has('jump');
  // No cancel goes into a move of the type "grab", a move from a run, a part of a series or a move that needs a form.
  if (to.type === 'grab' || to.onlyFrom || to.form?.needs || to.group === 'throw') return false;
  if (to.group !== 'normal') return has(to.group);
  return has('chain') && from.chainStep !== null && to.chainStep !== null && to.chainStep > from.chainStep;
}

/**
 * The rules 1 to 7 and 10 of the easy table of a style (docs/styles/EASY.md, section 3). An entry with a fault gives one problem:
 * the rules that compare it with another move do not look at it.
 */
function checkEasy(style: Style, moves: ReadonlyMap<string, Move>, at: Report): void {
  if (!style.easy) return;
  const ownMoves = style.moves.flatMap((moveId) => moves.get(moveId) ?? []);
  for (const stance of ['ground', 'air'] as const) {
    const part = style.easy[stance];
    const moveAt: MoveAt = (where, moveId) => {
      const m = ownMoves.find((own) => own.id === moveId);
      if (!m) at(`easy rule 1: ${where}: "${moveId}" is not a move of the style`);
      else if (isPart(m)) at(`easy rule 1: ${where}: "${moveId}" is a part of a series, and no input starts it`);
      else if (m.stance !== stance) at(`easy rule 1: ${where}: "${moveId}" has the stance "${m.stance}"`);
      else return m;
      return undefined;
    };
    for (const [group, names] of EASY_MAPS) {
      // A part of a series is no family of its own: its head has the entry.
      const needed = ownMoves.filter((m) => m.group === group && m.stance === stance && !isPart(m));
      const maps = names.map((name) => ({ where: `${stance}.${name}`, slots: part[name] ?? {} }));
      checkEasySlots(maps, group, needed, moveAt, at);
    }
    checkEasyAuto(`${stance}.auto`, part.auto, moveAt, at);
  }
}

/**
 * The rules 2, 3, 4 and 10 for the maps of one group and one stance. `needed` holds the moves of the style with this group and
 * this stance. The problem of a family with no entry names the first map.
 */
function checkEasySlots(maps: readonly EasyMap[], group: Move['group'], needed: readonly Move[], moveAt: MoveAt, at: Report): void {
  /** The first map with an entry of the family, by the key of the family. */
  const reached = new Map<string, string>();
  /** The families that have a problem of rule 10. */
  const twice = new Set<string>();
  let allFit = true;
  for (const { where, slots } of maps) {
    for (const slot of EASY_SLOTS) {
      const moveId = slots[slot];
      if (moveId === undefined) continue;
      const m = moveAt(`${where}.${slot}`, moveId);
      if (m?.group !== group) {
        allFit = false;
        if (m) at(`easy rule 2: ${where}.${slot}: "${m.id}" has the group "${m.group}", and it must have the group "${group}"`);
        continue;
      }
      const family = familyOf(m);
      const first = reached.get(family) ?? where;
      reached.set(family, first);
      if (first === where || twice.has(family)) continue;
      twice.add(family);
      at(`easy rule 10: the family "${m.name}" has an entry in ${first} and in ${where}`);
    }
  }
  // The missing family can be the one that a wrong entry means, so rule 3 waits until each entry of the maps fits.
  const missing = new Map(needed.filter((m) => !reached.has(familyOf(m))).map((m) => [familyOf(m), m.name]));
  for (const name of allFit ? missing.values() : []) at(`easy rule 3: ${maps[0]?.where}: no slot has a move of the family "${name}"`);
  for (const { where, slots } of maps) {
    const used = EASY_SLOTS.filter((slot) => slots[slot] !== undefined);
    if (used.length > 0 && !used.includes('neutral')) at(`easy rule 4: ${where}: a map with an entry needs the slot "neutral"`);
  }
}

/** The rules 5, 6 and 7. */
function checkEasyAuto(where: string, auto: readonly string[], moveAt: MoveAt, at: Report): void {
  /** The entry, or undefined after a problem. */
  const read = (moveId: string, i: number): Move | typeof AUTO_JUMP | undefined => {
    const here = `${where}[${i}]`;
    if (moveId === AUTO_JUMP) {
      if (i === auto.length - 1) return AUTO_JUMP;
      at(`easy rule 5: ${here}: only the last entry can be "${AUTO_JUMP}"`);
      return undefined;
    }
    const m = moveAt(here, moveId);
    if (!m) return undefined;
    if (m.group === 'throw') at(`easy rule 5: ${here}: "${moveId}" is a throw, and an entry is a normal, a command move or a special`);
    else if (m.group === 'hyper') at(`easy rule 6: ${here}: "${moveId}" is a hyper, and a combo spends no meter by itself`);
    else if (auto.indexOf(moveId) < i) at(`easy rule 6: ${here}: "${moveId}" is in the list two times`);
    else return m;
    return undefined;
  };
  const entries = auto.map(read);
  for (const [i, to] of entries.entries()) {
    const from = entries[i - 1];
    if (!from || from === AUTO_JUMP || !to) continue;
    if (!hasCancelTo(from, to)) at(`easy rule 7: ${where}[${i}]: "${from.id}" has no cancel that can start "${auto[i]}"`);
  }
}

/** The rules between the values of the three planes. The schema checks the number of planes and `startPlane`. */
function checkPlanes({ planes, room }: Rules, at: Report): void {
  const { zTmm: [back, middle, front], bodyBandTmm, hitBandTmm } = planes;
  const gap = middle - back;
  if (gap <= 0 || front <= middle) at('planes.zTmm must rise from the back plane to the front plane');
  else if (front - middle !== gap) at(`planes.zTmm must have two equal gaps, and not ${gap} and ${front - middle}`);
  // With more than half a gap, a hit of one plane touches a body that is nearer to the next plane.
  else if (2 * (bodyBandTmm + hitBandTmm) > gap) at(`planes: bodyBandTmm + hitBandTmm must not be more than half the gap ${gap}`);
  for (const [n, z] of planes.zTmm.entries()) {
    if (z < bodyBandTmm || z + bodyBandTmm > room.depthTmm) at(`planes.zTmm: the body band of the plane ${n} leaves the room`);
  }
}

/** The rules 8 and 9 of docs/styles/EASY.md: the three chords. */
function checkChords(easy: Rules['easy'], moves: readonly Move[], at: Report): void {
  for (const name of ['special', 'special2', 'hyper'] as const) {
    const [first, second] = easy[name];
    if (first === second || !easy[name].every(isAttackButton)) {
      at(`easy rule 8: easy.${name} needs two different attack buttons, and it has "${first}" and "${second}"`);
      continue;
    }
    // A part of a series has the input of its head, so the head gives the problem.
    for (const { id, input } of moves.filter((m) => !isPart(m))) {
      if (easy[name].every((b) => input.buttons.includes(b))) at(`easy rule 9: "${id}" has the two buttons of easy.${name} in its own input`);
    }
  }
  const shared = easy.special.find((b) => easy.hyper.includes(b));
  if (shared) at(`easy rule 8: the two chords share the button "${shared}"`);
  const [first, second] = easy.special2;
  for (const name of ['special', 'hyper'] as const) {
    // With one button two times, `special2` has its own problem above.
    if (first !== second && easy.special2.every((b) => easy[name].includes(b))) {
      at(`easy rule 8: easy.special2 and easy.${name} share the two buttons "${first}" and "${second}"`);
    }
  }
}

export function checkContent(raw: Readonly<Record<ContentKind, unknown>>): ContentResult {
  const problems: ContentProblem[] = [];
  const parsed: Partial<ContentBundle> = {};

  for (const kind of Object.keys(CONTENT_FILES) as ContentKind[]) {
    const file = `${kind}.json`;
    const result = CONTENT_FILES[kind].safeParse(raw[kind]);
    if (!result.success) {
      problems.push({ file, message: z.prettifyError(result.error) });
      continue;
    }
    const seen = new Set<string>();
    const items: unknown[] = Array.isArray(result.data) ? result.data : [];
    for (const item of items) {
      const itemId = (item as { id?: unknown }).id;
      if (typeof itemId !== 'string') continue;
      if (seen.has(itemId)) problems.push({ file, message: `duplicate id "${itemId}"` });
      seen.add(itemId);
    }
    (parsed as Record<string, unknown>)[kind] = result.data;
  }
  if (problems.length > 0) return { bundle: null, problems };

  const bundle = parsed as ContentBundle;
  const moves = new Map(bundle.moves.map((m) => [m.id, m]));
  const styles = new Map(bundle.styles.map((s) => [s.id, s]));

  for (const m of bundle.moves) checkMove(m, bundle.rules.movement.gravity, (message) => problems.push({ file: 'moves.json', message: `${m.id}: ${message}` }));

  checkLinks(moves, (m, message) => problems.push({ file: 'moves.json', message: `${m.id}: ${message}` }));

  for (const s of bundle.styles) {
    const at = (message: string): void => {
      problems.push({ file: 'styles.json', message: `${s.id}: ${message}` });
    };
    if (new Set(s.moves).size !== s.moves.length) at('a move is listed two times');
    const inputs = new Map<string, string>();
    for (const moveId of s.moves) {
      const m = moves.get(moveId);
      if (!m) {
        at(`unknown move "${moveId}"`);
        continue;
      }
      if (m.link && !s.moves.includes(m.link.to)) at(`"${moveId}" has a link to "${m.link.to}", and that is not a move of the style`);
      if (isPart(m)) {
        const from = bundle.moves.find((other) => other.link?.to === moveId);
        if (from && !s.moves.includes(from.id)) at(`"${moveId}" is the part after "${from.id}", and that is not a move of the style`);
        continue; // It has the input of its head, and no input starts it.
      }
      // Two moves of one style with the same stance, motion and buttons: the player cannot select the second one.
      // A move from a run can share the input of a move that does not need the run. Each form has inputs of its own too.
      const key = `${m.onlyFrom ?? m.stance}${m.form?.needs ? ` in the form ${m.form.needs}` : ''} ${inputKey(m)}`;
      const other = inputs.get(key);
      if (other) at(`"${moveId}" and "${other}" have the same input (${key})`);
      inputs.set(key, moveId);
    }
    for (const moveId of s.moves) {
      const m = moves.get(moveId);
      if (!m) continue;
      for (const c of m.cancels) {
        if (c.into === 'jump' || c.into === 'chain') continue;
        // No cancel goes into a move of the type "grab", a move from a run, a part of a series or a move that needs a form.
        const fits = (other: Move | undefined): boolean => other?.group === c.into && other.type !== 'grab' && !other.onlyFrom && !other.form?.needs;
        if (!s.moves.some((other) => fits(moves.get(other)))) at(`"${moveId}" cancels into "${c.into}", but the style has no such move`);
      }
    }
    for (const moveId of s.lends ?? []) {
      const m = moves.get(moveId);
      if (!m || !s.moves.includes(moveId)) {
        at(`lends: "${moveId}" is not a move of the style`);
        continue;
      }
      if (m.group !== 'special' || m.stance !== 'ground') at(`lends: "${moveId}" must have the group "special" and the stance "ground"`);
      if (m.buff) at(`lends: "${moveId}" has a buff, so it would end the borrow`);
      if (m.mass) at(`lends: "${moveId}" has mass data, and the fighter that borrows it can have none`);
      if (m.form) at(`lends: "${moveId}" has form data, and the style that borrows it can have no such form`);
      if (isPart(m)) at(`lends: "${moveId}" is a part of a series, and no input starts it`);
      if (m.onlyFrom === 'run') at(`lends: "${moveId}" starts only from a run, and the fighter that borrows it can have no run`);
    }
    checkForms(s, s.moves.flatMap((moveId) => moves.get(moveId) ?? []), at);
    checkEasy(s, moves, at);
    // A fighter in flight does not land, so a move that ends only at the landing would hold it until the flight ends.
    const flies = s.moves.find((moveId) => moves.get(moveId)?.buff?.flight);
    for (const moveId of flies ? s.moves : []) {
      const m = moves.get(moveId);
      if (m?.stance === 'air' && m.airRecovery === undefined) at(`"${moveId}" needs an airRecovery, because "${flies}" gives a flight`);
    }
    const users = bundle.fighters.filter((f) => f.styleId === s.id);
    for (const m of s.moves.flatMap((moveId) => moves.get(moveId) ?? [])) checkMoveMass(m, users, at);
    const fromRun = s.moves.find((moveId) => moves.get(moveId)?.onlyFrom === 'run');
    if (fromRun && users.length > 0 && !users.some((f) => f.movement?.run)) at(`"${fromRun}" starts only from a run, but no fighter of the style has a run`);
  }

  for (const f of bundle.fighters) {
    const at = (message: string): void => {
      problems.push({ file: 'fighters.json', message: `${f.id}: ${message}` });
    };
    if (!styles.has(f.styleId)) at(`unknown style "${f.styleId}"`);
    checkCrouchBox(f, bundle.rules, at);
    if (f.movement) checkFighterMovement(f.movement, bundle.rules.movement, at);
    if (f.mass) checkFighterMass(f.mass, at);
  }
  for (const need of REQUIRED_FIGHTERS) {
    if (!bundle.fighters.some((f) => f.id === need)) problems.push({ file: 'fighters.json', message: `the fighter "${need}" is missing` });
  }

  const r = bundle.rules;
  const atRules = (message: string): void => {
    problems.push({ file: 'rules.json', message });
  };
  if (r.training.startGapTmm >= r.room.lengthTmm) atRules('training.startGapTmm must be less than room.lengthTmm');
  if (r.training.wallGapTmm >= r.room.lengthTmm) atRules('training.wallGapTmm must be less than room.lengthTmm');
  checkPlanes(r, atRules);
  if (r.hit.scaleMinPermille === 0) atRules('hit.scaleMinPermille must be above 0, or a long combo does no damage');
  for (const [bodyType, strengths] of Object.entries(r.hit.armor)) {
    if (new Set(strengths).size !== strengths.length) atRules(`hit.armor.${bodyType} names a strength two times`);
  }
  if (r.input.historySize < 8) atRules('input.historySize must hold the longest motion: at least 8 changes');
  const { followJump, jumpSpeedY } = r.movement;
  if (followJump.ticks > 0) {
    if (followJump.minSpeedY <= jumpSpeedY) atRules('movement.followJump.minSpeedY must be more than movement.jumpSpeedY');
    if (followJump.maxSpeedY < followJump.minSpeedY) atRules('movement.followJump.maxSpeedY must not be less than minSpeedY');
  }
  // Then a move that a move with more buttons replaces never had an active frame. No move replaces a part of a series.
  for (const m of bundle.moves) {
    if (!isPart(m) && ['normal', 'command', 'special'].includes(m.group) && r.input.multiPressTicks >= m.startup) {
      atRules(`input.multiPressTicks must be less than the startup of each ${m.group}: "${m.id}" has ${m.startup}`);
    }
  }

  checkChords(r.easy, bundle.moves, atRules);

  return { bundle: problems.length === 0 ? bundle : null, problems };
}
