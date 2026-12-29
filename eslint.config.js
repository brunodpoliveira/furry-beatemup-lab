// Lint rules, with the import directions of docs/CONTRACT.md, section 2:
//   shell -> core, content, drivers | drivers -> core, content, the pure shell modules | tools -> everything
//   core -> content (types only) | content -> nothing
// and of docs/ARCADE.md, section 12:
//   shell -> arcade | arcade -> core, content, drivers
import js from '@eslint/js';
import tseslint from 'typescript-eslint';

const NODE_BUILTINS = ['node:*', 'fs', 'fs/*', 'path', 'os', 'child_process', 'worker_threads', 'http', 'https', 'net'];
const group = (names, message) => ({ group: names, message });

const CORE_GLOBALS = ['window', 'document', 'navigator', 'performance', 'localStorage', 'sessionStorage', 'fetch',
  'XMLHttpRequest', 'WebSocket', 'setTimeout', 'setInterval', 'requestAnimationFrame', 'process', 'Date',
].map((name) => ({ name, message: 'The core has no DOM, no clock, no network and no process access (CLAUDE.md, rule 1).' }));
/** The arcade layer has the same bans as the core. */
const ARCADE_GLOBALS = CORE_GLOBALS.map(({ name }) => ({
  name, message: 'The arcade layer has no DOM, no clock, no storage, no network and no process access (docs/ARCADE.md, section 12).',
}));
const NO_ARCADE = group(['**/arcade', '**/arcade/**'], 'Only the shell and the tools import the arcade layer (docs/ARCADE.md, section 12).');

/** `index.ts` is the one entry of the core for the other layers. */
const CORE_BY_INDEX = group(['**/core/**', '!**/core/index.ts'], 'Import the core only through src/core/index.ts (docs/CONTRACT.md, section 2).');

/** Shell modules with no DOM, no clock, no random source and no three. The real-input driver (M4) plays through them. */
const PURE_SHELL = ['input.ts', 'hook.ts', 'loop.ts', 'feel.ts', 'sound-cues.ts', 'move-list.ts'];
/** Pure shell modules that import the arcade layer. The drivers do not import that layer, so they do not import these modules. */
const PURE_WITH_ARCADE = ['settings-store.ts', 'speed.ts', 'training-settings.ts'];
/** Each file of these folders of the shell is pure too, except for the files of NOT_PURE. */
const PURE_FOLDERS = ['rig', 'anim', 'look'];
/** The files that import three or use the DOM: the model loaders, the toon material, the table of the rigs and the mesh of the stage. */
const NOT_PURE = ['rig/mesh-file.ts', 'rig/model.ts', 'rig/quad-model.ts', 'rig/registry.ts', 'rig/slime-model.ts', 'rig/tentacle-model.ts',
  'rig/toon.ts', 'look/stage.ts'];
/** The pure modules of the cabinet page (docs/ARCADE.md, section 16). The drivers do not import them. */
const PURE_ARCADE_SHELL = ['cabinet-sounds.ts', 'controls-model.ts', 'fighter-view.ts', 'keys.ts', 'loop-speed.ts', 'moves-model.ts',
  'options.ts', 'pixel-font.ts', 'screen-model.ts', 'screen-parts.ts', 'service-model.ts', 'storage.ts'];
const PURE_GLOBALS = ['window', 'document', 'navigator', 'performance', 'localStorage', 'sessionStorage', 'fetch',
  'requestAnimationFrame', 'setTimeout', 'setInterval', 'Date',
].map((name) => ({ name, message: 'A pure shell module has no DOM and no clock. The drivers run it headless.' }));

const PURE_RULES = {
  'no-restricted-globals': ['error', ...PURE_GLOBALS],
  'no-restricted-properties': ['error', { object: 'Math', property: 'random', message: 'Pure shell modules are deterministic.' }],
};
const SHELL_IMPORTS = [
  group(['**/tools/**', '**/tests/**'], 'The shell imports only core, content and drivers.'),
  CORE_BY_INDEX,
  group(NODE_BUILTINS, 'The shell runs in the browser.'),
];
// The import list of a pure module replaces the list of the shell for its files, so it holds the patterns of the shell too.
const PURE_IMPORTS = [...SHELL_IMPORTS, group(['three', 'three/**'], 'A pure shell module does not use three. The drivers run it headless.')];

export default tseslint.config(
  // lab/ and server.mjs are the art method test of 2026-12-26. They are reference code, not game code.
  { ignores: ['node_modules/', 'dist/', 'runs/', 'tests/fixtures/', 'lab/', 'server.mjs', 'art/', 'out/'] },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    languageOptions: { ecmaVersion: 2023, sourceType: 'module' },
    rules: {
      '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_', varsIgnorePattern: '^_' }],
      '@typescript-eslint/consistent-type-imports': 'error',
    },
  },
  {
    files: ['tools/**/*.{js,mjs}', '*.{js,mjs}'],
    languageOptions: { globals: { process: 'readonly', console: 'readonly', Buffer: 'readonly' } },
  },
  {
    files: ['src/core/**/*.ts'],
    rules: {
      'no-restricted-imports': 'off',
      '@typescript-eslint/no-restricted-imports': ['error', {
        patterns: [
          group(['**/shell', '**/shell/**'], 'The core never imports the shell.'),
          group(['**/drivers', '**/drivers/**'], 'The core never imports the drivers.'),
          group(['**/tools/**', '**/tests/**'], 'The core never imports tools or tests.'),
          NO_ARCADE,
          group(NODE_BUILTINS, 'The core has no file system, network or process access.'),
          { group: ['**/content', '**/content/**'], allowTypeImports: true, message: 'The core imports content types only.' },
        ],
      }],
      'no-restricted-globals': ['error', ...CORE_GLOBALS],
      'no-restricted-properties': ['error',
        { object: 'Math', property: 'random', message: 'Use the seeded generator in src/core/rng.ts.' },
      ],
    },
  },
  {
    files: ['src/content/**/*.ts'],
    rules: {
      'no-restricted-imports': ['error', {
        patterns: [
          group(['**/core', '**/core/**', '**/shell', '**/shell/**', '**/drivers', '**/drivers/**', '**/tools/**'],
            'Content imports nothing from the other modules.'),
          NO_ARCADE,
          group(NODE_BUILTINS, 'Content is pure. tools/content.ts reads the files.'),
        ],
      }],
      'no-restricted-properties': ['error', { object: 'Math', property: 'random', message: 'Content is pure data.' }],
    },
  },
  {
    files: ['src/shell/**/*.ts'],
    rules: { 'no-restricted-imports': ['error', { patterns: SHELL_IMPORTS }] },
  },
  {
    files: PURE_ARCADE_SHELL.map((f) => `src/shell/arcade/${f}`),
    rules: PURE_RULES,
  },
  {
    files: [...PURE_SHELL, ...PURE_FOLDERS.map((f) => `${f}/**/*.ts`)].map((f) => `src/shell/${f}`),
    ignores: NOT_PURE.map((f) => `src/shell/${f}`),
    rules: {
      ...PURE_RULES,
      'no-restricted-imports': ['error', {
        patterns: [...PURE_IMPORTS, group(['**/arcade', '**/arcade/**'], 'The drivers import this module, and they do not import the arcade layer.')],
      }],
    },
  },
  {
    files: PURE_WITH_ARCADE.map((f) => `src/shell/${f}`),
    rules: { ...PURE_RULES, 'no-restricted-imports': ['error', { patterns: PURE_IMPORTS }] },
  },
  {
    files: ['src/drivers/**/*.ts'],
    rules: {
      'no-restricted-imports': ['error', {
        patterns: [
          // No bare '**/shell' here: gitignore rules cannot re-include a file under an excluded folder.
          // So a pure folder comes back first, then its files come back, and then the files of NOT_PURE go out again.
          // The files of PURE_WITH_ARCADE never come back.
          group([
            '**/shell/**', ...PURE_SHELL.map((f) => `!**/shell/${f}`),
            ...PURE_FOLDERS.flatMap((f) => [`!**/shell/${f}`, `!**/shell/${f}/**`]), ...NOT_PURE.map((f) => `**/shell/${f}`),
            '**/tools/**', '**/tests/**',
          ], 'Drivers import only core, content and the pure shell modules (docs/CONTRACT.md, section 2).'),
          CORE_BY_INDEX,
          NO_ARCADE,
          group(NODE_BUILTINS, 'Drivers run headless and pure.'),
        ],
      }],
      'no-restricted-properties': ['error',
        { object: 'Math', property: 'random', message: 'Drivers use the seeded generator from the core.' },
      ],
    },
  },
  {
    files: ['src/arcade/**/*.ts'],
    rules: {
      'no-restricted-imports': ['error', {
        patterns: [
          group(['**/shell', '**/shell/**', '**/tools/**', '**/tests/**'],
            'The arcade layer imports only core, content and drivers (docs/ARCADE.md, section 12).'),
          CORE_BY_INDEX,
          group(NODE_BUILTINS, 'The arcade layer has no file system, network or process access.'),
        ],
      }],
      'no-restricted-globals': ['error', ...ARCADE_GLOBALS],
      'no-restricted-properties': ['error',
        { object: 'Math', property: 'random', message: 'The arcade layer is deterministic. The seeds are data.' },
      ],
    },
  },
);
