---
id: 0105-core-objects-grab
title: Core move types - projectile, beam and grab
owns:
  - src/core/objects.ts
  - src/core/hits.ts
  - tests/core-objects.test.ts
  - tests/core-grab.test.ts
  - tests/core-moves.test.ts
  - tests/core-movement.test.ts
  - tests/core-hits.test.ts
  - tests/golden/hashes.json
depends: [0104-core-hits]
timeout_min: 90
merge: authorized
proof:
  - pnpm verify
  - pnpm exec vitest run tests/core-objects.test.ts tests/core-grab.test.ts
---

## Goal

Add the three move types that are not a plain strike: the projectile, the beam and the grab. Each one is one piece of code that every style shares. The fox fire, the hyper and the throw of the brawler then work from data alone.

## Acceptance

`spawnObject` and `objectsTick` in `src/core/objects.ts`:

- A projectile starts at the owner position plus `facing * offset.x` and `offset.y`, at the depth of the owner. Event `projectile_spawned`.
- Each tick it moves `facing * speed` along x. Its box is `placeBox(hit.box, pos, facing, 1000)`.
- It hits each fighter that is not its owner through `applyHit`, with `attackerStops` false and `from.x` equal to its x. A hit or a guard ends it. `move.result` of the owner follows, when the owner is still in that move.
- It ends at a wall of the room and at the end of `lifeTicks`. Event `projectile_ended` with the reason.
- A beam starts with `ticksLeft` equal to the active frames of the move. Event `beam_started`.
- Its box is `placeBox(beam.box, owner pos, owner facing, bodyScale)`. It hits every `hitEveryTicks` through `applyHit`, with `attackerStops` false.
- It ends with its ticks (`done`), or when the owner is not in that move (`owner_hit`). Event `beam_ended`.

Grabs, in `hitsTick` and `stunTick` of `src/core/hits.ts`:

- A grab resolves one time, on the first active frame of its move.
- It takes the nearest other fighter that is on the ground, in front of the attacker inside `rangeTmm`, inside `depthTmm` in depth, and not in `hitstun`, `blockstun`, `knockdown`, `getup`, `thrown` or a safe range against throws. The guard does not stop it.
- A grab that connects: `grab_connected`, the target has the status `thrown` for `holdTicks` with `heldBy` set, its move ends, and it takes the grab damage through the combo counter with the damage scale.
- When `holdTicks` ends, the target is `launched` with the throw speed away from the attacker, and `heldBy` is -1.
- A grab with no target emits `grab_missed`. The move plays to its end.

Tests (real inputs through `step` with the test bundle):

- `t-shot` makes one projectile on its first active frame. It flies, hits the dummy one time and ends. A second `t-shot` does not start while the first one flies.
- A projectile that misses in depth flies to the wall and ends with the reason `wall` or `life`.
- `t-beam` hits the dummy more than one time. Work out the count that the rules give (50 active ticks, one hit every 3 ticks), write it in the test, and test it.
- `t-jab` into `t-shot` into `t-beam` is one combo.
- `t-throw` takes a dummy that guards. It misses a dummy that is out of range or in `hitstun`.
- The thrown dummy flies, lands, lies and gets up.

## Notes

- GDD sections 7 and 8. A beam hyper and a projectile special of a later style must need no new code: read every number from the move data.
- If the idle golden hashes change, write them with `pnpm fb hashes --write` and give the reason in the commit message.
- This task also owns the test files of earlier core tasks. A new rule can change what an old test sees: for example, a throw now connects, or the dummy now moves. Then set up the old test so that it still tests its own rule (put the dummy out of line with `sim.state.fighters[1]!.pos.z = 2500;`, or set the dummy mode). Never weaken an old test. Say each change in the report.
- Commit on the task branch only with a CLEAN `pnpm verify`.

## Open questions

- Leave empty if none. If a question is open, the runner does not start this task.

## Runner report (2026-12-27T17:50:32.272Z)

- Result: DONE
- Reason: merged, verify of the merge CLEAN (CLEAN runs/20261227-145012-verify-336598 (19.1 s))
- Run folder: runs/task-0105-core-objects-grab/20261227-144401
- Time: 6.5 min. Tokens: 1.59 M.
