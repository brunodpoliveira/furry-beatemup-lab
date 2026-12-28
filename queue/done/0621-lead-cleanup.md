---
id: 0621-lead-cleanup
title: Roster - the lead requests of the stack in one last task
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
  - vite.config.ts
  - tools/content.ts
depends: []
timeout_min: 120
proof:
  - pnpm verify
  - pnpm fb content-check
  - pnpm exec vitest run tests/lint-boundaries.test.ts
  - pnpm build
  - pnpm fb arcade --seeds 1..5
---

## Goal

The builders of the roster tasks asked the lead for some changes in lead-only paths. This task does them in one place. It adds no rule of the game and no content.

## Acceptance

Start:

This is run 2. Run 1 did the whole task in commit `fbbe81e`, and its own `pnpm verify` was CLEAN. Then the proof of the runner failed for one reason: the PC had a high load, and verify killed the unit tests after 180 s. No test failed.

1. Apply the work of run 1: `pnpm exec git apply /home/pc/MEGA/code/furry-beatemup-lab/runs/task-0621-lead-cleanup/own-run1.patch`. If that command is not permitted, read the patch and write each file.
2. Read the report of run 1: `/home/pc/MEGA/code/furry-beatemup-lab/runs/task-0621-lead-cleanup/20261228-143740/builder-report.md`.
3. Do the lead request of run 1. In `docs/styles/CORE-RULES.md`, one line shows `circleStepTicks: pos.default(12),`. Write `circleStepTicks: pos,` there, and keep the comment of the line. Change nothing more in that file.
4. Change nothing more of the work of run 1. Do not build a part again.
5. Run each proof command that the permission mode permits. It does not permit `pnpm build` for you: the runner runs that proof.
6. Commit. Write the report from the facts of run 1 and of this run. Repeat the tables and the lists of run 1, and name the run folders of this run.

The parts below describe the work of run 1. Use them to check it, not to build it again.

- The cabinet and the roster tasks 1 to 23 are in `main` since 2026-12-28. Your worktree starts from that `main`. Apply no patch.
- Read `/home/pc/MEGA/code/furry-beatemup-lab/runs/design/lead/LEAD-REQUESTS.md`. It names the task that asked for each change.

For this task only, the lead gives you these lead-only paths: `src/core/index.ts`, `eslint.config.js`, `docs/CONTRACT.md`, `vite.config.ts`, `tools/content.ts`, `src/content/schema.ts`, `tests/helpers/bundle.ts`, `src/core/contracts/types.ts` and `src/core/game.ts`. Change in them only what the parts below say.

Part 1, the exports of the core:

- `src/core/index.ts` exports `movementOf`, `isRunning`, `holdOf` and `hasBody` of `context.ts`, and `hitBox` of `geometry.ts`. It exports `stableStringify` already.
- Each file of `src/shell/`, `src/drivers/` and `src/arcade/` then imports the core only through `src/core/index.ts`. Nine import lines read `context.ts`, `geometry.ts` or `hash.ts` now.
- `eslint.config.js` gets a rule for that: a file of these three folders that imports another file of `src/core/` fails the lint. `tests/lint-boundaries.test.ts` gets a case that proves it.

Part 2, the pure shell modules:

- A pure shell module uses no DOM, no clock, no random source and no `three`. `PURE_SHELL` in `eslint.config.js` is the list that the lint checks.
- The body plan tasks and the skins task added pure modules to `src/shell/rig/` and `src/shell/anim/` that are not in the list. Tests check some of them, and the lint checks none.
- Make the rule a folder rule: each file of `src/shell/rig/` and `src/shell/anim/` is pure, with a short list of exceptions. An exception is a file that imports `three` or uses the DOM now, such as a model loader.
- No module that is in `PURE_SHELL` now leaves the pure set. No other rule of `eslint.config.js` changes.
- `tests/lint-boundaries.test.ts` gets two cases: a pure module of `rig/` that imports `three` fails the lint, and a file of the list of exceptions passes it.
- The report gives the list of exceptions, and each module that is pure by the lint now and was not before.

Part 3, the contract:

- `docs/CONTRACT.md`, section 1: add the modules `src/arcade/` and `src/shell/arcade/` and the page `arcade.html`, with their owners as the other rows have them.
- Section 2: add the import directions of `src/arcade/` as `eslint.config.js` has them. Write the rule of part 1. Replace the list of pure shell modules with the folder rule of part 2 and its exceptions.
- Section 7: the rule about `MODEL_PLANS` is old. The table of the models is `SKINS` in `src/shell/rig/skins.ts`. A fighter shows as a plain body while its model loads. Add `Figure.drawsBeam`, the rule that hides a fighter with no body, and the option `--page` of `pnpm fb shots`.
- Change no budget, no limit and no event row.

Part 4, the build:

- `vite.config.ts`: add `arcade.html` to `optimizeDeps.entries`, and give the build two inputs: `build.rollupOptions.input` with `main: 'index.html'` and `arcade: 'arcade.html'`. The lead tested these two lines on this stack (2026-12-28): `pnpm build` then makes `dist/index.html` and `dist/arcade.html`, and the two built pages run with no error.
- The runner runs `pnpm build` as a proof. If your session cannot run it, do not stop for that. Say so in the report.

Part 5, the content check:

- `pnpm fb content-check` and the content step of `pnpm verify` also check `content/arcade.json`, with `checkArcade` of `src/arcade/data.ts`. Only the tests check that file now.
- A problem in `content/arcade.json` makes the check DIRTY, with the file name in the message. A test proves it with a bad value in a copy of the data.

Part 6, the rule value of the circle motion:

- Task 0617 asked for this. `content/rules.json` was not in its list, so `circleStepTicks` has a default of 12 in `src/content/schema.ts`.
- `content/rules.json` gets `"circleStepTicks": 12` in `input`. The schema loses the default, so the value is necessary, as each other value of `input`.
- `tests/core-rules-e.test.ts` has the test "rules.json can leave circleStepTicks out, and then it is 12". Its rule is gone then. Replace it with a test that the rules need the value, and keep its two other checks: a value of 9 is read, and a value of 0 fails.
- The test rules of `tests/helpers/bundle.ts` get the value, if they do not have it.
- The value is the same, so each golden hash stays the same. If one changes, find the cause first and write it in the report.

Part 7, the opponent that attacks:

- Task 0618 asked for this. `withOpponent` in `src/drivers/signature.ts` copies the start state of `createGame` and sets the `control` of the dummy to `'player'`. `src/drivers/sim.ts` and `src/shell/main.ts` call it.
- A game state comes from the core only (CLAUDE.md, rules 3 and 4). So `GameConfig` in `src/core/contracts/types.ts` gets the option `dummyControl`, with the type of `FighterState['control']` and the default `'dummy'`. `createGame` in `src/core/game.ts` gives that control to the dummy.
- Change nothing more in these two core files. The state gets no new field, and the state version stays the same.
- The drivers keep the answer to one question: does the style of the player need an opponent that attacks? `src/drivers/sim.ts` and `src/shell/main.ts` give that answer to `createGame` as the option. No file outside `src/core/` copies a game state with a changed field for this.
- A test of the core proves both values: with the option, the dummy has the control `'player'` and takes an input command. With no option, the dummy refuses that command with `not_a_player`, as today.
- The tests of `tests/drivers-styles.test.ts` that call `withOpponent` keep their checks. They use the new form.
- The start state has the same value as before, so each golden hash stays the same. The cabinet loop gives the same games: `pnpm fb arcade --seeds 1..5` before and after this part.
- If `docs/CONTRACT.md` describes `GameConfig`, add the option there.

## Notes

- The bots task passed: `/home/pc/MEGA/code/furry-beatemup-lab/runs/task-0618-driver-styles/20261228-115700/builder-report.md`. Its part LEAD-REQUESTS, request 1, is part 7 of this task. Request 2 is for Bruno: do not change `CLAUDE.md`.
- The task of the circle motion passed: `/home/pc/MEGA/code/furry-beatemup-lab/runs/task-0617-core-rules-e/20261228-105219/builder-report.md`. Its part LEAD-REQUESTS is part 6 of this task.
- The count of nine import lines in part 1 is from the state after task 0608. The later tasks can hold more such lines, and new exports can be necessary for them. The new lint rule finds each line.
- The roster got many new files in `src/shell/anim/` after the lead wrote this task: the clips of the five new styles. The folder rule of part 2 covers them too.
- The effects task added the pure modules `src/shell/anim/shot-looks.ts` and `src/shell/anim/plain-move.ts`, and asked for them in `PURE_SHELL`. The folder rule of part 2 covers both. Its test file `tests/shell-anim-shots.test.ts` has a group "the modules" that runs the lint on them: keep it green.
- Do not use `mv`, `git mv` or a script outside your worktree: the permission mode stops them. To move a file, write it at its new name and remove the old one.
- This task has no merge marker. Its branch waits for Bruno in review.
- Do not change `CLAUDE.md`, `tools/verify.ts`, a time limit, a budget or a test limit.
- Make one commit with your work. Do not make a commit `stack base`.
- For the critic: the diff against main is the work of this task. If the runner cuts it, read the rest with `git show --stat HEAD` and `git show HEAD -- <path>`.
- In run 2, `docs/styles/CORE-RULES.md` is also in the list: one line, as the part "Start" says.
- If verify is DIRTY only because it killed a step after 180 s, the load of the PC is the cause. Wait 2 minutes and run verify one more time. Never change a limit.
- The `owns` list is wider than this task. In this task, change only: `src/core/index.ts`, `eslint.config.js`, `docs/CONTRACT.md`, `vite.config.ts`, `tools/content.ts`, `content/rules.json`, `src/content/schema.ts`, `tests/helpers/bundle.ts`, `tests/core-rules-e.test.ts`, `tests/lint-boundaries.test.ts`, `tests/content*.test.ts`, `tests/arcade-data.test.ts`, the import lines of part 1 in `src/shell/`, `src/drivers/` and `src/arcade/`, and for part 7: `src/core/contracts/types.ts`, `src/core/game.ts`, `src/drivers/signature.ts`, `src/drivers/sim.ts`, `src/drivers/index.ts`, `src/shell/main.ts`, `tests/drivers-styles.test.ts` and one test file of `tests/core*.test.ts`. The report names each file that this task changed.
- An old test in a file outside that list can fail because of your change. If the file is in `owns`, repair that test so that it still tests its own rule. Change nothing more in that file, and say the change in the report.
- If the new lint rule of part 1 or part 2 finds a fault in a module, do not hide it with an exception. Report the module and the import, and leave that module out of the new rule with a comment that names the fault.
- Never weaken an old test. Say each change of an old test in the report.
- If a test fails only with "Test timed out" and the load of the PC is high (`cat /proc/loadavg`), it is not a fault of the code. Run verify one more time. Never change a time limit.
- Commit on the task branch only with a CLEAN `pnpm verify`.

## Open questions

## Runner report (2026-12-28T18:31:07.971Z)

- Result: REVIEW (not merged)
- Reason: reviewed. The trial merge with main 4ce752c is CLEAN (CLEAN runs/20261228-152812-verify-500786 (174.9 s)). Not merged: the branch task/0621-lead-cleanup waits for Bruno (pnpm runner merge 0621-lead-cleanup).
- Run folder: runs/task-0621-lead-cleanup/20261228-151839
- Time: 12.5 min. Tokens: 0.99 M.

## Runner report (2026-12-28T19:49:01.561Z)

- Result: DONE (merged by Bruno)
- Reason: merged, verify of the merge CLEAN (CLEAN runs/20261228-164504-verify-538501 (236.9 s))
- Run folder: runs/task-0621-lead-cleanup/20261228-164454-merge
