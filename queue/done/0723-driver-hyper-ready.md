---
id: 0723-driver-hyper-ready
title: Hypers - the drivers and the bots know the new hyper rules
owns:
  - src/drivers/combos.ts
  - src/drivers/keys.ts
  - src/drivers/training.ts
  - src/drivers/holds.ts
  - src/drivers/signature.ts
  - tests/drivers-keys.test.ts
  - tests/drivers-training.test.ts
  - tests/drivers-holds.test.ts
  - tests/golden/hashes.json
  - tests/*.test.ts
  - content/arcade.json
  - src/arcade/pilot.ts
  - docs/ARCADE.md
depends: [0722-core-hyper-series]
merge: authorized
timeout_min: 120
proof:
  - pnpm verify
  - pnpm exec vitest run tests/drivers-keys.test.ts tests/drivers-training.test.ts tests/drivers-holds.test.ts
  - pnpm fb run training-keys --seeds 1..3
  - pnpm fb run roster --seeds 1..5
---

## Goal

The drivers can read a series, a hold after a hit, a run that a guard stops, a volley and three hypers in one style. They get this before the content uses it, and each proof uses test content.

## Acceptance

Start:

- Start from `main`. Apply no patch.
- Read the design text first: `/home/pc/MEGA/code/furry-beatemup-lab/runs/design/hypers/HYPERS.md`. Its part "Tasks" has this task as `4`, and the sections before it give each rule and each table.
- The task `0722-core-hyper-series` is in `main`. Read its newest report: `/home/pc/MEGA/code/furry-beatemup-lab/runs/task-0722-core-hyper-series/` (the newest folder, `builder-report.md`).

The files of this task: `src/drivers/combos.ts`, `src/drivers/keys.ts`, `src/drivers/training.ts`, `src/drivers/holds.ts`, `src/drivers/signature.ts`, `tests/drivers-keys.test.ts`, `tests/drivers-training.test.ts`, `tests/drivers-holds.test.ts`, `tests/golden/hashes.json`, `tests/*.test.ts`, `content/arcade.json`, `src/arcade/pilot.ts`, `docs/ARCADE.md`.

The acceptance items, from the design text:

- A move with `onlyFrom: 'link'` is no solo move. The proof of a head reads its parts in order.
- A test compares `fullTicks` with the real ticks of one series, one beatdown and one grab with a run. The number is never less than the real ticks.
- `comboHypers` leaves out the grabs and the parts. The combo takes the first hyper that fits under the cap.
- The key driver starts a hyper with a pair from a free status and after a normal. The first button comes 0, 1 and 2 ticks early.
- The guard proof accepts the short form of a move with `endsOnGuard`.
- `STATUS_CAP`, `QUIET_CAP` and `WAIT_CAP` are the same.
- The demo of the cabinet starts with the combos of its fighter (see the last notes). For the fox, the quadruped and the slime, each seed of `content/arcade.json` and each seed from 1 to 8 gives a combo of 3 hits or more. No golden hash changes because of this item.
- `pnpm fb run training-keys --seeds 1..3` and `pnpm fb run roster --seeds 1..5` are clean.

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
- Bruno asked for three fixed planes in place of the free depth, after the other tasks (2026-12-28). So put two fighters at the same `z` in a test when the depth is not its subject. Write no new test that expects a `depth` number, if the task does not ask for one.
- Other tasks change `tests/golden/hashes.json` too. Write only the hashes of the runs that your change alters, and name each one in the commit message.
- The caps `STATUS_CAP`, `QUIET_CAP` and `WAIT_CAP` do not change. They are limits of the judge, and only Bruno changes them.
- The lead tried more hypers on 2026-12-29 with cloned moves, and ran all tests. Old tests broke in `tests/drivers-*.test.ts` (keys, training, holds, roster, styles), `tests/arcade-run.test.ts`, `tests/shell-arcade-*.test.ts` (hud, moves, setup), `tests/shell-move-list.test.ts` and the tests of the clips. The causes were a longer script than the fixed `ticks` of a test, a count, a list of rows, or a seed of a bot. So the list `owns` has `tests/*.test.ts`. Change an old test only where your change breaks it, and keep the rule that it tests. Name each such file in the report.
- The demo of the attract mode uses the key bot. Its script is the shuffled list of all parts, so each new move changes each demo, and the test `tests/arcade-pilot.test.ts` then breaks for a seed. The lead made a repair on 2026-12-29: `/home/pc/MEGA/code/furry-beatemup-lab/runs/design/hypers/demo-combos.patch` (for `main` at `14bb139`, before the tasks 0720 to 0722). With it, `makeKeyPlayer(seed, true)` plays the combo parts first and then the other parts, and only `src/arcade/pilot.ts` asks for that. The lead measured 24 seeds for each of the three fighters: each run has a combo of 12 to 22 hits in the first 2 seconds of the demo, also with 18 more moves in the content. Read the patch, and write the change by hand in your code. Write the rule in `docs/ARCADE.md`, section 7, as a proposal. Do not change the seeds in `content/arcade.json` when they pass.

## Open questions

## Runner report (2026-12-29T16:12:56.455Z)

- Result: DONE
- Reason: merged, verify of the merge CLEAN (CLEAN runs/20261229-131005-verify-1260525 (170.3 s, 371.2 CPU s))
- Run folder: runs/task-0723-driver-hyper-ready/20261229-124207
- Time: 30.8 min. Tokens: 5.62 M.
