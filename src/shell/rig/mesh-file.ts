// Loads a model file that has one mesh and no rig, and makes a mesh on bones from it.

import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import type { Quat, Triple, Vec } from './math.ts';
import { toonMaterial, type ToonLook } from './toon.ts';

export interface MeshFile {
  /** The geometry in the frame of the scene of the file. */
  readonly geometry: THREE.BufferGeometry;
  readonly map: THREE.Texture | null;
}

export async function loadMeshFile(url: string): Promise<MeshFile> {
  const { scene } = await new GLTFLoader().loadAsync(url);
  scene.updateMatrixWorld(true);
  let mesh: THREE.Mesh | undefined;
  scene.traverse((o) => {
    if (o instanceof THREE.Mesh) mesh ??= o;
  });
  if (!mesh) throw new Error('the model has no mesh');
  const material = Array.isArray(mesh.material) ? mesh.material[0] : mesh.material;
  const map = material instanceof THREE.MeshStandardMaterial ? material.map : null;
  return { geometry: mesh.geometry.clone().applyMatrix4(mesh.matrixWorld), map };
}

/** The x, y, z of each vertex, one after the other. */
export function vertexArray(geometry: THREE.BufferGeometry): Float32Array {
  const position = geometry.getAttribute('position');
  const points = new Float32Array(position.count * 3);
  for (let i = 0; i < position.count; i++) points.set([position.getX(i), position.getY(i), position.getZ(i)], i * 3);
  return points;
}

/** What all fighters of one model share. */
export interface SkinParts {
  /** With the attributes `skinIndex` and `skinWeight`. */
  readonly geometry: THREE.BufferGeometry;
  readonly boneNames: readonly string[];
  /** The place of each bone in the rest pose. No bone has a rotation there. */
  readonly rest: readonly Vec[];
  readonly map: THREE.Texture | null;
  /** Multiplies the texture, for a part whose texture has another shade than the rest of the body. */
  readonly tone?: THREE.Color;
  readonly outline: THREE.Material;
}

export interface BoneSkin {
  readonly root: THREE.Group;
  /** Puts each bone at its place in the frame of the root. */
  place(bones: readonly { readonly pos: Vec; readonly rot: Quat; readonly scale: Triple }[]): void;
  /** The box of the skinned vertices in the frame of the root. `counts` can leave out a vertex. */
  bounds(counts?: (vertex: number) => boolean): THREE.Box3;
  setTint: ToonLook['setTint'];
}

/** One fighter: its own bones and its own material. `color` is one flat color in place of the texture. */
export function makeBoneSkin({ geometry, boneNames, rest, map, tone, outline }: SkinParts, color?: number): BoneSkin {
  const root = new THREE.Group();
  // No bone has a parent bone, so a scale on one bone does not pass to the others.
  const bones = boneNames.map((name) => {
    const bone = new THREE.Bone();
    bone.name = name;
    root.add(bone);
    return bone;
  });
  const skeleton = new THREE.Skeleton(bones, rest.map((p) => new THREE.Matrix4().makeTranslation(-p.x, -p.y, -p.z)));
  const toon = toonMaterial(color === undefined && map ? { map } : { color: color ?? 0xffffff });
  if (tone && color === undefined) toon.material.color.copy(tone);
  const addMesh = (material: THREE.Material): THREE.SkinnedMesh => {
    const mesh = new THREE.SkinnedMesh(geometry, material);
    // The bounds of the geometry are the bounds of the rest pose, so they cannot decide what the camera sees.
    mesh.frustumCulled = false;
    root.add(mesh);
    mesh.bind(skeleton, new THREE.Matrix4());
    return mesh;
  };
  const mesh = addMesh(toon.material);
  addMesh(outline);
  return {
    root,
    place(places) {
      places.forEach(({ pos, rot, scale }, i) => {
        const bone = bones[i];
        bone?.position.copy(pos);
        bone?.quaternion.copy(rot);
        bone?.scale.set(...scale);
      });
    },
    bounds(counts = () => true) {
      root.updateMatrixWorld(true);
      const box = new THREE.Box3();
      const v = new THREE.Vector3();
      const { count } = geometry.getAttribute('position');
      for (let i = 0; i < count; i++) if (counts(i)) box.expandByPoint(mesh.getVertexPosition(i, v));
      return box;
    },
    setTint: toon.setTint,
  };
}
