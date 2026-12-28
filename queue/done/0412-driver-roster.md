---
id: 0412-driver-roster
title: Body plans 12 - the bots play each fighter, and each move of each style hits
owns:
  - src/drivers/**
  - tests/drivers-*.test.ts
  - tests/determinism.test.ts
  - tests/golden/hashes.json
  - src/shell/main.ts
  - docs/GDD.md
depends: [0411-shell-poses-tendril]
timeout_min: 120
merge: authorized
proof:
  - pnpm verify
  - pnpm fb run training-keys --seeds 1..20
  - pnpm fb run training-keys-quad --seeds 1..20
  - pnpm fb run training-keys-slime --seeds 1..20
  - pnpm fb run training-keys-tentacle --seeds 1..20
  - pnpm fb shots
---

## Goal

A bot proves that a person can do each move of each new fighter. The real-input driver plays the training script for the quadruped, the slime and the tentacle creature, as it does for the fox.

## Acceptance

- The real-input driver builds its script from the data of the style of the player: it reads the moves, the inputs and the cancels from the content. It has no list of move ids.
- A scenario for each new fighter: `training-keys-quad`, `training-keys-slime` and `training-keys-tentacle`. The check of each is the check of `training-keys`: no stuck state on 20 seeds, each move of the style hits or grabs at least one time, and each measured startup, active and recovery count is equal to its data.
- Each scenario also asks for the signature of its style: the pounce pin with its hold hits, the devour with the hide flag and the spit, and the grab at range with each of its three ends.
- Each scenario asks for one ground chain into a special into the hyper, and one air combo with the follow jump and a spike, when the data of the style makes them possible. If the data does not, report the move, the frame numbers and the cause as an open point. Do not weaken the check.
- `bot=1` in the page plays the script of the fighter of `p1`.
- If a move is not possible with human limits, do not change the content. Report the move, the frame numbers and the cause for the designer.
- Such a move must not make this task stop. Give the scenario a list of the moves that cannot hit, as data, with the cause of each one. For a move in that list, the check asks that it does not hit. So a later change of the content makes the check fail, and the entry goes away. The report names each entry.
- Do the same for a chain, an air combo or a signature end that the data does not permit: an entry with its cause, a check that it does not come, and a line in the report.
- Shots with the bot at exact ticks: 4 for each new fighter, at ticks where its signature and its hyper show. Find the ticks from the events of a run. Look at each PNG file. The report lists each shot and what it shows.
- The golden hashes of the new scenarios are in `tests/golden/hashes.json`, with the reason in the commit message.
- The tests stay fast, because a slow test fails on a PC with a high load:
  - `tests/determinism.test.ts`: task 0408 made the golden hash test one test for each scenario and seed. Keep it so, and make sure that each new scenario is in it.
  - No new test runs longer than 5 seconds on a PC with a load of 5. A test that runs many seeds is one test for each seed, or one test for each fighter.
  - `tests/drivers-roster.test.ts` took 16.4 s and `tests/drivers-keys.test.ts` took 12.4 s on that day. Do not make them longer. If you add runs to them, make each run a test of its own.
- The time of verify is the largest risk of this task. Its budget is 120 seconds. The last tasks measured 109.7 s to 129.9 s, and task 0411 failed one time because of it. This task adds three scenarios.
  - Measure the unit test step before your work and after it (`pnpm exec vitest run`, with the load of the PC in the report).
  - Goal: the unit test step is not slower after your work than before it.
  - Get there with no loss of a check. Run a scenario and a seed one time in a test file, and let each test of that file read the result. Check a golden hash in the test file that already runs that scenario and that seed. Do not run the same scenario and seed in two test files.
  - Never remove a check, a seed or a scenario to get the time. Never change a time limit or a budget.
  - If you cannot reach the goal, do not stop for it. Give the time of each driver test file and of `tests/determinism.test.ts` in the report, before and after.

## Notes

- Bruno decided on 2026-12-27 (docs/RULINGS.md, round 7): the quadruped, the slime and the tentacle creature are playable fighters with full movesets of about 30 moves. The signature rules of this version are the slime devour, the tentacle grab at range and the feral quadruped. The slime mass rule comes later.
- The game is original (CLAUDE.md, "Originality"). Copy no name, pose, effect or sound of another game.
- A move is data, and each rule is general (CLAUDE.md, rule 8): no move id, style id or fighter id in the code.
- Never weaken an old test. When a new rule changes what an old test sees, set up the old test so that it still tests its own rule, and say each change in the report.
- Commit on the task branch only with a CLEAN `pnpm verify`.

## Open questions

## Runner report (2026-12-28T08:10:14.772Z)

- Result: DONE
- Reason: merged, verify of the merge CLEAN (CLEAN runs/20261228-050759-verify-191925 (134.7 s))
- Run folder: runs/task-0412-driver-roster/20261228-043724
- Time: 32.8 min. Tokens: 8.37 M.
