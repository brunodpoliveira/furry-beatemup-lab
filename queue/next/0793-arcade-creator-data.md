---
id: 0793-arcade-creator-data
title: Build mode - the creator data file and the lists of the rows
owns:
  - src/arcade/creator-data.ts
  - src/arcade/index.ts
  - content/creator.json
  - tools/content.ts
  - tests/arcade-creator-data.test.ts
  - tests/*.test.ts
depends: [0792-content-recipe-build]
merge: authorized
timeout_min: 120
proof:
  - pnpm verify
  - pnpm exec vitest run tests/arcade-creator-data.test.ts
  - pnpm fb content-check
---

## Goal

The file `content/creator.json` holds each value of the build mode that is not a rule of the fight. Examples are the body types of each body plan, the name rule, the words and the times. Pure functions give the lists of the rows, and they check a recipe against the content.

## Acceptance

Start:

- Start from `main`. Apply no patch.
- Read the design text first: `/home/pc/MEGA/code/furry-beatemup-lab/runs/design/creator/CREATOR-UPDATE.md`. Its part "Tasks" has this task as `4`, and the sections before it give each rule and each table.
- For this task only, the lead gives you these lead-only paths: `tools/content.ts`.
- The task `0792-content-recipe-build` is in `main`. Read its newest report: `/home/pc/MEGA/code/furry-beatemup-lab/runs/task-0792-content-recipe-build/` (the newest folder, `builder-report.md`).

The files of this task: `src/arcade/creator-data.ts` (new), `src/arcade/index.ts`, `content/creator.json` (new), `tools/content.ts`, `tests/arcade-creator-data.test.ts` (new), `tests/*.test.ts`.

The acceptance items, from the design text:

- `content/creator.json` has its own schema in `src/arcade/creator-data.ts`. It is not in `CONTENT_FILES`, so the core never reads it.
- It has `version` 1, `slots` 8, the name rule, the body types of each body plan, the words and the times.
- The name rule: 1 to 8 symbols from the capital letters, the digits, the space and the hyphen.
- The times: 3600 idle ticks, a count from 10, and 120 ticks for the saved screen.
- The plan `slime` has the body type `normal` only. Each other plan has the three body types.
- The words of the body types are SMALL, NORMAL and LARGE.
- The species of a body plan are the species of the stock fighters with that plan. Their order is the order of the fighter file.
- The styles of a body plan are the styles of the content with that `bodyPlan` and with moves. Their order is the order of the style file.
- With the content of 2026-12-28, the four plans have 8, 3, 3 and 2 species. They have 6, 1, 1 and 1 styles.
- The word of a species is its id in capital letters. The creator data can give another word for a pair of a plan and a species.
- The word of a style is its name in capital letters.
- Each word of a row value has at most 10 letters, and the pixel font has each glyph. A test proves it.
- `checkCreator` refuses a word for a pair that no stock fighter has. It also refuses a plan with no body type, and a count of slots outside 1 to 16.
- `checkRecipe` gives the bad rows of a recipe: the species, the body type, the style, the colors or the name. A good recipe gives an empty list.
- `repairRecipe` gives a legal value for each bad row, and it changes no good row.
- `readCustom` reads one value of the URL option `custom=`: a recipe text. It gives the recipe, or an error text with the bad part.
- A test walks each plan, species, body type and style of the lists. Each recipe passes `checkRecipe`, and its record passes `checkContent`.
- The file has an empty `palette`. So a recipe with a color above 0 fails `checkRecipe` now.
- `loadAndCheckContent` in `tools/content.ts` reads `content/creator.json` and runs `checkCreator`. A bad file gives a problem line with the file name.
- `pnpm fb content-check` prints CLEAN.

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
- Bruno did not answer the five questions of the design text. The lead builds with option A in each one. This task follows questions 1 and 2.
- This design text is an update. The old text has the full design: `/home/pc/MEGA/code/furry-beatemup-lab/runs/design/creator/CREATOR.md`. Read its sections 3, 5.3 and 6.3. Where the two texts disagree, the update wins. The old text says `cub` for the body type `small`. The sample file of section 5.3 has lists and code numbers that this task does not use.
- The schema of the creator data is in the cabinet layer, as the schema of the arcade data is. The shell and the tools import it. The drivers and the content layer do not.
- The slime growth design gives the size of a slime by its mass. So the plan `slime` has the body type `normal` only.
- The tech design gives the style `beamtech` the screen name TECH, and the gunslinger design adds a style and the hare. Read each list from the content of your `main`, and write no count in the code.
- A limit of the lead for the whole project (rulings ledger, round 15): each fighter is an adult. A body type changes the size only. No option gives a child-like body, a child-like face or the behavior of a child. The words of the body types are SMALL, NORMAL and LARGE.
- A second room studies themes of the audience. It can propose more options later. Then the recipe gets one more optional field and this file one more list. Build no such option now.
- The field `public` of the old text leaves version 1.
- For this task only, the lead gives you these lead-only paths: `tools/content.ts`.

## Open questions
