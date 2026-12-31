---
id: 0626-tests-speed-3
title: Tests - the same checks in less processor time, third part
owns:
  - tests/*.test.ts
  - tests/helpers/*.ts
depends: [1160-tests-speed-2]
merge: authorized
timeout_min: 120
proof:
  - pnpm verify
---

## Goal

`pnpm verify` uses 40 CPU seconds less than now, and each rule still has its test. It used 428 to 442 of its 519 CPU seconds on 2026-12-30 at 13:10, and 488 at 15:38 with a high load of other programs. More slime tasks and the gunslinger tasks come next and add tests.

## Acceptance

Start:

- This is the second run of the task. The first run stopped after 19 minutes, because the login of the builder expired. Its code had no fault that we know of, but no verify ran on it.
- Start from `main`. Bring the work of the first run back with one command: `pnpm exec tsx /home/pc/MEGA/code/furry-beatemup-lab/runs/design/lead/bring_back.ts b6f6d038377d06e61be4dd21eaad3b0a1f1b9dbd`. It writes three files: `tests/helpers/copy-check.ts`, `tests/helpers/flash-limit.ts` and `tests/shell-hyper-looks.test.ts`. Do not design that work again. Read `git show b6f6d038377d06e61be4dd21eaad3b0a1f1b9dbd` and check it as if another person wrote it.
- The new flash measure must give the same numbers as the old one. Before you bring the work back, write the percent of each of the 27 hypers with the old code, for the dark room and for the pale stage. Write them again with the new code. Put both in the report. If a number is different, find the cause and correct the new code. Do not accept a lower number.
- Then do the other slow files of the table below, until item 1 is true.
- The task `1160-tests-speed-2` did this one time before. Read its newest report first: the newest folder in `/home/pc/MEGA/code/furry-beatemup-lab/runs/task-1160-tests-speed-2/`.
- The lead measured each test file in `main` on 2026-12-30 after the task 0741: 129 files, 7,362 tests, 208 s in total. Two more slime tasks came after it, so measure again. The slowest files, in seconds:

| File | Time | What costs the most |
|---|---|---|
| `shell-hyper-looks` | 18.2 | the flash test of the 27 hypers, up to 1.2 for one |
| `drivers-planes` | 11.3 | the copy of the state of each tick, 2.5 for `roster` |
| `shell-effects` | 11.2 | one flash test with 5.5, one color test with 2.2 |
| `drivers-hyper-proof` | 9.9 | runs of 0.9 to 1.1 |
| `shell-anim-tentacle` | 7.4 | one real fight with 1.7 |
| `determinism` | 7.3 | |
| `shell-anim` | 6.7 | |

- The step `unit-tests` used 317 CPU seconds in a verify at 10:05. A large part of it is not in the tests: each test file loads its modules again. Look for a test file that loads much more than it needs.

The acceptance items:

1. The unit tests use at least 40 CPU seconds less. Measure `cpuS` of the step `unit-tests` in `summary.json` of `pnpm verify`, before and after, at about the same load. Give both numbers and both loads.
2. Each rule that has a test now still has a test that fails when the rule breaks. For each test that you change, say in the report what it proves and how you know that it still fails: break the rule by hand one time, see the test fail, and put the rule back.
3. Do not remove a seed, a fighter, a scenario or a tick range to save time. Make the work cheaper: do shared work one time for one file, do not copy or hash a state that no check reads, do not build an object again on each tick, and collect many cheap checks before one `expect`.
4. The flash tests keep their limit, their grid, their step, the real camera and all 27 hypers.
5. Change no limit, no budget, no timeout, no number of workers and no `isolate` setting. Do not change `vitest.config.ts` and `tools/verify.ts`.
6. Change no file under `src/` or `content/`, and no golden hash.
7. The report has a table: file, seconds before, seconds after.

## Notes

- For this task only, the lead gives you the lead-only paths `tests/helpers/*.ts`.
- To measure one file: `pnpm exec vitest run tests/<file> --reporter=json --outputFile=runs/<name>.json`.
- When 40 seconds are not possible with these rules, stop at what is possible, and write `STATUS: done` with the real number and the reason.
- This task has the merge marker of Bruno (2026-12-28): its branch goes to `main` when the builder, the critic and verify pass.
- Change only the files of the list `owns`. If the task needs one more file, write it under LEAD-REQUESTS and do not change it.
- Never weaken an old test, and never change a golden hash that the task does not name.
- This PC always has other jobs. If verify is DIRTY only for its time or its CPU budget, write each number and the load (`cat /proc/loadavg`) in the report, wait 2 minutes and run verify one more time. Never change a limit, a budget or a time.
- If a test fails only with "Test timed out" at a high load, run it one more time. It is not a fault of the code.
- The folder `runs/` of your worktree is empty at the start. Each run folder that you make is in your worktree, and the lead keeps a copy of each picture folder.
- `main` moves while you work, because other tasks merge. Do not merge and do not rebase: the runner makes the trial merge.
- Make one commit with your work, only with a CLEAN `pnpm verify`. Change no file outside your worktree.

## Open questions

## Runner report (2026-12-31T00:37:16.733Z)

- Result: DONE
- Reason: merged, verify of the merge CLEAN (CLEAN runs/20261230-213451-verify-111684 (144.5 s, 358.4 CPU s))
- Run folder: runs/task-0626-tests-speed-3/20261230-201123
- Time: 85.9 min. Tokens: 16.48 M.
