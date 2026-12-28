---
id: 0625-core-turn-forward
title: Roster - a stick press that turns the fighter reads as forward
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
  - tools/content.ts
  - vite.config.ts
depends: []
timeout_min: 120
proof:
  - pnpm verify
  - pnpm exec vitest run tests/core-turn-forward.test.ts tests/core-input.test.ts tests/core-motion-hold.test.ts tests/core-rules-e.test.ts
  - pnpm fb run training --seeds 1..10
  - pnpm fb run roster --seeds 1..5
  - pnpm fb arcade --seeds 1..5
---

## Goal

A player turns the fighter with the stick and does a motion to the new side. Today the core loses that motion, because the stick press that made the turn reads as back. After this task, that press reads as forward.

## Acceptance

Start:

This is run 2. Run 1 built the whole task in commit `f02db07`, and its last `pnpm verify` was CLEAN. Then the runner stopped the task for one reason: the list `owns` of this file did not name two files of the stack patch (`tools/content.ts` and `vite.config.ts`). That was a fault of the task file. The list names them now. No check of the work failed.

1. Apply the stack patch of the next line and commit it at once with the subject `stack base`.
2. Apply the work of run 1: `pnpm exec git apply /home/pc/MEGA/code/furry-beatemup-lab/runs/task-0625-core-turn-forward/own-run1.patch`. If that command is not permitted, read the patch and write each file.
3. Read the report of run 1: `/home/pc/MEGA/code/furry-beatemup-lab/runs/task-0625-core-turn-forward/20261228-153537/builder-report.md`.
4. Do the first lead request of run 1. For this task only, the lead gives you this lead-only path: `src/core/contracts/types.ts`. In the comment of `InputSample`, add that `fwd` becomes 1 when the stick of that sample turns the fighter. Change no code line there.
5. Change nothing more of the work of run 1. Do not build a part again. Do not repeat the golden runs of before and the cabinet runs with 300 seeds: the report of run 1 has their results.
6. Run each proof command. Then commit, and write the report from the facts of run 1 and of this run. Repeat the tables, the lists and the part OPEN of run 1.

The parts below describe the work of run 1. Use them to check it, not to build it again.

- Apply the stack: `pnpm exec git apply /home/pc/MEGA/code/furry-beatemup-lab/runs/task-0621-lead-cleanup/stack-0621-lead-cleanup.patch`. It holds the work of the cleanup task 0621, which waits for Bruno. The other roster tasks are in `main`.
- Read `inputCommand` and `motionDone` in `src/core/input.ts`, `freeTick`, `turn` and `doubleTap` in `src/core/movement.ts`, and the part "Facing" of `docs/GDD.md`, section 5.
- Right after the commit `stack base`, run each golden run and keep its `events.jsonl`. The keys of `tests/golden/hashes.json` name the runs, for example `pnpm fb run roster --seed 2`.

The fault, as the lead proved it on 2026-12-28:

- Real keys on the game page, with `p1=fox`. The fox looks to the right. Left held for 30 ticks, then down, then down-left with HP: the fox did `sky-upper` to the left, not `rising-fang-h`. A hold of 3 ticks gave the same.
- Down, then down-left, then left with LP: the fox did `jab`, not `fox-fire-l`.
- A jump over the dummy, then left for 8 ticks, then down, then down-left with HP: `sky-upper`, not `rising-fang-h`.
- With a tap of left first, a rest of 3 ticks and then the same keys, the special came each time.
- The table is `/home/pc/MEGA/code/furry-beatemup-lab/runs/design/lead/evidence/turn-table.txt`. It names the two picture folders.
- The cause: `inputCommand` stores `fwd` of a sample from the facing of that moment. `turn` then changes the facing. So the stick press that turned the fighter stays a press of back, and the fighter walks forward with it.
- The builder of task 0623 found the same cause with a probe: `/home/pc/MEGA/code/furry-beatemup-lab/runs/task-0623-core-motion-hold/20261228-110728/builder-report.md`, part OPEN.

The rule. It is PROPOSED: Bruno did not confirm it.

- When the stick turns a fighter, the newest sample of its input history reads as forward from that tick: its `fwd` becomes 1. That sample holds the stick that made the turn.
- Each older sample keeps its `fwd`.
- A turn that the stick did not make changes no sample: a warp with `turn`, and the reset of the training room.
- With GRD held, the fighter does not turn. So each result with GRD is the result of today.
- The step order stays. The core chooses a move before it turns the fighter. So a button on the tick of the turn press still reads the old facing.
- The two taps of a dash go to the same side. A tap to one side and then a tap to the other side start no dash. Without this line, the new rule makes two forward taps from a fast turn to the left and to the right.
- The task adds no field of the game state, no rule value and no event.

The lead tested the rule in a scratch folder, on the stack of the effects task. The test version is `/home/pc/MEGA/code/furry-beatemup-lab/runs/design/lead/proto-turn2.py`. It is an example and not a file of this task. Two lines in `turn` set `fwd` of the newest sample to 1, and one line in `doubleTap` compares `x` of the two taps.

- An older form had only the two lines in `turn`. With it, each of the three fault inputs gave the special, and the three other inputs of the table kept their result.
- A probe of 24 pairs of taps showed one change. Two taps to the side behind the fighter give a turn and a dash, when the second press comes at most `dashTapTicks` after the first. Today they give a turn and no dash. Each other pair keeps its result, on both sides. The last block of the table of the lead has each row.
- Each of the 39 golden runs kept each event. Only the final hash of 12 runs changed. The table names them.
- Of the 4,407 unit tests, 4,395 passed. The 12 others compare those 12 hashes with `tests/golden/hashes.json`: 9 in `tests/determinism.test.ts`, 1 in `tests/drivers-keys.test.ts` and 2 in `tests/drivers-training.test.ts`. So `pnpm fb hashes --write` repairs them, and no test file changes for them.
- `pnpm fb arcade --seeds 1..300` was CLEAN on `main` of 2026-12-28 with the test version: no run failed, and 59 seeds gave a new result. In the first 60 seeds, those are 23, 24, 33, 35, 38, 49, 54 and 57.
- In seed 23 with `--games 1`, the bot inputs are the same up to tick 3842. At tick 3831 the bot taps right for 3 ticks. At tick 3842 it holds right again, 11 ticks after the first press.
- Today the bot holds that walk for 25 ticks. With the rule it holds for 11 ticks. The probe shows the cause: after a turn, this pair of presses is a dash.

Tests with the real content, in the new file `tests/core-turn-forward.test.ts`. Each test reads `move_started`, `facing_changed` and `dash_started` events. Take each number from the rules and the move data:

1. For each style with a `rise` special on the ground: the fighter looks to the right. Left held for 30 ticks, then down, then down-left with the button. The rise special starts, and the fighter looks to the left.
2. The same with a hold of 2 ticks. The same with the two sides changed: the fighter looks to the left, and the stick goes to the right.
3. For each style with a `qcf` special on the ground: down, then down-left, then left with the button. That special starts, and the fighter looks to the left.
4. Left held for 30 ticks, then the button of a command normal with `forward`: that command normal starts, as today.
5. Two taps to the left inside `dashTapTicks`, from a fighter that looks to the right: the fighter turns on the first tap, and a dash with `back: false` starts on the second tap.
6. A tap to the left and then a tap to the right inside `dashTapTicks`: the fighter turns two times, and no dash starts.
7. With GRD held, the inputs of the tests 1, 3 and 5 give the result of today: no `facing_changed`, and no special of the other side.
8. A fighter in the recovery of a move puts the stick to the other side. It turns on its first free tick, and the newest sample reads as forward from that tick. Then down and down-forward with the button give the rise special.
9. A warp with `turn` changes no `fwd` of the history. Use a style that has such a move.
10. The charge motion keeps its result: back held with GRD for `chargeTicks`, then forward with the button.
11. Two runs with the same inputs give the same hash.

Old tests:

- An old test can compare `fwd` of a sample after a turn, or it can count on no dash after a turn. Change only what the new rule changes in it, and list each such test in the report.
- `tests/core-motion-hold.test.ts`, `tests/core-rules-e.test.ts` and the motion table of `tests/core-input.test.ts` must still pass with their numbers.

The scenarios:

- Run each golden run again, and compare its `events.jsonl` with the file from the start. Each event except `run_finished` must be the same. If an event changes, find the cause and write it in the report before you go on.
- Then run `pnpm fb hashes --write`. Give the reason in the commit message: `fwd` of some samples is new, and no field is new.
- Run `pnpm fb arcade --seeds 1..300`. No run fails. The report gives the count of seeds with a new result, if the tool shows it.

The docs:

- `docs/GDD.md`, section 5, the part "Facing": the new rule in plain words, with the word PROPOSED. The row "Dash" gets the line about the same side, if it is necessary there.
- If `docs/CONTRACT.md` or `docs/styles/CORE-RULES.md` states the old rule, correct that line.
- One more line of `docs/styles/CORE-RULES.md` is old, in the part of the circle motion: "`content/rules.json` does not have the value yet, because task 0617 did not own that file. The schema gives 12 until then." Task 0621 put the value into `content/rules.json`. Remove that line. It is a request of the builder of task 0621.
- The report has a table of the inputs with a new result. It has the rows of the table of the lead or more.

## Notes

- With the test version of the lead, each golden run keeps each event. So the bots of the scenarios do not show this fault today.
- A bot of the cabinet can tap to turn and then walk to the same side inside `dashTapTicks`. With the rule that input is a dash, as it is for a player. This is correct. Do not change `src/drivers/` in this task.
- If a cabinet run fails with the rule, write its seed, the tick and the cause in the report. Change no driver and no limit for it.
- Today a dash with no GRD needs two forward taps, and a back dash needs GRD (`freeTick`). `turn` runs before the dash check on the same tick.
- The lead took three key pictures on the stack, with the fox that looks to the right (`/home/pc/MEGA/code/furry-beatemup-lab/runs/20261228-120521-shots-390976`). A tap of left and a tap of right: no dash. Two taps of left: a turn and no dash. Two taps of right: a dash.
- With the new rule, a tap of right and then a tap of left make two forward taps, and the dash check passes on the tick of the turn. The line about the same side stops that dash. The tests 5 and 6 cover these inputs.
- One limit stays, and it is not a part of this task: a button in the recovery of a move, with the stick to the other side, gives a move to the old side. The core chooses the move before it turns the fighter. Say it in the report as an open point, and do not change the step order.
- The old rule is the result of a clear choice. The GDD says: "A motion input reads forward and back from the facing at the moment of each stick change." This task changes it for one sample only: the one that turns the fighter.
- The tasks 0623 and 0624 changed `src/core/input.ts` before this task. Keep their rules and their tests.
- Since task 0624, each sample of the history has the field `stopTicks`, and the state version is 10. A new `fwd` of a sample changes no other field of it. The report of that task: `/home/pc/MEGA/code/furry-beatemup-lab/runs/task-0624-core-input-stop/20261228-111945/builder-report.md`.
- A fighter in a hit stop does not turn. Its turn comes on its first free tick, as test 8 says for a recovery.
- The content tests of each style (`tests/content-*.test.ts`) must still pass. If one fails, find the input of that test that has a new result, and write it in the report before you change the test.
- The core changes state only through `step` and its command functions, with integers only (CLAUDE.md, rules 3 and 7).
- If the rule of this task cannot work as written, do not guess a new design. Build what is clear, and report the open point with the code place and the cause.
- This task has no merge marker. Its branch waits for Bruno in review.
- The cabinet and the roster tasks 1 to 23 are in `main` since 2026-12-28. This task builds on the cleanup task 0621, which waits for Bruno. The patch of the part "Start" holds only the work of that task. Make two commits.
- If your work breaks a test of the cabinet, repair the cause. Change a file of the cabinet only for that, and say each such change in the report.
- First apply each patch of the part "Start" and commit the result at once, with the subject `stack base`. Change no file before that commit.
- If verify is DIRTY only for its time (the 120 s budget, or a step that it killed after 180 s), the load of the PC is the cause. Wait 2 minutes and run verify one more time. Write each time and its load in the report. Never change a limit.
- Then do the task, and commit your own work in a second commit.
- For the critic: the diff against main holds the work of task 0621 and the work of this task. The work of this task is the last commit. Read it with `git show --stat HEAD` and `git show HEAD -- <path>`.
- The `owns` list is wider than this task. In this task, change only: `src/core/movement.ts`, `src/core/input.ts`, `docs/GDD.md`, `docs/CONTRACT.md`, `docs/styles/CORE-RULES.md`, `tests/core-turn-forward.test.ts`, `tests/determinism.test.ts`, `tests/golden/hashes.json`. The report names each file that this task changed.
- An old test in a file outside that list can fail because of your change. If the file is in `owns`, repair that test so that it still tests its own rule. Change nothing more in that file, and say the change in the report.
- The game is original (CLAUDE.md, "Originality"). Copy no name, pose, effect or sound of another game.
- A move is data, and each rule is general (CLAUDE.md, rule 8): no move id, style id or fighter id in the code.
- Never weaken an old test. When a new rule changes what an old test sees, set up the old test so that it still tests its own rule, and say each change in the report.
- Keep the tests fast: no new test runs longer than 5 seconds on a PC with a load of 5. A test that runs many seeds or many fighters is one test for each.
- If a test fails only with "Test timed out" and the load of the PC is high (`cat /proc/loadavg`), it is not a fault of the code. Run verify one more time. Never change a time limit.
- Commit on the task branch only with a CLEAN `pnpm verify`.

## Open questions

## Runner report (2026-12-28T19:35:15.169Z)

- Result: REVIEW (not merged)
- Reason: reviewed. The trial merge with main 4ce752c is CLEAN (CLEAN runs/20261228-163155-verify-533622 (198.9 s)). Not merged: the branch task/0625-core-turn-forward waits for Bruno (pnpm runner merge 0625-core-turn-forward).
- Run folder: runs/task-0625-core-turn-forward/20261228-162230
- Time: 12.7 min. Tokens: 1.69 M.

## Runner report (2026-12-28T19:54:48.280Z)

- Result: DONE (merged by Bruno)
- Reason: merged, verify of the merge CLEAN (CLEAN runs/20261228-165121-verify-540900 (206.8 s))
- Run folder: runs/task-0625-core-turn-forward/20261228-165113-merge
