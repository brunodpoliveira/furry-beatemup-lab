---
id: 0770-content-tech-moves
title: Tech - Dynamo crown, Volt drop and the name TECH
owns:
  - content/moves.json
  - content/styles.json
  - tests/content-beamtech.test.ts
  - src/drivers/scenarios.ts
  - tests/golden/hashes.json
  - docs/GDD.md
  - src/shell/anim/beamtech-moves.ts
  - src/shell/anim/shot-looks.ts
  - tests/shell-anim-beamtech.test.ts
  - tests/shell-anim-shots.test.ts
  - docs/styles/EASY.md
  - tests/drivers-styles.test.ts
  - tests/drivers-roster.test.ts
  - tests/drivers-easy.test.ts
  - src/drivers/easy.ts
  - tests/*.test.ts
  - content/arcade.json
  - tools/planes-data.ts
  - tests/helpers/seed-one.ts
depends: [0700-tests-speed, 0738-shell-easy-special2]
merge: authorized
timeout_min: 120
proof:
  - pnpm verify
  - pnpm exec vitest run tests/content-beamtech.test.ts tests/shell-anim-beamtech.test.ts tests/shell-anim-shots.test.ts
  - pnpm fb content-check
  - pnpm fb run training-keys-protogen --seeds 1..20
  - pnpm fb run roster --seeds 1..10
---

## Goal

The style gets Dynamo crown and Volt drop, and its name on the screen is `TECH`. The style then has 39 records.

## Acceptance

Start:

- Start from `main`. Apply no patch.
- Read the design text first: `/home/pc/MEGA/code/furry-beatemup-lab/runs/design/styles2/beamtech-2.md`. Its part "Tasks" has this task as `1`, and the sections before it give each rule and each table.
- The task `0700-tests-speed` is in `main`. Read its newest report: `/home/pc/MEGA/code/furry-beatemup-lab/runs/task-0700-tests-speed/` (the newest folder, `builder-report.md`).
- The task `0738-shell-easy-special2` is in `main`. Read its newest report: `/home/pc/MEGA/code/furry-beatemup-lab/runs/task-0738-shell-easy-special2/` (the newest folder, `builder-report.md`).

The files of this task: `content/moves.json`, `content/styles.json`, `tests/content-beamtech.test.ts`, `src/drivers/scenarios.ts`, `tests/golden/hashes.json`, `docs/GDD.md`, `src/shell/anim/beamtech-moves.ts`, `src/shell/anim/shot-looks.ts`, `tests/shell-anim-beamtech.test.ts`, `tests/shell-anim-shots.test.ts`, `docs/styles/EASY.md`, `tests/drivers-styles.test.ts`, `tests/drivers-roster.test.ts`, `tests/drivers-easy.test.ts`, `src/drivers/easy.ts`, `tests/*.test.ts`, `content/arcade.json`, `tools/planes-data.ts`, `tests/helpers/seed-one.ts` (only the lists of seeds and files).

The acceptance items, from the design text:

- `pnpm fb content-check` passes with the 6 new records of section 4. The style lists 39 records.
- The combos A and B of section 6 pass with real inputs. The task writes the real numbers into `docs/GDD.md`, section 24.
- The two signature tests of section 6 pass. They prove the pull from each side and two drops of one record.
- The name of the style is `Tech`. The id is `beamtech`.
- `pnpm fb run training-keys-protogen --seeds 1..20` and `pnpm fb run roster --seeds 1..10` are clean.
- A new record that the bot does not show has one `cannot` entry in `src/drivers/scenarios.ts`, with the cause.
- `pnpm fb hashes --write` writes the hashes of the runs that change, with the reason.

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
- Bruno wrote on 2026-12-28 that he does not see the tech or science archetype. The style is `beamtech`. Its name on the screen becomes `TECH`, and it gets two new specials.
- The record counts of the design text are the counts of `main` on 2026-12-28 plus this design. Other tasks add records too. Count from the content of your `main`.
- Other tasks change `tests/golden/hashes.json` too. Write only the hashes of the runs that your change alters, and name each one in the commit message.
- If a drop fails in the flight part of the bot, do not change `src/drivers/keys.ts`. Write a `cannot` entry with the cause, and say it in the report.
- In the easy mode, a new ground special starts with MP + MK and a stick direction (Bruno, round 25 of the rulings). Its data is the map `special2` of `easy.ground` in `content/styles.json` (the tasks `0736-content-easy-special2` to `0738-shell-easy-special2`, and `docs/styles/EASY.md`). Easy rule 3 of the content check wants each special family in `special` or in `special2`. Write each new entry into `docs/styles/EASY.md`, section 4. The medium record of Dynamo crown takes the slot `neutral`. Volt drop is a special of the air: its medium record takes the slot `down` of `easy.air.special`.
- A content task cannot add a move with no clip: the clip tests ask for one, with a limb in each hit box. Make a first clip for each new id from the key poses of a similar move of the style. A later task of this pack makes the real clip.
- The test `tests/shell-anim-shots.test.ts` wants a row in `src/shell/anim/shot-looks.ts` for each shot of this style. Make a first row for each new shot from the look of a similar shot. The poses task makes the real look.
- The scenario `easy-keys` plays each entry of each easy table. On 2026-12-28 its length is 13,500 ticks in `src/drivers/scenarios.ts`, and its script needs about 12,800. If your entries make the script longer, raise this length by the ticks that the script needs, and write the two numbers in the report. It is the length of one script, and not a limit of the judge.
- The lead tried new specials on 2026-12-29 with cloned moves, and ran all tests. These old tests broke outside the content tests: `tests/drivers-styles.test.ts` and `tests/drivers-roster.test.ts` (each one plays the whole script of the fighter with the flight in 7000 or 7500 ticks). The causes were a longer script than the fixed `ticks` of a test, a list of rows, or a new move with no `cannot` entry. Change an old test only where your change breaks it, and keep the rule that it tests. The three golden hashes of `training-keys-protogen` change too. If the script of that run does not end, raise its `ticks` in `src/drivers/scenarios.ts` by the ticks that it needs. It is the length of one script, and not a limit of the judge.
- The state has version 16 or later: three planes, `reach` on each box, `level` on each hit (`high`, `mid`, `low`, `over`), and guard rules for each level. Give each new hit its `level` and each new box its `reach`, and run `pnpm fb content-check`.
- The counts in the acceptance items come from an older design text. Hypers, beatdowns and slime growth added moves since then. Take the count of your `main` before your change, add your new records, and write both numbers in the report. No old move, fighter or style goes away.
- The first entry of a style in `special2` changes exact counts in old tests (report of the task `0737-core-easy-special2`): in `tests/drivers-easy.test.ts` the two tests of the pressed buttons and of the slot `up`, and the test "does not press the chord for a style with no entry". The list `PLANNED_UPS` in `tests/drivers-planes.test.ts` changes too. Update the numbers and keep each rule. The hashes of `easy-keys` change with it.

## Open questions

## Runner report (2026-12-31T16:27:59.177Z)

- Result: DONE
- Reason: merged, verify of the merge CLEAN (CLEAN runs/20261231-131437-verify-428888 (798.2 s, 510.1 CPU s))
- Run folder: runs/task-0770-content-tech-moves/20261231-123445
- Time: 53.2 min. Tokens: 6.96 M.
