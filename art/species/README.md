# Species models

Each folder holds the game copy of one model. A 3D service made the 12 species models from our own pictures on 2026-12-28. Four folders hold the models of the four first fighters, from the lab of 2026-12-26.

## Files

| File | Contents |
|---|---|
| `<id>/<id>.glb` | The model of a biped, a quadruped or a slime. |
| `<id>/<id>_core.glb`, `<id>/<id>_arm.glb` | The body and one arm of a tentacle creature. The game makes each arm from the one arm file. |
| `<id>/<id>.id` | The id of the model on the 3D service (RFab 3D Studio). |
| `strip_glb.py` | Makes a game copy from a file of the service. |
| `tail_fix.mjs` | Binds the tail of a biped to the Hips bone. |
| `recolor_texture.py` | Gives a game copy other colors, so two fighters can share one mesh. |

## The models

| Id | Body plan | Rig | Local change |
|---|---|---|---|
| `protogen` | biped | 23 bones with Mixamo names | tail weights |
| `wolf` | biped | 23 bones with Mixamo names | tail weights |
| `dragon` | biped | 23 bones with Mixamo names | tail weights and wing weights |
| `sergal` | biped | 23 bones with Mixamo names | tail weights |
| `bear` | biped | 23 bones with Mixamo names | none |
| `tiger` | biped | 23 bones with Mixamo names | tail weights |
| `rabbit` | biped | 23 bones with Mixamo names | none |
| `hare` | biped | 23 bones with Mixamo names | the mesh of the rabbit with new colors |
| `quad-wolf` | quad | none, the game binds the mesh | none |
| `quad-panther` | quad | none, the game binds the mesh | none |
| `slime-cat` | slime | none, the game binds the mesh | none |
| `slime-dragon` | slime | none, the game binds the mesh | none |
| `tent-kraken` | tentacle | none, the game binds the mesh | the back of the arm texture |

## The four first fighters

| Id | Body plan | Game copy | Lab file |
|---|---|---|---|
| `fox` | biped | `fox/fox.glb` | `art/model3d/fox_rigged.glb` |
| `quad-fox` | quad | `quad-fox/quad-fox.glb` | `art/plans/quad.glb` |
| `slime` | slime | `slime/slime.glb` | `art/plans/slime.glb` |
| `tentacle` | tentacle | `tentacle/tentacle_core.glb`, `tentacle/tentacle_arm.glb` | `art/plans/tent_core.glb`, `art/plans/tent_arm.glb` |

- These five files are game copies of the lab files, made with the two steps below. They have no `.id` file.
- The five lab files are 41 MB together, with 15 textures of 4096 dots. The five game copies are 3 MB together.
- The lead compared a picture of each fighter with the lab file and with the game copy. No pixel differs by more than 11 of 255 levels.
- The lab files stay in the repo, because the lab page reads them.

## The game copy

A game copy comes from the file of the service in two steps.

Step 1, `strip_glb.py`: the copy keeps only what the game reads.

- The copy has the mesh and the base color texture of the file from the service. The tool keeps these bytes equal.
- The copy has no normal texture and no metal and roughness texture. The shader of the game does not read them.
- These two textures are about 80 percent of a file from the service.
- The command: `python3 -I strip_glb.py IN.glb OUT.glb`.

Step 2, `shrink_texture.py`: the base color texture becomes 2048 dots wide.

- The service gives a texture of 4096 dots. It takes about 85 MB on the GPU with its mipmaps. A texture of 2048 dots takes about 21 MB.
- A fighter is about 400 dots tall on the screen, so 2048 dots are enough.
- The tool decodes the picture and encodes it again as JPEG with quality 92. The mesh bytes stay equal.
- The command: `python3 -I shrink_texture.py IN.glb OUT.glb 2048`.
- A game copy is 0.5 MB to 1.0 MB after the two steps. The 18 files are 12.2 MB together.
- The file of the hare is one more game copy with 0.85 MB. The next section tells how the lead made it.

## The local changes

- The rig of the service has no tail bone. It binds a long tail to a thigh or to a foot, and the tail then tears in a kick.
- `tail_fix.mjs` moves the weights of the tail to the Hips bone. For the dragon, `--wings` moves the weights of the wings to the Spine2 bone.
- The tool changes only the values of `JOINTS_0` and `WEIGHTS_0`. The mesh, the texture and the bones stay the same.
- The command: `node tail_fix.mjs IN.glb OUT.glb --blend N`, with `--wings` for the dragon.
- The blend value says how far behind the rump the change is complete. The values: protogen 0.08, wolf 0.03, dragon 0.05, sergal 0.05, tiger 0.08.
- A sweep with the 209 key poses of the game selected each value: it has the fewest poses with a mesh edge that is more than 4 times longer.
- The protogen is the weakest model in motion. Its tail fur joins the legs in the mesh, so 29 of the 209 key poses keep such an edge.
- The back of the kraken arm had a fault in its texture. A paint tool corrected the base color picture of the arm file.

## The new colors of the hare

Proposal, not confirmed by Bruno. The hare has the mesh and the bones of the rabbit. Its fur is red-brown and its clothes are slate grey.

- `recolor_texture.py` moves ranges of hue in the base color picture. The soft shade stays, and a white dot stays white.
- A dot on the line between two ranges takes a mix of the two new colors.
- The mesh bytes stay equal, and the picture keeps its 2048 dots. The file is 3.6 percent larger than the file of the rabbit.
- The fur changes from `#ba9873` to `#993f2f`, and the clothes change from `#749ab7` to `#464f5c`.
- The command: `python3 -I recolor_texture.py rabbit/rabbit.glb hare/hare.glb fur:21-55:9,0.70,0.60 clothes:190-235:216,0.24,0.36`.
- The hare has no `.id` file, because the 3D service did not make it.

## The source files

- The files from the service, the source pictures and the records of each job are not in this repo. They are 117 MB.
- On the PC of the project they are in `/home/pc/fb-art-staging/`, in the folders `bipeds/` and `creatures/`.
- The service keeps each model under the id in its `.id` file.
- Each model started from a front picture and a side picture in the style of `art/front3d_1.png`.
- The prompts of the pictures name no character of a game, a film or a comic.

## Open points

- The sergal and the protogen are species that their makers gave to the furry community with rules of use. Read these rules before a public release.
- Nobody compared the models with existing characters of other works.
