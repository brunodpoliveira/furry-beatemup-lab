// The slime with a target inside: the body swells around a ball of the size of the target. Pure: no DOM and no Three.js.

import { add, lerp, scale, sub } from './math.ts';
import { samplePod } from './slime-pod.ts';
import type { SlimeSample } from './slime-sampler.ts';
import { SLIME_BASE, SLIME_HEIGHT, SLIME_SEGMENT } from './slime-skeleton.ts';

/** What the body holds, in metres from the place of the slime. */
export interface Swallowed {
  readonly x: number;
  readonly y: number;
  readonly radius: number;
  /** 0: the body only starts to close over it. 1: it is in the middle of the body. */
  readonly pulled: number;
}

/** Half of the width of the body over its base, in metres of the skeleton. */
const COLUMN = 0.27;
/** The ball with the skin of the body around it, as a factor. */
const SKIN = 1.08;
/** The factor of the width of the base. */
const RIM = 1.28;

/**
 * The pose with a ball inside. The height and the width of the pose still work on it, so a squash presses the ball too.
 * While the pull lasts, the front of the body reaches over the place of the target.
 */
export function swell(s: SlimeSample, { x, y, radius, pulled }: Swallowed): SlimeSample {
  const skin = radius * SKIN;
  const taller = Math.max(1, (2 * skin) / SLIME_HEIGHT);
  const high = lerp(1, taller, pulled);
  const root = s.points[0];
  const points = root ? s.points.map((p) => add(root, scale(sub(p, root), high))) : s.points;
  const wide = s.wide.map((across, k) => {
    // The rim on the floor is wide already. It grows less than the body.
    if (k === 0) return across * lerp(1, RIM, pulled);
    const over = (SLIME_BASE + k * SLIME_SEGMENT) * taller - skin;
    // The body stands on its lower half, so that half is not as round as the ball.
    const off = over < 0 ? over / 2 : over;
    const ball = Math.sqrt(Math.max(0, skin * skin - off * off)) / COLUMN;
    return across * lerp(1, Math.max(1, ball), pulled);
  });
  const swollen = { ...s, points, wide, long: s.long * high };
  if (pulled >= 1) return swollen;
  const front = { from: [0, radius * 0.8, 0], to: [x, y + radius, 0], thick: [0.25, radius * 0.8, radius] } as const;
  return { ...swollen, pod: samplePod(front, front, 0, 0, 1) };
}
