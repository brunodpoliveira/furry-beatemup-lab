// The move list of the training room (GDD, section 10), as an HTML panel in the right column of the displays.
// The first part is pure: `panelModel` builds each text. `createMovePanel` puts the model on the page.

import type { MoveGroup } from '../content/schema.ts';
import { PLAYER, type GameState, type StepContext } from '../core/index.ts';
import { FRAME_PANEL } from './hud.ts';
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
  /** True: the list is too long for a line for each title. Then the titles are in a column of their own, at the left of the moves. */
  readonly tight: boolean;
}

// Proposal, not confirmed by Bruno: the place of the panel, and the tight list.
/** The place of the panel in px: its top under the other panels of the column, its two border spaces, and the height of one line. */
const PLACE = { top: 281, border: 16, line: 13 } as const;
/** The height of the picture that the displays must fit, in px. */
const PICTURE_HEIGHT = 720;
/** The top of the panel of the frame data in that picture. */
export const FRAME_TOP = PICTURE_HEIGHT - FRAME_PANEL.bottom - FRAME_PANEL.height;

type Lines = Pick<PanelModel, 'easy' | 'moves' | 'normals' | 'notes' | 'tight'>;

/** The number of lines of the longer one of the two lists. */
function panelLines({ easy, moves, normals, notes, tight }: Lines): number {
  const rows = (sections: readonly PanelSection[]): number => sections.reduce((sum, s) => sum + s.rows.length, 0);
  // In the tight list, only the names of the two input columns have a line.
  const titles = tight ? (easy ? 1 : 0) : moves.length;
  return Math.max(1 + titles + rows(moves) + notes.length, normals.length + rows(normals));
}

/** The bottom of the panel in px, in a picture of 1280 x 720. */
export const panelBottom = (model: Lines): number => PLACE.top + PLACE.border + PLACE.line * panelLines(model);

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
  const lists = {
    easy,
    moves: sectionsOf(moves, easy, player.facing, names),
    normals: sectionsOf(normals, easy, player.facing, names),
    notes: notesOf(moves, player.facing, names),
  };
  return {
    title: `MOVES OF ${fighter.name.toUpperCase()}`,
    hint: view === 'moves' ? '9 normals' : '9 hide',
    ...lists,
    // The mode and the view do not change the form of the list of a style. So a press of a key does not move the rows from side to side.
    tight: panelBottom({ ...lists, normals: [], tight: false }) > FRAME_TOP,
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
#hud .moves { align-self: flex-end; display: flex; gap: 18px; font-size: 11px; line-height: ${PLACE.line}px; }
#hud .moves .list { display: grid; grid-template-columns: repeat(4, auto); column-gap: 10px; align-content: start; }
#hud .moves .list.easy, #hud .moves .list.tight { grid-template-columns: repeat(5, auto); }
#hud .moves .list.easy.tight { grid-template-columns: repeat(6, auto); }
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

/** `easy`: the list has the column of the easy inputs. `tight`: the title of a section is at the left of its first row. */
function addSections(list: HTMLElement, sections: readonly PanelSection[], easy: boolean, tight: boolean): void {
  sections.forEach(({ title, rows }, i) => {
    // The names of the two input columns are on the line of the first title, because a long list has no space for one more line.
    if (easy && i === 0) for (const word of [...(tight ? ['', ''] : [title]), 'EASY', 'MANUAL', '', '']) add(list, 'group', word);
    else if (!tight) add(list, 'wide group', title);
    for (const [place, row] of rows.entries()) {
      if (tight) add(list, 'group', place === 0 ? title : '');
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
      if (model.normals.length > 0) addSections(add(box, 'list'), model.normals, false, false);
      const list = add(box, `list${model.easy ? ' easy' : ''}${model.tight ? ' tight' : ''}`);
      const head = add(list, 'wide head');
      add(head, '', model.title, 'span');
      add(head, '', model.hint, 'span');
      addSections(list, model.moves, model.easy, model.tight);
      for (const note of model.notes) add(list, 'wide note', note);
    },
  };
}
