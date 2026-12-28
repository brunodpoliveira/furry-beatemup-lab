---
id: 0501-arcade-cabinet
title: Arcade loop 1 - the pure cabinet with power-on, attract mode, coin, select, score attack, name entry and service menu
owns:
  - src/arcade/**
  - content/arcade.json
  - tests/arcade*.test.ts
  - docs/ARCADE.md
  - eslint.config.js
  - tests/lint-boundaries.test.ts
depends: []
timeout_min: 120
proof:
  - pnpm verify
  - pnpm exec vitest run tests/arcade-cabinet.test.ts tests/arcade-data.test.ts tests/arcade-pilot.test.ts
---

## Goal

Bruno, 2026-12-28: "next, a full arcade loop: boot sequence, copyuright notice, attract screen, etc." This task builds the loop as a pure state machine with no screen: the cabinet. It runs headless, so tests play the whole loop. A later task draws the screens.

## Acceptance

The design is the contract:

- Read the design of the lead: `/home/pc/MEGA/code/furry-beatemup-lab/runs/design/arcade/ARCADE.md`. Write the same text to `docs/ARCADE.md`. Each phase, time, rule, word and event of it binds this task.
- If the design has a gap, decide in the manner of the design, and add the decision to `docs/ARCADE.md` with the word PROPOSED.

The layer `src/arcade/`:

- `data.ts`: Zod schemas for the data file `content/arcade.json` and for the stored record (version 1). A function checks a raw value and gives the data or the problems.
- `content/arcade.json`: each time, limit, word, coin rule and score rule of the design, the roster of the select screen (fighter ids of `content/fighters.json`: `fox`, `quad`, `slime`, `tentacle`), the fighter id of the opponent (`dummy`), the list of fighters that the demo can use (`fox` for now) and the first score table. No number of the design is a constant in the code.
- `types.ts`: the cabinet state, the cabinet input, the cabinet events and the context.
- `cabinet.ts`: `createCabinet` and `stepCabinet`, as section 12 of the design says. The input of one tick holds the stick, the button mask, START, COIN and SERVICE as held values, and the commands of the demo bot. The cabinet finds a new press itself from the held values of the tick before.
- In `playing`, the cabinet makes the core `input` command of the player from the held values, steps the core, and counts the score from the `hit` events of the player on the opponent.
- In `select`, the cabinet holds a fight state with the fighter under the cursor and steps it with no input, so a view can show the model.
- `pilot.ts`: the demo pilot. It makes a new real-input bot (`makeKeyPlayer` of `src/drivers/keys.ts`) for each `demo_started`, and gives its commands for each demo tick.
- `index.ts` exports the public parts.
- The layer is pure: no DOM, no clock, no storage, no `Math.random`. It imports only `src/core/`, `src/content/` and `src/drivers/`.

Lint:

- `eslint.config.js` gets a block for `src/arcade/**/*.ts` with the same bans as the core for globals, Node modules and `Math.random`, and a ban on imports from the shell, the tools and the tests.
- The core, the content and the drivers never import `arcade`: add it to their banned patterns.
- `tests/lint-boundaries.test.ts` gets a test for each new rule. Change no old rule.

Tests, at least 45 new ones, in `tests/arcade-cabinet.test.ts`, `tests/arcade-data.test.ts` and `tests/arcade-pilot.test.ts`:

- With no input, the trail is: logo, selftest, notice, then the four attract pages in order, then the title page again. Each phase takes its ticks of the data.
- START skips the power-on. Only a power-on shows the notice: one notice for each power-on, also after the service menu.
- Each coin mode: free play starts with no coin, START does nothing with no credit in a paid mode, a coin gives a credit, the first coin of the mode `two` gives a half, the limit of 9, a game costs one credit, and a credit holds the title page.
- The select screen: the cursor moves and goes round the ends, the count, the take, and the take at 0.
- The game: real inputs give real hits, and each hit gives the points of the design. The clock ends the game at its tick. TIME UP shows for its ticks.
- GAME OVER, then the name entry only for a score in the table. The name entry: the letters, one step back, the limit. The table keeps five rows in order.
- The stored record: the cabinet emits it on each change, a new cabinet reads it, and a broken record counts as no record.
- The service menu: each row, the coin mode change, CLEAR DATA only on the second press, EXIT gives a power-on.
- The demo with the pilot: the bot lands a combo of 3 hits or more in the demo time on seed 1. A demo never changes the score, the table or the counts.
- One test plays the whole loop with real inputs only: power-on, a coin in the mode `one`, START, the second fighter, 60 seconds with some hits, GAME OVER, three letters, and the scores page. It checks the trail.
- Two runs with the same inputs give the same state (`stableStringify` of the core). The state holds no float.
- The data file passes its schema, and each fighter id in it exists in `content/fighters.json`.

## Notes

- This task has no merge marker. Its branch waits for Bruno in review.
- Change no file of `src/core/`, `src/content/`, `src/drivers/`, `src/shell/` or `tools/`. If you need a change there, write a lead request in the report.
- The core gives all that the cabinet needs: `createGame`, `step`, `makeContext`, the `hit` event (docs/CONTRACT.md, section 3) and `stableStringify`.
- `tests/helpers/` has helpers that load the real content for a test. Read how `tests/drivers-keys.test.ts` drives the real-input bot.
- Keep the tests fast: the whole of them under 20 seconds. A test that plays 60 seconds of game steps 3600 ticks, which takes under 1 second.
- The game is original (CLAUDE.md, "Originality"). Copy no word, logo or screen of a real arcade machine or of another game.
- If a test fails only with "Test timed out" and the load of the PC is high (`cat /proc/loadavg`), it is not a fault of the code. Run verify one more time. Never change a time limit.
- Commit on the task branch only with a CLEAN `pnpm verify`.

## Open questions

## Runner report (2026-12-28T05:30:09.263Z)

- Result: REVIEW (not merged)
- Reason: reviewed. The trial merge with main d365806 is CLEAN (CLEAN runs/20261228-022819-verify-79362 (109.9 s)). Not merged: the branch task/0501-arcade-cabinet waits for Bruno (pnpm runner merge 0501-arcade-cabinet).
- Run folder: runs/task-0501-arcade-cabinet/20261228-021539
- Time: 14.5 min. Tokens: 2.24 M.

## Lead note (2026-12-28)

- Result: DONE. The work is in `main` since 2026-12-28. The lead merged the stack of task 0619-shell-cues-styles on Bruno's word (`docs/RULINGS.md`, round 9).
- Verify of the merged tree: CLEAN, `runs/20261228-132721-verify-432211`. It is the trial merge of task 0619 with `main` ba72ce7, and `main` did not change before the merge.
