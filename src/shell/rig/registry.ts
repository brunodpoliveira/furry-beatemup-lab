// The one table of the rigs, by body plan. The view selects the rig of a fighter here.
// A body plan with no rig keeps the plain body of the view. To add a rig, add its row to PLAN_RIGS.

import type * as THREE from 'three';
import type { BodyPlan } from '../../content/schema.ts';
import type { FighterState, GameState, StepContext } from '../../core/index.ts';
import { poseOf } from '../anim/animate.ts';
import { heldTarget } from '../anim/held-target.ts';
import { hiddenTarget } from '../anim/hidden-target.ts';
import { quadPoseOf } from '../anim/quad-animate.ts';
import { slimePoseOf } from '../anim/slime-animate.ts';
import { tentaclePoseOf } from '../anim/tentacle-animate.ts';
import { loadFighterModel } from './model.ts';
import { loadQuadModel } from './quad-model.ts';
import type { Body } from './skeleton.ts';
import { loadSlimeModel } from './slime-model.ts';
import { loadTentacleModel } from './tentacle-model.ts';
import type { ToonLook } from './toon.ts';

/** Core lengths are tenths of a millimetre. The view uses metres. */
const M = 1 / 10000;

export interface FigureLook {
  readonly body: Body;
  /** The standing box of the fighter, in metres. The model fits it. */
  readonly width: number;
  readonly height: number;
  /** One flat color in place of the texture. */
  readonly color?: number;
}

/** A fighter in the scene. */
export interface Figure {
  /** The feet of the standing pose are at the origin, and the model faces +x. */
  readonly object: THREE.Object3D;
  /** Shows the pose of a core state. `state` has the other fighters, for a body that holds one of them. */
  show(f: FighterState, ctx: StepContext, state: GameState): void;
  /** True: the body itself is the beam of its moves, so the view draws no beam. */
  readonly drawsBeam?: boolean;
  /** One flat color over the body, or null for the normal look. */
  setTint: ToonLook['setTint'];
}

/** Makes the figures of one body plan. They share the geometry and the textures. */
export type FigureMaker = (look: FigureLook) => Figure;

export interface PlanRig {
  /** The name of the model in an error text. */
  readonly name: string;
  /** Loads the files of the model. The view calls it one time. */
  load(): Promise<FigureMaker>;
}

export const PLAN_RIGS: Readonly<Partial<Record<BodyPlan, PlanRig>>> = {
  biped: {
    name: 'fox',
    async load() {
      const source = await loadFighterModel(new URL('../../../art/model3d/fox_rigged.glb', import.meta.url).href);
      return (look) => {
        const model = source.create(look);
        return { object: model.object, setTint: model.setTint, show: (f, ctx) => model.pose(poseOf(f, ctx)) };
      };
    },
  },
  quad: {
    name: 'quadruped',
    async load() {
      const source = await loadQuadModel(new URL('../../../art/plans/quad.glb', import.meta.url).href);
      return (look) => {
        const model = source.create(look);
        return { object: model.object, setTint: model.setTint, show: (f, ctx) => model.pose(quadPoseOf(f, ctx), f.grounded ? null : f.pos.y * M) };
      };
    },
  },
  slime: {
    name: 'slime',
    async load() {
      const source = await loadSlimeModel(new URL('../../../art/plans/slime.glb', import.meta.url).href);
      return (look) => {
        const model = source.create(look);
        return {
          object: model.object, setTint: model.setTint, drawsBeam: true,
          show: (f, ctx, state) => model.pose(slimePoseOf(f, ctx, hiddenTarget(f, state, ctx)), f.grounded ? null : f.pos.y * M),
        };
      };
    },
  },
  tentacle: {
    name: 'tentacle creature',
    async load() {
      const source = await loadTentacleModel(
        new URL('../../../art/plans/tent_core.glb', import.meta.url).href,
        new URL('../../../art/plans/tent_arm.glb', import.meta.url).href,
      );
      return (look) => {
        const model = source.create(look);
        return {
          object: model.object, setTint: model.setTint, drawsBeam: true,
          show: (f, ctx, state) => model.pose(tentaclePoseOf(f, ctx, heldTarget(f, state, ctx))),
        };
      };
    },
  },
};
