// Loads a slime model and drives it with the samples of its chain.
// The model file has no rig. `slime-bind.ts` puts a row of bones in it.
// The pseudopod is a second mesh (`slime-pod.ts`). It has the color of the body.

import * as THREE from 'three';
import { loadMeshFile, makeBoneSkin, vertexArray, type SkinParts } from './mesh-file.ts';
import type { Body } from './skeleton.ts';
import { bindSlime, placeSlime, type SlimeBind } from './slime-bind.ts';
import { placePod, POD_BONES, podMesh } from './slime-pod.ts';
import { SLIME_STAND } from './slime-poses.ts';
import { sampleSlime, type SlimeSample } from './slime-sampler.ts';
import { SLIME_BONES } from './slime-skeleton.ts';
import { freeTexture, outlineMaterial, type ToonLook } from './toon.ts';

/** The width of the outline in units of the mesh geometry. The lab value, 0.004, is half a pixel at the camera distance of the game. */
const OUTLINE = 0.009;

export interface SlimeLook {
  readonly body: Body;
  /** The size of the standing model in metres: along the stage, and up. */
  readonly width: number;
  readonly height: number;
  /** One flat color in place of the texture. */
  readonly color?: number;
}

export interface SlimeModel {
  /** Add this to the scene. The base of the standing pose is at y = 0, its middle is at x = 0, and it faces +x. */
  readonly object: THREE.Object3D;
  /** `air` is the height of the fighter over the floor in metres, or null on the ground. */
  pose(s: SlimeSample, air: number | null): void;
  setTint: ToonLook['setTint'];
}

export interface SlimeModelSource {
  /** Makes a fighter. All fighters share the geometry, the weights and the texture. */
  create(look: SlimeLook): SlimeModel;
  /** Frees the geometry and the texture. No fighter of this source can be in the scene after this. */
  dispose(): void;
}

function createSlime(parts: SkinParts, podParts: SkinParts, bind: SlimeBind, look: SlimeLook): SlimeModel {
  const skin = makeBoneSkin(parts, look.color);
  // The standing pose sets the size. A soft body fills its box, so the width and the height each have a scale.
  skin.place(placeSlime(bind, sampleSlime(SLIME_STAND, 0, look.body), null));
  const { min, max } = skin.bounds();
  const across = look.width / (max.x - min.x);
  const up = look.height / (max.y - min.y);
  const fit = new THREE.Group();
  fit.scale.set(across, up, across);
  fit.position.set((-across * (min.x + max.x)) / 2, 0, (-across * (min.z + max.z)) / 2);
  const pod = makeBoneSkin(podParts, look.color);
  pod.root.name = 'pod';
  pod.root.visible = false;
  fit.add(skin.root, pod.root);
  return {
    object: fit,
    pose(s, air) {
      skin.place(placeSlime(bind, s, air === null ? null : air / up));
      pod.root.visible = s.pod !== null;
      if (s.pod) pod.place(placePod(s.pod, (air ?? 0) / up));
    },
    setTint(tint) {
      skin.setTint(tint);
      pod.setTint(tint);
    },
  };
}

/** The mesh of the pseudopod. All its vertices take the color at the top of the head, so it shows no part of the face. */
function podSkin(body: THREE.BufferGeometry, { points: bodyPoints }: SlimeBind, map: THREE.Texture | null): SkinParts {
  const { points, normals, index, weight, triangles, rest } = podMesh();
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(points, 3));
  geometry.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  geometry.setAttribute('skinIndex', new THREE.BufferAttribute(index, 4));
  geometry.setAttribute('skinWeight', new THREE.BufferAttribute(weight, 4));
  geometry.setIndex([...triangles]);
  const uv = body.getAttribute('uv');
  if (uv) {
    let top = 0;
    for (let i = 0; i < bodyPoints.length / 3; i++) if ((bodyPoints[i * 3 + 1] ?? 0) > (bodyPoints[top * 3 + 1] ?? 0)) top = i;
    const at = Float32Array.from({ length: (points.length / 3) * 2 }, (_, i) => (i % 2 === 0 ? uv.getX(top) : uv.getY(top)));
    geometry.setAttribute('uv', new THREE.BufferAttribute(at, 2));
  }
  return { geometry, boneNames: POD_BONES, rest, map, outline: outlineMaterial(OUTLINE) };
}

/** Binds a mesh that faces +x, as the 3D service gives it. */
export function slimeSource(source: THREE.BufferGeometry, map: THREE.Texture | null): SlimeModelSource {
  // The skeleton faces +z.
  const geometry = source.clone().rotateY(-Math.PI / 2);
  const bind = bindSlime(vertexArray(geometry));
  geometry.setAttribute('position', new THREE.BufferAttribute(bind.points, 3));
  geometry.setAttribute('skinIndex', new THREE.BufferAttribute(bind.index, 4));
  geometry.setAttribute('skinWeight', new THREE.BufferAttribute(bind.weight, 4));
  const parts: SkinParts = { geometry, boneNames: SLIME_BONES, rest: bind.rest, map, outline: outlineMaterial(OUTLINE) };
  const podParts = podSkin(geometry, bind, map);
  return {
    create: (look) => createSlime(parts, podParts, bind, look),
    dispose() {
      geometry.dispose();
      podParts.geometry.dispose();
      freeTexture(map);
    },
  };
}

/** Loads the model file one time. */
export async function loadSlimeModel(url: string): Promise<SlimeModelSource> {
  const { geometry, map } = await loadMeshFile(url);
  return slimeSource(geometry, map);
}
