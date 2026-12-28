---
id: 0709-shell-easy-training
title: Hands - easy mode in the training room, with a full meter
owns:
  - src/shell/main.ts
  - src/shell/hud.ts
  - src/shell/move-list.ts
  - src/shell/move-panel.ts
  - src/shell/training-settings.ts
  - src/drivers/keys.ts
  - tests/shell-move-list.test.ts
  - tests/shell-hud.test.ts
  - tests/shell-training-settings.test.ts
  - tests/drivers-keys.test.ts
  - docs/GDD.md
depends: [0703-shell-move-list, 0704-arcade-settings, 0708-core-easy-inputs]
merge: authorized
timeout_min: 120
proof:
  - pnpm verify
  - pnpm exec vitest run tests/shell-move-list.test.ts tests/shell-hud.test.ts tests/shell-training-settings.test.ts tests/drivers-keys.test.ts
  - pnpm fb shots --shot easy 'p1=fox&seed=1&skip=30&pause=1'
---

## Goal

The training room starts in the input mode of the data file, and the key `7` changes the mode. The move list shows the easy input of each move, and the meter starts full.

## Acceptance

Start:

- Start from `main`. Apply no patch.
- Read the design text first: `/home/pc/MEGA/code/furry-beatemup-lab/runs/design/hands/HANDS.md`. Its part "Tasks" has this task as `T09`, and the sections before it give each rule and each table.
- The task `0703-shell-move-list` is in `main`. Read its newest report: `/home/pc/MEGA/code/furry-beatemup-lab/runs/task-0703-shell-move-list/` (the newest folder, `builder-report.md`).
- The task `0704-arcade-settings` is in `main`. Read its newest report: `/home/pc/MEGA/code/furry-beatemup-lab/runs/task-0704-arcade-settings/` (the newest folder, `builder-report.md`).
- The task `0708-core-easy-inputs` is in `main`. Read its newest report: `/home/pc/MEGA/code/furry-beatemup-lab/runs/task-0708-core-easy-inputs/` (the newest folder, `builder-report.md`).

The files of this task: `src/shell/main.ts`, `src/shell/hud.ts`, `src/shell/move-list.ts`, `src/shell/move-panel.ts`, `src/shell/training-settings.ts` (new), `src/drivers/keys.ts`, `tests/shell-move-list.test.ts`, `tests/shell-hud.test.ts`, `tests/shell-training-settings.test.ts` (new), `tests/drivers-keys.test.ts`, `docs/GDD.md`.

The acceptance items, from the design text:

1. `trainingKeyCommand` with `Digit7` gives `set-input-mode` with the other mode of the player.
2. A row of `moveList` has `easy` for each family that the table of its style names.
3. `inputText` of an easy input gives `S+D`, `→ S+D`, `↑ S+D` and `↓ S+D` for `arrows`.
4. The model of the player panel has the word of the mode.
5. `trainingStart` with no bot gives the mode of the data file and the meter mode `refill`.
6. `trainingStart` with `bot=1` gives `manual` and the meter mode `normal`. No golden hash changes.
7. Page proof with `p1=fox`: `--play 'down:KeyS down:KeyD wait:3 up:KeyS up:KeyD wait:14'` shows the shot of the fox.
8. Page proof: `--play 'down:KeyX down:KeyC wait:3 up:KeyX up:KeyC wait:40'` shows the beam hyper.
9. Page proof with `p1=bear`: the chord `S+D` next to the dummy shows the large grab.
10. Page proof: the panel shows the column of the easy inputs. After `tap:Digit7` it does not.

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
- Bruno wrote on 2026-12-28 that he cannot start a hyper by hand. After this task, a new player starts a hyper with two keys in the training room. Prove it with the pictures of the acceptance items 7 and 8, and look at each one.
- A request of the task `0703-shell-move-list` is part of this task: the key line of `src/shell/hud.ts` must name the key `9` of the move list (for example `9 move list`), next to the new key of this task. While the panel is hidden, that line is the only text that names the key.

## Open questions

## Runner report (2026-12-28T23:55:06.284Z)

- Result: DONE
- Reason: merged, verify of the merge CLEAN (CLEAN runs/20261228-205233-verify-657330 (152.1 s, 285.2 CPU s))
- Run folder: runs/task-0709-shell-easy-training/20261228-203829
- Time: 16.6 min. Tokens: 4.70 M.
