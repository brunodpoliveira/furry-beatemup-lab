---
id: 0104-core-hits
title: Core hits - strikes, guard, hit stop, stun, launch, knockdown, combo, damage scale, meter gain
owns:
  - src/core/hits.ts
  - tests/core-hits.test.ts
  - tests/golden/hashes.json
depends: [0103-core-moves]
timeout_min: 90
merge: authorized
proof:
  - pnpm verify
  - pnpm exec vitest run tests/core-hits.test.ts
---

## Goal

Fill in `applyHit`, `stunTick` and the strike part of `hitsTick` in `src/core/hits.ts`. A strike then hits the dummy, the dummy reacts, and the combo counts.

## Acceptance

`hitsTick` (strikes and rushes):

- For each fighter with a move, each hit window that holds the frame of now is tested against each other fighter that is not in `hitLog` for that window.
- The hit box is `placeBox(hit.box, pos, facing, bodyScale)`. The target box is `hurtBox`. A hit needs `overlap`.
- All overlaps of the tick are found first, then applied in the order of the attacker id.
- A result that is not `miss` goes into `hitLog`, and `move.result` keeps the best of `whiff`, `guard`, `hit`.

`applyHit`:

- `miss` for a target in `knockdown`, `getup` or `thrown`, in a safe range of its move against strikes, or in the first `backdashSafeTicks` of a back dash.
- Guard: the target is on the ground with the status `guard`, or in `blockstun` with guard held. Result `guard`: chip of `chipPermille` for the strengths `special` and `hyper` only, `blockstun` for `hit.blockStun`, a push of `guardPushPermille`, meter gain of `guardGainPermille`, event `guarded`.
- Hit: the damage is `mulPermille(hit.damage, combo.scalePermille)`. Health does not go below 0. The combo adds the hit. Hit n of a combo has 100% below `scaleFromHit`, then loses `scaleStepPermille` for each hit, down to `scaleMinPermille`.
- A move of the target ends with `move_ended`, reason `hit`.
- A target in the air, or a hit with `launch`: the status `launched`, `grounded` false, `knockdownOnLanding` true, event `launched`. The speed is the launch speed away from `from.x`. With no launch: x speed from `push`, y speed `airHitSpeedY`. A target that was in the air before the hit adds `gravityStepPermille` to `combo.gravityPermille`.
- Else a hit with `knockdown`: the status `knockdown` for `knockdownTicks`, event `knocked_down`.
- Else: `hitstun` for `hit.hitStun`, and the x speed is `push` away from `from.x`.
- Hit stop of `rules.hit.hitStop` for the strength: always for the target, and for the attacker when `from.attackerStops` is true.
- The attacker gains `rules.meter.gain` for the strength, to the cap of `bars * barPoints`, with `meter_changed`.
- The events `hit` and `guarded` carry the fields of `docs/CONTRACT.md`, with the frame advantage.

`stunTick`:

- `hitstun` and `blockstun` count down, then the fighter is `neutral`.
- A `launched` fighter that is on the ground goes to `knockdown` (`knocked_down`), with speed 0.
- `knockdown` counts down to `getup`, `getup` counts down to `neutral` with `got_up`.
- The combo on a fighter ends when its hits are above 0 and its status is not `hitstun`, `launched` or `thrown`: `combo_ended`, then the combo resets to 0 hits and 1000 permille two times. For a fighter with the control `dummy`, `state.training.comboEndedTick` gets the tick.

Tests (each one plays real inputs through `step` with the test bundle, after it puts the player in range):

- `t-jab` hits the dummy on the tick of its first active frame, one time. The dummy loses 30 health and has 14 ticks of `hitstun` after the hit stop.
- The `hit` event of `t-jab` has the advantage `hitStun - (active + recovery - 1)`.
- A dummy with guard held guards: no damage from a normal, chip from `t-rush`.
- A hit box that overlaps in x and y but not in depth misses.
- `t-jab` then `t-hook` is a combo of 2 hits with one `combo_ended`. A combo of 4 hits gives hit 3 at 90% and hit 4 at 80%.
- `t-upper` launches. The dummy lands, lies for `knockdownTicks`, gets up, and no hit touches it on the floor.
- The attacker and the target freeze for the hit stop: the move frame of the attacker does not advance in it.

## Notes

- GDD sections 6 and 7 ("Body boxes", "Hits"). Grabs come in task 0105, which also owns this file after this task.
- Change a status only through `setStatus`.
- If the idle golden hashes change, write them with `pnpm fb hashes --write` and give the reason in the commit message.

## Open questions

- Leave empty if none. If a question is open, the runner does not start this task.

## Runner report (2026-12-27T17:28:16.674Z)

- Result: FAILED
- Reason: the builder reported STATUS: blocked
- Run folder: runs/task-0104-core-hits/20261227-142123
- Time: 6.9 min. Tokens: 1.82 M.
- The branch task/0104-core-hits stays for review.
