// The settings record in the store of the browser (docs/ARCADE.md, section 21).
import { describe, expect, it } from 'vitest';
import { EMPTY_SETTINGS, LAYOUT_IDS, type CustomLayout, type SettingsRecord, type SettingsRules } from '../src/arcade/index.ts';
import type { TextStore } from '../src/shell/arcade/storage.ts';
import { DEFAULT_LAYOUT, LAYOUTS, RESERVED_KEYS } from '../src/shell/input.ts';
import { createSettingsStore, SETTINGS_KEY } from '../src/shell/settings-store.ts';
import { loadArcadeContext } from './helpers/arcade-context.ts';

const { data, core } = loadArcadeContext();
const rules: SettingsRules = { data, fighterIds: core.content.fighters.map((f) => f.id), reservedKeys: RESERVED_KEYS };
const play: SettingsRecord['play'] = { ...EMPTY_SETTINGS.play, speed: 'turbo' };
const game: SettingsRecord['game'] = { ...EMPTY_SETTINGS.game, ticks: 1800 };

/** A store in memory. The map shows what it holds. */
function memory(text?: string): { texts: Map<string, string>; store: TextStore } {
  const texts = new Map<string, string>(text === undefined ? [] : [[SETTINGS_KEY, text]]);
  return { texts, store: { getItem: (key) => texts.get(key) ?? null, setItem: (key, value) => { texts.set(key, value); } } };
}

describe('load', () => {
  it.each([['no text', undefined], ['bad JSON', '{'], ['an empty text', ''], ['another version', '{"version":2}']])('gives the empty record for %s', (_, text) => {
    expect(createSettingsStore(() => memory(text).store, rules).load()).toEqual(EMPTY_SETTINGS);
  });

  it('gives the stored record', () => {
    const record = { ...EMPTY_SETTINGS, play, game };
    expect(createSettingsStore(() => memory(JSON.stringify(record)).store, rules).load()).toEqual(record);
  });

  it('gives the empty record with no store and with a forbidden store', () => {
    expect(createSettingsStore(() => null, rules).load()).toEqual(EMPTY_SETTINGS);
    expect(createSettingsStore(() => { throw new Error('forbidden'); }, rules).load()).toEqual(EMPTY_SETTINGS);
  });
});

describe('savePart', () => {
  it('writes one part under its own key', () => {
    const { texts, store } = memory();
    createSettingsStore(() => store, rules).savePart('play', play);
    expect([...texts.keys()]).toEqual(['fb.settings.v1']);
    expect(JSON.parse(texts.get(SETTINGS_KEY)!)).toEqual({ ...EMPTY_SETTINGS, play });
  });

  it('keeps the two other parts, also when another page changed them after the load', () => {
    const { store } = memory();
    const [one, two] = [createSettingsStore(() => store, rules), createSettingsStore(() => store, rules)];
    expect(one.load()).toEqual(EMPTY_SETTINGS);
    two.savePart('game', game);
    two.savePart('keys', { layout: 'classic', custom: null });
    one.savePart('play', play);
    expect(two.load()).toEqual({ version: 1, keys: { layout: 'classic', custom: null }, play, game });
  });

  it('writes nothing and throws nothing with no store', () => {
    const settings = createSettingsStore(() => null, rules);
    expect(() => settings.savePart('play', play)).not.toThrow();
    expect(settings.load()).toEqual(EMPTY_SETTINGS);
  });

  it('throws nothing with a forbidden store and with a full store', () => {
    const { store } = memory();
    const fullStore: TextStore = { ...store, setItem: () => { throw new Error('full'); } };
    expect(() => createSettingsStore(() => { throw new Error('forbidden'); }, rules).savePart('play', play)).not.toThrow();
    expect(() => createSettingsStore(() => fullStore, rules).savePart('play', play)).not.toThrow();
  });
});

describe('the presets of the shell', () => {
  it('have the ids of the record, and each one is a good custom layout', () => {
    expect(LAYOUT_IDS).toEqual([...Object.keys(LAYOUTS), 'custom']);
    expect(LAYOUT_IDS).toContain(DEFAULT_LAYOUT);
    const settings = createSettingsStore(((store) => () => store)(memory().store), rules);
    for (const custom of Object.values(LAYOUTS) as CustomLayout[]) {
      settings.savePart('keys', { layout: 'custom', custom });
      expect(settings.load().keys).toEqual({ layout: 'custom', custom });
    }
  });
});
