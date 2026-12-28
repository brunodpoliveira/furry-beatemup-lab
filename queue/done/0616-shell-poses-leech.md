---
id: 0616-shell-poses-leech
title: Roster - key poses for each move of the style `leech`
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
  - pnpm fb shots --shot stand 'p1=wolf&p2=dummy&seed=1&skip=30&pause=1&boxes=1'
  - pnpm fb perf --seconds 10 --query 'p1=wolf&p2=wolf&seed=1&boxes=1'
  - pnpm fb arcade --seeds 1..5
---

## Goal

The fighter `wolf` (Tithe) shows what it does in each of its moves. Each move of the style `leech` gets its own key poses on the biped skeleton. The player then reads startup, active and recovery from the body.

## Acceptance

Start:

- Apply the stack: `pnpm exec git apply /home/pc/MEGA/code/furry-beatemup-lab/runs/task-0615-content-leech/stack-0615-content-leech.patch`. It holds the work of the tasks of this stack before this one.
- Read `docs/styles/leech.md`, sections 3 and 5. The column "What the body does" of the move list is the brief for the poses of each move.

The clips:

- One clip for each move id of the style `leech` in `content/moves.json`, as data in `src/shell/anim/`, in the manner of the brawler clips. Put the clips of this style in a file of their own.
- A move clip has three parts: startup, active and recovery. The shell maps `move.frame` to the clip through the frame data of the move (CLAUDE.md, rule 9).
- The pose of the active part puts the limb or the body that hits near the hit box of the move. Check this with `boxes=1` shots.
- A style must fit each species: a pose uses the limbs that each biped has. A tail or a wing only follows the body.
- Each new rule of this style shows from the core state: a fighter that the core hides does not show, a fighter in flight has a flight pose, and a held target is where the core puts it.
- Add `leech` to the list `STYLES_WITH_CLIPS` at the top of `tests/shell-anim.test.ts`. Each move id of each style in that list has a clip, and the frame map gives the first active pose at frame `startup + 1`.
- Poses are original. Copy no pose of another game.

Proof:

- Shots of at least 15 different moves in their active part with `p1=wolf` and `boxes=1`. Use `--play` steps with real keys. Look at each PNG file. The report lists each shot and what it shows.
- `pnpm fb perf --seconds 10 --query 'p1=wolf&p2=wolf&seed=1&boxes=1'` is CLEAN, or "not judged" under load with a p95 below 16.7 ms. Look at `end.png`: it must show this fighter.

## Notes

- The content task of this style passed. Read its report first: `/home/pc/MEGA/code/furry-beatemup-lab/runs/task-0615-content-leech/20261228-101811/builder-report.md`. Tithe has 30 move records, and its builder looked at no picture. So look at a picture of each kind of move.
- Its two grabs, Sheepskin and Rag shake, pull the target to 0.60 m in 4 ticks. So the two bodies do not stand at one place in the hold. Show the hold with the jaws at the place of the target.
- The longest move is the hyper with 226 ticks. The style lends Bone picker, and it has no shot and no flight of its own.
- A lent move of a biped style has a clip already: the frame map of the bipeds goes by move id (`src/shell/anim/animate.ts`). So Tithe plays the clip of the style that lends the move. Take one shot of Tithe with a lent move against `p2=protogen`: the grab with `rise + HK`, a wait to the end of the hold, then `rise + LK`.
- A lent move of another body plan has no biped clip. The effects task gives it a plain pose. Do not make such a clip in this task.
- The poses task of the beamtech passed. It is the newest example: `/home/pc/MEGA/code/furry-beatemup-lab/runs/task-0613-shell-poses-beamtech/20261228-094401/builder-report.md`, with `src/shell/anim/beamtech-moves.ts` and `tests/shell-anim-beamtech.test.ts`.
- A free fighter in flight has nine poses now, from one general rule in `src/shell/anim/animate.ts`. The rule reads `flightOf` and the speed of the core, and it names no move and no fighter. If the leech has a flight, give it no second set of flight poses. Check with a picture that it gets these poses.
- The test "ends in the stance" of `tests/shell-anim.test.ts` leaves out a move that starts a flight, because that move ends in the air. Add the new style to the list of that file and to its rig row.
- The test of the beamtech holds the hips within 0.4 m of the core place on each frame of each move. Write the same test for the new style.
- Four shots of that builder came one tick early, and one gave a different move. Read the move name in the picture, and take a missed shot again.
- The content task of the beamtech style passed: `/home/pc/MEGA/code/furry-beatemup-lab/runs/task-0612-content-beamtech/20261228-092655/builder-report.md`. Its builder looked at no picture, so the poses task of each style looks at a picture of each kind of move.
- The poses task of the style `shadow` passed. Read its report too: `/home/pc/MEGA/code/furry-beatemup-lab/runs/task-0610-shell-poses-shadow/20261228-084230/builder-report.md`. Its files `src/shell/anim/shadow-moves.ts` and `tests/shell-anim-shadow.test.ts` show the manner for an air dash, for a move that ends in the air, and for a hyper with many hits (the `more` poses).
- In one cut of that hyper, the body shows about 0.9 m from its hurt box, and it can go into a wall. Do not copy that. Keep each pose of a clip within 0.4 m of the place of the fighter in the core. If a move needs more, give the distance and the cause in the report.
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

## Runner report (2026-12-28T13:51:52.616Z)

- Result: REVIEW (not merged)
- Reason: reviewed. The trial merge with main ba72ce7 is CLEAN (CLEAN runs/20261228-105031-verify-347350 (81.3 s)). Not merged: the branch task/0616-shell-poses-leech waits for Bruno (pnpm runner merge 0616-shell-poses-leech).
- Run folder: runs/task-0616-shell-poses-leech/20261228-103425
- Time: 17.4 min. Tokens: 7.48 M.

## Lead note (2026-12-28)

- Result: DONE. The work is in `main` since 2026-12-28. The lead merged the stack of task 0619-shell-cues-styles on Bruno's word (`docs/RULINGS.md`, round 9).
- Verify of the merged tree: CLEAN, `runs/20261228-132721-verify-432211`. It is the trial merge of task 0619 with `main` ba72ce7, and `main` did not change before the merge.
