// The demo of the attract mode: the real-input bot plays it (docs/ARCADE.md, section 7).
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  checkArcade, createCabinet, makeDemoPilot, stepCabinet,
  type ArcadeData, type CabinetEvent, type CabinetInput, type CabinetState,
} from '../src/arcade/index.ts';
import { PLAYER, stableStringify, type Command, type GameEvent } from '../src/core/index.ts';
import { makeArcadeContext } from '../src/shell/arcade/cabinet-sounds.ts';
import { loadContext } from './helpers/context.ts';

const core = loadContext();
const checked = checkArcade(JSON.parse(readFileSync('content/arcade.json', 'utf8')), core.content);
if (!checked.value) throw new Error(checked.problems.join('\n'));
const data = checked.value;
const TITLE_TICKS = data.attract.pages.find((p) => p.page === 'title')?.ticks ?? 0;
const DEMO_TICKS = data.attract.pages.find((p) => p.page === 'demo')?.ticks ?? 0;

interface Played {
  readonly state: CabinetState;
  readonly events: CabinetEvent[];
  readonly coreEvents: GameEvent[];
  readonly commands: Command[];
}

/** START skips the power-on, then the attract mode runs with the pilot. */
function watch(ticks: number, fighters: ArcadeData['demo']['fighters'] = data.demo.fighters): Played {
  const ctx = makeArcadeContext({ ...data, demo: { ...data.demo, fighters } }, core);
  const pilot = makeDemoPilot(core);
  let state = createCabinet(ctx);
  const played = { events: [] as CabinetEvent[], coreEvents: [] as GameEvent[], commands: [] as Command[] };
  for (let i = 0; i <= ticks; i++) {
    const demo = pilot.commands(state);
    const input: CabinetInput = { x: 0, z: 0, buttons: 0, start: i === 0, coin: false, service: false, demo, key: null };
    const result = stepCabinet(state, input, ctx);
    pilot.note(result.events);
    state = result.state;
    played.commands.push(...demo);
    played.events.push(...result.events);
    played.coreEvents.push(...result.coreEvents);
  }
  return { state, ...played };
}

const bestCombo = ({ coreEvents }: Played): number =>
  Math.max(0, ...coreEvents.filter((e) => e.name === 'hit' && e.detail.attacker === PLAYER).map((e) => Number(e.detail.comboHits)));

const FOX_1 = [{ id: 'fox', seeds: [1] }];
const one = watch(TITLE_TICKS + DEMO_TICKS, FOX_1);

describe('the demo pilot', () => {
  it('lands a combo of 3 hits or more in the demo time on seed 1', () => {
    expect(one.events.filter((e) => e.name === 'demo_started').map((e) => e.detail)).toEqual([{ fighterId: 'fox', seed: 1 }]);
    expect(bestCombo(one)).toBeGreaterThanOrEqual(3);
  });

  it('has the fox, the quadruped and the slime in the data', () => {
    expect(data.demo.fighters.map((f) => f.id)).toEqual(['fox', 'quad', 'slime']);
  });

  it.each(data.demo.fighters.flatMap(({ id, seeds }) => seeds.map((seed) => [id, seed] as const)))('lands a combo of 3 hits or more with %s on seed %i of the data', (id, seed) => {
    // `one` is the run of the fox on seed 1.
    const played = id === 'fox' && seed === 1 ? one : watch(TITLE_TICKS + DEMO_TICKS, [{ id, seeds: [seed] }]);
    expect(bestCombo(played)).toBeGreaterThanOrEqual(3);
    expect(played.coreEvents.filter((e) => e.name === 'command_rejected')).toEqual([]);
  });

  // The time of one demo is short, so each run here is short too.
  it.each(['fox', 'quad', 'slime'])('starts with the combos: %s lands 3 hits or more on each seed 1 to 8', (id) => {
    const best = [1, 2, 3, 4, 5, 6, 7, 8].map((seed) => bestCombo(id === 'fox' && seed === 1 ? one : watch(TITLE_TICKS + DEMO_TICKS, [{ id, seeds: [seed] }])));
    expect(best.filter((hits) => hits < 3)).toEqual([]);
  });

  it('gives commands only in the demo, and the core refuses none of them', () => {
    expect(watch(TITLE_TICKS - 1).commands).toEqual([]);
    expect(one.commands.length).toBeGreaterThan(20);
    expect(one.coreEvents.filter((e) => e.name === 'command_rejected')).toEqual([]);
  });

  it('never changes the score, the table or the counts', () => {
    const before = createCabinet(makeArcadeContext(data, core));
    expect(one.state.record).toEqual(before.record);
    expect(one.state.hasStored).toBe(false);
    expect(one.events.map((e) => e.name).filter((name) => !['phase_changed', 'page_changed', 'demo_started'].includes(name))).toEqual([]);
  });

  it('makes a new bot for each demo: the same seed gives the same fight', () => {
    const loop = data.attract.pages.reduce((sum, p) => sum + p.ticks, 0);
    const two = watch(loop + TITLE_TICKS + DEMO_TICKS, FOX_1);
    const starts = two.events.filter((e) => e.name === 'demo_started').map((e) => e.time);
    expect(starts).toHaveLength(2);
    // The time of a core event counts from the start of its fight, so the two halves are equal.
    const half = two.coreEvents.length / 2;
    expect(two.coreEvents.slice(half)).toEqual(two.coreEvents.slice(0, half));
    expect(two.coreEvents.slice(0, half)).toEqual(one.coreEvents);
  });

  it('gives the same state in two runs, with no float', () => {
    const ticks = TITLE_TICKS + 700;
    const state = stableStringify(watch(ticks).state);
    expect(state).toContain('"phase":"attract"');
    expect(stableStringify(watch(ticks).state)).toBe(state);
  });
});
