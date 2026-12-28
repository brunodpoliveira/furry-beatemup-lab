// Plays the sounds of the cabinet. `../sound.ts` plays only its own recipes, so this small player has the rest.
// It uses the master chain of that module, with its limit and its volume.

import { createDesk, type Desk } from '../sound.ts';
import { CABINET_RECIPES, type CabinetSoundName } from './cabinet-sounds.ts';

/** The end of an envelope. An exponential ramp cannot reach 0. */
const SILENCE = 0.001;

function playSound({ audio, input }: Desk, name: CabinetSoundName, at: number): void {
  for (const tone of CABINET_RECIPES[name]) {
    const start = at + (tone.delay ?? 0);
    const stop = start + tone.attack + tone.decay;
    const source = audio.createOscillator();
    source.type = tone.source;
    source.frequency.setValueAtTime(tone.from, start);
    source.frequency.exponentialRampToValueAtTime(tone.to, stop);
    const env = audio.createGain();
    env.gain.setValueAtTime(SILENCE, start);
    env.gain.linearRampToValueAtTime(tone.peak, start + tone.attack);
    env.gain.exponentialRampToValueAtTime(SILENCE, stop);
    source.connect(env).connect(input);
    source.start(start);
    source.stop(stop);
  }
}

export interface CabinetSound {
  /** Call it on a key press or a button press. A browser permits sound only after one. */
  wake(): void;
  note(names: readonly CabinetSoundName[]): void;
  /** Turns the sound off or on. */
  toggle(): void;
  /** The number of sounds that started. A sound does not count while the player is off or the browser blocks it. */
  readonly played: number;
}

/** `openAudio` gives the audio context that the fight sounds use too. */
export function createCabinetSound(options: { readonly on: boolean; readonly volume: number }, openAudio: () => AudioContext): CabinetSound {
  let { on } = options;
  let played = 0;
  let desk: Desk | null = null;
  let audio: AudioContext | null = null;
  let failed = false;

  function wake(): void {
    if (!on || failed) return;
    try {
      audio ??= openAudio();
      desk ??= createDesk(audio, options.volume);
    } catch {
      // This browser or this PC has no audio output. The game plays with no sound.
      failed = true;
      return;
    }
    if (audio.state !== 'running') audio.resume().catch(() => undefined);
  }

  return {
    wake,
    note(names) {
      if (!on || !audio || !desk || audio.state !== 'running') return;
      for (const name of names) playSound(desk, name, audio.currentTime);
      played += names.length;
    },
    toggle() {
      on = !on;
      wake();
      if (audio && desk) desk.volume.gain.setTargetAtTime(on ? options.volume / 100 : 0, audio.currentTime, 0.01);
    },
    get played() {
      return played;
    },
  };
}
