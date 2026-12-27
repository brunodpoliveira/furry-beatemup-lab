---
id: 0107-content-brawler
title: Content - the 30 move records of the brawler and its style list
owns:
  - content/moves.json
  - content/styles.json
  - tests/content-brawler.test.ts
depends: []
timeout_min: 90
merge: authorized
proof:
  - pnpm fb content-check
  - pnpm verify
  - pnpm exec vitest run tests/content-brawler.test.ts
---

## Goal

Write the move list of GDD section 8 as data: 6 normals, 6 air normals, 2 command normals, 4 specials with 3 strengths each, 1 throw and 1 hyper. With one hyper record for each punch, that is 30 records in `content/moves.json`, and their ids in the `brawler` style of `content/styles.json`. Bruno accepted the list and the names in round 3.

## Acceptance

- `pnpm fb content-check` is CLEAN.
- The startup, active and recovery frames, the damage and the inputs equal the tables of GDD section 8. A test reads the JSON and compares them with a table in the test.
- Ids are kebab-case from the GDD names: `jab`, `shin-kick`, `sky-upper`, `fox-fire-l`, `fox-fire-m`, `fox-fire-h`, and so on. An air normal has the id of its GDD name, for example `air-jab`.
- The light, medium and heavy record of a special use the punch or the kick of that strength. The hyper has three records too, one for each punch, with the same data: `nine-tail-flare-l`, `-m` and `-h`. So any punch gives the hyper, and the list has 30 records.
- Chain steps: LP 1, LK 2, MP 3, MK 4, HP 5, HK 6, on the ground and in the air.
- Cancels follow the table "Cancels" of GDD section 7: normals into the chain, command normals, specials and the hyper on hit or on guard, in the active and recovery frames. The launcher into jump on hit, in its recovery frames. Air normals into the chain. Specials into the hyper in their active frames and the first 8 recovery frames.
- Types: fox fire is `projectile` with `max` 1. Dash kicks is `rush` with 2, 3 and 4 hit windows and self motion, and its last hit has `knockdown`. Rising fang has self motion with a `vy`, `endsOnLanding`, and a safe range of 6 frames on the heavy one only. Scruff toss is `grab`. Nine-tail flare is `beam` with a freeze of 30 ticks, a cost of 1000, 50 active frames, and a box 6 m long.
- Crescent tail has a hit box that reaches behind the fighter and a wide depth.
- The numbers that the GDD does not give are proposals: boxes, hit stun, block stun, push, launch speeds, recovery of the specials. Choose them so that these are true, and prove each one in the test from the numbers alone:
  - On hit, every ground normal leaves enough hit stun for the next chain step to combo: `hitStun` is above the startup of the slowest later step that it chains into, counted from the first cancel frame.
  - A light normal is at most 2 frames worse than even on guard. A heavy normal is negative on guard.
  - The reach grows from light to heavy, and kicks reach more than punches of the same strength.
  - No hit box is longer than 2.2 m, except the beam.
- List every proposal number in your report, in one table.

## Notes

- GDD sections 7 and 8. The schema and its comments: `src/content/schema.ts`. The check rules: `src/content/check.ts`. Read them, do not edit them.
- `tests/helpers/bundle.ts` has one test move of each type. Use them as examples of the shape.
- Every name is the GDD name. Invent no new name.
- Lengths are integer tenths of a millimetre: 1 m is 10000.

## Open questions

- Leave empty if none. If a question is open, the runner does not start this task.

## Runner report (2026-12-27T17:09:48.697Z)

- Result: DONE
- Reason: merged, verify of the merge CLEAN (CLEAN runs/20261227-140922-verify-313163 (25.8 s))
- Run folder: runs/task-0107-content-brawler/20261227-140100
- Time: 8.8 min. Tokens: 1.81 M.
