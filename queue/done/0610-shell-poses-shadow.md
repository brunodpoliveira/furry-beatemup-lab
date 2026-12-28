---
id: 0610-shell-poses-shadow
title: Roster - key poses for each move of the style `shadow`
owns:
  - docs/styles/**
  - docs/GDD.md
  - docs/CONTRACT.md
  - art/species/**
  - content/moves.json
  - content/styles.json
  - content/fighters.json
  - content/rules.json
  - src/content/schema.ts
  - src/content/check.ts
  - src/core/**
  - src/drivers/**
  - src/shell/rig/**
  - src/shell/anim/**
  - src/shell/view.ts
  - src/shell/effects.ts
  - src/shell/hud.ts
  - src/shell/main.ts
  - src/shell/sound.ts
  - src/shell/sound-cues.ts
  - src/shell/feel.ts
  - tests/core*.test.ts
  - tests/content*.test.ts
  - tests/drivers-*.test.ts
  - tests/shell-rig*.test.ts
  - tests/shell-anim*.test.ts
  - tests/shell-skins*.test.ts
  - tests/shell-hud.test.ts
  - tests/shell-sound.test.ts
  - tests/shell-feel.test.ts
  - tests/determinism.test.ts
  - tests/golden/hashes.json
  - tests/helpers/bundle.ts
  - src/arcade/**
  - content/arcade.json
  - tests/arcade*.test.ts
  - docs/ARCADE.md
  - eslint.config.js
  - tests/lint-boundaries.test.ts
  - arcade.html
  - src/shell/arcade/**
  - tests/shell-arcade*.test.ts
  - tools/browser.ts
  - tools/fb.ts
  - tools/arcade.ts
  - tests/tools-arcade.test.ts
depends: []
timeout_min: 120
proof:
  - pnpm verify
  - pnpm exec vitest run tests/shell-anim.test.ts
  - pnpm fb shots --shot stand 'p1=sergal&p2=dummy&seed=1&skip=30&pause=1&boxes=1'
  - pnpm fb perf --seconds 10 --query 'p1=sergal&p2=sergal&seed=1&boxes=1'
  - pnpm fb arcade --seeds 1..5
---

## Goal

The fighter `sergal` (Gloam) shows what it does in each of its moves. Each move of the style `shadow` gets its own key poses on the biped skeleton. The player then reads startup, active and recovery from the body.

## Acceptance

Start:

- Apply the stack: `pnpm exec git apply /home/pc/MEGA/code/furry-beatemup-lab/runs/task-0609-content-shadow/stack-0609-content-shadow.patch`. It holds the work of the tasks of this stack before this one.
- Read `docs/styles/shadow.md`, sections 3 and 5. The column "What the body does" of the move list is the brief for the poses of each move.

The clips:

- One clip for each move id of the style `shadow` in `content/moves.json`, as data in `src/shell/anim/`, in the manner of the brawler clips. Put the clips of this style in a file of their own.
- A move clip has three parts: startup, active and recovery. The shell maps `move.frame` to the clip through the frame data of the move (CLAUDE.md, rule 9).
- The pose of the active part puts the limb or the body that hits near the hit box of the move. Check this with `boxes=1` shots.
- A style must fit each species: a pose uses the limbs that each biped has. A tail or a wing only follows the body.
- Each new rule of this style shows from the core state: a fighter that the core hides does not show, a fighter in flight has a flight pose, and a held target is where the core puts it.
- Add `shadow` to the list `STYLES_WITH_CLIPS` at the top of `tests/shell-anim.test.ts`. Each move id of each style in that list has a clip, and the frame map gives the first active pose at frame `startup + 1`.
- Poses are original. Copy no pose of another game.

Proof:

- Shots of at least 15 different moves in their active part with `p1=sergal` and `boxes=1`. Use `--play` steps with real keys. Look at each PNG file. The report lists each shot and what it shows.
- `pnpm fb perf --seconds 10 --query 'p1=sergal&p2=sergal&seed=1&boxes=1'` is CLEAN, or "not judged" under load with a p95 below 16.7 ms. Look at `end.png`: it must show this fighter.

## Notes

- The content task of this style passed. Read its report too: `/home/pc/MEGA/code/furry-beatemup-lab/runs/task-0609-content-shadow/20261228-082446/builder-report.md`. It gives the move list as built, with two air dashes, the teleport and the two shots.
- The hyper of this style is long: 9 hits and 248 ticks with its hit stop. A later task can make it shorter. Build its clip so that each hit has its own pose, and the clip does not depend on the number of the hits.
- The core task of the rules 3 to 7 passed. Read its report: `/home/pc/MEGA/code/furry-beatemup-lab/runs/task-0608-core-rules-b/20261228-080842/builder-report.md`, part OPEN, point 3.
- The shell shows an air dash as a ground dash, with dust (`src/shell/feel.ts`), and the display calls it "Dash" (`src/shell/hud.ts`). This task gives the air dash its own pose. The effect and the display name come in the effects task.
- A warp moves the fighter on one frame. The poses before and after the warp must read as one move: a pose that leaves, then a pose that arrives.
- The poses task of the bruiser passed. Read its report first: `/home/pc/MEGA/code/furry-beatemup-lab/runs/task-0605-shell-poses-bruiser/20261228-071746/builder-report.md`.
- Its clips file `src/shell/anim/bruiser-moves.ts` and its test `tests/shell-anim-bruiser.test.ts` show the manner for this task: one clip file and one test file for the style, and a test of a limb against the hit box on each active frame.
- The L, M and H forms of a special can share a clip. Their frame data makes them different.
- The rig does not drive the fingers, so a fist shows as an open paw. Do not repair that in this task.
- A box can go farther than the body, for a shot or a quake. A later task adds the effect for it. Do not stretch a limb to fill such a box.
- An effect or a sound for a new event of the core is not in this task. A later task adds them.
- The waits of `--play` are in ticks and are not exact. The shot tool stops the clock for the picture, so do not send the pause key.
- This task has no merge marker. Its branch waits for Bruno in review.
- The roster work is a stack: this branch holds the work of the roster tasks before it and its own work. Make two commits.
- The stack also holds the cabinet of the arcade tasks 0501 to 0506 (`arcade.html`, `src/arcade/`, `src/shell/arcade/`) and the faster state copy of the lead. Their files are in `owns` for the commit `stack base`.
- If your work breaks a test of the cabinet, repair the cause. Change a file of the cabinet only for that, and say each such change in the report.
- First apply each patch of the part "Start" and commit the result at once, with the subject `stack base`. Change no file before that commit.
- Then do the task, and commit your own work in a second commit.
- For the critic: the diff against main holds the whole stack, and the runner cuts it at 80,000 characters. The work of this task is the last commit. Read it with `git show --stat HEAD` and `git show HEAD -- <path>`.
- The `owns` list is the list of the whole stack. In this task, change only: `src/shell/anim/**`, `src/shell/rig/**`, `src/shell/view.ts`, `src/shell/effects.ts`, `tests/shell-anim*.test.ts`, `tests/shell-rig*.test.ts`. The report names each file that this task changed.
- An old test in a file outside that list can fail because of your change. If the file is in `owns`, repair that test so that it still tests its own rule. Change nothing more in that file, and say the change in the report.
- The designs in `docs/styles/` are proposals that Bruno did not confirm. Write "Proposal, not confirmed by Bruno" at the top of each new GDD section.
- The game is original (CLAUDE.md, "Originality"). Copy no name, pose, effect or sound of another game.
- A move is data, and each rule is general (CLAUDE.md, rule 8): no move id, style id or fighter id in the code.
- Never weaken an old test. When a new rule changes what an old test sees, set up the old test so that it still tests its own rule, and say each change in the report.
- Keep the tests fast: no new test runs longer than 5 seconds on a PC with a load of 5. A test that runs many seeds or many fighters is one test for each.
- If a test fails only with "Test timed out" and the load of the PC is high (`cat /proc/loadavg`), it is not a fault of the code. Run verify one more time. Never change a time limit.
- Commit on the task branch only with a CLEAN `pnpm verify`.

## Open questions

## Runner report (2026-12-28T12:02:17.540Z)

- Result: REVIEW (not merged)
- Reason: reviewed. The trial merge with main ba72ce7 is CLEAN (CLEAN runs/20261228-090115-verify-293511 (62.0 s)). Not merged: the branch task/0610-shell-poses-shadow waits for Bruno (pnpm runner merge 0610-shell-poses-shadow).
- Run folder: runs/task-0610-shell-poses-shadow/20261228-084230
- Time: 19.8 min. Tokens: 6.94 M.

## Lead note (2026-12-28)

- Result: DONE. The work is in `main` since 2026-12-28. The lead merged the stack of task 0619-shell-cues-styles on Bruno's word (`docs/RULINGS.md`, round 9).
- Verify of the merged tree: CLEAN, `runs/20261228-132721-verify-432211`. It is the trial merge of task 0619 with `main` ba72ce7, and `main` did not change before the merge.
