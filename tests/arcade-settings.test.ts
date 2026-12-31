// The settings record: its check, its overlay on the arcade data and the rule of the remap (docs/ARCADE.md, section 21).
import { describe, expect, it } from 'vitest';
import {
  checkSettings, effectiveData, EMPTY_SETTINGS, LAYOUT_INPUTS, withKey,
  type CustomLayout, type SettingKey, type SettingsRecord, type SettingsRules,
} from '../src/arcade/index.ts';
import { createRng, nextInt } from '../src/core/index.ts';
import { LAYOUTS, RESERVED_KEYS } from '../src/shell/input.ts';
import { loadArcadeContext } from './helpers/arcade-context.ts';

const { data, core } = loadArcadeContext();
const rules: SettingsRules = { data, fighterIds: core.content.fighters.map((f) => f.id), reservedKeys: RESERVED_KEYS };
const custom: CustomLayout = withKey(LAYOUTS.arrows, 'lp', 'KeyT', RESERVED_KEYS)!;

const full: SettingsRecord = {
  version: 1,
  keys: { layout: 'custom', custom },
  play: { inputMode: 'manual', speed: 'turbo', setup: false, turboTicks: 75, turbo2Ticks: 96 },
  game: { ticks: 1800, opponent: 'fox', opponentMode: 'jump', meterBars: 3, meterMode: 'refill' },
  look: { dot: 3, twos: false, flashes: false },
};
/** The part `look` with no choice. The empty record has no such part, and a record from before the look settings has none. */
const NO_LOOK: NonNullable<SettingsRecord['look']> = { dot: null, twos: null, flashes: null };

/** Each setting with a choice, and the place of its one value in the data. */
const SETTINGS: Record<SettingKey, { choice: unknown; path: readonly string[] }> = {
  'play.inputMode': { choice: 'manual', path: ['play', 'inputMode'] },
  'play.speed': { choice: 'turbo', path: ['play', 'speed'] },
  'play.setup': { choice: false, path: ['play', 'setup'] },
  'play.turboTicks': { choice: 75, path: ['play', 'speeds', 'turbo'] },
  'play.turbo2Ticks': { choice: 96, path: ['play', 'speeds', 'turbo2'] },
  'game.ticks': { choice: 1800, path: ['game', 'ticks'] },
  'game.opponent': { choice: 'fox', path: ['game', 'opponent'] },
  'game.opponentMode': { choice: 'jump', path: ['game', 'opponentMode'] },
  'game.meterBars': { choice: 3, path: ['game', 'meterBars'] },
  'game.meterMode': { choice: 'refill', path: ['game', 'meterMode'] },
  'look.dot': { choice: 3, path: ['look', 'dot'] },
  'look.twos': { choice: false, path: ['look', 'twos'] },
  'look.flashes': { choice: false, path: ['look', 'flashes'] },
};
const rows = Object.entries(SETTINGS).map(([key, { choice, path }]) => ({ key: key as SettingKey, choice, path }));

/** A copy of a value with one other value at this path. */
function withValue<T>(value: T, path: readonly string[], choice: unknown): T {
  const copy = structuredClone(value);
  let at = copy as Record<string, unknown>;
  for (const name of path.slice(0, -1)) at = at[name] as Record<string, unknown>;
  at[path.at(-1)!] = choice;
  return copy;
}

describe('effectiveData', () => {
  it('gives the data with no change for the empty record', () => {
    expect(effectiveData(data, EMPTY_SETTINGS)).toEqual(data);
  });

  it.each(rows)('changes only the value of $key', ({ key, choice, path }) => {
    const settings = withValue({ ...EMPTY_SETTINGS, look: NO_LOOK }, key.split('.'), choice);
    const changed = withValue(data, path, choice);
    expect(changed).not.toEqual(data);
    expect(effectiveData(data, settings)).toEqual(changed);
  });

  it.each(rows)('keeps the value of the data for $key in `locked`', ({ key, path }) => {
    let own: unknown = data;
    for (const name of path) own = (own as Record<string, unknown>)[name];
    expect(effectiveData(data, full, [key])).toEqual(withValue(effectiveData(data, full), path, own));
  });

  it('does not write into the data', () => {
    const before = structuredClone(data);
    effectiveData(data, full);
    expect(data).toEqual(before);
  });
});

describe('checkSettings', () => {
  it('takes the empty record and a full record', () => {
    expect(checkSettings(EMPTY_SETTINGS, rules)).toEqual(EMPTY_SETTINGS);
    expect(checkSettings(full, rules)).toEqual(full);
  });

  it.each([
    ['nothing', null], ['no value', undefined], ['a text', 'fb'], ['a number', 1], ['a list', [full]],
    ['another version', { ...full, version: 2 }], ['no version', { ...full, version: undefined }],
  ])('gives the empty record for %s', (_, raw) => {
    expect(checkSettings(raw, rules)).toEqual(EMPTY_SETTINGS);
  });

  it.each([
    ['keys', 'layout', 'other'], ['keys', 'custom', {}],
    ['play', 'inputMode', 'auto'], ['play', 'speed', 'slow'], ['play', 'setup', 1], ['play', 'turboTicks', 73], ['play', 'turbo2Ticks', '84'],
    ['game', 'ticks', 3601], ['game', 'opponent', 'nobody'], ['game', 'opponentMode', 'attack'], ['game', 'meterBars', 4],
    ['game', 'meterMode', 'full'], ['game', 'extra', 1], ['game', 'ticks', undefined],
    ['look', 'dot', 4], ['look', 'dot', '2'], ['look', 'twos', 1], ['look', 'flashes', 'off'], ['look', 'extra', 1], ['look', 'dot', undefined],
  ] as const)('empties only the part %s for a bad value of %s: %j', (part, key, value) => {
    const raw = { ...full, [part]: { ...full[part], [key]: value } };
    expect(checkSettings(raw, rules)).toEqual({ ...full, [part]: { ...EMPTY_SETTINGS, look: NO_LOOK }[part] });
  });

  it('keeps each choice of a record from before the look settings, and the look has its defaults', () => {
    const { look: _, ...old } = full;
    expect(checkSettings(JSON.parse(JSON.stringify(old)), rules)).toEqual(old);
    expect(effectiveData(data, old).look).toEqual(data.look);
    expect(effectiveData(data, old)).toEqual({ ...effectiveData(data, full), look: data.look });
  });

  it('empties a part that is missing', () => {
    expect(checkSettings({ version: 1, play: full.play }, rules)).toEqual({ ...EMPTY_SETTINGS, play: full.play });
  });
});

/** A layout as a page stored it before the two plane buttons. */
const oldLayout = (layout: Readonly<Record<string, string>>): Record<string, string> =>
  Object.fromEntries(Object.entries(layout).filter(([, input]) => !input.startsWith('plane-')));

describe('the check of a custom layout', () => {
  const keysWith = (layout: Record<string, string>): SettingsRecord['keys'] =>
    checkSettings({ ...full, keys: { layout: 'arrows', custom: layout } }, rules).keys;
  const without = (code: string): Record<string, string> => Object.fromEntries(Object.entries(custom).filter(([key]) => key !== code));

  it('takes 14 inputs with 14 different keys', () => {
    expect(Object.keys(custom)).toHaveLength(14);
    expect(keysWith(custom)).toEqual({ layout: 'arrows', custom });
  });

  it.each([
    ['13 inputs', without('KeyT')],
    ['13 inputs, with one plane button', without('KeyQ')],
    ['11 inputs and no plane button', oldLayout(without('KeyT'))],
    ['an old layout with an input two times', { ...oldLayout(without('KeyT')), KeyW: 'up' }],
    ['an old layout with a reserved key', { ...oldLayout(without('KeyT')), Enter: 'lp' }],
    ['an input with two keys', { ...custom, KeyW: 'up' }],
    ['14 keys with an input two times and one input missing', { ...without('KeyT'), KeyW: 'up' }],
    ['a reserved key', { ...without('KeyT'), Enter: 'lp' }],
    ['a key with no code', { ...without('KeyT'), '': 'lp' }],
    ['an unknown input', { ...without('KeyT'), KeyT: 'start' }],
  ])('refuses %s', (_, layout) => {
    expect(keysWith(layout)).toEqual(EMPTY_SETTINGS.keys);
  });

  it('refuses the choice `custom` with no custom layout', () => {
    expect(checkSettings({ ...full, keys: { layout: 'custom', custom: null } }, rules)).toEqual({ ...full, keys: EMPTY_SETTINGS.keys });
  });

  describe('of a stored layout with the 12 inputs from before the plane buttons', () => {
    /** The 12 old inputs, with these keys in the place of the first keys of `arrows`. */
    const oldWith = (...codes: string[]): Record<string, string> =>
      Object.fromEntries(Object.entries(oldLayout(LAYOUTS.arrows)).map(([code, input], i) => [codes[i] ?? code, input]));
    const spare = ['KeyF', 'KeyT', 'KeyG', 'KeyH', 'KeyY'];

    it.each(Object.entries(LAYOUTS))('gives the two keys of the preset %s when they are free', (_, preset) => {
      const old = oldLayout(preset);
      expect(Object.keys(old)).toHaveLength(12);
      expect(keysWith(old)).toEqual({ layout: 'arrows', custom: preset });
    });

    it.each([
      ['KeyQ', ['KeyQ'], 'KeyF', 'KeyE'],
      ['KeyE', ['KeyE'], 'KeyQ', 'KeyF'],
      ['the two keys', ['KeyQ', 'KeyE'], 'KeyF', 'KeyT'],
      ['the two keys and some spare keys', ['KeyQ', 'KeyE', 'KeyF', 'KeyG'], 'KeyT', 'KeyH'],
      ['the two keys and each spare key', ['KeyQ', 'KeyE', ...spare], 'KeyA', 'KeyD'],
    ])('gives the first free key, and changes no key of the player: %s in use', (_, used, back, front) => {
      const old = oldWith(...used);
      expect(Object.keys(old)).toHaveLength(12);
      expect(keysWith(old)).toEqual({ layout: 'arrows', custom: { ...old, [back]: 'plane-back', [front]: 'plane-front' } });
    });

    it('stays the choice of the player, and a second load changes nothing', () => {
      const first = checkSettings({ ...full, keys: { layout: 'custom', custom: oldWith('KeyQ') } }, rules);
      expect(first.keys.layout).toBe('custom');
      expect(checkSettings(JSON.parse(JSON.stringify(first)), rules)).toEqual(first);
    });
  });
});

describe('withKey', () => {
  it('gives a free key to the input, and the old key is free', () => {
    const { KeyA: _, ...others } = LAYOUTS.arrows;
    expect(withKey(LAYOUTS.arrows, 'lp', 'KeyT', RESERVED_KEYS)).toEqual({ ...others, KeyT: 'lp' });
  });

  it('changes the keys of two inputs when the key is taken', () => {
    expect(withKey(LAYOUTS.arrows, 'lp', 'KeyZ', RESERVED_KEYS)).toEqual({ ...LAYOUTS.arrows, KeyZ: 'lp', KeyA: 'lk' });
  });

  it('gives the same layout for the key that the input has', () => {
    expect(withKey(LAYOUTS.arrows, 'lp', 'KeyA', RESERVED_KEYS)).toEqual(LAYOUTS.arrows);
  });

  it('gives null for a reserved key and for a key with no code', () => {
    for (const code of [...RESERVED_KEYS, '', 'Unidentified']) expect(withKey(LAYOUTS.arrows, 'lp', code, RESERVED_KEYS)).toBeNull();
  });

  it('gives a layout with 14 different keys after each change', () => {
    const codes = [...Object.keys(LAYOUTS.arrows), ...Object.keys(LAYOUTS.classic), 'KeyT', 'KeyY', 'Numpad4', 'ShiftRight', 'Enter', 'KeyP'];
    const rng = createRng(1);
    let layout: CustomLayout = LAYOUTS.classic;
    for (let i = 0; i < 200; i++) {
      const input = LAYOUT_INPUTS[nextInt(rng, 0, LAYOUT_INPUTS.length - 1)]!;
      const code = codes[nextInt(rng, 0, codes.length - 1)]!;
      const next = withKey(layout, input, code, RESERVED_KEYS);
      expect(next === null).toBe(RESERVED_KEYS.has(code));
      if (!next) continue;
      layout = next;
      expect(layout[code]).toBe(input);
      expect(checkSettings({ ...full, keys: { layout: 'custom', custom: layout } }, rules).keys.custom).toEqual(layout);
    }
  });
});
