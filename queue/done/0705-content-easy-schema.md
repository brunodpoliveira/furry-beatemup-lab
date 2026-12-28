---
id: 0705-content-easy-schema
title: Hands - the schema of the easy tables
owns:
  - src/content/schema.ts
  - src/content/check.ts
  - tests/helpers/bundle.ts
  - content/rules.json
  - tests/content-easy.test.ts
  - docs/styles/EASY.md
depends: [0700-tests-speed]
merge: authorized
timeout_min: 120
proof:
  - pnpm verify
  - pnpm exec vitest run tests/content-easy.test.ts
  - pnpm fb content-check
---

## Goal

The content schema knows the two `easy` blocks, and the content check proves their rules. `content/rules.json` gets the two chords.

## Acceptance

Start:

- Start from `main`. Apply no patch.
- Read the design text first: `/home/pc/MEGA/code/furry-beatemup-lab/runs/design/hands/HANDS.md`. Its part "Tasks" has this task as `T05`, and the sections before it give each rule and each table.
- For this task only, the lead gives you these lead-only paths: `src/content/schema.ts`, `src/content/check.ts`, `tests/helpers/bundle.ts`.
- The task `0700-tests-speed` is in `main`. Read its newest report: `/home/pc/MEGA/code/furry-beatemup-lab/runs/task-0700-tests-speed/` (the newest folder, `builder-report.md`).

The files of this task: `src/content/schema.ts`, `src/content/check.ts`, `tests/helpers/bundle.ts`, `content/rules.json`, `tests/content-easy.test.ts` (new), `docs/styles/EASY.md` (new).

The acceptance items, from the design text:

1. `pnpm fb content-check` is CLEAN with the content of now, which has no `easy` block in a style.
2. A test content with the table of section 4.4 for the brawler gives no problem.
3. For each rule of section 4.4, a test content with that fault gives one problem. The problem names the rule.
4. `testRules` has the block `easy`, and each old test passes.
5. No golden hash changes.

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
- This is run 2. Run 1 passed its three proof commands and the critic. Then the verify of the trial merge did not start: the free disk was under the limit of 10 GB, and verify printed `REFUSED`. No check found a fault in the work of run 1.
- The work of run 1 is one commit. The lead saved it as a patch: `/home/pc/MEGA/code/furry-beatemup-lab/runs/task-0705-content-easy-schema/run1-7584fd1.patch`. It applies to `main`. Apply it first with `git apply` and that path. If the permission system refuses `git apply`, read the patch and make the same changes with the edit tool. Then compare each of the six files with the patch.
- Read the report of run 1 first: `/home/pc/MEGA/code/furry-beatemup-lab/runs/task-0705-content-easy-schema/20261228-190032/builder-report.md`. Do not design the schema again. Run the proof commands, commit, and write the report with the facts of run 1 and of run 2.
- If `pnpm verify` prints `REFUSED`, the disk or the RAM is under a limit of the PC. Wait 5 minutes and run it again, three times at most. Then report `blocked` with the line that verify printed. Do not change a limit.
- The tasks 0621 and 0625 are in `main`. The note of section 7.1 about a stack is old: start from `main`.

## Open questions

## Runner report (2026-12-28T22:55:52.142Z)

- Result: DONE
- Reason: merged, verify of the merge CLEAN (CLEAN runs/20261228-195233-verify-631576 (197.9 s, 301.3 CPU s))
- Run folder: runs/task-0705-content-easy-schema/20261228-194332
- Time: 12.3 min. Tokens: 2.08 M.
