---
id: 0766-shell-props-hud
title: Gunslinger - the two pistols and the form display
owns:
  - src/shell/view.ts
  - src/shell/hud.ts
  - src/shell/move-panel.ts
  - src/shell/effects.ts
  - src/shell/look/fx-shapes.ts
  - src/shell/anim/shot-looks.ts
  - tests/shell-hud.test.ts
  - tests/shell-props.test.ts
  - tests/*.test.ts
depends: [0762-content-gunslinger, 0739-shell-hyper-flash]
merge: authorized
timeout_min: 120
proof:
  - pnpm verify
  - pnpm exec vitest run tests/shell-hud.test.ts tests/shell-props.test.ts
  - pnpm fb shots --shot stand 'p1=hare&p2=dummy&seed=1&skip=30&pause=1'
  - pnpm fb perf --seconds 10 --query 'p1=hare&p2=hare&seed=1&boxes=1'
---

## Goal

A fighter of the style holds two pistols on the page. The display shows the form, its time and the used forms.

## Acceptance

Start:

- Start from `main`. Apply no patch.
- Read the design text first: `/home/pc/MEGA/code/furry-beatemup-lab/runs/design/gunslinger/gunslinger.md`. Its part "Tasks" has this task as `7`, and the sections before it give each rule and each table.
- The task `0762-content-gunslinger` is in `main`. Read its newest report: `/home/pc/MEGA/code/furry-beatemup-lab/runs/task-0762-content-gunslinger/` (the newest folder, `builder-report.md`).

The files of this task: `src/shell/view.ts`, `src/shell/hud.ts`, `src/shell/move-panel.ts`, `src/shell/effects.ts`, `src/shell/look/fx-shapes.ts`, `src/shell/anim/shot-looks.ts`, `tests/shell-hud.test.ts`, `tests/shell-props.test.ts` (new), `tests/*.test.ts`.

The acceptance items, from the design text:

1. A biped model of a fighter of the style gets two pistols. Each one is at most 0.10 m from its hand bone, in each pose of a test.
2. A fighter of another style, a body with no hand bones and a plain body get no pistol.
3. The model of the display gives the name `Fold` and 18 ticks for a state with `form` 1 and `formTicks` 18.
4. It gives three marks with the right state for `formsUsed` 3: two used forms and one free form.
5. A fighter of a style with no forms gets no mark.
6. `pnpm fb perf --seconds 10` with two fighters of the style stays inside the frame budget.
7. `pnpm fb shots` gives one picture with the pistols. The builder looks at it, and the report says what it shows.
8. The move list of the training page (`src/shell/move-panel.ts`) has 18 moves for the hare, and it covers the right part of the frame bar panel. Make room, so that the list of the hare and the frame bar do not overlap in a frame of 1280 x 720. The list stays readable, and no row goes away. A test compares the two places, or a picture proves it when the page has no model of the places. The old styles keep their list.
9. The setting for large flashes (`flashes=0` on the page, LARGE FLASHES off in the cabinet) does not reach the flash of a shot after `0764-shell-flash`. With the setting off, the flash of a shot is small and calm, but its tip still shows the end of the box. A test compares the two settings. If the change needs a file that is not in `owns`, write it under LEAD-REQUESTS.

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

## Open questions

## Runner report (2026-12-31T15:20:07.432Z)

- Result: DONE
- Reason: merged, verify of the merge CLEAN (CLEAN runs/20261231-121733-verify-399623 (153.6 s, 392.9 CPU s))
- Run folder: runs/task-0766-shell-props-hud/20261231-120111
- Time: 18.9 min. Tokens: 7.39 M.
