# Rulings

The ledger of Bruno's decisions, by round. Each round keeps Bruno's own words. Agents add rounds at the end. Never edit an old round. A later round can overrule an earlier one, and it says so.

## Round 0 — the idea and the art method test (2026-12-25 and 2026-12-26)

The request:

> hello. i'd like to research feasibility of a game i'm planning to make. it'd a 2d beat-em-up, with two main differentials: one can customize the playable character and the moveset would be complex like a fighting game. it'd be furry themed. so for example, one can select a cub,normal, large body, and have a brawler,taekdowndo, sword,shield,gunkata etc style. the animations would be made once, and we'd paste the leg textures, arms, head, etc onto the silhouette. so one could have e.g a protogen that would be a science hero, focused on beam attacks and have the proton cannon of iron man from msh capcom arcade game as its hyper, which would share logic withe the hyper of the ryu's shinku hadouken equivalent, and so on.

| Question | Bruno's answer |
|---|---|
| Art method | Not decided (the test of 2026-12-26 then settled it, see below) |
| Team | Solo, with AI tools |
| Play modes | Single player |
| First target | Prototype to test the idea |
| Engine | "we don't necessarily need to use unity for it. we can use whatever will help" |

Later words of the same session:

> i'd like further studies to know if 2d first is inneficient or not; in theory one could generate one single art piece and scale it up or down, or something

> most if not all the animals will have snouts that goes forward

> we'll need logic for quadrupeds, slimes , and tentacles

> slimes, quadrupeds, tentacles may use different movesets: for example slimes may devour opponents, quadrupeds use a more feral moveset, tentacles are focused on grabbing opponents, if that makese sense.

> slimes start cub-sized and by eating they get more mass and get larger and have more moves unlocked at the cost of speed

Audio: Bruno asked about CPS2 samples. The agent answered: do not use samples from the CPS2 ROMs. Make the sound again with own samples in Furnace. Bruno did not object.

Results of the art method test, which Bruno saw and accepted as "the settled approach" (README.md):

- One 3D skeleton with 3D motion data drives every character.
- The skin is an AI 3D model with a toon shader and an outline.
- A body type (cub, normal, large) is a scale on the bones.
- A species gives its head and its tail to the base body.
- A body plan is data: rigid limbs, chains and a floor rule.

Ruling by the agent, accepted as the base rule: the game is **original**. It uses free mechanics of the genre (a beam hyper, a chain combo, motion inputs). It never copies the names, characters, poses, effects, art or sound of another game.

## Round 1 — the intake (2026-12-27)

The request:

> see my furry-beatemup-lab repo in the code folder? let's actually develop it into a game following the conventions and plan setup before. feel free to ask me questions if anything is ambiguous

| Question | Bruno's answer |
|---|---|
| First slice | Training room: one fox against a dummy. The full move system (frame data, hit boxes, cancels, motion inputs, hit stop), no enemy AI and no stage. |
| Movement plane | Belt scroll with depth (recommended option). Jump is a button. |
| Controls | 6 buttons and motions: three punches and three kicks, plus jump |
| Process | Full setup (recommended option): the M0 harness, the overnight runner with its task queue, three project agents, `docs/GDD.md` and this ledger. Runner tasks stop in review, and Bruno merges them. |

## Round 2 — facing, defense, combos, crouch (2026-12-27)

| Question | Bruno's answer |
|---|---|
| Facing | Stick turns, button locks (recommended option). While the lock button is held, the facing stays fixed and the fighter can walk backward. |
| Defense | Guard button (recommended option). The option text said that the same button can be the facing lock, so the total stays at 8 buttons. |
| Combo rule of the brawler | Chain series (recommended option): light to medium to heavy, a launcher, an air combo. Normals cancel to specials, specials cancel to the hyper. |
| Crouch | No crouch (recommended option): 6 standing normals, 6 air normals and command normals. No high and low guard. |

## Round 3 — the open questions of GDD draft 0.1 (2026-12-27)

Bruno's answer, in his words:

> 1: one button, 2: none, 3: none, 4: accept the list, 5: accept the fire ball, 6: keyboard, 7: none yet, 8: skip for now

| Question | Bruno's answer |
|---|---|
| 1. One button for guard and lock, or two | One button |
| 2. Guard limit (a guard meter that breaks) | None |
| 3. Air guard | None |
| 4. The brawler list of draft 0.1, section 8 | Accepted: 6 normals, 6 air normals, 2 command normals, 4 specials, 1 throw, 1 hyper, with their names |
| 5. The fox fire, a projectile for the brawler | Accepted |
| 6. Keyboard or gamepad to test | Keyboard |
| 7. The title | None yet |
| 8. Health and failure of the player | Skip for now |

## Round 4 — the window for two-button presses (2026-12-27)

Bruno's answer, in his words:

> Then add the 3 tick window for two-button presses.

| Question | Bruno's answer |
|---|---|
| The throw needs LP and LK on the same tick. The lead recommended a window of 3 ticks. | Accepted: a window of 3 ticks |

## Round 5 — the dummy stays in place after a combo (2026-12-27)

Bruno's report after his first test, in his words:

> ok, the main character keeps teleporting around for some reason

> usually after combos

| Finding | Decision |
|---|---|
| The dummy went back to its start point 60 ticks after each combo. The camera follows the midpoint of the two fighters, so the picture moved up to 1 m in one tick. The dummy also pushed the player when it came back at the place of the player. | The lead changed the rule of draft 0.2: after a combo, only the health of the dummy resets. The reset button is the only thing that moves a fighter. Bruno did not confirm the new rule yet. |

## Round 6 — the feel pass (2026-12-27)

Bruno's notes after his second test, in his words:

> nothing feels wrong per se, just incomplete; like i feel that the air juggling is not as tight as it should be, the impacts are not as satisfying as they need to be, (hit feedback) etc. all of this stems from this being a prototype.

His answer to the question about the air combo rules, in his words:

> all of those actually

| Question | Bruno's answer |
|---|---|
| What to build next | "Feel pass now": first make hits and air combos feel right in the training room, then build enemies and stages |
| Rules for a tight air combo | All four: the attacker hangs on an air hit, the launcher follow jump, the air finisher spike, the double jump |
| Sound in the feel pass | "Synth sounds in code": placeholder sounds made by code with WebAudio. His Furnace samples replace them later. |

The tasks 0304 to 0307 build these answers. The design document said that the slice has no sound: this round replaces that line.

## Round 7 — the three other body plans (2026-12-27)

Bruno's request, in his words:

> why don't we implement the other archetypes (quadruped, slime, tentacle) while we're at it?

| Question | Bruno's answer |
|---|---|
| The role of the three body plans in the training room | "Playable fighters": each one is a fighter with its own style and moves, and each one can be the dummy |
| The size of the first moveset of each | "Full, about 30 moves" |
| The signature rules of this version | Slime devour, tentacle grab at range, feral quadruped. Not the slime mass rule. |
| Merges while he is away | The runner merges each body plan task into `main` itself after its checks. No push. |

A second message while the tasks were written, in his words:

> also: large characters stagger when hit (i.e the hit registers but it doesn't interrupt anim/attack) like the hulk in marvel vs games; also to be added later: a manual and easy mode (for combos) and normal and turbo, turbo 2 speeds

| Point | Status |
|---|---|
| Large characters take a hit with no interrupt of their move | Task 0413 builds it as a proposal: armor against light and medium hits. Bruno did not confirm the details. |
| A manual mode and an easy mode for combos | Later, not planned yet |
| Game speeds: normal, turbo and turbo 2 | Later, not planned yet |

The move lists of the three new styles are proposals of the content tasks 0406 to 0408. Bruno did not read them yet.

## Round 8 — the arcade loop, the species and the styles (2026-12-28)

Bruno wrote three messages before he went to sleep. His words:

> ok, since i'm claudemaxxing with this project, you may continue developing the game. next, a full arcade loop: boot sequence, copyuright notice, attract screen, etc. look at gloridifed body's machina ex deus minigame for guidance on that if you've questions. i'll be going to sleep now

> for teh graphics: add the most popular animals/furries for each category, like sergals, protogens, etc. if you want guidance for building out the moves, look for the marvel vs series for guidance: iron man, the hulk, rogue, ryu, zangief, venom, psylocke... there are likely others too that i'm forgetting but those archetypes should be enough to get us started. you're authorized to use either the prod or local rfab and fill up the tokens as you go

> we're still 4% and the thing resets in two hours: go for the token heavy tasks now, don't wait don't delay

| Point | Status |
|---|---|
| The arcade loop | The design is `docs/ARCADE.md`, from Bruno's words for the Machina Ex Deus minigame (2026-12-21). Each number, word and key is PROPOSED. The work is five tasks, 0501 to 0505. Each one passed its checks. |
| The species | The lead chose the first list (PROPOSED). Bipeds: protogen, wolf, dragon, sergal, bear, tiger, rabbit. Quadrupeds: wolf, panther. Slimes: cat, dragon. Tentacle creature: kraken. The 12 models are made. They go into the game with the roster tasks, 0601 to 0619. |
| The styles | The archetypes give the mechanics only. Each name, move and pose is our own (CLAUDE.md, "Originality"). First list (PROPOSED): a beam zoner, an armored bruiser, a grappler, a fast teleport fighter and a drain fighter. The fox keeps the all-rounder style. |
| Paid art on RFab | Authorized by the second message. The work uses the prod account. |
| Merges into `main` | Not said in these messages. The lead did not put a merge marker on the new tasks. Each new task waits in review for Bruno. |

Notes of the lead:

- Sergal and protogen are species that people of the furry community made. Each has rules of use from its maker. Read those rules before a release for money.
- The lead cannot add RFab tokens: the grant tool wants the owner key. The art work stays inside the balance of 2026-12-28 (1,112,823 tokens).
- The 12 models cost 921,360 tokens. The balance after them is 191,463 tokens.
- The lead also made a faster copy of the game state for the tests (`src/core/game.ts`). It is in no commit of `main`: it waits for Bruno's word with the two stacks.

## Round 9 — commit and push the finished work (2026-12-28)

The lead asked at 14:18: "Do you authorize these three actions: the merge of the branch `task/0619-shell-cues-styles` (the cabinet and the roster tasks 1 to 23) into `main`, the commit of `docs/RULINGS.md` to `main`, and a push of `main` to GitHub?"

> commit and push everything commit and push everything done commit and push

| Point | Status |
|---|---|
| The cabinet and the roster tasks 1 to 23 | In `main` since 2026-12-28, as 27 commits. Each task from 0506 has one commit with its own message. The cabinet tasks 0501 to 0505 are one commit. The design texts and the species models have one commit each. |
| `docs/RULINGS.md` and the task files in `queue/` | Committed to `main`. |
| The push | Authorized. The lead pushes `main` to GitHub right after these commits. |
| The tasks 0621 and 0625 | Not done at that time, so this word does not cover them. Each one waits for Bruno when it passes. |

Notes of the lead:

- The tree of `main` after the merge is the tree of task 0619. The runner verified that tree CLEAN in its trial merge with `main` ba72ce7 (`runs/20261228-132721-verify-432211`), and `main` did not change before the merge.
- The lead ran no new verify for the merge. Jobs of other sessions gave the PC a load of 25 and left 3.8 GB of RAM free.
- The faster copy of the game state is in `main` now, in the commit of the cabinet.
- Each name, look and rule of the roster stays PROPOSED until Bruno confirms it.

