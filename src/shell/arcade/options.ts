// The URL options of arcade.html (docs/ARCADE.md, section 16). Pure.
// The options with the same name as on the training page have the same meaning. `view.ts` reads `greybox` itself.

import { COIN_MODES, type ArcadeData, type CoinMode, type SettingKey } from '../../arcade/index.ts';
import { parseShellOptions, type ShellOptions } from '../hook.ts';
import { lookWith, type LookOptions } from '../look/settings.ts';

export interface ArcadeOptions extends Pick<ShellOptions, 'skip' | 'pause' | 'sound' | 'volume' | 'greybox'>, LookOptions {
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
  const { seed, skip, pause, sound, volume, greybox, dot, twos, flashes } = parseShellOptions(search);
  const playTicks = q.get('playticks') ?? '';
  return {
    skip, pause, sound, volume, greybox, dot, twos, flashes,
    seed: /^\d{1,9}$/.test(q.get('seed') ?? '') ? seed : null,
    store: q.get('store') !== '0',
    coin: COIN_MODES.find((mode) => mode === q.get('coin')) ?? null,
    playTicks: /^\d{1,9}$/.test(playTicks) && Number(playTicks) > 0 ? Number(playTicks) : null,
  };
}

/** The data of the cabinet with the options of this load. */
export function withOptions(data: ArcadeData, options: Pick<ArcadeOptions, 'seed' | 'coin' | 'playTicks' | keyof LookOptions>): ArcadeData {
  const { seed, coin, playTicks } = options;
  return {
    ...data,
    coins: { ...data.coins, defaultMode: coin ?? data.coins.defaultMode },
    game: { ...data.game, seed: seed ?? data.game.seed, ticks: playTicks ?? data.game.ticks },
    look: lookWith(data.look, options),
  };
}

/** The settings that an option of this load holds. The option wins over the stored value, and GAME SETTINGS does not change it. */
export function lockedSettings({ playTicks, dot, twos, flashes }: Pick<ArcadeOptions, 'playTicks' | keyof LookOptions>): SettingKey[] {
  const held: [SettingKey, unknown][] = [['game.ticks', playTicks], ['look.dot', dot], ['look.twos', twos], ['look.flashes', flashes]];
  return held.flatMap(([key, value]) => (value === null ? [] : [key]));
}
