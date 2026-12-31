---
id: 0771-shell-tech-poses
title: Tech - the poses and the devices of the two new specials
owns:
  - src/shell/anim/beamtech-moves.ts
  - src/shell/anim/shot-looks.ts
  - src/shell/effects.ts
  - tests/shell-anim-beamtech.test.ts
  - tests/shell-anim-shots.test.ts
  - src/shell/look/fx-shapes.ts
  - tests/shell-effects.test.ts
  - tests/*.test.ts
  - src/shell/look/beam.ts
  - src/shell/look/hyper-back.ts
depends: [0770-content-tech-moves]
merge: authorized
timeout_min: 120
proof:
  - pnpm verify
  - pnpm exec vitest run tests/shell-anim-beamtech.test.ts tests/shell-anim-shots.test.ts tests/shell-effects.test.ts
  - pnpm fb shots --shot stand 'p1=protogen&p2=dummy&seed=1&skip=30&pause=1&boxes=1'
---

## Goal

Each new special has its own pose and its device. The drop has its own shot look.

## Acceptance

Start:

- Start from `main`. A first run on 2026-12-31 wrote the change, but the PC had too little memory and stopped the run during its `pnpm verify`. The task itself did not fail.
- Bring that work back with one command: `pnpm exec tsx /home/pc/MEGA/code/furry-beatemup-lab/runs/design/lead/bring_back.ts d88e763`. It writes the files of that commit, and it names each file that has a newer change in `main`.
- Read the whole change and compare it with the acceptance items. Nobody reviewed it. Repair what is missing, make the pictures again and look at them, run each proof command and commit.
- Read the design text first: `/home/pc/MEGA/code/furry-beatemup-lab/runs/design/styles2/beamtech-2.md`. Its part "Tasks" has this task as `2`, and the sections before it give each rule and each table.
- The task `0770-content-tech-moves` is in `main`. Read its newest report: `/home/pc/MEGA/code/furry-beatemup-lab/runs/task-0770-content-tech-moves/` (the newest folder, `builder-report.md`).

The files of this task: `src/shell/anim/beamtech-moves.ts`, `src/shell/anim/shot-looks.ts`, `src/shell/effects.ts`, `tests/shell-anim-beamtech.test.ts`, `tests/shell-anim-shots.test.ts`, `src/shell/look/fx-shapes.ts`, `tests/shell-effects.test.ts`, `tests/*.test.ts`, `src/shell/look/beam.ts`, `src/shell/look/hyper-back.ts`.

The acceptance items, from the design text:

- Each of the 6 new records has a clip. A test shows that no record of the style uses the plain move pose.
- The shot of Volt drop has its own look.
- A test shows the ring of lamps in each ring frame of the crown, and no ring after the blast.
- `pnpm fb shots` with `p1=protogen` and `boxes=1`: one shot of each new record on its first active frame.
- The builder looks at each shot and says what it shows.
- One small repair from the task `0767-shell-skin-hare`: `MAIN_HUES` in `src/shell/look/hyper-back.ts` has the hue 31 of the rabbit for `hare`, and an old comment above it. The hare has its own red fur now. Measure its hue with `src/shell/rig/palette.ts` (the mean fur color is #993f2f, a hue of about 9), write the new hue and remove the old comment. The flash test of its three hypers must still pass at 2.8 percent.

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
- The look pack (tasks `0810` to `0824`) is in `main`, and it changed the effects. `src/shell/look/fx-shapes.ts` holds the drawing of each effect as pure flat parts at an age: opaque tones with a white core. `src/shell/effects.ts` holds only the records and the painter. Draw a new effect in `fx-shapes.ts` in that style. The test of `tests/shell-effects.test.ts` covers each kind of effect.
- The task `0739-shell-hyper-flash` puts each hyper of the content in one flash test with the real camera (rule L17, limit 2.8 percent of the picture). Measure Dynamo crown and Volt drop with the same helper `tests/helpers/flash-limit.ts`, and write the numbers in the report.

## Open questions

## Runner report (2026-12-31T17:59:32.016Z)

- Result: DONE
- Reason: merged, verify of the merge CLEAN (CLEAN runs/20261231-145631-verify-487254 (180.0 s, 418.2 CPU s))
- Run folder: runs/task-0771-shell-tech-poses/20261231-144319
- Time: 16.2 min. Tokens: 3.71 M.
