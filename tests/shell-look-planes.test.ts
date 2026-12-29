// The bands of the three planes on the floor (task 1126): the band of a z value, the lit band of a state, and the tones.
// Proposal, not confirmed by Bruno: the rules S1 to S4 of the planes design. `shell-stage.test.ts` checks how the view draws them.
import { describe, expect, it } from 'vitest';
import { BUTTON_ORDER, createGame, PLAYER, step, type GameEvent, type GameState } from '../src/core/index.ts';
import { BAND_TONES, bandOf, bandTone, litBand, planeBands, tonedColor } from '../src/shell/look/planes.ts';
import { toHsv } from '../src/shell/rig/tones.ts';
import { loadContext } from '../tools/content.ts';

const ctx = loadContext();
type PlaneButton = 'plane-back' | 'plane-front';

/** Plays the ticks 1 to `ticks`, with a press of the button on tick 1 and a guard press on tick `guardOn`. `lit[n]` is the lit band after the tick n, and `lit[0]` is the start. */
function play(z: number, button: PlaneButton, ticks = 20, guardOn: number | null = null) {
  let state: GameState = createGame({ seed: 1 }, ctx);
  const at = state.fighters[PLAYER];
  if (!at) throw new Error('no player');
  at.pos.z = z;
  const lit = [litBand(state, ctx)];
  const events: GameEvent[] = [];
  for (let tick = 1; tick <= ticks; tick++) {
    const held = tick === 1 ? button : tick === guardOn ? 'guard' : null;
    const buttons = held ? 1 << BUTTON_ORDER.indexOf(held) : 0;
    const result = step(state, [{ kind: 'input', fighter: PLAYER, x: 0, z: 0, buttons }], ctx);
    state = result.state;
    events.push(...result.events);
    lit.push(litBand(state, ctx));
  }
  return { lit, state, changed: events.filter((e) => e.name === 'plane_changed') };
}

describe('the bands', () => {
  it('are one gap deep, with the plane in the middle', () => {
    expect(planeBands(ctx)).toEqual([{ from: 0, to: 10000 }, { from: 10000, to: 20000 }, { from: 20000, to: 30000 }]);
    const { zTmm } = ctx.content.rules.planes;
    expect(planeBands(ctx).map(({ from, to }) => (from + to) / 2)).toEqual([...zTmm]);
  });

  it.each([[0, 0], [5000, 0], [9999, 0], [10001, 1], [15000, 1], [19999, 1], [20001, 2], [25000, 2], [30000, 2]])('has the z %i in the band %i', (z, band) => {
    expect(bandOf(z, ctx)).toBe(band);
  });
});

describe('the lit band', () => {
  it.each([
    [15000, 'plane-front', 1, 2], [15000, 'plane-back', 1, 0], [5000, 'plane-front', 0, 1], [25000, 'plane-back', 2, 1],
    // From a place between two planes: a hit in a plane change leaves a fighter there.
    [14000, 'plane-front', 1, 2], [19000, 'plane-front', 1, 2], [10500, 'plane-back', 1, 0], [16001, 'plane-back', 1, 0],
  ] as const)('changes on tick 7 of a change from the z %i with %s, on the tick of plane_changed', (z, button, from, to) => {
    const { lit, changed } = play(z, button);
    expect([lit[6], lit[7], lit[8]]).toEqual([from, to, to]);
    expect(lit).toEqual([...Array<number>(7).fill(from), ...Array<number>(14).fill(to)]);
    // The time of an event counts from 0.
    expect(changed.map((e) => [e.time + 1, e.detail.from, e.detail.to])).toEqual([[7, from, to]]);
  });

  it('stays when a guard press ends the change in its startup', () => {
    const { lit, changed } = play(15000, 'plane-front', 20, 2);
    expect(new Set(lit)).toEqual(new Set([1]));
    expect(changed).toEqual([]);
  });

  it('is none with no player', () => {
    expect(litBand({ ...createGame({ seed: 1 }, ctx), fighters: [] }, ctx)).toBeNull();
  });
});

describe('the tones', () => {
  it('make the back band and the front band 6 percent darker, and the band of the player 8 percent lighter', () => {
    expect([0, 1, 2].map((plane) => bandTone(plane, null))).toEqual([0.94, 1, 0.94]);
    for (const plane of [0, 1, 2]) expect(bandTone(plane, plane) / bandTone(plane, null)).toBeCloseTo(1.08, 9);
  });

  it('change no band by 10 percent or more, and stay under 10 percent from the floor tone', () => {
    for (const plane of [0, 1, 2]) {
      const tones = [null, 0, 1, 2].map((lit) => bandTone(plane, lit));
      expect(Math.max(...tones) / Math.min(...tones) - 1).toBeLessThan(0.1);
      for (const tone of tones) expect(Math.abs(tone - 1)).toBeLessThan(0.1);
    }
  });

  it('change the value of a color, and not its hue or its saturation', () => {
    const before = toHsv(tonedColor(0xd8cce8, 1));
    const after = toHsv(tonedColor(0xd8cce8, BAND_TONES.lit));
    expect(after.v / before.v).toBeCloseTo(BAND_TONES.lit, 9);
    expect([after.h, after.s].map((n) => n.toFixed(6))).toEqual([before.h, before.s].map((n) => n.toFixed(6)));
  });
});
