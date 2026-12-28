---
id: 0503-arcade-service
title: Arcade loop 3 - the service menu screens, the tests of input, sound and screen, and the controller buttons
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
  - pnpm exec vitest run tests/shell-arcade.test.ts tests/shell-arcade-service.test.ts
  - pnpm fb shots --page arcade.html --shot service 'skip=700&store=0&sound=0' --play 'tap:F2 wait:20'
---

## Goal

The service menu of the cabinet works on the screen, as on an arcade board: the operator changes the coin mode, reads the bookkeeping, tests the inputs, the sounds and the screen, and clears the data. A controller can also give START and COIN.

## Acceptance

Start:

- Apply the work of tasks 0501 and 0502 first: `pnpm exec git apply /home/pc/MEGA/code/furry-beatemup-lab/runs/task-0502-arcade-screens/stack-0502.patch`. If that command is not permitted, stop and report `blocked`. Then run `pnpm exec vitest run tests/arcade-cabinet.test.ts tests/shell-arcade.test.ts`: it must pass before you write code.
- Read `docs/ARCADE.md` first, section 8. Add what this task decides to it, with the word PROPOSED.

The screens of the service menu (the pure screen record first, then the DOM):

- The top level: the seven rows with a cursor, and a line that says which button does what.
- COIN MODE: the three modes, the mode of now marked. A take changes it and stores it.
- BOOKKEEPING: each count with its name, and the play time as hours, minutes and seconds.
- INPUT TEST: the stick as a cross with the direction of now, each of the eight game buttons, START and COIN, each one lit while it is held. The service button leaves this screen.
- SOUND TEST: the list of the sounds of the game and of the cabinet. An attack button plays the next one and shows its name and its number.
- SCREEN TEST: eight colour bars, a grid of lines to the edges of the 4:3 frame, and the size of the frame in pixels.
- CLEAR DATA: the first press asks ARE YOU SURE. The second press clears, and shows DONE.
- EXIT: a new power-on.

The controller:

- START is button 9 and COIN is button 8 of the standard mapping. `src/shell/gamepad.ts` gives the game buttons only, so read these two buttons in `src/shell/arcade/`.
- A controller press also wakes the sound.

The how to play page:

- It shows the stick and the eight game buttons as shapes with the key name of each, and the three lines of the design. With a controller connected, it shows the controller names.

Proof:

- At least 25 new tests in `tests/shell-arcade-service.test.ts`: the screen record of each row, the input test with held inputs, the sound test order, CLEAR DATA with one press and with two, the controller buttons from a plain record.
- Shots with real key events, each with `store=0&sound=0`: the top level, each of the six rows after a take, CLEAR DATA after the first press, the how to play page. Look at each PNG file. The report lists each shot and what it shows.
- The sound test plays through the real sound module: the hook count `sounds` goes up by one for each press in a shot run with `sound=1`.

## Notes

- Task 0502 shows the service menu as a plain list, and its pages show only their name. This task gives each of them its screen.
- The demo of the attract mode uses only the fox. The quadruped and the slime have moves now: add `quad` and `slime` to the demo fighters of `content/arcade.json`, each with a list of seeds where the bot lands a combo of 3 hits or more. If the bot cannot play one of them yet, leave it out and say so in the report.
- The cabinet of task 0501 has the logic of the service menu. If a rule of it is wrong or missing, fix it in `src/arcade/` with a test, and say so in the report.
- This task has no merge marker. Its branch waits for Bruno in review.
- The arcade work is a stack: this branch holds the work of the arcade tasks before it and its own work. Commit all of it in one commit on the task branch.
- Change no file of `src/core/`, `src/content/`, `src/drivers/`, and no old file of `src/shell/`. Import what you need from them. If you need a change there, write a lead request in the report.
- The game is original (CLAUDE.md, "Originality"). Copy no word, logo, sound or screen of a real arcade machine or of another game. Use no font file and no picture file from the network.
- If a test fails only with "Test timed out" and the load of the PC is high (`cat /proc/loadavg`), it is not a fault of the code. Run verify one more time. Never change a time limit.
- Commit on the task branch only with a CLEAN `pnpm verify`.

## Open questions

## Runner report (2026-12-28T06:57:59.143Z)

- Result: REVIEW (not merged)
- Reason: reviewed. The trial merge with main f8d6166 is CLEAN (CLEAN runs/20261228-035602-verify-144946 (116.5 s)). Not merged: the branch task/0503-arcade-service waits for Bruno (pnpm runner merge 0503-arcade-service).
- Run folder: runs/task-0503-arcade-service/20261228-033143
- Time: 26.3 min. Tokens: 5.60 M.

## Lead note (2026-12-28)

- Result: DONE. The work is in `main` since 2026-12-28. The lead merged the stack of task 0619-shell-cues-styles on Bruno's word (`docs/RULINGS.md`, round 9).
- Verify of the merged tree: CLEAN, `runs/20261228-132721-verify-432211`. It is the trial merge of task 0619 with `main` ba72ce7, and `main` did not change before the merge.
