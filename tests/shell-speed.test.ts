// The game speeds of the training room (GDD, section 4).

import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { checkArcade, SPEEDS } from '../src/arcade/index.ts';
import { TICK_HZ } from '../src/core/index.ts';
import { MAX_TICKS_PER_FRAME, ticksDue } from '../src/shell/loop.ts';
import { frameTicks, nextSpeed, speedStatus } from '../src/shell/speed.ts';
import { loadContext } from './helpers/context.ts';

const { value: data } = checkArcade(JSON.parse(readFileSync('content/arcade.json', 'utf8')), loadContext().content);
if (!data) throw new Error('content/arcade.json is DIRTY');
const { speeds } = data.play;
const FRAME_MS = 1000 / 60;

/** The sum of the ticks of some frames of one length. */
function ticksOf(frames: number, frameMs: number, ticksPerSecond: number, stands = false): number {
  let accMs = 0;
  let sum = 0;
  for (let i = 0; i < frames; i++) {
    const due = frameTicks(accMs, frameMs, ticksPerSecond, stands);
    accMs = due.accMs;
    sum += due.ticks;
  }
  return sum;
}

describe('the ticks of a frame', () => {
  it.each([['normal', 600], ['turbo', 720], ['turbo2', 840]] as const)('gives the ticks of 10 seconds at %s', (id, ticks) => {
    const { ticksPerSecond } = speedStatus(id, speeds);
    expect(Math.abs(ticksOf(600, FRAME_MS, ticksPerSecond) - ticks)).toBeLessThanOrEqual(1);
    // The speed does not depend on the rate of the screen.
    expect(Math.abs(ticksOf(1440, 1000 / 144, ticksPerSecond) - ticks)).toBeLessThanOrEqual(1);
  });

  it.each(SPEEDS)('is ticksDue with the scaled frame time at %s', (id) => {
    const scaled = (FRAME_MS * speeds[id]) / TICK_HZ;
    expect(frameTicks(5, FRAME_MS, speeds[id], false)).toEqual(ticksDue(5, scaled));
  });

  it.each(SPEEDS)('stops at the cap for a long frame at %s', (id) => {
    expect(frameTicks(0, 5000, speeds[id], false)).toEqual({ ticks: MAX_TICKS_PER_FRAME, accMs: 0 });
    expect(MAX_TICKS_PER_FRAME).toBe(10);
  });

  it.each(SPEEDS)('gives no tick and keeps no time while the clock stands at %s', (id) => {
    expect(ticksOf(600, FRAME_MS, speeds[id], true)).toBe(0);
    expect(frameTicks(16, 5000, speeds[id], true)).toEqual({ ticks: 0, accMs: 0 });
  });
});

describe('the speeds', () => {
  it('have the ticks of the data file', () => {
    expect(SPEEDS.map((id) => speedStatus(id, speeds))).toEqual([
      { name: 'NORMAL', ticksPerSecond: speeds.normal },
      { name: 'TURBO', ticksPerSecond: speeds.turbo },
      { name: 'TURBO 2', ticksPerSecond: speeds.turbo2 },
    ]);
    expect(speedStatus('turbo', { ...speeds, turbo: 75 }).ticksPerSecond).toBe(75);
  });

  it('go from normal to turbo, to turbo 2 and to normal again', () => {
    expect([nextSpeed('normal'), nextSpeed('turbo'), nextSpeed('turbo2')]).toEqual(['turbo', 'turbo2', 'normal']);
  });
});
