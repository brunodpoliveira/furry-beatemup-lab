// The toon material with four flat tones (`tones.ts` has the numbers), and the outline of the lab.

import * as THREE from 'three';
import { glslNumber, TONE_TABLE, tonesGlsl } from './tones.ts';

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

/** The way to the light in the frame of the camera. It is the same for each fighter: the lights of the scene do not change the tones. */
const TO_LIGHT = new THREE.Vector3(...TONE_TABLE.light).normalize();

/** Shows the flat tone in place of the light of three. The tones use the colors of the screen, and the shader uses linear colors. */
const SHOW_TONE = `
 vec3 toneShown = sRGBTransferOETF( vec4( clamp( diffuseColor.rgb, 0.0, 1.0 ), 1.0 ) ).rgb;
 #ifdef USE_MAP
  toneShown = toneBase( toneShown );
 #endif
 toneShown = toneOf( toneShown, dot( normal, vec3( ${TO_LIGHT.toArray().map(glslNumber).join(', ')} ) ) );
 gl_FragColor.rgb = sRGBTransferEOTF( vec4( toneShown, 1.0 ) ).rgb;`;

/** A material with the texture of a model, or with one flat color. The tint comes after the tones, so white is white in the shade too. */
export function toonMaterial(look: { map: THREE.Texture } | { color: number }): ToonLook {
  const material = new THREE.MeshToonMaterial(look);
  const tintColor = { value: new THREE.Color(0xffffff) };
  const tintAmount = { value: 0 };
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, { tintColor, tintAmount });
    shader.fragmentShader = `uniform vec3 tintColor;\nuniform float tintAmount;\n${tonesGlsl()}${shader.fragmentShader.replace(
      '#include <opaque_fragment>',
      `#include <opaque_fragment>${SHOW_TONE}\n gl_FragColor.rgb = mix( gl_FragColor.rgb, tintColor, tintAmount );`,
    )}`;
  };
  material.customProgramCacheKey = () => 'toon-tones';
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
