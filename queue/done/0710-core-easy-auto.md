---
id: 0710-core-easy-auto
title: Hands - easy mode, part 2, repeated presses give a combo
owns:
  - src/core/easy.ts
  - src/core/moves.ts
  - tests/core-easy-auto.test.ts
  - tests/core-easy-inputs.test.ts
  - docs/styles/EASY.md
depends: [0708-core-easy-inputs]
merge: authorized
timeout_min: 120
proof:
  - pnpm verify
  - pnpm exec vitest run tests/core-easy-auto.test.ts tests/core-easy-inputs.test.ts
  - pnpm exec vitest run tests/determinism.test.ts
---

## Goal

In easy mode, repeated presses of one attack button play the auto list of the fighter. A step uses only the cancel rules of today.

## Acceptance

Start:

- Start from `main`. Apply no patch.
- Read the design text first: `/home/pc/MEGA/code/furry-beatemup-lab/runs/design/hands/HANDS.md`. Its part "Tasks" has this task as `T10`, and the sections before it give each rule and each table.
- The task `0708-core-easy-inputs` is in `main`. Read its newest report: `/home/pc/MEGA/code/furry-beatemup-lab/runs/task-0708-core-easy-inputs/` (the newest folder, `builder-report.md`).

The files of this task: `src/core/easy.ts`, `src/core/moves.ts`, `tests/core-easy-auto.test.ts` (new), `tests/core-easy-inputs.test.ts`, `docs/styles/EASY.md`.

The acceptance items, from the design text:

1. For each style: `lp` again after each hit starts the next entry of the ground list, with `easy: 'auto'`.
2. After a launcher that hit, the entry `jump` starts the follow jump. In the air, the next press after each hit goes through the air list.
3. After a whiff, a press starts no step.
4. After a guarded hit, a press starts a step only where the cancel data has `guard`.
5. The last entry gives no step. A move that is not in the list gives no step.
6. No auto step starts a hyper, and no auto step changes the meter.
7. A manual fighter with the same presses gets the result of today. No golden hash changes.
8. Two runs with the same inputs give the same hash.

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
- The task `0708-core-easy-inputs` found one cost of rule E3. Its wait (`waitingButtons` in `src/core/easy.ts`) also works in the air for the styles with no air slot in their easy table. There the wait gives the player nothing, and an air chain can come 3 ticks later. The lead proposes this change, and it is part of this task: a chord button waits only when its chord can start a move in the stance of now. Add two tests: one with a style that has no air slot, and one with a style that has one. Change rule E3 in `docs/styles/EASY.md`. If a line of `tests/core-easy-inputs.test.ts` holds the old wait in the air, change that line only, and say so in the report.

## Open questions

## Runner report (2026-12-29T00:07:26.357Z)

- Result: DONE
- Reason: merged, verify of the merge CLEAN (CLEAN runs/20261228-210511-verify-661834 (134.2 s, 283.8 CPU s))
- Run folder: runs/task-0710-core-easy-auto/20261228-205508
- Time: 12.3 min. Tokens: 1.91 M.
