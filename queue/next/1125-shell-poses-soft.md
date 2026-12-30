---
id: 1125-shell-poses-soft
title: Lanes - the poses of the slime and the tentacle body for the new statuses and the crouch guard
owns:
  - src/shell/anim/slime-statuses.ts
  - src/shell/anim/tentacle-statuses.ts
  - src/shell/anim/slime-animate.ts
  - src/shell/anim/tentacle-animate.ts
  - tests/shell-anim-slime.test.ts
  - tests/shell-anim-tentacle.test.ts
depends: [1114-driver-jump-startup, 1121-core-guard-levels, 0694-shell-anim-stances, 1158-shell-poses-low]
merge: authorized
timeout_min: 120
proof:
  - pnpm verify
  - pnpm exec vitest run tests/shell-anim-slime.test.ts tests/shell-anim-tentacle.test.ts
  - pnpm fb shots --shot crouch-slime 'p1=slime&p2=dummy&seed=1&skip=30' --play 'down:ArrowDown wait:20'
  - pnpm fb shots --shot crouch-tentacle 'p1=tentacle&p2=dummy&seed=1&skip=30' --play 'down:ArrowDown wait:20'
  - pnpm fb shots --shot crouch-guard-slime 'p1=slime&p2=dummy&seed=1&skip=30' --play 'down:ShiftLeft down:ArrowDown wait:20'
  - pnpm fb shots --shot crouch-guard-tentacle 'p1=tentacle&p2=dummy&seed=1&skip=30' --play 'down:ShiftLeft down:ArrowDown wait:20'
  - pnpm fb shots --shot plane-slime 'p1=slime&p2=dummy&seed=1&skip=30' --play 'tap:KeyE wait:4'
  - pnpm fb shots --shot plane-tentacle 'p1=tentacle&p2=dummy&seed=1&skip=30' --play 'tap:KeyE wait:4'
  - pnpm fb shots --shot jumpstart-slime 'p1=slime&p2=dummy&seed=1&skip=30' --play 'down:ArrowUp wait:2'
  - pnpm fb shots --shot jumpstart-tentacle 'p1=tentacle&p2=dummy&seed=1&skip=30' --play 'down:ArrowUp wait:2'
---

## Goal

The slime and the tentacle body get their own poses for the three new statuses and for the crouch guard.

## Acceptance

Start:

- Start from `main`. Apply no patch.
- Read the design text first: `/home/pc/MEGA/code/furry-beatemup-lab/runs/design/lanes/LANES.md`. Its part "Tasks" has this task as `26`, and the sections before it give each rule and each table.
- The task `1114-driver-jump-startup` is in `main`. Read its newest report: `/home/pc/MEGA/code/furry-beatemup-lab/runs/task-1114-driver-jump-startup/` (the newest folder, `builder-report.md`).
- The task `1121-core-guard-levels` is in `main`. Read its newest report: `/home/pc/MEGA/code/furry-beatemup-lab/runs/task-1121-core-guard-levels/` (the newest folder, `builder-report.md`).

The files of this task: `src/shell/anim/slime-statuses.ts`, `src/shell/anim/tentacle-statuses.ts`, `src/shell/anim/slime-animate.ts`, `src/shell/anim/tentacle-animate.ts`, `tests/shell-anim-slime.test.ts`, `tests/shell-anim-tentacle.test.ts`.

The acceptance items, from the design text:

1. Slime, `crouch`: the pose is in `main` since the task `1158-shell-poses-low`. Repair it only where a new stance breaks it.
2. Slime, `jumpstart`: it presses down over the 4 ticks, by 20 to 30 percent of its height.
3. Slime, `plane`: the clip is in `main` since the task `1158-shell-poses-low`. Repair it only where a new stance breaks it.
4. Slime, crouch guard: the flat body, with a thick rim that stands up on the side of the facing.
5. Tentacle body, `crouch`: the pose is in `main` since the task `1158-shell-poses-low`. Repair it only where a new stance breaks it.
6. Tentacle body, `jumpstart`: the limbs coil under the core.
7. Tentacle body, `plane`: the clip is in `main` since the task `1158-shell-poses-low`. Repair it only where a new stance breaks it.
8. Tentacle body, crouch guard: the core is low, and two limbs cross before it near the floor.
9. The picture of a crouching slime can be lower than its box. The box decides each hit.
10. No part is more than 0.02 m under the floor in a pose.
11. Each clip obeys the pose rule of the look pack for each second tick, if that rule is in your `main`.
12. Pictures: the middle tick of each of the 8 clips.
13. Each pose is our own. Take the louder pose when two poses obey the list.

## Notes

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
- The jump startup lasts 4 ticks. If no picture of the page shows it, test the pose of each of its ticks in a unit test, and say it in the report.
- The growth of the slime of the queue changes the size of the slime. Each pose of this task must work at each size of your `main`.
- This task changes no golden hash. If a hash changes, do not write it: find the cause, and name it in the report.
- **The lead changed the order of the pack on 2026-12-29**, because Bruno wants the controls first. The order now: `1100`, `1101`, `1105`, `1106` (with 1107 and 1109), `1126`, `1110`, `1111`, `1112`, `1117` (with 1118), `1158`, `1115`, `1116`, `1127`, `1128`, `1113`, `1114`, `1102`, `1103`, `1104`, `1108`, then `1119` and up. So a sentence of the design text or of this task such as "still works after this task", "comes later" or "is in your `main`" can be wrong. Look at `queue/done/` and at your `main`, and say each difference in the report.
- The other packs (the second and the third hyper of each style, the slime growth, the gunslinger, the tech and tentacle moves, the build mode, the themes) come after the planes. Their moves and files are not in your `main`. An item about them has nothing to do then: say so in the report.
- The state holds the status before the status of now since the task `1159-core-status-before`. Use it for each way into and out of a pose, and do not infer it from the input history.

## Open questions
