---
id: 0706-core-input-mode
title: Hands - the input mode in the state of a fighter
owns:
  - src/core/contracts/types.ts
  - src/core/game.ts
  - src/core/index.ts
  - docs/CONTRACT.md
  - src/core/training.ts
  - tests/core-input-mode.test.ts
  - tests/golden/hashes.json
depends: [0700-tests-speed]
merge: authorized
timeout_min: 120
proof:
  - pnpm verify
  - pnpm exec vitest run tests/core-input-mode.test.ts
  - pnpm exec vitest run tests/determinism.test.ts
---

## Goal

Each fighter has an input mode in its state, and a config value and a command set it. The config also sets the start meter of the player.

## Acceptance

Start:

- Start from `main`. Apply no patch.
- Read the design text first: `/home/pc/MEGA/code/furry-beatemup-lab/runs/design/hands/HANDS.md`. Its part "Tasks" has this task as `T06`, and the sections before it give each rule and each table.
- For this task only, the lead gives you these lead-only paths: `src/core/contracts/types.ts`, `src/core/game.ts`, `src/core/index.ts`, `docs/CONTRACT.md`.
- The task `0700-tests-speed` is in `main`. Read its newest report: `/home/pc/MEGA/code/furry-beatemup-lab/runs/task-0700-tests-speed/` (the newest folder, `builder-report.md`).

The files of this task: `src/core/contracts/types.ts`, `src/core/game.ts`, `src/core/index.ts`, `docs/CONTRACT.md`, `src/core/training.ts`, `tests/core-input-mode.test.ts` (new), `tests/golden/hashes.json`.

The acceptance items, from the design text:

1. `createGame` with no new value gives `manual` for the two fighters and a meter of 0.
2. With `playerInputMode: 'easy'`, the player has `easy` and the dummy has `manual`.
3. `playerMeter: 2500` gives a meter of 2500. A value above the full meter gives the full meter. A value below 0 gives 0.
4. `set-input-mode` changes the mode and emits `training_setting_changed` with `setting: 'input-mode'`.
5. `set-input-mode` for a fighter that is not there changes nothing, as `select-fighter` does today.
6. `training-reset` and `select-fighter` keep the mode.
7. `GameState.version` is 11.
8. Before the change, the builder runs each golden run and keeps its `events.jsonl`.
9. After the change, each event of each golden run is the same, except `run_finished`.
10. Then `pnpm fb hashes --write` runs. The commit message says why: one new key in the state of a fighter.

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
- Look at each picture before you describe it. Name the run folder of each picture in the report.
- `main` moves while you work, because other tasks merge. Do not merge and do not rebase: the runner makes the trial merge.
- Make one commit with your work, only with a CLEAN `pnpm verify`. Change no file outside your worktree.
- The task `0701-shell-key-layouts` changes the keys of a new browser page to the layout `arrows`: the four arrow keys, `KeyA KeyS KeyD` for the punches, `KeyZ KeyX KeyC` for the kicks, `Space` and `ShiftLeft`. Read `LAYOUTS` in `src/shell/input.ts` of your `main`. If it is there, each `--play` step of yours uses those codes. If it is not there, use the codes of `KEYMAP`.
- The tasks 0621 and 0625 are in `main`. The line "Before: the stack tasks 0621 and 0625" is old: start from `main`.
- The state version of `main` is 10 when the lead writes this task. Read the number in `src/core/contracts/types.ts`. Your change makes it one more. If another task raised it before you, use the next number, and say so in the report.
- This task changes each golden hash, and it must change no event of a golden run. Prove it as the acceptance items 8 and 9 say, and put the result in the report.

## Open questions

## Runner report (2026-12-28T22:43:30.492Z)

- Result: DONE
- Reason: merged, verify of the merge CLEAN (CLEAN runs/20261228-193920-verify-626277 (249.7 s, 303.9 CPU s))
- Run folder: runs/task-0706-core-input-mode/20261228-191854
- Time: 24.6 min. Tokens: 2.68 M.
