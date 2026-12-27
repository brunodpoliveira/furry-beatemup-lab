---
id: 0204-shell-gamepad
title: Shell gamepad - a controller plays with the same commands as the keyboard
owns:
  - src/shell/input.ts
  - src/shell/gamepad.ts
  - src/shell/main.ts
  - tests/shell-input.test.ts
depends: [0203-shell-displays]
timeout_min: 60
merge: authorized
proof:
  - pnpm verify
  - pnpm exec vitest run tests/shell-input.test.ts
---

## Goal

A player with a controller plays the training room. The keyboard stays the main device (Bruno, 2026-12-27: "keyboard").

## Acceptance

- `input.ts` stays pure. It gets a function that gives the held input from a plain gamepad record (the axes and the pressed buttons as arrays).
- The standard mapping of the Gamepad API: the left stick and the d-pad give the stick, with a dead zone of 0.5. The four face buttons and the two right shoulder buttons give the six attacks. One face layout gives punches on the top row. Jump and guard are on the left shoulder buttons.
- `gamepad.ts` reads `navigator.getGamepads()` one time for each frame and gives the record to `input.ts`.
- The held input is the keyboard input or the gamepad input, joined: buttons with OR, the stick of the device that is not at 0 (the keyboard wins).
- A device change in the middle of a hold never makes a wrong press: tests cover it.
- The page shows the layout of the controller when one is connected.
- At least 8 new tests in `tests/shell-input.test.ts`. The tests of the lead skeleton stay.

## Notes

- No controller is on the test PC. Prove the mapping with tests on the pure function.
- The M4 driver plays through `input.ts`. Keep `inputFromKeys`, `inputCommand` and `KEYMAP`.

## Open questions

## Runner report (2026-12-27T18:47:18.096Z)

- Result: DONE
- Reason: merged, verify of the merge CLEAN (CLEAN runs/20261227-154649-verify-362846 (28.7 s))
- Run folder: runs/task-0204-shell-gamepad/20261227-154204
- Time: 5.2 min. Tokens: 1.34 M.
