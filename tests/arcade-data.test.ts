// The data file of the arcade loop and the schema of the stored record (docs/ARCADE.md, sections 9 and 10).
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { checkArcade, checkStored, firstRecord, rosterOf, type ArcadeData } from '../src/arcade/index.ts';
import { CABINET_SOUNDS, makeArcadeContext } from '../src/shell/arcade/cabinet-sounds.ts';
import { SOUND_NAMES } from '../src/shell/sound-cues.ts';
import { loadArcadeContext } from '../tools/arcade.ts';
import { CONTENT_DIR, loadAndCheckContent, loadContext } from '../tools/content.ts';

const core = loadContext();
const { content } = core;
const raw = JSON.parse(readFileSync('content/arcade.json', 'utf8')) as ArcadeData;
const problemsOf = (change: (data: ArcadeData) => void): string => {
  const copy = structuredClone(raw);
  change(copy);
  const { value, problems } = checkArcade(copy, content);
  expect(value === null).toBe(problems.length > 0);
  return problems.join('\n');
};

describe('content/arcade.json', () => {
  it('passes its schema and its check', () => {
    expect(checkArcade(raw, content)).toEqual({ value: raw, problems: [] });
  });

  it('names only fighters of fighters.json', () => {
    const known = content.fighters.map((f) => f.id);
    const used = [...raw.select.hidden, ...raw.demo.fighters.map((f) => f.id), raw.game.opponent, ...raw.table.map((r) => r.fighterId)];
    expect(used.filter((id) => !known.includes(id))).toEqual([]);
    expect(raw.select.hidden).toEqual(['dummy']);
    // Other tasks add fighters to the content, so the end of the roster is open.
    expect(rosterOf({ data: raw, core: { content } })).toEqual(expect.arrayContaining(['fox', 'quad', 'slime', 'tentacle']));
    expect(raw.game.opponent).toBe('dummy');
  });

  it('has the numbers of the design', () => {
    expect(raw.powerOn).toMatchObject({ logoTicks: 150, selftestTicks: 300, noticeTicks: 180 });
    expect(raw.coins).toMatchObject({ creditLimit: 9, defaultMode: 'free' });
    expect(raw.select).toMatchObject({ countFrom: 20, largeRoster: { above: 8, countFrom: 30 } });
    expect(raw.game).toMatchObject({ ticks: 3600, timeUpTicks: 120, gameoverTicks: 240 });
    expect(raw.score).toEqual({ comboBase: 9, comboMax: 30 });
    expect(raw.initials).toMatchObject({ length: 3, ticks: 1800 });
    expect(raw.trailMax).toBe(64);
    expect(raw.table).toHaveLength(5);
  });

  it('has the cells of one page of the sound test, and no list of sounds', () => {
    expect(raw.soundTest).toEqual({ columns: 2, rows: 14 });
    expect(problemsOf((d) => { Object.assign(d, { sounds: ['coin'] }); })).toContain('sounds');
    expect(problemsOf((d) => { d.soundTest.columns = 4; })).toContain('soundTest.columns');
    expect(problemsOf((d) => { d.soundTest.rows = 15; })).toContain('soundTest.rows');
  });
});

describe('the list of the sound test', () => {
  it('has each sound of the game and then each sound of the cabinet, each one time', () => {
    const { sounds } = makeArcadeContext(raw, core);
    expect(sounds).toEqual([...SOUND_NAMES, ...CABINET_SOUNDS]);
    expect(new Set(sounds).size).toBe(sounds.length);
  });

  it('is the same for `pnpm fb arcade`', () => {
    expect(loadArcadeContext().sounds).toEqual(makeArcadeContext(raw, core).sounds);
  });
});

describe('the check of the data', () => {
  it('finds an unknown fighter in each list', () => {
    expect(problemsOf((d) => { d.select.hidden.push('nobody'); })).toBe('select.hidden: unknown fighter "nobody"');
    expect(problemsOf((d) => { d.demo.fighters = [{ id: 'nobody', seeds: [1] }]; })).toBe('demo.fighters: unknown fighter "nobody"');
    expect(problemsOf((d) => { d.game.opponent = 'nobody'; })).toBe('game.opponent: unknown fighter "nobody"');
    expect(problemsOf((d) => { d.table[0]!.fighterId = 'nobody'; })).toBe('table: unknown fighter "nobody"');
  });

  it('finds a demo fighter with no moves', () => {
    // The real styles get their moves over time, so this test takes the moves of one style away.
    const styleId = content.fighters.find((f) => f.id === 'slime')?.styleId;
    const styles = content.styles.map((s) => (s.id === styleId ? { ...s, moves: [] } : s));
    const demo = { fighters: [{ id: 'slime', seeds: [1] }] };
    expect(checkArcade({ ...raw, demo }, { ...content, styles }).problems).toEqual(['demo.fighters: "slime" has no moves']);
  });

  it('finds a float, a missing value, an extra value and small letters', () => {
    expect(problemsOf((d) => { d.game.ticks = 1.5; })).toContain('game.ticks');
    expect(problemsOf((d) => { delete (d as Partial<ArcadeData>).trailMax; })).toContain('trailMax');
    expect(problemsOf((d) => { Object.assign(d, { extra: 1 }); })).toContain('extra');
    expect(problemsOf((d) => { d.words.title = 'Title'; })).toContain('in capitals');
  });

  it('finds a missing page, a missing coin mode and a missing service row', () => {
    expect(problemsOf((d) => { d.attract.pages.pop(); })).toContain('the pages are');
    expect(problemsOf((d) => { d.coins.modes.pop(); })).toContain('the coin modes are');
    expect(problemsOf((d) => { d.words.service.rows.pop(); })).toContain('the rows are');
  });

  it('finds a self test that is too short, a table out of order and a long name', () => {
    expect(problemsOf((d) => { d.powerOn.selftestRowTicks = 51; })).toContain('too short');
    expect(problemsOf((d) => { d.table.reverse(); })).toContain('the best score of the table comes first');
    expect(problemsOf((d) => { d.table[0]!.name = 'ABCD'; })).toContain('a name has 3 letters');
  });
});

describe('the content check of the tools', () => {
  /** The result for a copy of the content folder with this text in arcade.json. */
  const checkWith = (text: string): ReturnType<typeof loadAndCheckContent> => {
    const dir = mkdtempSync(join(tmpdir(), 'fb-content-'));
    try {
      cpSync(CONTENT_DIR, dir, { recursive: true });
      writeFileSync(join(dir, 'arcade.json'), text);
      return loadAndCheckContent(dir);
    } finally {
      rmSync(dir, { recursive: true });
    }
  };

  it('passes a copy of the data', () => {
    expect(checkWith(JSON.stringify(raw)).problems).toEqual([]);
  });

  it('is DIRTY for a bad value in arcade.json, and names the file', () => {
    const { bundle, problems } = checkWith(JSON.stringify({ ...raw, game: { ...raw.game, opponent: 'nobody' } }));
    expect(problems).toEqual([{ file: 'arcade.json', message: 'game.opponent: unknown fighter "nobody"' }]);
    // The core does not read arcade.json, so its files stay CLEAN.
    expect(bundle).toEqual(content);
  });

  it('is DIRTY for an arcade.json that is not JSON', () => {
    const { problems } = checkWith('{');
    expect(problems.map((p) => p.file)).toEqual(['arcade.json']);
    expect(problems[0]?.message).toContain('cannot read or parse');
  });
});

describe('the check of the stored record', () => {
  const good = firstRecord(raw);

  it('takes the first record', () => {
    expect(checkStored(good, raw)).toEqual({ value: good, problems: [] });
  });

  it.each([
    ['nothing', null],
    ['another version', { ...good, version: 2 }],
    ['an unknown coin mode', { ...good, coinMode: 'three' }],
    ['a count below 0', { ...good, counts: { ...good.counts, coinsIn: -1 } }],
    ['a table with four rows', { ...good, table: good.table.slice(1) }],
    ['a table out of order', { ...good, table: [...good.table].reverse() }],
    ['a name with two letters', { ...good, table: good.table.map((r) => ({ ...r, name: 'AB' })) }],
    ['an extra value', { ...good, credits: 3 }],
  ])('refuses %s', (_, record) => {
    const { value, problems } = checkStored(record, raw);
    expect(value).toBeNull();
    expect(problems).toHaveLength(1);
  });
});
