// The structural driver of the easy inputs and the check of its scenario (design task T11).
// determinism.test.ts checks the golden hashes of the scenario.
import { describe, expect, it } from 'vitest';
import type { EasyPart, Style } from '../src/content/schema.ts';
import { BUTTON_ORDER, makeContext, PLAYER, type GameEvent } from '../src/core/index.ts';
import { autoPlays, checkEasy, findScenario, MIN_AUTO_HITS, runScenario, type RosterContent, type SimResult } from '../src/drivers/index.ts';
import { launcherOf } from '../src/drivers/roster.ts';
import { loadContext } from './helpers/context.ts';
import { seedOne, testSeedOne } from './helpers/seed-one.ts';

const ctx = loadContext();
const { content } = ctx;
const scenario = findScenario('easy-keys');
const first = seedOne('easy-keys', ctx).result;
const STANCES = ['ground', 'air'] as const;
const CHORDS = ['special', 'hyper', 'special2'] as const;
/** An id that no table has, so no event has it. */
const OTHER = 'no-such-move';

type Easy = NonNullable<Style['easy']>;
const tables = content.styles.flatMap((s) => (s.easy ? [{ id: s.id, easy: s.easy }] : []));
/** The chords that start a move with the slot `up` in this stance: its own entry, or the one of `neutral`. */
const upChords = (easy: Easy, stance: (typeof STANCES)[number]): (typeof CHORDS)[number][] =>
  CHORDS.filter((chord) => easy[stance][chord]?.up ?? easy[stance][chord]?.neutral);

/** The styles whose ground list ends with the follow jump. In the others, the bot starts the launcher and jumps to play the air list. */
const hasJump = ({ easy }: { easy: Easy }): boolean => easy.ground.auto.includes('jump');

/** The content with a changed easy table of one style. */
function withTable(styleId: string, change: (easy: Easy) => Easy | undefined): typeof content {
  return { ...content, styles: content.styles.map((s) => (s.id === styleId && s.easy ? { ...s, easy: change(s.easy) } : s)) };
}

function withPart(styleId: string, stance: (typeof STANCES)[number], change: (part: EasyPart) => EasyPart): RosterContent {
  return withTable(styleId, (easy) => ({ ...easy, [stance]: change(easy[stance]) }));
}

/** The first run with changed events. */
function edited(change: (e: GameEvent) => GameEvent | null): SimResult {
  return { ...first, events: first.events.map(change).filter((e) => e !== null) };
}

testSeedOne('drivers-easy.test.ts', ctx);

describe('the easy driver', () => {
  it('starts each entry of each table, with time left at the end', () => {
    expect(tables).toHaveLength(content.styles.length);
    expect(checkEasy(first, content)).toEqual([]);
    expect(first.inputs.at(-1)?.tick ?? 0).toBeLessThan(scenario.ticks - 300);
  });

  it('presses only the three chords together, and only `lp`, the jump and the launcher of a list with no jump alone. With Up it presses a chord with and with no guard, and Up alone', () => {
    const bits = (buttons: readonly string[]): number => buttons.reduce((m, b) => m | (1 << BUTTON_ORDER.findIndex((o) => o === b)), 0);
    const { special, hyper, special2 } = content.rules.easy;
    const held = (up: boolean): Set<number> => new Set(first.inputs.flatMap(({ command: c }) =>
      (c.kind === 'input' && c.fighter === PLAYER && (c.buttons !== 0 || up) && (c.z === -1) === up ? [c.buttons] : [])));
    const launchers = tables.filter((t) => !hasJump(t)).map(({ id }) => bits(launcherOf(ctx.movesByStyle.get(id)!)!.input.buttons));
    expect(launchers).toEqual([bits(['hp'])]);
    expect(held(false)).toEqual(new Set([bits(special), bits(hyper), bits(special2), bits(['lp']), bits(['jump']), ...launchers]));
    const withUp = (stance: (typeof STANCES)[number]): (typeof CHORDS)[number][] => tables.flatMap(({ easy }) => upChords(easy, stance));
    // On the ground, Up comes 3 ticks before the chord in one case. In the air, the guard stops the air jump.
    expect(held(true)).toEqual(new Set([
      0, ...withUp('ground').map((chord) => bits(content.rules.easy[chord])), ...withUp('air').map((chord) => bits([...content.rules.easy[chord], 'guard'])),
    ]));
  });

  it('starts the slot `up` on the ground on the tick of the stick and 3 ticks after it, and no jump comes', () => {
    const ups = first.events.filter((e) => e.name === 'status_changed' && e.detail.fighter === PLAYER && e.detail.from === 'jumpstart');
    // One late chord for each chord of each style with an entry. Each other startup is the jump before a part in the air.
    const late = tables.flatMap(({ easy }) => upChords(easy, 'ground')).length;
    // Each style has the first two chords, and only the ooze and the beamtech have the third one.
    expect(late).toBe(tables.length * 2 + 2);
    expect(ups.filter((e) => e.detail.to === 'move')).toHaveLength(late);
    expect(new Set(ups.map((e) => e.detail.to))).toEqual(new Set(['move', 'air']));
  });

  it('gives an auto combo with enough hits in each style', () => {
    const plays = autoPlays(first, content);
    expect(plays.map((p) => p.styleId)).toEqual(tables.map((t) => t.id));
    for (const { styleId, hits, started } of plays) {
      const { easy } = tables.find((t) => t.id === styleId)!;
      expect(hits, styleId).toBeGreaterThanOrEqual(MIN_AUTO_HITS);
      expect(started, styleId).toEqual({ ground: easy.ground.auto, air: easy.air.auto });
    }
  });

  it('is structural, and it replays to the same hash', () => {
    expect(scenario.makeDriver?.(1).structural).toBe(true);
    expect(runScenario(scenario, 1, { ctx, replay: first.inputs }).hash).toBe(first.hash);
  });
});

describe('the third chord, in a copy with an easy table in one style only', () => {
  // The family of the slot `down` moves from `special` to `special2`. The other slots of `special2` are empty.
  const { id, easy } = tables[0]!;
  const { down: entry, ...special } = easy.ground.special;
  const moved = withTable(id, () => ({ ...easy, ground: { ...easy.ground, special, special2: { neutral: entry } } }));
  const copy = { ...moved, styles: moved.styles.map((s) => (s.id === id ? s : { ...s, easy: undefined })) };
  const run = runScenario(scenario, 1, { ctx: makeContext(copy) });
  const mask = content.rules.easy.special2.reduce((m, b) => m | (1 << BUTTON_ORDER.indexOf(b)), 0);
  const name = (slot: string, moveId = entry): string => `${id}: ground.special2.${slot}: ${moveId} did not start with easy "special2"`;

  it('the bot presses MP with MK in each slot, and each press starts the move', () => {
    const presses = run.inputs.flatMap(({ tick, command: c }) => (c.kind === 'input' && c.fighter === PLAYER && c.buttons === mask ? [{ tick, x: c.x, z: c.z }] : []));
    // The slot `up` has two cases: on the tick of the stick, and 3 ticks after it.
    const slots = presses.map(({ x, z }) => (x !== 0 ? 'side' : z < 0 ? 'up' : z > 0 ? 'down' : 'neutral')).sort();
    expect(slots).toEqual(['down', 'neutral', 'side', 'up', 'up']);
    const starts = run.events.filter((e) => e.name === 'move_started' && e.detail.easy === 'special2');
    expect(starts.map((e) => e.time)).toEqual(presses.map((p) => p.tick));
    expect(new Set(starts.map((e) => e.detail.moveId))).toEqual(new Set([entry]));
  });

  it('the check passes', () => {
    expect(checkEasy(run, copy)).toEqual([]);
  });

  it('the check finds a start with no key `easy`, and a start with the key of another chord', () => {
    const missing = [name('neutral'), name('side'), `${name('up')}, 0 ticks after Up`, `${name('up')}, 3 ticks after Up`, name('down')];
    for (const key of [undefined, 'special']) {
      const events = run.events.map((e) => (e.detail.easy === 'special2' ? { ...e, detail: { ...e.detail, easy: key } } : e));
      expect(checkEasy({ ...run, events }, copy), `${key}`).toEqual(missing);
    }
  });

  it('the check finds an entry of a slot that did not start', () => {
    const changed = { ...copy, styles: copy.styles.map((s) => (s.id === id && s.easy
      ? { ...s, easy: { ...s.easy, ground: { ...s.easy.ground, special2: { neutral: entry, side: OTHER } } } } : s)) };
    expect(checkEasy(run, changed)).toEqual([name('side', OTHER)]);
  });

  it('the bot does not press the chord for a style with no entry', () => {
    const withEntry = tables.filter((t) => t.easy.ground.special2 ?? t.easy.air.special2).map((t) => t.id);
    expect(withEntry).toEqual(['ooze', 'beamtech']);
    // The style that the player has at each press of the chord, in the run of the real content.
    const styleAt = (tick: number): string | undefined => {
      const select = first.inputs.findLast((i) => i.tick <= tick && i.command.kind === 'select-fighter' && i.command.fighter === PLAYER);
      return select?.command.kind === 'select-fighter' ? ctx.fighterById.get(select.command.fighterId)?.styleId : undefined;
    };
    const presses = first.inputs.filter(({ command: c }) => c.kind === 'input' && c.fighter === PLAYER && (c.buttons & mask) === mask);
    expect(new Set(presses.map((p) => styleAt(p.tick)))).toEqual(new Set(withEntry));
  });
});

describe('the mass of a chord', () => {
  it('the bot sets the least points that start the move, before each press of a chord that needs them, and at no other time', () => {
    const slime = content.fighters.find((f) => f.styleId === 'ooze')!;
    const sets = first.inputs.flatMap(({ tick, command: c }) => (c.kind === 'set-mass' ? [{ tick, mass: c.mass }] : []));
    const starts = first.events.filter((e) => e.name === 'move_started' && e.detail.fighter === PLAYER && ctx.moveById.get(String(e.detail.moveId))?.mass);
    // `neutral`, `down` and the two cases of `up` give the spit, and `side` gives the roll.
    expect(starts).toHaveLength(5);
    expect(sets).toHaveLength(starts.length);
    starts.forEach((e, i) => {
      const { minStep = 1, cost = 0 } = ctx.moveById.get(String(e.detail.moveId))!.mass!;
      expect(sets[i]!.mass).toBe(Math.max(slime.mass!.steps[minStep - 1]!.from, cost));
      expect(sets[i]!.tick).toBeLessThan(e.time);
    });
  });
});

describe('the check of the easy scenario', () => {
  it.each(tables)('$id: finds each entry of the table that did not start', ({ id, easy }) => {
    for (const stance of STANCES) {
      const part = easy[stance];
      for (const chord of CHORDS) {
        for (const slot of Object.keys(part[chord] ?? {})) {
          const changed = withPart(id, stance, (p) => ({ ...p, [chord]: { ...p[chord], [slot]: OTHER } }));
          const failures = checkEasy(first, changed);
          const cases = stance === 'ground' && slot === 'up' ? [', 0 ticks after Up', ', 3 ticks after Up'] : [''];
          for (const when of cases) expect(failures).toContain(`${id}: ${stance}.${chord}.${slot}: ${OTHER} did not start with easy "${chord}"${when}`);
          // The other entries stay clean. A slot with no entry reads `neutral`, so it can fail too.
          expect(failures.filter((f) => !f.includes(OTHER))).toEqual([]);
        }
      }
      part.auto.forEach((_, i) => {
        const failures = checkEasy(first, withPart(id, stance, (p) => ({ ...p, auto: p.auto.map((entry, k) => (k === i ? OTHER : entry)) })));
        expect(failures).toContain(`${id}: ${stance}.auto: ${OTHER} did not start`);
      });
    }
  });

  it('finds a run of another table: two slots changed places', () => {
    const { side, up } = tables[0]!.easy.ground.special;
    const { id } = tables[0]!;
    const changed = withTable(id, (easy) => ({ ...easy, ground: { ...easy.ground, special: { ...easy.ground.special, side: up, up: side } } }));
    const result = runScenario(scenario, 1, { ctx: makeContext(changed) });
    expect(checkEasy(result, changed)).toEqual([]);
    // Both moves started with the right key, but with the wrong slot.
    expect(checkEasy(result, content)).toEqual([
      `${id}: ground.special.side: ${side} did not start with easy "special"`,
      `${id}: ground.special.up: ${up} did not start with easy "special", 0 ticks after Up`,
      `${id}: ground.special.up: ${up} did not start with easy "special", 3 ticks after Up`,
    ]);
  });

  it('finds a slot `up` with a jump after its chord', () => {
    const { id, easy } = tables[0]!;
    // The run gets a jump right after each start of this move.
    const events = first.events.flatMap((e) => (e.name === 'move_started' && e.detail.moveId === easy.ground.special.up
      ? [e, { time: e.time, name: 'jumped' as const, detail: { fighter: PLAYER, vx: 0, kind: 'ground' } }] : [e]));
    expect(checkEasy({ ...first, events }, content)).toEqual([0, 3].map((late) =>
      `${id}: ground.special.up: ${easy.ground.special.up} did not start with easy "special", ${late} ticks after Up`));
  });

  it.each([...CHORDS, 'auto'])('finds a start with no key `easy: %s`', (key) => {
    const failures = checkEasy(edited((e) => (e.detail.easy === key ? { ...e, detail: { ...e.detail, easy: undefined } } : e)), content);
    // Each style has the first two chords and the auto lists. Only some styles have an entry for the third chord.
    const owners = tables.filter(({ easy }) => key !== 'special2' || easy.ground.special2);
    expect(owners.length).toBeGreaterThan(0);
    for (const { id } of owners) expect(failures.some((f) => f.startsWith(`${id}: ground.${key}`)), id).toBe(true);
  });

  it('finds a follow jump that did not come', () => {
    const failures = checkEasy(edited((e) => (e.name === 'jumped' && e.detail.kind === 'follow' ? null : e)), content);
    expect(failures).toEqual(tables.filter(hasJump).map(({ id }) => `${id}: ground.auto: jump did not start`));
  });

  it('finds a combo that is too short', () => {
    const hits = MIN_AUTO_HITS - 1;
    const failures = checkEasy(edited((e) => (e.name === 'combo_ended' ? { ...e, detail: { ...e.detail, hits } } : e)), content);
    expect(failures).toEqual(tables.map(({ id }) => `${id}: repeated presses of lp give ${hits} hits, and not ${MIN_AUTO_HITS} or more`));
  });

  it('finds a style that no fighter played, and a content with no table', () => {
    const { id } = tables[0]!;
    expect(checkEasy(first, { ...content, fighters: content.fighters.filter((f) => f.styleId !== id) })).toEqual([`${id}: no fighter played it`]);
    expect(checkEasy(first, { ...content, styles: content.styles.map((s) => ({ ...s, easy: undefined })) })).toEqual(['no style has an easy table']);
  });
});
