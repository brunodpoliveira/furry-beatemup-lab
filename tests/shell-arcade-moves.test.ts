// The move list on the screens of the cabinet: the setup step and the page MOVE LIST (docs/ARCADE.md, section 26).
import { describe, expect, it } from 'vitest';
import {
  createCabinet, EMPTY_SETTINGS, INPUT_MODES, LAYOUT_INPUTS, rosterOf, stepCabinet,
  type ArcadeContext, type CabinetInput, type CabinetState, type InputMode,
} from '../src/arcade/index.ts';
import { makeContext, PLAYER } from '../src/core/index.ts';
import type { Move } from '../src/content/schema.ts';
import { LIST_MOST_ROWS, listRows, type ListRow } from '../src/shell/arcade/moves-model.ts';
import { hasGlyph } from '../src/shell/arcade/pixel-font.ts';
import { screenModel, type ScreenModel } from '../src/shell/arcade/screen-model.ts';
import { FRAME_HEIGHT, FRAME_WIDTH, lineArea, MARGIN, type Line, type PageInfo } from '../src/shell/arcade/screen-parts.ts';
import { LAYOUTS, type KeyLayout } from '../src/shell/input.ts';
import { moveList } from '../src/shell/move-list.ts';
import { loadArcadeContext } from './helpers/arcade-context.ts';

const ctx = loadArcadeContext();
const { core } = ctx;

type Input = Partial<CabinetInput>;
const NOTHING: CabinetInput = { x: 0, z: 0, buttons: 0, start: false, coin: false, service: false, demo: [], key: null };
const START: Input = { start: true };
const RIGHT: Input = { x: 1 };

const play = (inputs: readonly Input[], on = ctx): CabinetState => inputs.flatMap((input) => [input, {}])
  .reduce((now: CabinetState, input: Input) => stepCabinet(now, { ...NOTHING, ...input }, on).state, createCabinet(on, null, EMPTY_SETTINGS));

const pageInfo = (layout: KeyLayout, pad = false): PageInfo => ({ width: 320, height: 240, pad, layout });
const ARROWS = pageInfo(LAYOUTS.arrows);
/** Each code has a long name, or a name with a space. */
const LONG_CODES = ['BracketLeft', 'BracketRight', 'Backslash', 'Semicolon', 'NumpadMultiply', 'NumpadSubtract', 'ShiftRight', 'Numpad4', 'Numpad5', 'Numpad6', 'Numpad7', 'Numpad8'];
const LONG = pageInfo(Object.fromEntries(LAYOUT_INPUTS.map((input, i) => [LONG_CODES[i] ?? '', input])));
const DEVICES: readonly [string, PageInfo][] = [
  ['arrows', ARROWS], ['classic', pageInfo(LAYOUTS.classic)], ['the controller', pageInfo(LAYOUTS.arrows, true)], ['long key names', LONG],
];

/** The state with this fighter, this mode and this facing on the setup step or on the page in a game. */
function shown(state: CabinetState, fighterId: string, inputMode: InputMode, facing: 1 | -1 = 1): CabinetState {
  const { screen } = state;
  if (screen.phase !== 'setup' && screen.phase !== 'playing') throw new Error(`the phase is ${screen.phase}`);
  const fight = { ...screen.fight, fighters: screen.fight.fighters.map((f) => (f.id === PLAYER ? { ...f, facing } : f)) };
  return { ...state, screen: { ...screen, fighterId, inputMode, fight } };
}

/** A text out of the frame, a text over a text, or a character with no glyph. */
function problems({ lines }: ScreenModel): string[] {
  const found: string[] = [];
  const areas = lines.map((l) => ({ id: l.id, text: l.text, ...lineArea(l) }));
  areas.forEach((a, i) => {
    if (a.x0 < MARGIN || a.y0 < MARGIN || a.x1 > FRAME_WIDTH - MARGIN || a.y1 > FRAME_HEIGHT - MARGIN) found.push(`${a.id} is out of the frame`);
    if (![...a.text].every(hasGlyph)) found.push(`${a.id} has a character with no glyph`);
    for (const b of areas.slice(i + 1)) if (a.x0 <= b.x1 && b.x0 <= a.x1 && a.y0 <= b.y1 && b.y0 <= a.y1) found.push(`${a.id} is over ${b.id}`);
  });
  return found;
}

const text = (model: ScreenModel, id: string): string | undefined => model.lines.find((l) => l.id === id)?.text;
/** The input of the row with this name on a screen. */
function inputOn(model: ScreenModel, name: string): string | undefined {
  const row = model.lines.find((l) => /^move-\d+$/.test(l.id) && l.text === name)?.id.slice('move-'.length);
  return text(model, `move-input-${row}`);
}

const rowsOf = (styleId: string, inputMode: InputMode, info = ARROWS, facing: 1 | -1 = 1, on = ctx): ListRow[] =>
  listRows({ styleId, inputMode, facing }, info, on);
const asText = (rows: readonly ListRow[]): string[] => rows.map((r) => [r.name, r.input, r.bars, r.kind].join('|'));

/**
 * A copy of the content. In each style, the family of the slot `down` goes to `special2.neutral`, and the one of `side` goes to
 * `special2.side`. A style with two families has none in `down`, so its family of `neutral` goes.
 */
const third: ArcadeContext = { ...ctx, core: makeContext({ ...core.content, styles: core.content.styles.map((style) => {
  if (!style.easy) return style;
  const { down, side, ...rest } = style.easy.ground.special;
  const { neutral, ...special } = rest;
  return { ...style, easy: { ...style.easy, ground: { ...style.easy.ground, special: down ? rest : special, special2: { neutral: down ?? neutral, side } } } };
}) }) };

const setup = play([START, START, START]);
const inGame = play([START, START, START, START, START]);

describe('the rows', () => {
  it('of the brawler in manual mode are the motions with the keys, and the chain last', () => {
    expect(asText(rowsOf('brawler', 'manual'))).toEqual([
      'NINE-TAIL FLARE|↓↘→ A+S|1|BEAM', 'FANG LADDER|↓↘→ Z+X|1|MARTIAL', 'WILDFIRE CHASE|↓↘→ D+C|2|BEATDOWN', 'FOX FIRE|↓↘→ A/S/D||SHOT', 'RISING FANG|→↓↘ A/S/D||STRIKE', 'DASH KICKS|↓↘→ Z/X/C||RUSH',
      'CRESCENT TAIL|↓↙← Z/X/C||STRIKE', 'SCRUFF TOSS|A+Z||THROW', 'SKY UPPER|→ D||LAUNCHER', 'TAIL SWEEP|→ C||STRIKE', 'CHAIN|A Z S X D C||',
    ]);
  });

  it('of the brawler in easy mode are the chords, and the key of the combo last', () => {
    expect(rowsOf('brawler', 'easy').map((r) => [r.name, r.input])).toEqual([
      ['NINE-TAIL FLARE', 'X+C'], ['FANG LADDER', '→ X+C'], ['WILDFIRE CHASE', '↓ X+C'], ['FOX FIRE', 'S+D'], ['RISING FANG', '↑ S+D'], ['DASH KICKS', '→ S+D'], ['CRESCENT TAIL', '↓ S+D'],
      ['SCRUFF TOSS', 'A+Z'], ['SKY UPPER', '→ D'], ['TAIL SWEEP', '→ C'], ['COMBO', 'PRESS A AGAIN AND AGAIN'],
    ]);
  });

  it('have the third chord with its arrow in easy mode, and the motion in manual mode', () => {
    const inputs = (mode: InputMode, info = ARROWS, facing: 1 | -1 = 1): (string | undefined)[] => {
      const rows = rowsOf('brawler', mode, info, facing, third);
      return ['CRESCENT TAIL', 'DASH KICKS'].map((name) => rows.find((r) => r.name === name)?.input);
    };
    expect(inputs('easy')).toEqual(['S+X', '→ S+X']);
    expect(inputs('easy', ARROWS, -1)).toEqual(['S+X', '← S+X']);
    expect(inputs('easy', pageInfo(LAYOUTS.classic))).toEqual(['I+K', '→ I+K']);
    expect(inputs('easy', pageInfo(LAYOUTS.arrows, true))).toEqual(['Y+B', '→ Y+B']);
    expect(inputs('manual')).toEqual(['↓↙← Z/X/C', '↓↘→ Z/X/C']);
  });

  it('have the moves from a run with the word RUN, in the two modes', () => {
    for (const mode of INPUT_MODES) {
      expect(rowsOf('feral', mode).filter((r) => r.input.startsWith('RUN')).map((r) => `${r.name} ${r.input}`))
        .toEqual(['PASSING BITE RUN S', 'BELLY SLIDE RUN X', 'FULL-TILT POUNCE RUN C']);
    }
  });

  it('have a follow move with the name of its form before its button, in the two modes', () => {
    for (const mode of INPUT_MODES) {
      expect(rowsOf('gunslinger', mode).filter((r) => /^(BOW|FOLD|SPAN) /.test(r.input)).map((r) => `${r.name} - ${r.input}`)).toEqual([
        'SKIM SHOT - BOW A', 'UPBEAT - BOW Z', 'RAFTER SHOT - BOW D', 'UNFOLD - FOLD A', 'WIND-DOWN - FOLD Z', 'CLOSED HOLD - FOLD X',
        'SWING DOORS - FOLD D', 'SIGHT LINE - SPAN A', 'SASHAY - SPAN Z', 'CLOSING TIME - SPAN D',
      ]);
    }
  });

  it('say that a move is in the air, because its input is the one of a move on the ground', () => {
    const rows = rowsOf('beamtech', 'easy').filter((r) => r.input === 'S+D');
    expect(rows.map((r) => `${r.name} ${r.kind}`)).toEqual(['GLINT BOLT SHOT', 'SLANT BOLT SHOT IN AIR']);
  });

  it('have DEVOUR for the ooze and GRAB for the grappler', () => {
    for (const mode of INPUT_MODES) {
      expect(rowsOf('ooze', mode).filter((r) => r.kind === 'DEVOUR').map((r) => r.name)).toEqual(['GULP LUNGE', 'SWALLOW WHOLE']);
      expect(rowsOf('grappler', mode).filter((r) => r.kind === 'GRAB').length).toBeGreaterThan(0);
    }
  });

  it('have the names of the controller, and the mirror of each arrow when the fighter looks to the left', () => {
    const pad = pageInfo(LAYOUTS.arrows, true);
    const wanted: [InputMode, PageInfo, 1 | -1, string, string][] = [
      ['manual', pad, 1, '↓↘→ X/Y/LT', 'X A Y B LT RT'], ['easy', pad, 1, 'Y+LT', 'PRESS X AGAIN AND AGAIN'],
      ['manual', ARROWS, -1, '↓↙← A/S/D', 'A Z S X D C'],
    ];
    for (const [mode, info, facing, fire, last] of wanted) {
      const rows = rowsOf('brawler', mode, info, facing);
      expect([rows.find((r) => r.name === 'FOX FIRE')?.input, rows.at(-1)?.input]).toEqual([fire, last]);
    }
  });

  it('have the names of the buttons in place of key names that are too long', () => {
    const list = rowsOf('brawler', 'manual', LONG);
    const rows = list.map((r) => r.input);
    expect(['NINE-TAIL FLARE', 'FOX FIRE'].map((name) => list.find((r) => r.name === name)?.input)).toEqual(['↓↘→ LP+MP', '↓↘→ PUNCH']);
    expect(rows.at(-1)).toBe('LP LK MP MK HP HK');
  });

  it('show the chain in easy mode for a style with no easy inputs', () => {
    const styles = core.content.styles.map(({ easy: _, ...style }) => style);
    const on: ArcadeContext = { ...ctx, core: makeContext({ ...core.content, styles }) };
    expect(asText(rowsOf('brawler', 'easy', ARROWS, 1, on))).toEqual(asText(rowsOf('brawler', 'manual')));
  });
});

describe('the setup step', () => {
  it('shows the easy inputs with the cursor on EASY, and the motions with the cursor on MANUAL', () => {
    const inputs = [setup, play([START, START, START, RIGHT])].map((state) => inputOn(screenModel(state, ctx), 'FOX FIRE'));
    expect(inputs).toEqual(['S+D', '↓↘→ A/S/D']);
  });
});

describe('the page MOVE LIST', () => {
  it('has its title, the fighter, the mode, the time that is left and the help', () => {
    const model = screenModel(inGame, ctx);
    expect(model).toMatchObject({ name: 'moves', view: 'none', cursor: null, count: 20 });
    expect(['title', 'name', 'style', 'mode', 'count', 'help'].map((id) => text(model, id)))
      .toEqual(['MOVE LIST', 'FOX', 'BRAWLER', 'EASY', '20', 'START, ATTACK - BACK']);
  });

  it('has the inputs of the mode of the game and of the facing of the fighter', () => {
    const input = (mode: InputMode, facing: 1 | -1) => inputOn(screenModel(shown(inGame, 'fox', mode, facing), ctx), 'FOX FIRE');
    expect([input('easy', 1), input('manual', 1), input('manual', -1)]).toEqual(['S+D', '↓↘→ A/S/D', '↓↙← A/S/D']);
  });
});

describe('the place of the texts', () => {
  it.each(DEVICES)('is right for each fighter in the two modes with %s', (_, info) => {
    for (const fighterId of rosterOf(ctx)) {
      for (const mode of INPUT_MODES) {
        for (const state of [setup, inGame]) {
          for (const facing of [1, -1] as const) {
            const model = screenModel(shown(state, fighterId, mode, facing), ctx, info);
            expect(problems(model), `${model.name} ${fighterId} ${mode} ${facing}`).toEqual([]);
          }
        }
      }
    }
  });

  it.each(DEVICES)('is right with two rows of the third chord for each fighter, with %s', (_, info) => {
    for (const fighterId of rosterOf(third)) {
      const styleId = core.fighterById.get(fighterId)?.styleId ?? '';
      const chordRows = Object.values(third.core.styleById.get(styleId)?.easy?.ground.special2 ?? {}).map((id) => core.moveById.get(id ?? '')?.name.toUpperCase() ?? '');
      expect(chordRows, fighterId).toHaveLength(2);
      const rows = rowsOf(styleId, 'easy', info, 1, third);
      for (const state of [setup, inGame]) {
        const model = screenModel(shown(state, fighterId, 'easy'), third, info);
        expect(problems(model), `${model.name} ${fighterId}`).toEqual([]);
        for (const name of chordRows) {
          const input = inputOn(model, name);
          expect(input, `${model.name} ${name}`).toMatch(/\w\+\w/);
          expect(input, `${model.name} ${name}`).toBe(rows.find((r) => r.name === name)?.input);
        }
      }
    }
  });

  it('cuts no name, no input and no kind of the content of now', () => {
    for (const [device, info] of DEVICES) {
      for (const { id } of core.content.styles) {
        for (const mode of INPUT_MODES) {
          const rows = rowsOf(id, mode, info);
          const names = new Set((core.movesByStyle.get(id) ?? []).map((m) => m.name.toUpperCase()));
          for (const row of rows.slice(0, -1)) expect(names, `${device} ${row.name}`).toContain(row.name);
          for (const row of rows) expect(row.input, `${device} ${row.name}`).toMatch(/^.*(\w|\d)$/);
        }
      }
    }
  });

  it('has a place for two more hypers: the longest list then has 14 rows, and 19 rows in a style with forms', () => {
    // A style that has its three hypers gets no more.
    const single = core.content.styles.map((s) => s.moves.filter((id) => core.moveById.get(id)?.group === 'hyper')).filter((ids) => ids.length === 1).flat();
    const more = core.content.moves.filter((m) => single.includes(m.id))
      .flatMap((m) => ['SECOND', 'THIRD'].map((name) => ({ ...m, id: `${m.id}-${name.toLowerCase()}`, name: `${name} LONG HYPER`.slice(0, 16) })));
    const styles = core.content.styles.map((s) => ({ ...s, moves: [...s.moves, ...more.filter((m) => s.moves.some((id) => m.id.startsWith(`${id}-`))).map((m) => m.id)] }));
    const on: ArcadeContext = { ...ctx, core: makeContext({ ...core.content, moves: [...core.content.moves, ...more], styles }) };
    const lengthsOf = (forms: boolean): number[] => rosterOf(on).filter((id) => (core.styleById.get(core.fighterById.get(id)?.styleId ?? '')?.forms !== undefined) === forms).map((fighterId) => {
      for (const state of [setup, inGame]) expect(problems(screenModel(shown(state, fighterId, 'manual'), on)), fighterId).toEqual([]);
      return rowsOf(core.fighterById.get(fighterId)?.styleId ?? '', 'manual', ARROWS, 1, on).length;
    });
    expect([Math.max(...lengthsOf(false)), Math.max(...lengthsOf(true))]).toEqual([14, 19]);
  });
});

describe('a list with the most rows', () => {
  /** Each style with this many rows: copies of its first special family with long names. Two families have the third chord. */
  function withRows(count: number): ArcadeContext {
    const { content } = third.core;
    const more: Move[] = [];
    const styles = content.styles.map((style) => {
      const special = moveList(style.id, third.core).find((r) => r.group === 'special');
      const family = (third.core.movesByStyle.get(style.id) ?? []).filter((m) => m.name === special?.name && m.onlyFrom === undefined);
      if (family.length === 0) return style;
      const missing = count - rowsOf(style.id, 'easy', ARROWS, 1, third).length;
      const copies = Array.from({ length: missing }, (_, i) => family.map((m) => ({ ...m, id: `${m.id}-copy-${i}`, name: `Long special ${100 + i}` }))).flat();
      more.push(...copies);
      return { ...style, moves: [...style.moves, ...copies.map((m) => m.id)] };
    });
    return { ...third, core: makeContext({ ...content, moves: [...content.moves, ...more], styles }) };
  }
  const full = withRows(LIST_MOST_ROWS);
  const rowLines = (model: ScreenModel): Line[] => model.lines.filter((l) => /^move-\d+$/.test(l.id));

  it('has 20 rows', () => {
    expect(LIST_MOST_ROWS).toBe(20);
  });

  it.each(DEVICES)('has each row inside the frame, on one page, with %s', (_, info) => {
    for (const fighterId of rosterOf(full)) {
      const styleId = core.fighterById.get(fighterId)?.styleId ?? '';
      for (const mode of INPUT_MODES) {
        const rows = rowsOf(styleId, mode, info, 1, full);
        expect(rows, `${fighterId} ${mode}`).toHaveLength(20);
        for (const state of [setup, inGame]) {
          const model = screenModel(shown(state, fighterId, mode), full, info);
          expect(problems(model), `${model.name} ${fighterId} ${mode}`).toEqual([]);
          expect(rowLines(model).map((l) => l.text)).toEqual(rows.map((r) => r.name));
          const listTop = Math.min(...rowLines(model).map((l) => l.y));
          for (const b of model.boxes) expect(b.y + b.height, `${b.id} over the list`).toBeLessThan(listTop);
        }
      }
    }
  });

  it('has rows of the third chord with their direction in easy mode', () => {
    for (const state of [setup, inGame]) {
      const model = screenModel(shown(state, 'fox', 'easy'), full);
      expect(rowLines(model)).toHaveLength(20);
      expect(['CRESCENT TAIL', 'DASH KICKS'].map((name) => inputOn(model, name)), model.name).toEqual(['S+X', '→ S+X']);
    }
  });

  it('keeps the wide step of 9 dots for a list that has the room, and uses 8 dots for a longer one', () => {
    const stepsOf = (count: number, state: CabinetState): number[] => {
      const ys = rowLines(screenModel(shown(state, 'fox', 'easy'), withRows(count))).map((l) => l.y);
      return [...new Set(ys.slice(1).map((y, i) => y - (ys[i] ?? 0)))];
    };
    expect([14, 17, 20].map((count) => [stepsOf(count, setup), stepsOf(count, inGame)])).toEqual([[[9], [9]], [[9], [9]], [[8], [8]]]);
  });

  it('is the limit: the content of now has no longer list, and a list of 21 rows does not fit', () => {
    for (const { id } of core.content.styles) for (const mode of INPUT_MODES) expect(rowsOf(id, mode).length, id).toBeLessThanOrEqual(LIST_MOST_ROWS);
    expect(problems(screenModel(shown(setup, 'fox', 'easy'), withRows(21)))).not.toEqual([]);
  });
});
