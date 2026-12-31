// The page CONTROLS of the service menu: the nine rules of the remap (docs/ARCADE.md, section 24).
// Each test plays with the keys of a keyboard, and the cabinet gets the inputs of the layout of now, as on the page.
import { describe, expect, it } from 'vitest';
import {
  checkSettings, createCabinet, EMPTY_SETTINGS, LAYOUT_INPUTS, layoutOf, replayArcade, stepCabinet,
  type CabinetEvent, type CabinetState, type CustomLayout, type InputRecord, type LayoutInput, type ScreenOf, type SettingsRecord,
} from '../src/arcade/index.ts';
import { createRng, hashState, nextInt } from '../src/core/index.ts';
import { cabinetInput } from '../src/shell/arcade/keys.ts';
import { LAYOUTS, RESERVED_KEYS } from '../src/shell/input.ts';
import { loadArcadeContext } from './helpers/arcade-context.ts';

const ctx = loadArcadeContext();
const { arrows, classic } = LAYOUTS;
/** Keys that no preset has. */
const FREE = ['KeyT', 'KeyY', 'KeyF', 'KeyG', 'KeyH', 'Comma', 'Period', 'Slash', 'Numpad4', 'ShiftRight', 'Numpad7', 'Numpad8', 'Numpad9', 'Semicolon'];
const keysOf = (layout: SettingsRecord['keys']['layout'], custom: CustomLayout | null = null): SettingsRecord['keys'] => ({ layout, custom });

/** The page CONTROLS and a keyboard. */
class Keyboard {
  state: CabinetState;
  events: CabinetEvent[] = [];
  readonly inputs: InputRecord[] = [];
  private readonly held = new Set<string>();

  constructor(keys: SettingsRecord['keys'] = EMPTY_SETTINGS.keys) {
    this.state = createCabinet(ctx, null, { ...EMPTY_SETTINGS, keys });
    this.tap('Enter', 'F2', this.keyOf('down'), this.keyOf('down'), this.keyOf('lp'));
    expect(this.screen).toMatchObject({ open: 'controls', row: 0, remap: 'idle' });
    this.events = [];
  }

  tick(key: string | null = null): this {
    const input = { ...cabinetInput(this.held, undefined, this.layout), demo: [], key };
    this.inputs.push({ tick: this.state.tick, ...input });
    const step = stepCabinet(this.state, input, ctx);
    this.state = step.state;
    this.events.push(...step.events);
    return this;
  }

  down(code: string): this {
    this.held.add(code);
    return this.tick(code);
  }

  up(code: string): this {
    this.held.delete(code);
    return this.tick();
  }

  tap(...codes: string[]): this {
    for (const code of codes) this.down(code).up(code);
    return this;
  }

  /** Moves the cursor to an input, or to the row LAYOUT. */
  to(row: LayoutInput | 'layout'): this {
    const index = row === 'layout' ? 0 : LAYOUT_INPUTS.indexOf(row) + 1;
    while (this.screen.row !== index) this.tap(this.keyOf('down'));
    this.events = [];
    return this;
  }

  /** Starts the wait for the key of an input. */
  wait(input: LayoutInput): this {
    this.to(input).tap(this.keyOf('lp'));
    expect(this.screen.remap).toBe('wait');
    this.events = [];
    return this;
  }

  get screen(): ScreenOf<'service'> {
    const { screen } = this.state;
    if (screen.phase !== 'service') throw new Error(`the screen is ${screen.phase}`);
    return screen;
  }

  get layout(): CustomLayout {
    return layoutOf(this.state, ctx);
  }

  keyOf(input: LayoutInput): string {
    const code = Object.keys(this.layout).find((key) => this.layout[key] === input);
    if (code === undefined) throw new Error(`${input} has no key`);
    return code;
  }

  /** The values of `service_row`, each with its row. */
  get rows(): string[] {
    return this.events.flatMap((e) => (e.name === 'service_row' ? [`${e.detail.row} ${e.detail.value}`] : []));
  }

  get saved(): SettingsRecord['keys'][] {
    return this.events.flatMap((e) => (e.name === 'settings_changed' ? [e.detail.settings[e.detail.part] as SettingsRecord['keys']] : []));
  }
}

const inputsOf = (layout: CustomLayout): string[] => Object.values(layout).toSorted();
const ALL = LAYOUT_INPUTS.toSorted();

describe('the rules of the remap', () => {
  it('1: each input has one key, and one key has one input', () => {
    const p = new Keyboard().wait('lp').tap('KeyT');
    expect(p.keyOf('lp')).toBe('KeyT');
    expect(p.layout.KeyA).toBeUndefined();
    expect(inputsOf(p.layout)).toEqual(ALL);
  });

  it.each(['lp', 'mp', 'hp', 'lk', 'mk', 'hk'] as const)('2: the attack button %s on an input starts the wait, and that press is not the new key', (button) => {
    const p = new Keyboard().to('jump');
    p.down(p.keyOf(button)).tick().tick();
    expect(p.screen).toMatchObject({ row: LAYOUT_INPUTS.indexOf('jump') + 1, remap: 'wait' });
    expect(p.rows).toEqual(['jump wait']);
    expect(p.state.settings).toEqual(EMPTY_SETTINGS);
  });

  it('2: no other input starts the wait', () => {
    const p = new Keyboard().to('lp').tap('Space', 'ShiftLeft', 'ArrowLeft', 'ArrowRight', 'Enter', 'Digit5', 'KeyQ', 'KeyE', 'KeyT');
    expect(p.screen).toMatchObject({ row: 5, remap: 'idle' });
    expect(p.events).toEqual([]);
  });

  it('3: the next key that goes down becomes the key of that input, also a key of the stick', () => {
    expect(new Keyboard().wait('hk').tick().tick().tap('ShiftRight').keyOf('hk')).toBe('ShiftRight');
    const p = new Keyboard().wait('lp').down('ArrowUp');
    expect([p.keyOf('lp'), p.keyOf('up'), p.screen.row]).toEqual(['ArrowUp', 'KeyA', 6]);
  });

  it('4: two inputs change keys when the other one has the key', () => {
    expect(new Keyboard().wait('lp').tap('KeyZ').layout).toEqual({ ...arrows, KeyZ: 'lp', KeyA: 'lk' });
  });

  // SERVICE is reserved too, and it stops the wait (rule 7).
  it.each([...[...RESERVED_KEYS].filter((code) => code !== 'F2'), '', 'Unidentified'])('5: the key "%s" is refused and changes nothing', (code) => {
    const p = new Keyboard().wait('lp');
    const { settings, credits, record } = p.state;
    p.tap(code);
    expect(p.events).toEqual([expect.objectContaining({ name: 'service_row', detail: { row: 'lp', value: 'refused' } })]);
    expect(p.screen).toMatchObject({ open: 'controls', row: 5, remap: 'refused' });
    expect([p.state.settings, p.state.credits, p.state.record]).toEqual([settings, credits, record]);
    // The page still waits.
    expect(p.tap('KeyT').keyOf('lp')).toBe('KeyT');
    expect(p.screen.remap).toBe('wait');
  });

  it('6: one pass gives all keys, and the wait stops after the last input', () => {
    const p = new Keyboard().wait('up');
    LAYOUT_INPUTS.forEach((input, i) => {
      expect(p.screen).toMatchObject({ row: i + 1, remap: 'wait' });
      p.tap(FREE[i]!);
      expect(p.rows.at(-1)).toBe(`${input} ${FREE[i]}`);
    });
    expect(p.layout).toEqual(Object.fromEntries(LAYOUT_INPUTS.map((input, i) => [FREE[i], input])));
    expect(p.screen).toMatchObject({ row: LAYOUT_INPUTS.length, remap: 'idle' });
    const { settings } = p.state;
    expect(p.tap('KeyP', 'KeyZ').state.settings).toBe(settings);
  });

  it('6: a fast hand can press the next key before it releases the last one', () => {
    const p = new Keyboard().wait('lp').down('KeyF').down('KeyY').up('KeyF').down('KeyT').up('KeyY').up('KeyT');
    expect([p.keyOf('lp'), p.keyOf('mp'), p.keyOf('hp')]).toEqual(['KeyF', 'KeyY', 'KeyT']);
  });

  it('6: the key that the input has already is right too, and it makes no custom layout', () => {
    const p = new Keyboard().wait('lp').tap('KeyA', 'KeyS');
    expect(p.screen).toMatchObject({ row: 7, remap: 'wait' });
    expect(p.rows).toEqual(['lp KeyA', 'mp KeyS']);
    expect(p.state.settings).toEqual(EMPTY_SETTINGS);
  });

  it('7: SERVICE stops the wait, and the next SERVICE closes the page', () => {
    const p = new Keyboard().wait('lp').tap('F2');
    expect(p.screen).toMatchObject({ open: 'controls', row: 5, remap: 'idle' });
    expect(p.rows).toEqual(['lp stopped']);
    expect(p.tap('KeyT').state.settings).toEqual(EMPTY_SETTINGS);
    expect(p.tap('F2').screen).toMatchObject({ open: null, cursor: 2 });
    expect(p.rows.at(-1)).toBe('controls closed');
  });

  it('8: the first new key makes the layout custom, from a copy of the layout of now', () => {
    const { KeyU: _, ...others } = classic;
    const p = new Keyboard(keysOf('classic')).wait('lp').tap('KeyT');
    const wanted = keysOf('custom', { ...others, KeyT: 'lp' });
    expect(p.state.settings.keys).toEqual(wanted);
    expect(p.saved).toEqual([wanted]);
  });

  it('9: the row LAYOUT goes round the presets and the custom layout, and changes none of them', () => {
    const custom = { ...arrows, KeyZ: 'lp', KeyA: 'lk' } as const;
    const seen = (key: LayoutInput): unknown[] => {
      const p = new Keyboard(keysOf('arrows', custom));
      return [1, 2, 3].map(() => {
        p.tap(p.keyOf(key));
        expect(p.state.settings.keys.custom).toEqual(custom);
        expect(p.saved.at(-1)).toEqual(p.state.settings.keys);
        return [p.rows.at(-1), p.layout];
      });
    };
    const right = [['layout classic', classic], ['layout custom', custom], ['layout arrows', arrows]];
    expect(seen('right')).toEqual(right);
    expect(seen('mk')).toEqual(right);
    expect(seen('left')).toEqual([right[1], right[0], right[2]]);
  });

  it('9: the row LAYOUT has only the presets when there is no custom layout', () => {
    const p = new Keyboard();
    for (let i = 0; i < 3; i++) p.tap(p.keyOf('right'));
    expect(p.rows).toEqual(['layout classic', 'layout arrows', 'layout classic']);
  });
});

describe('the page CONTROLS', () => {
  it('moves the cursor over the row LAYOUT and each input, and goes round', () => {
    const p = new Keyboard().tap('ArrowUp', 'ArrowDown', 'ArrowDown');
    expect(p.events.map((e) => (e.name === 'cursor_moved' ? `${e.detail.where} ${e.detail.index}` : e.name)))
      .toEqual([`controls ${LAYOUT_INPUTS.length}`, 'controls 0', 'controls 1']);
  });

  it('has a full custom layout with no reserved key after 200 random keys', () => {
    const rng = createRng(1);
    const codes = [...new Set([...Object.keys(arrows), ...Object.keys(classic), ...FREE, ...RESERVED_KEYS])].filter((code) => code !== 'F2');
    const rules = { data: ctx.data, fighterIds: [], reservedKeys: RESERVED_KEYS };
    const p = new Keyboard();
    for (let i = 0; i < 200; i++) {
      if (p.screen.remap === 'idle') p.wait(LAYOUT_INPUTS[nextInt(rng, 0, LAYOUT_INPUTS.length - 1)]!);
      p.tap(codes[nextInt(rng, 0, codes.length - 1)]!);
      expect(inputsOf(p.layout)).toEqual(ALL);
      expect(Object.keys(p.layout).filter((code) => RESERVED_KEYS.has(code))).toEqual([]);
      // The store takes the layout after a new load.
      expect(checkSettings(p.state.settings, rules).keys).toEqual(p.state.settings.keys);
    }
    expect(p.state.settings.keys.layout).toBe('custom');
    expect(Object.keys(p.state.settings.keys.custom ?? {})).toHaveLength(LAYOUT_INPUTS.length);
  });

  it('reads no press after a change of the layout, until the player releases each input', () => {
    // KeyD is HP in `arrows` and the stick to the right in `classic`. Without the rule, one press changes the layout two times.
    const p = new Keyboard().down('KeyD').tick().tick();
    expect(p.rows).toEqual(['layout classic']);
    // A second input while the first one is held gives no press too.
    p.down('KeyS').up('KeyD').tick().up('KeyS');
    expect(p.rows).toEqual(['layout classic']);
    expect(p.screen.row).toBe(0);
    expect(p.tap('KeyS').screen.row).toBe(1);
  });

  it('reads no press of a key that gets another input in the last step of the wait', () => {
    const p = new Keyboard().wait('plane-front').down('ArrowUp').tick();
    expect(p.screen).toMatchObject({ row: LAYOUT_INPUTS.length, remap: 'idle' });
    expect(p.keyOf('up')).toBe('KeyE');
    // KeyE is the stick up now. ArrowUp is still down, so it gives no press.
    expect(p.down('KeyE').screen.row).toBe(LAYOUT_INPUTS.length);
    expect(p.up('KeyE').up('ArrowUp').tap('KeyE').screen.row).toBe(LAYOUT_INPUTS.length - 1);
  });

  it('gives the same hash in a replay, and another one without the keys', () => {
    const p = new Keyboard().wait('lp').tap('KeyT', 'Enter', 'KeyZ', 'F2');
    const run = { coinMode: ctx.data.coins.defaultMode, ticks: p.state.tick, inputs: p.inputs };
    expect(p.state.settings.keys.custom).toMatchObject({ KeyT: 'lp', KeyZ: 'mp' });
    expect(replayArcade(JSON.parse(JSON.stringify(run)) as typeof run, ctx)).toBe(hashState(p.state));
    expect(replayArcade({ ...run, inputs: p.inputs.map((input) => ({ ...input, key: null })) }, ctx)).not.toBe(hashState(p.state));
  });

  it('gives a key of a stored input to its one tick only', () => {
    const p = new Keyboard().wait('lp').tap('KeyT').tick().tick();
    // A run stores an input only when it changes, so the ticks after it have no record.
    const inputs = p.inputs.filter((input, i) => {
      const { tick: _, key, ...held } = input;
      const { tick: _tick, key: _key, ...before } = p.inputs[i - 1] ?? { tick: 0, key: null };
      return key !== null || JSON.stringify(held) !== JSON.stringify(before);
    });
    expect(inputs.length).toBeLessThan(p.inputs.length);
    expect(replayArcade({ coinMode: ctx.data.coins.defaultMode, ticks: p.state.tick, inputs }, ctx)).toBe(hashState(p.state));
  });
});
