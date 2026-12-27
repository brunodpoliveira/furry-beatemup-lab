// The git commit and a hash of content/, stored with recorded inputs (HARNESS.md, section 2).

import { spawnSync } from 'node:child_process';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { cyrb53 } from '../../src/core/hash.ts';

export function contentHash(dir = 'content'): string {
  const names = readdirSync(dir).filter((n) => n.endsWith('.json')).sort();
  return cyrb53(names.map((n) => `${n}\n${readFileSync(join(dir, n), 'utf8')}`).join('\n'));
}

export function gitInfo(): { commit: string; dirty: boolean; contentHash: string } {
  const git = (args: string[]): string => spawnSync('git', args, { encoding: 'utf8' }).stdout?.trim() ?? '';
  return { commit: git(['rev-parse', '--short', 'HEAD']) || 'none', dirty: git(['status', '--porcelain', '--', 'src', 'content']) !== '', contentHash: contentHash() };
}
