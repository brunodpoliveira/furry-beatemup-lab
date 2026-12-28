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

Run 2 (2026-12-27). Run 1 built the full slime rig, and the critic failed it for one item only: no perf run had the slime on the screen. The perf tool had no option for that. Do this:

1. Apply the work of run 1, which also has the new perf option: `pnpm exec git apply /home/pc/MEGA/code/furry-beatemup-lab/runs/task-0404-shell-rig-slime/run1-plus-perf.patch`. If that command is not permitted, read the patch and write each file.
2. Do not write the rig again. Read the diff, and change only what is wrong.
3. The patch adds `--query` to `pnpm fb perf` in `tools/browser.ts` and `tools/fb.ts`. The lead wrote and tested it: two slimes gave a p95 of 8.1 ms under high load.
4. Run `pnpm fb perf --seconds 10 --query 'p1=slime&p2=slime&seed=1&boxes=1'`. Look at `end.png`: it must show two slimes. Put the run id, the p95 and the longest frame in the report.
5. Run the perf command one more time if the longest frame is above 100 ms. Report both values. A long frame under high load does not fail the task, but say what you found about its cause.
6. Run `pnpm verify`, and commit on the task branch.
- The report of run 1 is in `runs/task-0404-shell-rig-slime/20261227-204009/builder-report.md`. The critic report is next to it. Keep the OPEN points of run 1 in your report.

- `README.md`, "The art method test", has the findings of the lab for each body plan. `lab/main.js` shows how the lab joins the parts.
- The files in `art/plans/` are the models. Vite serves them from the repo root in `pnpm dev`.
- Bruno decided on 2026-12-27 (docs/RULINGS.md, round 7): the quadruped, the slime and the tentacle creature are playable fighters with full movesets of about 30 moves. The signature rules of this version are the slime devour, the tentacle grab at range and the feral quadruped. The slime mass rule comes later.
- The game is original (CLAUDE.md, "Originality"). Copy no name, pose, effect or sound of another game.
- A move is data, and each rule is general (CLAUDE.md, rule 8): no move id, style id or fighter id in the code.
- Never weaken an old test. When a new rule changes what an old test sees, set up the old test so that it still tests its own rule, and say each change in the report.
- Commit on the task branch only with a CLEAN `pnpm verify`.

## Open questions

## Runner report (2026-12-28T02:04:35.272Z)

- Result: FAILED
- Reason: proof failed: "pnpm verify" (exit 1), see proof-1.log
- Run folder: runs/task-0404-shell-rig-slime/20261227-223159
- Time: 32.5 min. Tokens: 2.87 M.
- The branch task/0404-shell-rig-slime stays for review.
