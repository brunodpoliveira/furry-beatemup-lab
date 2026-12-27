---
id: 0401-plans-foundation
title: Body plans 1 - three new fighters, the fighter selection and their plain bodies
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
  - src/shell/hook.ts
  - src/shell/main.ts
  - src/shell/view.ts
  - src/shell/hud.ts
  - tests/shell-input.test.ts
  - tests/shell-hud.test.ts
depends: [0307-shell-sound]
timeout_min: 120
merge: authorized
proof:
  - pnpm verify
  - pnpm fb run roster --seeds 1..10
  - pnpm fb run training-keys --seeds 1..20
  - pnpm fb shots
---

## Goal

The training room gets three new fighters: a quadruped, a slime and a tentacle creature. The player selects the fighter and the dummy. In this task the new fighters have no moves and no models: they walk, jump, guard and take hits as plain boxes of their own size. Later tasks add their rules, models, moves and poses.

## Acceptance

- `FighterSchema` gets `bodyPlan`: `biped`, `quad`, `slime` or `tentacle`. The fox and the dummy are `biped`.
- `content/fighters.json` gets three fighters with the ids `quad`, `slime` and `tentacle`. Each has its own boxes, measured from its lab model in `art/plans/` (`lab/plans.js` and `lab/skins.js` give the sizes): the quadruped is long and low, the slime is low and wide, the tentacle creature has a tall core. Give each a name of its own.
- `content/styles.json` gets one style for each: `feral`, `ooze` and `tendril`, each with an empty move list for now.
- `FighterSchema` gets an optional `movement` part that replaces values of `rules.movement` for that fighter (walk speeds, jump speed, dash values). The slime is slower than the fox, and the quadruped is faster. The core reads each movement value through one function that knows the fighter.
- Each fighter can be the player or the dummy. The page gets the URL options `p1=<fighter id>` and `p2=<fighter id>`. The defaults are `fox` and `dummy`. A wrong id shows an error on the page and in the hook.
- Two free keys change the fighter of the player and the fighter of the dummy to the next one, and start the room again. The key line and the displays show the names of the two fighters.
- A fighter with no model shows as a plain body of the size of its boxes, with its own color and its name above it. The fox keeps its model.
- A new scenario `roster`: for each pair of player fighter and dummy fighter, a structural driver walks, dashes, jumps, guards and, with the fox as the player, hits the dummy with the full chain and the launcher. No stuck state, and each body takes hits, guards and falls with its own boxes.
- The drivers and the scenarios can take a fighter id for the player and for the dummy.
- At least 20 new tests: the schema, the content check (a wrong plan, a wrong movement value), the movement values of each fighter, the selection, hits on each body.
- Shots: each new fighter as the player and as the dummy, with `boxes=1`. Look at each PNG file. The report lists each shot and what it shows.
- `docs/GDD.md`: a new section for the roster with the four fighters and their body values. `docs/CONTRACT.md`: the new options and keys in section 7.

## Notes

- `README.md`, "The art method test", explains the three body plans of the lab.
- The golden hashes of the old scenarios stay the same if the state of an old run does not change. If they change, say why.
- Bruno decided on 2026-12-27 (docs/RULINGS.md, round 7): the quadruped, the slime and the tentacle creature are playable fighters with full movesets of about 30 moves. The signature rules of this version are the slime devour, the tentacle grab at range and the feral quadruped. The slime mass rule comes later.
- The game is original (CLAUDE.md, "Originality"). Copy no name, pose, effect or sound of another game.
- A move is data, and each rule is general (CLAUDE.md, rule 8): no move id, style id or fighter id in the code.
- Never weaken an old test. When a new rule changes what an old test sees, set up the old test so that it still tests its own rule, and say each change in the report.
- Commit on the task branch only with a CLEAN `pnpm verify`.

## Open questions

## Runner report (2026-12-27T22:51:56.874Z)

- Result: DONE
- Reason: merged, verify of the merge CLEAN (CLEAN runs/20261227-195021-verify-454001 (95.4 s))
- Run folder: runs/task-0401-plans-foundation/20261227-192704
- Time: 24.9 min. Tokens: 9.66 M.
