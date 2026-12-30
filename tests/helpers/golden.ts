// The place and the seeds of the golden hashes, the same as in tools/fb.ts. An import of that tool also loads Vite and Playwright: that
// takes more processor time than most test files. tests/tools-arcade.test.ts loads the tool and proves that the two are equal.
import { readFileSync } from 'node:fs';

export const GOLDEN_FILE = 'tests/golden/hashes.json';
/** The seeds of a scenario with no `goldenSeeds`. */
export const GOLDEN_SEEDS: readonly number[] = [1, 2, 3];

/** The stored hashes by `<scenario>@<seed>`. */
export const storedHashes = (): Record<string, string> => JSON.parse(readFileSync(GOLDEN_FILE, 'utf8')) as Record<string, string>;
