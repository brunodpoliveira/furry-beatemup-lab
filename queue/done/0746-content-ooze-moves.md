---
id: 0746-content-ooze-moves
title: Slime growth - Curd spit at step 2 and Rolling boil at step 3
owns:
  - content/moves.json
  - content/styles.json
  - tests/content-ooze.test.ts
  - src/drivers/scenarios.ts
  - src/drivers/keys.ts
  - src/drivers/training.ts
  - tests/helpers/seed-one.ts
  - tests/golden/hashes.json
  - docs/GDD.md
  - src/shell/anim/slime-moves.ts
  - tests/shell-anim-slime.test.ts
  - tests/shell-rig-slime.test.ts
  - docs/styles/EASY.md
  - src/drivers/easy.ts
  - tests/drivers-easy.test.ts
  - content/arcade.json
  - tests/arcade-pilot.test.ts
  - tests/shell-move-list.test.ts
  - tests/drivers-styles.test.ts
  - tests/drivers-roster.test.ts
  - tests/*.test.ts
  - src/shell/anim/shot-looks.ts
  - tools/planes-data.ts
depends: [0743-core-mass-moves, 0745-content-ooze-mass, 0738-shell-easy-special2]
merge: authorized
timeout_min: 120
proof:
  - pnpm verify
  - pnpm exec vitest run tests/content-ooze.test.ts tests/shell-anim-slime.test.ts tests/shell-rig-slime.test.ts tests/drivers-easy.test.ts
  - pnpm fb content-check
  - pnpm fb run training-keys-slime --seeds 1..20
---

## Goal

Step 2 gives Curd spit, and step 3 gives Rolling boil. The style then has 36 records.

## Acceptance

Start:

- This is the third run of the task. The code of the second run is complete, and its own verify was CLEAN. The verify of the runner then failed only for `tests/tools-step.test.ts`, which measured the load of the PC. The lead repaired that test in `main`. Your task did not cause that fault.
- Start from `main`. Bring the work of the second run back with one command: `pnpm exec tsx /home/pc/MEGA/code/furry-beatemup-lab/runs/design/lead/bring_back.ts 93d5139`. It names each file that has a newer change in `main`. Do not design that work again. The two repairs below are done in it: check them and change nothing without a red test.
- Then run each proof command, make the commit and write the report. Copy the points that are still true from the report of the second run: `/home/pc/MEGA/code/furry-beatemup-lab/runs/task-0746-content-ooze-moves/20261230-232202/builder-report.md`.
- Repair 1, the bots: a bot never picks a move whose `mass.minStep` or `mass.cost` is above the mass of its fighter. Use the points of the moment when the bot picks the move, not the points of the start. The rule reads the data and names no move. The tests `drivers-hyper-proof` and `drivers-cabinet` must then pass with no change in them. Look at the same choice in `src/drivers/training.ts` and in the page with `bot=1`.
- Repair 2, the count of the pushes to Up: `plannedUps` in `tests/helpers/seed-one.ts` has a fixed product for `easy-keys`. Compute the number from the easy tables of the content, with each ground chord that has an entry in `up` or `neutral`, also `special2`. Change nothing else in that file. Each of these pushes must still start a move and no jump, as the test says now. Do not write the number 38 in the code.
- Do not change `armorPart` in `src/drivers/keys.ts`, unless a red test needs it. The task `0750-driver-mass-keys` does that work.
- The file `docs/CONTRACT.md` is not in your list. The lead corrects its old sentence about the mass.
- Read the design text first: `/home/pc/MEGA/code/furry-beatemup-lab/runs/design/styles2/slime-mass.md`. Its part "Tasks" has this task as `7`, and the sections before it give each rule and each table.
- The task `0743-core-mass-moves` is in `main`. Read its newest report: `/home/pc/MEGA/code/furry-beatemup-lab/runs/task-0743-core-mass-moves/` (the newest folder, `builder-report.md`).
- The task `0745-content-ooze-mass` is in `main`. Read its newest report: `/home/pc/MEGA/code/furry-beatemup-lab/runs/task-0745-content-ooze-mass/` (the newest folder, `builder-report.md`).
- The task `0738-shell-easy-special2` is in `main`. Read its newest report: `/home/pc/MEGA/code/furry-beatemup-lab/runs/task-0738-shell-easy-special2/` (the newest folder, `builder-report.md`).

The files of this task: `content/moves.json`, `content/styles.json`, `tests/content-ooze.test.ts`, `src/drivers/scenarios.ts`, `tests/golden/hashes.json`, `docs/GDD.md`, `src/shell/anim/slime-moves.ts`, `tests/shell-anim-slime.test.ts`, `tests/shell-rig-slime.test.ts`, `docs/styles/EASY.md`, `src/drivers/easy.ts`, `tests/drivers-easy.test.ts`, `content/arcade.json`, `tests/arcade-pilot.test.ts`, `tests/shell-move-list.test.ts`, `tests/drivers-styles.test.ts`, `tests/drivers-roster.test.ts`, `tests/*.test.ts`, `src/shell/anim/shot-looks.ts`, `tools/planes-data.ts`.

The acceptance items, from the design text:

- `pnpm fb content-check` passes with the 6 new records of section 4.
- The tests 2 and 3 of section 6 pass with real inputs. The task writes the real numbers into `docs/GDD.md`.
- Curd spit does not start at step 1. Rolling boil does not start at step 2.
- `src/drivers/scenarios.ts` has one `cannot` entry for each new record that the bot does not show, with the cause.
- `pnpm fb run training-keys-slime --seeds 1..20` is clean.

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
- The three planes read your data. Give each new hit box its true height from the floor, because the height gives the level of the hit. Give each new grab and each new hold its `pull` data, as each grab of the content has it.
- The record counts of the design text are the counts of `main` on 2026-12-28 plus this design. Other tasks add records too. Count from the content of your `main`.
- Other tasks change `tests/golden/hashes.json` too. Write only the hashes of the runs that your change alters, and name each one in the commit message.
- In the easy mode, a new ground special starts with MP + MK and a stick direction (Bruno, round 25 of the rulings). Its data is the map `special2` of `easy.ground` in `content/styles.json` (the tasks `0736-content-easy-special2` to `0738-shell-easy-special2`, and `docs/styles/EASY.md`). Easy rule 3 of the content check wants each special family in `special` or in `special2`. Write each new entry into `docs/styles/EASY.md`, section 4. The medium record of Curd spit takes the slot `neutral`, and the medium record of Rolling boil takes the slot `side`.
- A content task cannot add a move with no clip: the clip tests ask for one, with a limb in each hit box. Make a first clip for each new id from the key poses of a similar move of the style. A later task of this pack makes the real clip.
- The scenario `easy-keys` plays each entry of each easy table. On 2026-12-28 its length is 13,500 ticks in `src/drivers/scenarios.ts`, and its script needs about 12,800. If your entries make the script longer, raise this length by the ticks that the script needs, and write the two numbers in the report. It is the length of one script, and not a limit of the judge.
- The easy key bot presses each chord after a plain reset, at mass step 1. Curd spit needs step 2, and Rolling boil needs step 3. The empty slots `up` and `down` give the move of `neutral`. So the bot sets the mass before each of the four parts of this chord, with the command `set-mass`. The bot reads the needed step from the data of the move: it names no move and no style.
- The lead tried new specials on 2026-12-29 with cloned moves, and ran all tests. These old tests broke outside the content tests: `tests/shell-move-list.test.ts` (the rows of the slime). The causes were a longer script than the fixed `ticks` of a test, a list of rows, or a new move with no `cannot` entry. Change an old test only where your change breaks it, and keep the rule that it tests. The three golden hashes of `training-keys-slime` change too. If the script of that run does not end, raise its `ticks` in `src/drivers/scenarios.ts` by the ticks that it needs. It is the length of one script, and not a limit of the judge.
- The demo of the cabinet plays the key bot on the seeds of `demo.fighters` in `content/arcade.json`, and `tests/arcade-pilot.test.ts` wants a combo of 3 hits on each seed. Since the task `0723-driver-hyper-ready`, a demo starts with the combos of its fighter, so new moves alone break no seed. If a seed fails, find the cause first: a combo of that style can be broken. Change a seed only when the combo is right, and write the old and the new list in the report. Never lower the number 3.
- An old test can break because of a count, a seed or the state version: `owns` has `tests/*.test.ts` for that. Repair such a test so that it still tests its rule, and name it in the report.
- Each hit in the content has `reach` and `level`. A new strike or projectile needs both: read the rules in `tools/planes-data.ts` and in `src/content/check.ts` of your `main`. A scaled box does not change its level.
- The first entry of a style in `special2` changes exact counts in old tests (report of the task `0737-core-easy-special2`): in `tests/drivers-easy.test.ts` the two tests of the pressed buttons and of the slot `up`, and the test "does not press the chord for a style with no entry". The list `PLANNED_UPS` in `tests/drivers-planes.test.ts` changes too. Update the numbers and keep each rule. The hashes of `easy-keys` change with it.

## Open questions

## Runner report (2026-12-31T03:46:04.180Z)

- Result: DONE
- Reason: merged, verify of the merge CLEAN (CLEAN runs/20261231-004303-verify-178931 (180.8 s, 395.9 CPU s))
- Run folder: runs/task-0746-content-ooze-moves/20261231-002917
- Time: 16.8 min. Tokens: 1.48 M.
