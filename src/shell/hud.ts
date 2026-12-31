// The training displays of GDD section 10, as HTML panels over the 3D view.
// The first part is pure: `noteHud` keeps what the events tell, and `hudModel` builds the text and the numbers.
// `createHud` puts the model on the page. Nothing here writes the core state.

import type { Button, Motion, Move } from '../content/schema.ts';
import {
  BUTTON_ORDER, currentMove, DUMMY, flightOf, isLow, massStep, planeOf, PLAYER,
  type DummyMode, type FighterState, type FighterStatus, type GameEvent, type GameState, type InputMode, type InputSample, type StepContext,
  type TrainingState,
} from '../core/index.ts';
import { KEYMAP, keyNames, type KeyLayout } from './input.ts';
import type { SpeedStatus } from './speed.ts';

// --- the model (pure) -------------------------------------------------------------------------------------------

/** The number of entries in the input history display. */
export const HISTORY_ROWS = 20;
/** A longer hold shows as this number. */
export const MAX_HELD = 999;
// Proposal, not confirmed by Bruno: the answer to a hyper that does not start, because the meter is too low.
/** The meter bar has its warning colors for this many ticks. */
export const METER_FLASH_TICKS = 20;
/** The text stays longer than the flash, because a player needs time to read it. */
export const METER_TEXT_TICKS = 90;
/** The row of the mass shows `SIZE UP` or `SIZE DOWN` for this many ticks. Proposal, not confirmed by Bruno. */
export const SIZE_WORD_TICKS = 60;

export type Contact = 'hit' | 'guard' | 'grab';
/** air: a move that ends on landing is past its active frames and did not land yet. */
export type Phase = 'startup' | 'active' | 'air' | 'recovery';

/** What the events told about the last move of the player. */
export interface MoveRecord {
  readonly moveId: string;
  /** The last frame that played. */
  readonly frame: number;
  /** The tick when the move ended, or null while it plays. */
  readonly endedTick: number | null;
  /** The first recovery frame, from `move_recovery`, or null before it. */
  readonly recoveryFrom: number | null;
  /** The last contact, also of a projectile that hits after the move ended. */
  readonly contact: Contact | null;
  readonly advantage: number | null;
  /** The frames of this move with a contact. */
  readonly marks: readonly { readonly frame: number; readonly contact: Contact }[];
  /** True: the move took its fighter to a new place with a warp. */
  readonly warped?: boolean;
}

/** What the parser accepted last. `input` is the motion with the buttons, `name` is the move or the dash. */
export interface Accepted {
  readonly input: string;
  readonly name: string;
}

/** The part of the display that the state does not hold. */
export interface HudMemory {
  readonly last: MoveRecord | null;
  /** The totals of the last combo that ended. */
  readonly ended: { readonly hits: number; readonly damage: number } | null;
  readonly accepted: Accepted | null;
  /** The plane where the last plane change of each fighter started. The state has only the plane where the change ends. */
  readonly changeFrom: Readonly<Record<number, number>>;
  /** The last hyper of the player that did not start, because the meter was too low: the first tick that shows it, and the cost in points. */
  readonly meterShort: { readonly tick: number; readonly cost: number } | null;
  /** The last change of the step of the mass of each fighter: the first tick that shows it, and its way. */
  readonly sizeChange: Readonly<Record<number, { readonly tick: number; readonly up: boolean }>>;
}

export const EMPTY_MEMORY: HudMemory = { last: null, ended: null, accepted: null, changeFrom: {}, meterShort: null, sizeChange: {} };

export interface FrameCell {
  readonly phase: Phase;
  /** False: the move did not reach this frame yet, or a cancel cut it. */
  readonly played: boolean;
  readonly mark: Contact | null;
}

/** What the buff and the move of now give to a fighter. */
export interface FighterNow {
  /** The status as text. A dash in the air, a flight and the crouch guard have no status of their own in the core, so they have a name here. */
  readonly doing: string;
  /** The timed buff with its ticks left. `kind` is `flight` or `borrow` for these two, and `buff` for each other one. */
  readonly buff: { readonly kind: 'buff' | 'flight' | 'borrow'; readonly name: string; readonly ticksLeft: number } | null;
  /** The style that lends its moves, and the name of the lent move. */
  readonly borrow: { readonly style: string; readonly move: string } | null;
  /** The hits that the armor of the move of now can still take. Null: the move has no armor, or its armor frames are over. */
  readonly armor: { readonly left: number; readonly hits: number } | null;
}

/** The mass of a fighter. The word `size` on the page is the step. Proposal, not confirmed by Bruno. */
export interface MassNow {
  readonly points: number;
  readonly max: number;
  /** The step of now, from 1. */
  readonly step: number;
  /** The least points of each step. */
  readonly from: readonly number[];
  /** The way of a change of the step, for a short time after it. */
  readonly change: 'up' | 'down' | null;
}

/** free: this flow can still start the form. used: this flow had it. on: the fighter is in it now. */
export type FormState = 'free' | 'used' | 'on';

/** The forms of a style. Proposal, not confirmed by Bruno. */
export interface FormsNow {
  /** One mark for each form, in the order of the style. */
  readonly marks: readonly { readonly name: string; readonly state: FormState }[];
  /** The form that is on, with the ticks left and the part of its time that is left, from 0 to 1. Null: no form is on. */
  readonly now: {
    readonly name: string;
    readonly ticksLeft: number;
    readonly part: number;
    /** The follow moves of the form, in the order of the style. */
    readonly moves: readonly { readonly buttons: string; readonly name: string }[];
  } | null;
}

export interface HudModel {
  readonly player: {
    /** The name of the fighter. */
    readonly name: string;
    readonly now: FighterNow;
    /** The plane as one word. In a plane change: the two words with an arrow between them. */
    readonly plane: string;
    readonly status: FighterStatus;
    /** The word of the input mode. */
    readonly inputMode: string;
    readonly meter: number;
    readonly fullBars: number;
    /** The fill of each bar, from 0 to 1. */
    readonly bars: readonly number[];
    /** True: the meter bar flashes, because a hyper needs more meter. */
    readonly meterFlash: boolean;
    /** What that hyper needs, or null. */
    readonly meterNeeds: string | null;
    /** Null: the fighter has no mass data. */
    readonly mass: MassNow | null;
    /** Null: the style of the fighter has no forms. */
    readonly forms: FormsNow | null;
  };
  readonly dummy: {
    readonly name: string;
    readonly now: FighterNow;
    /** As for the player. */
    readonly plane: string;
    readonly status: FighterStatus;
    readonly health: number;
    readonly healthMax: number;
    readonly mode: string;
    /** The setting `dummyHeight`. */
    readonly height: string;
    readonly meterMode: string;
    /** As for the player. */
    readonly mass: MassNow | null;
  };
  /** The newest entry is first. */
  readonly inputs: readonly { readonly held: number; readonly arrow: string; readonly buttons: string }[];
  readonly frames: {
    readonly name: string;
    readonly startup: number;
    readonly active: number;
    readonly recovery: number;
    readonly result: string;
    readonly cells: readonly FrameCell[];
  } | null;
  readonly combo: {
    /** live: a combo runs. ended: the totals of the last combo. none: no combo yet. */
    readonly kind: 'live' | 'ended' | 'none';
    readonly hits: number;
    readonly damage: number;
    /** The damage scale of the next hit that is not of a hyper. All hits of one hyper use one scale, and it can be another one. */
    readonly nextScalePercent: number;
  };
  readonly accepted: Accepted | null;
}

const ARROWS: Readonly<Record<string, string>> = {
  '0,0': '·', '1,0': '→', '-1,0': '←', '0,-1': '↑', '0,1': '↓', '1,-1': '↗', '1,1': '↘', '-1,-1': '↖', '-1,1': '↙',
};

/** The button names of GDD section 4. */
const BUTTON_NAMES: Readonly<Record<Button, string>> = {
  lp: 'LP', mp: 'MP', hp: 'HP', lk: 'LK', mk: 'MK', hk: 'HK', jump: 'JMP', guard: 'GRD',
  'plane-back': 'PLB', 'plane-front': 'PLF',
};

const MOTION_NAMES: Readonly<Record<Motion, string>> = {
  none: '', forward: 'forward', qcf: 'quarter circle forward', qcb: 'quarter circle back', rise: 'rising motion',
  'qcf-qcf': 'double quarter circle forward', charge: 'charge back, forward', full: 'full circle',
};

const DUMMY_MODE_NAMES: Readonly<Record<DummyMode, string>> = {
  stand: 'stand', jump: 'jump', 'guard-all': 'guard all', 'guard-after-first': 'guard after hit 1',
};

/** The words of the planes 0, 1 and 2. */
const PLANE_NAMES: readonly string[] = ['back', 'middle', 'front'];

const INPUT_MODE_NAMES: Readonly<Record<InputMode, string>> = { manual: 'MANUAL', easy: 'EASY' };

const buttonNames = (buttons: readonly Button[]): string => buttons.map((b) => BUTTON_NAMES[b]).join('+');

/** `easy` is the value of `move_started`: the chord that started the move, or undefined for a manual start. */
function inputName(move: Move, easy: unknown, ctx: StepContext): string {
  if (easy === 'special' || easy === 'special2' || easy === 'hyper') return `easy ${buttonNames(ctx.content.rules.easy[easy])}`;
  const buttons = buttonNames(move.input.buttons);
  const motion = MOTION_NAMES[move.input.motion];
  return motion ? `${motion} + ${buttons}` : buttons;
}

/** Takes the events of one tick. `state` is the state after that tick. */
export function noteHud(memory: HudMemory, events: readonly GameEvent[], state: GameState, ctx: StepContext): HudMemory {
  let { last, ended, accepted, changeFrom, meterShort, sizeChange } = memory;
  let contact: Contact | null = null; // The contact of the last move on this tick.

  const touch = (e: GameEvent, kind: Contact): void => {
    // A projectile can hit during a later move. That hit is not a result of the later move.
    if (e.detail.attacker !== PLAYER || !last || e.detail.moveId !== last.moveId) return;
    last = { ...last, contact: kind, advantage: typeof e.detail.advantage === 'number' ? e.detail.advantage : null };
    // A projectile that hits after the end of its move has no frame to mark.
    if (last.endedTick === null || last.endedTick === e.time) contact = kind;
  };

  for (const e of events) {
    const d = e.detail;
    switch (e.name) {
      case 'move_started': {
        const move = ctx.moveById.get(String(d.moveId));
        if (d.fighter !== PLAYER || !move) break;
        last = { moveId: move.id, frame: 0, endedTick: null, recoveryFrom: null, contact: null, advantage: null, marks: [] };
        accepted = { input: inputName(move, d.easy, ctx), name: move.name };
        if (move.group === 'hyper') meterShort = null;
        break;
      }
      case 'meter_short':
        if (d.fighter === PLAYER) meterShort = { tick: state.tick, cost: Number(d.cost) };
        break;
      case 'dash_started':
        if (d.fighter !== PLAYER) break;
        accepted = d.back === true
          ? { input: 'GRD + double tap back', name: d.air === true ? 'Air back dash' : 'Back dash' }
          : { input: 'double tap forward', name: d.air === true ? 'Air dash' : 'Dash' };
        break;
      case 'plane_change_started':
        changeFrom = { ...changeFrom, [Number(d.fighter)]: Number(d.from) };
        break;
      case 'mass_changed': {
        const steps = Number(d.stepTo) - Number(d.stepFrom);
        if (steps !== 0) sizeChange = { ...sizeChange, [Number(d.fighter)]: { tick: state.tick, up: steps > 0 } };
        break;
      }
      case 'warped':
        if (d.fighter === PLAYER && last && last.moveId === d.moveId) last = { ...last, warped: true };
        break;
      case 'move_recovery':
        if (d.fighter === PLAYER && last) last = { ...last, recoveryFrom: Number(d.frame) };
        break;
      case 'move_ended':
        if (d.fighter === PLAYER && last) last = { ...last, frame: Number(d.frames), endedTick: e.time };
        break;
      case 'hit':
        touch(e, 'hit');
        break;
      case 'guarded':
        touch(e, 'guard');
        break;
      case 'grab_connected':
        touch(e, 'grab');
        break;
      case 'combo_ended':
        if (d.target === DUMMY) ended = { hits: Number(d.hits), damage: Number(d.damage) };
        break;
      case 'training_reset':
        // The reset command stops a move and a combo with no `move_ended` and no `combo_ended`.
        if (d.cause !== 'command') break;
        ended = null;
        meterShort = null;
        sizeChange = {};
        if (last && last.endedTick === null) last = { ...last, endedTick: e.time };
        break;
      case 'fighter_changed':
        // The frame data and the motion belong to the fighter that is gone.
        if (d.fighter !== PLAYER) break;
        last = null;
        accepted = null;
        meterShort = null;
        break;
      default:
    }
  }

  const playing = state.fighters[PLAYER]?.move;
  if (last && last.endedTick === null && playing?.moveId === last.moveId) last = { ...last, frame: playing.frame };
  if (last && contact) last = { ...last, marks: [...last.marks, { frame: last.frame, contact }] };
  return { last, ended, accepted, changeFrom, meterShort, sizeChange };
}

/** One cell for each frame of the move. A move that ends on landing gets its landing frame from the play. */
export function frameCells(move: Move, record: MoveRecord): FrameCell[] {
  const planned = move.startup + move.active;
  const airborne = move.endsOnLanding ? Math.max(planned, record.frame) : planned;
  const before = record.recoveryFrom === null ? airborne : record.recoveryFrom - 1;
  const phaseOf = (frame: number): Phase => {
    if (frame > before) return 'recovery';
    if (frame <= move.startup) return 'startup';
    return frame <= planned ? 'active' : 'air';
  };
  return Array.from({ length: before + move.recovery }, (_, i) => ({
    phase: phaseOf(i + 1),
    played: i + 1 <= record.frame,
    mark: record.marks.find((m) => m.frame === i + 1)?.contact ?? null,
  }));
}

function resultText({ contact, advantage, warped }: MoveRecord): string {
  if (contact === null) return warped ? 'warp' : 'no hit';
  if (contact === 'grab') return 'grab';
  const name = contact === 'hit' ? 'on hit' : 'on guard';
  return advantage === null ? `${name}: no advantage value` : `${name}: ${advantage > 0 ? '+' : ''}${advantage}`;
}

function inputRows(history: readonly InputSample[], tick: number): HudModel['inputs'] {
  const rows = history.map((s, i) => ({
    held: Math.min((history[i + 1]?.tick ?? tick) - s.tick, MAX_HELD),
    arrow: ARROWS[`${s.x},${s.z}`] ?? '?',
    buttons: BUTTON_ORDER.filter((_, bit) => (s.buttons & (1 << bit)) !== 0).map((b) => BUTTON_NAMES[b]).join('+'),
  }));
  return rows.slice(-HISTORY_ROWS).reverse();
}

/** The name of what a fighter does. The word `low guard` is a proposal, not confirmed by Bruno (the rule S32 of the planes design). */
function doingNow(f: FighterState, flight: boolean): string {
  if (f.airDashTicks > 0) return 'air dash';
  if (flight && f.status === 'air') return 'flight';
  return f.status === 'guard' && isLow(f) ? 'low guard' : f.status;
}

/** The buff, the borrow and the armor of a fighter now. */
export function fighterNow(f: FighterState, ctx: StepContext): FighterNow {
  const giver = f.buff ? ctx.content.moves[f.buff.move] : undefined;
  const flight = flightOf(f, ctx) !== undefined;
  const lender = f.buff && f.buff.style >= 0 ? ctx.content.styles[f.buff.style] : undefined;
  const slot = giver?.buff?.borrow?.slot;
  const lent = lender && slot !== undefined ? ctx.moveById.get(lender.lends?.[slot] ?? '') : undefined;
  const armor = currentMove(f, ctx)?.armor;
  return {
    doing: doingNow(f, flight),
    buff: f.buff && giver ? { kind: flight ? 'flight' : lender ? 'borrow' : 'buff', name: giver.name, ticksLeft: f.buff.ticksLeft } : null,
    borrow: lender && lent ? { style: lender.name, move: lent.name } : null,
    armor: armor && f.move && f.move.frame <= armor.toFrame ? { left: f.move.armorLeft, hits: armor.hits } : null,
  };
}

/** The lines of the panel of a fighter under its status. A fighter with no buff and no armor has none. */
export function nowLines({ buff, borrow, armor }: FighterNow): string[] {
  const time = `${buff?.ticksLeft ?? 0} ticks left`;
  return [
    ...(buff?.kind === 'buff' ? [`buff ${buff.name}`, `  ${time}`] : []),
    ...(buff?.kind === 'flight' ? [`flight ${time}`] : []),
    ...(borrow ? [`borrows ${borrow.style}`, `  ${borrow.move}`, `  ${time}`] : []),
    ...(armor ? [`armor ${armor.left} / ${armor.hits} hits left`] : []),
  ];
}

/** The plane of a fighter as a word, or `middle → back` in each tick of a plane change. Proposal, not confirmed by Bruno. */
function planeText(f: FighterState, { changeFrom }: HudMemory, ctx: StepContext): string {
  const word = (plane: number): string => PLANE_NAMES[plane] ?? '?';
  const from = changeFrom[f.id];
  if (f.status !== 'plane' || f.planeTo < 0 || from === undefined) return word(planeOf(f.pos.z, ctx));
  return `${word(from)} → ${word(f.planeTo)}`;
}

/** The points, the maximum and the steps of a fighter with mass data. */
function massNow(f: FighterState, { sizeChange }: HudMemory, tick: number, ctx: StepContext): MassNow | null {
  const mass = ctx.fighterById.get(f.fighterId)?.mass;
  if (!mass) return null;
  const last = sizeChange[f.id];
  return {
    points: f.mass, max: mass.max, step: massStep(f, ctx), from: mass.steps.map((s) => s.from),
    change: last && tick - last.tick < SIZE_WORD_TICKS ? (last.up ? 'up' : 'down') : null,
  };
}

/** The text of the row of the mass. */
export function massLine({ points, max, step, from, change }: MassNow): string {
  const size = change === null ? `size ${step} of ${from.length}` : change === 'up' ? 'SIZE UP' : 'SIZE DOWN';
  return `mass ${points} / ${max}   ${size}`;
}

/** One pip for each point of the maximum. `full`: the fighter has this point. `starts`: a step starts with this point, so a line is before it. */
export function massPips({ points, max, from }: Pick<MassNow, 'points' | 'max' | 'from'>): { readonly full: boolean; readonly starts: boolean }[] {
  return Array.from({ length: max }, (_, i) => ({ full: i < points, starts: from.includes(i + 1) }));
}

/** The marks of the forms, and the form that is on. The core keeps the used forms until the next flow starts, so the marks stay too. */
export function formsNow(f: FighterState, ctx: StepContext): FormsNow | null {
  const styleId = ctx.fighterById.get(f.fighterId)?.styleId ?? '';
  const style = ctx.styleById.get(styleId);
  const forms = style?.forms ?? [];
  if (!style || forms.length === 0) return null;
  const on = forms[f.form];
  return {
    marks: forms.map(({ name }, i) => ({ name, state: i === f.form ? 'on' : (f.formsUsed & (1 << i)) !== 0 ? 'used' : 'free' })),
    now: on ? {
      name: on.name, ticksLeft: f.formTicks, part: Math.min(f.formTicks / on.ticks, 1),
      moves: style.moves.flatMap((id) => {
        const move = ctx.moveById.get(id);
        return move?.form?.needs === on.id ? [{ buttons: buttonNames(move.input.buttons), name: move.name }] : [];
      }),
    } : null,
  };
}

/** The text beside the marks of the forms. */
export const formLine = ({ now }: FormsNow): string => (now ? `${now.name} ${now.ticksLeft}` : 'no form');

/**
 * The damage scale of a hit that is not of a hyper, after this number of hits. It is the rule `scaleAfter` of `src/core/hits.ts`.
 * `combo.scalePermille` is the scale of the next hyper: the hits of a hyper do not change it, so it is too high after a hyper.
 */
function nextScale(hits: number, ctx: StepContext): number {
  const { scaleFromHit, scaleStepPermille, scaleMinPermille } = ctx.content.rules.hit;
  return Math.max(1000 - Math.max(hits + 2 - scaleFromHit, 0) * scaleStepPermille, scaleMinPermille);
}

function meterWarning({ meterShort }: HudMemory, tick: number, barPoints: number): Pick<HudModel['player'], 'meterFlash' | 'meterNeeds'> {
  const age = meterShort ? tick - meterShort.tick : Infinity;
  if (!meterShort || age >= METER_TEXT_TICKS) return { meterFlash: false, meterNeeds: null };
  const bars = meterShort.cost / barPoints;
  return { meterFlash: age < METER_FLASH_TICKS, meterNeeds: `HYPER NEEDS ${bars} BAR${bars === 1 ? '' : 'S'}` };
}

/** The whole display, from the state and the memory. */
export function hudModel(state: GameState, memory: HudMemory, ctx: StepContext): HudModel | null {
  const player = state.fighters[PLAYER];
  const dummy = state.fighters[DUMMY];
  if (!player || !dummy) return null;
  const { barPoints, bars } = ctx.content.rules.meter;
  const move = memory.last ? ctx.moveById.get(memory.last.moveId) : undefined;
  const live = dummy.combo.hits > 0;
  const combo = live ? dummy.combo : memory.ended;
  const nameOf = (id: string): string => ctx.fighterById.get(id)?.name ?? id;
  return {
    player: {
      name: nameOf(player.fighterId),
      now: fighterNow(player, ctx),
      plane: planeText(player, memory, ctx),
      status: player.status,
      inputMode: INPUT_MODE_NAMES[player.inputMode],
      meter: player.meter,
      fullBars: Math.floor(player.meter / barPoints),
      bars: Array.from({ length: bars }, (_, i) => Math.min(Math.max(player.meter / barPoints - i, 0), 1)),
      ...meterWarning(memory, state.tick, barPoints),
      mass: massNow(player, memory, state.tick, ctx),
      forms: formsNow(player, ctx),
    },
    dummy: {
      name: nameOf(dummy.fighterId),
      now: fighterNow(dummy, ctx),
      plane: planeText(dummy, memory, ctx),
      status: dummy.status,
      health: dummy.health,
      healthMax: ctx.fighterById.get(dummy.fighterId)?.health ?? dummy.health,
      mode: DUMMY_MODE_NAMES[state.training.dummyMode],
      height: state.training.dummyHeight,
      meterMode: state.training.meterMode,
      mass: massNow(dummy, memory, state.tick, ctx),
    },
    inputs: inputRows(player.input.history, state.tick),
    frames: memory.last && move ? {
      name: move.name, startup: move.startup, active: move.active, recovery: move.recovery,
      result: resultText(memory.last), cells: frameCells(move, memory.last),
    } : null,
    combo: {
      kind: live ? 'live' : memory.ended ? 'ended' : 'none',
      hits: combo?.hits ?? 0,
      damage: combo?.damage ?? 0,
      nextScalePercent: nextScale(dummy.combo.hits, ctx) / 10,
    },
    accepted: memory.accepted,
  };
}

/** The panel of the clock. */
export interface ClockModel {
  readonly tick: number;
  readonly speed: SpeedStatus;
  /** The other words of the panel: the pause, the boxes with the number of sounds, and the freeze. */
  readonly notes: readonly string[];
}

export function clockModel(state: GameState, speed: SpeedStatus, boxes: boolean, paused: boolean, sounds: number): ClockModel {
  return {
    tick: state.tick,
    speed,
    notes: [...(paused ? ['PAUSED'] : []), ...(boxes ? ['boxes on', `sounds ${sounds}`] : []), ...(state.freeze > 0 ? ['FREEZE'] : [])],
  };
}

export const clockLine = ({ tick, speed, notes }: ClockModel): string =>
  [`tick ${tick}`, `${speed.name} ${speed.ticksPerSecond} ticks/s`, ...notes].join('  ');

// --- the page ---------------------------------------------------------------------------------------------------

export interface SoundStatus {
  readonly on: boolean;
  /** The number of cues that the page played. */
  readonly played: number;
}

export interface Hud {
  /** Takes the events of one tick, and the state after it. */
  note(events: readonly GameEvent[], state: GameState): void;
  /** `layout` is the key layout of now. The key line shows its names. `speed` is the game speed of now. */
  draw(state: GameState, boxes: boolean, paused: boolean, sound: SoundStatus, layout: KeyLayout, speed: SpeedStatus): void;
}

/** The two settings of the dummy that have one key each. */
export type DummySettings = Pick<TrainingState, 'dummyPlane' | 'dummyHeight'>;

/**
 * The key line, with the key names of the layout and the values of the two dummy settings. The keys 5 and 6 are `FIGHTER_KEYS` of the
 * key driver, and the keys [ and ], - and = are in `trainingKeyCommand` there.
 */
export const keyLines = (
  soundOn: boolean, player: string, dummy: string, { dummyPlane, dummyHeight }: DummySettings, layout: KeyLayout = KEYMAP,
): string => [
  `move ${keyNames(layout, 'up', 'left', 'down', 'right')}   punch ${keyNames(layout, 'lp', 'mp', 'hp')}   kick ${keyNames(layout, 'lk', 'mk', 'hk')}`
  + `   jump ${keyNames(layout, 'jump')}   guard + lock ${keyNames(layout, 'guard')}   plane ${keyNames(layout, 'plane-back', 'plane-front')}   0 next key layout`
  + `   next fighter: 5 player (${player})  6 dummy (${dummy})`,
  `B boxes   P pause   N one tick   R reset   Shift+R reset at the wall   M meter   V sound ${soundOn ? 'on' : 'off'}   dummy: 1 stand  2 jump  3 guard all  4 guard after hit 1`,
  `7 easy or manual input   8 next speed   9 move list   dummy: [ plane (${dummyPlane})  ] height (${dummyHeight})   mass: - less  = more`,
].join('\n');

/** The inner width of the frame bar in px. A long move gets thin cells. */
const BAR_WIDTH = 880;
/** The place of the panel of the frame data in px: the space under it, and its height with its border space. The move list ends over it. */
export const FRAME_PANEL = { bottom: 72, height: 70 } as const;

const CSS = `
#hud .panel { font-size: 13px; }
#hud .left, #hud .right { position: absolute; top: 10px; display: flex; flex-direction: column; gap: 8px; }
#hud .left { left: 10px; width: 210px; }
#hud .right { right: 10px; width: 270px; }
#hud .left .panel, #hud .right .panel { position: static; }
#hud .bc { bottom: ${FRAME_PANEL.bottom}px; left: 50%; transform: translateX(-50%); width: ${BAR_WIDTH}px; height: ${FRAME_PANEL.height - 16}px; }
#hud .keys { bottom: 8px; left: 50%; transform: translateX(-50%); font-size: 12px; text-align: center; color: #b4bac8; padding: 5px 10px; }
#hud .title { color: #9aa2b4; font-size: 11px; letter-spacing: 0.08em; }
#hud .bars { display: flex; gap: 4px; margin: 5px 0; }
#hud .track { flex: 1; height: 10px; background: #2b303c; border-radius: 2px; overflow: hidden; }
#hud .fill { height: 100%; width: 0; background: #d28e05; }
#hud .fill.full { background: #ffd257; }
#hud .bars.short .track { background: #b3261e; box-shadow: 0 0 0 2px #ff9a7a; }
#hud .needs { color: #ff9a7a; }
/* The mass: one pip for each point, and a line before the first pip of each step. */
#hud .pips { display: flex; gap: 3px; height: 10px; margin: 3px 0; }
#hud .pip { flex: 1; background: #2b303c; border-radius: 2px; }
#hud .pip.full { background: #54e08a; }
#hud .pip.starts { position: relative; margin-left: 7px; }
#hud .pip.starts::before { content: ''; position: absolute; top: -2px; bottom: -2px; left: -6px; width: 2px; background: #e8eaf0; }
/* The forms: one mark for each form, then the form that is on with its time and its follow moves. The space of the moves is always there,
   so the panel under it stays at its place. It is as low as it can be, because the panel of the frame data is under this column. */
#hud .forms { display: flex; gap: 5px; align-items: center; height: 16px; font-size: 12px; margin-top: 3px; }
#hud .form { box-sizing: border-box; width: 20px; height: 10px; border: 1px solid #6b7385; border-radius: 2px; background: #1c2029; }
#hud .form.used { background: #8a93a6; border-color: #8a93a6; }
#hud .form.on { background: #ffd257; border-color: #fff3c4; }
#hud .forms .word { margin-left: 5px; }
#hud .time { height: 5px; background: #2b303c; border-radius: 2px; overflow: hidden; }
#hud .follow { display: grid; grid-template-columns: repeat(2, auto); column-gap: 6px; justify-content: start; font-size: 11px; line-height: 13px; height: 26px; margin-top: 3px; }
#hud .health .track { height: 14px; }
#hud .health .fill { background: #0aac23; }
/* The longest move list ends over the frame data. So the two panels over it are low: each has its title beside its text. */
#hud .side { display: flex; gap: 8px; align-items: baseline; }
#hud .side .title { width: 42px; }
#hud .big { font-size: 18px; line-height: 1; width: 78px; }
#hud .small { font-size: 12px; }
#hud .now { color: #ffd257; }
#hud .wrap { white-space: normal; }
/* The longest motion with its button fits on one line. The line is always there, so the move list stays at its place. */
#hud .motion { font-size: 12px; min-height: 16px; }
#hud .row { display: flex; line-height: 16px; height: 16px; }
#hud .row :nth-child(1) { width: 34px; text-align: right; color: #9aa2b4; }
#hud .row :nth-child(2) { width: 34px; text-align: center; }
#hud .row.new { background: rgba(255, 255, 255, 0.1); }
#hud .legend { display: flex; gap: 16px; }
#hud .legend .result { margin-left: auto; }
#hud .legend i { display: inline-block; width: 10px; height: 10px; margin-right: 5px; }
#hud .cells { display: flex; margin-top: 4px; height: 32px; }
#hud .cell { position: relative; box-sizing: border-box; height: 18px; margin-top: 14px; border-right: 1px solid #0c0e14; opacity: 0.35; }
#hud .cell.played { opacity: 1; }
#hud .cell::before { position: absolute; top: -15px; left: 50%; transform: translateX(-50%); font-size: 11px; line-height: 14px; }
#hud .cell.hit::before, #hud .cell.grab::before { content: '▼'; }
#hud .cell.guard::before { content: '▽'; }
#hud .startup { background: #338ced; }
#hud .active { background: #e76624; }
#hud .recovery { background: #00a888; }
#hud .air { background: #6b7385; }
`;

function add(parent: HTMLElement, className: string, text = '', tag = 'div'): HTMLElement {
  const el = document.createElement(tag);
  el.className = className;
  el.textContent = text;
  parent.appendChild(el);
  return el;
}

// Each setter writes only a change, so a frame with no news costs no layout.
function setText(el: HTMLElement, text: string): void {
  if (el.textContent !== text) el.textContent = text;
}
function setClass(el: HTMLElement, name: string): void {
  if (el.className !== name) el.className = name;
}
function setWidth(el: HTMLElement, width: string): void {
  if (el.style.width !== width) el.style.width = width;
}
function setShown(el: HTMLElement, shown: boolean): void {
  const display = shown ? '' : 'none';
  if (el.style.display !== display) el.style.display = display;
}

/** A color swatch with a text. */
function legendItem(parent: HTMLElement, phase: Phase, label: string): { item: HTMLElement; text: HTMLElement } {
  const item = add(parent, '', '', 'span');
  add(item, phase, '', 'i');
  return { item, text: add(item, '', label, 'span') };
}

export function createHud(root: HTMLElement, ctx: StepContext, on: boolean): Hud {
  root.style.display = on ? 'block' : 'none';
  add(root, '', CSS, 'style');
  const left = add(root, 'left');
  const right = add(root, 'right');

  const playerBox = add(left, 'panel');
  const playerText = add(playerBox, '');
  const meterBars = add(playerBox, 'bars');
  const meterFills = Array.from({ length: ctx.content.rules.meter.bars }, () => add(add(meterBars, 'track'), 'fill'));
  const meterText = add(playerBox, '');
  const massRow = add(playerBox, '');
  const massText = add(massRow, '');
  const pipBox = add(massRow, 'pips');
  const pips: HTMLElement[] = [];
  const formBox = add(playerBox, '');
  const formRow = add(formBox, 'forms');
  const formMarks: HTMLElement[] = [];
  const formWord = add(formRow, 'word', '', 'span');
  const formFill = add(add(formBox, 'time'), 'fill full');
  const followBox = add(formBox, 'follow');
  const followMoves: HTMLElement[] = [];
  const playerNow = add(playerBox, 'now');

  const inputBox = add(left, 'panel');
  add(inputBox, 'title', 'INPUTS (ticks held)');
  const rows = Array.from({ length: HISTORY_ROWS }, () => {
    const row = add(inputBox, 'row');
    return { row, held: add(row, '', '', 'span'), arrow: add(row, '', '', 'span'), buttons: add(row, '', '', 'span') };
  });

  const dummyBox = add(right, 'panel health');
  const dummyText = add(dummyBox, '');
  const healthFill = add(add(add(dummyBox, 'bars'), 'track'), 'fill');
  const dummyInfo = add(dummyBox, '');
  const dummyNow = add(dummyBox, 'now');

  const comboBox = add(right, 'panel');
  const comboRow = add(comboBox, 'side');
  const comboTitle = add(comboRow, 'title');
  const comboHits = add(comboRow, 'big');
  const comboText = add(comboRow, 'small');

  const motionBox = add(right, 'panel wrap');
  const motionRow = add(motionBox, 'side');
  add(motionRow, 'title', 'MOTION');
  const acceptedName = add(motionRow, '');
  const acceptedInput = add(motionBox, 'motion');

  const clock = add(root, 'panel tc');

  const frameBox = add(root, 'panel bc');
  const legend = add(frameBox, 'legend');
  const moveName = add(legend, '', '', 'span');
  const startup = legendItem(legend, 'startup', 'startup');
  const active = legendItem(legend, 'active', 'active');
  const air = legendItem(legend, 'air', 'in the air');
  const recovery = legendItem(legend, 'recovery', 'recovery');
  const result = add(legend, 'result', '', 'span');
  const cellBox = add(frameBox, 'cells');
  const cells: HTMLElement[] = [];

  const keyBox = add(root, 'panel keys');

  let memory = EMPTY_MEMORY;

  function drawFrames(frames: HudModel['frames']): void {
    const list = frames?.cells ?? [];
    setText(moveName, frames?.name ?? 'no move yet');
    setText(startup.text, `startup ${frames?.startup ?? ''}`);
    setText(active.text, `active ${frames?.active ?? ''}`);
    setText(recovery.text, `recovery ${frames?.recovery ?? ''}`);
    setText(result, frames?.result ?? '');
    setShown(air.item, list.some((c) => c.phase === 'air'));
    while (cells.length < list.length) cells.push(add(cellBox, 'cell'));
    const width = `${Math.min(14, Math.max(2, Math.floor(BAR_WIDTH / Math.max(list.length, 1))))}px`;
    cells.forEach((el, i) => {
      const cell = list[i];
      setShown(el, cell !== undefined);
      if (!cell) return;
      setWidth(el, width);
      setClass(el, `cell ${cell.phase}${cell.played ? ' played' : ''}${cell.mark ? ` ${cell.mark}` : ''}`);
    });
  }

  function drawMass(mass: MassNow | null): void {
    setShown(massRow, mass !== null);
    if (!mass) return;
    setText(massText, massLine(mass));
    setClass(massText, mass.change === null ? '' : 'now');
    const list = massPips(mass);
    while (pips.length < list.length) pips.push(add(pipBox, 'pip'));
    pips.forEach((el, i) => {
      const pip = list[i];
      setShown(el, pip !== undefined);
      if (pip) setClass(el, `pip${pip.full ? ' full' : ''}${pip.starts ? ' starts' : ''}`);
    });
  }

  function drawForms(forms: FormsNow | null): void {
    setShown(formBox, forms !== null);
    if (!forms) return;
    while (formMarks.length < forms.marks.length) {
      const mark = add(formRow, 'form', '', 'span');
      formRow.insertBefore(mark, formWord);
      formMarks.push(mark);
    }
    formMarks.forEach((el, i) => {
      const mark = forms.marks[i];
      setShown(el, mark !== undefined);
      if (mark) setClass(el, `form ${mark.state}`);
    });
    setText(formWord, formLine(forms));
    setClass(formWord, forms.now ? 'word now' : 'word');
    setWidth(formFill, `${(forms.now?.part ?? 0) * 100}%`);
    const moves = forms.now?.moves ?? [];
    while (followMoves.length < moves.length) followMoves.push(add(followBox, '', '', 'span'));
    followMoves.forEach((el, i) => {
      const move = moves[i];
      setText(el, move ? `${move.buttons} ${move.name}` : '');
    });
  }

  function draw(state: GameState, boxes: boolean, paused: boolean, sound: SoundStatus, layout: KeyLayout, speed: SpeedStatus): void {
    if (!on) return;
    const model = hudModel(state, memory, ctx);
    if (!model) return;
    const { player, dummy, combo, accepted } = model;

    setText(playerText, `PLAYER  ${player.name}\n${player.now.doing}\nplane ${player.plane}\ninput ${player.inputMode}`);
    setText(playerNow, nowLines(player.now).join('\n'));
    meterFills.forEach((el, i) => {
      const part = player.bars[i] ?? 0;
      setWidth(el, `${part * 100}%`);
      setClass(el, part >= 1 ? 'fill full' : 'fill');
    });
    setClass(meterBars, player.meterFlash ? 'bars short' : 'bars');
    setClass(meterText, player.meterNeeds === null ? '' : 'needs');
    setText(meterText, player.meterNeeds ?? `meter ${player.fullBars} / ${player.bars.length}   ${player.meter} pt`);
    drawMass(player.mass);
    drawForms(player.forms);

    rows.forEach(({ row, held, arrow, buttons }, i) => {
      const entry = model.inputs[i];
      setClass(row, i === 0 && entry ? 'row new' : 'row');
      setText(held, entry ? String(entry.held) : '');
      setText(arrow, entry?.arrow ?? '');
      setText(buttons, entry?.buttons ?? '');
    });

    // This panel has no free line, so the mass of the dummy is on the line of its status.
    const dummyMass = dummy.mass ? `   mass ${dummy.mass.points} / ${dummy.mass.max}` : '';
    setText(dummyText, `DUMMY  ${dummy.name}\n${dummy.now.doing}${dummyMass}\nplane ${dummy.plane}`);
    setText(dummyNow, nowLines(dummy.now).join('\n'));
    setWidth(healthFill, `${(dummy.health / Math.max(dummy.healthMax, 1)) * 100}%`);
    // The longest move list leaves one free line over the frame data, and the plane has it. So the height is on the line of the meter mode.
    setText(dummyInfo, `health ${dummy.health} / ${dummy.healthMax}\nmode ${dummy.mode}\nheight ${dummy.height}   meter ${dummy.meterMode}`);

    setText(comboTitle, combo.kind === 'ended' ? 'LAST' : 'COMBO');
    setText(comboHits, combo.kind === 'none' ? '-' : `${combo.hits} ${combo.hits === 1 ? 'hit' : 'hits'}`);
    setText(comboText, `damage ${combo.damage}\n${combo.kind === 'ended' ? 'ended' : `next normal ${combo.nextScalePercent}%`}`);

    setText(acceptedName, accepted?.name ?? '-');
    setText(acceptedInput, accepted?.input ?? '');

    setText(clock, clockLine(clockModel(state, speed, boxes, paused, sound.played)));
    setText(keyBox, keyLines(sound.on, player.name, dummy.name, state.training, layout));
    drawFrames(model.frames);
  }

  return {
    note(events, state) {
      memory = noteHud(memory, events, state, ctx);
    },
    draw,
  };
}
