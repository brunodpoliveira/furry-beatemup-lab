// The 3D view of the training room: a greybox room, the fighters, the boxes of the rules, projectiles and beams.
// It reads the core state and never writes it. The fighters are the fox model of the lab.
// With `greybox=1`, or when the model does not load, they are plain boxes.

import * as THREE from 'three';
import {
  bodyScale, currentMove, hurtBox, placeBox, PLAYER, pushBox,
  type FighterState, type GameState, type StepContext, type WorldBox,
} from '../core/index.ts';
import { poseOf } from './anim/animate.ts';
import { CAMERA_FOV, type Feel, type Flash } from './feel.ts';
import { parseShellOptions } from './hook.ts';
import { loadFighterModel, type FighterModel, type FighterModelSource } from './rig/model.ts';
import { BODIES } from './rig/skeleton.ts';
import type { Tint } from './rig/toon.ts';

/** Core lengths are tenths of a millimetre. The view uses metres. */
const M = 1 / 10000;

const MODEL_URL = new URL('../../art/model3d/fox_rigged.glb', import.meta.url).href;

function modelError(e: unknown): string {
  return `the fox model did not load: ${e instanceof Error ? e.message : String(e)}`;
}

async function loadModel(): Promise<FighterModelSource | string | null> {
  if (parseShellOptions(window.location.search).greybox) return null;
  return loadFighterModel(MODEL_URL).catch(modelError);
}

/**
 * The model, or the error text, or null for the greybox view.
 * This module waits for the file. Thus `main.ts` starts the game, and sets `ready`, only after the model is here.
 */
const model = await loadModel();

const COLORS = {
  floor: 0x2a2f3a, floorLine: 0x4a5264, depthLine: 0x39404e, wall: 0x1f232c,
  player: 0xe8842c, dummy: 0x8a93a6, nose: 0xf4f1e8,
  hurt: 0x39d98a, hit: 0xff4d4d, push: 0x4d9bff, projectile: 0xffc247, beam: 0xfff0a8,
};

/** The color of the body that takes a hit. */
const FLASHES: Readonly<Record<Flash, Tint>> = {
  hit: { color: 0xffffff, amount: 0.92 },
  guard: { color: 0x6f9fd8, amount: 0.55 },
};

interface FighterView {
  readonly group: THREE.Group;
  readonly body: THREE.Mesh<THREE.BoxGeometry, THREE.MeshLambertMaterial>;
  readonly nose: THREE.Mesh;
  readonly shadow: THREE.Mesh;
  /** Holds the fox model. Its x scale is the facing. Null in the greybox view. */
  readonly figure: THREE.Group | null;
  /** Sets the pose of the fox model. Null in the greybox view. */
  readonly pose: FighterModel['pose'] | null;
  /** Sets the flash of the fox model. Null in the greybox view. */
  readonly setTint: FighterModel['setTint'] | null;
}

type Figure = Pick<FighterView, 'figure' | 'pose' | 'setTint'>;

export interface View {
  /** Draws one frame from the state. `feel` gives the camera, the flash and the shake of each body. */
  draw(state: GameState, feel: Pick<Feel, 'camera' | 'body'>): void;
  resize(width: number, height: number): void;
  setBoxes(on: boolean): void;
  /** The group of a fighter, at its `pos` plus the shake of a hit. It holds the model, or the greybox body. */
  fighterGroup(id: number): THREE.Group | undefined;
  readonly scene: THREE.Scene;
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
  // The floor of the belt, with 4 m more on each side so the walls read as walls.
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(length, depth), new THREE.MeshLambertMaterial({ color: COLORS.floor }));
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(length / 2, 0, depth / 2);
  scene.add(floor);
  // Deep enough for the camera that goes back in an air combo.
  const front = new THREE.Mesh(new THREE.PlaneGeometry(length + 24, 14), new THREE.MeshLambertMaterial({ color: 0x1a1d25 }));
  front.rotation.x = -Math.PI / 2;
  front.position.set(length / 2, -0.01, depth + 7);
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

/** The fox model. Its standing pose is as high as the standing hurt box. The dummy has one flat color. */
function buildFigure(source: FighterModelSource, f: FighterState, ctx: StepContext): Figure {
  const box = hurtBox({ ...f, grounded: true }, ctx);
  const body = BODIES[f.bodyType];
  const fighter = source.create({ body, height: (box.y1 - box.y0) * M, ...(f.id === PLAYER ? {} : { color: COLORS.dummy }) });
  const figure = new THREE.Group();
  figure.add(fighter.object);
  return { figure, pose: fighter.pose, setTint: fighter.setTint };
}

function buildFighter(scene: THREE.Scene, color: number, { figure, pose, setTint }: Figure): FighterView {
  const group = new THREE.Group();
  const body = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshLambertMaterial({ color }));
  const nose = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshLambertMaterial({ color: COLORS.nose }));
  const shadow = new THREE.Mesh(new THREE.CircleGeometry(0.34, 24), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.35 }));
  shadow.rotation.x = -Math.PI / 2;
  if (figure) group.add(figure);
  else group.add(body, nose);
  scene.add(group, shadow);
  return { group, body, nose, shadow, figure, pose, setTint };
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
  return move.hits.filter((h) => frame >= h.fromFrame && frame <= h.toFrame).map((h) => placeBox(h.box, f.pos, f.facing, bodyScale(f, ctx)));
}

export function createView(canvas: HTMLCanvasElement, ctx: StepContext, options: { boxes: boolean }): View {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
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

  const projectileMeshes = new Map<number, THREE.Mesh>();
  const beamMeshes = new Map<number, THREE.Mesh>();
  const projectileGeometry = new THREE.SphereGeometry(0.16, 16, 12);
  const projectileMaterial = new THREE.MeshBasicMaterial({ color: COLORS.projectile });
  const beamMaterial = new THREE.MeshBasicMaterial({ color: COLORS.beam, transparent: true, opacity: 0.85 });

  /** Makes a mesh for each new id and removes the mesh of each id that is gone. */
  function sync(meshes: Map<number, THREE.Mesh>, ids: readonly number[], make: () => THREE.Mesh): void {
    for (const id of ids) {
      if (!meshes.has(id)) {
        const mesh = make();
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
  if (typeof model === 'string') reportError(model);

  function figureOf(f: FighterState): Figure {
    const none: Figure = { figure: null, pose: null, setTint: null };
    if (model === null || typeof model === 'string') return none;
    try {
      return buildFigure(model, f, ctx);
    } catch (e) {
      reportError(modelError(e));
      return none;
    }
  }

  function draw(state: GameState, feel: Pick<Feel, 'camera' | 'body'>): void {
    for (const f of state.fighters.slice(fighters.length)) {
      fighters.push(buildFighter(scene, f.id === PLAYER ? COLORS.player : COLORS.dummy, figureOf(f)));
    }
    const hurt: WorldBox[] = [];
    const hit: WorldBox[] = [];
    const push: WorldBox[] = [];
    for (const f of state.fighters) {
      const view = fighters[f.id];
      if (!view) continue;
      const box = hurtBox(f, ctx);
      const w = (box.x1 - box.x0) * M;
      const h = (box.y1 - box.y0) * M;
      const d = (box.z1 - box.z0) * M;
      const lying = f.status === 'knockdown';
      // The shake moves the picture of the body only. The boxes and the shadow stay at the core position.
      const { flash, shakeX } = feel.body(f.id);
      const tint = flash ? FLASHES[flash] : null;
      view.setTint?.(tint);
      view.body.material.emissive.set(tint?.color ?? 0x000000).multiplyScalar(tint?.amount ?? 0);
      view.group.position.set(f.pos.x * M + shakeX, f.pos.y * M, f.pos.z * M);
      // The model faces +x. The left facing is its mirror picture, as the boxes of the core are.
      view.figure?.scale.set(f.facing, 1, 1);
      view.pose?.(poseOf(f, ctx));
      // Greybox: a fighter on the floor shows as a low, long box.
      view.body.scale.set(lying ? h : w, lying ? w * 0.6 : h, d);
      view.body.position.set(0, (lying ? w * 0.6 : h) / 2, 0);
      view.nose.scale.set(0.16, 0.12, 0.2);
      view.nose.position.set(f.facing * (w / 2 + 0.08), lying ? w * 0.3 : h * 0.86, 0);
      view.nose.visible = !lying;
      view.shadow.position.set(f.pos.x * M, 0.004, f.pos.z * M);
      const shrink = 1 / (1 + f.pos.y * M);
      view.shadow.scale.set(shrink, shrink, shrink);
      hurt.push(box);
      hit.push(...activeHitBoxes(f, ctx));
      if (f.grounded) push.push(pushBox(f, ctx));
    }

    sync(projectileMeshes, state.projectiles.map((p) => p.id), () => new THREE.Mesh(projectileGeometry, projectileMaterial));
    for (const p of state.projectiles) {
      projectileMeshes.get(p.id)?.position.set(p.pos.x * M, p.pos.y * M, p.pos.z * M);
      const move = ctx.moveById.get(p.moveId);
      if (move?.projectile) hit.push(placeBox(move.projectile.hit.box, p.pos, p.facing, 1000));
    }
    sync(beamMeshes, state.beams.map((b) => b.id), () => new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), beamMaterial));
    for (const b of state.beams) {
      const owner = state.fighters[b.owner];
      const move = ctx.moveById.get(b.moveId);
      const mesh = beamMeshes.get(b.id);
      if (!owner || !move?.beam || !mesh) continue;
      const box = placeBox(move.beam.box, owner.pos, owner.facing, bodyScale(owner, ctx));
      mesh.scale.set((box.x1 - box.x0) * M, (box.y1 - box.y0) * M * 0.6, 0.3);
      mesh.position.set(((box.x0 + box.x1) / 2) * M, ((box.y0 + box.y1) / 2) * M, owner.pos.z * M);
      hit.push(box);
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
      renderer.setSize(width, height, false);
      camera.aspect = width / Math.max(1, height);
      camera.updateProjectionMatrix();
    },
    setBoxes(on) {
      boxesOn = on;
    },
    fighterGroup: (id) => fighters[id]?.group,
    scene,
  };
}
