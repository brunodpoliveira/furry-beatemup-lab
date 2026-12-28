---
id: 0707-content-easy-tables
title: Hands - the easy table of each of the nine styles
owns:
  - content/styles.json
  - tests/content-easy-tables.test.ts
  - docs/styles/EASY.md
depends: [0705-content-easy-schema]
merge: authorized
timeout_min: 120
proof:
  - pnpm verify
  - pnpm exec vitest run tests/content-easy-tables.test.ts
  - pnpm fb content-check
---

## Goal

Each of the nine styles gets its `easy` table. The tables follow section 4.7, and the content check passes.

## Acceptance

Start:

- Start from `main`. Apply no patch.
- Read the design text first: `/home/pc/MEGA/code/furry-beatemup-lab/runs/design/hands/HANDS.md`. Its part "Tasks" has this task as `T07`, and the sections before it give each rule and each table.
- The task `0705-content-easy-schema` is in `main`. Read its newest report: `/home/pc/MEGA/code/furry-beatemup-lab/runs/task-0705-content-easy-schema/` (the newest folder, `builder-report.md`).

The files of this task: `content/styles.json`, `tests/content-easy-tables.test.ts` (new), `docs/styles/EASY.md`.

The acceptance items, from the design text:

1. `pnpm fb content-check` is CLEAN.
2. Each style has the block. Each special family and each hyper family has an entry.
3. Each ground `auto` list starts with the first normal of the chain and has four entries or more.
4. A test plays each ground `auto` list with the manual inputs of its moves. It starts from a place where the first normal hits.
5. In that test, each move of the list hits the standing dummy, and the entry `jump` starts a jump.
6. The report has the table of each style. It gives the reason for each cell that differs from section 4.7.
7. No golden hash changes.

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
- A later design adds two hypers to each style. Write each table so that a new hyper needs one new line.

## Open questions

## Runner report (2026-12-28T23:21:49.694Z)

- Result: DONE
- Reason: merged, verify of the merge CLEAN (CLEAN runs/20261228-201826-verify-641329 (203.0 s, 304.7 CPU s))
- Run folder: runs/task-0707-content-easy-tables/20261228-195554
- Time: 25.9 min. Tokens: 4.12 M.
