// The structural driver of the scenario `species` (task 0601) and its check.
// Each fighter of the content is the player one time and the dummy one time. The player walks to the dummy and does one hit.
// The scenario `roster` plays only one fighter of each kind. This one proves each record of the content.

import type { FighterDef } from '../content/schema.ts';
import { DUMMY, PLAYER } from '../core/index.ts';
import type { Driver } from './driver.ts';
import { checkStuck } from './keys.ts';
import { groundNormals, pairPlays, type RosterContent } from './roster.ts';
import type { SimResult } from './sim.ts';
import { bothFree, contactOf, TrainingBot, type Script } from './training.ts';

/** Two fighter ids: the player and the dummy. */
export interface SpeciesPair {
  readonly player: string;
  readonly dummy: string;
}

/**
 * Each fighter as the player against the dummy of `partners`, then each fighter as the dummy against the player of `partners`.
 * The pair of the two partners comes two times.
 */
export function speciesPairs(fighters: readonly FighterDef[], partners: SpeciesPair): SpeciesPair[] {
  return [
    ...fighters.map(({ id }) => ({ player: id, dummy: partners.dummy })),
    ...fighters.map(({ id }) => ({ player: partners.player, dummy: id })),
  ];
}

class SpeciesBot extends TrainingBot {
  override readonly name = 'species';

  protected override *run(): Script {
    // The run starts with the two partners.
    const partners = { player: this.player.fighterId, dummy: this.dummy.fighterId };
    for (const { player, dummy } of this.shuffle(speciesPairs(this.ctx.content.fighters, partners))) {
      yield [
        { kind: 'select-fighter', fighter: PLAYER, fighterId: player },
        { kind: 'select-fighter', fighter: DUMMY, fighterId: dummy },
      ];
      yield* this.wait(this.int(1, 6));
      const [first] = groundNormals(this.moves());
      // The check reports a fighter with no ground normal.
      if (!first) continue;
      yield* this.walkTo(contactOf(this.state, this.ctx).x + this.int(200, 700));
      yield* this.press(first.input.buttons);
      yield* this.untilHit(first);
      yield* this.settle();
    }
  }
}

/** A new bot for one run. */
export function makeSpeciesDriver(seed: number): Driver {
  return new SpeciesBot(seed);
}

/** The failures of one finished run: each play came, and its player hit one time, with its first ground normal. */
export function checkSpecies(result: SimResult, content: RosterContent, partners: SpeciesPair): string[] {
  const failures: string[] = [];
  const plays = pairPlays(result.events);
  const moveById = new Map(content.moves.map((m) => [m.id, m]));
  const firstNormalOf = (id: string): string | undefined => {
    const styleId = content.fighters.find((f) => f.id === id)?.styleId;
    const ids = content.styles.find((s) => s.id === styleId)?.moves ?? [];
    return groundNormals(ids.map((moveId) => moveById.get(moveId)).filter((m) => m !== undefined))[0]?.id;
  };

  const wanted = new Map<string, { pair: SpeciesPair; count: number }>();
  for (const pair of speciesPairs(content.fighters, partners)) {
    const key = `${pair.player} against ${pair.dummy}`;
    wanted.set(key, { pair, count: (wanted.get(key)?.count ?? 0) + 1 });
  }
  for (const [key, { pair, count }] of wanted) {
    const mine = plays.filter((p) => p.player === pair.player && p.dummy === pair.dummy);
    if (mine.length !== count) failures.push(`${key}: ${mine.length} plays, and not ${count}`);
    const first = firstNormalOf(pair.player);
    if (first === undefined) {
      failures.push(`${key}: the player has no ground normal`);
      continue;
    }
    for (const { events } of mine) {
      const hits = events.filter((e) => e.name === 'hit' && e.detail.attacker === PLAYER && e.detail.target === DUMMY);
      if (hits.length !== 1 || hits[0]?.detail.moveId !== first) {
        failures.push(`${key}: the hits are [${hits.map((e) => e.detail.moveId).join()}], and not one ${first}`);
      }
    }
  }

  const rejected = result.events.filter((e) => e.name === 'command_rejected');
  if (rejected.length > 0) failures.push(`${rejected.length} command_rejected events, the first at tick ${rejected[0]?.time}`);
  if (!bothFree(result.finalState)) failures.push(`the run ends with the fighters in ${result.finalState.fighters.map((f) => f.status).join(' and ')}`);
  return [...failures, ...checkStuck(result)];
}
