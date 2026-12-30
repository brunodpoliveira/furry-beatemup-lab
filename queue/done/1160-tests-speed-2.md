---
id: 1160-tests-speed-2
title: Tests - the same checks in less processor time
owns:
  - tests/*.test.ts
  - tests/helpers/*.ts
  - tools/planes-data.ts
depends: [1108-core-plane-hits]
merge: authorized
timeout_min: 120
proof:
  - pnpm verify
---

## Goal

`pnpm verify` uses 60 CPU seconds less than now, and each rule still has its test. It used 468 to 510 of its 519 CPU seconds on 2026-12-30, so a good task can fail for that reason alone.

## Acceptance

Start:

- Start from `main`. Apply no patch.
- The task `0700-tests-speed` did this one time before. Read its newest report first: the newest folder in `/home/pc/MEGA/code/furry-beatemup-lab/runs/task-0700-tests-speed/`.
- The lead measured each test file in `main` on 2026-12-30: 123 files, 6,538 tests, 410 s in total. The slowest files, in seconds:

| File | Time | What costs the most |
|---|---|---|
| `core-review` | 20.6 | random fights, up to 3.0 for one seed |
| `shell-effects` | 18.7 | flicker checks, 5.7, 2.9, 2.7 and 2.4 |
| `determinism` | 17.4 | |
| `lint-pure-modules` | 16.8 | one test with 12.1 ("import no Three.js and use no DOM and no clock") |
| `shell-anim` | 14.1 | |
| `drivers-roster` | 13.7 | |
| `core-snapshot` | 13.2 | the state of each tick of `roster`, 4.4 |
| `drivers-styles` | 12.2 | |
| `content` | 11.6 | the data script runs again in the modes `reach` (6.8) and `drop` (3.2) |
| `core-rules-c` | 10.7 | |

The acceptance items:

1. The unit tests use at least 60 CPU seconds less. Measure `cpuS` of the step `unit-tests` in `summary.json` of `pnpm verify`, before and after, at about the same load. Give both numbers and both loads.
2. Each rule that has a test now still has a test that fails when the rule breaks. For each test that you change, say in the report what it proves and how you know that it still fails: break the rule by hand one time, see the test fail, and put the rule back.
3. Do not remove a seed, a fighter, a scenario or a tick range to save time. Make the work cheaper: do shared work one time for one file, do not copy or hash a state that no check reads, do not build an object again on each tick, and collect many cheap checks before one `expect`.
4. The modes `reach` and `drop` of `tools/planes-data.ts` are finished: the schema refuses the old fields. Their two tests in `content.test.ts` read each test file with the TypeScript parser. Make them read only the content files and the test helper, or prove the same with the schema.
5. Change no limit, no budget, no timeout, no number of workers and no `isolate` setting. Do not change `vitest.config.ts` and `tools/verify.ts`.
6. Change no file under `src/` or `content/`, and no golden hash.
7. The report has a table: file, seconds before, seconds after.

## Notes

- For this task only, the lead gives you the lead-only paths `tests/helpers/*.ts` and `tools/planes-data.ts`.
- To measure one file: `pnpm exec vitest run tests/<file> --reporter=json --outputFile=runs/<name>.json`.
- When 60 seconds are not possible with these rules, stop at what is possible, and write `STATUS: done` with the real number and the reason.
- This task has the merge marker of Bruno (2026-12-28): its branch goes to `main` when the builder, the critic and verify pass.
- Change only the files of the list `owns`. If the task needs one more file, write it under LEAD-REQUESTS and do not change it.
- Never weaken an old test, and never change a golden hash that the task does not name.
- This PC always has other jobs. If verify is DIRTY only for its time or its CPU budget, write each number and the load (`cat /proc/loadavg`) in the report, wait 2 minutes and run verify one more time. Never change a limit, a budget or a time.
- If a test fails only with "Test timed out" at a high load, run it one more time. It is not a fault of the code.
- The folder `runs/` of your worktree is empty at the start. Each run folder that you make is in your worktree, and the lead keeps a copy of each picture folder.
- `main` moves while you work, because other tasks merge. Do not merge and do not rebase: the runner makes the trial merge.
- Make one commit with your work, only with a CLEAN `pnpm verify`. Change no file outside your worktree.

## Open questions

## Runner report (2026-12-30T08:03:05.211Z)

- Result: DONE
- Reason: merged, verify of the merge CLEAN (CLEAN runs/20261230-050045-verify-490891 (139.5 s, 337.4 CPU s))
- Run folder: runs/task-1160-tests-speed-2/20261230-041132
- Time: 51.5 min. Tokens: 16.78 M.
