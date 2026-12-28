// Loads a model when a fighter needs it, and frees models that no fighter uses. Pure: the caller gives the loader.

import type { LoadedModel } from './registry.ts';
import type { Skin } from './skins.ts';

/** The number of loaded models that the page keeps. It also limits the loads that run at the same time. */
export const MAX_MODELS = 4;

export interface ModelStore {
  /** Says which models the room uses now. It starts each load that is missing. Call it before each picture. */
  use(skins: readonly Skin[]): void;
  /** The loaded model, or null: it loads now, it waits for its load, or it did not load. */
  get(skin: Skin): LoadedModel | null;
  /** True while a model of the room is not here yet. A model that did not load does not count. */
  loading(): boolean;
}

export function createModelStore(load: (skin: Skin) => Promise<LoadedModel>, onError: (skin: Skin, error: unknown) => void): ModelStore {
  const models = new Map<Skin, LoadedModel>();
  const loads = new Set<Skin>();
  /** One failure gives one error, so the store does not try a file again. */
  const failed = new Set<Skin>();
  let room: ReadonlySet<Skin> = new Set();
  /** The number of the last `use` call that named the model. */
  const lastUse = new Map<Skin, number>();
  let uses = 0;

  const missing = (): Skin[] => [...room].filter((s) => !models.has(s) && !failed.has(s));

  /** A load that finds no free place waits. When a place is free, only a model that the room still uses gets it. */
  function startLoads(): void {
    for (const skin of missing()) if (!loads.has(skin) && loads.size < MAX_MODELS) void run(skin);
  }

  async function run(skin: Skin): Promise<void> {
    loads.add(skin);
    let model: LoadedModel | null = null;
    try {
      model = await load(skin);
    } catch (e) {
      failed.add(skin);
      onError(skin, e);
    }
    loads.delete(skin);
    if (model) {
      models.set(skin, model);
      freeModels();
    }
    startLoads();
  }

  /** Frees the models over the limit. The model with the oldest last use goes first. A model of the room stays. */
  function freeModels(): void {
    const unused = [...models.keys()].filter((s) => !room.has(s)).sort((a, b) => (lastUse.get(a) ?? 0) - (lastUse.get(b) ?? 0));
    for (const skin of unused.slice(0, Math.max(0, models.size - MAX_MODELS))) {
      models.get(skin)?.dispose();
      models.delete(skin);
    }
  }

  return {
    use(skins) {
      room = new Set(skins);
      uses += 1;
      for (const skin of room) lastUse.set(skin, uses);
      startLoads();
    },
    get: (skin) => models.get(skin) ?? null,
    loading: () => missing().length > 0,
  };
}
