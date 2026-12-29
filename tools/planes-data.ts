// Changes the content data for the three planes, by one rule for each mode. No other way changes these values.
// `pnpm exec tsx tools/planes-data.ts <mode>` prints the counts. `--write` also changes the files. A second run changes nothing.
// A mode edits the text of a file, so the order of the keys, the indent and the line ends stay.

import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { isDeepStrictEqual } from 'node:util';
import { CONTENT_DIR } from './content.ts';

export interface ModeResult {
  /** The new text of the file. With no change, it is the old text. */
  readonly text: string;
  /** What the mode changes in this file: a word for each kind of change, and its number. */
  readonly counts: Readonly<Record<string, number>>;
}

/** One mode: the text of one content file goes in, and the changed text comes out. */
export type Mode = (text: string) => ModeResult;

/** The speed of the old walk in depth. The mode `walk` removes it. */
export const DEPTH_WALK_KEY = 'walkSpeedZ';

/** Removes each key of the walk in depth, in each object of the file. */
export function walk(text: string): ModeResult {
  return removeKey(text, DEPTH_WALK_KEY);
}

export const MODES: Readonly<Record<string, Mode>> = { walk };

/** Removes each member with this key and a number as its value. The other text stays as it is. */
function removeKey(text: string, key: string): ModeResult {
  const member = `"${key}"[ \\t]*:[ \\t]*-?\\d+`;
  const after = text
    // A line that has only this member and its comma.
    .replace(new RegExp(`^[ \\t]*${member}[ \\t]*,[ \\t]*\\r?\\n`, 'gm'), '')
    // The last member of a line, with its comma. The spaces before it go too.
    .replace(new RegExp(`[ \\t]*${member}[ \\t]*,(?=[ \\t]*\\r?$)`, 'gm'), '')
    // A member with another one after it on the line.
    .replace(new RegExp(`${member}[ \\t]*,[ \\t]*`, 'g'), '')
    // The last member of an object, with the comma before it.
    .replace(new RegExp(`,\\s*${member}`, 'g'), '')
    // The only member of an object.
    .replace(new RegExp(`${member}\\s*`, 'g'), '');

  const data: unknown = JSON.parse(text);
  const removed = deleteKey(data, key);
  if (!isDeepStrictEqual(JSON.parse(after), data)) throw new Error(`the edit of the text does not remove exactly the key "${key}"`);
  return { text: after, counts: { [key]: removed } };
}

/** Deletes the key in each object of the value. Returns the number of the deleted keys. */
function deleteKey(value: unknown, key: string): number {
  if (typeof value !== 'object' || value === null) return 0;
  let removed = 0;
  if (!Array.isArray(value) && Object.hasOwn(value, key)) {
    delete (value as Record<string, unknown>)[key];
    removed = 1;
  }
  return Object.values(value).reduce<number>((sum, child) => sum + deleteKey(child, key), removed);
}

/** Runs a mode on each content file. With `write`, it changes the files after each of them passed. Returns the lines to print. */
export function runMode(name: string, write: boolean, dir = CONTENT_DIR): string[] {
  const mode = Object.hasOwn(MODES, name) ? MODES[name] : undefined;
  if (!mode) throw new Error(`unknown mode "${name}". Known: ${Object.keys(MODES).join(', ')}`);
  const files = readdirSync(dir).filter((file) => file.endsWith('.json')).sort().map((file) => {
    const path = join(dir, file);
    const before = readFileSync(path, 'utf8');
    return { file, path, before, ...mode(before) };
  });
  const changed = files.filter((f) => f.text !== f.before);
  if (write) for (const { path, text } of changed) writeFileSync(path, text);
  return [
    ...files.map(({ file, counts }) => `${file}: ${Object.entries(counts).map(([what, count]) => `${what} ${count}`).join(', ')}`),
    `${name}: ${changed.length} of ${files.length} files ${write ? 'changed' : 'to change'}`,
  ];
}

function main(args: readonly string[]): number {
  const [name, ...flags] = args;
  if (name === undefined || flags.some((flag) => flag !== '--write')) {
    console.error(`usage: tsx tools/planes-data.ts <${Object.keys(MODES).join('|')}> [--write]`);
    return 2;
  }
  try {
    for (const line of runMode(name, flags.includes('--write'))) console.log(line);
    return 0;
  } catch (err) {
    console.error((err as Error).message);
    return 1;
  }
}

if (process.argv[1] !== undefined && import.meta.url === pathToFileURL(process.argv[1]).href) process.exitCode = main(process.argv.slice(2));
