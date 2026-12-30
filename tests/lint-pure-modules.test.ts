// The lint scans of the pure shell modules. They are in one file, because each `ESLint` object loads the parser and the config again.
// One object serves each rule set. The comment over each suite names the test file of its modules.
import { ESLint, type Linter } from 'eslint';
import { readdirSync, readFileSync } from 'node:fs';
import tseslint from 'typescript-eslint';
import { describe, expect, it } from 'vitest';

interface Bans {
  /** The names that no module can use as a global. */
  readonly globals: readonly string[];
  /** True: no import of three. */
  readonly three?: true;
  /** True: no `Math.random`. */
  readonly random?: true;
}
interface Scan {
  (files: readonly string[]): Promise<ESLint.LintResult[]>;
  /** The scan of one text, as if it were a file. */
  text(code: string): Promise<ESLint.LintResult>;
}

/**
 * A scan with one rule set. Two suites can name the same file: it runs one time, and both read its result.
 * It loads the parser and these rules only. The step `lint` of `pnpm verify` checks each file with the rules of the project.
 *
 * The parse of a file with key poses is slow. Each rule of the set looks for a word: the name of a global, `random`, or a path with
 * `three` right after a quote or a slash. So a text with none of these words cannot break a rule, and ESLint does not read it.
 * A word can also hide behind an escape (`\u` or `\x`), so ESLint reads a text with an escape too.
 */
function scanWith({ globals, three, random }: Bans): Scan {
  const rules: Linter.RulesRecord = {
    'no-restricted-globals': ['error', ...globals],
    ...(three ? { 'no-restricted-imports': ['error', { patterns: ['three', 'three/*'] }] } : {}),
    ...(random ? { 'no-restricted-properties': ['error', { object: 'Math', property: 'random' }] } : {}),
  };
  const eslint = new ESLint({
    cwd: process.cwd(), overrideConfigFile: true,
    overrideConfig: { files: ['**/*.ts'], languageOptions: { parser: tseslint.parser }, linterOptions: { reportUnusedDisableDirectives: 'off' }, rules },
  });
  const suspect = new RegExp(`\\b(?:${[...globals, ...(random ? ['random'] : [])].join('|')})\\b|\\\\[ux]${three ? '|[\'"`/]three' : ''}`);
  const scanText = async (code: string, filePath: string): Promise<ESLint.LintResult> => {
    const clean = { filePath, messages: [], suppressedMessages: [], errorCount: 0, fatalErrorCount: 0, warningCount: 0, fixableErrorCount: 0, fixableWarningCount: 0, usedDeprecatedRules: [] };
    if (!suspect.test(code)) return clean;
    const [result] = await eslint.lintText(code, { filePath });
    if (!result) throw new Error(`no result for ${filePath}`);
    return result;
  };
  const known = new Map<string, Promise<ESLint.LintResult>>();
  const scan = (files: readonly string[]): Promise<ESLint.LintResult[]> => Promise.all(files.map((file) => {
    const result = known.get(file) ?? scanText(readFileSync(file, 'utf8'), file);
    known.set(file, result);
    return result;
  }));
  return Object.assign(scan, { text: (code: string) => scanText(code, 'src/shell/bad.ts') });
}

/** No Three.js, no DOM and no clock. */
const PURE: Bans = { three: true, globals: ['window', 'document', 'performance', 'fetch', 'Date', 'requestAnimationFrame'] };
const scanPure = scanWith(PURE);

/** The same with no timer and no random source. */
const STRICT: Bans = {
  three: true, random: true, globals: ['window', 'document', 'navigator', 'performance', 'fetch', 'Date', 'requestAnimationFrame', 'setTimeout', 'setInterval'],
};
const scanStrict = scanWith(STRICT);

/** The rule set of the sound cues: no audio node too. */
const SOUND: Bans = {
  random: true, globals: ['window', 'document', 'navigator', 'performance', 'fetch', 'Date', 'AudioContext', 'requestAnimationFrame', 'setTimeout', 'setInterval'],
};
const scanSound = scanWith(SOUND);

describe('the scans', () => {
  it.each([['pure', PURE, scanPure], ['strict', STRICT, scanStrict], ['sound', SOUND, scanSound]] as const)('%s: find each thing that the rule set refuses', async (_, bans, scan) => {
    const bad: [code: string, rule: string][] = bans.globals.map((name) => [`export const x = ${name};\n`, 'no-restricted-globals']);
    // The word hides behind an escape.
    bad.push(['export const x = \\u0064ocument;\n', 'no-restricted-globals']);
    if (bans.random) bad.push(['export const x = Math.random();\n', 'no-restricted-properties'], ["export const x = Math['random']();\n", 'no-restricted-properties']);
    if (bans.three) {
      for (const path of ['three', 'three/addons/loaders/GLTFLoader.js', '../three/x.ts']) bad.push([`import { x } from '${path}';\nexport const y = x;\n`, 'no-restricted-imports']);
      bad.push(['export * from "three";\n', 'no-restricted-imports']);
    }
    for (const [code, rule] of bad) expect((await scan.text(code)).messages.map((m) => m.ruleId), code).toEqual([rule]);
    expect((await scan.text('export const windows: number = 1; // three planes\n')).messages).toEqual([]);
  });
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
