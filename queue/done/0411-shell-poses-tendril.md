---
id: 0411-shell-poses-tendril
title: Body plans 11 - key poses for each move of the style `tendril`
owns:
  - src/shell/rig/**
  - src/shell/anim/**
  - src/shell/view.ts
  - src/shell/effects.ts
  - tests/shell-rig*.test.ts
  - tests/shell-anim*.test.ts
depends: [0405-shell-rig-tentacle, 0408-content-tendril, 0410-shell-poses-ooze]
timeout_min: 120
merge: authorized
proof:
  - pnpm verify
  - pnpm exec vitest run tests/shell-anim.test.ts
  - pnpm fb shots
  - pnpm fb perf --seconds 10
---

## Goal

The fighter `tentacle` shows what it does in each of its moves. Each move of the style `tendril` gets its own key poses on the body plan of this fighter. The player then reads startup, active and recovery from the body.

## Acceptance

This is run 2. The work of run 1 is finished and good: each proof was CLEAN, and the critic gave a PASS. Then the verify of the trial merge had each step ok, but it took 129.9 s, and its budget is 120 s. A second job ran on the PC at that time. No code is at fault. Do these steps in order:

1. Apply the work of run 1: `pnpm exec git apply /home/pc/MEGA/code/furry-beatemup-lab/runs/task-0411-shell-poses-tendril/run1.patch`. If that command is not permitted, read the patch and write its files again.
2. Change nothing in the work of run 1, unless a proof fails.
3. Run each proof command. Each must be CLEAN. If verify is DIRTY only because of its time, look at the load (`cat /proc/loadavg`), wait until it is below 4, and run verify again. Never change a time limit or a budget.
4. Commit. Write the report from the facts of run 1 and of this run. The report of run 1 is in `/home/pc/MEGA/code/furry-beatemup-lab/runs/task-0411-shell-poses-tendril/20261228-034951/builder-report.md`.

The acceptance items of run 1, which the work already meets:


- One clip for each move id of the style `tendril` in `content/moves.json`, as data in `src/shell/anim/`, in the manner of the brawler clips.
- A move clip has three parts: startup, active and recovery. The shell maps `move.frame` to the clip through the frame data of the move (CLAUDE.md, rule 9).
- The pose of the active part puts the limb or the body that hits near the hit box of the move. Check this with `boxes=1` shots.
- The grab at range: one tentacle reaches to the place of the target and stays joined to it during the pull and the hold. The chain bends in a smooth way, and its tip is at the target.
- The test of the clips covers this style: add `tendril` to the list of styles at the top of `tests/shell-anim.test.ts`. Each move id of each style in that list has a clip, and the frame map gives the first active pose at frame `startup + 1`.
- Poses are original, and they fit this creature. Copy no pose of another game.
- Shots of at least 15 different moves in their active part with `p1=tentacle`, with `boxes=1`. Use `--play` steps. Look at each PNG file. The report lists each shot and what it shows.
- `pnpm fb perf --seconds 10 --query 'p1=tentacle&p2=tentacle&seed=1&boxes=1'` is CLEAN, or "not judged" under load with a p95 below 16.7 ms. Task 0404 adds the `--query` option. Look at `end.png`: it must show this fighter.

## Notes

- The new section of this style in `docs/GDD.md` has one line about each move.
- The waits of `--play` use real time and are not exact. For a shot at an exact tick, use `bot=1&skip=N&pause=1` when the bot knows this fighter, or the N key (one tick) after `pause`.
- Bruno decided on 2026-12-27 (docs/RULINGS.md, round 7): the quadruped, the slime and the tentacle creature are playable fighters with full movesets of about 30 moves. The signature rules of this version are the slime devour, the tentacle grab at range and the feral quadruped. The slime mass rule comes later.
- The game is original (CLAUDE.md, "Originality"). Copy no name, pose, effect or sound of another game.
- A move is data, and each rule is general (CLAUDE.md, rule 8): no move id, style id or fighter id in the code.
- Never weaken an old test. When a new rule changes what an old test sees, set up the old test so that it still tests its own rule, and say each change in the report.
- Commit on the task branch only with a CLEAN `pnpm verify`.

## Open questions

## Runner report (2026-12-28T07:37:23.716Z)

- Result: DONE
- Reason: merged, verify of the merge CLEAN (CLEAN runs/20261228-043545-verify-172152 (97.7 s))
- Run folder: runs/task-0411-shell-poses-tendril/20261228-041837
- Time: 18.8 min. Tokens: 2.12 M.
