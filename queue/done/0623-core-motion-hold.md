---
id: 0623-core-motion-hold
title: Roster - a held first direction still starts a motion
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
  - pnpm exec vitest run tests/core-input.test.ts tests/core-motion-hold.test.ts tests/core-rules-e.test.ts
  - pnpm fb run training --seeds 1..10
  - pnpm fb run roster --seeds 1..5
  - pnpm fb arcade --seeds 1..5
---

## Goal

A player walks forward and then does the rise motion with a punch. The core then starts the command normal with `forward`, not the rise special. The cause is in the motion reader: a long hold of the first direction makes the second step late. After this task, the first direction of a motion can be held for any time.

## Acceptance

Start:

- Apply the stack: `pnpm exec git apply /home/pc/MEGA/code/furry-beatemup-lab/runs/task-0617-core-rules-e/stack-0617-core-rules-e.patch`. It holds the work of the tasks of this stack before this one.
- Read `stepsDone` and `motionDone` in `src/core/input.ts`, the motion table in `tests/core-input.test.ts`, and `moveSelect` in `src/core/moves.ts`.

The fault, as the lead proved it on 2026-12-28:

- Real keys on the game page, with `p1=sergal`: forward held for 30 ticks, then down, then down-forward with HP. The fighter did `moonrise-claw` (forward + HP), not `skyward-gyre-h`.
- The fox of `main` has the same fault: after a walk of 38 ticks, the same keys gave the command normal "Sky upper", not the special "Rising fang". With forward released for 13 ticks and then a new tap of 2 ticks, the special came.
- The three pictures are in `/home/pc/MEGA/code/furry-beatemup-lab/runs/20261228-085435-shots-289365`: `walk-then-rise-fault.png`, `fox-walk-then-rise-fault.png` and `fox-tap-then-rise.png`. The display "MOTION" in each picture names the move.
- A probe of `motionDone`: the first direction, held for N ticks, then the other steps 2 ticks apart. With N = 10, the motions `rise`, `qcf` and `qcb` are done. With N = 11, 30 or 120, none of them is done.
- The history has one sample for each change of the stick or of the buttons. `stepsDone` compares the tick of the sample of a step with the tick of the sample of the step before. So the time of the hold counts as a delay.

The rule. It is PROPOSED: Bruno did not confirm it.

- The first direction of a motion can be held for any time. The time to the second step counts from the last tick at which the stick was at the first direction.
- A sample that changes only the buttons does not end that hold.
- Each later step keeps the rule of today: it comes at most `motionStepTicks` after the tick at which the stick came to the step before.
- The button rule stays: the button comes at most `motionButtonTicks` after the tick at which the stick came to the last step. A hold of the last direction does not make that time longer.
- The rule is for each motion that `stepsDone` reads: `qcf`, `qcb`, `rise` and `qcf-qcf`. The charge motion keeps its own rule.
- The circle motion (`full`) is in the stack since task 0617. `stepsDone` reads it too, with `circleStepTicks` between two main directions. So its first main direction gets the same rule. If the rule does not fit the circle, do not force it. Write the cause in the report.
- The task adds no field of the game state, no rule value and no event.

Tests of the reader, in the motion table of `tests/core-input.test.ts`:

1. `rise` after forward held for 11, 30 and 120 ticks: done. The same for `qcf` and `qcf-qcf` after down held, and for `qcb` after down held with GRD. The same for `full` after its first main direction held, for one start and one way or more.
2. The first direction, then the stick at rest for 11 ticks, then the other steps: not done.
3. A late middle step is still late: `rise` with down held for 11 ticks before down-forward is not done. `full` with its second main direction held for longer than `circleStepTicks` is not done.
4. The button 11 ticks after the last step, with the last direction held: not done.
5. A sample that changes only a button in the hold of the first direction: the motion is done.
6. The new rule changes old rows of the table, such as "step 2 too late" and "a slow qcb". Keep each such row as a test of its own rule: put a sample with the stick at rest after the first direction, so the delay is real. The report lists each row that changed.

Tests with the real content, in the new file `tests/core-motion-hold.test.ts`. Each test reads `move_started` events:

7. For each style with a `rise` special: the fighter walks forward for 30 ticks, then down, then down-forward with the button. The rise special starts, not a command normal.
8. The fighter walks forward for 30 ticks, then presses the button with no other direction. The command normal with `forward` starts, as today.
9. The fighter walks forward for 30 ticks, then down, down-forward, forward with the button. The `qcf` special starts, not the rise special. The move order of the style gives this result.
10. In each style, each `qcf` special comes before each `rise` special of the same stance that shares a button. This is a check of the content, and it protects test 9.
11. Down held for 30 ticks, then down-forward, forward with a punch: the `qcf` special starts.
12. Two runs with the same inputs give the same hash.
13. For each style with a special that has the motion `full`: the fighter walks forward for 30 ticks, then holds GRD, then enters the other three main directions with the button. That special starts.

The scenarios:

- Run `pnpm fb hashes`. If a golden hash changes, find the cause first: the script that holds a first direction for more than 10 ticks and then ends the motion. Write it in the report. Then run `pnpm fb hashes --write`, and give the reason in the commit message.
- If no golden hash changes, say so in the report.
- Run `pnpm fb arcade --seeds 1..300`. No run fails.

The docs:

- `docs/GDD.md`, section 4, the row "Motion window": the new rule in plain words, with the word PROPOSED.
- If `docs/CONTRACT.md` or `docs/styles/CORE-RULES.md` states the old rule, correct that line.
- The report has a table of the inputs with a new result. It has these rows or more: a walk then the rise motion, a walk then a quarter turn forward, down held then a quarter turn forward, a quarter turn back with GRD after down held, and a walk then three quarters of a turn with GRD.

## Notes

- The task of the circle motion passed: `/home/pc/MEGA/code/furry-beatemup-lab/runs/task-0617-core-rules-e/20261228-105219/builder-report.md`. Its report says: `stepsDone` in `src/core/input.ts` has the one time check between two steps, for each motion with steps. The charge motion keeps its own check in `chargeDone`.
- `stepsDone` takes the newest sample that fits a step as the start for the next step. So a button press in the hold of the first direction helps today. The fault is for a hold with no new sample.
- `tests/core-rules-e.test.ts` has the tests of the circle. If one of them holds the first main direction to make a step late, give it a real delay: a sample with the stick at rest. Say each such change in the report.
- That report has one open point: a very fast turn from a back diagonal with GRD held can start a back dash (`doubleTap` in `src/core/movement.ts`). It is not a part of this task. Do not change the dash rule.
- The key driver enters each step of a motion in a few ticks, so the bots do not show this fault. Do not change `src/drivers/` in this task.
- The old rule is the result of a clear choice: the row "step 2 too late" of the motion table tests it. The GDD says: "Each step of a motion must come within 10 ticks of the step before it." This task changes the meaning of that sentence for the first step only.
- A player holds forward when the character walks, and holds down before a quarter turn. The repair is for these two cases. Do not make a middle step or the button more lenient.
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
- The `owns` list is the list of the whole stack. In this task, change only: `src/core/input.ts`, `docs/GDD.md`, `docs/CONTRACT.md`, `docs/styles/CORE-RULES.md`, `tests/core-input.test.ts`, `tests/core-motion-hold.test.ts`, `tests/core-rules-e.test.ts`, `tests/determinism.test.ts`, `tests/golden/hashes.json`. The report names each file that this task changed.
- An old test in a file outside that list can fail because of your change. If the file is in `owns`, repair that test so that it still tests its own rule. Change nothing more in that file, and say the change in the report.
- The game is original (CLAUDE.md, "Originality"). Copy no name, pose, effect or sound of another game.
- A move is data, and each rule is general (CLAUDE.md, rule 8): no move id, style id or fighter id in the code.
- Never weaken an old test. When a new rule changes what an old test sees, set up the old test so that it still tests its own rule, and say each change in the report.
- Keep the tests fast: no new test runs longer than 5 seconds on a PC with a load of 5. A test that runs many seeds or many fighters is one test for each.
- If a test fails only with "Test timed out" and the load of the PC is high (`cat /proc/loadavg`), it is not a fault of the code. Run verify one more time. Never change a time limit.
- Commit on the task branch only with a CLEAN `pnpm verify`.

## Open questions

## Runner report (2026-12-28T14:18:30.932Z)

- Result: REVIEW (not merged)
- Reason: reviewed. The trial merge with main ba72ce7 is CLEAN (CLEAN runs/20261228-111705-verify-362857 (85.0 s)). Not merged: the branch task/0623-core-motion-hold waits for Bruno (pnpm runner merge 0623-core-motion-hold).
- Run folder: runs/task-0623-core-motion-hold/20261228-110728
- Time: 11.0 min. Tokens: 2.55 M.

## Lead note (2026-12-28)

- Result: DONE. The work is in `main` since 2026-12-28. The lead merged the stack of task 0619-shell-cues-styles on Bruno's word (`docs/RULINGS.md`, round 9).
- Verify of the merged tree: CLEAN, `runs/20261228-132721-verify-432211`. It is the trial merge of task 0619 with `main` ba72ce7, and `main` did not change before the merge.
