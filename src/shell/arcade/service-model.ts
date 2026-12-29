// The screens of the service menu, as plain records (docs/ARCADE.md, sections 8 and 17). Pure.
// COIN MODE, SOUND TEST and CLEAR DATA act on their row, so their screen stands next to the list. The other rows open a page.

import {
  cellOf, LAYOUT_INPUTS, layoutOf, pageCount, playTime, ROW_SETTINGS,
  type ArcadeContext, type ArcadeData, type CabinetState, type LayoutInput, type ScreenOf, type ServicePage, type ServiceRow, type SettingRow,
} from '../../arcade/index.ts';
import { TICK_HZ } from '../../core/index.ts';
import { inputTest, keyName, type Shapes } from './controls-model.ts';
import { textWidth } from './pixel-font.ts';
import {
  BAR_COLORS, box, cutText, FRAME_HEIGHT, FRAME_WIDTH, LAST_LINE_Y, line, lineArea, MARGIN, type Box, type Color, type Line, type PageInfo,
} from './screen-parts.ts';

type ServiceScreen = ScreenOf<'service'>;

/** The panel to the right of the list. */
const PANEL = { x: 112, y: 48, width: 200, height: 168 } as const;
const PANEL_MIDDLE = PANEL.x + PANEL.width / 2;

export function serviceScreen(state: CabinetState, screen: ServiceScreen, ctx: ArcadeContext, info: PageInfo): Shapes & { readonly cursor: number | null } {
  const { data } = ctx;
  const { rows, title, help, back } = data.words.service;
  if (screen.open === 'game-settings') return { boxes: [], lines: gameSettings(screen, ctx), cursor: screen.row };
  if (screen.open === 'controls') return { boxes: [], lines: remapPage(state, screen, ctx), cursor: screen.row };
  if (screen.open) {
    const label = rows.find((row) => row.id === screen.open)?.label ?? title;
    return { ...openPage(screen.open, label, line('back', back, LAST_LINE_Y, { color: 'dim' }), state, data, info), cursor: null };
  }
  const lines = [line('title', title, 18, { size: 2, color: 'gold' })];
  rows.forEach((row, i) => {
    const here = i === screen.cursor;
    const y = 52 + i * 19;
    if (here) lines.push(line('cursor', '>', y, { x: 12, align: 'left', color: 'gold' }));
    lines.push(line(`row-${row.id}`, row.label, y, { x: 24, align: 'left', color: here ? 'gold' : 'white' }));
  });
  const panel = panelLines(rows[screen.cursor]?.id, state, screen, ctx);
  return {
    lines: [...lines, ...panel, line('help', help, LAST_LINE_Y, { color: 'dim' })],
    boxes: panel.length > 0 ? [box('panel', PANEL.x, PANEL.y, PANEL.width, PANEL.height, { full: false })] : [],
    cursor: screen.cursor,
  };
}

// --- the rows that act ------------------------------------------------------------------------------------------

function panelLines(row: ServiceRow | undefined, state: CabinetState, screen: ServiceScreen, ctx: ArcadeContext): Line[] {
  switch (row) {
    case 'coin-mode': return coinModes(state, ctx.data);
    case 'sound-test': return soundList(screen, ctx);
    case 'clear-data': return clearData(screen, ctx.data);
    default: return [];
  }
}

/** The coin modes. The mode of now has a mark. */
function coinModes({ record }: CabinetState, { coins }: ArcadeData): Line[] {
  return coins.modes.flatMap(({ id, label }, i) => {
    const y = 96 + i * 28;
    const now = id === record.coinMode;
    const text = line(`mode-${id}`, label, y, { x: 146, align: 'left', color: now ? 'gold' : 'white' });
    return now ? [line('mode-now', '>', y, { x: 130, align: 'left', color: 'gold' }), text] : [text];
  });
}

/** The place of the list of the sound test in the panel. The page number stands under it. */
const LIST = { left: 120, right: 308, top: 75, bottom: 201 } as const;
const LIST_WIDTH = LIST.right - LIST.left;
const ROW_MAX_STEP = 10;
/** The space between two columns, and between a number and its name. */
const COLUMN_GAP = 4;
const NUMBER_GAP = 7;

/**
 * One page of the sounds, each with its number. The list goes down a column, then to the next column, then to the next page.
 * The last sound that played is the cursor: its page shows, and its name stands large over the list.
 */
function soundList({ sound }: ServiceScreen, { sounds, data }: ArcadeContext): Line[] {
  const words = data.words.service;
  const { columns, rows } = data.soundTest;
  const index = sound === null ? -1 : sounds.indexOf(sound);
  const head = sound === null ? words.noSound : `${index + 1} ${sound.toUpperCase()}`;
  const size = cutText(head, LIST_WIDTH, 2) === head ? 2 : 1;
  const lines = [line('sound', cutText(head, LIST_WIDTH, size), 55, { x: PANEL_MIDDLE, size, color: sound === null ? 'white' : 'gold' })];

  // `cellOf` goes along the rows. This list goes down the columns, so the two change places.
  const grid = { columns: rows, rows: columns };
  const { page } = cellOf(Math.max(index, 0), grid);
  const pages = pageCount(sounds.length, grid);
  const stepX = Math.floor((LIST_WIDTH + COLUMN_GAP) / columns);
  const stepY = Math.min(ROW_MAX_STEP, Math.floor((LIST.bottom - LIST.top) / rows));
  // Two digits at least, so a short list has the same places.
  const numberWidth = textWidth(String(Math.max(sounds.length, 10)));
  const nameWidth = stepX - COLUMN_GAP - numberWidth - NUMBER_GAP;
  sounds.forEach((name, i) => {
    const cell = cellOf(i, grid);
    if (cell.page !== page) return;
    const [x, y] = [LIST.left + cell.row * stepX + numberWidth, LIST.top + cell.column * stepY];
    const color: Color = i === index ? 'gold' : 'dim';
    lines.push(
      line(`sound-number-${i}`, String(i + 1), y, { x, align: 'right', color }),
      line(`sound-name-${i}`, cutText(name.toUpperCase(), nameWidth), y, { x: x + NUMBER_GAP, align: 'left', color }),
    );
  });
  if (pages > 1) {
    const text = words.page.replace('{page}', String(page + 1)).replace('{pages}', String(pages));
    lines.push(line('page', text, 205, { x: LIST.right, align: 'right' }));
  }
  return lines;
}

function clearData({ clear }: ServiceScreen, { words: { service } }: ArcadeData): Line[] {
  const x = PANEL_MIDDLE;
  const what = line('clears', service.clears, 88, { x });
  switch (clear) {
    case 'idle': return [what];
    case 'confirm': return [what, line('confirm', service.confirm, 116, { x, size: 2, color: 'red' }), line('again', service.again, 146, { x })];
    case 'cleared': return [what, line('cleared', service.cleared, 116, { x, size: 3, color: 'green' })];
  }
}

// --- the pages --------------------------------------------------------------------------------------------------

function openPage(page: Exclude<ServicePage, 'game-settings' | 'controls'>, label: string, back: Line, state: CabinetState, data: ArcadeData, info: PageInfo): Shapes {
  const title = line('title', label, 18, { size: 2, color: 'gold' });
  switch (page) {
    case 'bookkeeping': return { boxes: [], lines: [title, ...bookkeeping(state, data), back] };
    case 'input-test': {
      const { lines, boxes } = inputTest(state.held, data);
      return { boxes, lines: [title, ...lines, back] };
    }
    case 'screen-test': return screenTest([title, back], data, info);
  }
}

/** The left end of the values of GAME SETTINGS and of CONTROLS. */
const VALUE_X = 144;
/** The place of the rows of GAME SETTINGS. */
const SETTINGS_LIST = { top: 46, step: 12 } as const;

/** Each row with its value of now. The value is dim when a URL option gave it, because no press changes it. */
function gameSettings(screen: ServiceScreen, ctx: ArcadeContext): Line[] {
  const { rows, settings } = ctx.data.words.service;
  const title = rows.find((row) => row.id === 'game-settings')?.label ?? '';
  const lines = [line('title', title, 18, { size: 2, color: 'gold' })];
  settings.rows.forEach(({ id, label }, i) => {
    const y = SETTINGS_LIST.top + i * SETTINGS_LIST.step;
    const here = i === screen.row;
    const color: Color = here ? 'gold' : 'white';
    const locked = id !== 'factory-settings' && ctx.locked.includes(ROW_SETTINGS[id].key);
    if (here) lines.push(line('cursor', '>', y, { x: 12, align: 'left', color }));
    lines.push(line(`row-${id}`, label, y, { x: 24, align: 'left', color }));
    const value = cutText(settingText(id, screen, ctx), FRAME_WIDTH - MARGIN - VALUE_X);
    if (value !== '') lines.push(line(`value-${id}`, value, y, { x: VALUE_X, align: 'left', color: locked ? 'dim' : color }));
  });
  return [...lines, line('back', settings.help, LAST_LINE_Y, { color: 'dim' })];
}

/** The value of a row as a text. The data of the context has the settings of the player. */
function settingText(row: SettingRow, { clear }: ServiceScreen, { data: { play, game, look, words }, core }: ArcadeContext): string {
  const { settings, cleared } = words.service;
  switch (row) {
    case 'input-mode': return settings.inputMode[play.inputMode];
    case 'game-speed': return settings.speed[play.speed];
    case 'mode-select': return play.setup ? settings.setup.on : settings.setup.off;
    case 'turbo-ticks': return String(play.speeds.turbo);
    case 'turbo2-ticks': return String(play.speeds.turbo2);
    case 'game-time': return settings.time.replace('{seconds}', String(Math.ceil(game.ticks / TICK_HZ)));
    case 'opponent': return (core.fighterById.get(game.opponent)?.name ?? game.opponent).toUpperCase();
    case 'opponent-action': return settings.opponentMode[game.opponentMode];
    case 'meter-at-start': return settings.meter.replace('{bars}', String(game.meterBars)).replace('{most}', String(core.content.rules.meter.bars));
    case 'meter-mode': return settings.meterMode[game.meterMode];
    case 'dot-size': return String(look.dot);
    case 'poses-on-twos': return look.twos ? settings.look.on : settings.look.off;
    case 'large-flashes': return look.flashes ? settings.look.on : settings.look.off;
    case 'factory-settings': return clear === 'idle' ? '' : clear === 'confirm' ? settings.again : cleared;
  }
}

/** The place of the rows of CONTROLS. With more inputs, two rows are nearer to each other. */
const REMAP = { top: 44, bottom: 212, maxStep: 14, promptX: 200 } as const;

/** The layout and the key of each input. The row that waits for a key says so. The keys are those of the keyboard, also while a controller plays. */
function remapPage(state: CabinetState, screen: ServiceScreen, ctx: ArcadeContext): Line[] {
  const { words } = ctx.data;
  const { rows: menu, remap: text } = words.service;
  const names: Readonly<Record<LayoutInput, string>> = { ...text.stick, ...words.controls.buttons };
  const layout = layoutOf(state, ctx);
  const rows = [
    { id: 'layout', label: text.layout, value: text.layouts[state.settings.keys.layout ?? ctx.keys.defaultLayout] },
    ...LAYOUT_INPUTS.map((input) => ({ id: input, label: names[input], value: keyName(input, layout) })),
  ];
  const lines = [line('title', menu.find((row) => row.id === 'controls')?.label ?? '', 18, { size: 2, color: 'gold' })];
  const step = Math.min(REMAP.maxStep, Math.floor((REMAP.bottom - REMAP.top) / rows.length));
  rows.forEach(({ id, label, value }, i) => {
    const y = REMAP.top + i * step;
    const here = i === screen.row;
    const look = { align: 'left', color: here ? 'gold' : 'white' } as const;
    if (here) lines.push(line('cursor', '>', y, { ...look, x: 12 }));
    lines.push(line(`row-${id}`, label, y, { ...look, x: 24 }), line(`value-${id}`, value, y, { ...look, x: VALUE_X }));
    if (!here || screen.remap === 'idle') return;
    const refused = screen.remap === 'refused';
    lines.push(line('prompt', refused ? text.refused : text.wait, y, { x: REMAP.promptX, align: 'left', color: refused ? 'red' : 'green' }));
  });
  return [...lines, line('back', screen.remap === 'idle' ? text.help : text.stop, LAST_LINE_Y, { color: 'dim' })];
}

function bookkeeping({ record: { counts } }: CabinetState, { words }: ArcadeData): Line[] {
  const names = words.service.counts;
  return (Object.keys(names) as (keyof typeof names)[]).flatMap((key, i) => {
    const y = 60 + i * 26;
    const value = key === 'playTicks' ? playTime(counts[key]) : String(counts[key]);
    return [
      line(`count-${key}`, names[key], y, { x: 24, align: 'left', size: 2 }),
      line(`value-${key}`, value, y, { x: 296, align: 'right', size: 2, color: 'gold' }),
    ];
  });
}

const GRID = 40;

/** Eight full colours, and a grid of square cells. The outer lines of the grid are the outer dots of the frame. */
function screenTest(lines: readonly Line[], { words }: ArcadeData, { width, height }: PageInfo): Shapes {
  const boxes: Box[] = BAR_COLORS.map((color, i) => box(color, (i * FRAME_WIDTH) / BAR_COLORS.length, GRID, FRAME_WIDTH / BAR_COLORS.length, 3 * GRID, { color }));
  for (let x = 0; x <= FRAME_WIDTH; x += GRID) boxes.push(box(`grid-x-${x}`, Math.min(x, FRAME_WIDTH - 1), 0, 1, FRAME_HEIGHT));
  for (let y = 0; y <= FRAME_HEIGHT; y += GRID) boxes.push(box(`grid-y-${y}`, 0, Math.min(y, FRAME_HEIGHT - 1), FRAME_WIDTH, 1));
  const size = line('frame', words.service.frame.replace('{width}', String(width)).replace('{height}', String(height)), 173, { size: 2 });
  const all = [...lines, size];
  // A black plate under each text, so no line of the grid goes through a letter.
  for (const text of all) {
    const { x0, y0, x1, y1 } = lineArea(text);
    boxes.push(box(`plate-${text.id}`, x0 - 4, y0 - 4, x1 - x0 + 8, y1 - y0 + 8, { color: 'bar-black' }));
  }
  return { boxes, lines: all };
}
