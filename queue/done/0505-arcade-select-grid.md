---
id: 0505-arcade-select-grid
title: Arcade loop 5 - a select screen for a roster of any size, with a grid and a roster that comes from the content
owns:
  - src/arcade/**
  - content/arcade.json
  - tests/arcade*.test.ts
  - docs/ARCADE.md
  - eslint.config.js
  - tests/lint-boundaries.test.ts
  - arcade.html
  - src/shell/arcade/**
  - tests/shell-arcade*.test.ts
  - tools/browser.ts
  - tools/fb.ts
  - tools/arcade.ts
  - tests/tools-arcade.test.ts
  - src/core/game.ts
  - tests/core-snapshot.test.ts
depends: []
timeout_min: 120
proof:
  - pnpm verify
  - pnpm exec vitest run tests/arcade-select.test.ts tests/shell-arcade-select.test.ts
  - pnpm fb arcade --seeds 1..20
  - pnpm fb shots --page arcade.html --shot select 'skip=700&store=0&sound=0' --play 'tap:Enter wait:40 tap:KeyD wait:20 tap:KeyS wait:20'
---

## Goal

The select screen of the cabinet shows each fighter of the game, also when the game has 17 fighters or 40. Now it shows four names in one row, and the list of the fighters is a list in `content/arcade.json`. Other tasks add 13 fighters to the content tonight. After this task, a new fighter of the content shows on the select screen with no change of the arcade data.

## Acceptance

Start:

- Apply the stack: `pnpm exec git apply /home/pc/MEGA/code/furry-beatemup-lab/runs/task-0504-arcade-run/stack-0504-arcade-run.patch`. It holds the work of the tasks of this stack before this one.
- Apply the patch of the lead: `pnpm exec git apply /home/pc/MEGA/code/furry-beatemup-lab/runs/design/lead/fast-copy.patch`. It makes the state copy of `step` faster (`snapshot` in `src/core/game.ts`), and it adds `tests/core-snapshot.test.ts`. If this patch does not apply, go on without it and say so in the report.
- Read `docs/ARCADE.md` first. Add what this task decides to it, with the word PROPOSED.

The roster of the cabinet, in `src/arcade/`:

- The roster comes from the content: each fighter that has a style with moves, in the order of `content/fighters.json`.
- `content/arcade.json` has a list of hidden fighter ids in place of the roster list. A hidden fighter is not on the select screen. The training dummy is hidden.
- A test proves it with a made content: a new fighter with moves shows, a fighter with no moves does not, a hidden fighter does not.
- The demo of the attract mode keeps its own data (the fighters with seeds). It does not change.

The grid, in the pure code:

- The select screen has a grid of cells. Each cell has the name of one fighter. The number of columns and rows of a page is data in `content/arcade.json`.
- The stick moves the cursor in two directions: left and right in a row, up and down in a column. The cursor goes round the ends.
- A roster with more cells than a page has pages. The cursor that leaves a page at its edge goes to the next page. The screen shows the page number when there is more than one page.
- The last row of a roster can be short. The cursor never stops on an empty cell.
- The view shows the fighter under the cursor, as now. The screen also shows the name of that fighter in large letters, and the name of its style.
- A name that is longer than its cell shows cut. No text is over other text, and no text is out of the picture.
- The count is data, as now. PROPOSED: 20 counts for a roster of 8 fighters or fewer, and 30 counts for a larger roster.
- The cabinet events stay: `cursor_moved` has the index of the fighter in the roster.

The bot player of task 0504:

- The bot moves the cursor to its fighter on the grid with real stick inputs, also on a second page. It takes the short way round an end when that is shorter.

Proof:

- At least 30 new tests in `tests/arcade-select.test.ts` and `tests/shell-arcade-select.test.ts`.
- The pure tests use made rosters of 1, 4, 5, 17 and 40 fighters. For each one: each fighter is reachable, each move of the cursor ends on a fighter, the pages are right, and the screen record has no text over text and no text out of the picture.
- The bot test: for a roster of 17 and of 40, the bot takes each fighter that the caller names.
- `pnpm fb arcade --seeds 1..20` is CLEAN.
- Shots of `arcade.html` with real keys: the select screen at the start, after a move right and down, and after the take. Look at each PNG file. The report lists each shot and what it shows.

## Notes

- The roster of `main` has four fighters with moves now. So the page shows one short page. The made rosters in the tests prove the large sizes.
- Another stack adds a model for each species, and it loads a model only when a fighter needs it. This task changes no model code. The view of the select screen shows what the page has for the fighter under the cursor.
- Keep the tests fast: no new test runs longer than 5 seconds on a PC with a load of 5.
- This task has no merge marker. Its branch waits for Bruno in review.
- The arcade work is a stack: this branch holds the work of the arcade tasks before it and its own work. Make two commits.
- First apply the two patches of the part "Start" and commit the result at once, with the subject `stack base`. Change no file before that commit.
- The patch of the lead is not work of this task. `src/core/game.ts` and `tests/core-snapshot.test.ts` are in `owns` only for the commit `stack base`. Do not change them in your own commit.
- With the patch of the lead, a run of the cabinet is much faster: the state copy was most of the time of `pnpm fb arcade` (report of task 0504). Each golden hash stays the same.
- Then do the task, and commit your own work in a second commit.
- For the critic: the diff against main holds the whole stack, and the runner cuts it at 80,000 characters. The work of this task is the last commit. Read it with `git show --stat HEAD` and `git show HEAD -- <path>`.
- Change no file of `src/core/`, `src/content/`, `src/drivers/`, and no old file of `src/shell/`. Import what you need from them. If you need a change there, write a lead request in the report.
- The game is original (CLAUDE.md, "Originality"). Copy no screen, name, effect or sound of another game.
- If a test fails only with "Test timed out" and the load of the PC is high (`cat /proc/loadavg`), it is not a fault of the code. Wait until the load is below 5, then run verify again. Never change a time limit.
- Commit on the task branch only with a CLEAN `pnpm verify`.

## Open questions

## Runner report (2026-12-28T08:14:49.176Z)

- Result: REVIEW (not merged)
- Reason: reviewed. The trial merge with main 65c3766 is CLEAN (CLEAN runs/20261228-051337-verify-195375 (71.8 s)). Not merged: the branch task/0505-arcade-select-grid waits for Bruno (pnpm runner merge 0505-arcade-select-grid).
- Run folder: runs/task-0505-arcade-select-grid/20261228-045715
- Time: 17.6 min. Tokens: 4.07 M.

## Lead note (2026-12-28)

- Result: DONE. The work is in `main` since 2026-12-28. The lead merged the stack of task 0619-shell-cues-styles on Bruno's word (`docs/RULINGS.md`, round 9).
- Verify of the merged tree: CLEAN, `runs/20261228-132721-verify-432211`. It is the trial merge of task 0619 with `main` ba72ce7, and `main` did not change before the merge.
