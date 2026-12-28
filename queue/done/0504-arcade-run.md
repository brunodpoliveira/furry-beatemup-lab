---
id: 0504-arcade-run
title: Arcade loop 4 - the headless run of the whole loop with a bot player, a run folder and a seed sweep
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
depends: []
timeout_min: 120
proof:
  - pnpm verify
  - pnpm exec vitest run tests/arcade-run.test.ts tests/tools-arcade.test.ts
  - pnpm fb arcade --seeds 1..20
  - pnpm fb arcade --seed 3 --coin two --fighter quad
---

## Goal

The whole arcade loop runs headless with a bot in the seat of the player, and each run leaves a run folder. A seed sweep then finds a crash, a stuck phase or a wrong order of the loop with no browser. This is the evidence rule of CLAUDE.md for the cabinet.

## Acceptance

Start:

- Apply the stack: `pnpm exec git apply /home/pc/MEGA/code/furry-beatemup-lab/runs/task-0503-arcade-service/stack-0503-arcade-service.patch`. It holds the work of the tasks of this stack before this one.
- Read `docs/ARCADE.md` first. Add what this task decides to it, with the word PROPOSED.

The bot player, in `src/arcade/`:

- A pure player that sits at the cabinet as a person does. It gives only held inputs: the stick, the buttons, START and COIN. It never writes the cabinet state.
- Its script for one run: wait some ticks of the power-on (the seed decides how many, and if it skips with START), put coins in when the coin mode needs them, press START, move the cursor to its fighter, take it, play the game, then enter three letters if the cabinet asks.
- In the game it plays with the real-input bot of `src/drivers/keys.ts` (`makeKeyPlayer`): the key codes of each `KeyFrame` become the held inputs of the cabinet.
- The seed changes the waits, the fighter (when the caller names none) and the letters.

The run, in `src/arcade/`:

- A pure function runs the cabinet with the bot player and the demo pilot for a number of loops (default: 2 games), with a tick limit. It gives the final state, the trail, the cabinet events with their ticks, the inputs and a hash of the final state.
- The checks of a run, as a list of problems: the order of the trail is legal by the table of section 3 of the design. No phase lasts longer than its limit. Each game ends with `game_finished`. The score is above 0 for a fighter that has moves. The table has the name of the bot when the score was in the table. The bookkeeping counts match the events. The credits are never below 0 and never above the limit.
- A replay of the stored inputs gives the same hash.

The tool:

- `pnpm fb arcade [--seed N | --seeds A..B] [--coin free|one|two] [--fighter <id>] [--games N]` in `tools/fb.ts`, with its code in the new file `tools/arcade.ts`.
- Each run writes a run folder as `fb run` does: `summary.json` with `"clean"`, the problems, the hash, the trail and the counts, and an event log. A sweep writes one folder with a row for each seed. `pnpm fb triage <folder>` reads it.
- The help text of `fb` names the command.

Proof:

- At least 25 new tests in `tests/arcade-run.test.ts` and `tests/tools-arcade.test.ts`: the bot script in each coin mode, each check with a broken input that makes it fail, the replay, two runs with the same seed, and the run folder.
- `pnpm fb arcade --seeds 1..20` is CLEAN. `pnpm fb arcade --seed 3 --coin two --fighter quad` is CLEAN. The report gives the run folders, the scores of the 20 seeds and the time of the sweep.
- If the sweep finds a fault of the cabinet, fix it in `src/arcade/` with a test, and say so in the report.

## Notes

- `tools/fb.ts` shows how `fb run` makes a run folder and a sweep. Use the same helpers of `tools/lib/`. Change no other command.
- Keep the sweep fast: 20 seeds in under 60 seconds on an idle PC.
- A fighter with no real-input bot yet can end a game with a low score. Then the check wants only a score of 0 or more for it. Say which fighters these are in the report.
- Task 0503 changed the demo data: each fighter of the demo has its own list of seeds. It also made `fb shots` write the number of sounds of each shot to `summary.json`.
- Keep the tests fast: no new test runs longer than 5 seconds on a PC with a load of 5. A test that runs many seeds is one test for each seed.
- A verify of task 0503 was DIRTY one time, because the unit tests ran longer than 180 seconds with a load of 12 on 4 cores. If that happens, wait until the load is below 5, then run verify again.
- This task has no merge marker. Its branch waits for Bruno in review.
- The arcade work is a stack: this branch holds the work of the arcade tasks before it and its own work. Commit all of it in one commit on the task branch.
- Change no file of `src/core/`, `src/content/`, `src/drivers/`, and no old file of `src/shell/`. Import what you need from them. If you need a change there, write a lead request in the report.
- If a test fails only with "Test timed out" and the load of the PC is high (`cat /proc/loadavg`), it is not a fault of the code. Run verify one more time. Never change a time limit.
- Commit on the task branch only with a CLEAN `pnpm verify`.

## Open questions

## Runner report (2026-12-28T07:28:25.364Z)

- Result: REVIEW (not merged)
- Reason: reviewed. The trial merge with main c89f033 is CLEAN (CLEAN runs/20261228-042632-verify-168210 (112.9 s)). Not merged: the branch task/0504-arcade-run waits for Bruno (pnpm runner merge 0504-arcade-run).
- Run folder: runs/task-0504-arcade-run/20261228-040007
- Time: 28.3 min. Tokens: 4.85 M.

## Lead note (2026-12-28)

- Result: DONE. The work is in `main` since 2026-12-28. The lead merged the stack of task 0619-shell-cues-styles on Bruno's word (`docs/RULINGS.md`, round 9).
- Verify of the merged tree: CLEAN, `runs/20261228-132721-verify-432211`. It is the trial merge of task 0619 with `main` ba72ce7, and `main` did not change before the merge.
