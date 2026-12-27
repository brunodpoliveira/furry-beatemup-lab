import { ESLint } from 'eslint';
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { axisAngle, between, length, multiply, normalize, rotate, slerp, sub, vec, type Quat, type Vec } from '../src/shell/rig/math.ts';
import { STANCE, STAND } from '../src/shell/rig/poses.ts';
import { sample, type Motion, type Sample } from '../src/shell/rig/sampler.ts';
import { BODIES, bodyLength, ENDS, hipsHeight, LIMBS, scaledOffset, SKELETON, TORSO, type Joint } from '../src/shell/rig/skeleton.ts';

const JOINTS = Object.keys(SKELETON) as Joint[];

const near = (a: Vec, b: Vec, digits = 9): void => {
  expect(a.x).toBeCloseTo(b.x, digits);
  expect(a.y).toBeCloseTo(b.y, digits);
  expect(a.z).toBeCloseTo(b.z, digits);
};
const dirOf = (s: Sample, from: Joint, to: Joint): Vec => normalize(sub(s.pos[to], s.pos[from]));

/** Moves 1 m along x and makes a half turn in 20 frames. */
const RUN: Motion = {
  name: 'run',
  keys: [
    { f: 0, root: { x: 0, y: 0, yaw: 0 }, pose: STANCE },
    { f: 20, e: 'lin', root: { x: 1, y: 0, yaw: 180 }, pose: { ...STANCE, forearmL: { w: [1, 0, 0] }, spine: [['x', 40]] } },
  ],
};

describe('the vector math', () => {
  it('gives the values of Three.js', () => {
    const a = normalize(vec([0.3, -0.8, 0.5]));
    const b = normalize(vec([-0.6, 0.2, 0.7]));
    const ta = new THREE.Vector3(a.x, a.y, a.z);
    const tb = new THREE.Vector3(b.x, b.y, b.z);
    const tq = new THREE.Quaternion().setFromUnitVectors(ta, tb);
    const tr = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), (70 * Math.PI) / 180);
    const same = (q: Quat, t: THREE.Quaternion): void => {
      near(q, t);
      expect(q.w).toBeCloseTo(t.w, 9);
    };
    const q = between(a, b);
    const r = axisAngle('y', 70);
    same(q, tq);
    same(r, tr);
    same(multiply(q, r), tq.clone().multiply(tr));
    same(slerp(q, r, 0.3), tq.clone().slerp(tr, 0.3));
    near(rotate(a, r), ta.clone().applyQuaternion(tr));
  });

  it('turns a vector to its opposite', () => {
    for (const t of [[1, 0, 0], [0, 1, 0], [0, 0, 1]] as const) near(rotate(vec(t), between(vec(t), vec([-t[0], -t[1], -t[2]]))), vec([-t[0], -t[1], -t[2]]));
  });
});

describe('the skeleton', () => {
  it('lists each parent before its child, and each joint one time', () => {
    const order: Joint[] = [...TORSO, ...LIMBS.map((l) => l.joint), ...ENDS];
    expect([...order].sort()).toEqual([...JOINTS].sort());
    for (const j of order) {
      const { parent } = SKELETON[j];
      if (parent) expect(order.indexOf(parent)).toBeLessThan(order.indexOf(j));
    }
  });

  it('is the same on the left and on the right', () => {
    for (const j of JOINTS.filter((n) => n.endsWith('L'))) {
      const [x, y, z] = SKELETON[j].offset;
      const right = SKELETON[`${j.slice(0, -1)}R` as Joint].offset;
      near(vec(right), { x: -x, y, z });
    }
  });

  it('scales each bone with its length group', () => {
    expect(length(scaledOffset('shinL', BODIES.normal))).toBeCloseTo(0.43, 9);
    expect(length(scaledOffset('shinL', BODIES.cub))).toBeCloseTo(0.43 * 0.55, 9);
    expect(length(scaledOffset('forearmR', BODIES.large))).toBeCloseTo(0.27 * 1.08, 9);
    // The shoulder has one scale for its width and one for its height.
    near(scaledOffset('upperArmL', BODIES.large), { x: 0.18 * 1.32, y: 0.18 * 1.12, z: 0 });
  });

  it('puts the hips higher for a larger body', () => {
    expect(hipsHeight(BODIES.normal)).toBeCloseTo(0.955, 9);
    expect(hipsHeight(BODIES.cub)).toBeLessThan(hipsHeight(BODIES.normal));
    expect(hipsHeight(BODIES.large)).toBeGreaterThan(hipsHeight(BODIES.normal));
  });
});

describe('the sampler', () => {
  it('keeps the bone lengths in every frame and for every body type', () => {
    for (const body of Object.values(BODIES)) {
      for (const f of [0, 3.5, 11, 20]) {
        const s = sample(RUN, f, body);
        for (const j of JOINTS) {
          const { parent } = SKELETON[j];
          if (parent) expect(length(sub(s.pos[j], s.pos[parent]))).toBeCloseTo(length(scaledOffset(j, body)), 9);
        }
      }
    }
  });

  it('gives the same pose for the same input, in any order', () => {
    const first = sample(RUN, 7, BODIES.normal);
    sample(RUN, 19, BODIES.large);
    sample(STAND, 0, BODIES.cub);
    expect(sample(RUN, 7, BODIES.normal)).toEqual(first);
  });

  it('points a limb along the direction of the key', () => {
    const s = sample(STAND, 0, BODIES.normal);
    // The hips of the stand turn only about y, by 55 degrees.
    near(dirOf(s, 'thighL', 'shinL'), rotate(normalize(vec([0.25, -0.9, 0.33])), axisAngle('y', 55)));
    // A `w` direction does not turn with the body.
    near(dirOf(sample(RUN, 20, BODIES.normal), 'forearmL', 'handL'), vec([1, 0, 0]));
  });

  it('lets a hand with no direction follow its forearm', () => {
    const s = sample(STAND, 0, BODIES.normal);
    near(dirOf(s, 'handL', 'handEndL'), dirOf(s, 'forearmL', 'handL'));
  });

  it('moves the hips between two keys, and holds the last key', () => {
    expect(sample(RUN, 0, BODIES.normal).pos.hips.x).toBe(0);
    expect(sample(RUN, 5, BODIES.normal).pos.hips.x).toBeCloseTo(0.25, 9);
    expect(sample(RUN, 5, BODIES.cub).pos.hips.x).toBeCloseTo(0.25 * bodyLength(BODIES.cub, 'leg'), 9);
    expect(sample(RUN, 90, BODIES.normal).pos.hips.x).toBeCloseTo(1, 9);
  });

  it('uses the two keys around the frame when a motion has more keys', () => {
    const at = (f: number, x: number): Motion['keys'][0] => ({ f, e: 'lin', root: { x, y: 0, yaw: 0 }, pose: STANCE });
    const motion: Motion = { name: 'steps', keys: [at(0, 0), at(10, 1), at(20, 5)] };
    const xs = [5, 10, 15, 20].map((f) => sample(motion, f, BODIES.normal).pos.hips.x);
    [0.5, 1, 3, 5].forEach((x, i) => expect(xs[i]).toBeCloseTo(x, 9));
  });

  it('drags the tail behind a motion of the hips', () => {
    const still = sample(STAND, 0, BODIES.normal);
    const slide: Motion = { name: 'slide', keys: [{ f: 0, root: { x: 0, y: -0.06, yaw: 55 }, pose: STANCE }, { f: 10, e: 'lin', root: { x: 1, y: -0.06, yaw: 55 }, pose: STANCE }] };
    const moved = sample(slide, 10, BODIES.normal);
    expect(moved.pos.tailEnd.x - moved.pos.hips.x).toBeLessThan(still.pos.tailEnd.x - still.pos.hips.x);
  });
});

describe('the standing pose', () => {
  it('faces +x and shows the chest to the camera', () => {
    const forward = rotate({ x: 0, y: 0, z: 1 }, sample(STAND, 0, BODIES.normal).rot.hips);
    expect(forward.x).toBeGreaterThan(0.7);
    expect(forward.z).toBeGreaterThan(0);
  });
});

describe('the pure rig modules', () => {
  it('import no Three.js and use no DOM', async () => {
    const eslint = new ESLint({
      cwd: process.cwd(),
      overrideConfig: {
        rules: {
          'no-restricted-imports': ['error', { patterns: ['three', 'three/*'] }],
          'no-restricted-globals': ['error', 'window', 'document', 'performance', 'fetch', 'Date', 'requestAnimationFrame'],
        },
      },
    });
    const results = await eslint.lintFiles(['math', 'skeleton', 'sampler', 'poses'].map((n) => `src/shell/rig/${n}.ts`));
    expect(results).toHaveLength(4);
    expect(results.flatMap((r) => r.messages)).toEqual([]);
  });
});
