---
id: 1158-shell-poses-low
title: Lanes - the poses of the crouch and of the plane change for the four bodies
owns:
  - src/shell/anim/statuses.ts
  - src/shell/anim/quad-statuses.ts
  - src/shell/anim/slime-statuses.ts
  - src/shell/anim/tentacle-statuses.ts
  - src/shell/anim/animate.ts
  - src/shell/anim/quad-animate.ts
  - src/shell/anim/slime-animate.ts
  - src/shell/anim/tentacle-animate.ts
  - tests/shell-anim.test.ts
  - tests/shell-anim-quad.test.ts
  - tests/shell-anim-slime.test.ts
  - tests/shell-anim-tentacle.test.ts
depends: [1117-content-crouch-box]
merge: authorized
timeout_min: 120
proof:
  - pnpm verify
  - pnpm exec vitest run tests/shell-anim.test.ts tests/shell-anim-quad.test.ts tests/shell-anim-slime.test.ts tests/shell-anim-tentacle.test.ts
  - pnpm fb shots --shot crouch-biped 'p1=fox&p2=dummy&seed=1&skip=30' --play 'down:ArrowDown wait:20'
  - pnpm fb shots --shot plane-biped 'p1=fox&p2=dummy&seed=1&skip=30' --play 'tap:KeyE wait:4'
  - pnpm fb shots --shot crouch-quad 'p1=quad&p2=dummy&seed=1&skip=30' --play 'down:ArrowDown wait:20'
  - pnpm fb shots --shot plane-quad 'p1=quad&p2=dummy&seed=1&skip=30' --play 'tap:KeyE wait:4'
  - pnpm fb shots --shot crouch-slime 'p1=slime&p2=dummy&seed=1&skip=30' --play 'down:ArrowDown wait:20'
  - pnpm fb shots --shot plane-slime 'p1=slime&p2=dummy&seed=1&skip=30' --play 'tap:KeyE wait:4'
  - pnpm fb shots --shot crouch-tentacle 'p1=tentacle&p2=dummy&seed=1&skip=30' --play 'down:ArrowDown wait:20'
  - pnpm fb shots --shot plane-tentacle 'p1=tentacle&p2=dummy&seed=1&skip=30' --play 'tap:KeyE wait:4'
  - pnpm fb shots --shot mid-fox-1 'p1=fox&p2=dummy&seed=1&bot=1&skip=11&pause=1' --shot mid-fox-2 'p1=fox&p2=dummy&seed=1&bot=1&skip=96&pause=1' --shot mid-quad-1 'p1=quad&p2=dummy&seed=1&bot=1&skip=1112&pause=1' --shot mid-quad-2 'p1=quad&p2=dummy&seed=1&bot=1&skip=1186&pause=1' --shot mid-slime-1 'p1=slime&p2=dummy&seed=1&bot=1&skip=13&pause=1' --shot mid-slime-2 'p1=slime&p2=dummy&seed=1&bot=1&skip=139&pause=1' --shot mid-tentacle-1 'p1=tentacle&p2=dummy&seed=1&bot=1&skip=11&pause=1' --shot mid-tentacle-2 'p1=tentacle&p2=dummy&seed=1&bot=1&skip=94&pause=1'
---

## Goal

Bruno sees the crouch and the plane change on each body. The biped, the quadruped, the slime and the tentacle body get their own poses for the statuses `crouch` and `plane`.

## Acceptance

Start:

- This is the second run of the task. The code of the first run is good: its verify was CLEAN, and the critic found no fault in the code. The critic failed it for one proof: no picture showed the middle tick of the tentacle plane change, and the report described the picture `t1.png` wrongly.
- Bring that work back with one command: `pnpm exec tsx /home/pc/MEGA/code/furry-beatemup-lab/runs/design/lead/bring_back.ts c2bfb0d`. It writes the 12 files of that commit, and it names each file that has a newer change in `main`.
- Read the report and the verdict of the first run: `builder-report.md` and `critic-report.md` in `/home/pc/MEGA/code/furry-beatemup-lab/runs/task-1158-shell-poses-low/20261229-174847/`.
- Do not build the poses again. Take the pictures of item 15 with the last proof command of this task: it stops the clock on tick 7 of the plane change, one time to each side, for each body. The lead ran it with your code, and each picture showed the status `plane`. Look at each picture and describe what it shows. If a picture is on another tick in your `main`, find the new `skip` with `pnpm exec tsx /home/pc/MEGA/code/furry-beatemup-lab/runs/design/lead/bot_plane.ts fox quad slime tentacle`.
- Then run `pnpm verify`, make the commit and write a full new report for all items.
- Read the design text first: `/home/pc/MEGA/code/furry-beatemup-lab/runs/design/lanes/LANES.md`. Its part "Tasks" has these poses in the tasks `25` and `26`, and the sections before it give each rule and each table.
- The task `1117-content-crouch-box` is in `main`. Read its newest report: `/home/pc/MEGA/code/furry-beatemup-lab/runs/task-1117-content-crouch-box/` (the newest folder, `builder-report.md`).

The files of this task: `src/shell/anim/statuses.ts`, `src/shell/anim/quad-statuses.ts`, `src/shell/anim/slime-statuses.ts`, `src/shell/anim/tentacle-statuses.ts`, the four files `animate.ts`, `quad-animate.ts`, `slime-animate.ts` and `tentacle-animate.ts` beside them, and the four test files of these bodies.

The acceptance items:

1. Biped, `crouch`: a deep squat with one hand near the floor. The top of the head is at 57 to 67 percent of the standing height.
2. Biped, `plane`: a side step with a turn of the body. 3 ticks to wind, 8 ticks to stretch toward the new plane, 6 ticks to settle.
3. Quadruped, `crouch`: the chest is at the floor, and the hind legs stay bent.
4. Quadruped, `plane`: one bound to the side, with the body long in the travel.
5. Slime, `crouch`: it goes flat and wide. Its height is 55 to 65 percent of its standing height, and its width is 15 percent or more larger.
6. Slime, `plane`: it stretches toward the new plane and then pulls its mass after it.
7. Tentacle body, `crouch`: the core sinks between the limbs, and the limbs spread on the floor.
8. Tentacle body, `plane`: it rolls to the side on its limbs.
9. A body goes down into the crouch in 3 to 5 ticks and stays there. The next status starts from the low pose, with no jump of the picture.
10. A plane change to the back and a plane change to the front lean to different sides: `planeTo` and the z of the fighter tell the side.
11. The pose of a crouch is not higher than its box by more than 10 percent of the box height. The picture of a crouching slime can be lower than its box.
12. No foot and no part is more than 0.02 m under the floor in a pose.
13. Each clip obeys the pose rule of the look pack for each second tick, if that rule is in your `main`.
14. A crouch in a motion is short. A quarter circle and its special look clean: no body part jumps from the crouch to the first pose of the move. The report has one film strip or three pictures of it.
15. Pictures: the held crouch and the middle tick of the travel, for each of the four bodies.
16. Each pose is our own. Take the louder pose when two poses obey the list.

## Notes

- Bruno looked at the game on 2026-12-29 and did not see the new controls. So this task comes early, and the player sees the crouch and the side step. The poses of the jump startup and of the crouch guard come later, in the tasks `1124-shell-poses-upright` and `1125-shell-poses-soft`.
- The new stances of the task `0694-shell-anim-stances` also come later. Build the crouch so that it starts from the stand pose of your `main`, and not from a copy of its numbers. Then a new stance changes the way into the crouch too.
- This task has the merge marker of Bruno (2026-12-28): its branch goes to `main` when the builder, the critic and verify pass.
- Each rule and each value of the design text is a proposal that Bruno did not confirm. Write "Proposal, not confirmed by Bruno" at the top of each new section of a doc.
- Change only the files of the list `owns`. If the task needs one more file, write it under LEAD-REQUESTS and do not change it.
- An old test in a file of `owns` can fail because of your change. Repair that test so that it still tests its own rule, and say the change in the report.
- Never weaken an old test, and never change a golden hash that the task does not name.
- The game is original (CLAUDE.md, "Originality"). Copy no name, pose, effect or sound of another game.
- A move is data, and each rule of the core is general (CLAUDE.md, rule 8): no move id, style id or fighter id in a rule. A table of the shell (poses, looks, sounds) can have such an id as its key.
- Keep the tests fast: no new test runs longer than 5 seconds on a PC with a load of 5.
- This PC always has other jobs. If verify is DIRTY only for its time or its CPU budget, write each number and the load (`cat /proc/loadavg`) in the report, wait 2 minutes and run verify one more time. Never change a limit, a budget or a time.
- If a test fails only with "Test timed out" at a high load, run it one more time. It is not a fault of the code.
- The folder `runs/` of your worktree is empty at the start. Each run folder that you make is in your worktree, and the lead keeps a copy of each picture folder.
- `pnpm fb shots` takes the browser lock: wait for it. The waits of `--play` are in ticks and are not exact. The tool stops the clock for the picture, so do not send the pause key.
- All shots of one `pnpm fb shots` run share the stored settings of the page. A tap of `0`, `7` or `8` in one shot changes the start of each later shot of that run. Put such a shot last, or give it a run of its own.
- The graphics card of this PC has 2 GB, and other programs use it. A run of pictures can fail with `A WebGL context could not be created`. A CLEAN run can also have an empty picture of one color, or a scene that is cut or 2 times too large. This is not a fault of your code. Wait 2 minutes, make the picture again, and say so in the report. Never accept such a picture as a proof.
- While other programs use the graphics card, the page draws on the processor. Then one picture run takes up to 2 minutes, and one frame can have 10 ticks. So the steps of `--play` are less exact. For an exact tick, use `bot=1` with `skip=N` and `pause=1`.
- Look at each picture before you describe it. Name the run folder of each picture in the report.
- `main` moves while you work, because other tasks merge. Do not merge and do not rebase: the runner makes the trial merge.
- Make one commit with your work, only with a CLEAN `pnpm verify`. Change no file outside your worktree.
- The task `0701-shell-key-layouts` changes the keys of a new browser page to the layout `arrows`: the four arrow keys, `KeyA KeyS KeyD` for the punches, `KeyZ KeyX KeyC` for the kicks, `Space` and `ShiftLeft`. Read `LAYOUTS` in `src/shell/input.ts` of your `main`. If it is there, each `--play` step of yours uses those codes. If it is not there, use the codes of `KEYMAP`.
- Bruno asked for this change on 2026-12-28 (rulings ledger, round 18), and he answered five questions about it on the same day (round 24). Section 1.2 of the design text has his words and each canon point.
- Bruno answered the two questions of the design text with the first way, (a) (round 26 of the ledger). An attack from the air beats the crouch guard. The launcher stays on forward + HP, and the sweep stays on forward + HK. Each other rule and each number of the design text is a proposal that Bruno did not confirm. The part "Questions for Bruno" also has a list of open points. This task builds the choice that each open point names.
- Read the notes at the start of the part "Tasks" of the design text: they are for each task. The table "The facts that can be stale" names each fact that you must take from your `main`.
- The design text is from 2026-12-28, and about 200 tasks merge before the first task of its list. When a fact of the text is not true in your `main`, use the fact of your `main`, and say the difference in the report.
- Use our own terms: plane, plane change, band, reach, wide move, level, high hit, overhead, stand guard, crouch guard, low body, crouch normal, shove. Known games have rules of this kind. Take no term, no name, no pose and no effect of another game.
- This task changes only the shell. The core, the content and the drivers stay the same.
- The operating word of Bruno for the whole game is "high-energy" (rulings ledger, round 15). When two poses obey the list, take the louder one. A pose never decides a hit: the box of the core decides it.
- Take each picture with `pnpm fb shots`. A wait of a play step is not exact, so look at the picture and change the wait until the picture shows the moment that the item names.
- The proof commands use the keys of the layout `arrows`: the arrow keys, `KeyA KeyS KeyD` for the punches, `KeyZ KeyX KeyC` for the kicks, `KeyQ` and `KeyE` for the planes, and the two bracket keys for the dummy. If the keys of your `main` are different, use its keys and say it in the report.
- The crouch pose is the start and the end of each crouch normal of the later packs. Give it a clear outline.
- This task changes no golden hash. If a hash changes, do not write it: find the cause, and name it in the report.
- **The lead changed the order of the pack on 2026-12-29**, because Bruno wants the controls first. The order now: `1100`, `1101`, `1105`, `1106` (with 1107 and 1109), `1126`, `1110`, `1111`, `1112`, `1117` (with 1118), `1158`, `1115`, `1116`, `1127`, `1128`, `1113`, `1114`, `1102`, `1103`, `1104`, `1108`, then `1119` and up. So a sentence of the design text or of this task such as "still works after this task", "comes later" or "is in your `main`" can be wrong. Look at `queue/done/` and at your `main`, and say each difference in the report.
- The other packs (the second and the third hyper of each style, the slime growth, the gunslinger, the tech and tentacle moves, the build mode, the themes) come after the planes. Their moves and files are not in your `main`. An item about them has nothing to do then: say so in the report.

## Open questions

## Runner report (2026-12-29T21:52:53.730Z)

- Result: DONE
- Reason: merged, verify of the merge CLEAN (CLEAN runs/20261229-184813-verify-208428 (279.4 s, 433.5 CPU s))
- Run folder: runs/task-1158-shell-poses-low/20261229-182839
- Time: 24.2 min. Tokens: 4.65 M.
