// The move list of the training room (GDD, section 10), with the real content. No DOM: only the pure parts.

import { describe, expect, it } from 'vitest';
import { createGame, makeContext, PLAYER, type GameState, type InputMode, type StepContext } from '../src/core/index.ts';
import type { EasySlot, MoveGroup } from '../src/content/schema.ts';
import { LAYOUTS } from '../src/shell/input.ts';
import { inputText, layoutNames, moveList, PAD_NAMES, type MoveKind, type MoveRow } from '../src/shell/move-list.ts';
import { COLUMN_LETTERS, FRAME_TOP, nextView, panelBottom, panelModel, type PanelModel, type PanelView } from '../src/shell/move-panel.ts';
import { loadContext } from './helpers/context.ts';

const ctx = loadContext();
const styles = ctx.content.styles.map((s) => s.id);
const ARROWS = layoutNames(LAYOUTS.arrows);
const CLASSIC = layoutNames(LAYOUTS.classic);

function rowOf(styleId: string, name: string, on = ctx): MoveRow {
  const row = moveList(styleId, on).find((r) => r.name === name);
  if (!row) throw new Error(`no row "${name}" in ${styleId}`);
  return row;
}

function room(playerFighter: string, facing: 1 | -1 = 1, playerInputMode: InputMode = 'manual'): GameState {
  const state = createGame({ seed: 1, playerFighter, playerInputMode }, ctx);
  const player = state.fighters[PLAYER];
  if (player) player.facing = facing;
  return state;
}

function panel(view: PanelView, state: GameState, names = ARROWS, on = ctx): PanelModel {
  const model = panelModel(view, state, on, names);
  if (!model) throw new Error('no panel');
  return model;
}

const textOf = (model: PanelModel): string[] =>
  [...model.moves, ...model.normals].flatMap((s) => [s.title, ...s.rows.map((r) => [r.name, r.input, r.bars, r.kind].join(' | '))]);

describe('moveList', () => {
  it.each(styles)('%s: one row for each family, in the priority order', (style) => {
    const rows = moveList(style, ctx);
    // A part of a series has no input of its own, so it has no row.
    const moves = (ctx.movesByStyle.get(style) ?? []).filter((m) => m.onlyFrom !== 'link');
    expect(rows.map((r) => r.name)).toEqual([...new Set(moves.map((m) => m.name))]);

    const order: MoveGroup[] = ['hyper', 'special', 'throw', 'command', 'normal'];
    const places = rows.map((r) => order.indexOf(r.group));
    expect(places).toEqual([...places].sort((a, b) => a - b));

    // No strength is lost: a row with exact buttons is one move, and each other row is three moves.
    const count = rows.reduce((sum, r) => sum + (typeof r.buttons === 'string' ? 3 : 1), 0);
    expect(count).toBe(moves.length);
  });

  it('three punch moves give "punch", and three kick moves give "kick"', () => {
    expect(rowOf('brawler', 'Fox fire').buttons).toBe('punch');
    expect(rowOf('brawler', 'Dash kicks').buttons).toBe('kick');
    expect(rowOf('brawler', 'Scruff toss').buttons).toEqual(['lp', 'lk']);
  });

  it('a hyper costs one bar, or two with the pair of the heavy buttons, and starts with a hyper kind. Each other row costs nothing.', () => {
    const hyperKinds: MoveKind[] = ['beatdown', 'grab', 'beam', 'martial'];
    for (const row of styles.flatMap((s) => moveList(s, ctx))) {
      const heavy = String(row.buttons) === 'hp,hk';
      expect(row.bars, row.name).toBe(row.group !== 'hyper' ? 0 : heavy ? 2 : 1);
      if (row.group === 'hyper') expect(hyperKinds, row.name).toContain(row.kinds[0]);
    }
  });

  it.each(styles)('%s: one row for each of the three hypers, with the kind of the data, its pair and its bars, and no row for a part', (style) => {
    const moves = (ctx.movesByStyle.get(style) ?? []).filter((m) => m.group === 'hyper');
    const heads = moves.filter((m) => m.onlyFrom !== 'link');
    const rows = moveList(style, ctx).filter((r) => r.group === 'hyper');
    expect(rows).toHaveLength(3);
    const shown = rows.map((r) => ({ name: r.name, kind: r.kinds[0], buttons: r.buttons, bars: r.bars, motion: r.motion }));
    expect(shown).toEqual(heads.map((m) => ({ name: m.name, kind: m.hyperKind, buttons: m.input.buttons, bars: m.meterCost / 1000, motion: 'qcf' })));
    expect(rows.map((r) => inputText(r, 1, ARROWS).join(' ')).sort()).toEqual(['↓↘→ A+S', '↓↘→ D+C', '↓↘→ Z+X']);
  });

  it('the kind comes from the data and not from the type: a ball and a scan have the type of a beam', () => {
    for (const [style, name] of [['feral', 'Thornball tumble'], ['beamtech', 'Raster sweep']] as const) {
      expect(ctx.movesByStyle.get(style)?.find((m) => m.name === name && m.onlyFrom !== 'link')?.type).toBe('beam');
      expect(rowOf(style, name).kinds).toEqual(['martial']);
    }
    expect(rowOf('shadow', 'Owl-light volley').kinds).toEqual(['martial']);
  });

  it('the ooze has two rows that devour', () => {
    const rows = moveList('ooze', ctx).filter((r) => r.kinds[0] === 'devour');
    expect(rows.map((r) => r.name)).toEqual(['Gulp lunge', 'Swallow whole']);
  });

  it('the grappler has eight rows that grab, and two of them are hypers', () => {
    const grabs: (MoveKind | undefined)[] = ['throw', 'grab', 'air-grab', 'rush-grab'];
    const rows = moveList('grappler', ctx).filter((r) => grabs.includes(r.kinds[0]));
    expect(rows).toHaveLength(8);
    expect(rows.filter((r) => r.group === 'hyper').map((r) => r.name)).toEqual(['Heartwood crush', 'Cordwood stack']);
  });

  it('a move from a run is with the command moves and has the word RUN', () => {
    const row = rowOf('feral', 'Passing bite');
    expect(row).toMatchObject({ group: 'command', fromRun: true });
    expect(inputText(row, 1, ARROWS)).toEqual(['RUN', 'S']);
  });
});

describe('the easy input of a row', () => {
  it.each(ctx.content.styles)('$id: each family that the table names has its slot and its chord, and no other row has one', ({ id, easy }) => {
    const entries = [easy?.ground, easy?.air].flatMap((part) => (['special', 'special2', 'hyper'] as const).flatMap((chord) =>
      Object.entries(part?.[chord] ?? {}).map(([slot, moveId]) => ({ name: ctx.moveById.get(moveId ?? '')?.name, slot, chord }))));
    const rows = moveList(id, ctx).flatMap((r) => (r.easy ? [{ name: r.name, slot: r.easy.slot, chord: r.easy.chord }] : []));
    const sorted = (list: readonly object[]): string[] => list.map((e) => JSON.stringify(e)).sort();
    expect(sorted(rows)).toEqual(sorted(entries));
  });

  it('has the direction and the two keys', () => {
    const text = (name: string, facing: 1 | -1 = 1, names = ARROWS): string => {
      const { easy } = rowOf('brawler', name);
      if (!easy) throw new Error(`${name} has no easy input`);
      return inputText(easy, facing, names).join(' ');
    };
    expect(['Fox fire', 'Dash kicks', 'Rising fang', 'Crescent tail', 'Nine-tail flare'].map((name) => text(name)))
      .toEqual(['S+D', '→ S+D', '↑ S+D', '↓ S+D', 'X+C']);
    expect(text('Dash kicks', -1)).toBe('← S+D');
    expect(text('Rising fang', -1)).toBe('↑ S+D');
    expect(text('Fox fire', 1, CLASSIC)).toBe('I+O');
    expect(text('Fox fire', 1, PAD_NAMES)).toBe('Y+LT');
  });
});

describe('the third chord, in a copy with one family of the brawler in `special2`', () => {
  /** The family of the slot `down` of `special` goes to this slot of `special2`. */
  function withThird(slot: EasySlot): StepContext {
    const styles = ctx.content.styles.map((style) => {
      if (style.id !== 'brawler' || !style.easy) return style;
      const { down, ...special } = style.easy.ground.special;
      return { ...style, easy: { ...style.easy, ground: { ...style.easy.ground, special, special2: { [slot]: down } } } };
    });
    return makeContext({ ...ctx.content, styles });
  }
  const easyOf = (on: StepContext, facing: 1 | -1, names = ARROWS, mode: InputMode = 'easy'): string | undefined =>
    panel('moves', room('fox', facing, mode), names, on).moves.flatMap((s) => s.rows).find((r) => r.name === 'CRESCENT TAIL')?.easy;

  it.each([
    ['neutral', 'S+X', 'S+X', 'Y+B'], ['side', '→ S+X', '← S+X', '→ Y+B'], ['up', '↑ S+X', '↑ S+X', '↑ Y+B'], ['down', '↓ S+X', '↓ S+X', '↓ Y+B'],
  ] as const)('the slot %s has its two buttons and its arrow in the column EASY', (slot, right, left, pad) => {
    const on = withThird(slot);
    expect(rowOf('brawler', 'Crescent tail', on).easy).toEqual({ slot, chord: 'special2', buttons: ['mp', 'mk'] });
    expect([easyOf(on, 1), easyOf(on, -1), easyOf(on, 1, PAD_NAMES)]).toEqual([right, left, pad]);
    expect(easyOf(on, 1, ARROWS, 'manual')).toBe('');
    for (const names of [ARROWS, CLASSIC, PAD_NAMES]) expect([...(easyOf(on, 1, names) ?? '')].length).toBeLessThanOrEqual(COLUMN_LETTERS.easy);
  });

  it('changes no other row', () => {
    const others = (on: StepContext): MoveRow[] => moveList('brawler', on).filter((r) => r.name !== 'Crescent tail');
    expect(others(withThird('neutral'))).toEqual(others(ctx));
  });
});

describe('inputText', () => {
  const foxFire = rowOf('brawler', 'Fox fire');

  it('has the names of the device', () => {
    expect(inputText(foxFire, 1, ARROWS)).toEqual(['↓↘→', 'A/S/D']);
    expect(inputText(foxFire, 1, CLASSIC)).toEqual(['↓↘→', 'U/I/O']);
    expect(inputText(foxFire, 1, PAD_NAMES)).toEqual(['↓↘→', 'X/Y/LT']);
    expect(inputText(rowOf('brawler', 'Scruff toss'), 1, ARROWS)).toEqual(['A+Z']);
  });

  it('has a name of the controller for each button, and the two shoulder buttons for the guard', () => {
    expect(PAD_NAMES).toEqual({
      lp: 'X', mp: 'Y', hp: 'LT', lk: 'A', mk: 'B', hk: 'RT', jump: 'LS', guard: 'LB+RB', 'plane-back': 'LB', 'plane-front': 'RB',
    });
  });

  it.each([
    ['none', undefined, undefined],
    ['forward', '→', '←'],
    ['qcf', '↓↘→', '↓↙←'],
    ['qcb', '↓↙←', '↓↘→'],
    ['rise', '→↓↘', '←↓↙'],
    ['qcf-qcf', '↓↘→↓↘→', '↓↙←↓↙←'],
    ['charge', '(←)→', '(→)←'],
    ['full', '360', '360'],
  ] as const)('%s: the left side is the mirror of the right side', (motion, right, left) => {
    const parts = (facing: 1 | -1): string[] => inputText({ motion, buttons: ['lp'], fromRun: false }, facing, ARROWS);
    expect(parts(1)).toEqual(right === undefined ? ['A'] : [right, 'A']);
    expect(parts(-1)).toEqual(left === undefined ? ['A'] : [left, 'A']);
  });
});

describe('the panel', () => {
  it('each text fits its column, for each fighter and each set of names', () => {
    for (const { id } of ctx.content.fighters) {
      for (const names of [ARROWS, CLASSIC, PAD_NAMES]) {
        const model = panel('all', room(id, 1, 'easy'), names);
        for (const row of [...model.moves, ...model.normals].flatMap((s) => s.rows)) {
          for (const column of ['name', 'easy', 'input', 'kind'] as const) {
            expect([...row[column]].length, `${id}: ${row[column]}`).toBeLessThanOrEqual(COLUMN_LETTERS[column]);
          }
        }
      }
    }
  });

  it('ends over the panel of the frame data in a picture of 1280 x 720, for each fighter, each mode, each view and each set of names', () => {
    for (const { id } of ctx.content.fighters) {
      for (const mode of ['easy', 'manual'] as const) {
        for (const view of ['moves', 'all'] as const) {
          for (const names of [ARROWS, CLASSIC, PAD_NAMES]) {
            expect(panelBottom(panel(view, room(id, 1, mode), names)), `${id} ${mode} ${view}`).toBeLessThanOrEqual(FRAME_TOP);
          }
        }
      }
    }
  });

  it('is tight only for the hare, with each of its 18 moves, and the same list with a line for each title is too long', () => {
    const tight = ctx.content.fighters.filter(({ id }) => panel('moves', room(id, 1, 'easy')).tight).map((f) => f.id);
    expect(tight).toEqual(['hare']);
    const model = panel('moves', room('hare', 1, 'easy'));
    expect(model.moves.map((s) => [s.title, s.rows.length])).toEqual([['HYPER', 3], ['SPECIAL', 2], ['THROW', 1], ['COMMAND', 12]]);
    expect(panelBottom({ ...model, tight: false })).toBeGreaterThan(FRAME_TOP);
  });

  it('has the easy inputs only in the easy mode, and keeps the manual inputs', () => {
    const easy = panel('moves', room('fox', 1, 'easy'));
    const manual = panel('moves', room('fox'));
    const column = (model: PanelModel): string[] => model.moves.flatMap((s) => s.rows.map((r) => r.easy));
    expect(easy.easy).toBe(true);
    expect(column(easy).filter((text) => text !== '').sort()).toEqual(['S+D', 'X+C', '→ X+C', '↓ X+C', '↑ S+D', '→ S+D', '↓ S+D'].sort());
    expect(manual.easy).toBe(false);
    expect(column(manual).every((text) => text === '')).toBe(true);
    expect(textOf(easy)).toEqual(textOf(manual));
    expect(panel('all', room('fox', 1, 'easy')).normals.flatMap((s) => s.rows).every((r) => r.easy === '')).toBe(true);
  });

  it('shows the moves of the slime with DEVOUR', () => {
    const model = panel('moves', room('slime'));
    expect(model.title).toBe('MOVES OF DOLLOP');
    expect(textOf(model)).toEqual([
      'HYPER', 'HIGH TIDE | ↓↘→ A+S | 1 | BEAM', 'FIVE WELLS | ↓↘→ Z+X | 1 | MARTIAL', 'SINKHOLE FEAST | ↓↘→ D+C | 2 | GRAB, DEVOUR',
      'SPECIAL', 'GULP LUNGE | ↓↘→ A/S/D |  | DEVOUR, GRAB', 'SLAB DROP | ↓↘→ Z/X/C |  | RUSH',
      'CELLAR SPOUT | →↓↘ A/S/D |  | STRIKE', 'PUDDLE RING | ↓↙← Z/X/C |  | STRIKE',
      'CURD SPIT | ↓↙← A/S/D |  | SHOT', 'ROLLING BOIL | →↓↘ Z/X/C |  | ARMOR, RUSH',
      'THROW', 'SWALLOW WHOLE | A+Z |  | DEVOUR, THROW',
      'COMMAND', 'GEYSER HOIST | → D |  | LAUNCHER', 'SLICK SPILL | → C |  | STRIKE',
    ]);
    expect(model.notes).toEqual(['A/S/D one of them   A+S together']);
  });

  it('has its own section for the moves in the air, and a note for the full turn', () => {
    const model = panel('moves', room('bear'));
    expect(model.moves.find((s) => s.title === 'SPECIAL IN THE AIR')?.rows.map((r) => r.name)).toEqual(['BOUGH BREAKER']);
    expect(model.notes[1]).toBe('360 one full turn of the stick');
  });

  it('says how to start a run', () => {
    expect(panel('moves', room('quad')).notes[1]).toBe('RUN tap → two times and hold it');
    expect(panel('moves', room('quad', -1)).notes[1]).toBe('RUN tap ← two times and hold it');
  });

  it('follows the facing of the player', () => {
    const inputs = panel('moves', room('dragon', -1)).moves.flatMap((s) => s.rows.map((r) => r.input));
    expect(inputs).toContain('(→)← A/S/D');
    expect(panel('moves', room('dragon', -1)).notes[1]).toBe('(→) hold it first');
  });

  it('goes from the moves to the moves with the normals, to no panel and back', () => {
    const state = room('fox');
    expect(panel('moves', state).normals).toEqual([]);
    expect(panel(nextView('moves'), state).normals.map((s) => [s.title, s.rows.length])).toEqual([['NORMAL', 6], ['NORMAL IN THE AIR', 6]]);
    expect(panelModel(nextView(nextView('moves')), state, ctx, ARROWS)).toBeNull();
    expect(nextView('none')).toBe('moves');
  });
});
