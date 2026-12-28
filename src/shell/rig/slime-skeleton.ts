// The slime body plan of the lab: a base that sits on the floor and one chain that points up. Pure data: no DOM and no Three.js.
// Body frame: x = left of the character, y = up, z = forward. Lengths are metres.
// The slime has no legs. A squash makes the body low and wide, and a stretch makes it high and thin.

import type { ChainDef } from './chain.ts';

/** The height of the base: the part of the body under the first point of the chain. */
export const SLIME_BASE = 0.16;
/** The chain of the body. It starts at the top of the base. */
export const SLIME_BODY: ChainDef = { at: [0, 0, 0], segments: 4, length: 0.62, lag: 2 };
/** The height of the slime when it stands. */
export const SLIME_HEIGHT = SLIME_BASE + SLIME_BODY.length;
export const SLIME_SEGMENT = SLIME_BODY.length / SLIME_BODY.segments;
/** One bone at the top of the base, and one at the end of each segment. */
export const SLIME_BONES: readonly string[] = Array.from({ length: SLIME_BODY.segments + 1 }, (_, k) => `body${k}`);
