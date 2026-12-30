// The series and the volley (GDD, section 7): a move starts the next part by itself, and a projectile move fires some objects.
import { describe, expect, it } from 'vitest';
import { checkContent } from '../src/content/check.ts';
import type { Button, EasyPart, Move } from '../src/content/schema.ts';
import {
  BUTTON_ORDER, createGame, DUMMY, makeContext, PLAYER, step,
  type Command, type FighterState, type GameEvent, type GameState, type Sign, type StepContext,
} from '../src/core/index.ts';
import { seriesBundle, seriesMoves, testBundle, testHit, testMoves } from './helpers/bundle.ts';
import { noteState, withHashes } from './helpers/state-check.ts';

/** The place of the third fighter in the state. */
const THIRD = 2;
const START_X = 40000;
/** The dummy is out of the reach of each strike here. */
const FAR = 60000;
/** The dummy is in the reach of each strike. */
const NEAR = 6000;

const ctx = makeContext(seriesBundle());
const { rules } = ctx.content;

/** The test content with one changed move. */
function withMove(id: string, change: Partial<Move>): StepContext {
  return makeContext(seriesBundle((m) => (m.id === id ? { ...m, ...change } : m)));
}

function move(id: string, context: StepContext = ctx): Move {
  const m = context.moveById.get(id);
  if (!m) throw new Error(`no move ${id}`);
  return m;
}

const totalOf = (m: Move): number => m.startup + m.active + m.recovery;

/** The player looks to the right. The dummy is `gap` ahead of it, and the third fighter, if there is one, `third` ahead. */
class Sim {
  state: GameState;
  readonly events: GameEvent[] = [];
  readonly hashes: string[] = [];
  private readonly ctx: StepContext;

  constructor({ context = ctx, gap = FAR, third, meter = 3000 }: { context?: StepContext; gap?: number; third?: number; meter?: number } = {}) {
    this.ctx = context;
    this.state = createGame({ seed: 1, playerMeter: meter, dummyControl: 'player' }, context);
    this.f.pos.x = START_X;
    this.dummy.pos.x = START_X + gap;
    if (third === undefined) return;
    const extra = structuredClone(this.dummy);
    extra.id = THIRD;
    extra.pos.x = START_X + third;
    extra.facing = third < 0 ? 1 : -1;
    this.state.fighters.push(extra);
  }

  get f(): FighterState {
    return this.state.fighters[PLAYER]!;
  }

  get dummy(): FighterState {
    return this.state.fighters[DUMMY]!;
  }

  tick(count = 1, commands: Command[] = []): void {
    for (let i = 0; i < count; i++) {
      const result = step(this.state, i === 0 ? commands : [], this.ctx);
      this.state = result.state;
      this.events.push(...result.events);
      noteState(this.state, this.hashes);
    }
  }

  hold(fighter: number, x: Sign, z: Sign, ...buttons: Button[]): void {
    this.tick(1, [{ kind: 'input', fighter, x, z, buttons: buttons.reduce((m, b) => m | (1 << BUTTON_ORDER.indexOf(b)), 0) }]);
  }

  /** The input of a move with a QCF. */
  give(id: string): this {
    this.hold(PLAYER, 0, 1);
    this.hold(PLAYER, 1, 1);
    this.hold(PLAYER, 1, 0);
    this.hold(PLAYER, 0, 0, ...move(id, this.ctx).input.buttons);
    this.hold(PLAYER, 0, 0);
    return this;
  }

  start(id: string): this {
    this.give(id);
    expect(this.f.move?.moveId).toBe(id);
    return this;
  }

  until(done: () => boolean, what: string): this {
    for (let i = 0; i < 400; i++) {
      if (done()) return this;
      this.tick();
    }
    throw new Error(`it did not come: ${what}`);
  }

  untilFrame(id: string, frame: number): this {
    return this.until(() => this.f.move?.moveId === id && this.f.move.frame === frame, `${id}, frame ${frame}`);
  }

  /** Until the player has no move. */
  finish(): this {
    return this.until(() => this.f.move === null, 'the end of the move');
  }

  all(name: GameEvent['name']): GameEvent[] {
    return this.events.filter((e) => e.name === name);
  }

  one(name: GameEvent['name'], moveId?: string): GameEvent {
    const list = this.all(name).filter((e) => moveId === undefined || e.detail.moveId === moveId);
    expect(list, `${name} ${moveId ?? ''}`).toHaveLength(1);
    return list[0]!;
  }

  /** The moves that the player started, in their order. */
  started(): unknown[] {
    return this.all('move_started').filter((e) => e.detail.fighter === PLAYER).map((e) => e.detail.moveId);
  }
}

/** Two runs of the same script give the same hash on each tick. */
function expectSameHashes(play: () => Sim): void {
  const first = withHashes(play);
  expect(first.hashes.length).toBeGreaterThan(20);
  expect(withHashes(play).hashes).toEqual(first.hashes);
}

it('the test content passes the content check', () => {
  expect(checkContent({ ...seriesBundle() }).problems).toEqual([]);
});

describe('rule 4: the link', () => {
  const chop = move('s-chop');
  const chop2 = move('s-chop-2');

  it('the next part starts on the tick when the move ends, and its frame 1 is the next tick', () => {
    const sim = new Sim().start('s-chop');
    sim.until(() => sim.f.move?.moveId === 's-chop-2', 'part 2');
    const ended = sim.one('move_ended', 's-chop');
    const started = sim.one('move_started', 's-chop-2');
    expect(ended.detail).toEqual({ fighter: PLAYER, moveId: 's-chop', frames: totalOf(chop), reason: 'link' });
    expect(started.detail).toEqual({ fighter: PLAYER, moveId: 's-chop-2', cancelOf: null, linkOf: 's-chop' });
    expect(started.time).toBe(ended.time);
    expect(sim.events.indexOf(started)).toBeGreaterThan(sim.events.indexOf(ended));
    expect(sim.f.move!.frame).toBe(0);
    sim.tick();
    expect(sim.f.move!.frame).toBe(1);
    sim.finish();
    expect(sim.one('move_ended', 's-chop-2')).toMatchObject({ time: started.time + totalOf(chop2), detail: { reason: 'done' } });
    // The status "move" goes on through the series. The motion before it has Down, so the fighter crouches first.
    expect(sim.all('status_changed').filter((e) => e.detail.fighter === PLAYER).map((e) => e.detail.to)).toEqual(['crouch', 'neutral', 'move', 'neutral']);
  });

  it('a series can have more than two parts', () => {
    const third: Move = { ...chop2, id: 's-chop-3' };
    const moves = [...testMoves(), ...seriesMoves().map((m) => (m.id === 's-chop-2' ? { ...m, link: { to: 's-chop-3' } } : m)), third];
    const bundle = testBundle({ moves });
    expect(checkContent({ ...bundle }).problems).toEqual([]);
    const sim = new Sim({ context: makeContext(bundle) }).start('s-chop').finish();
    expect(sim.started()).toEqual(['s-chop', 's-chop-2', 's-chop-3']);
    expect(sim.one('move_started', 's-chop-3').detail.linkOf).toBe('s-chop-2');
  });

  it('after a leap, the next part starts at the end of the landing recovery', () => {
    const sim = new Sim().start('s-leap');
    sim.until(() => sim.f.move?.moveId === 's-leap-2', 'part 2');
    const landed = sim.one('landed');
    // The landing tick plays the first recovery frame.
    expect(sim.one('move_recovery', 's-leap').time).toBe(landed.time);
    expect(sim.one('move_started', 's-leap-2').time).toBe(landed.time + move('s-leap').recovery - 1);
    expect(sim.one('move_ended', 's-leap').detail.reason).toBe('link');
    const { x, y } = sim.f.pos;
    expect(y).toBe(0);
    // The speed of the leap does not go on.
    sim.finish();
    expect(sim.f.pos.x).toBe(x);
  });

  it.each([
    ['hit', 'whiff', false], ['hit', 'guard', false], ['hit', 'hit', true], ['guard', 'guard', true], ['whiff', 'whiff', true], ['whiff', 'hit', false],
  ] as const)('with "on": ["%s"], a move with the result %s starts the part: %s', (on, result, starts) => {
    const sim = new Sim({ context: withMove('s-chop', { link: { to: 's-chop-2', on: [on] } }), gap: result === 'whiff' ? FAR : NEAR });
    if (result === 'guard') sim.hold(DUMMY, 0, 0, 'guard');
    sim.start('s-chop');
    sim.until(() => sim.all('move_ended').length > 0, 'the end of part 1');
    expect(sim.one('move_ended').detail.reason).toBe(starts ? 'link' : 'done');
    expect(sim.started()).toEqual(starts ? ['s-chop', 's-chop-2'] : ['s-chop']);
    expect(sim.f.status).toBe(starts ? 'move' : 'neutral');
  });

  it.each([['a hit', ['lp']], ['a grab', ['lp', 'lk']]] as const)('%s on the fighter in part 1 ends the series', (_what, buttons) => {
    // The strike of the player is too short for the dummy.
    const short = testHit({ fromFrame: 6, toFrame: 8, box: { ...move('s-chop').hits[0]!.box, x: 0, y: 6000, w: 500, h: 500 } });
    const sim = new Sim({ context: withMove('s-chop', { hits: [short] }), gap: NEAR }).start('s-chop').untilFrame('s-chop', 2);
    sim.hold(DUMMY, 0, 0, ...buttons);
    sim.finish();
    sim.tick(60);
    expect(sim.one('move_ended', 's-chop').detail.reason).toBe('hit');
    expect(sim.started()).toEqual(['s-chop']);
  });

  it('the series costs its meter one time and has one freeze, and a part has no motion', () => {
    const sim = new Sim().start('s-chop').finish();
    expect(sim.f.meter).toBe(2000);
    expect(sim.one('meter_changed').detail.cause).toBe('cost');
    expect(sim.one('freeze_started').detail.moveId).toBe('s-chop');
    expect(sim.one('motion_read').detail.moveId).toBe('s-chop');
  });

  it('no input starts a part, also when the meter is too low for the head', () => {
    // The parts come before their heads in the priority of the style.
    const ids = ctx.movesByStyle.get('brawler')!.map((m) => m.id);
    expect(ids.indexOf('s-chop-2')).toBeLessThan(ids.indexOf('s-chop'));
    const sim = new Sim({ meter: 0 }).give('s-chop');
    expect(sim.one('meter_short').detail.moveId).toBe('s-chop');
    sim.tick(60);
    expect(sim.started().filter((id) => String(id).startsWith('s-chop'))).toEqual([]);
  });

  it('a cancel goes into the head and not into a part', () => {
    const sim = new Sim({ gap: NEAR });
    sim.hold(PLAYER, 0, 0, 'lp');
    sim.until(() => sim.all('hit').length > 0, 'the hit of the jab');
    sim.tick(rules.hit.hitStop.light - 4);
    sim.start('s-chop');
    expect(sim.one('move_started', 's-chop').detail).toMatchObject({ cancelOf: 't-jab' });
  });

  it('no input replaces or cancels a part, and the fighter keeps its facing', () => {
    const sim = new Sim().start('s-chop').untilFrame('s-chop-2', 0);
    sim.hold(PLAYER, -1, 0, 'lp', 'lk');
    sim.finish();
    expect(sim.started()).toEqual(['s-chop', 's-chop-2']);
    expect(sim.f.facing).toBe(1);
    expect(sim.all('facing_changed')).toEqual([]);
  });

  it('the beam of a part ends before the next part starts, and it does all its hits', () => {
    const sim = new Sim({ gap: 20000 }).start('s-ray');
    sim.until(() => sim.f.move?.moveId === 's-ray-2', 'part 2');
    const ended = sim.one('beam_ended');
    expect(ended.detail.reason).toBe('done');
    expect(sim.one('move_started', 's-ray-2').time).toBe(ended.time + move('s-ray').recovery);
    expect(sim.all('hit')).toHaveLength(4);
  });

  it('a part starts only when its stance fits the fighter', () => {
    const context = withMove('s-leap', { endsOnLanding: false, active: 6, recovery: 3 });
    const sim = new Sim({ context }).start('s-leap').finish();
    expect(sim.one('move_ended').detail).toMatchObject({ moveId: 's-leap', reason: 'done' });
    expect(sim.f.status).toBe('air');
    sim.tick(60);
    expect(sim.started()).toEqual(['s-leap']);
  });

  it('the parts hit in one combo with one damage scale', () => {
    const sim = new Sim({ gap: NEAR });
    Object.assign(sim.dummy, { status: 'hitstun', ticksLeft: 200, combo: { hits: 4, damage: 0, scalePermille: 700, gravityPermille: 1000, lastHitTick: 0, shoves: 0 } });
    sim.start('s-chop').finish();
    expect(sim.all('hit').map((e) => [e.detail.moveId, e.detail.damage, e.detail.scalePermille, e.detail.comboHits]))
      .toEqual([['s-chop', 56, 700, 5], ['s-chop-2', 70, 700, 6]]);
  });

  it('a hit of a move with a link has no advantage value, and the last part has one', () => {
    for (const [name, guard] of [['hit', false], ['guarded', true]] as const) {
      const sim = new Sim({ gap: NEAR });
      if (guard) sim.hold(DUMMY, 0, 0, 'guard');
      sim.start('s-chop').finish();
      const [first, second] = sim.all(name).map((e) => e.detail.advantage);
      expect(first).toBeNull();
      expect(second).toEqual(expect.any(Number));
    }
  });

  it('each part has its own armor, with its own count', () => {
    const armor = (hits: number): Move['armor'] => ({ fromFrame: 1, toFrame: 8, hits, strengths: ['light'] });
    const context = makeContext(seriesBundle((m) => (m.id === 's-chop' ? { ...m, armor: armor(1) } : m.id === 's-chop-2' ? { ...m, armor: armor(3) } : m)));
    const sim = new Sim({ context }).start('s-chop');
    expect(sim.f.move!.armorLeft).toBe(1);
    sim.untilFrame('s-chop-2', 1);
    expect(sim.f.move!.armorLeft).toBe(3);
  });

  it('two runs with the same inputs have the same hash on each tick', () => {
    for (const id of ['s-chop', 's-leap', 's-ray']) expectSameHashes(() => new Sim({ gap: NEAR }).start(id).finish());
  });
});

describe('rule 5: a volley', () => {
  const { projectile, startup } = move('s-volley');
  const withVolley = (change: Partial<NonNullable<Move['projectile']>>): StepContext => withMove('s-volley', { projectile: { ...projectile!, ...change } });
  const spawns = (sim: Sim): number[] => sim.all('projectile_spawned').map((e) => e.time - sim.one('move_active', 's-volley').time);

  it('five objects leave, with 4 ticks between them, from the first active frame', () => {
    const sim = new Sim().start('s-volley').finish();
    expect(spawns(sim)).toEqual([0, 4, 8, 12, 16]);
    expect(sim.one('move_active').detail.frame).toBe(startup + 1);
    expect(new Set(sim.all('projectile_spawned').map((e) => e.detail.id)).size).toBe(5);
  });

  it('each object hits, and none of them stops the rhythm', () => {
    const sim = new Sim({ gap: 12000 }).start('s-volley').finish();
    sim.until(() => sim.state.projectiles.length === 0, 'the end of the objects');
    expect(spawns(sim)).toEqual([0, 4, 8, 12, 16]);
    expect(sim.all('hit').map((e) => e.detail.comboHits)).toEqual([1, 2, 3, 4, 5]);
  });

  it('after a hit on the fighter, the other objects do not leave, and the objects in the room fly on', () => {
    const sim = new Sim({ third: -6500 }).start('s-volley').untilFrame('s-volley', startup + 1);
    // The jab hits on its frame 5: that is one tick after object 2.
    sim.hold(THIRD, 0, 0, 'lp');
    sim.finish();
    expect(sim.one('move_ended').detail).toMatchObject({ moveId: 's-volley', reason: 'hit' });
    expect(sim.state.projectiles).toHaveLength(2);
    sim.tick(projectile!.lifeTicks);
    expect(spawns(sim)).toEqual([0, 4]);
    expect(sim.all('projectile_ended').map((e) => e.detail.reason)).toEqual(['life', 'life']);
  });

  it('an object does not leave while the fighter has "max" objects of the move in the room', () => {
    // Objects 1 and 2 end on their tick 10. So object 3 does not leave, and objects 4 and 5 do.
    const sim = new Sim({ context: withVolley({ max: 2, lifeTicks: 10 }) }).start('s-volley').finish();
    expect(spawns(sim)).toEqual([0, 4, 12, 16]);
  });

  it('a move with no volley fires one object, also with more active frames', () => {
    const sim = new Sim({ context: withVolley({ volley: undefined }) }).start('s-volley').finish();
    expect(spawns(sim)).toEqual([0]);
  });

  it('the count ends the volley before the last active frame', () => {
    const sim = new Sim({ context: withVolley({ volley: { count: 2, gapTicks: 3 } }) }).start('s-volley').finish();
    expect(spawns(sim)).toEqual([0, 3]);
  });

  it('two runs with the same inputs have the same hash on each tick', () => {
    expectSameHashes(() => new Sim({ gap: 12000 }).start('s-volley').finish());
  });
});

describe('the content check', () => {
  const problemsOf = (moves: Move[], styleMoves = moves.map((m) => m.id), easy?: { ground: EasyPart; air: EasyPart }): string[] => {
    const styles = [{ id: 'brawler', name: 'Brawler', moves: styleMoves, ...(easy ? { easy } : {}) }];
    return checkContent({ ...testBundle({ moves, styles }) }).problems.map((p) => p.message);
  };
  const all = [...testMoves(), ...seriesMoves()];
  const changed = (changes: Record<string, Partial<Move>>): Move[] => all.map((m) => ({ ...m, ...changes[m.id] }));
  const problems = (id: string, change: Partial<Move>): string[] => problemsOf(changed({ [id]: change }));

  it('wants a link to a part', () => {
    expect(problems('t-spin', { link: { to: 'nothing' } })).toEqual([
      't-spin: link: unknown move "nothing"', 'brawler: "t-spin" has a link to "nothing", and that is not a move of the style',
    ]);
    expect(problems('t-spin', { link: { to: 't-jab' } })).toEqual(['t-spin: link: "t-jab" needs "onlyFrom": "link"']);
  });

  it('wants exactly one link to each part', () => {
    expect(problems('s-chop', { link: undefined })).toEqual(['s-chop-2: a part of a series needs exactly one link to it, and it has none']);
    expect(problems('t-spin', { link: { to: 's-chop-2' } })).toEqual(['s-chop-2: a part of a series needs exactly one link to it, and it has "t-spin" and "s-chop"']);
  });

  it('refuses a loop', () => {
    const loop = 'the links make a loop, so nothing starts this part';
    expect(problemsOf(changed({ 's-chop': { link: undefined }, 's-chop-2': { link: { to: 's-chop-2' } } }))).toEqual([`s-chop-2: ${loop}`]);
    const third: Move = { ...move('s-chop-2'), id: 's-chop-3', link: { to: 's-chop-2' } };
    expect(problemsOf([...changed({ 's-chop': { link: undefined }, 's-chop-2': { link: { to: 's-chop-3' } } }), third]))
      .toEqual([`s-chop-2: ${loop}`, `s-chop-3: ${loop}`]);
  });

  it('wants the two moves of a link in the same style', () => {
    const without = (id: string): string[] => problemsOf(all, all.map((m) => m.id).filter((other) => other !== id));
    expect(without('s-chop-2')).toEqual(['brawler: "s-chop" has a link to "s-chop-2", and that is not a move of the style']);
    expect(without('s-chop')).toEqual(['brawler: "s-chop-2" is the part after "s-chop", and that is not a move of the style']);
  });

  it('refuses a cost, a freeze, a cancel and a kind of a part', () => {
    expect(problems('s-chop-2', { meterCost: 1000 })).toEqual(['s-chop-2: a part of a series costs no meter, and it has the cost 1000']);
    expect(problems('s-chop-2', { freezeTicks: 30 })).toEqual(['s-chop-2: a part of a series has no freeze, and it has 30 ticks']);
    expect(problems('s-chop-2', { cancels: [{ into: 'jump', on: ['hit'], fromFrame: 3, toFrame: 9 }] })).toEqual(['s-chop-2: a part of a series has no cancel']);
    expect(problems('s-chop-2', { hyperKind: 'martial' })).toEqual(['s-chop-2: a part of a series has no hyperKind: its head has it']);
    expect(problems('s-chop', { meterCost: 0 })).toEqual(['s-chop: a hyper costs meter: 1000 or 2000 points, and not 0']);
  });

  it('wants the name, the group, the strength and the input of the head', () => {
    const wrong = (field: string): string[] => [`s-chop-2: a part has the name, the group, the strength and the input of its head, but "s-chop" has another ${field}`];
    expect(problems('s-chop-2', { name: 'Other chop' })).toEqual(wrong('name'));
    expect(problems('s-chop-2', { group: 'special' })).toEqual(wrong('group'));
    expect(problems('s-chop-2', { strength: 'heavy' })).toEqual(wrong('strength'));
    expect(problems('s-chop-2', { input: { motion: 'none', buttons: ['lp', 'mp'] } })).toEqual(wrong('input'));
    expect(problems('s-chop-2', { input: { motion: 'qcf', buttons: ['mp', 'lp'] } })).toEqual([]);
  });

  it('wants a recovery for a beam with a link', () => {
    expect(problems('s-ray', { recovery: 0 })).toEqual(['s-ray: a beam with a link needs a recovery of 1 or more']);
  });

  it('takes a part that is faster than the window for the second button', () => {
    const special = { group: 'special', strength: 'special' } satisfies Partial<Move>;
    const head = { ...special, hyperKind: undefined, meterCost: 0, freezeTicks: 0 } satisfies Partial<Move>;
    expect(move('s-chop-2').startup).toBeLessThan(rules.input.multiPressTicks);
    expect(problemsOf(changed({ 's-chop': head, 's-chop-2': special }))).toEqual([]);
  });

  it('refuses a style whose only hyper for a cancel is a part', () => {
    const chops = all.filter((m) => ['t-jab', 't-upper', 't-shot', 's-chop-2'].includes(m.id));
    expect(problemsOf(chops)).toContain('brawler: "t-jab" cancels into "hyper", but the style has no such move');
  });

  it('refuses a part that the style lends', () => {
    const special = { group: 'special', strength: 'special' } satisfies Partial<Move>;
    const bundle = testBundle({ moves: changed({ 's-chop': { ...special, hyperKind: undefined, meterCost: 0, freezeTicks: 0 }, 's-chop-2': special }) });
    const styles = bundle.styles.map((s) => ({ ...s, lends: ['t-spin', 't-spin', 's-chop-2'] }));
    expect(checkContent({ ...bundle, styles }).problems.map((p) => p.message)).toEqual(['brawler: lends: "s-chop-2" is a part of a series, and no input starts it']);
  });

  it('the easy check skips a part: only the head needs a slot, and a part cannot have one', () => {
    // The table has four slots for the specials, so the volley is not in this style.
    const moves = all.filter((m) => m.id !== 's-volley');
    const none: EasyPart = { special: {}, hyper: {}, auto: [] };
    const table = (hyper: EasyPart['hyper']): string[] => problemsOf(moves, undefined, {
      ground: { special: { neutral: 't-shot', side: 't-rush', up: 't-rise', down: 't-spin' }, hyper, auto: [] }, air: none,
    });
    const slots = { neutral: 's-chop', side: 's-leap', up: 't-beam', down: 's-ray' };
    expect(table(slots)).toEqual([]);
    // A part with a name of its own would be a family of its own. The check of the links tells about the name, and the easy check says nothing.
    const renamed = moves.map((m) => (m.id === 's-chop-2' ? { ...m, name: 'Other chop' } : m));
    const easy = { ground: { special: { neutral: 't-shot', side: 't-rush', up: 't-rise', down: 't-spin' }, hyper: slots, auto: [] }, air: none };
    expect(problemsOf(renamed, undefined, easy)).toEqual([expect.stringMatching(/^s-chop-2: a part has the name/)]);
    expect(table({ ...slots, neutral: 's-chop-2' })).toEqual(['brawler: easy rule 1: ground.hyper.neutral: "s-chop-2" is a part of a series, and no input starts it']);
  });

  it('wants enough active frames and enough objects for a volley', () => {
    expect(problems('s-volley', { active: 16 })).toEqual(['s-volley: volley: 5 objects with a gap of 4 need 17 active frames or more, and the move has 16']);
    expect(problems('s-volley', { projectile: { ...move('s-volley').projectile!, max: 4 } })).toEqual(['s-volley: volley: projectile.max 4 is less than the count 5']);
  });
});
