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
- Verify kills a step after 180 s. On 2026-12-28, the proof run of task 0621 failed for this reason only, at a load of 14.
- Bruno decided on 2026-12-28 that the lead changes the two time rules of verify. That change is not a part of this task, and it can come into `main` while you work.
- Each feature task adds tests, and 40 or more tasks come.

## Acceptance

Start:

- Start from `main`. Apply no patch.
- For this task only, the lead gives you this lead-only path: `tests/helpers/`.
- Before you change a file, save the list of all tests (the file, the suite and the name of each test) in `runs/tests-speed/before.txt`. Use `pnpm exec vitest list` or the JSON reporter of a run.
- Before you change a file, measure `pnpm exec vitest run` two times. Write the time and the load of the PC at each start (`cut -d' ' -f1 /proc/loadavg`).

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
- If verify is DIRTY only for its time (the 120 s budget, or a step that it killed after 180 s), the load of the PC is the cause. Wait 2 minutes and run verify one more time. Write each time and its load in the report. Never change a limit.
- A time that you measure depends on the load. Write the load next to each time, and do not call a run faster when its load was lower.
- The report has: the two lists compared (the number of tests before and after, each moved test with its old and new file), the times with their loads, the result of part 2 for each changed file, and the facts of part 3.
- Make one commit with your work. Do not use `mv`, `git mv` or a script outside your worktree.

## Open questions

## Runner report (2026-12-28T20:37:26.843Z)

- Result: FAILED
- Reason: the builder reported STATUS: partial
- Run folder: runs/task-0700-tests-speed/20261228-165710
- Time: 40.3 min. Tokens: 6.57 M.
- The branch task/0700-tests-speed stays for review.
