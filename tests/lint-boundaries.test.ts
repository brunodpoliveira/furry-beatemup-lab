// Proves that lint enforces the import directions and the core purity rules.
import { ESLint } from 'eslint';
import { describe, expect, it } from 'vitest';

const eslint = new ESLint({ cwd: process.cwd() });

async function ruleIds(filePath: string, code: string): Promise<string[]> {
  const [result] = await eslint.lintText(code, { filePath });
  return (result?.messages ?? []).map((m) => m.ruleId ?? `fatal: ${m.message}`);
}

/** The files of `src/shell/rig/` that are not pure: they import three or use the DOM. */
const NOT_PURE = ['mesh-file.ts', 'model.ts', 'quad-model.ts', 'registry.ts', 'slime-model.ts', 'tentacle-model.ts', 'toon.ts'];

describe('import directions', () => {
  it('the core cannot import the shell', async () => {
    expect(await ruleIds('src/core/bad.ts', "import { x } from '../shell/index.ts';\nexport const y = x;\n"))
      .toContain('@typescript-eslint/no-restricted-imports');
  });

  it('the core cannot import the drivers', async () => {
    expect(await ruleIds('src/core/bad.ts', "import { idleDriver } from '../drivers/index.ts';\nexport const y = idleDriver;\n"))
      .toContain('@typescript-eslint/no-restricted-imports');
  });

  it('the core cannot import node:fs', async () => {
    expect(await ruleIds('src/core/bad.ts', "import { readFileSync } from 'node:fs';\nexport const y = readFileSync;\n"))
      .toContain('@typescript-eslint/no-restricted-imports');
  });

  it('the core may import content types, but not content values', async () => {
    expect(await ruleIds('src/core/ok.ts', "import type { Rules } from '../content/schema.ts';\nexport type R = Rules;\n"))
      .toEqual([]);
    expect(await ruleIds('src/core/bad.ts', "import { RulesSchema } from '../content/schema.ts';\nexport const y = RulesSchema;\n"))
      .toContain('@typescript-eslint/no-restricted-imports');
  });

  it('content cannot import the core', async () => {
    expect(await ruleIds('src/content/bad.ts', "import { step } from '../core/index.ts';\nexport const y = step;\n"))
      .toContain('no-restricted-imports');
  });

  it('the shell may import the drivers (the bot mode)', async () => {
    expect(await ruleIds('src/shell/ok.ts', "import { idleDriver } from '../drivers/index.ts';\nexport const y = idleDriver;\n"))
      .toEqual([]);
  });

  it('the shell cannot import tools or node built-ins', async () => {
    expect(await ruleIds('src/shell/bad.ts', "import { main } from '../../tools/fb.ts';\nexport const y = main;\n"))
      .toContain('no-restricted-imports');
    expect(await ruleIds('src/shell/bad.ts', "import { readFileSync } from 'node:fs';\nexport const y = readFileSync;\n"))
      .toContain('no-restricted-imports');
  });

  it('the drivers may import the pure shell modules only', async () => {
    expect(await ruleIds('src/drivers/ok.ts', "import { handleInput } from '../shell/input.ts';\nexport const y = handleInput;\n"))
      .toEqual([]);
    expect(await ruleIds('src/drivers/bad.ts', "import { createSession } from '../shell/session.ts';\nexport const y = createSession;\n"))
      .toContain('no-restricted-imports');
  });

  it('the shell, the drivers and the arcade layer import the core only through its index', async () => {
    const files = ['src/shell/bad.ts', 'src/shell/input.ts', 'src/shell/anim/bad.ts', 'src/shell/rig/model.ts', 'src/shell/arcade/keys.ts',
      'src/drivers/bad.ts', 'src/arcade/bad.ts'];
    for (const file of files) {
      const core = `${'../'.repeat(file.split('/').length - 2)}core`;
      expect(await ruleIds(file, `import { movementOf } from '${core}/index.ts';\nexport const y = movementOf;\n`), file).toEqual([]);
      for (const code of [
        `import { movementOf } from '${core}/context.ts';\nexport const y = movementOf;\n`,
        `import type { GameState } from '${core}/contracts/types.ts';\nexport type S = GameState;\n`,
        `export { hitBox } from '${core}/geometry.ts';\n`,
      ]) {
        expect(await ruleIds(file, code), `${file}: ${code}`).toEqual(['no-restricted-imports']);
      }
    }
  });

  it('a module of rig/ or anim/ is pure: no three, no DOM, no clock and no random source', async () => {
    for (const file of ['src/shell/rig/new-poses.ts', 'src/shell/rig/skins.ts', 'src/shell/anim/new-moves.ts', 'src/shell/input.ts']) {
      for (const [code, rule] of [
        ["import { Vector3 } from 'three';\nexport const v = new Vector3();\n", 'no-restricted-imports'],
        ["import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';\nexport const l = new GLTFLoader();\n", 'no-restricted-imports'],
        ["import { main } from '../../../tools/fb.ts';\nexport const y = main;\n", 'no-restricted-imports'],
        ["export const c = document.createElement('canvas');\n", 'no-restricted-globals'],
        ['export const t = performance.now();\n', 'no-restricted-globals'],
        ['export const r = Math.random();\n', 'no-restricted-properties'],
      ] as const) {
        expect(await ruleIds(file, code), `${file}: ${code}`).toEqual([rule]);
      }
    }
  });

  it('a file of the exceptions may use three and the DOM', async () => {
    const code = "import { CanvasTexture } from 'three';\nexport const t = new CanvasTexture(document.createElement('canvas'));\n";
    for (const file of NOT_PURE) expect(await ruleIds(`src/shell/rig/${file}`, code), file).toEqual([]);
  });

  it('the drivers may import each pure module of rig/ and anim/, and no exception', async () => {
    const code = (file: string): string => `import { x } from '../shell/${file}';\nexport const y = x;\n`;
    for (const file of ['rig/math.ts', 'rig/quad-sampler.ts', 'anim/animate.ts', 'anim/shot-looks.ts']) {
      expect(await ruleIds('src/drivers/ok.ts', code(file)), file).toEqual([]);
    }
    for (const file of NOT_PURE) expect(await ruleIds('src/drivers/bad.ts', code(`rig/${file}`)), file).toEqual(['no-restricted-imports']);
  });

  it('a pure shell module cannot use the DOM or the clock', async () => {
    expect(await ruleIds('src/shell/input.ts', 'export const w = window.innerWidth;\n')).toContain('no-restricted-globals');
    expect(await ruleIds('src/shell/hook.ts', 'export const t = Date.now();\n')).toContain('no-restricted-globals');
  });

  it('the move list and the modules of the settings and the speeds are pure', async () => {
    for (const file of ['move-list', 'settings-store', 'training-settings', 'speed']) {
      for (const [code, rule] of [
        ["import { Vector3 } from 'three';\nexport const v = new Vector3();\n", 'no-restricted-imports'],
        ["import { readFileSync } from 'node:fs';\nexport const y = readFileSync;\n", 'no-restricted-imports'],
        ["export const s = localStorage.getItem('x');\n", 'no-restricted-globals'],
        ['export const t = performance.now();\n', 'no-restricted-globals'],
        ['export const r = Math.random();\n', 'no-restricted-properties'],
      ] as const) {
        expect(await ruleIds(`src/shell/${file}.ts`, code), `${file}: ${code}`).toEqual([rule]);
      }
    }
  });

  it('a pure module that uses the arcade layer is not for the drivers', async () => {
    const arcade = "import { SPEEDS } from '../arcade/index.ts';\nexport const y = SPEEDS;\n";
    const driver = (file: string): string => `import { x } from '../shell/${file}.ts';\nexport const y = x;\n`;
    for (const file of ['settings-store', 'training-settings', 'speed']) {
      expect(await ruleIds(`src/shell/${file}.ts`, arcade), file).toEqual([]);
      expect(await ruleIds('src/drivers/bad.ts', driver(file)), file).toEqual(['no-restricted-imports']);
    }
    // The drivers can import the other pure modules. So those modules do not import the arcade layer.
    expect(await ruleIds('src/drivers/ok.ts', driver('move-list'))).toEqual([]);
    for (const file of ['move-list', 'input']) expect(await ruleIds(`src/shell/${file}.ts`, arcade), file).toEqual(['no-restricted-imports']);
  });

  it('a pure module of the cabinet page cannot use the DOM, the clock or a store', async () => {
    for (const file of ['cabinet-sounds', 'controls-model', 'fighter-view', 'keys', 'loop-speed', 'moves-model', 'options', 'pixel-font', 'screen-model', 'screen-parts',
      'service-model', 'storage']) {
      expect(await ruleIds(`src/shell/arcade/${file}.ts`, "export const s = localStorage.getItem('x');\n"), file).toContain('no-restricted-globals');
    }
    expect(await ruleIds('src/shell/arcade/screen-model.ts', 'export const t = Date.now();\n')).toContain('no-restricted-globals');
    expect(await ruleIds('src/shell/arcade/main.ts', "export const s = localStorage.getItem('x');\n")).toEqual([]);
  });

  it('the drivers cannot import a module of the cabinet page', async () => {
    expect(await ruleIds('src/drivers/bad.ts', "import { cabinetInput } from '../shell/arcade/keys.ts';\nexport const y = cabinetInput;\n"))
      .toContain('no-restricted-imports');
  });

  it('lab code is not linted and is never game code', async () => {
    expect(await eslint.isPathIgnored('lab/core.js')).toBe(true);
  });

  it('the shell may import the core', async () => {
    expect(await ruleIds('src/shell/ok.ts', "import { step } from '../core/index.ts';\nexport const y = step;\n"))
      .toEqual([]);
  });
});

describe('the arcade layer', () => {
  it('may import the core, the content and the drivers', async () => {
    const code = "import { step } from '../core/index.ts';\nimport { BUTTONS } from '../content/schema.ts';\n"
      + "import { makeKeyPlayer } from '../drivers/index.ts';\nexport const y = [step, BUTTONS, makeKeyPlayer];\n";
    expect(await ruleIds('src/arcade/ok.ts', code)).toEqual([]);
  });

  it('cannot import the shell, the tools or the tests', async () => {
    for (const path of ['../shell/input.ts', '../../tools/content.ts', '../../tests/helpers/bundle.ts']) {
      expect(await ruleIds('src/arcade/bad.ts', `import { x } from '${path}';\nexport const y = x;\n`), path).toContain('no-restricted-imports');
    }
  });

  it('cannot import a node built-in', async () => {
    expect(await ruleIds('src/arcade/bad.ts', "import { readFileSync } from 'node:fs';\nexport const y = readFileSync;\n"))
      .toContain('no-restricted-imports');
  });

  it('cannot use the DOM, the clock, a store or Math.random', async () => {
    for (const code of ['document.title', 'Date.now()', 'performance.now()', "localStorage.getItem('x')"]) {
      expect(await ruleIds('src/arcade/bad.ts', `export const v = ${code};\n`), code).toContain('no-restricted-globals');
    }
    expect(await ruleIds('src/arcade/bad.ts', 'export const r = Math.random();\n')).toContain('no-restricted-properties');
  });

  it('is not for the core, the content or the drivers', async () => {
    const code = "import { stepCabinet } from '../arcade/index.ts';\nexport const y = stepCabinet;\n";
    expect(await ruleIds('src/core/bad.ts', code)).toContain('@typescript-eslint/no-restricted-imports');
    expect(await ruleIds('src/content/bad.ts', code)).toContain('no-restricted-imports');
    expect(await ruleIds('src/drivers/bad.ts', code)).toContain('no-restricted-imports');
  });

  it('is for the shell', async () => {
    expect(await ruleIds('src/shell/ok.ts', "import { stepCabinet } from '../arcade/index.ts';\nexport const y = stepCabinet;\n")).toEqual([]);
  });
});

describe('core purity', () => {
  it('the core cannot use Math.random', async () => {
    expect(await ruleIds('src/core/bad.ts', 'export const r = Math.random();\n')).toContain('no-restricted-properties');
  });

  it('the core cannot read the clock', async () => {
    expect(await ruleIds('src/core/bad.ts', 'export const t = Date.now();\n')).toContain('no-restricted-globals');
    expect(await ruleIds('src/core/bad.ts', 'export const t = performance.now();\n')).toContain('no-restricted-globals');
  });

  it('the core cannot touch the DOM', async () => {
    expect(await ruleIds('src/core/bad.ts', 'export const c = document.createElement("canvas");\n'))
      .toContain('no-restricted-globals');
  });
});
