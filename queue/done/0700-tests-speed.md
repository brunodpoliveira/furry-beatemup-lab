---
id: 0700-tests-speed
title: Harness - faster unit tests with the same checks
owns:
  - tests/**
depends: []
merge: authorized
timeout_min: 120
proof:
  - pnpm verify
  - pnpm exec vitest run tests/lint-pure-modules.test.ts tests/lint-boundaries.test.ts
---

## Goal

The unit tests take too long for this PC by day. Make them faster. Each check that runs today also runs after this task.

Why:

- The unit tests are the longest step of `pnpm verify`. They take 68 s on a quiet PC, and 121 to 142 s at a load of 7 to 9.
- Until commit `725fb88`, verify killed a step after 180 s. On 2026-12-28, the proof run of task 0621 and run 1 of this task failed for this reason only.
- Now verify has a budget of CPU seconds. Faster tests keep the runs inside it.
- Each feature task adds tests, and 40 or more tasks come.

## Acceptance

This is run 2. Run 1 did the parts 1, 2 and 3 of this task. Its report is `/home/pc/MEGA/code/furry-beatemup-lab/runs/task-0700-tests-speed/20261228-165710/builder-report.md`: read it first.
Run 1 made no commit for one reason: the old `pnpm verify` killed the unit tests after 180 s, two times, at a load of 13. No test failed. Since commit `725fb88`, `main` has new time rules: verify judges CPU seconds (its budget is 519 CPU s), and it kills a step only when the step is hung.

Start of run 2:

1. Start from `main`. Change no file yet.
2. Save the list of all tests of `main` in `runs/tests-speed/before.txt` with `pnpm exec vitest list`. This command runs no test. The lists of run 1 went away with its worktree.
3. Apply the work of run 1: `git apply /home/pc/MEGA/code/furry-beatemup-lab/runs/task-0700-tests-speed/uncommitted-2026-12-28T20-37-26-147Z.patch`. The lead checked that it applies to `main`. It changes 15 test files and adds `tests/lint-pure-modules.test.ts`.
4. Save the list again in `runs/tests-speed/after.txt` and compare the two lists. `main` has one more test file since run 1 (`tests/tools-step.test.ts`, 14 tests), so the number of tests is 4,700 and not 4,686.
5. Run `pnpm verify`. Write its wall time, its CPU seconds and the load in the report.
6. With a CLEAN verify, make one commit with the 16 files.

Do not do the parts 1, 2 and 3 again, and do not measure the test times again. Do not use `git checkout`, `git stash` or `git restore` on a test file: the patch is the only copy of the work.
For the report: copy the tables of the report of run 1 (the moved tests, the times, part 2, part 3 and the scans that the lint rules cover), and add the facts of run 2.

The text below is the task of run 1. It tells you what the 16 files must do.

- For this task only, the lead gives you this lead-only path: `tests/helpers/`.

Part 1, the lint scans:

- Ten test files make an `ESLint` object of their own: `tests/lint-boundaries.test.ts`, `tests/shell-anim.test.ts`, `tests/shell-anim-shots.test.ts`, `tests/shell-feel.test.ts`, `tests/shell-rig.test.ts`, `tests/shell-rig-quad.test.ts`, `tests/shell-rig-slime.test.ts`, `tests/shell-rig-tentacle.test.ts`, `tests/shell-skins.test.ts`, `tests/shell-sound.test.ts`.
- Each object loads the parser and the config again. In the measure of the lead, these scans took 16 percent of the test time.
- Move the scan tests of the nine shell files into one new file, `tests/lint-pure-modules.test.ts`. That file makes one `ESLint` object for each different rule set, one time.
- Each moved test keeps its suite name, its test name, its list of files, its rule set and each `expect`.
- In each old file, write one comment line that names the new place.
- `tests/lint-boundaries.test.ts` keeps its tests. Change it only if it makes more than one `ESLint` object.

Part 2, the same work two times in one test file:

- Measure where the time goes, for each file and each test, with the JSON reporter.
- Look for a test file in which two or more tests do the same slow work and only read its result: the same `loadContext()`, the same `runScenario` with one scenario and one seed, or the same long script on a new game.
- In such a file, do that work one time and share the result. Do this only when no test changes the shared value.
- Each test keeps its name and each `expect`.

Part 3, a measure for the lead (change nothing for it):

- The summary of vitest says that imports take about 25 percent of the time.
- Run the unit tests one time with no isolation between the test files (find the flag with `pnpm exec vitest --help`). Do not change `vitest.config.ts`.
- Write in the report: the time of that run, the number of tests that fail in it, and the names of the first ten that fail.

Limits:

- Change no file outside `tests/`. Do not change `vitest.config.ts`, `tools/verify.ts`, `package.json`, a budget, a time limit or `maxWorkers`.
- Add no `skip`, `todo` or `only`. Remove no test and no `expect`.
- Keep each seed list, each number of ticks, each number of random games and each scenario of a test.
- Share nothing between two test files. Make no cache on the disk.
- `tests/golden/hashes.json` does not change.

End:

- Save the list of all tests again in `runs/tests-speed/after.txt`. Each test of the list of before is in the list of after. Only the file of a moved test is different.
- The number of tests is the same as before.
- Measure `pnpm exec vitest run` two times again, with the load at each start.

## Notes

- The shares of the test time, measured by the lead at a high load on 2026-12-28 (73 files, 4,407 tests). Read the shares, not the seconds.

| File | Share | Note |
|---|---|---|
| `tests/core-snapshot.test.ts` | 13 percent | It checks the copy of the state at each tick of each scenario. Keep each tick. |
| `tests/shell-rig-slime.test.ts` | 6 percent | Two thirds of it is one lint scan. |
| `tests/shell-anim-tentacle.test.ts` | 6 percent | 84 tests. |
| `tests/core-rules-c.test.ts` | 6 percent | Random games. Keep each seed. |
| `tests/core-rules-d.test.ts` | 4 percent | Random games. Keep each seed. |
| `tests/shell-rig-tentacle.test.ts` | 4 percent | Most of it is one lint scan. |
| `tests/content-tendril.test.ts`, `tests/content-ooze.test.ts` | 3.5 percent each | More than 200 tests each. |
| `tests/shell-rig.test.ts`, `tests/shell-anim.test.ts` | 3 percent each | Most of each is one lint scan. |

- After task 0621, `eslint.config.js` has a folder rule that makes the modules of `src/shell/rig/` and `src/shell/anim/` pure, with seven exceptions. Some scan tests prove the same fact a second time. Do not delete them in this task. Write in the report which scan tests the folder rule covers fully. Bruno decides about them.
- If verify is DIRTY only for its CPU budget, write the CPU seconds and the load in the report, wait 2 minutes and run verify one more time. Never change a limit, a budget or a time.
- A time that you measure depends on the load. Write the load next to each time, and do not call a run faster when its load was lower.
- The report has: the two lists compared (the number of tests before and after, each moved test with its old and new file), the times with their loads, the result of part 2 for each changed file, and the facts of part 3.
- Make one commit with your work. Do not use `mv`, `git mv` or a script outside your worktree.

## Open questions

## Runner report (2026-12-28T21:01:33.277Z)

- Result: DONE
- Reason: merged, verify of the merge CLEAN (CLEAN runs/20261228-175755-verify-579075 (217.1 s, 294.7 CPU s))
- Run folder: runs/task-0700-tests-speed/20261228-174043
- Time: 20.8 min. Tokens: 2.23 M.
