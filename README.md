# Furry beat-em-up

A furry 2D beat-em-up in the browser, with a character creator and movesets as complex as a fighting game. It is in development. The first slice is a training room.

This repo holds two things:

- **The game:** `src/`, `content/`, `tests/`, `tools/`, `queue/` and `docs/`. Start with `docs/PROJECT.md`, then `docs/GDD.md`. `CLAUDE.md` holds the rules for agents.
- **The lab:** `lab/`, `art/` and `out/`. It is the art method test of 2026-12-26, which settled how to make and animate the characters. The rest of this file describes it.

## Work on the game

1. Install the dependencies: `pnpm install`
2. Check everything: `pnpm verify`
3. Run one headless scenario: `pnpm fb run idle --seed 1`
4. List the other commands: `pnpm fb help`

# The art method test

This is the test lab for the game. It is not the game. It settles how to make and animate the characters.
The tests ran on 2026-12-26.

## Run the lab

1. Install the dependencies: `pnpm install`
2. Start the server: `pnpm lab`
3. Open `http://localhost:5173/lab/`

The menus select the move, the body type, the 3D view (placeholder or AI art) and the parts.

## The settled approach

- One 3D skeleton with 3D motion data drives every character.
- A move is data: a list of key poses. The sampler gives the same pose for the same frame, with no physics state.
- The skin is an AI 3D model with a toon shader and an outline. A flat 2D parts skin works on the same base, but it costs more manual work.
- A body type (cub, normal, large) is a scale on the bones. One model draws as all three.
- A body plan is data. Three building blocks make every plan:
  - a rigid limb: one direction target for each bone
  - a chain: a tail, a tentacle, a pseudopod or a soft body
  - a floor rule: it lifts the body when a foot is under the ground

## Results

| Test | Result |
|---|---|
| Biped fox, AI 3D model, 4 moves, 3 body types | Pass |
| Part swap: a second species gives its head and tail to the base body | Pass |
| Tail bones with a swing that needs no physics | Pass |
| Quadruped, slime and tentacle creature with placeholder art | Pass |
| The same three plans with AI art | Pass |

## How each character is made

| Character | Pictures | Model | Rig |
|---|---|---|---|
| Biped | 1 front view in A-pose | mesh, then detailed texture | From the 3D service (Mixamo names) |
| Second species for parts | Front view on the same body, and a side view for the snout | mesh from 2 views, then detailed texture | None. The code cuts the head and the tail. |
| Quadruped | Side view and front view, straight legs that are apart | mesh from 2 views, then detailed texture | None. `lab/bind3d.js` finds the joints in the shape. |
| Slime | 1 front view | mesh, then detailed texture | None. A chain drives a row of bones. |
| Tentacle creature | 1 core and 1 straight tentacle | 2 meshes, then detailed texture | None. One tentacle model makes all six chains. |

Prices on RFab at the time of the test: a picture 12,200 tokens, a mesh 20,000, a detailed texture 30,000, a rig 25,000.
A character with no rig costs about 62,200 tokens ($1.24).

## Rules that the tests gave

- A front picture cannot show a snout. Make a side picture too.
- Draw each species on the same body picture. Then the parts fit the base body.
- The creature rig of the 3D service is not reliable for a quadruped. Use the binder.
- A model from the 3D service faces +x. The motion data faces +z.
- A tentacle part is one straight cone. The thick end is the root.

## Design notes from Bruno (not programmed)

- Each body plan can have its own moveset. Slimes devour opponents. Quadrupeds use a feral moveset. Tentacle creatures grab opponents.
- Slimes start at cub size. They eat to get mass. More mass gives a larger body and more moves, and it costs speed.
- Audio: do not use CPS2 ROM samples. Make the sound again with own samples in Furnace.

## Files

| Path | Content |
|---|---|
| `lab/core.js` | Skeleton, body types, the sampler, chains, pins, the floor rule |
| `lab/moves.js` | Biped moves: idle, combo, spin, beam |
| `lab/plans.js` | Quadruped, slime and tentacle plans with their moves |
| `lab/model3d.js`, `lab/parts3d.js` | Rigged biped model, part swap, tail bones |
| `lab/soft3d.js` | Chain skins for models with no rig |
| `lab/bind3d.js` | Binder for a quadruped model with no rig |
| `lab/skins.js` | AI art for the three other body plans |
| `lab/view3d.js`, `lab/view2d.js` | The two renderers |
| `lab/main.js` | The page, and the recorders for sheets and frames |
| `lab/tools/` | Small scripts to read GLB files and to check the biped motion |
| `art/` | The pictures and the models from RFab |
| `out/` | The sheets and the videos of each test |

## Limits

- The moves are rough test moves, from 4 to 8 key poses each.
- The lab has no hit boxes, no input and no fight rules.
- The binder ran on one quadruped model only.
- The skin of the quadruped creases where a leg folds fully into the body.
