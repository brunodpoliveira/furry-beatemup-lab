// The roster of the select screen, its grid, and the way of the bot player over it (docs/ARCADE.md, section 19).
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  cellOf, checkArcade, countLeft, createCabinet, makeCabinetPlayer, moveCursor, pageCount, rosterOf, selectCount, stepCabinet, stepToward,
  type ArcadeContext, type ArcadeData, type CabinetEvent, type CabinetInput, type CabinetState, type GridStep,
} from '../src/arcade/index.ts';
import type { ContentBundle } from '../src/content/schema.ts';
import { makeContext, PLAYER } from '../src/core/index.ts';
import { makeArcadeContext } from '../src/shell/arcade/cabinet-sounds.ts';
import { testBundle, testFighter } from './helpers/bundle.ts';

const raw = JSON.parse(readFileSync('content/arcade.json', 'utf8')) as ArcadeData;
/** The tests of the moves use this grid, also when the data gets another one. */
const GRID = { columns: 5, rows: 2 };
const SIZES = [1, 4, 5, 17, 40] as const;
const RIGHT: GridStep = { x: 1, z: 0 };
const LEFT: GridStep = { x: -1, z: 0 };
const DOWN: GridStep = { x: 0, z: 1 };
const UP: GridStep = { x: 0, z: -1 };
const STEPS = [RIGHT, LEFT, DOWN, UP];

const idOf = (i: number): string => `fighter-${i}`;

/** A made content with the dummy and this number of fighters with moves. */
function contextOf(count: number, change: Partial<ArcadeData['select']> = {}): ArcadeContext {
  const fighters = [testFighter('dummy'), ...Array.from({ length: count }, (_, i) => testFighter(idOf(i)))];
  return makeArcadeContext({ ...raw, select: { ...raw.select, grid: GRID, ...change } }, makeContext(testBundle({ fighters })));
}

const NOTHING: CabinetInput = { x: 0, z: 0, buttons: 0, start: false, coin: false, service: false, demo: [], key: null };

/** A cabinet on its select screen. */
class Select {
  readonly ctx: ArcadeContext;
  state: CabinetState;
  readonly events: CabinetEvent[] = [];

  constructor(ctx: ArcadeContext) {
    this.ctx = ctx;
    this.state = createCabinet(ctx);
    this.press({ start: true }, { start: true });
  }

  hold(input: Partial<CabinetInput>, ticks = 1): this {
    for (let i = 0; i < ticks; i++) {
      const result = stepCabinet(this.state, { ...NOTHING, ...input }, this.ctx);
      this.state = result.state;
      this.events.push(...result.events);
    }
    return this;
  }

  press(...inputs: Partial<CabinetInput>[]): this {
    for (const input of inputs) this.hold(input).hold({});
    return this;
  }

  get screen() {
    const { screen } = this.state;
    if (screen.phase !== 'select') throw new Error(`the screen is ${screen.phase}`);
    return screen;
  }

  get moves(): number[] {
    return this.events.flatMap((e) => (e.name === 'cursor_moved' ? [e.detail.index] : []));
  }
}

describe('the roster', () => {
  const styles = [{ id: 'brawler', name: 'Brawler', moves: ['t-jab'] }, { id: 'empty', name: 'Empty', moves: [] }];
  const rosterWith = (fighters: ContentBundle['fighters'], hidden = ['dummy']): readonly string[] =>
    rosterOf({ data: { select: { ...raw.select, hidden } }, core: { content: { fighters, styles } } });
  const old = [testFighter('fox'), testFighter('dummy')];

  it('shows a new fighter with moves, with no change of the arcade data', () => {
    expect(rosterWith(old)).toEqual(['fox']);
    expect(rosterWith([...old, testFighter('newt')])).toEqual(['fox', 'newt']);
  });

  it('does not show a fighter with no moves', () => {
    expect(rosterWith([...old, testFighter('newt', { styleId: 'empty' })])).toEqual(['fox']);
  });

  it('does not show a hidden fighter', () => {
    expect(rosterWith([...old, testFighter('newt')], ['dummy', 'newt'])).toEqual(['fox']);
    expect(rosterWith(old, [])).toEqual(['fox', 'dummy']);
  });

  it('keeps the order of the fighters file', () => {
    expect(rosterWith([testFighter('z'), ...old, testFighter('a')])).toEqual(['z', 'fox', 'a']);
  });

  it('must have one fighter or more: the check of the data says so', () => {
    const { problems } = checkArcade({ ...raw, demo: { ...raw.demo, fighters: [{ id: 'fox', seeds: [1] }] }, table: raw.table.map((r) => ({ ...r, fighterId: 'fox' })), select: { ...raw.select, hidden: ['fox', 'dummy'] } }, { fighters: old, styles });
    expect(problems).toEqual(['select.hidden: no fighter with moves is left for the select screen']);
  });

  it.each([{ columns: 0, rows: 2 }, { columns: 9, rows: 2 }, { columns: 5, rows: 5 }, { columns: 2.5, rows: 1 }])('refuses the grid %j', (grid) => {
    expect(checkArcade({ ...raw, select: { ...raw.select, grid } }, { fighters: old, styles }).problems.join()).toContain('select.grid');
  });
});

describe('the count', () => {
  it.each([[1, 20], [8, 20], [9, 30], [40, 30]])('for a roster of %i fighters starts at %i', (size, count) => {
    const ctx = contextOf(size);
    expect(selectCount(ctx)).toBe(count);
    expect(countLeft(new Select(ctx).screen, ctx)).toBe(count);
  });

  it('takes the fighter under the cursor of a large roster after 30 counts', () => {
    const p = new Select(contextOf(17)).press(RIGHT, DOWN);
    p.hold({}, 30 * 60 - 1 - p.screen.ticks);
    expect(p.screen.cursor).toBe(6);
    expect(p.hold({}).state.screen).toMatchObject({ phase: 'playing', fighterId: idOf(6) });
  });
});

describe.each(SIZES)('the grid with %i fighters', (size) => {
  const all = Array.from({ length: size }, (_, i) => i);

  it('ends each move of the cursor on a fighter', () => {
    for (const from of all) {
      for (const step of STEPS) expect(all, `from ${from} with ${JSON.stringify(step)}`).toContain(moveCursor(from, step, size, GRID));
    }
  });

  it('reaches each fighter from each other one', () => {
    for (const from of all) {
      for (const to of all) {
        let at = from;
        let moves = 0;
        for (let step = stepToward(at, to, size, GRID); step; step = stepToward(at, to, size, GRID)) {
          at = moveCursor(at, step, size, GRID);
          moves += 1;
          if (moves > size) break;
        }
        expect(at, `from ${from} to ${to}`).toBe(to);
      }
    }
  });

  it('puts each fighter in its own cell, and fills each page before the next one', () => {
    const cells = all.map((i) => cellOf(i, GRID));
    expect(new Set(cells.map((c) => `${c.page} ${c.row} ${c.column}`)).size).toBe(size);
    expect(cells.every((c) => c.row < GRID.rows && c.column < GRID.columns)).toBe(true);
    expect(cells.at(-1)?.page).toBe(pageCount(size, GRID) - 1);
    expect(cells.map((c) => c.page)).toEqual(all.map((i) => Math.floor(i / 10)));
  });

  it('gives the index of the roster in cursor_moved, and the view shows that fighter', () => {
    const p = new Select(contextOf(size));
    for (const step of [RIGHT, DOWN, LEFT, UP, LEFT]) {
      const wanted = moveCursor(p.screen.cursor, step, size, GRID);
      const before = p.moves.length;
      const moved = wanted !== p.screen.cursor;
      p.press(step);
      expect(p.screen.cursor).toBe(wanted);
      expect(p.moves.slice(before)).toEqual(moved ? [wanted] : []);
      expect(p.screen.fight.fighters[PLAYER]?.fighterId).toBe(idOf(wanted));
    }
  });
});

describe('the cursor', () => {
  /** The cells that the cursor stops on. */
  const path = (from: number, size: number, ...steps: GridStep[]): number[] => {
    let at = from;
    return steps.map((step) => (at = moveCursor(at, step, size, GRID)));
  };

  it('goes round the ends of a row and of a column on one page', () => {
    expect(path(3, 10, RIGHT, RIGHT, LEFT)).toEqual([4, 0, 4]);
    expect(path(2, 10, DOWN, DOWN, UP)).toEqual([7, 2, 7]);
  });

  it('goes to the next page at the right edge, and stays in its row', () => {
    expect(path(4, 40, RIGHT, LEFT)).toEqual([10, 4]);
    expect(path(9, 40, RIGHT, LEFT)).toEqual([15, 9]);
  });

  it('goes to the next page at the low edge, and stays in its column', () => {
    expect(path(7, 40, DOWN, UP)).toEqual([12, 7]);
  });

  it('goes from the last page to the first one, and back', () => {
    expect(path(39, 40, RIGHT, LEFT)).toEqual([5, 39]);
    expect(path(38, 40, DOWN, UP)).toEqual([3, 38]);
  });

  it('jumps over the empty cells of a short row', () => {
    // 17 fighters: the last page has 10 to 14, and 15 and 16 under them.
    expect(path(16, 17, RIGHT)).toEqual([5]);
    expect(path(5, 17, LEFT)).toEqual([16]);
    expect(path(13, 17, DOWN)).toEqual([3]);
    expect(path(3, 17, UP)).toEqual([13]);
  });

  it('stops on the nearest fighter when the next page has no cell in that row or column', () => {
    // 12 fighters: the last page has only 10 and 11.
    expect(path(9, 12, RIGHT)).toEqual([10]);
    expect(path(9, 12, DOWN)).toEqual([11]);
    expect(path(4, 12, UP)).toEqual([11]);
  });

  it('moves one time for a held stick, and x wins over z', () => {
    expect(new Select(contextOf(17)).hold(DOWN, 30).screen.cursor).toBe(5);
    expect(new Select(contextOf(17)).hold({ x: 1, z: 1 }, 30).screen.cursor).toBe(1);
  });

  it('starts no new fight and gives no event when it has no other cell', () => {
    const p = new Select(contextOf(1)).press(RIGHT, DOWN);
    expect(p.moves).toEqual([]);
    expect(p.screen.fight.tick).toBe(p.screen.ticks);
  });
});

describe('the way of the bot player', () => {
  const lengthOf = (from: number, to: number, size: number): number => {
    let at = from;
    let moves = 0;
    for (let step = stepToward(at, to, size, GRID); step; step = stepToward(at, to, size, GRID)) {
      at = moveCursor(at, step, size, GRID);
      moves += 1;
    }
    return moves;
  };

  it('goes the short way round an end', () => {
    expect(stepToward(0, 4, 5, GRID)).toEqual(LEFT);
    expect(stepToward(0, 1, 5, GRID)).toEqual(RIGHT);
    expect(lengthOf(0, 4, 5)).toBe(1);
    // The last fighter of four pages is on the page before the first one.
    expect(lengthOf(0, 39, 40)).toBe(2);
  });

  it('is null for the cell of now and for a cell that is not there', () => {
    expect(stepToward(3, 3, 17, GRID)).toBeNull();
    expect(stepToward(3, 99, 17, GRID)).toBeNull();
  });

  it.each([17, 40])('takes each fighter that the caller names, for a roster of %i', (size) => {
    const ctx = contextOf(size);
    const first = new Select(ctx).state;
    for (let target = 0; target < size; target++) {
      const player = makeCabinetPlayer(target, ctx, idOf(target));
      let state = first;
      const cursors: number[] = [];
      let taken: string | null = null;
      while (taken === null && state.screen.phase === 'select') {
        const result = stepCabinet(state, { ...player.next(state), demo: [], key: null }, ctx);
        state = result.state;
        for (const event of result.events) {
          if (event.name === 'cursor_moved') cursors.push(event.detail.index);
          if (event.name === 'fighter_taken') taken = event.detail.fighterId;
        }
      }
      expect(taken).toBe(idOf(target));
      expect(cursors, `the way to ${target}`).toHaveLength(lengthOf(0, target, size));
      // The player took the fighter. The count did not run out.
      expect(state.tick - first.tick).toBeLessThan(600);
    }
  });
});
