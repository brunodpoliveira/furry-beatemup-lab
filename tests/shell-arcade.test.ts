// The page of the cabinet with no browser: the keys, the record of each screen, the sounds, the storage and the URL options.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  checkArcade, createCabinet, EMPTY_SETTINGS, firstRecord, rosterOf, stepCabinet, withKey,
  type ArcadeContext, type ArcadeData, type CabinetEvent, type CabinetInput, type CabinetState, type CoinMode, type SettingsRecord, type StoredRecord,
} from '../src/arcade/index.ts';
import { DUMMY, makeContext, PLAYER } from '../src/core/index.ts';
import { createCabinetSound } from '../src/shell/arcade/cabinet-sound.ts';
import { CABINET_RECIPES, CABINET_SOUNDS, cabinetSounds, makeArcadeContext, type CabinetSoundName } from '../src/shell/arcade/cabinet-sounds.ts';
import { fighterFeel, onlyPlayer } from '../src/shell/arcade/fighter-view.ts';
import { CABINET_KEYMAP, cabinetInput, createKeyFeed, isCabinetKey } from '../src/shell/arcade/keys.ts';
import { lockedSettings, parseArcadeOptions, withOptions } from '../src/shell/arcade/options.ts';
import { createCabinetPad } from '../src/shell/arcade/pad.ts';
import {
  BOLD_HEIGHT, BOLD_OUTLINE, BOLD_SHADE, BOLD_WIDTH, boldText, boldTextWidth, hasBoldGlyph, hasGlyph, textPath, textWidth, wrapText,
} from '../src/shell/arcade/pixel-font.ts';
import {
  NO_HITS, noteHits, screenModel, SIZE_WORD_TICKS, tileWay, type HitMemory, type ScreenModel, type ScreenName,
} from '../src/shell/arcade/screen-model.ts';
import { FRAME_HEIGHT, FRAME_WIDTH, lineArea, MARGIN, type Box } from '../src/shell/arcade/screen-parts.ts';
import { createRecords, STORE_KEY, type TextStore } from '../src/shell/arcade/storage.ts';
import type { PadSource } from '../src/shell/gamepad.ts';
import { buttonBit, KEYMAP, LAYOUTS, RESERVED_KEYS } from '../src/shell/input.ts';
import { loadContext } from './helpers/context.ts';

/** The real content with four fighters on the select screen. A new fighter of the content changes no test here. */
const { content } = loadContext();
const core = makeContext({ ...content, fighters: content.fighters.filter((f) => ['fox', 'dummy', 'quad', 'slime', 'tentacle'].includes(f.id)) });
const checked = checkArcade(JSON.parse(readFileSync('content/arcade.json', 'utf8')), core.content);
if (!checked.value) throw new Error(checked.problems.join('\n'));
const data: ArcadeData = checked.value;

const NOTHING: CabinetInput = { x: 0, z: 0, buttons: 0, start: false, coin: false, service: false, demo: [], key: null };
type Input = Partial<CabinetInput>;
const START: Input = { start: true };
const COIN: Input = { coin: true };
const TAKE: Input = { buttons: buttonBit('lp') };

/** A cabinet that a test plays, with the sounds of each tick. */
class Page {
  readonly ctx: ArcadeContext;
  state: CabinetState;
  readonly events: CabinetEvent[] = [];
  readonly sounds: { tick: number; name: CabinetSoundName }[] = [];

  constructor(change: (data: ArcadeData) => ArcadeData = (d) => d, record: StoredRecord | null = null, settings?: SettingsRecord) {
    this.ctx = makeArcadeContext(change(data), core);
    this.state = createCabinet(this.ctx, record, settings);
  }

  hold(input: Input, ticks = 1): this {
    for (let i = 0; i < ticks; i++) {
      const step = stepCabinet(this.state, { ...NOTHING, ...input }, this.ctx);
      this.state = step.state;
      this.events.push(...step.events);
      for (const name of cabinetSounds(step.events, step.state, this.ctx)) this.sounds.push({ tick: step.state.tick, name });
    }
    return this;
  }

  wait(ticks: number): this {
    return this.hold({}, ticks);
  }

  /** Each input down for one tick, then nothing for one tick. */
  tap(...inputs: Input[]): this {
    for (const input of inputs) this.hold(input).wait(1);
    return this;
  }

  /** Waits until the coin line shows (true) or does not show (false). */
  blink(on: boolean): this {
    while ((this.state.tick % 60 < 30) !== on) this.wait(1);
    return this;
  }

  get model(): ScreenModel {
    return screenModel(this.state, this.ctx);
  }

  text(id: string): string | undefined {
    return this.model.lines.find((l) => l.id === id)?.text;
  }

  line(id: string) {
    const found = this.model.lines.find((l) => l.id === id);
    if (!found) throw new Error(`the screen ${this.model.name} has no line "${id}"`);
    return found;
  }

  heard(name: CabinetSoundName): number {
    return this.sounds.filter((s) => s.name === name).length;
  }
}

/** No option in the address. */
const NONE = parseArcadeOptions('');
const coinMode = (mode: CoinMode) => (d: ArcadeData): ArcadeData => withOptions(d, { ...NONE, coin: mode });
const game = (ticks: number) => (d: ArcadeData): ArcadeData => withOptions(d, { ...NONE, playTicks: ticks });
/** A table where each score, also 0, has a place. */
const lowTable = (d: ArcadeData): ArcadeData => ({ ...game(5)(d), table: d.table.map((row) => ({ ...row, score: 0 })) });

const { logoTicks, selftestTicks, noticeTicks } = data.powerOn;
const POWER_ON = logoTicks + selftestTicks + noticeTicks;

const title = (page = new Page()): Page => page.wait(POWER_ON);
const select = (page = new Page()): Page => title(page).tap(START);
const playing = (ticks: number): Page => select(new Page(game(ticks))).tap(TAKE, TAKE);

describe('the keys of the cabinet', () => {
  it('has START on Enter and Digit1, COIN on Digit5 and SERVICE on F2', () => {
    expect(CABINET_KEYMAP).toEqual({ Enter: 'start', Digit1: 'start', Digit5: 'coin', F2: 'service' });
  });

  it('uses no game key for a button of the cabinet', () => {
    expect(Object.keys(CABINET_KEYMAP).filter((code) => KEYMAP[code] !== undefined)).toEqual([]);
  });

  it('gives nothing for no key and for an unknown key', () => {
    const { demo: _, key: _key, ...nothing } = NOTHING;
    expect(cabinetInput(new Set())).toEqual(nothing);
    expect(cabinetInput(new Set(['KeyZ']))).toEqual(nothing);
  });

  it('joins the game keys and the buttons of the cabinet', () => {
    expect(cabinetInput(new Set(['KeyD', 'KeyU', 'Digit1', 'Digit5', 'F2'])))
      .toEqual({ x: 1, z: 0, buttons: buttonBit('lp'), start: true, coin: true, service: true });
  });

  it('holds START until both of its keys are up', () => {
    expect(cabinetInput(new Set(['Enter', 'Digit1'])).start).toBe(true);
    expect(cabinetInput(new Set(['Enter'])).start).toBe(true);
    expect(cabinetInput(new Set(['Digit5'])).start).toBe(false);
  });

  it('knows its own keys, and leaves the keys of the page', () => {
    for (const code of ['KeyA', 'Space', 'Enter', 'F2']) expect(isCabinetKey(code), code).toBe(true);
    for (const code of ['KeyP', 'KeyV', 'KeyN', 'F5']) expect(isCabinetKey(code), code).toBe(false);
  });

  it('reads the game keys of the layout that it gets, and its own buttons with each layout', () => {
    const keys = new Set(['ArrowDown', 'KeyX', 'Enter']);
    expect(cabinetInput(keys, undefined, LAYOUTS.arrows)).toEqual({ x: 0, z: 1, buttons: buttonBit('mk'), start: true, coin: false, service: false });
    expect(cabinetInput(keys)).toMatchObject({ x: 0, z: 0, buttons: 0, start: true });
  });

  it('knows the keys of the layout that it gets, and not those of another one', () => {
    for (const code of ['ArrowUp', 'KeyZ', 'Space', 'Enter', 'F2']) expect(isCabinetKey(code, LAYOUTS.arrows), code).toBe(true);
    for (const code of ['KeyW', 'KeyU', 'KeyP', 'KeyV', 'KeyN']) expect(isCabinetKey(code, LAYOUTS.arrows), code).toBe(false);
  });

  it.each(Object.entries(LAYOUTS))('the layout %s has no key of a button of the cabinet', (_, layout) => {
    expect(Object.keys(CABINET_KEYMAP).filter((code) => layout[code] !== undefined)).toEqual([]);
  });

  it('feeds the first new key of a tick one time, and no repeat of a held key', () => {
    const feed = createKeyFeed();
    const down = (code: string, repeat = false): void => feed.down({ code, repeat });
    expect(feed.take()).toBeNull();
    down('KeyQ');
    down('KeyW');
    expect([feed.take(), feed.take()]).toEqual(['KeyQ', null]);
    down('KeyQ', true);
    expect(feed.take()).toBeNull();
    down('KeyQ', true);
    down('KeyE');
    expect(feed.take()).toBe('KeyE');
    down('KeyT');
    feed.clear();
    expect(feed.take()).toBeNull();
  });

  it('reads START and COIN of a controller, and not a button that was down before', () => {
    const source = (...down: number[]): PadSource => ({
      index: 0, id: 'pad', connected: true, mapping: 'standard', axes: [0, 0], buttons: Array.from({ length: 17 }, (_, i) => ({ pressed: down.includes(i) })),
    });
    let now: PadSource[] = [source(9)];
    const read = createCabinetPad(() => now);
    expect(read().start).toBe(false);
    now = [source()];
    expect(read().start).toBe(false);
    now = [source(9, 8, 2)];
    expect(read()).toEqual({ x: 0, z: 0, buttons: buttonBit('lp'), start: true, coin: true, service: false, ready: true });
    expect(cabinetInput(new Set(['KeyA']), read())).toMatchObject({ x: -1, buttons: buttonBit('lp'), start: true, coin: true });
  });
});

describe('the screens of the power-on', () => {
  it('logo: the tiles come one after the other, and then the name of the board', () => {
    const page = new Page();
    expect(page.model.name).toBe('logo');
    expect(page.model.motion.tile0).toBe(1000);
    expect(page.line('board-0').on).toBe(false);
    page.wait(20);
    const { tile0 = 0, tile5 = 0 } = page.model.motion;
    expect(tile0).toBeLessThan(tile5);
    page.wait(80);
    expect(page.model.motion).toMatchObject({ tile0: 0, tile5: 0, shine: 1000 });
    expect(page.line('board-0')).toMatchObject({ text: 'RF-60 BOARD', on: true });
  });

  it('logo: a tile only comes nearer, and the same tick gives the same place', () => {
    const way = Array.from({ length: 80 }, (_, tick) => tileWay(3, tick));
    expect(way).toEqual(way.toSorted((a, b) => b - a));
    expect([way[0], way[79]]).toEqual([1000, 0]);
  });

  it('selftest: shows one row more than the rows that ended', () => {
    const page = new Page().wait(logoTicks);
    const rows = (): string[] => page.model.lines.filter((l) => l.id.startsWith('row-')).map((l) => l.text);
    expect(page.model.name).toBe('selftest');
    expect(rows()).toEqual(['ROM']);
    page.wait(3 * data.powerOn.selftestRowTicks);
    expect(rows()).toEqual(['ROM', 'RAM', 'VIDEO', 'SOUND']);
    expect(page.text('result-video')).toBe('OK');
    expect(page.text('result-sound')).toBeUndefined();
  });

  it('selftest: BACKUP DATA is NEW with no stored record, and OK with one', () => {
    const last = logoTicks + selftestTicks - 1;
    expect(new Page().wait(last).text('result-backup-data')).toBe('NEW');
    expect(new Page(undefined, firstRecord(data)).wait(last).text('result-backup-data')).toBe('OK');
  });

  it('notice: shows each line of the notice and nothing more', () => {
    const page = new Page().wait(logoTicks + selftestTicks);
    expect(page.model.name).toBe('notice');
    expect(page.model.lines.map((l) => l.text).join(' ')).toBe(data.words.notice.join(' '));
  });
});

describe('the screens of the attract mode', () => {
  it('title: shows the title, and its background moves with the tick', () => {
    const page = title();
    expect(page.model.name).toBe('title');
    expect(page.model.lines.filter((l) => l.id.startsWith('title')).map((l) => [l.text, l.size, l.bold])).toEqual([['FUR &', 3, true], ['IRON', 3, true]]);
    expect(page.model.motion.scroll).toBe(0);
    expect(page.wait(7).model.motion.scroll).toBe(7);
  });

  it('title: the subtitle is a clear second line between the title and the maker line', () => {
    const page = title();
    // The name leads, so the subtitle is smaller than the name.
    expect(page.line('subtitle')).toMatchObject({ text: 'REPRISAL', size: 2 });
    const areas = ['title-0', 'title-1', 'subtitle', 'maker', 'coin'].map((id) => lineArea(page.line(id)));
    expect(page.model.lines).toHaveLength(areas.length);
    areas.forEach((area, i) => {
      expect(area.x0).toBeGreaterThanOrEqual(MARGIN);
      expect(area.x1).toBeLessThanOrEqual(FRAME_WIDTH - MARGIN);
      expect(area.y1).toBeLessThanOrEqual(FRAME_HEIGHT - MARGIN);
      // One dot of space, for the shadow.
      expect(area.y0).toBeGreaterThan(areas[i - 1]?.y1 ?? MARGIN);
    });
  });

  it.each([[17, 2], [18, 2], [23, 2], [24, 1], [26, 1]])('title: a subtitle of %i letters is one line at size %i', (letters, size) => {
    const page = title(new Page((d) => ({ ...d, words: { ...d.words, subtitle: 'A'.repeat(letters) } })));
    expect(page.line('subtitle')).toMatchObject({ text: 'A'.repeat(letters), size });
  });

  it('the coin line is the last line of each page, and it blinks 30 ticks on and 30 ticks off', () => {
    const page = title();
    for (const { page: name, ticks } of data.attract.pages) {
      expect(page.model.name).toBe(name);
      expect(page.model.lines.at(-1)).toMatchObject({ id: 'coin', text: 'FREE PLAY - PRESS START' });
      page.wait(ticks);
    }
    page.blink(false).blink(true);
    const shown = Array.from({ length: 60 }, () => {
      const { on } = page.line('coin');
      page.wait(1);
      return on;
    });
    expect(shown).toEqual([...Array<boolean>(30).fill(true), ...Array<boolean>(30).fill(false)]);
  });

  it('the coin line follows the coin mode and the credits', () => {
    const one = title(new Page(coinMode('one')));
    expect(one.text('coin')).toBe('INSERT COIN');
    expect(one.tap(COIN).text('coin')).toBe('PRESS START - CREDITS 1');
    expect(title(new Page(coinMode('two'))).tap(COIN).text('coin')).toBe('INSERT COIN - CREDITS 1/2');
  });

  it('demo: shows the fight and the word DEMO', () => {
    const page = title().wait(480);
    expect(page.model).toMatchObject({ name: 'demo', view: 'fight' });
    expect(page.text('demo')).toBe('DEMO');
  });

  it('scores: the rows come in from the top, one at a time', () => {
    const page = title().wait(480 + 1200);
    expect(page.model.name).toBe('scores');
    const shown = (): number => page.model.lines.filter((l) => l.id.startsWith('name-') && l.on).length;
    expect(shown()).toBe(1);
    page.wait(100);
    expect(shown()).toBe(5);
    expect([page.text('rank-0'), page.text('name-0'), page.text('score-0'), page.text('fighter-0')]).toEqual(['1', 'QOV', '40000', 'FOX']);
  });

  it('howto: shows each tip', () => {
    const page = title().wait(480 + 1200 + 480);
    const all = page.model.lines.map((l) => l.text).join(' ');
    for (const text of data.words.howto.lines) expect(all).toContain(text);
  });
});

describe('the select screen and the game', () => {
  it('select: the cursor marks one fighter', () => {
    const page = select();
    expect(page.model).toMatchObject({ name: 'select', view: 'fighter', cursor: 0 });
    page.tap({ x: 1 }, { x: 1 });
    expect(page.model.cursor).toBe(2);
    expect(page.model.lines.filter((l) => l.id.startsWith('fighter-') && l.color === 'gold').map((l) => l.text)).toEqual(['DOLLOP']);
    const cell = page.model.boxes.find((b) => b.id === 'cell-2');
    expect(page.model.boxes.find((b) => b.id === 'cursor')).toMatchObject({ x: cell?.x, y: cell?.y });
  });

  it('select: the frame of the cursor blinks', () => {
    const page = select();
    const frame = (): boolean | undefined => page.model.boxes.find((b) => b.id === 'cursor')?.on;
    expect(page.blink(true) && frame()).toBe(true);
    expect(page.blink(false) && frame()).toBe(false);
  });

  it('select: the count goes down, and the last 5 counts are red', () => {
    const page = select();
    expect(page.model.count).toBe(20);
    page.wait(60);
    expect(page.model.count).toBe(19);
    expect(page.line('count')).toMatchObject({ text: '19', color: 'white' });
    page.wait(14 * 60);
    expect(page.line('count')).toMatchObject({ text: '5', color: 'red' });
  });

  it('select: the picture has only the fighter of the player, and the fight does not change', () => {
    const { screen } = select().state;
    if (screen.phase !== 'select') throw new Error('no select screen');
    const before = structuredClone(screen.fight);
    const solo = onlyPlayer(screen.fight);
    expect(solo.fighters[PLAYER]).toBe(screen.fight.fighters[PLAYER]);
    expect(solo.fighters[DUMMY]?.pos.x).toBeGreaterThan(core.content.rules.room.lengthTmm * 10);
    expect(screen.fight).toEqual(before);
    expect(fighterFeel(solo, 0).camera().eye.x).toBeCloseTo((solo.fighters[PLAYER]?.pos.x ?? 0) / 10000);
    expect(fighterFeel(solo, 90).camera()).toEqual(fighterFeel(solo, 90).camera());
  });

  it('playing: shows the score, the seconds, the best score and the fighter', () => {
    const page = playing(3600);
    expect(page.model).toMatchObject({ name: 'playing', view: 'fight', count: 60, cursor: null });
    expect([page.text('score'), page.text('time'), page.text('best'), page.text('fighter')]).toEqual(['0', '60', '40000', 'FOX']);
    page.wait(3600 - 600);
    expect(page.line('time')).toMatchObject({ text: '10', color: 'red' });
  });

  it('timeup: puts TIME UP over the displays of the game', () => {
    const page = playing(5).wait(5);
    expect(page.model).toMatchObject({ name: 'timeup', view: 'fight', count: 0 });
    expect(page.text('time-up-0')).toBe('TIME UP');
    expect(page.text('score')).toBe('0');
  });

  it('gameover: shows the score', () => {
    const page = playing(5).wait(5 + data.game.timeUpTicks);
    expect(page.model).toMatchObject({ name: 'gameover', view: 'none' });
    expect([page.text('title-0'), page.text('score')]).toEqual(['GAME OVER', '0']);
  });
});

describe('the mass of the player on the screen', () => {
  const page = playing(3600);
  const { screen } = page.state;
  if (screen.phase !== 'playing') throw new Error('no game');
  const { fight } = screen;
  /** The game with this fighter and these points. */
  function show(fighterId: string, mass: number, hits: HitMemory = NO_HITS, ctx = page.ctx): ScreenModel {
    const fighters = fight.fighters.map((f) => (f.id === PLAYER ? { ...f, fighterId, mass } : f));
    return screenModel({ ...page.state, screen: { ...screen, fighterId, fight: { ...fight, fighters } } as CabinetState['screen'] }, ctx, undefined, hits);
  }
  const boxes = (model: ScreenModel, start: string): Box[] => model.boxes.filter((b) => b.id.startsWith(start));
  const word = (model: ScreenModel): string | undefined => model.lines.find((l) => l.id === 'size')?.text;

  it('has one full box for each point, on the places of the maximum', () => {
    for (let mass = 0; mass <= 6; mass++) {
      const model = show('slime', mass);
      const places = boxes(model, 'hud-mass-empty');
      expect(places).toHaveLength(6);
      expect(boxes(model, 'hud-mass-point').map((b) => b.x)).toEqual(places.slice(0, mass).map((b) => b.x));
    }
  });

  it('has a line before the first box of each step above the first one', () => {
    const model = show('slime', 6);
    const points = boxes(model, 'hud-mass-point');
    const lines = boxes(model, 'hud-mass-step');
    expect(lines).toHaveLength(2);
    [1, 3].forEach((first, i) => {
      const [before, after, at] = [points[first - 1], points[first], lines[i]];
      if (!before || !after || !at) throw new Error('no box');
      expect(at.x).toBeGreaterThanOrEqual(before.x + before.width);
      expect(at.x + at.width).toBeLessThanOrEqual(after.x);
    });
  });

  it('has no box, no word and the score at its old place for a fighter with no mass data', () => {
    const model = show('fox', 0);
    expect([boxes(model, 'hud-mass'), word(model)]).toEqual([[], undefined]);
    expect(model.lines.find((l) => l.id === 'score')?.y).toBe(40);
  });

  it('names the size with the words of the data', () => {
    expect([0, 1, 2, 3, 4, 6].map((mass) => word(show('slime', mass)))).toEqual(['SIZE 1', 'SIZE 1', 'SIZE 2', 'SIZE 2', 'SIZE 3', 'SIZE 3']);
    const other = makeArcadeContext({ ...data, words: { ...data.words, playing: { ...data.words.playing, size: 'BULK {step}' } } }, core);
    expect(word(show('slime', 2, NO_HITS, other))).toBe('BULK 2');
  });

  it('says SIZE UP or SIZE DOWN for 60 ticks after a new step of the player', () => {
    const changed = (stepFrom: number, stepTo: number, ago = 0, fighter = PLAYER): HitMemory =>
      noteHits(NO_HITS, [{ time: fight.tick - ago, name: 'mass_changed', detail: { fighter, stepFrom, stepTo } }]);
    expect(SIZE_WORD_TICKS).toBe(60);
    expect([changed(1, 2), changed(1, 2, 59), changed(2, 1), changed(1, 2, 60)].map((hits) => word(show('slime', 2, hits))))
      .toEqual(['SIZE UP', 'SIZE UP', 'SIZE DOWN', 'SIZE 2']);
    expect([changed(2, 2), changed(1, 2, 0, DUMMY)]).toEqual([NO_HITS, NO_HITS]);
  });

  it.each([6, 9, 12])('keeps the longest word left of the bar of the enemy with %i points', (max) => {
    const fighters = core.content.fighters.map((f) => (f.mass ? { ...f, mass: { ...f.mass, max } } : f));
    const words = { ...data.words, playing: { ...data.words.playing, sizeDown: 'A'.repeat(10) } };
    const model = show(
      'slime', max, { ...NO_HITS, enemy: DUMMY, size: { up: false, tick: fight.tick } }, makeArcadeContext({ ...data, words }, makeContext({ ...core.content, fighters })),
    );
    const text = model.lines.find((l) => l.id === 'size');
    const enemy = model.boxes.find((b) => b.id === 'hud-enemy-frame');
    if (!text || !enemy) throw new Error('no size or no enemy');
    expect(text.text).toBe('A'.repeat(10));
    expect(lineArea(text).x1).toBeLessThan(enemy.x);
  });
});

describe('the settings on the screens', () => {
  it('playing: the clock counts from the chosen time, and the last 10 seconds have their sounds', () => {
    const settings = { ...EMPTY_SETTINGS, game: { ...EMPTY_SETTINGS.game, ticks: 1800 } };
    const page = select(new Page(undefined, null, settings)).tap(TAKE).hold(TAKE);
    expect(page.text('time')).toBe('30');
    page.wait(1200);
    expect(page.line('time')).toMatchObject({ text: '10', color: 'red' });
    page.wait(600);
    expect(page.model).toMatchObject({ name: 'timeup', count: 0 });
    expect(page.heard('clock')).toBe(10);
  });

  it.each<[string, SettingsRecord['keys'], string]>([
    ['the default', EMPTY_SETTINGS.keys, '↑ A SHIFT'],
    ['arrows', { layout: 'arrows', custom: null }, '↑ A SHIFT'],
    ['classic', { layout: 'classic', custom: null }, 'W U SHIFT'],
    ['custom', { layout: 'custom', custom: withKey(LAYOUTS.arrows, 'lp', 'KeyQ', RESERVED_KEYS) }, '↑ Q SHIFT'],
  ])('howto: shows the key names of the layout of the settings: %s', (_, keys, wanted) => {
    const page = title(new Page(undefined, null, { ...EMPTY_SETTINGS, keys })).wait(480 + 1200 + 480);
    expect(page.model.name).toBe('howto');
    expect([page.text('key-up'), page.text('button-lp'), page.text('button-guard')].join(' ')).toBe(wanted);
  });
});

describe('the name entry', () => {
  /** The name entry. A free place in the table needs a score, so this table has a score of 0 only after a change. */
  function entry(): Page {
    const page = select(new Page(lowTable)).tap(TAKE, TAKE);
    if (page.state.screen.phase !== 'playing') throw new Error('no game');
    page.state = { ...page.state, screen: { ...page.state.screen, score: 1234 } };
    page.wait(5 + data.game.timeUpTicks + data.game.gameoverTicks);
    expect(page.model.name).toBe('initials');
    return page;
  }

  it('shows the rank, the score and the letter under the cursor in the first place', () => {
    const page = entry();
    expect([page.text('rank'), page.text('score')]).toEqual(['RANK 1', 'SCORE 1234']);
    expect(page.model.lines.filter((l) => l.id.startsWith('place-')).map((l) => l.text)).toEqual(['A']);
    expect(page.model.cursor).toBe(0);
  });

  it('keeps the letters that the player took, and moves to the next place', () => {
    const page = entry().tap({ z: -1 }, TAKE, { z: -1 }, TAKE);
    expect(page.model.lines.filter((l) => l.id.startsWith('place-')).map((l) => [l.text, l.color]))
      .toEqual([['B', 'white'], ['C', 'white'], ['C', 'gold']]);
    expect(page.model.cursor).toBe(2);
    expect(page.line('letter-2').color).toBe('gold');
  });

  it('the bar of the open place blinks, and its letter does not', () => {
    const page = entry();
    const bar = (): boolean | undefined => page.model.boxes.find((b) => b.id === 'place-0')?.on;
    expect(page.blink(true) && bar()).toBe(true);
    expect(page.blink(false) && bar()).toBe(false);
    expect(page.line('place-0').on).toBe(true);
  });

  it('the scores page then shows the new name', () => {
    const page = entry().tap(TAKE, TAKE, TAKE);
    expect(page.model.name).toBe('scores');
    expect([page.text('name-0'), page.text('score-0')]).toEqual(['AAA', '1234']);
  });
});

describe('the service screen', () => {
  // tests/shell-arcade-service.test.ts has the screen of each row.
  it('shows a list of its rows with a cursor', () => {
    const page = title().tap({ service: true }, { z: 1 });
    expect(page.model).toMatchObject({ name: 'service', cursor: 1 });
    expect(page.model.lines.filter((l) => l.id.startsWith('row-')).map((l) => l.text)).toEqual(data.words.service.rows.map((r) => r.label));
  });
});

describe('the place of the texts', () => {
  /** The problems of one picture: a text out of the frame, a text over a text, or a character with no glyph. */
  function problems({ name, lines }: ScreenModel): string[] {
    const found: string[] = [];
    const areas = lines.map((l) => ({ id: l.id, text: l.text, ...lineArea(l) }));
    areas.forEach((a, i) => {
      if (a.x0 < MARGIN || a.y0 < MARGIN || a.x1 > FRAME_WIDTH - MARGIN || a.y1 > FRAME_HEIGHT - MARGIN) found.push(`${name}: ${a.id} "${a.text}" is out of the frame`);
      if (![...a.text].every(lines[i]?.bold ? hasBoldGlyph : hasGlyph)) found.push(`${name}: ${a.id} "${a.text}" has a character with no glyph`);
      for (const b of areas.slice(i + 1)) {
        // One dot of space, for the shadow.
        if (a.x0 < b.x1 + 1 && b.x0 < a.x1 + 1 && a.y0 < b.y1 + 1 && b.y0 < a.y1 + 1) found.push(`${name}: ${a.id} is over ${b.id}`);
      }
    });
    return found;
  }

  it('is right on each screen of a whole loop', () => {
    const seen = new Map<ScreenName, ScreenModel>();
    const page = new Page(lowTable);
    const look = (): void => {
      const { model } = page;
      seen.set(model.name, model);
      expect(problems(model)).toEqual([]);
    };
    const run = (ticks: number): void => {
      for (let i = 0; i < ticks; i += 5) {
        look();
        page.wait(5);
      }
    };
    run(POWER_ON + data.attract.pages.reduce((sum, p) => sum + p.ticks, 0) + 10);
    page.tap({ service: true });
    look();
    for (const _ of data.words.service.rows.slice(0, -1)) {
      page.tap(TAKE);
      look();
      if (page.state.screen.phase === 'service' && page.state.screen.open) page.tap({ service: true });
      page.tap({ z: 1 });
      look();
    }
    // The menu left the coin mode on `one`, so the game needs a coin.
    page.tap({ service: true }, START, COIN, START);
    run(200);
    page.tap(TAKE);
    run(200);
    page.tap(TAKE);
    page.tap(START);
    look();
    page.tap(START);
    if (page.state.screen.phase !== 'playing') throw new Error('no game');
    page.state = { ...page.state, screen: { ...page.state.screen, score: 9_999_999 } };
    run(5 + data.game.timeUpTicks + data.game.gameoverTicks);
    for (let i = 0; i < 3; i++) {
      look();
      page.tap(TAKE);
    }
    run(60);
    expect([...seen.keys()].toSorted()).toEqual([
      'demo', 'gameover', 'howto', 'initials', 'logo', 'moves', 'notice', 'playing', 'scores', 'select', 'selftest', 'service', 'setup', 'timeup', 'title',
    ]);
  });

  it('is right for the longest coin line, for each fighter and for a score of 7 digits', () => {
    const page = title(new Page(coinMode('two')));
    page.state = { ...page.state, credits: 8, halves: 1 };
    expect(page.text('coin')).toBe('PRESS START - CREDITS 8 1/2');
    expect(problems(page.model)).toEqual([]);
    for (const fighterId of rosterOf({ data, core })) {
      const table = data.table.map((row) => ({ ...row, score: 9_999_999, fighterId }));
      const scores = title(new Page((d) => ({ ...d, table }))).wait(480 + 1200);
      expect(problems(scores.model), fighterId).toEqual([]);
    }
  });

  it('the letters are shapes of whole dots, and a long text breaks at a space', () => {
    expect(textPath('-')).toBe('M1 3h3v1h-3z');
    expect([textWidth(''), textWidth('A'), textWidth('AB')]).toEqual([0, 5, 11]);
    expect(wrapText('ONE TWO THREE', 7)).toEqual(['ONE TWO', 'THREE']);
  });
});

describe('the bold font', () => {
  const CHARS = [...'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789!?.-\'&'];
  type Dot = readonly [x: number, y: number];

  /** The dots of a path, each one as "x,y". */
  function dotsOf(path: string): Set<string> {
    const dots = new Set<string>();
    for (const [, x, y, width] of path.matchAll(/M(\d+) (\d+)h(\d+)v1h-\d+z/g)) {
      for (let i = 0; i < Number(width); i++) dots.add(`${Number(x) + i},${y}`);
    }
    return dots;
  }
  const places = (dots: Set<string>): Dot[] => [...dots].map((dot) => {
    const [x, y] = dot.split(',').map(Number);
    return [x ?? NaN, y ?? NaN];
  });
  /** Each dot of a shape at each of the moves. */
  const spread = (dots: Set<string>, moves: readonly Dot[]): Set<string> =>
    new Set(places(dots).flatMap(([x, y]) => moves.map(([dx, dy]) => `${x + dx},${y + dy}`)));
  const glyphs = CHARS.map((char) => ({ char, dots: dotsOf(boldText(char).letters) }));

  it('has a glyph for each letter, digit and mark, in 9 x 11 dots', () => {
    expect([BOLD_WIDTH, BOLD_HEIGHT]).toEqual([9, 11]);
    for (const { char, dots } of glyphs) {
      expect(hasBoldGlyph(char), char).toBe(true);
      expect(dots.size, char).toBeGreaterThan(0);
      const out = places(dots).filter(([x, y]) => x < BOLD_OUTLINE || x >= BOLD_OUTLINE + BOLD_WIDTH || y < BOLD_OUTLINE || y >= BOLD_OUTLINE + BOLD_HEIGHT);
      expect(out, char).toEqual([]);
      if (!/[A-Z0-9&]/.test(char)) continue;
      const rows = places(dots).map(([, y]) => y - BOLD_OUTLINE);
      expect([Math.min(...rows), Math.max(...rows)], char).toEqual([0, BOLD_HEIGHT - 1]);
    }
  });

  it('has 8 or more different dots between each two glyphs', () => {
    const close = glyphs.flatMap((a, i) => glyphs.slice(i + 1).flatMap((b) => {
      const count = [...a.dots].filter((dot) => !b.dots.has(dot)).length + [...b.dots].filter((dot) => !a.dots.has(dot)).length;
      return count < 8 ? [`${a.char} ${b.char}: ${count}`] : [];
    }));
    expect(close).toEqual([]);
  });

  it('has strokes of 2 dots or wider: each dot is a part of a full square of 2 x 2 dots', () => {
    const SQUARE: readonly Dot[] = [[0, 0], [1, 0], [0, 1], [1, 1]];
    const thin = glyphs.flatMap(({ char, dots }) => {
      const corners = places(dots).filter(([x, y]) => SQUARE.every(([dx, dy]) => dots.has(`${x + dx},${y + dy}`)));
      const thick = spread(new Set(corners.map(([x, y]) => `${x},${y}`)), SQUARE);
      return [...dots].filter((dot) => !thick.has(dot)).map((dot) => `${char} ${dot}`);
    });
    expect(thin).toEqual([]);
  });

  it('leans: the top of a straight stroke is 2 dots to the right of its foot', () => {
    const dots = places(dotsOf(boldText('H').letters));
    const left = (row: number): number => Math.min(...dots.filter(([, y]) => y === BOLD_OUTLINE + row).map(([x]) => x));
    expect(left(0) - left(BOLD_HEIGHT - 1)).toBe(2);
  });

  it('gives the letters, an outline of 1 dot around them and a block shade of 2 dots', () => {
    const { width, height, ...paths } = boldText('FUR & IRON');
    const [letters, outline, shade] = [dotsOf(paths.letters), dotsOf(paths.outline), dotsOf(paths.shade)];
    expect([BOLD_OUTLINE, BOLD_SHADE]).toEqual([1, 2]);
    expect(outline).toEqual(spread(letters, [-1, 0, 1].flatMap((dy) => [-1, 0, 1].map((dx) => [dx, dy] as const))));
    expect(shade).toEqual(spread(outline, [[0, 0], [1, 1], [2, 2]]));
    expect([width, height]).toEqual([boldTextWidth('FUR & IRON'), 15]);
    expect(places(shade).filter(([x, y]) => x < 0 || x >= width || y < 0 || y >= height)).toEqual([]);
  });

  it('puts a title line of 9 letters at size 3, and one of 14 letters at size 2, in 280 dots', () => {
    expect(boldTextWidth('M'.repeat(9)) * 3).toBeLessThanOrEqual(280);
    expect(boldTextWidth('M'.repeat(14)) * 2).toBeLessThanOrEqual(280);
  });

  it('shows a character with no glyph as a question mark, a space as no dots, and no text as no shape', () => {
    expect(hasBoldGlyph('~')).toBe(false);
    expect(boldText('~')).toEqual(boldText('?'));
    expect(hasBoldGlyph(' ')).toBe(true);
    expect(boldText(' ').letters).toBe('');
    expect(boldText('')).toEqual({ width: 0, height: 0, letters: '', outline: '', shade: '' });
  });
});

describe('the sounds of the cabinet', () => {
  it('has a recipe for each sound, with a pitch and a level that WebAudio can play', () => {
    for (const name of CABINET_SOUNDS) {
      expect(CABINET_RECIPES[name].length, name).toBeGreaterThan(0);
      for (const tone of CABINET_RECIPES[name]) {
        expect(Math.min(tone.from, tone.to), name).toBeGreaterThan(20);
        expect(tone.peak > 0.05 && tone.peak <= 0.5 && tone.attack > 0 && tone.decay > 0, name).toBe(true);
      }
    }
  });

  it('plays a sound for each row of the self test, for a coin and for START', () => {
    const page = title();
    expect(page.heard('row-ok')).toBe(6);
    page.tap(COIN, START);
    expect([page.heard('coin'), page.heard('start')]).toEqual([1, 1]);
  });

  it('plays the last 5 counts of the select screen, a cursor move and a take', () => {
    const page = select().tap({ x: 1 });
    expect(page.heard('cursor')).toBe(1);
    page.wait(20 * 60);
    expect(page.model.name).toBe('setup');
    expect([page.heard('count'), page.heard('take')]).toEqual([5, 1]);
  });

  it('plays the last 10 seconds of the game, TIME UP and GAME OVER', () => {
    const page = playing(720).wait(720 + data.game.timeUpTicks);
    expect([page.heard('clock'), page.heard('time-up'), page.heard('game-over')]).toEqual([10, 1, 1]);
    const ticks = page.sounds.filter((s) => s.name === 'clock').map((s) => s.tick);
    expect(ticks.slice(1).every((tick, i) => tick - (ticks[i] ?? 0) === 60)).toBe(true);
  });
});

describe('the player of the cabinet sounds, with no sound from the browser', () => {
  const noAudio = (): never => {
    throw new Error('no audio');
  };

  it('drops the sounds before the first key press', () => {
    const sound = createCabinetSound({ on: true, volume: 70 }, noAudio);
    expect(() => sound.note(['coin'])).not.toThrow();
    expect(sound.played).toBe(0);
  });

  it('plays on with no sound when the browser has no audio', () => {
    const sound = createCabinetSound({ on: true, volume: 70 }, noAudio);
    expect(() => {
      sound.wake();
      sound.note(['coin', 'start']);
      sound.toggle();
      sound.toggle();
    }).not.toThrow();
    expect(sound.played).toBe(0);
  });

  it('opens no audio while the sound is off', () => {
    let opened = 0;
    const sound = createCabinetSound({ on: false, volume: 70 }, () => {
      opened += 1;
      return noAudio();
    });
    sound.wake();
    expect(opened).toBe(0);
    sound.toggle();
    expect(opened).toBe(1);
  });
});

describe('the storage', () => {
  function fakeStore(text: string | null = null): TextStore & { text: string | null } {
    return {
      text,
      getItem(key) {
        return key === STORE_KEY ? this.text : null;
      },
      setItem(key, value) {
        if (key === STORE_KEY) this.text = value;
      },
    };
  }
  const record: StoredRecord = { ...firstRecord(data), counts: { ...firstRecord(data).counts, coinsIn: 7 } };
  const saved = (store: { text: string | null }): StoredRecord => JSON.parse(store.text ?? 'null') as StoredRecord;

  it('uses the key fb.arcade.v1', () => {
    expect(STORE_KEY).toBe('fb.arcade.v1');
  });

  it('gives back the record that it saved', () => {
    const store = fakeStore();
    createRecords(() => store, data).save(record);
    expect(createRecords(() => store, data).load()).toEqual(record);
  });

  it('gives no record for an empty store, for no store, for broken text and for a wrong record', () => {
    expect(createRecords(() => fakeStore(), data).load()).toBeNull();
    expect(createRecords(() => null, data).load()).toBeNull();
    expect(createRecords(() => fakeStore('{"version":'), data).load()).toBeNull();
    expect(createRecords(() => fakeStore(JSON.stringify({ ...record, version: 2 })), data).load()).toBeNull();
  });

  it('plays on when the browser forbids the store', () => {
    const records = createRecords(() => {
      throw new Error('forbidden');
    }, data);
    expect(records.load()).toBeNull();
    expect(() => records.save(record)).not.toThrow();
  });

  it('the coin mode of one load does not go to the store, but a change in the service menu does', () => {
    const store = fakeStore(JSON.stringify({ ...record, coinMode: 'two' }));
    const records = createRecords(() => store, data, 'one');
    const loaded = records.load();
    expect(loaded).toEqual({ ...record, coinMode: 'one' });
    records.save({ ...record, coinMode: 'one' });
    expect(saved(store).coinMode).toBe('two');
    records.save({ ...record, coinMode: 'free' });
    expect(saved(store).coinMode).toBe('free');
    records.save({ ...record, coinMode: 'one' });
    expect(saved(store).coinMode).toBe('one');
  });

  it('keeps a new name for the next power-on', () => {
    const store = fakeStore();
    const records = createRecords(() => store, data);
    const page = title().tap(COIN);
    for (const event of page.events) if (event.name === 'data_changed') records.save(event.detail.data);
    const next = new Page(undefined, records.load());
    expect(next.state.record.counts.coinsIn).toBe(1);
    expect(next.state.hasStored).toBe(true);
  });
});

describe('the URL options', () => {
  it('has the defaults of a normal page load', () => {
    expect(parseArcadeOptions('')).toEqual({
      seed: null, skip: 0, pause: false, sound: true, volume: 70, greybox: false, dot: null, twos: null, flashes: null, store: true, coin: null, playTicks: null,
    });
  });

  it('reads each option', () => {
    expect(parseArcadeOptions('?seed=7&skip=700&pause=1&sound=0&volume=30&greybox=1&dot=3&twos=0&flashes=0&store=0&coin=two&playticks=300')).toEqual({
      seed: 7, skip: 700, pause: true, sound: false, volume: 30, greybox: true, dot: 3, twos: false, flashes: false, store: false, coin: 'two', playTicks: 300,
    });
  });

  it('leaves out a value that is not right', () => {
    expect(parseArcadeOptions('seed=x&coin=three&playticks=0')).toMatchObject({ seed: null, coin: null, playTicks: null });
    expect(parseArcadeOptions('playticks=-5')).toMatchObject({ playTicks: null });
  });

  it('changes only the data that the options name', () => {
    expect(withOptions(data, NONE)).toEqual(data);
    const changed = withOptions(data, { ...NONE, seed: 9, coin: 'one', playTicks: 300, dot: 1, flashes: false });
    expect(changed.look).toEqual({ dot: 1, twos: true, flashes: false });
    expect(changed.game).toEqual({ ...data.game, seed: 9, ticks: 300 });
    expect(changed.coins).toEqual({ ...data.coins, defaultMode: 'one' });
    expect(new Page(() => changed).state.record.coinMode).toBe('one');
  });

  it('holds the settings that the options name, and no other one', () => {
    expect(lockedSettings(NONE)).toEqual([]);
    expect(lockedSettings(parseArcadeOptions('?dot=1'))).toEqual(['look.dot']);
    expect(lockedSettings(parseArcadeOptions('?playticks=300&dot=2&twos=0&flashes=0'))).toEqual(['game.ticks', 'look.dot', 'look.twos', 'look.flashes']);
  });
});
