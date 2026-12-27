---
id: 0305-core-air-spike
title: Core air combo 2 - the air finisher spike with a floor bounce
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
depends: [0304-core-air-movement]
timeout_min: 90
merge: authorized
proof:
  - pnpm verify
  - pnpm fb run training-keys --seeds 1..20
  - pnpm fb run training --seeds 1..10
---

## Goal

An air combo gets a clear end hit. The heavy air normals send the body down hard to the floor. The body bounces one time, and then it is down. Bruno chose this rule on 2026-12-27 ("Air finisher spike").

## Acceptance

- A hit in the move data can have a new optional part `spike`: the speed down, the speed along x, and the speed up of the bounce. The schema and the content check know it. The check refuses a spike with a speed down of 0 or a bounce speed below 0.
- A spike hit on a target in the air sends the target down with that speed. The target keeps the status `launched`. Add no new status.
- When a spiked target reaches the floor, it bounces one time with the bounce speed, and the core emits a new event `bounced` (fighter, by, speed). It can take a hit during the bounce. At the next landing it is knocked down, as a launched body is now.
- One bounce for each combo: a second spike in the same combo gives no bounce. The target is knocked down at once on landing.
- A spike hit on a target on the ground is a normal hit with its knockdown rule of now.
- The attacker of a spike hit gets no hang from rule 1 of task 0304. The attacker falls, so the player lands near the bounce.
- Give `spike` to the two heavy air normals of the brawler (`hammer-fist` and `drop-kick`) in `content/moves.json`. The values are data.
- The rule is general (CLAUDE.md, rule 8): no move id in the code.
- New state fields are integers. Raise the state version, and write the golden hashes again. Give the reason in the commit message.
- The real-input driver ends its air combo of task 0304 with a spike, and then hits the body one time during the bounce. The check of `training-keys` asks for the event `bounced` and for that hit in the same combo, on 20 of 20 seeds.
- At least 12 new tests in the core test files: the spike speed, the bounce, the event, one bounce for each combo, a hit during the bounce, the knockdown after it, and a spike on a target on the ground.
- `docs/GDD.md`, section 7 "Hits" and the two move rows of section 8. `docs/CONTRACT.md`, section 3: the event `bounced`.

## Notes

- Tune by the outcome: the bounce must be high enough and long enough for one normal of a person who lands after the spike. Report the final values with the reason.
- This task owns all core test files and both drivers. Never weaken an old test. Say each change in the report.
- Commit on the task branch only with a CLEAN `pnpm verify`.

## Open questions

## Runner report (2026-12-27T21:19:34.865Z)

- Result: DONE
- Reason: merged, verify of the merge CLEAN (CLEAN runs/20261227-181843-verify-420566 (51.1 s))
- Run folder: runs/task-0305-core-air-spike/20261227-180338
- Time: 15.9 min. Tokens: 4.05 M.
