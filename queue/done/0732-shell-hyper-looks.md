---
id: 0732-shell-hyper-looks
title: Hypers - the look of each beam hyper and of each hyper object
owns:
  - src/shell/anim/shot-looks.ts
  - src/shell/view.ts
  - src/shell/effects.ts
  - tests/shell-anim-shots.test.ts
  - src/shell/look/fx-shapes.ts
  - src/shell/look/beam.ts
  - src/shell/look/hyper-back.ts
  - tests/shell-effects.test.ts
  - tests/shell-feel.test.ts
  - tests/*.test.ts
depends: [0728-content-hypers-c]
merge: authorized
timeout_min: 120
proof:
  - pnpm verify
  - pnpm exec vitest run tests/shell-anim-shots.test.ts tests/shell-effects.test.ts
  - pnpm fb shots --shot stand 'p1=protogen&p2=dummy&seed=1&skip=30&pause=1&boxes=1'
  - pnpm fb perf --seconds 10 --query 'p1=protogen&p2=protogen&seed=1&boxes=1'
---

## Goal

Each beam hyper and each object of a hyper gets its own look, so no two hypers show the same box. The freeze of hyper 3 is larger than the freeze of the others.

## Acceptance

Start:

- Start from `main`. Apply no patch.
- Read the design text first: `/home/pc/MEGA/code/furry-beatemup-lab/runs/design/hypers/HYPERS.md`. Its part "Tasks" has this task as `13`, and the sections before it give each rule and each table.
- The task `0728-content-hypers-c` is in `main`. Read its newest report: `/home/pc/MEGA/code/furry-beatemup-lab/runs/task-0728-content-hypers-c/` (the newest folder, `builder-report.md`).

The files of this task: `src/shell/anim/shot-looks.ts`, `src/shell/view.ts`, `src/shell/effects.ts`, `tests/shell-anim-shots.test.ts`, `src/shell/look/fx-shapes.ts`, `src/shell/look/beam.ts`, `src/shell/look/hyper-back.ts`, `tests/shell-effects.test.ts`, `tests/shell-feel.test.ts`, `tests/*.test.ts`.

The acceptance items, from the design text:

- A test: each hyper of the type `beam`, and each beam part, has a row in the new look table.
- The volley, Five wells and the crash of Summit collapse have a look row.
- Moonless hour shows the flock, and the room stays bright.
- A freeze of 45 ticks gives the larger effect. A freeze of 30 ticks gives the effect of now.
- `pnpm fb shots` gives one picture of each beam hyper. The builder looks at each picture.
- `pnpm fb perf --seconds 10` is in the budget with Flashover ring on the screen.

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
- **The three planes come before this task** (Bruno, 2026-12-29). The design text of this task is older, so use the rules of your `main`: `docs/GDD.md`, `docs/CONTRACT.md` and `src/core/planes.ts`. Up on the stick is the jump, and Down is the crouch. `KeyQ` and `KeyE` change the plane, and no fighter walks in depth. The data has no `depth`, no `depthTmm` and no `walkSpeedZ`. Each box has `reach`: 2 in a hyper, 1 where the design text gives a depth of 0.50 m or more, and 0 for each other box. The grab of a hyper has `reach` 2. Each hit has a `level` by the rule of `tools/planes-data.ts`. In a test, put two fighters on the same plane when the plane is not its subject.
- Each effect is our own. No hyper makes the room dark, and no effect copies another game (CLAUDE.md, "Originality").
- The look pack (tasks `0810` to `0824`) is in `main`, and it changed the effects. `src/shell/look/fx-shapes.ts` holds the drawing of each effect as pure flat parts at an age: opaque tones with a white core. `src/shell/effects.ts` holds only the records and the painter. Draw a new effect in `fx-shapes.ts` in that style. The test of `tests/shell-effects.test.ts` covers each kind of effect.
- The flash limit (rule L17 of the look study) has tests for a beam (task `0785`) and for the pattern of a hyper with its ring (task `0818`). No test has both. So one test of this task measures the whole picture of a hyper: the pattern, the ring, the beam, the start burst and the sparks of its hits. Less than 2.8 percent of the picture changes between light and dark more than 3 times in one second. Use the function of `tests/helpers/flash-limit.ts`. If the sum is too large, make the changes calmer, and never the limit weaker.
- The tests of `src/shell/look/hyper-back.ts` are in `tests/shell-feel.test.ts`, so you own that file too. Change there only a test that your change breaks, and keep its rule.
- The lead looked at the pictures of the tasks 0725 and 0726: in most hits of a hyper, the hit flash covers the bodies and the contact point, and the beam effect covers most of the ball of `thornball-tumble`. For the hits inside a hold or a series of a hyper, draw the flash smaller or away from the bodies, so that the pose stays visible. Keep the rules for flashes. Show it with one picture for each of three hypers.
- In the second picture of Flashover ring (`f2.png` of the task 0728), the ring hides the two bodies almost fully. Give that ring an open middle, or draw it behind the bodies, and prove it with a picture.

## Open questions

## Runner report (2026-12-30T13:00:27.439Z)

- Result: DONE
- Reason: merged, verify of the merge CLEAN (CLEAN runs/20261230-095738-verify-576793 (168.8 s, 393.2 CPU s))
- Run folder: runs/task-0732-shell-hyper-looks/20261230-090327
- Time: 57.0 min. Tokens: 15.82 M.
