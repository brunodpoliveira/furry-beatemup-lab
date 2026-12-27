---
id: 0201-shell-rig
title: Shell rig - the lab skeleton, the sampler and the fox model on the two fighters
owns:
  - src/shell/rig/**
  - src/shell/view.ts
  - tests/shell-rig.test.ts
depends: [0102-core-movement]
timeout_min: 90
merge: authorized
proof:
  - pnpm verify
  - pnpm exec vitest run tests/shell-rig.test.ts
  - pnpm fb shots
---

## Goal

The two fighters show as the fox model of the lab, not as boxes. The model stands on the skeleton of the lab, with the toon shader and the outline. This task gives one standing pose. Task 0202 adds the poses of each status and move.

## Acceptance

- Port to TypeScript in `src/shell/rig/`: the skeleton, the body plan and `sample` of `lab/core.js`, the model loader of `lab/model3d.js`, and the toon material and the outline of `lab/soft3d.js`. Port only what the fox biped needs. Never import `lab/`.
- The skeleton and the sampler are pure modules: no DOM and no Three.js import. `tests/shell-rig.test.ts` covers them with at least 8 tests (bone lengths, body scale, a sampled pose is the same for the same input).
- `view.ts` loads `art/model3d/fox_rigged.glb` one time and uses it for the two fighters. The dummy has the same model in one flat grey color (GDD section 11).
- The feet of the model are at `pos`, the model faces `facing`, and its height is the height of the standing hurt box. The shell converts the axes (`docs/CONTRACT.md`, section 6, last line).
- `greybox=1` keeps the boxes of the skeleton view and loads no model file. The boxes of `boxes=1` still draw on top of the model.
- `window.__fb.ready` becomes true only after the model is in the scene. A model that fails to load adds a line to `errors`.
- `pnpm fb shots` is CLEAN. Look at each PNG file. The report says what each one shows.
- `pnpm fb perf --seconds 10` is CLEAN, or "not judged" under load with a p95 below 16.7 ms.

## Notes

- `README.md` explains the method of the lab. `lab/main.js` shows how the lab joins the parts.
- The view exports `fighterGroup(id)`. Keep the `View` interface, and add to it when you must.
- The model file has 9.7 MB. Vite serves it from the repo root in `pnpm dev`. A build for release is a later task.
- This PC has a GPU with 2 GB. Load the texture one time and share the geometry.

## Open questions

## Runner report (2026-12-27T17:36:57.567Z)

- Result: DONE
- Reason: merged, verify of the merge CLEAN (CLEAN runs/20261227-143636-verify-330702 (20.4 s))
- Run folder: runs/task-0201-shell-rig/20261227-142818
- Time: 8.7 min. Tokens: 2.30 M.
