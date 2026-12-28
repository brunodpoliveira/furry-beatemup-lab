---
id: 0506-arcade-sound-test
title: Arcade loop 6 - the sound test takes its list from the code and shows any number of sounds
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
depends: [0413-core-large-armor]
timeout_min: 120
proof:
  - pnpm verify
  - pnpm exec vitest run tests/arcade-data.test.ts tests/shell-arcade-service.test.ts
  - pnpm fb arcade --seeds 1..20
  - pnpm fb shots --page arcade.html --shot sound-test 'skip=700&store=0&sound=0' --play 'tap:F2 wait:20 tap:KeyS wait:8 tap:KeyS wait:8 tap:KeyS wait:8 tap:KeyU wait:20'
---

## Goal

The sound test of the service menu shows each sound of the game and each sound of the cabinet. Now `content/arcade.json` repeats the names of the game sounds, and a test compares the two lists. So each new sound of the game breaks the cabinet. Task 0413 added the sound `hit-armor`, and that test fails on the `main` of now. After this task, a new sound of the game needs no change of the cabinet, and the page shows any number of sounds.

## Acceptance

Start:

- Apply the stack: `pnpm exec git apply /home/pc/MEGA/code/furry-beatemup-lab/runs/task-0505-arcade-select-grid/stack-0505-arcade-select-grid.patch`. It holds the work of the arcade tasks before this one and the faster state copy of the lead.
- Commit the result at once, with the subject `stack base`. Do not run verify before that commit.
- In the stack base, one test fails: `tests/arcade-data.test.ts`, "has each sound of the game and then each sound of the cabinet in the sound test". This task repairs that fault. Each other test passes there.

The list:

- The list of the sound test is each name of `SOUND_NAMES` (`src/shell/sound-cues.ts`), then each name of the cabinet sounds (`CABINET_SOUNDS`). The code makes the list.
- `content/arcade.json` has no list of sounds, and its schema has no field for one.
- `src/arcade/` stays pure: it imports no file of the shell. The code that makes the arcade context gives the list to the cabinet. The page and the tool `pnpm fb arcade` use the same function for this.
- A test adds a made sound name to the game sounds of a test context. The name shows in the sound test, and the cabinet can play it, with no change of data.
- A test proves that the list of the page of now has each name one time, with the game sounds first.

The page:

- The sound test shows any number of sounds. No text goes over the frame of the panel, and no text goes over other text.
- When one page cannot hold the list, the list has pages, in the manner of the select grid of task 0505. The cursor goes over the pages, and the page number shows, for example `PAGE 1/2`.
- The rows and the columns of a page are data in `content/arcade.json`.
- Tests with lists of 1, 26, 27, 40 and 80 sounds: the cursor reaches each sound, each sound plays, and the two layout rules hold.
- The bot of `pnpm fb arcade` still works in the service menu, if it goes there now.
- `docs/ARCADE.md` gets the new rule of the list and the pages. Each new number is PROPOSED.

Proof:

- A shot of the sound test of now, with 27 sounds. Look at the PNG file. The report says what it shows: each name, the cursor, and no text over the frame.
- A shot with a list of 40 made names, on a temporary page or in a test page, as task 0505 did for the grid. Remove the temporary page before the commit.
- `pnpm fb arcade --seeds 1..20` is CLEAN.

## Notes

- The sound `hit-armor` came with task 0413: a large body takes a light hit or a medium hit with no interrupt.
- A later stack adds more sounds for five new styles. So the count of the game sounds grows again.
- Keep the tests fast: no new test runs longer than 5 seconds on a PC with a load of 5.
- This task has no merge marker. Its branch waits for Bruno in review.
- The arcade work is a stack: this branch holds the work of the arcade tasks before it and its own work. Make two commits.
- First apply the patch of the part "Start" and commit the result at once, with the subject `stack base`. Change no file before that commit.
- The patch of the lead is not work of this task. `src/core/game.ts` and `tests/core-snapshot.test.ts` are in `owns` only for the commit `stack base`. Do not change them in your own commit.
- Then do the task, and commit your own work in a second commit, with a CLEAN `pnpm verify`.
- For the critic: the diff against main holds the whole stack, and the runner cuts it at 80,000 characters. The work of this task is the last commit. Read it with `git show --stat HEAD` and `git show HEAD -- <path>`.
- Change no file of `src/core/`, `src/content/`, `src/drivers/`, and no old file of `src/shell/`. Import what you need from them. If you need a change there, write a lead request in the report.
- `eslint.config.js`, `tools/browser.ts` and `tools/fb.ts` are in `owns` only for the commit `stack base`. Change them in your own commit only if this task cannot work without it, and say why in the report.
- The game is original (CLAUDE.md, "Originality"). Copy no screen, name, effect or sound of another game.
- If a test fails only with "Test timed out" and the load of the PC is high (`cat /proc/loadavg`), it is not a fault of the code. Wait until the load is below 5, then run verify again. Never change a time limit.

## Open questions

## Runner report (2026-12-28T08:53:30.064Z)

- Result: REVIEW (not merged)
- Reason: reviewed. The trial merge with main ba72ce7 is CLEAN (CLEAN runs/20261228-055221-verify-213077 (68.8 s)). Not merged: the branch task/0506-arcade-sound-test waits for Bruno (pnpm runner merge 0506-arcade-sound-test).
- Run folder: runs/task-0506-arcade-sound-test/20261228-054336
- Time: 9.9 min. Tokens: 3.12 M.

## Lead note (2026-12-28)

- Result: DONE. The work is in `main` since 2026-12-28. The lead merged the stack of task 0619-shell-cues-styles on Bruno's word (`docs/RULINGS.md`, round 9).
- Verify of the merged tree: CLEAN, `runs/20261228-132721-verify-432211`. It is the trial merge of task 0619 with `main` ba72ce7, and `main` did not change before the merge.
