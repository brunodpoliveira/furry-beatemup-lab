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

/** The name of the file of a text, and the body scales of the rules. */
export interface ModeSource {
  readonly file: string;
  readonly bodyScalePermille: Readonly<Record<string, number>>;
}

/** One mode: the text of one content file goes in, and the changed text comes out. */
export type Mode = (text: string, source: ModeSource) => ModeResult;

/** The speed of the old walk in depth. The mode `walk` removes it. */
export const DEPTH_WALK_KEY = 'walkSpeedZ';

/** Removes each key of the walk in depth, in each object of the file. */
export function walk(text: string): ModeResult {
  return removeKey(text, DEPTH_WALK_KEY);
}

/** The name of the crouch box in the boxes of a fighter, and of the crouch part of the rules. */
const CROUCH_KEY = 'crouch';
/** The height of a crouch box, as a part of the stand height. PROPOSED. */
const CROUCH_PERMILLE = 620;
/** The least height of a crouch box after the body scale. Each ground hit reaches down to less than this height. PROPOSED. */
const CROUCH_MIN_TMM = 7000;

/**
 * The height of the crouch box: 62 percent of the stand height, rounded down to 100. When that is under the least height after
 * the body scale, it is the lowest value that gives the least height. It is never above the stand height.
 */
export function crouchHeight(standH: number, scalePermille: number): number {
  const part = Math.floor((standH * CROUCH_PERMILLE) / 100_000) * 100;
  return Math.min(Math.max(part, Math.ceil((CROUCH_MIN_TMM * 1000) / scalePermille)), standH);
}

/** Gives each fighter its crouch box, and gives the rules the least height. The count has the values that are new or different. */
export function crouch(text: string, { file, bodyScalePermille }: ModeSource): ModeResult {
  if (file === 'rules.json') {
    return putAfter(text, 'bodyScalePermille', CROUCH_KEY, (rules) => [{ owner: rules as JsonObject, value: { minHeightTmm: CROUCH_MIN_TMM } }]);
  }
  if (file !== 'fighters.json') return { text, counts: { [CROUCH_KEY]: 0 } };
  return putAfter(text, 'stand', CROUCH_KEY, (fighters) => (fighters as RawFighter[]).map(({ bodyType, boxes }) => {
    const scale = bodyScalePermille[bodyType];
    if (scale === undefined) throw new Error(`no body scale for the body type "${bodyType}"`);
    return { owner: boxes, value: { w: boxes.stand.w, h: crouchHeight(boxes.stand.h, scale) } };
  }));
}

export const MODES: Readonly<Record<string, Mode>> = { walk, crouch };

type JsonObject = Record<string, unknown>;

interface RawFighter {
  readonly bodyType: string;
  readonly boxes: JsonObject & { readonly stand: { readonly w: number; readonly h: number } };
}

/** An object of the data, and the value that its new member gets: a flat object with numbers. */
interface Put {
  readonly owner: JsonObject;
  readonly value: Readonly<Record<string, number>>;
}

/**
 * Writes the member `key` right after each member `anchor`, on a line of its own if the anchor has one. The value of `anchor` is a
 * flat object. A member `key` that is there gets the new value. `putsOf` gives one entry for each anchor, in the order of the text.
 */
function putAfter(text: string, anchor: string, key: string, putsOf: (data: unknown) => readonly Put[]): ModeResult {
  const data: unknown = JSON.parse(text);
  const puts = putsOf(data);
  const flat = '\\{[^{}]*\\}';
  const member = new RegExp(`(\\s*)("${anchor}"\\s*:\\s*${flat})(?:(\\s*,\\s*"${key}"\\s*:\\s*)(${flat}))?`, 'g');
  let place = 0;
  let count = 0;
  const after = text.replace(member, (all: string, space: string, before: string, head: string | undefined, old: string | undefined) => {
    const value = puts[place++]?.value;
    if (!value || (old !== undefined && isDeepStrictEqual(JSON.parse(old), value))) return all;
    count += 1;
    const written = Object.entries(value).map(([name, number]) => `"${name}": ${number}`).join(', ');
    return `${space}${before}${head ?? `,${space}"${key}": `}{ ${written} }`;
  });

  for (const { owner, value } of puts) owner[key] = value;
  // A member `key` at another place of the owner would stay in the text next to the new one, and `JSON.parse` does not tell it.
  const written = after.match(new RegExp(`"${key}"\\s*:`, 'g'))?.length ?? 0;
  if (place !== puts.length || written !== puts.length || !isDeepStrictEqual(JSON.parse(after), data)) {
    throw new Error(`the edit of the text does not write exactly one key "${key}" after each "${anchor}"`);
  }
  return { text: after, counts: { [key]: count } };
}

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
  const texts = readdirSync(dir).filter((file) => file.endsWith('.json')).sort().map((file) => {
    const path = join(dir, file);
    return { file, path, before: readFileSync(path, 'utf8') };
  });
  const rules = JSON.parse(texts.find(({ file }) => file === 'rules.json')?.before ?? '{}') as Partial<ModeSource>;
  const files = texts.map((f) => ({ ...f, ...mode(f.before, { file: f.file, bodyScalePermille: rules.bodyScalePermille ?? {} }) }));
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
