// The tentacle body plan of the lab: one core and six chains. Pure data: no DOM and no Three.js.
// Body frame: x = left of the character, y = up, z = forward. Lengths are metres.
// Four chains are legs: they hold the floor with their tips. Two chains are arms, and the creature holds them up.

import type { ChainPose } from './chain.ts';
import type { Triple } from './math.ts';
import { bodyLength, type Body } from './skeleton.ts';

export type LegChain = 'legFL' | 'legFR' | 'legBL' | 'legBR';
export type ArmChain = 'armL' | 'armR';
export type ChainName = LegChain | ArmChain;

export interface TentacleChain {
  /** The place of the root on the core, from the hips. */
  readonly at: Triple;
  readonly length: number;
  /** Segment i follows the hips of `lag * (i + 1)` frames before. */
  readonly lag: number;
  /** The body type scales the length of this group. */
  readonly group: 'leg' | 'arm';
  /** The shape with no other pose, in the body frame. */
  readonly rest: { readonly root: { readonly d: Triple }; readonly tip: { readonly d: Triple } } & ChainPose;
  /** The side of the body that the suckers face in the rest shape. */
  readonly suckers: Triple;
  /** The place of this chain in the round of the sway, so the two arms do not move together. */
  readonly swayAt: number;
}

/** The lab has 7 segments in a leg and 8 in an arm. All chains have 8 here, so the one tentacle model has one set of weights. */
export const TENTACLE_SEGMENTS = 8;

const leg = (x: 1 | -1, z: 1 | -1): TentacleChain => ({
  at: [0.12 * x, -0.12, 0.1 * z], length: 1.12, lag: 0, group: 'leg', suckers: [0, -1, 0], swayAt: 0,
  rest: { root: { d: [0.7 * x, 0.25, 0.7 * z] }, tip: { d: [0.42 * x, -1, 0.42 * z] } },
});
const arm = (x: 1 | -1): TentacleChain => ({
  at: [0.15 * x, 0.1, 0.06], length: 1.15, lag: 1, group: 'arm', suckers: [0, -0.6, 1], swayAt: x > 0 ? 0 : 0.35,
  rest: { root: { d: [0.6 * x, 0.75, 0.25] }, tip: { d: [0.3 * x, -0.5, 0.8] } },
});

export const TENTACLE_CHAINS: Readonly<Record<ChainName, TentacleChain>> = {
  legFL: leg(1, 1), legFR: leg(-1, 1), legBL: leg(1, -1), legBR: leg(-1, -1), armL: arm(1), armR: arm(-1),
};
export const LEG_NAMES: readonly LegChain[] = ['legFL', 'legFR', 'legBL', 'legBR'];
export const CHAIN_NAMES: readonly ChainName[] = [...LEG_NAMES, 'armL', 'armR'];

/** Makes a value for each chain. */
export function eachChain<T>(make: (name: ChainName) => T): Record<ChainName, T> {
  return {
    legFL: make('legFL'), legFR: make('legFR'), legBL: make('legBL'), legBR: make('legBR'), armL: make('armL'), armR: make('armR'),
  };
}

/** The core is a smooth egg. `at` is the height of its middle over the hips. */
export const CORE = { at: 0.14, height: 0.6, radius: 0.27 } as const;
/** The height of the hips in the stand. */
export const TENTACLE_HIPS = 0.72;

/** The height of the top of the core in the stand. The arms do not count. */
export const tentacleHeight = (body: Body): number =>
  TENTACLE_HIPS * bodyLength(body, 'leg') + (CORE.at + CORE.height / 2) * bodyLength(body, 'torso');

/** The radius of the tentacle model at a part of its length, for a length of 1. The root is the thick end. */
export const tentacleRadius = (part: number): number => 0.08 + (0.008 - 0.08) * part;
