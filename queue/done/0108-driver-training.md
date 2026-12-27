---
id: 0108-driver-training
title: Structural driver and the training scenario - a bot does every move and one full combo
owns:
  - src/drivers/training.ts
  - src/drivers/scenarios.ts
  - src/drivers/index.ts
  - tests/drivers-training.test.ts
  - tests/golden/hashes.json
depends: [0105-core-objects-grab, 0106-core-training, 0107-content-brawler]
timeout_min: 90
merge: authorized
proof:
  - pnpm verify
  - pnpm exec vitest run tests/drivers-training.test.ts
  - pnpm fb run training --seeds 1..10
---

## Goal

Add the structural driver of milestone M2 and the scenario `training`. The bot plays the training room with the real content: it does every move of the brawler on the dummy, then one full combo. This is the acceptance test of M2.

## Acceptance

- `src/drivers/training.ts` has a driver with `structural: true`. It sends only `input` and training commands. It can read the whole state to time its inputs. It has a new instance for each run (`makeDriver`).
- The seed changes the order of the moves and the small delays between inputs, inside the input windows. The driver has its own generator from `createRng` with a salt. It never uses `state.rng`.
- For each move of the style: a `training-reset`, a walk or a jump to the right distance, the motion and the buttons, then a wait until the move and its result end.
- The run also has these parts:
  - Fox fire and crescent tail with the fighter facing left, after a walk to the other side of the dummy.
  - The throw against a dummy in the `guard-all` mode.
  - One combo with the `refill` meter mode: a ground chain of 3 normals or more, then a special, then the hyper.
  - The launcher, a jump cancel, and 2 air normals or more.
- Each cheat has a `driver_assist` event. A training command is not a cheat.
- The scenario has a `check` function. It returns a failure for each of these that is false:
  - Every move id of the style has a `move_started` event, and a `hit` event (or `grab_connected` for the throw).
  - For each ground move with a fixed length that did not get a cancel: the `move_active` tick minus the `move_started` tick equals its `startup`, when no freeze and no hit stop is between them.
  - The chain, special and hyper combo ends as one `combo_ended` with 5 hits or more.
  - The air combo has 3 hits or more in one `combo_ended`.
  - No `command_rejected` event.
  - The run ends with both fighters free on the ground.
- `pnpm fb run training --seeds 1..10` is CLEAN. The report gives the run folder, and the hits, combos and the most combo damage of `summary.json`.
- The scenario has golden hashes for the seeds 1, 2 and 3. Write them with `pnpm fb hashes --write`, and give the reason in the commit message.
- A replay of one run gives MATCH: `pnpm fb replay <run folder>`.

## Notes

- GDD sections 3, 8 and 9. `docs/PROJECT.md`, "Done for the first slice". The blueprint rule: results of a structural driver never count as quality numbers.
- The scenario length: the driver knows when it is done. Give the scenario enough ticks, and let the driver send nothing after its script ends.
- If a move cannot hit or a combo cannot connect because of the content numbers, do not change `content/`. Report STATUS: question, with the move, the frame numbers and what you saw.

## Open questions

- Leave empty if none. If a question is open, the runner does not start this task.

## Runner report (2026-12-27T18:11:07.663Z)

- Result: DONE
- Reason: merged, verify of the merge CLEAN (CLEAN runs/20261227-151041-verify-345081 (26.2 s))
- Run folder: runs/task-0108-driver-training/20261227-145953
- Time: 11.2 min. Tokens: 2.42 M.
