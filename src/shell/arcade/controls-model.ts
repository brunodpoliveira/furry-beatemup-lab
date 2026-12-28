// The controls of the cabinet as shapes: the stick is a cross, and each button is round. The input test and the how to play page use them.
// Pure. The names of the keys and of the controller buttons come from the layout in `../input.ts`.

import type { ArcadeData } from '../../arcade/index.ts';
import type { Button } from '../../content/schema.ts';
import { BUTTON_ORDER, type InputState } from '../../core/index.ts';
import { buttonBit, KEYMAP, keyNames, PADMAP, type KeyLayout, type StickKey } from '../input.ts';
import { block, box, line, type Box, type Line } from './screen-parts.ts';

export interface Shapes {
  readonly lines: readonly Line[];
  readonly boxes: readonly Box[];
}

/** The name on the screen of the key that a layout gives to an input: KeyU is U, and ShiftLeft is SHIFT. */
export function keyName(target: StickKey | Button, layout: KeyLayout = KEYMAP): string {
  return keyNames(layout, target);
}

/** The name of a button of a controller. */
export function padName(target: Button): string {
  return (PADMAP.find((p) => p.target === target)?.name ?? '?').toUpperCase();
}

const BUTTON_SIZE = 26;
/** The width of a button with a long name. */
const WIDE = 46;

export function buttonShape(id: string, text: string, x: number, y: number, look: { lit?: boolean; wide?: boolean } = {}): Shapes {
  const { lit = false, wide = false } = look;
  const width = wide ? WIDE : BUTTON_SIZE;
  return {
    lines: [line(id, text, y - 3, { x })],
    boxes: [box(id, x - width / 2, y - BUTTON_SIZE / 2, width, BUTTON_SIZE, { color: lit ? 'orange' : 'dim', full: lit, round: true })],
  };
}

/** The stick as a cross with its middle at (x, y). The arms of the direction of now are lit, and the knob goes there. `unit` is the width of an arm. */
export function stickShape(x: number, y: number, unit: number, held: Pick<InputState, 'x' | 'z'> = { x: 0, z: 0 }): Box[] {
  const arm = (id: StickKey, dx: number, dz: number, lit: boolean): Box =>
    box(`stick-${id}`, x - unit / 2 + dx * unit, y - unit / 2 + dz * unit, unit, unit, { color: lit ? 'orange' : 'dim' });
  return [
    box('stick-middle', x - unit / 2, y - unit / 2, unit, unit),
    arm('up', 0, -1, held.z < 0), arm('down', 0, 1, held.z > 0), arm('left', -1, 0, held.x < 0), arm('right', 1, 0, held.x > 0),
    box('stick-knob', x - unit / 2 + held.x * unit, y - unit / 2 + held.z * unit, unit, unit, { color: 'white', round: true }),
  ];
}

/** The place of each button: the punches over the kicks, and jump over guard. `column` is the space between two buttons. */
function buttonPlaces(x: number, y: number, column: number, row: number): { button: Button; x: number; y: number; wide: boolean }[] {
  return BUTTON_ORDER.map((button, i) => {
    const wide = i >= 6;
    return { button, wide, x: wide ? x + 3 * column + 10 : x + (i % 3) * column, y: y + (wide ? i - 6 : Math.floor(i / 3)) * row };
  });
}

function join(parts: readonly Shapes[]): Shapes {
  return { lines: parts.flatMap((p) => p.lines), boxes: parts.flatMap((p) => p.boxes) };
}

/** The input test: each control, lit while it is held. */
export function inputTest(held: InputState & { readonly start: boolean; readonly coin: boolean }, { words }: ArcadeData): Shapes {
  const names = words.controls;
  return join([
    { boxes: stickShape(64, 104, 20, held), lines: [line('stick', names.stick, 144, { x: 64 })] },
    ...buttonPlaces(136, 88, 40, 36).map(({ button, x, y, wide }) =>
      buttonShape(`button-${button}`, names.buttons[button], x, y, { wide, lit: (held.buttons & buttonBit(button)) !== 0 })),
    buttonShape('button-start', names.start, 146, 176, { wide: true, lit: held.start }),
    buttonShape('button-coin', names.coin, 206, 176, { wide: true, lit: held.coin }),
  ]);
}

/** The how to play page: each control with the name of its key, or of the controller button, and what it does. */
export function controlsPage(pad: boolean, { words: { howto } }: ArcadeData, layout: KeyLayout = KEYMAP): Shapes {
  const [x, y, unit] = [48, 84, 16];
  const far = unit * 1.5;
  const stick = pad
    ? [line('stick', howto.padStick, y + far + 4, { x, color: 'gold' })]
    : [
      line('key-up', keyName('up', layout), y - far - 10, { x, color: 'gold' }),
      line('key-down', keyName('down', layout), y + far + 4, { x, color: 'gold' }),
      line('key-left', keyName('left', layout), y - 3, { x: x - far - 6, color: 'gold' }),
      line('key-right', keyName('right', layout), y - 3, { x: x + far + 7, color: 'gold' }),
    ];
  const [left, top, column, row] = [152, 74, 40, 34];
  const places = buttonPlaces(left, top, column, row);
  const jumpX = places.at(-1)?.x ?? left;
  const heads = [howto.light, howto.medium, howto.heavy].map((text, i) => line(`head-${i}`, text, 50, { x: left + i * column, color: 'orange' }));
  const tips: Line[] = [];
  howto.lines.forEach((text, i) => tips.push(...block(`tip-${i}`, text, 148 + 16 * i)));
  return join([
    { boxes: stickShape(x, y, unit), lines: [...stick, line('move', howto.move, 126, { x, color: 'orange' })] },
    ...places.map(({ button, x: bx, y: by, wide }) => buttonShape(`button-${button}`, pad ? padName(button) : keyName(button, layout), bx, by, { wide })),
    {
      boxes: [],
      lines: [
        ...heads,
        line('punch', howto.punch, top - 3, { x: left - 17, align: 'right', color: 'orange' }),
        line('kick', howto.kick, top + row - 3, { x: left - 17, align: 'right', color: 'orange' }),
        line('jump', howto.jump, 50, { x: jumpX, color: 'orange' }),
        line('guard', howto.guard, 126, { x: jumpX, color: 'orange' }),
        ...tips,
      ],
    },
  ]);
}

/**
 * The how to play screen with the key names of a layout. Each other screen stays as it is.
 * `screenModel` gets no layout, so the page calls this function after it.
 */
export function withKeyNames<T extends { readonly name: string; readonly lines: readonly Line[] }>(
  model: T, pad: boolean, data: ArcadeData, layout: KeyLayout,
): T {
  if (model.name !== 'howto') return model;
  const named = new Map(controlsPage(pad, data, layout).lines.map((l) => [l.id, l]));
  return { ...model, lines: model.lines.map((l) => named.get(l.id) ?? l) };
}
