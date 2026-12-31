// The schema of content/arcade.json and of the stored record (docs/ARCADE.md, sections 9 and 10).
// Pure: a caller reads the file and the store, and gives the raw value. All times are ticks at 60 Hz.

import { z } from 'zod';
import { BUTTONS, type ContentBundle } from '../content/schema.ts';
import { TICK_HZ, type DummyMode, type MeterMode } from '../core/index.ts';
import { rosterOf } from './roster.ts';

export const ATTRACT_PAGES = ['title', 'demo', 'scores', 'howto'] as const;
export const COIN_MODES = ['free', 'one', 'two'] as const;
export const SELFTEST_ROWS = ['rom', 'ram', 'video', 'sound', 'input', 'backup-data'] as const;
export const SERVICE_ROWS = [
  'coin-mode', 'game-settings', 'controls', 'bookkeeping', 'input-test', 'sound-test', 'screen-test', 'clear-data', 'exit',
] as const;
/** The rows of the page GAME SETTINGS. */
export const SETTING_ROWS = [
  'input-mode', 'game-speed', 'mode-select', 'turbo-ticks', 'turbo2-ticks', 'game-time', 'opponent', 'opponent-action', 'meter-at-start',
  'meter-mode', 'dot-size', 'poses-on-twos', 'large-flashes', 'factory-settings',
] as const;
/** The rows of the setup step after the fighter pick. */
export const SETUP_ROWS = ['mode', 'speed'] as const;
export const LAYOUT_IDS = ['arrows', 'classic', 'custom'] as const;
export const STICK_INPUTS = ['up', 'down', 'left', 'right'] as const;
/** The inputs of a key layout, in their order on a page. */
export const LAYOUT_INPUTS = [...STICK_INPUTS, ...BUTTONS] as const;
export const INPUT_MODES = ['easy', 'manual'] as const;
export const SPEEDS = ['normal', 'turbo', 'turbo2'] as const;
export const OPPONENT_MODES = ['stand', 'jump', 'guard-all', 'guard-after-first'] as const satisfies readonly DummyMode[];
export const METER_MODES = ['normal', 'refill'] as const satisfies readonly MeterMode[];
/** The sizes of a dot of the 3D picture. `src/shell/look/settings.ts` has the same list, and a test compares the two. */
export const DOT_SIZES = [1, 2, 3] as const;
/** The kinds of a move in the move list. `src/shell/move-list.ts` finds the kind. The type check compares the two lists. */
export const MOVE_KINDS = [
  'devour', 'throw', 'air-grab', 'grab', 'rush-grab', 'beam', 'shot', 'warp', 'flight', 'borrow', 'buff', 'drain', 'armor', 'rush', 'launcher',
  'strike', 'beatdown', 'martial',
] as const;

const nat = z.number().int().min(0);
const pos = z.number().int().min(1);
/** The values that one setting goes through. */
const choices = <T extends z.ZodType<number>>(value: T) => z.array(value).min(1)
  .refine((list) => new Set(list).size === list.length, 'each choice comes one time');
const id = z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, 'an id is kebab-case');
/** A text on the screen. All are capitals. `{name}` is a place for a value. */
const word = z.string().min(1).refine((text) => !/[a-z]/.test(text.replace(/\{[a-z]+\}/g, '')), 'a word on the screen is in capitals');

/** A word beside the boxes of the mass. Its place has room for 10 letters, and a step has one digit. */
const sizeWord = word.refine((text) => text.replace('{step}', '1').length <= 10, 'the word of the size has 10 letters or fewer');

/** The text over the meter when a hyper does not start. Its place is between the level and the two words of the game. */
const shortWord = word.refine((text) => text.replace('{bars}', '2').length <= 24, 'the text over the meter has 24 letters or fewer');

/** Rows with an id and a label: each id of the list exactly one time. The order of the data is the order on the screen. */
function rowsOf<const T extends readonly [string, ...string[]]>(ids: T) {
  return z.array(z.strictObject({ id: z.enum(ids), label: word }))
    .refine((rows) => rows.length === ids.length && new Set(rows.map((r) => r.id)).size === ids.length, `the rows are ${ids.join(', ')}, each one time`);
}

const ScoreRowSchema = z.strictObject({ name: z.string().regex(/^[A-Z]+$/, 'a name is in capital letters'), score: nat, fighterId: id });
const TableSchema = z.array(ScoreRowSchema).min(1)
  .refine((rows) => rows.every((row, i) => row.score <= (rows[i - 1]?.score ?? Infinity)), 'the best score of the table comes first');

const CountsSchema = z.strictObject({
  coinsIn: nat, creditsUsed: nat, gamesStarted: nat, gamesFinished: nat,
  /** The ticks of the finished games. */
  playTicks: nat,
  /** The best score of a finished game. 0 before the first one. */
  bestScore: nat,
});

/** The same schema for each name of a list, for example for each of the game buttons. */
function each<const K extends string, T extends z.ZodType>(names: readonly K[], schema: T): Record<K, T> {
  return Object.fromEntries(names.map((name) => [name, schema])) as Record<K, T>;
}

const WordsSchema =z.strictObject({
  maker: word, board: word, year: word,
  /** The title screen has room for this. Proposal, not confirmed by Bruno. */
  title: word.regex(/^.{1,14}( .{1,14}){0,2}$/, 'the title has 1 to 3 lines with 14 letters or fewer in each one'),
  subtitle: word,
  notice: z.array(word).min(1),
  coinLine: z.strictObject({ free: word, insert: word, insertPart: word, start: word, startPart: word }),
  selftest: z.strictObject({ title: word, ok: word, new: word, rows: rowsOf(SELFTEST_ROWS) }),
  demo: word,
  scores: z.strictObject({ title: word, rank: word, name: word, score: word, fighter: word }),
  /** The names of the controls on the input test. */
  controls: z.strictObject({ stick: word, start: word, coin: word, buttons: z.strictObject(each(BUTTONS, word)) }),
  howto: z.strictObject({
    title: word,
    /** What the stick and each group of buttons do. `padStick` is the name of the stick of a controller. */
    move: word, padStick: word, punch: word, kick: word, light: word, medium: word, heavy: word, jump: word, crouch: word, guard: word,
    /** The two plane buttons. `back` and `front` name the way that each one goes. */
    plane: word, back: word, front: word,
    lines: z.array(word).min(1),
  }),
  /** `page` shows when the roster has more than one page. */
  select: z.strictObject({ title: word, count: word, page: word }),
  /** The words of the choices are those of GAME SETTINGS. */
  setup: z.strictObject({ title: word, count: word, help: word, rows: rowsOf(SETUP_ROWS) }),
  /** The move list, on the setup step and on its own page in a game. The title, the time and the help are for that page. */
  moves: z.strictObject({
    title: word, count: word, help: word,
    /** The start of the input of a move from a run. */
    run: word,
    /** The kind of a move in the air. `{kind}` is one of `kinds`. */
    air: word,
    /** The last row: the attack keys in the order of the chain, or in the easy mode the key of the combo. `{key}` is that key. */
    chain: word, combo: word, comboKey: word,
    kinds: z.strictObject(each(MOVE_KINDS, word)),
  }),
  playing: z.strictObject({
    score: word, time: word, best: word, timeUp: word,
    /** The word after the number of the hit counter. It is in the bold font, and it stays to the left of the name of the enemy. */
    hits: z.string().regex(/^[A-Z0-9!?.'-]{1,6}$/, 'the word of the hit counter has 1 to 6 characters of the bold font'),
    /** The step of the mass, beside its boxes, and the words after a change of the step. `{step}` counts from 1. Proposal, not confirmed by Bruno. */
    size: sizeWord.refine((text) => text.includes('{step}'), 'the word has the place {step}'), sizeUp: sizeWord, sizeDown: sizeWord,
    /** What a hyper needs that did not start: for one bar, and for more bars. Proposal, not confirmed by Bruno. */
    needsBar: shortWord, needsBars: shortWord.refine((text) => text.includes('{bars}'), 'the text has the place {bars}'),
  }),
  gameover: z.strictObject({ title: word, score: word }),
  initials: z.strictObject({ title: word, rank: word, score: word }),
  service: z.strictObject({
    title: word, rows: rowsOf(SERVICE_ROWS),
    /** Which button does what: at the top level, and on an open page. */
    help: word, back: word,
    /** CLEAR DATA: what goes away, the question, how to say yes, and the answer after the second press. */
    clears: word, confirm: word, again: word, cleared: word,
    /** SOUND TEST before the first sound, and the page number of a list with more than one page. */
    noSound: word, page: word,
    /** SCREEN TEST. `{width}` and `{height}` are the size of the frame in pixels. */
    frame: word,
    /** GAME SETTINGS: its rows, and the words of their choices. `again` asks for the second press on FACTORY SETTINGS. */
    settings: z.strictObject({
      help: word, again: word, rows: rowsOf(SETTING_ROWS),
      inputMode: z.strictObject(each(INPUT_MODES, word)),
      speed: z.strictObject(each(SPEEDS, word)),
      setup: z.strictObject({ on: word, off: word }),
      opponentMode: z.strictObject(each(OPPONENT_MODES, word)),
      meterMode: z.strictObject(each(METER_MODES, word)),
      /** The poses on twos and the large flashes. */
      look: z.strictObject({ on: word, off: word }),
      /** `{seconds}` is the game time. `{bars}` is the meter at the start, and `{most}` is the full meter. */
      time: word, meter: word,
    }),
    /** CONTROLS: the label and the choices of the layout row, and the stick directions. The buttons have the names of the input test. */
    remap: z.strictObject({
      layout: word, layouts: z.strictObject(each(LAYOUT_IDS, word)), stick: z.strictObject(each(STICK_INPUTS, word)),
      help: word,
      /** While the page waits for a key: what to do, what to do after a refused key, and how to stop. */
      wait: word, refused: word, stop: word,
    }),
    counts: z.strictObject({ coinsIn: word, creditsUsed: word, gamesStarted: word, gamesFinished: word, playTicks: word, bestScore: word }),
  }),
});

export const ArcadeSchema = z.strictObject({
  powerOn: z.strictObject({
    logoTicks: pos, selftestTicks: pos,
    /** A row of the self test ends each time after this number of ticks. */
    selftestRowTicks: pos,
    noticeTicks: pos,
  }),
  attract: z.strictObject({
    /** The pages in their order. A credit in a paid mode holds the page `title`. */
    pages: z.array(z.strictObject({ page: z.enum(ATTRACT_PAGES), ticks: pos }))
      .refine((pages) => pages.length === ATTRACT_PAGES.length && new Set(pages.map((p) => p.page)).size === ATTRACT_PAGES.length, `the pages are ${ATTRACT_PAGES.join(', ')}, each one time`),
    blinkOnTicks: pos, blinkOffTicks: nat,
  }),
  /** The demos go round the fighters. Each round uses the next seed of each fighter. After the last seed, the first one comes again. */
  demo: z.strictObject({ opponent: id, fighters: z.array(z.strictObject({ id, seeds: z.array(nat).min(1) })).min(1) }),
  coins: z.strictObject({
    creditLimit: pos,
    defaultMode: z.enum(COIN_MODES),
    /** The order of the service menu. `coinsPerCredit` 0: a game costs nothing. */
    modes: z.array(z.strictObject({ id: z.enum(COIN_MODES), coinsPerCredit: nat, label: word }))
      .refine((modes) => modes.length === COIN_MODES.length && new Set(modes.map((m) => m.id)).size === COIN_MODES.length, `the coin modes are ${COIN_MODES.join(', ')}, each one time`),
  }),
  /** The roster is not here: it comes from the content (`rosterOf`). */
  select: z.strictObject({
    /** The fighters that are not on the select screen, also when they have moves. */
    hidden: z.array(id),
    /** The cells of one page. The limits keep some letters in each cell, and the fighter over the grid. */
    grid: z.strictObject({ columns: pos.max(8), rows: pos.max(4) }),
    /** The first count, and the first count of a roster with more fighters than `above`. */
    countFrom: pos,
    largeRoster: z.strictObject({ above: nat, countFrom: pos }),
    countTicks: pos,
  }),
  /** How a game plays. A settings record can replace some values of `play`, `game` and `look` (docs/ARCADE.md, section 21). */
  play: z.strictObject({
    inputMode: z.enum(INPUT_MODES),
    speed: z.enum(SPEEDS),
    /** True: the player picks the input mode and the speed before each game, while a count goes down from `setupCountFrom`. */
    setup: z.boolean(),
    /** One count has `select.countTicks` ticks. */
    setupCountFrom: pos,
    /** The ticks of the game in one real second. */
    speeds: z.strictObject({ normal: z.literal(TICK_HZ), turbo: pos, turbo2: pos }),
  }),
  game: z.strictObject({
    opponent: id,
    opponentMode: z.enum(OPPONENT_MODES),
    /** The full meter bars of the player at the start. */
    meterBars: nat,
    meterMode: z.enum(METER_MODES),
    /** Also the seed of the model on the select screen. */
    seed: nat,
    ticks: pos,
    /** The time that the move list can show in one game. The clock of the game stands in that time. */
    listTicks: pos,
    timeUpTicks: pos,
    gameoverTicks: pos,
  }),
  /**
   * How the shell draws. No rule of the cabinet reads these values.
   * `dot`: the size of a dot. `twos`: a body shows a new pose on each second tick only. `flashes`: the large flashes.
   */
  look: z.strictObject({ dot: z.literal(DOT_SIZES), twos: z.boolean(), flashes: z.boolean() }),
  /** The choices of the settings that are numbers. `speedTicks` is for the two turbo speeds. */
  settings: z.strictObject({ gameTicks: choices(pos), meterBars: choices(nat), speedTicks: choices(pos) }),
  /** The points of a hit: its damage times (`comboBase` + its combo count). The combo count stops at `comboMax`. */
  score: z.strictObject({ comboBase: nat, comboMax: pos }),
  initials: z.strictObject({
    length: pos,
    letters: z.string().regex(/^[A-Z]+$/, 'the letters are capitals'),
    ticks: pos,
  }),
  trailMax: pos,
  /** The first score table. Its number of rows is the size of the table. */
  table: TableSchema,
  /** The cells of one page of the sound test. The limits keep some letters of each name, and a space between two rows. */
  soundTest: z.strictObject({ columns: pos.max(3), rows: pos.max(14) }),
  words: WordsSchema,
});

export type ArcadeData = z.infer<typeof ArcadeSchema>;
export type AttractPage = (typeof ATTRACT_PAGES)[number];
export type CoinMode = (typeof COIN_MODES)[number];
export type InputMode = (typeof INPUT_MODES)[number];
export type SpeedId = (typeof SPEEDS)[number];
export type SelftestRow = (typeof SELFTEST_ROWS)[number];
export type ServiceRow = (typeof SERVICE_ROWS)[number];
export type SetupRow = (typeof SETUP_ROWS)[number];
export type SettingRow = (typeof SETTING_ROWS)[number];
export type ScoreRow = Readonly<z.infer<typeof ScoreRowSchema>>;
export type Counts = Readonly<z.infer<typeof CountsSchema>>;

/** The stored record. The cabinet gives it in `data_changed`, and a caller keeps it. */
export interface StoredRecord {
  readonly version: 1;
  readonly coinMode: CoinMode;
  readonly counts: Counts;
  /** The best score is first. */
  readonly table: readonly ScoreRow[];
}

/** The size of the table and the length of a name come from the data file. */
export function storedSchema(data: ArcadeData): z.ZodType<StoredRecord> {
  return z.strictObject({
    version: z.literal(1),
    coinMode: z.enum(COIN_MODES),
    counts: CountsSchema,
    table: TableSchema.refine(
      (rows) => rows.length === data.table.length && rows.every((r) => r.name.length === data.initials.length),
      `the table has ${data.table.length} rows, and a name has ${data.initials.length} letters`,
    ),
  });
}

export type Checked<T> = { readonly value: T; readonly problems: readonly [] } | { readonly value: null; readonly problems: readonly string[] };

/** Checks the raw value of content/arcade.json: the schema, the fighter ids and the rules between two values. */
export function checkArcade(raw: unknown, content: Pick<ContentBundle, 'fighters' | 'styles'>): Checked<ArcadeData> {
  const result = ArcadeSchema.safeParse(raw);
  if (!result.success) return { value: null, problems: [z.prettifyError(result.error)] };
  const { data } = result;
  const problems: string[] = [];
  const known = new Map(content.fighters.map((f) => [f.id, f]));
  const ids: [where: string, ids: readonly string[]][] = [
    ['select.hidden', data.select.hidden],
    ['demo.fighters', data.demo.fighters.map((f) => f.id)],
    ['demo.opponent', [data.demo.opponent]],
    ['game.opponent', [data.game.opponent]],
    ['table', data.table.map((row) => row.fighterId)],
  ];
  for (const [where, list] of ids) {
    for (const fighterId of list) if (!known.has(fighterId)) problems.push(`${where}: unknown fighter "${fighterId}"`);
  }
  for (const { id: fighterId } of data.demo.fighters) {
    const style = content.styles.find((s) => s.id === known.get(fighterId)?.styleId);
    if (style?.moves.length === 0) problems.push(`demo.fighters: "${fighterId}" has no moves`);
  }
  if (rosterOf({ data, core: { content } }).length === 0) problems.push('select.hidden: no fighter with moves is left for the select screen');
  const { game, play, settings } = data;
  const chosen: [where: string, value: number, list: keyof typeof settings][] = [
    ['game.ticks', game.ticks, 'gameTicks'],
    ['game.meterBars', game.meterBars, 'meterBars'],
    ['play.speeds.turbo', play.speeds.turbo, 'speedTicks'],
    ['play.speeds.turbo2', play.speeds.turbo2, 'speedTicks'],
  ];
  for (const [where, value, list] of chosen) {
    if (!settings[list].includes(value)) problems.push(`${where}: ${value} is not a choice of settings.${list}`);
  }
  if (data.powerOn.selftestRowTicks * SELFTEST_ROWS.length > data.powerOn.selftestTicks) {
    problems.push('powerOn.selftestTicks is too short for the rows of the self test');
  }
  if (data.table.some((row) => row.name.length !== data.initials.length)) problems.push(`table: a name has ${data.initials.length} letters`);
  return problems.length > 0 ? { value: null, problems } : { value: data, problems: [] };
}

/** Checks a raw stored record. A caller can show the problems. The cabinet takes a broken record as no record. */
export function checkStored(raw: unknown, data: ArcadeData): Checked<StoredRecord> {
  const result = storedSchema(data).safeParse(raw);
  return result.success ? { value: result.data, problems: [] } : { value: null, problems: [z.prettifyError(result.error)] };
}

/** The longest time of the setup step. */
export function setupTicks({ play, select }: Pick<ArcadeData, 'play' | 'select'>): number {
  return play.setupCountFrom * select.countTicks;
}

/** The count of the setup step after this number of its ticks. */
export function setupCountLeft(ticks: number, { play, select }: Pick<ArcadeData, 'play' | 'select'>): number {
  return play.setupCountFrom - Math.floor(ticks / select.countTicks);
}

/** The record of a new cabinet. */
export function firstRecord(data: ArcadeData): StoredRecord {
  return {
    version: 1,
    coinMode: data.coins.defaultMode,
    counts: { coinsIn: 0, creditsUsed: 0, gamesStarted: 0, gamesFinished: 0, playTicks: 0, bestScore: 0 },
    table: data.table,
  };
}
