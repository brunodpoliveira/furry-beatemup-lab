// The real content with content/arcade.json, with no content check. An import of tools/arcade.ts also loads the checks of the content, the
// gates and the run folders, and it checks each file again. The check changes no value (tests/arcade-data.test.ts), so the data is the
// checked data. That test also proves that this context equals the one of the tool. The step `content-check` fails for wrong content.
import { readFileSync } from 'node:fs';
import type { ArcadeContext, ArcadeData } from '../../src/arcade/index.ts';
import { makeArcadeContext } from '../../src/shell/arcade/cabinet-sounds.ts';
import { loadContext } from './context.ts';

export function loadArcadeContext(): ArcadeContext {
  return makeArcadeContext(JSON.parse(readFileSync('content/arcade.json', 'utf8')) as ArcadeData, loadContext());
}
