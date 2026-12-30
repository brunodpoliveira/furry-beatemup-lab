// The four flat tones of the toon material (the look rules L1 to L8). Pure: one table feeds the function here and the shader text.
// Proposal, not confirmed by Bruno: each number of `TONE_TABLE`.

/** A color as the screen shows it (sRGB). Each channel is from 0 to 1. */
export interface Rgb {
  readonly r: number;
  readonly g: number;
  readonly b: number;
}

/** One tone, as a change of the base color. */
export interface Tone {
  /** The tone shows where the cosine of the angle to the light is above this. The darkest tone has no limit. */
  readonly above: number;
  /** The hue goes toward this hue, by `turn` at most. In degrees. */
  readonly toward: number;
  readonly turn: number;
  /** The saturation: a factor, then the lowest value. */
  readonly sat: number;
  readonly minSat: number;
  /** The value: a factor, then an addition. */
  readonly value: number;
  readonly add: number;
  /** The same for a color with no hue: the hue that it goes toward, the most degrees of that turn, and the value factor. */
  readonly greyHue: number;
  readonly greyTurn: number;
  readonly greyValue: number;
  /** The part of the way to the light color of the stage, and then to its shade color (rule W3). With no stage, they do nothing. */
  readonly toLight: number;
  readonly toShade: number;
}

/** The light color and the shade color of a stage, as the screen shows them. */
export interface StageTones {
  readonly light: Rgb;
  readonly shade: Rgb;
}

export interface ToneTable {
  /** From light to dark. */
  readonly tones: readonly [light: Tone, middle: Tone, shade: Tone, deep: Tone];
  /** A color has no hue at or below the saturation `full`. At `none` and above, it has one. The rules mix between the two. */
  readonly grey: { readonly full: number; readonly none: number };
  /** The change of a texture color before the tones. The value loses `cut`, and then it goes up by the factor `value`. */
  readonly texture: { readonly sat: number; readonly cut: number; readonly value: number };
  /** The steps of each color channel. */
  readonly steps: number;
  /** The way to the light in the frame of the camera: x to the right, y up, z to the camera. */
  readonly light: readonly [x: number, y: number, z: number];
}

const YELLOW = 60;
const VIOLET = 260;

export const TONE_TABLE: ToneTable = {
  tones: [
    { above: 0.74, toward: YELLOW, turn: 14, sat: 0.78, minSat: 0, value: 1.14, add: 0.08, greyHue: YELLOW, greyTurn: 14, greyValue: 1.14, toLight: 0.14, toShade: 0 },
    { above: 0.22, toward: YELLOW, turn: 0, sat: 1, minSat: 0, value: 1, add: 0, greyHue: YELLOW, greyTurn: 0, greyValue: 1, toLight: 0.04, toShade: 0 },
    { above: -0.36, toward: VIOLET, turn: 25, sat: 1.18, minSat: 0.3, value: 0.6, add: 0, greyHue: 238, greyTurn: 180, greyValue: 0.78, toLight: 0, toShade: 0.14 },
    { above: -1, toward: VIOLET, turn: 43, sat: 1.28, minSat: 0.45, value: 0.36, add: 0, greyHue: 252, greyTurn: 180, greyValue: 0.52, toLight: 0, toShade: 0.18 },
  ],
  grey: { full: 0.08, none: 0.2 },
  texture: { sat: 1.55, cut: 0.06, value: 1.42 },
  steps: 16,
  light: [-0.58, 0.68, 0.45],
};

const clamp01 = (v: number): number => Math.min(1, Math.max(0, v));
const fract = (v: number): number => v - Math.floor(v);
const mix = (a: number, b: number, t: number): number => a + (b - a) * t;

/** Hue, saturation and value, each from 0 to 1. A color with no hue has the hue 0. */
export function toHsv({ r, g, b }: Rgb): { h: number; s: number; v: number } {
  const v = Math.max(r, g, b);
  const d = v - Math.min(r, g, b);
  if (d <= 0) return { h: 0, s: 0, v };
  const h = v === r ? (g - b) / d : v === g ? 2 + (b - r) / d : 4 + (r - g) / d;
  return { h: fract(h / 6), s: d / v, v };
}

/** One channel of a color. `offset` is 1 for red, 2/3 for green and 1/3 for blue. */
const channel = (h: number, s: number, v: number, offset: number): number =>
  v * (1 - s * (1 - clamp01(Math.abs(fract(h + offset) * 6 - 3) - 1)));

/** The index of the tone: 0 is light, 3 is deep. */
export function toneIndex(cosine: number, { tones }: ToneTable = TONE_TABLE): 0 | 1 | 2 | 3 {
  return cosine > tones[0].above ? 0 : cosine > tones[1].above ? 1 : cosine > tones[2].above ? 2 : 3;
}

/** The base color of a texture color (L6): more saturation and the full range of value. */
export function textureBase(color: Rgb, { texture }: ToneTable = TONE_TABLE): Rgb {
  const { h, s, v } = toHsv(color);
  const [sat, value] = [clamp01(s * texture.sat), clamp01((v - texture.cut) * texture.value)];
  return { r: channel(h, sat, value, 1), g: channel(h, sat, value, 2 / 3), b: channel(h, sat, value, 1 / 3) };
}

/** The flat tone of a base color where the light comes at this cosine (L1 to L5, L7). A stage pulls it toward its two colors (W3). */
export function toneColor(base: Rgb, cosine: number, table: ToneTable = TONE_TABLE, stage: StageTones | null = null): Rgb {
  const tone = table.tones[toneIndex(cosine, table)];
  const { h, s, v } = toHsv(base);
  const { full, none } = table.grey;
  const grey = 1 - clamp01((s - full) / (none - full));
  // The short way round the circle of hues. With no hue, a dark tone takes the blue of the table.
  const away = fract(mix(tone.toward, tone.greyHue, grey) / 360 - h + 0.5) - 0.5;
  const most = mix(tone.turn, tone.greyTurn, grey) / 360;
  const hue = fract(h + Math.min(most, Math.max(-most, away)));
  const sat = clamp01(Math.max(s * tone.sat, tone.minSat));
  const value = clamp01(v * mix(tone.value, tone.greyValue, grey) + tone.add);
  const last = table.steps - 1;
  const step = (offset: number, c: keyof Rgb): number => {
    const own = channel(hue, sat, value, offset);
    const shown = stage ? mix(mix(own, stage.light[c], tone.toLight), stage.shade[c], tone.toShade) : own;
    return Math.floor(shown * last + 0.5) / last;
  };
  return { r: step(1, 'r'), g: step(2 / 3, 'g'), b: step(1 / 3, 'b') };
}

/**
 * A shown tone that goes `part` of the way to the shade color of the stage: a fighter on another plane (rule S8 of the planes design).
 * It comes after the 16 steps of a channel. So the small steps of a plane change are equal, and the four tones stay flat.
 */
export const dullColor = (shown: Rgb, shade: Rgb, part: number): Rgb =>
  ({ r: mix(shown.r, shade.r, part), g: mix(shown.g, shade.g, part), b: mix(shown.b, shade.b, part) });

/** A number as GLSL: it always has a point. */
export function glslNumber(n: number): string {
  const text = n.toFixed(6);
  return Number(text) < 0 ? `(${text})` : text;
}

/**
 * The same functions as GLSL: `toneBase( color )` is `textureBase`, and `toneOf( base, cosine )` is `toneColor`.
 * `toneOnStage( base, cosine, light, shade, on )` is `toneColor` with a stage. With `on` at 0, there is no stage.
 * `toneDull( shown, shade, part )` is `dullColor`.
 * The text uses only numbers, `vec3( )`, `.r .g .b`, `?:` and the functions `min max clamp mix fract floor abs`.
 * So a test can run it, and it proves that the two give the same colors.
 */
export function tonesGlsl(table: ToneTable = TONE_TABLE): string {
  const n = glslNumber;
  const { tones, grey, texture, steps } = table;
  /** The value of one field for the tone of the cosine `c`. */
  const pick = (field: (tone: Tone) => number): string => {
    const [light, middle, shade, deep] = tones;
    return `( c > ${n(light.above)} ? ${n(field(light))} : c > ${n(middle.above)} ? ${n(field(middle))} : c > ${n(shade.above)} ? ${n(field(shade))} : ${n(field(deep))} )`;
  };
  return `
float toneMost( vec3 c ) { return max( c.r, max( c.g, c.b ) ); }
float toneRange( vec3 c ) { return toneMost( c ) - min( c.r, min( c.g, c.b ) ); }
float toneHue( vec3 c ) {
  float v = toneMost( c );
  float d = toneRange( c );
  return d <= 0.0 ? 0.0 : fract( ( v == c.r ? ( c.g - c.b ) / d : v == c.g ? 2.0 + ( c.b - c.r ) / d : 4.0 + ( c.r - c.g ) / d ) / 6.0 );
}
float toneSat( vec3 c ) { return toneRange( c ) <= 0.0 ? 0.0 : toneRange( c ) / toneMost( c ); }
float toneChannel( float h, float s, float v, float offset ) {
  return v * ( 1.0 - s * ( 1.0 - clamp( abs( fract( h + offset ) * 6.0 - 3.0 ) - 1.0, 0.0, 1.0 ) ) );
}
vec3 toneBase( vec3 c ) {
  float h = toneHue( c );
  float s = clamp( toneSat( c ) * ${n(texture.sat)}, 0.0, 1.0 );
  float v = clamp( ( toneMost( c ) - ${n(texture.cut)} ) * ${n(texture.value)}, 0.0, 1.0 );
  return vec3( toneChannel( h, s, v, 1.0 ), toneChannel( h, s, v, 2.0 / 3.0 ), toneChannel( h, s, v, 1.0 / 3.0 ) );
}
float toneStep( float x ) { return floor( x * ${n(steps - 1)} + 0.5 ) / ${n(steps - 1)}; }
vec3 toneSmooth( vec3 base, float c ) {
  float h = toneHue( base );
  float s = toneSat( base );
  float grey = 1.0 - clamp( ( s - ${n(grey.full)} ) / ${n(grey.none - grey.full)}, 0.0, 1.0 );
  float away = fract( mix( ${pick((t) => t.toward / 360)}, ${pick((t) => t.greyHue / 360)}, grey ) - h + 0.5 ) - 0.5;
  float most = mix( ${pick((t) => t.turn / 360)}, ${pick((t) => t.greyTurn / 360)}, grey );
  float hue = fract( h + clamp( away, -most, most ) );
  float sat = clamp( max( s * ${pick((t) => t.sat)}, ${pick((t) => t.minSat)} ), 0.0, 1.0 );
  float value = clamp( toneMost( base ) * mix( ${pick((t) => t.value)}, ${pick((t) => t.greyValue)}, grey ) + ${pick((t) => t.add)}, 0.0, 1.0 );
  return vec3( toneChannel( hue, sat, value, 1.0 ), toneChannel( hue, sat, value, 2.0 / 3.0 ), toneChannel( hue, sat, value, 1.0 / 3.0 ) );
}
vec3 toneSteps( vec3 v ) { return vec3( toneStep( v.r ), toneStep( v.g ), toneStep( v.b ) ); }
vec3 toneOf( vec3 base, float c ) { return toneSteps( toneSmooth( base, c ) ); }
float tonePull( float own, float light, float shade, float warm, float cold ) { return mix( mix( own, light, warm ), shade, cold ); }
vec3 toneOnStage( vec3 base, float c, vec3 light, vec3 shade, float on ) {
  vec3 own = toneSmooth( base, c );
  float warm = on * ${pick((t) => t.toLight)};
  float cold = on * ${pick((t) => t.toShade)};
  return toneSteps( vec3( tonePull( own.r, light.r, shade.r, warm, cold ), tonePull( own.g, light.g, shade.g, warm, cold ), tonePull( own.b, light.b, shade.b, warm, cold ) ) );
}
vec3 toneDull( vec3 shown, vec3 shade, float part ) {
  return vec3( mix( shown.r, shade.r, part ), mix( shown.g, shade.g, part ), mix( shown.b, shade.b, part ) );
}
`;
}
