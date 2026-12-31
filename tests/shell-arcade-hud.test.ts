// The bars of a fight on the cabinet: the life bars, the meter, the hit counter and their places (look study, rules L24 to L27).
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { checkArcade, createCabinet, makeDemoPilot, rosterOf, stepCabinet, type CabinetInput, type CabinetState } from '../src/arcade/index.ts';
import { DUMMY, PLAYER, type GameEvent } from '../src/core/index.ts';
import { makeArcadeContext } from '../src/shell/arcade/cabinet-sounds.ts';
import { hasBoldGlyph, hasGlyph } from '../src/shell/arcade/pixel-font.ts';
import {
  COUNTER_TICKS, METER_FLASH_TICKS, METER_TEXT_TICKS, NO_HITS, noteHits, screenModel, type HitMemory, type ScreenModel,
} from '../src/shell/arcade/screen-model.ts';
import {
  BAR_FRAME, barDots, FRAME_HEIGHT, FRAME_WIDTH, HUD_COLORS, LIFE_BAR, lineArea, MARGIN, METER_BAR, type Box, type Line,
} from '../src/shell/arcade/screen-parts.ts';
import * as hud from '../src/shell/hud.ts';
import { buttonBit } from '../src/shell/input.ts';
import { loadContext } from './helpers/context.ts';

const core = loadContext();
const checked = checkArcade(JSON.parse(readFileSync('content/arcade.json', 'utf8')), core.content);
if (!checked.value) throw new Error(checked.problems.join('\n'));
const data = checked.value;
const ctx = makeArcadeContext(data, core);
const { bars, barPoints } = core.content.rules.meter;

const NOTHING: CabinetInput = { x: 0, z: 0, buttons: 0, start: false, coin: false, service: false, demo: [], key: null };
const START: CabinetInput = { ...NOTHING, start: true };
const TAKE: CabinetInput = { ...NOTHING, buttons: buttonBit('lp') };

type Playing = Extract<CabinetState['screen'], { phase: 'playing' }>;
type Demo = Extract<CabinetState['screen'], { phase: 'attract' }>;

function play(inputs: readonly CabinetInput[]): CabinetState {
  return inputs.reduce((state, input) => stepCabinet(state, input, ctx).state, createCabinet(ctx, null));
}
const POWER_ON = Array<CabinetInput>(data.powerOn.logoTicks + data.powerOn.selftestTicks + data.powerOn.noticeTicks).fill(NOTHING);
const game = play([...POWER_ON, START, NOTHING, TAKE, NOTHING, TAKE, NOTHING]);
if (game.screen.phase !== 'playing') throw new Error(`the phase is ${game.screen.phase}`);
const screen: Playing = game.screen;

interface Fight {
  health?: number;
  enemyHealth?: number;
  meter?: number;
  hits?: number;
  fighterId?: string;
}
/** The fight of the game with other values. */
function fightWith({ health, enemyHealth, meter, hits = 0, fighterId }: Fight): Playing['fight'] {
  const fight = structuredClone(screen.fight);
  const [player, enemy] = [fight.fighters[PLAYER], fight.fighters[DUMMY]];
  if (!player || !enemy) throw new Error('no two fighters');
  player.fighterId = fighterId ?? player.fighterId;
  player.health = health ?? player.health;
  player.meter = meter ?? player.meter;
  enemy.health = enemyHealth ?? enemy.health;
  enemy.combo.hits = hits;
  return fight;
}
const HIT: HitMemory = { ...NO_HITS, enemy: DUMMY };
const show = (fight: Fight, memory: HitMemory = HIT, more: Partial<Playing> = {}): ScreenModel =>
  screenModel({ ...game, screen: { ...screen, fight: fightWith(fight), fighterId: fight.fighterId ?? screen.fighterId, ...more } }, ctx, undefined, memory);
const showDemo = (fight: Fight, memory: HitMemory = HIT, state = game): ScreenModel => {
  const demo: Demo = { phase: 'attract', ticks: 0, page: 'demo', fight: fightWith(fight) };
  return screenModel({ ...state, screen: demo }, ctx, undefined, memory);
};

const lineOf = ({ lines }: ScreenModel, id: string): Line | undefined => lines.find((l) => l.id === id);
const textOf = (model: ScreenModel, id: string): string | undefined => lineOf(model, id)?.text;
const boxesOf = ({ boxes }: ScreenModel, start: string): Box[] => boxes.filter((b) => b.id.startsWith(start));
/** The width of the bands of a bar. They all have the same one. */
function filled(model: ScreenModel, id: string): number {
  const widths = new Set(boxesOf(model, `${id}-fill`).map((b) => b.width));
  expect(widths.size).toBeLessThanOrEqual(1);
  return [...widths][0] ?? 0;
}

describe('the life bars', () => {
  it('has 166 x 11 dots', () => {
    expect(LIFE_BAR).toEqual({ width: 166, height: 11 });
  });

  it.each([[1000, 166], [999, 165], [500, 83], [1, 1], [0, 0], [-5, 0], [2000, 166]])('health %i of 1000 shows %i dots', (health, dots) => {
    expect(barDots(health, 1000, LIFE_BAR.width)).toBe(dots);
    const model = show({ health, enemyHealth: health, fighterId: 'fox' });
    expect([filled(model, 'hud-player'), filled(model, 'hud-enemy')]).toEqual([dots, dots]);
  });

  it('counts from the full health of each fighter', () => {
    for (const { id, health } of core.content.fighters) expect(filled(show({ fighterId: id, health }), 'hud-player'), id).toBe(LIFE_BAR.width);
  });

  it('has a frame of three lines, three bands that fill its height, and a dark red lost part under them', () => {
    const model = show({ health: 500 });
    const frame = boxesOf(model, 'hud-player-frame');
    expect(frame.map((b) => [b.width - LIFE_BAR.width, b.color])).toEqual([[6, 'hud-dark'], [4, 'hud-light'], [2, 'hud-dark']]);
    const bands = boxesOf(model, 'hud-player-fill');
    expect(bands.map((b) => b.color)).toEqual(['life-top', 'life-middle', 'life-low']);
    expect(bands.reduce((sum, b) => sum + b.height, 0)).toBe(LIFE_BAR.height);
    const lost = boxesOf(model, 'hud-player-empty')[0];
    expect(lost).toMatchObject({ ...LIFE_BAR, color: 'life-lost', x: bands[0]?.x, y: bands[0]?.y });
    expect(model.boxes.indexOf(bands[0] as Box)).toBeGreaterThan(model.boxes.indexOf(lost as Box));
  });

  it('shows the enemy only after a hit, with its name', () => {
    const before = show({}, NO_HITS);
    expect([boxesOf(before, 'hud-enemy').length, textOf(before, 'enemy')]).toEqual([0, undefined]);
    expect(textOf(show({}), 'enemy')).toBe('TRAINING DUMMY');
  });

  it('has a color in the style sheet for each tone', () => {
    const page = readFileSync('arcade.html', 'utf8');
    for (const color of HUD_COLORS) expect(page).toContain(`.c-${color} {`);
  });
});

describe('the meter', () => {
  const parts = (model: ScreenModel): number[] => Array.from({ length: bars }, (_, i) => filled(model, `hud-meter-${i}`));

  it('has three segments of 32 x 7 dots', () => {
    const empty = boxesOf(show({ meter: 0 }), 'hud-meter').filter((b) => b.id.endsWith('-empty'));
    expect(empty.map((b) => [b.width, b.height])).toEqual([[32, 7], [32, 7], [32, 7]]);
    expect(METER_BAR).toEqual({ width: 32, height: 7 });
  });

  it.each([
    [0, [0, 0, 0], '0'], [1, [1, 0, 0], '0'], [barPoints / 2, [16, 0, 0], '0'], [barPoints, [32, 0, 0], '1'],
    [2 * barPoints + 500, [32, 32, 16], '2'], [3 * barPoints, [32, 32, 32], '3'],
  ])('%i points fill the segments %j, and the level is %s', (meter, dots, level) => {
    const model = show({ meter });
    expect(parts(model)).toEqual(dots);
    expect(lineOf(model, 'level')).toMatchObject({ text: level, bold: true });
  });

  it('shows a full segment in other tones than the segment that fills', () => {
    const model = show({ meter: barPoints + 500 });
    expect([0, 1].map((i) => boxesOf(model, `hud-meter-${i}-fill`)[0]?.color)).toEqual(['level-top', 'meter-top']);
  });
});

describe('the hit counter', () => {
  it('shows from 2 hits, in the bold font', () => {
    expect([0, 1, 2, 5, 34].map((hits) => textOf(show({ hits }), 'hits'))).toEqual([undefined, undefined, '2', '5', '34']);
    const model = show({ hits: 2 });
    for (const id of ['hits', 'hits-word']) {
      const found = lineOf(model, id);
      expect(found?.bold, id).toBe(true);
      expect([...found?.text ?? '~'].every(hasBoldGlyph), id).toBe(true);
    }
  });

  it('has the word of the data', () => {
    const other = makeArcadeContext({ ...data, words: { ...data.words, playing: { ...data.words.playing, hits: 'COMBO!' } } }, core);
    expect(textOf(show({ hits: 2 }), 'hits-word')).toBe('HITS');
    expect(textOf(screenModel({ ...game, screen: { ...screen, fight: fightWith({ hits: 2 }) } }, other, undefined, HIT), 'hits-word')).toBe('COMBO!');
  });

  it('keeps the last number of a combo for a short time, until a new combo starts', () => {
    const { tick } = screen.fight;
    const ended = (ago: number, hits: number): HitMemory => ({ ...HIT, ended: { hits, tick: tick - ago } });
    expect(textOf(show({}, ended(COUNTER_TICKS - 1, 5)), 'hits')).toBe('5');
    expect(textOf(show({}, ended(COUNTER_TICKS, 5)), 'hits')).toBeUndefined();
    expect(textOf(show({}, ended(0, 1)), 'hits')).toBeUndefined();
    expect(textOf(show({ hits: 1 }, ended(0, 5)), 'hits')).toBeUndefined();
  });
});

describe('the memory of the hits', () => {
  const event = (name: GameEvent['name'], detail: GameEvent['detail'], time = 9): GameEvent => ({ time, name, detail });

  it('has the enemy of the last hit, for a hit of the player and for a hit on the player', () => {
    expect(noteHits(NO_HITS, [event('hit', { attacker: PLAYER, target: 1 }), event('hit', { attacker: 2, target: PLAYER })]).enemy).toBe(2);
    expect(noteHits(HIT, [event('guarded', { attacker: PLAYER, target: 3 })]).enemy).toBe(3);
  });

  it('has the last combo on an enemy, and not a combo on the player', () => {
    expect(noteHits(HIT, [event('combo_ended', { target: DUMMY, hits: 4, damage: 90 })]).ended).toEqual({ hits: 4, tick: 9 });
    expect(noteHits(HIT, [event('combo_ended', { target: PLAYER, hits: 4, damage: 90 })])).toBe(HIT);
  });

  it('follows a real fight: the demo with its bot', () => {
    const pilot = makeDemoPilot(core);
    let state = play(POWER_ON);
    let memory = NO_HITS;
    const seen = new Set<string>();
    // The title page, and then the demo until its first combo of 3 hits is over.
    for (let i = 0; i < 480 + 900; i++) {
      const step = stepCabinet(state, { ...NOTHING, demo: pilot.commands(state) }, ctx);
      state = step.state;
      pilot.note(step.events);
      memory = noteHits(memory, step.coreEvents);
      if (state.screen.phase !== 'attract' || !state.screen.fight) continue;
      const { hits } = state.screen.fight.fighters[DUMMY]?.combo ?? { hits: 0 };
      if (hits < 2) continue;
      const model = screenModel(state, ctx, undefined, memory);
      expect(textOf(model, 'hits')).toBe(String(hits));
      seen.add(String(hits));
    }
    expect(memory.enemy).toBe(DUMMY);
    expect(seen.size).toBeGreaterThan(0);
  });
});

describe('the signs that the meter is too low for a hyper', () => {
  const { tick } = screen.fight;
  const event = (name: GameEvent['name'], detail: GameEvent['detail']): GameEvent => ({ time: tick - 1, name, detail });
  const shortBy = (cost: number, fighter = PLAYER): GameEvent => event('meter_short', { fighter, moveId: 'nine-tail-flare', meter: 0, cost });
  /** The memory of a short meter that showed first this many ticks before. */
  const ago = (ticks: number, cost = barPoints): HitMemory => ({ ...HIT, short: { cost, tick: tick - ticks } });
  const emptyColors = (model: ScreenModel): string[] => [...new Set(boxesOf(model, 'hud-meter').filter((b) => b.id.endsWith('-empty')).map((b) => b.color))];

  it('are a red empty part for 20 ticks and a text for 90 ticks, as in the training room', () => {
    expect([METER_FLASH_TICKS, METER_TEXT_TICKS]).toEqual([20, 90]);
    expect([METER_FLASH_TICKS, METER_TEXT_TICKS]).toEqual([hud.METER_FLASH_TICKS, hud.METER_TEXT_TICKS]);
    expect(emptyColors(show({}))).toEqual(['meter-empty']);
    expect([0, 19, 20].map((ticks) => emptyColors(show({}, ago(ticks))))).toEqual([['red'], ['red'], ['meter-empty']]);
    expect([0, 89, 90].map((ticks) => textOf(show({}, ago(ticks)), 'meter-needs'))).toEqual(['HYPER NEEDS 1 BAR', 'HYPER NEEDS 1 BAR', undefined]);
  });

  it('have the words of the data, for one bar and for two bars', () => {
    expect(textOf(show({ meter: barPoints }, ago(0, 2 * barPoints)), 'meter-needs')).toBe('HYPER NEEDS 2 BARS');
    const words = { ...data.words, playing: { ...data.words.playing, needsBar: 'ONE BAR', needsBars: 'COST {bars}' } };
    const other = makeArcadeContext({ ...data, words }, core);
    const textWith = (cost: number) => textOf(screenModel({ ...game, screen }, other, undefined, ago(0, cost)), 'meter-needs');
    expect([textWith(barPoints), textWith(2 * barPoints)]).toEqual(['ONE BAR', 'COST 2']);
  });

  it('take the place of the line of the move list, show in the demo, and do not show at TIME UP', () => {
    const model = show({}, ago(0));
    expect(textOf(model, 'list-help')).toBeUndefined();
    expect(textOf(show({}, ago(90)), 'list-help')).toBe('START - MOVE LIST');
    expect(textOf(show({}, ago(0), { listLeft: 0 }), 'meter-needs')).toBe('HYPER NEEDS 1 BAR');
    expect(textOf(showDemo({}, ago(0)), 'meter-needs')).toBe('HYPER NEEDS 1 BAR');
    const timeUp = show({}, ago(0), { timeUp: true });
    expect([textOf(timeUp, 'meter-needs'), emptyColors(timeUp)]).toEqual([undefined, ['meter-empty']]);
  });

  it('come from the event of the player, and go away when a hyper starts', () => {
    const memory = noteHits(HIT, [shortBy(2 * barPoints)]);
    expect(memory).toEqual(ago(0, 2 * barPoints));
    expect(noteHits(HIT, [shortBy(barPoints, DUMMY)])).toBe(HIT);
    expect(noteHits(memory, [event('freeze_started', { fighter: DUMMY, moveId: 'x', ticks: 30 })])).toBe(memory);
    expect(noteHits(memory, [event('freeze_started', { fighter: PLAYER, moveId: 'nine-tail-flare', ticks: 30 })]).short).toBeNull();
  });

  it('follow a real game: the chord of the hyper with an empty meter', () => {
    const chord = core.content.rules.easy.hyper.reduce((mask, button) => mask | buttonBit(button), 0);
    let state = game;
    let memory = NO_HITS;
    const flashes: boolean[] = [];
    const texts: boolean[] = [];
    for (let i = 0; i < 130; i++) {
      const step = stepCabinet(state, i === 3 ? { ...NOTHING, buttons: chord } : NOTHING, ctx);
      state = step.state;
      memory = noteHits(memory, step.coreEvents);
      const model = screenModel(state, ctx, undefined, memory);
      flashes.push(emptyColors(model)[0] === 'red');
      texts.push(textOf(model, 'meter-needs') !== undefined);
    }
    const first = flashes.indexOf(true);
    expect(first).toBe(3);
    expect(flashes.lastIndexOf(true) - first + 1).toBe(20);
    expect(flashes.filter(Boolean)).toHaveLength(20);
    expect(texts.indexOf(true)).toBe(first);
    expect(texts.filter(Boolean)).toHaveLength(90);
  });
});

describe('the line that opens the moves', () => {
  it('shows in a game, and not in the demo, at TIME UP, on the move list or when the list has no time left', () => {
    expect(textOf(show({}), 'list-help')).toBe('START - MOVE LIST');
    const others = [showDemo({}), show({}, HIT, { timeUp: true }), show({}, HIT, { list: true }), show({}, HIT, { listLeft: 0 })];
    expect(others.map((m) => m.name)).toEqual(['demo', 'timeup', 'moves', 'playing']);
    for (const model of others) expect(textOf(model, 'list-help'), model.name).toBeUndefined();
  });

  it('shows no bar on the move list', () => {
    expect(boxesOf(show({}, HIT, { list: true }), 'hud-')).toEqual([]);
  });
});

describe('the places of the HUD', () => {
  /** A text or a bar that leaves the picture, a text over a text, or a bar over a text or over another bar. */
  function problems({ lines, boxes }: ScreenModel): string[] {
    const texts = lines.map((l) => ({ id: l.id, kind: 'text', ...lineArea(l) }));
    // The outer line of the frame is the place of the whole bar. The other parts must be in it.
    const frames = boxes.filter((b) => b.id.endsWith('-frame')).map((b) => ({ id: b.id, kind: 'bar', x0: b.x, y0: b.y, x1: b.x + b.width, y1: b.y + b.height }));
    const found = boxes.filter((b) => {
      const frame = frames.find((f) => b.id.startsWith(f.id.slice(0, -'-frame'.length)));
      return !frame || b.x < frame.x0 || b.y < frame.y0 || b.x + b.width > frame.x1 || b.y + b.height > frame.y1;
    }).map((b) => `${b.id} is out of its frame`);
    const areas = [...texts, ...frames];
    areas.forEach((a, i) => {
      if (a.x0 < MARGIN || a.y0 < MARGIN || a.x1 > FRAME_WIDTH - MARGIN || a.y1 > FRAME_HEIGHT - MARGIN) found.push(`${a.id} is out of the picture`);
      for (const b of areas.slice(i + 1)) {
        // The segments of the meter share the lines of the frame between them.
        const shared = a.id.startsWith('hud-meter') && b.id.startsWith('hud-meter') ? BAR_FRAME : 0;
        // One dot of space, for the outline of a text.
        const space = a.kind === 'text' || b.kind === 'text' ? 1 : 0;
        const over = a.x0 + shared < b.x1 + space && b.x0 < a.x1 + space - shared && a.y0 < b.y1 + space && b.y0 < a.y1 + space;
        if (over) found.push(`${a.id} is over ${b.id}`);
      }
    });
    for (const { id, text, bold } of lines) if (![...text].every(bold ? hasBoldGlyph : hasGlyph)) found.push(`${id} has a character with no glyph`);
    return found;
  }

  const FULL: Fight = { meter: bars * barPoints, hits: 888 };

  it.each(rosterOf(ctx))('leaves no picture and covers no text with the fighter %s and the largest numbers', (fighterId) => {
    const most: Partial<Playing> = { score: 9_999_999, inputMode: 'manual', speed: 'turbo2' };
    const best = { ...game, record: { ...game.record, table: game.record.table.map((row) => ({ ...row, score: 9_999_999 })) } };
    // The longest time of the settings has three digits.
    const long = makeArcadeContext({
      ...data, game: { ...data.game, ticks: Math.max(...data.settings.gameTicks) },
      // The longest word that the check of the data takes, with the widest letter.
      words: { ...data.words, playing: { ...data.words.playing, hits: 'MMMMMM', needsBar: 'M'.repeat(24) } },
    }, core);
    const fight = fightWith({ ...FULL, fighterId });
    // With the text about a short meter, and without it.
    const memories: HitMemory[] = [HIT, { ...HIT, short: { cost: barPoints, tick: fight.tick } }];
    for (const memory of memories) {
      for (const more of [{}, { timeUp: true }]) {
        const model = screenModel({ ...best, screen: { ...screen, ...most, ...more, fighterId, fight } }, long, undefined, memory);
        if (!('timeUp' in more)) expect(textOf(model, 'time')).toBe('180');
        expect(problems(model), model.name).toEqual([]);
      }
      const modes = [...data.coins.modes].map(({ id }) => ({ ...game, credits: 8, halves: 1, record: { ...game.record, coinMode: id } }));
      for (const state of modes) expect(problems(showDemo({ ...FULL, fighterId }, memory, state)), 'demo').toEqual([]);
    }
  });

  it('finds a bar over a text', () => {
    const model = show({});
    const name = lineOf(model, 'fighter') as Line;
    expect(problems({ ...model, lines: [{ ...name, y: 12 }] })).toEqual(['fighter is over hud-player-frame']);
  });
});
