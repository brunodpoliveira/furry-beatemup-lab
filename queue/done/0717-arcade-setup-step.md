---
id: 0717-arcade-setup-step
title: Hands - the setup step after the fighter pick
owns:
  - src/arcade/types.ts
  - src/arcade/cabinet.ts
  - src/arcade/check.ts
  - src/arcade/run.ts
  - src/arcade/player.ts
  - src/arcade/data.ts
  - content/arcade.json
  - src/shell/arcade/screen-model.ts
  - src/shell/arcade/cabinet-sounds.ts
  - src/shell/arcade/main.ts
  - tests/arcade*.test.ts
  - tests/shell-arcade*.test.ts
  - docs/ARCADE.md
depends: [0716-arcade-controls]
merge: authorized
timeout_min: 120
proof:
  - pnpm verify
  - pnpm fb arcade --seeds 1..5
  - pnpm fb shots --page arcade.html --shot title 'skip=700&store=0&sound=0'
---

## Goal

After the fighter pick, the cabinet shows a short step with the rows MODE and SPEED. The game starts with the two choices.

## Acceptance

Start:

- Start from `main`. Apply no patch.
- Read the design text first: `/home/pc/MEGA/code/furry-beatemup-lab/runs/design/hands/HANDS.md`. Its part "Tasks" has this task as `T17`, and the sections before it give each rule and each table.
- The task `0716-arcade-controls` is in `main`. Read its newest report: `/home/pc/MEGA/code/furry-beatemup-lab/runs/task-0716-arcade-controls/` (the newest folder, `builder-report.md`).

The files of this task: `src/arcade/types.ts`, `src/arcade/cabinet.ts`, `src/arcade/check.ts`, `src/arcade/run.ts`, `src/arcade/player.ts`, `src/arcade/data.ts`, `content/arcade.json`, `src/shell/arcade/screen-model.ts`, `src/shell/arcade/cabinet-sounds.ts`, `src/shell/arcade/main.ts`, `tests/arcade*.test.ts`, `tests/shell-arcade*.test.ts`, `docs/ARCADE.md`.

The acceptance items, from the design text:

1. With `play.setup` true, the trail has `select`, `setup` and `playing` in that order.
2. With `play.setup` false, the trail has no `setup`, and the game has the two stored values.
3. Stick up and down change the row. Stick left and right change the value. Each change emits an event.
4. An attack button or START starts the game. The count starts it at 0 with the values of now.
5. The first state of the game has the chosen input mode. The screen `playing` has the chosen speed.
6. A button that ends the step starts no move in the game.
7. The demo plays in manual mode at normal speed with each setting.
8. In the seeds 1 to 20, the cabinet bot takes each mode and each speed one time or more.
9. `pnpm fb arcade --seeds 1..20` is CLEAN. The tick limit of a run has the time of the step.
10. The model of the step passes the frame test. Page proof: one picture of the step.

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
- The page CONTROLS of the task `0716-arcade-controls` plays the sound of a take for a refused key too, because `src/shell/arcade/cabinet-sounds.ts` was not in its files. It is in your files. Give a refused key its own short, low sound, with a test.

## Open questions

## Runner report (2026-12-29T03:22:19.940Z)

- Result: DONE
- Reason: merged, verify of the merge CLEAN (CLEAN runs/20261229-001730-verify-776979 (288.5 s, 346.5 CPU s))
- Run folder: runs/task-0717-arcade-setup-step/20261228-234638
- Time: 35.7 min. Tokens: 5.45 M.
