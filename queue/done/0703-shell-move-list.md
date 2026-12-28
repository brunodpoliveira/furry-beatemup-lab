---
id: 0703-shell-move-list
title: Hands - a move list on the screen of the training room
owns:
  - src/shell/move-list.ts
  - src/shell/move-panel.ts
  - src/shell/main.ts
  - tests/shell-move-list.test.ts
  - docs/GDD.md
depends: [0701-shell-key-layouts]
merge: authorized
timeout_min: 120
proof:
  - pnpm verify
  - pnpm exec vitest run tests/shell-move-list.test.ts
  - pnpm fb shots --shot list 'p1=slime&seed=1&skip=30&pause=1'
---

## Goal

The training room shows a panel with each move of the player fighter: name, input, bars and kind. The key `9` changes the panel.

## Acceptance

Start:

- Start from `main`. Apply no patch.
- Read the design text first: `/home/pc/MEGA/code/furry-beatemup-lab/runs/design/hands/HANDS.md`. Its part "Tasks" has this task as `T03`, and the sections before it give each rule and each table.
- The task `0701-shell-key-layouts` is in `main`. Read its newest report: `/home/pc/MEGA/code/furry-beatemup-lab/runs/task-0701-shell-key-layouts/` (the newest folder, `builder-report.md`).

The files of this task: `src/shell/move-list.ts` (new), `src/shell/move-panel.ts` (new), `src/shell/main.ts`, `tests/shell-move-list.test.ts` (new), `docs/GDD.md`.

The acceptance items, from the design text:

1. For each style, `moveList` gives one row for each family, in the priority order.
2. A family with three punch moves has `buttons: 'punch'`. A hyper row has `bars: 1`.
3. The ooze has two rows with the first kind `devour`.
4. The grappler has seven rows with the first kind `throw`, `grab`, `air-grab` or `rush-grab`.
5. Each hyper row starts with one of the four hyper kinds.
6. `inputText` of the fox fire gives `↓↘→` with `A/S/D` for `arrows`, and with `U/I/O` for `classic`.
7. With the facing to the left, each arrow is the mirror.
8. With gamepad names, the same row gives `X/Y/RB`.
9. Each text fits its column, for each style and each set of names. The widths are 16, 13 and 17 letters.
10. Page proof with `p1=slime`: the panel shows the rows of the ooze with DEVOUR.
11. Page proof: after `tap:Digit5` the panel shows the next fighter. After two taps of `Digit9` the panel is not there.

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
- Bruno played the game by hand on 2026-12-28. He did not find the devour of the slime, the grabs of the grappler and the hypers, because the game shows no move list. This panel is the answer.
- A person who does not know the game must find each special, each grab and each hyper of the fighter in the panel, with the keys to press. Judge your pictures by that.

## Open questions

## Runner report (2026-12-28T21:32:20.897Z)

- Result: DONE
- Reason: merged, verify of the merge CLEAN (CLEAN runs/20261228-182754-verify-594135 (266.4 s, 310.3 CPU s))
- Run folder: runs/task-0703-shell-move-list/20261228-181518
- Time: 17.0 min. Tokens: 2.35 M.
