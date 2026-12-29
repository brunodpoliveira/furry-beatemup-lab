---
id: 0718-arcade-move-list
title: Hands - the move list in the cabinet
owns:
  - src/arcade/types.ts
  - src/arcade/cabinet.ts
  - src/arcade/check.ts
  - src/arcade/run.ts
  - src/arcade/player.ts
  - src/arcade/data.ts
  - content/arcade.json
  - src/shell/arcade/moves-model.ts
  - src/shell/arcade/loop-speed.ts
  - src/shell/arcade/screen-model.ts
  - src/shell/arcade/main.ts
  - tests/arcade*.test.ts
  - tests/shell-arcade*.test.ts
  - docs/ARCADE.md
depends: [0709-shell-easy-training, 0717-arcade-setup-step]
merge: authorized
timeout_min: 120
proof:
  - pnpm verify
  - pnpm fb arcade --seeds 1..5
  - pnpm fb shots --page arcade.html --shot title 'skip=700&store=0&sound=0'
---

## Goal

The cabinet shows the move list of the fighter on the setup step and on a page in the game. START opens that page, and the game and its clock stand while it shows.

## Acceptance

Start:

- Start from `main`. Apply no patch.
- Read the design text first: `/home/pc/MEGA/code/furry-beatemup-lab/runs/design/hands/HANDS.md`. Its part "Tasks" has this task as `T18`, and the sections before it give each rule and each table.
- The task `0709-shell-easy-training` is in `main`. Read its newest report: `/home/pc/MEGA/code/furry-beatemup-lab/runs/task-0709-shell-easy-training/` (the newest folder, `builder-report.md`).
- The task `0717-arcade-setup-step` is in `main`. Read its newest report: `/home/pc/MEGA/code/furry-beatemup-lab/runs/task-0717-arcade-setup-step/` (the newest folder, `builder-report.md`).

The files of this task: `src/arcade/types.ts`, `src/arcade/cabinet.ts`, `src/arcade/check.ts`, `src/arcade/run.ts`, `src/arcade/player.ts`, `src/arcade/data.ts`, `content/arcade.json`, `src/shell/arcade/moves-model.ts` (new), `src/shell/arcade/loop-speed.ts`, `src/shell/arcade/screen-model.ts`, `src/shell/arcade/main.ts`, `tests/arcade*.test.ts`, `tests/shell-arcade*.test.ts`, `docs/ARCADE.md`.

The acceptance items, from the design text:

1. With the cursor on EASY, the model of the step shows the easy inputs. With the cursor on MANUAL, it shows the motions.
2. For each fighter, each preset and the gamepad names: the list passes the frame test in the two modes.
3. The ooze list has DEVOUR. The grappler list has GRAB.
4. START in a game opens the list. The fight and the tick count of the game do not change while it shows.
5. START or an attack button closes it. That button starts no move.
6. When the budget of `game.listTicks` is at 0, the page closes, and START does not open it again.
7. The page does not open while TIME UP shows.
8. The limit of the phase `playing` in the check of a run has the budget of the list.
9. `loopTicks` gives 60 while the list shows.
10. In the seeds 1 to 20, the cabinet bot opens the list one time or more. `pnpm fb arcade --seeds 1..20` is CLEAN.
11. Page proof: the setup step with the list, and the list page in a game.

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
- In task 0715, three CLEAN runs had a picture with a scene that is cut or 2 times too large. The cause is not known. If you see it, make the picture again and say so in the report.
- Look at each picture before you describe it. Name the run folder of each picture in the report.
- `main` moves while you work, because other tasks merge. Do not merge and do not rebase: the runner makes the trial merge.
- Make one commit with your work, only with a CLEAN `pnpm verify`. Change no file outside your worktree.
- The task `0701-shell-key-layouts` changes the keys of a new browser page to the layout `arrows`: the four arrow keys, `KeyA KeyS KeyD` for the punches, `KeyZ KeyX KeyC` for the kicks, `Space` and `ShiftLeft`. Read `LAYOUTS` in `src/shell/input.ts` of your `main`. If it is there, each `--play` step of yours uses those codes. If it is not there, use the codes of `KEYMAP`.
- Bruno asked for three fixed planes in place of the free depth, after the other tasks (2026-12-28). So put two fighters at the same `z` in a test when the depth is not its subject. Write no new test that expects a `depth` number, if the task does not ask for one.

## Open questions

## Runner report (2026-12-29T04:41:50.366Z)

- Result: DONE
- Reason: merged, verify of the merge CLEAN (CLEAN runs/20261229-013646-verify-813499 (303.6 s, 386.6 CPU s))
- Run folder: runs/task-0718-arcade-move-list/20261229-011433
- Time: 27.3 min. Tokens: 5.51 M.
