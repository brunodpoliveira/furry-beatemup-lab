// Loads the quadruped model of the lab and drives it with the samples of its skeleton.
// The model file has no rig. The binder (`quad-bind.ts`) finds the joints and the weights in its shape.

import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { bindQuad, isTailBone, placeBones, QUAD_BONES, type QuadBind } from './quad-bind.ts';
import { QUAD_STAND } from './quad-poses.ts';
import { sampleQuad, type QuadSample } from './quad-sampler.ts';
import type { Body } from './skeleton.ts';
import { outlineMaterial, toonMaterial, type ToonLook } from './toon.ts';

/** The width of the outline in units of the mesh geometry (the lab value). */
const OUTLINE = 0.004;

export interface QuadLook {
  readonly body: Body;
  /** The length of the standing model from the rump to the muzzle, along the stage, in metres. The tail does not count. */
  readonly width: number;
  /** One flat color in place of the texture. */
  readonly color?: number;
}

export interface QuadModel {
  /** Add this to the scene. The paws of the standing pose are at y = 0, the middle of the body is at x = 0, and it faces +x. */
  readonly object: THREE.Object3D;
  /** `air` is the height of the fighter over the floor in metres, or null on the ground. */
  pose(s: QuadSample, air: number | null): void;
  setTint: ToonLook['setTint'];
}

export interface QuadModelSource {
  /** Makes a fighter. All fighters share the geometry, the weights and the texture. */
  create(look: QuadLook): QuadModel;
}

function createQuad(geometry: THREE.BufferGeometry, bind: QuadBind, map: THREE.Texture | null, outline: THREE.Material, look: QuadLook): QuadModel {
  const root = new THREE.Group();
  const bones = QUAD_BONES.map((name) => {
    const bone = new THREE.Bone();
    bone.name = name;
    root.add(bone);
    return bone;
  });
  const skeleton = new THREE.Skeleton(bones, bind.rest.map((p) => new THREE.Matrix4().makeTranslation(-p.x, -p.y, -p.z)));
  const toon = toonMaterial(look.color === undefined && map ? { map } : { color: look.color ?? 0xffffff });
  const [mesh] = [toon.material, outline].map((material) => {
    const part = new THREE.SkinnedMesh(geometry, material);
    // The bounds of the geometry are the bounds of the rest pose, so they cannot decide what the camera sees.
    part.frustumCulled = false;
    root.add(part);
    part.bind(skeleton, new THREE.Matrix4());
    return part;
  });

  /** The metres of the scene for one metre of the skeleton. */
  let size = 1;
  function pose(s: QuadSample, air: number | null): void {
    placeBones(bind, s, look.body, air === null ? null : air / size).forEach(({ pos, rot, scale }, i) => {
      const bone = bones[i];
      bone?.position.copy(pos);
      bone?.quaternion.copy(rot);
      bone?.scale.set(...scale);
    });
  }

  // The standing pose sets the size and the middle of the body. The tail does not count, as in the box of the fighter.
  pose(sampleQuad(QUAD_STAND, 0, look.body), null);
  root.updateMatrixWorld(true);
  const bounds = new THREE.Box3();
  const v = new THREE.Vector3();
  const count = geometry.getAttribute('position').count;
  for (let i = 0; i < count; i++) {
    if (mesh && !isTailBone(bind.weights.index[i * 4] ?? 0)) bounds.expandByPoint(mesh.getVertexPosition(i, v));
  }
  size = look.width / (bounds.max.x - bounds.min.x);
  const fit = new THREE.Group();
  fit.scale.setScalar(size);
  fit.position.set((-size * (bounds.min.x + bounds.max.x)) / 2, 0, (-size * (bounds.min.z + bounds.max.z)) / 2);
  fit.add(root);
  return { object: fit, pose, setTint: toon.setTint };
}

/** Binds a mesh that faces +x, as the 3D service gives it. */
export function quadSource(source: THREE.BufferGeometry, map: THREE.Texture | null): QuadModelSource {
  // The skeleton faces +z.
  const geometry = source.clone().rotateY(-Math.PI / 2);
  geometry.computeBoundingBox();
  geometry.translate(0, -(geometry.boundingBox?.min.y ?? 0), 0);
  const position = geometry.getAttribute('position');
  const points = new Float32Array(position.count * 3);
  for (let i = 0; i < position.count; i++) points.set([position.getX(i), position.getY(i), position.getZ(i)], i * 3);
  const bind = bindQuad(points);
  geometry.setAttribute('position', new THREE.BufferAttribute(points, 3));
  geometry.setAttribute('skinIndex', new THREE.BufferAttribute(bind.weights.index, 4));
  geometry.setAttribute('skinWeight', new THREE.BufferAttribute(bind.weights.weight, 4));
  const outline = outlineMaterial(OUTLINE);
  return { create: (look) => createQuad(geometry, bind, map, outline, look) };
}

/** Loads the model file one time. */
export async function loadQuadModel(url: string): Promise<QuadModelSource> {
  const { scene } = await new GLTFLoader().loadAsync(url);
  scene.updateMatrixWorld(true);
  let mesh: THREE.Mesh | undefined;
  scene.traverse((o) => {
    if (o instanceof THREE.Mesh) mesh ??= o;
  });
  if (!mesh) throw new Error('the model has no mesh');
  const material = Array.isArray(mesh.material) ? mesh.material[0] : mesh.material;
  const map = material instanceof THREE.MeshStandardMaterial ? material.map : null;
  return quadSource(mesh.geometry.clone().applyMatrix4(mesh.matrixWorld), map);
}
