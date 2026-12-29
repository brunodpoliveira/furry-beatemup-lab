---
id: 0711-driver-easy-keys
title: Hands - a scenario that proves each easy input
owns:
  - src/drivers/easy.ts
  - src/drivers/scenarios.ts
  - src/drivers/index.ts
  - tests/drivers-easy.test.ts
  - tests/golden/hashes.json
depends: [0710-core-easy-auto]
merge: authorized
timeout_min: 120
proof:
  - pnpm verify
  - pnpm exec vitest run tests/drivers-easy.test.ts
  - pnpm fb run easy-keys --seeds 1..10
---

## Goal

A new scenario proves each easy input and each auto list of each style in a headless run. The scenario gets its golden hashes.

## Acceptance

Start:

- Start from `main`. Apply no patch.
- Read the design text first: `/home/pc/MEGA/code/furry-beatemup-lab/runs/design/hands/HANDS.md`. Its part "Tasks" has this task as `T11`, and the sections before it give each rule and each table.
- The task `0710-core-easy-auto` is in `main`. Read its newest report: `/home/pc/MEGA/code/furry-beatemup-lab/runs/task-0710-core-easy-auto/` (the newest folder, `builder-report.md`).

The files of this task: `src/drivers/easy.ts` (new), `src/drivers/scenarios.ts`, `src/drivers/index.ts`, `tests/drivers-easy.test.ts` (new), `tests/golden/hashes.json`.

The acceptance items, from the design text:

1. `pnpm fb run easy-keys --seeds 1..10` is CLEAN.
2. The check fails if one entry of a table gets no `move_started` with its id and its `easy` key. A test proves it with a changed table.
3. For each style, repeated presses of `lp` give a combo of 4 hits or more (PROPOSED).
4. The report has a table: for each style, the entries of each auto list that started.
5. The golden file has three new keys, `easy-keys@1` to `easy-keys@3`. No other hash changes.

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
- A new scenario makes verify longer. Keep one run of the scenario under 2 s of CPU time, and give the measured time in the report.
- Press the stick and the two buttons of a chord on the same tick. Bruno asked for three fixed planes in place of the free depth, after the other tasks (the ledger, round 18). Then Up is the jump, so a stick that comes first starts a jump.

## Open questions

## Runner report (2026-12-29T00:34:35.190Z)

- Result: DONE
- Reason: merged, verify of the merge CLEAN (CLEAN runs/20261228-213010-verify-673837 (264.1 s, 322.8 CPU s))
- Run folder: runs/task-0711-driver-easy-keys/20261228-210727
- Time: 27.1 min. Tokens: 3.26 M.
