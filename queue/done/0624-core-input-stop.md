---
id: 0624-core-input-stop
title: Roster - a hit stop does not use the life of a press
owns:
  - docs/styles/**
  - docs/GDD.md
  - docs/CONTRACT.md
  - art/species/**
  - content/moves.json
  - content/styles.json
  - content/fighters.json
  - content/rules.json
  - src/content/schema.ts
  - src/content/check.ts
  - src/core/**
  - src/drivers/**
  - src/shell/rig/**
  - src/shell/anim/**
  - src/shell/view.ts
  - src/shell/effects.ts
  - src/shell/hud.ts
  - src/shell/main.ts
  - src/shell/sound.ts
  - src/shell/sound-cues.ts
  - src/shell/feel.ts
  - tests/core*.test.ts
  - tests/content*.test.ts
  - tests/drivers-*.test.ts
  - tests/shell-rig*.test.ts
  - tests/shell-anim*.test.ts
  - tests/shell-skins*.test.ts
  - tests/shell-hud.test.ts
  - tests/shell-sound.test.ts
  - tests/shell-feel.test.ts
  - tests/determinism.test.ts
  - tests/golden/hashes.json
  - tests/helpers/bundle.ts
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
  - pnpm exec vitest run tests/core-input.test.ts tests/core-input-stop.test.ts tests/core-snapshot.test.ts tests/content-shadow.test.ts
  - pnpm fb run training --seeds 1..10
  - pnpm fb run roster --seeds 1..5
  - pnpm fb arcade --seeds 1..5
---

## Goal

A player presses the next button of a chain when the hit lands. Today the core loses that press after a medium or a heavy hit, so the chain stops. The cause: a press gets old while its fighter is in a hit stop, and the fighter cannot use it in that time. After this task, the time of a hit stop or of a freeze does not use the life of an input.

## Acceptance

Start:

- Apply the stack: `pnpm exec git apply /home/pc/MEGA/code/furry-beatemup-lab/runs/task-0623-core-motion-hold/stack-0623-core-motion-hold.patch`. It holds the work of the tasks of this stack before this one.
- Read `inputCommand`, `inputTick`, `stepsDone` and `chargeDone` in `src/core/input.ts`, `step` in `src/core/game.ts`, and `moveSelect` in `src/core/moves.ts`.
- Right after the commit `stack base`, run each golden run and keep its `events.jsonl`. The keys of `tests/golden/hashes.json` name the 24 runs, for example `pnpm fb run roster --seed 2`.

The fault, as the lead proved it on 2026-12-28:

- `step` calls `inputTick` for each fighter on each tick, in a hit stop and in a freeze too. `inputTick` drops each press that is older than `bufferTicks` (6).
- `moveSelect` does not run for a fighter in a hit stop, and for no fighter in a freeze. A hit stop lasts 6, 9, 12, 9 or 16 ticks (light, medium, heavy, special, hyper). A freeze lasts 30 ticks.
- So a press near a hit is lost. The table `/home/pc/MEGA/code/furry-beatemup-lab/runs/design/lead/evidence/input-stop-table-before.txt` shows it for the fox, with the press at each step from 8 before the hit to 14 after it.
- After a light hit, the press must come 1 step or more after the step of the hit. After a medium hit: 4 steps or more. After a heavy hit: 7 steps or more.
- A press before the hit is lost each time, also 1 step before it. Only a press that makes a two-button move with the first button is not lost: that move takes the place of the normal.
- The six buttons of the ground chain, pressed at a fixed rhythm, give all six hits only at 18 ticks or more from press to press.
- The comment in `step` says the intent: "Inputs always count: in a freeze and in hit stop too, so a buffered press is not lost." The GDD says: "A move that is not possible now starts at the first possible tick inside that time."

The rule. It is PROPOSED: Bruno did not confirm it.

- A stop tick of a fighter is a tick in which that fighter is in a hit stop, or the game is in a freeze. These are the ticks in which `step` does not call `moveSelect` for it.
- A stop tick does not count for the life of a press (`bufferTicks`).
- A stop tick does not count for the time from the last step of a motion to now (`motionButtonTicks`).
- The shape of an input keeps real ticks: the time from step to step of a motion (`motionStepTicks`, and `circleStepTicks` for the circle), the hold of a charge (`chargeTicks`), the two taps of a dash (`dashTapTicks`) and the window of a two-button press (`multiPressTicks`).
- On a tick that is not a stop tick, and with no stop tick since the input, each result is the result of today.
- The rule is for each fighter and for each reader of a motion: `stepsDone` and `chargeDone`. `stepsDone` also reads the circle motion since task 0617.

The form. It is PROPOSED too:

- The input of each fighter gets one counter of its stop ticks. Each press and each history sample stores the value of that counter at its tick, next to `tick`. `tick` stays the real tick.
- You can choose another form. The state has integers only, the tests of this task pass, and the exported signature of `motionDone` stays.
- The state version goes up by one. `snapshot` copies each new field.
- The lead tested this form in a scratch folder. Each of the 24 golden runs kept each event, and only the final hash changed. Each behavior test passed. 14 tests that compare the full shape of the state failed, in `tests/core-input.test.ts`, `tests/core-snapshot.test.ts` and `tests/core.test.ts`: give them the new fields.
- With that form, the table is `/home/pc/MEGA/code/furry-beatemup-lab/runs/design/lead/evidence/input-stop-table-after.txt`. The probe that made both tables is `input-stop-probe.test.ts` in the same folder. It is an example, not a file of this task.

Tests with the real content, in the new file `tests/core-input-stop.test.ts`. Each test reads `move_started` events. Take each number from the rules and the move data, not from this text:

1. A chain press after the hit. For one light, one medium and one heavy ground normal with a chain cancel: the next chain button comes N steps after the step of the hit. For each N from 0 to the hit stop of that strength, the next normal starts.
2. A chain press before the hit. For the medium and the heavy normal of test 1: the next chain button comes N steps before the step of the hit. For each N from 1 to `bufferTicks` - 1, the next normal starts.
3. The buffer is not longer. For the heavy normal of test 1: the same press, `bufferTicks` steps before the step of the hit, does not start the next normal.
4. A special cancel. A heavy normal with a special cancel, then a quarter turn forward with a punch, 2 steps for each direction. The button comes N steps after the step of the hit. For each N from 0 to the hit stop, the special starts.
5. The shape keeps real ticks. In a hit stop of 12 ticks or more: down, then down-forward on the first stop tick, then forward with a punch 11 ticks later. No special starts, because the stop ticks between two steps count.
6. A freeze. The second fighter starts a hyper. The first fighter is free and presses a light punch on tick 2 of the freeze, for 3 ticks. Its normal starts on the first tick after the freeze.
7. No stop, no change. With no hit and no freeze, a press that is `bufferTicks` old starts its move, and a press that is one tick older does not.
8. Two runs with the same inputs give the same hash.

Tests of the reader, in `tests/core-input.test.ts`:

9. A motion with its last step 10 ticks before now is done. The same motion with 12 stop ticks after its last step, 22 real ticks before now, is done too. With 11 ticks and no stop tick, it is not done.
10. A charge keeps real ticks: back held for `chargeTicks` real ticks with 12 stop ticks inside the hold, then forward and the button: done.
11. Each old row of the motion table and each old test of the press buffer passes with its old numbers. An old test gets new fields only where it compares the full shape of an input.

Tests of the combos with a press at the hit, in `tests/content-shadow.test.ts`:

12. The combo tests of each style press each button after the hit stop ends (`sim.until(() => sim.f.hitStop === 0, ...)`). So they do not show this fault.
13. Add a second form of combo 1, combo 3, the air route and the full chain of that file. In it, each press comes 0, 1, 2 or 3 ticks after the tick of the hit, in the hit stop. Each one gives the same hits and the same damage as the old form.
14. Keep each old form as it is. Leave combo 2 out of the second form. Its test enters the motion of the hyper right after the button of the needle.
    With that button in the hit stop, the two quarter circles are complete on the first free tick, and the hyper with the heavy punch starts in place of the needle. The lead saw this at 0, 1 and 2 ticks: `/home/pc/MEGA/code/furry-beatemup-lab/runs/design/lead/evidence/combo2-trace.txt`.
    This is the rule and not a fault: the core chooses the move on the first free tick, from the stick history of that tick. Say it in the report, with one test in `tests/core-input-stop.test.ts` that shows it for a quarter circle that the stick completes in the stop after the button.
15. The lead measured this with a changed copy of that file. Before the rule, 29 of 31 such tests fail. With the proposed form, the 27 tests of point 13 pass: `/home/pc/MEGA/code/furry-beatemup-lab/runs/design/lead/evidence/combos-at-hit-before.txt` and `combos-at-hit-after.txt`.

The scenarios:

- Run each golden run again, and compare its `events.jsonl` with the file from the start. Each event except `run_finished` must be the same. If an event changes, find the cause and write it in the report before you go on.
- Then run `pnpm fb hashes --write`. The 24 hashes change because the state has new fields and a new version. Give that reason in the commit message.
- Run `pnpm fb arcade --seeds 1..300`. No run fails.

The docs:

- `docs/GDD.md`, section 4, the row "Input buffer" and the row of the motion window: the new rule in plain words, with the word PROPOSED.
- `docs/CONTRACT.md`: the new fields of the state, and the line about inputs in the step order.
- If `docs/styles/CORE-RULES.md` states the life of a press, correct that line.
- The report has the table of test 1 before and after, and this table: the hits of the six chain buttons of the fox at 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 16, 18, 20 and 24 ticks from press to press.
- The lead measured for that table, before: 2, 3, 3, 4, 4, 4, 4, 5, 5, 5, 5, 5, 6, 6, 6. With the proposed form: 3, 4, 4, 4, 4, 5, 5, 5, 5, 6, 6, 6, 6, 6, 6.

## Notes

- The task of the held first direction passed: `/home/pc/MEGA/code/furry-beatemup-lab/runs/task-0623-core-motion-hold/20261228-110728/builder-report.md`. `stepsDone` now keeps the newest sample of the first step in `hold`. When the stick leaves that place, the tick before is the last tick of the first step.
- That rule is a part of the shape of an input, so it keeps real ticks. `tests/core-motion-hold.test.ts` and the motion table of `tests/core-input.test.ts` must still pass with their numbers.
- That report has one open point: a motion that starts with the stick press that turns the fighter. It is not a part of this task. Do not change how `inputCommand` stores `fwd`.
- The task of the circle motion passed: `/home/pc/MEGA/code/furry-beatemup-lab/runs/task-0617-core-rules-e/20261228-105219/builder-report.md`. `stepsDone` has one time check between two steps and one check of the time from the last step to now. The circle uses both, with `circleStepTicks` between two main directions.
- `tests/core-rules-e.test.ts` has the tests of the circle in a hit stop and in a freeze. They must still pass. If one fails, find the input with a new result, and write it in the report before you change the test.
- The task before this one changed `stepsDone`: the first direction of a motion can be held for any time. Keep that rule and its tests.
- Do not change a value of `content/rules.json`. A longer `bufferTicks` hides the fault for a light hit only, and it makes each press less exact.
- The key driver presses at exact ticks, so the golden runs do not show this fault. Do not change `src/drivers/` in this task.
- A file that writes a history sample or a press by hand needs the new field: `tests/core-input.test.ts`, `tests/core-snapshot.test.ts` and `tests/core.test.ts` do. `pnpm verify` names each other file in its typecheck step. Give each one the field, and change nothing more in it.
- Test 6 needs two fighters that a test controls. `tests/core-rules-c.test.ts` shows how a test gives `input` commands to both places.
- A charge keeps real ticks on purpose. The bruiser holds back with the guard, and each guarded hit gives a stop. Those ticks must count for its charge.
- The display of the inputs in `src/shell/hud.ts` reads `tick` of each sample. It needs no change, because `tick` stays the real tick.
- The content tests of each style (`tests/content-*.test.ts`) must still pass. If one fails, find the input of that test that has a new result, and write it in the report before you change the test.
- The core changes state only through `step` and its command functions, with integers only (CLAUDE.md, rules 3 and 7).
- If the rule of this task cannot work as written, do not guess a new design. Build what is clear, and report the open point with the code place and the cause.
- This task has no merge marker. Its branch waits for Bruno in review.
- The roster work is a stack: this branch holds the work of the roster tasks before it and its own work. Make two commits.
- The stack also holds the cabinet of the arcade tasks 0501 to 0506 (`arcade.html`, `src/arcade/`, `src/shell/arcade/`) and the faster state copy of the lead. Their files are in `owns` for the commit `stack base`.
- If your work breaks a test of the cabinet, repair the cause. Change a file of the cabinet only for that, and say each such change in the report.
- First apply each patch of the part "Start" and commit the result at once, with the subject `stack base`. Change no file before that commit.
- Then do the task, and commit your own work in a second commit.
- For the critic: the diff against main holds the whole stack, and the runner cuts it at 80,000 characters. The work of this task is the last commit. Read it with `git show --stat HEAD` and `git show HEAD -- <path>`.
- The `owns` list is the list of the whole stack. In this task, change only: `src/core/input.ts`, `src/core/moves.ts`, `src/core/game.ts`, `src/core/contracts/types.ts`, `docs/GDD.md`, `docs/CONTRACT.md`, `docs/styles/CORE-RULES.md`, `tests/core-input.test.ts`, `tests/core-input-stop.test.ts`, `tests/core-snapshot.test.ts`, `tests/core.test.ts`, `tests/content-shadow.test.ts`, `tests/determinism.test.ts`, `tests/helpers/bundle.ts`, `tests/golden/hashes.json`. The report names each file that this task changed.
- An old test in a file outside that list can fail because of your change. If the file is in `owns`, repair that test so that it still tests its own rule. Change nothing more in that file, and say the change in the report.
- The game is original (CLAUDE.md, "Originality"). Copy no name, pose, effect or sound of another game.
- A move is data, and each rule is general (CLAUDE.md, rule 8): no move id, style id or fighter id in the code.
- Never weaken an old test. When a new rule changes what an old test sees, set up the old test so that it still tests its own rule, and say each change in the report.
- Keep the tests fast: no new test runs longer than 5 seconds on a PC with a load of 5. A test that runs many seeds or many fighters is one test for each.
- If a test fails only with "Test timed out" and the load of the PC is high (`cat /proc/loadavg`), it is not a fault of the code. Run verify one more time. Never change a time limit.
- Commit on the task branch only with a CLEAN `pnpm verify`.

## Open questions

## Runner report (2026-12-28T14:36:13.542Z)

- Result: REVIEW (not merged)
- Reason: reviewed. The trial merge with main ba72ce7 is CLEAN (CLEAN runs/20261228-113448-verify-374409 (84.6 s)). Not merged: the branch task/0624-core-input-stop waits for Bruno (pnpm runner merge 0624-core-input-stop).
- Run folder: runs/task-0624-core-input-stop/20261228-111945
- Time: 16.5 min. Tokens: 3.83 M.

## Lead note (2026-12-28)

- Result: DONE. The work is in `main` since 2026-12-28. The lead merged the stack of task 0619-shell-cues-styles on Bruno's word (`docs/RULINGS.md`, round 9).
- Verify of the merged tree: CLEAN, `runs/20261228-132721-verify-432211`. It is the trial merge of task 0619 with `main` ba72ce7, and `main` did not change before the merge.
