// The 3D view of the training room: a greybox room, the fighters, the boxes of the rules, projectiles and beams.
// It reads the core state and never writes it. The body plan and the species of a fighter select
// its model (`rig/skins.ts`). `draw` starts the load of a model that a fighter of the state needs. Until the model is there,
// the fighter is a plain body: a box of the size of its body box, with its name over it.
// A fighter whose model does not load stays a plain body. With `greybox=1`, no model loads.

import * as THREE from 'three';
import {
  bodyScale, currentMove, flightOf, hasBody, hitBox, hurtBox, placeBox, PLAYER, pushBox,
  type FighterState, type GameState, type ProjectileState, type StepContext, type WorldBox,
} from '../core/index.ts';
import type { BodyPlan } from '../content/schema.ts';
import { shotAngle, shotLook, type ShotLook } from './anim/shot-looks.ts';
import { flameGeometry } from './effects.ts';
import { CAMERA_FOV, type Feel, type Flash } from './feel.ts';
import { parseShellOptions } from './hook.ts';
import { dotGrid } from './look/settings.ts';
import { createModelStore } from './rig/model-store.ts';
import { rigOf, type Figure, type FigureMaker, type LoadedModel } from './rig/registry.ts';
import { BODIES } from './rig/skeleton.ts';
import { skinOf, type Skin } from './rig/skins.ts';
import { setOutlineLines, wearColorSet, type Tint } from './rig/toon.ts';

/** Core lengths are tenths of a millimetre. The view uses metres. */
const M = 1 / 10000;

const errorText = (e: unknown): string => (e instanceof Error ? e.message : String(e));

const COLORS = {
  floor: 0x2a2f3a, floorLine: 0x4a5264, depthLine: 0x39404e, wall: 0x1f232c,
  player: 0xe8842c, dummy: 0x8a93a6, nose: 0xf4f1e8,
  hurt: 0x39d98a, hit: 0xff4d4d, push: 0x4d9bff, beam: 0xfff0a8,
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
  readonly nose: THREE.Mesh;
  readonly shadow: THREE.Mesh;
  /** Holds the model. Its x scale is the facing. Null for a plain body. */
  readonly holder: THREE.Group | null;
  /** The model. Null for a plain body. */
  readonly figure: Figure | null;
}

export interface View {
  /** Draws one frame from the state. `feel` gives the camera, the flash and the shake of each body. */
  draw(state: GameState, feel: Pick<Feel, 'camera' | 'body'>): void;
  /** Covers this size, in pixels of the style sheet. It also sets the size of the canvas, so measure the parent of the canvas. */
  resize(width: number, height: number): void;
  setBoxes(on: boolean): void;
  /** The group of a fighter, at its `pos` plus the shake of a hit. It holds the model, or the greybox body. */
  fighterGroup(id: number): THREE.Group | undefined;
  /** True while a fighter of the last `draw` waits for its model. */
  loading(): boolean;
  readonly scene: THREE.Scene;
}

export interface ViewOptions {
  readonly boxes: boolean;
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

function buildRoom(scene: THREE.Scene, ctx: StepContext): void {
  const { lengthTmm, depthTmm } = ctx.content.rules.room;
  const length = lengthTmm * M;
  const depth = depthTmm * M;
  // In one large dot, the depth of the floor changes more than the height of a line over it. So the floor goes back by one dot of its slope.
  const under = { polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 };
  // The floor of the belt, with 4 m more on each side so the walls read as walls.
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(length, depth), new THREE.MeshLambertMaterial({ color: COLORS.floor, ...under }));
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(length / 2, 0, depth / 2);
  scene.add(floor);
  // Deep enough for the camera that goes back in an air combo.
  const front = new THREE.Mesh(new THREE.PlaneGeometry(length + 24, 14), new THREE.MeshLambertMaterial({ color: 0x1a1d25, ...under }));
  front.rotation.x = -Math.PI / 2;
  // At the height of the floor and next to it. A step between the two shows a body that is in the floor.
  front.position.set(length / 2, 0, depth + 7);
  scene.add(front);
  const wall = new THREE.Mesh(new THREE.PlaneGeometry(length + 16, 5), new THREE.MeshLambertMaterial({ color: COLORS.wall }));
  wall.position.set(length / 2, 2.5, -0.01);
  scene.add(wall);
  for (const x of [0, length]) {
    const side = new THREE.Mesh(new THREE.BoxGeometry(0.12, 2.6, depth), new THREE.MeshLambertMaterial({ color: 0x343b49 }));
    side.position.set(x + (x === 0 ? -0.06 : 0.06), 1.3, depth / 2);
    scene.add(side);
  }
  // A line for each metre along the stage, and a line for each half metre of depth.
  const metre: number[] = [];
  for (let x = 0; x <= length + 1e-6; x += 1) metre.push(x, 0.002, 0, x, 0.002, depth, x, 0, 0, x, 0.25, 0);
  scene.add(lines(metre, COLORS.floorLine));
  const lanes: number[] = [];
  for (let z = 0; z <= depth + 1e-6; z += 0.5) lanes.push(0, 0.002, z, length, 0.002, z);
  scene.add(lines(lanes, COLORS.depthLine));
}

/** The color set of a twin of the player: an index of `COLOR_SETS` in `rig/palette.ts`. */
const TWIN_SET = 1;

/**
 * The model of a fighter, in the size of its standing hurt box. The dummy has one flat color.
 * A twin of the player shows its texture in the second color set (the look rule L13). With no texture, it keeps the flat color.
 */
function buildFigure(make: FigureMaker, f: FighterState, twin: boolean, ctx: StepContext): Figure {
  const box = hurtBox({ ...f, grounded: true }, ctx);
  const figure = make({
    body: BODIES[f.bodyType], width: (box.x1 - box.x0) * M, height: (box.y1 - box.y0) * M,
    ...(f.id === PLAYER ? {} : { color: COLORS.dummy }),
  });
  if (twin) wearColorSet(figure.object, TWIN_SET);
  return figure;
}

/** The shadow circle fits a body box of this width and depth, in metres. A larger body gets a larger shadow. */
const SHADOW_BODY = 0.5;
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
  });
}

function buildFighter(scene: THREE.Scene, f: FighterState, model: LoadedModel | null, twin: boolean, figure: Figure | null, ctx: StepContext): FighterView {
  const def = ctx.fighterById.get(f.fighterId);
  if (!def) throw new Error(`unknown fighter "${f.fighterId}"`);
  // The greybox view of the biped keeps its two colors.
  const color = new THREE.Color(def.bodyPlan === 'biped' && f.id !== PLAYER ? COLORS.dummy : PLAN_COLORS[def.bodyPlan]);
  if (def.bodyPlan !== 'biped' && f.id !== PLAYER) color.multiplyScalar(DUMMY_SHADE);
  const group = new THREE.Group();
  const body = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshLambertMaterial({ color }));
  const nose = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshLambertMaterial({ color: COLORS.nose }));
  const shadow = new THREE.Mesh(new THREE.CircleGeometry(0.34, 24), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.35 }));
  shadow.rotation.x = -Math.PI / 2;
  const label = figure ? null : buildLabel(def.name);
  const holder = figure ? new THREE.Group().add(figure.object) : null;
  if (holder) group.add(holder);
  else group.add(body, nose);
  if (label) group.add(label);
  scene.add(group, shadow);
  return { fighterId: f.fighterId, model, twin, group, label, body, nose, shadow, holder, figure };
}

/** The stones of a wave: [along the path, height, width, lean]. The highest one is near the front. */
const STONES = [[-0.5, 0.35, 0.16, 0.1], [-0.28, 0.6, 0.2, -0.1], [-0.05, 0.8, 0.22, -0.2], [0.2, 1, 0.25, -0.35], [0.42, 0.55, 0.18, -0.6]] as const;
const STONE_NAME = 'stone';

/**
 * Makes the picture of a shot from its look. Its child 0 turns with the path, and the shot goes to +x.
 * All shots of one look share the geometry and the materials.
 */
function shotMaker(): (look: ShotLook) => THREE.Object3D {
  const ball = new THREE.SphereGeometry(0.5, 16, 12);
  const sharp = new THREE.OctahedronGeometry(0.5);
  const stone = new THREE.ConeGeometry(0.5, 1, 5).translate(0, 0.5, 0);
  /** Four corners: the crack ends in a point at the front and at the back. */
  const crack = new THREE.CircleGeometry(0.5, 4).rotateX(-Math.PI / 2);
  const materials = new Map<string, THREE.Material>();
  const material = (key: string, make: () => THREE.Material): THREE.Material => {
    const found = materials.get(key) ?? make();
    materials.set(key, found);
    return found;
  };
  const flat = (color: number): THREE.Material => material(`flat ${color}`, () => new THREE.MeshBasicMaterial({ color }));
  /** Only the far side of the hull shows, so it is an outline round the dark body. */
  const outline = (color: number): THREE.Material => material(`outline ${color}`, () => new THREE.MeshBasicMaterial({ color, side: THREE.BackSide }));
  const glow = (color: number): THREE.Material =>
    material(`glow ${color}`, () => new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.5, depthWrite: false }));
  const rock = (color: number): THREE.Material => material(`rock ${color}`, () => new THREE.MeshLambertMaterial({ color, flatShading: true }));
  const mesh = (geometry: THREE.BufferGeometry, m: THREE.Material, x: number, y: number, z: number): THREE.Mesh => {
    const made = new THREE.Mesh(geometry, m);
    made.scale.set(x, y, z);
    return made;
  };

  function parts({ shape, color, edge, length, height }: ShotLook): THREE.Object3D[] {
    switch (shape) {
      case 'ball': return [mesh(ball, flat(color), length, height, height)];
      case 'dart': return [mesh(sharp, flat(color), length, height, height), mesh(sharp, outline(edge), length + 0.12, height + 0.06, height + 0.06)];
      case 'bolt': {
        const tail = mesh(sharp, glow(edge), length * 1.5, height * 0.7, height * 0.7);
        tail.position.x = -length * 0.45;
        return [mesh(sharp, flat(color), length, height, height), mesh(ball, glow(edge), length * 1.05, height * 1.9, height * 1.9), tail];
      }
      case 'wave': {
        const floor = mesh(crack, flat(edge), length * 1.9, 1, 0.42);
        floor.position.set(-length * 0.3, 0.006, 0);
        const stones = STONES.map(([x, h, w, lean], i) => {
          const s = mesh(stone, rock(color), w, h * height, w);
          s.name = STONE_NAME;
          s.position.set(x * length, 0, i % 2 === 0 ? 0.08 : -0.08);
          s.rotation.z = lean;
          s.userData.height = h * height;
          return s;
        });
        return [floor, ...stones];
      }
    }
  }
  return (look) => new THREE.Group().add(new THREE.Group().add(...parts(look)));
}

/** The stones of a wave go up and down one after the other. The time is the life of the shot, so a pause holds the picture. */
function moveStones(shot: THREE.Object3D | undefined, ticksLeft: number): void {
  shot?.children[0]?.children.filter((o) => o.name === STONE_NAME).forEach((o, i) => {
    o.scale.y = Number(o.userData.height) * (0.8 + 0.2 * Math.sin(ticksLeft * 0.8 + i * 1.9));
  });
}

/** Two flames, one for each foot. Each one has a light core. */
function fireMaker(): () => THREE.Object3D {
  const geometry = flameGeometry();
  const outer = new THREE.MeshBasicMaterial({ color: 0xff8a2a, transparent: true, opacity: 0.85, depthWrite: false, side: THREE.DoubleSide });
  const core = new THREE.MeshBasicMaterial({ color: 0xfff0a8, depthWrite: false, side: THREE.DoubleSide, transparent: true });
  const flame = (): THREE.Group => {
    const light = new THREE.Mesh(geometry, core);
    light.scale.set(0.5, 0.55, 1);
    light.position.z = 0.01;
    return new THREE.Group().add(new THREE.Mesh(geometry, outer), light);
  };
  return () => new THREE.Group().add(flame(), flame());
}

const FOOT_BONE = /Foot$/;

/** Puts the flames under the feet of the drawn body, or under the box of a body with no feet. The flicker comes from the tick. */
function placeFire(fire: THREE.Object3D, view: FighterView, tick: number): void {
  const feet: THREE.Vector3[] = [];
  view.figure?.object.traverse((o) => {
    if (o instanceof THREE.Bone && FOOT_BONE.test(o.name)) feet.push(o.getWorldPosition(new THREE.Vector3()));
  });
  fire.children.forEach((flame, i) => {
    const foot = feet[i] ?? view.group.position.clone().add(new THREE.Vector3(i === 0 ? -0.12 : 0.12, 0.05, 0));
    flame.position.copy(foot).add(new THREE.Vector3(0, -0.06, 0.04));
    const flicker = 0.85 + 0.15 * Math.sin(tick * 1.7 + i * 2.1);
    flame.scale.set(0.15 * (1.9 - flicker), 0.42 * flicker, 1);
  });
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
  return move.hits.filter((h) => frame >= h.fromFrame && frame <= h.toFrame).map((h) => hitBox(h.box, h, f.pos, f.facing, bodyScale(f, ctx)));
}

export function createView(canvas: HTMLCanvasElement, ctx: StepContext, options: ViewOptions): View {
  const { greybox, dot } = parseShellOptions(window.location.search);
  // Smooth edges only for the smallest dot. Each larger dot has a hard edge.
  const renderer = options.renderer ?? new THREE.WebGLRenderer({ canvas, antialias: dot === 1 });
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x14161c);
  scene.add(new THREE.HemisphereLight(0xffffff, 0x30343f, 1.5));
  const sun = new THREE.DirectionalLight(0xffffff, 1.6);
  sun.position.set(-3, 8, 6);
  scene.add(sun);
  const camera = new THREE.PerspectiveCamera(CAMERA_FOV,16 / 9, 0.1, 200);
  buildRoom(scene, ctx);

  const fighters: FighterView[] = [];
  const layers = { hurt: new BoxLayer(COLORS.hurt), hit: new BoxLayer(COLORS.hit), push: new BoxLayer(COLORS.push) };
  let boxesOn = options.boxes;
  for (const layer of Object.values(layers)) scene.add(layer.object);

  const shotObjects = new Map<string, THREE.Object3D>();
  const beamMeshes = new Map<number, THREE.Mesh>();
  const fires = new Map<number, THREE.Object3D>();
  const makeShot = shotMaker();
  const makeFire = fireMaker();
  const beamMaterial = new THREE.MeshBasicMaterial({ color: COLORS.beam, transparent: true, opacity: 0.85 });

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

  function draw(state: GameState, feel: Pick<Feel, 'camera' | 'body'>): void {
    models.use(state.fighters.flatMap((f) => skinOfFighter(f) ?? []));
    for (const f of state.fighters) {
      const skin = skinOfFighter(f);
      const model = skin ? models.get(skin) : null;
      const twin = f.id !== PLAYER && state.fighters[PLAYER]?.fighterId === f.fighterId;
      const old = fighters[f.id];
      if (old?.fighterId === f.fighterId && old.model === model && old.twin === twin) continue;
      if (old) removeFighter(scene, old);
      fighters[f.id] = buildFighter(scene, f, model, twin, figureOf(f, model, twin), ctx);
    }
    const hurt: WorldBox[] = [];
    const hit: WorldBox[] = [];
    const push: WorldBox[] = [];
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
      // The shake moves the picture of the body only. The boxes and the shadow stay at the core position.
      const { flash, shakeX } = feel.body(f.id);
      const tint = flash ? FLASHES[flash] : null;
      view.figure?.setTint(tint);
      view.body.material.emissive.set(tint?.color ?? 0x000000).multiplyScalar(tint?.amount ?? 0);
      view.group.position.set(f.pos.x * M + shakeX, f.pos.y * M, f.pos.z * M);
      // The model faces +x. The left facing is its mirror picture, as the boxes of the core are.
      view.holder?.scale.set(f.facing, 1, 1);
      view.figure?.show(f, ctx, state);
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
      view.shadow.scale.set((shrink * w) / SHADOW_BODY, (shrink * d) / SHADOW_BODY, 1);
      if (shown) hurt.push(box);
      hit.push(...activeHitBoxes(f, ctx));
      if (shown && f.grounded) push.push(pushBox(f, ctx));
    }

    // A new game can use an old id again, so the key also has the move.
    const shotKey = (p: ProjectileState): string => `${p.id} ${p.moveId}`;
    const shots = new Map(state.projectiles.map((p) => [shotKey(p), p] as const));
    sync(shotObjects, [...shots.keys()], (key) => makeShot(shotLook(shots.get(key)?.moveId ?? '')));
    for (const p of state.projectiles) {
      const move = ctx.moveById.get(p.moveId);
      const shot = shotObjects.get(shotKey(p));
      shot?.position.set(p.pos.x * M, p.pos.y * M, p.pos.z * M);
      // The shot points along its path. The mirror comes after the turn, as for a fighter.
      if (shot && move) shot.scale.x = p.facing;
      shot?.children[0]?.rotation.set(0, 0, move ? shotAngle(move) : 0);
      moveStones(shot, p.ticksLeft);
      if (move?.projectile) hit.push(hitBox(move.projectile.hit.box, move.projectile.hit, p.pos, p.facing, 1000));
    }
    // The feet of a fighter in flight burn. The fire is a picture of the state, as a beam is.
    const flying = state.fighters.filter((f) => flightOf(f, ctx) && hasBody(f, ctx));
    sync(fires, flying.map((f) => f.id), makeFire);
    for (const f of flying) {
      const view = fighters[f.id];
      const fire = fires.get(f.id);
      if (view && fire) placeFire(fire, view, state.tick);
    }

    sync(beamMeshes, state.beams.map((b) => b.id), () => new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), beamMaterial));
    for (const b of state.beams) {
      const owner = state.fighters[b.owner];
      const move = ctx.moveById.get(b.moveId);
      const mesh = beamMeshes.get(b.id);
      if (!owner || !move?.beam || !mesh) continue;
      const box = placeBox(move.beam.box, owner.pos, owner.facing, bodyScale(owner, ctx));
      mesh.visible = fighters[owner.id]?.figure?.drawsBeam !== true;
      mesh.scale.set((box.x1 - box.x0) * M, (box.y1 - box.y0) * M * 0.6, 0.3);
      mesh.position.set(((box.x0 + box.x1) / 2) * M, ((box.y0 + box.y1) / 2) * M, owner.pos.z * M);
      hit.push(hitBox(move.beam.box, move.beam.hit, owner.pos, owner.facing, bodyScale(owner, ctx)));
    }

    for (const layer of Object.values(layers)) layer.object.visible = boxesOn;
    if (boxesOn) {
      layers.hurt.set(hurt);
      layers.hit.set(hit);
      layers.push.set(push);
    }

    // The camera stays at the side, a little above the floor. `feel.ts` moves it one time for each tick.
    const { eye, look } = feel.camera();
    camera.position.set(eye.x, eye.y, eye.z);
    camera.lookAt(look.x, look.y, look.z);
    renderer.render(scene, camera);
  }

  return {
    draw,
    resize(width, height) {
      // The canvas has one pixel for each dot, and the browser shows it larger with hard edges.
      const ratio = window.devicePixelRatio;
      const { columns, rows, pixels } = dotGrid(width * ratio, height * ratio, dot);
      renderer.setSize(columns, rows, false);
      setOutlineLines(rows);
      // The minimum closes the gap at the edge of a page whose size is not a whole number.
      Object.assign(canvas.style, {
        width: `${(columns * pixels) / ratio}px`, height: `${(rows * pixels) / ratio}px`,
        minWidth: '100%', minHeight: '100%', imageRendering: 'pixelated',
      });
      camera.aspect = columns / rows;
      camera.updateProjectionMatrix();
    },
    setBoxes(on) {
      boxesOn = on;
    },
    fighterGroup: (id) => fighters[id]?.group,
    loading: models.loading,
    scene,
  };
}
