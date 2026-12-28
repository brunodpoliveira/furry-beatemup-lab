// Reads content/*.json and runs the content check.

import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { checkArcade } from '../src/arcade/index.ts';
import { checkContent, type ContentProblem, type ContentResult } from '../src/content/check.ts';
import { CONTENT_FILES, type ContentKind } from '../src/content/schema.ts';
import { makeContext, type StepContext } from '../src/core/index.ts';

export const CONTENT_DIR = 'content';
const ARCADE_FILE = 'arcade.json';

/**
 * Checks each file of the folder. `bundle` has the files of the core. A problem in arcade.json does not take the bundle away,
 * because the core does not read that file. A caller that wants a CLEAN check reads `problems`.
 */
export function loadAndCheckContent(dir = CONTENT_DIR): ContentResult {
  const raw = {} as Record<ContentKind, unknown>;
  const unread: ContentProblem[] = [];
  const read = (file: string): unknown => {
    try {
      return JSON.parse(readFileSync(join(dir, file), 'utf8'));
    } catch (err) {
      unread.push({ file, message: `cannot read or parse: ${(err as Error).message}` });
      return undefined;
    }
  };
  for (const kind of Object.keys(CONTENT_FILES) as ContentKind[]) raw[kind] = read(`${kind}.json`);
  const coreIsRead = unread.length === 0;
  const arcade = read(ARCADE_FILE);
  if (!coreIsRead) return { bundle: null, problems: unread };
  const { bundle, problems } = checkContent(raw);
  // The check of arcade.json needs the fighters and the styles of a CLEAN bundle.
  const inArcade = bundle && arcade !== undefined ? checkArcade(arcade, bundle).problems : [];
  return { bundle, problems: [...unread, ...problems, ...inArcade.map((message) => ({ file: ARCADE_FILE, message }))] };
}

/** The checked content as a step context. Throws with the problems when a file of the core is not CLEAN. */
export function loadContext(dir = CONTENT_DIR): StepContext {
  const { bundle, problems } = loadAndCheckContent(dir);
  if (!bundle) throw new Error(`content check is DIRTY: ${problems.map((p) => `${p.file}: ${p.message}`).join(' | ')}`);
  return makeContext(bundle);
}
