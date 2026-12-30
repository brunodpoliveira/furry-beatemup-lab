// The real content as a step context, with no content check. An import of tools/content.ts loads Zod and checks each file again, and most
// test files need the context only. The schema has no default value and changes no value, so the data of the JSON files is the checked data.
// tests/content.test.ts proves that this context equals the checked one. It and the step `content-check` fail for wrong content.
import { readFileSync } from 'node:fs';
import type { ContentBundle } from '../../src/content/schema.ts';
import { makeContext, type StepContext } from '../../src/core/index.ts';

const read = (kind: string): unknown => JSON.parse(readFileSync(`content/${kind}.json`, 'utf8'));

export function loadContext(): StepContext {
  return makeContext({ rules: read('rules'), moves: read('moves'), styles: read('styles'), fighters: read('fighters') } as ContentBundle);
}
