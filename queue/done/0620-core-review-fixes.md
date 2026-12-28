---
id: 0620-core-review-fixes
title: Roster - fixes for the 8 findings of the core review of 2026-12-28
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
  - pnpm exec vitest run tests/core-review.test.ts
  - pnpm fb run training --seeds 1..10
  - pnpm fb run roster --seeds 1..5
  - pnpm fb run training-keys-quad --seeds 1..5
  - pnpm fb run training-keys-slime --seeds 1..5
  - pnpm fb run training-keys-tentacle --seeds 1..5
  - pnpm fb arcade --seeds 1..5
---

## Goal

A review of the core found 8 defects in the rules of the grabs, the holds and the follow jump. This task fixes each one. No defect shows in the training room with the content of now. The new styles and a fight with more fighters get there.

## Acceptance

Start:

- Apply the stack: `pnpm exec git apply /home/pc/MEGA/code/furry-beatemup-lab/runs/task-0602-shell-skins/stack-0602-shell-skins.patch`. It holds the work of the tasks of this stack before this one.
- Read the review: `/home/pc/MEGA/code/furry-beatemup-lab/runs/design/review/core-review.md`. It gives the place, the scenario and the smallest fix of each finding. Its line numbers are from an older `main`. Find each function by its name.
- The proof tests of the review are in `/home/pc/MEGA/code/furry-beatemup-lab/runs/design/review/tests/`. The review has a table that gives the test file of each finding.
- Put the proof tests of the 8 findings and the two note tests into the new file `tests/core-review.test.ts`. Each test name starts with the number of its finding.
- Run the new file before a fix. The report gives the result of each proof test before the fix and after it.

The fixes. Each rule is general: it names no move, no style and no fighter.

1. **Two grabs on one tick.** Find the target of each grab of the type `grab` from the state before a grab connects. When two fighters are the target of each other, no grab connects. Each of the two misses, with the event `grab_missed`. The GDD has this rule for two strikes that grab. PROPOSED: Bruno did not confirm it for two throws.
2. **The last tick of a hold.** A hit on a waiting attacker breaks the hold on the last hold tick too. `src/content/check.ts` refuses a recovery below 2 for a move with `attackerWaits`.
3. **A landing in a hold.** When a hold, a release or a pin puts a target from the air on the floor, that is a landing. `airJumpsUsed` goes to 0, and the core emits `landed`.
4. **The speed of a waiting attacker.** A fighter that waits for its hold does not move along the stage or along the depth. In the air it falls straight down, lands and stands. PROPOSED: Bruno did not confirm it.
5. **A grab with no damage.** When a fighter is free and its combo has no hits, `spikesTaken` goes to 0 and `gravityPermille` goes to 1,000, with no event.
6. **The follow jump.** `startFollowJump` reads the target at the same point of the tick for each place in `state.fighters`. The same inputs give player 1 and player 2 the same jump.
7. **The advantage of a strike that grabs.** The `hit` event of a strike that starts a hold on the same tick has `advantage: null`. `docs/CONTRACT.md`, section 3, gets clear words for this.
8. **A ground move that waits for a landing.** `src/content/check.ts` refuses `endsOnLanding` on a ground move that has no self motion with `vy` above 0.

More rules for the work:

- For finding 4, do not use the second way of the review (a check that refuses a jump). It does not cover a move of the type `grab` in the air, and the style `grappler` has such a move.
- The proof tests of the findings 4, 5 and 8 change one content value and assert that the check accepts it. Where the fix is in the check, the test asserts that the check refuses the record, with the message of the check.
- Add a test for the new check of finding 2.
- The findings 1 and 6 depend on the place in `state.fighters`. Each of the two has a test that plays the same inputs with the places changed and compares the results.
- The random test with invariants (`zz-review-0.test.ts`) goes into `tests/core-review.test.ts` too. Give it so many runs that it takes less than 5 seconds.
- The note at the end of the review (the push after a pin) is no defect. Do not change that rule.
- `docs/GDD.md` gets the rules 1 and 4 in plain words, in section 7, with the word PROPOSED.
- A fix can change a golden hash. Then run `pnpm fb hashes --write`. The commit message and the report name each scenario and seed with a new hash, and the finding that changed it.
- A new field of the game state changes the state hash. Then the version of the game state goes up by one.
- If a fix adds an object or an array to the game state, `snapshot` in `src/core/game.ts` gets a line for it. The test `tests/core-snapshot.test.ts` names the path that lacks a copy.
- The mean time of a core step in `pnpm fb run training --seed 1` stays under the budget of `docs/CONTRACT.md`, section 5. The report gives the number.

## Notes

- The core changes state only through `step` and its command functions, with integers only (CLAUDE.md, rules 3 and 7).
- If a fix cannot work as written, do not guess a new design. Build what is clear, and report the open point with the code place and the cause.
- This task has no merge marker. Its branch waits for Bruno in review.
- The roster work is a stack: this branch holds the work of the roster tasks before it and its own work. Make two commits.
- The stack also holds the cabinet of the arcade tasks 0501 to 0506 (`arcade.html`, `src/arcade/`, `src/shell/arcade/`) and the faster state copy of the lead. Their files are in `owns` for the commit `stack base`.
- If your work breaks a test of the cabinet, repair the cause. Change a file of the cabinet only for that, and say each such change in the report.
- First apply each patch of the part "Start" and commit the result at once, with the subject `stack base`. Change no file before that commit.
- Then do the task, and commit your own work in a second commit.
- For the critic: the diff against main holds the whole stack, and the runner cuts it at 80,000 characters. The work of this task is the last commit. Read it with `git show --stat HEAD` and `git show HEAD -- <path>`.
- The `owns` list is the list of the whole stack. In this task, change only: `src/core/**`, `src/content/check.ts`, `docs/CONTRACT.md`, `docs/GDD.md`, `tests/core*.test.ts`, `tests/content*.test.ts`, `tests/determinism.test.ts`, `tests/golden/hashes.json`, `tests/helpers/bundle.ts`. The report names each file that this task changed.
- An old test in a file outside that list can fail because of your change. If the file is in `owns`, repair that test so that it still tests its own rule. Change nothing more in that file, and say the change in the report.
- A move is data, and each rule is general (CLAUDE.md, rule 8): no move id, style id or fighter id in the code.
- Never weaken an old test. When a fix changes what an old test sees, set up the old test so that it still tests its own rule, and say each change in the report.
- Keep the tests fast: no new test runs longer than 5 seconds on a PC with a load of 5. A test that runs many seeds or many fighters is one test for each.
- If a test fails only with "Test timed out" and the load of the PC is high (`cat /proc/loadavg`), it is not a fault of the code. Run verify one more time. Never change a time limit.
- Commit on the task branch only with a CLEAN `pnpm verify`.

## Open questions

## Runner report (2026-12-28T09:47:02.264Z)

- Result: REVIEW (not merged)
- Reason: reviewed. The trial merge with main ba72ce7 is CLEAN (CLEAN runs/20261228-064608-verify-235852 (53.4 s)). Not merged: the branch task/0620-core-review-fixes waits for Bruno (pnpm runner merge 0620-core-review-fixes).
- Run folder: runs/task-0620-core-review-fixes/20261228-062909
- Time: 17.9 min. Tokens: 3.95 M.

## Lead note (2026-12-28)

- Result: DONE. The work is in `main` since 2026-12-28. The lead merged the stack of task 0619-shell-cues-styles on Bruno's word (`docs/RULINGS.md`, round 9).
- Verify of the merged tree: CLEAN, `runs/20261228-132721-verify-432211`. It is the trial merge of task 0619 with `main` ba72ce7, and `main` did not change before the merge.
