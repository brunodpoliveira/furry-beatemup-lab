// The limits of the plane change: its start statuses, the buffer, a press toward no plane, the guard press in the startup, and a
// move in the recovery (docs/CONTRACT.md, "The plane change"). Each test plays through `step`.
import { describe, expect, it } from 'vitest';
import type { Button } from '../src/content/schema.ts';
import {
  BUTTON_ORDER, createGame, DUMMY, makeContext, PLAYER, step,
  type Command, type FighterState, type GameEvent, type GameState, type Sign, type StepContext,
} from '../src/core/index.ts';
import { buffBundle, planBundle, testContext } from './helpers/bundle.ts';

const ctx = testContext();
const { bufferTicks } = ctx.content.rules.input;
const FAR_X = 100000; // A place for the other fighter where it touches nobody.

interface Held {
  readonly x?: Sign;
  readonly z?: Sign;
  readonly buttons?: readonly Button[];
}

function inputOf(fighter: number, { x = 0, z = 0, buttons = [] }: Held): Command {
  return { kind: 'input', fighter, x, z, buttons: buttons.reduce((m, b) => m | (1 << BUTTON_ORDER.indexOf(b)), 0) };
}

/** Ticks count from 1. */
class Sim {
  state: GameState;
  readonly events: GameEvent[] = [];

  constructor(readonly context: StepContext = ctx) {
    this.state = createGame({ seed: 1, dummyControl: 'player', playerMeter: 3000 }, context);
    this.other.pos.x = FAR_X;
  }

  get player(): FighterState {
    return this.state.fighters[PLAYER]!;
  }

  get other(): FighterState {
    return this.state.fighters[DUMMY]!;
  }

  send(...commands: Command[]): this {
    const result = step(this.state, commands, this.context);
    this.state = result.state;
    this.events.push(...result.events);
    return this;
  }

  hold(held: Held, count = 1): this {
    for (let i = 0; i < count; i++) this.send(inputOf(PLAYER, held));
    return this;
  }

  /** The ticks of these events. */
  ticks(name: GameEvent['name']): number[] {
    return this.events.filter((e) => e.name === name).map((e) => e.time + 1);
  }

  details(name: GameEvent['name']): GameEvent['detail'][] {
    return this.events.filter((e) => e.name === name).map((e) => e.detail);
  }
}

/** A fighter in a plane change to the front plane, after the tick `tick`. */
const changing = (tick: number): Sim => new Sim().hold({ buttons: ['plane-front'] }).hold({}, tick - 1);

describe('the statuses that permit a start', () => {
  it.each([['a dash', ctx], ['a run', makeContext(planBundle())]] as const)('starts from %s and stops the fighter', (_, context) => {
    const sim = new Sim(context).hold({ x: 1 }).hold({}).hold({ x: 1 }).hold({ x: 1 }, 3);
    expect(sim.player.status).toBe('dash');
    const { x } = sim.player.pos;
    sim.hold({ x: 1, buttons: ['plane-back'] });
    expect(sim.player).toMatchObject({ status: 'plane', planeTo: 0, vel: { x: 0 } });
    sim.hold({ x: 1 }, 16);
    expect(sim.player).toMatchObject({ status: 'plane', pos: { x, z: 5000 }, vel: { x: 0 } });
    sim.hold({});
    expect(sim.player.status).toBe('neutral');
  });

  it('starts from the status crouch', () => {
    const sim = new Sim();
    sim.player.status = 'crouch';
    sim.hold({ buttons: ['plane-front'] });
    expect(sim.player).toMatchObject({ status: 'plane', planeTo: 2 });
  });

  const buffs = makeContext(buffBundle());
  const soar = buffs.content.moves.findIndex((m) => m.id === 'b-soar');
  const inAir = { grounded: false, pos: { x: 50000, y: 15000, z: 15000 } };
  it.each<[string, Partial<FighterState>, StepContext?]>([
    ['the air', { status: 'air', ...inAir }],
    ['a flight', { status: 'air', ...inAir, buff: { move: soar, ticksLeft: 100, style: -1 } }, buffs],
    ['a back dash', { status: 'backdash' }],
    ['a jump startup', { status: 'jumpstart' }],
    ['a hit stun', { status: 'hitstun' }],
    ['a guard stun', { status: 'blockstun' }],
    ['a launch', { status: 'launched', ...inAir }],
    ['a knockdown', { status: 'knockdown' }],
    ['a get-up', { status: 'getup' }],
    ['a throw', { status: 'thrown' }],
  ])('does not start in %s', (_, change, context) => {
    const sim = new Sim(context);
    Object.assign(sim.player, { ticksLeft: 40, ...change });
    sim.hold({ buttons: ['plane-front'] }).hold({}, bufferTicks + 1);
    expect(sim.player.status).toBe(change.status);
    expect(sim.events.filter((e) => e.name.startsWith('plane_'))).toEqual([]);
    expect(sim.player.pos.z).toBe(15000);
  });

  it('does not start in a move', () => {
    const sim = new Sim().hold({ buttons: ['lp'] }).hold({ buttons: ['plane-front'] }).hold({}, 20);
    expect(sim.details('move_ended')).toMatchObject([{ moveId: 't-jab', reason: 'done', frames: 14 }]);
    expect(sim.ticks('plane_change_started')).toEqual([]);
  });
});

describe('the press of a plane button', () => {
  /** The other fighter hits the guard of the player with a jab. The player presses the button on the tick `press`. */
  const guardStun = (press: number): Sim => {
    const sim = new Sim();
    sim.other.pos.x = sim.player.pos.x + 6000;
    sim.send(inputOf(PLAYER, { buttons: ['guard'] }), inputOf(DUMMY, { buttons: ['lp'] }));
    for (let tick = 2; tick <= 40; tick++) sim.hold({ buttons: tick === press ? ['guard', 'plane-back'] : ['guard'] });
    return sim;
  };

  it('waits in the last 6 ticks of a guard stun, and starts on the first free tick', () => {
    const free = guardStun(0).events.find((e) => e.name === 'status_changed' && e.detail.from === 'blockstun')!.time + 1;
    expect(free).toBeGreaterThan(10);
    for (let before = 0; before <= bufferTicks; before++) {
      expect(guardStun(free - before).ticks('plane_change_started'), `${before} ticks before`).toEqual([free]);
    }
    expect(guardStun(free - bufferTicks - 1).ticks('plane_change_started')).toEqual([]);
  });

  it.each([['plane-back', 'back', 5000], ['plane-front', 'front', 25000]] as const)('is refused for %s on the last plane', (button, side, z) => {
    const sim = new Sim();
    sim.player.pos.z = z;
    sim.hold({ buttons: [button] });
    expect(sim.player.input.presses.some((p) => !p.used)).toBe(false);
    sim.hold({}, 10);
    expect(sim.details('plane_change_refused')).toEqual([{ fighter: PLAYER, side }]);
    expect(sim.ticks('plane_change_refused')).toEqual([1]);
    expect(sim.ticks('plane_change_started')).toEqual([]);
    expect(sim.player).toMatchObject({ status: 'neutral', planeTo: -1, pos: { z } });
  });

  it('does not stop a dash when it is refused', () => {
    const sim = new Sim();
    sim.player.pos.z = 25000;
    sim.hold({ x: 1 }).hold({}).hold({ x: 1 }).hold({ x: 1, buttons: ['plane-front'] });
    expect(sim.ticks('plane_change_refused')).toEqual([4]);
    expect(sim.player).toMatchObject({ status: 'dash', vel: { x: 917 } });
  });

  it('starts nothing with the two buttons on one tick, and the two presses leave the buffer', () => {
    const sim = new Sim().hold({ buttons: ['plane-back', 'plane-front'] });
    expect(sim.player.input.presses.some((p) => !p.used)).toBe(false);
    sim.hold({}, 10);
    expect(sim.events.filter((e) => e.name.startsWith('plane_'))).toEqual([]);
    expect(sim.player.status).toBe('neutral');
  });

  it('counts the older one of two waiting presses first', () => {
    const sim = new Sim();
    Object.assign(sim.player, { status: 'hitstun', ticksLeft: 3 });
    sim.hold({ buttons: ['plane-front'] }).hold({ buttons: ['plane-back'] }).hold({}, 20);
    expect(sim.details('plane_change_started')).toEqual([{ fighter: PLAYER, from: 1, to: 2 }]);
    expect(sim.ticks('plane_change_started')).toEqual([4]);
  });
});

describe('the guard press in the startup', () => {
  it.each([1, 2, 3])('ends the change on tick %i', (tick) => {
    const sim = tick === 1 ? new Sim().hold({ buttons: ['plane-front', 'guard'] }) : changing(tick - 1).hold({ buttons: ['guard'] });
    expect(sim.player).toMatchObject({ status: 'guard', planeTo: -1, pos: { z: 15000 }, vel: { x: 0, z: 0 } });
    expect(sim.details('plane_change_ended')).toEqual([{ fighter: PLAYER, plane: 1, reason: 'guard' }]);
    expect(sim.ticks('plane_change_ended')).toEqual([tick]);
    sim.hold({ buttons: ['guard'] }, 20);
    expect(sim.player).toMatchObject({ status: 'guard', pos: { z: 15000 } });
    expect(sim.ticks('plane_change_started')).toEqual([1]);
    expect(sim.ticks('plane_changed')).toEqual([]);
  });

  it('does not end the change on tick 4', () => {
    const sim = changing(3).hold({ buttons: ['guard'] }).hold({ buttons: ['guard'] }, 13);
    expect(sim.player).toMatchObject({ status: 'plane', pos: { z: 25000 } });
    expect(sim.details('plane_change_ended')).toEqual([{ fighter: PLAYER, plane: 2, reason: 'done' }]);
  });

  it('needs a new press: a guard press from before the plane press does not end the change', () => {
    const sim = new Sim().hold({ buttons: ['guard'] }).hold({ buttons: ['guard', 'plane-front'] }).hold({ buttons: ['guard'] });
    expect(sim.player.status).toBe('plane');
    expect(sim.hold({}).player.status).toBe('plane');
    const again = new Sim().hold({ buttons: ['guard'] }).hold({ buttons: ['plane-front'] }).hold({ buttons: ['guard'] });
    expect(again.player.status).toBe('guard');
  });

  it('counts a press in a freeze on the first tick after it', () => {
    const sim = changing(2);
    sim.state.freeze = 10;
    sim.hold({}, 4).hold({ buttons: ['guard'] }, 6);
    expect(sim.player.status).toBe('plane');
    sim.hold({ buttons: ['guard'] });
    expect(sim.player.status).toBe('guard');
    expect(sim.ticks('plane_change_ended')).toEqual([13]);
  });
});

describe('a move in the recovery', () => {
  it('starts on tick 12 from a press on the ticks 6 to 12, and it ends the change', () => {
    for (let press = 6; press <= 12; press++) {
      const sim = changing(press - 1).hold({ buttons: ['lp'] }).hold({}, 12 - press);
      expect(sim.ticks('move_started'), `press on ${press}`).toEqual([12]);
      expect(sim.player).toMatchObject({ status: 'move', planeTo: -1, move: { moveId: 't-jab', frame: 1 }, pos: { z: 25000 } });
      expect(sim.ticks('plane_change_ended')).toEqual([12]);
      expect(sim.details('plane_change_ended')).toEqual([{ fighter: PLAYER, plane: 2, reason: 'done' }]);
      sim.hold({}, 20);
      expect(sim.player).toMatchObject({ status: 'neutral', pos: { z: 25000 } });
      expect(sim.ticks('plane_change_ended')).toHaveLength(1);
    }
  });

  it('does not start from a press on tick 5: the press is too old on tick 12', () => {
    expect(changing(4).hold({ buttons: ['lp'] }).hold({}, 20).ticks('move_started')).toEqual([]);
  });

  it.each([13, 17, 18])('starts on tick %i from a press on that tick, with one end of the change', (tick) => {
    const sim = changing(tick - 1).hold({ buttons: ['lp'] }).hold({}, 5);
    expect(sim.ticks('move_started')).toEqual([tick]);
    expect(sim.ticks('plane_change_ended')).toEqual([Math.min(tick, 17)]);
    expect(sim.player.planeTo).toBe(-1);
  });

  it('keeps the facing on tick 17, and turns to the stick on tick 18', () => {
    for (const [tick, facing] of [[17, 1], [18, -1]] as const) {
      const sim = changing(tick - 1).hold({ x: -1, buttons: ['lp'] });
      expect(sim.player, `tick ${tick}`).toMatchObject({ status: 'move', facing });
    }
  });

  it.each<[string, readonly Held[]]>([
    ['t-upper', [{ x: 1, buttons: ['hp'] }]],
    ['t-throw', [{ buttons: ['lp', 'lk'] }]],
    ['t-shot', [{ z: 1 }, { x: 1, z: 1 }, { x: 1, buttons: ['lp'] }]],
    ['t-beam', [{ z: 1 }, { x: 1, z: 1 }, { x: 1 }, { z: 1 }, { x: 1, z: 1 }, { x: 1, buttons: ['lp'] }]],
  ])('starts %s', (moveId, inputs) => {
    const sim = changing(9 - inputs.length);
    for (const held of inputs) sim.hold(held);
    // The stick stays: the motion `forward` reads it on the tick of the start.
    const stick: Held = { x: inputs.at(-1)?.x ?? 0 };
    sim.hold(stick, 2);
    expect(sim.player.status).toBe('plane');
    sim.hold(stick);
    expect(sim.details('move_started')).toMatchObject([{ moveId, cancelOf: null }]);
    expect(sim.ticks('move_started')).toEqual([12]);
  });
});

describe('a stop in a plane change', () => {
  it.each([2, 6, 14])('adds the 30 ticks of a freeze after tick %i', (tick) => {
    const sim = changing(tick);
    const { z } = sim.player.pos;
    sim.state.freeze = 30;
    sim.hold({}, 30);
    expect(sim.player).toMatchObject({ status: 'plane', pos: { z } });
    sim.hold({}, 18 - tick);
    expect(sim.ticks('plane_change_ended')).toEqual([47]);
    expect(sim.player).toMatchObject({ status: 'neutral', pos: { z: 25000 } });
  });

  it('adds the ticks of a hit stop', () => {
    const sim = changing(6);
    sim.player.hitStop = 9;
    sim.hold({}, 9 + 12);
    expect(sim.ticks('plane_changed')).toEqual([16]);
    expect(sim.ticks('plane_change_ended')).toEqual([26]);
  });
});
