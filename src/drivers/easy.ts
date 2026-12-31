// The structural driver of the scenario `easy-keys` (design task T11) and its check.
// The first fighter of each style with an easy table plays in the input mode `easy`. It presses each chord with each slot, one at a
// time and with a full meter. It does not press a chord whose map has no entry. Then it presses `lp` again and again next to the
// dummy, and the auto lists play. A ground list with no follow jump ends on the ground, so the bot also starts the launcher and jumps
// before it presses `lp` for the air list.
// When the move of a chord needs mass, the bot first sets the least points for it, because each reset gives the start points.
// The bot and the check read the tables from the content, so a new entry gets its turn with no change here.
// Proposal, not confirmed by Bruno: the easy mode, and the 4 hits of the auto combo.

import { AUTO_JUMP, EASY_SLOTS, type Button, type EasyPart, type EasySlot, type FighterDef, type Move, type Style } from '../content/schema.ts';
import { BUTTON_ORDER, DUMMY, PLAYER, type GameEvent, type Sign } from '../core/index.ts';
import type { Driver } from './driver.ts';
import { checkStuck } from './keys.ts';
import { launcherOf, pairPlays, type RosterContent } from './roster.ts';
import type { SimResult } from './sim.ts';
import { bothFree, contactOf, TrainingBot, type Script } from './training.ts';

/** The button for the auto lists. It is in no chord, so it never waits. */
const AUTO_BUTTON: Button = 'lp';
/** PROPOSED: repeated presses give a combo with this many hits or more. */
export const MIN_AUTO_HITS = 4;
/** The longest time of the repeated presses. The longest one of the seeds 1 to 10 takes 234 ticks. */
const AUTO_CAP = 600;
/** The chord of the slot `up` on the ground comes this many ticks after the push to Up: on its tick, or in the startup of the jump. */
const UP_LATE = [0, 3] as const;

const CHORDS = ['special', 'hyper', 'special2'] as const;
const STANCES = ['ground', 'air'] as const;
type Chord = (typeof CHORDS)[number];
type Stance = (typeof STANCES)[number];

interface EasyStyle {
  readonly style: Style;
  readonly easy: NonNullable<Style['easy']>;
  /** The first fighter with this style. Undefined: no fighter can play it, and the check reports that. */
  readonly fighter: FighterDef | undefined;
}

function easyStyles({ styles, fighters }: Pick<RosterContent, 'styles' | 'fighters'>): EasyStyle[] {
  return styles.flatMap((style) => (style.easy ? [{ style, easy: style.easy, fighter: fighters.find((f) => f.styleId === style.id) }] : []));
}

/** The move that a chord gives in a slot. A slot with no entry gives the move of `neutral`. A map with no entry gives no move. */
function entryOf(part: EasyPart, chord: Chord, slot: EasySlot): string | undefined {
  return part[chord]?.[slot] ?? part[chord]?.neutral;
}

/** The ticks between the stick and the chord that a slot needs. Null: one case, and its ticks do not count. */
function latesOf(stance: Stance, slot: EasySlot): readonly (number | null)[] {
  return stance === 'ground' && slot === 'up' ? UP_LATE : [null];
}

// --- the driver -------------------------------------------------------------------------------------------------

class EasyBot extends TrainingBot {
  override readonly name = 'easy-keys';

  protected override *run(): Script {
    const dummy = this.dummy.fighterId;
    yield [
      { kind: 'set-input-mode', fighter: PLAYER, mode: 'easy' },
      { kind: 'set-meter-mode', mode: 'refill' },
    ];
    for (const { easy, fighter } of this.shuffle(easyStyles(this.ctx.content))) {
      if (!fighter) continue;
      yield [
        { kind: 'select-fighter', fighter: PLAYER, fighterId: fighter.id },
        { kind: 'select-fighter', fighter: DUMMY, fighterId: dummy },
      ];
      const chords = STANCES.flatMap((stance) => CHORDS.flatMap((chord) => EASY_SLOTS
        .filter((slot) => entryOf(easy[stance], chord, slot) !== undefined)
        .flatMap((slot) => latesOf(stance, slot).map((late) => () => this.chordPart(easy[stance], stance, chord, slot, late ?? 0)))));
      for (const part of this.shuffle([...chords, () => this.autoPart(), ...(easy.ground.auto.includes(AUTO_JUMP) ? [] : [() => this.airAutoPart()])])) {
        yield* this.reset();
        yield* part();
        yield* this.settle();
      }
    }
  }

  /**
   * The two buttons go down `late` ticks after the stick. With 0, the stick alone starts nothing. With more, the slot is `up`, and the
   * chord comes in the startup of the jump.
   * In the air, the guard button goes down with the slot `up`, so the push gives no air jump. The slot does not read that button.
   */
  private *chordPart(part: EasyPart, stance: Stance, chord: Chord, slot: EasySlot, late: number): Script {
    yield* this.massFor(entryOf(part, chord, slot));
    if (stance === 'air') {
      yield* this.press(['jump']);
      yield* this.untilAir();
      yield* this.wait(this.int(2, 12));
    }
    const x = slot === 'side' ? this.pick<Sign>([-1, 1]) : 0;
    const z = slot === 'up' ? -1 : slot === 'down' ? 1 : 0;
    const buttons = this.ctx.content.rules.easy[chord];
    if (late > 0) yield* this.hold(x, z, [], late);
    yield* this.hold(x, z, slot === 'up' && stance === 'air' ? [...buttons, 'guard'] : buttons, this.int(1, 2));
    yield* this.hold(0, 0, []);
  }

  /** Sets the least points that start this move, when the player has fewer. The data of the move gives them. */
  private *massFor(moveId: string | undefined): Script {
    const { mass, fighterId } = this.player;
    const { minStep = 1, cost = 0 } = this.ctx.moveById.get(moveId ?? '')?.mass ?? {};
    const from = this.ctx.fighterById.get(fighterId)?.mass?.steps[minStep - 1]?.from ?? 0;
    const points = Math.max(from, cost);
    if (points > mass) yield [{ kind: 'set-mass', fighter: PLAYER, mass: points }];
  }

  /** Presses one button until the combo ends. The rhythm comes from the seed. The bot does not look at the hits. */
  private *autoPart(): Script {
    yield* this.walkTo(contactOf(this.state, this.ctx).x + this.int(200, 700));
    yield* this.mash();
  }

  /** The launcher, the jump that cancels it, then the repeated presses. */
  private *airAutoPart(): Script {
    const launcher = launcherOf(this.moves());
    if (!launcher) return;
    yield* this.walkTo(contactOf(this.state, this.ctx).x + this.int(200, 700));
    yield* this.input(launcher);
    yield* this.untilHit(launcher);
    yield* this.untilCancel();
    yield* this.press(['jump']);
    yield* this.untilAir();
    yield* this.mash();
  }

  private *mash(): Script {
    const end = this.state.tick + AUTO_CAP;
    let hits = 0;
    while (this.state.tick < end && this.dummy.combo.hits >= hits) {
      hits = this.dummy.combo.hits;
      yield* this.press([AUTO_BUTTON]);
      yield* this.wait(this.int(1, 6));
    }
  }
}

/** A new bot for one run. */
export function makeEasyDriver(seed: number): Driver {
  return new EasyBot(seed);
}

// --- the check of the scenario ----------------------------------------------------------------------------------

/** What the auto lists of one style did in a run. */
export interface AutoPlay {
  readonly styleId: string;
  /** The entries of each list that started, in the order of the list. */
  readonly started: Readonly<Record<Stance, readonly string[]>>;
  /** The hits of the longest combo that has only moves of the two lists, and follow moves with the same button. */
  readonly hits: number;
}

/**
 * True: this entry of an auto list started. The first entry has no `easy` key, because the press of a free fighter is a manual start.
 * Each other move is an auto step from the entry before it. The word `jump` starts no move: on the ground, it is the follow jump.
 */
function entryStarted(events: readonly GameEvent[], auto: readonly string[], i: number, stance: Stance): boolean {
  const entry = auto[i];
  return events.some(({ name, detail }) => {
    if (detail.fighter !== PLAYER) return false;
    if (entry === AUTO_JUMP) return name === 'jumped' && detail.kind === (stance === 'ground' ? 'follow' : 'air');
    return name === 'move_started' && detail.moveId === entry
      && (i === 0 ? detail.easy === undefined : detail.easy === 'auto' && detail.cancelOf === auto[i - 1]);
  });
}

/** The moves that repeated presses can start: the two lists, and the follow moves of the forms that a list gives. */
function autoMoves({ style, easy }: EasyStyle, moves: readonly Move[]): ReadonlySet<string> {
  const follow = moves.filter((m) => m.form?.needs !== undefined && style.moves.includes(m.id) && m.input.buttons.join() === AUTO_BUTTON);
  return new Set([...easy.ground.auto, ...easy.air.auto, ...follow.map((m) => m.id)]);
}

/** The longest combo on the dummy with only these moves. A reset by command drops the open combo with no event. */
function longestCombo(events: readonly GameEvent[], ids: ReadonlySet<unknown>): number {
  let longest = 0;
  let only = true;
  for (const { name, detail } of events) {
    if (name === 'training_reset' && detail.cause === 'command') only = true;
    else if (name === 'hit' && detail.target === DUMMY) only &&= ids.has(detail.moveId);
    else if (name === 'combo_ended' && detail.target === DUMMY) {
      if (only) longest = Math.max(longest, Number(detail.hits));
      only = true;
    }
  }
  return longest;
}

function autoPlay(s: EasyStyle, events: readonly GameEvent[], moves: readonly Move[]): AutoPlay {
  const { style, easy } = s;
  const started = (stance: Stance): string[] => {
    const { auto } = easy[stance];
    return auto.filter((_, i) => entryStarted(events, auto, i, stance));
  };
  return {
    styleId: style.id,
    started: { ground: started('ground'), air: started('air') },
    hits: longestCombo(events, autoMoves(s, moves)),
  };
}

function eventsOf(result: SimResult, fighter: FighterDef | undefined): GameEvent[] {
  return pairPlays(result.events).filter((p) => p.player === fighter?.id).flatMap((p) => p.events);
}

/** For each style with an easy table: the entries of its auto lists that started, and its longest auto combo. */
export function autoPlays(result: SimResult, content: RosterContent): AutoPlay[] {
  return easyStyles(content).map((s) => autoPlay(s, eventsOf(result, s.fighter), content.moves));
}

interface ChordPress {
  readonly chord: Chord;
  readonly slot: EasySlot;
  /** The ticks since the push to Up, or null when the stick is not at Up. */
  readonly late: number | null;
}

/** The ticks at which the player pressed the two buttons of a chord together, with the chord and the slot of the stick. */
function chordPresses(result: SimResult, content: RosterContent): Map<number, ChordPress> {
  const presses = new Map<number, ChordPress>();
  let before = 0;
  let up: number | null = null;
  for (const { tick, command } of result.inputs) {
    if (command.kind !== 'input' || command.fighter !== PLAYER) continue;
    const { x, z, buttons } = command;
    const added = buttons & ~before;
    before = buttons;
    up = z < 0 ? up ?? tick : null;
    for (const chord of CHORDS) {
      if (!content.rules.easy[chord].every((b) => (added & (1 << BUTTON_ORDER.indexOf(b))) !== 0)) continue;
      presses.set(tick, { chord, slot: x !== 0 ? 'side' : z < 0 ? 'up' : z > 0 ? 'down' : 'neutral', late: up === null ? null : tick - up });
    }
  }
  return presses;
}

/** True: the player jumps from the ground after event `i`, before the next reset by command. */
function jumpsAfter(events: readonly GameEvent[], i: number): boolean {
  const next = events.slice(i).find(({ name, detail }) => (name === 'training_reset' && detail.cause === 'command')
    || (name === 'jumped' && detail.fighter === PLAYER && detail.kind === 'ground'));
  return next?.name === 'jumped';
}

/**
 * The failures of one finished run. Each entry of each table must start: a special and a hyper on the tick of its chord, with its slot
 * and with its `easy` key, and the auto entries as `entryStarted` says. The slot `up` on the ground must start its move for each time
 * of `UP_LATE`, and no jump comes. Repeated presses must give `MIN_AUTO_HITS` hits.
 */
export function checkEasy(result: SimResult, content: RosterContent): string[] {
  const failures: string[] = [];
  const styles = easyStyles(content);
  if (styles.length === 0) failures.push('no style has an easy table');
  const presses = chordPresses(result, content);
  for (const s of styles) {
    const events = eventsOf(result, s.fighter);
    if (events.length === 0) {
      failures.push(`${s.style.id}: no fighter played it`);
      continue;
    }
    const play = autoPlay(s, events, content.moves);
    for (const stance of STANCES) {
      const part = s.easy[stance];
      for (const chord of CHORDS) {
        for (const slot of EASY_SLOTS) {
          const moveId = entryOf(part, chord, slot);
          if (moveId === undefined) continue;
          for (const late of latesOf(stance, slot)) {
            const started = events.some(({ name, time, detail }, i) => {
              const press = presses.get(time);
              return name === 'move_started' && detail.fighter === PLAYER && detail.moveId === moveId && detail.easy === chord
                && press?.chord === chord && press.slot === slot && (late === null || (press.late === late && !jumpsAfter(events, i)));
            });
            const when = late === null ? '' : `, ${late} ticks after Up`;
            if (!started) failures.push(`${s.style.id}: ${stance}.${chord}.${slot}: ${moveId} did not start with easy "${chord}"${when}`);
          }
        }
      }
      for (const entry of part.auto) {
        if (!play.started[stance].includes(entry)) failures.push(`${s.style.id}: ${stance}.auto: ${entry} did not start`);
      }
    }
    if (play.hits < MIN_AUTO_HITS) failures.push(`${s.style.id}: repeated presses of ${AUTO_BUTTON} give ${play.hits} hits, and not ${MIN_AUTO_HITS} or more`);
  }

  const rejected = result.events.filter((e) => e.name === 'command_rejected');
  if (rejected.length > 0) failures.push(`${rejected.length} command_rejected events, the first at tick ${rejected[0]?.time}`);
  if (!bothFree(result.finalState)) failures.push(`the run ends with the fighters in ${result.finalState.fighters.map((f) => f.status).join(' and ')}`);
  return [...failures, ...checkStuck(result)];
}
