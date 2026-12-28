// The screens of the service menu, as plain records (docs/ARCADE.md, sections 8 and 17). Pure.
// COIN MODE, SOUND TEST and CLEAR DATA act on their row, so their screen stands next to the list. The other rows open a page.

import { playTime, type ArcadeData, type CabinetState, type ScreenOf, type ServicePage, type ServiceRow } from '../../arcade/index.ts';
import { inputTest, type Shapes } from './controls-model.ts';
import {
  BAR_COLORS, box, FRAME_HEIGHT, FRAME_WIDTH, LAST_LINE_Y, line, lineArea, type Box, type Color, type Line, type PageInfo,
} from './screen-parts.ts';

type ServiceScreen = ScreenOf<'service'>;

/** The panel to the right of the list. */
const PANEL = { x: 112, y: 48, width: 200, height: 168 } as const;
const PANEL_MIDDLE = PANEL.x + PANEL.width / 2;

export function serviceScreen(state: CabinetState, screen: ServiceScreen, data: ArcadeData, info: PageInfo): Shapes & { readonly cursor: number | null } {
  const { rows, title, help, back } = data.words.service;
  if (screen.open) {
    const label = rows.find((row) => row.id === screen.open)?.label ?? title;
    return { ...openPage(screen.open, label, line('back', back, LAST_LINE_Y, { color: 'dim' }), state, data, info), cursor: null };
  }
  const lines = [line('title', title, 18, { size: 2, color: 'gold' })];
  rows.forEach((row, i) => {
    const here = i === screen.cursor;
    const y = 60 + i * 20;
    if (here) lines.push(line('cursor', '>', y, { x: 12, align: 'left', color: 'gold' }));
    lines.push(line(`row-${row.id}`, row.label, y, { x: 24, align: 'left', color: here ? 'gold' : 'white' }));
  });
  const panel = panelLines(rows[screen.cursor]?.id, state, screen, data);
  return {
    lines: [...lines, ...panel, line('help', help, LAST_LINE_Y, { color: 'dim' })],
    boxes: panel.length > 0 ? [box('panel', PANEL.x, PANEL.y, PANEL.width, PANEL.height, { full: false })] : [],
    cursor: screen.cursor,
  };
}

// --- the rows that act ------------------------------------------------------------------------------------------

function panelLines(row: ServiceRow | undefined, state: CabinetState, screen: ServiceScreen, data: ArcadeData): Line[] {
  switch (row) {
    case 'coin-mode': return coinModes(state, data);
    case 'sound-test': return soundList(screen, data);
    case 'clear-data': return clearData(screen, data);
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

/** The sounds in two columns, each with its number. The last one that played stands large over them. */
function soundList({ sound }: ServiceScreen, { sounds, words }: ArcadeData): Line[] {
  const index = sound === null ? -1 : sounds.indexOf(sound);
  const head = sound === null
    ? line('sound', words.service.noSound, 58, { x: PANEL_MIDDLE, size: 2 })
    : line('sound', `${index + 1} ${sound.toUpperCase()}`, 58, { x: PANEL_MIDDLE, size: 2, color: 'gold' });
  const perColumn = Math.ceil(sounds.length / 2);
  return [head, ...sounds.flatMap((name, i) => {
    const x = 120 + Math.floor(i / perColumn) * 98;
    const y = 80 + (i % perColumn) * 10;
    const color: Color = i === index ? 'gold' : 'dim';
    return [
      line(`sound-number-${i}`, String(i + 1), y, { x: x + 11, align: 'right', color }),
      line(`sound-name-${i}`, name.toUpperCase(), y, { x: x + 18, align: 'left', color }),
    ];
  })];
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

function openPage(page: ServicePage, label: string, back: Line, state: CabinetState, data: ArcadeData, info: PageInfo): Shapes {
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
