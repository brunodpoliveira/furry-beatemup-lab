// The service menu on the screen, the how to play page and the controller buttons of the cabinet, with no browser.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  checkArcade, createCabinet, effectiveData, EMPTY_SETTINGS, firstRecord, LAYOUT_INPUTS, playTime, ROW_SETTINGS, stepCabinet, withChoice,
  type ArcadeContext, type ArcadeData, type CabinetEvent, type CabinetInput, type CabinetState, type ServiceRow, type SettingsRules, type StoredRecord,
} from '../src/arcade/index.ts';
import { BUTTONS } from '../src/content/schema.ts';
import { CABINET_SOUNDS, cabinetSounds, makeArcadeContext } from '../src/shell/arcade/cabinet-sounds.ts';
import { keyName, padName } from '../src/shell/arcade/controls-model.ts';
import { cabinetInput } from '../src/shell/arcade/keys.ts';
import { createCabinetPad, padPressed } from '../src/shell/arcade/pad.ts';
import { hasGlyph } from '../src/shell/arcade/pixel-font.ts';
import { screenModel, type ScreenModel } from '../src/shell/arcade/screen-model.ts';
import { BAR_COLORS, FRAME_HEIGHT, FRAME_WIDTH, lineArea, MARGIN, type Box, type PageInfo } from '../src/shell/arcade/screen-parts.ts';
import type { PadSource } from '../src/shell/gamepad.ts';
import { buttonBit, KEYMAP, LAYOUTS, type KeyLayout, type PresetId } from '../src/shell/input.ts';
import { createSettingsStore, type SettingsStore } from '../src/shell/settings-store.ts';
import { SOUND_NAMES } from '../src/shell/sound-cues.ts';
import { loadContext } from './helpers/context.ts';

const core = loadContext();
const checked = checkArcade(JSON.parse(readFileSync('content/arcade.json', 'utf8')), core.content);
if (!checked.value) throw new Error(checked.problems.join('\n'));
const data: ArcadeData = checked.value;
const ctx = makeArcadeContext(data, core);
const ROWS = data.words.service.rows.map((r) => r.id);

type Input = Partial<CabinetInput>;
const NOTHING: CabinetInput = { x: 0, z: 0, buttons: 0, start: false, coin: false, service: false, demo: [], key: null };
const TAKE: Input = { buttons: buttonBit('lp') };
const SERVICE: Input = { service: true };
const DOWN: Input = { z: 1 };
const UP: Input = { z: -1 };

/** The service menu, with the cursor on one row. */
class Menu {
  state: CabinetState;
  info: PageInfo = { width: 960, height: 720, pad: false, layout: KEYMAP };
  readonly events: CabinetEvent[] = [];
  readonly sounds: string[] = [];
  readonly on: ArcadeContext;

  constructor(row: ServiceRow = 'coin-mode', record: StoredRecord | null = null, on = ctx) {
    this.on = on;
    this.state = createCabinet(on, record);
    this.tap({ start: true }, SERVICE, ...Array<Input>(ROWS.indexOf(row)).fill(DOWN));
    expect(this.state.screen).toMatchObject({ phase: 'service', cursor: ROWS.indexOf(row) });
    this.events.length = 0;
    this.sounds.length = 0;
  }

  hold(input: Input): this {
    const step = stepCabinet(this.state, { ...NOTHING, ...input }, this.on);
    this.state = step.state;
    this.events.push(...step.events);
    this.sounds.push(...cabinetSounds(step.events, step.state, this.on));
    return this;
  }

  tap(...inputs: Input[]): this {
    for (const input of inputs) this.hold(input).hold({});
    return this;
  }

  get model(): ScreenModel {
    return screenModel(this.state, this.on, this.info);
  }

  text(id: string): string | undefined {
    return this.model.lines.find((l) => l.id === id)?.text;
  }

  get tested(): string[] {
    return this.events.flatMap((e) => (e.name === 'sound_test' ? [e.detail.name] : []));
  }
}

const boxOf = (model: ScreenModel, id: string): Box => {
  const found = model.boxes.find((b) => b.id === id);
  if (!found) throw new Error(`no box "${id}"`);
  return found;
};
const litOf = (model: ScreenModel): string[] => model.boxes.filter((b) => b.color === 'orange').map((b) => b.id).toSorted();
const goldOf = (model: ScreenModel, prefix: string): string[] => model.lines.filter((l) => l.id.startsWith(prefix) && l.color === 'gold').map((l) => l.text);

const used: StoredRecord = {
  ...firstRecord(data), coinMode: 'two',
  counts: { coinsIn: 12, creditsUsed: 6, gamesStarted: 9, gamesFinished: 8, playTicks: (3600 + 2 * 60 + 3) * 60 + 59, bestScore: 1_234_567 },
};

describe('the top level', () => {
  it('shows the nine rows in the order of the design, with the cursor on the first one', () => {
    const { model } = new Menu();
    expect(model.lines.filter((l) => l.id.startsWith('row-')).map((l) => l.text))
      .toEqual(['COIN MODE', 'GAME SETTINGS', 'CONTROLS', 'BOOKKEEPING', 'INPUT TEST', 'SOUND TEST', 'SCREEN TEST', 'CLEAR DATA', 'EXIT']);
    expect(goldOf(model, 'row-')).toEqual(['COIN MODE']);
    expect(model.cursor).toBe(0);
  });

  it.each(ROWS.map((row, i) => [row, i] as const))('marks the row %s under the cursor', (row, i) => {
    const { model } = new Menu(row);
    const at = (id: string) => model.lines.find((l) => l.id === id);
    expect(model.cursor).toBe(i);
    expect(at('cursor')?.y).toBe(at(`row-${row}`)?.y);
  });

  it('says which button does what', () => {
    const { model } = new Menu();
    expect(model.lines.at(-1)).toMatchObject({ id: 'help', text: 'STICK - MOVE   ATTACK - TAKE   SERVICE - EXIT' });
  });
});

describe('COIN MODE', () => {
  it('shows the three modes and marks the mode of now', () => {
    const { model } = new Menu('coin-mode', used);
    expect(model.lines.filter((l) => l.id.startsWith('mode-') && l.id !== 'mode-now').map((l) => l.text)).toEqual(['FREE PLAY', '1 COIN 1 CREDIT', '2 COINS 1 CREDIT']);
    expect(model.lines.find((l) => l.id === 'mode-now')?.y).toBe(model.lines.find((l) => l.id === 'mode-two')?.y);
  });

  it('a take moves the mark and stores the mode', () => {
    const menu = new Menu('coin-mode').tap(TAKE);
    expect(goldOf(menu.model, 'mode-')).toEqual(['>', '1 COIN 1 CREDIT']);
    expect(menu.events.flatMap((e) => (e.name === 'data_changed' ? [e.detail.data.coinMode] : []))).toEqual(['one']);
  });
});

describe('BOOKKEEPING', () => {
  it('shows each count with its name', () => {
    const menu = new Menu('bookkeeping', used).tap(TAKE);
    const rows = Object.keys(data.words.service.counts).map((key) => `${menu.text(`count-${key}`)} ${menu.text(`value-${key}`)}`);
    expect(rows).toEqual(['COINS IN 12', 'CREDITS USED 6', 'GAMES STARTED 9', 'GAMES FINISHED 8', 'PLAY TIME 01:02:03', 'BEST SCORE 1234567']);
    expect([menu.text('title'), menu.text('back'), menu.model.cursor]).toEqual(['BOOKKEEPING', 'SERVICE - BACK', null]);
  });

  it('shows the play time as hours, minutes and seconds', () => {
    expect([0, 59, 60, 3600, 60 * 3599, 60 * 3600, 60 * 3600 * 123].map(playTime))
      .toEqual(['00:00:00', '00:00:00', '00:00:01', '00:01:00', '00:59:59', '01:00:00', '123:00:00']);
  });
});

describe('INPUT TEST', () => {
  const open = (): Menu => new Menu('input-test').tap(TAKE);

  it('shows the stick, the ten game buttons, START and COIN, with nothing lit', () => {
    const { model } = open();
    expect(model.boxes.filter((b) => b.id.startsWith('button-')).map((b) => b.id)).toEqual([...BUTTONS, 'start', 'coin'].map((b) => `button-${b}`));
    expect(model.lines.filter((l) => l.id.startsWith('button-')).map((l) => l.text))
      .toEqual(['LP', 'MP', 'HP', 'LK', 'MK', 'HK', 'JUMP', 'GUARD', 'PLANE BACK', 'PLANE FRONT', 'START', 'COIN']);
    expect(litOf(model)).toEqual([]);
  });

  it('has a clear space of 5 dots or more between each name and the two edges of its button', () => {
    const { model } = open();
    for (const button of model.boxes.filter((b) => b.id.startsWith('button-'))) {
      const name = lineArea(model.lines.find((l) => l.id === button.id)!);
      expect(Math.min(name.x0 - button.x, button.x + button.width - name.x1), button.id).toBeGreaterThanOrEqual(5);
    }
  });

  it('has each name inside its button, and no button over another one', () => {
    const { model } = open();
    const buttons = model.boxes.filter((b) => b.id.startsWith('button-'));
    for (const [i, a] of buttons.entries()) {
      const name = lineArea(model.lines.find((l) => l.id === a.id)!);
      expect(name.x0 > a.x && name.x1 < a.x + a.width && name.y0 > a.y && name.y1 < a.y + a.height, a.id).toBe(true);
      const over = buttons.slice(i + 1).filter((b) => a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height);
      expect(over.map((b) => b.id), a.id).toEqual([]);
    }
  });

  it.each(BUTTONS)('lights the button %s only while it is held', (button) => {
    const menu = open().hold({ buttons: buttonBit(button) });
    expect(litOf(menu.model)).toEqual([`button-${button}`]);
    expect(boxOf(menu.model, `button-${button}`).full).toBe(true);
    expect(litOf(menu.hold({ buttons: buttonBit(button) }).model)).toEqual([`button-${button}`]);
    expect(litOf(menu.hold({}).model)).toEqual([]);
  });

  it('lights START and COIN, and they do nothing more', () => {
    const menu = open().hold({ start: true, coin: true });
    expect(litOf(menu.model)).toEqual(['button-coin', 'button-start']);
    expect(menu.state.record.counts.coinsIn).toBe(0);
    expect(menu.state.screen).toMatchObject({ phase: 'service', open: 'input-test' });
  });

  it.each([
    [{ x: -1 }, ['stick-left']], [{ x: 1 }, ['stick-right']], [{ z: -1 }, ['stick-up']], [{ z: 1 }, ['stick-down']],
    [{ x: 1, z: -1 }, ['stick-right', 'stick-up']],
  ] as [Input, string[]][])('lights the arm of the stick for %o, and the knob goes there', (input, arms) => {
    const menu = open();
    const rest = boxOf(menu.model, 'stick-knob');
    const { model } = menu.hold(input);
    expect(litOf(model)).toEqual(arms);
    const knob = boxOf(model, 'stick-knob');
    expect([Math.sign(knob.x - rest.x), Math.sign(knob.y - rest.y)]).toEqual([input.x ?? 0, input.z ?? 0]);
  });

  it('shows many inputs at the same time, from keys and from a controller', () => {
    const pad = { x: 0, z: 0, buttons: buttonBit('hk'), start: true, coin: false, service: false } as const;
    const { model } = open().hold(cabinetInput(new Set(['KeyA', 'KeyU', 'ShiftLeft']), pad));
    expect(litOf(model)).toEqual(['button-guard', 'button-hk', 'button-lp', 'button-start', 'stick-left']);
  });

  it('only the service button leaves the page', () => {
    const menu = open().tap(TAKE, UP, DOWN, { start: true }, { coin: true }, { buttons: buttonBit('guard') });
    expect(menu.text('title')).toBe('INPUT TEST');
    expect(menu.tap(SERVICE).model.cursor).toBe(ROWS.indexOf('input-test'));
  });
});

describe('SOUND TEST', () => {
  it('lists each sound of the game and of the cabinet with its number', () => {
    // Other tasks add sounds. When the list needs a second page, this test reads the first one.
    const { model } = new Menu('sound-test');
    const onPage = data.soundTest.columns * data.soundTest.rows;
    ctx.sounds.slice(0, onPage).forEach((name, i) => {
      expect(model.lines.find((l) => l.id === `sound-number-${i}`)?.text).toBe(String(i + 1));
      expect(model.lines.find((l) => l.id === `sound-name-${i}`)?.text).toBe(name.toUpperCase());
    });
    expect(model.lines.find((l) => l.id === 'sound')?.text).toBe('NO SOUND YET');
  });

  it('each press plays the next sound, and shows its number and its name', () => {
    const menu = new Menu('sound-test');
    const shown = ctx.sounds.map(() => menu.tap(TAKE).text('sound'));
    expect(shown).toEqual(ctx.sounds.map((name, i) => `${i + 1} ${name.toUpperCase()}`));
    expect(menu.tested).toEqual(ctx.sounds);
    expect(menu.tap(TAKE).text('sound')).toBe('1 HIT-LIGHT');
  });

  it('marks only the sound of now in the list', () => {
    const menu = new Menu('sound-test').tap(TAKE, TAKE);
    expect(goldOf(menu.model, 'sound-')).toEqual(['2', 'HIT-MEDIUM']);
  });

  it('any of the six attack buttons plays, but jump and guard do not', () => {
    const menu = new Menu('sound-test').tap(...BUTTONS.map((b) => ({ buttons: buttonBit(b) })));
    expect(menu.tested).toEqual(ctx.sounds.slice(0, 6));
  });

  it('adds no menu sound to the sound that it tests', () => {
    expect(new Menu('sound-test').tap(TAKE, TAKE).sounds).toEqual([]);
  });

  it('shows and plays a new sound of the game with no change of the data', () => {
    const menu = new Menu('sound-test', null, makeArcadeContext(data, core, [...SOUND_NAMES, 'made-sound']));
    const index = SOUND_NAMES.length;
    expect(menu.on.sounds.slice(index)).toEqual(['made-sound', ...CABINET_SOUNDS]);
    menu.tap(...Array<Input>(index + 1).fill(TAKE));
    expect(menu.tested.at(-1)).toBe('made-sound');
    expect(menu.text('sound')).toBe(`${index + 1} MADE-SOUND`);
    expect(menu.text(`sound-name-${index}`)).toBe('MADE-SOUND');
    expect(problems(menu.model)).toEqual([]);
  });
});

/** A context with exactly this number of made sounds. */
const withSounds = (count: number, nameOf = (i: number): string => `made-${i + 1}`, soundTest = { columns: 2, rows: 14 }): ArcadeContext =>
  ({ ...ctx, data: { ...data, soundTest }, sounds: Array.from({ length: count }, (_, i) => nameOf(i)) });
const LONG_SOUND = 'a-made-sound-with-a-name-that-is-too-long-for-the-panel';
const listed = ({ lines }: ScreenModel): number[] => lines.filter((l) => l.id.startsWith('sound-name-')).map((l) => Number(l.id.slice('sound-name-'.length)));

describe.each([1, 26, 27, 40, 80, 120])('SOUND TEST with %i sounds', (count) => {
  const pages = Math.ceil(count / 28);

  it('reaches and plays each sound, and shows its page with the cursor on it', () => {
    const menu = new Menu('sound-test', null, withSounds(count));
    expect(menu.text('page')).toBe(pages > 1 ? `PAGE 1/${pages}` : undefined);
    for (let i = 0; i < count; i++) {
      const { model } = menu.tap(TAKE);
      const page = Math.floor(i / 28);
      expect(goldOf(model, 'sound')).toEqual([`${i + 1} MADE-${i + 1}`, String(i + 1), `MADE-${i + 1}`]);
      expect(listed(model)).toEqual(Array.from({ length: Math.min(28, count - page * 28) }, (_, k) => page * 28 + k));
      expect(menu.text('page')).toBe(pages > 1 ? `PAGE ${page + 1}/${pages}` : undefined);
      expect(problems(model), `sound ${i + 1}`).toEqual([]);
    }
    expect(menu.tested).toEqual(menu.on.sounds);
    // After the last sound, the first one and its page come again.
    expect(menu.tap(TAKE).text('sound')).toBe('1 MADE-1');
    expect(listed(menu.model)[0]).toBe(0);
  });

  it('keeps names that are too long inside the panel', () => {
    const menu = new Menu('sound-test', null, withSounds(count, (i) => `${LONG_SOUND}-${i}`));
    for (let i = 0; i <= count; i++) expect(problems(menu.tap(TAKE).model), `press ${i}`).toEqual([]);
  });
});

describe('the page of the sound test', () => {
  it('goes down a column first, then to the next column', () => {
    const { model } = new Menu('sound-test', null, withSounds(27));
    const at = (i: number) => model.lines.find((l) => l.id === `sound-name-${i}`);
    expect(at(1)?.x).toBe(at(0)?.x);
    expect(at(13)?.x).toBe(at(0)?.x);
    expect(at(14)?.y).toBe(at(0)?.y);
    expect(at(14)?.x).toBeGreaterThan(at(0)?.x ?? Infinity);
  });

  it('has the texts in the right places for each number of columns and rows that the data allows', () => {
    for (let columns = 1; columns <= 3; columns++) {
      for (let rows = 1; rows <= 14; rows++) {
        const { model } = new Menu('sound-test', null, withSounds(120, (i) => `${LONG_SOUND}-${i}`, { columns, rows })).tap(TAKE);
        expect(listed(model)).toHaveLength(columns * rows);
        expect(problems(model), `${columns} x ${rows}`).toEqual([]);
      }
    }
  });

  it('shows a long name in smaller letters over the list, and then cut', () => {
    const head = (name: string) => new Menu('sound-test', null, withSounds(1, () => name)).tap(TAKE).model.lines.find((l) => l.id === 'sound');
    expect(head('hit-very-heavy')).toMatchObject({ text: '1 HIT-VERY-HEAVY', size: 1 });
    expect(head('hit-so-heavy')).toMatchObject({ text: '1 HIT-SO-HEAVY', size: 2 });
    expect(head(LONG_SOUND)).toMatchObject({ text: '1 A-MADE-SOUND-WITH-A-NAME-THAT', size: 1 });
  });
});

describe('SCREEN TEST', () => {
  const { model } = new Menu('screen-test').tap(TAKE);

  it('shows eight colour bars that fill the width', () => {
    const bars = BAR_COLORS.map((color) => boxOf(model, color));
    expect(bars.map((b) => [b.x, b.width])).toEqual(BAR_COLORS.map((_, i) => [i * 40, 40]));
    expect(new Set(bars.map((b) => b.color)).size).toBe(8);
  });

  it('shows a grid with its outer lines on the edges of the frame', () => {
    const grid = model.boxes.filter((b) => b.id.startsWith('grid-'));
    const [across, down] = [grid.filter((b) => b.width === FRAME_WIDTH), grid.filter((b) => b.height === FRAME_HEIGHT)];
    expect([across.length, down.length]).toEqual([7, 9]);
    expect([across[0]?.y, across.at(-1)?.y]).toEqual([0, FRAME_HEIGHT - 1]);
    expect([down[0]?.x, down.at(-1)?.x]).toEqual([0, FRAME_WIDTH - 1]);
  });

  it('shows the size of the frame in pixels', () => {
    expect(model.lines.find((l) => l.id === 'frame')?.text).toBe('960 X 720 PIXELS');
  });
});

describe('CLEAR DATA', () => {
  it('says what goes away, and asks nothing before the first press', () => {
    const menu = new Menu('clear-data', used);
    expect([menu.text('clears'), menu.text('confirm'), menu.text('cleared')]).toEqual(['COUNTS AND BEST SCORES', undefined, undefined]);
  });

  it('the first press asks ARE YOU SURE and clears nothing', () => {
    const menu = new Menu('clear-data', used).tap(TAKE);
    expect([menu.text('confirm'), menu.text('cleared')]).toEqual(['ARE YOU SURE', undefined]);
    expect(menu.state.record).toEqual(used);
  });

  it('the second press clears and shows DONE', () => {
    const menu = new Menu('clear-data', used).tap(TAKE, TAKE);
    expect([menu.text('confirm'), menu.text('cleared')]).toEqual([undefined, 'DONE']);
    expect(menu.state.record).toEqual({ ...firstRecord(data), coinMode: 'two' });
  });

  it('a held button is one press, and a move of the cursor takes the question away', () => {
    const menu = new Menu('clear-data', used).hold(TAKE).hold(TAKE).hold(TAKE).hold({});
    expect(menu.text('confirm')).toBe('ARE YOU SURE');
    expect(menu.tap(DOWN, UP).text('confirm')).toBeUndefined();
    expect(menu.state.record).toEqual(used);
  });
});

describe('EXIT', () => {
  it('gives a new power-on', () => {
    expect(new Menu('exit').hold(TAKE).model.name).toBe('logo');
  });
});

describe('the how to play page', () => {
  const howto = (pad: boolean, layout: KeyLayout = KEYMAP): ScreenModel => {
    const state = createCabinet(ctx);
    const page: CabinetState = { ...state, screen: { phase: 'attract', ticks: 0, page: 'howto', fight: null } };
    return screenModel(page, ctx, { width: 960, height: 720, pad, layout });
  };
  const names = (model: ScreenModel): string[] => model.lines.filter((l) => l.id.startsWith('button-')).map((l) => l.text);
  const areaOf = (model: ScreenModel, id: string): ReturnType<typeof lineArea> => {
    const found = model.lines.find((l) => l.id === id);
    if (!found) throw new Error(`no line "${id}"`);
    return lineArea(found);
  };
  /** A layout with the longest key names. */
  const LONG_CODES = [
    'BracketLeft', 'BracketRight', 'ShiftRight', 'Backslash', 'Semicolon', 'NumpadMultiply', 'NumpadSubtract', 'NumpadDivide', 'NumpadDecimal',
    'IntlBackslash', 'PageDown', 'ArrowLeftLong', 'Backquote', 'Backspace',
  ];
  const LONG: KeyLayout = Object.fromEntries(LAYOUT_INPUTS.map((input, i) => [LONG_CODES[i] ?? '', input]));

  it('shows the stick and the ten buttons as shapes with the names of their keys', () => {
    const model = howto(false);
    expect(model.boxes.filter((b) => b.id.startsWith('button-')).map((b) => b.id)).toEqual(BUTTONS.map((b) => `button-${b}`));
    expect(model.boxes.filter((b) => b.id.startsWith('stick-'))).toHaveLength(6);
    expect(names(model)).toEqual(['U', 'I', 'O', 'J', 'K', 'L', 'SPACE', 'SHIFT', 'Q', 'E']);
    expect(['up', 'left', 'down', 'right'].map((d) => model.lines.find((l) => l.id === `key-${d}`)?.text)).toEqual(['W', 'A', 'S', 'D']);
  });

  it('shows the names of the controller while one is connected', () => {
    const model = howto(true);
    expect(names(model)).toEqual(['X', 'Y', 'LT', 'A', 'B', 'RT', 'LS', 'LB+RB', 'LB', 'RB']);
    expect(model.lines.find((l) => l.id === 'stick')?.text).toBe('LEFT STICK');
    expect(model.lines.some((l) => l.id.startsWith('key-'))).toBe(false);
  });

  it('takes each name from the layout of the game', () => {
    expect(BUTTONS.map((button) => keyName(button))).toEqual(names(howto(false)));
    expect(BUTTONS.map(padName)).toEqual(names(howto(true)));
  });

  it.each([['keys', false], ['a controller', true]] as const)('shows JUMP at Up, CROUCH at Down and MOVE at the two sides, with %s', (_, pad) => {
    const model = howto(pad);
    expect(['jump-up', 'crouch', 'move-left', 'move-right'].map((id) => model.lines.find((l) => l.id === id)?.text)).toEqual(['JUMP', 'CROUCH', 'MOVE', 'MOVE']);
    const [up, down, left, right] = (['up', 'down', 'left', 'right'] as const).map((d) => boxOf(model, `stick-${d}`)) as [Box, Box, Box, Box];
    const [jump, crouch] = [areaOf(model, 'jump-up'), areaOf(model, 'crouch')];
    expect(jump.y1).toBeLessThan(up.y);
    expect(crouch.y0).toBeGreaterThan(down.y + down.height);
    for (const area of [jump, crouch]) expect(Math.abs((area.x0 + area.x1) / 2 - (up.x + up.width / 2))).toBeLessThanOrEqual(1);
    expect(areaOf(model, 'move-left').x1).toBeLessThan(left.x);
    expect(areaOf(model, 'move-right').x0).toBeGreaterThan(right.x + right.width);
  });

  it.each([['keys', false], ['a controller', true]] as const)('shows BACK over the button to the back plane and FRONT over the other one, with %s', (_, pad) => {
    const model = howto(pad);
    expect(model.lines.find((l) => l.id === 'plane')?.text).toBe('PLANE');
    for (const [i, button, text] of [[0, 'plane-back', 'BACK'], [1, 'plane-front', 'FRONT']] as const) {
      expect(model.lines.find((l) => l.id === `plane-${i}`)?.text).toBe(text);
      const [area, shape] = [areaOf(model, `plane-${i}`), boxOf(model, `button-${button}`)];
      expect(area.y1).toBeLessThan(shape.y);
      expect(Math.abs((area.x0 + area.x1) / 2 - (shape.x + shape.width / 2))).toBeLessThanOrEqual(1);
    }
  });

  it('says in one line why a player changes the plane', () => {
    for (const pad of [false, true]) expect(howto(pad).lines.map((l) => l.text)).toContain('CHANGE THE PLANE TO DODGE OR TO FLANK');
  });

  it('has one line for the easy mode, and it is not near the coin line', () => {
    for (const pad of [false, true]) {
      const { lines } = howto(pad);
      const easy = lines.filter((l) => l.text.includes('EASY'));
      expect(easy.map((l) => l.text)).toEqual(['EASY MODE: TWO BUTTONS START A SPECIAL MOVE']);
      const coin = lines.at(-1);
      if (!coin) throw new Error('no coin line');
      expect(coin.text).toBe(data.words.coinLine.free);
      expect(coin.y - Math.max(...easy.map((l) => lineArea(l).y1))).toBeGreaterThanOrEqual(4);
    }
  });

  it.each([['keys', false, KEYMAP], ['the layout arrows', false, LAYOUTS.arrows], ['a controller', true, KEYMAP], ['the longest key names', false, LONG]] as const)('puts no word over a shape, and no text out of its place, with %s', (_, pad, layout) => {
    const model = howto(pad, layout);
    expect(problems(model)).toEqual([]);
    for (const text of model.lines.filter((l) => !l.id.startsWith('button-'))) {
      const a = lineArea(text);
      const hit = model.boxes.filter((b) => a.x0 < b.x + b.width && b.x < a.x1 && a.y0 < b.y + b.height && b.y < a.y1);
      expect(hit.map((b) => b.id), text.id).toEqual([]);
    }
  });

  it('has its texts in the right places, with keys and with a controller', () => {
    for (const pad of [false, true]) expect(problems(howto(pad))).toEqual([]);
  });

  const withLayout = (id: PresetId, pad = false): ScreenModel => howto(pad, LAYOUTS[id]);

  it('shows the names of the layout of the page', () => {
    const model = withLayout('arrows');
    expect(names(model)).toEqual(['A', 'S', 'D', 'Z', 'X', 'C', 'SPACE', 'SHIFT', 'Q', 'E']);
    expect(['up', 'left', 'down', 'right'].map((d) => model.lines.find((l) => l.id === `key-${d}`)?.text)).toEqual(['↑', '←', '↓', '→']);
    expect([keyName('up', LAYOUTS.arrows), keyName('lp', LAYOUTS.arrows), keyName('guard', LAYOUTS.arrows)]).toEqual(['↑', 'A', 'SHIFT']);
    expect(withLayout('classic')).toEqual(howto(false));
  });

  it('keeps the names of the controller with each layout', () => {
    expect(withLayout('arrows', true)).toEqual(howto(true));
  });

  it('changes no other screen', () => {
    const menu = new Menu('input-test').tap(TAKE);
    const { model } = menu;
    menu.info = { ...menu.info, layout: LAYOUTS.arrows };
    expect(menu.model).toEqual(model);
  });

  it.each(['arrows', 'classic'] as const)('has its texts in the right places with the layout %s', (id) => {
    expect(problems(withLayout(id))).toEqual([]);
  });
});

describe('the controller buttons', () => {
  const source = (...down: number[]): PadSource => ({
    index: 0, id: 'pad', connected: true, mapping: 'standard', axes: [0, 0], buttons: Array.from({ length: 17 }, (_, i) => ({ pressed: down.includes(i) })),
  });
  /** A reader with a controller that already plays, and the function that presses its buttons. */
  const reader = () => {
    let now: PadSource[] = [source()];
    const read = createCabinetPad(() => now);
    read();
    return { press: (...down: number[]) => { now = [source(...down)]; return read(); }, remove: () => { now = []; return read(); } };
  };

  it('START is button 9 and COIN is button 8, and no other button gives them', () => {
    const { press } = reader();
    const found = Array.from({ length: 17 }, (_, i) => ({ i, pad: press(i) }));
    expect(found.filter(({ pad }) => pad.start).map(({ i }) => i)).toEqual([9]);
    expect(found.filter(({ pad }) => pad.coin).map(({ i }) => i)).toEqual([8]);
    expect(found.filter(({ pad }) => pad.service)).toEqual([]);
  });

  it('a new press of a game button, of START and of COIN wakes the sound, but a hold and a release do not', () => {
    const { press } = reader();
    for (const button of [2, 9, 8]) {
      const [rest, down, held, up] = [press(), press(button), press(button), press()];
      expect([padPressed(rest, down), padPressed(down, held), padPressed(held, up)], `button ${button}`).toEqual([true, false, false]);
    }
  });

  it('tells the page if a controller plays', () => {
    const { press, remove } = reader();
    expect([press().ready, remove().ready]).toEqual([true, false]);
    expect(createCabinetPad(() => [{ ...source(), mapping: '' }])().ready).toBe(false);
  });

  it('START of the controller opens the select screen, and COIN counts', () => {
    const { press } = reader();
    let state = createCabinet(ctx);
    for (const down of [[9], [], [8], [], [9]]) state = stepCabinet(state, { ...cabinetInput(new Set(), press(...down)), demo: [], key: null }, ctx).state;
    expect(state.screen.phase).toBe('select');
    expect(state.record.counts.coinsIn).toBe(1);
  });
});

describe('the look settings of GAME SETTINGS', () => {
  const rules: SettingsRules = { data, fighterIds: core.content.fighters.map((f) => f.id), reservedKeys: ctx.keys.reserved };
  /** The settings in a store that lives in memory. */
  function memory(text: string | null = null): { store: SettingsStore; read: () => unknown } {
    let kept = text;
    const store = createSettingsStore(() => ({ getItem: () => kept, setItem: (_, next) => { kept = next; } }), rules);
    return { store, read: () => JSON.parse(kept ?? 'null') as unknown };
  }

  it.each([
    { row: 'dot-size', key: 'dot', values: [1, 2, 3], first: 2 },
    { row: 'poses-on-twos', key: 'twos', values: [true, false], first: true },
    { row: 'large-flashes', key: 'flashes', values: [true, false], first: true },
  ] as const)('$row has its values and its default, and the storage gives each value back', ({ row, key, values, first }) => {
    expect(ROW_SETTINGS[row].choices(data, [])).toEqual(values);
    expect(data.look[key]).toBe(first);
    expect(effectiveData(data, memory().store.load()).look[key]).toBe(first);
    for (const value of values) {
      const { store, read } = memory();
      store.savePart('look', withChoice(EMPTY_SETTINGS, row, value).look);
      expect(read()).toEqual({ ...EMPTY_SETTINGS, look: { dot: null, twos: null, flashes: null, [key]: value } });
      expect(effectiveData(data, store.load()).look).toEqual({ ...data.look, [key]: value });
    }
  });

  it('adds the look to a stored record that has none, and the record loses nothing', () => {
    const old = {
      version: 1, keys: { layout: 'classic', custom: null },
      play: { inputMode: 'manual', speed: 'turbo', setup: false, turboTicks: 75, turbo2Ticks: 96 },
      game: { ticks: 1800, opponent: 'fox', opponentMode: 'jump', meterBars: 3, meterMode: 'refill' },
    };
    const { store, read } = memory(JSON.stringify(old));
    expect(store.load()).toEqual(old);
    expect(effectiveData(data, store.load()).look).toEqual(data.look);
    const look = { dot: 3, twos: null, flashes: false } as const;
    store.savePart('look', look);
    expect(read()).toEqual({ ...old, look });
  });
});

/** The lines of the panel are two dots thick (arcade.html), and a text has a shadow of one dot. */
const PANEL_LINE = 2;

/**
 * The problems of one picture: a text out of the frame, a text over a text, a text over the frame of the panel,
 * a character with no glyph, or a shape out of the frame.
 */
function problems({ lines, boxes }: ScreenModel): string[] {
  const found: string[] = [];
  const panel = boxes.find((b) => b.id === 'panel');
  const areas = lines.map((l) => ({ id: l.id, text: l.text, ...lineArea(l) }));
  areas.forEach((a, i) => {
    if (a.x0 < MARGIN || a.y0 < MARGIN || a.x1 > FRAME_WIDTH - MARGIN || a.y1 > FRAME_HEIGHT - MARGIN) found.push(`${a.id} is out of the frame`);
    if (![...a.text].every(hasGlyph)) found.push(`${a.id} has a character with no glyph`);
    if (panel) {
      const [right, bottom] = [panel.x + panel.width, panel.y + panel.height];
      const outside = a.x1 + 1 <= panel.x || a.x0 >= right || a.y1 + 1 <= panel.y || a.y0 >= bottom;
      const inside = a.x0 >= panel.x + PANEL_LINE && a.x1 + 1 <= right - PANEL_LINE && a.y0 >= panel.y + PANEL_LINE && a.y1 + 1 <= bottom - PANEL_LINE;
      if (!outside && !inside) found.push(`${a.id} is over the frame of the panel`);
    }
    for (const b of areas.slice(i + 1)) if (a.x0 <= b.x1 && b.x0 <= a.x1 && a.y0 <= b.y1 && b.y0 <= a.y1) found.push(`${a.id} is over ${b.id}`);
  });
  for (const b of boxes) if (b.x < 0 || b.y < 0 || b.x + b.width > FRAME_WIDTH || b.y + b.height > FRAME_HEIGHT) found.push(`box ${b.id} is out of the frame`);
  return found;
}

describe('the place of the texts', () => {
  it.each(ROWS.slice(0, -1))('is right on the screen of %s, before and after each press', (row) => {
    const big: StoredRecord = { ...used, counts: { ...used.counts, coinsIn: 999_999, playTicks: 60 * 3600 * 9999, bestScore: 9_999_999 } };
    const menu = new Menu(row, big);
    expect(problems(menu.model)).toEqual([]);
    for (let i = 0; i <= ctx.sounds.length; i++) expect(problems(menu.tap(TAKE).model), `press ${i}`).toEqual([]);
  });

  it('is right for the size of a large screen', () => {
    const menu = new Menu('screen-test').tap(TAKE);
    menu.info = { ...menu.info, width: 10240, height: 7680, pad: true };
    expect(problems(menu.model)).toEqual([]);
  });
});
