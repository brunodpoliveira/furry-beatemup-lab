---
id: 0103-core-moves
title: Core moves - selection, frame counter, self motion, cancels and the chain rule
owns:
  - src/core/moves.ts
  - tests/core-moves.test.ts
  - tests/golden/hashes.json
depends: [0101-core-input, 0102-core-movement]
timeout_min: 90
merge: authorized
proof:
  - pnpm verify
  - pnpm exec vitest run tests/core-moves.test.ts
---

## Goal

Fill in `moveSelect` and `moveTick` in `src/core/moves.ts`. A press then starts a move of the style, the move plays its frames, and a cancel rule lets a second move replace it.

## Acceptance

`moveSelect`:

- It reads `freshPresses`. With none, it does nothing.
- It tries the moves of `ctx.movesByStyle` for the style, in that order. The first move that fits starts.
- A move fits when all of these are true:
  - Its stance fits: `ground` needs `grounded`, `air` needs not `grounded`.
  - All its buttons have a fresh press.
  - `motionDone` is true for its motion at this tick.
  - The meter covers `meterCost`.
  - For a projectile: the fighter has less than `projectile.max` objects of this move in the room.
  - The fighter is free (`neutral`, `guard` or `dash` on the ground, `air` in the air), or its move has a cancel rule that fits.
- A cancel rule fits when the frame of the move is in its range, `move.result` is in `on`, and the target fits. `chain`: a normal of the same stance with a higher `chainStep` that is not in `chainUsed`. `command`, `special`, `hyper`: a move of that group.
- A jump cancel: a fresh jump press and a fitting rule with `into: jump` end the move with the reason `cancel` and call `startJump` with the facing.
- A start does these things: `move_ended` with `cancel` for the old move, `usePresses`, `setStatus` to `move`, `move` set with frame 0, the meter cost with `meter_changed` (cause `cost`), `state.freeze` and `freeze_started` for a hyper, `motion_read` for a motion that is not `none`, and `move_started`.
- A move from a free status on the ground empties `chainUsed`. A normal adds its id to `chainUsed`.

`moveTick`:

- It adds 1 to the frame, so a move that starts on tick T plays frame 1 on tick T.
- Self motion: in a range, the x speed is `facing * vx`. At `fromFrame`, a `vy` that is not 0 sets the y speed and makes `grounded` false. On the ground outside every range, the x speed is 0. In the air, the speed stays.
- It emits `move_active` when the frame is `startup + 1`, and then calls `spawnObject`.
- It emits `move_recovery` at the first recovery frame.
- A move with a fixed length ends at the end of its last frame: `move` is null, the status is `neutral`, and `move_ended` has `frames` equal to startup + active + recovery, with the reason `done`.
- A move with `endsOnLanding` ends `recovery` frames after `landedAtFrame`, with the reason `land`. Its first recovery frame is the landing.

Tests:

- For three test moves, the tick of `move_active` minus the tick of `move_started` equals `startup`, and `move_ended.frames` equals the total.
- The priority: with a qcf in the history, lp gives `t-shot` and not `t-jab`. lp and lk on one tick give `t-throw`.
- A press in the last 6 ticks of a move starts the next move on the first free tick (the buffer).
- A chain: `t-jab` then `t-hook` cancels only when the result is `hit` or `guard`. The test sets `move.result` by hand. `t-hook` then `t-jab` does not cancel.
- A hyper with too little meter does not start. With meter, it costs one bar and sets the freeze.
- `t-rise` leaves the ground and ends after its landing recovery. `t-air` starts only in the air.

## Notes

- GDD section 7. The frame rules: `docs/CONTRACT.md` section 6. The step order: section 3.
- The fighter does not turn during a move: `movement.ts` already keeps that rule.
- Until task 0105, `spawnObject` is a stub that does nothing. Call it anyway.
- If the idle golden hashes change, write them with `pnpm fb hashes --write` and give the reason in the commit message.

## Open questions

- Leave empty if none. If a question is open, the runner does not start this task.

## Runner report (2026-12-27T17:21:21.905Z)

- Result: DONE
- Reason: merged, verify of the merge CLEAN (CLEAN runs/20261227-142049-verify-318361 (31.8 s))
- Run folder: runs/task-0103-core-moves/20261227-141533
- Time: 5.8 min. Tokens: 0.79 M.
