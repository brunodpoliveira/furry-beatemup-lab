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

/** A material with the texture of a model, or with one flat color. */
export function toonMaterial(look: { map: THREE.Texture } | { color: number }): THREE.MeshToonMaterial {
  return new THREE.MeshToonMaterial({ ...look, gradientMap: gradient() });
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
