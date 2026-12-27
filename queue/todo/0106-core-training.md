---
id: 0106-core-training
title: Core training room - reset, dummy modes and meter mode
owns:
  - src/core/training.ts
  - tests/core-training.test.ts
  - tests/golden/hashes.json
depends: [0104-core-hits]
timeout_min: 60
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

## Open questions

- Leave empty if none. If a question is open, the runner does not start this task.

