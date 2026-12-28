// A cabinet game with each fighter that has a style of the tasks 0413 to 0417. The demo of the cabinet plays with the key driver.
import { describe, expect, it } from 'vitest';
import { checkArcadeRun, gamesOf, rosterOf, runArcade } from '../src/arcade/index.ts';
import { loadArcadeContext } from '../tools/arcade.ts';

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
