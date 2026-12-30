---
id: 0734-driver-hyper-proof
title: Hypers - the bots prove each hyper of each style
owns:
  - src/drivers/keys.ts
  - src/drivers/training.ts
  - src/drivers/signature.ts
  - src/drivers/scenarios.ts
  - src/drivers/roster.ts
  - tests/drivers-keys.test.ts
  - tests/drivers-training.test.ts
  - tests/drivers-styles.test.ts
  - tests/golden/hashes.json
  - tests/*.test.ts
  - content/arcade.json
  - src/drivers/reach.ts
  - docs/GDD.md
depends: [0728-content-hypers-c]
merge: authorized
timeout_min: 120
proof:
  - pnpm verify
  - pnpm exec vitest run tests/drivers-keys.test.ts tests/drivers-training.test.ts tests/drivers-styles.test.ts
  - pnpm fb run training-keys --seeds 1..3
  - pnpm fb run roster --seeds 1..5
---

## Goal

The scenario runs prove each of the 27 hypers by its kind, and the bots use each hyper in a fight. The tick budgets of the scenarios fit the new moves.

## Acceptance

Start:

- This is the second run of the task. The first run proves all 27 hypers, and its verify was CLEAN. The builder stopped for one item only: the full ground combo of the bear takes 245 ticks, and the judge permits 240.
- Bring that work back with one command: `pnpm exec tsx /home/pc/MEGA/code/furry-beatemup-lab/runs/design/lead/bring_back.ts 701fd53`. It writes the files of that commit, and it names each file that has a newer change in `main`.
- Read the report of the first run: the newest `builder-report.md` in `/home/pc/MEGA/code/furry-beatemup-lab/runs/task-0734-driver-hyper-proof/`, from 2026-12-30 10:49.
- Correct `docs/GDD.md`: "The proof of the move lists" and "The proof of the five biped styles" get the proof of the hypers (start by input, guard, miss, run, empty meter). Measure the tick counts of the table near line 971 again.
- Do not build the proof again. Run each proof command, make the commit, and write a full new report for all items.
- Read the design text first: `/home/pc/MEGA/code/furry-beatemup-lab/runs/design/hypers/HYPERS.md`. Its part "Tasks" has this task as `15`, and the sections before it give each rule and each table.
- The task `0728-content-hypers-c` is in `main`. Read its newest report: `/home/pc/MEGA/code/furry-beatemup-lab/runs/task-0728-content-hypers-c/` (the newest folder, `builder-report.md`).

The files of this task: `src/drivers/keys.ts`, `src/drivers/training.ts`, `src/drivers/signature.ts`, `src/drivers/scenarios.ts`, `src/drivers/roster.ts`, `tests/drivers-keys.test.ts`, `tests/drivers-training.test.ts`, `tests/drivers-styles.test.ts`, `tests/golden/hashes.json`, `tests/*.test.ts`, `content/arcade.json`, `src/drivers/reach.ts`, `docs/GDD.md`.

The acceptance items, from the design text:

- In each `training-keys` scenario, each of the three hypers starts by its input, with `motion_read` and `freeze_started`.
- Each beatdown has a guard proof and a miss proof. Each grab hyper connects on a guarding dummy. Each series shows all its parts in order.
- With an empty meter, the input of hyper 1 gives one `meter_short`.
- No scenario has a new `cannot` entry for the ground combo. The one entry of the bear stays as it is in `main`: the lead decided this on 2026-12-30, and the question is open for Bruno. The report names it as open. It is no reason for `STATUS: partial`.
- In `pnpm fb arcade --seeds 1..5`, the bots start 5 hypers or more in total. No bot gives `meter_short`.
- The run of each `training-keys` scenario with the seeds 1 to 3 is clean. `pnpm fb run roster --seeds 1..5` is clean.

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
- Other tasks change `tests/golden/hashes.json` too. Write only the hashes of the runs that your change alters, and name each one in the commit message.
- The caps `STATUS_CAP`, `QUIET_CAP` and `WAIT_CAP` do not change. They are limits of the judge, and only Bruno changes them.
- The lead tried more hypers on 2026-12-29 with cloned moves, and ran all tests. Old tests broke in `tests/drivers-*.test.ts` (keys, training, holds, roster, styles), `tests/arcade-run.test.ts`, `tests/shell-arcade-*.test.ts` (hud, moves, setup), `tests/shell-move-list.test.ts` and the tests of the clips. The causes were a longer script than the fixed `ticks` of a test, a count, a list of rows, or a seed of a bot. So the list `owns` has `tests/*.test.ts`. Change an old test only where your change breaks it, and keep the rule that it tests. Name each such file in the report.
- The demo of the cabinet plays the key bot on the seeds of `demo.fighters` in `content/arcade.json`, and `tests/arcade-pilot.test.ts` wants a combo of 3 hits on each seed. Since the task `0723-driver-hyper-ready`, a demo starts with the combos of its fighter, so new moves alone break no seed. If a seed fails, find the cause first: a combo of that style can be broken. Change a seed only when the combo is right, and write the old and the new list in the report. Never lower the number 3.
- The builder of `0723-driver-hyper-ready` left two open points for you. First: `hitSpans` in `src/drivers/reach.ts` gives a grab only its standing range, so the bots never use the run of a grab hyper. Count the run, with a test. Second: its script plays no planned miss of a beatdown or of a grab with a run, so no run measures their full active frames. Your miss proof measures them.

## Open questions

## Runner report (2026-12-30T14:05:16.345Z)

- Result: DONE
- Reason: merged, verify of the merge CLEAN (CLEAN runs/20261230-110217-verify-594945 (178.7 s, 413.5 CPU s))
- Run folder: runs/task-0734-driver-hyper-proof/20261230-105204
- Time: 13.2 min. Tokens: 2.30 M.
