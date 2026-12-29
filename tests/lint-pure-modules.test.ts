// The lint scans of the pure shell modules. They are in one file, because each `ESLint` object loads the parser and the config again.
// One object serves each rule set. The comment over each suite names the test file of its modules.
import { ESLint, type Linter } from 'eslint';
import { readdirSync } from 'node:fs';
import { relative } from 'node:path';
import { describe, expect, it } from 'vitest';

type Scan = (files: readonly string[]) => Promise<ESLint.LintResult[]>;

/** A scan with one rule set. Two suites can name the same file: it runs one time, and both read its result. */
function scanWith(rules: Linter.RulesRecord): Scan {
  const eslint = new ESLint({ cwd: process.cwd(), overrideConfig: { rules } });
  const known = new Map<string, ESLint.LintResult>();
  return async (files) => {
    const left = files.filter((file) => !known.has(file));
    if (left.length > 0) for (const result of await eslint.lintFiles(left)) known.set(relative(process.cwd(), result.filePath), result);
    return files.map((file) => known.get(file)).filter((result) => result !== undefined);
  };
}

/** No Three.js, no DOM and no clock. */
const scanPure = scanWith({
  'no-restricted-imports': ['error', { patterns: ['three', 'three/*'] }],
  'no-restricted-globals': ['error', 'window', 'document', 'performance', 'fetch', 'Date', 'requestAnimationFrame'],
});

/** The same with no timer and no random source. */
const scanStrict = scanWith({
  'no-restricted-imports': ['error', { patterns: ['three', 'three/*'] }],
  'no-restricted-globals': ['error', 'window', 'document', 'navigator', 'performance', 'fetch', 'Date', 'requestAnimationFrame', 'setTimeout', 'setInterval'],
  'no-restricted-properties': ['error', { object: 'Math', property: 'random' }],
});

/** The rule set of the sound cues: no audio node too. */
const scanSound = scanWith({
  'no-restricted-globals': ['error', 'window', 'document', 'navigator', 'performance', 'fetch', 'Date', 'AudioContext', 'requestAnimationFrame', 'setTimeout', 'setInterval'],
  'no-restricted-properties': ['error', { object: 'Math', property: 'random' }],
});

// shell-anim.test.ts
describe('the pose modules', () => {
  it('import no Three.js and use no DOM and no clock', async () => {
    const files = readdirSync('src/shell/anim').map((n) => `src/shell/anim/${n}`);
    const results = await scanPure(files);
    expect(results).toHaveLength(files.length);
    expect(results.flatMap((r) => r.messages)).toEqual([]);
  });
});

// shell-anim-shots.test.ts
describe('the modules', () => {
  it('use no Three.js, no DOM, no clock and no random source', { timeout: 30_000 }, async () => {
    const results = await scanStrict(['src/shell/anim/shot-looks.ts', 'src/shell/anim/plain-move.ts']);
    expect(results).toHaveLength(2);
    expect(results.flatMap((r) => r.messages)).toEqual([]);
  });
});

// shell-feel.test.ts, and the modules of the move list, the settings and the speeds. One run checks them all.
describe('the feel module and the modules of the hands pack', () => {
  it('import no Three.js, and use no DOM, no clock and no random source', async () => {
    const files = ['feel', 'move-list', 'settings-store', 'training-settings', 'speed', 'arcade/loop-speed', 'arcade/moves-model'];
    const results = await scanStrict(files.map((n) => `src/shell/${n}.ts`));
    expect(results).toHaveLength(files.length);
    expect(results.flatMap((r) => r.messages)).toEqual([]);
  });
});

// shell-rig.test.ts
describe('the pure rig modules', () => {
  it('import no Three.js and use no DOM', async () => {
    const names = ['math', 'skeleton', 'sampler', 'poses', 'tones', 'palette'];
    const results = await scanPure(names.map((n) => `src/shell/rig/${n}.ts`));
    expect(results).toHaveLength(names.length);
    expect(results.flatMap((r) => r.messages)).toEqual([]);
  });
});

// shell-look.test.ts, shell-effects.test.ts and shell-stage.test.ts
describe('the pure modules of the look', () => {
  it('import no Three.js, and use no DOM, no clock and no random source', async () => {
    // `stage.ts` makes the mesh of the stage, so it imports three. Each other file is pure, also a new one.
    const files = readdirSync('src/shell/look').filter((n) => n !== 'stage.ts').map((n) => `src/shell/look/${n}`);
    expect(files).toEqual(expect.arrayContaining(['beam', 'fx-shapes', 'hyper-back', 'settings', 'stage-table'].map((n) => `src/shell/look/${n}.ts`)));
    const results = await scanStrict(files);
    expect(results).toHaveLength(files.length);
    expect(results.flatMap((r) => r.messages)).toEqual([]);
  });
});

// shell-rig-quad.test.ts
describe('the pure modules of the quadruped', () => {
  it('import no Three.js and use no DOM and no clock', async () => {
    const names = ['chain', 'quad-skeleton', 'quad-sampler', 'quad-poses', 'quad-bind'];
    const results = await scanPure(names.map((n) => `src/shell/rig/${n}.ts`));
    expect(results).toHaveLength(names.length);
    expect(results.flatMap((r) => r.messages)).toEqual([]);
  });
});

// shell-rig-slime.test.ts
describe('the pure modules of the slime', () => {
  it('import no Three.js and use no DOM and no clock', async () => {
    const files = [
      ...['slime-skeleton', 'slime-sampler', 'slime-poses', 'slime-bind', 'slime-pod', 'slime-swell'].map((n) => `src/shell/rig/${n}.ts`),
      ...['slime-animate', 'slime-statuses', 'slime-moves', 'hidden-target'].map((n) => `src/shell/anim/${n}.ts`),
    ];
    const results = await scanPure(files);
    expect(results).toHaveLength(files.length);
    expect(results.flatMap((r) => r.messages)).toEqual([]);
  });
});

// shell-rig-tentacle.test.ts
describe('the pure modules of the tentacle creature', () => {
  it('import no Three.js and use no DOM and no clock', async () => {
    const files = [
      ...['tentacle-skeleton', 'tentacle-sampler', 'tentacle-reach', 'tentacle-poses', 'tentacle-bind'].map((n) => `src/shell/rig/${n}.ts`),
      ...['tentacle-animate', 'tentacle-statuses', 'tentacle-pose', 'tentacle-moves', 'held-target'].map((n) => `src/shell/anim/${n}.ts`),
    ];
    const results = await scanPure(files);
    expect(results).toHaveLength(files.length);
    expect(results.flatMap((r) => r.messages)).toEqual([]);
  });
});

// shell-skins.test.ts
describe('the pure modules of the skins', () => {
  it('import no Three.js and use no DOM and no clock', async () => {
    const results = await scanPure(['src/shell/rig/skins.ts', 'src/shell/rig/model-store.ts']);
    expect(results).toHaveLength(2);
    expect(results.flatMap((r) => r.messages)).toEqual([]);
  });
});

// shell-sound.test.ts
describe('the module', () => {
  it('uses no DOM, no clock and no random source', { timeout: 30_000 }, async () => {
    const results = await scanSound(['src/shell/sound-cues.ts']);
    expect(results).toHaveLength(1);
    expect(results.flatMap((r) => r.messages)).toEqual([]);
  });
});
