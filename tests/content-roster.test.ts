// The roster in content/ and the rules of its schema: the body plan, the own movement values and `reachDown` (task 0401).
import { describe, expect, it } from 'vitest';
import { checkContent } from '../src/content/check.ts';
import type { ContentBundle, FighterDef } from '../src/content/schema.ts';
import { goesOver } from '../src/drivers/roster.ts';
import { loadContext } from './helpers/context.ts';
import { testBundle, testFighter, testHit, testMoves } from './helpers/bundle.ts';

const { content, movesByStyle } = loadContext();

function fighter(id: string): FighterDef {
  const def = content.fighters.find((f) => f.id === id);
  if (!def) throw new Error(`no fighter ${id}`);
  return def;
}

function problemsOf(overrides: Partial<ContentBundle>): string {
  return checkContent({ ...testBundle(overrides) }).problems.map((p) => `${p.file}: ${p.message}`).join('\n');
}

/** The problems of a fox with these raw values. They can be wrong for the type on purpose. */
function foxWith(change: Readonly<Record<string, unknown>>): string {
  return problemsOf({ fighters: [{ ...testFighter('fox'), ...change } as FighterDef, testFighter('dummy')] });
}

describe('the schema of a fighter', () => {
  it.each(['biped', 'quad', 'slime', 'tentacle'])('takes the body plan %s', (bodyPlan) => {
    expect(foxWith({ bodyPlan })).toBe('');
  });

  it('refuses a wrong body plan and a missing one', () => {
    expect(foxWith({ bodyPlan: 'centaur' })).toMatch(/fighters.json: .*bodyPlan/s);
    expect(foxWith({ bodyPlan: undefined })).toMatch(/fighters.json: .*bodyPlan/s);
  });

  it('takes a part of the movement values', () => {
    expect(foxWith({ movement: {} })).toBe('');
    expect(foxWith({ movement: { walkSpeedX: 300, dashTicks: 10 } })).toBe('');
  });

  it.each([
    ['a speed of 0', { walkSpeedX: 0 }, /walkSpeedX/],
    ['a speed below 0', { dashSpeed: -5 }, /dashSpeed/],
    ['a float', { jumpSpeedX: 1.5 }, /jumpSpeedX/],
    ['an unknown value', { swimSpeed: 5 }, /swimSpeed/],
    ['a value that is the same for every fighter', { gravity: 40 }, /gravity/],
  ])('refuses %s in the movement', (_, movement, message) => {
    expect(foxWith({ movement })).toMatch(message);
  });

  it('refuses a jump that is as high as the smallest follow jump, from the value of the fighter', () => {
    expect(foxWith({ movement: { jumpSpeedY: 1249 } })).toBe('');
    expect(foxWith({ movement: { jumpSpeedY: 1250 } })).toBe(
      'fighters.json: fox: movement.jumpSpeedY 1250 must be less than movement.followJump.minSpeedY 1250 of the rules',
    );
  });

  it('refuses a back dash that is shorter than its safe ticks, also when only one of the two values is own', () => {
    expect(foxWith({ movement: { backdashTicks: 6 } })).toBe('');
    expect(foxWith({ movement: { backdashTicks: 5 } })).toMatch(/fox: movement.backdashSafeTicks 6 must not be more than backdashTicks 5/);
    expect(foxWith({ movement: { backdashSafeTicks: 15 } })).toMatch(/backdashSafeTicks 15 must not be more than backdashTicks 14/);
  });

  it('takes a hit that reaches down, and refuses a reach below 0', () => {
    const withReach = (reachDown: number): string =>
      problemsOf({ moves: testMoves().map((m) => (m.id === 't-jab' ? { ...m, hits: [testHit({ reachDown })] } : m)) });
    expect(withReach(4000)).toBe('');
    expect(withReach(-1)).toMatch(/moves.json: .*reachDown/s);
  });
});

/** The fighters with a style, a health and a movement of their own. The test of that style proves the values. */
const OWN_VALUES: ReadonlySet<string> = new Set(['protogen', 'wolf', 'dragon', 'sergal', 'bear', 'hare']);

/** The fighters of the tasks 0601 and 0762, in the order of the content: id, name, species, body plan, body type, style, base fighter. */
const NEW_FIGHTERS = [
  ['protogen', 'Diode', 'protogen', 'biped', 'normal', 'beamtech', 'fox'],
  ['wolf', 'Tithe', 'wolf', 'biped', 'normal', 'leech', 'fox'],
  ['dragon', 'Scoria', 'dragon', 'biped', 'large', 'bruiser', 'fox'],
  ['sergal', 'Gloam', 'sergal', 'biped', 'normal', 'shadow', 'fox'],
  ['bear', 'Burl', 'bear', 'biped', 'large', 'grappler', 'fox'],
  ['tiger', 'Saffron', 'tiger', 'biped', 'normal', 'brawler', 'fox'],
  ['rabbit', 'Clover', 'rabbit', 'biped', 'normal', 'brawler', 'fox'],
  ['quad-wolf', 'Tundra', 'wolf', 'quad', 'normal', 'feral', 'quad'],
  ['quad-panther', 'Soot', 'panther', 'quad', 'normal', 'feral', 'quad'],
  ['slime-cat', 'Gumdrop', 'cat', 'slime', 'normal', 'ooze', 'slime'],
  ['slime-dragon', 'Tarn', 'dragon', 'slime', 'normal', 'ooze', 'slime'],
  ['tent-kraken', 'Brine', 'kraken', 'tentacle', 'normal', 'tendril', 'tentacle'],
  // The hare has the model of the rabbit until its own one is in the shell.
  ['hare', 'Mesquite', 'rabbit', 'biped', 'normal', 'gunslinger', 'fox'],
] as const;

describe('the roster', () => {
  it('has a fighter for each body plan and for each new species, each with its own name', () => {
    expect(content.fighters.map((f) => [f.id, f.bodyPlan, f.styleId])).toEqual([
      ['fox', 'biped', 'brawler'], ['dummy', 'biped', 'brawler'], ['quad', 'quad', 'feral'], ['slime', 'slime', 'ooze'], ['tentacle', 'tentacle', 'tendril'],
      ...NEW_FIGHTERS.map(([id, , , bodyPlan, , styleId]) => [id, bodyPlan, styleId]),
    ]);
    expect(content.fighters.filter((f) => f.bodyType !== 'normal').map((f) => [f.id, f.bodyType])).toEqual([['dragon', 'large'], ['bear', 'large']]);
    expect(new Set(content.fighters.map((f) => f.name)).size).toBe(content.fighters.length);
  });

  it.each(NEW_FIGHTERS)('has %s (%s, %s, %s, %s) with the style %s, and the body of %s', (id, name, species, bodyPlan, bodyType, styleId, base) => {
    const { health, boxes, movement, mass, ...own } = fighter(id);
    expect(own).toEqual({ id, name, species, bodyPlan, bodyType, styleId });
    // The base is the first fighter of the body plan.
    expect(content.fighters.find((f) => f.bodyPlan === bodyPlan)?.id).toBe(base);
    const first = fighter(base);
    expect(boxes).toEqual(first.boxes);
    // The mass data belongs to the body too. Only the slimes have it.
    expect(mass).toEqual(first.mass);
    expect(mass !== undefined).toBe(bodyPlan === 'slime');
    // The others also have the health and the movement of the base.
    if (OWN_VALUES.has(id)) expect(styleId).not.toBe(first.styleId);
    else expect({ health, movement }).toEqual({ health: first.health, movement: first.movement });
  });

  it('has bodies of different shapes: a long low one, a wide low one and a tall core', () => {
    const [fox, quad, slime, tentacle] = ['fox', 'quad', 'slime', 'tentacle'].map((id) => fighter(id).boxes.stand);
    if (!fox || !quad || !slime || !tentacle) throw new Error('a body is missing');
    expect(quad.w).toBeGreaterThan(quad.h);
    expect(slime.w).toBeGreaterThan(slime.h);
    expect(tentacle.h).toBeGreaterThan(tentacle.w);
    // The slime is the lowest one. The quad is the longest one.
    expect(Math.min(fox.h, quad.h, tentacle.h)).toBeGreaterThan(slime.h);
    expect(Math.max(fox.w, slime.w, tentacle.w)).toBeLessThan(quad.w);
  });

  it('has no push box that is larger than the body', () => {
    for (const { id, boxes } of content.fighters) expect(boxes.push.w, id).toBeLessThanOrEqual(boxes.stand.w);
  });

  it('gives each ground move of the brawler a hit box that is as low as every standing body', () => {
    const missed: string[] = [];
    for (const m of movesByStyle.get('brawler') ?? []) {
      if (m.stance !== 'ground' || m.type === 'grab') continue;
      // The low edges of its hits. A projectile flies at the height of its start point.
      const lows = [
        ...m.hits.map((h) => h.box.y - (h.reachDown ?? 0)),
        ...(m.projectile ? [m.projectile.offset.y + m.projectile.hit.box.y - (m.projectile.hit.reachDown ?? 0)] : []),
        ...(m.beam ? [m.beam.box.y - (m.beam.hit.reachDown ?? 0)] : []),
      ];
      for (const f of content.fighters) {
        if (lows.some((y) => y >= f.boxes.stand.h)) missed.push(`${m.id} goes over ${f.id}`);
      }
    }
    expect(missed).toEqual([]);
  });

  it('has one known gap with the scale of the bodies: high strikes of the brawler on a large body go over the slime', () => {
    // `reachDown` scales with the body, so a larger fighter does not reach down to the same height. The roster scenario
    // leaves these normals out. When the data or the box rule closes the gap, this list gets empty.
    // The bruiser and the grappler have a longer `reachDown`, so no fighter of the content is in the list. The large
    // fighter with the style of the fox is in this test only.
    const largeFox: FighterDef = { ...fighter('fox'), id: 'large-fox', bodyType: 'large' };
    const over = [...content.fighters, largeFox].flatMap((attacker) => (movesByStyle.get(attacker.styleId) ?? [])
      .filter((m) => m.stance === 'ground' && m.hits.length > 0)
      .flatMap((m) => content.fighters.filter((target) => goesOver(m, attacker, target, content.rules)).map((target) => `${attacker.id} ${m.id} ${target.id}`)));
    const slimes = content.fighters.filter((f) => f.bodyPlan === 'slime').map((f) => f.id);
    expect(over.sort()).toEqual([
      'cross', 'dash-kicks-h', 'dash-kicks-l', 'dash-kicks-m', 'hook', 'jab', 'roundhouse', 'side-kick',
    ].flatMap((id) => slimes.map((slime) => `${largeFox.id} ${id} ${slime}`)).sort());
  });
});

describe('the hypers of the roster', () => {
  it.each(content.styles.map((s) => s.id))('%s has three hypers, one for each pair, and two kinds or more', (style) => {
    // A part of a series is not a hyper of its own: only the move before it starts it.
    const hypers = (movesByStyle.get(style) ?? []).filter((m) => m.group === 'hyper' && m.onlyFrom !== 'link');
    expect(hypers.map(({ input }) => `${input.motion} ${[...input.buttons].sort().join('+')}`).sort()).toEqual(['qcf hk+hp', 'qcf lk+mk', 'qcf lp+mp']);
    expect(hypers.filter((m) => !m.hyperKind).map((m) => m.id)).toEqual([]);
    expect(new Set(hypers.map((m) => m.hyperKind)).size).toBeGreaterThanOrEqual(2);
  });
});

describe('the armor in the rules', () => {
  const withArmor = (armor: object): string => {
    const { rules } = testBundle();
    return problemsOf({ rules: { ...rules, hit: { ...rules.hit, armor: armor as typeof rules.hit.armor } } });
  };

  it('is light and medium for the large body, and nothing for the others', () => {
    expect(content.rules.hit.armor).toEqual({ cub: [], normal: [], large: ['light', 'medium'] });
  });

  it('refuses an unknown strength, a missing body type and a strength that comes two times', () => {
    expect(withArmor({ cub: ['light'], normal: [], large: ['heavy'] })).toBe('');
    expect(withArmor({ cub: [], normal: [], large: ['huge'] })).toMatch(/rules.json: .*armor/s);
    expect(withArmor({ cub: [], large: [] })).toMatch(/rules.json: .*normal/s);
    expect(withArmor({ cub: [], normal: [], large: ['light', 'light'] })).toBe('rules.json: hit.armor.large names a strength two times');
  });
});
