---
id: 0205-driver-keys
title: Real-input driver - the training script through the key layout, and the bot mode of the page
owns:
  - src/drivers/keys.ts
  - src/drivers/scenarios.ts
  - src/drivers/index.ts
  - src/shell/main.ts
  - tests/drivers-keys.test.ts
  - tests/golden/hashes.json
depends: [0108-driver-training, 0204-shell-gamepad]
timeout_min: 90
merge: authorized
proof:
  - pnpm verify
  - pnpm fb run training-keys --seeds 1..20
  - pnpm exec vitest run tests/drivers-keys.test.ts
---

## Goal

A driver plays the training room as a player does: it holds and releases keys, and the key layout of the shell makes the commands. It proves that a person can do each move, each combo and the hyper with the real inputs. The page also shows this driver with `bot=1`.

## Acceptance

- `src/drivers/keys.ts`: a driver that is not structural. For each tick it gives a set of key codes of `KEYMAP`. The commands come only from `inputFromKeys` and `inputCommand` of `src/shell/input.ts`.
- The driver never reads a future state and never writes the state. It sends no `driver_assist` event. It uses the training commands (reset, dummy mode, meter mode) only where the training keys of the page send them.
- The driver has human limits: a key press lasts 2 ticks or more, a motion uses 2 ticks or more for each stick step, and the seed changes these times a little.
- A new scenario `training-keys` in `src/drivers/scenarios.ts`. Its check is the "Done for the first slice" list of `docs/PROJECT.md`:
  - No stuck state on 20 seeds.
  - Each move of the brawler hits the dummy at least one time in the sweep.
  - One chain combo into a special into the hyper counts as one combo.
  - One launcher, a jump cancel and an air combo count as one combo.
- The measured startup, active and recovery of each move are equal to its data. Read them from the events `move_started`, `move_active`, `move_recovery` and `move_ended`.
- `bot=1` in the page: `main.ts` takes the key set of this driver in place of the keyboard. The picture then shows the script. `skip=N` and `pause=1` work with it, so a shot is the same each time.
- Take shots with `pnpm fb shots --shot ... 'seed=1&bot=1&skip=N&pause=1'` at 4 different ticks of the script. Look at each PNG file. The report lists each shot and what it shows.
- The golden hashes of the new scenario are in `tests/golden/hashes.json`, with the reason in the commit message.

## Notes

- `src/drivers/training.ts` is the structural driver of M2. Use its script as the list of what to do. Do not change it.
- `docs/CONTRACT.md`, section 2: a driver imports only the core, the content and the pure shell modules.
- If a move or a combo is not possible with human limits, do not weaken the check. Report the move, the frame numbers and the cause as an open point for the designer.

## Open questions

## Runner report (2026-12-27T19:11:27.543Z)

- Result: DONE
- Reason: merged, verify of the merge CLEAN (CLEAN runs/20261227-161044-verify-374763 (42.5 s))
- Run folder: runs/task-0205-driver-keys/20261227-154719
- Time: 24.1 min. Tokens: 5.85 M.
