---
id: 0791-content-style-plan
title: Build mode - a style holds its body plan and its base numbers
owns:
  - src/content/schema.ts
  - src/content/check.ts
  - tests/helpers/bundle.ts
  - tools/content.ts
  - content/styles.json
  - content/rules.json
  - tests/content-style-plan.test.ts
  - tests/*.test.ts
  - docs/GDD.md
depends: [0790-content-small-body, 0745-content-ooze-mass, 0762-content-gunslinger, 0767-shell-skin-hare]
merge: authorized
timeout_min: 120
proof:
  - pnpm verify
  - pnpm exec vitest run tests/content-style-plan.test.ts
  - pnpm fb content-check
  - pnpm exec vitest run tests/determinism.test.ts
  - pnpm fb run roster --seeds 1..5
---

## Goal

A style holds its body plan and the numbers of a fighter with the normal body. The rules hold the boxes of each body plan. Two small tables give the health and the ground speed of each body type.

## Acceptance

Start:

- Start from `main`. Apply no patch.
- Read the design text first: `/home/pc/MEGA/code/furry-beatemup-lab/runs/design/creator/CREATOR-UPDATE.md`. Its part "Tasks" has this task as `2`, and the sections before it give each rule and each table.
- For this task only, the lead gives you these lead-only paths: `src/content/schema.ts`, `src/content/check.ts`, `tests/helpers/bundle.ts`, `tools/content.ts`.
- The task `0790-content-small-body` is in `main`. Read its newest report: `/home/pc/MEGA/code/furry-beatemup-lab/runs/task-0790-content-small-body/` (the newest folder, `builder-report.md`).
- The task `0745-content-ooze-mass` is in `main`. Read its newest report: `/home/pc/MEGA/code/furry-beatemup-lab/runs/task-0745-content-ooze-mass/` (the newest folder, `builder-report.md`).
- The task `0762-content-gunslinger` is in `main`. Read its newest report: `/home/pc/MEGA/code/furry-beatemup-lab/runs/task-0762-content-gunslinger/` (the newest folder, `builder-report.md`).
- The task `0767-shell-skin-hare` is in `main`. Read its newest report: `/home/pc/MEGA/code/furry-beatemup-lab/runs/task-0767-shell-skin-hare/` (the newest folder, `builder-report.md`).

The files of this task: `src/content/schema.ts`, `src/content/check.ts`, `tests/helpers/bundle.ts`, `tools/content.ts`, `content/styles.json`, `content/rules.json`, `tests/content-style-plan.test.ts` (new), `tests/*.test.ts`, `docs/GDD.md`.

The acceptance items, from the design text:

- The style schema takes two new fields, `bodyPlan` and `base`. The two are optional, so made test data stays good.
- Each style of `content/styles.json` has the two fields.
- `base` holds the health, the block `movement` and each other rule field of a fighter with the normal body.
- `base` has no id, no name, no species, no body type and no boxes.
- `checkContent` refuses a fighter whose style names another body plan. A style with no plan passes. A test proves the two cases.
- `content/rules.json` has `planBoxes`: the boxes of the four body plans, with the values of the stock fighters.
- `content/rules.json` has `bodyHealthPermille` with 850, 1000 and 1150 for `small`, `normal` and `large`.
- `content/rules.json` has `bodySpeedPermille` with 1100, 1000 and 900 for the same three.
- `checkContent` refuses a table whose value for `normal` is not 1000. A test proves it.
- `checkContent` refuses a health value outside 800 to 1250, and a speed value outside 850 to 1150. A test proves each limit.
- A new function `checkStock` in `src/content/check.ts` holds the rules for the content files only.
- It has three rules now. Each style has `bodyPlan` and `base`. Each stock fighter has the boxes of its body plan, and no stock id starts with `custom-`.
- `loadAndCheckContent` in `tools/content.ts` runs `checkStock` after `checkContent`. So `pnpm fb content-check` and verify run it.
- `pnpm fb content-check` prints CLEAN.
- The `base` of `bruiser` has health 957, `walkSpeedX` 334, `walkSpeedZ` 223, `dashSpeed` 867 and `backdashSpeed` 723.
- The `base` of `grappler` has health 1044, `walkSpeedX` 312, `walkSpeedZ` 212, `dashSpeed` 845 and `backdashSpeed` 667.
- A test scales these values with the table values of the large body, toward zero. The results are the numbers of the two large stock fighters.
- Each other style has the values of its stock fighters in `base`.
- The fighter schema takes an optional field `look` with `colors`: three whole numbers from 0 to 31.
- No golden hash changes, and no file of the core changes.
- `docs/GDD.md`, section 7, has the two tables with the mark "Proposal, not confirmed by Bruno".
- `docs/GDD.md`, section 16, says that a new style needs a body plan and a block `base`.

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
- Bruno did not answer the five questions of the design text. The lead builds with option A in each one. This task follows questions 3 and 5.
- This design text is an update. The old text has the full design: `/home/pc/MEGA/code/furry-beatemup-lab/runs/design/creator/CREATOR.md`. Read its sections 5.3, 7.1, 7.2 and 7.4. Where the two texts disagree, the update wins. The old text says `cub` for the body type `small`.
- The values of the acceptance come from the content of 2026-12-28. Your `main` has more styles and more fighters. Give each style of the content its body plan and its `base`.
- Find a `base` value of a style with large stock fighters by a search. It is the whole number that gives the stock number with the table value, toward zero. If no such number exists, stop and report.
- A stock fighter of your `main` can have other boxes than its body plan. Two fighters of one style and one body type can differ in a rule number. In these cases, change no fighter: stop and write the case in the report.
- Tasks of other designs add rule fields to a fighter, for example the mass data of a slime. The block `base` takes each rule field of the fighter schema, not a fixed list.
- Keep the rules for the content files out of `checkContent`: 8 test files run it on made test data.
- The content layer imports no other module. Write the scale toward zero in the content code itself.
- Each fighter is an adult (rulings ledger, round 15). A body type changes the size and the numbers of these tables only.
- This task changes no golden hash and no file of the core. If a hash changes, stop and write the cause in the report.
- For this task only, the lead gives you these lead-only paths: `src/content/schema.ts`, `src/content/check.ts`, `tests/helpers/bundle.ts`, `tools/content.ts`.
- Read the list of the speed fields from the schema, not from four fixed names. Bruno asked for three fixed planes in place of the free depth, after the other tasks (the ledger, round 18). That change removes `walkSpeedZ`.

## Open questions
