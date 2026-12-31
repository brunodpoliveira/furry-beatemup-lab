// What each screen of the cabinet shows, as a plain record (docs/ARCADE.md, section 3). `screens.ts` draws it.
// Pure: each blink and each motion comes from the tick. All words come from content/arcade.json and from the names of the fighters.
// The picture is 320 x 240 dots. x goes right and y goes down. A test checks that no text leaves the picture or covers another text.

import {
  bestOfTable, cellOf, coinLine, coinLineShows, countLeft, effectiveContext, INPUT_MODES, layoutOf, pageCount, rosterOf, secondsLeft,
  setupCountLeft, SPEEDS,
  type ArcadeContext, type AttractPage, type CabinetState, type Phase, type ScreenOf, type SetupRow, type StoredRecord,
} from '../../arcade/index.ts';
import { clamp, massStep, PLAYER, TICK_HZ, type FighterState, type GameEvent, type GameState } from '../../core/index.ts';
import { LOUD_COUNTS, LOUD_SECONDS } from './cabinet-sounds.ts';
import { controlsPage } from './controls-model.ts';
import { listLines, listRows } from './moves-model.ts';
import { boldTextWidth, GLYPH_HEIGHT, textWidth } from './pixel-font.ts';
import {
  BAR_FRAME, belowOf, bigBlock, block, boldBlock, box, cutBoldText, cutText, endBackdrop, FRAME_HEIGHT, FRAME_WIDTH, LAST_LINE_Y, LIFE_BAR,
  lifeBar, line, lineArea, MARGIN, METER_BAR, meterBar, MIDDLE, selectBackdrop, TEXT_WIDTH, titleBackdrop,
  type Backdrop, type BoldPlace, type Box, type Color, type Line, type Look, type PageInfo,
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
  /** The rays and the flat shapes behind the texts. `motion.scroll` turns the rays. Null: none. */
  readonly backdrop: Backdrop | null;
  /** The values that change on each tick. The style sheet reads each one as `--m-<name>`. */
  readonly motion: Readonly<Record<string, number>>;
}

type Parts = Pick<ScreenModel, 'lines'> & Partial<ScreenModel>;

/** The page info of a caller with no page: one pixel for each dot, no controller, and the layout of the settings. */
function noPage(state: CabinetState, ctx: ArcadeContext): PageInfo {
  return { width: FRAME_WIDTH, height: FRAME_HEIGHT, pad: false, layout: layoutOf(state, ctx) };
}

/** `context` is the one of the cabinet step. The settings of the state go into its data here. `hits` is the memory of the fight of now. */
export function screenModel(
  state: CabinetState, context: ArcadeContext, info: PageInfo = noPage(state, context), hits: HitMemory = NO_HITS,
): ScreenModel {
  const ctx = effectiveContext(state, context);
  const make = (name: ScreenName, parts: Parts): ScreenModel => ({
    name, view: 'none', boxes: [], cursor: null, count: null, backdrop: null, motion: {}, ...parts,
  });
  const { screen } = state;
  switch (screen.phase) {
    case 'logo': return make('logo', logo(screen, ctx));
    case 'selftest': return make('selftest', selftest(screen, ctx));
    case 'notice': return make('notice', { lines: notice(ctx) });
    case 'attract': return make(screen.page, attract(state, screen, ctx, info, hits));
    case 'select': return make('select', select(state, screen, ctx));
    case 'setup': return make('setup', setup(screen, ctx, info));
    case 'playing': return screen.list ? make('moves', movesPage(screen, ctx, info)) : make(screen.timeUp ? 'timeup' : 'playing', playing(state, screen, ctx, hits));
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

/** A title has 1 to 3 lines: size 3 with 9 letters or fewer in each line, and size 2 with 14 or fewer. Proposal, not confirmed by Bruno. */
const TITLE_PLACE: BoldPlace = { width: 280, sizes: [3, 2], most: 3 };
/** The title starts at `top`. A title with one line is lower, so its middle is at `middle`. `gap` is the space to the subtitle. */
const TITLE = { top: 10, middle: 52, gap: 8 } as const;

function titlePage(ticks: number, { data: { words } }: ArcadeContext): Parts {
  const at = (y: number): Line[] => boldBlock('title', words.title, y, { color: 'church' }, TITLE_PLACE);
  const title = at(Math.max(TITLE.top, TITLE.middle - Math.floor(belowOf(at(0)) / 2)));
  // The subtitle is always one line, and it is smaller than the title.
  const subtitle = line('subtitle', words.subtitle, belowOf(title) + TITLE.gap, { size: textWidth(words.subtitle) * 2 <= TITLE_PLACE.width ? 2 : 1 });
  return {
    motion: { scroll: ticks }, backdrop: titleBackdrop(subtitle),
    lines: [...title, subtitle, line('maker', `${words.year} ${words.maker}`, 208)],
  };
}

function attract(state: CabinetState, screen: ScreenOf<'attract'>, ctx: ArcadeContext, info: PageInfo, hits: HitMemory): Parts {
  const { data } = ctx;
  const { words } = data;
  /** The last line of each page. */
  const coin = line('coin', coinLine(state, data), LAST_LINE_Y, { color: 'gold', on: coinLineShows(state, data) });
  switch (screen.page) {
    case 'title': {
      const page = titlePage(screen.ticks, ctx);
      return { ...page, lines: [...page.lines, coin] };
    }
    case 'demo': {
      const { lines, boxes } = screen.fight ? fightHud(screen.fight, hits, DEMO_LIFT, ctx) : { lines: [], boxes: [] };
      return { view: 'fight', boxes, lines: [line('demo', words.demo, 10, { x: RIGHT, align: 'right', size: 2, on: coin.on }), ...lines, coin] };
    }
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
const NAME_WIDTH = 232;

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
  const left: Look = { x: MARGIN, align: 'left' };
  const text = cutBoldText(fighterName(fighterId, ctx), NAME_WIDTH);
  const name = line('name', text, 27, { ...left, size: boldTextWidth(text) * 2 <= NAME_WIDTH ? 2 : 1, bold: true });
  return [
    line('title', words.title, 8, { bold: true, color: 'church' }),
    line('count-label', words.count, 26, { x: RIGHT, align: 'right', color }),
    line('count', String(count), 35, { x: RIGHT, align: 'right', size: 2, bold: true, color }),
    name,
    line('style', cutText(styleName(fighterId, ctx), NAME_WIDTH), belowOf([name]) + 3, { ...left, color: 'gold' }),
  ];
}

/** The places in the low head: the name, and the style between the name and the count. */
const LOW_HEAD = { nameY: 26, nameWidth: 176, styleX: 192, styleWidth: 76 } as const;

/** The top of a screen with a move list. It is low, because a long list needs the rest of the picture. `size` is the size of the name. */
function listHead(words: HeadWords, count: number, fighterId: string, size: 1 | 2, ctx: ArcadeContext): Line[] {
  const color: Color = count <= LOUD_COUNTS ? 'red' : 'white';
  const left: Look = { x: MARGIN, align: 'left' };
  return [
    line('title', words.title, 8, { size: 2, color: 'gold' }),
    line('count-label', words.count, 8, { x: RIGHT, align: 'right', color }),
    line('count', String(count), 18, { x: RIGHT, align: 'right', size: 3, color }),
    line('name', cutText(fighterName(fighterId, ctx), LOW_HEAD.nameWidth, size), LOW_HEAD.nameY, { ...left, size }),
    // In the middle of the height of the name.
    line('style', cutText(styleName(fighterId, ctx), LOW_HEAD.styleWidth), LOW_HEAD.nameY + (size - 1) * 4, { ...left, x: LOW_HEAD.styleX, color: 'orange' }),
  ];
}

/** The last line of a screen with a move list. The list ends one dot or more above it. */
const HELP_Y = 225;
const LIST_BOTTOM = HELP_Y - 1;

/** The move list of the fighter of a fight, with the inputs of the mode of this screen. */
function fighterMoves(screen: ScreenOf<'setup' | 'playing'>, top: number, ctx: ArcadeContext, info: PageInfo): Line[] {
  const { fighterId, inputMode, fight } = screen;
  const facing = fight.fighters[PLAYER]?.facing ?? 1;
  return listLines(listRows({ styleId: styleIdOf(fighterId, ctx), inputMode, facing }, info, ctx), top, LIST_BOTTOM);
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
    lines.push(line(`fighter-${i}`, text, y + 3, { x: x + Math.floor(width / 2), color: here ? 'gold' : 'white' }));
    boxes.push(box(`cell-${i}`, x, y, width, CELL_HEIGHT, { color: here ? 'cell-here' : 'cell' }));
    if (here) boxes.push(box('cursor', x, y, width, CELL_HEIGHT, { color: 'gold', full: false, on: coinLineShows(state, data) }));
  });
  const areasOf = (...ids: string[]) => lines.filter((l) => ids.includes(l.id)).map(lineArea);
  const [names, times] = [areasOf('name', 'style'), areasOf('count-label', 'count')];
  const backdrop = selectBackdrop({
    nameRight: Math.max(...names.map((a) => a.x1)), nameBottom: Math.max(...names.map((a) => a.y1)) + 4,
    countLeft: Math.min(...times.map((a) => a.x0)), countBottom: Math.max(...times.map((a) => a.y1)) + 4,
    // The page number is over the grid.
    gridTop: y0 - (pages > 1 ? 11 : 0),
  });
  return { view: 'fighter', lines, boxes, cursor: screen.cursor, count, backdrop, motion: { scroll: screen.ticks } };
}

/** The place of the rows of the setup step and of the move list under them. Each choice has the same width. `LIST_MOST_ROWS` rows fit. */
const SETUP = { top: 38, step: 14, choiceX: 84, choiceStep: 76, frame: 3, listTop: 65 } as const;
/** The place of the mode and of the list on the page MOVE LIST. */
const MOVES_PAGE = { modeY: 48, listTop: 60 } as const;

/** Each row shows all its choices, with a frame on the one of now. The move list has the inputs of the mode of now. It leaves no place for the fighter. */
function setup(screen: ScreenOf<'setup'>, ctx: ArcadeContext, info: PageInfo): Parts {
  const { data } = ctx;
  const { setup: words, service: { settings } } = data.words;
  const count = setupCountLeft(screen.ticks, data);
  const choices: Readonly<Record<SetupRow, readonly { text: string; now: boolean }[]>> = {
    mode: INPUT_MODES.map((id) => ({ text: settings.inputMode[id], now: id === screen.inputMode })),
    speed: SPEEDS.map((id) => ({ text: settings.speed[id], now: id === screen.speed })),
  };
  const lines = listHead(words, count, screen.fighterId, 1, ctx);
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
      if (now) boxes.push(box(`choice-${id}`, x + 6, y - SETUP.frame, SETUP.choiceStep - 12, GLYPH_HEIGHT + 2 * SETUP.frame, { color, full: false }));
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
      ...listHead(words, count, screen.fighterId, 2, ctx),
      line('mode', settings.inputMode[screen.inputMode], MOVES_PAGE.modeY, { x: MARGIN, align: 'left', color: 'dim' }),
      ...fighterMoves(screen, MOVES_PAGE.listTop, ctx, info),
      line('help', words.help, HELP_Y, { color: 'dim' }),
    ],
  };
}

// The bars of a fight: rules L24 to L27 of the look study. Proposal, not confirmed by Bruno.

/** What the state of a fight does not hold. The page keeps it for each fight. */
export interface HitMemory {
  /** The place in `state.fighters` of the enemy that the player hit last, or that hit the player last. Null: no hit yet. */
  readonly enemy: number | null;
  /** The last combo of the player that ended, and its tick. */
  readonly ended: { readonly hits: number; readonly tick: number } | null;
  /** The last change of the step of the mass of the player, and its tick. */
  readonly size: { readonly up: boolean; readonly tick: number } | null;
  /** The last hyper of the player that did not start, because the meter was too low: its cost in points, and the first tick that shows it. */
  readonly short: { readonly cost: number; readonly tick: number } | null;
}
export const NO_HITS: HitMemory = { enemy: null, ended: null, size: null, short: null };

/** The memory after the core events of one tick. A hit on a guard counts too, because it can also take health. */
export function noteHits(memory: HitMemory, events: readonly GameEvent[]): HitMemory {
  let { enemy, ended, size, short } = memory;
  for (const { name, time, detail } of events) {
    if (name === 'hit' || name === 'guarded') enemy = Number(detail.attacker === PLAYER ? detail.target : detail.attacker);
    if (name === 'combo_ended' && detail.target !== PLAYER) ended = { hits: Number(detail.hits), tick: time };
    if (name === 'mass_changed' && detail.fighter === PLAYER && detail.stepFrom !== detail.stepTo) {
      size = { up: Number(detail.stepTo) > Number(detail.stepFrom), tick: time };
    }
    // The state after the events of the tick n has the tick n + 1.
    if (name === 'meter_short' && detail.fighter === PLAYER) short = { cost: Number(detail.cost), tick: time + 1 };
    // Only a hyper has a freeze. This one starts, so the text about the last one is old.
    if (name === 'freeze_started' && detail.fighter === PLAYER) short = null;
  }
  const same = enemy === memory.enemy && ended === memory.ended && size === memory.size && short === memory.short;
  return same ? memory : { enemy, ended, size, short };
}

/** The counter stays for these ticks after the end of a combo, so the player reads the last number. */
export const COUNTER_TICKS = 45;
/** The counter shows from this number of hits. */
const COUNTER_FROM = 2;

/** The hits that the counter shows. 0: no counter. */
function counterHits({ fighters, tick }: GameState, { enemy, ended }: HitMemory): number {
  const now = enemy === null ? 0 : (fighters[enemy]?.combo.hits ?? 0);
  const last = ended && tick - ended.tick < COUNTER_TICKS ? ended.hits : 0;
  const hits = now > 0 ? now : last;
  return hits >= COUNTER_FROM ? hits : 0;
}

/**
 * The places of the bars. The bar of the player is at the top left. The bar of the enemy is one row lower, at the right.
 * `x` and `y` of a bar are the corner of its inside.
 */
const HUD = {
  player: { x: MARGIN + BAR_FRAME, y: MARGIN + BAR_FRAME, nameY: 28 },
  enemy: { x: RIGHT - BAR_FRAME - LIFE_BAR.width, y: 39, nameY: 57 },
  /** The width of the place to the left of the bar of the enemy. */
  leftWidth: 124,
  counterY: 60,
  /** The boxes of the mass are under the name. For a fighter with mass data, the score and the counter are lower by `drop`. */
  mass: { y: 37, height: 8, drop: 9, boxesWidth: 61, boxWidth: 6, textGap: 4 },
  levelY: 202,
  /** The line over the meter: how to open the move list, or what a hyper needs. */
  noteY: 207,
  meter: { x: 41, y: FRAME_HEIGHT - MARGIN - BAR_FRAME - METER_BAR.height },
} as const;
/** In the demo, the meter is higher by this much, because the coin line is under it. */
const DEMO_LIFT = 16;

/** The words SIZE UP and SIZE DOWN show for these ticks. */
export const SIZE_WORD_TICKS = 60;

/** The empty part of the meter is red for these ticks, when the meter is too low for a hyper. The same time as in the training room. */
export const METER_FLASH_TICKS = 20;
/** The text over the meter says for these ticks what the hyper needs. */
export const METER_TEXT_TICKS = 90;

/** The two signs that the meter was too low for a hyper. Proposal, not confirmed by Bruno. */
function meterShort({ short }: HitMemory, tick: number, y: number, ctx: ArcadeContext): { flash: boolean; lines: Line[] } {
  const age = short ? tick - short.tick : METER_TEXT_TICKS;
  if (!short || age >= METER_TEXT_TICKS) return { flash: false, lines: [] };
  const { needsBar, needsBars } = ctx.data.words.playing;
  const bars = short.cost / ctx.core.content.rules.meter.barPoints;
  const text = bars === 1 ? needsBar : needsBars.replace('{bars}', String(bars));
  return { flash: age < METER_FLASH_TICKS, lines: [line('meter-needs', text, y, { x: HUD.meter.x - BAR_FRAME, align: 'left', color: 'red' })] };
}

/** How much lower the score and the counter are, because the boxes of the mass are over them. */
function massDrop({ fighters }: GameState, { core }: ArcadeContext): number {
  return core.fighterById.get(fighters[PLAYER]?.fighterId ?? '')?.mass ? HUD.mass.drop : 0;
}

/**
 * The mass of the player: a place for each point of the maximum, a full box for each point that the fighter has, and a line before the
 * first place of each step. The word beside them is the size. Proposal, not confirmed by Bruno.
 */
function massRow(player: FighterState, tick: number, { size }: HitMemory, ctx: ArcadeContext): { lines: Line[]; boxes: Box[] } {
  const mass = ctx.core.fighterById.get(player.fighterId)?.mass;
  if (!mass) return { lines: [], boxes: [] };
  const { y, height, boxesWidth, boxWidth, textGap } = HUD.mass;
  /** The number of step lines up to the place of a point. A line has one dot, with one dark dot on each side. */
  const linesTo = (i: number): number => mass.steps.filter(({ from }) => from > 0 && from <= i + 1).length;
  const width = clamp(Math.floor((boxesWidth - 1 - 2 * linesTo(mass.max - 1)) / mass.max) - 1, 1, boxWidth);
  const xOf = (i: number): number => MARGIN + 1 + i * (width + 1) + 2 * linesTo(i);
  const end = xOf(mass.max - 1) + width + 1;
  const places = (id: string, count: number, color: Box['color']): Box[] =>
    Array.from({ length: count }, (_, i) => box(`${id}-${i}`, xOf(i), y + 1, width, height - 2, { color }));
  const { size: word, sizeUp, sizeDown } = ctx.data.words.playing;
  const change = size && tick - size.tick < SIZE_WORD_TICKS ? size : null;
  const text = change ? (change.up ? sizeUp : sizeDown) : word.replace('{step}', String(massStep(player, ctx.core)));
  return {
    boxes: [
      box('hud-mass-frame', MARGIN, y, end - MARGIN, height, { color: 'hud-dark' }),
      ...places('hud-mass-empty', mass.max, 'meter-empty'),
      ...places('hud-mass-point', player.mass, 'green'),
      ...mass.steps.flatMap(({ from }, i) => (from > 0 ? [box(`hud-mass-step-${i + 1}`, xOf(from - 1) - 2, y, 1, height, { color: 'hud-light' })] : [])),
    ],
    lines: [line('size', text, y, { x: end + textGap, align: 'left', color: change ? 'gold' : 'white' })],
  };
}

/** The bars, the names, the mass, the level, the text about a short meter and the hit counter. `lift` moves the meter up. */
function fightHud(fight: GameState, memory: HitMemory, lift: number, ctx: ArcadeContext): { lines: Line[]; boxes: Box[] } {
  const { fighterById, content: { rules: { meter } } } = ctx.core;
  const left: Look = { x: MARGIN, align: 'left' };
  const lines: Line[] = [];
  const boxes: Box[] = [];
  const player = fight.fighters[PLAYER];
  if (player) {
    const level = Math.floor(player.meter / meter.barPoints);
    const mass = massRow(player, fight.tick, memory, ctx);
    const short = meterShort(memory, fight.tick, HUD.noteY - lift, ctx);
    boxes.push(
      ...lifeBar('hud-player', HUD.player.x, HUD.player.y, player.health, fighterById.get(player.fighterId)?.health ?? 0),
      ...meterBar('hud-meter', HUD.meter.x, HUD.meter.y - lift, player.meter, meter, short.flash ? 'red' : undefined),
      ...mass.boxes,
    );
    lines.push(
      line('fighter', cutText(fighterName(player.fighterId, ctx), HUD.leftWidth), HUD.player.nameY, { ...left, color: 'gold' }),
      line('level', String(level), HUD.levelY - lift, { ...left, size: 2, bold: true, color: level > 0 ? 'gold' : 'white' }),
      ...mass.lines,
      ...short.lines,
    );
  }
  const enemy = memory.enemy === null ? undefined : fight.fighters[memory.enemy];
  if (enemy) {
    boxes.push(...lifeBar('hud-enemy', HUD.enemy.x, HUD.enemy.y, enemy.health, fighterById.get(enemy.fighterId)?.health ?? 0));
    lines.push(line('enemy', cutText(fighterName(enemy.fighterId, ctx), LIFE_BAR.width), HUD.enemy.nameY, { x: RIGHT, align: 'right' }));
  }
  const hits = counterHits(fight, memory);
  if (hits > 0) {
    const count = line('hits', String(hits), HUD.counterY + massDrop(fight, ctx), { ...left, size: 2, bold: true, color: 'gold' });
    const { x1, y1 } = lineArea(count);
    const word = line('hits-word', ctx.data.words.playing.hits, 0, { x: x1 + 2, align: 'left', bold: true, color: 'orange' });
    // The word stands on the same floor as the digits.
    lines.push(count, { ...word, y: y1 - lineArea(word).y1 });
  }
  return { lines, boxes };
}

function playing(state: CabinetState, screen: ScreenOf<'playing'>, ctx: ArcadeContext, hits: HitMemory): Parts {
  const { playing: words, controls, moves, service: { settings } } = ctx.data.words;
  const count = secondsLeft(screen, ctx.data);
  const color: Color = count <= LOUD_SECONDS ? 'red' : 'white';
  const left: Look = { x: MARGIN, align: 'left' };
  const right: Look = { x: RIGHT, align: 'right' };
  // The best score and the clock stand to the right of the bar of the player. The score is under the name.
  // The labels are gold: orange is weak over the orange sky of the city.
  const best: Look = { x: 187, align: 'left' };
  // At TIME UP the fight stands, so a flash would stay for the whole time.
  const hud = fightHud(screen.fight, screen.timeUp ? { ...hits, short: null } : hits, 0, ctx);
  const drop = massDrop(screen.fight, ctx);
  const lines = [
    line('best-label', words.best, 8, { ...best, color: 'gold' }),
    line('best', String(bestOfTable(state)), 18, best),
    line('time-label', words.time, 8, { x: 255, align: 'right', color: 'gold' }),
    line('time', String(count), 8, { ...right, size: 3, color }),
    line('score-label', words.score, 44 + drop, { ...left, color: 'gold' }),
    line('score', String(screen.score), 40 + drop, { ...left, x: 42, size: 2 }),
    line('mode', settings.inputMode[screen.inputMode], 214, right),
    line('speed', settings.speed[screen.speed], 225, right),
    ...hud.lines,
  ];
  // Under the feet of two fighters on the floor, so it covers no head and no bar.
  if (screen.timeUp) lines.push(...bigBlock('time-up', words.timeUp, 174, { color: 'red' }));
  // START opens the move list only while the list has time left. A request of the lead, not confirmed by Bruno.
  // The text about a short meter takes the place of this line for its time.
  else if (screen.listLeft > 0 && !hud.lines.some(({ id }) => id === 'meter-needs')) {
    lines.push(line('list-help', `${controls.start} - ${moves.title}`, HUD.noteY, { ...left, x: HUD.meter.x - BAR_FRAME }));
  }
  return { view: 'fight', lines, boxes: hud.boxes, count };
}

// --- the end of a game ------------------------------------------------------------------------------------------

function gameover({ score, ticks }: ScreenOf<'gameover'>, { data: { words } }: ArcadeContext): Parts {
  const title = boldBlock('title', words.gameover.title, 44, { color: 'church' }, TITLE_PLACE);
  const label = line('score-label', words.gameover.score, belowOf(title) + 22, { size: 2, color: 'gold' });
  return {
    motion: { scroll: ticks }, backdrop: endBackdrop(title),
    lines: [...title, label, line('score', String(score), belowOf([label]) + 6, { size: 3, bold: true })],
  };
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
