// The settings record in the browser (docs/ARCADE.md, section 21). It is for the two pages. A caller gives the store, so a test can use a fake one.

import { checkSettings, type SettingsPart, type SettingsRecord, type SettingsRules } from '../arcade/index.ts';
import type { TextStore } from './arcade/storage.ts';

export const SETTINGS_KEY = 'fb.settings.v1';

export interface SettingsStore {
  /** The stored record, or the empty record. */
  load(): SettingsRecord;
  /** Changes one part. The other parts come from the store, because the other page can change them at any time. */
  savePart<P extends SettingsPart>(part: P, value: SettingsRecord[P]): void;
}

/** `openStore` gives the store, or null for no storage. It can throw: a browser can forbid the storage. Then nothing is stored. */
export function createSettingsStore(openStore: () => TextStore | null, rules: SettingsRules): SettingsStore {
  function load(): SettingsRecord {
    let raw: unknown = null;
    try {
      raw = JSON.parse(openStore()?.getItem(SETTINGS_KEY) ?? 'null');
    } catch {
      // The text is not JSON, or the store is forbidden.
    }
    return checkSettings(raw, rules);
  }

  return {
    load,
    savePart(part, value) {
      const text = JSON.stringify({ ...load(), [part]: value });
      try {
        openStore()?.setItem(SETTINGS_KEY, text);
      } catch {
        // The store is full or forbidden. The page keeps its choice until it closes.
      }
    },
  };
}
