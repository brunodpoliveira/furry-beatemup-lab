---
id: 0101-core-input
title: Core input - held state, history, press buffer and the motion reader
owns:
  - src/core/input.ts
  - tests/core-input.test.ts
depends: []
timeout_min: 75
merge: authorized
proof:
  - pnpm verify
  - pnpm exec vitest run tests/core-input.test.ts
---

## Goal

Fill in `src/core/input.ts`. The core then knows what the player holds, which buttons are new, and which motion the stick made. Every later task reads inputs through these functions.

## Acceptance

- `inputCommand`: no change when the command equals the held input. Else it sets `held`, adds one history sample with `tick` of the state and `fwd = x * facing`, and adds one press for each button that is new. The history keeps the last `rules.input.historySize` samples.
- `inputTick`: drops each press that is older than `rules.input.bufferTicks`.
- `isHeld`, `freshPresses` (not used, the oldest first) and `usePresses` work as their comments say.
- `motionDone` reads a direction as the pair (`fwd`, `z`). Down is `z = 1`.
  - `none`: always true.
  - `forward`: the held input has `fwd = 1` now. The facing of now gives `fwd`.
  - `qcf`: down, down-forward, forward. `qcb`: down, down-back, back. `rise`: forward, down, down-forward.
  - `qcf-qcf`: the qcf steps two times.
  - The steps are a subsequence of the history, in order. Other samples can be between them.
  - Each step is at most `motionStepTicks` after the step before it. The last step is at most `motionButtonTicks` before `tick`.
  - `charge`: back is held without a break for `chargeTicks` or more, then forward comes at most `motionStepTicks` after back ends, and at most `motionButtonTicks` before `tick`.
- A test proves each motion for facing 1 and facing -1 with mirrored x inputs: the result is the same.
- A test proves that a motion that is too slow fails, and that a qcf does not read as a qcb.
- A test proves this rule of the GDD: with no guard held, the fighter turns on back, so its next sample has `fwd = 1`. The test builds that history by hand and shows that `qcb` is false for it.
- The idle golden hashes do not change.

## Notes

- GDD sections 4 and 7 ("Inputs"). Contract: `docs/CONTRACT.md` section 6 for the button bits and the stick signs.
- The functions are pure, except that they change the `FighterInput` of the fighter. No events here: `moves.ts` emits `motion_read`.
- Use `BUTTON_ORDER` of `src/core/contracts/types.ts` for the bits. Tests use `testContext` of `tests/helpers/bundle.ts`.

## Open questions

- Leave empty if none. If a question is open, the runner does not start this task.

## Runner report (2026-12-27T17:00:57.980Z)

- Result: REVIEW (not merged)
- Reason: reviewed. The trial merge with main ad977e1 is CLEAN (CLEAN runs/20261227-140036-verify-310111 (21.0 s)). Not merged: the branch task/0101-core-input waits for Bruno (pnpm runner merge 0101-core-input).
- Run folder: runs/task-0101-core-input/20261227-135542
- Time: 5.3 min. Tokens: 0.88 M.

## Runner report (2026-12-27T17:01:56.111Z)

- Result: DONE (merged by Bruno)
- Reason: merged, verify of the merge CLEAN (CLEAN runs/20261227-140131-verify-310811 (24.0 s))
- Run folder: runs/task-0101-core-input/20261227-140119-merge
