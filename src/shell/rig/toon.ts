// The toon material and the outline of the lab.

import * as THREE from 'three';

let steps: THREE.DataTexture | undefined;

/** Three steps of light. All toon materials share the texture. */
function gradient(): THREE.DataTexture {
  if (!steps) {
    steps = new THREE.DataTexture(new Uint8Array([150, 150, 150, 255, 215, 215, 215, 255, 255, 255, 255, 255]), 3, 1, THREE.RGBAFormat);
    steps.minFilter = steps.magFilter = THREE.NearestFilter;
    steps.needsUpdate = true;
  }
  return steps;
}

/** Frees a texture of a model file on the graphics card, and its decoded picture. */
export function freeTexture(map: THREE.Texture | null): void {
  if (!map) return;
  map.dispose();
  const image: unknown = map.image;
  if (typeof ImageBitmap !== 'undefined' && image instanceof ImageBitmap) image.close();
}

/** One flat color over the whole body. `amount` 1 hides the look under it. */
export interface Tint {
  readonly color: number;
  readonly amount: number;
}

export interface ToonLook {
  readonly material: THREE.MeshToonMaterial;
  /** Null: no tint. It changes a uniform only, so it costs no new shader. */
  setTint(tint: Tint | null): void;
}

/** A material with the texture of a model, or with one flat color. The tint comes after the light, so white is white in the shade too. */
export function toonMaterial(look: { map: THREE.Texture } | { color: number }): ToonLook {
  const material = new THREE.MeshToonMaterial({ ...look, gradientMap: gradient() });
  const tintColor = { value: new THREE.Color(0xffffff) };
  const tintAmount = { value: 0 };
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, { tintColor, tintAmount });
    shader.fragmentShader = `uniform vec3 tintColor;\nuniform float tintAmount;\n${shader.fragmentShader.replace(
      '#include <opaque_fragment>',
      '#include <opaque_fragment>\n gl_FragColor.rgb = mix( gl_FragColor.rgb, tintColor, tintAmount );',
    )}`;
  };
  material.customProgramCacheKey = () => 'toon-tint';
  return {
    material,
    setTint(tint) {
      tintAmount.value = tint?.amount ?? 0;
      if (tint) tintColor.value.set(tint.color);
    },
  };
}

/** The outline: the back faces of the mesh, moved out along the normals. `width` is in units of the mesh geometry. */
export function outlineMaterial(width: number): THREE.MeshBasicMaterial {
  const material = new THREE.MeshBasicMaterial({ color: 0x1a1208, side: THREE.BackSide });
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader.replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>\n transformed += normalize( normal ) * ${width.toFixed(5)};`,
    );
  };
  material.customProgramCacheKey = () => `outline-${width.toFixed(5)}`;
  return material;
}
