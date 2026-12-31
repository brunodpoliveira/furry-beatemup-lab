// The 3D view of the training room: the stage (`look/stage.ts`), the fighters, the boxes of the rules, projectiles and beams.
// It also gives a fighter the prop of its style (`STYLE_PROPS`).
// It reads the core state and never writes it. The body plan and the species of a fighter select
// its model (`rig/skins.ts`). `draw` starts the load of a model that a fighter of the state needs. Until the model is there,
// the fighter is a plain body: a box of the size of its body box, with its name over it.
// A fighter whose model does not load stays a plain body. With `greybox=1`, no model loads, and a grey room replaces the stage.

import * as THREE from 'three';
import {
  bodyScale, currentMove, flightOf, hasBody, hitBox, hurtBox, placeBox, planeGap, planeZ, PLAYER, pushBox,
  type Facing, type FighterState, type GameState, type ProjectileState, type StepContext, type WorldBox,
} from '../core/index.ts';
import type { BodyPlan } from '../content/schema.ts';
import type { PoseClock } from './anim/pose-clock.ts';
import { beamLook, shotAngle, shotLook } from './anim/shot-looks.ts';
import { beamBurstName, createPainter, FREEZE_RING_NAME, glintName, LARGE_FLASHES, standBox, TWIN_SET, type FxPainter } from './effects.ts';
import { CAMERA_FOV, type Feel, type Flash } from './feel.ts';
import { parseShellOptions } from './hook.ts';
import { beamParts } from './look/beam.ts';
import { flameParts, shotParts } from './look/fx-shapes.ts';
import { drawingTick, HYPER_BACK_SHADERS, hyperPattern, PATTERN_TONES, patternTones, shownHue, type HyperPattern } from './look/hyper-back.ts';
import { BAND_LINE_COLOR, bandTone, dullPart, dullStep, litBand, planeBands, PLAYER_COLOR, RING_WIDE, tonedColor } from './look/planes.ts';
import { dotGrid, LOOK, lookWith, type LookSettings } from './look/settings.ts';
import { buildStage, type Room } from './look/stage.ts';
import { CITY_COLORS, CITY_TONES, SHADOW } from './look/stage-table.ts';
import { createModelStore } from './rig/model-store.ts';
import { rigOf, type Figure, type FigureMaker, type LoadedModel } from './rig/registry.ts';
import { BODIES } from './rig/skeleton.ts';
import { skinOf, type Skin } from './rig/skins.ts';
import { dullColor, type Rgb } from './rig/tones.ts';
import { bodyMaterials, dullTones, setOutlineLines, setStageTones, wearColorSet, type Tint } from './rig/toon.ts';

/** Core lengths are tenths of a millimetre. The view uses metres. */
const M = 1 / 10000;

const errorText = (e: unknown): string => (e instanceof Error ? e.message : String(e));

const COLORS = {
  floor: 0x2a2f3a, floorLine: 0x4a5264, depthLine: 0x39404e, wall: 0x1f232c,
  player: PLAYER_COLOR, dummy: 0x8a93a6, nose: 0xf4f1e8,
  hurt: 0x39d98a, hit: 0xff4d4d, push: 0x4d9bff,
};

/** The color of a plain body, by the body plan. The dummy has a darker one, so two equal fighters are not the same. */
const PLAN_COLORS: Readonly<Record<BodyPlan, number>> = { biped: COLORS.player, quad: 0xc4532b, slime: 0x4bbf3a, tentacle: 0x9a63d0 };
const DUMMY_SHADE = 0.6;

/** The color of the body that takes a hit. */
const FLASHES: Readonly<Record<Flash, Tint>> = {
  hit: { color: 0xffffff, amount: 0.92 },
  guard: { color: 0x6f9fd8, amount: 0.55 },
};

interface FighterView {
  readonly fighterId: string;
  /** The loaded model at the time of the build. Null: it was not there. */
  readonly model: LoadedModel | null;
  /** True: it is the same fighter as the player, so it shows the second color set. */
  readonly twin: boolean;
  readonly group: THREE.Group;
  /** The name over a plain body. Null for a fighter with a model. */
  readonly label: THREE.Sprite | null;
  readonly body: THREE.Mesh<THREE.BoxGeometry, THREE.MeshLambertMaterial>;
  readonly nose: THREE.Mesh<THREE.BoxGeometry, THREE.MeshLambertMaterial>;
  /** The full colors of the plain body and of its nose, as the screen shows them. */
  readonly plain: { readonly body: Rgb; readonly nose: Rgb };
  readonly shadow: THREE.Mesh<THREE.CircleGeometry>;
  /** Holds the model. Its x scale is the facing. Null for a plain body. */
  readonly holder: THREE.Group | null;
  /** The model. Null for a plain body. */
  readonly figure: Figure | null;
  /** The standing body box and the points of mass of the fighter at the build of the figure. */
  readonly built: { readonly box: WorldBox; readonly mass: number };
  /** The tone step that the body shows (`dullStep`). A new body has the full tones. */
  dull: number;
}

export interface View {
  /** Draws one frame from the state. `feel` gives the camera, the flash and the shake of each body. */
  draw(state: GameState, feel: Pick<Feel, 'camera' | 'body'>): void;
  /** Covers this size, in pixels of the style sheet. It also sets the size of the canvas, so measure the parent of the canvas. */
  resize(width: number, height: number): void;
  setBoxes(on: boolean): void;
  /** Changes the look at once. Only the smooth edges of a dot of 1 wait for the next load of the page. */
  setLook(look: ViewLook): void;
  /** The group of a fighter, at its `pos` plus the shake of a hit. It holds the model, or the greybox body. */
  fighterGroup(id: number): THREE.Group | undefined;
  /** True while a fighter of the last `draw` waits for its model. */
  loading(): boolean;
  readonly scene: THREE.Scene;
}

/** The settings that the view reads. The page gives the poses on twos to its pose clock. */
export type ViewLook = Pick<LookSettings, 'dot' | 'flashes'>;

export interface ViewOptions {
  readonly boxes: boolean;
  /** The look at the start. With none, it comes from the address and from `LOOK`. */
  readonly look?: ViewLook;
  /** Selects the pose of each body. The page notes each tick, because one frame can have more than one. With no clock, each tick has a new pose. */
  readonly poses?: Pick<PoseClock, 'shown'>;
  /** Loads the model of a row of the skins table. A test gives its own. */
  readonly load?: (skin: Skin) => Promise<LoadedModel>;
  /** Makes the pictures. A test has no graphics card and gives its own. */
  readonly renderer?: Pick<THREE.WebGLRenderer, 'render' | 'setSize'>;
}

function lines(points: number[], color: number): THREE.LineSegments {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
  return new THREE.LineSegments(geometry, new THREE.LineBasicMaterial({ color }));
}

/** The grey room of `greybox=1`. Its floor has the same bands as the stage. */
function buildRoom(ctx: StepContext): Room {
  const room = new THREE.Group();
  // The room draws before each other object, so the lines of the bands go over its floor.
  room.renderOrder = -1;
  const { lengthTmm, depthTmm } = ctx.content.rules.room;
  const length = lengthTmm * M;
  const depth = depthTmm * M;
  // In one large dot, the depth of the floor changes more than the height of a line over it. So the floor goes back by one dot of its slope.
  const under = { polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 };
  // The floor of the belt, with 4 m more on each side so the walls read as walls.
  const floors = planeBands(ctx, M).map(({ from, to }) => {
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(length, to - from), new THREE.MeshLambertMaterial({ color: COLORS.floor, ...under }));
    floor.rotation.x = -Math.PI / 2;
    floor.position.set(length / 2, 0, (from + to) / 2);
    room.add(floor);
    return floor;
  });
  // Deep enough for the camera that goes back in an air combo.
  const front = new THREE.Mesh(new THREE.PlaneGeometry(length + 24, 14), new THREE.MeshLambertMaterial({ color: 0x1a1d25, ...under }));
  front.rotation.x = -Math.PI / 2;
  // At the height of the floor and next to it. A step between the two shows a body that is in the floor.
  front.position.set(length / 2, 0, depth + 7);
  room.add(front);
  const wall = new THREE.Mesh(new THREE.PlaneGeometry(length + 16, 5), new THREE.MeshLambertMaterial({ color: COLORS.wall }));
  wall.position.set(length / 2, 2.5, -0.01);
  room.add(wall);
  for (const x of [0, length]) {
    const side = new THREE.Mesh(new THREE.BoxGeometry(0.12, 2.6, depth), new THREE.MeshLambertMaterial({ color: 0x343b49 }));
    side.position.set(x + (x === 0 ? -0.06 : 0.06), 1.3, depth / 2);
    room.add(side);
  }
  // A line for each metre along the stage, and a line for each half metre of depth.
  const metre: number[] = [];
  for (let x = 0; x <= length + 1e-6; x += 1) metre.push(x, 0.002, 0, x, 0.002, depth, x, 0, 0, x, 0.25, 0);
  room.add(lines(metre, COLORS.floorLine));
  const lanes: number[] = [];
  for (let z = 0; z <= depth + 1e-6; z += 0.5) lanes.push(0, 0.002, z, length, 0.002, z);
  room.add(lines(lanes, COLORS.depthLine));
  return {
    object: room,
    light(lit) {
      floors.forEach(({ material }, plane) => {
        const { r, g, b } = tonedColor(COLORS.floor, bandTone(plane, lit));
        material.color.setRGB(r, g, b, THREE.SRGBColorSpace);
      });
    },
  };
}

/** The lines of the bands. The graphics card draws a line with one pixel of the canvas, so each one is one dot thick at each distance. */
interface BandLines {
  readonly objects: readonly THREE.LineSegments[];
  /** Shows or hides all lines, and puts the two lines of the player at the edges of the band `lit`. */
  show(on: boolean, lit: number | null): void;
}

function buildBandLines(ctx: StepContext): BandLines {
  const length = ctx.content.rules.room.lengthTmm * M;
  /** Lines along the stage. They draw after the room and before the shadows, and they write no depth. So a shadow covers them. */
  const along = (name: string, places: readonly number[], color: number, renderOrder: number): THREE.LineSegments => {
    const object = lines(places.flatMap((z) => [0, 0.002, z, length, 0.002, z]), color);
    object.name = name;
    object.renderOrder = renderOrder;
    (object.material as THREE.LineBasicMaterial).depthWrite = false;
    return object;
  };
  const between = along('band lines', planeBands(ctx, M).slice(1).map(({ from }) => from), BAND_LINE_COLOR, -0.5);
  // The place of this object is the plane of the lit band.
  const half = (planeGap(ctx) / 2) * M;
  const edges = along('lit band lines', [-half, half], COLORS.player, -0.4);
  return {
    objects: [between, edges],
    show(on, lit) {
      between.visible = on;
      edges.visible = on && lit !== null;
      if (lit !== null) edges.position.z = planeZ(lit, ctx) * M;
    },
  };
}

/** The flat pattern of a hyper. It covers the picture behind each other object, while the room does not show. */
interface HyperBack {
  readonly object: THREE.Mesh;
  /** `hue` is the hue that the fighter shows. `center` is its place in the picture, from -1 to 1 on each axis. */
  show(kind: 'rays' | 'lines', tick: number, hue: number, facing: Facing, center: THREE.Vector3, aspect: number): void;
}

function createHyperBack(): HyperBack {
  const tones = PATTERN_TONES.map(() => new THREE.Vector3());
  const uniforms = {
    isRays: { value: true }, aspect: { value: 1 }, tick: { value: 0 }, facing: { value: 1 }, center: { value: new THREE.Vector2() },
    tones: { value: tones },
  };
  const material = new THREE.ShaderMaterial({ uniforms, ...HYPER_BACK_SHADERS, depthTest: false, depthWrite: false });
  const object = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material);
  object.name = 'hyper back';
  object.frustumCulled = false;
  object.renderOrder = -1;
  object.visible = false;
  let shownFor: number | null = null;
  return {
    object,
    show(kind, tick, hue, facing, center, aspect) {
      // The rays keep the place that the fighter has in the picture when the freeze starts. The camera still moves a little in the freeze,
      // and rays that go with it change a large part of the picture between light and dark (rule L17).
      const goesOn = object.visible && uniforms.isRays.value && kind === 'rays' && drawingTick(kind, tick) >= uniforms.tick.value;
      if (!goesOn) uniforms.center.value.set(center.x * aspect, center.y);
      object.visible = true;
      uniforms.isRays.value = kind === 'rays';
      uniforms.tick.value = drawingTick(kind, tick);
      uniforms.facing.value = facing;
      uniforms.aspect.value = aspect;
      if (hue === shownFor) return;
      shownFor = hue;
      patternTones(hue).forEach(({ r, g, b }, i) => tones[i]?.set(r, g, b));
    },
  };
}

/** The hue of the flat color of the dummy, in degrees. */
const DUMMY_HUE = new THREE.Color(COLORS.dummy).getHSL({ h: 0, s: 0, l: 0 }, THREE.SRGBColorSpace).h * 360;

// --- the props of a style. Proposal, not confirmed by Bruno. ---

/** The prop that a style holds in its hands, by style id. The core does not know the props. A style with no row holds nothing. */
export const STYLE_PROPS: Readonly<Partial<Record<string, 'pistols'>>> = { gunslinger: 'pistols' };

/** The name of each pistol in the scene. Its place is the point where the hand holds it, its x axis goes along the barrel, and y is up. */
export const PISTOL_NAME = 'pistol';

/**
 * A pistol of three boxes, in metres from its place: the middle and the size of each box. The barrel is 0.28 m long, which is larger than a
 * real one, so it is clear at the size of the game. The brass part shows where the hand is in a fast string.
 */
const PISTOL_BOXES = [
  { at: [0.15, 0.05, 0], size: [0.28, 0.055, 0.05], color: 0x8f9bb4 },
  { at: [-0.015, -0.03, 0], size: [0.06, 0.14, 0.05], color: 0x6a3a22 },
  { at: [0.02, 0.05, 0], size: [0.1, 0.085, 0.075], color: 0xffbe2e },
] as const;
/** The dark edge round a pistol: this wide in metres, which is about one dot of the picture, with the value of the other outlines. */
const PISTOL_EDGE = { wide: 0.012, color: 0x1c1826 } as const;
/** The place of a pistol is this far from its hand bone, in metres along the barrel. The hand bone is the wrist. */
const PISTOL_AT = 0.06;

/** The boxes of a pistol as one shape. Each box is `more` larger on each side. */
function pistolGeometry(more: number): THREE.BufferGeometry {
  const points: { readonly position: number[]; readonly normal: number[]; readonly color: number[] } = { position: [], normal: [], color: [] };
  for (const { at: [atX, atY, atZ], size: [x, y, z], color } of PISTOL_BOXES) {
    const box = new THREE.BoxGeometry(x + 2 * more, y + 2 * more, z + 2 * more).translate(atX, atY, atZ).toNonIndexed();
    const { r, g, b } = new THREE.Color(color);
    points.position.push(...box.getAttribute('position').array);
    points.normal.push(...box.getAttribute('normal').array);
    for (let i = 0; i < box.getAttribute('position').count; i++) points.color.push(r, g, b);
  }
  const geometry = new THREE.BufferGeometry();
  for (const [name, values] of Object.entries(points)) geometry.setAttribute(name, new THREE.Float32BufferAttribute(values, 3));
  return geometry;
}
/** All pistols share these two shapes and the paint of the edge, so nothing frees them. */
const PISTOL = {
  body: pistolGeometry(0), edge: pistolGeometry(PISTOL_EDGE.wide),
  edgePaint: new THREE.MeshBasicMaterial({ color: PISTOL_EDGE.color, side: THREE.BackSide }),
} as const;

/** Where the skin of a model has a bone in its rest pose. The bones move, and this does not change. */
interface RestBone {
  readonly bone: THREE.Bone;
  readonly at: THREE.Vector3;
  /** From the space of the skin to the space of the bone. */
  readonly inverse: THREE.Matrix4;
}

function restBone(skeleton: THREE.Skeleton, name: RegExp): RestBone | null {
  const i = skeleton.bones.findIndex((b) => name.test(b.name));
  const [bone, inverse] = [skeleton.bones[i], skeleton.boneInverses[i]];
  return bone && inverse ? { bone, inverse, at: new THREE.Vector3().setFromMatrixPosition(inverse.clone().invert()) } : null;
}

/**
 * Puts a pistol in each hand of a figure that has no parent yet. Each pistol is a child of its hand bone, so it follows the pose, the facing
 * and the size of the body. The barrel goes on along the line from the forearm bone to the hand bone, and the grip is on the side of the palm.
 * Null: the figure has no hand bones, so it holds nothing.
 */
function holdPistols(object: THREE.Object3D): Pick<Figure, 'setTint'> | null {
  const skins: THREE.SkinnedMesh[] = [];
  object.traverse((o) => {
    if (o instanceof THREE.SkinnedMesh) skins.push(o);
  });
  const skeleton = skins[0]?.skeleton;
  if (!skeleton) return null;
  const [low, high] = [restBone(skeleton, /Hips$/), restBone(skeleton, /Head$/)];
  const hands = (['Left', 'Right'] as const).flatMap((side) => {
    const [arm, hand] = [restBone(skeleton, new RegExp(`${side}ForeArm$`)), restBone(skeleton, new RegExp(`${side}Hand$`))];
    return arm && hand ? [{ arm, hand }] : [];
  });
  if (!low || !high || hands.length < 2) return null;
  object.updateMatrixWorld(true);
  const pistols = hands.map(({ arm, hand }) => {
    /** A way in the space of the skin, as a way in the space of the hand bone. */
    const inHand = (way: THREE.Vector3): THREE.Vector3 => way.transformDirection(hand.inverse);
    const along = inHand(hand.at.clone().sub(arm.at));
    // In the rest pose, the palms look to the floor. So the grip points down there, and the pistol is upright when the arm points forward.
    const side = along.clone().cross(inHand(high.at.clone().sub(low.at))).normalize();
    const pistol = new THREE.Group().add(new THREE.Mesh(PISTOL.edge, PISTOL.edgePaint));
    pistol.name = PISTOL_NAME;
    pistol.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(along, side.clone().cross(along), side));
    // The bones can be in centimetres. The pistol has its size in metres for each body.
    const size = 1 / hand.bone.getWorldScale(new THREE.Vector3()).x;
    pistol.scale.setScalar(size);
    pistol.position.copy(along).multiplyScalar(PISTOL_AT * size);
    hand.bone.add(pistol);
    return pistol;
  });
  // The two pistols share one paint. Its owner is in the figure, so a pistol gets duller with its body on another plane.
  const [first] = pistols;
  if (!first) return null;
  const { body, line, setTint } = bodyMaterials(first, { map: null }, 0xffffff);
  line.dispose();
  body.vertexColors = true;
  for (const pistol of pistols) pistol.add(new THREE.Mesh(PISTOL.body, body));
  return { setTint };
}

/** The figure with the prop of the style of its fighter, or the same figure when the style has none. */
function withProp(figure: Figure, f: FighterState, ctx: StepContext): Figure {
  const styleId = ctx.fighterById.get(f.fighterId)?.styleId ?? '';
  const pistols = STYLE_PROPS[styleId] === 'pistols' ? holdPistols(figure.object) : null;
  if (!pistols) return figure;
  return {
    ...figure,
    setTint(tint) {
      figure.setTint(tint);
      pistols.setTint(tint);
    },
  };
}

/**
 * The model of a fighter, in the size of its standing hurt box, also when it crouches or is in the air now. The dummy has one flat color.
 * A twin of the player shows its texture in the second color set (the look rule L13). With no texture, it keeps the flat color.
 */
function buildFigure(make: FigureMaker, f: FighterState, twin: boolean, ctx: StepContext): Figure {
  const box = standBox(f, ctx);
  const figure = make({
    body: BODIES[f.bodyType], width: (box.x1 - box.x0) * M, height: (box.y1 - box.y0) * M,
    ...(f.id === PLAYER ? {} : { color: COLORS.dummy }),
  });
  if (twin) wearColorSet(figure.object, TWIN_SET);
  return withProp(figure, f, ctx);
}

// Proposal, not confirmed by Bruno: the figure has the size of its body box at each step of the mass.
/** The scale of a figure: the standing body box of now, divided by the box that gave the figure its size (`buildFigure`). */
export const figureScale = (built: WorldBox, now: WorldBox): number => (now.x1 - now.x0) / (built.x1 - built.x0);

/**
 * The state in the space of the figure of `id`, which the view shows `scale` times as large. The places are divided by the scale, and the
 * fighter has its points of mass of the build. So a pose that reads the height over the floor or its own body box stays right.
 */
function inFigure(state: GameState, id: number, scale: number, builtMass: number): GameState {
  if (scale === 1) return state;
  return {
    ...state,
    fighters: state.fighters.map((f) => ({
      ...f, pos: { x: f.pos.x / scale, y: f.pos.y / scale, z: f.pos.z / scale }, ...(f.id === id ? { mass: builtMass } : {}),
    })),
  };
}

/** The shadow circle fits a body box of this width, in metres. A wider body gets a larger shadow. */
const SHADOW_BODY = 0.5;

/** The shadow of a fighter: one flat ellipse (the look rule L12). The grey room keeps its dark glass. */
function buildShadow(greybox: boolean): FighterView['shadow'] {
  const [radius, material] = greybox
    ? [0.34, new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.35 })] as const
    : [(SHADOW_BODY * SHADOW.wide) / 2, new THREE.MeshBasicMaterial({ color: SHADOW.color })] as const;
  // The shadows draw after the floor and its lines, and before the ring and the bodies. They write no depth, so no shadow cuts the ring.
  material.depthWrite = false;
  const shadow = new THREE.Mesh(new THREE.CircleGeometry(radius, 24), material);
  shadow.rotation.x = -Math.PI / 2;
  shadow.renderOrder = -0.3;
  return shadow;
}

/** The ring of the player: a circle with the radius 1. The graphics card draws a line with one pixel of the canvas, so it is one dot thick. */
function buildRing(): THREE.LineLoop {
  const around = Array.from({ length: 48 }, (_, i) => (i * Math.PI) / 24);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(around.flatMap((a) => [Math.cos(a), 0, Math.sin(a)]), 3));
  const ring = new THREE.LineLoop(geometry, new THREE.LineBasicMaterial({ color: COLORS.player, depthWrite: false }));
  ring.name = 'player ring';
  ring.renderOrder = -0.2;
  return ring;
}

/** Moves the tones of a body toward the shade color of the stage. The grey room has no stage tones, but its plain bodies get duller too. */
function showDull(view: FighterView, step: number): void {
  if (view.dull === step) return;
  view.dull = step;
  const part = dullPart(step);
  if (view.figure) dullTones(view.figure.object, part);
  for (const name of ['body', 'nose'] as const) {
    const { r, g, b } = dullColor(view.plain[name], CITY_TONES.shade, part);
    view[name].material.color.setRGB(r, g, b, THREE.SRGBColorSpace);
  }
}

/** The height of the name over a plain body, in metres. */
const LABEL_HEIGHT = 0.2;

function buildLabel(text: string): THREE.Sprite {
  const canvas = document.createElement('canvas');
  const font = 'bold 44px ui-monospace, Menlo, Consolas, monospace';
  const g = canvas.getContext('2d');
  if (!g) throw new Error('the browser gives no 2D canvas for the name of a fighter');
  g.font = font;
  canvas.width = Math.ceil(g.measureText(text).width) + 24;
  canvas.height = 64;
  // A new size clears the canvas and its settings.
  g.font = font;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.lineWidth = 8;
  g.strokeStyle = '#0c0e14';
  g.fillStyle = '#e8eaf0';
  g.strokeText(text, canvas.width / 2, canvas.height / 2);
  g.fillText(text, canvas.width / 2, canvas.height / 2);
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  const label = new THREE.Sprite(new THREE.SpriteMaterial({ map, depthTest: false }));
  label.scale.set((LABEL_HEIGHT * canvas.width) / canvas.height, LABEL_HEIGHT, 1);
  label.renderOrder = 11;
  return label;
}

/** Takes the picture of a fighter out of the scene. The model keeps its shared parts. */
function removeFighter(scene: THREE.Scene, view: FighterView): void {
  scene.remove(view.group, view.shadow);
  for (const { geometry } of [view.body, view.nose, view.shadow]) geometry.dispose();
  view.body.material.dispose();
  view.label?.material.map?.dispose();
  view.label?.material.dispose();
  view.holder?.traverse((o) => {
    if (o instanceof THREE.SkinnedMesh) o.skeleton.dispose();
    // The shapes of a pistol stay, because the next one uses them.
    if (o instanceof THREE.Mesh && o.geometry === PISTOL.body) (o.material as THREE.Material).dispose();
  });
}

function buildFighter(scene: THREE.Scene, f: FighterState, model: LoadedModel | null, twin: boolean, figure: Figure | null, shadow: FighterView['shadow'], ctx: StepContext): FighterView {
  const def = ctx.fighterById.get(f.fighterId);
  if (!def) throw new Error(`unknown fighter "${f.fighterId}"`);
  // The greybox view of the biped keeps its two colors.
  const color = new THREE.Color(def.bodyPlan === 'biped' && f.id !== PLAYER ? COLORS.dummy : PLAN_COLORS[def.bodyPlan]);
  if (def.bodyPlan !== 'biped' && f.id !== PLAYER) color.multiplyScalar(DUMMY_SHADE);
  const group = new THREE.Group();
  const body = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshLambertMaterial({ color }));
  const nose = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshLambertMaterial({ color: COLORS.nose }));
  const label = figure ? null : buildLabel(def.name);
  const holder = figure ? new THREE.Group().add(figure.object) : null;
  if (holder) group.add(holder);
  else group.add(body, nose);
  if (label) group.add(label);
  scene.add(group, shadow);
  const shownColor = ({ material }: FighterView['nose']): Rgb => material.color.getRGB({ r: 0, g: 0, b: 0 }, THREE.SRGBColorSpace);
  const plain = { body: shownColor(body), nose: shownColor(nose) };
  const built = { box: standBox(f, ctx), mass: f.mass };
  return { fighterId: f.fighterId, model, twin, group, label, body, nose, plain, shadow, holder, figure, built, dull: 0 };
}

const FOOT_BONE = /Foot$/;

/** Puts a flame under each foot of the drawn body, or under the box of a body with no feet. `fire` has one group for each foot. */
function placeFire(fire: THREE.Object3D, view: FighterView, tick: number, paint: FxPainter): void {
  const feet: THREE.Vector3[] = [];
  view.figure?.object.traverse((o) => {
    if (o instanceof THREE.Bone && FOOT_BONE.test(o.name)) feet.push(o.getWorldPosition(new THREE.Vector3()));
  });
  fire.children.forEach((flame, i) => {
    const foot = feet[i] ?? view.group.position.clone().add(new THREE.Vector3(i === 0 ? -0.12 : 0.12, 0.05, 0));
    flame.position.copy(foot).add(new THREE.Vector3(0, -0.06, 0));
    paint(flame, flameParts(tick, i));
  });
}

const HAND_BONES = [/LeftHand$/, /RightHand$/] as const;

/** Puts each glint of the start of a form on its hand of the drawn body. On a body with no hands, it keeps its place. */
function placeGlints(scene: THREE.Scene, id: number, { figure }: FighterView): void {
  for (const [hand, name] of HAND_BONES.entries()) {
    const glints = scene.children.filter((o) => o.name === glintName(id, hand));
    if (glints.length === 0) continue;
    const bones: THREE.Object3D[] = [];
    figure?.object.traverse((o) => {
      if (o instanceof THREE.Bone && name.test(o.name)) bones.push(o);
    });
    const at = bones[0]?.getWorldPosition(new THREE.Vector3());
    if (!at) continue;
    for (const glint of glints) {
      glint.position.z = at.z;
      glint.userData.effectAt = { x: at.x, y: at.y };
    }
  }
}

/** The 12 edges of a box, as line segment points. */
function boxEdges(b: WorldBox, out: number[]): void {
  const [x0, x1, y0, y1, z0, z1] = [b.x0 * M, b.x1 * M, b.y0 * M, b.y1 * M, b.z0 * M, b.z1 * M];
  const c = [[x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0], [x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]] as const;
  for (const [a, d] of [[0, 1], [1, 2], [2, 3], [3, 0], [4, 5], [5, 6], [6, 7], [7, 4], [0, 4], [1, 5], [2, 6], [3, 7]] as const) {
    out.push(...c[a], ...c[d]);
  }
}

/** A set of box outlines of one colour. The buffer grows when it must. */
class BoxLayer {
  readonly object: THREE.LineSegments;
  constructor(color: number) {
    this.object = new THREE.LineSegments(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ color, depthTest: false }));
    this.object.renderOrder = 10;
    this.object.frustumCulled = false;
  }
  set(boxes: readonly WorldBox[]): void {
    const points: number[] = [];
    for (const b of boxes) boxEdges(b, points);
    this.object.geometry.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
  }
}

function activeHitBoxes(f: FighterState, ctx: StepContext): WorldBox[] {
  const move = currentMove(f, ctx);
  if (!move || !f.move) return [];
  const frame = f.move.frame;
  return move.hits.filter((h) => frame >= h.fromFrame && frame <= h.toFrame).map((h) => hitBox(h.box, h, f.pos, f.facing, bodyScale(f, ctx), ctx));
}

export function createView(canvas: HTMLCanvasElement, ctx: StepContext, options: ViewOptions): View {
  const urlOptions = parseShellOptions(window.location.search);
  const { greybox } = urlOptions;
  let look: ViewLook = options.look ?? lookWith(LOOK, urlOptions);
  /** The size of the last `resize`. */
  let shownSize: { readonly width: number; readonly height: number } | null = null;
  // Smooth edges only for the smallest dot. Each larger dot has a hard edge. A canvas cannot change this later.
  const renderer = options.renderer ?? new THREE.WebGLRenderer({ canvas, antialias: look.dot === 1 });
  const scene = new THREE.Scene();
  // `effects.ts` draws in this scene, and it reads the setting here.
  scene.userData[LARGE_FLASHES] = look.flashes;
  scene.background = new THREE.Color(greybox ? 0x14161c : CITY_COLORS.skyHigh);
  setStageTones(greybox ? null : CITY_TONES);
  scene.add(new THREE.HemisphereLight(0xffffff, 0x30343f, 1.5));
  const sun = new THREE.DirectionalLight(0xffffff, 1.6);
  sun.position.set(-3, 8, 6);
  scene.add(sun);
  const camera = new THREE.PerspectiveCamera(CAMERA_FOV,16 / 9, 0.1, 200);
  const { lengthTmm, depthTmm } = ctx.content.rules.room;
  const room = greybox ? buildRoom(ctx) : buildStage(lengthTmm * M, depthTmm * M, planeBands(ctx, M));
  const bandLines = buildBandLines(ctx);
  /** The lit band of the last `draw`. Undefined: there was no `draw`. */
  let shownLit: number | null | undefined;
  const hyperBack = createHyperBack();
  const ring = buildRing();
  scene.add(room.object, hyperBack.object, ...bandLines.objects, ring);

  const fighters: FighterView[] = [];
  const layers = { hurt: new BoxLayer(COLORS.hurt), hit: new BoxLayer(COLORS.hit), push: new BoxLayer(COLORS.push) };
  let boxesOn = options.boxes;
  for (const layer of Object.values(layers)) scene.add(layer.object);

  const shotObjects = new Map<string, THREE.Object3D>();
  const beamObjects = new Map<number, THREE.Object3D>();
  const fires = new Map<number, THREE.Object3D>();
  const paint = createPainter();
  /** Child 0 turns with the path of the shot. Its meshes are the parts of the look, and they go to +x. */
  const makeShot = (): THREE.Object3D => new THREE.Group().add(new THREE.Group());
  /** One group for each foot. */
  const makeFire = (): THREE.Object3D => new THREE.Group().add(new THREE.Group(), new THREE.Group());

  /** Makes an object for each new id and removes the object of each id that is gone. */
  function sync<K, O extends THREE.Object3D>(meshes: Map<K, O>, ids: readonly K[], make: (id: K) => O): void {
    for (const id of ids) {
      if (!meshes.has(id)) {
        const mesh = make(id);
        meshes.set(id, mesh);
        scene.add(mesh);
      }
    }
    for (const [id, mesh] of meshes) {
      if (!ids.includes(id)) {
        scene.remove(mesh);
        meshes.delete(id);
      }
    }
  }

  const reportError = (text: string): void => {
    window.__fb?.errors.push(text);
  };
  const models = createModelStore(
    options.load ?? ((skin) => rigOf(skin).load()),
    (skin, e) => reportError(`the ${rigOf(skin).name} model did not load: ${errorText(e)}`),
  );

  function skinOfFighter({ fighterId }: FighterState): Skin | undefined {
    const def = ctx.fighterById.get(fighterId);
    return def && !greybox ? skinOf(def) : undefined;
  }

  function figureOf(f: FighterState, model: LoadedModel | null, twin: boolean): Figure | null {
    if (!model) return null;
    try {
      return buildFigure(model.make, f, twin, ctx);
    } catch (e) {
      reportError(`the model of "${f.fighterId}" did not start: ${errorText(e)}`);
      return null;
    }
  }

  /** The floor shows the band of the player. The lines hide with the room. */
  function drawBands(state: GameState): void {
    const lit = litBand(state, ctx);
    if (lit !== shownLit) room.light(lit);
    shownLit = lit;
    bandLines.show(room.object.visible, lit);
  }

  /** In a hyper, the pattern takes the place of the room. The camera must have its place of this frame. */
  function drawBack(state: GameState, pattern: HyperPattern): void {
    const f = pattern.kind === 'none' ? undefined : state.fighters[pattern.fighter];
    room.object.visible = f === undefined;
    if (!f || pattern.kind === 'none') {
      hyperBack.object.visible = false;
      return;
    }
    const box = hurtBox(f, ctx);
    camera.updateMatrixWorld();
    const center = new THREE.Vector3(f.pos.x * M, ((box.y0 + box.y1) / 2) * M, f.pos.z * M).project(camera);
    // The dummy shows one flat color, and a twin of the player shows the second color set.
    const hue = f.id === PLAYER ? shownHue(f.fighterId, 0) : fighters[f.id]?.twin ? shownHue(f.fighterId, TWIN_SET) : DUMMY_HUE;
    hyperBack.show(pattern.kind, pattern.tick, hue, f.facing, center, camera.aspect);
  }

  function draw(state: GameState, feel: Pick<Feel, 'camera' | 'body'>): void {
    models.use(state.fighters.flatMap((f) => skinOfFighter(f) ?? []));
    for (const f of state.fighters) {
      const skin = skinOfFighter(f);
      const model = skin ? models.get(skin) : null;
      const twin = f.id !== PLAYER && state.fighters[PLAYER]?.fighterId === f.fighterId;
      const old = fighters[f.id];
      if (old?.fighterId === f.fighterId && old.model === model && old.twin === twin) continue;
      if (old) removeFighter(scene, old);
      fighters[f.id] = buildFighter(scene, f, model, twin, figureOf(f, model, twin), buildShadow(greybox), ctx);
    }
    const hurt: WorldBox[] = [];
    const hit: WorldBox[] = [];
    const push: WorldBox[] = [];
    const player = state.fighters[PLAYER];
    ring.visible = false;
    for (const f of state.fighters) {
      const view = fighters[f.id];
      if (!view) continue;
      // A grab can hide its target for the hold. Then the fighter has no box, and only the body of the attacker shows it.
      const shown = hasBody(f, ctx);
      view.group.visible = shown;
      view.shadow.visible = shown;
      const box = hurtBox(f, ctx);
      const w =(box.x1 - box.x0) * M;
      const h = (box.y1 - box.y0) * M;
      const d = (box.z1 - box.z0) * M;
      const lying = f.status === 'knockdown';
      showDull(view, player ? dullStep(f.pos.z, player.pos.z, ctx) : 0);
      // The shake moves the picture of the body only. The boxes and the shadow stay at the core position.
      const { flash, shakeX, size = 1 } = feel.body(f.id);
      const tint = flash ? FLASHES[flash] : null;
      view.figure?.setTint(tint);
      view.body.material.emissive.set(tint?.color ?? 0x000000).multiplyScalar(tint?.amount ?? 0);
      view.group.position.set(f.pos.x * M + shakeX, f.pos.y * M, f.pos.z * M);
      // A new step of the mass shows as a growth or as a loss. The boxes and the shadow have the new size at once.
      view.group.scale.setScalar(size);
      const scale = figureScale(view.built.box, standBox(f, ctx));
      // The model faces +x. The left facing is its mirror picture, as the boxes of the core are.
      view.holder?.scale.set(f.facing * scale, scale, scale);
      // The place above is of this tick. The pose can be of the tick before (the look rule L21).
      const posed = inFigure(options.poses?.shown(state, f.id) ?? state, f.id, scale * size, view.built.mass);
      view.figure?.show(posed.fighters[f.id] ?? f, ctx, posed, scale * size);
      // A plain body on the floor shows as a low, long box: its long side lies, and its short side is lower.
      const bodyW = lying ? Math.max(w, h) : w;
      const bodyH = lying ? Math.min(w, h) * 0.6 : h;
      view.body.scale.set(bodyW, bodyH, d);
      view.body.position.set(0, bodyH / 2, 0);
      view.nose.scale.set(0.16, 0.12, 0.2);
      view.nose.position.set(f.facing * (w / 2 + 0.08), h * 0.86, 0);
      view.nose.visible = !lying;
      view.label?.position.set(0, bodyH + LABEL_HEIGHT, 0);
      view.shadow.position.set(f.pos.x * M, 0.004, f.pos.z * M);
      const shrink = 1 / (1 + f.pos.y * M);
      // The size comes from the width of the body only. The depth of a box is a rule of the hits.
      const deep = Math.min(w, SHADOW.deepest / SHADOW.wide);
      view.shadow.scale.set((shrink * w) / SHADOW_BODY, (shrink * deep) / SHADOW_BODY, 1);
      if (f.id === PLAYER) {
        const wide = view.shadow.geometry.parameters.radius * RING_WIDE;
        ring.visible = shown;
        ring.position.copy(view.shadow.position);
        ring.scale.set(view.shadow.scale.x * wide, 1, view.shadow.scale.y * wide);
      }
      if (shown) hurt.push(box);
      hit.push(...activeHitBoxes(f, ctx));
      if (shown && f.grounded) push.push(pushBox(f, ctx));
    }

    // A new game can use an old id again, so the key also has the move.
    const shotKey = (p: ProjectileState): string => `${p.id} ${p.moveId}`;
    const shots = new Map(state.projectiles.map((p) => [shotKey(p), p] as const));
    sync(shotObjects, [...shots.keys()], makeShot);
    for (const p of state.projectiles) {
      const move = ctx.moveById.get(p.moveId);
      const shot = shotObjects.get(shotKey(p));
      shot?.position.set(p.pos.x * M, p.pos.y * M, p.pos.z * M);
      // The shot points along its path. The mirror comes after the turn, as for a fighter.
      if (shot && move) shot.scale.x = p.facing;
      const path = shot?.children[0];
      path?.rotation.set(0, 0, move ? shotAngle(move) : 0);
      if (path) paint(path, shotParts(shotLook(p.moveId), p.ticksLeft));
      if (move?.projectile) hit.push(hitBox(move.projectile.hit.box, move.projectile.hit, p.pos, p.facing, 1000, ctx));
    }
    // The feet of a fighter in flight burn. The fire is a picture of the state, as a beam is.
    const flying = state.fighters.filter((f) => flightOf(f, ctx) && hasBody(f, ctx));
    sync(fires, flying.map((f) => f.id), makeFire);
    for (const f of flying) {
      const view = fighters[f.id];
      const fire = fires.get(f.id);
      if (view && fire) placeFire(fire, view, state.tick, paint);
    }

    sync(beamObjects, state.beams.map((b) => b.id), () => new THREE.Group());
    for (const b of state.beams) {
      const owner = state.fighters[b.owner];
      const move = ctx.moveById.get(b.moveId);
      const beam = beamObjects.get(b.id);
      if (!owner || !move?.beam || !beam) continue;
      const box = placeBox(move.beam.box, owner.pos, owner.facing, bodyScale(owner, ctx), ctx);
      beam.visible = fighters[owner.id]?.figure?.drawsBeam !== true;
      const start = owner.facing === 1 ? box.x0 : box.x1;
      // No body is outside the room, so the picture of the beam stops at the wall. The hit box does not change.
      const end = owner.facing === 1 ? Math.min(box.x1, ctx.content.rules.room.lengthTmm) : Math.max(box.x0, 0);
      beam.position.set(start * M, ((box.y0 + box.y1) / 2) * M, owner.pos.z * M);
      beam.scale.x = owner.facing;
      paint(beam, beamParts(beamLook(b.moveId), {
        length: (end - start) * owner.facing * M, height: (box.y1 - box.y0) * M, body: (owner.pos.x - start) * owner.facing * M, life: move.active,
      }, b.ticksLeft), -beam.position.z);
      hit.push(hitBox(move.beam.box, move.beam.hit, owner.pos, owner.facing, bodyScale(owner, ctx), ctx));
    }

    // The burst at the start of a beam is in the scene before this draw. `effects.ts` ends it with its beam.
    for (const f of state.fighters) {
      const drawsBeam = fighters[f.id]?.figure?.drawsBeam === true;
      for (const o of scene.children) if (o.name === beamBurstName(f.id)) o.visible = !drawsBeam;
      const view = fighters[f.id];
      if (view) placeGlints(scene, f.id, view);
    }

    for (const layer of Object.values(layers)) layer.object.visible = boxesOn;
    if (boxesOn) {
      layers.hurt.set(hurt);
      layers.hit.set(hit);
      layers.push.set(push);
    }

    // The camera stays at the side, a little above the floor. `feel.ts` moves it one time for each tick.
    const { eye, look: aim, along = { x: 0, y: 0 } } = feel.camera();
    camera.position.set(eye.x, eye.y, eye.z);
    camera.lookAt(aim.x, aim.y, aim.z);
    for (const o of scene.children) {
      const at = o.userData.effectAt as { x: number; y: number } | undefined;
      if (at) Object.assign(o.position, { x: at.x + along.x, y: at.y + along.y });
      // The ring of a freeze keeps its way from the camera, which never turns. So it stands still in the picture, on its rays.
      if (o.name !== FREEZE_RING_NAME) continue;
      o.userData.fromCamera ??= o.position.clone().sub(camera.position);
      o.position.copy(camera.position).add(o.userData.fromCamera as THREE.Vector3);
    }
    // These places are new in each draw.
    for (const o of [...shotObjects.values(), ...beamObjects.values()]) o.position.add(new THREE.Vector3(along.x, along.y, 0));
    drawBack(state, hyperPattern(state, ctx, look.flashes));
    drawBands(state);
    renderer.render(scene, camera);
  }

  function resize(width: number, height: number): void {
    shownSize = { width, height };
    // The canvas has one pixel for each dot, and the browser shows it larger with hard edges.
    const ratio = window.devicePixelRatio;
    const { columns, rows, pixels } = dotGrid(width * ratio, height * ratio, look.dot);
    renderer.setSize(columns, rows, false);
    setOutlineLines(rows);
    // The minimum closes the gap at the edge of a page whose size is not a whole number.
    Object.assign(canvas.style, {
      width: `${(columns * pixels) / ratio}px`, height: `${(rows * pixels) / ratio}px`,
      minWidth: '100%', minHeight: '100%', imageRendering: 'pixelated',
    });
    camera.aspect = columns / rows;
    camera.updateProjectionMatrix();
  }

  return {
    draw,
    resize,
    setLook(next) {
      const newDot = next.dot !== look.dot;
      look = next;
      scene.userData[LARGE_FLASHES] = next.flashes;
      if (newDot && shownSize) resize(shownSize.width, shownSize.height);
    },
    setBoxes(on) {
      boxesOn = on;
    },
    fighterGroup: (id) => fighters[id]?.group,
    loading: models.loading,
    scene,
  };
}
