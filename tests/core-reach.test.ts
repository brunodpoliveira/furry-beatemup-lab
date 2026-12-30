// The z band of each body and of each hit: it comes from the plane table and from `reach` (task 1103).
// Proposal, not confirmed by Bruno: each number of the plane table.
import { describe, expect, it } from 'vitest';
import type { BodyType, Box, Button, Move, Rules } from '../src/content/schema.ts';
import {
  bodyScale, BUTTON_ORDER, createGame, DUMMY, hitBox, hurtBox, placeBox, planeOf, PLAYER, pushBox, pushTick, step,
  type FighterState, type GameEvent, type GameState, type StepContext,
} from '../src/core/index.ts';
import { testContext, testFighter, testMoves, testRules } from './helpers/bundle.ts';

type Reach = Box['reach'];
type Kind = 'strike' | 'projectile' | 'beam' | 'grab';
const REACHES: readonly Reach[] = [0, 1, 2];
const BODIES: readonly BodyType[] = ['cub', 'normal', 'large'];

const BUTTON: Readonly<Record<Kind, Button>> = { strike: 'lp', projectile: 'mp', beam: 'mk', grab: 'hk' };

/** One move of each kind with this reach, on one button each. The beam has one active tick, so it hits one time. */
function movesOf(reach: Reach | undefined): Move[] {
  const base = new Map(testMoves().map((m) => [m.id, m]));
  const of = (id: string, kind: Kind, change: Partial<Move>): Move => ({
    ...base.get(id)!, group: 'normal', input: { motion: 'none', buttons: [BUTTON[kind]] }, cancels: [], freezeTicks: 0, meterCost: 0, ...change,
  });
  const [jab, shot, beam, toss] = ['t-jab', 't-shot', 't-beam', 't-throw'].map((id) => base.get(id)!) as [Move, Move, Move, Move];
  const wide = (box: Box): Box => ({ ...box, reach: reach ?? 0 });
  return [
    of('t-jab', 'strike', { hits: jab.hits.map((h) => ({ ...h, box: wide(h.box) })) }),
    of('t-shot', 'projectile', { projectile: { ...shot.projectile!, hit: { ...shot.projectile!.hit, box: wide(shot.projectile!.hit.box) } } }),
    of('t-beam', 'beam', { active: 1, beam: { ...beam.beam!, box: wide(beam.beam!.box) } }),
    of('t-throw', 'grab', { grab: { ...toss.grab!, ...(reach === undefined ? {} : { reach }) } }),
  ];
}

function contextOf(reach: Reach | undefined, body: BodyType = 'normal', rules: Rules = testRules()): StepContext {
  return testContext({ rules, moves: movesOf(reach), fighters: [testFighter('fox', { bodyType: body }), testFighter('dummy', { bodyType: body })] });
}

/** The player near the back wall, and the dummy in front of it along the stage and `distance` toward the camera. */
function roomOf(ctx: StepContext, distance: number): GameState {
  const state = createGame({ seed: 1 }, ctx);
  const [player, dummy] = [state.fighters[PLAYER]!, state.fighters[DUMMY]!];
  player.pos = { x: 60000, y: 0, z: 2500 };
  dummy.pos = { x: 66000, y: 0, z: 2500 + distance };
  // The plane where it is, so the dummy stays at this z.
  state.training.dummyPlane = (['back', 'middle', 'front'] as const)[planeOf(dummy.pos.z, ctx)]!;
  return state;
}

/** Presses the button of this kind of move and plays 60 ticks. */
function play(state: GameState, kind: Kind, ctx: StepContext): GameEvent[] {
  const events: GameEvent[] = [];
  const buttons = 1 << BUTTON_ORDER.indexOf(BUTTON[kind]);
  let now = state;
  for (let i = 0; i < 60; i++) {
    const result = step(now, i < 2 ? [{ kind: 'input', fighter: PLAYER, x: 0, z: 0, buttons: i === 0 ? buttons : 0 }] : [], ctx);
    now = result.state;
    events.push(...result.events);
  }
  return events;
}

const count = (events: readonly GameEvent[], name: GameEvent['name']): number => events.filter((e) => e.name === name).length;
const band = ({ z0, z1 }: { z0: number; z1: number }): [number, number] => [z0, z1];

describe('the band of a body', () => {
  const statuses: Partial<FighterState>[] = [{ status: 'neutral' }, { status: 'crouch' }, { status: 'air', grounded: false }];

  it.each(BODIES)('is 2500 to each side for a %s body, in each status, and the size of its boxes does not count', (bodyType) => {
    // The wide boxes of a slime.
    const wide =testFighter('fox', {
      bodyType, bodyPlan: 'slime',
      boxes: { stand: { w: 9000, h: 8000 }, crouch: { w: 9000, h: 7000 }, air: { w: 9000, h: 8000 }, push: { w: 8000 } },
    });
    for (const def of [testFighter('fox', { bodyType }), wide]) {
      const ctx = testContext({ fighters: [def, testFighter('dummy')] });
      const f = createGame({ seed: 1 }, ctx).fighters[PLAYER]!;
      for (const status of statuses) expect(band(hurtBox({ ...f, ...status }, ctx))).toEqual([12500, 17500]);
      expect(band(pushBox(f, ctx))).toEqual([12500, 17500]);
    }
  });

  it.each([[4999, true], [5000, false]])('with a z distance of %i between two bodies at the same x, a push comes: %s', (distance, pushes) => {
    const ctx = contextOf(0);
    const state = roomOf(ctx, distance);
    const [player, dummy] = [state.fighters[PLAYER]!, state.fighters[DUMMY]!];
    dummy.pos.x = player.pos.x;
    pushTick(state, ctx, []);
    expect(dummy.pos.x !== player.pos.x).toBe(pushes);
  });
});

describe('the band of a hit box', () => {
  it.each([[0, 2500], [1, 12500], [2, 22500]] as const)('of reach %i is %i to each side, for each body scale', (reach, half) => {
    const at = { x: 60000, y: 0, z: 15000 };
    for (const bodyType of BODIES) {
      const ctx = contextOf(reach, bodyType);
      const scale = bodyScale(createGame({ seed: 1 }, ctx).fighters[PLAYER]!, ctx);
      const box: Box = { x: 2000, y: 9000, w: 7000, h: 3000, reach };
      expect(band(placeBox(box, at, 1, scale, ctx))).toEqual([15000 - half, 15000 + half]);
      expect(band(hitBox(box, { reachDown: 4000 }, at, -1, scale, ctx))).toEqual([15000 - half, 15000 + half]);
    }
  });

  it('comes from the plane table', () => {
    const rules = testRules();
    rules.planes = { ...rules.planes, zTmm: [3000, 11000, 19000], bodyBandTmm: 1000, hitBandTmm: 2000 };
    const ctx = contextOf(1, 'normal', rules);
    expect(count(play(roomOf(ctx, 8000 + 2999), 'strike', ctx), 'hit')).toBe(1);
    expect(count(play(roomOf(ctx, 8000 + 3000), 'strike', ctx), 'hit')).toBe(0);
    expect(count(play(roomOf(ctx, 8000 + 2999), 'grab', ctx), 'grab_connected')).toBe(1);
    expect(count(play(roomOf(ctx, 8000 + 3000), 'grab', ctx), 'grab_connected')).toBe(0);
  });
});

describe.each(['strike', 'projectile', 'beam'] as const)('a %s', (kind) => {
  it.each(REACHES)('of reach %i touches a body up to the end of its band', (reach) => {
    const ctx = contextOf(reach);
    const end = 5000 + reach * 10000;
    expect(count(play(roomOf(ctx, end - 1), kind, ctx), 'hit')).toBe(1);
    expect(count(play(roomOf(ctx, end), kind, ctx), 'hit')).toBe(0);
  });

  it('of reach 0 does not touch a target on the next plane, and one of reach 1 does', () => {
    for (const [reach, hits] of [[0, 0], [1, 1]] as const) {
      const ctx = contextOf(reach);
      expect(count(play(roomOf(ctx, 10000), kind, ctx), 'hit'), `reach ${reach}`).toBe(hits);
    }
  });
});

describe('a grab', () => {
  it.each([[undefined, 4999, true], [undefined, 5000, false], [1, 14999, true], [1, 15000, false], [2, 24999, true], [2, 25000, false]] as const)(
    'with the reach %s at a z distance of %i connects: %s', (reach, distance, connects) => {
      const ctx = contextOf(reach);
      const events = play(roomOf(ctx, distance), 'grab', ctx);
      expect([count(events, 'grab_connected'), count(events, 'grab_missed')]).toEqual(connects ? [1, 0] : [0, 1]);
    });

  it.each([[10000, 0, 2], [0, 10000, DUMMY]])('of two targets at the same x, with the z distances %i and %i, takes the fighter %i', (first, second, taken) => {
    const ctx = contextOf(2);
    const state = roomOf(ctx, first);
    const third = structuredClone(state.fighters[DUMMY]!);
    third.id = 2;
    third.pos.z = 2500 + second;
    state.fighters.push(third);
    const connected = play(state, 'grab', ctx).filter((e) => e.name === 'grab_connected');
    expect(connected.map((e) => e.detail.target)).toEqual([taken]);
  });
});
