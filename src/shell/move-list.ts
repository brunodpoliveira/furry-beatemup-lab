// The move list of a style: one row for each family of moves. Pure: no DOM and no clock.
// A family is the moves with one name, for example the light, the medium and the heavy fox fire.
// The rows come from the content only. A page has its own words for the groups and the kinds (`move-panel.ts`).

import { BUTTONS, EASY_SLOTS, type Button, type EasySlot, type Motion, type Move, type MoveGroup } from '../content/schema.ts';
import type { StepContext } from '../core/index.ts';
import { keyNames, padButtonName, type KeyLayout } from './input.ts';

/** What a player calls the move. `beatdown` and `martial` are only for a hyper. */
export type MoveKind =
  | 'devour' | 'throw' | 'air-grab' | 'grab' | 'rush-grab' | 'beam' | 'shot' | 'warp' | 'flight' | 'borrow' | 'buff'
  | 'drain' | 'armor' | 'rush' | 'launcher' | 'strike'
  | 'beatdown' | 'martial';

/** The input of a move in the easy mode: a stick direction with a chord, which is two buttons together. */
export interface EasyInput {
  readonly slot: EasySlot;
  readonly chord: 'special' | 'special2' | 'hyper';
  readonly buttons: readonly Button[];
}

export interface MoveRow {
  readonly name: string;
  /** The group in the input priority. A normal from a run is in `command`, as in the core. */
  readonly group: MoveGroup;
  readonly stance: Move['stance'];
  readonly motion: Motion;
  /** `punch` or `kick`: each of the three buttons gives one strength of the move. A list: all these buttons together. */
  readonly buttons: 'punch' | 'kick' | readonly Button[];
  /** True: the move starts only from a run. */
  readonly fromRun: boolean;
  /** The name of the form that a follow move needs, in capitals. Null: the move needs no form. */
  readonly form: string | null;
  /** The meter cost in bars. */
  readonly bars: number;
  /** Each kind that fits. The most important one is first. */
  readonly kinds: readonly MoveKind[];
  /** Null: the easy table of the style does not name the family. */
  readonly easy: EasyInput | null;
}

const PUNCHES: readonly Button[] = ['lp', 'mp', 'hp'];
const KICKS: readonly Button[] = ['lk', 'mk', 'hk'];

function groupOf(move: Move): MoveGroup {
  return move.onlyFrom && move.group === 'normal' ? 'command' : move.group;
}

/** The kinds that say how the move touches its target. The word of a hyper takes their place. */
const CONTACT_KINDS: ReadonlySet<MoveKind> = new Set(['throw', 'air-grab', 'grab', 'beam', 'shot', 'rush']);

/** The kinds of a family, from the data tags of its moves. One strength with a tag is enough. */
export function kindsOf(family: readonly Move[]): MoveKind[] {
  const has = (test: (m: Move) => boolean): boolean => family.some(test);
  const table: readonly (readonly [MoveKind, boolean])[] = [
    ['devour', has((m) => m.grab?.hide === true)],
    ['throw', has((m) => m.group === 'throw')],
    ['air-grab', has((m) => m.type === 'grab' && m.grab?.targets === 'air')],
    ['grab', has((m) => m.type === 'grab' && m.group !== 'throw' && m.grab?.targets !== 'air')],
    ['rush-grab', has((m) => m.hits.some((h) => h.grabs === true))],
    ['beam', has((m) => m.type === 'beam')],
    ['shot', has((m) => m.type === 'projectile')],
    ['warp', has((m) => m.warp !== undefined)],
    ['flight', has((m) => m.buff?.flight !== undefined)],
    ['borrow', has((m) => m.buff?.borrow !== undefined)],
    ['buff', has((m) => m.buff !== undefined && !m.buff.flight && !m.buff.borrow)],
    ['drain', has((m) => m.drain !== undefined)],
    ['armor', has((m) => m.armor !== undefined)],
    ['rush', has((m) => m.type === 'rush')],
    ['launcher', has((m) => m.hits.some((h) => h.launch !== null) && m.cancels.some((c) => c.into === 'jump'))],
  ];
  const kinds = table.filter(([, fits]) => fits).map(([kind]) => kind);
  const [first] = family;
  // The type does not tell the kind of a hyper: a ball that rolls has the type "beam", and it is a martial hyper.
  if (first?.group === 'hyper') return [first.hyperKind ?? 'martial', ...kinds.filter((kind) => !CONTACT_KINDS.has(kind))];
  return kinds.length > 0 ? kinds : ['strike'];
}

function buttonsOf(family: readonly Move[]): MoveRow['buttons'] {
  const each = (buttons: readonly Button[]): boolean => family.length === buttons.length
    && buttons.every((b) => family.some((m) => m.input.buttons.length === 1 && m.input.buttons[0] === b));
  if (each(PUNCHES)) return 'punch';
  if (each(KICKS)) return 'kick';
  return family[0]?.input.buttons ?? [];
}

/** The easy input of each move that the table of the style names, by the id of the move. */
function easyInputs(styleId: string, ctx: StepContext): ReadonlyMap<string, EasyInput> {
  const table = ctx.styleById.get(styleId)?.easy;
  const inputs = new Map<string, EasyInput>();
  for (const part of table ? [table.ground, table.air] : []) {
    for (const chord of ['special', 'special2', 'hyper'] as const) {
      for (const slot of EASY_SLOTS) {
        const id = part[chord]?.[slot];
        // The first slot counts for a move that has two.
        if (id !== undefined && !inputs.has(id)) inputs.set(id, { slot, chord, buttons: ctx.content.rules.easy[chord] });
      }
    }
  }
  return inputs;
}

/** The rows of one style, in the order of the input priority. */
export function moveList(styleId: string, ctx: StepContext): MoveRow[] {
  const forms = new Map((ctx.styleById.get(styleId)?.forms ?? []).map(({ id, name }) => [id, name.toUpperCase()]));
  const families = new Map<string, Move[]>();
  for (const move of ctx.movesByStyle.get(styleId) ?? []) {
    // A part of a series gets no row: only a link starts it.
    if (move.onlyFrom === 'link') continue;
    const key = [move.name, move.group, move.stance, move.input.motion, move.onlyFrom ?? '', move.form?.needs ?? ''].join('|');
    const family = families.get(key);
    if (family) family.push(move);
    else families.set(key, [move]);
  }
  const easy = easyInputs(styleId, ctx);
  return [...families.values()].flatMap((family) => {
    const [first] = family;
    return first ? [{
      name: first.name, group: groupOf(first), stance: first.stance, motion: first.input.motion, buttons: buttonsOf(family),
      fromRun: first.onlyFrom === 'run', form: forms.get(first.form?.needs ?? '') ?? null,
      bars: first.meterCost / ctx.content.rules.meter.barPoints, kinds: kindsOf(family),
      easy: family.map((m) => easy.get(m.id)).find((input) => input !== undefined) ?? null,
    }] : [];
  });
}

// --- the input as text ------------------------------------------------------------------------------------------

/** The name of each button on the device of the player. */
export type ButtonNames = Readonly<Record<Button, string>>;

const namesFrom = (nameOf: (button: Button) => string): ButtonNames =>
  Object.fromEntries(BUTTONS.map((b) => [b, nameOf(b)])) as Record<Button, string>;

export const layoutNames = (layout: KeyLayout): ButtonNames => namesFrom((b) => keyNames(layout, b));

export const PAD_NAMES: ButtonNames = namesFrom(padButtonName);

/** The motions of a fighter that looks to the right. The brackets mean a hold. */
const MOTION_TEXT: Readonly<Record<Motion, string>> = {
  none: '', forward: '→', qcf: '↓↘→', qcb: '↓↙←', rise: '→↓↘', 'qcf-qcf': '↓↘→↓↘→', charge: '(←)→', full: '360',
};

/** The slot `side` is each of the two sides. The text shows the side of the facing. */
const SLOT_TEXT: Readonly<Record<EasySlot, string>> = { neutral: '', side: '→', up: '↑', down: '↓' };

const MIRROR: Readonly<Record<string, string>> = { '→': '←', '←': '→', '↘': '↙', '↙': '↘' };

/** The parts of the input: the motion or the direction, the word RUN or the name of the form, then the buttons. `/` means one of them, `+` means all of them. */
export function inputText(
  row: (Pick<MoveRow, 'motion' | 'buttons' | 'fromRun'> & Partial<Pick<MoveRow, 'form'>>) | Pick<EasyInput, 'slot' | 'buttons'>, facing: 1 | -1, names: ButtonNames,
): string[] {
  const right = 'slot' in row ? SLOT_TEXT[row.slot] : MOTION_TEXT[row.motion];
  const motion = facing === 1 ? right : [...right].map((c) => MIRROR[c] ?? c).join('');
  const buttons = row.buttons === 'punch' ? PUNCHES.map((b) => names[b]).join('/')
    : row.buttons === 'kick' ? KICKS.map((b) => names[b]).join('/')
      : row.buttons.map((b) => names[b]).join('+');
  return [motion, 'fromRun' in row && row.fromRun ? 'RUN' : '', ('form' in row && row.form) || '', buttons].filter((part) => part !== '');
}
