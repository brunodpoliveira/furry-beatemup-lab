// The toon material with four flat tones (`tones.ts` has the numbers), and the outline in the deep tone of the color under it.
// A texture shows only the base colors of its palette (`palette.ts`). A second color set shows the same palette with other hues.

import * as THREE from 'three';
import { dotGrid, LOOK } from '../look/settings.ts';
import { findPalette, inColorSet, PALETTE_GLSL, PALETTE_RULE, paletteKey, surfaceColors, type Palette, type SurfaceColor } from './palette.ts';
import { glslNumber, TONE_TABLE, tonesGlsl, type StageTones, type ToneTable } from './tones.ts';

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

/**
 * The color of a mesh: the texture of a model, or one flat color. `tone` multiplies the texture.
 * With a `palette`, each color of the texture shows as the nearest base color. The palette fits the texture times the tone.
 */
export type Paint =
  | { readonly map: THREE.Texture; readonly tone?: THREE.Color | undefined; readonly palette?: Palette | null }
  | { readonly color: number };

/** A material that can get another paint later. */
export interface Painted<M extends THREE.Material> {
  readonly material: M;
  setPaint(paint: Paint): void;
}

export interface ToonLook extends Painted<THREE.MeshToonMaterial> {
  /** Null: no tint. It changes a uniform only, so it costs no new shader. */
  setTint(tint: Tint | null): void;
  /** The tones go this part of the way to the shade color of the stage. 0: the full tones. It changes a uniform only. */
  setDull(part: number): void;
}

/** The way to the light in the frame of the camera. It is the same for each fighter: the lights of the scene do not change the tones. */
const TO_LIGHT = new THREE.Vector3(...TONE_TABLE.light).normalize();

/** Reads the base color of the tones. The tones use the colors of the screen, and the shader uses linear colors. */
const READ_BASE = `
 vec3 toneShown = sRGBTransferOETF( vec4( clamp( diffuseColor.rgb, 0.0, 1.0 ), 1.0 ) ).rgb;
 #ifdef USE_MAP
  toneShown = toneBase( toneShown );
 #endif`;

/** Moves the base color to the nearest one of the palette. */
const READ_PALETTE = `
 toneShown = paletteBase( toneShown );`;

/** The two colors of the stage (rule W3). All bodies share these uniforms. With `stageOn` at 0, no stage changes the tones. */
const stageUniforms = { stageLight: { value: new THREE.Vector3() }, stageShade: { value: new THREE.Vector3() }, stageOn: { value: 0 } };

/** Gives the tones of all bodies the light and the shade of a stage. Null: no stage. The outline keeps its own dark tone. */
export function setStageTones(stage: StageTones | null): void {
  stageUniforms.stageOn.value = stage ? 1 : 0;
  if (!stage) return;
  const { light, shade } = stage;
  stageUniforms.stageLight.value.set(light.r, light.g, light.b);
  stageUniforms.stageShade.value.set(shade.r, shade.g, shade.b);
}

/** Shows the flat tone in place of the light of three. `dull` makes it duller. With no stage, there is no shade color, so `dull` does nothing. */
const SHOW_TONE = `
 toneShown = toneOnStage( toneShown, dot( normal, vec3( ${TO_LIGHT.toArray().map(glslNumber).join(', ')} ) ), stageLight, stageShade, stageOn );
 toneShown = toneDull( toneShown, stageShade, stageOn * dull );
 gl_FragColor.rgb = sRGBTransferEOTF( vec4( toneShown, 1.0 ) ).rgb;`;

interface Painter {
  setPaint(paint: Paint): void;
  /** The shader text of the palette: its functions, and the lines that read the base color. */
  text(): { readonly functions: string; readonly read: string };
  readonly uniforms: Record<string, THREE.IUniform>;
}

/** Gives a material its paint, now and later. */
function painter(material: THREE.MeshToonMaterial | THREE.MeshBasicMaterial): Painter {
  const vectors = (): THREE.Vector3[] => Array.from({ length: PALETTE_RULE.most }, () => new THREE.Vector3());
  const [keys, shown] = [vectors(), vectors()];
  let hasPalette = false;
  material.customProgramCacheKey = () => `${material.type} tones${hasPalette ? ' palette' : ''}`;
  return {
    uniforms: { paletteKeys: { value: keys }, paletteShown: { value: shown } },
    text: () => (hasPalette ? { functions: PALETTE_GLSL, read: READ_BASE + READ_PALETTE } : { functions: '', read: READ_BASE }),
    setPaint(paint) {
      const palette = ('map' in paint && paint.palette) || [];
      hasPalette = palette.length > 0;
      for (let i = 0; i < PALETTE_RULE.most; i++) {
        const base = palette[Math.min(i, palette.length - 1)];
        if (!base) break;
        keys[i]?.set(...paletteKey(base.found));
        shown[i]?.set(base.shown.r, base.shown.g, base.shown.b);
      }
      material.map = 'map' in paint ? paint.map : null;
      if ('map' in paint) material.color.copy(paint.tone ?? new THREE.Color(0xffffff));
      else material.color.set(paint.color);
      // A flat color, a texture and a texture with a palette each have another shader.
      material.needsUpdate = true;
    },
  };
}

/** A material with the texture of a model, or with one flat color. The tint comes after the tones, so white is white in the shade too. */
export function toonMaterial(paint: Paint): ToonLook {
  const material = new THREE.MeshToonMaterial();
  const { setPaint, text, uniforms } = painter(material);
  setPaint(paint);
  const tintColor = { value: new THREE.Color(0xffffff) };
  const tintAmount = { value: 0 };
  const dull = { value: 0 };
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms, stageUniforms, { tintColor, tintAmount, dull });
    const { functions, read } = text();
    shader.fragmentShader = `uniform vec3 tintColor;\nuniform float tintAmount;\nuniform float dull;\nuniform vec3 stageLight;\nuniform vec3 stageShade;\nuniform float stageOn;\n${tonesGlsl()}${functions}${shader.fragmentShader.replace(
      '#include <opaque_fragment>',
      `#include <opaque_fragment>${read}${SHOW_TONE}\n gl_FragColor.rgb = mix( gl_FragColor.rgb, tintColor, tintAmount );`,
    )}`;
  };
  return {
    material,
    setPaint,
    setTint(tint) {
      tintAmount.value = tint?.amount ?? 0;
      if (tint) tintColor.value.set(tint.color);
    },
    setDull(part) {
      dull.value = part;
    },
  };
}

/**
 * The outline (the look rule L9). Its width is `dots`, in dots of the picture.
 * Its value goes from `low` for a black base color to `high` for the lightest one.
 * Proposal, not confirmed by Bruno: each number.
 */
export const OUTLINE = { dots: 1, low: 0.1, high: 0.23 } as const;

/** The height of the picture in dots. All outlines share this uniform. Before the first `setOutlineLines`, it is the grid of the settings. */
const outlineLines: THREE.IUniform<number> = { value: dotGrid(LOOK.lines, LOOK.lines, LOOK.dot).rows };

/** Gives the outlines the height of the picture in dots, so they are `OUTLINE.dots` wide with each size of a dot. */
export function setOutlineLines(rows: number): void {
  outlineLines.value = rows;
}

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
  * vec2( projectionMatrix[ 0 ][ 0 ] / projectionMatrix[ 1 ][ 1 ], 1.0 ) * ${glslNumber(2 * OUTLINE.dots)} / outlineLines * gl_Position.w;`;

/** The outline of a skinned mesh: its back faces, moved out in the picture. The tint of a hit does not change it. */
export function outlineMaterial(paint: Paint): Painted<THREE.MeshBasicMaterial> {
  const material = new THREE.MeshBasicMaterial({ side: THREE.BackSide });
  const { setPaint, text, uniforms } = painter(material);
  setPaint(paint);
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms, { outlineLines });
    const { functions, read } = text();
    shader.vertexShader = `uniform float outlineLines;\n${OUTLINE_WAY}${shader.vertexShader.replace('#include <project_vertex>', `#include <project_vertex>${MOVE_OUT}`)}`;
    shader.fragmentShader = `${tonesGlsl(LINE_TABLE)}${functions}${shader.fragmentShader.replace(
      '#include <opaque_fragment>',
      `#include <opaque_fragment>${read}\n gl_FragColor.rgb = sRGBTransferEOTF( vec4( toneOf( toneShown, -1.0 ), 1.0 ) ).rgb;`,
    )}`;
  };
  return { material, setPaint };
}

// --- the palette of a texture, and the color sets ---------------------------------------------------------------------

/** What a model file gives for the paint of a body. */
export interface BodyTexture {
  readonly map: THREE.Texture | null;
  readonly tone?: THREE.Color | undefined;
}

/** For each texture, the colors that its mesh shows, and the palette after the first use. */
const surfaces = new WeakMap<THREE.Texture, { readonly colors: readonly SurfaceColor[]; palette: Palette | null }>();

/** The search for the base colors reads a copy of the picture with this size at most. */
const READ_SIZE = 256;

/** Reads the colors of a texture where the mesh shows them. A loader calls it one time for each model, before the first body. */
export function readSurface(geometry: THREE.BufferGeometry, map: THREE.Texture | null): void {
  const [position, uv] = [geometry.getAttribute('position'), geometry.getAttribute('uv')];
  if (!map || !position || !uv) return;
  const image = map.image as ImageBitmap | HTMLImageElement;
  const small = Math.min(1, READ_SIZE / Math.max(image.width, image.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(image.width * small));
  canvas.height = Math.max(1, Math.round(image.height * small));
  const pen = canvas.getContext('2d', { willReadFrequently: true });
  if (!pen) throw new Error('the browser gives no 2D canvas for the colors of a model');
  pen.drawImage(image, 0, 0, canvas.width, canvas.height);
  const { data: pixels, width, height } = pen.getImageData(0, 0, canvas.width, canvas.height);
  const points = new Float32Array(position.count * 3);
  const places = new Float32Array(position.count * 2);
  for (let i = 0; i < position.count; i++) {
    points[i * 3] = position.getX(i);
    points[i * 3 + 1] = position.getY(i);
    points[i * 3 + 2] = position.getZ(i);
    places[i * 2] = uv.getX(i);
    places[i * 2 + 1] = uv.getY(i);
  }
  const triangles = geometry.index?.array ?? Uint32Array.from({ length: position.count }, (_, i) => i);
  surfaces.set(map, { colors: surfaceColors({ points, uv: places, triangles, pixels, width, height }), palette: null });
}

/** The color of the screen after a factor on the linear color, as the material does it. */
function toned({ color: { r, g, b }, weight }: SurfaceColor, tone: THREE.Color): SurfaceColor {
  const c = new THREE.Color().setRGB(r, g, b, THREE.SRGBColorSpace).multiply(tone);
  c.setRGB(Math.min(1, c.r), Math.min(1, c.g), Math.min(1, c.b)).convertLinearToSRGB();
  return { color: { r: c.r, g: c.g, b: c.b }, weight };
}

/** The palette of a texture. Null: no loader read its colors. All parts of a model that share a texture share its palette. */
function paletteOf({ map, tone }: BodyTexture): Palette | null {
  const surface = map && surfaces.get(map);
  if (!surface) return null;
  surface.palette ??= findPalette(tone ? surface.colors.map((c) => toned(c, tone)) : surface.colors);
  return surface.palette;
}

/** The materials of one body. */
export interface BodyMaterials {
  readonly body: THREE.MeshToonMaterial;
  readonly line: THREE.MeshBasicMaterial;
  readonly setTint: ToonLook['setTint'];
}

/** What the view can change on a body after its start. `bodyMaterials` makes one for each body. */
interface Wearer {
  wear(set: number): void;
  readonly setDull: ToonLook['setDull'];
}
const wearers = new WeakMap<THREE.Object3D, Wearer>();

/** Makes the materials of a body: the texture of the model, or one flat color in its place. `wearColorSet` and `dullTones` find them by `owner`. */
export function bodyMaterials(owner: THREE.Object3D, texture: BodyTexture, color?: number): BodyMaterials {
  const { map, tone } = texture;
  const textured = (set: number): Paint | null => {
    if (!map) return null;
    const palette = paletteOf(texture);
    return { map, tone, palette: palette && inColorSet(palette, set) };
  };
  const paint = (color === undefined ? textured(0) : null) ?? { color: color ?? 0xffffff };
  const [body, line] = [toonMaterial(paint), outlineMaterial(paint)];
  wearers.set(owner, {
    wear(set) {
      const other = textured(set);
      if (!other) return;
      body.setPaint(other);
      line.setPaint(other);
    },
    setDull: body.setDull,
  });
  return { body: body.material, line: line.material, setTint: body.setTint };
}

/** Shows a figure in a color set of `COLOR_SETS`, also a figure that has one flat color. A body with no texture keeps its flat color. */
export function wearColorSet(figure: THREE.Object3D, set: number): void {
  figure.traverse((o) => wearers.get(o)?.wear(set));
}

/** Moves the tones of a figure this part of the way to the shade color of the stage. The outline keeps its dark tone, so the form stays clear. */
export function dullTones(figure: THREE.Object3D, part: number): void {
  figure.traverse((o) => wearers.get(o)?.setDull(part));
}
