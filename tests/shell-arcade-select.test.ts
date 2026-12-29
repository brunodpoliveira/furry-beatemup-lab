// The record of the select screen for a roster of any size (docs/ARCADE.md, section 19).
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { cellOf, createCabinet, pageCount, stepCabinet, type ArcadeContext, type ArcadeData, type CabinetInput, type CabinetState, type Grid } from '../src/arcade/index.ts';
import { makeContext } from '../src/core/index.ts';
import { makeArcadeContext } from '../src/shell/arcade/cabinet-sounds.ts';
import { hasGlyph } from '../src/shell/arcade/pixel-font.ts';
import { screenModel, type ScreenModel } from '../src/shell/arcade/screen-model.ts';
import { cutText, FRAME_HEIGHT, FRAME_WIDTH, lineArea, MARGIN } from '../src/shell/arcade/screen-parts.ts';
import { testBundle, testFighter, testMoves } from './helpers/bundle.ts';

const raw = JSON.parse(readFileSync('content/arcade.json', 'utf8')) as ArcadeData;
const GRID: Grid = { columns: 5, rows: 2 };
const SIZES = [1, 4, 5, 17, 40] as const;
const LONG = 'The Long Name Of A Fighter That Fits In No Cell';

const shortName = (i: number): string => `Name ${i}`;
const longName = (i: number): string => `${i} ${LONG}`;

function contextOf(count: number, nameOf = shortName, grid = GRID, styleName = 'Brawler'): ArcadeContext {
  const moves = testMoves();
  const fighters = [testFighter('dummy'), ...Array.from({ length: count }, (_, i) => testFighter(`f-${i}`, { name: nameOf(i) }))];
  const styles = [{ id: 'brawler', name: styleName, moves: moves.map((m) => m.id) }];
  return makeArcadeContext({ ...raw, select: { ...raw.select, grid } }, makeContext(testBundle({ moves, fighters, styles })));
}

/** A cabinet on its select screen. */
function selectState(ctx: ArcadeContext): CabinetState {
  const nothing: CabinetInput = { x: 0, z: 0, buttons: 0, start: false, coin: false, service: false, demo: [], key: null };
  let state = createCabinet(ctx);
  for (const start of [true, false, true, false]) state = stepCabinet(state, { ...nothing, start }, ctx).state;
  if (state.screen.phase !== 'select') throw new Error('no select screen');
  return state;
}

/** The record of the select screen with the cursor on each fighter. The test puts the cursor in the state. */
function modelsOf(ctx: ArcadeContext, count: number): ScreenModel[] {
  const state = selectState(ctx);
  return Array.from({ length: count }, (_, cursor) => screenModel({ ...state, screen: { ...state.screen, cursor } as CabinetState['screen'] }, ctx));
}

const textOf = ({ lines }: ScreenModel, id: string): string | undefined => lines.find((l) => l.id === id)?.text;
const cellsOf = ({ lines }: ScreenModel): number[] => lines.filter((l) => l.id.startsWith('fighter-')).map((l) => Number(l.id.slice('fighter-'.length)));

/** A text out of the frame, over a text, or out of its cell, and a cell out of the frame or over a cell. */
function problems({ lines, boxes }: ScreenModel): string[] {
  const found: string[] = [];
  const areas = lines.map((l) => ({ id: l.id, ...lineArea(l) }));
  const cells = boxes.filter((b) => b.id.startsWith('cell-'));
  areas.forEach((a, i) => {
    if (a.x0 < MARGIN || a.y0 < MARGIN || a.x1 > FRAME_WIDTH - MARGIN || a.y1 > FRAME_HEIGHT - MARGIN) found.push(`${a.id} is out of the frame`);
    for (const b of areas.slice(i + 1)) {
      // One dot of space, for the shadow.
      if (a.x0 < b.x1 + 1 && b.x0 < a.x1 + 1 && a.y0 < b.y1 + 1 && b.y0 < a.y1 + 1) found.push(`${a.id} is over ${b.id}`);
    }
    const own = cells.find((c) => c.id === a.id.replace('fighter-', 'cell-'));
    if (own && (a.x0 <= own.x || a.x1 >= own.x + own.width || a.y0 <= own.y || a.y1 >= own.y + own.height)) found.push(`${a.id} is out of its cell`);
    if (!own && cells.some((c) => a.x0 < c.x + c.width && c.x < a.x1 && a.y0 < c.y + c.height && c.y < a.y1)) found.push(`${a.id} is over a cell`);
  });
  cells.forEach((a, i) => {
    if (a.x < 0 || a.y < 0 || a.x + a.width > FRAME_WIDTH || a.y + a.height > FRAME_HEIGHT) found.push(`${a.id} is out of the frame`);
    for (const b of cells.slice(i + 1)) {
      if (a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height) found.push(`${a.id} is over ${b.id}`);
    }
  });
  return found;
}

describe.each(SIZES)('the select screen with %i fighters', (size) => {
  const ctx = contextOf(size);
  const models = modelsOf(ctx, size);
  const pages = pageCount(size, GRID);

  it('has no text over a text and no text out of the picture', () => {
    for (const model of models) expect(problems(model)).toEqual([]);
  });

  it('has no such problem with names that are longer than a cell', () => {
    for (const model of modelsOf(contextOf(size, longName), size)) expect(problems(model)).toEqual([]);
  });

  it('shows the page of the cursor, with one cell for each fighter of that page', () => {
    models.forEach((model, cursor) => {
      const { page } = cellOf(cursor, GRID);
      expect(cellsOf(model)).toEqual(Array.from({ length: size }, (_, i) => i).filter((i) => cellOf(i, GRID).page === page));
      expect(model.boxes.filter((b) => b.id.startsWith('cell-'))).toHaveLength(cellsOf(model).length);
    });
  });

  it('shows the page number only when there is more than one page', () => {
    models.forEach((model, cursor) => {
      expect(textOf(model, 'page')).toBe(pages > 1 ? `PAGE ${Math.floor(cursor / 10) + 1}/${pages}` : undefined);
    });
  });

  it('marks the cell of the cursor, and shows the name of its fighter large and the name of its style', () => {
    models.forEach((model, cursor) => {
      const frame = model.boxes.find((b) => b.id === 'cursor');
      expect(frame).toMatchObject({ x: model.boxes.find((b) => b.id === `cell-${cursor}`)?.x, y: model.boxes.find((b) => b.id === `cell-${cursor}`)?.y });
      expect(model.lines.filter((l) => l.id.startsWith('fighter-') && l.color === 'gold').map((l) => l.id)).toEqual([`fighter-${cursor}`]);
      expect(model.lines.find((l) => l.id === 'name')).toMatchObject({ text: `NAME ${cursor}`, size: 2, bold: true });
      expect(textOf(model, 'style')).toBe('BRAWLER');
    });
  });
});

describe('the texts of the select screen', () => {
  it('cuts a name that is longer than its cell, and keeps a name that fits', () => {
    const [model] = modelsOf(contextOf(5, (i) => (i === 0 ? 'Salamander King' : 'Otter')), 1);
    if (!model) throw new Error('no record');
    expect(textOf(model, 'fighter-0')).toBe('SALAMANDE');
    expect(textOf(model, 'fighter-1')).toBe('OTTER');
  });

  it('shows a long name in smaller letters, and then cut', () => {
    const nameLine = (name: string) => modelsOf(contextOf(1, () => name), 1)[0]?.lines.find((l) => l.id === 'name');
    expect(nameLine('Salamanders!')).toMatchObject({ text: 'SALAMANDERS!', size: 2 });
    expect(nameLine('Salamander Kin')).toMatchObject({ text: 'SALAMANDER KIN', size: 1 });
    expect(nameLine(LONG)).toMatchObject({ text: 'THE LONG NAME OF A FIGHTE', size: 1 });
  });

  it('cuts the name of a long style', () => {
    const [model] = modelsOf(contextOf(1, shortName, GRID, `${LONG} ${LONG}`), 1);
    expect(model && problems(model)).toEqual([]);
  });

  it('has a glyph for each character of the page number', () => {
    expect([...'PAGE 0123456789/'].every(hasGlyph)).toBe(true);
  });

  it('cutText gives the letters that fit, and no space at the end', () => {
    expect(cutText('ABCDEF', 35)).toBe('ABCDEF');
    expect(cutText('ABCDEF', 34)).toBe('ABCDE');
    expect(cutText('AB CDEF', 17)).toBe('AB');
    expect(cutText('ABC', 22, 2)).toBe('AB');
    expect(cutText('ABC', 0)).toBe('');
  });
});

describe('the places of the grid', () => {
  it('are the same on each page, so the grid does not jump', () => {
    const models = modelsOf(contextOf(17), 17);
    const place = (cursor: number): unknown => {
      const { x, y, width } = models[cursor]?.boxes.find((b) => b.id === 'cursor') ?? {};
      return { x, y, width };
    };
    expect(place(16)).toEqual(place(6));
    expect(place(10)).toEqual(place(0));
  });

  it('put a short single row in the middle', () => {
    const cells = modelsOf(contextOf(3), 1)[0]?.boxes.filter((b) => b.id.startsWith('cell-')) ?? [];
    const [first, last] = [cells[0], cells.at(-1)];
    expect((first?.x ?? 0) + (last?.x ?? 0) + (last?.width ?? 0)).toBe(FRAME_WIDTH);
  });

  it('are right for each grid that the data allows', () => {
    for (let columns = 1; columns <= 8; columns++) {
      for (let rows = 1; rows <= 4; rows++) {
        const [model] = modelsOf(contextOf(40, longName, { columns, rows }), 1);
        expect(model && problems(model), `${columns} x ${rows}`).toEqual([]);
        expect(model && cellsOf(model)).toHaveLength(columns * rows);
      }
    }
  });
});

describe('a long name on the other screens', () => {
  it('stays in the picture on the scores page', () => {
    const ctx = contextOf(1, () => LONG);
    const state = createCabinet({ ...ctx, data: { ...ctx.data, table: raw.table.map((row) => ({ ...row, fighterId: 'f-0', score: 9_999_999 })) } });
    expect(problems(screenModel({ ...state, screen: { phase: 'attract', ticks: 100, page: 'scores', fight: null } }, ctx))).toEqual([]);
  });

  it('stays in the picture in the game', () => {
    const ctx = contextOf(1, () => LONG);
    const state = selectState(ctx);
    if (state.screen.phase !== 'select') throw new Error('no select screen');
    const { fight } = state.screen;
    expect(problems(screenModel({ ...state, screen: { phase: 'playing', ticks: 0, fighterId: 'f-0', score: 0, fight, inputMode: 'manual', speed: 'turbo2', timeUp: false, list: false, listLeft: 0, staleButtons: 0 } }, ctx))).toEqual([]);
  });
});
