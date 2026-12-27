---
id: 0102-core-movement
title: Core movement - walk, depth, facing lock, guard status, dash, jump, gravity, walls
owns:
  - src/core/movement.ts
  - tests/core-movement.test.ts
  - tests/golden/hashes.json
depends: [0101-core-input]
timeout_min: 90
merge: authorized
proof:
  - pnpm verify
  - pnpm exec vitest run tests/core-movement.test.ts
---

## Goal

Fill in `src/core/movement.ts`. The fighter then walks in the belt, turns, locks its facing with guard, dashes, jumps and lands. Fighters do not overlap and stay in the room.

## Acceptance

`movementTick`, for a fighter on the ground with the status `neutral` or `guard`:

- Guard held gives the status `guard`. Else `neutral`. Use `setStatus`.
- With no guard, a held x that is not the facing turns the fighter and emits `facing_changed`. With guard, the facing stays.
- The speed is `held.x * walkSpeedX` and `held.z * walkSpeedZ`. In `guard`, both use `lockWalkPermille`.
- A fresh press of jump calls `startJump` with the held x, and uses the press.
- In `neutral`: two changes to `fwd = 1` inside `dashTapTicks`, the second on this tick, start a dash (`dash_started`, back false).
- In `guard`: the same with `fwd = -1` starts a back dash (`dash_started`, back true).

Other rules:

- `dash`: x speed `facing * dashSpeed` for `dashTicks`, then `neutral`. `backdash`: `-facing * backdashSpeed` for `backdashTicks`, then `neutral`. A jump press in a dash starts a jump.
- `startJump`: y speed `jumpSpeedY`, x speed `dirX * jumpSpeedX`, z speed 0, `grounded` false, status `air`, `chainUsed` empty, event `jumped`.
- In the air (any status): y speed goes down by `gravity` each tick. For the status `launched`, gravity uses `combo.gravityPermille` with `mulPermille`. The depth does not change.
- Landing: when y reaches 0 with a y speed below 0, y is 0, `grounded` is true, and `landed` is emitted. The status `air` becomes `neutral` with x speed 0. A fighter in a move gets `move.landedAtFrame = move.frame`. A `launched` fighter keeps its status: `hits.ts` handles it.
- On the ground with the status `move`: the position adds the speed. Movement does not change the speed (`moves.ts` sets it).
- On the ground with `hitstun`, `blockstun`, `knockdown` or `getup`: the size of the x speed goes down by `friction` each tick, to 0. The z speed is 0.
- `thrown`: no movement.
- `pushTick`: two fighters on the ground whose push boxes overlap move apart along x, half each. A fighter at a wall does not move, and the other one takes the whole distance. Then each fighter stays inside the room in x and z, by its push box. A `thrown` fighter is left out.

Tests:

- The jump of the rules has its apex between 1.28 m and 1.32 m and lands after 43 to 45 ticks.
- Walk left turns the fighter. Walk left with guard held does not turn it, and it moves at 60% speed.
- A dash and a back dash start from the tap rule and end after their ticks.
- Two fighters that walk into each other do not overlap. A fighter that walks into a wall stops.
- Tests set up states with `createGame` and the functions of this module, with no dependence on moves or hits.

## Notes

- GDD sections 5 and 6. Units: `docs/CONTRACT.md` section 6. Box helpers: `src/core/geometry.ts`.
- Read inputs only through `src/core/input.ts`.
- If the idle golden hashes change, write them with `pnpm fb hashes --write` and give the reason in the commit message.

## Open questions

- Leave empty if none. If a question is open, the runner does not start this task.

## Runner report (2026-12-27T17:15:31.127Z)

- Result: DONE
- Reason: merged, verify of the merge CLEAN (CLEAN runs/20261227-141511-verify-315514 (18.8 s))
- Run folder: runs/task-0102-core-movement/20261227-140951
- Time: 5.7 min. Tokens: 0.81 M.
