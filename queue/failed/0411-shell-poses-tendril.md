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

## Runner report (2026-12-28T07:16:00.356Z)

- Result: FAILED
- Reason: verify of the trial merge was DIRTY, see merge-verify.log. main did not change.
- Run folder: runs/task-0411-shell-poses-tendril/20261228-034951
- Time: 26.2 min. Tokens: 7.73 M.
- The branch task/0411-shell-poses-tendril stays for review.
