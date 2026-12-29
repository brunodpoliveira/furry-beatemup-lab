// Lead-only. The M3 shell contract: the URL options and the test hook that `fb shots` and `fb perf` read.
// docs/CONTRACT.md, section 7, describes both.

import type { FighterStatus } from '../core/index.ts';
import { DOTS, type LookOptions } from './look/settings.ts';

/**
 * The options in the page URL. All are optional. The options of the look are null with no value: then the settings give it.
 * `dot=1`, `dot=2` or `dot=3`: the size of a dot of the 3D picture.
 * `twos=0`: a body shows a new pose on each tick. `twos=1`: on each second tick.
 * `flashes=0`: no large flashes. `flashes=1`: with them.
 */
export interface ShellOptions extends LookOptions {
  /** The seed of the game. Default: 1. The training room has no random part yet. */
  readonly seed: number;
  /** `skip=N`: step N ticks at once before the first frame. */
  readonly skip: number;
  /** `pause=1`: the clock stops after the skip. The page shows one fixed state. */
  readonly pause: boolean;
  /** `boxes=1`: the hit boxes, the body boxes and the push boxes show at the start. */
  readonly boxes: boolean;
  /** `hud=0`: no training displays. */
  readonly hud: boolean;
  /** `bot=1`: the real-input driver plays the training script in place of the keyboard. */
  readonly bot: boolean;
  /** `greybox=1`: plain boxes for the fighters, and no model file. */
  readonly greybox: boolean;
  /** `shake=N`: the size of the shakes and of the camera move toward a hit, in percent. Default: 100. 0: none. */
  readonly shake: number;
  /** `sound=0`: the sound is off at the start. The V key turns it on. */
  readonly sound: boolean;
  /** `volume=N`: the volume of the sound in percent, from 0 to 100. Default: 70. */
  readonly volume: number;
  /** `p1=<fighter id>`: the fighter of the player, an id of fighters.json. Default: fox. */
  readonly p1: string;
  /** `p2=<fighter id>`: the fighter that is the dummy. Default: dummy. */
  readonly p2: string;
}

/** The largest value of the option `shake`. */
export const MAX_SHAKE_PERCENT = 200;
/** The largest value of the option `volume`. */
export const MAX_VOLUME_PERCENT = 100;

const int = (v: string | null): number | null => (v !== null && /^\d{1,9}$/.test(v) ? Number(v) : null);
/** `1` is on and `0` is off. Null: no option, or another value. */
const flag = (v: string | null): boolean | null => (v === '1' ? true : v === '0' ? false : null);

export function parseShellOptions(search: string): ShellOptions {
  const q = new URLSearchParams(search);
  return {
    seed: int(q.get('seed')) ?? 1,
    skip: int(q.get('skip')) ?? 0,
    pause: q.get('pause') === '1',
    boxes: q.get('boxes') === '1',
    hud: q.get('hud') !== '0',
    bot: q.get('bot') === '1',
    greybox: q.get('greybox') === '1',
    shake: Math.min(int(q.get('shake')) ?? 100, MAX_SHAKE_PERCENT),
    sound: q.get('sound') !== '0',
    volume: Math.min(int(q.get('volume')) ?? 70, MAX_VOLUME_PERCENT),
    p1: q.get('p1') ?? 'fox',
    p2: q.get('p2') ?? 'dummy',
    dot: DOTS.find((dot) => String(dot) === q.get('dot')) ?? null,
    twos: flag(q.get('twos')),
    flashes: flag(q.get('flashes')),
  };
}

/** The errors of the options `p1` and `p2`. `ids` are the ids of fighters.json. Empty: both are right. */
export function fighterErrors({ p1, p2 }: Pick<ShellOptions, 'p1' | 'p2'>, ids: readonly string[]): string[] {
  return Object.entries({ p1, p2 })
    .filter(([, id]) => !ids.includes(id))
    .map(([name, id]) => `${name}=${id}: there is no fighter with this id. Use one of: ${ids.join(', ')}`);
}

/** The number of frame times that the hook keeps. */
export const FRAME_SAMPLES = 600;

/**
 * The test hook on `window.__fb`. The shell writes it. Tools only read it.
 * The shell never reads it back to change the game.
 */
export interface ShellHook {
  /** True after the first frame with the URL options applied, and with the models loaded. Shots wait for it. */
  ready: boolean;
  tick: number;
  /** The status of each fighter, for a check of a shot. */
  statuses: FighterStatus[];
  /** The work time of each frame in ms (input, steps and drawing), the last FRAME_SAMPLES frames. */
  frameMs: number[];
  /** The number of sound cues that the page played. 0 before the first key press: the browser blocks the sound until then. */
  sounds: number;
  /** Content problems or errors that the page shows. Empty when all is well. */
  errors: string[];
}

declare global {
  interface Window {
    __fb?: ShellHook;
  }
}

/** Adds one frame time and keeps the last FRAME_SAMPLES. */
export function recordFrame(hook: ShellHook, ms: number): void {
  hook.frameMs.push(ms);
  if (hook.frameMs.length > FRAME_SAMPLES) hook.frameMs.splice(0, hook.frameMs.length - FRAME_SAMPLES);
}
