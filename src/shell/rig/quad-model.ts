// Loads a quadruped model and drives it with the samples of its skeleton.
// The model file has no rig. The binder (`quad-bind.ts`) finds the joints and the weights in its shape.

import * as THREE from 'three';
import { loadMeshFile, makeBoneSkin, vertexArray, type SkinParts } from './mesh-file.ts';
import { bindQuad, isTailBone, placeBones, QUAD_BONES, type QuadBind } from './quad-bind.ts';
import { QUAD_STAND } from './quad-poses.ts';
import { sampleQuad, type QuadSample } from './quad-sampler.ts';
import type { Body } from './skeleton.ts';
import { freeTexture, outlineMaterial, type ToonLook } from './toon.ts';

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
  /** Frees the geometry and the texture. No fighter of this source can be in the scene after this. */
  dispose(): void;
}

function createQuad(parts: SkinParts, bind: QuadBind, look: QuadLook): QuadModel {
  const skin = makeBoneSkin(parts, look.color);
  /** The metres of the scene for one metre of the skeleton. */
  let size = 1;
  const pose = (s: QuadSample, air: number | null): void => skin.place(placeBones(bind, s, look.body, air === null ? null : air / size));

  // The standing pose sets the size and the middle of the body. The tail does not count, as in the box of the fighter.
  pose(sampleQuad(QUAD_STAND, 0, look.body), null);
  const { min, max } = skin.bounds((vertex) => !isTailBone(bind.weights.index[vertex * 4] ?? 0));
  size = look.width / (max.x - min.x);
  const fit = new THREE.Group();
  fit.scale.setScalar(size);
  fit.position.set((-size * (min.x + max.x)) / 2, 0, (-size * (min.z + max.z)) / 2);
  fit.add(skin.root);
  return { object: fit, pose, setTint: skin.setTint };
}

/** Binds a mesh that faces +x, as the 3D service gives it. */
export function quadSource(source: THREE.BufferGeometry, map: THREE.Texture | null): QuadModelSource {
  // The skeleton faces +z.
  const geometry = source.clone().rotateY(-Math.PI / 2);
  geometry.computeBoundingBox();
  geometry.translate(0, -(geometry.boundingBox?.min.y ?? 0), 0);
  const points = vertexArray(geometry);
  const bind = bindQuad(points);
  geometry.setAttribute('position', new THREE.BufferAttribute(points, 3));
  geometry.setAttribute('skinIndex', new THREE.BufferAttribute(bind.weights.index, 4));
  geometry.setAttribute('skinWeight', new THREE.BufferAttribute(bind.weights.weight, 4));
  const parts: SkinParts = { geometry, boneNames: QUAD_BONES, rest: bind.rest, map, outline: outlineMaterial(OUTLINE) };
  return {
    create: (look) => createQuad(parts, bind, look),
    dispose() {
      geometry.dispose();
      freeTexture(map);
    },
  };
}

/** Loads the model file one time. */
export async function loadQuadModel(url: string): Promise<QuadModelSource> {
  const { geometry, map } = await loadMeshFile(url);
  return quadSource(geometry, map);
}
