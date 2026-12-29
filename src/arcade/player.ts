// The bot player of the cabinet (docs/ARCADE.md, section 18). It sits at the cabinet as a person does.
// It looks at the state of now, as a person looks at the picture, and it gives only held inputs. It never writes the state.
// In the game it plays with the fingers of the real-input bot (`src/drivers/keys.ts`).

import type { Button } from '../content/schema.ts';
import {
  ATTACK_BUTTONS, BUTTON_ORDER, chance, createRng, DUMMY, isFree, nextInt, planeOf, PLAYER,
  type GameState, type RngState, type Sign,
} from '../core/index.ts';
import { keyFrameCommands, makeKeyPlayer, MIN_HOLD_TICKS } from '../drivers/index.ts';
import { INPUT_MODES, SPEEDS, type SetupRow } from './data.ts';
import { isPaid } from './readout.ts';
import { rosterOf, stepToward } from './roster.ts';
import type { ArcadeContext, CabinetState, HeldInput, Phase, ScreenOf } from './types.ts';

/** Keeps the numbers of this bot apart from the numbers of the core and of the fingers, which start from the same seed. */
const SEED_SALT = 0x4152_0504;
const MAX_FIGHT_SEED = 1_000_000;

type Range = readonly [min: number, max: number];

/** A press goes down for this many ticks. */
const DOWN: Range = [MIN_HOLD_TICKS, 5];
/** The hand rests this many ticks after a press. */
const GAP: Range = [MIN_HOLD_TICKS, 6];
/** The look at the power-on before START skips it. The whole power-on is 630 ticks, so some seeds come too late. */
const POWER_ON_LOOK: Range = [5, 700];
const POWER_ON_SKIP_PERMILLE = 600;
/** The look at the attract mode before a game. The demo starts after 480 ticks. */
const ATTRACT_LOOK: Range = [20, 900];
const SELECT_LOOK: Range = [15, 90];
const SETUP_LOOK: Range = [10, 60];
/** In some games the player opens the move list one time, at this tick of the fight, and reads it for this time. */
const LIST_PERMILLE = 500;
const LIST_AT: Range = [30, 1500];
const LIST_LOOK: Range = [30, 200];
/** The look at GAME OVER before START skips it. After 240 ticks it ends by itself. */
const GAMEOVER_LOOK: Range = [20, 300];
/** The stick is held this long and the fighter goes nowhere useful: the fingers are lost. They walk past the dummy for about 55 ticks at most. */
const LOST_TICKS = 80;
/** The place where the fingers start again: this far from the dummy, on its plane. */
const RESTART_GAP = 15000;
/** The longest hold of the stick on the way there. */
const RESTART_CAP = 90;
/** The longest wait for the end of a plane change. */
const PLANE_CAP = 90;
/** The bot presses START sooner than this many ticks after a credit. The check of the run uses it. */
export const CREDIT_USE_TICKS = 60;

const NOTHING: HeldInput = { x: 0, z: 0, buttons: 0, start: false, coin: false, service: false };

export interface CabinetPlayer {
  /** The letters that the player gives for a score in the table. */
  readonly name: string;
  /** What the player holds on the next tick. Call it one time for each tick, with the state before that tick. */
  next(state: CabinetState): HeldInput;
}

/** One script step is one tick. The script sees the next state after each `yield`. */
type Script = Generator<HeldInput, void, void>;

function placeOf(fight: GameState, fighter: number): { readonly x: number; readonly z: number } {
  return fight.fighters[fighter]?.pos ?? { x: 0, z: 0 };
}

function buttonInput(button: Button): Partial<HeldInput> {
  return { buttons: 1 << BUTTON_ORDER.indexOf(button) };
}

class CabinetFingers implements CabinetPlayer {
  readonly name: string;
  private readonly rng: RngState;
  private readonly ctx: ArcadeContext;
  private readonly fighterId: string | undefined;
  private script: Script | null = null;
  private state!: CabinetState;

  constructor(seed: number, ctx: ArcadeContext, fighterId?: string) {
    const roster = rosterOf(ctx);
    if (fighterId !== undefined && !roster.includes(fighterId)) {
      throw new Error(`"${fighterId}" is not on the select screen. Known: ${roster.join(', ')}`);
    }
    this.rng = createRng((seed ^ SEED_SALT) >>> 0);
    this.ctx = ctx;
    this.fighterId = fighterId;
    const { length, letters } = ctx.data.initials;
    this.name = Array.from({ length }, () => letters.charAt(this.int(0, letters.length - 1))).join('');
  }

  next(state: CabinetState): HeldInput {
    this.state = state;
    this.script ??= this.run();
    return this.script.next().value ?? NOTHING;
  }

  /** The player reacts to the screen of now, so a phase that comes too early or too late does not stop the script. */
  private *run(): Script {
    if (chance(this.rng, POWER_ON_SKIP_PERMILLE)) {
      yield* this.look(POWER_ON_LOOK, () => this.inPowerOn());
      if (this.inPowerOn()) yield* this.press({ start: true });
    }
    for (;;) {
      switch (this.state.screen.phase) {
        case 'attract': yield* this.attractPart(); break;
        case 'select': yield* this.selectPart(); break;
        case 'setup': yield* this.setupPart(); break;
        case 'playing': yield* this.playingPart(); break;
        case 'gameover': yield* this.gameoverPart(); break;
        case 'initials': yield* this.initialsPart(); break;
        default: yield NOTHING;
      }
    }
  }

  // --- one part for each phase ----------------------------------------------------------------------------------

  /** Looks, pays when the coin mode wants it, and presses START. */
  private *attractPart(): Script {
    yield* this.look(ATTRACT_LOOK, () => this.shows('attract'));
    while (this.shows('attract') && isPaid(this.state, this.ctx.data) && this.state.credits === 0) yield* this.press({ coin: true });
    if (this.shows('attract')) yield* this.press({ start: true });
  }

  /** Moves the cursor over the grid to its fighter, on a shortest way. The way can go round an end and over a page. */
  private *selectPart(): Script {
    const roster = rosterOf(this.ctx);
    const target = this.fighterId === undefined ? this.int(0, roster.length - 1) : roster.indexOf(this.fighterId);
    yield* this.look(SELECT_LOOK, () => this.shows('select'));
    for (let screen = this.screen('select'); screen; screen = this.screen('select')) {
      const step = stepToward(screen.cursor, target, roster.length, this.ctx.data.select.grid);
      if (!step) break;
      yield* this.press(step);
    }
    if (this.shows('select')) yield* this.press(chance(this.rng, 500) ? { start: true } : this.attack());
  }

  /** Picks an input mode and a speed for this game. The seed decides both. */
  private *setupPart(): Script {
    const inputMode = this.int(0, INPUT_MODES.length - 1);
    const speed = this.int(0, SPEEDS.length - 1);
    yield* this.look(SETUP_LOOK, () => this.shows('setup'));
    yield* this.setupRow('mode', INPUT_MODES.length, inputMode, (screen) => INPUT_MODES.indexOf(screen.inputMode));
    yield* this.setupRow('speed', SPEEDS.length, speed, (screen) => SPEEDS.indexOf(screen.speed));
    if (this.shows('setup')) yield* this.press(chance(this.rng, 500) ? { start: true } : this.attack());
  }

  /** Goes to a row of the setup step, and then to the choice with the index `target`, the short way round. */
  private *setupRow(id: SetupRow, length: number, target: number, now: (screen: ScreenOf<'setup'>) => number): Script {
    const index = this.ctx.data.words.setup.rows.findIndex((row) => row.id === id);
    for (let screen = this.screen('setup'); screen; screen = this.screen('setup')) {
      const way = (target - now(screen) + length) % length;
      if (way === 0) return;
      yield* this.press(screen.row !== index ? { z: 1 } : { x: way * 2 <= length ? 1 : -1 });
    }
  }

  /**
   * The fingers of the real-input bot. Their training keys do nothing here, because a cabinet has no such keys.
   * In the training room, a reset puts the fighter in front of the dummy before each part of their script. Here the fingers can
   * walk away from the dummy, or push the stick against a wall. The player sees that, goes back, and starts again.
   */
  private *playingPart(): Script {
    let fingers = makeKeyPlayer(this.int(1, MAX_FIGHT_SEED));
    let lost = 0;
    let before = { x: -1, z: -1 };
    let listAt = chance(this.rng, LIST_PERMILLE) ? this.int(...LIST_AT) : Infinity;
    for (let fight = this.fightOfNow(); fight; fight = this.fightOfNow()) {
      if (fight.tick >= listAt) {
        listAt = Infinity;
        yield* this.readList();
        fingers = makeKeyPlayer(this.int(1, MAX_FIGHT_SEED));
        lost = 0;
        continue;
      }
      const { held } = keyFrameCommands(fingers.next(fight, this.ctx.core), NOTHING, fight);
      const { x, z } = placeOf(fight, PLAYER);
      const away = held.x !== 0 && held.x === Math.sign(x - placeOf(fight, DUMMY).x);
      const still = x === before.x && z === before.z;
      const onlyStick = held.buttons === 0 && (held.x !== 0 || held.z !== 0);
      lost = onlyStick && (away || still) ? lost + 1 : 0;
      before = { x, z };
      if (lost <= LOST_TICKS) {
        yield { ...NOTHING, ...held };
        continue;
      }
      yield* this.backToDummy();
      fingers = makeKeyPlayer(this.int(1, MAX_FIGHT_SEED));
      lost = 0;
    }
    while (this.shows('playing')) yield NOTHING;
  }

  /** Opens the move list, reads it, and closes it when its time did not close it before. */
  private *readList(): Script {
    const shows = (): boolean => this.screen('playing')?.list === true;
    yield* this.press({ start: true });
    yield* this.look(LIST_LOOK, shows);
    if (shows()) yield* this.press(chance(this.rng, 500) ? { start: true } : this.attack());
  }

  /** Walks to a place with room, goes to the plane of the dummy, and turns to it. */
  private *backToDummy(): Script {
    const gap = (): number => {
      const fight = this.fightOfNow();
      return fight ? placeOf(fight, PLAYER).x - placeOf(fight, DUMMY).x : 0;
    };
    const fight = this.fightOfNow();
    if (!fight) return;
    // The side with more room, or the side of now when the fighter is far from the dummy already.
    const middle = this.ctx.core.content.rules.room.lengthTmm / 2;
    const side: Sign = Math.abs(gap()) >= RESTART_GAP ? (gap() > 0 ? 1 : -1) : placeOf(fight, DUMMY).x < middle ? 1 : -1;
    yield* this.walk({ x: side }, () => gap() * side < RESTART_GAP);
    yield* this.toDummyPlane();
    yield* this.press({ x: -side as Sign });
  }

  /** Goes to the plane of the dummy with the plane buttons: one press for each plane on the way. The player waits for the end of each change. */
  private *toDummyPlane(): Script {
    const { zTmm } = this.ctx.core.content.rules.planes;
    for (let i = 0; i < zTmm.length; i++) {
      const fight = this.fightOfNow();
      if (!fight) return;
      const way = planeOf(placeOf(fight, DUMMY).z, this.ctx.core) - planeOf(placeOf(fight, PLAYER).z, this.ctx.core);
      if (way === 0) return;
      yield* this.press(buttonInput(way < 0 ? 'plane-back' : 'plane-front'));
      for (let left = PLANE_CAP; left > 0 && !this.isPlayerFree(); left--) yield NOTHING;
    }
  }

  /** True: the fighter of the player can act, or there is no fight. */
  private isPlayerFree(): boolean {
    const player = this.fightOfNow()?.fighters[PLAYER];
    return player === undefined || isFree(player);
  }

  /** Holds the stick while the way is not at its end. */
  private *walk(stick: Partial<HeldInput>, more: () => boolean): Script {
    for (let left = RESTART_CAP; left > 0 && this.fightOfNow() && more(); left--) yield { ...NOTHING, ...stick };
    yield* this.hold(NOTHING, this.int(...GAP));
  }

  /** The fight while the clock runs, or null. */
  private fightOfNow(): GameState | null {
    const screen = this.screen('playing');
    return screen && !screen.timeUp ? screen.fight : null;
  }

  private *gameoverPart(): Script {
    yield* this.look(GAMEOVER_LOOK, () => this.shows('gameover'));
    if (this.shows('gameover')) yield* this.press({ start: true });
  }

  /** Takes the next letter of the name. The stick goes the short way round. */
  private *initialsPart(): Script {
    const { letters } = this.ctx.data.initials;
    const place = this.screen('initials')?.name.length ?? 0;
    const target = letters.indexOf(this.name.charAt(place));
    for (let screen = this.screen('initials'); screen && screen.letter !== target; screen = this.screen('initials')) {
      const next = (target - screen.letter + letters.length) % letters.length;
      // Stick up (z = -1) gives the next letter.
      yield* this.press({ z: next * 2 <= letters.length ? -1 : 1 });
    }
    if (this.shows('initials')) yield* this.press(this.attack());
  }

  // --- the hands and the eyes -----------------------------------------------------------------------------------

  private *press(input: Partial<HeldInput>): Script {
    yield* this.hold({ ...NOTHING, ...input }, this.int(...DOWN));
    yield* this.hold(NOTHING, this.int(...GAP));
  }

  private *hold(input: HeldInput, ticks: number): Script {
    for (let i = 0; i < ticks; i++) yield input;
  }

  /** Waits a time of the range, or until `here` is false. */
  private *look(range: Range, here: () => boolean): Script {
    for (let left = this.int(...range); left > 0 && here(); left--) yield NOTHING;
  }

  private attack(): Partial<HeldInput> {
    return buttonInput(ATTACK_BUTTONS[this.int(0, ATTACK_BUTTONS.length - 1)] ?? 'lp');
  }

  private screen<P extends Phase>(phase: P): ScreenOf<P> | null {
    const { screen } = this.state;
    return screen.phase === phase ? screen as ScreenOf<P> : null;
  }

  private shows(phase: Phase): boolean {
    return this.state.screen.phase === phase;
  }

  private inPowerOn(): boolean {
    return this.shows('logo') || this.shows('selftest') || this.shows('notice');
  }

  private int(min: number, max: number): number {
    return nextInt(this.rng, min, max);
  }
}

/** A new player for one run. The seed gives the waits, the letters, and the fighter of each game when `fighterId` names none. */
export function makeCabinetPlayer(seed: number, ctx: ArcadeContext, fighterId?: string): CabinetPlayer {
  return new CabinetFingers(seed, ctx, fighterId);
}
