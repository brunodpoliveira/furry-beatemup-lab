// The controls of the cabinet as shapes: the stick is a cross, and each button is round. The input test and the how to play page use them.
// Pure. The names of the keys and of the controller buttons come from the layout in `../input.ts`.

import type { ArcadeData } from '../../arcade/index.ts';
import { PLANE_BUTTONS, type Button } from '../../content/schema.ts';
import { BUTTON_ORDER, type InputState } from '../../core/index.ts';
import { buttonBit, KEYMAP, keyNames, padButtonName, type KeyLayout, type StickKey } from '../input.ts';
import { belowOf, block, box, cutText, line, MARGIN, type Box, type Line, type PageInfo } from './screen-parts.ts';

export interface Shapes {
  readonly lines: readonly Line[];
  readonly boxes: readonly Box[];
}

/** The name on the screen of the key that a layout gives to an input: KeyU is U, and ShiftLeft is SHIFT. */
export function keyName(target: StickKey | Button, layout: KeyLayout = KEYMAP): string {
  return keyNames(layout, target);
}

/** The name on the screen of a button of a controller. The guard has the names of its two buttons. */
export function padName(target: Button): string {
  return padButtonName(target).toUpperCase();
}

const BUTTON_SIZE = 26;
/** The width of a button with a long name. */
const WIDE = 46;
/** The width of a plane button in the input test. The two together are as wide as the eight buttons over them. */
const PLANE_WIDE = 78;

export function buttonShape(id: string, text: string, x: number, y: number, look: { lit?: boolean; width?: number } = {}): Shapes {
  const { lit = false, width = BUTTON_SIZE } = look;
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

/** The six attack buttons, jump and guard. */
const EIGHT_BUTTONS = BUTTON_ORDER.filter((button) => !PLANE_BUTTONS.some((b) => b === button));

/** The place of each of the eight buttons: the punches over the kicks, and jump over guard. `column` is the space between two buttons. */
function buttonPlaces(x: number, y: number, column: number, row: number): { button: Button; x: number; y: number; width: number }[] {
  return EIGHT_BUTTONS.map((button, i) => {
    const wide = i >= 6;
    return { button, width: wide ? WIDE : BUTTON_SIZE, x: wide ? x + 3 * column + 10 : x + (i % 3) * column, y: y + (wide ? i - 6 : Math.floor(i / 3)) * row };
  });
}

function join(parts: readonly Shapes[]): Shapes {
  return { lines: parts.flatMap((p) => p.lines), boxes: parts.flatMap((p) => p.boxes) };
}

/** The input test: each control, lit while it is held. */
export function inputTest(held: InputState & { readonly start: boolean; readonly coin: boolean }, { words }: ArcadeData): Shapes {
  const names = words.controls;
  const planes = PLANE_BUTTONS.map((button, i) => ({ button, x: 162 + i * 88, y: 160, width: PLANE_WIDE }));
  return join([
    { boxes: stickShape(64, 104, 20, held), lines: [line('stick', names.stick, 144, { x: 64 })] },
    ...[...buttonPlaces(136, 88, 40, 36), ...planes].map(({ button, x, y, width }) =>
      buttonShape(`button-${button}`, names.buttons[button], x, y, { width, lit: (held.buttons & buttonBit(button)) !== 0 })),
    buttonShape('button-start', names.start, 162, 196, { width: WIDE, lit: held.start }),
    buttonShape('button-coin', names.coin, 250, 196, { width: WIDE, lit: held.coin }),
  ]);
}

/** The places of the how to play page. The words BACK and FRONT are between the kicks and the plane buttons. */
const HOWTO = {
  stick: { x: 66, y: 82, unit: 16 },
  buttons: { left: 157, top: 70, column: 40, row: 34 },
  planes: { words: 122, y: 144 },
  tips: { y: 163, gap: 5 },
} as const;

/**
 * The how to play page: each control with the name of its key, or of the controller button, and what it does.
 * Up on the stick is the jump, and Down is the crouch. A key name that is too long for its place shows cut.
 */
export function controlsPage({ pad, layout }: Pick<PageInfo, 'pad' | 'layout'>, { words: { howto } }: ArcadeData): Shapes {
  const { stick: { x, y, unit }, buttons: { left, top, column, row }, planes, tips } = HOWTO;
  const [far, middle] = [unit * 1.5, y - 3];
  const word = { color: 'orange' } as const;
  const key = { color: 'gold' } as const;
  const toLeft = { x: x - far - 4, align: 'right' } as const;
  const toRight = { x: x + far + 4, align: 'left' } as const;
  // A controller has one name for the stick, so the words take the places of the key names.
  const stick = pad
    ? [
      line('jump-up', howto.jump, y - far - 10, { x, ...word }),
      line('move-left', howto.move, middle, { ...toLeft, ...word }),
      line('move-right', howto.move, middle, { ...toRight, ...word }),
      line('crouch', howto.crouch, y + far + 4, { x, ...word }),
      line('stick', howto.padStick, y + far + 15, { x, ...key }),
    ]
    : [
      line('jump-up', howto.jump, y - far - 20, { x, ...word }),
      line('key-up', keyName('up', layout), y - far - 10, { x, ...key }),
      line('key-left', cutText(keyName('left', layout), toLeft.x - MARGIN), middle, { ...toLeft, ...key }),
      line('move-left', howto.move, middle + 10, { ...toLeft, ...word }),
      line('key-right', keyName('right', layout), middle, { ...toRight, ...key }),
      line('move-right', howto.move, middle + 10, { ...toRight, ...word }),
      line('key-down', keyName('down', layout), y + far + 4, { x, ...key }),
      line('crouch', howto.crouch, y + far + 15, { x, ...word }),
    ];
  const eight = buttonPlaces(left, top, column, row);
  const jumpX = eight.at(-1)?.x ?? left;
  const places = [...eight, ...PLANE_BUTTONS.map((button, i) => ({ button, x: left + i * column, y: planes.y, width: BUTTON_SIZE }))];
  /** Words over the columns of the buttons. */
  const over = (id: string, texts: readonly string[], at: number): Line[] =>
    texts.map((text, i) => line(`${id}-${i}`, text, at, { x: left + i * column, ...word }));
  /** The name of a row of buttons, to its left. */
  const beside = (id: string, text: string, at: number): Line => line(id, text, at - 3, { x: left - column / 2, align: 'right', ...word });
  const tipLines: Line[] = [];
  howto.lines.forEach((text, i) => tipLines.push(...block(`tip-${i}`, text, i === 0 ? tips.y : belowOf(tipLines) + tips.gap)));
  return join([
    { boxes: stickShape(x, y, unit), lines: stick },
    ...places.map(({ button, x: bx, y: by, width }) =>
      buttonShape(`button-${button}`, cutText(pad ? padName(button) : keyName(button, layout), Math.max(width, column) - 2), bx, by, { width })),
    {
      boxes: [],
      lines: [
        ...over('head', [howto.light, howto.medium, howto.heavy], top - 24),
        ...over('plane', [howto.back, howto.front], planes.words),
        beside('punch', howto.punch, top), beside('kick', howto.kick, top + row), beside('plane', howto.plane, planes.y),
        line('jump', howto.jump, top - 24, { x: jumpX, ...word }),
        line('guard', howto.guard, top + row + 18, { x: jumpX, ...word }),
        ...tipLines,
      ],
    },
  ]);
}
