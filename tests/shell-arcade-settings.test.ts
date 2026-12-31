// The pages GAME SETTINGS and CONTROLS on the screen, and the speed of the page loop, with no browser (docs/ARCADE.md, sections 23 and 24).
import { describe, expect, it } from 'vitest';
import {
  createCabinet, effectiveContext, EMPTY_SETTINGS, LAYOUT_INPUTS, ROW_SETTINGS, stepCabinet, withChoice,
  type ArcadeContext, type CabinetInput, type CabinetState, type SettingsRecord,
} from '../src/arcade/index.ts';
import { makeContext } from '../src/core/index.ts';
import { cabinetSounds } from '../src/shell/arcade/cabinet-sounds.ts';
import { loopTicks } from '../src/shell/arcade/loop-speed.ts';
import { hasGlyph } from '../src/shell/arcade/pixel-font.ts';
import { screenModel, type ScreenModel } from '../src/shell/arcade/screen-model.ts';
import { FRAME_HEIGHT, FRAME_WIDTH, lineArea, MARGIN } from '../src/shell/arcade/screen-parts.ts';
import { buttonBit } from '../src/shell/input.ts';
import { frameTicks } from '../src/shell/speed.ts';
import { loadArcadeContext } from './helpers/arcade-context.ts';

const ctx = loadArcadeContext();
const { data, core } = ctx;
const { rows } = data.words.service.settings;
const FIGHTERS = core.content.fighters.map((f) => f.id);

type Input = Partial<CabinetInput>;
const NOTHING: CabinetInput = { x: 0, z: 0, buttons: 0, start: false, coin: false, service: false, demo: [], key: null };
const START: Input = { start: true };
const TAKE: Input = { buttons: buttonBit('lp') };

function play(state: CabinetState, inputs: readonly Input[], on = ctx): CabinetState {
  return inputs.flatMap((input) => [input, {}]).reduce((now: CabinetState, input: Input) => stepCabinet(now, { ...NOTHING, ...input }, on).state, state);
}
const wait = (state: CabinetState, ticks: number, on = ctx): CabinetState => {
  let now = state;
  for (let i = 0; i < ticks; i++) now = stepCabinet(now, NOTHING, on).state;
  return now;
};

/** The page GAME SETTINGS with these settings. The cursor is on the row with this index. */
function openPage(settings: SettingsRecord = EMPTY_SETTINGS, row = 0, on = ctx): CabinetState {
  const state = play(createCabinet(on, null, settings), [START, { service: true }, { z: 1 }, TAKE, ...Array<Input>(row).fill({ z: 1 })], on);
  expect(state.screen).toMatchObject({ phase: 'service', open: 'game-settings', row });
  return state;
}
const text = (model: ScreenModel, id: string): string | undefined => model.lines.find((l) => l.id === id)?.text;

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

describe('the page GAME SETTINGS', () => {
  it('shows the fourteen rows of the design with the values of the data file', () => {
    const model = screenModel(openPage(), ctx);
    expect(rows.map(({ id }) => [text(model, `row-${id}`), text(model, `value-${id}`)])).toEqual([
      ['INPUT MODE', 'EASY'], ['GAME SPEED', 'NORMAL'], ['MODE SELECT', 'ON'], ['TURBO TICKS', '72'], ['TURBO 2 TICKS', '84'],
      ['GAME TIME', '60 SECONDS'], ['OPPONENT', 'TRAINING DUMMY'], ['OPPONENT ACTION', 'STAND'], ['METER AT START', '0 OF 3 BARS'],
      ['METER MODE', 'NORMAL'], ['DOT SIZE', '2'], ['POSES ON TWOS', 'ON'], ['LARGE FLASHES', 'ON'], ['FACTORY SETTINGS', undefined],
    ]);
    expect([text(model, 'title'), text(model, 'back')]).toEqual(['GAME SETTINGS', 'STICK, ATTACK - CHANGE   SERVICE - BACK']);
  });

  it.each(rows.map((row, i) => [row.id, i] as const))('marks the row %s under the cursor', (id, i) => {
    const model = screenModel(openPage(EMPTY_SETTINGS, i), ctx);
    const at = (line: string) => model.lines.find((l) => l.id === line);
    expect(model.cursor).toBe(i);
    expect(at('cursor')?.y).toBe(at(`row-${id}`)?.y);
    expect(model.lines.filter((l) => l.id.startsWith('row-') && l.color === 'gold').map((l) => l.id)).toEqual([`row-${id}`]);
  });

  it.each([
    ['input-mode', ['MANUAL', 'EASY']], ['game-speed', ['TURBO', 'TURBO 2', 'NORMAL']], ['mode-select', ['OFF', 'ON']],
    ['game-time', ['90 SECONDS', '120 SECONDS', '180 SECONDS', '30 SECONDS', '60 SECONDS']],
    ['opponent-action', ['JUMP', 'GUARD ALL', 'GUARD AFTER HIT', 'STAND']],
    ['meter-at-start', ['1 OF 3 BARS', '2 OF 3 BARS', '3 OF 3 BARS', '0 OF 3 BARS']], ['meter-mode', ['REFILL', 'NORMAL']],
    ['dot-size', ['3', '1', '2']], ['poses-on-twos', ['OFF', 'ON']], ['large-flashes', ['OFF', 'ON']],
  ] as const)('shows each choice of %s after a press', (id, wanted) => {
    let state = openPage(EMPTY_SETTINGS, rows.findIndex((r) => r.id === id));
    expect(wanted.map(() => {
      state = play(state, [{ x: 1 }]);
      return text(screenModel(state, ctx), `value-${id}`);
    })).toEqual(wanted);
  });

  it('asks for the second press on FACTORY SETTINGS, then shows DONE', () => {
    let state = openPage(EMPTY_SETTINGS, rows.length - 1);
    const seen = [1, 2].map(() => {
      state = play(state, [TAKE]);
      expect(problems(screenModel(state, ctx))).toEqual([]);
      return text(screenModel(state, ctx), 'value-factory-settings');
    });
    expect(seen).toEqual(['PRESS AGAIN TO RESET', 'DONE']);
  });

  it('shows the time of the URL option as a dim value', () => {
    const on: ArcadeContext = { ...ctx, data: { ...data, game: { ...data.game, ticks: 600 } }, locked: ['game.ticks'] };
    const { lines } = screenModel(openPage(EMPTY_SETTINGS, 5, on), on);
    expect(lines.filter((l) => l.id.startsWith('value-') && l.color === 'dim').map((l) => l.text)).toEqual(['10 SECONDS']);
  });

  it('has its texts in the right places with each choice, with the longest one of each row, and with a very long name', () => {
    /** The settings with the longest choice of each row. */
    let all: SettingsRecord = EMPTY_SETTINGS;
    for (const [i, { id }] of rows.entries()) {
      if (id === 'factory-settings') continue;
      const page = openPage(EMPTY_SETTINGS, i);
      let longest = 0;
      for (const choice of ROW_SETTINGS[id].choices(data, FIGHTERS)) {
        const model = screenModel({ ...page, settings: withChoice(EMPTY_SETTINGS, id, choice) }, ctx);
        expect(problems(model), `${id} ${choice}`).toEqual([]);
        const { length } = text(model, `value-${id}`) ?? '';
        expect(length, `${id} ${choice}`).toBeGreaterThan(0);
        if (length > longest) {
          longest = length;
          all = withChoice(all, id, choice);
        }
      }
    }
    expect(problems(screenModel(openPage(all, rows.length - 1), ctx))).toEqual([]);
    const fighters = core.content.fighters.map((f) => ({ ...f, name: 'A fighter with a name that is too long for the page' }));
    const on = { ...ctx, core: makeContext({ ...core.content, fighters }) };
    expect(problems(screenModel(openPage(all, 6, on), on))).toEqual([]);
  });
});

describe('the page CONTROLS', () => {
  /** The page CONTROLS with this layout and the cursor on this row. */
  const openControls = (keys: SettingsRecord['keys'], row = 0): CabinetState => {
    const state = play(createCabinet(ctx, null, { ...EMPTY_SETTINGS, keys }), [START, { service: true }, { z: 1 }, { z: 1 }, TAKE, ...Array<Input>(row).fill({ z: 1 })]);
    expect(state.screen).toMatchObject({ phase: 'service', open: 'controls', row, remap: 'idle' });
    return state;
  };
  const ids = ['layout', ...LAYOUT_INPUTS];
  const values = (model: ScreenModel): (string | undefined)[] => ids.map((id) => text(model, `value-${id}`));

  it('shows the layout and each input with the name of its key', () => {
    const model = screenModel(openControls(EMPTY_SETTINGS.keys), ctx);
    expect(ids.map((id) => text(model, `row-${id}`)))
      .toEqual(['LAYOUT', 'UP', 'DOWN', 'LEFT', 'RIGHT', 'LP', 'MP', 'HP', 'LK', 'MK', 'HK', 'JUMP', 'GUARD', 'PLANE BACK', 'PLANE FRONT']);
    expect(values(model)).toEqual(['ARROWS', '↑', '↓', '←', '→', 'A', 'S', 'D', 'Z', 'X', 'C', 'SPACE', 'SHIFT', 'Q', 'E']);
    expect([text(model, 'title'), text(model, 'back')]).toEqual(['CONTROLS', 'STICK - MOVE   ATTACK - CHANGE   SERVICE - BACK']);
    expect(values(screenModel(openControls({ layout: 'classic', custom: null }), ctx)).slice(0, 6)).toEqual(['CLASSIC', 'W', 'S', 'A', 'D', 'U']);
  });

  it('marks the row under the cursor, and says there that it waits or that the key is refused', () => {
    const page = openControls(EMPTY_SETTINGS.keys, 5);
    const wait = play(page, [TAKE]);
    const refused = play(wait, [{ key: 'Enter' }]);
    const seen = [page, wait, refused].map((state) => {
      const model = screenModel(state, ctx);
      const at = (id: string) => model.lines.find((l) => l.id === id);
      expect(model.cursor).toBe(5);
      expect([at('cursor')?.y, at('prompt')?.y ?? at('row-lp')?.y]).toEqual([at('row-lp')?.y, at('row-lp')?.y]);
      return [text(model, 'prompt'), text(model, 'back')];
    });
    expect(seen).toEqual([
      [undefined, 'STICK - MOVE   ATTACK - CHANGE   SERVICE - BACK'], ['PRESS A KEY', 'SERVICE - STOP'], ['USE ANOTHER KEY', 'SERVICE - STOP'],
    ]);
  });

  it('has its texts in the right places on each row, with the names R SHIFT and NUM 4 and with the longest names', () => {
    const long = ['ShiftRight', 'Numpad4', 'BracketLeft', 'BracketRight', 'Backslash', 'Semicolon', 'NumpadMultiply'];
    const codes = [...long, ...Array.from({ length: LAYOUT_INPUTS.length }, (_, i) => `Numpad${i}`).filter((code) => !long.includes(code))];
    const custom = Object.fromEntries(LAYOUT_INPUTS.map((input, i) => [codes[i] ?? '', input]));
    const keys: SettingsRecord['keys'] = { layout: 'custom', custom };
    expect(values(screenModel(openControls(keys), ctx)).slice(0, 3)).toEqual(['CUSTOM', 'R SHIFT', 'NUM 4']);
    ids.forEach((id, row) => {
      const page = openControls(keys, row);
      const states = row === 0 ? [page] : [page, play(page, [TAKE]), play(page, [TAKE, { key: 'KeyP' }])];
      for (const state of states) expect(problems(screenModel(state, ctx)), id).toEqual([]);
    });
  });
});

describe('the speed of the page loop', () => {
  const settings: SettingsRecord = { ...EMPTY_SETTINGS, play: { ...EMPTY_SETTINGS.play, speed: 'turbo2', turbo2Ticks: 96 } };
  /** A game of 10 ticks, so each phase after it comes soon. */
  const short: ArcadeContext = { ...ctx, data: { ...data, game: { ...data.game, ticks: 10 } } };
  const ticksOf = (state: CabinetState): number => loopTicks(state, effectiveContext(state, short).data);
  const game = (choice: SettingsRecord): CabinetState => play(createCabinet(short, null, choice), [START, START, START, START], short);

  it.each([['normal', 60], ['turbo', 72], ['turbo2', 84]] as const)('is the one of %s in a game: %i ticks', (speed, ticks) => {
    const state = game({ ...EMPTY_SETTINGS, play: { ...EMPTY_SETTINGS.play, speed } });
    expect(state.screen.phase).toBe('playing');
    expect(ticksOf(state)).toBe(ticks);
  });

  it('is the chosen number of ticks while the clock of the game counts, and 60 in each other case', () => {
    const seen = new Map<string, Set<number>>();
    const note = (state: CabinetState): void => {
      const { screen } = state;
      const name = screen.phase === 'attract' ? screen.page : screen.phase === 'playing' && screen.timeUp ? 'timeup' : screen.phase;
      seen.set(name, (seen.get(name) ?? new Set()).add(ticksOf(state)));
    };
    let state = createCabinet(short, null, settings);
    for (let i = 0; i < 630 + 480 + 1200 + 480 + 480; i++) {
      note(state);
      state = wait(state, 1, short);
    }
    note(play(state, [{ service: true }], short));
    state = play(state, [START], short);
    note(state);
    state = play(state, [START], short);
    note(state);
    state = play(state, [START], short);
    // The score gives a place in the table, so the name entry comes too.
    if (state.screen.phase !== 'playing') throw new Error('no game');
    state ={ ...state, screen: { ...state.screen, score: 1_000_000 } };
    while (state.screen.phase !== 'initials') {
      note(state);
      state = wait(state, 1, short);
    }
    note(state);
    expect([...seen.get('playing') ?? []]).toEqual([96]);
    seen.delete('playing');
    expect([...seen.keys()].toSorted()).toEqual([
      'demo', 'gameover', 'howto', 'initials', 'logo', 'notice', 'scores', 'select', 'selftest', 'service', 'setup', 'timeup', 'title',
    ]);
    for (const [name, ticks] of seen) expect([...ticks], name).toEqual([60]);
  });

  it('has one sound when the page MOVE LIST opens, and one when it closes', () => {
    let state = game(EMPTY_SETTINGS);
    const sounds = [START, {}, START, {}].map((input) => {
      const step = stepCabinet(state, { ...NOTHING, ...input }, short);
      state = step.state;
      return cabinetSounds(step.events, state, short).filter((name) => name !== 'clock');
    });
    expect(sounds).toEqual([['take'], [], ['take'], []]);
  });

  it('gives 96 ticks for 60 frames of a game', () => {
    const perSecond = ticksOf(game(settings));
    let [acc, total] = [0, 0];
    for (let i = 0; i < 60; i++) {
      const due = frameTicks(acc, 1000 / 60, perSecond, false);
      acc = due.accMs;
      total += due.ticks;
    }
    expect(Math.abs(total - 96)).toBeLessThanOrEqual(1);
  });
});
