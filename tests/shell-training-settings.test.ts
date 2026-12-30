// What the training room starts with, and what its keys save (GDD, sections 4 and 10).

import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { checkArcade, EMPTY_SETTINGS, LAYOUT_IDS, SPEEDS, type ArcadeData, type CustomLayout, type SettingsRecord } from '../src/arcade/index.ts';
import { createGame, hashState, PLAYER, step, type GameState } from '../src/core/index.ts';
import { buttonBit, DEFAULT_LAYOUT, inputFromKeys, LAYOUTS, RESERVED_KEYS } from '../src/shell/input.ts';
import { createSettingsStore, type SettingsStore } from '../src/shell/settings-store.ts';
import { nextSpeed } from '../src/shell/speed.ts';
import { layoutKeys, nextTrainingLayout, saveLayout, savePlay, startCommands, startConfig, trainingStart } from '../src/shell/training-settings.ts';
import { loadContext } from './helpers/context.ts';

const ctx = loadContext();
const { value: data } = checkArcade(JSON.parse(readFileSync('content/arcade.json', 'utf8')), ctx.content);
if (!data) throw new Error('content/arcade.json is DIRTY');
const { bars, barPoints } = ctx.content.rules.meter;

/** The layout `arrows` with T for the light punch. */
const custom: CustomLayout = Object.fromEntries(Object.entries(LAYOUTS.arrows).map(([code, input]) => [code === 'KeyA' ? 'KeyT' : code, input]));
const stored: SettingsRecord = {
  version: 1,
  keys: { layout: 'classic', custom },
  play: { inputMode: 'manual', speed: 'turbo2', setup: false, turboTicks: 66, turbo2Ticks: 96 },
  game: { ...EMPTY_SETTINGS.game, ticks: 1800, meterMode: 'normal' },
};

/** The data file with other values in its part `play`. */
const withPlay = (play: Partial<ArcadeData['play']>): ArcadeData => ({ ...data, play: { ...data.play, ...play } });

/** A browser with an empty store, or with these texts in it. Each call of the result opens a new page on that store. */
function browser(texts = new Map<string, string>()): () => SettingsStore {
  const store = { getItem: (key: string) => texts.get(key) ?? null, setItem: (key: string, text: string) => { texts.set(key, text); } };
  return () => createSettingsStore(() => store, { data: data!, fighterIds: ctx.content.fighters.map((f) => f.id), reservedKeys: RESERVED_KEYS });
}

/** The room of the page at its start and after its first tick. */
function room(bot: boolean): readonly [GameState, GameState] {
  const start = trainingStart(data!, EMPTY_SETTINGS, bot);
  const state = createGame({ seed: 1, ...startConfig(start, ctx) }, ctx);
  return [state, step(state, startCommands(start), ctx).state];
}

describe('trainingStart', () => {
  it('gives the values of the data file with the empty record, and the meter that fills again', () => {
    expect(trainingStart(data, EMPTY_SETTINGS, false)).toEqual({
      layout: DEFAULT_LAYOUT, custom: null, inputMode: data.play.inputMode, meterMode: 'refill', speed: data.play.speed, speeds: data.play.speeds,
    });
    for (const inputMode of ['easy', 'manual'] as const) {
      expect(trainingStart(withPlay({ inputMode }), EMPTY_SETTINGS, false).inputMode).toBe(inputMode);
    }
    for (const speed of SPEEDS) {
      expect(trainingStart(withPlay({ speed }), EMPTY_SETTINGS, false).speed).toBe(speed);
    }
  });

  it('gives the stored layout, mode, speed and turbo ticks', () => {
    expect(trainingStart(withPlay({ inputMode: 'easy', speed: 'normal' }), stored, false)).toEqual({
      layout: 'classic', custom, inputMode: 'manual', meterMode: 'refill', speed: 'turbo2', speeds: { ...data.play.speeds, turbo: 66, turbo2: 96 },
    });
  });

  it('gives classic, the manual mode, the normal meter and the normal speed to the bot, with each data file and each record', () => {
    const records: SettingsRecord[] = [EMPTY_SETTINGS, stored, { ...stored, keys: { layout: 'custom', custom } }];
    for (const inputMode of ['easy', 'manual'] as const) {
      for (const speed of SPEEDS) {
        for (const record of records) {
          expect(trainingStart(withPlay({ inputMode, speed }), record, true)).toEqual({
            layout: 'classic', custom: null, inputMode: 'manual', meterMode: 'normal', speed: 'normal', speeds: data.play.speeds,
          });
        }
      }
    }
  });
});

describe('the key 0', () => {
  it('goes to the custom layout only when the record has one', () => {
    const next = (own: CustomLayout | null) => LAYOUT_IDS.map((id) => nextTrainingLayout(id, own));
    expect(LAYOUT_IDS).toEqual(['arrows', 'classic', 'custom']);
    expect(next(custom)).toEqual(['classic', 'custom', 'arrows']);
    expect(next(null)).toEqual(['classic', 'arrows', 'arrows']);
  });

  it('gives the keys of the layout', () => {
    expect(layoutKeys('arrows', custom)).toBe(LAYOUTS.arrows);
    expect(layoutKeys('classic', custom)).toBe(LAYOUTS.classic);
    expect(inputFromKeys(new Set(['KeyT']), layoutKeys('custom', custom)).buttons).toBe(buttonBit('lp'));
  });
});

describe('the saved choices', () => {
  it('come back at the next start', () => {
    const open = browser();
    const page = open();
    const first = trainingStart(data, page.load(), false);
    const layout = nextTrainingLayout(first.layout, first.custom);
    const inputMode = first.inputMode === 'easy' ? 'manual' : 'easy';
    const speed = nextSpeed(first.speed);
    saveLayout(page, layout, first.custom);
    savePlay(page, { inputMode });
    savePlay(page, { speed });
    expect(trainingStart(data, open().load(), false)).toEqual({ ...first, layout, inputMode, speed });
  });

  it('change no other choice of the record', () => {
    const open = browser();
    const page = open();
    for (const part of ['keys', 'play', 'game'] as const) page.savePart(part, stored[part]);
    const keys = { layout: 'arrows', custom } as const;
    saveLayout(page, 'arrows', custom);
    expect(open().load()).toEqual({ ...stored, keys });
    savePlay(page, { speed: 'turbo' });
    expect(open().load()).toEqual({ ...stored, keys, play: { ...stored.play, speed: 'turbo' } });
    savePlay(page, { inputMode: 'easy' });
    expect(open().load()).toEqual({ ...stored, keys, play: { ...stored.play, speed: 'turbo', inputMode: 'easy' } });
  });

  it('keep a custom layout that the other page made after the start', () => {
    const open = browser();
    const page = open();
    open().savePart('keys', { layout: 'custom', custom });
    saveLayout(page, 'classic', null);
    expect(open().load().keys).toEqual({ layout: 'classic', custom });
  });
});

describe('a stored layout with a key of the dummy settings', () => {
  it.each(['BracketLeft', 'BracketRight', 'KeyR'])('does not count with %s, as with each reserved key, and the other choices stay', (code) => {
    const texts = new Map<string, string>();
    const open = browser(texts);
    open().savePart('play', stored.play);
    open().savePart('keys', { layout: 'custom', custom });
    expect(trainingStart(data, open().load(), false)).toMatchObject({ layout: 'custom', custom });
    // The text of an old page, from before the key was reserved.
    for (const [name, text] of texts) texts.set(name, text.replace('"KeyT"', `"${code}"`));
    expect([...texts.values()].join()).toContain(`"${code}":"lp"`);
    const record = open().load();
    expect(record.keys).toEqual(EMPTY_SETTINGS.keys);
    expect(trainingStart(data, record, false)).toMatchObject({ layout: DEFAULT_LAYOUT, custom: null, speed: stored.play.speed });
  });
});

describe('the room at the start', () => {
  it('has a full meter before the first tick, and the meter mode from the first tick on', () => {
    const [before, after] = room(false);
    expect(before.fighters[PLAYER]).toMatchObject({ inputMode: data.play.inputMode, meter: bars * barPoints });
    expect(after.fighters[PLAYER]?.meter).toBe(bars * barPoints);
    expect(after.training.meterMode).toBe('refill');
  });

  it('has the dummy on the middle plane, and it stands', () => {
    for (const bot of [false, true]) {
      for (const { training } of room(bot)) expect(training).toMatchObject({ dummyPlane: 'middle', dummyHeight: 'stand', dummyPlaneTicks: 0 });
    }
  });

  it('is the room of a scenario when the bot plays', () => {
    const plain = createGame({ seed: 1 }, ctx);
    const [before, after] = room(true);
    expect(hashState(before)).toBe(hashState(plain));
    expect(hashState(after)).toBe(hashState(step(plain, [], ctx).state));
  });
});
