---
id: 0712-shell-speeds
title: Hands - normal, turbo and turbo 2 in the training room
owns:
  - src/shell/speed.ts
  - src/shell/main.ts
  - src/shell/hud.ts
  - src/shell/training-settings.ts
  - tests/shell-speed.test.ts
  - tests/shell-hud.test.ts
  - tests/shell-training-settings.test.ts
  - docs/GDD.md
depends: [0709-shell-easy-training]
merge: authorized
timeout_min: 120
proof:
  - pnpm verify
  - pnpm exec vitest run tests/shell-speed.test.ts tests/shell-hud.test.ts tests/shell-training-settings.test.ts
  - pnpm fb shots --shot speed 'p1=fox&seed=1&skip=30&pause=1'
---

## Goal

The training room runs at normal, turbo or turbo 2, and the key `8` changes the speed. The core gets more ticks in each second, and no rule changes.

## Acceptance

Start:

- Start from `main`. Apply no patch.
- Read the design text first: `/home/pc/MEGA/code/furry-beatemup-lab/runs/design/hands/HANDS.md`. Its part "Tasks" has this task as `T12`, and the sections before it give each rule and each table.
- The task `0709-shell-easy-training` is in `main`. Read its newest report: `/home/pc/MEGA/code/furry-beatemup-lab/runs/task-0709-shell-easy-training/` (the newest folder, `builder-report.md`).

The files of this task: `src/shell/speed.ts` (new), `src/shell/main.ts`, `src/shell/hud.ts`, `src/shell/training-settings.ts`, `tests/shell-speed.test.ts` (new), `tests/shell-hud.test.ts`, `tests/shell-training-settings.test.ts`, `docs/GDD.md`.

The acceptance items, from the design text:

1. 600 frames of 1/60 s give 600 ticks at normal, 720 at turbo and 840 at turbo 2. The tolerance is 1 tick.
2. The test uses `ticksDue` of `src/shell/loop.ts` with the scaled frame time.
3. One frame gives 10 ticks at most at each speed.
4. The speed values come from `play.speeds` of the data file.
5. The key `8` goes from normal to turbo, to turbo 2 and to normal again.
6. The model of the clock panel has the name of the speed and its ticks.
7. A paused page gets no tick at each speed. The key `N` gives one tick.
8. `trainingStart` with `bot=1` gives normal speed.
9. Page proof: after `tap:Digit8`, the clock panel shows TURBO.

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
- Bruno asked for the three speeds: "normal and turbo, turbo 2 speeds" (2026-12-27 and 2026-12-28).
- Do not change `src/shell/loop.ts`: the page scales the frame time before it calls `ticksDue`.

## Open questions

## Runner report (2026-12-29T00:52:14.489Z)

- Result: DONE
- Reason: merged, verify of the merge CLEAN (CLEAN runs/20261228-214843-verify-684012 (211.1 s, 309.9 CPU s))
- Run folder: runs/task-0712-shell-speeds/20261228-213437
- Time: 17.6 min. Tokens: 1.80 M.
