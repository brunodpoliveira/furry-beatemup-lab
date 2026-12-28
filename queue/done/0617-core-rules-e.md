---
id: 0617-core-rules-e
title: Roster - new core rules rule 2 (the circle motion) for the style `grappler`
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
  - pnpm exec vitest run tests/core-rules-e.test.ts
  - pnpm fb run training --seeds 1..10
  - pnpm fb run roster --seeds 1..5
  - pnpm fb arcade --seeds 1..5
---

## Goal

The core gets rule 2 (the circle motion) of `docs/styles/CORE-RULES.md`. The style `grappler` needs it. Each rule is general: it reads data, and it names no move, no style and no fighter.

## Acceptance

Start:

- Apply the stack: `pnpm exec git apply /home/pc/MEGA/code/furry-beatemup-lab/runs/task-0616-shell-poses-leech/stack-0616-shell-poses-leech.patch`. It holds the work of the tasks of this stack before this one.
- Read `docs/styles/CORE-RULES.md`: sections 1 and 2, then section 4, then sections 14 and 17. That file is the contract of this task. Each rule, each field, each event and each edge case of those sections binds this task.
- The field names of the design are proposals. Keep them, unless the code of the core has a clear better fit. Then change the name in the code and in `docs/styles/`, and say it in the report.

The work:

- `src/content/schema.ts` gets the new fields. Each new field of a move is optional, so each record of the content stays valid. `src/content/check.ts` gets the checks that the data parts of the design name.
- `docs/CONTRACT.md`, section 3, gets the event rows of section 14 for these rules, before code emits them. `src/core/contracts/` gets the types.
- The core gets each rule with its six edge cases: the guard, a grab, armor, the hit stop, the freeze and the air.
- A new field of the game state changes the state hash. Then the version of the game state goes up by one, and `pnpm fb hashes --write` writes the golden hashes. Give the reason in the commit message.
- `docs/GDD.md`, section 7, gets each rule in plain words, with the word PROPOSED.
- One record group of `content/` uses the new rule in this task: the circle grab of the next point. The content of the style `grappler` exists already.
- After the rule works, the circle grab of the style `grappler` in `content/moves.json` uses the motion `full`, as `docs/styles/grappler.md` says. Its test in `tests/content-grappler.test.ts` uses the new input.

Tests, in the new file `tests/core-rules-e.test.ts`:

- Each test of the list "Tests" of each rule, with its number in the test name.
- Each edge case of each rule that the list does not cover.
- The tests use test content from `tests/helpers/bundle.ts`, not the content of `content/`. Add the test moves there.
- Two runs with the same inputs give the same hash, with each new rule in the run.
- The step time of the core in `pnpm fb run training --seed 1` stays under the budget of `docs/CONTRACT.md`, section 4. The number is `stepMsP99` in the `summary.json` of the run. The report gives it.

## Notes

- The new motion is a new value of `MOTIONS` in `src/content/schema.ts`. Three files have a table by motion, and the typecheck fails until each has a row for it: `src/drivers/keys.ts` (line 129), `src/drivers/training.ts` (line 41) and `src/shell/hud.ts` (line 109, the name in the MOTION display).
- Give each driver a plan for the circle: the stick steps of one full turn, with the lock held so that the fighter does not walk. The plan reads the move data, and it names no move, no style and no fighter. Never change `STATUS_CAP`, `QUIET_CAP` or `WAIT_CAP`.
- In `content/moves.json`, change only the input of the three records of Deadfall drop.
- The scenarios that play the grappler get new golden hashes, because the circle grab has a new input. Run `pnpm fb hashes --write`, and give the reason in the commit message. Say in the report which scenarios changed.
- The core task of the rules 10 and 11 passed: `/home/pc/MEGA/code/furry-beatemup-lab/runs/task-0614-core-rules-d/20261228-100229/builder-report.md`. The state version is 9. That task changed no golden hash, and its test file `tests/core-rules-d.test.ts` is the newest example for the tests of a core rule.
- Two lead tasks come right after this one, and they change the motion reader in `src/core/input.ts`: a longer hold of the first direction (0623), and the ticks of a hit stop (0624). Write the circle reader in the manner of `stepsDone`, with one clear place for the check of the time from the last step to now. Then those tasks change it in the same way.
- The first core rules task passed (rule 1, the move armor). Read its report first: `/home/pc/MEGA/code/furry-beatemup-lab/runs/task-0603-core-rules-a/20261228-064756/builder-report.md`. Its test file `tests/core-rules-a.test.ts` shows the manner for the tests of this task.
- That task added one field to the state of the active move. Then 12 old test files that write a move state needed the new field, with no other change. A new state field of this task needs the same care. List each such file in the report.
- The stack now holds new styles, and each one has its content test (`tests/content-bruiser.test.ts`, `tests/content-grappler.test.ts`, `tests/content-shadow.test.ts` and later ones). Each of these tests must still pass with no change.
- The core changes state only through `step` and its command functions, with integers only (CLAUDE.md, rules 3 and 7).
- If a rule of the design cannot work as written, do not guess a new design. Build what is clear, and report the open point with the code place and the cause.
- This task has no merge marker. Its branch waits for Bruno in review.
- The roster work is a stack: this branch holds the work of the roster tasks before it and its own work. Make two commits.
- The stack also holds the cabinet of the arcade tasks 0501 to 0506 (`arcade.html`, `src/arcade/`, `src/shell/arcade/`) and the faster state copy of the lead. Their files are in `owns` for the commit `stack base`.
- If your work breaks a test of the cabinet, repair the cause. Change a file of the cabinet only for that, and say each such change in the report.
- First apply each patch of the part "Start" and commit the result at once, with the subject `stack base`. Change no file before that commit.
- Then do the task, and commit your own work in a second commit.
- For the critic: the diff against main holds the whole stack, and the runner cuts it at 80,000 characters. The work of this task is the last commit. Read it with `git show --stat HEAD` and `git show HEAD -- <path>`.
- The `owns` list is the list of the whole stack. In this task, change only: `src/core/**`, `src/content/schema.ts`, `src/content/check.ts`, `content/moves.json`, `src/drivers/keys.ts`, `src/drivers/training.ts`, `src/shell/hud.ts`, `docs/CONTRACT.md`, `docs/GDD.md`, `docs/styles/**`, `tests/core*.test.ts`, `tests/content*.test.ts`, `tests/drivers*.test.ts`, `tests/shell-hud.test.ts`, `tests/determinism.test.ts`, `tests/golden/hashes.json`, `tests/helpers/bundle.ts`. The report names each file that this task changed.
- An old test in a file outside that list can fail because of your change. If the file is in `owns`, repair that test so that it still tests its own rule. Change nothing more in that file, and say the change in the report.
- The designs in `docs/styles/` are proposals that Bruno did not confirm. Write "Proposal, not confirmed by Bruno" at the top of each new GDD section.
- The game is original (CLAUDE.md, "Originality"). Copy no name, pose, effect or sound of another game.
- A move is data, and each rule is general (CLAUDE.md, rule 8): no move id, style id or fighter id in the code.
- Never weaken an old test. When a new rule changes what an old test sees, set up the old test so that it still tests its own rule, and say each change in the report.
- Keep the tests fast: no new test runs longer than 5 seconds on a PC with a load of 5. A test that runs many seeds or many fighters is one test for each.
- If a test fails only with "Test timed out" and the load of the PC is high (`cat /proc/loadavg`), it is not a fault of the code. Run verify one more time. Never change a time limit.
- Commit on the task branch only with a CLEAN `pnpm verify`.

## Open questions

## Runner report (2026-12-28T14:06:13.320Z)

- Result: REVIEW (not merged)
- Reason: reviewed. The trial merge with main ba72ce7 is CLEAN (CLEAN runs/20261228-110448-verify-355930 (84.8 s)). Not merged: the branch task/0617-core-rules-e waits for Bruno (pnpm runner merge 0617-core-rules-e).
- Run folder: runs/task-0617-core-rules-e/20261228-105219
- Time: 13.9 min. Tokens: 5.44 M.

## Lead note (2026-12-28)

- Result: DONE. The work is in `main` since 2026-12-28. The lead merged the stack of task 0619-shell-cues-styles on Bruno's word (`docs/RULINGS.md`, round 9).
- Verify of the merged tree: CLEAN, `runs/20261228-132721-verify-432211`. It is the trial merge of task 0619 with `main` ba72ce7, and `main` did not change before the merge.
