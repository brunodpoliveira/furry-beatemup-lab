// The toon material with four flat tones (`tones.ts` has the numbers), and the outline in the deep tone of the color under it.

import * as THREE from 'three';
import { glslNumber, TONE_TABLE, tonesGlsl, type ToneTable } from './tones.ts';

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

/** The color of a mesh: the texture of a model, or one flat color. `tone` multiplies the texture. */
export type Paint = { readonly map: THREE.Texture; readonly tone?: THREE.Color | undefined } | { readonly color: number };

const paintOf = (paint: Paint): { map: THREE.Texture; color: THREE.Color } | { color: number } =>
  'map' in paint ? { map: paint.map, color: paint.tone ?? new THREE.Color(0xffffff) } : { color: paint.color };

/** The way to the light in the frame of the camera. It is the same for each fighter: the lights of the scene do not change the tones. */
const TO_LIGHT = new THREE.Vector3(...TONE_TABLE.light).normalize();

/** Reads the base color of the tones. The tones use the colors of the screen, and the shader uses linear colors. */
const READ_BASE = `
 vec3 toneShown = sRGBTransferOETF( vec4( clamp( diffuseColor.rgb, 0.0, 1.0 ), 1.0 ) ).rgb;
 #ifdef USE_MAP
  toneShown = toneBase( toneShown );
 #endif`;

/** Shows the flat tone in place of the light of three. */
const SHOW_TONE = `${READ_BASE}
 toneShown = toneOf( toneShown, dot( normal, vec3( ${TO_LIGHT.toArray().map(glslNumber).join(', ')} ) ) );
 gl_FragColor.rgb = sRGBTransferEOTF( vec4( toneShown, 1.0 ) ).rgb;`;

/** A material with the texture of a model, or with one flat color. The tint comes after the tones, so white is white in the shade too. */
export function toonMaterial(paint: Paint): ToonLook {
  const material = new THREE.MeshToonMaterial(paintOf(paint));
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

/**
 * The outline (the look rule L9). Its width is `dots`, and the height of the picture has `lines` dots.
 * Its value goes from `low` for a black base color to `high` for the lightest one.
 * Proposal, not confirmed by Bruno: each number.
 */
export const OUTLINE = { dots: 1, lines: 240, low: 0.1, high: 0.23 } as const;

/** The table of the tones with the value of the outline in the deep tone. The hue and the saturation stay those of the deep tone. */
export const LINE_TABLE: ToneTable = (() => {
  const [light, middle, shade, deep] = TONE_TABLE.tones;
  const value = OUTLINE.high - OUTLINE.low;
  return { ...TONE_TABLE, tones: [light, middle, shade, { ...deep, value, greyValue: value, add: OUTLINE.low }] };
})();

/**
 * `outlineWay( m, n )` is the way out of the body in the picture, with the length 1.
 * `m` goes from the mesh to the camera, and `n` is the normal of the mesh.
 * The normal goes through the cofactors of `m`. So the way stays square to a body that a bone or a size makes wide or flat.
 * A mirror changes the sign of the cofactors, and `side` changes it back.
 * The text uses only numbers, `vec2( )`, `m[ i ]`, `.x .y .z`, `?:` and the functions `cross dot sqrt`. So a test can run it.
 */
export const OUTLINE_WAY = `
vec2 outlineWay( mat3 m, vec3 n ) {
  vec3 a = cross( m[ 1 ], m[ 2 ] );
  vec3 b = cross( m[ 2 ], m[ 0 ] );
  vec3 c = cross( m[ 0 ], m[ 1 ] );
  float side = dot( m[ 0 ], a ) < 0.0 ? -1.0 : 1.0;
  float x = side * ( a.x * n.x + b.x * n.y + c.x * n.z );
  float y = side * ( a.y * n.x + b.y * n.y + c.y * n.z );
  float size = sqrt( x * x + y * y );
  return size > 0.0 ? vec2( x / size, y / size ) : vec2( 0.0, 0.0 );
}
`;

/** The picture is 2 units high in the shader. The factor `w` takes the distance to the camera out of the width. */
const MOVE_OUT = `
 gl_Position.xy += outlineWay( mat3( modelViewMatrix ) * mat3( skinMatrix ), normal )
  * vec2( projectionMatrix[ 0 ][ 0 ] / projectionMatrix[ 1 ][ 1 ], 1.0 ) * ${glslNumber((2 * OUTLINE.dots) / OUTLINE.lines)} * gl_Position.w;`;

/** The outline of a skinned mesh: its back faces, moved out in the picture. The tint of a hit does not change it. */
export function outlineMaterial(paint: Paint): THREE.MeshBasicMaterial {
  const material = new THREE.MeshBasicMaterial({ ...paintOf(paint), side: THREE.BackSide });
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = `${OUTLINE_WAY}${shader.vertexShader.replace('#include <project_vertex>', `#include <project_vertex>${MOVE_OUT}`)}`;
    shader.fragmentShader = `${tonesGlsl(LINE_TABLE)}${shader.fragmentShader.replace(
      '#include <opaque_fragment>',
      `#include <opaque_fragment>${READ_BASE}\n gl_FragColor.rgb = sRGBTransferEOTF( vec4( toneOf( toneShown, -1.0 ), 1.0 ) ).rgb;`,
    )}`;
  };
  material.customProgramCacheKey = () => 'outline-tones';
  return material;
}
