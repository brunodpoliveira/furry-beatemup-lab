---
id: 0808-arcade-color-rows
title: Build mode - the color rows (after the look study)
owns:
  - src/arcade/*.ts
  - src/shell/arcade/*.ts
  - arcade.html
  - content/creator.json
  - tests/arcade-creator-colors.test.ts
  - tests/arcade*.test.ts
  - tests/shell-arcade*.test.ts
  - docs/ARCADE.md
depends: [0807-shell-zone-colors]
merge: authorized
timeout_min: 120
proof:
  - pnpm verify
  - pnpm exec vitest run tests/arcade-creator-colors.test.ts
  - pnpm fb content-check
  - pnpm fb arcade --seeds 1..20
  - pnpm fb shots --page arcade.html --shot build-colors 'seed=1&skip=700&sound=0&store=0&coin=free' --play 'tap:Enter wait:40 tap:Space wait:30'
---

## Goal

The build mode has one row for each color zone of the species. Each row shows a swatch box and the word of the color. This task waits for the look study.

## Acceptance

Start:

- Start from `main`. Apply no patch.
- Read the design text first: `/home/pc/MEGA/code/furry-beatemup-lab/runs/design/creator/CREATOR-UPDATE.md`. Its part "Tasks" has this task as `19`, and the sections before it give each rule and each table.
- The task `0807-shell-zone-colors` is in `main`. Read its newest report: `/home/pc/MEGA/code/furry-beatemup-lab/runs/task-0807-shell-zone-colors/` (the newest folder, `builder-report.md`).

The files of this task: `src/arcade/*.ts`, `src/shell/arcade/*.ts`, `arcade.html`, `content/creator.json`, `tests/arcade-creator-colors.test.ts` (new), `tests/arcade*.test.ts`, `tests/shell-arcade*.test.ts`, `docs/ARCADE.md`.

The acceptance items, from the design text:

- `content/creator.json` has the zone names of a species. A species has up to three names of at most 8 letters, for example FUR, BELLY and CLOTHES.
- A test keeps the data and the shell equal. A species has as many zone names as its model has zones in `SKINS`.
- The build mode shows one row for each zone name, between STYLE and NAME. A species with no zone has no color row.
- Each row lists AS MADE and each swatch of the palette. It shows a box of 8 by 7 dots in the color of the swatch.
- The screen parts take a box with a free color, and the page draws it.
- The random button of the build mode chooses colors too.
- The bot of the cabinet sets each color row by its seed.
- The layout test passes with the longest zone names and the longest swatch words.
- Picture `build-colors`: the build mode with three color rows.
- A second picture shows a saved fighter on the select screen in its colors. The report gives its `--play` steps.
- `pnpm fb arcade --seeds 1..20` is CLEAN.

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
- This task waits for the look study. The look tasks 0810 and 0814 must be in your `main`. If they are not, stop: the task has a wrong start.
- Bruno did not answer the five questions of the design text. The lead builds with option A in each one. This task follows question 4.
- This design text is an update. The old text has the full design: `/home/pc/MEGA/code/furry-beatemup-lab/runs/design/creator/CREATOR.md`. Read its sections 4.5 and 10.3. Where the two texts disagree, the update wins. The old text says `cub` for the body type `small`.
- The look study restyles the cabinet screens (its task 0822). Use the screen parts of your `main`.
- The hands design: no screen has a fixed key name. Read how the page HOW TO PLAY gets its key names, and use the same function.
- If the shape of the cabinet state changes, read its version number in `src/arcade/types.ts` and add one. Other tasks changed that number before you.
- A row or a key of your `main` can differ from the `--play` steps of the proof. Then change the steps and say so in the report.

## Open questions
