// The data script of the planes: what each mode changes, and that it keeps the format of a file.
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { FighterMovementSchema, MovementSchema } from '../src/content/schema.ts';
import { DEPTH_WALK_KEY as KEY, runMode, walk } from '../tools/planes-data.ts';
import { testRules } from './helpers/bundle.ts';

describe('the mode walk', () => {
  it.each([
    ['on a line of its own', `{\n  "a": 1,\n  "${KEY}": 267,\n  "b": 2\n}\n`, '{\n  "a": 1,\n  "b": 2\n}\n'],
    ['the last one, on a line of its own', `{\n  "a": 1,\n  "${KEY}": 267\n}\n`, '{\n  "a": 1\n}\n'],
    ['at the end of a line', `{\n  "a": 1, "${KEY}": 320,\n  "b": 2\n}\n`, '{\n  "a": 1,\n  "b": 2\n}\n'],
    ['in the middle of a line', `{ "a": 1, "${KEY}": 320, "b": 2 }`, '{ "a": 1, "b": 2 }'],
    ['the first one of a line', `{\n  "${KEY}": 320, "b": 2\n}`, '{\n  "b": 2\n}'],
    ['the last one of a line', `{ "m": { "a": 420, "${KEY}": 280 }, "c": [1, 2] }`, '{ "m": { "a": 420 }, "c": [1, 2] }'],
    ['the only one', `{ "m": { "${KEY}": 280 } }`, '{ "m": { } }'],
    ['with the line ends of Windows', `{\r\n  "a": 1, "${KEY}": 9,\r\n  "${KEY.toLowerCase()}": 2\r\n}\r\n`, `{\r\n  "a": 1,\r\n  "${KEY.toLowerCase()}": 2\r\n}\r\n`],
  ])('removes a key %s, and keeps the other text', (_name, before, after) => {
    expect(walk(before)).toEqual({ text: after, counts: { [KEY]: 1 } });
    expect(walk(after)).toEqual({ text: after, counts: { [KEY]: 0 } });
  });

  it('stops at a value that it cannot remove', () => {
    expect(() => walk(`{ "a": 1, "${KEY}": "fast" }`)).toThrow(/does not remove exactly/);
  });
});

describe('a run of the script', () => {
  const before = `[\n  { "a": 1, "${KEY}": 5 },\n  { "${KEY}": 6, "b": 2 }\n]\n`;
  let dir = '';
  const read = (file: string): string => readFileSync(join(dir, file), 'utf8');

  beforeEach(() => {
    dir = mkdtempSync(join(tmpdir(), 'fb-planes-data-'));
    writeFileSync(join(dir, 'one.json'), before);
    writeFileSync(join(dir, 'two.json'), '{ "a": 1 }\n');
  });
  afterEach(() => rmSync(dir, { recursive: true }));

  it('prints the counts and changes nothing with no flag, and changes the files with --write', () => {
    const counts = [`one.json: ${KEY} 2`, `two.json: ${KEY} 0`];
    expect(runMode('walk', false, dir)).toEqual([...counts, 'walk: 1 of 2 files to change']);
    expect(read('one.json')).toBe(before);
    expect(runMode('walk', true, dir)).toEqual([...counts, 'walk: 1 of 2 files changed']);
    expect(read('one.json')).toBe('[\n  { "a": 1 },\n  { "b": 2 }\n]\n');
    expect(read('two.json')).toBe('{ "a": 1 }\n');
    expect(runMode('walk', true, dir)).toEqual([`one.json: ${KEY} 0`, `two.json: ${KEY} 0`, 'walk: 0 of 2 files changed']);
  });

  it('changes no file when one file fails', () => {
    writeFileSync(join(dir, 'two.json'), `{ "${KEY}": "fast" }`);
    expect(() => runMode('walk', true, dir)).toThrow(/does not remove exactly/);
    expect(read('one.json')).toBe(before);
  });

  it('refuses an unknown mode', () => {
    expect(() => runMode('toString', false, dir)).toThrow(/unknown mode "toString"\. Known: walk/);
  });
});

describe('the schemas', () => {
  it('refuse the walk speed in depth, in the rules and in a fighter', () => {
    const { movement } = testRules();
    expect(MovementSchema.safeParse(movement).success).toBe(true);
    expect(FighterMovementSchema.safeParse({ walkSpeedX: 400 }).success).toBe(true);
    for (const result of [MovementSchema.safeParse({ ...movement, [KEY]: 267 }), FighterMovementSchema.safeParse({ walkSpeedX: 400, [KEY]: 267 })]) {
      expect(result.error?.issues).toMatchObject([{ code: 'unrecognized_keys', keys: [KEY] }]);
    }
  });
});
