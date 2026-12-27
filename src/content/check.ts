// content check: schema, unique ids, references, and domain rules.
// Pure: it takes the parsed JSON of each file. tools/content.ts reads the files.

import { z } from 'zod';
import { CONTENT_FILES, type ContentBundle, type ContentKind, type FighterDef, type Move, type Movement } from './schema.ts';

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

function checkMove(m: Move, at: (message: string) => void): void {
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
  if ((m.type === 'grab') !== (m.grab !== null)) at('"grab" data is for the type "grab", and only for it');
  if (m.type === 'strike' || m.type === 'rush') {
    if (m.hits.length === 0) at(`a ${m.type} needs at least one hit window`);
  } else if (m.hits.length > 0) {
    at(`a ${m.type} has no hit windows: its hit data is in its type data`);
  }
  for (const [i, h] of m.hits.entries()) {
    if (h.fromFrame < firstActive || h.toFrame > lastActive) {
      at(`hits[${i}]: frames ${h.fromFrame}-${h.toFrame} are outside the active frames ${firstActive}-${lastActive}`);
    }
    if (h.fromFrame > h.toFrame) at(`hits[${i}]: fromFrame is after toFrame`);
  }
  // A move that ends on landing has no fixed last frame: its ranges may go past the active frames.
  const max = m.endsOnLanding ? Number.MAX_SAFE_INTEGER : total;
  for (const [i, s] of m.selfMotion.entries()) inRange(`selfMotion[${i}]`, s.fromFrame, s.toFrame, max);
  for (const [i, s] of m.safe.entries()) inRange(`safe[${i}]`, s.fromFrame, s.toFrame, max);
  for (const [i, c] of m.cancels.entries()) {
    inRange(`cancels[${i}]`, c.fromFrame, c.toFrame, max);
    if (c.into === 'chain' && m.group !== 'normal') at(`cancels[${i}]: only a normal can cancel into the chain`);
  }
  if (m.group === 'hyper' && m.meterCost === 0) at('a hyper costs meter');
  if (m.group !== 'hyper' && (m.meterCost > 0 || m.freezeTicks > 0)) at('only a hyper has a meter cost or a freeze');
  if (m.stance === 'air' && !m.endsOnLanding) at('an air move ends on landing');
  if (m.group === 'throw' && m.type !== 'grab') at('the group "throw" needs the type "grab"');
  if (new Set(m.input.buttons).size !== m.input.buttons.length) at('input.buttons names a button two times');
  if (m.input.buttons.includes('jump') || m.input.buttons.includes('guard')) at('a move uses attack buttons only');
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

  for (const m of bundle.moves) checkMove(m, (message) => problems.push({ file: 'moves.json', message: `${m.id}: ${message}` }));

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
      // Two moves of one style with the same stance, motion and buttons: the player cannot select the second one.
      const key = `${m.stance} ${m.input.motion} ${[...m.input.buttons].sort().join('+')}`;
      const other = inputs.get(key);
      if (other) at(`"${moveId}" and "${other}" have the same input (${key})`);
      inputs.set(key, moveId);
    }
    for (const moveId of s.moves) {
      const m = moves.get(moveId);
      if (!m) continue;
      for (const c of m.cancels) {
        if (c.into === 'jump' || c.into === 'chain') continue;
        if (!s.moves.some((other) => moves.get(other)?.group === c.into)) at(`"${moveId}" cancels into "${c.into}", but the style has no such move`);
      }
    }
  }

  for (const f of bundle.fighters) {
    const at = (message: string): void => {
      problems.push({ file: 'fighters.json', message: `${f.id}: ${message}` });
    };
    if (!styles.has(f.styleId)) at(`unknown style "${f.styleId}"`);
    if (f.movement) checkFighterMovement(f.movement, bundle.rules.movement, at);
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
  if (r.hit.scaleMinPermille === 0) atRules('hit.scaleMinPermille must be above 0, or a long combo does no damage');
  if (r.input.historySize < 8) atRules('input.historySize must hold the longest motion: at least 8 changes');
  const { followJump, jumpSpeedY } = r.movement;
  if (followJump.ticks > 0) {
    if (followJump.minSpeedY <= jumpSpeedY) atRules('movement.followJump.minSpeedY must be more than movement.jumpSpeedY');
    if (followJump.maxSpeedY < followJump.minSpeedY) atRules('movement.followJump.maxSpeedY must not be less than minSpeedY');
  }
  // Then a normal that a move with more buttons replaces never had an active frame.
  for (const m of bundle.moves) {
    if (m.group === 'normal' && r.input.multiPressTicks >= m.startup) {
      atRules(`input.multiPressTicks must be less than the startup of each normal: "${m.id}" has ${m.startup}`);
    }
  }

  return { bundle: problems.length === 0 ? bundle : null, problems };
}
