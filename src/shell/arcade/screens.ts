// Draws the record of `screen-model.ts` with DOM elements. The style sheet is in arcade.html.
// Each text is an inline SVG with the dots of `pixel-font.ts`. One dot of the picture is one CSS pixel, and the page scales the layer.

import { DRAWING_TICKS } from '../look/fx-shapes.ts';
import { boldText, GLYPH_HEIGHT, textPath, textWidth } from './pixel-font.ts';
import { LOGO_TILES, type ScreenModel } from './screen-model.ts';
import {
  BACK_COLORS, backdropDots, FRAME_HEIGHT, FRAME_WIDTH, lineArea, rayPart, rayTone, type BackColor, type Backdrop, type Box, type Line,
} from './screen-parts.ts';

export interface Screens {
  draw(model: ScreenModel): void;
}

const SVG = 'http://www.w3.org/2000/svg';

function svg<K extends keyof SVGElementTagNameMap>(tag: K, attributes: Readonly<Record<string, string | number>>): SVGElementTagNameMap[K] {
  const el = document.createElementNS(SVG, tag);
  for (const [name, value] of Object.entries(attributes)) el.setAttribute(name, String(value));
  return el;
}

function place(el: HTMLElement | SVGElement, x: number, y: number, width: number, height: number): void {
  Object.assign(el.style, { left: `${x}px`, top: `${y}px`, width: `${width}px`, height: `${height}px` });
}

/** An empty picture for a text, in its place. `width` and `height` are in dots of a letter. */
function textPicture(line: Line, width: number, height: number): SVGElement {
  const el = svg('svg', { class: `text c-${line.color}${line.on ? '' : ' off'}`, viewBox: `0 0 ${width} ${height}`, role: 'img', 'aria-label': line.text });
  const { x0, y0 } = lineArea(line);
  place(el, x0, y0, width * line.size, height * line.size);
  return el;
}

function drawLine(line: Line): SVGElement {
  if (line.bold) {
    // The bold font has its own outline and block shade.
    const { width, height, letters, outline, shade } = boldText(line.text);
    const el = textPicture(line, width, height);
    el.append(svg('path', { class: 'shade', d: shade }), svg('path', { class: 'dark', d: outline }), svg('path', { d: letters }));
    return el;
  }
  // One more dot on each side for the shadow.
  const el = textPicture(line, textWidth(line.text) + 1, GLYPH_HEIGHT + 1);
  const d = textPath(line.text);
  // The outline is one dot of the picture on each side, for each size of the letters. Half of a stroke is outside of its shape.
  el.append(
    svg('path', { class: 'dark', d, transform: 'translate(1 1)' }), svg('path', { class: 'dark outline', d, 'stroke-width': 2 / line.size }), svg('path', { d }),
  );
  return el;
}

function drawBox(box: Box): HTMLElement {
  const el = document.createElement('div');
  el.className = `box c-${box.color}${box.full ? ' full' : ''}${box.round ? ' round' : ''}${box.on ? '' : ' off'}`;
  place(el, box.x, box.y, box.width, box.height);
  return el;
}

/** The logo of the board: six tiles that close to a ring, and a core that lights up. Each tile has 60 degrees. */
function drawLogo(): SVGElement {
  const [cx, cy, outer, inner, gap, far] = [FRAME_WIDTH / 2, 86, 62, 27, 5, 260];
  const at = (radius: number, degrees: number, move = 0, toward = 0): string => {
    const [a, b] = [(degrees * Math.PI) / 180, (toward * Math.PI) / 180];
    return `${(cx + radius * Math.cos(a) + move * Math.cos(b)).toFixed(2)},${(cy + radius * Math.sin(a) + move * Math.sin(b)).toFixed(2)}`;
  };
  const el = svg('svg', { class: 'logo', viewBox: `0 0 ${FRAME_WIDTH} ${FRAME_HEIGHT}` });
  for (let i = 0; i < LOGO_TILES; i++) {
    const middle = i * 60 - 90;
    const points = [at(inner, middle - 30, gap, middle), at(outer, middle - 30, gap, middle), at(outer, middle + 30, gap, middle), at(inner, middle + 30, gap, middle)];
    const tile = svg('polygon', { class: `tile tile-${i % 3}`, points: points.join(' ') });
    const [dx, dy] = [Math.cos((middle * Math.PI) / 180), Math.sin((middle * Math.PI) / 180)].map((v) => (v * far) / 1000) as [number, number];
    tile.style.transform = `translate(calc(var(--m-tile${i}) * ${dx.toFixed(4)}px), calc(var(--m-tile${i}) * ${dy.toFixed(4)}px))`;
    el.append(tile);
  }
  el.append(svg('polygon', { class: 'core', points: [0, 60, 120, 180, 240, 300].map((d) => at(19, d)).join(' ') }));
  return el;
}

/** The canvas of the backdrop: one pixel for each dot. A new backdrop draws its shapes one time, and then only the rays change. */
function createBackdrop(): { readonly el: HTMLCanvasElement; draw(backdrop: Backdrop, tick: number): void } {
  const el = document.createElement('canvas');
  el.className = 'backdrop';
  [el.width, el.height] = [FRAME_WIDTH, FRAME_HEIGHT];
  const paper = el.getContext('2d');
  if (!paper) throw new Error('the browser has no 2D canvas');
  const image = paper.createImageData(FRAME_WIDTH, FRAME_HEIGHT);
  const pixels = new DataView(image.data.buffer);
  const paint = (dot: number, color: BackColor): void => pixels.setUint32(dot * 4, color === 'clear' ? 0 : BACK_COLORS[color] * 256 + 255);
  let last: Backdrop | null = null;
  let lastDrawing = -1;
  /** The dots where the rays show, each one with its part of the circle. */
  let rays: (readonly [dot: number, part: number])[] = [];
  // Most shapes are constants, so the text of a shape is seldom needed.
  const isLast = ({ center, tones, shapes }: Backdrop): boolean => last !== null && String([last.center, last.tones]) === String([center, tones])
    && last.shapes.length === shapes.length && last.shapes.every((shape, i) => shape === shapes[i] || JSON.stringify(shape) === JSON.stringify(shapes[i]));
  return {
    el,
    draw(backdrop, tick) {
      const isNew = !isLast(backdrop);
      // The rays change only with a new drawing (`rayTone`), so the other ticks need no paint.
      const drawing = Math.floor(tick / DRAWING_TICKS);
      if (!isNew && drawing === lastDrawing) return;
      [last, lastDrawing] = [backdrop, drawing];
      if (isNew) {
        rays = [];
        backdropDots(backdrop).forEach((color, dot) => {
          if (color) paint(dot, color);
          else rays.push([dot, rayPart(backdrop.center, dot % FRAME_WIDTH, Math.floor(dot / FRAME_WIDTH))]);
        });
      }
      for (const [dot, part] of rays) paint(dot, backdrop.tones[rayTone(part, tick)]);
      paper.putImageData(image, 0, 0);
    },
  };
}

export function createScreens(root: HTMLElement): Screens {
  let shown = '';
  const back = createBackdrop();
  return {
    draw({ name, lines, boxes, backdrop, motion }) {
      if (backdrop) back.draw(backdrop, motion.scroll ?? 0);
      for (const [key, value] of Object.entries(motion)) root.style.setProperty(`--m-${key}`, String(value));
      // The motion changes on each tick. The rest changes a few times in a second, and then the layer is new.
      const now = JSON.stringify([name, lines, boxes]);
      if (now === shown) return;
      shown = now;
      root.dataset.screen = name;
      root.replaceChildren(...(backdrop ? [back.el] : []), ...(name === 'logo' ? [drawLogo()] : []), ...boxes.map(drawBox), ...lines.map(drawLine));
    },
  };
}
