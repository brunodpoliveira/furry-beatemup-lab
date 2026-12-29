---
id: 0713-shell-training-settings
title: Hands - the training room keeps its settings
owns:
  - src/shell/training-settings.ts
  - src/shell/main.ts
  - tests/shell-training-settings.test.ts
  - docs/GDD.md
depends: [0712-shell-speeds]
merge: authorized
timeout_min: 120
proof:
  - pnpm verify
  - pnpm exec vitest run tests/shell-training-settings.test.ts
  - pnpm fb shots --shot stored 'p1=fox&seed=1&skip=30&pause=1'
---

## Goal

At its start, the training room reads the stored layout, input mode, speed and turbo values. The keys `0`, `7` and `8` save their value.

## Acceptance

Start:

- Start from `main`. Apply no patch.
- Read the design text first: `/home/pc/MEGA/code/furry-beatemup-lab/runs/design/hands/HANDS.md`. Its part "Tasks" has this task as `T13`, and the sections before it give each rule and each table.
- The task `0712-shell-speeds` is in `main`. Read its newest report: `/home/pc/MEGA/code/furry-beatemup-lab/runs/task-0712-shell-speeds/` (the newest folder, `builder-report.md`).

The files of this task: `src/shell/training-settings.ts`, `src/shell/main.ts`, `tests/shell-training-settings.test.ts`, `docs/GDD.md`.

The acceptance items, from the design text:

1. `trainingStart` with the empty record gives the values of the data file.
2. `trainingStart` with a stored layout, mode and speed gives those three values.
3. `trainingStart` with `bot=1` gives `classic`, `manual`, normal speed and the meter mode `normal`, with each record.
4. The key `0` goes to `custom` only if the record has a custom layout.
5. With a test store: a save of each of the three keys, then a new `trainingStart`, gives the saved values.
6. A save of one part keeps the choices of the two other parts.
7. Page proof: after `tap:Digit0`, the key line shows the names of `classic`, and the page has no error.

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

## Open questions

## Runner report (2026-12-29T01:07:39.609Z)

- Result: DONE
- Reason: merged, verify of the merge CLEAN (CLEAN runs/20261228-220455-verify-694759 (164.1 s, 310.4 CPU s))
- Run folder: runs/task-0713-shell-training-settings/20261228-215216
- Time: 15.4 min. Tokens: 1.92 M.
