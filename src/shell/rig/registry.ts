// The one table of the rigs, by body plan. A row of `skins.ts` gives the files, and `rigOf` gives the rig of the row.
// All species of a body plan share its loader and its poses.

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
import type { Skin } from './skins.ts';
import { loadSlimeModel, type SlimeModel } from './slime-model.ts';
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
  /**
   * Shows the pose of a core state. `state` has the other fighters, for a body that holds one of them. The places in it are in the space of
   * the figure. The scene shows the figure `scale` times as large, so a size in metres of the room needs a division by it.
   */
  show(f: FighterState, ctx: StepContext, state: GameState, scale: number): void;
  /** True: the body itself is the beam of its moves, so the view draws no beam. */
  readonly drawsBeam?: boolean;
  /** One flat color over the body, or null for the normal look. */
  setTint: ToonLook['setTint'];
}

/** Makes the figures of one model. They share the geometry and the textures. */
export type FigureMaker = (look: FigureLook) => Figure;

export interface LoadedModel {
  readonly make: FigureMaker;
  /** Frees the shared geometry and the textures. No figure of the model can be in the scene after this. */
  dispose(): void;
}

export interface PlanRig {
  /** The name of the body plan in an error text. */
  readonly name: string;
  /** Loads the files of one model, in the order of its row in `skins.ts`. */
  load(files: Skin['files']): Promise<LoadedModel>;
}

export interface SkinRig {
  /** The name of the model in an error text. */
  readonly name: string;
  load(): Promise<LoadedModel>;
}

/** The figure of a slime model. */
export const slimeFigure = (model: SlimeModel): Figure => ({
  object: model.object, setTint: model.setTint, drawsBeam: true,
  show: (f, ctx, state, scale) => model.pose(slimePoseOf(f, ctx, hiddenTarget(f, state, ctx, scale)), f.grounded ? null : f.pos.y * M),
});

export const PLAN_RIGS: Readonly<Record<BodyPlan, PlanRig>> = {
  biped: {
    name: 'biped',
    async load([file]) {
      const source = await loadFighterModel(file);
      return {
        dispose: source.dispose,
        make(look) {
          const model = source.create(look);
          return { object: model.object, setTint: model.setTint, show: (f, ctx) => model.pose(poseOf(f, ctx)) };
        },
      };
    },
  },
  quad: {
    name: 'quadruped',
    async load([file]) {
      const source = await loadQuadModel(file);
      return {
        dispose: source.dispose,
        make(look) {
          const model = source.create(look);
          return { object: model.object, setTint: model.setTint, show: (f, ctx) => model.pose(quadPoseOf(f, ctx), f.grounded ? null : f.pos.y * M) };
        },
      };
    },
  },
  slime: {
    name: 'slime',
    async load([file]) {
      const source = await loadSlimeModel(file);
      return {
        dispose: source.dispose,
        make(look) {
          return slimeFigure(source.create(look));
        },
      };
    },
  },
  tentacle: {
    name: 'tentacle creature',
    async load([core, arm]) {
      if (arm === undefined) throw new Error('the row has no arm file');
      const source = await loadTentacleModel(core, arm);
      return {
        dispose: source.dispose,
        make(look) {
          const model = source.create(look);
          return {
            object: model.object, setTint: model.setTint, drawsBeam: true,
            show: (f, ctx, state) => model.pose(tentaclePoseOf(f, ctx, heldTarget(f, state, ctx))),
          };
        },
      };
    },
  },
};

/** The rig of a row of the skins table. */
export function rigOf({ bodyPlan, species, files }: Skin): SkinRig {
  const rig = PLAN_RIGS[bodyPlan];
  return { name: `${species} (${rig.name})`, load: () => rig.load(files) };
}
