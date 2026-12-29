---
id: 1126-shell-plane-floor
title: Lanes - the floor bands and the shadow of each plane
owns:
  - src/shell/view.ts
  - src/shell/look/planes.ts
  - tests/shell-look-planes.test.ts
  - src/shell/look/stage.ts
  - src/shell/look/stage-table.ts
  - tests/shell-stage.test.ts
depends: [1106-core-plane-change]
merge: authorized
timeout_min: 120
proof:
  - pnpm verify
  - pnpm exec vitest run tests/shell-look-planes.test.ts tests/shell-stage.test.ts
  - pnpm fb shots --shot floor-middle 'p1=fox&p2=dummy&seed=1&skip=30&pause=1'
  - pnpm fb shots --shot floor-front 'p1=fox&p2=dummy&seed=1&skip=30' --play 'tap:KeyE wait:40'
  - pnpm fb shots --shot floor-back 'p1=fox&p2=dummy&seed=1&skip=30' --play 'tap:KeyQ wait:40'
  - pnpm fb shots --shot floor-grey 'p1=fox&p2=dummy&seed=1&skip=30&greybox=1&pause=1'
  - pnpm fb perf --seconds 10 --query 'p1=fox&p2=wolf&seed=1'
---

## Goal

The floor shows the three planes as bands, and the band of the player is lit. Each shadow shows the plane of its body. The rules are S1 to S6 of section 5.2.

## Acceptance

Start:

- Start from `main`. Apply no patch.
- Read the design text first: `/home/pc/MEGA/code/furry-beatemup-lab/runs/design/lanes/LANES.md`. Its part "Tasks" has this task as `27`, and the sections before it give each rule and each table.
- The task `1106-core-plane-change` is in `main`. Read its newest report: `/home/pc/MEGA/code/furry-beatemup-lab/runs/task-1106-core-plane-change/` (the newest folder, `builder-report.md`).

The files of this task: `src/shell/view.ts`, `src/shell/look/planes.ts` (new), `tests/shell-look-planes.test.ts` (new), `src/shell/look/stage.ts`, `src/shell/look/stage-table.ts`, `tests/shell-stage.test.ts`.

The acceptance items, from the design text:

1. The floor has three bands. Each band is one gap deep, with its plane in the middle. The view reads the plane table of the rules.
2. The middle band has the floor tone. The two others are 6 percent darker in value. A line of 1 dot divides two bands.
3. The band of the plane of the player is 8 percent lighter in value. Its two edge lines have the color of the player.
4. The lit band changes on `plane_changed` of the player. No band tone changes by 10 percent or more.
5. The grey room of the option `greybox=1` shows the same bands and lines.
6. The shadow of a fighter is on the floor at its z. It moves with the body in a change, and it stays on the plane in a jump.
7. The size of the shadow comes from the width of the body, by rule L12 of the look study. It does not read the z band.
8. `src/shell/look/planes.ts` is pure. It gives the band of a z value and the lit band of a state.
9. Tests: the band of each plane, and the lit band on the ticks 6, 7 and 8 of a change.
10. Pictures: the player on each of the three planes, and one picture of the grey room.
11. `pnpm fb perf` is CLEAN.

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
- Some files of this task come from the look pack of the queue. If one of them is not in your `main`, do not make it: stop, and write the question in the report.
- Take each picture with `pnpm fb shots`. A wait of a play step is not exact, so look at the picture and change the wait until the picture shows the moment that the item names.
- The proof commands use the keys of the layout `arrows`: the arrow keys, `KeyA KeyS KeyD` for the punches, `KeyZ KeyX KeyC` for the kicks, `KeyQ` and `KeyE` for the planes, and the two bracket keys for the dummy. If the keys of your `main` are different, use its keys and say it in the report.
- The look study of the lead has the rules of the look: flat tones, no fade, a flat shadow (rules L12 to L17). Read the stage code of your `main` and keep its style.
- The camera of your `main` can differ from the camera of the design text, because the look pack changes it. Measure the feet line of each plane in a picture, and give the three numbers in the report.
- This task changes no golden hash. If a hash changes, do not write it: find the cause, and name it in the report.
- **The lead changed the order of the pack on 2026-12-29**, because Bruno wants the controls first. The order now: `1100`, `1101`, `1105`, `1106` (with 1107 and 1109), `1126`, `1110`, `1111`, `1112`, `1117` (with 1118), `1158`, `1115`, `1116`, `1127`, `1128`, `1113`, `1114`, `1102`, `1103`, `1104`, `1108`, then `1119` and up. So a sentence of the design text or of this task such as "still works after this task", "comes later" or "is in your `main`" can be wrong. Look at `queue/done/` and at your `main`, and say each difference in the report.
- The other packs (the second and the third hyper of each style, the slime growth, the gunslinger, the tech and tentacle moves, the build mode, the themes) come after the planes. Their moves and files are not in your `main`. An item about them has nothing to do then: say so in the report.
- The lead took two pictures on 2026-12-29 with the camera of `main`. The floor goes from line 455 to line 570 of a picture with 720 lines. The feet of the fox are at about line 560 at the front edge and at about line 460 at the back edge. So each band has about 38 lines, and the text panel at the bottom starts at line 575. The camera needs no change. The stones of the floor have three light tones: look at the picture and make sure that a person sees the three bands at first sight, also with the stones. Bruno looks for the three lanes, so a band that a person must search for is a fault.

## Open questions

## Runner report (2026-12-29T19:25:29.187Z)

- Result: DONE
- Reason: merged, verify of the merge CLEAN (CLEAN runs/20261229-162325-verify-100738 (123.7 s, 329.8 CPU s))
- Run folder: runs/task-1126-shell-plane-floor/20261229-160347
- Time: 21.7 min. Tokens: 4.78 M.
