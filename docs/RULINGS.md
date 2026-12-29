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

## Round 10 — the first hand test, and the next work (2026-12-28)

Bruno played the game by hand. He wrote at about 15:37:

> how are we so far? i don't see any devour for the slimes so they can grow larger, and grapples for the grappler archetype. i also don't see the tech/science archetype, nor the easy mode (the reason being i can't seem to trigger the hypers), and turbo speed, nor the build mode. research: iron man moveset in marvel vs, shuma gorath. i also need a gunslinger archetype, gunkatas? the pistols don't use projectiles, but a large muzzle flash indicates the range instead. i was thinking kinda like being flowy, kinka like the kung fu master in virtua fighter 4? (lei fei afaik). research them as well. i also think the style is very weak; it'll do well for prototyping. finally, selecting the hypers: each will have acess to three hypers, some are beatdowns (rush towards an enemy, it stops if don't connect/blocked, and if success and execute a flurry of attacks) some are grabs (functionally same as beatwodn) others are massive beam attacks, some are martial hypers (i don't know how to explain it, but basically a ken's shoryuu reppa, hulk's gamma crush, gambit's royal flush etc), and so on
> also a way to remap the controls: i feel that arrow keys + asd zxc are more intuitive to me

He wrote at about 15:43:

> add a service menu if you haven't done so so i may alter configurations without needing a rebuild

| Point | Status |
|---|---|
| The devour, the grabs, the tech style | They are in `main`: the style Ooze has two devour moves, the style Grappler has seven grabs, and the style Beamtech is the tech style. The game shows no move list, so Bruno did not find them. To build: a move list on the screen. |
| The slime grows when it eats | To build. It is the slime mass rule of GDD section 14. |
| Easy mode | To build now. The cause: Bruno could not trigger the hypers. The round of the armor had it as a later idea. |
| Turbo speed | To build now. |
| Build mode | To build. It is the character creator. |
| Research | The tech fighter and the tentacle fighter of an arcade series that Bruno named, the kung fu fighter with stances of a 3D fighting game, and the gun kata. The game takes mechanics only (the rule Originality). |
| Gunslinger style | To build. The pistols make no projectile. A large muzzle flash shows the range. The moves flow from one to the next. |
| Three hypers for each fighter | To build. Each style has one hyper now. The kinds: a beatdown, a grab, a large beam, and a martial hyper. |
| A beatdown hyper | The fighter runs at the enemy. The run stops when it does not connect or when the enemy guards. When it connects, a series of fast hits follows. A grab hyper works the same way after its grab. |
| Remap of the controls | To build. Bruno wants the arrow keys with `A S D` and `Z X C`. |
| Service menu | It exists on the cabinet page (key `F2`), with seven rows. It has no game settings. To build: settings that change with no rebuild. |
| "the style is very weak" | No task now. Bruno accepts it for the prototype. |

Notes of the lead:

- The lead reads "the style is very weak" as the look of the game, not as one fighting style. This is an interpretation of the lead.
- The lead reads "selecting the hypers" as this: each style has three hypers, and the build mode can let the player choose among hypers later. This is an interpretation of the lead.
- The lead reads "martial hyper" as a hyper that does a fixed series of strong moves by itself: a series of rising strikes, a leap and a crash, or a volley.
- These messages say nothing about merges. The tasks 0621 and 0625 and each new task wait for Bruno's word.

## Round 11 — the merges of the new work, and the tests under load (2026-12-28)

The lead asked at 15:55: "Do you authorize this for the tasks 24 and 25 and for each task of your list of today: when a task passes its checks, the merge into `main` and a push of `main` to GitHub?" At 16:24 the lead wrote that the question about the merges was still open, and that verify is too slow for this PC by day.

Bruno wrote at about 16:26:

> merge them; and keep going with the tests, since this project is for my free time, therefore it'll always have load even at tnight

| Point | Status |
|---|---|
| The merge of the tasks 0621 and 0625 | Authorized. Each one goes to `main` when its checks pass. |
| The merge of each task of the list of round 10 | Authorized: the keys and the remap, the move list, easy mode, the speeds, the service settings, the three hypers, the slime growth, the gunslinger, the tech and tentacle moves, and the build mode. Each task gets the merge marker. |
| A push | Not said in this message. The dialog below decides it. |
| The tests | The lead continues the work on the test time. The PC has load at each hour, so a quiet PC is not a condition that the work can wait for. |
| The time rules of verify (the 120 s budget, the 180 s limit of a step) | Not said in this message. The lead changes no limit without a word of Bruno that names it. The dialog below decides it. |

At about 16:30 the lead asked three questions in a dialog. Bruno chose the first option of each one:

| Question of the lead | Choice of Bruno |
|---|---|
| "Verify fails good runs when the PC has load: it kills each step after 180 s, and it judges a 120 s budget on wall time. Your PC always has load. Which change of these two time rules do you authorize?" | "Hang rule + CPU budget": "A step dies only when it is hung: less than 2 s of CPU in 60 s (your own hung-job rule), with a hard cap of 15 minutes. The budget counts CPU seconds, not wall seconds: the use of today's main plus 50 percent. I write both changes with tests and commit them to main." |
| "The speed tasks for the tests change test files only, and no limit. They are not in your list of today. Do they merge into main like the feature tasks when they pass their checks?" | "Yes, merge them" |
| "You wrote 'merge them'. Do I also push main to GitHub after the merges?" | "Push after each merge" |

Notes of the lead:

- The tasks 0621 and 0625 are in `main` since 16:54, each with a new verify of its merge (CLEAN). The roster has its 25 tasks in `main`.
- The CPU budget of the full verify is 519 CPU s: the highest of three measures of `main` on 2026-12-28 (329.7, 327.6 and 345.8 CPU s), plus 50 percent. The PC had a load of 11 to 18 in the measures.
- "The use of today's main" can be the lowest, the middle or the highest measure. The lead took the highest one. The three differ by 6 percent, so the choice changes the budget by 28 CPU s at most.
- The three runs took 5 to 9 minutes of wall time. The runner stops the verify of a trial merge after 10 minutes (`MERGE_VERIFY_TIMEOUT_MIN`). That limit did not change.
- The budget of `verify --changed` was one quarter of the full budget (30 s and 120 s). It stays one quarter. This ratio is a choice of the lead.
- The load rule of the old budget is gone: verify judges the CPU budget at each load.
- The step budget of the core (0.5 ms) and the frame budget of the page (16.7 ms) did not change. They still use wall time, and they are not judged above a load of 4.

## Round 12 — a worker for the look of the game (2026-12-28)

Bruno wrote at about 16:46:

> create a paralel worker to study the style: it is too sauceless; i want something that emulates the high-energy marvel vs sprites; bold colors, shadows, etc. it is necessary for it to grab screencaps for style reference; i'm aware we'll need story, title etc. those will be briefed to it as well

| Point | Status |
|---|---|
| "The style" | It is the look of the game. This confirms the reading of round 10. |
| The worker | Started at 16:50 as the look room. It writes into `runs/design/look/`. |
| The reference | The sprite art of the arcade tag fighting series that Bruno named: bold colors and hard shadows. The game takes the energy of that look, with its own characters (the rule Originality). |
| Screen pictures for reference | The worker collects them from the web for study. They stay in `runs/`, which git ignores. No reference picture goes into the game, a commit or a paid job. |
| The title and the story | Bruno gives them later. The worker leaves places for them and lists the facts that it needs. |

## Round 13 — the plot and the vibe, for the title (2026-12-28)

Bruno wrote at about 17:39:

> design room: need help for title, subtitle of game. the plot is simple, same as the machina ex deus game on glorified body game: 4 mercenaries are hired by bishop blackfire to take back its city in exhancge for looting the houses of the rich foir 124 hrs; once they do, blackfire betrays themn, leaves them to die, buries them alive; they dig themseleves out and then a revenge plot against blackfire and their lieutnants

Then, some minutes later:

> design room: it'll have a medieval sci-fi vibe, like dune or w40k; to justify swords and guns etc

| Point | Status |
|---|---|
| The plot | CANON. Bishop Blackfire hires four mercenaries to take his city back. Their pay is the loot of the houses of the rich, for a fixed time. Blackfire betrays them when the city is his. He leaves them to die and buries them alive. They dig out of the grave. Then they go after Blackfire and his lieutenants. |
| The source | The plot of the minigame Machina Ex Deus in the other game of Bruno. Its ledger has his words of that time (`~/MEGA/glorified/RULINGS.md`, the round about the four levels). There, the villain is a baron, the loot lasts 24 hours, and two lieutenants come before him. |
| "bishop blackfire" | In this game, Blackfire is a bishop. The lead read this as a choice of Bruno, not as a slip. Bruno confirmed it in round 14. |
| "foir 124 hrs" | The lead read it as "for 24 hrs", as in the other game. Bruno confirmed it in round 14. |
| The number of lieutenants | Not said here. The other game has two. Bruno answered in round 14: two for now. |
| The vibe | CANON. A medieval world with science fiction: swords and guns together. Bruno named two known works as the direction. The game takes the general idea only, and no name, faction, word or look of them (the rule Originality). |
| The title and the subtitle | A design room proposes them, in `runs/design/story/TITLE.md`. Bruno chooses. The cabinet shows FURRY BEAT-EM-UP and WORKING TITLE until then (`content/arcade.json`). |
| The look worker | It gets the plot and the vibe, as Bruno said in round 12. |

## Round 14 — three answers about the plot, and the limit of the runner (2026-12-28)

The lead asked three points of the plot, and one question: "Do you want me to raise that limit from 10 minutes to 20 minutes (`MERGE_VERIFY_TIMEOUT_MIN` in `tools/runner/run-next.ts`)?" Bruno wrote at about 17:54:

> 1: 24 hrs, correct
> 2: in this furry game, it'll be a bishop not a baron
> 3: two for now, correct
> raist the limit to 20 minutes

| Point | Status |
|---|---|
| The time of the loot | CANON. 24 hours. |
| Blackfire | CANON. A bishop in this game. He is a baron in the minigame of the other game. |
| The lieutenants | CANON for now. Two lieutenants come before Blackfire. Bruno can add more later. |
| The limit for the verify of a trial merge | CANON. 20 minutes, not 10. The lead changed `MERGE_VERIFY_TIMEOUT_MIN` in `tools/runner/run-next.ts` at 17:56. The runner reads the value at the start of each task, so the first task after `0700-tests-speed` has the new limit. |

Lead notes:

- The change is in the working tree. Bruno authorized the change. He did not name a commit, so the lead asks.
- The other limits of the runner are the same: 20 minutes for one proof, 20 minutes for the critic.
- The title room and the look worker got the three answers at 17:57.

## Round 15 — the dot, the word "high-energy", later studies, and the themes of the audience (2026-12-28)

The lead showed the look study and asked for the word to build direction A. Bruno wrote at about 18:25:

> look study: i prefer the 2 dot pixels; we'll also need more stylized/high energy references for the 3d models, they're too stock/generic, as well as for the animations, music (which will follow 3rs strike's direction: lots of amen breaks, breakbeat etc), sound effects, etc. all in due time. the operating word here is high-energy, and btw this will also serve for furries to see their kinks on display, know what i mean? rfab has a list of kinks, i think. research common furry kinks and rfab kinks for gameplay combos/ideas

| Point | Status |
|---|---|
| The dot of the look | CANON. A dot of 2 pixels. The lead reads this as option (b) of question 2 of the look study: fighters at 40 percent of the picture height. The size is one number in a table. |
| Direction A of the look | The lead reads the choice of the dot as a yes to direction A. Bruno did not say the word for the merge of the look tasks. OPEN: the lead asks again. |
| "high-energy" | CANON. It is the operating word for the whole game: the look, the models, the animations, the music, the sounds. |
| The 3D models | CANON as a judgment: they are too stock and too generic. A later study collects more stylized references. "All in due time": not now. |
| The animations | A later study, with references. Not now. |
| The music | CANON as a direction: breakbeat with many chopped drum breaks, as the arcade fighting game that Bruno named has. A later study. The game copies no music and uses no sample of another work (the rule Originality). |
| The sound effects | A later study. Not now. |
| The themes of the audience | CANON as a goal: the game also shows kink themes that furries like. Bruno asked for research now: the common themes of the furry audience and the list of RFab, as a source of ideas for moves and combos. |

Lead notes:

- The list of RFab is in `~/MEGA/code/reality-fabricator/rfab-web-frontend/src/assets/i18n/en.json`: 241 themes in 13 groups (`kinkThemes`, `kinkCategories`).
- A design room does the research: `runs/design/themes/THEMES.md`.
- The lead works with these limits, and it told Bruno: each fighter is an adult. The game shows a theme through its fight rules, its poses, its sizes and its effects, with no nudity and no sex act. A grab or a status in a fight is combat, as in each fighting game.
- For that reason, the lead proposes the name `small` for the body type `cub` of round 0: a short adult with the proportions of an adult. PROPOSED until Bruno confirms. The new design texts use `small`.
- The drum break that Bruno named by its common name is a part of a record of 1969. The lead proposes drum breaks of our own in that style. A later music study decides it with Bruno.

## Round 16 — no title of the first list, and the word for the look merge and for a commit (2026-12-28)

The lead showed five titles of the title room. It also had two open questions: "Do you want me to merge each look task into `main` when its checks pass, as for the other packs?" and the commit of `tools/runner/run-next.ts` and `docs/RULINGS.md`. Bruno wrote at about 19:04:

> i didn't like any of the titles suggested, do the merge and commit asap

| Point | Status |
|---|---|
| The title | OPEN. Bruno likes none of the five titles of the first list (`runs/design/story/TITLE.md`). He named no words that he likes. The title room makes a second list with other kinds of title. The cabinet keeps the working title. |
| The merge of the look tasks | CANON. Each of the 15 look tasks (0810 to 0824) gets the marker `merge: authorized`. Its branch goes to `main` when the builder, the critic and verify pass. The tasks run after the hands pack, as the lead proposed in its question. |
| The commit | CANON for these two files: `tools/runner/run-next.ts` (the limit of 20 minutes, round 14) and `docs/RULINGS.md` (the rounds 13 to 16). The lead commits them to `main` after a CLEAN verify. |

Lead notes:

- The word of Bruno for a push after each merged task is in force (round 11). This commit goes to GitHub with the next such push.
- The tasks of the title room and of the themes room have no merge word yet.

## Round 17 — the title is one entry of a series (2026-12-28)

The lead asked for a title or a word that sounds right, because Bruno liked no title of the first list (round 16). Bruno wrote at about 19:10:

> i prefer something that implies an ongoing series, and this is just the latest entry, if that makese sense? apologies for the vagueposting, i't just that i'm finding the style as i see what i don't like

| Point | Status |
|---|---|
| The form of the title | CANON. The title reads as the latest entry of an ongoing series. |
| The series name, the entry mark and the number | OPEN. The title room makes a second list in this form (`runs/design/story/TITLE.md`). |
| The method of Bruno | He finds the style when he sees what he does not like. So a room gives him short lists with different kinds, and it asks which one is nearest. |

Lead notes:

- The reading of the lead, not the words of Bruno: the form has a series name, an entry mark (a number, an edition word or a year) and an optional subtitle.
- No older game of the series exists. The copyright line of the cabinet keeps the true year.

## Round 18 — three fixed planes, up is the jump, down is the crouch (2026-12-28)

Bruno wrote at about 19:16, while the lead worked. The text between the two parts of his message is a text that he pasted:

> i want a change from design:
>
> Instead of free Z-axis movement like Final Fight or Streets of Rage, players hop between three fixed planes — foreground, middleground, background — using the L and R shoulder buttons, with Up as jump and Down as crouch just like a fighting game.
>
> Because most attacks only connect on the plane they originate from, lane-shifting doubles as both offense and evasion, letting you slip out of a crowd or flank enemies.
>
> ; do the change once the other tasks are done

| Point | Status |
|---|---|
| The planes | CANON. Three fixed planes replace the free move in depth: front, middle and back. This replaces "Belt scroll with depth" of round 1. |
| The plane change | CANON. Two buttons move the fighter to the next plane. The text names the two shoulder buttons of a gamepad. OPEN: the two keys of the keyboard, and the rules of the change (its time, its limits, a hit on the fighter during it). |
| The jump | CANON. Up is the jump. This replaces "Jump is a button" of round 1. OPEN: the use of the old jump key. |
| The crouch | CANON. Down is the crouch. This replaces "No crouch" of round 2. OPEN: crouch moves, and a high and a low guard. |
| The hits | CANON. Most attacks connect only on the plane where they start. OPEN: which attacks reach another plane. |
| The purpose | CANON. A plane change is attack and defense: the fighter leaves a crowd, or it comes at an enemy from another plane. |
| The time | CANON. The change runs after the other tasks. |

Lead notes:

- A design room writes the rules, the questions and the tasks first: `runs/design/lanes/LANES.md`. Then the tasks are ready when the queue is empty.
- A known brawler of 1996 has this plane rule. The game takes the rule only, as the originality rule of `CLAUDE.md` says.
- The core has the depth as the number `z` of a position, and each box has a half width in depth. The room judges if a plane is a fixed depth.
- The tasks in the queue build on the free depth until the change. The room lists the parts that the change replaces.
- The merge of the plane tasks has no word of Bruno yet.

## Round 19 — the name of the game (2026-12-28)

The lead showed six examples of a series title at 19:29. It said that nobody checked the names against other works yet. One example was `FUR & IRON '99`. Bruno wrote at about 19:42:

> the game is name Fur & Iron

| Point | Status |
|---|---|
| The name of the game | CANON. `FUR & IRON`. |
| The entry mark and the subtitle | OPEN. The example had the year `'99`, and Bruno gave the name with no mark. Round 17 asks for a title that reads as the latest entry of a series. |
| The check against other works | The lead made a first check with two web searches. No work has this name. Three games have near names: two games of 2025 with the form "Fur and" plus one word, and one game of 2021 with the form "Tails of Iron". The title room makes the full check. |

Lead notes:

- The cabinet font has no sign `&` (`src/shell/arcade/pixel-font.ts`). A task adds it.
- The cabinet shows the working title until a task changes `content/arcade.json`. That task has no merge word yet.
- The repo, the package and the page titles keep their names until Bruno asks for a change.

## Round 20 — the title is FUR & IRON: REPRISAL, with no tagline (2026-12-28)

The lead showed six complete titles of the title room, each with a tagline, and asked which one Bruno takes. It also asked for the merge word of the task `0719-arcade-title-name`. Bruno wrote at about 20:16:

> REPRISAL, no tagline

| Point | Status |
|---|---|
| The title | CANON. `FUR & IRON: REPRISAL`. It was place 5 of the list: a word for a return. |
| The tagline | CANON. The game has no tagline. The line `THEY CAME BACK FOR EVERYTHING.` is out. |
| The merge of the title task | OPEN. The message has no word about it, so the task file has no merge marker. |

Lead notes:

- The title room found a film of 2018 and two small games with the name `REPRISAL`, and no fight game. It makes one more search.
- On the cabinet, `FUR & IRON` is the title line and `REPRISAL` is the subtitle line. The data has both fields now.

## Round 21 — all theme groups, the recommended ones first (2026-12-28)

The lead showed the result of the themes research (`runs/design/themes/THEMES.md`) and asked: "Which theme groups come first: SIZE, HOLDS, POWER and PAWS (recommended), SWALLOW and SIZE, or CHANGE and MIND?" Bruno wrote at about 20:17:

> theme groups:all of them, the recommenede ones first

| Point | Status |
|---|---|
| The theme groups | CANON. The game gets all nine groups: SIZE, HOLDS, POWER, PAWS, SWALLOW, CHANGE, MIND, SCENT and PUFF. |
| The order | CANON. SIZE, HOLDS, POWER and PAWS come first. |
| The other four questions of the research | OPEN: how strong the display is, if enemies use the moves on the player, if the groups are on at the start, and the new looks of the creator. The lead builds with the recommended answers until Bruno answers. |
| The merge of the theme tasks | OPEN. The message has no word about it. |

Lead notes:

- The six limits of `runs/design/themes/THEMES.md`, part 1, bind each theme task: each fighter is an adult, the game shows no nudity and no sex act, and a grab in a fight is combat.
- The themes room writes the task list now. The tasks run after the packs that they need: the hands, the look, the hypers, the slime and the tentacle tasks. The plane change of round 18 runs after them.

## Round 22 — the word for the merge of the title task and of the theme tasks (2026-12-28)

The lead told Bruno that a stealth game got a new version in 2023 with the subtitle `REPRISAL`, and that it keeps the word unless he gives another one. Then it asked: "Do you want me to merge the title task `0719-arcade-title-name` and the theme tasks into `main` when their checks pass, as for the other packs?" Bruno wrote at about 20:39:

> merge when done

| Point | Status |
|---|---|
| The merge of the title task | CANON. The task `0719-arcade-title-name` gets the marker `merge: authorized`. |
| The merge of the theme tasks | CANON. Each theme task (0900 and up) gets the marker. Its branch goes to `main` when the builder, the critic and verify pass. |
| The word `REPRISAL` | Bruno saw the fact about the stealth game and named no other word. The title stays `FUR & IRON: REPRISAL`. |

Lead notes:

- This word does not cover the tasks of the three planes (round 18) or the tasks of the story cards.

## Round 23 — the other four questions of the themes: the recommended answers (2026-12-28)

At 20:18 the lead wrote about the themes: "Your other four questions are open. I build with the recommended answers". It named the four answers. Bruno wrote at about 20:40:

> other four questions: the recommended route

The full questions are in `runs/design/themes/THEMES.md`, "Questions for Bruno", 2 to 5.

| Point | Status |
|---|---|
| How strong is the display? | CANON. A clear cue: each theme special has a named look, a pose and a screen word. Only a hyper and a Closing Look make the theme the center of the picture. |
| Do enemies use these moves on the player? | CANON. Yes, with the struggle rule: each press of the player makes a hold shorter. The two lieutenants and the boss use them first. |
| Are the theme groups on at the start? | CANON. Yes. The page THEMES of the service menu turns a group off. |
| Which new looks does the creator get? | CANON. The build first, then the material. Both change the look only. |

Lead notes:

- The reading of the lead: "other four questions" means the questions 2 to 5 of the themes, because the lead used these words for them. The open questions about the story are not answered.

## Round 24 — the five answers about the three planes (2026-12-28)

The lead showed five questions of the planes design (`runs/design/lanes/LANES.md`), each with the options (a), (b) and (c). The lead recommended (a) for each one. Bruno wrote at about 21:15:

> 1b,c 2c, 3a 4a 5c

| Question | Status |
|---|---|
| 1. How deep is the crouch? | CANON: (b) and (c). Each style gets six crouch normals. The game gets a high and a low guard. This replaces "No high and low guard" of round 2. |
| 2. Which attacks reach another plane? | CANON: (c). The wide moves reach the next plane, and each hyper reaches each plane. |
| 3. How safe is a plane change? | CANON: (a). No safe tick: 17 ticks with no guard, and an attack can start from tick 12. |
| 4. Which keys and which gamepad buttons? | CANON: (a). `Q` and `E` change the plane, and `Space` stays a jump key. On the gamepad, LB and RB change the plane. PROPOSED: the rest of the gamepad table of the design, because the chat did not show it to Bruno. LT and RT are the heavy attacks, LB with RB is the guard, and the click of the left stick is the jump button. |
| 5. Can a hit or a throw send its target to another plane? | CANON: (c). Each style gets one shove move, which sends a target on the ground to the next plane. |

Lead notes:

- The planes room now writes the rules and the tasks for these answers. The first text had 33 tasks for the answers (a). The room estimated about 53 more tasks: 28 for the crouch normals, 17 for the two guards and 8 for the shoves.
- Each number of the design is still a proposal, apart from the numbers in the table.
- The message has no word about the merge of the plane tasks, so the lead asked again. The question named the commit and the push of this file (rounds 17 to 24), and the merge of the plane tasks. Bruno wrote at about 21:16:

> commit, push, merge when passes

- So each plane task gets the marker `merge: authorized`. Its branch goes to `main` when the builder, the critic and verify pass.

## Round 25 — the new specials in the easy mode (2026-12-28)

In the easy mode, MP + HP with a direction starts a special. Its four places are full in each style, and the new packs add one to four specials to each style. The lead gave three ways to start the new ones, with the keys of the layout `arrows`: (a) `S` + `X` with a direction, (b) only the motion of the manual mode, (c) a new move replaces an old special. The lead recommended (a). Bruno wrote at about 22:34:

> choice for the new specials: a

| Point | Status |
|---|---|
| The second pair of buttons | CANON. In the easy mode, MP + MK (`S` + `X`) with a direction starts a new special. The old pair MP + HP keeps the old specials. |
| Which new special has which direction | PROPOSED. The design text gives a table for each style. |

## Round 26 — the crouch guard and the place of the launcher (2026-12-28)

The design of the planes gave two questions, each with the ways (a), (b) and (c). The lead recommended (a) for each one. Bruno wrote at about 22:37:

> 1: a, 2: 1

| Question | Status |
|---|---|
| 1. What beats a crouch guard? | CANON: (a). An attack from the air beats the crouch guard, and the stand guard stops it. The game gets no slow overhead on the ground. |
| 2. Where are the launcher and the sweep of each style? | CANON: (a). The launcher stays on forward + HP, and the sweep stays on forward + HK. The six crouch normals of each style are new moves. |

- The lead reads the `1` of the second answer as the first way, (a), and says so to Bruno.
- Each name and each number of the crouch normals is still a proposal.

## Round 27 — the commit of the work so far (2026-12-28)

The lead asked for the merge of two repairs (0690 and 0691), and for one commit and push of this file. Bruno wrote at about 23:52:

> commit + push everything so far

- This covers the finished work: this file, the task files of the queue, and the merge of the finished repair `0690-core-follow-beside`.
- The repair `0691-core-turn-first` did not start yet. So it has no merge marker, and the lead asks for its merge when it is ready.

## Round 28: the word for the night (2026-12-29)

The lead asked for the merge of the second repair (`0691-core-turn-first`). Bruno wrote at about 00:47:

> i'll be going to sleep now, so keep it going; i authorize everything you need to do

- This covers the merge of 0691, and the work that keeps the queue going this night. That work is the merges of the waiting tasks, the commits of the lead, and the push of `main`.
- The lead does not use this word for a change of a limit or a gate, for a paid art job, for a delete, or for a rename. Those stay questions for Bruno.
- Each design choice stays a proposal until Bruno answers it.

## Round 29: the bodies and the motion (2026-12-29)

Bruno asked for a study of the 3D models and the animations (round 15). The page `runs/status/bodies.html` shows the trial of the lead, and it asks seven questions. The lead asked for two things in one question. The first was the adding of the 12 tasks with the recommended answers. The second was their merge into `main`. Bruno wrote at about 12:05:

> add the 12 body and animation tasks

| Point | Status |
|---|---|
| The 12 tasks (`0686` to `0689` and `0692` to `0699`) | CANON: they are in the queue. |
| The order | See round 30: the first four run inside the plane pack, before its first new poses. |
| The seven answers | PROPOSED: the tasks use the recommended answer for each question. Bruno did not name the single answers, so each one stays easy to change. |
| The merge into `main` | OPEN in this round. Round 30 has the word of Bruno for it. |
| New models for money | No. The recommended answer is "not now", so no task spends a token. |

## Round 30: the new controls come next, and each finished task goes to GitHub (2026-12-29)

Bruno looked at the game and did not see the new controls. He wrote at about 13:30:

> i still do not see the new controls in place (the 3 lanes, etc etc etc) do that next; always push + merge when task complete

| Point | Status |
|---|---|
| The order of the packs | CANON: the plane pack comes next. This replaces "do the change once the other tasks are done" (round 18). The task that ran at that moment (`0724`) ends first. |
| The order inside the pack | PROPOSED: the controls come first. These are the two keys, the plane change, Up as the jump, Down as the crouch, the gamepad and the cabinet pages. Then come the exact hit bands, the two guards, the crouch attacks and the shoves. |
| The other packs | They wait: the second and the third hyper of each style, the slime growth, the gunslinger, the tech and tentacle moves, the build mode and the themes. Each waiting task has a note about the planes. |
| Merge and push | CANON: "always". Each finished task goes into `main` and to GitHub, with no question. |

How the lead reads "always push + merge when task complete":

- A task is complete when its builder, its critic and its verify pass. The checks and the limits stay as they are.
- It covers each task of this queue, and also a new one. So the 12 body tasks have the merge marker now.
- It covers the commits of the lead for finished work: the ledger, the task files and the docs.
- It does not cover a paid job, a delete, a rename, or a change of a limit or a gate. An open design question stays open.
