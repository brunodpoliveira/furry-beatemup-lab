---
id: 0106-core-training
title: Core training room - reset, dummy modes and meter mode
owns:
  - src/core/training.ts
  - tests/core-*.test.ts
  - tests/golden/hashes.json
depends: [0104-core-hits, 0105-core-objects-grab]
timeout_min: 60
merge: authorized
proof:
  - pnpm verify
  - pnpm exec vitest run tests/core-training.test.ts
---

## Goal

Fill in `trainingCommand` and `trainingTick` in `src/core/training.ts`. The room then resets, the dummy stands, jumps or guards by its mode, and the meter can fill again. Do not change `startPoint`.

## Acceptance

- `training-reset`: both fighters go to `startPoint` for the place, with speed 0, the status `neutral`, no move, full health, an empty combo, no hit stop, and the facings 1 and -1. Projectiles and beams go. The freeze is 0. The meter is 0, or full in the `refill` mode. Event `training_reset` with the cause `command`.
- `set-dummy-mode` and `set-meter-mode` set the value and emit `training_setting_changed`. `set-meter-mode refill` fills the meter of the player.
- The dummy, by its mode, each tick:
  - `stand`: it holds nothing.
  - `jump`: when it is `neutral` on the ground for `dummyJumpGapTicks`, it jumps straight up with `startJump`.
  - `guard-all`: it holds guard.
  - `guard-after-first`: it holds guard while a combo on it has hits, and for `resetTicks` after that combo ends.
- The dummy holds guard through its `input.held.buttons`, so `movement.ts` gives it the status `guard`.
- When `comboEndedTick` is `resetTicks` or more in the past, and the dummy is free on the ground: its health is full, it stands at `startPoint` for `dummyPlace` with speed 0, `comboEndedTick` is -1, and `training_reset` has the cause `combo_ended`. In the `refill` mode the meter of the player fills, with `meter_changed` and the cause `refill`.
- A new hit on the dummy before that moment stops the reset: the count starts again when that combo ends.

Tests:

- Each command changes the state and emits its event. A reset after a walk and a hit gives the same fighter positions, health and statuses as a new game.
- In `guard-all`, `t-jab` is guarded. In `guard-after-first`, the first `t-jab` hits, and a second `t-jab` that is not a combo is guarded.
- In `jump`, the dummy jumps again and again, with the gap of the rules on the ground.
- 60 ticks after a combo, the dummy has full health at its start point.

## Notes

- GDD section 9.
- If the idle golden hashes change, write them with `pnpm fb hashes --write` and give the reason in the commit message.
- This task also owns the test files of earlier core tasks. A new rule can change what an old test sees: for example, a throw now connects, or the dummy now moves. Then set up the old test so that it still tests its own rule (put the dummy out of line with `sim.state.fighters[1]!.pos.z = 2500;`, or set the dummy mode). Never weaken an old test. Say each change in the report.
- Commit on the task branch only with a CLEAN `pnpm verify`.
- This is run 2 of this task. Run 1 wrote `src/core/training.ts` and 23 tests that pass. It made no commit, because 6 old tests failed in two files that it did not own. This task now owns all core test files.
- The work of run 1 is a patch file: `/home/pc/MEGA/code/furry-beatemup-lab/runs/task-0106-core-training/uncommitted-2026-12-27T17-55-00-729Z.patch`. Read it, and write the two files again from it. Then check the result with the tests. Do not design the module again.
- The cause of the 6 failures: the dummy resets 60 ticks after a combo. The old tests wait 150 or 200 ticks after a hit, then read the health or the position from before the reset.
- The fix of run 1, not run yet: `tests/core-grab.test.ts` line 105 `sim.tick(200)` to `sim.tick(80)`. `tests/core-objects.test.ts` line 131 `sim.tick(200)` to `sim.tick(80)`, and line 244 `sim.tick(150)` to `sim.tick(60)`. Check each value against the frame data. Each old test must still test its own rule.
- The lead accepts these choices of run 1. Keep them and cover each one with a test:
  - `stand` mode: `set-dummy-mode` clears the held input of the dummy one time, not on each tick.
  - `training-reset` drops the buffered button presses and keeps the held stick.
  - `jump` mode: the dummy starts no jump during a hyper freeze.

## Open questions

- Leave empty if none. If a question is open, the runner does not start this task.

## Runner report (2026-12-27T17:59:52.039Z)

- Result: DONE
- Reason: merged, verify of the merge CLEAN (CLEAN runs/20261227-145930-verify-340877 (21.5 s))
- Run folder: runs/task-0106-core-training/20261227-145542
- Time: 4.2 min. Tokens: 1.07 M.
