---
id: 0797-arcade-creator-steps
title: Build mode - the steps of the rows
owns:
  - src/arcade/creator.ts
  - src/arcade/*.ts
  - content/creator.json
  - tests/arcade-creator.test.ts
  - tests/arcade*.test.ts
depends: [0796-shell-arcade-custom]
merge: authorized
timeout_min: 120
proof:
  - pnpm verify
  - pnpm exec vitest run tests/arcade-creator.test.ts
  - pnpm fb content-check
  - pnpm fb arcade --seeds 1..5
---

## Goal

A pure module holds the steps of the build mode. The steps cover the rows, the values of each row, the box LEAVE, the row DONE and the idle count. The cabinet does not use it before task 9.

## Acceptance

Start:

- Start from `main`. Apply no patch.
- Read the design text first: `/home/pc/MEGA/code/furry-beatemup-lab/runs/design/creator/CREATOR-UPDATE.md`. Its part "Tasks" has this task as `8`, and the sections before it give each rule and each table.
- The task `0796-shell-arcade-custom` is in `main`. Read its newest report: `/home/pc/MEGA/code/furry-beatemup-lab/runs/task-0796-shell-arcade-custom/` (the newest folder, `builder-report.md`).

The files of this task: `src/arcade/creator.ts` (new), `src/arcade/*.ts`, `content/creator.json`, `tests/arcade-creator.test.ts` (new), `tests/arcade*.test.ts`.

The acceptance items, from the design text:

- The module keeps no state of its own. One function takes the build mode screen, the presses of one tick, the creator data and the content.
- That function gives the next screen and a result: none, "save" with a recipe, or "leave".
- The rows are PLAN, SPECIES, BODY, STYLE and DONE. A plan with one body type has no row BODY.
- Stick up and down change the row. Stick left and right change the value, and each list goes round at its end.
- The rows SPECIES and STYLE list only the values of the chosen body plan.
- After a change of the plan, the two rows show the last values of the player for that plan.
- A test walks each value of each row. Each draft that the presses can reach passes `checkRecipe`.
- An attack button goes to the next row. START goes to the row DONE.
- An attack button or START on DONE gives the result "save". The name of the recipe is the word of the species.
- GRD goes back one row. GRD on PLAN opens the box LEAVE, with NO as the first choice. YES gives the result "leave".
- After 3600 ticks with no press, a count from 10 shows. At 0, the result is "leave". A press starts the idle time again.
- The two times come from `content/creator.json`.
- The first draft has the first plan, the first species, the body type `normal` and the first style.
- A test runs one list of presses two times. The screens are equal.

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
- The words of Bruno that this task serves (rulings ledger, round 10): Bruno listed what the hand test did not show, and the list ends with "nor the build mode". The build mode is the character creator.
- Bruno did not answer the five questions of the design text. The lead builds with option A in each one. This task follows question 1.
- This design text is an update. The old text has the full design: `/home/pc/MEGA/code/furry-beatemup-lab/runs/design/creator/CREATOR.md`. Read its sections 10.1 and 10.2. Where the two texts disagree, the update wins. The old text says `cub` for the body type `small`. The key table of section 10.2 is old: this module knows buttons, not keys.
- The hypers design: each style has three hypers, and each one is active. The build mode has no row for a hyper.
- The slime growth design: the plan `slime` has one body type, so it has no row BODY.
- The cabinet layer has no random source and no clock. This task makes no random choice.
- The rows NAME and DELETE and the color rows come in later tasks. Keep the list of the rows easy to extend.

## Open questions
