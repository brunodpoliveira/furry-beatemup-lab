// The move list of the cabinet as lines of a screen (docs/ARCADE.md, section 26). The setup step and the page MOVE LIST use it.
// Pure. The rows come from `../move-list.ts`, as in the training room. The words come from content/arcade.json.

import type { ArcadeContext, ArcadeData, InputMode } from '../../arcade/index.ts';
import type { Button } from '../../content/schema.ts';
import type { StepContext } from '../../core/index.ts';
import { inputText, layoutNames, moveList, PAD_NAMES, type ButtonNames, type MoveKind, type MoveRow } from '../move-list.ts';
import { GLYPH_HEIGHT } from './pixel-font.ts';
import { cutText, line, type Line, type PageInfo } from './screen-parts.ts';

/** From one row to the next one, in dots. A list that is too long for the first step gets the second one: one dot between two letters. */
const LIST_STEPS = [9, 8] as const;
/** The most rows that a screen has room for. Proposal, not confirmed by Bruno. */
export const LIST_MOST_ROWS = 20;
/** The place of each column. The bars have one digit. The chain has no bars and no kind, so its text can use their place too. */
const COLUMNS = {
  name: { x: 8, width: 96 }, input: { x: 110, width: 78 }, bars: { x: 194 }, kind: { x: 206, width: 102 }, chain: { x: 110, width: 198 },
} as const;

export interface ListRow {
  readonly name: string;
  readonly input: string;
  /** The meter cost in bars. Empty for a move with no cost. */
  readonly bars: string;
  readonly kind: string;
}

/** Whose moves, for which hands. */
export interface ListFor {
  readonly styleId: string;
  readonly inputMode: InputMode;
  readonly facing: 1 | -1;
}

type Words = ArcadeData['words'];

/** The names of the controller buttons while a controller plays, or else the names of the keys. */
const namesOf = ({ pad, layout }: Pick<PageInfo, 'pad' | 'layout'>): ButtonNames => (pad ? PAD_NAMES : layoutNames(layout));

const fits = (text: string, width: number): boolean => cutText(text, width) === text;

/** The first text that fits. A layout of the player can have long key names. Then the row has the names of the buttons. */
function firstFit(texts: readonly string[], width: number): string {
  return texts.find((text) => fits(text, width)) ?? cutText(texts.at(-1) ?? '', width);
}

/** The easy input in the easy mode, when the move has one. In each other case, the input of the manual mode. */
function inputOf(row: MoveRow, { inputMode, facing }: ListFor, names: ButtonNames, words: Words): string {
  const easy = inputMode === 'easy' ? row.easy : null;
  const run = row.fromRun && !easy ? [words.moves.run] : [];
  /** `group` is the word for three punches or three kicks. */
  const text = (buttonNames: ButtonNames, group?: string): string => {
    const parts = inputText(easy ?? { ...row, fromRun: false }, facing, buttonNames);
    return [...parts.slice(0, -1), ...run, group ?? parts.at(-1)].join(' ');
  };
  const group = easy || typeof row.buttons !== 'string' ? undefined : words.howto[row.buttons];
  return firstFit([text(names), text(words.controls.buttons, group)], COLUMNS.input.width);
}

/** The attack buttons of the ground normals, in the order of the chain. */
function chainButtons(styleId: string, core: StepContext): Button[] {
  return (core.movesByStyle.get(styleId) ?? [])
    .filter((m) => m.group === 'normal' && m.stance === 'ground' && m.chainStep !== null && m.onlyFrom === undefined)
    .toSorted((a, b) => (a.chainStep ?? 0) - (b.chainStep ?? 0))
    .flatMap((m) => m.input.buttons);
}

/** The button that starts the combo of the easy mode, or null for a style with no such combo. */
function comboButton(styleId: string, core: StepContext): Button | null {
  const [first] = core.styleById.get(styleId)?.easy?.ground.auto ?? [];
  return core.movesByStyle.get(styleId)?.find((m) => m.id === first)?.input.buttons[0] ?? null;
}

function chainRow({ styleId, inputMode }: ListFor, names: ButtonNames, core: StepContext, words: Words): ListRow {
  const { chain, combo, comboKey } = words.moves;
  const button = inputMode === 'easy' ? comboButton(styleId, core) : null;
  const all = chainButtons(styleId, core);
  const text = (buttonNames: ButtonNames): string =>
    button ? comboKey.replace('{key}', buttonNames[button]) : all.map((b) => buttonNames[b]).join(' ');
  return { name: button ? combo : chain, input: firstFit([text(names), text(words.controls.buttons)], COLUMNS.chain.width), bars: '', kind: '' };
}

/** The rows of the list: each move but the plain normals, in the order of the input priority, and then the chain. */
export function listRows(who: ListFor, info: Pick<PageInfo, 'pad' | 'layout'>, { core, data: { words } }: ArcadeContext): ListRow[] {
  const names = namesOf(info);
  const kinds: Readonly<Record<MoveKind, string>> = words.moves.kinds;
  const rows = moveList(who.styleId, core).filter((row) => row.group !== 'normal').map((row): ListRow => {
    const kind = kinds[row.kinds[0] ?? 'strike'];
    return {
      name: cutText(row.name.toUpperCase(), COLUMNS.name.width),
      input: inputOf(row, who, names, words),
      bars: row.bars > 0 ? String(row.bars) : '',
      kind: cutText(row.stance === 'air' ? words.moves.air.replace('{kind}', kind) : kind, COLUMNS.kind.width),
    };
  });
  return [...rows, chainRow(who, names, core, words)];
}

/** The lines of the list between `top` and `bottom`, with the largest step that fits. */
export function listLines(rows: readonly ListRow[], top: number, bottom: number): Line[] {
  const step = LIST_STEPS.find((dots) => top + (rows.length - 1) * dots + GLYPH_HEIGHT <= bottom) ?? LIST_STEPS[1];
  return rows.flatMap((row, i) => {
    const at = top + i * step;
    const all = [
      line(`move-${i}`, row.name, at, { x: COLUMNS.name.x, align: 'left' }),
      line(`move-input-${i}`, row.input, at, { x: COLUMNS.input.x, align: 'left', color: 'gold' }),
      line(`move-bars-${i}`, row.bars, at, { x: COLUMNS.bars.x, align: 'left', color: 'orange' }),
      line(`move-kind-${i}`, row.kind, at, { x: COLUMNS.kind.x, align: 'left', color: 'dim' }),
    ];
    return all.filter(({ text }) => text !== '');
  });
}
