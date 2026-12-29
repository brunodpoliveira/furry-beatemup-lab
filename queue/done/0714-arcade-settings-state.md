---
id: 0714-arcade-settings-state
title: Hands - the cabinet holds the settings in its state
owns:
  - src/arcade/types.ts
  - src/arcade/cabinet.ts
  - src/arcade/run.ts
  - src/arcade/check.ts
  - src/arcade/readout.ts
  - src/arcade/index.ts
  - src/shell/arcade/cabinet-sounds.ts
  - src/shell/arcade/main.ts
  - src/shell/arcade/screen-model.ts
  - src/shell/arcade/screen-parts.ts
  - src/shell/arcade/controls-model.ts
  - tests/arcade*.test.ts
  - tests/shell-arcade*.test.ts
  - docs/ARCADE.md
depends: [0702-arcade-key-layout, 0704-arcade-settings]
merge: authorized
timeout_min: 120
proof:
  - pnpm verify
  - pnpm fb arcade --seeds 1..5
  - pnpm fb shots --page arcade.html --shot title 'skip=700&store=0&sound=0'
---

## Goal

The cabinet holds the settings in its state and uses the effective data in each step. The cabinet page loads the record, saves each change and plays with the stored layout.

## Acceptance

Start:

- Start from `main`. Apply no patch.
- Read the design text first: `/home/pc/MEGA/code/furry-beatemup-lab/runs/design/hands/HANDS.md`. Its part "Tasks" has this task as `T14`, and the sections before it give each rule and each table.
- The task `0702-arcade-key-layout` is in `main`. Read its newest report: `/home/pc/MEGA/code/furry-beatemup-lab/runs/task-0702-arcade-key-layout/` (the newest folder, `builder-report.md`).
- The task `0704-arcade-settings` is in `main`. Read its newest report: `/home/pc/MEGA/code/furry-beatemup-lab/runs/task-0704-arcade-settings/` (the newest folder, `builder-report.md`).

The files of this task: `src/arcade/types.ts`, `src/arcade/cabinet.ts`, `src/arcade/run.ts`, `src/arcade/check.ts`, `src/arcade/readout.ts`, `src/arcade/index.ts`, `src/shell/arcade/cabinet-sounds.ts`, `src/shell/arcade/main.ts`, `src/shell/arcade/screen-model.ts`, `src/shell/arcade/screen-parts.ts`, `src/shell/arcade/controls-model.ts`, `tests/arcade*.test.ts`, `tests/shell-arcade*.test.ts`, `docs/ARCADE.md`.

The acceptance items, from the design text:

1. `createCabinet(ctx, record)` gives the empty settings. Each old test passes.
2. With a choice for `game.ticks`, the game ends at that tick, and the clock of the screen counts from it.
3. With `game.ticks` in `locked`, the game ends at the tick of the data.
4. `makeArcadeContext` gives `keys` with the two presets, the default layout and the reserved keys.
5. `CabinetState.version` is 2.
6. A run with settings in its start state gives the same hash in its replay.
7. The screen model of the page HOW TO PLAY shows the key names of the layout of the settings.
8. The page saves a part when the cabinet emits `settings_changed`. A test with a test store proves it.
9. With `store=0`, the page reads and writes no settings.
10. `pnpm fb arcade --seeds 1..5` is CLEAN.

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
- Bruno asked for three fixed planes in place of the free depth, after the other tasks (2026-12-28). So put two fighters at the same `z` in a test when the depth is not its subject. Write no new test that expects a `depth` number, if the task does not ask for one.
- A request of the task `0702-arcade-key-layout` is part of this task: add the key layout to `PageInfo` in `src/shell/arcade/screen-parts.ts`, and give it to the controls page in `src/shell/arcade/screen-model.ts`. Then remove the function `withKeyNames` from `src/shell/arcade/main.ts`. The page HOW TO PLAY must show the same key names as before. For that reason, `owns` has `src/shell/arcade/screen-parts.ts`.
- A request of the task `0704-arcade-settings` is part of this task: the demo of the attract mode must read the setting `demo.opponent`. It reads `game.opponent` now in `src/arcade/cabinet.ts`. The two values are both `dummy` today, so no golden hash changes from this.

## Open questions

## Runner report (2026-12-29T01:30:19.051Z)

- Result: DONE
- Reason: merged, verify of the merge CLEAN (CLEAN runs/20261228-222623-verify-701576 (234.6 s, 312.8 CPU s))
- Run folder: runs/task-0714-arcade-settings-state/20261228-220741
- Time: 22.6 min. Tokens: 5.70 M.
