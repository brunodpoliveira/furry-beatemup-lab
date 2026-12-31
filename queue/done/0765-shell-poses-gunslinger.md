---
id: 0765-shell-poses-gunslinger
title: Gunslinger - the poses of the 34 moves and of the three forms
owns:
  - src/shell/anim/gunslinger-moves.ts
  - src/shell/anim/animate.ts
  - tests/shell-anim.test.ts
  - tests/shell-anim-gunslinger.test.ts
  - src/shell/anim/stances.ts
  - tests/shell-anim-stances.test.ts
  - tests/*.test.ts
depends: [0762-content-gunslinger]
merge: authorized
timeout_min: 120
proof:
  - pnpm verify
  - pnpm exec vitest run tests/shell-anim.test.ts tests/shell-anim-gunslinger.test.ts
  - pnpm fb shots --shot stand 'p1=hare&p2=dummy&seed=1&skip=30&pause=1&boxes=1'
---

## Goal

Each move of the style has key poses, and each form has a pose that stays. The player reads the three forms by their outline.

## Acceptance

Start:

- Start from `main`. Apply no patch.
- Read the design text first: `/home/pc/MEGA/code/furry-beatemup-lab/runs/design/gunslinger/gunslinger.md`. Its part "Tasks" has this task as `6`, and the sections before it give each rule and each table.
- The task `0762-content-gunslinger` is in `main`. Read its newest report: `/home/pc/MEGA/code/furry-beatemup-lab/runs/task-0762-content-gunslinger/` (the newest folder, `builder-report.md`).

The files of this task: `src/shell/anim/gunslinger-moves.ts` (new), `src/shell/anim/animate.ts`, `tests/shell-anim.test.ts`, `tests/shell-anim-gunslinger.test.ts` (new), `src/shell/anim/stances.ts`, `tests/shell-anim-stances.test.ts`, `tests/*.test.ts`.

The acceptance items, from the design text:

1. Each of the 34 move ids has a clip. The tests of `STYLES_WITH_CLIPS` pass for the style.
2. On the first frame of each shot window, the firing hand is at most 0.25 m from its box. A test calculates the hand from the pose.
3. The three form poses have the numbers of the table in section 7.1.
4. With `form` 0 or more and a frame after the plain end, `animate` gives the form pose. With `form` -1 it gives the pose of before.
5. `pnpm fb shots` gives one picture of each form. The builder looks at each one, and the report says what it shows.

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
- The files `src/shell/anim/bruiser-moves.ts` and `tests/shell-anim-bruiser.test.ts` show the manner: one clip file and one test file for the style.
- Keep each pose of a clip within 0.4 m of the place of the fighter in the core. If a move needs more, give the distance and the cause in the report.
- Each pose is original. Copy no pose of a film or of another game.
- If `src/shell/anim/stances.ts` is in your `main` (task `0694-shell-anim-stances`), the style `gunslinger` needs a row of its own in `STANCES`: a stance and an idle by the rules A9 to A11 of `/home/pc/MEGA/code/furry-beatemup-lab/runs/design/anim/ANIM.md`. Its strikes then obey the rules A15 to A24. You own that file and its test.
- The bodies and stances of the tasks `0692` to `0695` wait for Bruno, so `src/shell/anim/stances.ts` and `src/shell/rig/shapes.ts` can be absent in your `main`. Then do not make them: use the stand pose and the mesh of today, and say so in the report.

## Open questions

## Runner report (2026-12-31T14:59:10.326Z)

- Result: DONE
- Reason: merged, verify of the merge CLEAN (CLEAN runs/20261231-115636-verify-392683 (153.3 s, 393.9 CPU s))
- Run folder: runs/task-0765-shell-poses-gunslinger/20261231-113756
- Time: 21.2 min. Tokens: 6.55 M.
