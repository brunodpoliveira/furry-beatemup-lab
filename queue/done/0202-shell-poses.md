---
id: 0202-shell-poses
title: Shell poses - key poses for each status and each move of the brawler
owns:
  - src/shell/anim/**
  - src/shell/view.ts
  - tests/shell-anim.test.ts
depends: [0201-shell-rig, 0108-driver-training]
timeout_min: 120
merge: authorized
proof:
  - pnpm verify
  - pnpm exec vitest run tests/shell-anim.test.ts
  - pnpm fb shots
---

## Goal

The fox shows what it does: it walks, dashes, jumps, guards, attacks, takes a hit, falls and gets up. Each move of the brawler has its own key poses. The player then reads startup, active and recovery from the body.

## Acceptance

- `src/shell/anim/` holds the key poses as data, for the sampler of task 0201: one clip for each status of `FighterStatus`, and one clip for each move id in `content/moves.json`.
- A move clip has three parts: startup, active and recovery. The shell maps `move.frame` to the clip through the frame data of the move. So a change of frame data in the content keeps the pose in time with the rules (CLAUDE.md, rule 9).
- The pose of the active part puts the hand, the foot or the body near the hit box of the move. Check this with `boxes=1` shots.
- Loops (idle, walk, guard walk) use `statusTicks`. The walk shows forward and back with the facing locked.
- Hit stop and the freeze of the hyper hold the pose.
- A test proves that each status and each move id of the content has a clip, and that the frame map gives the first active pose at frame `startup + 1`.
- Poses are original. Never copy a pose of another game (CLAUDE.md, "Originality").
- Take a shot of at least 12 different moves in their active part with `pnpm fb shots --shot ... --play ...`, with `boxes=1`. Look at each PNG file. The report lists each shot and what it shows.
- `pnpm fb perf --seconds 10` is CLEAN, or "not judged" under load with a p95 below 16.7 ms.

## Notes

- GDD section 8 has the move list with a line about each move. GDD section 11 gives the count: 4 to 8 key poses for each move.
- `lab/moves.js` shows the format of the lab for key poses (idle, combo, spin, beam). Use it as the format, and write new poses.
- The tail follows with a lag in the lab (`TAIL` in `lab/core.js`). Keep that.
- `--play` steps: `down:KeyD`, `up:KeyD`, `tap:KeyU`, `wait:30`. The page pauses after the last step.

## Open questions

## Runner report (2026-12-27T18:32:22.748Z)

- Result: DONE
- Reason: merged, verify of the merge CLEAN (CLEAN runs/20261227-153142-verify-356373 (40.1 s))
- Run folder: runs/task-0202-shell-poses/20261227-151108
- Time: 21.2 min. Tokens: 4.99 M.
