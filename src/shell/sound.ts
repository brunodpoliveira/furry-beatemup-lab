// Plays the sound cues with WebAudio: oscillators, seeded noise, filters and gain envelopes. No audio file and no network.
// `sound-cues.ts` decides what plays and holds the recipes. These sounds are placeholders until Bruno makes his own samples.

import { createRng, nextU32 } from '../core/index.ts';
import { cueGain, HUMS, limitSample, RECIPES, type HumName, type Layer, type LongSound, type SoundCue } from './sound-cues.ts';

/** The end of an envelope. An exponential ramp cannot reach 0. */
const SILENCE = 0.001;
/** The stereo width. A sound at a wall still plays a little in the far ear. */
const WIDTH = 0.7;
const NOISE_SEED = 307;
/** The beam sound starts to fade this long after its last tick, in seconds. So it also stops on a pause, a reset and a hidden page. */
const HOLD = 0.1;

/** The nodes that all sounds share. */
export interface Desk {
  readonly audio: BaseAudioContext;
  /** Each sound goes in here. */
  readonly input: AudioNode;
  readonly noise: AudioBuffer;
  /** The volume, after the limit. */
  readonly volume: GainNode;
}

function noiseBuffer(audio: BaseAudioContext): AudioBuffer {
  const buffer = audio.createBuffer(1, audio.sampleRate, audio.sampleRate);
  const data = buffer.getChannelData(0);
  const rng = createRng(NOISE_SEED);
  for (let i = 0; i < data.length; i++) data[i] = nextU32(rng) / 0x80000000 - 1;
  return buffer;
}

/** The master chain: a compressor holds a loud passage down, and a shaper sets the hard limit. `volume` is in percent. */
export function createDesk(audio: BaseAudioContext, volume: number): Desk {
  const input = audio.createGain();
  input.gain.value = 0.7;
  const compressor = audio.createDynamicsCompressor();
  compressor.threshold.value = -12;
  compressor.knee.value = 6;
  compressor.ratio.value = 12;
  compressor.attack.value = 0.002;
  compressor.release.value = 0.12;
  const shaper = audio.createWaveShaper();
  shaper.curve = Float32Array.from({ length: 2049 }, (_, i) => limitSample(i / 1024 - 1));
  const out = audio.createGain();
  out.gain.value = volume / 100;
  input.connect(compressor).connect(shaper).connect(out).connect(audio.destination);
  return { audio, input, noise: noiseBuffer(audio), volume: out };
}

interface Voice {
  readonly source: AudioScheduledSourceNode;
  /** The node that gives the sound: the source, or its filter. */
  readonly end: AudioNode;
  /** The value that a sweep moves. */
  readonly pitch: AudioParam;
}

function makeVoice(desk: Desk, layer: Pick<Layer, 'source' | 'filter' | 'q'>): Voice {
  const { audio } = desk;
  if (layer.source !== 'noise') {
    const source = audio.createOscillator();
    source.type = layer.source;
    return { source, end: source, pitch: source.frequency };
  }
  const source = audio.createBufferSource();
  source.buffer = desk.noise;
  source.loop = true;
  const filter = audio.createBiquadFilter();
  filter.type = layer.filter ?? 'bandpass';
  filter.Q.value = layer.q ?? 0.7;
  source.connect(filter);
  return { source, end: filter, pitch: filter.frequency };
}

function makePanner(desk: Desk, pan: number): StereoPannerNode {
  const panner = desk.audio.createStereoPanner();
  panner.pan.value = pan * WIDTH;
  panner.connect(desk.input);
  return panner;
}

/** Starts the sound of one cue at the time `at` of the audio clock. */
export function playCue(desk: Desk, cue: SoundCue, at: number): void {
  const panner = makePanner(desk, cue.pan);
  const loud = cueGain(cue.strength);
  const high = cue.pitch ?? 1;
  for (const layer of RECIPES[cue.name]) {
    const { source, end, pitch } = makeVoice(desk, layer);
    const start = at + (layer.delay ?? 0);
    const stop = start + layer.attack + layer.decay;
    pitch.setValueAtTime(layer.from * high, start);
    pitch.exponentialRampToValueAtTime(layer.to * high, stop);
    const env = desk.audio.createGain();
    env.gain.setValueAtTime(SILENCE, start);
    env.gain.linearRampToValueAtTime(layer.peak * loud, start + layer.attack);
    env.gain.exponentialRampToValueAtTime(SILENCE, stop);
    end.connect(env).connect(panner);
    source.start(start);
    source.stop(stop);
  }
}

/** The long sound of the beam. */
export interface Hum {
  /** Call it on each tick of the beam. The sound fades by itself after the last call. */
  hold(now: number): void;
  /** The time when its sources stop. After it, a new beam needs a new hum. */
  readonly endsAt: number;
}

export function startHum(desk: Desk, { pan, hum }: LongSound, at: number): Hum {
  const env = desk.audio.createGain();
  env.gain.setValueAtTime(0, at);
  env.connect(makePanner(desk, pan));
  const sources = HUMS[hum].map((layer) => {
    const { source, end, pitch } = makeVoice(desk, layer);
    pitch.value = layer.from;
    const level = desk.audio.createGain();
    level.gain.value = layer.peak;
    end.connect(level).connect(env);
    source.start(at);
    return source;
  });
  let endsAt = at;
  return {
    hold(now) {
      env.gain.cancelScheduledValues(now);
      env.gain.setTargetAtTime(1, now, 0.02);
      env.gain.setTargetAtTime(0, now + HOLD, 0.03);
      endsAt = now + HOLD + 0.3;
      for (const s of sources) s.stop(endsAt);
    },
    get endsAt() {
      return endsAt;
    },
  };
}

export interface Sound {
  /** Call it on a key press or a button press. A browser permits sound only after one. */
  wake(): void;
  /** Plays the cues of one tick. `beam` is the long sound of the beam that lives, or null. */
  note(cues: readonly SoundCue[], beam: LongSound | null): void;
  /** Turns the sound off or on. */
  toggle(): void;
  readonly on: boolean;
  /** The number of cues that started. A cue does not count while the sound is off or the browser blocks it. */
  readonly played: number;
}

export function createSound(
  options: { readonly on: boolean; readonly volume: number }, makeAudio: () => AudioContext = () => new AudioContext(),
): Sound {
  let { on } = options;
  let played = 0;
  let audio: AudioContext | null = null;
  let desk: Desk | null = null;
  let hum: Hum | null = null;
  let humName: HumName | null = null;
  let failed = false;

  function wake(): void {
    if (!on || failed) return;
    try {
      audio ??= makeAudio();
      desk ??= createDesk(audio, options.volume);
    } catch {
      // This browser or this PC has no audio output. The game plays with no sound.
      failed = true;
      return;
    }
    // The browser can refuse. Then the next press tries again.
    if (audio.state !== 'running') audio.resume().catch(() => undefined);
  }

  return {
    wake,
    note(cues, beam) {
      // No cue waits for the context: all of them would play at once when it starts.
      if (!on || !audio || !desk || audio.state !== 'running') return;
      const now = audio.currentTime;
      for (const cue of cues) playCue(desk, cue, now);
      played += cues.length;
      if (beam === null) return;
      // The old long sound fades by itself when a beam with another one takes its place.
      if (!hum || now >= hum.endsAt || humName !== beam.hum) hum = startHum(desk, beam, now);
      humName = beam.hum;
      hum.hold(now);
    },
    toggle() {
      on = !on;
      wake();
      if (audio && desk) desk.volume.gain.setTargetAtTime(on ? options.volume / 100 : 0, audio.currentTime, 0.01);
    },
    get on() {
      return on;
    },
    get played() {
      return played;
    },
  };
}
