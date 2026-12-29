---
id: 0792-content-recipe-build
title: Build mode - the recipe and the build function for a fighter
owns:
  - src/content/recipe.ts
  - src/content/check.ts
  - content/styles.json
  - tests/content-recipe.test.ts
  - tests/content*.test.ts
depends: [0791-content-style-plan]
merge: authorized
timeout_min: 120
proof:
  - pnpm verify
  - pnpm exec vitest run tests/content-recipe.test.ts
  - pnpm fb content-check
  - pnpm exec vitest run tests/determinism.test.ts
---

## Goal

One pure function makes the fighter record of a custom fighter from a recipe and the content. The check of the stock files uses the same function. So each stock fighter has the numbers of its style and its body type.

## Acceptance

Start:

- Start from `main`. Apply no patch.
- Read the design text first: `/home/pc/MEGA/code/furry-beatemup-lab/runs/design/creator/CREATOR-UPDATE.md`. Its part "Tasks" has this task as `3`, and the sections before it give each rule and each table.
- For this task only, the lead gives you these lead-only paths: `src/content/recipe.ts`, `src/content/check.ts`.
- The task `0791-content-style-plan` is in `main`. Read its newest report: `/home/pc/MEGA/code/furry-beatemup-lab/runs/task-0791-content-style-plan/` (the newest folder, `builder-report.md`).

The files of this task: `src/content/recipe.ts` (new), `src/content/check.ts`, `content/styles.json`, `tests/content-recipe.test.ts` (new), `tests/content*.test.ts`.

The acceptance items, from the design text:

- A recipe has the fields `name`, `bodyPlan`, `species`, `bodyType`, `styleId` and `colors`, and no other field. It holds no number of the rules.
- The function `buildFighter` takes a recipe, a fighter id and the content. Its result passes the fighter schema.
- The health is the `base` health of the style times the health value of the body type, toward zero.
- The fields `walkSpeedX`, `walkSpeedZ`, `dashSpeed` and `backdashSpeed` get the speed value of the body type in the same manner.
- A style with no own value for such a field uses the value of `rules.movement`.
- Each other field of `base` goes into the record with no change. The jump and the air dash are equal for each body type.
- With the normal body, the record has exactly the `base` block of the style.
- The boxes are the boxes of the body plan in `rules.planBoxes`.
- With the content of 2026-12-28, a large `brawler` has health 1150 and the speeds 360, 240, 825 and 720.
- With the same content, a small `brawler` has health 850 and the speeds 440, 293, 1008 and 880.
- `checkStock` builds each stock fighter from its own body plan, species, body type and style. Each field but `id` and `name` must be equal.
- A problem of that rule names the fighter and the field.
- `pnpm fb content-check` prints CLEAN, and the fighter file of the content has no change.
- A test builds each style of the content with each body type. Each result passes `checkContent` together with the stock fighters.
- Two recipes that differ only in the species, the colors and the name give the same numbers.
- A recipe whose style has another body plan gives an error text with the style and the two plans.
- A recipe has a text form, for example `biped.wolf.large.brawler` and `biped.wolf.large.brawler.9.6.0`. Two functions read it and write it.
- A test proves that each recipe text comes back the same after a read and a write.
- The colors go to `look.colors` of the record. With three zeros, the record has no field `look`.
- No golden hash changes.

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
- Bruno did not answer the five questions of the design text. The lead builds with option A in each one. This task follows question 5.
- This design text is an update. The old text has the full design: `/home/pc/MEGA/code/furry-beatemup-lab/runs/design/creator/CREATOR.md`. Read its sections 5.1, 5.2 and 5.4. Where the two texts disagree, the update wins. The old text says `cub` for the body type `small`.
- The build function reads the style, the body plan and the body type. It never reads the species, the colors or the name.
- The fighter file of the content does not change in this task. Change `content/styles.json` only if the new rule proves a `base` value wrong, and say each such change in the report.
- A recipe text has points between its parts, because an id of the content has no point.
- A later room can add one optional field to the recipe for a new option. Build no such field now.
- The content layer imports no other module.
- This task changes no golden hash and no file of the core. If a hash changes, stop and write the cause in the report.
- For this task only, the lead gives you these lead-only paths: `src/content/recipe.ts`, `src/content/check.ts`.
- Read the list of the speed fields from the schema, not from four fixed names. Bruno asked for three fixed planes in place of the free depth, after the other tasks (the ledger, round 18). That change removes `walkSpeedZ`.

## Open questions
