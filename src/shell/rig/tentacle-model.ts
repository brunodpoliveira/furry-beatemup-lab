// Loads the two models of a tentacle creature and drives them with the samples of its body plan.
// One tentacle model makes all six chains. They share its geometry, its weights and its texture.

import * as THREE from 'three';
import { loadMeshFile, makeBoneSkin, vertexArray, type MeshFile, type SkinParts } from './mesh-file.ts';
import type { Body } from './skeleton.ts';
import { bindCore, bindTentacle, placeCore, placeTentacle, thickEndIsUp, type PartBind } from './tentacle-bind.ts';
import { TENTACLE_STAND } from './tentacle-poses.ts';
import { sampleTentacle, type TentacleSample } from './tentacle-sampler.ts';
import { CHAIN_NAMES, tentacleHeight } from './tentacle-skeleton.ts';
import { freeTexture, outlineMaterial, type ToonLook } from './toon.ts';

/** The width of the outline in units of the mesh geometry. */
const OUTLINE = 0.008;

export interface TentacleLook {
  readonly body: Body;
  /** The height of the standing core in metres. The arms have no part in it. */
  readonly height: number;
  /** One flat color in place of the textures. */
  readonly color?: number;
}

export interface TentacleModel {
  /** Add this to the scene. The leg tips of the standing pose are at y = 0, the core is over x = 0, and it faces +x. */
  readonly object: THREE.Object3D;
  pose(s: TentacleSample): void;
  setTint: ToonLook['setTint'];
}

export interface TentacleModelSource {
  /** Makes a fighter. All fighters share the geometry, the weights and the textures. */
  create(look: TentacleLook): TentacleModel;
  /** Frees the geometry and the textures. No fighter of this source can be in the scene after this. */
  dispose(): void;
}

function partOf(geometry: THREE.BufferGeometry, bind: PartBind, name: string, look: Pick<SkinParts, 'map' | 'tone'>): SkinParts {
  geometry.setAttribute('position', new THREE.BufferAttribute(bind.points, 3));
  geometry.setAttribute('skinIndex', new THREE.BufferAttribute(bind.index, 4));
  geometry.setAttribute('skinWeight', new THREE.BufferAttribute(bind.weight, 4));
  return { geometry, boneNames: bind.rest.map((_, k) => `${name}${k}`), rest: bind.rest, outline: outlineMaterial(OUTLINE), ...look };
}

/**
 * Binds the two meshes. Both come as the 3D service gives them: upright, with the front to +x.
 * `tone` multiplies the texture of the tentacle, so that its color fits the core.
 */
export function tentacleSource(core: MeshFile, tentacle: MeshFile, tone?: THREE.Color): TentacleModelSource {
  // The skeleton faces +z.
  const coreGeometry = core.geometry.clone().rotateY(-Math.PI / 2);
  const armGeometry = tentacle.geometry.clone();
  if (thickEndIsUp(vertexArray(armGeometry))) armGeometry.rotateX(Math.PI);
  const coreParts = partOf(coreGeometry, bindCore(vertexArray(coreGeometry)), 'core', { map: core.map });
  const armParts = partOf(armGeometry, bindTentacle(vertexArray(armGeometry)), 'tentacle', { map: tentacle.map, ...(tone ? { tone } : {}) });
  return {
    dispose() {
      for (const { geometry, map } of [coreParts, armParts]) {
        geometry.dispose();
        freeTexture(map);
      }
    },
    create({ body, height, color }) {
      const object = new THREE.Group();
      object.scale.setScalar(height / tentacleHeight(body));
      const coreSkin = makeBoneSkin(coreParts, color);
      coreSkin.root.name = 'core';
      object.add(coreSkin.root);
      const arms = CHAIN_NAMES.map((name) => {
        const skin = makeBoneSkin(armParts, color);
        skin.root.name = name;
        object.add(skin.root);
        return { name, skin };
      });
      const pose = (s: TentacleSample): void => {
        coreSkin.place(placeCore(s));
        for (const { name, skin } of arms) skin.place(placeTentacle(name, s));
      };
      pose(sampleTentacle(TENTACLE_STAND, 0, body));
      return {
        object,
        pose,
        setTint(tint) {
          coreSkin.setTint(tint);
          for (const { skin } of arms) skin.setTint(tint);
        },
      };
    },
  };
}

/** The mean color of a texture. The dark, empty parts of the picture do not count. */
function meanColor(map: THREE.Texture): THREE.Color {
  const size = 64;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const g = canvas.getContext('2d', { willReadFrequently: true });
  if (!g) throw new Error('the browser gives no 2D canvas for the color of the tentacle');
  g.drawImage(map.image as CanvasImageSource, 0, 0, size, size);
  const { data } = g.getImageData(0, 0, size, size);
  let [red, green, blue, count] = [0, 0, 0, 0];
  for (let i = 0; i < data.length; i += 4) {
    const [r = 0, gr = 0, b = 0] = data.subarray(i, i + 3);
    if (r + gr + b < 90) continue;
    red += r;
    green += gr;
    blue += b;
    count += 1;
  }
  const full = Math.max(1, count) * 255;
  return new THREE.Color().setRGB(red / full, green / full, blue / full, THREE.SRGBColorSpace);
}

/** The color rule of the lab for a part from a second model: its mean color becomes the mean color of the first model. */
function toneOf(core: THREE.Texture, part: THREE.Texture): THREE.Color {
  const [want, have] = [meanColor(core), meanColor(part)];
  return new THREE.Color(want.r / (have.r || 1), want.g / (have.g || 1), want.b / (have.b || 1));
}

/** Loads each model file one time. */
export async function loadTentacleModel(coreUrl: string, tentacleUrl: string): Promise<TentacleModelSource> {
  const [core, tentacle] = await Promise.all([loadMeshFile(coreUrl), loadMeshFile(tentacleUrl)]);
  return tentacleSource(core, tentacle, core.map && tentacle.map ? toneOf(core.map, tentacle.map) : undefined);
}
