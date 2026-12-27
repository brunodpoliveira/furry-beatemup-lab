---
id: 0304-core-air-movement
title: Core air combo 1 - the attacker hangs on an air hit, the follow jump and the double jump
owns:
  - src/core/movement.ts
  - src/core/moves.ts
  - src/core/hits.ts
  - src/core/game.ts
  - src/core/training.ts
  - src/core/contracts/types.ts
  - src/core/contracts/events.ts
  - src/content/schema.ts
  - src/content/check.ts
  - content/rules.json
  - content/moves.json
  - tests/helpers/bundle.ts
  - tests/core*.test.ts
  - tests/content*.test.ts
  - tests/determinism.test.ts
  - src/drivers/keys.ts
  - src/drivers/training.ts
  - tests/drivers-*.test.ts
  - tests/golden/hashes.json
  - docs/GDD.md
  - docs/CONTRACT.md
depends: [0301-core-two-button-window]
timeout_min: 120
proof:
  - pnpm verify
  - pnpm fb run training-keys --seeds 1..20
  - pnpm fb run training --seeds 1..10
---

## Goal

Bruno played the training room and said: "the air juggling is not as tight as it should be". Now the launcher sends the dummy 1.56 m up, a jump reaches 1.31 m, an air hit pops the dummy up 0.23 m, and the attacker falls at full speed. The bot gets 3 air hits. This task adds three rules that Bruno chose on 2026-12-27, so that an air chain connects reliably.

## Acceptance

Rule 1, the attacker hangs on an air hit:

- When a fighter in the air hits a target in the air with a strike, the fall of the attacker stops for a moment. After the hit stop, the attacker and the target stay near the same height for the time of a chain step.
- The values are new rules in `content/rules.json` (for example a hang speed, a count of hang ticks and a gravity part for those ticks). No value is a constant in the code.
- A guarded hit and a hit on a target on the ground give no hang.

Rule 2, the follow jump:

- A jump cancel from a move that launched its target on this hit is a follow jump. It is higher and faster than a normal jump, and it brings the attacker to the launched body with no aim from the player.
- The core sets the speed of the follow jump one time, at its start, from the positions and the speeds of the two fighters and from rule values. Nothing steers the fighter after that. All math is integer math.
- The event `jumped` gets a detail field `kind`: `ground`, `follow` or `air`.

Rule 3, the double jump:

- A fighter has `movement.airJumps` more jumps in the air, with the value 1. A fresh jump press in the air, in a free state, uses one. The held stick gives the direction. The count is full again on landing.
- An air normal can cancel into a jump on hit, when it has the cancel target `jump` in its data. Give that cancel to the six air normals of the brawler in `content/moves.json`.
- A follow jump counts as the ground jump. One air jump is left after it.

All rules:

- The rules are general (CLAUDE.md, rule 8): no move id and no fighter id in the code.
- Add no new status to `FighterStatus`. The shell has a pose for each status of now.
- New state fields are integers. Set the state version to 3 or the next number, and write the golden hashes again with `pnpm fb hashes --write`. Give the reason in the commit message.
- With the new rule values at 0 (no hang, no air jump, follow jump off), the behavior is the behavior of now. A test proves it for each rule.
- The outcome that counts: the real-input driver does this air combo on 20 of 20 seeds, with its human limits: launcher, follow jump, four air normals in a chain, double jump cancel, two more air normals. That is 7 hits or more in one combo. The check of `training-keys` asks for it.
- The driver proves slack: the air chain still connects when each press comes up to 3 ticks later than the first possible tick.
- At least 20 new tests in the core test files.
- `docs/GDD.md`: section 5 (movement) and section 7 (hits) get the three rules and their values. `docs/CONTRACT.md`, section 3: the new detail field of `jumped`, and each new event.

## Notes

- Bruno chose these rules in a question dialog on 2026-12-27: "Attacker hangs on hit", "Launcher follow jump", "Air finisher spike" and "Double jump" ("all of those actually"). Task 0305 adds the spike.
- Tune by the outcome, not by a guess: change the rule values until the combo above connects on all seeds, and report the final values with the reason.
- The numbers of now: launcher `vy` 1300, gravity 54, jump speed 1188, `airHitSpeedY` 500, `gravityStepPermille` 80, jump cancel of the launcher from frame 14 to 35.
- This task owns all core test files and both drivers. A new rule can change what an old test sees. Then set up the old test so that it still tests its own rule. Never weaken an old test. Say each change in the report.
- `src/drivers/training.ts`, line 454: treat the reason `replace` as `cancel` in `checkStartup`, then remove `replaceAsCancel` from `src/drivers/keys.ts` (a lead request of task 0301).
- Commit on the task branch only with a CLEAN `pnpm verify`.

## Open questions

## Runner report (2026-12-27T20:46:01.491Z)

- Result: REVIEW (not merged)
- Reason: reviewed. The trial merge with main 2f3e3f6 is CLEAN (CLEAN runs/20261227-174505-verify-405507 (56.0 s)). Not merged: the branch task/0304-core-air-movement waits for Bruno (pnpm runner merge 0304-core-air-movement).
- Run folder: runs/task-0304-core-air-movement/20261227-172615
- Time: 19.8 min. Tokens: 5.24 M.

## Runner report (2026-12-27T21:03:28.169Z)

- Result: DONE (merged by Bruno)
- Reason: merged, verify of the merge CLEAN (CLEAN runs/20261227-180224-verify-411667 (63.5 s))
- Run folder: runs/task-0304-core-air-movement/20261227-180216-merge
