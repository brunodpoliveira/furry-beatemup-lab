---
id: 0404-shell-rig-slime
title: Body plans 4 - the slime model on its lab body plan, with a pose for each status
owns:
  - src/shell/rig/**
  - src/shell/anim/**
  - src/shell/view.ts
  - src/shell/effects.ts
  - tests/shell-rig*.test.ts
  - tests/shell-anim*.test.ts
  - tools/browser.ts
  - tools/fb.ts
depends: [0403-shell-rig-quad]
timeout_min: 120
merge: authorized
proof:
  - pnpm verify
  - pnpm fb shots
  - pnpm fb perf --seconds 10
---

## Goal

The fighter `slime` shows as its AI 3D model of the lab, not as a plain box. It stands on the `slime` body plan of the lab, with the toon shader and the outline. It has a pose for each status, so it walks, jumps, guards, takes a hit, falls and gets up. The poses of its moves come in a later task.

## Acceptance

- Port to TypeScript in `src/shell/rig/` what this body plan needs from `lab/plans.js`, `lab/core.js`, `lab/bind3d.js`, `lab/soft3d.js`, `lab/parts3d.js` and `lab/skins.js`. Never import `lab/`.
- The slime is a soft body: a chain drives a row of bones (`chainSkin` in `lab/soft3d.js`). It has no legs: it moves by a squash and a stretch of its body, and a jump is a stretch up.
- The view selects the rig of a fighter by its `bodyPlan`, through one registry in `src/shell/rig/`. A body plan with no rig keeps the plain body. The fox rig stays as it is.
- The skeleton, the body plan data and the sampler parts are pure modules: no DOM and no Three.js import. A test checks that.
- The feet or the base of the model are at `pos`. The model faces `facing`. Its size fits the standing box of the fighter in `content/fighters.json`: check it with `boxes=1` shots. The shell converts the axes (`docs/CONTRACT.md`, section 6, last line).
- A clip for each status of `FighterStatus`, and for each movement state that the fighter has (walk forward and back, dash or run, jump up and down). The body moves as this creature moves: write new key poses for it.
- The dummy look (one flat grey color), the white flash of a hit and the shake of task 0306 work on this model.
- `window.__fb.ready` becomes true only after the models of both fighters are in the scene. A model that fails to load adds a line to `errors` and shows the plain body.
- At least 12 new tests: the bone data of the plan, a pose for each status, the same pose for the same input, the size of the model against the box.
- Shots with `p1=slime` and with `p2=slime`: stand, walk, jump, guard, a hit taken, launched, knockdown. Use `--play` steps or the bot. Look at each PNG file. The report lists each shot and what it shows.
- `pnpm fb perf --seconds 10 --query 'p1=slime&p2=slime&seed=1&boxes=1'` is CLEAN, or "not judged" under load with a p95 below 16.7 ms. This PC has a GPU with 2 GB: load each texture one time.

## Notes

Run 3 (2026-12-27). The work is complete. Run 2 passed each check of its builder, and then the verify of the runner failed because of the PC: the load was 21 on 4 cores, and the unit tests hit their time limits. Do this:

1. Apply the work of run 2: `pnpm exec git apply /home/pc/MEGA/code/furry-beatemup-lab/runs/task-0404-shell-rig-slime/run2.patch`. If that command is not permitted, read the patch and write each file.
2. Do not write the rig again, and do not change it without a failure that you can show.
3. The patch has the `--query` option of `pnpm fb perf` in `tools/browser.ts` and `tools/fb.ts`. The lead wrote it.
4. Run `pnpm fb perf --seconds 10 --query 'p1=slime&p2=slime&seed=1&boxes=1'`. Look at `end.png`: it must show two slimes. Put the run id, the p95 and the longest frame in the report.
5. Run `pnpm verify`, and commit on the task branch.
- If a test fails only with "Test timed out" and the load of the PC is high (`cat /proc/loadavg`), it is not a fault of the code. Run verify one more time. Never change a time limit.
- The reports of run 1 and run 2 are in `runs/task-0404-shell-rig-slime/20261227-204009/` and `runs/task-0404-shell-rig-slime/20261227-223159/`. Copy the METRICS and the OPEN points of run 2 into your report.

- `README.md`, "The art method test", has the findings of the lab for each body plan. `lab/main.js` shows how the lab joins the parts.
- The files in `art/plans/` are the models. Vite serves them from the repo root in `pnpm dev`.
- Bruno decided on 2026-12-27 (docs/RULINGS.md, round 7): the quadruped, the slime and the tentacle creature are playable fighters with full movesets of about 30 moves. The signature rules of this version are the slime devour, the tentacle grab at range and the feral quadruped. The slime mass rule comes later.
- The game is original (CLAUDE.md, "Originality"). Copy no name, pose, effect or sound of another game.
- A move is data, and each rule is general (CLAUDE.md, rule 8): no move id, style id or fighter id in the code.
- Never weaken an old test. When a new rule changes what an old test sees, set up the old test so that it still tests its own rule, and say each change in the report.
- Commit on the task branch only with a CLEAN `pnpm verify`.

## Open questions

## Runner report (2026-12-28T04:37:35.954Z)

- Result: DONE
- Reason: merged, verify of the merge CLEAN (CLEAN runs/20261228-013517-verify-50170 (138.3 s))
- Run folder: runs/task-0404-shell-rig-slime/20261228-012712
- Time: 10.4 min. Tokens: 1.24 M.
