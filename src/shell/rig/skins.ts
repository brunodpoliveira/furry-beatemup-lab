// The one table of the models: for each body plan, the species that have a model, and the files of each model. Pure.
// To give a new species its model, add a row. The loader of a body plan reads the files of all its species.
// Vite must see each path as a literal text, so each file has its own `new URL`.

import type { BodyPlan } from '../../content/schema.ts';

export interface Skin {
  readonly bodyPlan: BodyPlan;
  readonly species: string;
  /** The URLs of the model files. A tentacle creature has two: the core, then the arm. The other body plans have one. */
  readonly files: readonly [string, ...string[]];
}

export const SKINS: readonly Skin[] = [
  { bodyPlan: 'biped', species: 'fox', files: [new URL('../../../art/species/fox/fox.glb', import.meta.url).href] },
  { bodyPlan: 'quad', species: 'fox', files: [new URL('../../../art/species/quad-fox/quad-fox.glb', import.meta.url).href] },
  { bodyPlan: 'slime', species: 'slime', files: [new URL('../../../art/species/slime/slime.glb', import.meta.url).href] },
  {
    bodyPlan: 'tentacle', species: 'tentacle', files: [
      new URL('../../../art/species/tentacle/tentacle_core.glb', import.meta.url).href,
      new URL('../../../art/species/tentacle/tentacle_arm.glb', import.meta.url).href,
    ],
  },
  { bodyPlan: 'biped', species: 'protogen', files: [new URL('../../../art/species/protogen/protogen.glb', import.meta.url).href] },
  { bodyPlan: 'biped', species: 'wolf', files: [new URL('../../../art/species/wolf/wolf.glb', import.meta.url).href] },
  { bodyPlan: 'biped', species: 'dragon', files: [new URL('../../../art/species/dragon/dragon.glb', import.meta.url).href] },
  { bodyPlan: 'biped', species: 'sergal', files: [new URL('../../../art/species/sergal/sergal.glb', import.meta.url).href] },
  { bodyPlan: 'biped', species: 'bear', files: [new URL('../../../art/species/bear/bear.glb', import.meta.url).href] },
  { bodyPlan: 'biped', species: 'tiger', files: [new URL('../../../art/species/tiger/tiger.glb', import.meta.url).href] },
  { bodyPlan: 'biped', species: 'rabbit', files: [new URL('../../../art/species/rabbit/rabbit.glb', import.meta.url).href] },
  // The mesh of the rabbit with other colors. Proposal, not confirmed by Bruno.
  { bodyPlan: 'biped', species: 'hare', files: [new URL('../../../art/species/hare/hare.glb', import.meta.url).href] },
  { bodyPlan: 'quad', species: 'wolf', files: [new URL('../../../art/species/quad-wolf/quad-wolf.glb', import.meta.url).href] },
  { bodyPlan: 'quad', species: 'panther', files: [new URL('../../../art/species/quad-panther/quad-panther.glb', import.meta.url).href] },
  { bodyPlan: 'slime', species: 'cat', files: [new URL('../../../art/species/slime-cat/slime-cat.glb', import.meta.url).href] },
  { bodyPlan: 'slime', species: 'dragon', files: [new URL('../../../art/species/slime-dragon/slime-dragon.glb', import.meta.url).href] },
  {
    bodyPlan: 'tentacle', species: 'kraken', files: [
      new URL('../../../art/species/tent-kraken/tent-kraken_core.glb', import.meta.url).href,
      new URL('../../../art/species/tent-kraken/tent-kraken_arm.glb', import.meta.url).href,
    ],
  },
];

/** The row of a fighter. Undefined: this species has no model for this body plan, and the fighter shows as a plain body. */
export function skinOf(fighter: { readonly bodyPlan: BodyPlan; readonly species: string }): Skin | undefined {
  return SKINS.find((s) => s.bodyPlan === fighter.bodyPlan && s.species === fighter.species);
}
