---
id: 0402-core-plan-rules
title: Body plans 2 - core rules for the run, the grab at range, the hold with hits and the devour
owns:
  - src/core/movement.ts
  - src/core/moves.ts
  - src/core/hits.ts
  - src/core/objects.ts
  - src/core/input.ts
  - src/core/game.ts
  - src/core/context.ts
  - src/core/geometry.ts
  - src/core/training.ts
  - src/core/contracts/types.ts
  - src/core/contracts/events.ts
  - src/content/schema.ts
  - src/content/check.ts
  - content/rules.json
  - content/moves.json
  - content/styles.json
  - content/fighters.json
  - tests/helpers/bundle.ts
  - tests/core*.test.ts
  - tests/content*.test.ts
  - tests/determinism.test.ts
  - src/drivers/**
  - tests/drivers-*.test.ts
  - tests/golden/hashes.json
  - docs/GDD.md
  - docs/CONTRACT.md
depends: [0401-plans-foundation]
timeout_min: 120
merge: authorized
proof:
  - pnpm verify
  - pnpm fb run roster --seeds 1..10
  - pnpm fb run training-keys --seeds 1..20
  - pnpm fb run training --seeds 1..10
---

## Goal

The three body plans need rules that the brawler does not have. This task adds them to the core as general, data-driven rules, and proves them with test moves. The real moves of the three styles come in the content tasks.

## Acceptance

The run (for the feral quadruped):

- A fighter can have a run in place of the dash, as data of the fighter. Two taps forward start it. It goes on while forward is held, and it ends on release, on a turn, on a jump or on a move. A jump from a run is longer.
- A move can ask for the run in its data ("only from a run"). The move selection knows it.

The grab at range (for the tentacle creature):

- A grab move can have a far grab box and a pull: when the grab connects, the target moves to the hold point of the attacker in a fixed count of ticks. The target has the status `thrown` during the pull and the hold.
- A grab move can ask for a target in the air, on the ground or both, as data.
- After the hold, the data gives the end: a throw with a speed, a slam on the floor with a bounce, or a release near the attacker.

The hold with hits (for the pounce of the quadruped and the devour of the slime):

- A grab can do more than one hit during its hold: a count, a gap in ticks and a damage for each. Each hit is an event and counts in the combo.
- A move of the type `rush` or a strike can start a grab when it touches the target: the data joins the two ("on hit, grab").
- A grab can end with the target down on the floor at the place of the attacker (a pin).

The devour (for the slime):

- A grab can hide the target for its hold: the data has a flag. The target has no body box in that time. The core emits the flag in the grab events, so the shell can hide the model. At the end the target comes out with the throw speed of the data.

All rules:

- Each rule is a field of `MoveSchema` or `FighterSchema`, with a check in `src/content/check.ts` that refuses wrong values (for example a pull of 0 ticks, a hold hit after the hold ends).
- Use the status values of now. Add a new status only if no rule of now can hold the state, and then give it a pose rule for the shell in the report.
- New state fields are integers. Raise the state version, and write the golden hashes again with the reason in the commit message.
- Test moves in `tests/helpers/bundle.ts` cover each rule. At least 40 new tests in the core test files: each rule, each end type, a guard against each grab, the combo count of hold hits, a grab on a target in the air, a whiff, and the behavior of now for a brawler grab.
- Throw beats guard, and a throw never comes from a chain: both rules of now stay for all grabs, except "on hit, grab", which is a strike first.
- `docs/GDD.md`, section 7: the new rules and data fields. `docs/CONTRACT.md`, section 3: each new event and detail field.

## Notes

- Bruno decided on 2026-12-27 (docs/RULINGS.md, round 7): the quadruped, the slime and the tentacle creature are playable fighters with full movesets of about 30 moves. The signature rules of this version are the slime devour, the tentacle grab at range and the feral quadruped. The slime mass rule comes later.
- The game is original (CLAUDE.md, "Originality"). Copy no name, pose, effect or sound of another game.
- A move is data, and each rule is general (CLAUDE.md, rule 8): no move id, style id or fighter id in the code.
- Never weaken an old test. When a new rule changes what an old test sees, set up the old test so that it still tests its own rule, and say each change in the report.
- Commit on the task branch only with a CLEAN `pnpm verify`.

## Open questions

## Runner report (2026-12-27T23:20:02.317Z)

- Result: DONE
- Reason: merged, verify of the merge CLEAN (CLEAN runs/20261227-201817-verify-462345 (104.0 s))
- Run folder: runs/task-0402-core-plan-rules/20261227-195158
- Time: 28.1 min. Tokens: 5.62 M.
