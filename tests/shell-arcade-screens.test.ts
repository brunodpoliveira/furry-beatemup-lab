// The bold look of the title, the select screen and the end screen (look study, section 5.5 and the rules L17 and R30).
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { checkArcade, createCabinet, rosterOf, type ArcadeData, type CabinetState } from '../src/arcade/index.ts';
import { createGame } from '../src/core/index.ts';
import { makeArcadeContext } from '../src/shell/arcade/cabinet-sounds.ts';
import { hasBoldGlyph } from '../src/shell/arcade/pixel-font.ts';
import { screenModel, type ScreenModel } from '../src/shell/arcade/screen-model.ts';
import {
  BACK_COLORS, backdropDots, CELL_COLORS, FRAME_HEIGHT, FRAME_WIDTH, HERO_IDS, lineArea, MARGIN, rayPart, RAYS, rayTone,
  type BackColor, type Backdrop, type Line,
} from '../src/shell/arcade/screen-parts.ts';
import { loadContext } from './helpers/context.ts';
import { expectOk } from './helpers/same.ts';

const core = loadContext();
const raw = JSON.parse(readFileSync('content/arcade.json', 'utf8')) as ArcadeData;
const roster = rosterOf({ data: raw, core });

/** One screen, with other words for the title. */
function show(screen: CabinetState['screen'], words: Partial<ArcadeData['words']> = {}): ScreenModel {
  const ctx = makeArcadeContext({ ...raw, words: { ...raw.words, ...words } }, core);
  return screenModel({ ...createCabinet(ctx), screen }, ctx);
}
const title = (text = raw.words.title, ticks = 0): ScreenModel => show({ phase: 'attract', page: 'title', ticks, fight: null }, { title: text });
const end = (score: number, ticks = 0): ScreenModel => show({ phase: 'gameover', ticks, fighterId: 'fox', score, rank: 0 });
const select = (cursor: number, ticks = 0): ScreenModel =>
  show({ phase: 'select', ticks, cursor, fight: createGame({ seed: 1, playerFighter: roster[cursor] ?? '', dummyFighter: 'dummy' }, core) });

const titleLines = ({ lines }: ScreenModel): Line[] => lines.filter((l) => l.id.startsWith('title'));
function backdropOf({ backdrop }: ScreenModel): Backdrop {
  if (!backdrop) throw new Error('the screen has no backdrop');
  return backdrop;
}
const colorAt = (dots: readonly (BackColor | null)[], x: number, y: number): BackColor | null | undefined => dots[y * FRAME_WIDTH + x];

/** A text out of the picture or over another text. */
function problems({ lines }: ScreenModel): string[] {
  const areas = lines.map((l) => ({ id: l.id, ...lineArea(l) }));
  return areas.flatMap((a, i) => [
    ...(a.x0 < MARGIN || a.y0 < MARGIN || a.x1 > FRAME_WIDTH - MARGIN || a.y1 > FRAME_HEIGHT - MARGIN ? [`${a.id} is out of the picture`] : []),
    ...areas.slice(i + 1).filter((b) => a.x0 <= b.x1 && b.x0 <= a.x1 && a.y0 <= b.y1 && b.y0 <= a.y1).map((b) => `${a.id} is over ${b.id}`),
  ]);
}

describe('the title', () => {
  const lengths = Array.from({ length: 11 }, (_, i) => i + 4);

  it.each([1, 2, 3])('with %i words fits with 4 to 14 letters in a line, and it is larger than the subtitle', (count) => {
    for (const letters of lengths) {
      const text = Array<string>(count).fill('M'.repeat(letters)).join(' ');
      expect(checkArcade({ ...raw, words: { ...raw.words, title: text } }, core.content).problems).toEqual([]);
      const model = title(text);
      const lines = titleLines(model);
      expect(lines.map((l) => l.text).join(' ')).toBe(text);
      expect(lines.length).toBeLessThanOrEqual(3);
      for (const l of lines) {
        const { x0, x1 } = lineArea(l);
        expect(l).toMatchObject({ bold: true, size: letters <= 9 ? 3 : 2 });
        expect(x1 - x0).toBeLessThanOrEqual(280);
      }
      expect(problems(model), text).toEqual([]);
    }
  });

  it('puts two short words in one line, and breaks a line only at a space', () => {
    expect(titleLines(title('IRON FUR')).map((l) => l.text)).toEqual(['IRON FUR']);
    expect(titleLines(title('FUR & IRON')).map((l) => l.text)).toEqual(['FUR &', 'IRON']);
  });

  it('comes from content/arcade.json, with a bold glyph for each character', () => {
    expect([raw.words.title, raw.words.subtitle]).toEqual(['FUR & IRON', 'REPRISAL']);
    for (const text of [raw.words.title, raw.words.gameover.title, raw.words.select.title]) expect([...text].every(hasBoldGlyph), text).toBe(true);
  });
});

describe('the title picture', () => {
  const backdrop = backdropOf(title());
  const dots = backdropDots(backdrop);

  it('has the four dark shapes, and each one shows more than 1500 dots over the earth', () => {
    expect(HERO_IDS).toEqual(['hero-quadruped', 'hero-biped', 'hero-slime', 'hero-tentacle']);
    for (const id of HERO_IDS) {
      const shape = backdrop.shapes.find((s) => s.id === id);
      expect(shape?.color, id).toBe('hero');
      const own = backdropDots({ shapes: shape ? [shape] : [] });
      const seen = own.filter((color, dot) => color === 'hero' && dots[dot] === 'hero').length;
      expect(seen, id).toBeGreaterThan(1500);
    }
  });

  it('has the rays at the top, the city and the cathedral behind the four, and the earth along the low edge', () => {
    const colors = new Set(dots);
    for (const color of ['cityLight', 'cityShade', 'cityFar', 'window', 'glassBlue', 'glassRose', 'fire', 'earthLight', 'earth'] as const) expect(colors.has(color), color).toBe(true);
    expect(colorAt(dots, MARGIN, 0)).toBeNull();
    for (let x = 0; x < FRAME_WIDTH; x++) expect(colorAt(dots, x, FRAME_HEIGHT - 1)).toBe('earthDeep');
  });

  it('leaves the subtitle free: no dark shape is behind its letters', () => {
    const subtitle = title().lines.find((l) => l.id === 'subtitle');
    if (!subtitle) throw new Error('no subtitle');
    const { x0, y0, x1, y1 } = lineArea(subtitle);
    for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) expect(colorAt(dots, x, y)).toBe('panel');
  });
});

describe('the other backdrops', () => {
  it('the end has the city and the earth with nobody there, and each score fits', () => {
    const ids = backdropOf(end(0)).shapes.map((s) => s.id);
    expect(ids).toEqual(expect.arrayContaining(['towers-light', 'earth', 'band']));
    expect(ids.filter((id) => HERO_IDS.includes(id))).toEqual([]);
    for (const score of [0, 40_000, 9_999_999]) expect(problems(end(score))).toEqual([]);
  });

  it('the select screen shows the fight in the middle, and a panel is behind each text of the head', () => {
    roster.forEach((id, cursor) => {
      const model = select(cursor);
      expect(problems(model), id).toEqual([]);
      const dots = backdropDots(backdropOf(model));
      for (let y = 80; y < 180; y++) for (let x = 0; x < FRAME_WIDTH; x += 8) expectOk(colorAt(dots, x, y) === 'clear', () => `${id} ${x} ${y}: ${colorAt(dots, x, y)}`);
      for (const line of model.lines.filter((l) => !l.id.startsWith('fighter-'))) {
        const { x0, y0, x1, y1 } = lineArea(line);
        for (const [x, y] of [[x0, y0], [x1 - 1, y0], [x0, y1 - 1], [x1 - 1, y1 - 1]] as const) expect(colorAt(dots, x, y), `${id} ${line.id}`).toBeNull();
      }
    });
  });

  it('only the select screen has a hole in the page color, and the screens with no backdrop have none', () => {
    for (const model of [title(), end(0)]) expect(backdropDots(backdropOf(model))).not.toContain('clear');
    expect(show({ phase: 'attract', page: 'scores', ticks: 0, fight: null }).backdrop).toBeNull();
  });

  it('gives the same shapes on each tick, so the page draws them one time', () => {
    expect(backdropOf(title(undefined, 90))).toEqual(backdropOf(title()));
    expect([title(undefined, 90), end(0, 90), select(0, 90)].map((m) => m.motion.scroll)).toEqual([90, 90, 90]);
  });

  it('has no grey and no black color, and the style sheet has the colors of the cells', () => {
    for (const [name, color] of Object.entries(BACK_COLORS)) {
      const channels = [color >> 16, (color >> 8) & 255, color & 255];
      if (name !== 'clear') expect(Math.max(...channels) - Math.min(...channels), name).toBeGreaterThan(24);
    }
    const page = readFileSync('arcade.html', 'utf8');
    for (const color of [...CELL_COLORS, 'church']) expect(page).toContain(`.c-${color} {`);
  });
});

describe('the rays and the flash limit (rule L17)', () => {
  const slots = RAYS.widths.reduce((sum, [wide]) => sum + wide, 0);
  /** The ticks of a full turn. The longest of the three screens is much shorter. */
  const TURN = Math.ceil(slots / RAYS.turn);
  /** The ticks where a point has another tone than on the tick before. */
  function changesOf(part: number, ticks: number): number[] {
    return Array.from({ length: ticks }, (_, i) => i + 1).filter((tick) => rayTone(part, tick) !== rayTone(part, tick - 1));
  }

  it('changes the tone of one point at most 3 times in 60 ticks, in each second of a full turn', () => {
    // Each other point goes through the same tones at another time, because the rays only turn.
    for (const part of [rayPart(backdropOf(title()).center, 40, 20), 0, 0.37]) {
      const changes = changesOf(part, TURN + 60);
      changes.forEach((tick, i) => {
        // From a change, the third change after it is in another second.
        const fourth = changes[i + 3];
        if (fourth !== undefined) expect(fourth - tick).toBeGreaterThan(60);
      });
    }
  });

  it('turns: a point sees each of the three tones', () => {
    expect(new Set(Array.from({ length: TURN }, (_, tick) => rayTone(0.2, tick)))).toEqual(new Set([0, 1, 2]));
  });

  it('changes on each second tick only, and starts again at the end of the circle', () => {
    expect(changesOf(0.2, TURN).every((tick) => tick % 2 === 0)).toBe(true);
    expect(rayTone(1, 0)).toBe(rayTone(0, 0));
    expect(rayTone(0.999999, TURN * 9)).toBeGreaterThanOrEqual(0);
  });
});
