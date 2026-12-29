// The stage as flat shapes, drawn in code: a sky in bands, fires, far roofs, a clock tower, houses, a wall and a floor.
// Proposal, not confirmed by Bruno. `stage-table.ts` has each color and the layout. Each shape is our own drawing.
// `cityParts` is a pure function. `buildStage` makes one mesh from the parts, so the whole stage is one draw call.
// The floor has a band for each plane. `planes.ts` gives the places and the tones of the bands.

import * as THREE from 'three';
import { bandTone, tonedColor, type PlaneBand } from './planes.ts';
import { CITY, CITY_COLORS, type House, type StageColor } from './stage-table.ts';

type Point = readonly [x: number, y: number, z: number];
type Flat = readonly [x: number, y: number];

/** One flat shape with one color. Its outline is convex. A later part covers an earlier one. Lengths are metres. */
export interface StagePart {
  readonly color: StageColor;
  readonly points: readonly Point[];
  /** The plane whose band has this part. Its tone changes the color. None: the part is not in a band. */
  readonly band?: number;
}

/** Draws on a sheet that looks at the camera, at one depth. */
interface Pen {
  shape(color: StageColor, points: readonly Flat[]): void;
  box(color: StageColor, x0: number, y0: number, x1: number, y1: number): void;
  disc(color: StageColor, x: number, y: number, radius: number): void;
}

function sheet(out: StagePart[], z: number): Pen {
  const shape: Pen['shape'] = (color, points) => {
    out.push({ color, points: points.map(([x, y]) => [x, y, z] as const) });
  };
  return {
    shape,
    box: (color, x0, y0, x1, y1) => shape(color, [[x0, y0], [x1, y0], [x1, y1], [x0, y1]]),
    disc: (color, x, y, radius) => shape(color, Array.from({ length: 20 }, (_, i) => {
      const a = (i * Math.PI) / 10;
      return [x + Math.cos(a) * radius, y + Math.sin(a) * radius] as const;
    })),
  };
}

/** An item of a list that starts again at its end. */
function pick<T>(list: readonly T[], i: number): T {
  const item = list[i % list.length];
  if (item === undefined) throw new Error('a list of the stage table is empty');
  return item;
}

function sky(out: StagePart[]): void {
  const { z, reach, top, bands, clouds, every } = CITY.sky;
  const pen = sheet(out, z);
  bands.forEach(({ from, color }, i) => pen.box(color, -reach, from, reach, bands[i + 1]?.from ?? top));
  for (let start = -Math.floor(reach / every) * every; start < reach; start += every) {
    for (const { x, y, wide, tall, color } of clouds) {
      // Two flat bars with cut ends. The lower one is longer.
      const bar = (from: number, to: number, low: number): void =>
        pen.shape(color, [[from, low], [to, low], [to - tall, low + tall], [from + tall, low + tall]]);
      bar(start + x, start + x + wide, y);
      bar(start + x + wide * 0.3, start + x + wide * 0.75, y + tall);
    }
  }
}

function fires(out: StagePart[]): void {
  const { z, places, tips, sizes, smoke } = CITY.fire;
  const pen = sheet(out, z);
  for (const { x, tall } of places) {
    const grow = tall / 7;
    for (const [px, py, r] of smoke) pen.disc('smoke', x + px * grow, py * grow, r * grow);
    for (const [px, py, r] of smoke) pen.disc('smokeLight', x + (px - r * 0.15) * grow, (py - r * 0.3) * grow, r * 0.68 * grow);
  }
  for (const { x, wide, tall } of places) {
    for (const { size, color } of sizes) {
      for (const [at, high] of tips) {
        const half = wide * 0.15 * size;
        const middle = x + at * wide * size;
        const up = tall * high * size;
        // Each tongue leans to the right, as the smoke does.
        pen.shape(color, [[middle - half, -4], [middle + half, -4], [middle + half * 0.9, up * 0.45], [middle + half * 0.7, up], [middle - half * 0.8, up * 0.4]]);
      }
    }
  }
}

function farRoofs(out: StagePart[]): void {
  const { z, reach, foot, roofs } = CITY.far;
  const pen = sheet(out, z);
  for (let x = -reach, i = 0; x < reach; i++) {
    const [wide, eave, tip] = pick(roofs, i);
    const middle = x + wide / 2;
    pen.box('farDeep', x, foot, x + wide, eave);
    pen.box('farLight', x, foot, x + wide * 0.3, eave);
    pen.shape('farDeep', [[x - 0.15, eave], [x + wide + 0.15, eave], [middle, tip]]);
    pen.shape('farLight', [[x - 0.15, eave], [x + wide * 0.3, eave], [middle, tip]]);
    x += wide;
  }
}

function clockTower(out: StagePart[]): void {
  const { x, z, wide, eave, tip, middle, radius, marks, hour } = CITY.clock;
  const pen = sheet(out, z);
  const half = wide / 2;
  pen.box('towerShade', x - half, CITY.far.foot, x + half, eave);
  pen.box('towerLight', x - half, CITY.far.foot, x + half * 0.45, eave);
  pen.shape('roofShade', [[x - half - 0.3, eave], [x + half + 0.3, eave], [x, tip]]);
  pen.shape('roofLight', [[x - half - 0.3, eave], [x + half * 0.2, eave], [x, tip]]);
  pen.box('churchGold', x - half - 0.3, eave - 0.18, x + half + 0.3, eave + 0.08);
  pen.disc('beam', x, middle, radius * 1.2);
  pen.disc('churchGold', x, middle, radius * 1.12);
  pen.disc('clockFace', x, middle, radius);
  /** A bar from one radius to another one, on the way of an hour. The first hour is at the top. */
  const bar = (at: number, from: number, to: number, thick: number): void => {
    const a = Math.PI / 2 - (at * 2 * Math.PI) / marks;
    const [c, s] = [Math.cos(a), Math.sin(a)];
    const corners: readonly Flat[] = [[from, -thick], [to, -thick], [to, thick], [from, thick]];
    pen.shape('clockMark', corners.map(([r, w]) => [x + c * r - s * w, middle + s * r + c * w] as const));
  };
  for (let i = 0; i < marks; i++) bar(i, radius * (i % 6 === 0 ? 0.68 : 0.8), radius * 0.95, i % 6 === 0 ? 0.05 : 0.028);
  bar(hour, 0, radius * 0.58, 0.07);
  pen.disc('deviceLight', x, middle, radius * 0.2);
  pen.disc('deviceCore', x, middle, radius * 0.1);
}

function house(pen: Pen, x: number, { wide, eave, roof, plaster, top }: House): void {
  const right = x + wide;
  const middle = x + wide / 2;
  const tip = eave + roof;
  /** The plaster shows left of this place, and the shade right of it. */
  const turn = x + wide * 0.72;
  if (top === 'pipe') {
    // The pipe goes up behind the roof.
    const at = right - wide * 0.2;
    pen.box('steelShade', at, eave, at + 0.2, tip + 0.05);
    pen.box('steel', at, eave, at + 0.12, tip + 0.05);
    pen.box('steelShade', at - 0.1, eave + roof * 0.7, at + 0.3, eave + roof * 0.7 + 0.1);
    pen.box('steelLight', at - 0.08, tip + 0.05, at + 0.28, tip + 0.17);
  }
  if (top === 'mast') {
    pen.box('beam', middle - 0.035, eave, middle + 0.035, tip + 1);
    pen.shape('churchEmber', [[middle + 0.035, tip + 0.4], [middle + 0.6, tip + 0.62], [middle + 0.035, tip + 0.84]]);
    pen.disc('deviceLight', middle, tip + 1, 0.1);
    pen.disc('deviceCore', middle, tip + 1, 0.05);
  }
  pen.box('houseShade', x, CITY.houses.foot, right, eave);
  pen.box(plaster, x, CITY.houses.foot, turn, eave);
  // The gable, and the two sides of the roof as thick bars over it.
  const slope = eave + (roof * (right - turn)) / (wide / 2);
  pen.shape(plaster, [[x, eave], [turn, eave], [turn, slope], [middle, tip]]);
  pen.shape('houseShade', [[turn, eave], [right, eave], [turn, slope]]);
  const [over, thick] = [0.16, 0.3];
  pen.shape('roofLight', [[x - over, eave - 0.14], [x + 0.14, eave - 0.14], [middle, tip - thick], [middle, tip + 0.12]]);
  pen.shape('roofShade', [[right + over, eave - 0.14], [right - 0.14, eave - 0.14], [middle, tip - thick], [middle, tip + 0.12]]);
  pen.box('beam', x, eave - 0.05, right, eave + 0.03);
  // One window in the gable, and two in the row under it. A frame holds each light.
  const window = (at: number, y: number, w: number, h: number, lit: boolean): void => {
    pen.box('beam', at - w / 2 - 0.05, y - 0.05, at + w / 2 + 0.05, y + h + 0.05);
    pen.box(lit ? 'windowLit' : 'windowDeep', at - w / 2, y, at + w / 2, y + h);
    pen.box('beam', at - 0.014, y, at + 0.014, y + h);
  };
  window(middle, eave + roof * 0.16, 0.24, 0.32, top !== 'mast');
  window(x + wide * 0.24, eave - 0.66, 0.28, 0.42, top === 'none');
  window(x + wide * 0.54, eave - 0.66, 0.28, 0.42, top !== 'none');
}

function houses(out: StagePart[]): void {
  const { z, from, to, foot, base, row } = CITY.houses;
  const pen = sheet(out, z);
  pen.box('houseFoot', from, foot, to, base);
  for (let x = from, i = 0; x < to; i++) {
    const one = pick(row, i);
    house(pen, x, one);
    x += one.wide + one.gap;
  }
}

/** A banner of the church on a pole. The emblem is our own: a gold eye with an ember core over three teeth. */
function banner(pen: Pen, x: number): void {
  const { pole, top, low, wide } = CITY.wall.banner;
  const [left, right] = [x + 0.07, x + 0.07 + wide];
  const middle = (left + right) / 2;
  pen.box('steelShade', x - 0.05, 0, x + 0.05, pole);
  pen.box('steelLight', x - 0.05, 0, x - 0.01, pole);
  pen.disc('churchGold', x, pole, 0.1);
  pen.box('steelShade', x, top, right + 0.08, top + 0.06);
  /** The cloth between two places. Its low edge has a notch in the middle, so the banner has two tails. */
  const cloth = (color: StageColor, from: number, to: number, inset: number): void => {
    const lowAt = (at: number): number => low + inset + 0.26 * (1 - Math.abs(at - middle) / (wide / 2));
    const cut = from < middle && to > middle ? [from, middle, to] : [from, to];
    cut.slice(1).forEach((b, i) => {
      const a = cut[i] ?? b;
      pen.shape(color, [[a, top - inset], [b, top - inset], [b, lowAt(b)], [a, lowAt(a)]]);
    });
  };
  cloth('churchGold', left, right, 0);
  cloth('churchGoldShade', right - 0.06, right, 0);
  cloth('churchCloth', left + 0.06, right - 0.06, 0.06);
  cloth('churchClothDeep', right - wide * 0.36, right - 0.06, 0.06);
  const eye = top - 0.55;
  pen.shape('churchGold', [[middle - 0.25, eye], [middle, eye - 0.16], [middle + 0.25, eye], [middle, eye + 0.16]]);
  pen.disc('churchEmber', middle, eye, 0.085);
  for (const dx of [-0.16, 0, 0.16]) pen.shape('churchGold', [[middle + dx - 0.05, eye - 0.26], [middle + dx + 0.05, eye - 0.26], [middle + dx, eye - (dx === 0 ? 0.52 : 0.42)]]);
}

function wall(out: StagePart[], length: number): void {
  const { z, from, to, tall, stone, banner: flags, pipe: { y, thick, ring } } = CITY.wall;
  const pen = sheet(out, z);
  const half = tall * 0.45;
  pen.box('wallLight', from, 0, to, tall);
  pen.box('wallShade', from, 0, to, half);
  for (let x = from, i = 0; x < to; x += stone / 2, i++) {
    const upper = i % 2 === 0;
    pen.box('wallJoint', x - 0.02, upper ? half : 0, x + 0.02, upper ? tall : half);
  }
  pen.box('wallJoint', from, half - 0.02, to, half + 0.02);
  pen.box('wallFoot', from, 0, to, 0.14);
  pen.box('wallCap', from, tall - 0.1, to, tall + 0.04);
  pen.box('steelShade', from, y - thick / 2, to, y + thick / 2);
  pen.box('steel', from, y - thick * 0.2, to, y + thick / 2);
  pen.box('steelLight', from, y + thick * 0.2, to, y + thick / 2);
  for (let x = from, i = 0; x < to; x += ring, i++) {
    pen.box('steelShade', x - 0.07, y - thick * 0.8, x + 0.07, y + thick * 0.8);
    pen.box('steelLight', x - 0.07, y - thick * 0.8, x - 0.02, y + thick * 0.8);
    if (i % 2 === 0) continue;
    pen.disc('steelShade', x, y, 0.15);
    pen.disc('deviceLight', x, y, 0.105);
    pen.disc('deviceCore', x, y, 0.05);
  }
  for (let x = flags.from - Math.floor((flags.from - from) / flags.every) * flags.every; x < to; x += flags.every) {
    // At the two ends, the post has the place of the banner.
    const free = [[-CITY.ends.wide, 0], [length, length + CITY.ends.wide]].every(([a = 0, b = 0]) => x + flags.wide + 0.3 < a || x - 0.3 > b);
    if (free) banner(pen, x);
  }
}

interface Paving {
  readonly x0: number;
  readonly x1: number;
  readonly z0: number;
  readonly z1: number;
  readonly rows: number;
  readonly stone: number;
  readonly band?: number;
}

/** Stones with cut corners on the floor. Each second row starts half a stone later. */
function pave(out: StagePart[], { x0, x1, z0, z1, rows, stone, band }: Paving, tones: readonly StageColor[]): void {
  const { x: jx, z: jz, cut } = CITY.floor.joint;
  const deep = (z1 - z0) / rows;
  // The rows of the bands continue, so two bands do not show the same stones.
  const before = (band ?? 0) * rows;
  for (let row = before; row < before + rows; row++) {
    const [far, near] = [z0 + (row - before) * deep + jz, z0 + (row - before + 1) * deep - jz];
    for (let start = x0 - (row % 2) * (stone / 2), i = 0; start < x1; start += stone, i++) {
      const [a, b] = [Math.max(x0, start) + jx, Math.min(x1, start + stone) - jx];
      if (b - a < cut * 2) continue;
      const outline: readonly Flat[] = [
        [a + cut, far], [b - cut, far], [b, far + cut], [b, near - cut], [b - cut, near], [a + cut, near], [a, near - cut], [a, far + cut],
      ];
      out.push({ color: pick(tones, i * 2 + row * 3 + Math.floor(i / 4)), points: outline.map(([x, z]) => [x, 0, z] as const), ...(band === undefined ? {} : { band }) });
    }
  }
}

function floor(out: StagePart[], length: number, depth: number, bands: readonly PlaneBand[]): void {
  const { band: paving, stone, edge, street } = CITY.floor;
  const { from, to, z: back } = CITY.wall;
  const slab = (color: StageColor, x0: number, z0: number, x1: number, z1: number): void => {
    out.push({ color, points: [[x0, 0, z0], [x1, 0, z0], [x1, 0, z1], [x0, 0, z1]] });
  };
  // The street goes round the belt, so the floor of the belt ends where a fighter must stop.
  const nearStreet = depth + edge.light + edge.deep;
  slab('streetJoint', from, back, to, depth + street.deep);
  pave(out, { x0: from, x1: to, z0: nearStreet, z1: depth + street.deep, rows: Math.round((street.deep - edge.light - edge.deep) / street.row), stone: street.stone }, street.stones);
  for (const [x0, x1] of [[from, 0], [length, to]] as const) pave(out, { x0, x1, z0: back, z1: nearStreet, rows: 4, stone: street.stone }, street.stones);
  bands.forEach(({ from: z0, to: z1 }, band) => {
    out.push({ color: paving.joint, points: [[0, 0, z0], [length, 0, z0], [length, 0, z1], [0, 0, z1]], band });
    pave(out, { x0: 0, x1: length, z0, z1, rows: paving.rows, stone, band }, paving.stones);
  });
  // Each edge of the belt is a light line, with a deep line outside of it.
  slab('gutter', 0, back, length, -edge.light);
  slab('edgeLight', 0, -edge.light, length, 0);
  slab('edgeLight', 0, depth, length, depth + edge.light / 2);
  slab('edgeShade', 0, depth + edge.light / 2, length, depth + edge.light);
  slab('gutter', 0, depth + edge.light, length, nearStreet);
}

/** The posts and the low walls at the two ends of the room. No part of them is inside of the room. */
function ends(out: StagePart[], length: number, depth: number): void {
  const { wide, tall, cap, low, thick } = CITY.ends;
  const back = CITY.wall.z;
  const pen = sheet(out, back);
  const front = sheet(out, depth);
  for (const [x, side] of [[0, -1], [length, 1]] as const) {
    const left = side === -1 ? x - wide : x;
    const right = left + wide;
    const middle = (left + right) / 2;
    pen.box('wallShade', left, 0, right, tall);
    pen.box('wallLight', left, 0, left + wide * 0.62, tall);
    for (const y of [0.5, 1, 1.5, 2]) pen.box('wallJoint', left, y - 0.02, right, y + 0.02);
    pen.box('wallFoot', left, 0, right, 0.16);
    pen.shape('roofShade', [[left - 0.12, tall], [right + 0.12, tall], [middle, tall + cap]]);
    pen.shape('roofLight', [[left - 0.12, tall], [middle + 0.12, tall], [middle, tall + cap]]);
    pen.box('churchGold', left - 0.12, tall - 0.12, right + 0.12, tall + 0.04);
    pen.box('steelShade', middle - 0.2, 1.42, middle + 0.2, 2.02);
    pen.box('deviceLight', middle - 0.13, 1.49, middle + 0.13, 1.95);
    pen.box('deviceCore', middle - 0.06, 1.57, middle + 0.06, 1.87);
    // The low wall: its side in the room, its top and its near end.
    const outside = x + side * thick;
    out.push({ color: side === -1 ? 'wallShade' : 'wallLight', points: [[x, 0, back], [x, 0, depth], [x, low, depth], [x, low, back]] });
    out.push({ color: 'wallCap', points: [[x, low, back], [x, low, depth], [outside, low, depth], [outside, low, back]] });
    front.box('wallFoot', Math.min(x, outside), 0, Math.max(x, outside), low);
  }
}

/** All parts of the city, from the back to the front. `length` and `depth` are the size of the belt, and `bands` are its planes. In metres. */
export function cityParts(length: number, depth: number, bands: readonly PlaneBand[]): readonly StagePart[] {
  const out: StagePart[] = [];
  sky(out);
  fires(out);
  farRoofs(out);
  clockTower(out);
  houses(out);
  wall(out, length);
  floor(out, length, depth, bands);
  ends(out, length, depth);
  return out;
}

/** A room that the view shows: the stage or the grey room. */
export interface Room {
  readonly object: THREE.Group;
  /** Gives each band of the floor its tone, with this band as the lit one. Null: no band is lit. */
  light(lit: number | null): void;
}

/**
 * The stage as one mesh. It draws before each other object. Its parts cover each other by their order and not by their depth.
 * It still writes its depth, so the floor hides a body part that goes under it.
 */
export function buildStage(length: number, depth: number, bands: readonly PlaneBand[]): Room {
  const positions: number[] = [];
  const colors: number[] = [];
  const paints = new Map<StageColor, readonly number[]>();
  /** The parts of the bands: the first corner in the lists and the number of corners. */
  const toned: { readonly color: StageColor; readonly band: number; readonly at: number; readonly count: number }[] = [];
  for (const { color, points, band } of cityParts(length, depth, bands)) {
    if (band !== undefined) toned.push({ color, band, at: positions.length / 3, count: (points.length - 2) * 3 });
    const paint = paints.get(color) ?? new THREE.Color(CITY_COLORS[color]).toArray();
    paints.set(color, paint);
    const [first] = points;
    for (let i = 1; i + 1 < points.length; i++) {
      const [a, b] = [points[i], points[i + 1]];
      if (!first || !a || !b) continue;
      positions.push(...first, ...a, ...b);
      colors.push(...paint, ...paint, ...paint);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  const shownColors = new THREE.Float32BufferAttribute(colors, 3);
  geometry.setAttribute('color', shownColors);
  const mesh = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({
    vertexColors: true, side: THREE.DoubleSide, depthFunc: THREE.AlwaysDepth,
    // In one large dot, the depth of the floor changes more than the height of a shadow over it. So the floor goes back by one dot of its slope.
    polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1,
  }));
  mesh.frustumCulled = false;
  mesh.renderOrder = -1;
  const stage = new THREE.Group().add(mesh);
  stage.name = 'stage';
  const light = (lit: number | null): void => {
    const shown = new THREE.Color();
    for (const { color, band, at, count } of toned) {
      const { r, g, b } = tonedColor(CITY_COLORS[color], bandTone(band, lit));
      shown.setRGB(r, g, b, THREE.SRGBColorSpace);
      for (let i = at; i < at + count; i++) shownColors.setXYZ(i, shown.r, shown.g, shown.b);
    }
    shownColors.needsUpdate = true;
  };
  light(null);
  return { object: stage, light };
}
