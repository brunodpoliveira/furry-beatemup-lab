// A cabinet game with each fighter that has a style of the tasks 0413 to 0417. The demo of the cabinet plays with the key driver.
import { describe, expect, it } from 'vitest';
import { checkArcadeRun, createCabinet, gamesOf, makeCabinetPlayer, rosterOf, runArcade, stepCabinet } from '../src/arcade/index.ts';
import { BUTTON_ORDER, DUMMY, PLAYER } from '../src/core/index.ts';
import { loadArcadeContext } from './helpers/arcade-context.ts';

const ctx = loadArcadeContext();
const NEW_STYLES = ['bruiser', 'grappler', 'shadow', 'beamtech', 'leech'];
const styleOf = (id: string): string => ctx.core.fighterById.get(id)!.styleId;
const fighters = rosterOf(ctx).filter((id) => NEW_STYLES.includes(styleOf(id)));

describe('a cabinet game', () => {
  it('has a fighter of each new style on the select screen', () => {
    expect([...new Set(fighters.map(styleOf))].sort()).toEqual([...NEW_STYLES].sort());
  });

  // The real game time. `pnpm fb arcade --fighter <id>` plays more seeds.
  it.each(fighters)('of %s passes each check of the arcade, and it scores', (fighterId) => {
    const run = runArcade({ seed: 1, fighterId, games: 1 }, ctx);
    expect(checkArcadeRun(run, ctx)).toEqual([]);
    const [game, ...others] = gamesOf(run);
    expect(others).toEqual([]);
    expect(game!.fighterId).toBe(fighterId);
    expect(game!.score).toBeGreaterThan(0);
  });
});

describe('the cabinet player and the planes', () => {
  /** The longest time off the plane of the dummy: the walk past it, the time to see that the fingers are lost, and the way back. */
  const OFF_PLANE_TICKS = 300;

  // The seed picks the fighter from the roster, so a new fighter changes the seeds that get lost.
  it.each([24, 30])('goes back to the plane of the dummy, and never pushes Up with no guard button on the ground, seed %i', (seed) => {
    const { zTmm } = ctx.core.content.rules.planes;
    const guard = 1 << BUTTON_ORDER.indexOf('guard');
    const player = makeCabinetPlayer(seed, ctx);
    let state = createCabinet(ctx);
    let off = 0;
    let longest = 0;
    let fightTicks = 0;
    const wrong: string[] = [];
    for (let finished = false; !finished;) {
      const held = player.next(state);
      const result = stepCabinet(state, { ...held, demo: [], key: null }, ctx);
      state = result.state;
      finished = result.events.some((e) => e.name === 'game_finished');
      const { screen } = state;
      if (screen.phase !== 'playing' || screen.timeUp || screen.list) continue;
      fightTicks += 1;
      const { fighters: all, tick } = screen.fight;
      const [me, dummy] = [all[PLAYER]!, all[DUMMY]!];
      if (held.z === -1 && me.grounded && (held.buttons & guard) === 0) wrong.push(`tick ${tick}: Up`);
      for (const f of all) if (f.status !== 'plane' && !zTmm.includes(f.pos.z)) wrong.push(`tick ${tick}: z ${f.pos.z}`);
      off = me.pos.z === dummy.pos.z ? 0 : off + 1;
      longest = Math.max(longest, off);
    }
    expect(fightTicks).toBeGreaterThan(3000);
    expect(wrong).toEqual([]);
    // Longer than a pass of the dummy (about 100 ticks), so the player was lost on another plane one time or more.
    expect(longest).toBeGreaterThan(140);
    expect(longest).toBeLessThan(OFF_PLANE_TICKS);
  });
});
