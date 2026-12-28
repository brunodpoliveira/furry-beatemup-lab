---
id: 0502-arcade-screens
title: Arcade loop 2 - the cabinet page with a screen for each phase, keys, storage and the fight view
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
depends: []
timeout_min: 120
proof:
  - pnpm verify
  - pnpm exec vitest run tests/shell-arcade.test.ts
  - pnpm fb shots --page arcade.html --shot title 'skip=700&store=0&sound=0'
---

## Goal

The arcade loop shows in the browser. A new page, `arcade.html`, runs the pure cabinet of task 0501 and draws a screen for each phase. A person plays the whole loop with the keyboard: power-on, attract mode, coin, START, the select screen, the score attack, GAME OVER, the name entry and the scores page.

## Acceptance

Start:

- Apply the work of task 0501 first: `pnpm exec git apply /home/pc/MEGA/code/furry-beatemup-lab/runs/task-0501-arcade-cabinet/stack-0501.patch`. If that command is not permitted, stop and report `blocked`. Then run `pnpm exec vitest run tests/arcade-cabinet.test.ts`: it must pass before you write code.
- Read `docs/ARCADE.md` first. It is the contract. Add what this task decides to it, with the word PROPOSED.

The page:

- `arcade.html` at the root of the repo, with a canvas for the fight view and a layer for the screens. `pnpm dev` serves it at `/arcade.html`. The training room at `index.html` does not change.
- `src/shell/arcade/main.ts`: the frame loop with `ticksDue` of `src/shell/loop.ts`, the key events, the cabinet step, the demo pilot, the storage and the test hook.
- `src/shell/arcade/keys.ts` is pure: the key map of the cabinet (the game keys of `KEYMAP` in `src/shell/input.ts`, START on Enter and Digit1, COIN on Digit5, SERVICE on F2), and a function that gives the cabinet input from a set of key codes.
- `src/shell/arcade/screen-model.ts` is pure: for a cabinet state it gives a plain record of what the screen shows (the lines of text, the cursor, the blink state, the rows of the self test, the count). The blink and each motion come from the tick, never from a clock.
- `src/shell/arcade/screens.ts` draws that record with DOM elements and CSS: a 4:3 frame in the middle of the window, capitals, a pixel look. All words come from `content/arcade.json`.
- The logo of the system board is our own: shapes of CSS or inline SVG and the board name. It moves by the tick.
- A screen for each of these: `logo`, `selftest`, `notice`, the attract pages `title`, `demo`, `scores` and `howto`, `select`, `playing`, TIME UP, `gameover`, `initials`. The phase `service` shows a plain list of its rows for now.

The fight view:

- In `demo`, `select` and `playing`, the Three.js view of `src/shell/view.ts` draws the fight state that the cabinet holds. In the other phases the view does not show.
- In `playing`, the feel, the effects and the fight sounds work as in the training room: the page gives them the core events of the cabinet step. The demo has no fight sound.
- The displays of `playing` are new: the score, the seconds left, the best score, and the name of the fighter. The training displays do not show.

Sounds of the cabinet:

- A synth sound for: a coin, START, a cursor move, a take, each of the last 5 counts of the select screen, each of the last 10 seconds of the game, TIME UP, GAME OVER, a letter of the name, an OK row of the self test.
- The code makes each sound, as `src/shell/sound.ts` does. If that module cannot play a new recipe, write a small player in `src/shell/arcade/`.
- The browser blocks sound before the first key press. The page drops the cues before that.

Storage:

- `src/shell/arcade/storage.ts` reads the stored record from `localStorage`, key `fb.arcade.v1`, gives it to the cabinet at the power-on, and writes it on each `data_changed`.

URL options of `arcade.html`:

- `seed=N`, `skip=N` (N ticks with no input before the first frame), `pause=1`, `sound=0`, `volume=N`, `greybox=1`: as on the training page.
- `store=0`: no storage, so each load is a new cabinet. `coin=free|one|two`: the coin mode of this load. `playticks=N`: the length of the score attack, for a test or a shot.

The test hook:

- `window.__fb` has the fields of the training page (`ready`, `tick`, `statuses`, `frameMs`, `sounds`, `errors`), and `phase`, `page`, `credits`, `score` and `trail`.

Tools:

- `pnpm fb shots` and `pnpm fb perf` get the option `--page <file>`. The default is `index.html`, and then nothing changes. With `--page arcade.html` the tools open that page, and `fb shots` takes only the shots that `--shot` names.

Proof:

- At least 30 new tests in `tests/shell-arcade.test.ts`: the key map, the screen record of each phase (lines, blink by tick, cursor, count), the storage with a fake store, the URL options.
- Shots with real key events (`--play`), each with `store=0&sound=0`: logo, self test at its fourth row, notice, title, demo, scores, how to play, select with the cursor on the first fighter and on the third, the game with a score above 0, TIME UP, GAME OVER, the name entry with two letters, the scores page with the new name, the title in the mode `one` with INSERT COIN, and with CREDITS 1.
- Look at each PNG file. The report lists each shot and what it shows. A screen with text outside its frame, or text over text, fails the task.
- `pnpm fb perf --seconds 10 --page arcade.html --query 'skip=700&store=0&sound=0'` is CLEAN, or "not judged" under load with a p95 below 16.7 ms.

## Notes

- `src/shell/main.ts` shows how the training page joins the view, the feel, the effects, the sound, the gamepad and the hook. Use the same modules.
- The waits of `--play` use real time and are not exact. Use `skip=N` to reach a phase at an exact tick, and `playticks=300` for a short game.
- This task has no merge marker. Its branch waits for Bruno in review.
- The arcade work is a stack: this branch holds the work of the arcade tasks before it and its own work. Commit all of it in one commit on the task branch.
- Change no file of `src/core/`, `src/content/`, `src/drivers/`, and no old file of `src/shell/`. Import what you need from them. If you need a change there, write a lead request in the report.
- The game is original (CLAUDE.md, "Originality"). Copy no word, logo, sound or screen of a real arcade machine or of another game. Use no font file and no picture file from the network.
- If a test fails only with "Test timed out" and the load of the PC is high (`cat /proc/loadavg`), it is not a fault of the code. Run verify one more time. Never change a time limit.
- Commit on the task branch only with a CLEAN `pnpm verify`.

## Open questions

## Runner report (2026-12-28T06:30:39.194Z)

- Result: REVIEW (not merged)
- Reason: reviewed. The trial merge with main fd79281 is CLEAN (CLEAN runs/20261228-032837-verify-127701 (121.8 s)). Not merged: the branch task/0502-arcade-screens waits for Bruno (pnpm runner merge 0502-arcade-screens).
- Run folder: runs/task-0502-arcade-screens/20261228-025950
- Time: 30.8 min. Tokens: 6.67 M.

## Lead note (2026-12-28)

- Result: DONE. The work is in `main` since 2026-12-28. The lead merged the stack of task 0619-shell-cues-styles on Bruno's word (`docs/RULINGS.md`, round 9).
- Verify of the merged tree: CLEAN, `runs/20261228-132721-verify-432211`. It is the trial merge of task 0619 with `main` ba72ce7, and `main` did not change before the merge.
