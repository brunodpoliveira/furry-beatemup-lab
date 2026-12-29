// The URL options of arcade.html (docs/ARCADE.md, section 16). Pure.
// The options with the same name as on the training page have the same meaning. `view.ts` reads `greybox` itself.

import { COIN_MODES, type ArcadeData, type CoinMode } from '../../arcade/index.ts';
import { parseShellOptions, type ShellOptions } from '../hook.ts';

export interface ArcadeOptions extends Pick<ShellOptions, 'skip' | 'pause' | 'sound' | 'volume' | 'greybox' | 'twos'> {
  /** `seed=N`: the seed of the score attack. Null: the seed of content/arcade.json. The demos keep their own seeds. */
  readonly seed: number | null;
  /** `store=0`: no storage, so each load is a new cabinet. */
  readonly store: boolean;
  /** `coin=free|one|two`: the coin mode of this load. Null: the stored mode. */
  readonly coin: CoinMode | null;
  /** `playticks=N`: the length of the score attack. Null: the length of content/arcade.json. */
  readonly playTicks: number | null;
}

export function parseArcadeOptions(search: string): ArcadeOptions {
  const q = new URLSearchParams(search);
  const { seed, skip, pause, sound, volume, greybox, twos } = parseShellOptions(search);
  const playTicks = q.get('playticks') ?? '';
  return {
    skip, pause, sound, volume, greybox, twos,
    seed: /^\d{1,9}$/.test(q.get('seed') ?? '') ? seed : null,
    store: q.get('store') !== '0',
    coin: COIN_MODES.find((mode) => mode === q.get('coin')) ?? null,
    playTicks: /^\d{1,9}$/.test(playTicks) && Number(playTicks) > 0 ? Number(playTicks) : null,
  };
}

/** The data of the cabinet with the options of this load. */
export function withOptions(data: ArcadeData, { seed, coin, playTicks }: Pick<ArcadeOptions, 'seed' | 'coin' | 'playTicks'>): ArcadeData {
  return {
    ...data,
    coins: { ...data.coins, defaultMode: coin ?? data.coins.defaultMode },
    game: { ...data.game, seed: seed ?? data.game.seed, ticks: playTicks ?? data.game.ticks },
  };
}
