// The setup step on the screen, its sounds, and the sound of a refused key (docs/ARCADE.md, section 25).
import { describe, expect, it } from 'vitest';
import {
  createCabinet, EMPTY_SETTINGS, INPUT_MODES, rosterOf, SPEEDS, stepCabinet,
  type ArcadeContext, type CabinetInput, type CabinetState, type SettingsRecord,
} from '../src/arcade/index.ts';
import { makeContext } from '../src/core/index.ts';
import { CABINET_RECIPES, cabinetSounds, type CabinetSoundName } from '../src/shell/arcade/cabinet-sounds.ts';
import { hasGlyph } from '../src/shell/arcade/pixel-font.ts';
import { screenModel, type ScreenModel } from '../src/shell/arcade/screen-model.ts';
import { FRAME_HEIGHT, FRAME_WIDTH, lineArea, MARGIN } from '../src/shell/arcade/screen-parts.ts';
import { buttonBit } from '../src/shell/input.ts';
import { loadArcadeContext } from './helpers/arcade-context.ts';

const ctx = loadArcadeContext();

type Input = Partial<CabinetInput>;
const NOTHING: CabinetInput = { x: 0, z: 0, buttons: 0, start: false, coin: false, service: false, demo: [], key: null };
const START: Input = { start: true };
const TAKE: Input = { buttons: buttonBit('lp') };
const DOWN: Input = { z: 1 };
const RIGHT: Input = { x: 1 };

class Page {
  state: CabinetState;
  sounds: CabinetSoundName[] = [];
  readonly on: ArcadeContext;

  constructor(on = ctx, settings: SettingsRecord = EMPTY_SETTINGS) {
    this.on = on;
    this.state = createCabinet(on, null, settings);
  }

  hold(input: Input, ticks = 1): this {
    for (let i = 0; i < ticks; i++) {
      const step = stepCabinet(this.state, { ...NOTHING, ...input }, this.on);
      this.state = step.state;
      this.sounds.push(...cabinetSounds(step.events, step.state, this.on));
    }
    return this;
  }

  tap(...inputs: Input[]): this {
    for (const input of inputs) this.hold(input).hold({});
    return this;
  }

  /** The sounds of these inputs only. */
  heard(...inputs: Input[]): CabinetSoundName[] {
    this.sounds = [];
    return this.tap(...inputs).sounds;
  }

  get model(): ScreenModel {
    return screenModel(this.state, this.on);
  }
}

const atSetup = (on = ctx): Page => new Page(on).tap(START, START, START);
const text = (model: ScreenModel, id: string): string | undefined => model.lines.find((l) => l.id === id)?.text;

/** A text out of the frame, a text over a text, or a character with no glyph. */
function problems({ lines }: ScreenModel): string[] {
  const found: string[] = [];
  const areas = lines.map((l) => ({ id: l.id, text: l.text, ...lineArea(l) }));
  areas.forEach((a, i) => {
    if (a.x0 < MARGIN || a.y0 < MARGIN || a.x1 > FRAME_WIDTH - MARGIN || a.y1 > FRAME_HEIGHT - MARGIN) found.push(`${a.id} is out of the frame`);
    if (![...a.text].every(hasGlyph)) found.push(`${a.id} has a character with no glyph`);
    for (const b of areas.slice(i + 1)) if (a.x0 <= b.x1 && b.x0 <= a.x1 && a.y0 <= b.y1 && b.y0 <= a.y1) found.push(`${a.id} is over ${b.id}`);
  });
  return found;
}

/** The text inside each frame of a choice. */
function framed({ lines, boxes }: ScreenModel): string[] {
  return boxes.filter((b) => b.id.startsWith('choice-')).map((b) => {
    const inside = lines.filter((l) => {
      const { x0, x1, y0, y1 } = lineArea(l);
      return x0 > b.x && x1 < b.x + b.width && y0 > b.y && y1 < b.y + b.height;
    });
    return inside.map((l) => l.text).join();
  });
}

describe('the screen of the setup step', () => {
  it('shows the two rows with all their choices, the name of the fighter and the count', () => {
    const { model } = atSetup();
    expect(model).toMatchObject({ name: 'setup', view: 'none', cursor: 0, count: 10 });
    expect(['title', 'name', 'count', 'row-mode', 'row-speed', 'help'].map((id) => text(model, id)))
      .toEqual(['SET UP YOUR GAME', 'FOX', '10', 'MODE', 'SPEED', 'STICK - CHANGE   ATTACK - START']);
    expect(model.lines.filter((l) => l.id.startsWith('choice-')).map((l) => l.text)).toEqual(['EASY', 'MANUAL', 'NORMAL', 'TURBO', 'TURBO 2']);
  });

  it('has the frame on the choice of now, and marks the row under the cursor', () => {
    const page = atSetup();
    expect(framed(page.model)).toEqual(['EASY', 'NORMAL']);
    page.tap(RIGHT, DOWN, RIGHT, RIGHT);
    expect(framed(page.model)).toEqual(['MANUAL', 'TURBO 2']);
    const at = (id: string) => page.model.lines.find((l) => l.id === id);
    expect(page.model.cursor).toBe(1);
    expect(at('cursor')?.y).toBe(at('row-speed')?.y);
    expect([at('row-mode')?.color, at('row-speed')?.color]).toEqual(['white', 'gold']);
  });

  it('has its texts in the right places for each fighter, each row and each choice, and with a very long name', () => {
    const fighters = ctx.core.content.fighters.map((f) => ({ ...f, name: 'A fighter with a name that is too long for the page' }));
    const long = { ...ctx, core: makeContext({ ...ctx.core.content, fighters }) };
    const { state } = atSetup();
    if (state.screen.phase !== 'setup') throw new Error('no setup step');
    for (const on of [ctx, long]) {
      for (const fighterId of rosterOf(on)) {
        for (const inputMode of INPUT_MODES) {
          for (const speed of SPEEDS) {
            for (const row of [0, 1]) {
              const model = screenModel({ ...state, screen: { ...state.screen, fighterId, inputMode, speed, row } }, on);
              expect(problems(model), `${fighterId} ${inputMode} ${speed} ${row}`).toEqual([]);
            }
          }
        }
      }
    }
  });

  it('shows the two choices in the game as two short words', () => {
    const { model } = atSetup().tap(RIGHT, DOWN, RIGHT, TAKE);
    expect(model.name).toBe('playing');
    expect([text(model, 'mode'), text(model, 'speed')]).toEqual(['MANUAL', 'TURBO']);
    expect(problems(model)).toEqual([]);
  });
});

describe('the sounds', () => {
  it('of the step are a cursor for each change and a take at the start of the game', () => {
    const page = atSetup();
    expect(page.heard(RIGHT, DOWN, RIGHT)).toEqual(['cursor', 'cursor', 'cursor']);
    expect(page.heard(TAKE)).toEqual(['take']);
  });

  it('of the last 5 counts of the step come one time each', () => {
    const page = atSetup();
    page.sounds = [];
    page.hold({}, 600);
    expect(page.model.name).toBe('playing');
    expect(page.sounds).toEqual(['count', 'count', 'count', 'count', 'count', 'take']);
  });

  it('of the fighter pick is one take with the step off', () => {
    const settings = { ...EMPTY_SETTINGS, play: { ...EMPTY_SETTINGS.play, setup: false } };
    const page = new Page(ctx, settings).tap(START, START);
    expect(page.heard(START)).toEqual(['take']);
    expect(page.model.name).toBe('playing');
  });

  it('of a refused key on the page CONTROLS is its own, and a good key keeps the sound of a take', () => {
    const page = new Page().tap(START, { service: true }, DOWN, DOWN, TAKE, DOWN);
    expect(page.heard(TAKE)).toEqual(['take']);
    expect(page.heard({ key: 'KeyP' })).toEqual(['refused']);
    expect(page.heard({ key: 'KeyQ' })).toEqual(['take', 'cursor']);
  });

  it('of a refused key is short and low', () => {
    const lowOf = (name: CabinetSoundName): number => Math.max(...CABINET_RECIPES[name].map((tone) => Math.max(tone.from, tone.to)));
    const lengthOf = (name: CabinetSoundName): number => Math.max(...CABINET_RECIPES[name].map((tone) => (tone.delay ?? 0) + tone.attack + tone.decay));
    expect(lengthOf('refused')).toBeLessThan(0.2);
    expect(lowOf('refused')).toBeLessThan(150);
    expect(lowOf('refused')).toBeLessThan(lowOf('take'));
  });
});
