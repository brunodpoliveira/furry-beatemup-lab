---
id: 0744-driver-mass-reach
title: Slime growth - the drivers read the scale, and two training keys set the mass
owns:
  - src/drivers/keys.ts
  - src/drivers/training.ts
  - src/drivers/reach.ts
  - tests/drivers-keys.test.ts
  - tests/drivers-training.test.ts
  - tests/*.test.ts
  - tests/golden/hashes.json
  - src/shell/hud.ts
  - src/shell/main.ts
  - src/shell/training-settings.ts
  - src/drivers/roster.ts
  - docs/CONTRACT.md
  - docs/GDD.md
  - src/drivers/holds.ts
  - src/content/schema.ts
  - src/core/contracts/events.ts
depends: [0741-core-mass-body]
merge: authorized
timeout_min: 120
proof:
  - pnpm verify
  - pnpm exec vitest run tests/drivers-keys.test.ts tests/drivers-training.test.ts
  - pnpm fb run training-keys-slime --seeds 1..20
  - pnpm fb run roster --seeds 1..10
---

## Goal

The two drivers read the scale and the ground speed of a fighter from the core. Then a body that grows does not break a plan. The training page gets two keys for the mass.

## Acceptance

Start:

- Start from `main`. Apply no patch.
- Read the design text first: `/home/pc/MEGA/code/furry-beatemup-lab/runs/design/styles2/slime-mass.md`. Its part "Tasks" has this task as `5`, and the sections before it give each rule and each table.
- The task `0741-core-mass-body` is in `main`. Read its newest report: `/home/pc/MEGA/code/furry-beatemup-lab/runs/task-0741-core-mass-body/` (the newest folder, `builder-report.md`).

The files of this task: `src/drivers/keys.ts`, `src/drivers/training.ts`, `src/drivers/reach.ts`, `tests/drivers-keys.test.ts`, `tests/drivers-training.test.ts`, `tests/*.test.ts`, `tests/golden/hashes.json`, `src/shell/hud.ts`, `src/shell/main.ts`, `src/shell/training-settings.ts`, `src/drivers/roster.ts`, `docs/CONTRACT.md`, `docs/GDD.md`, `src/drivers/holds.ts`, `src/content/schema.ts`, `src/core/contracts/events.ts`.

The acceptance items, from the design text:

- `grep -n bodyScalePermille src/drivers/keys.ts src/drivers/training.ts` finds no line.
- A driver test sets a test fighter to step 2 with `set-mass`. Then each ground normal hits the dummy from the planned distance.
- The key `7` takes one point from the player, and the key `8` adds one. A test of `trainingKeyCommand` shows the two commands.
- No golden hash changes in this task.
- `pnpm fb run training-keys-slime --seeds 1..20` and `pnpm fb run roster --seeds 1..10` are clean.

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
- The design text gives the keys `7` and `8` to the mass. Another design uses those two keys for the input mode and the speed. Use `Minus` and `Equal` in their place: `Minus` takes one point, and `Equal` adds one. The key line shows them as `-` and `=`.
- An old test can break because of a count, a seed or the state version: `owns` has `tests/*.test.ts` for that. Repair such a test so that it still tests its rule, and name it in the report.
- The training keys `[` and `]` belong to the lane and the height of the dummy. `Minus` and `Equal` are free, and `RESERVED_KEYS` has them.
- For this task only, the lead gives you the lead-only path `docs/CONTRACT.md`. From the report of `0741-core-mass-body`: `src/drivers/keys.ts` and `src/drivers/roster.ts` still read `bodyScalePermille`, so their plans do not see the step. Repair both. Then correct section 3 ("The mass") of `docs/CONTRACT.md` and section 7 ("The mass") of `docs/GDD.md`: they say that no rule of a fight reads the mass, and that is not true now.
- From the report of `0742-core-mass-grab`: `src/drivers/reach.ts`, `keys.ts`, `training.ts` and `holds.ts` read `rangeTmm` with no scale of the step. Repair each one. The text is old in these places too: `docs/CONTRACT.md` lines 85, 349 and 359, `docs/GDD.md` section 7, the comments at `feed` and `loss` in `src/content/schema.ts`, and `src/core/contracts/events.ts` line 37. The core now reads the feed, the loss, the boxes, the grab box and the speeds. For this task only, the lead gives you `src/content/schema.ts` and `src/core/contracts/events.ts`, for comments only.
- From the report of `0743-core-mass-moves`: the core now reads `minStep` and `cost` too, and the start of a move gives `mass_changed` with the cause `cost`. Correct the same old text for this. Add to `docs/CONTRACT.md` that a later part of a series has no mass data, and that a replaced move gives no points back.

## Open questions

## Runner report (2026-12-31T00:58:29.075Z)

- Result: DONE
- Reason: merged, verify of the merge CLEAN (CLEAN runs/20261230-215534-verify-117892 (174.4 s, 388.6 CPU s))
- Run folder: runs/task-0744-driver-mass-reach/20261230-213918
- Time: 19.2 min. Tokens: 6.47 M.
