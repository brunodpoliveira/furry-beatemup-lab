// Loads a rigged biped (Mixamo bone names) and drives it with the samples of the skeleton.
// Retarget rule for each bone: rotation = (rotation of our joint) x (swing from the rest direction of the model
// to our rest direction) x (rest rotation of the model). A body type changes the inverse bone matrices,
// so a scale on one bone does not pass to its children.

import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { clone as cloneRig } from 'three/addons/utils/SkeletonUtils.js';
import { add, scale as scaleVec, type Triple } from './math.ts';
import { STAND } from './poses.ts';
import { sample, type Sample } from './sampler.ts';
import { bodyLength, SKELETON, type Body, type LengthGroup, type RotJoint } from './skeleton.ts';
import { freeTexture, outlineMaterial, toonMaterial, type Tint } from './toon.ts';

/** Our joint, and the bone of the model that it drives. A bone comes after its parent. */
const DRIVE: readonly (readonly [RotJoint, string])[] = [
  ['hips', 'Hips'], ['spine', 'Spine'], ['chest', 'Spine2'], ['neck', 'Neck'], ['head', 'Head'],
  ['upperArmL', 'LeftArm'], ['forearmL', 'LeftForeArm'], ['handL', 'LeftHand'],
  ['upperArmR', 'RightArm'], ['forearmR', 'RightForeArm'], ['handR', 'RightHand'],
  ['thighL', 'LeftUpLeg'], ['shinL', 'LeftLeg'], ['footL', 'LeftFoot'],
  ['thighR', 'RightUpLeg'], ['shinR', 'RightLeg'], ['footR', 'RightFoot'],
];

/** The bones with a rest direction of their own: [bone, from, to, our rest direction]. A hand uses its forearm. */
const REST_DIRECTIONS: readonly (readonly [string, string, string, Triple])[] = (['Left', 'Right'] as const).flatMap((s) => {
  const x = s === 'Left' ? 1 : -1;
  return [
    [`${s}Arm`, `${s}Arm`, `${s}ForeArm`, [x, 0, 0]],
    [`${s}ForeArm`, `${s}ForeArm`, `${s}Hand`, [x, 0, 0]],
    [`${s}Hand`, `${s}ForeArm`, `${s}Hand`, [x, 0, 0]],
    [`${s}UpLeg`, `${s}UpLeg`, `${s}Leg`, [0, -1, 0]],
    [`${s}Leg`, `${s}Leg`, `${s}Foot`, [0, -1, 0]],
    [`${s}Foot`, `${s}Foot`, `${s}ToeBase`, SKELETON.toeL.offset],
  ] as const;
});

/** Each bone that a biped file must have, with no `mixamorig` prefix. */
export const MODEL_BONES: readonly string[] = [...new Set([...DRIVE.map(([, bone]) => bone), ...REST_DIRECTIONS.flatMap(([, from, to]) => [from, to])])];

/** The leg length of our skeleton, from the thigh to the foot. */
const LEG_M = -(SKELETON.shinL.offset[1] + SKELETON.footL.offset[1]);
/** The width of the outline in units of the mesh geometry (the lab value). */
const OUTLINE = 0.0032;

const boneName = (b: THREE.Object3D): string => b.name.replace(/^mixamorig:?/, '');

interface BoneRest {
  /** The rotation in the model, not in the parent bone. */
  readonly q: THREE.Quaternion;
  readonly p: THREE.Vector3;
  readonly inverse: THREE.Matrix4;
}

/** What every instance reads and no instance changes. */
interface Template {
  readonly root: THREE.Object3D;
  readonly rest: ReadonlyMap<string, BoneRest>;
  readonly swing: ReadonlyMap<string, THREE.Quaternion>;
  readonly map: THREE.Texture | null;
}

export interface FighterLook {
  readonly body: Body;
  /** The height of the model in the standing pose, in metres. */
  readonly height: number;
  /** One flat color in place of the texture. */
  readonly color?: number;
}

export interface FighterModel {
  /** Add this to the scene. The feet of the standing pose are at the origin, and the model faces +x. */
  readonly object: THREE.Object3D;
  pose(s: Sample): void;
  /** One flat color over the body, or null for the normal look. The outline stays dark. */
  setTint(tint: Tint | null): void;
}

export interface FighterModelSource {
  /** Makes a fighter. All fighters share the geometry and the texture. */
  create(look: FighterLook): FighterModel;
  /** Frees the geometry and the texture. No fighter of this source can be in the scene after this. */
  dispose(): void;
}

function skinnedMesh(root: THREE.Object3D): THREE.SkinnedMesh {
  let mesh: THREE.SkinnedMesh | undefined;
  root.traverse((o) => {
    if (o instanceof THREE.SkinnedMesh) mesh ??= o;
  });
  if (!mesh) throw new Error('the model has no skinned mesh');
  return mesh;
}

function bonesByName(mesh: THREE.SkinnedMesh): Map<string, THREE.Bone> {
  return new Map(mesh.skeleton.bones.map((b) => [boneName(b), b]));
}

function need<T>(map: ReadonlyMap<string, T>, name: string): T {
  const value = map.get(name);
  if (value === undefined) throw new Error(`the model has no bone "${name}"`);
  return value;
}

function makeTemplate(root: THREE.Object3D): Template {
  const mesh = skinnedMesh(root);
  const bones = bonesByName(mesh);
  const at = (name: string): THREE.Vector3 => need(bones, name).getWorldPosition(new THREE.Vector3());
  root.updateMatrixWorld(true);

  // Turn the model so that it faces +z: forward = left x up, and left comes from the two hip joints.
  const forward = at('LeftUpLeg').sub(at('RightUpLeg')).setY(0).normalize().cross(new THREE.Vector3(0, 1, 0));
  root.rotation.y = -Math.atan2(forward.x, forward.z);
  const leg = (s: string): number => at(`${s}UpLeg`).distanceTo(at(`${s}Leg`)) + at(`${s}Leg`).distanceTo(at(`${s}Foot`));
  root.scale.setScalar((2 * LEG_M) / (leg('Left') + leg('Right')));
  root.updateMatrixWorld(true);

  const rest = new Map<string, BoneRest>();
  mesh.skeleton.bones.forEach((b, i) => {
    const inverse = mesh.skeleton.boneInverses[i];
    if (!inverse) throw new Error(`the bone "${b.name}" has no inverse matrix`);
    rest.set(boneName(b), { q: b.getWorldQuaternion(new THREE.Quaternion()), p: b.position.clone(), inverse: inverse.clone() });
  });
  const swing = new Map<string, THREE.Quaternion>();
  for (const [bone, from, to, dir] of REST_DIRECTIONS) {
    swing.set(bone, new THREE.Quaternion().setFromUnitVectors(at(to).sub(at(from)).normalize(), new THREE.Vector3(...dir).normalize()));
  }
  const source = Array.isArray(mesh.material) ? mesh.material[0] : mesh.material;
  const map = source instanceof THREE.MeshStandardMaterial ? source.map : null;
  return { root, rest, swing, map };
}

/** `model: true` scales on the axes of the model in its rest pose. The other bones scale on their own axes: y is along the bone. */
function boneScales(body: Body): Map<string, { model: boolean; s: Triple }> {
  const l = (g: LengthGroup): number => bodyLength(body, g);
  const t = body.thick;
  const cube = (k: number): Triple => [k, k, k];
  const waist: Triple = [(l('shoulder') + l('hipw')) / 2, l('torso'), t];
  const out = new Map<string, { model: boolean; s: Triple }>([
    ['Hips', { model: true, s: [l('hipw'), l('torso'), t] }],
    ['Spine', { model: true, s: waist }],
    ['Spine1', { model: true, s: waist }],
    ['Spine2', { model: true, s: [l('shoulder'), l('torso'), t] }],
    ['Neck', { model: true, s: cube(l('neck')) }],
    ['Head', { model: true, s: cube(body.headScale) }],
  ]);
  for (const s of ['Left', 'Right']) {
    out.set(`${s}Shoulder`, { model: false, s: [1, l('shoulder'), 1] });
    for (const b of ['Arm', 'ForeArm']) out.set(s + b, { model: false, s: [t, l('arm'), t] });
    out.set(`${s}Hand`, { model: false, s: cube(l('hand')) });
    for (const b of ['UpLeg', 'Leg']) out.set(s + b, { model: false, s: [t, l('leg'), t] });
    for (const b of ['Foot', 'ToeBase']) out.set(s + b, { model: false, s: cube(l('foot')) });
  }
  return out;
}

/** Sets the bone lengths and the bone thickness of one instance. */
function applyBody(skeleton: THREE.Skeleton, rest: Template['rest'], body: Body): void {
  const scales = boneScales(body);
  const matrices = new Map<string, THREE.Matrix4>();
  skeleton.bones.forEach((b, i) => {
    const name = boneName(b);
    const { q, inverse } = need(rest, name);
    const matrix = new THREE.Matrix4();
    const def = scales.get(name);
    if (def) {
      matrix.makeScale(...def.s);
      if (def.model) {
        const r = new THREE.Matrix4().makeRotationFromQuaternion(q);
        matrix.premultiply(r.clone().invert()).multiply(r);
      }
    }
    matrices.set(name, matrix);
    skeleton.boneInverses[i]?.copy(inverse).premultiply(matrix);
  });
  for (const b of skeleton.bones) {
    b.position.copy(need(rest, boneName(b)).p);
    const parent = b.parent ? matrices.get(boneName(b.parent)) : undefined;
    if (parent) b.position.applyMatrix4(parent);
  }
}

/** The box of the skinned vertices, in the frame of the top object. The object must not be in a scene. */
function skinnedBounds(top: THREE.Object3D, mesh: THREE.SkinnedMesh): THREE.Box3 {
  top.updateMatrixWorld(true);
  const box = new THREE.Box3();
  const v = new THREE.Vector3();
  const count = mesh.geometry.getAttribute('position').count;
  for (let i = 0; i < count; i++) box.expandByPoint(mesh.getVertexPosition(i, v).applyMatrix4(mesh.matrixWorld));
  return box;
}

function createFighter(template: Template, outline: THREE.Material, look: FighterLook): FighterModel {
  const root = cloneRig(template.root);
  const mesh = skinnedMesh(root);
  // A clone shares the inverse matrices with its source. Each fighter needs its own, because the body type changes them.
  const skeleton = new THREE.Skeleton(mesh.skeleton.bones, mesh.skeleton.boneInverses.map((m) => m.clone()));
  const bones = bonesByName(mesh);
  mesh.bind(skeleton, mesh.bindMatrix);
  const toon = toonMaterial(look.color === undefined && template.map ? { map: template.map } : { color: look.color ?? 0xffffff });
  mesh.material = toon.material;
  const hull = new THREE.SkinnedMesh(mesh.geometry, outline);
  hull.position.copy(mesh.position);
  hull.quaternion.copy(mesh.quaternion);
  hull.scale.copy(mesh.scale);
  hull.bind(skeleton, mesh.bindMatrix);
  mesh.parent?.add(hull);
  // The bounds of the geometry are the bounds of the rest pose, so they cannot decide what the camera sees.
  mesh.frustumCulled = hull.frustumCulled = false;
  applyBody(skeleton, template.rest, look.body);

  // The matrix from the model to the parent of the hips. No pose changes the objects above the hips.
  const hips = need(bones, 'Hips');
  root.updateMatrixWorld(true);
  const toHipsParent = hips.parent ? hips.parent.matrixWorld.clone().invert() : new THREE.Matrix4();

  const jobs = DRIVE.map(([joint, name]) => {
    const offset = need(template.rest, name).q.clone();
    const swing = template.swing.get(name);
    if (swing) offset.premultiply(swing);
    return { joint, bone: need(bones, name), offset };
  });
  const want = new THREE.Quaternion();
  const parentQ = new THREE.Quaternion();
  /** The rotation of an object in the model. It does not read the scene, so a mirrored fighter gets the same pose. */
  function rotationInModel(o: THREE.Object3D | null, out: THREE.Quaternion): THREE.Quaternion {
    out.identity();
    for (let p = o; p; p = p === root ? null : p.parent) out.premultiply(p.quaternion);
    return out;
  }

  function pose(s: Sample): void {
    for (const { joint, bone, offset } of jobs) {
      want.copy(s.rot[joint]).multiply(offset);
      bone.quaternion.copy(rotationInModel(bone.parent, parentQ).invert().multiply(want));
    }
    hips.position.copy(scaleVec(add(s.pos.thighL, s.pos.thighR), 0.5)).applyMatrix4(toHipsParent);
  }

  // The standing pose sets the size, the floor height and the middle point between the feet.
  const stand = sample(STAND, 0, look.body);
  pose(stand);
  const bounds = skinnedBounds(root, mesh);
  const fit = new THREE.Group();
  const k = look.height / (bounds.max.y - bounds.min.y);
  const feet = scaleVec(add(stand.pos.footL, stand.pos.footR), 0.5);
  fit.scale.setScalar(k);
  fit.position.set(-feet.x * k, -bounds.min.y * k, -feet.z * k);
  fit.add(root);
  return { object: fit, pose, setTint: toon.setTint };
}

/** Loads the model file one time. */
export async function loadFighterModel(url: string): Promise<FighterModelSource> {
  const gltf = await new GLTFLoader().loadAsync(url);
  const template = makeTemplate(gltf.scene);
  const outline = outlineMaterial(OUTLINE);
  return {
    create: (look) => createFighter(template, outline, look),
    dispose() {
      skinnedMesh(template.root).geometry.dispose();
      freeTexture(template.map);
    },
  };
}
