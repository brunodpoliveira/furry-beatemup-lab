---
id: 0413-core-large-armor
title: Core armor - a large fighter takes light and medium hits with no interrupt
owns:
  - src/core/hits.ts
  - src/core/moves.ts
  - src/core/movement.ts
  - src/core/game.ts
  - src/core/training.ts
  - src/core/contracts/types.ts
  - src/core/contracts/events.ts
  - src/content/schema.ts
  - src/content/check.ts
  - content/rules.json
  - content/fighters.json
  - tests/helpers/bundle.ts
  - tests/core*.test.ts
  - tests/content*.test.ts
  - tests/determinism.test.ts
  - src/drivers/**
  - tests/drivers-*.test.ts
  - tests/golden/hashes.json
  - src/shell/feel.ts
  - src/shell/sound-cues.ts
  - tests/shell-feel.test.ts
  - tests/shell-sound.test.ts
  - docs/GDD.md
  - docs/CONTRACT.md
depends: [0412-driver-roster]
timeout_min: 120
merge: authorized
proof:
  - pnpm verify
  - pnpm fb run roster --seeds 1..10
  - pnpm fb run training-keys --seeds 1..20
---

## Goal

Bruno, 2026-12-27: "large characters stagger when hit (i.e the hit registers but it doesn't interrupt anim/attack)". A fighter with the large body type takes a weak hit and goes on with what it does. The hit still does its damage. This makes a large body feel heavy, and it gives the opponent a reason to use strong hits and throws.

## Acceptance

- Armor is data in `content/rules.json`, for each body type: the strengths of a hit that the armor takes (`light` and `medium` for the large body type, none for the other body types).
- An armored hit: the target takes the damage, and the combo counts it. Both fighters get the hit stop. The target keeps its status, its move and its frame: no hitstun, no launch, no knockdown, no pushback of the target. The attacker gets the pushback.
- A hit of another strength (heavy, special, hyper) interrupts as now. A grab works as now. A guarded hit works as now.
- The armor works in each state where a hit connects: in a move, in a walk, in a dash, in the air and in neutral.
- The hit event says that armor took it (a detail field). The shell gives it its own feel cue and sound cue: a short flinch of the body and a dull sound, clearly not the cue of a normal hit.
- The damage scale and the meter gain of an armored hit are the same as for a normal hit.
- The rule is general (CLAUDE.md, rule 8): it reads the body type and the strength, and no fighter id.
- A large fighter for the test: add a fighter with the body type `large` to `content/fighters.json`, with the brawler style and its own id and name. It is selectable as the player and as the dummy.
- At least 20 new tests: each strength against the large body, the other body types have no armor, a large fighter finishes its move through a jab and hits back, a heavy hit interrupts, a throw works, the combo count, the events.
- The scenario `roster` covers the large fighter, and it does not get longer:
  - Now the driver plays each fighter of the content against each fighter: 25 pairs. A sixth fighter makes 36 pairs, and that is too slow.
  - A player kind is the style, the body plan, the body type, the boxes and the movement of a fighter. A dummy kind is the body plan, the body type and the boxes.
  - The first fighter of the content with a kind stands for that kind. The scenario plays each player kind against each dummy kind one time. Its check reads the kinds from the content, and it asks for each such pair one time.
  - A pure function in `src/drivers/` gives the kinds of a content. It has tests: two fighters with the same data are one kind, and a change of each part of a kind makes a new kind.
  - Set the ticks of `roster` to what its script needs. Its time for one seed does not go above the time of now.
- `docs/GDD.md`: the armor rule in section 7, marked "Proposal, not confirmed by Bruno". Also add these two lines to section 14 (later ideas from Bruno): "A manual mode and an easy mode for combos." and "Game speeds: normal, turbo and turbo 2."
- `docs/CONTRACT.md`, section 3: the new detail field.

## Notes

- Bruno gave the idea, not the numbers. The limits here (light and medium) are the proposal of the lead. Keep each number as data, so Bruno can change it.
- The game is original (CLAUDE.md, "Originality"). Copy no name, pose, effect or sound of another game.
- Never weaken an old test. Say each change of an old test in the report.
- Commit on the task branch only with a CLEAN `pnpm verify`.

- Keep the tests fast: each scenario run is a test of its own, and no new test runs longer than 5 seconds on a PC with a load of 5. Task 0408 made the golden hash test one test for each scenario and seed. Keep it so.
- If a test fails only with "Test timed out" and the load of the PC is high (`cat /proc/loadavg`), it is not a fault of the code. Wait until the load is below 5, then run verify again. Never change a time limit.

## Open questions

## Runner report (2026-12-28T08:33:26.704Z)

- Result: FAILED
- Reason: the builder reported STATUS: blocked
- Run folder: runs/task-0413-core-large-armor/20261228-051507
- Time: 18.3 min. Tokens: 6.67 M.
- The branch task/0413-core-large-armor stays for review.
