---
id: 0301-core-two-button-window
title: Core input - a 3 tick window for the second button of a two-button move
owns:
  - src/core/moves.ts
  - src/core/input.ts
  - src/core/contracts/types.ts
  - src/content/schema.ts
  - src/content/check.ts
  - content/rules.json
  - tests/helpers/bundle.ts
  - tests/core-*.test.ts
  - tests/content.test.ts
  - src/drivers/keys.ts
  - tests/drivers-keys.test.ts
  - tests/golden/hashes.json
  - docs/GDD.md
  - docs/CONTRACT.md
  - docs/RULINGS.md
depends: [0205-driver-keys]
timeout_min: 90
merge: authorized
proof:
  - pnpm verify
  - pnpm exec vitest run tests/core-moves.test.ts
  - pnpm fb run training-keys --seeds 1..20
  - pnpm fb run training --seeds 1..10
---

## Goal

A person does the throw (LP + LK) without a press on the same tick. Now the second button must go down on the same tick as the first one. One tick late, the jab or the shin kick starts and no throw comes (task 0205, open point). With this task, the second button can come up to 3 ticks late.

## Acceptance

- A new rule value `input.multiPressTicks` in `content/rules.json`, with the value 3. The schema, the content check and `tests/helpers/bundle.ts` know it. The content check refuses a value below 0.
- The rule, in `moveSelect`: a normal M1 plays. A move M2 of the same stance has two or more buttons, and the button of M1 is one of them. The other buttons of M2 are fresh presses now. Then M2 replaces M1, when all of these are true:
  - M1 started at most `multiPressTicks` ticks before this tick.
  - M1 started from a free state. A normal that started by a cancel is never replaced: a chain into a throw stays impossible.
  - M1 is in its startup and did not hit or touch a guard.
  - The meter, the motion and the object limit of M2 are right, as for each move start.
- The replace ends M1 with `move_ended` and the new reason `replace`. M1 leaves `chainUsed`. Then M2 starts in the normal way, on its frame 1. The fighter keeps no speed and no effect of M1.
- The rule is general. It uses no move id and no button name (CLAUDE.md, rule 8).
- With `multiPressTicks` 0, the behavior is the behavior of now. A test proves it.
- No new input lag: a single button still starts its normal on the tick of the press. A test proves it.
- Tests in `tests/core-moves.test.ts`, at least 10 new ones: the second button 1, 2 and 3 ticks late gives the throw, 4 ticks late gives no throw, LK first then LP works too, a chain normal is not replaced, a normal that is past its startup is not replaced, and the events are right.
- The check of the content refuses a `multiPressTicks` that is equal to or above the smallest startup of a normal. Then a replaced normal never had an active frame.
- `src/drivers/keys.ts`: the driver presses the second button of the throw 0 to 2 ticks late. The seed selects the delay. `training-keys` stays CLEAN on seeds 1..20, and the throw connects in each run.
- If the state gets a new field, set the state version to 3. Write the golden hashes again with `pnpm fb hashes --write`, and give the reason in the commit message.
- Docs:
  - `docs/GDD.md`, section 7 "Inputs": add a row "Two-button window" with the rule in one or two sentences.
  - `docs/CONTRACT.md`, section 3: add `replace` to the reasons of `move_ended`.
  - `docs/RULINGS.md`: add a round at the end, in the format of the file, with the date 2026-12-27 and these exact words of Bruno: "Then add the 3 tick window for two-button presses." The question was: the throw needs LP and LK on the same tick, and the lead recommended a window of 3 ticks.

## Notes

- Bruno decided this rule on 2026-12-27. Do not change the size of the window.
- `ActiveMove` in `src/core/contracts/types.ts` has no field that says how a move started. Add one only if the state of now cannot answer the question. Explain the choice in the report.
- This task owns all core test files. A new rule can change what an old test sees. Then set up the old test so that it still tests its own rule. Never weaken an old test. Say each change in the report.
- Commit on the task branch only with a CLEAN `pnpm verify`.

## Open questions

## Runner report (2026-12-27T19:30:13.715Z)

- Result: DONE
- Reason: merged, verify of the merge CLEAN (CLEAN runs/20261227-162923-verify-382256 (49.8 s))
- Run folder: runs/task-0301-core-two-button-window/20261227-161809
- Time: 12.1 min. Tokens: 2.32 M.
