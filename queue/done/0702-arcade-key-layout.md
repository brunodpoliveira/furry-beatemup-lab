---
id: 0702-arcade-key-layout
title: Hands - the key layout with the arrow keys on the cabinet page
owns:
  - src/shell/arcade/pixel-font.ts
  - src/shell/arcade/keys.ts
  - src/shell/arcade/controls-model.ts
  - src/shell/arcade/main.ts
  - tests/shell-arcade.test.ts
  - tests/shell-arcade-service.test.ts
  - tests/shell-arcade-font.test.ts
depends: [0701-shell-key-layouts, 0703-shell-move-list]
merge: authorized
timeout_min: 120
proof:
  - pnpm verify
  - pnpm exec vitest run tests/shell-arcade.test.ts tests/shell-arcade-service.test.ts tests/shell-arcade-font.test.ts
  - pnpm fb arcade --seeds 1..5
  - pnpm fb shots --page arcade.html --shot title 'skip=700&store=0&sound=0'
---

## Goal

The cabinet page plays with the layout `arrows`. The pixel font has the eight arrows, and the page HOW TO PLAY shows the key names of the layout.

## Acceptance

Start:

- Start from `main`. Apply no patch.
- Read the design text first: `/home/pc/MEGA/code/furry-beatemup-lab/runs/design/hands/HANDS.md`. Its part "Tasks" has this task as `T02`, and the sections before it give each rule and each table.
- The task `0701-shell-key-layouts` is in `main`. Read its newest report: `/home/pc/MEGA/code/furry-beatemup-lab/runs/task-0701-shell-key-layouts/` (the newest folder, `builder-report.md`).
- The task `0703-shell-move-list` is in `main`. Read its newest report: `/home/pc/MEGA/code/furry-beatemup-lab/runs/task-0703-shell-move-list/` (the newest folder, `builder-report.md`).

The files of this task: `src/shell/arcade/pixel-font.ts`, `src/shell/arcade/keys.ts`, `src/shell/arcade/controls-model.ts`, `src/shell/arcade/main.ts`, `tests/shell-arcade.test.ts`, `tests/shell-arcade-service.test.ts`, `tests/shell-arcade-font.test.ts` (new).

The acceptance items, from the design text:

1. `hasGlyph` is true for each of the eight arrows. No two arrow glyphs are the same.
2. `cabinetInput` with `ArrowDown`, `KeyX` and the layout `arrows` gives `z: 1` and `mk`.
3. `isCabinetKey` with `arrows` is true for `ArrowUp` and false for `KeyW`.
4. Each old test passes with no change: the new parameter has the default `KEYMAP`.
5. `keyName` with `arrows` gives `↑` for up, `A` for `lp` and `SHIFT` for guard.
6. The model of the page HOW TO PLAY with each preset passes the frame test of the screens.
7. Page proof: `--play 'tap:Enter wait:40 tap:KeyA wait:90 down:ArrowRight wait:40'` from the title.
8. That picture shows the game with the fox to the right of its start point.
9. Page proof: the page HOW TO PLAY shows the arrows and `A S D Z X C`.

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
- The task `0703-shell-move-list` is before this one only for the order: Bruno needs the move list first. This task uses no file of it.

## Open questions

## Runner report (2026-12-28T21:45:59.994Z)

- Result: DONE
- Reason: merged, verify of the merge CLEAN (CLEAN runs/20261228-184229-verify-599729 (209.8 s, 288.3 CPU s))
- Run folder: runs/task-0702-arcade-key-layout/20261228-183223
- Time: 13.6 min. Tokens: 1.40 M.
