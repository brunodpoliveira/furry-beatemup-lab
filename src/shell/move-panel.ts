// The move list of the training room (GDD, section 10), as an HTML panel in the right column of the displays.
// The first part is pure: `panelModel` builds each text. `createMovePanel` puts the model on the page.

import type { MoveGroup } from '../content/schema.ts';
import { PLAYER, type GameState, type StepContext } from '../core/index.ts';
import { inputText, moveList, type ButtonNames, type MoveKind, type MoveRow } from './move-list.ts';

// --- the model (pure) -------------------------------------------------------------------------------------------

/** moves: each move but the normals. all: the normals too. none: no panel. */
export type PanelView = 'moves' | 'all' | 'none';

const NEXT_VIEW: Readonly<Record<PanelView, PanelView>> = { moves: 'all', all: 'none', none: 'moves' };

export const nextView = (view: PanelView): PanelView => NEXT_VIEW[view];

/** The widest text of each column, in letters. */
export const COLUMN_LETTERS = { name: 16, easy: 6, input: 13, kind: 17 } as const;
/** The number of kinds that one row shows. */
const KINDS_SHOWN = 2;

const GROUP_WORDS: Readonly<Record<MoveGroup, string>> = {
  hyper: 'HYPER', special: 'SPECIAL', throw: 'THROW', command: 'COMMAND', normal: 'NORMAL',
};

const KIND_WORDS: Readonly<Record<MoveKind, string>> = {
  devour: 'DEVOUR', throw: 'THROW', 'air-grab': 'AIR GRAB', grab: 'GRAB', 'rush-grab': 'GRAB', beam: 'BEAM', shot: 'SHOT',
  warp: 'WARP', flight: 'FLIGHT', borrow: 'BORROW', buff: 'BUFF', drain: 'DRAIN', armor: 'ARMOR', rush: 'RUSH',
  launcher: 'LAUNCHER', strike: 'STRIKE', beatdown: 'BEATDOWN', martial: 'MARTIAL',
};

export interface PanelRow {
  readonly name: string;
  /** The easy input. Empty for a move with none, and for each move in the manual mode. */
  readonly easy: string;
  readonly input: string;
  /** The meter cost in bars. Empty for a move with no cost. */
  readonly bars: string;
  readonly kind: string;
}

export interface PanelSection {
  readonly title: string;
  readonly rows: readonly PanelRow[];
}

export interface PanelModel {
  readonly title: string;
  /** What the next press of the key 9 does. */
  readonly hint: string;
  /** True: the player is in the easy mode, so the moves have the column of the easy inputs. */
  readonly easy: boolean;
  readonly moves: readonly PanelSection[];
  /** Empty when the view has no normals. */
  readonly normals: readonly PanelSection[];
  /** What the signs of the inputs mean. It has only the signs of this list. */
  readonly notes: readonly string[];
}

/** One section for each group. The moves in the air have their own section. */
function sectionsOf(rows: readonly MoveRow[], easy: boolean, facing: 1 | -1, names: ButtonNames): PanelSection[] {
  const sections = new Map<string, PanelRow[]>();
  for (const row of rows) {
    const title = `${GROUP_WORDS[row.group]}${row.stance === 'air' ? ' IN THE AIR' : ''}`;
    const list = sections.get(title) ?? [];
    sections.set(title, list);
    list.push({
      name: row.name.toUpperCase(),
      easy: easy && row.easy ? inputText(row.easy, facing, names).join(' ') : '',
      input: inputText(row, facing, names).join(' '),
      bars: row.bars > 0 ? String(row.bars) : '',
      kind: row.kinds.slice(0, KINDS_SHOWN).map((kind) => KIND_WORDS[kind]).join(', '),
    });
  }
  return [...sections].map(([title, list]) => ({ title, rows: list }));
}

function notesOf(rows: readonly MoveRow[], facing: 1 | -1, names: ButtonNames): string[] {
  const three = (['punch', 'kick'] as const).find((b) => rows.some((r) => r.buttons === b));
  const together = rows.find((r) => typeof r.buttons !== 'string' && r.buttons.length > 1);
  const buttons = (row: Pick<MoveRow, 'buttons'>): string => inputText({ ...row, motion: 'none', fromRun: false }, facing, names).join('');
  const signs = [
    ...(three ? [`${buttons({ buttons: three })} one of them`] : []),
    ...(together ? [`${buttons(together)} together`] : []),
  ];
  const motions = [
    ...(rows.some((r) => r.motion === 'charge') ? [`(${facing === 1 ? '←' : '→'}) hold it first`] : []),
    ...(rows.some((r) => r.motion === 'full') ? ['360 one full turn of the stick'] : []),
    ...(rows.some((r) => r.fromRun) ? [`RUN tap ${facing === 1 ? '→' : '←'} two times and hold it`] : []),
  ];
  return [signs, motions].filter((line) => line.length > 0).map((line) => line.join('   '));
}

/** The panel for the fighter of the player, or null when it does not show. */
export function panelModel(view: PanelView, state: GameState, ctx: StepContext, names: ButtonNames): PanelModel | null {
  const player = state.fighters[PLAYER];
  const fighter = player && ctx.fighterById.get(player.fighterId);
  if (view === 'none' || !player || !fighter) return null;
  const easy = player.inputMode === 'easy';
  const rows = moveList(fighter.styleId, ctx);
  const moves = rows.filter((r) => r.group !== 'normal');
  const normals = view === 'all' ? rows.filter((r) => r.group === 'normal') : [];
  return {
    title: `MOVES OF ${fighter.name.toUpperCase()}`,
    hint: view === 'moves' ? '9 normals' : '9 hide',
    easy,
    moves: sectionsOf(moves, easy, player.facing, names),
    normals: sectionsOf(normals, easy, player.facing, names),
    notes: notesOf(moves, player.facing, names),
  };
}

// --- the page ---------------------------------------------------------------------------------------------------

export interface MovePanel {
  /** Goes to the next view: the moves, the moves with the normals, no panel. */
  next(): void;
  draw(state: GameState, names: ButtonNames): void;
}

// The panel is wider than its column, so it grows to the left. The normals are on the left of the moves, because the
// space under the moves belongs to the frame data.
const CSS = `
#hud .moves { align-self: flex-end; display: flex; gap: 18px; font-size: 11px; line-height: 13px; }
#hud .moves .list { display: grid; grid-template-columns: repeat(4, auto); column-gap: 10px; align-content: start; }
#hud .moves .list.easy { grid-template-columns: repeat(5, auto); }
#hud .moves .wide { grid-column: 1 / -1; }
#hud .moves .head { display: flex; justify-content: space-between; color: #e8eaf0; }
#hud .moves .group, #hud .moves .note { color: #9aa2b4; }
#hud .moves .input, #hud .moves .chord { color: #ffd257; }
#hud .moves .list.easy .input { color: #e8eaf0; }
`;

function add(parent: HTMLElement, className: string, text = '', tag = 'div'): HTMLElement {
  const el = document.createElement(tag);
  el.className = className;
  el.textContent = text;
  parent.appendChild(el);
  return el;
}

/** `easy`: the list has the column of the easy inputs. */
function addSections(list: HTMLElement, sections: readonly PanelSection[], easy: boolean): void {
  sections.forEach(({ title, rows }, i) => {
    // The names of the two input columns are on the line of the first title, because a long list has no space for one more line.
    if (easy && i === 0) for (const word of [title, 'EASY', 'MANUAL', '', '']) add(list, 'group', word);
    else add(list, 'wide group', title);
    for (const row of rows) {
      add(list, '', row.name);
      if (easy) add(list, 'chord', row.easy);
      add(list, 'input', row.input);
      add(list, '', row.bars === '' ? '' : `${row.bars} BAR${row.bars === '1' ? '' : 'S'}`);
      add(list, '', row.kind);
    }
  });
}

/** `root` is the element of the displays. The panel goes under the last panel of its right column. */
export function createMovePanel(root: HTMLElement, ctx: StepContext): MovePanel {
  add(root, '', CSS, 'style');
  const box = add(root.querySelector<HTMLElement>('.right') ?? root, 'panel moves');
  let view: PanelView = 'moves';
  /** What the page shows now. The panel changes only with one of these values. */
  let shown = '';

  return {
    next() {
      view = nextView(view);
    },
    draw(state, names) {
      const player = state.fighters[PLAYER];
      const now = [view, player?.fighterId, player?.facing, player?.inputMode, ...Object.values(names)].join('|');
      if (now === shown) return;
      shown = now;
      const model = panelModel(view, state, ctx, names);
      box.replaceChildren();
      box.style.display = model ? '' : 'none';
      if (!model) return;
      if (model.normals.length > 0) addSections(add(box, 'list'), model.normals, false);
      const list = add(box, model.easy ? 'list easy' : 'list');
      const head = add(list, 'wide head');
      add(head, '', model.title, 'span');
      add(head, '', model.hint, 'span');
      addSections(list, model.moves, model.easy);
      for (const note of model.notes) add(list, 'wide note', note);
    },
  };
}
