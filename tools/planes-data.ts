// Changes the content data for the three planes, by one rule for each mode. No other way changes these values.
// `pnpm exec tsx tools/planes-data.ts <mode>` prints the counts. `--write` also changes the files. A second run changes nothing.
// The mode `level` keeps each value that is there. With `--all`, it writes each one again.
// A mode edits the text of a file, so the order of the keys, the indent and the line ends stay.

import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { isDeepStrictEqual } from 'node:util';
import ts from 'typescript';
import { levelHits, type LevelHit } from '../src/content/check.ts';
import type { HitLevel, Move } from '../src/content/schema.ts';
import { CONTENT_DIR } from './content.ts';

export interface ModeResult {
  /** The new text of the file. With no change, it is the old text. */
  readonly text: string;
  /** What the mode changes in this file, or finds there: a word for each kind, and its number. */
  readonly counts: Readonly<Record<string, number>>;
}

/** The name of the file of a text, and the body scales of the rules. */
export interface ModeSource {
  readonly file: string;
  readonly bodyScalePermille: Readonly<Record<string, number>>;
  /** Only the mode `level` reads it. True: it also writes over a value that is there. Default: false. */
  readonly all?: boolean;
}

/** One mode: the text of one file goes in, and the changed text comes out. */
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

/** The field of a box of a move, and of a grab: how many planes it touches past its own plane. */
const REACH_KEY = 'reach';
/** The reach of each box and of the grab of a hyper: each plane (docs/RULINGS.md, round 24). */
const HYPER_REACH = 2;
/** The least depth of a wide box, which has the reach 1. PROPOSED. */
const WIDE_DEPTH_TMM = 5000;
/** A box of a move has these keys and a depth. A body box has no x and no y. */
const BOX_KEYS = ['x', 'y', 'w', 'h'];

/** The reach of a box of a move. */
export function reachOf(group: string | undefined, depth: number): number {
  if (group === 'hyper') return HYPER_REACH;
  return depth >= WIDE_DEPTH_TMM ? 1 : 0;
}

/**
 * Gives each box of a move its reach, after its depth, and gives the grab of each hyper the reach 2. The counts have each box and
 * each grab of a hyper, and the values that are new or different. In a test file, the mode skips a box and a grab that the code
 * builds: with a spread, or with a depth that is not a plain number.
 */
export function reach(text: string, { file }: Pick<ModeSource, 'file'>): ModeResult {
  const isJson = file.endsWith('.json');
  const source = parse(text, file);
  const counts: Record<string, number> = { 'reach 0': 0, 'reach 1': 0, 'reach 2': 0, 'grab reach 2': 0, 'new or different': 0 };
  const edits: Edit[] = [];
  const add = (count: string): void => {
    counts[count] = (counts[count] ?? 0) + 1;
  };

  const put = (object: ts.ObjectLiteralExpression, anchor: string, value: number): void => {
    const edit = putMember(object, REACH_KEY, String(value), anchor, source);
    if (!edit) return;
    add('new or different');
    edits.push(edit);
  };

  /** `around` is the group of the nearest object around the node that names one. */
  const visit = (node: ts.Node, around: string | undefined, parent?: ts.Node): void => {
    let group = around;
    if (ts.isObjectLiteralExpression(node)) {
      group = groupOf(node) ?? around;
      const isPlain = !node.properties.some(ts.isSpreadAssignment);
      const depth = memberOf(node, 'depth');
      if (isPlain && depth && ts.isNumericLiteral(depth) && BOX_KEYS.every((key) => memberOf(node, key))) {
        const value = reachOf(group, Number(depth.text));
        add(`reach ${value}`);
        put(node, 'depth', value);
      }
      if (isPlain && group === 'hyper' && parent && ts.isPropertyAssignment(parent) && nameOf(parent) === 'grab') {
        add('grab reach 2');
        put(node, 'depthTmm', HYPER_REACH);
      }
    }
    ts.forEachChild(node, (child) => visit(child, group, node));
  };
  visit(source, undefined);

  const after = applyEdits(text, edits);
  if (isJson && !isDeepStrictEqual(JSON.parse(after), withReach(JSON.parse(text)))) {
    throw new Error(`the edit of the text does not write exactly the key "${REACH_KEY}" of each box and of the grab of each hyper`);
  }
  return { text: after, counts };
}

/** The same rule on parsed data. It proves the edit of a JSON text. */
function withReach(value: unknown, around?: string): unknown {
  if (Array.isArray(value)) return value.map((entry) => withReach(entry, around));
  if (typeof value !== 'object' || value === null) return value;
  const group = 'group' in value && typeof value.group === 'string' ? value.group : around;
  const copy: JsonObject = Object.fromEntries(Object.entries(value).map(([key, child]) => [key, withReach(child, group)]));
  if (typeof copy.depth === 'number' && BOX_KEYS.every((key) => key in copy)) copy[REACH_KEY] = reachOf(group, copy.depth);
  if (group === 'hyper' && typeof copy.grab === 'object' && copy.grab !== null) copy.grab = { ...copy.grab, [REACH_KEY]: HYPER_REACH };
  return copy;
}

/** The half width of a box in z, and of the box of a grab. The core uses `reach` and the plane table in place of them. */
const DEPTH_KEY = 'depth';
const GRAB_DEPTH_KEY = 'depthTmm';
/** The boxes of a fighter that had a depth. */
const BODY_BOXES: readonly string[] = ['stand', 'air', 'push'];

/** The depth key that an object loses, and its word in the counts. `name` is the key of the object in its parent. The room keeps its depth. */
function depthKeyOf(name: string | undefined, has: (key: string) => boolean): { readonly key: string; readonly count: string } | undefined {
  if (name === 'grab') return has(GRAB_DEPTH_KEY) ? { key: GRAB_DEPTH_KEY, count: 'grabs' } : undefined;
  if (!has(DEPTH_KEY)) return undefined;
  if (BOX_KEYS.every(has)) return { key: DEPTH_KEY, count: 'boxes' };
  return name !== undefined && BODY_BOXES.includes(name) ? { key: DEPTH_KEY, count: 'body boxes' } : undefined;
}

/**
 * Removes the depth of each box of a move, of each body box and of each grab. The counts have the removed fields. In a test file,
 * the mode skips a depth that is not a plain number.
 */
export function drop(text: string, { file }: Pick<ModeSource, 'file'>): ModeResult {
  const source = parse(text, file);
  const counts: Record<string, number> = { boxes: 0, 'body boxes': 0, grabs: 0 };
  const edits: Edit[] = [];
  const visit = (node: ts.Node, parent?: ts.Node): void => {
    if (ts.isObjectLiteralExpression(node)) {
      const name = parent && ts.isPropertyAssignment(parent) ? nameOf(parent) : undefined;
      const found = depthKeyOf(name, (key) => memberOf(node, key) !== undefined);
      const place = node.properties.findIndex((member) => found && ts.isPropertyAssignment(member) && nameOf(member) === found.key);
      const member = node.properties[place];
      if (found && member && ts.isPropertyAssignment(member) && ts.isNumericLiteral(member.initializer)) {
        counts[found.count] = (counts[found.count] ?? 0) + 1;
        const [before, next] = [node.properties[place - 1], node.properties[place + 1]];
        // The comma before the member goes too. The first member has none, so the comma after it goes.
        if (before) edits.push({ from: before.end, to: member.end, written: '' });
        else edits.push({ from: member.getStart(source), to: next?.getStart(source) ?? member.end, written: '' });
      }
    }
    ts.forEachChild(node, (child) => visit(child, node));
  };
  visit(source);

  const after = applyEdits(text, edits);
  if (file.endsWith('.json') && !isDeepStrictEqual(JSON.parse(after), withoutDepth(JSON.parse(text)))) {
    throw new Error('the edit of the text does not remove exactly the depth of each box and of each grab');
  }
  return { text: after, counts };
}

/** The same rule on parsed data. It proves the edit of a JSON text. */
function withoutDepth(value: unknown, name?: string): unknown {
  if (Array.isArray(value)) return value.map((entry) => withoutDepth(entry));
  if (typeof value !== 'object' || value === null) return value;
  const found = depthKeyOf(name, (key) => Object.hasOwn(value, key));
  return Object.fromEntries(Object.entries(value).filter(([key]) => key !== found?.key).map(([key, child]) => [key, withoutDepth(child, key)]));
}

/** The field of a hit: what it asks of a guard. */
const LEVEL_KEY = 'level';
/** A hit with its low edge here or higher is high. PROPOSED. */
const HIGH_EDGE_TMM = 10000;
/** A hit with its top edge here or lower is low. PROPOSED. */
const LOW_EDGE_TMM = 6000;

/**
 * The level of a hit, by the first rule that fits. A hit window of an air move is `over`, and a projectile or a beam of one is
 * `mid`. On the ground, a hit is `high` or `low` by its edges. A move that goes up comes down on its target, so it is not `low`.
 */
export function levelOf({ stance, selfMotion }: Pick<Move, 'stance' | 'selfMotion'>, { kind, lowEdge, topEdge }: Omit<LevelHit, 'hit' | 'where'>): HitLevel {
  if (stance === 'air') return kind === 'window' ? 'over' : 'mid';
  if (lowEdge >= HIGH_EDGE_TMM) return 'high';
  if (topEdge <= LOW_EDGE_TMM && !selfMotion.some(({ vy }) => vy > 0)) return 'low';
  return 'mid';
}

/**
 * Gives each hit with no level its level. With `all`, it writes each hit again, also one that a designer set by hand. The counts
 * have the levels after the run, the values that are new or different, and the values that stay against the rule.
 */
export function level(text: string, { file, all = false }: Pick<ModeSource, 'file' | 'all'>): ModeResult {
  const counts: Record<HitLevel | 'new or different' | 'set by hand', number> = { high: 0, mid: 0, low: 0, over: 0, 'new or different': 0, 'set by hand': 0 };
  if (file !== 'moves.json') return { text, counts };
  const source = parse(text, file);
  const [root] = source.statements;
  const objects = root && ts.isExpressionStatement(root) ? itemsOf(root.expression) : [];
  const moves = JSON.parse(text) as Move[];
  const edits: Edit[] = [];
  for (const [i, move] of moves.entries()) {
    const literals = hitLiterals(objects[i]);
    for (const [n, found] of levelHits(move).entries()) {
      const hit: { level?: HitLevel } = found.hit;
      const rule = levelOf(move, found);
      const value = all ? rule : (hit.level ?? rule);
      counts[value] += 1;
      if (value !== rule) counts['set by hand'] += 1;
      hit.level = value;
      const literal = literals[n];
      const edit = literal && putMember(literal, LEVEL_KEY, JSON.stringify(value), 'box', source);
      if (!edit) continue;
      counts['new or different'] += 1;
      edits.push(edit);
    }
  }
  const after = applyEdits(text, edits);
  if (!isDeepStrictEqual(JSON.parse(after), moves)) throw new Error(`the edit of the text does not write exactly the key "${LEVEL_KEY}" of each hit`);
  return { text: after, counts };
}

/** The object literals of the hits of a move, in the order of `levelHits`. */
function hitLiterals(move: ts.Expression | undefined): ts.ObjectLiteralExpression[] {
  const member = (object: ts.Expression | undefined, name: string): ts.Expression | undefined =>
    object && ts.isObjectLiteralExpression(object) ? memberOf(object, name) : undefined;
  return [...itemsOf(member(move, 'hits')), member(member(move, 'projectile'), 'hit'), member(member(move, 'beam'), 'hit')]
    .filter((hit) => hit !== undefined).filter(ts.isObjectLiteralExpression);
}

function itemsOf(list: ts.Expression | undefined): readonly ts.Expression[] {
  return list && ts.isArrayLiteralExpression(list) ? list.elements : [];
}

/** One change of a text: `written` replaces the part from `from` to `to`. */
interface Edit {
  readonly from: number;
  readonly to: number;
  readonly written: string;
}

/**
 * Writes a member of an object: over the old value, or after the member `anchor`, or as the first member. `value` is the text of
 * the value. It gives nothing when the object has that value.
 */
function putMember(object: ts.ObjectLiteralExpression, key: string, value: string, anchor: string, source: ts.SourceFile): Edit | undefined {
  const old = memberOf(object, key);
  if (old) return old.getText(source) === value ? undefined : { from: old.getStart(source), to: old.end, written: value };
  const member = `${source.fileName.endsWith('.json') ? `"${key}"` : key}: ${value}`;
  const after = memberOf(object, anchor)?.end;
  if (after !== undefined) return { from: after, to: after, written: `, ${member}` };
  const first = object.properties[0]?.getStart(source) ?? object.end - 1;
  return { from: first, to: first, written: `${member}, ` };
}

function applyEdits(text: string, edits: readonly Edit[]): string {
  // From the end to the start, so each place stays true.
  return [...edits].sort((a, b) => b.from - a.from).reduce((now, { from, to, written }) => now.slice(0, from) + written + now.slice(to), text);
}

function parse(text: string, file: string): ts.SourceFile {
  return file.endsWith('.json') ? ts.parseJsonText(file, text) : ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true);
}

function nameOf({ name }: ts.PropertyAssignment): string | undefined {
  return ts.isIdentifier(name) || ts.isStringLiteral(name) ? name.text : undefined;
}

/** The value of a member of an object literal. */
function memberOf(object: ts.ObjectLiteralExpression, name: string): ts.Expression | undefined {
  return object.properties.filter(ts.isPropertyAssignment).find((member) => nameOf(member) === name)?.initializer;
}

/** The `group` of an object literal. A spread of a constant of the same file gives the group of the constant. The last one wins. */
function groupOf(object: ts.ObjectLiteralExpression): string | undefined {
  let group: string | undefined;
  for (const member of object.properties) {
    if (ts.isPropertyAssignment(member) && nameOf(member) === 'group') {
      group = ts.isStringLiteral(member.initializer) ? member.initializer.text : undefined;
    } else if (ts.isSpreadAssignment(member) && ts.isIdentifier(member.expression)) {
      const spread = constantOf(member.expression);
      group = (spread && groupOf(spread)) ?? group;
    }
  }
  return group;
}

/** The object literal of the nearest constant with this name, in the blocks around the name. */
function constantOf(name: ts.Identifier): ts.ObjectLiteralExpression | undefined {
  for (let scope: ts.Node | undefined = name.parent; scope; scope = scope.parent) {
    if (!ts.isBlock(scope) && !ts.isSourceFile(scope)) continue;
    const found = scope.statements.filter(ts.isVariableStatement).flatMap((statement) => [...statement.declarationList.declarations])
      .find((declaration) => ts.isIdentifier(declaration.name) && declaration.name.text === name.text);
    if (!found) continue;
    let value = found.initializer;
    while (value && (ts.isAsExpression(value) || ts.isSatisfiesExpression(value))) value = value.expression;
    return value && ts.isObjectLiteralExpression(value) ? value : undefined;
  }
  return undefined;
}

export const MODES: Readonly<Record<string, Mode>> = { walk, crouch, reach, drop, level };

/** The modes that also change the test helper and the test files. */
const MODES_WITH_TESTS: ReadonlySet<string> = new Set(['reach', 'drop']);
const TESTS_DIR = 'tests';
const TEST_HELPER = join('helpers', 'bundle.ts');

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

/**
 * Runs a mode on each content file, and a mode of `MODES_WITH_TESTS` also on the test files. With `write`, it changes the files
 * after each of them passed. Returns the lines to print. A test file with only zeros gets no line. With `helperOnly`, the mode reads
 * the test helper and no test file: that is fast. `all` goes to the mode (`ModeSource`).
 */
export function runMode(name: string, write: boolean, dir = CONTENT_DIR, testsDir = TESTS_DIR, helperOnly = false, all = false): string[] {
  const mode = Object.hasOwn(MODES, name) ? MODES[name] : undefined;
  if (!mode) throw new Error(`unknown mode "${name}". Known: ${Object.keys(MODES).join(', ')}`);
  const paths = readdirSync(dir).filter((file) => file.endsWith('.json')).sort().map((file) => ({ file, path: join(dir, file) }));
  if (MODES_WITH_TESTS.has(name)) {
    const tests = helperOnly ? [] : readdirSync(testsDir).filter((file) => file.endsWith('.test.ts')).sort();
    paths.push(...[TEST_HELPER, ...tests].map((file) => ({ file, path: join(testsDir, file) })));
  }
  const texts = paths.map(({ file, path }) => ({ file, path, before: readFileSync(path, 'utf8') }));
  const rules = JSON.parse(texts.find(({ file }) => file === 'rules.json')?.before ?? '{}') as Partial<ModeSource>;
  const files = texts.map((f) => ({ ...f, ...mode(f.before, { file: f.file, bodyScalePermille: rules.bodyScalePermille ?? {}, all }) }));
  const changed = files.filter((f) => f.text !== f.before);
  if (write) for (const { path, text } of changed) writeFileSync(path, text);
  const shown = files.filter(({ file, counts }) => file.endsWith('.json') || Object.values(counts).some((count) => count > 0));
  return [
    ...shown.map(({ file, counts }) => `${file}: ${Object.entries(counts).map(([what, count]) => `${what} ${count}`).join(', ')}`),
    `${name}: ${changed.length} of ${files.length} files ${write ? 'changed' : 'to change'}`,
  ];
}

function main(args: readonly string[]): number {
  const [name, ...flags] = args;
  if (name === undefined || flags.some((flag) => flag !== '--write' && !(flag === '--all' && name === LEVEL_KEY))) {
    console.error(`usage: tsx tools/planes-data.ts <${Object.keys(MODES).join('|')}> [--write], and [--all] for the mode ${LEVEL_KEY}`);
    return 2;
  }
  try {
    for (const line of runMode(name, flags.includes('--write'), CONTENT_DIR, TESTS_DIR, false, flags.includes('--all'))) console.log(line);
    return 0;
  } catch (err) {
    console.error((err as Error).message);
    return 1;
  }
}

if (process.argv[1] !== undefined && import.meta.url === pathToFileURL(process.argv[1]).href) process.exitCode = main(process.argv.slice(2));
