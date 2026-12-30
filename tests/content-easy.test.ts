// The two `easy` blocks of the content and the rules of the content check for them (docs/styles/EASY.md).

import { describe, expect, it } from 'vitest';
import { checkContent } from '../src/content/check.ts';
import type { Button, ContentBundle, EasyPart, Move, Style } from '../src/content/schema.ts';
import { loadAndCheckContent } from '../tools/content.ts';
import { testBundle, testMove, testMoves, testRules } from './helpers/bundle.ts';

type Easy = NonNullable<Style['easy']>;
type Problems = string[];

const loaded = loadAndCheckContent();
if (!loaded.bundle) throw new Error('the content is DIRTY');
const real: ContentBundle = loaded.bundle;

/** The table of the design text for the brawler. */
function brawlerEasy(): Easy {
  return {
    ground: {
      special: { neutral: 'fox-fire-m', side: 'dash-kicks-m', up: 'rising-fang-m', down: 'crescent-tail-m' },
      hyper: { neutral: 'nine-tail-flare', side: 'fang-ladder', down: 'wildfire-chase' },
      auto: ['jab', 'shin-kick', 'cross', 'side-kick', 'hook', 'roundhouse', 'sky-upper', 'jump'],
    },
    air: { special: {}, hyper: {}, auto: ['air-jab', 'air-knee', 'air-elbow', 'air-kick', 'hammer-fist', 'drop-kick'] },
  };
}

function problemsOf(bundle: ContentBundle): Problems {
  return checkContent({ ...bundle }).problems.map((p) => `${p.file}: ${p.message}`);
}

/** The problems of the real content when the brawler has this table. */
function withEasy(easy: Easy): Problems {
  return problemsOf({ ...real, styles: real.styles.map((s) => (s.id === 'brawler' ? { ...s, easy } : s)) });
}

/** The problems after a change in one part of the table of the brawler. */
function withPart(stance: keyof Easy, change: Partial<EasyPart>): Problems {
  const easy = brawlerEasy();
  return withEasy({ ...easy, [stance]: { ...easy[stance], ...change } });
}

const { special, hyper } = brawlerEasy().ground;

/** The problems of the test bundle when its style has this table. */
function withTestEasy(moves: Move[], ground: Partial<EasyPart>, air: Partial<EasyPart> = {}): Problems {
  const none: EasyPart = { special: {}, hyper: {}, auto: [] };
  const easy = { ground: { ...none, ...ground }, air: { ...none, ...air } };
  return problemsOf(testBundle({ moves, styles: [{ id: 'brawler', name: 'Brawler', moves: moves.map((m) => m.id), easy }] }));
}

function withChords(chords: Partial<Record<'special' | 'special2' | 'hyper', [Button, Button]>>, moves = testMoves()): Problems {
  const rules = testRules();
  return problemsOf(testBundle({ moves, rules: { ...rules, easy: { ...rules.easy, ...chords } } }));
}

describe('the easy blocks', () => {
  it('the rules have the three chords, and the test rules have the same ones', () => {
    expect(real.rules.easy).toEqual({ special: ['mp', 'hp'], special2: ['mp', 'mk'], hyper: ['mk', 'hk'] });
    expect(testRules().easy).toEqual(real.rules.easy);
  });

  it('a style can have no block', () => {
    expect(problemsOf({ ...real, styles: real.styles.map(({ easy: _easy, ...s }) => s) })).toEqual([]);
  });

  it('the table of the brawler gives no problem', () => {
    expect(withEasy(brawlerEasy())).toEqual([]);
  });

  it('the schema refuses an unknown slot, a part that is not there and rules with no chords', () => {
    const { ground, air } = brawlerEasy();
    const parse = (easy: unknown): Problems => checkContent({ ...real, styles: [{ ...real.styles[0], easy }] }).problems.map((p) => p.message);
    expect(parse({ ground, air: { ...air, special: { left: 'jab' } } }).join()).toMatch(/left/);
    expect(parse({ ground }).join()).toMatch(/air/);
    const { easy: _easy, ...rules } = testRules();
    expect(checkContent({ ...testBundle(), rules }).problems.map((p) => p.message).join()).toMatch(/easy/);
    expect(parse({ ground: { ...ground, special2: { left: 'jab' } }, air }).join()).toMatch(/left/);
    const { special2: _special2, ...two } = testRules().easy;
    expect(checkContent({ ...testBundle(), rules: { ...testRules(), easy: two } }).problems.map((p) => p.message).join()).toMatch(/special2/);
  });
});

describe('the rules of the easy table: each fault gives one problem', () => {
  it('rule 1: an id is a move of the style', () => {
    const not = (where: string, id: string): Problems => [`styles.json: brawler: easy rule 1: ${where}: "${id}" is not a move of the style`];
    expect(withPart('ground', { special: { ...special, up: 'nothing' } })).toEqual(not('ground.special.up', 'nothing'));
    // A move of another style.
    expect(withPart('ground', { hyper: { ...hyper, neutral: 'high-tide' } })).toEqual(not('ground.hyper.neutral', 'high-tide'));
    expect(withPart('ground', { auto: ['jab', 'nip', 'cross'] })).toEqual(not('ground.auto[1]', 'nip'));
  });

  it('rule 1: a move has the stance of its part', () => {
    expect(withPart('air', { special: { neutral: 'fox-fire-m' } })).toEqual(['styles.json: brawler: easy rule 1: air.special.neutral: "fox-fire-m" has the stance "ground"']);
    expect(withPart('ground', { auto: ['jab', 'air-knee'] })).toEqual(['styles.json: brawler: easy rule 1: ground.auto[1]: "air-knee" has the stance "air"']);
  });

  it('rule 2: an entry has the group of its map', () => {
    expect(withPart('ground', { special: { ...special, up: 'jab' } }))
      .toEqual(['styles.json: brawler: easy rule 2: ground.special.up: "jab" has the group "normal", and it must have the group "special"']);
    expect(withPart('ground', { hyper: { ...hyper, side: 'fox-fire-l' } }))
      .toEqual(['styles.json: brawler: easy rule 2: ground.hyper.side: "fox-fire-l" has the group "special", and it must have the group "hyper"']);
  });

  it('rule 3: each special family and each hyper family has an entry', () => {
    const { up: _up, ...noUp } = special;
    expect(withPart('ground', { special: noUp })).toEqual(['styles.json: brawler: easy rule 3: ground.special: no slot has a move of the family "Rising fang"']);
    const noHyper = (name: string): string => `styles.json: brawler: easy rule 3: ground.hyper: no slot has a move of the family "${name}"`;
    const { side: _side, ...noSide } = hyper;
    expect(withPart('ground', { hyper: noSide })).toEqual([noHyper('Fang ladder')]);
    expect(withPart('ground', { hyper: {} })).toEqual(['Nine-tail flare', 'Fang ladder', 'Wildfire chase'].map(noHyper));
  });

  it('rule 3: each strength is an entry for its family', () => {
    expect(withPart('ground', { special: { ...special, up: 'rising-fang-h' } })).toEqual([]);
  });

  it('rule 3: a family in the air needs an entry in the air', () => {
    const airShot = testMove({
      id: 't-air-dive', name: 'Test air dive', group: 'special', strength: 'special', stance: 'air', input: { motion: 'qcf', buttons: ['mp'] }, chainStep: null,
      endsOnLanding: true, cancels: [],
    });
    const ground = { special: { neutral: 't-shot', side: 't-rush', up: 't-rise', down: 't-spin' }, hyper: { neutral: 't-beam' } };
    const moves = [...testMoves(), airShot];
    expect(withTestEasy(moves, ground)).toEqual(['styles.json: brawler: easy rule 3: air.special: no slot has a move of the family "Test air dive"']);
    expect(withTestEasy(moves, ground, { special: { neutral: 't-air-dive' } })).toEqual([]);
  });

  it('rule 4: a map with an entry has the slot "neutral"', () => {
    expect(withPart('ground', { hyper: { side: 'nine-tail-flare', up: 'fang-ladder', down: 'wildfire-chase' } }))
      .toEqual(['styles.json: brawler: easy rule 4: ground.hyper: a map with an entry needs the slot "neutral"']);
  });

  it('the map special2: an empty map and no map are the same, and a family can move from special to it', () => {
    expect(withPart('ground', { special2: {} })).toEqual([]);
    const { up, ...others } = special;
    expect(withPart('ground', { special: others, special2: { neutral: up } })).toEqual([]);
    expect(withPart('ground', { special: {}, special2: special })).toEqual([]);
  });

  it('the map special2: the rules 1, 2 and 4 apply to it', () => {
    const { up, ...others } = special;
    const second = (special2: EasyPart['special']): Problems => withPart('ground', { special: others, special2 });
    // The family with no entry gives no second problem while an entry of one of the two maps has a fault.
    expect(second({ neutral: 'nothing' })).toEqual(['styles.json: brawler: easy rule 1: ground.special2.neutral: "nothing" is not a move of the style']);
    expect(second({ neutral: 'air-knee' })).toEqual(['styles.json: brawler: easy rule 1: ground.special2.neutral: "air-knee" has the stance "air"']);
    for (const [id, group] of [['jab', 'normal'], ['nine-tail-flare', 'hyper']] as const) {
      expect(second({ neutral: id }))
        .toEqual([`styles.json: brawler: easy rule 2: ground.special2.neutral: "${id}" has the group "${group}", and it must have the group "special"`]);
    }
    expect(second({ side: up })).toEqual(['styles.json: brawler: easy rule 4: ground.special2: a map with an entry needs the slot "neutral"']);
  });

  it('rule 3: a hyper family needs the map hyper, and an entry in special2 does not count for it', () => {
    const { side, ...others } = hyper;
    const { up, ...specials } = special;
    expect(withPart('ground', { special: specials, special2: { neutral: up, side }, hyper: others })).toEqual([
      'styles.json: brawler: easy rule 2: ground.special2.side: "fang-ladder" has the group "hyper", and it must have the group "special"',
      'styles.json: brawler: easy rule 3: ground.hyper: no slot has a move of the family "Fang ladder"',
    ]);
  });

  it('rule 10: no special family has an entry in the two maps', () => {
    const twice = ['styles.json: brawler: easy rule 10: the family "Rising fang" has an entry in ground.special and in ground.special2'];
    expect(withPart('ground', { special2: { neutral: 'rising-fang-m' } })).toEqual(twice);
    // Another strength is the same family. Two slots of the second map with this family give one problem.
    expect(withPart('ground', { special2: { neutral: 'rising-fang-h', side: 'rising-fang-l' } })).toEqual(twice);
  });

  it('rule 5: an auto entry is a normal, a command move or a special, and only the last one can be the jump', () => {
    expect(withPart('ground', { auto: ['jab', 'scruff-toss'] })).toEqual([expect.stringMatching(/easy rule 5: ground\.auto\[1\]: "scruff-toss" is a throw/)]);
    expect(withPart('air', { auto: ['air-jab', 'jump', 'air-knee'] })).toEqual([expect.stringMatching(/easy rule 5: air\.auto\[1\]: only the last entry can be "jump"/)]);
    expect(withPart('ground', { auto: ['jab', 'cross', 'fox-fire-m'] })).toEqual([]);
    expect(withPart('air', { auto: ['air-jab', 'jump'] })).toEqual([]);
  });

  it('rule 6: no id is in the auto list two times, and no hyper is in it', () => {
    expect(withPart('ground', { auto: ['jab', 'cross', 'jab'] })).toEqual([expect.stringMatching(/easy rule 6: ground\.auto\[2\]: "jab" is in the list two times/)]);
    expect(withPart('ground', { auto: ['jab', 'nine-tail-flare'] })).toEqual([expect.stringMatching(/easy rule 6: ground\.auto\[1\]: "nine-tail-flare" is a hyper/)]);
  });

  it('rule 7: each entry has its cancel in the entry before it', () => {
    const no = (from: string, to: string): Problems => [`styles.json: brawler: easy rule 7: ground.auto[1]: "${from}" has no cancel that can start "${to}"`];
    // A lower chain step, and a normal after a command move.
    expect(withPart('ground', { auto: ['cross', 'jab'] })).toEqual(no('cross', 'jab'));
    expect(withPart('ground', { auto: ['sky-upper', 'jab'] })).toEqual(no('sky-upper', 'jab'));
    // The tail sweep has no cancel. The jab has no cancel into the jump.
    expect(withPart('ground', { auto: ['tail-sweep', 'fox-fire-m'] })).toEqual(no('tail-sweep', 'fox-fire-m'));
    expect(withPart('ground', { auto: ['jab', 'jump'] })).toEqual(no('jab', 'jump'));
  });

  it('rule 7: no cancel goes into a grab or into a move from a run', () => {
    const own = { group: 'command', strength: 'heavy', chainStep: null, cancels: [] } satisfies Partial<Move>;
    const grab = testMoves().find((m) => m.id === 't-throw')?.grab ?? null;
    const moves = [
      ...testMoves(),
      testMove({ ...own, id: 't-clinch', name: 'Test clinch', type: 'grab', active: 1, hits: [], grab, input: { motion: 'none', buttons: ['mp'] } }),
      testMove({ ...own, id: 't-lunge', name: 'Test lunge', onlyFrom: 'run', input: { motion: 'none', buttons: ['mk'] } }),
      testMove({ ...own, id: 't-poke', name: 'Test poke', input: { motion: 'none', buttons: ['hk'] } }),
    ];
    const run = testBundle().fighters.map((f) => ({ ...f, movement: { run: { jumpSpeedX: 900 } } }));
    const problems = (auto: string[]): Problems => {
      const easy: Easy = {
        ground: { special: { neutral: 't-shot', side: 't-rush', up: 't-rise', down: 't-spin' }, hyper: { neutral: 't-beam' }, auto },
        air: { special: {}, hyper: {}, auto: [] },
      };
      return problemsOf(testBundle({ moves, fighters: run, styles: [{ id: 'brawler', name: 'Brawler', moves: moves.map((m) => m.id), easy }] }));
    };
    expect(problems(['t-jab', 't-poke'])).toEqual([]);
    expect(problems(['t-jab', 't-clinch'])).toEqual([expect.stringMatching(/easy rule 7: .*"t-clinch"/)]);
    expect(problems(['t-jab', 't-lunge'])).toEqual([expect.stringMatching(/easy rule 7: .*"t-lunge"/)]);
    // The first entry has no entry before it.
    expect(problems(['t-lunge'])).toEqual([]);
  });

  it('rule 8: a chord has two different attack buttons, and the two chords share no button', () => {
    const wrong = (first: Button, second: Button): Problems =>
      [`rules.json: easy rule 8: easy.special needs two different attack buttons, and it has "${first}" and "${second}"`];
    expect(withChords({ special: ['mp', 'mp'] })).toEqual(wrong('mp', 'mp'));
    expect(withChords({ special: ['mp', 'guard'] })).toEqual(wrong('mp', 'guard'));
    expect(withChords({ special: ['jump', 'hp'] })).toEqual(wrong('jump', 'hp'));
    expect(withChords({ hyper: ['hp', 'hk'] })).toEqual(['rules.json: easy rule 8: the two chords share the button "hp"']);
  });

  it('rule 8: special2 has two different attack buttons, and it shares one button at most with each other chord', () => {
    const wrong = (first: Button, second: Button): Problems =>
      [`rules.json: easy rule 8: easy.special2 needs two different attack buttons, and it has "${first}" and "${second}"`];
    expect(withChords({ special2: ['mp', 'mp'] })).toEqual(wrong('mp', 'mp'));
    expect(withChords({ special2: ['mp', 'guard'] })).toEqual(wrong('mp', 'guard'));
    const both = (name: string, first: Button, second: Button): Problems =>
      [`rules.json: easy rule 8: easy.special2 and easy.${name} share the two buttons "${first}" and "${second}"`];
    expect(withChords({ special2: ['mp', 'hp'] })).toEqual(both('special', 'mp', 'hp'));
    expect(withChords({ special2: ['hp', 'mp'] })).toEqual(both('special', 'hp', 'mp'));
    expect(withChords({ special2: ['mk', 'hk'] })).toEqual(both('hyper', 'mk', 'hk'));
    expect(withChords({ special2: ['hp', 'hk'] })).toEqual([]);
  });

  it('rule 9: no move has the two buttons of a chord in its own input', () => {
    // The throw of the test moves has the light punch and the light kick.
    expect(withChords({ special: ['lk', 'lp'] })).toEqual(['rules.json: easy rule 9: "t-throw" has the two buttons of easy.special in its own input']);
    const pair = testMove({ id: 't-pair', group: 'command', input: { motion: 'none', buttons: ['hk', 'lp', 'mk'] }, chainStep: null, cancels: [] });
    expect(withChords({}, [...testMoves(), pair])).toEqual(['rules.json: easy rule 9: "t-pair" has the two buttons of easy.hyper in its own input']);
    const second = testMove({ id: 't-second', group: 'command', input: { motion: 'none', buttons: ['mk', 'mp'] }, chainStep: null, cancels: [] });
    expect(withChords({}, [...testMoves(), second])).toEqual(['rules.json: easy rule 9: "t-second" has the two buttons of easy.special2 in its own input']);
  });
});
