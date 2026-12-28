// The stored record of the cabinet in the browser (docs/ARCADE.md, section 9). A caller gives the store, so a test can use a fake one.

import { checkStored, type ArcadeData, type CoinMode, type StoredRecord } from '../../arcade/index.ts';

export const STORE_KEY = 'fb.arcade.v1';

export type TextStore = Pick<Storage, 'getItem' | 'setItem'>;

export interface Records {
  /** The record for the power-on. Null: a new cabinet. */
  load(): StoredRecord | null;
  save(record: StoredRecord): void;
}

/**
 * `openStore` gives the store, or null for no storage. It can throw: a browser can forbid the storage. Then the cabinet plays with none.
 * `data` is the data of the file, with no URL option. `coin` is the coin mode of this load only: `save` keeps the mode of the store,
 * until the service menu changes it.
 */
export function createRecords(openStore: () => TextStore | null, data: ArcadeData, coin: CoinMode | null = null): Records {
  let ownMode: CoinMode = data.coins.defaultMode;
  let forced = coin;

  return {
    load() {
      let raw: unknown;
      try {
        raw = JSON.parse(openStore()?.getItem(STORE_KEY) ?? 'null');
      } catch {
        return null;
      }
      const stored = checkStored(raw, data).value;
      if (!stored) return null;
      ownMode = stored.coinMode;
      return forced === null ? stored : { ...stored, coinMode: forced };
    },
    save(record) {
      if (record.coinMode !== forced) forced = null;
      const kept = forced === null ? record : { ...record, coinMode: ownMode };
      try {
        openStore()?.setItem(STORE_KEY, JSON.stringify(kept));
      } catch {
        // The store is full or forbidden. The cabinet keeps the record until the page closes.
      }
    },
  };
}
