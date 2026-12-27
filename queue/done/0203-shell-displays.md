---
id: 0203-shell-displays
title: Shell displays - the training displays of GDD section 10 and the plain hit effects
owns:
  - src/shell/hud.ts
  - src/shell/effects.ts
  - src/shell/main.ts
  - tests/shell-hud.test.ts
depends: [0108-driver-training]
timeout_min: 90
merge: authorized
proof:
  - pnpm verify
  - pnpm exec vitest run tests/shell-hud.test.ts
  - pnpm fb shots
---

## Goal

The training room shows what a player needs to learn a combo: the inputs, the frame data, the combo count and the meter. A hit and a guard show as a plain effect. The lead skeleton has text panels only.

## Acceptance

- Each display of GDD section 10 is there, and reads well at 1280 x 720: input history (20 entries, arrows and button names, ticks held), frame data, combo, meter (3 bars), motion.
- The frame data display has a bar for the last move: one cell for each frame, with a color for startup, active and recovery, and a mark at the frame of the hit.
- The health of the dummy shows as a bar. The combo display shows hits, damage and the scale of the next hit while the combo runs, and the totals after `combo_ended`.
- Split the logic from the DOM: a pure function builds the display model from the state and the events. `tests/shell-hud.test.ts` covers it with at least 8 tests.
- `effects.ts`: plain shapes that start from the events `hit`, `guarded`, `launched`, `knocked_down`, `projectile_ended`, `beam_started` and `freeze_started`. An effect lives for a fixed count of ticks and never changes the state.
- The training keys stay: B, P, N, R, M, 1 to 4. R with guard held resets with the dummy at the wall. A line on the page lists the keys.
- `hud=0` hides all displays and effects text.
- Take shots after real inputs with `pnpm fb shots --shot ... --play ...`: a 3 hit chain, a guarded hit with the dummy in guard mode, and the hyper. Look at each PNG file. The report lists each shot and what it shows.

## Notes

- `docs/CONTRACT.md`, section 3, has the events and their detail fields. Section 7 has the shell rules.
- The effects draw in the Three.js scene of `view.ts`. Use `View.scene`. Do not change `view.ts`: write a lead request if the interface lacks a part.
- The dummy mode `guard-all` is key 3.

## Open questions

## Runner report (2026-12-27T18:42:03.862Z)

- Result: DONE
- Reason: merged, verify of the merge CLEAN (CLEAN runs/20261227-154140-verify-360700 (23.3 s))
- Run folder: runs/task-0203-shell-displays/20261227-153224
- Time: 9.7 min. Tokens: 2.96 M.
