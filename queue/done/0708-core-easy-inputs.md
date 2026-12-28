---
id: 0708-core-easy-inputs
title: Hands - easy mode, part 1, two buttons give a special or a hyper
owns:
  - src/core/easy.ts
  - src/core/moves.ts
  - tests/core-easy-inputs.test.ts
  - docs/styles/EASY.md
depends: [0706-core-input-mode, 0707-content-easy-tables]
merge: authorized
timeout_min: 120
proof:
  - pnpm verify
  - pnpm exec vitest run tests/core-easy-inputs.test.ts
  - pnpm exec vitest run tests/determinism.test.ts
---

## Goal

A fighter in easy mode starts each special and each hyper of its table with a chord and a direction. A manual fighter keeps each result of today.

## Acceptance

Start:

- Start from `main`. Apply no patch.
- Read the design text first: `/home/pc/MEGA/code/furry-beatemup-lab/runs/design/hands/HANDS.md`. Its part "Tasks" has this task as `T08`, and the sections before it give each rule and each table.
- The task `0706-core-input-mode` is in `main`. Read its newest report: `/home/pc/MEGA/code/furry-beatemup-lab/runs/task-0706-core-input-mode/` (the newest folder, `builder-report.md`).
- The task `0707-content-easy-tables` is in `main`. Read its newest report: `/home/pc/MEGA/code/furry-beatemup-lab/runs/task-0707-content-easy-tables/` (the newest folder, `builder-report.md`).

The files of this task: `src/core/easy.ts` (new), `src/core/moves.ts`, `tests/core-easy-inputs.test.ts` (new), `docs/styles/EASY.md`.

The acceptance items, from the design text:

1. For each entry of each `special` map, the chord with the stick of the slot starts that move. The event has `easy: 'special'`.
2. With a full meter, the chord starts each hyper entry with `easy: 'hyper'`. The meter falls by the cost.
3. With an empty meter, no hyper starts.
4. A slot with no entry gives the move of `neutral`. A diagonal gives the move of `side`.
5. The second button comes 1 tick late, and then `multiPressTicks` ticks late: the easy move starts each time.
6. In those two runs, the normal ends with the reason `replace`.
7. The second button comes one tick later than that: no easy move starts.
8. With right held, `hp` and then `mp` one tick late: the special of `side` starts.
9. In a normal that hit, the two buttons on one tick start the special. The test uses a style whose data permits that cancel.
10. The same with the second button one tick late: the special starts, and no normal starts between.
11. A single `mp` on the first tick of a chain cancel starts its normal `multiPressTicks` ticks later. A single `lk` starts on that first tick.
12. In easy mode, the manual input of each special and each hyper of each style still starts its move.
13. A manual fighter with the chord gets the result of today. No golden hash changes.
14. An easy start emits no `motion_read`. Two runs with the same inputs give the same hash.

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
- Bruno wrote on 2026-12-28 that he cannot start a hyper by hand. This task is the answer of the core: one chord starts each special and each hyper.

## Open questions

## Runner report (2026-12-28T23:38:26.812Z)

- Result: DONE
- Reason: merged, verify of the merge CLEAN (CLEAN runs/20261228-203543-verify-647835 (162.3 s, 294.7 CPU s))
- Run folder: runs/task-0708-core-easy-inputs/20261228-202151
- Time: 16.6 min. Tokens: 2.60 M.
