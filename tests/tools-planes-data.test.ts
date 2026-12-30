// The data script of the planes: what each mode changes, and that it keeps the format of a file.
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { BoxSchema, FighterMovementSchema, FighterSchema, GrabSchema, MovementSchema, RulesSchema } from '../src/content/schema.ts';
import { crouch, crouchHeight, DEPTH_WALK_KEY as KEY, drop, level, levelOf, reach, reachOf, runMode, walk } from '../tools/planes-data.ts';
import { testFighter, testHit, testMoves, testRules } from './helpers/bundle.ts';

describe('the mode walk', () => {
  it.each([
    ['on a line of its own', `{\n  "a": 1,\n  "${KEY}": 267,\n  "b": 2\n}\n`, '{\n  "a": 1,\n  "b": 2\n}\n'],
    ['the last one, on a line of its own', `{\n  "a": 1,\n  "${KEY}": 267\n}\n`, '{\n  "a": 1\n}\n'],
    ['at the end of a line', `{\n  "a": 1, "${KEY}": 320,\n  "b": 2\n}\n`, '{\n  "a": 1,\n  "b": 2\n}\n'],
    ['in the middle of a line', `{ "a": 1, "${KEY}": 320, "b": 2 }`, '{ "a": 1, "b": 2 }'],
    ['the first one of a line', `{\n  "${KEY}": 320, "b": 2\n}`, '{\n  "b": 2\n}'],
    ['the last one of a line', `{ "m": { "a": 420, "${KEY}": 280 }, "c": [1, 2] }`, '{ "m": { "a": 420 }, "c": [1, 2] }'],
    ['the only one', `{ "m": { "${KEY}": 280 } }`, '{ "m": { } }'],
    ['with the line ends of Windows', `{\r\n  "a": 1, "${KEY}": 9,\r\n  "${KEY.toLowerCase()}": 2\r\n}\r\n`, `{\r\n  "a": 1,\r\n  "${KEY.toLowerCase()}": 2\r\n}\r\n`],
  ])('removes a key %s, and keeps the other text', (_name, before, after) => {
    expect(walk(before)).toEqual({ text: after, counts: { [KEY]: 1 } });
    expect(walk(after)).toEqual({ text: after, counts: { [KEY]: 0 } });
  });

  it('stops at a value that it cannot remove', () => {
    expect(() => walk(`{ "a": 1, "${KEY}": "fast" }`)).toThrow(/does not remove exactly/);
  });
});

describe('the mode crouch', () => {
  const bodyScalePermille = { cub: 750, normal: 1000, large: 1250 };
  const change = (file: string, text: string): ReturnType<typeof crouch> => crouch(text, { file, bodyScalePermille });
  const fighter = (boxes: string, bodyType = 'normal'): string => `{ "bodyType": "${bodyType}", "boxes": ${boxes} }`;

  it.each([
    ['a biped', 17000, 1000, 10500],
    ['a large biped', 17000, 1250, 10500],
    ['a cub', 17000, 750, 10500],
    ['a quadruped', 10500, 1000, 7000],
    ['a large quadruped', 10500, 1250, 6500],
    ['the cub of a quadruped', 10500, 750, 9334],
    ['a tentacle body', 11600, 1000, 7100],
    ['a slime', 7800, 1000, 7000],
    ['a body that stands under the least height', 6000, 1000, 6000],
    ['a cub that stands under the least height', 9000, 750, 9000],
  ])('gives %s with the stand height %i and the scale %i the height %i', (_name, stand, scale, height) => {
    expect(crouchHeight(stand, scale)).toBe(height);
  });

  it.each([
    ['on lines of their own', '{\n  "stand": { "w": 5, "h": 17000 },\n  "air": { "w": 1 }\n}', '{\n  "stand": { "w": 5, "h": 17000 },\n  "crouch": { "w": 5, "h": 10500 },\n  "air": { "w": 1 }\n}'],
    ['on one line', '{ "stand": { "w": 5, "h": 17000 }, "air": 1 }', '{ "stand": { "w": 5, "h": 17000 }, "crouch": { "w": 5, "h": 10500 }, "air": 1 }'],
    ['with the stand box as the last one', '{ "stand": { "w": 5, "h": 17000 } }', '{ "stand": { "w": 5, "h": 17000 }, "crouch": { "w": 5, "h": 10500 } }'],
    ['with the line ends of Windows', '{\r\n  "stand": { "w": 5, "h": 17000 }\r\n}', '{\r\n  "stand": { "w": 5, "h": 17000 },\r\n  "crouch": { "w": 5, "h": 10500 }\r\n}'],
    ['with an old crouch box', '{ "stand": { "w": 5, "h": 17000 }, "crouch": { "w": 5, "h": 9 }, "air": 1 }', '{ "stand": { "w": 5, "h": 17000 }, "crouch": { "w": 5, "h": 10500 }, "air": 1 }'],
  ])('writes the box after the stand box %s, and keeps the other text', (_name, before, after) => {
    const [old, now] = [before, after].map((boxes) => `[${fighter(boxes)}, ${fighter(boxes, 'large')}]\n`) as [string, string];
    expect(change('fighters.json', old)).toEqual({ text: now, counts: { crouch: 2 } });
    expect(change('fighters.json', now)).toEqual({ text: now, counts: { crouch: 0 } });
  });

  it('writes the least height after the body scales of the rules, and changes no other file', () => {
    const rules = '{\n  "a": 1,\n  "bodyScalePermille": { "cub": 750 }\n}\n';
    const text = '{\n  "a": 1,\n  "bodyScalePermille": { "cub": 750 },\n  "crouch": { "minHeightTmm": 7000 }\n}\n';
    expect(change('rules.json', rules)).toEqual({ text, counts: { crouch: 1 } });
    expect(change('rules.json', text)).toEqual({ text, counts: { crouch: 0 } });
    expect(change('moves.json', rules)).toEqual({ text: rules, counts: { crouch: 0 } });
  });

  it('stops at a crouch box in another place, and at a body type with no scale', () => {
    const other = `[${fighter('{ "crouch": { "w": 5, "h": 9 }, "stand": { "w": 5, "h": 17000 } }')}]`;
    expect(() => change('fighters.json', other)).toThrow(/does not write exactly one key "crouch"/);
    expect(() => change('fighters.json', `[${fighter('{ "stand": { "w": 5, "h": 17000 } }', 'giant')}]`)).toThrow(/no body scale for the body type "giant"/);
  });
});

describe('the mode reach', () => {
  const json = (text: string): ReturnType<typeof reach> => reach(text, { file: 'moves.json' });
  const code = (text: string): ReturnType<typeof reach> => reach(text, { file: 'one.test.ts' });
  /** A box as text, with or without a reach. */
  const box = (depth: number | string, value?: number): string =>
    `{ x: -1, y: 2, w: 3, h: 4, depth: ${depth}${value === undefined ? '' : `, reach: ${value}`} }`;
  const NONE = { 'reach 0': 0, 'reach 1': 0, 'reach 2': 0, 'grab reach 2': 0, 'new or different': 0 };

  it.each([['normal', 4999, 0], ['special', 5000, 1], ['throw', 9000, 1], [undefined, 1, 0], ['hyper', 1, 2], ['hyper', 9000, 2]] as const)(
    'gives a box of the group %s with the depth %i the reach %i', (group, depth, value) => {
      expect(reachOf(group, depth)).toBe(value);
    });

  it('writes the field after the depth of a hit window, a projectile and a beam, and keeps the other text', () => {
    const text = (values: readonly string[]): string => `[
  { "group": "normal", "hits": [
    { "box": { "x": 1, "y": -2, "w": 3, "h": 4, "depth": 3000${values[0]} }, "damage": 1 }, { "box": {"x":1,"y":2,"w":3,"h":4,"depth":5000${values[1]}} }
  ], "grab": { "rangeTmm": 1, "depthTmm": 6000, "damage": 0 } },\r
  { "group": "special", "projectile": { "hit": { "box": { "x": 1, "y": 2, "w": 3, "h": 4,
    "depth": 7000${values[2]} } } } },
  { "beam": { "box": { "x": 1, "y": 2, "w": 3, "h": 4, "depth": 1${values[3]} } }, "group": "hyper" },
  { "group": "hyper", "grab": { "rangeTmm": 1, "depthTmm": 4${values[4]}, "damage": 0 } },
  { "group": "hyper", "grab": { ${values[5]}"damage": 0 } },
  { "stand": { "w": 3, "h": 4, "depth": 9000 }, "push": { "w": 3, "depth": 9000 } }
]
`;
    const after = text([', "reach": 0', ', "reach": 1', ', "reach": 1', ', "reach": 2', ', "reach": 2', '"reach": 2, ']);
    const counts = { 'reach 0': 1, 'reach 1': 2, 'reach 2': 1, 'grab reach 2': 2 };
    expect(json(text(['', '', '', '', '', '']))).toEqual({ text: after, counts: { ...counts, 'new or different': 6 } });
    expect(json(after)).toEqual({ text: after, counts: { ...counts, 'new or different': 0 } });
    // A wrong value gets the right one.
    expect(json(text([', "reach": 1', ', "reach": 0', ', "reach": 1', ', "reach": 2', ', "reach": 0', '"reach": 2, '])))
      .toEqual({ text: after, counts: { ...counts, 'new or different': 3 } });
  });

  it('stops at a value that it cannot change', () => {
    expect(() => json('[{ "x": 1, "y": 2, "w": 3, "h": 4, "depth": 5, "depth": 6000 }]')).toThrow(/does not write exactly the key "reach"/);
  });

  it('reads the group of a move in a test file, also from a spread of a constant', () => {
    const text = (values: readonly (number | undefined)[]): string => `
const hyper = { group: 'hyper', cancels: [] } satisfies Partial<Move>;
const part = { ...hyper, onlyFrom: 'link' } as const;
const hit = ${box(3000, values[0])};
function moves(): Move[] {
  const hyper = { group: 'special' };
  return [testMove({ ...hyper, hits: [testHit({ box: ${box(6000, values[1])} })] })];
}
const more = [
  testMove({ ...part, id: 'a', hits: [testHit({ box: ${box(3000, values[2])} })] }),
  testMove({ ...part, group: 'normal', hits: [testHit({ box: ${box(3000, values[3])} })] }),
];
`;
    const after = text([0, 1, 2, 0]);
    expect(code(text([]))).toEqual({ text: after, counts: { ...NONE, 'reach 0': 2, 'reach 1': 1, 'reach 2': 1, 'new or different': 4 } });
    expect(code(after).text).toBe(after);
  });

  it('skips a box and a grab that the code of a test builds, and a box in a string or a comment', () => {
    const text = `const a = { ...b, x: 1, y: 2, w: 3, h: 4, depth: 5 };
const c = ${box('10 * d')};
const e = { group: 'hyper', grab: { ...f, depthTmm: 5 } };
const g = "${box(5)}"; // ${box(5)}
`;
    expect(code(text)).toEqual({ text, counts: NONE });
  });
});

describe('the mode drop', () => {
  const json = (text: string): ReturnType<typeof drop> => drop(text, { file: 'moves.json' });
  const code = (text: string): ReturnType<typeof drop> => drop(text, { file: 'one.test.ts' });
  const NONE = { boxes: 0, 'body boxes': 0, grabs: 0 };

  it('removes the depth of each box, body box and grab, and keeps the room and the other text', () => {
    const text = (d: readonly string[]): string => `[
  { "hits": [{ "box": { "x": 1, "y": -2, "w": 3, "h": 4${d[0]}, "reach": 0 }, "damage": 1 }, { "box": {${d[1]}"x":1,"y":2,"w":3,"h":4} }],
    "grab": { "rangeTmm": 1${d[2]}, "damage": 0 } },\r
  { "beam": { "box": { "x": 1, "y": 2, "w": 3, "h": 4${d[3]} } }, "grab": { ${d[4]}"damage": 0 } },
  { "boxes": { "stand": { "w": 3, "h": 4${d[5]} }, "crouch": { "w": 3, "h": 2 }, "air": { "w": 3, "h": 4${d[6]} }, "push": { "w": 3${d[7]} } } },
  { "room": { "lengthTmm": 9, "depthTmm": 8 } }
]
`;
    const before = text([
      ', "depth": 3000', '"depth":5000,', ', "depthTmm": 6', ',\n    "depth": 1', '"depthTmm": 4, ', ', "depth": 5', ', "depth": 6', ', "depth": 7',
    ]);
    const after = text(['', '', '', '', '', '', '', '']);
    expect(json(before)).toEqual({ text: after, counts: { boxes: 3, 'body boxes': 3, grabs: 2 } });
    expect(json(after)).toEqual({ text: after, counts: NONE });
  });

  it('stops at a value that it cannot remove', () => {
    expect(() => json('[{ "x": 1, "y": 2, "w": 3, "h": 4, "depth": 5, "depth": 6 }]')).toThrow(/does not remove exactly the depth/);
    expect(() => json('[{ "grab": { "depthTmm": "far" } }]')).toThrow(/does not remove exactly the depth/);
  });

  it('changes a box of a test file, and skips a depth that the code makes, another object, a string and a comment', () => {
    const text = (box: string, grab: string): string => `const a = { ...b, x: 1, y: 2, w: 3, h: 4${box}, reach: 0 };
const c = { grab: { rangeTmm: 1${grab} }, room: { lengthTmm: 9, depthTmm: 8 } };
const d = [{ x: 1, y: 2, w: 3, h: 4, depth }, { x: 1, y: 2, w: 3, h: 4, depth: 10 * e }, { depth: 5 }];
const g = '{ x: 1, y: 2, w: 3, h: 4, depth: 5 }'; // { x: 1, y: 2, w: 3, h: 4, depth: 5 }
`;
    expect(code(text(', depth: 5', ', depthTmm: 6'))).toEqual({ text: text('', ''), counts: { ...NONE, boxes: 1, grabs: 1 } });
  });
});

describe('the mode level', () => {
  const change = (text: string, all = false): ReturnType<typeof level> => level(text, { file: 'moves.json', all });
  const NONE = { high: 0, mid: 0, low: 0, over: 0, 'new or different': 0, 'set by hand': 0 };

  it.each([
    ['a window of an air move', 'air', 'window', 0, 3000, 'over'],
    ['a high window of an air move', 'air', 'window', 12000, 14000, 'over'],
    ['a projectile of an air move', 'air', 'projectile', 12000, 14000, 'mid'],
    ['a low beam of an air move', 'air', 'beam', 0, 3000, 'mid'],
    ['a low edge at the limit', 'ground', 'window', 10000, 13000, 'high'],
    ['a low edge under the limit', 'ground', 'window', 9999, 13000, 'mid'],
    ['a high projectile', 'ground', 'projectile', 10000, 10001, 'high'],
    ['a top edge at the limit', 'ground', 'window', 0, 6000, 'low'],
    ['a top edge above the limit', 'ground', 'window', 0, 6001, 'mid'],
    ['a low beam', 'ground', 'beam', 0, 6000, 'low'],
  ] as const)('gives %s its level', (_name, stance, kind, lowEdge, topEdge, value) => {
    expect(levelOf({ stance, selfMotion: [] }, { kind, lowEdge, topEdge })).toBe(value);
  });

  it('gives no hit of a move that goes up the level low, and reads no motion for the other levels', () => {
    const levels = (...speeds: number[]): string[] => {
      const selfMotion = speeds.map((vy) => ({ fromFrame: 1, toFrame: 2, vx: 500, vy }));
      return [0, 7000, 10000].map((lowEdge) => levelOf({ stance: 'ground', selfMotion }, { kind: 'window', lowEdge, topEdge: lowEdge + 3000 }));
    };
    expect(levels(0, -300)).toEqual(['low', 'mid', 'high']);
    expect(levels(0, 1)).toEqual(['mid', 'mid', 'high']);
  });

  /** Three moves, with a text for the level of each hit. The beam has no box in its hit, so the field comes first there. */
  const text = (v: readonly string[]): string => `[
  { "stance": "ground", "selfMotion": [], "hits": [
    { "box": { "x": 1, "y": 0, "w": 3, "h": 6000 }${v[0]}, "damage": 1 }, {"box":{"x":1,"y":-5,"w":3,"h":9000}${v[1]}}
  ], "projectile": null, "beam": null, "grab": { "damage": 5 } },\r
  { "stance": "ground", "selfMotion": [], "hits": [], "beam": null,
    "projectile": { "hit": { "damage": 1, "box": { "x": 1, "y": -500, "w": 3, "h": 9 }${v[2]} }, "offset": { "x": 1, "y": 10500 } } },
  { "stance": "ground", "selfMotion": [], "hits": [], "projectile": null, "beam": { "box": { "x": 1, "y": 8000, "w": 3, "h": 5000 }, "hit": { ${v[3]}"damage": 1 } } },
  { "stance": "air", "selfMotion": [], "hits": [{ "box": { "x": 1, "y": 1, "w": 3, "h": 4 }${v[4]} }], "projectile": null, "beam": null }
]
`;
  const after = text([', "level": "low"', ', "level": "mid"', ', "level": "high"', '"level": "mid", ', ', "level": "over"']);

  it('writes the field for a hit window, a projectile and a beam, and keeps the other text', () => {
    const counts = { ...NONE, high: 1, mid: 2, low: 1, over: 1 };
    expect(change(text(['', '', '', '', '']))).toEqual({ text: after, counts: { ...counts, 'new or different': 5 } });
    for (const all of [false, true]) expect(change(after, all)).toEqual({ text: after, counts });
  });

  it('keeps a value that a designer set by hand, and writes over it only with all', () => {
    const byHand = (last: string): string => text([', "level": "low"', ', "level": "over"', ', "level": "high"', '"level": "mid", ', last]);
    expect(change(byHand(''))).toEqual({
      text: byHand(', "level": "over"'), counts: { high: 1, mid: 1, low: 1, over: 2, 'new or different': 1, 'set by hand': 1 },
    });
    expect(change(byHand(''), true)).toEqual({ text: after, counts: { high: 1, mid: 2, low: 1, over: 1, 'new or different': 2, 'set by hand': 0 } });
  });

  it('changes no other file, and stops at a value that it cannot change', () => {
    expect(level(after, { file: 'styles.json', all: true })).toEqual({ text: after, counts: NONE });
    const double = text([', "level": "mid", "level": "high"', '', '', '', '']);
    expect(() => change(double, true)).toThrow(/does not write exactly the key "level" of each hit/);
  });
});

describe('a run of the script', () => {
  const before = `[\n  { "a": 1, "${KEY}": 5 },\n  { "${KEY}": 6, "b": 2 }\n]\n`;
  let dir = '';
  const read = (file: string): string => readFileSync(join(dir, file), 'utf8');

  beforeEach(() => {
    dir = mkdtempSync(join(tmpdir(), 'fb-planes-data-'));
    writeFileSync(join(dir, 'one.json'), before);
    writeFileSync(join(dir, 'two.json'), '{ "a": 1 }\n');
  });
  afterEach(() => rmSync(dir, { recursive: true }));

  it('prints the counts and changes nothing with no flag, and changes the files with --write', () => {
    const counts = [`one.json: ${KEY} 2`, `two.json: ${KEY} 0`];
    expect(runMode('walk', false, dir)).toEqual([...counts, 'walk: 1 of 2 files to change']);
    expect(read('one.json')).toBe(before);
    expect(runMode('walk', true, dir)).toEqual([...counts, 'walk: 1 of 2 files changed']);
    expect(read('one.json')).toBe('[\n  { "a": 1 },\n  { "b": 2 }\n]\n');
    expect(read('two.json')).toBe('{ "a": 1 }\n');
    expect(runMode('walk', true, dir)).toEqual([`one.json: ${KEY} 0`, `two.json: ${KEY} 0`, 'walk: 0 of 2 files changed']);
  });

  it('changes the test helper and the test files only in the modes reach and drop, and names a test file only when it has a box', () => {
    const tests = join(dir, 'tests');
    mkdirSync(join(tests, 'helpers'), { recursive: true });
    const box = (value = '', depth = ', depth: 5000'): string => `f({ x: 1, y: 2, w: 3, h: 4${depth}${value} });\n`;
    writeFileSync(join(tests, 'helpers', 'bundle.ts'), box());
    writeFileSync(join(tests, 'helpers', 'other.ts'), box());
    writeFileSync(join(tests, 'a.test.ts'), box());
    writeFileSync(join(tests, 'b.test.ts'), `const ${KEY} = 1;\n`);

    expect(runMode('walk', true, dir, tests).at(-1)).toBe('walk: 1 of 2 files changed');
    const lines = runMode('reach', true, dir, tests);
    expect(lines.map((line) => line.split(':')[0])).toEqual(['one.json', 'two.json', join('helpers', 'bundle.ts'), 'a.test.ts', 'reach']);
    expect(lines.at(-1)).toBe('reach: 2 of 5 files changed');
    for (const file of ['helpers/bundle.ts', 'a.test.ts']) expect(read(`tests/${file}`)).toBe(box(', reach: 1'));
    expect(read('tests/helpers/other.ts')).toBe(box());
    expect(runMode('reach', true, dir, tests).at(-1)).toBe('reach: 0 of 5 files changed');

    expect(runMode('drop', true, dir, tests).at(-1)).toBe('drop: 2 of 5 files changed');
    for (const file of ['helpers/bundle.ts', 'a.test.ts']) expect(read(`tests/${file}`)).toBe(box(', reach: 1', ''));
    expect(read('tests/helpers/other.ts')).toBe(box());
    expect(runMode('drop', true, dir, tests).at(-1)).toBe('drop: 0 of 5 files changed');
  });

  it('gives `all` to the mode level', () => {
    const hit = (value: string): string => `[{ "stance": "air", "selfMotion": [], "hits": [{ "box": { "y": 1, "h": 2 }, "level": "${value}" }] }]\n`;
    writeFileSync(join(dir, 'moves.json'), hit('mid'));
    expect(runMode('level', true, dir).at(-1)).toBe('level: 0 of 3 files changed');
    expect(read('moves.json')).toBe(hit('mid'));
    expect(runMode('level', true, dir, 'tests', false, true).at(-1)).toBe('level: 1 of 3 files changed');
    expect(read('moves.json')).toBe(hit('over'));
  });

  it('changes no file when one file fails', () => {
    writeFileSync(join(dir, 'two.json'), `{ "${KEY}": "fast" }`);
    expect(() => runMode('walk', true, dir)).toThrow(/does not remove exactly/);
    expect(read('one.json')).toBe(before);
  });

  it('refuses an unknown mode', () => {
    expect(() => runMode('toString', false, dir)).toThrow(/unknown mode "toString"\. Known: walk/);
  });
});

describe('the schemas', () => {
  it('refuse the depth of a box, of a grab and of a body box, and keep the depth of the room', () => {
    const { box } = testHit();
    const { grab } = testMoves().find((m) => m.id === 't-throw')!;
    const fighter = testFighter('fox');
    const refused = (key: string): object => ({ success: false, error: { issues: [{ code: 'unrecognized_keys', keys: [key] }] } });
    expect(BoxSchema.safeParse(box).success).toBe(true);
    expect(BoxSchema.safeParse({ ...box, depth: 3000 })).toMatchObject(refused('depth'));
    expect(GrabSchema.safeParse(grab).success).toBe(true);
    expect(GrabSchema.safeParse({ ...grab, depthTmm: 3000 })).toMatchObject(refused('depthTmm'));
    expect(FighterSchema.safeParse(fighter).success).toBe(true);
    for (const name of ['stand', 'crouch', 'air', 'push'] as const) {
      const boxes = { ...fighter.boxes, [name]: { ...fighter.boxes[name], depth: 2500 } };
      expect(FighterSchema.safeParse({ ...fighter, boxes }), name).toMatchObject(refused('depth'));
    }
    expect(RulesSchema.parse(testRules()).room.depthTmm).toBe(30000);
  });

  it('refuse the walk speed in depth, in the rules and in a fighter', () => {
    const { movement } = testRules();
    expect(MovementSchema.safeParse(movement).success).toBe(true);
    expect(FighterMovementSchema.safeParse({ walkSpeedX: 400 }).success).toBe(true);
    for (const result of [MovementSchema.safeParse({ ...movement, [KEY]: 267 }), FighterMovementSchema.safeParse({ walkSpeedX: 400, [KEY]: 267 })]) {
      expect(result.error?.issues).toMatchObject([{ code: 'unrecognized_keys', keys: [KEY] }]);
    }
  });
});
