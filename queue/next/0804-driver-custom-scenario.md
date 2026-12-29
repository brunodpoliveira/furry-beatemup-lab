---
id: 0804-driver-custom-scenario
title: Build mode - a scenario with the small body and the large body
owns:
  - src/drivers/custom.ts
  - src/drivers/*.ts
  - tests/drivers-custom.test.ts
  - tests/drivers*.test.ts
  - tests/determinism.test.ts
  - tests/golden/hashes.json
depends: [0803-shots-body-types]
merge: authorized
timeout_min: 120
proof:
  - pnpm verify
  - pnpm exec vitest run tests/drivers-custom.test.ts tests/determinism.test.ts
  - pnpm fb run custom --seeds 1..20
---

## Goal

A headless scenario plays each style with the small body and with the large body. So verify guards the body types of the build mode. A test reports the reach of the ground normals against each standing body.

## Acceptance

Start:

- Start from `main`. Apply no patch.
- Read the design text first: `/home/pc/MEGA/code/furry-beatemup-lab/runs/design/creator/CREATOR-UPDATE.md`. Its part "Tasks" has this task as `15`, and the sections before it give each rule and each table.
- The task `0803-shots-body-types` is in `main`. Read its newest report: `/home/pc/MEGA/code/furry-beatemup-lab/runs/task-0803-shots-body-types/` (the newest folder, `builder-report.md`).

The files of this task: `src/drivers/custom.ts` (new), `src/drivers/*.ts`, `tests/drivers-custom.test.ts` (new), `tests/drivers*.test.ts`, `tests/determinism.test.ts`, `tests/golden/hashes.json`.

The acceptance items, from the design text:

- The scenario `custom` makes its own core context: the stock fighters and its custom fighters.
- A scenario can name a function for its context, and the scenario runner in `src/drivers/sim.ts` uses it. No file of the tools changes.
- The recipes are in the code of the scenario, so a replay builds the same context.
- The players are each style with the small body and with the large body. The scenario leaves out a body type that the creator data does not permit.
- The scenario skips a pair of a style and a body type that a stock fighter has.
- The dummies are three: the lowest standing body of the build mode, the normal biped and the large biped.
- Each pair plays the script of the scenario `roster`: walk, dash, jump, guard, the full chain and the launcher.
- `pnpm fb run custom --seeds 1..20` is CLEAN. A replay of one run gives the same hash.
- One run takes less than 2 seconds of CPU time. The report gives the time.
- `tests/golden/hashes.json` gets the hashes of `custom` for the seeds 1 to 3. No other hash changes.
- A test makes one table for each style and each body type of the build mode. The table has the count of ground normals that touch each standing body.
- The test holds the list of the pairs with fewer than 3.
- The room found one such case on 2026-12-28, with 1 of 6. It is the large `brawler` against the normal slime and the small quadruped.
- The report says if the test finds the same list, and it lists each other pair.
- The report lists each chain hit that does not reach with a small body or a large body.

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
- This design text is an update. The old text has the full design: `/home/pc/MEGA/code/furry-beatemup-lab/runs/design/creator/CREATOR.md`. Read its sections 7.3 and 7.4. Where the two texts disagree, the update wins. The old text says `cub` for the body type `small`.
- Add the keys of the scenario `custom` to `tests/golden/hashes.json` with `pnpm fb hashes --write`. Name the reason in the commit message. No other key changes: if one does, stop and report.
- Keep one run of the scenario under 2 seconds of CPU time. If it is slower, play fewer pairs and say so. Never change a budget, a cap or a time limit of the judge. If the task seems to need it, stop and write a question.
- The drivers do not import the cabinet layer. Write the recipes in the code of the scenario. The test can compare them with the creator data.
- The reach list is a report. Change no move and no box.
- The slime growth design: a slime has the body type `normal` only, and its size comes from its mass.
- This task changes no file of the core, so the version of the game state stays.

## Open questions
