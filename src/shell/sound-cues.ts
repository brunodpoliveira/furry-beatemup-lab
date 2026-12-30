// The sound cues: which sound starts on a tick, how strong and where. `sound.ts` plays them.
// Pure: no DOM, no clock, no random source and no WebAudio. It reads the core state and never writes it.
// The recipes are data too: each sound is a list of basic waves and filtered noise. No sample and no sound of another game.

import type { Move, Strength } from '../content/schema.ts';
import { bodyScale, clamp, placeBox, PLAYER, type FighterState, type GameEvent, type GameState, type StepContext } from '../core/index.ts';
import { shotLook, STRIKE_LOOKS, type ShotShape, type StrikeLook } from './anim/shot-looks.ts';
import type { CueKind, FeelCue } from './feel.ts';
import { markOf, type MarkLevel } from './look/levels.ts';

// --- the cues ---------------------------------------------------------------------------------------------------

export const SOUND_NAMES = [
  'hit-light', 'hit-medium', 'hit-heavy', 'hit-armor', 'guard', 'whiff', 'jump', 'land', 'dash', 'fall', 'bounce', 'throw',
  'fire', 'fire-hit', 'beam', 'beam-hit', 'freeze',
  'armor', 'warp', 'air-dash', 'air-stop', 'buff', 'buff-end', 'flight', 'flight-end', 'drain', 'pillar',
  'dart', 'dart-hit', 'bolt', 'bolt-hit', 'quake', 'quake-hit',
  'plane-change', 'plane-refused',
  'low-sign', 'over-sign', 'guard-failed',
] as const;
export type SoundName = (typeof SOUND_NAMES)[number];

export interface SoundCue {
  readonly name: SoundName;
  /** From 0 to 1000, as the power of a feel cue. */
  readonly strength: number;
  /** The place along the stage: -1 at the left wall, 1 at the right wall. */
  readonly pan: number;
}

/** The feel cues that have one sound. A hit depends on its move. A launch and a spike come with a hit, so they add no sound. */
const FEEL_SOUNDS: Readonly<Partial<Record<CueKind, SoundName>>> = {
  guard: 'guard', hyper: 'freeze', land: 'land', fall: 'fall', bounce: 'bounce', jump: 'jump', dash: 'dash',
  'air-dash': 'air-dash', 'plane-refused': 'plane-refused',
};
/** The start and the hit of a shot, by its shape. */
const SHOT_SOUNDS: Readonly<Record<ShotShape, { readonly start: SoundName; readonly hit: SoundName }>> = {
  ball: { start: 'fire', hit: 'fire-hit' }, dart: { start: 'dart', hit: 'dart-hit' }, bolt: { start: 'bolt', hit: 'bolt-hit' },
  wave: { start: 'quake', hit: 'quake-hit' },
};
const STRIKE_SOUNDS: Readonly<Record<StrikeLook['shape'], SoundName>> = { column: 'pillar' };
const HIT_SOUNDS: Readonly<Record<Strength, SoundName>> = {
  light: 'hit-light', medium: 'hit-medium', heavy: 'hit-heavy', special: 'hit-heavy', hyper: 'hit-heavy',
};
const WHIFF_POWER: Readonly<Record<Strength, number>> = { light: 200, medium: 350, heavy: 500, special: 550, hyper: 600 };
const AIR_JUMP_POWER = 250;
const THROW_POWER = 600;
const FIRE_POWER = 600;
const BEAM_POWER = 840;
const PILLAR_POWER = 700;
const WARP_POWER = 550;
const AIR_STOP_POWER = 150;
const BUFF_POWER = 600;
const BUFF_END_POWER = 300;
const DRAIN_POWER = 450;
const PLANE_CHANGE_POWER = 300;
/** The sound at the start of a low hit and of an overhead (the rule S29 of the planes design). Proposal, not confirmed by Bruno. */
const LEVEL_SOUNDS: Readonly<Record<MarkLevel, SoundName>> = { low: 'low-sign', over: 'over-sign' };
const SIGN_POWER = 500;
const GUARD_FAILED_POWER = 550;
/** The part of the strength that one more hit of the same move keeps. A beam gives many. */
const REPEAT_PART = 0.6;

export function panAt(x: number, ctx: StepContext): number {
  return clamp((2 * x) / ctx.content.rules.room.lengthTmm - 1, -1, 1);
}

function hitSound(move: Move): SoundName {
  if (move.beam) return 'beam-hit';
  return move.projectile ? SHOT_SOUNDS[shotLook(move.id).shape].hit : HIT_SOUNDS[move.strength];
}

/** The middle of the first hit box of a move along the stage. */
function boxX(f: FighterState, move: Move, ctx: StepContext): number {
  const [hit] = move.hits;
  if (!hit) return f.pos.x;
  const box = placeBox(hit.box, f.pos, f.facing, bodyScale(f, ctx), ctx);
  return (box.x0 + box.x1) / 2;
}

/**
 * The sounds that start on this tick. `feel` holds the feel cues of the same tick, and `state` is the state after it.
 * `skipped` is true for a tick of the URL option `skip`: it has no sound.
 * `locals` are the fighters that a person of this page controls. The start of their moves gives no sound for a low hit or an overhead.
 */
export function soundCues(
  events: readonly GameEvent[], feel: readonly FeelCue[], state: GameState, ctx: StepContext, skipped = false,
  locals: readonly number[] = [PLAYER],
): SoundCue[] {
  if (skipped) return [];
  const cues: SoundCue[] = [];
  for (const c of feel) {
    // A launched body lies on the next tick. The fall is its sound.
    if (c.kind === 'land' && state.fighters[c.fighter]?.status === 'launched') continue;
    const move = c.kind === 'hit' && c.moveId !== null ? ctx.moveById.get(c.moveId) : undefined;
    // The armor of a move rings like stone. The armor of a body gives a dull thud.
    const name = c.armorLeft !== null ? 'armor' : c.armor ? 'hit-armor' : move ? hitSound(move) : FEEL_SOUNDS[c.kind];
    if (name) cues.push({ name, strength: Math.round(c.power * (c.repeat ? REPEAT_PART : 1)), pan: panAt(c.at.x, ctx) });
  }
  for (const { name, detail } of events) {
    const id = Number(detail.fighter ?? detail.attacker ?? detail.owner);
    const f = state.fighters[id];
    if (!f) continue;
    const add = (sound: SoundName, strength: number, x = f.pos.x): void => {
      cues.push({ name: sound, strength, pan: panAt(x, ctx) });
    };
    const move = ctx.moveById.get(String(detail.moveId));
    switch (name) {
      case 'move_started': {
        // The event comes one time. A freeze or a hit stop can hold the first frame for many ticks.
        const level = move && !locals.includes(id) ? markOf(move) : null;
        if (level) add(LEVEL_SOUNDS[level], SIGN_POWER);
        break;
      }
      case 'guard_failed':
        add('guard-failed', GUARD_FAILED_POWER, state.fighters[Number(detail.target)]?.pos.x);
        break;
      case 'move_active': {
        const look = move && STRIKE_LOOKS[move.id];
        if (look) {
          add(STRIKE_SOUNDS[look.shape], PILLAR_POWER, boxX(f, move, ctx));
          break;
        }
        const strikes = move?.type === 'strike' || move?.type === 'rush';
        const touches = events.some((e) => (e.name === 'hit' || e.name === 'guarded') && e.detail.attacker === id && e.detail.moveId === move?.id);
        if (move && strikes && !touches) add('whiff', WHIFF_POWER[move.strength]);
        break;
      }
      case 'grab_missed':
        if (move) add('whiff', WHIFF_POWER[move.strength]);
        break;
      case 'grab_connected':
        add('throw', THROW_POWER);
        break;
      case 'projectile_spawned':
        if (move) add(SHOT_SOUNDS[shotLook(move.id).shape].start, FIRE_POWER);
        break;
      case 'warped':
        add('warp', WARP_POWER);
        break;
      case 'air_dash_ended':
        // A jump, a hit and a landing have a sound of their own on this tick.
        if (detail.reason === 'time' || detail.reason === 'move') add('air-stop', AIR_STOP_POWER);
        break;
      case 'buff_started':
        add(move?.buff?.flight ? 'flight' : 'buff', BUFF_POWER);
        break;
      case 'buff_ended':
        // After `replaced`, the start of the new buff comes on the same tick. Only the start has a sound.
        if (detail.reason !== 'replaced') add(move?.buff?.flight ? 'flight-end' : 'buff-end', BUFF_END_POWER);
        break;
      case 'drained':
        add('drain', DRAIN_POWER);
        break;
      case 'beam_started':
        add('beam', BEAM_POWER);
        break;
      case 'plane_changed':
        // The start of the change has only dust, so each change has one sound.
        add('plane-change', PLANE_CHANGE_POWER);
        break;
      case 'jumped':
        // The feel cues have no jump in the air: it touches no floor.
        if (detail.kind === 'air') add('jump', AIR_JUMP_POWER);
        break;
      default:
    }
  }
  return cues;
}

/** The place of the beam that lives now, or null. The long sound of the beam plays while this is not null. */
export function beamPan(state: GameState, ctx: StepContext): number | null {
  const owner = state.fighters[state.beams[0]?.owner ?? -1];
  return owner ? panAt(owner.pos.x, ctx) : null;
}

/** The gain of a cue, from 0.35 to 1. */
export function cueGain(strength: number): number {
  return 0.35 + 0.65 * (clamp(strength, 0, 1000) / 1000);
}

// --- the recipes ------------------------------------------------------------------------------------------------

/** One part of a sound. Frequencies are in Hz and times are in seconds. */
export interface Layer {
  /** A wave of an oscillator, or noise through a filter. */
  readonly source: 'sine' | 'triangle' | 'square' | 'sawtooth' | 'noise';
  /** The filter of the noise. Default: bandpass. */
  readonly filter?: 'lowpass' | 'bandpass' | 'highpass';
  /** The pitch of the wave, or the frequency of the filter. It goes from `from` to `to` in the time of the layer. */
  readonly from: number;
  readonly to: number;
  readonly q?: number;
  readonly peak: number;
  /** The time before the layer starts. */
  readonly delay?: number;
  readonly attack: number;
  readonly decay: number;
}

export const RECIPES: Readonly<Record<SoundName, readonly Layer[]>> = {
  // A short, dry slap.
  'hit-light': [
    { source: 'noise', from: 2600, to: 1500, q: 0.9, peak: 0.6, attack: 0.001, decay: 0.05 },
    { source: 'triangle', from: 330, to: 170, peak: 0.45, attack: 0.001, decay: 0.07 },
  ],
  // A slap with a body.
  'hit-medium': [
    { source: 'noise', from: 1800, to: 700, q: 0.8, peak: 0.7, attack: 0.001, decay: 0.09 },
    { source: 'triangle', from: 230, to: 95, peak: 0.65, attack: 0.001, decay: 0.14 },
  ],
  // A crack, then a long low boom.
  'hit-heavy': [
    { source: 'noise', from: 3200, to: 1200, q: 0.7, peak: 0.45, attack: 0.001, decay: 0.04 },
    { source: 'noise', filter: 'lowpass', from: 900, to: 160, peak: 0.8, attack: 0.001, decay: 0.2 },
    { source: 'sine', from: 160, to: 42, peak: 1, attack: 0.002, decay: 0.34 },
  ],
  // A dull thud on a thick body: low, short and with no crack.
  'hit-armor': [
    { source: 'noise', filter: 'lowpass', from: 380, to: 140, peak: 0.7, attack: 0.004, decay: 0.1 },
    { source: 'sine', from: 98, to: 62, peak: 0.8, attack: 0.004, decay: 0.12 },
  ],
  // A hard, hollow knock with two pitches that do not fit.
  guard: [
    { source: 'square', from: 620, to: 560, peak: 0.22, attack: 0.001, decay: 0.07 },
    { source: 'triangle', from: 987, to: 930, peak: 0.4, attack: 0.001, decay: 0.12 },
    { source: 'noise', filter: 'highpass', from: 4200, to: 3600, peak: 0.25, attack: 0.001, decay: 0.03 },
  ],
  // The filter takes most of the noise away, so the peak is high for a soft sound.
  whiff: [{ source: 'noise', from: 500, to: 1500, q: 1.6, peak: 0.9, attack: 0.05, decay: 0.12 }],
  jump: [{ source: 'triangle', from: 190, to: 520, peak: 0.4, attack: 0.008, decay: 0.13 }],
  land: [
    { source: 'noise', filter: 'lowpass', from: 520, to: 180, peak: 0.6, attack: 0.002, decay: 0.08 },
    { source: 'sine', from: 120, to: 70, peak: 0.4, attack: 0.002, decay: 0.08 },
  ],
  dash: [
    { source: 'noise', filter: 'highpass', from: 3400, to: 900, peak: 0.3, attack: 0.012, decay: 0.2 },
    { source: 'triangle', from: 260, to: 140, peak: 0.2, attack: 0.01, decay: 0.12 },
  ],
  // Two thuds: the body, then the limbs.
  fall: [
    { source: 'sine', from: 105, to: 48, peak: 0.85, attack: 0.002, decay: 0.2 },
    { source: 'noise', filter: 'lowpass', from: 700, to: 200, peak: 0.6, attack: 0.002, decay: 0.12 },
    { source: 'noise', filter: 'lowpass', from: 420, to: 160, peak: 0.45, delay: 0.1, attack: 0.002, decay: 0.12 },
  ],
  // The pitch goes down into the floor, then up with the body.
  bounce: [
    { source: 'sine', from: 170, to: 55, peak: 0.9, attack: 0.001, decay: 0.1 },
    { source: 'noise', filter: 'lowpass', from: 1300, to: 300, peak: 0.6, attack: 0.001, decay: 0.09 },
    { source: 'triangle', from: 75, to: 330, peak: 0.5, delay: 0.07, attack: 0.02, decay: 0.24 },
  ],
  // A grip, then a swing of cloth.
  throw: [
    { source: 'square', from: 150, to: 90, peak: 0.3, attack: 0.001, decay: 0.05 },
    { source: 'noise', from: 380, to: 2400, q: 1.2, peak: 0.6, delay: 0.05, attack: 0.09, decay: 0.16 },
    { source: 'sine', from: 95, to: 210, peak: 0.4, delay: 0.05, attack: 0.06, decay: 0.16 },
  ],
  // The breath of a flame that starts.
  fire: [
    { source: 'noise', from: 300, to: 1900, q: 0.6, peak: 0.7, attack: 0.05, decay: 0.32 },
    { source: 'sawtooth', from: 110, to: 260, peak: 0.16, attack: 0.03, decay: 0.24 },
  ],
  // The flame breaks: a dull burst with a sizzle after it.
  'fire-hit': [
    { source: 'noise', filter: 'lowpass', from: 2400, to: 200, peak: 0.85, attack: 0.002, decay: 0.26 },
    { source: 'sawtooth', from: 210, to: 55, peak: 0.35, attack: 0.002, decay: 0.2 },
    { source: 'noise', filter: 'highpass', from: 5200, to: 3800, peak: 0.2, delay: 0.05, attack: 0.02, decay: 0.3 },
  ],
  // The start of the beam. `BEAM_HUM` goes on after it.
  beam: [
    { source: 'sawtooth', from: 1100, to: 130, peak: 0.45, attack: 0.002, decay: 0.28 },
    { source: 'sine', from: 90, to: 45, peak: 0.8, attack: 0.004, decay: 0.4 },
  ],
  'beam-hit': [
    { source: 'square', from: 760, to: 240, peak: 0.2, attack: 0.001, decay: 0.045 },
    { source: 'noise', from: 3000, to: 1700, q: 1.4, peak: 0.45, attack: 0.001, decay: 0.05 },
  ],
  // A soft bell, then a rise for the 30 ticks of the freeze.
  freeze: [
    { source: 'sine', from: 1480, to: 1470, peak: 0.35, attack: 0.002, decay: 0.45 },
    { source: 'sawtooth', from: 82, to: 330, peak: 0.2, attack: 0.38, decay: 0.12 },
    { source: 'noise', from: 400, to: 4200, q: 2, peak: 0.4, attack: 0.4, decay: 0.1 },
  ],
  // A pick on a rock: a hard click, a short ring and a low knock.
  armor: [
    { source: 'noise', filter: 'highpass', from: 2600, to: 1900, peak: 0.45, attack: 0.001, decay: 0.03 },
    { source: 'triangle', from: 1240, to: 1190, peak: 0.35, attack: 0.001, decay: 0.16 },
    { source: 'sine', from: 210, to: 120, peak: 0.8, attack: 0.002, decay: 0.12 },
  ],
  // The pitch falls into the floor. Then it comes up at the other place.
  warp: [
    { source: 'sine', from: 520, to: 70, peak: 0.6, attack: 0.004, decay: 0.12 },
    { source: 'noise', filter: 'lowpass', from: 1500, to: 200, peak: 0.5, attack: 0.004, decay: 0.12 },
    { source: 'triangle', from: 110, to: 740, peak: 0.4, delay: 0.1, attack: 0.05, decay: 0.14 },
  ],
  // A thin rush of air with no floor in it.
  'air-dash': [{ source: 'noise', from: 900, to: 3600, q: 1.1, peak: 0.8, attack: 0.02, decay: 0.18 }],
  'air-stop': [{ source: 'noise', from: 1700, to: 500, q: 1.3, peak: 0.6, attack: 0.01, decay: 0.09 }],
  // Three steps up on a rough tone.
  buff: [
    { source: 'sawtooth', from: 147, to: 156, peak: 0.24, attack: 0.01, decay: 0.12 },
    { source: 'sawtooth', from: 220, to: 233, peak: 0.24, delay: 0.09, attack: 0.01, decay: 0.12 },
    { source: 'sawtooth', from: 330, to: 349, peak: 0.26, delay: 0.18, attack: 0.01, decay: 0.26 },
  ],
  // One soft step down.
  'buff-end': [
    { source: 'triangle', from: 330, to: 311, peak: 0.35, attack: 0.01, decay: 0.12 },
    { source: 'triangle', from: 208, to: 147, peak: 0.35, delay: 0.1, attack: 0.01, decay: 0.24 },
  ],
  // The feet take fire: a cough, then a stream of hot air.
  flight: [
    { source: 'sine', from: 60, to: 120, peak: 0.7, attack: 0.01, decay: 0.2 },
    { source: 'noise', from: 500, to: 1300, q: 0.7, peak: 0.8, attack: 0.04, decay: 0.55 },
    { source: 'sawtooth', from: 95, to: 190, peak: 0.16, attack: 0.05, decay: 0.45 },
  ],
  // The stream stops, with two small coughs.
  'flight-end': [
    { source: 'noise', from: 1100, to: 260, q: 0.8, peak: 0.7, attack: 0.005, decay: 0.16 },
    { source: 'sine', from: 130, to: 60, peak: 0.45, delay: 0.12, attack: 0.004, decay: 0.07 },
    { source: 'sine', from: 105, to: 50, peak: 0.35, delay: 0.23, attack: 0.004, decay: 0.08 },
  ],
  // A sip: the pitch goes up in a narrow tube.
  drain: [
    { source: 'sine', from: 240, to: 980, peak: 0.4, attack: 0.05, decay: 0.2 },
    { source: 'noise', from: 600, to: 2600, q: 5, peak: 0.9, attack: 0.06, decay: 0.2 },
  ],
  // A bright chord that stands up from a low blow.
  pillar: [
    { source: 'sine', from: 70, to: 140, peak: 0.7, attack: 0.003, decay: 0.26 },
    { source: 'square', from: 523, to: 1046, peak: 0.12, attack: 0.01, decay: 0.3 },
    { source: 'triangle', from: 784, to: 1568, peak: 0.26, attack: 0.01, decay: 0.34 },
  ],
  // A thin thing that leaves the paw, and then a dry point in cloth.
  dart: [
    { source: 'noise', filter: 'highpass', from: 5200, to: 2800, peak: 0.35, attack: 0.002, decay: 0.09 },
    { source: 'triangle', from: 1500, to: 620, peak: 0.2, attack: 0.002, decay: 0.08 },
  ],
  'dart-hit': [
    { source: 'noise', from: 3400, to: 2200, q: 1.6, peak: 0.6, attack: 0.001, decay: 0.04 },
    { source: 'triangle', from: 420, to: 240, peak: 0.45, attack: 0.001, decay: 0.07 },
  ],
  // A short electric chirp, and its burst.
  bolt: [
    { source: 'square', from: 1800, to: 520, peak: 0.16, attack: 0.001, decay: 0.12 },
    { source: 'sine', from: 900, to: 300, peak: 0.4, attack: 0.001, decay: 0.12 },
  ],
  'bolt-hit': [
    { source: 'square', from: 420, to: 1300, peak: 0.15, attack: 0.001, decay: 0.07 },
    { source: 'noise', from: 2400, to: 900, q: 0.9, peak: 0.7, attack: 0.001, decay: 0.13 },
    { source: 'sine', from: 190, to: 80, peak: 0.6, attack: 0.001, decay: 0.14 },
  ],
  // The floor breaks: a low blow, then stones that roll.
  quake: [
    { source: 'sine', from: 85, to: 38, peak: 0.95, attack: 0.003, decay: 0.32 },
    { source: 'noise', filter: 'lowpass', from: 420, to: 170, peak: 0.8, delay: 0.03, attack: 0.03, decay: 0.42 },
  ],
  'quake-hit': [
    { source: 'noise', filter: 'lowpass', from: 1500, to: 240, peak: 0.9, attack: 0.001, decay: 0.16 },
    { source: 'square', from: 120, to: 46, peak: 0.3, attack: 0.001, decay: 0.12 },
    { source: 'noise', from: 900, to: 500, q: 1.2, peak: 0.5, delay: 0.08, attack: 0.004, decay: 0.12 },
  ],
  // Proposal, not confirmed by Bruno: a soft side step. A short brush on the floor, and a light tone that goes up a little.
  'plane-change': [
    { source: 'noise', from: 1100, to: 1900, q: 1.1, peak: 0.5, attack: 0.012, decay: 0.07 },
    { source: 'triangle', from: 250, to: 340, peak: 0.3, attack: 0.006, decay: 0.08 },
  ],
  // Proposal, not confirmed by Bruno: a foot against a soft edge. Low, short and with no bright part.
  'plane-refused': [
    { source: 'noise', filter: 'lowpass', from: 320, to: 150, peak: 0.55, attack: 0.004, decay: 0.07 },
    { source: 'sine', from: 112, to: 80, peak: 0.6, attack: 0.004, decay: 0.09 },
  ],
  // Proposal, not confirmed by Bruno: the start of a low hit. One dull tone that goes down to the floor.
  'low-sign': [
    { source: 'triangle', from: 185, to: 123, peak: 0.7, attack: 0.004, decay: 0.11 },
    { source: 'sine', from: 370, to: 247, peak: 0.25, attack: 0.004, decay: 0.07 },
  ],
  // Proposal, not confirmed by Bruno: the start of an overhead. One clear tone that goes up.
  'over-sign': [
    { source: 'triangle', from: 1175, to: 1480, peak: 0.4, attack: 0.004, decay: 0.09 },
    { source: 'sine', from: 2350, to: 2960, peak: 0.12, attack: 0.004, decay: 0.05 },
  ],
  // Proposal, not confirmed by Bruno: a guard that fails. A crack, then two rough steps down.
  'guard-failed': [
    { source: 'noise', filter: 'highpass', from: 3600, to: 2400, peak: 0.3, attack: 0.001, decay: 0.03 },
    { source: 'square', from: 466, to: 440, peak: 0.2, attack: 0.002, decay: 0.07 },
    { source: 'square', from: 311, to: 262, peak: 0.24, delay: 0.08, attack: 0.002, decay: 0.14 },
  ],
};

/** The parts of the long sound of the beam. Each one keeps its pitch. */
export const BEAM_HUM: readonly Pick<Layer, 'source' | 'from' | 'q' | 'peak'>[] = [
  { source: 'sawtooth', from: 110, peak: 0.2 },
  { source: 'sawtooth', from: 111.7, peak: 0.2 },
  { source: 'sine', from: 55, peak: 0.35 },
  { source: 'noise', from: 1300, q: 0.7, peak: 0.3 },
];

/** The length of a sound in seconds. */
export function soundLength(name: SoundName): number {
  return Math.max(...RECIPES[name].map((l) => (l.delay ?? 0) + l.attack + l.decay));
}

// --- the master limit -------------------------------------------------------------------------------------------

/** The output never goes above this. 1 is where a sound card clips. */
export const LIMIT = 0.95;
const STRAIGHT = 0.6;

/** The last stage of the master limit: straight for a quiet signal, and a soft bend toward `LIMIT` for a loud one. */
export function limitSample(x: number): number {
  const size = Math.abs(x);
  if (size <= STRAIGHT) return x;
  const room = LIMIT - STRAIGHT;
  return Math.sign(x) * (STRAIGHT + room * Math.tanh((size - STRAIGHT) / room));
}
