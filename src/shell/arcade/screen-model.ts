// What each screen of the cabinet shows, as a plain record (docs/ARCADE.md, section 3). `screens.ts` draws it.
// Pure: each blink and each motion comes from the tick. All words come from content/arcade.json and from the names of the fighters.
// The picture is 320 x 240 dots. x goes right and y goes down. A test checks that no text leaves the picture or covers another text.

import {
  bestOfTable, cellOf, coinLine, coinLineShows, countLeft, effectiveContext, layoutOf, pageCount, rosterOf, secondsLeft,
  type ArcadeContext, type AttractPage, type CabinetState, type Phase, type ScreenOf, type StoredRecord,
} from '../../arcade/index.ts';
import { INPUT_MODES, setupCountLeft, SPEEDS, type SetupRow } from '../../arcade/data.ts';
import { clamp, PLAYER, TICK_HZ } from '../../core/index.ts';
import { LOUD_COUNTS, LOUD_SECONDS } from './cabinet-sounds.ts';
import { controlsPage } from './controls-model.ts';
import { listLines, listRows } from './moves-model.ts';
import { textWidth } from './pixel-font.ts';
import {
  belowOf, bigBlock, block, box, cutText, FRAME_HEIGHT, FRAME_WIDTH, LAST_LINE_Y, line, MARGIN, MIDDLE, TEXT_WIDTH,
  type Box, type Color, type Line, type Look, type PageInfo,
} from './screen-parts.ts';
import { serviceScreen } from './service-model.ts';

const RIGHT = FRAME_WIDTH - MARGIN;

/** `moves` is the page MOVE LIST in a game. */
export type ScreenName = Exclude<Phase, 'attract'> | AttractPage | 'timeup' | 'moves';

export interface ScreenModel {
  readonly name: ScreenName;
  /** The fight behind the text: `fight` is the whole room, and `fighter` is only the fighter of the player, near the camera. */
  readonly view: 'none' | 'fight' | 'fighter';
  readonly lines: readonly Line[];
  readonly boxes: readonly Box[];
  /** The index of the entry under the cursor. On the select screen it is an index of the roster, and on the setup step an index of the rows. Null: the screen has no cursor. */
  readonly cursor: number | null;
  /** The count of the select screen or of the setup step, or the seconds left of the game or of the move list. */
  readonly count: number | null;
  /** The values that change on each tick. The style sheet reads each one as `--m-<name>`. */
  readonly motion: Readonly<Record<string, number>>;
}

type Parts = Pick<ScreenModel, 'lines'> & Partial<ScreenModel>;

/** The page info of a caller with no page: one pixel for each dot, no controller, and the layout of the settings. */
function noPage(state: CabinetState, ctx: ArcadeContext): PageInfo {
  return { width: FRAME_WIDTH, height: FRAME_HEIGHT, pad: false, layout: layoutOf(state, ctx) };
}

/** `context` is the one of the cabinet step. The settings of the state go into its data here. */
export function screenModel(state: CabinetState, context: ArcadeContext, info: PageInfo = noPage(state, context)): ScreenModel {
  const ctx = effectiveContext(state, context);
  const make = (name: ScreenName, parts: Parts): ScreenModel => ({
    name, view: 'none', boxes: [], cursor: null, count: null, motion: {}, ...parts,
  });
  const { screen } = state;
  switch (screen.phase) {
    case 'logo': return make('logo', logo(screen, ctx));
    case 'selftest': return make('selftest', selftest(screen, ctx));
    case 'notice': return make('notice', { lines: notice(ctx) });
    case 'attract': return make(screen.page, attract(state, screen, ctx, info));
    case 'select': return make('select', select(state, screen, ctx));
    case 'setup': return make('setup', setup(screen, ctx, info));
    case 'playing': return screen.list ? make('moves', movesPage(screen, ctx, info)) : make(screen.timeUp ? 'timeup' : 'playing', playing(state, screen, ctx));
    case 'gameover': return make('gameover', gameover(screen, ctx));
    case 'initials': return make('initials', initials(state, screen, ctx));
    case 'service': return make('service', serviceScreen(state, screen, ctx, info));
  }
}

function fighterName(fighterId: string, { core }: ArcadeContext): string {
  return (core.fighterById.get(fighterId)?.name ?? fighterId).toUpperCase();
}

// --- the power-on -----------------------------------------------------------------------------------------------

export const LOGO_TILES = 6;
const TILE_WAIT = 7;
const TILE_TICKS = 24;
/** The words come after the last tile. */
const BOARD_TICK = (LOGO_TILES - 1) * TILE_WAIT + TILE_TICKS;

/** How far a tile of the logo is from its place, from 1000 to 0. The tiles come one after the other and slow down at the end. */
export function tileWay(tile: number, ticks: number): number {
  const left = 1 - clamp((ticks - tile * TILE_WAIT) / TILE_TICKS, 0, 1);
  return Math.round(1000 * left ** 3);
}

function logo({ ticks }: ScreenOf<'logo'>, { data: { words } }: ArcadeContext): Parts {
  const motion: Record<string, number> = { shine: clamp((ticks - BOARD_TICK) * 25, 0, 1000) };
  for (let i = 0; i < LOGO_TILES; i++) motion[`tile${i}`] = tileWay(i, ticks);
  return {
    motion,
    lines: [
      ...bigBlock('board', words.board, 164, { color: 'gold', on: ticks >= BOARD_TICK }),
      line('maker', words.maker, 214, { on: ticks >= BOARD_TICK + 15 }),
    ],
  };
}

function selftest({ rows }: ScreenOf<'selftest'>, { data: { words } }: ArcadeContext): Parts {
  const lines = [line('title', words.selftest.title, 24, { x: 40, align: 'left', size: 2, color: 'gold' })];
  // The rows that ended, and the row that the board tests now.
  words.selftest.rows.slice(0, rows.length + 1).forEach((row, i) => {
    const y = 66 + i * 24;
    lines.push(line(`row-${row.id}`, row.label, y, { x: 40, align: 'left', size: 2 }));
    const result = rows[i];
    if (result !== undefined) lines.push(line(`result-${row.id}`, result, y, { x: 280, align: 'right', size: 2, color: 'green' }));
  });
  return { lines };
}

function notice({ data: { words } }: ArcadeContext): Line[] {
  const lines: Line[] = [];
  words.notice.forEach((text, i) => lines.push(...block(`notice-${i}`, text, i === 0 ? 100 : belowOf(lines) + 14)));
  return lines;
}

// --- the attract mode -------------------------------------------------------------------------------------------

function attract(state: CabinetState, screen: ScreenOf<'attract'>, ctx: ArcadeContext, info: PageInfo): Parts {
  const { data } = ctx;
  const { words } = data;
  /** The last line of each page. */
  const coin = line('coin', coinLine(state, data), LAST_LINE_Y, { color: 'gold', on: coinLineShows(state, data) });
  switch (screen.page) {
    case 'title': {
      const title = bigBlock('title', words.title, 48, { color: 'orange' }, 2);
      // The subtitle is always one line, in the largest of these sizes that fits.
      const size = [3, 2].find((s) => textWidth(words.subtitle) * s <= TEXT_WIDTH) ?? 1;
      return {
        motion: { scroll: screen.ticks },
        lines: [...title, line('subtitle', words.subtitle, belowOf(title) + 10, { size }), line('maker', `${words.year} ${words.maker}`, 190, { color: 'dim' }), coin],
      };
    }
    case 'demo':
      return { view: 'fight', lines: [line('demo', words.demo, 12, { size: 2, on: coin.on }), coin] };
    case 'scores':
      return { lines: [...scoreTable(state.record.table, screen.ticks, ctx), coin] };
    case 'howto': {
      const { lines, boxes } = controlsPage(info, data);
      return { boxes, lines: [line('title', words.howto.title, 18, { size: 2, color: 'gold' }), ...lines, coin] };
    }
  }
}

/** The ticks between two rows of the score table that come in. */
const ROW_TICKS = 8;

function scoreTable(table: StoredRecord['table'], ticks: number, ctx: ArcadeContext): Line[] {
  const { scores } = ctx.data.words;
  const columns = {
    rank: { x: 24, align: 'left' }, name: { x: 72, align: 'left' }, score: { x: 212, align: 'right' }, fighter: { x: 230, align: 'left' },
  } as const;
  const head: Look = { color: 'orange' };
  const lines = [
    line('title', scores.title, 22, { size: 2, color: 'gold' }),
    line('head-rank', scores.rank, 56, { ...head, ...columns.rank }),
    line('head-name', scores.name, 56, { ...head, ...columns.name }),
    line('head-score', scores.score, 56, { ...head, ...columns.score }),
    line('head-fighter', scores.fighter, 56, { ...head, ...columns.fighter }),
  ];
  table.forEach((row, i) => {
    const y = 78 + i * 26;
    const look: Look = { size: 2, on: ticks >= i * ROW_TICKS };
    lines.push(
      line(`rank-${i}`, String(i + 1), y, { ...look, ...columns.rank }),
      line(`name-${i}`, row.name, y, { ...look, ...columns.name, color: 'gold' }),
      line(`score-${i}`, String(row.score), y, { ...look, ...columns.score }),
      line(`fighter-${i}`, cutText(fighterName(row.fighterId, ctx), RIGHT - columns.fighter.x), y + 4, { ...look, ...columns.fighter, size: 1 }),
    );
  });
  return lines;
}

// --- the select screen and the game -----------------------------------------------------------------------------

/** The grid stands on this line. */
const GRID_BOTTOM = 232;
const CELL_STEP_Y = 15;
const CELL_HEIGHT = 13;
/** A cell is not wider than this, so a grid with few columns stays in the middle. */
const CELL_MAX_STEP_X = 76;
/** The name and the style of the fighter stay left of the count. */
const NAME_WIDTH = 256;

interface HeadWords {
  readonly title: string;
  readonly count: string;
}

const styleIdOf = (fighterId: string, { core }: ArcadeContext): string => core.fighterById.get(fighterId)?.styleId ?? '';

function styleName(fighterId: string, ctx: ArcadeContext): string {
  return (ctx.core.styleById.get(styleIdOf(fighterId, ctx))?.name ?? '').toUpperCase();
}

/** The top of the select screen: the title, the count, and the fighter with its style. */
function fighterHead(words: HeadWords, count: number, fighterId: string, ctx: ArcadeContext): Line[] {
  const color: Color = count <= LOUD_COUNTS ? 'red' : 'white';
  const name = fighterName(fighterId, ctx);
  const nameSize = cutText(name, NAME_WIDTH, 3) === name ? 3 : 2;
  const left: Look = { x: MARGIN, align: 'left' };
  return [
    line('title', words.title, 12, { size: 2, color: 'gold' }),
    line('count-label', words.count, 38, { x: RIGHT, align: 'right', color }),
    line('count', String(count), 50, { x: RIGHT, align: 'right', size: 3, color }),
    line('name', cutText(name, NAME_WIDTH, nameSize), 38, { ...left, size: nameSize }),
    line('style', cutText(styleName(fighterId, ctx), NAME_WIDTH), 64, { ...left, color: 'orange' }),
  ];
}

/** The places in the low head: the name, and the style between the name and the count. */
const LOW_HEAD = { nameWidth: 176, styleX: 192, styleWidth: 76 } as const;

/** The top of a screen with a move list. It is low, because a long list needs the rest of the picture. */
function listHead(words: HeadWords, count: number, fighterId: string, ctx: ArcadeContext): Line[] {
  const color: Color = count <= LOUD_COUNTS ? 'red' : 'white';
  const left: Look = { x: MARGIN, align: 'left' };
  return [
    line('title', words.title, 8, { size: 2, color: 'gold' }),
    line('count-label', words.count, 8, { x: RIGHT, align: 'right', color }),
    line('count', String(count), 18, { x: RIGHT, align: 'right', size: 3, color }),
    line('name', cutText(fighterName(fighterId, ctx), LOW_HEAD.nameWidth, 2), 26, { ...left, size: 2 }),
    line('style', cutText(styleName(fighterId, ctx), LOW_HEAD.styleWidth), 30, { ...left, x: LOW_HEAD.styleX, color: 'orange' }),
  ];
}

/** The move list of the fighter of a fight, with the inputs of the mode of this screen. */
function fighterMoves(screen: ScreenOf<'setup' | 'playing'>, y: number, ctx: ArcadeContext, info: PageInfo): Line[] {
  const { fighterId, inputMode, fight } = screen;
  const facing = fight.fighters[PLAYER]?.facing ?? 1;
  return listLines(listRows({ styleId: styleIdOf(fighterId, ctx), inputMode, facing }, info, ctx), y);
}

function select(state: CabinetState, screen: ScreenOf<'select'>, ctx: ArcadeContext): Parts {
  const { data } = ctx;
  const { words: { select: words }, select: { grid } } = data;
  const roster = rosterOf(ctx);
  const count = countLeft(screen, ctx);
  const lines = fighterHead(words, count, roster[screen.cursor] ?? '', ctx);

  const pages = pageCount(roster.length, grid);
  const { page } = cellOf(screen.cursor, grid);
  // A roster of one page has only the columns and the rows that it needs. Each page of a larger one has the same places.
  const columns = Math.min(grid.columns, roster.length);
  const rows = pages > 1 ? grid.rows : Math.ceil(roster.length / grid.columns);
  const step = Math.min(CELL_MAX_STEP_X, Math.floor(TEXT_WIDTH / columns));
  const width = step - 2;
  const x0 = MIDDLE - Math.floor((columns * step) / 2) + 1;
  const y0 = GRID_BOTTOM - rows * CELL_STEP_Y;
  if (pages > 1) {
    const text = words.page.replace('{page}', String(page + 1)).replace('{pages}', String(pages));
    lines.push(line('page', text, y0 - 11, { x: RIGHT, align: 'right' }));
  }
  const boxes: Box[] = [];
  roster.forEach((id, i) => {
    const cell = cellOf(i, grid);
    if (cell.page !== page) return;
    const [x, y] = [x0 + cell.column * step, y0 + cell.row * CELL_STEP_Y];
    const here = i === screen.cursor;
    const text = cutText(fighterName(id, ctx), width - 4);
    lines.push(line(`fighter-${i}`, text, y + 3, { x: x + Math.floor(width / 2), color: here ? 'gold' : 'dim' }));
    boxes.push(box(`cell-${i}`, x, y, width, CELL_HEIGHT));
    if (here) boxes.push(box('cursor', x, y, width, CELL_HEIGHT, { color: 'gold', full: false, on: coinLineShows(state, data) }));
  });
  return { view: 'fighter', lines, boxes, cursor: screen.cursor, count };
}

/** The place of the rows of the setup step and of the move list under them. Each choice has the same width. A list of 14 rows fits. */
const SETUP = { top: 50, step: 19, choiceX: 84, choiceStep: 76, listTop: 92 } as const;
/** The last line of a screen with a move list. */
const HELP_Y = 225;

/** Each row shows all its choices, with a frame on the one of now. The move list has the inputs of the mode of now. It leaves no place for the fighter. */
function setup(screen: ScreenOf<'setup'>, ctx: ArcadeContext, info: PageInfo): Parts {
  const { data } = ctx;
  const { setup: words, service: { settings } } = data.words;
  const count = setupCountLeft(screen.ticks, data);
  const choices: Readonly<Record<SetupRow, readonly { text: string; now: boolean }[]>> = {
    mode: INPUT_MODES.map((id) => ({ text: settings.inputMode[id], now: id === screen.inputMode })),
    speed: SPEEDS.map((id) => ({ text: settings.speed[id], now: id === screen.speed })),
  };
  const lines = listHead(words, count, screen.fighterId, ctx);
  const boxes: Box[] = [];
  words.rows.forEach(({ id, label }, i) => {
    const y = SETUP.top + i * SETUP.step;
    const here = i === screen.row;
    const color: Color = here ? 'gold' : 'white';
    if (here) lines.push(line('cursor', '>', y, { x: 12, align: 'left', color }));
    lines.push(line(`row-${id}`, label, y, { x: 24, align: 'left', color }));
    choices[id].forEach(({ text, now }, n) => {
      const x = SETUP.choiceX + n * SETUP.choiceStep;
      lines.push(line(`choice-${id}-${n}`, text, y, { x: x + SETUP.choiceStep / 2, color: now ? color : 'dim' }));
      if (now) boxes.push(box(`choice-${id}`, x + 6, y - 5, SETUP.choiceStep - 12, 17, { color, full: false }));
    });
  });
  lines.push(...fighterMoves(screen, SETUP.listTop, ctx, info), line('help', words.help, HELP_Y, { color: 'dim' }));
  return { lines, boxes, cursor: screen.row, count };
}

/** The page MOVE LIST in a game. The count is the time that the page has left. */
function movesPage(screen: ScreenOf<'playing'>, ctx: ArcadeContext, info: PageInfo): Parts {
  const { moves: words, service: { settings } } = ctx.data.words;
  const count = Math.ceil(screen.listLeft / TICK_HZ);
  return {
    count,
    lines: [
      ...listHead(words, count, screen.fighterId, ctx),
      line('mode', settings.inputMode[screen.inputMode], 48, { x: MARGIN, align: 'left', color: 'dim' }),
      ...fighterMoves(screen, 70, ctx, info),
      line('help', words.help, HELP_Y, { color: 'dim' }),
    ],
  };
}

/** The input mode and the speed of the game stand in this width, to the right of the name of the fighter. */
const CHOICE_WIDTH = 50;

function playing(state: CabinetState, screen: ScreenOf<'playing'>, ctx: ArcadeContext): Parts {
  const { playing: words, service: { settings } } = ctx.data.words;
  const count = secondsLeft(screen, ctx.data);
  const color: Color = count <= LOUD_SECONDS ? 'red' : 'white';
  const left: Look = { x: MARGIN, align: 'left' };
  const right: Look = { x: RIGHT, align: 'right' };
  const lines = [
    line('score-label', words.score, 8, { ...left, color: 'orange' }),
    line('score', String(screen.score), 19, { ...left, size: 2 }),
    line('time-label', words.time, 8, { color: 'orange' }),
    line('time', String(count), 19, { size: 3, color }),
    line('best-label', words.best, 8, { ...right, color: 'orange' }),
    line('best', String(bestOfTable(state)), 19, { ...right, size: 2 }),
    line('fighter', cutText(fighterName(screen.fighterId, ctx), TEXT_WIDTH - CHOICE_WIDTH, 2), 218, { ...left, size: 2, color: 'gold' }),
    line('mode', settings.inputMode[screen.inputMode], 214, right),
    line('speed', settings.speed[screen.speed], 225, right),
  ];
  // Over the heads of two fighters on the floor.
  if (screen.timeUp) lines.push(...bigBlock('time-up', words.timeUp, 52, { color: 'red' }));
  return { view: 'fight', lines, count };
}

// --- the end of a game ------------------------------------------------------------------------------------------

function gameover({ score }: ScreenOf<'gameover'>, { data: { words } }: ArcadeContext): Parts {
  const title = bigBlock('title', words.gameover.title, 72, { color: 'red' });
  const y = belowOf(title) + 28;
  return { lines: [...title, line('score-label', words.gameover.score, y, { color: 'orange' }), line('score', String(score), y + 14, { size: 3 })] };
}

function initials(state: CabinetState, screen: ScreenOf<'initials'>, { data }: ArcadeContext): Parts {
  const { letters, length } = data.initials;
  const words = data.words.initials;
  const lines = [
    line('title', words.title, 22, { size: 2, color: 'gold' }),
    line('rank', `${words.rank} ${screen.rank}`, 54, { x: 64, align: 'left' }),
    line('score', `${words.score} ${screen.score}`, 54, { x: 256, align: 'right' }),
  ];
  const boxes: Box[] = [];
  // The letters that the player took, and the letter under the cursor in the next place.
  for (let i = 0; i < length; i++) {
    const x = MIDDLE + (i - (length - 1) / 2) * 56;
    const here = i === screen.name.length;
    const letter = here ? letters.charAt(screen.letter) : screen.name.charAt(i);
    if (letter !== '') lines.push(line(`place-${i}`, letter, 92, { x, size: 6, color: here ? 'gold' : 'white' }));
    boxes.push({ id: `place-${i}`, x: x - 20, y: 142, width: 40, height: 4, color: here ? 'gold' : 'dim', full: true, on: !here || coinLineShows(state, data) });
  }
  const step = Math.min(11, Math.floor(TEXT_WIDTH / letters.length));
  [...letters].forEach((letter, i) => {
    const x = MIDDLE + Math.round((i - (letters.length - 1) / 2) * step);
    const here = i === screen.letter;
    lines.push(line(`letter-${i}`, letter, 184, { x, color: here ? 'gold' : 'dim' }));
    if (here) boxes.push({ id: 'cursor', x: x - 6, y: 180, width: 12, height: 15, color: 'gold', full: false, on: true });
  });
  return { lines, boxes, cursor: screen.letter };
}
