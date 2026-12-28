// The floor rule: it puts the lowest part of a pose on the floor. So a key pose needs no exact hip height,
// and each body type stands on its own feet. Pure: no DOM and no Three.js.

import { STAND } from '../rig/poses.ts';
import { sample, type Sample } from '../rig/sampler.ts';
import { bodyLength, hipsHeight, type Body, type Joint } from '../rig/skeleton.ts';

/** The parts that can touch the floor, with the distance from the joint to the skin in metres. */
const SUPPORTS: readonly (readonly [Joint, number])[] = [
  ['toeL', 0], ['toeR', 0], ['footL', 0.05], ['footR', 0.05], ['shinL', 0.06], ['shinR', 0.06],
  ['hips', 0.13], ['chest', 0.13], ['head', 0.08], ['headTop', 0.06],
  ['forearmL', 0.04], ['forearmR', 0.04], ['handEndL', 0.02], ['handEndR', 0.02],
];

const lowest = (s: Sample, body: Body): number => Math.min(...SUPPORTS.map(([joint, skin]) => s.pos[joint].y - skin * body.thick));

/** The model stands on the floor in the pose STAND, so the lowest point of that pose is the floor. */
const floors = new WeakMap<Body, number>();
function floorOf(body: Body): number {
  let floor = floors.get(body);
  if (floor === undefined) floors.set(body, floor = lowest(sample(STAND, 0, body), body));
  return floor;
}

function raise(s: Sample, by: number): Sample {
  if (by === 0) return s;
  const pos = Object.fromEntries(Object.entries(s.pos).map(([joint, p]) => [joint, { ...p, y: p.y + by }])) as Sample['pos'];
  return { pos, rot: s.rot };
}

/** On the ground: the pose touches the floor. A root y above 0 lifts it off the floor. */
export function onGround(s: Sample, body: Body): Sample {
  const lift = Math.max(0, s.pos.hips.y - hipsHeight(body));
  return raise(s, floorOf(body) + lift - lowest(s, body));
}

/** In the floor: a body on the ground goes `depth` metres of the normal body under the place that the floor rule gives it. */
export const sunk = (s: Sample, depth: number, body: Body): Sample => raise(s, -depth * bodyLength(body, 'leg'));

/** In the air at `height` metres: the root y moves the hips, and no part goes through the floor. */
export function inAir(s: Sample, height: number, body: Body): Sample {
  return raise(s, Math.max(0, floorOf(body) - height - lowest(s, body)));
}
