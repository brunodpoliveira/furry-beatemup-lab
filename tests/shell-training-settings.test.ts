// What the training room starts with (GDD, sections 4 and 10).

import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { checkArcade, SPEEDS } from '../src/arcade/index.ts';
import { createGame, hashState, PLAYER, step, type GameState } from '../src/core/index.ts';
import { startCommands, startConfig, trainingStart } from '../src/shell/training-settings.ts';
import { loadContext } from '../tools/content.ts';

const ctx = loadContext();
const { value: data } = checkArcade(JSON.parse(readFileSync('content/arcade.json', 'utf8')), ctx.content);
if (!data) throw new Error('content/arcade.json is DIRTY');
const { bars, barPoints } = ctx.content.rules.meter;

/** The room of the page at its start and after its first tick. */
function room(bot: boolean): readonly [GameState, GameState] {
  const start = trainingStart(data!, bot);
  const state = createGame({ seed: 1, ...startConfig(start, ctx) }, ctx);
  return [state, step(state, startCommands(start), ctx).state];
}

describe('trainingStart', () => {
  it('gives the input mode and the speed of the data file, and the meter that fills again', () => {
    expect(trainingStart(data, false)).toEqual({ inputMode: data.play.inputMode, meterMode: 'refill', speed: data.play.speed });
    for (const inputMode of ['easy', 'manual'] as const) {
      expect(trainingStart({ play: { ...data.play, inputMode } }, false).inputMode).toBe(inputMode);
    }
    for (const speed of SPEEDS) {
      expect(trainingStart({ play: { ...data.play, speed } }, false).speed).toBe(speed);
    }
  });

  it('gives the manual mode, the normal meter and the normal speed to the bot, with each data file', () => {
    for (const inputMode of ['easy', 'manual'] as const) {
      for (const speed of SPEEDS) {
        expect(trainingStart({ play: { ...data.play, inputMode, speed } }, true)).toEqual({ inputMode: 'manual', meterMode: 'normal', speed: 'normal' });
      }
    }
  });
});

describe('the room at the start', () => {
  it('has a full meter before the first tick, and the meter mode from the first tick on', () => {
    const [before, after] = room(false);
    expect(before.fighters[PLAYER]).toMatchObject({ inputMode: data.play.inputMode, meter: bars * barPoints });
    expect(after.fighters[PLAYER]?.meter).toBe(bars * barPoints);
    expect(after.training.meterMode).toBe('refill');
  });

  it('is the room of a scenario when the bot plays', () => {
    const plain = createGame({ seed: 1 }, ctx);
    const [before, after] = room(true);
    expect(hashState(before)).toBe(hashState(plain));
    expect(hashState(after)).toBe(hashState(step(plain, [], ctx).state));
  });
});
