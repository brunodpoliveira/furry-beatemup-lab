---
id: 0405-shell-rig-tentacle
title: Body plans 5 - the tentacle creature model on its lab body plan, with a pose for each status
owns:
  - src/shell/rig/**
  - src/shell/anim/**
  - src/shell/view.ts
  - src/shell/effects.ts
  - tests/shell-rig*.test.ts
  - tests/shell-anim*.test.ts
depends: [0404-shell-rig-slime]
timeout_min: 120
merge: authorized
proof:
  - pnpm verify
  - pnpm fb shots
  - pnpm fb perf --seconds 10
---

## Goal

The fighter `tentacle` shows as its AI 3D model of the lab, not as a plain box. It stands on the `tentacle` body plan of the lab, with the toon shader and the outline. It has a pose for each status, so it walks, jumps, guards, takes a hit, falls and gets up. The poses of its moves come in a later task.

## Acceptance

- Port to TypeScript in `src/shell/rig/` what this body plan needs from `lab/plans.js`, `lab/core.js`, `lab/bind3d.js`, `lab/soft3d.js`, `lab/parts3d.js` and `lab/skins.js`. Never import `lab/`.
- The tentacle creature is one core model and one straight tentacle model. The one tentacle model makes all six chains (`lab/plans.js`, `TENT`). The thick end of a tentacle is its root. It walks on some tentacles and holds the others up.
- The view selects the rig of a fighter by its `bodyPlan`, through one registry in `src/shell/rig/`. A body plan with no rig keeps the plain body. The fox rig stays as it is.
- The skeleton, the body plan data and the sampler parts are pure modules: no DOM and no Three.js import. A test checks that.
- The feet or the base of the model are at `pos`. The model faces `facing`. Its size fits the standing box of the fighter in `content/fighters.json`: check it with `boxes=1` shots. The shell converts the axes (`docs/CONTRACT.md`, section 6, last line).
- A clip for each status of `FighterStatus`, and for each movement state that the fighter has (walk forward and back, dash or run, jump up and down). The body moves as this creature moves: write new key poses for it.
- The dummy look (one flat grey color), the white flash of a hit and the shake of task 0306 work on this model.
- `window.__fb.ready` becomes true only after the models of both fighters are in the scene. A model that fails to load adds a line to `errors` and shows the plain body.
- At least 12 new tests: the bone data of the plan, a pose for each status, the same pose for the same input, the size of the model against the box.
- Shots with `p1=tentacle` and with `p2=tentacle`: stand, walk, jump, guard, a hit taken, launched, knockdown. Use `--play` steps or the bot. Look at each PNG file. The report lists each shot and what it shows.
- `pnpm fb perf --seconds 10 --query 'p1=tentacle&p2=tentacle&seed=1&boxes=1'` is CLEAN, or "not judged" under load with a p95 below 16.7 ms. Task 0404 adds the `--query` option. Look at `end.png`: it must show this fighter. This PC has a GPU with 2 GB: load each texture one time.

## Notes

- `README.md`, "The art method test", has the findings of the lab for each body plan. `lab/main.js` shows how the lab joins the parts.
- The files in `art/plans/` are the models. Vite serves them from the repo root in `pnpm dev`.
- Bruno decided on 2026-12-27 (docs/RULINGS.md, round 7): the quadruped, the slime and the tentacle creature are playable fighters with full movesets of about 30 moves. The signature rules of this version are the slime devour, the tentacle grab at range and the feral quadruped. The slime mass rule comes later.
- The game is original (CLAUDE.md, "Originality"). Copy no name, pose, effect or sound of another game.
- A move is data, and each rule is general (CLAUDE.md, rule 8): no move id, style id or fighter id in the code.
- Never weaken an old test. When a new rule changes what an old test sees, set up the old test so that it still tests its own rule, and say each change in the report.
- Commit on the task branch only with a CLEAN `pnpm verify`.

## Open questions

## Runner report (2026-12-28T05:03:57.707Z)

- Result: DONE
- Reason: merged, verify of the merge CLEAN (CLEAN runs/20261228-020225-verify-62103 (91.9 s))
- Run folder: runs/task-0405-shell-rig-tentacle/20261228-013738
- Time: 26.3 min. Tokens: 6.01 M.
