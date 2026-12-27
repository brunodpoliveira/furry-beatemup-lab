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
