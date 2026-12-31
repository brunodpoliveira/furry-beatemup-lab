---
id: 0772-driver-tech-keys
title: Tech - the key bot shows each new special
owns:
  - src/drivers/keys.ts
  - src/drivers/signature.ts
  - src/drivers/training.ts
  - tests/helpers/seed-one.ts
  - docs/styles/beamtech.md
  - src/drivers/scenarios.ts
  - tests/drivers-styles.test.ts
  - tests/golden/hashes.json
  - docs/GDD.md
  - tests/*.test.ts
depends: [0770-content-tech-moves]
merge: authorized
timeout_min: 120
proof:
  - pnpm verify
  - pnpm exec vitest run tests/drivers-styles.test.ts
  - pnpm fb run training-keys-protogen --seeds 1..20
---

## Goal

The key bot shows each new special with real inputs. It fires the three drops in one flight.

## Acceptance

Start:

- Start from `main`. Apply no patch.
- Read the design text first: `/home/pc/MEGA/code/furry-beatemup-lab/runs/design/styles2/beamtech-2.md`. Its part "Tasks" has this task as `3`, and the sections before it give each rule and each table.
- The task `0770-content-tech-moves` is in `main`. Read its newest report: `/home/pc/MEGA/code/furry-beatemup-lab/runs/task-0770-content-tech-moves/` (the newest folder, `builder-report.md`).

The files of this task: `src/drivers/keys.ts`, `src/drivers/signature.ts`, `src/drivers/training.ts`, `tests/helpers/seed-one.ts` (only the lists of seeds and files), `docs/styles/beamtech.md`, `src/drivers/scenarios.ts`, `tests/drivers-styles.test.ts`, `tests/golden/hashes.json`, `docs/GDD.md`, `tests/*.test.ts`.

The acceptance items, from the design text:

- `pnpm fb run training-keys-protogen --seeds 1..20` is clean. The `cannot` list of the scenario is empty.
- Each run has a `hit` of each of the 6 new records.
- Each run has one flight with three `projectile_spawned` events of the drop records.
- `docs/GDD.md`, section 16, has the proof.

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
- Lead note after `0770-content-tech-moves` (2026-12-31): the style has 41 records now, and not 39. The scenario `training-keys-protogen` has one `cannot` entry, `flight-shot:volt-drop-l`: the flight part of the bot starts 2.0 m from the dummy, and the light drop reaches 1.6 m. Walk nearer or pick a shot that reaches the dummy, and remove the entry. `withFlightEntries` in `src/drivers/scenarios.ts` has no use after that: remove it with its test when no other scenario needs it.
- `docs/styles/beamtech.md` still says 35 records. Write the 41 records and the two new specials with their inputs. Use the mark "Proposal, not confirmed by Bruno".
- The verify budget is 519 CPU s. At a load of 4 the suite uses about 400, and at a load of 11 about 500 (measured on 2026-12-31). So keep your new tests cheap. Never run one script two times in two test files.

## Open questions

## Runner report (2026-12-31T18:33:11.252Z)

- Result: DONE
- Reason: merged, verify of the merge CLEAN (CLEAN runs/20261231-152254-verify-499634 (603.9 s, 472.6 CPU s))
- Run folder: runs/task-0772-driver-tech-keys/20261231-150133
- Time: 31.5 min. Tokens: 6.07 M.
