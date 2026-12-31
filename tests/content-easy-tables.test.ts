// The easy table of each style (docs/styles/EASY.md, section 4). The content check proves the rules between the ids.
// The last block plays each auto list of the ground with the manual inputs of its moves through `step`.

import { describe, expect, it } from 'vitest';
import type { Button, Move } from '../src/content/schema.ts';
import {
  BUTTON_ORDER, createGame, DUMMY, PLAYER, pushBox, step,
  type Facing, type GameEvent, type GameState, type Sign,
} from '../src/core/index.ts';
import { hitSpans } from '../src/drivers/reach.ts';
import { loadContext } from './helpers/context.ts';

const ctx = loadContext();
const { fighters, rules, styles } = ctx.content;
const JUMP = 'jump';

function move(id: string): Move {
  const m = ctx.moveById.get(id);
  if (!m) throw new Error(`no move "${id}"`);
  return m;
}

function easyOf(styleId: string): NonNullable<(typeof styles)[number]['easy']> {
  const easy = styles.find((s) => s.id === styleId)?.easy;
  if (!easy) throw new Error(`the style "${styleId}" has no easy table`);
  return easy;
}

function movesOf(styleId: string): readonly Move[] {
  return ctx.movesByStyle.get(styleId) ?? [];
}

/** The normals of one stance in the chain order. */
function chainOf(styleId: string, stance: Move['stance']): string[] {
  return movesOf(styleId).filter((m) => m.group === 'normal' && m.stance === stance && m.onlyFrom === undefined && m.chainStep !== null)
    .sort((a, b) => a.chainStep! - b.chainStep!).map((m) => m.id);
}

describe.each(styles.map((s) => s.id))('the easy table of %s', (styleId) => {
  it('has an entry for each special family and each hyper family', () => {
    const easy = easyOf(styleId);
    for (const stance of ['ground', 'air'] as const) {
      for (const group of ['special', 'hyper'] as const) {
        const families = new Set(movesOf(styleId).filter((m) => m.group === group && m.stance === stance).map((m) => m.name));
        // A special family has its entry in one of the two maps of the specials.
        const maps = [easy[stance][group], group === 'special' ? easy[stance].special2 ?? {} : {}];
        const entries = maps.flatMap((map) => Object.values(map)).map((id) => move(id ?? '').name);
        expect(new Set(entries), `${stance}.${group}`).toEqual(families);
        // Two slots with one family would hide a slot that is free.
        expect(entries, `${stance}.${group}`).toHaveLength(families.size);
      }
    }
  });

  it('has auto lists that start with the first normal of the chain and have four entries or more', () => {
    const easy = easyOf(styleId);
    for (const stance of ['ground', 'air'] as const) {
      const { auto } = easy[stance];
      expect(auto[0], stance).toBe(chainOf(styleId, stance)[0]);
      expect(auto.length, stance).toBeGreaterThanOrEqual(4);
    }
  });
});

const mask = (buttons: readonly Button[]): number => buttons.reduce((m, b) => m | (1 << BUTTON_ORDER.indexOf(b)), 0);

/** The distance between two fighters whose push boxes touch, and the farthest place where the first normal hits. */
function places(fighterId: string): { contact: number; far: number } {
  const state = createGame({ seed: 1, playerFighter: fighterId }, ctx);
  const contact = state.fighters.map((f) => f.pos.x - pushBox(f, ctx).x0).reduce((a, b) => a + b, 0);
  const def = ctx.fighterById.get(fighterId)!;
  const { stand } = ctx.fighterById.get('dummy')!.boxes;
  const start = { scalePermille: rules.bodyScalePermille[def.bodyType], gravity: rules.movement.gravity, y: 0, speedY: 0 };
  const spans = hitSpans(move(easyOf(def.styleId).ground.auto[0]!), start, { halfW: stand.w / 2, h: stand.h });
  return { contact, far: Math.max(...spans.map((s) => s.far)) - 1 };
}

interface Played {
  /** The entries that did their work: a move that hit, or the jump that started. */
  readonly done: readonly string[];
  /** The moves that started, with the move that each one cancels. */
  readonly starts: readonly (readonly [unknown, unknown])[];
  readonly jumps: readonly unknown[];
}

/** Presses the manual input of each entry when the entry before it hit. It stops at the first entry that does not work. */
function playAuto(fighterId: string, distance: number, facing: Facing, auto: readonly string[]): Played {
  let state: GameState = createGame({ seed: 1, playerFighter: fighterId }, ctx);
  const events: GameEvent[] = [];
  const f = state.fighters[PLAYER]!;
  const dummy = state.fighters[DUMMY]!;
  f.pos.x = rules.room.lengthTmm / 2;
  f.facing = facing;
  dummy.pos.x = f.pos.x + facing * distance;
  dummy.facing = facing === 1 ? -1 : 1;
  const hold = (fwd: Sign, buttons: readonly Button[]): void => {
    const x = (fwd * facing || 0) as Sign;
    const result = step(state, [{ kind: 'input', fighter: PLAYER, x, z: 0, buttons: mask(buttons) }], ctx);
    state = result.state;
    events.push(...result.events);
  };
  const came = (entry: string): boolean => events.some((e) => (entry === JUMP
    ? e.name === 'jumped' && e.detail.fighter === PLAYER
    : e.name === 'hit' && e.detail.attacker === PLAYER && e.detail.moveId === entry));

  const done: string[] = [];
  for (const entry of auto) {
    const { motion, buttons } = entry === JUMP ? { motion: 'none', buttons: [JUMP] as const } : move(entry).input;
    if (motion !== 'none' && motion !== 'forward') throw new Error(`the test has no input for the motion "${motion}" of "${entry}"`);
    // The core reads `forward` when the move starts. The press waits for the end of the hit stop, so the stick stays there too.
    const fwd = motion === 'forward' ? 1 : 0;
    hold(fwd, buttons);
    // The longest wait: the cancel of a launcher starts in its recovery.
    for (let i = 0; i < 60 && !came(entry); i++) hold(fwd, []);
    if (!came(entry)) break;
    done.push(entry);
  }
  return {
    done,
    starts: events.filter((e) => e.name === 'move_started' && e.detail.fighter === PLAYER).map((e) => [e.detail.moveId, e.detail.cancelOf]),
    jumps: events.filter((e) => e.name === 'jumped').map((e) => e.detail.kind),
  };
}

/** Parts of the way from the contact of the two bodies to the farthest place of the first normal, in permille. */
const START_PLACES = [0, 200, 400];

describe('the auto list of the ground, with the manual inputs of its moves', () => {
  it.each(fighters.map((f) => f.id))('%s: each move hits the standing dummy, and the jump of the list starts', (fighterId) => {
    const { auto } = easyOf(ctx.fighterById.get(fighterId)!.styleId).ground;
    // The list of a style with forms can end on the ground: then its last move gives a form, and the next press starts a follow move.
    const jumps = auto.at(-1) === JUMP;
    if (!jumps) expect(move(auto.at(-1)!).form?.gives).toBeDefined();
    const moves = jumps ? auto.slice(0, -1) : auto;
    expect(moves).not.toContain(JUMP);
    const { contact, far } = places(fighterId);
    for (const facing of [1, -1] as const) {
      for (const part of START_PLACES) {
        const played = playAuto(fighterId, contact + Math.trunc(((far - contact) * part) / 1000), facing, auto);
        const at = `facing ${facing}, start place ${part}`;
        expect(played.done, at).toEqual(auto);
        // One chain: each move is a cancel of the move before it, and no other move starts.
        expect(played.starts, at).toEqual(moves.map((id, i) => [id, moves[i - 1] ?? null]));
        expect(played.jumps, at).toEqual(jumps ? ['follow'] : []);
      }
    }
  });

  it('finds a step that does not hit: the first normal does not reach the dummy from one unit farther', () => {
    const { auto } = easyOf('brawler').ground;
    const { far } = places('fox');
    expect(playAuto('fox', far, 1, auto).done).toContain(auto[0]);
    expect(playAuto('fox', far + 1, 1, auto).done).toEqual([]);
  });
});
