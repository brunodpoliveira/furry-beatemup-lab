---
id: 0619-shell-cues-styles
title: Roster - an effect, a sound and a display for each new event of the five styles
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
  - pnpm exec vitest run tests/shell-sound.test.ts tests/shell-hud.test.ts tests/shell-feel.test.ts
  - pnpm fb shots
  - pnpm fb perf --seconds 10 --query 'p1=protogen&p2=sergal&seed=1&bot=1&boxes=1'
  - pnpm fb arcade --seeds 1..5
---

## Goal

The player sees and hears each new rule of the five styles: armor that takes a hit, a warp, an air dash, a buff, flight, a drain and a borrowed move. Each effect starts from a core event. The shell decides no outcome.

## Acceptance

Start:

- Apply the stack: `pnpm exec git apply /home/pc/MEGA/code/furry-beatemup-lab/runs/task-0618-driver-styles/stack-0618-driver-styles.patch`. It holds the work of the tasks of this stack before this one.
- Read `docs/styles/CORE-RULES.md`, sections 14 and 17, and the event table of `docs/CONTRACT.md`, section 3.

This is run 2. Run 1 did the whole work, and each proof command passed. The runner stopped it for one reason: its new test file `tests/shell-shots.test.ts` is not in `owns`. That was a fault of this task file: a note of the lead permitted that name, and the list of the runner did not.

- First make the commit `stack base`, as the notes say.
- Then apply the work of run 1: `pnpm exec git apply /home/pc/MEGA/code/furry-beatemup-lab/runs/task-0619-shell-cues-styles/own-run1.patch`. The lead checked that it applies on the stack.
- Give the new test file a name that `owns` has: move `tests/shell-shots.test.ts` to `tests/shell-anim-shots.test.ts`. Change no test in it.
- Read the report of run 1: `/home/pc/MEGA/code/furry-beatemup-lab/runs/task-0619-shell-cues-styles/20261228-124633/builder-report.md`. Do not do the work again. Change no look, color, sound or test of run 1.
- The acceptance lines below describe the work that run 1 did. In this run, they are a list to check, not work to do.
- The runner removed the picture folders of run 1. Take set A of that report again with one command: `bash /home/pc/MEGA/code/furry-beatemup-lab/runs/design/lead/shots/effects-a.sh`. It is the `pnpm fb shots` call for the 20 pictures of set A. Look at each picture. The lead ran it on the work of run 1, and each picture came.
- Run each proof command, and commit only with a CLEAN `pnpm verify`.
- In the report, give the tables of run 1 again (the looks, set A with the new run folder) and its parts OPEN and LEAD-REQUESTS. Say that the pictures of the sets B and C are gone. Say what this run changed: the file name.

For each new event, or new detail of an event, of the five styles:

- An effect in `src/shell/effects.ts`, made in code: armor that takes a hit, the two ends of a warp, an air dash, the start and the end of a buff, a drain from the target to the attacker.
- A sound cue in `src/shell/sound-cues.ts` with a synth recipe in `src/shell/sound.ts`. No sample file.
- A feel rule in `src/shell/feel.ts` where the event is an impact. An armored hit shakes less than a clean hit.

The training displays, in `src/shell/hud.ts`:

- The buff of each fighter with its ticks left, and the flight time left.
- The armor hits that the move of now has left.
- The borrowed style, when a fighter has one.

The view:

- A fighter in flight has a shadow on the floor under it, as each fighter in the air has.
- A borrowed move of another body plan shows a plain pose of the biped, as `docs/styles/leech.md` says.

The shots:

- Each shot of the game shows as the same yellow ball now (`projectileGeometry` in `src/shell/view.ts`). The lead saw it in pictures of the night needle, the falling needle and the creeping fault.
- Give each shot of the five new styles its own look, made in code. Use a table by move id in a new pure module of `src/shell/anim/`, with the ball as the default. The shots of the old styles keep the ball.
- A shot with a speed up or down points along its path.
- PROPOSED looks: the needles of the style `shadow` are thin dark darts with a pale edge. The creeping fault of the style `bruiser` is a low wave of stone at the floor. Choose a look for each other shot from the text of its move in `docs/styles/`.
- A test checks that each move of the five styles that has a projectile has a row in the table. The report gives the look of each shot.

Proof:

- New tests for each cue, each display and each feel rule, in the manner of the tests of now.
- Shots with `bot=1` at exact ticks, one for each effect and one for each new look of a shot. Find the ticks from the events of a run. Look at each PNG file. The report lists each shot and what it shows.
- `pnpm fb perf` with two new fighters and the bot is CLEAN, or "not judged" under load with a p95 below 16.7 ms.

## Notes

- The core task of the rules 10 and 11 passed: `/home/pc/MEGA/code/furry-beatemup-lab/runs/task-0614-core-rules-d/20261228-100229/builder-report.md`. Its event for a drain is `drained`. Its part OPEN, point 1, is for this task: a cue for the drain, a display for the borrow, and a plain pose for a lent move of another body plan.
- The content task of the leech passed: `/home/pc/MEGA/code/furry-beatemup-lab/runs/task-0615-content-leech/20261228-101811/builder-report.md`. The lead saw the borrow with real keys: `/home/pc/MEGA/code/furry-beatemup-lab/runs/20261228-103555-shots-340356/borrow-lance.png` shows Tithe with the beam of the beamtech. A lent move of a biped style plays its own clip, because the frame map of the bipeds goes by move id.
- For a shot of a drain of health, the attacker needs less than full health. The training room cannot lower the health of the player. Use a `bot=1` shot of two fighters at a tick from the events of a run.
- The poses task of the beamtech passed: `/home/pc/MEGA/code/furry-beatemup-lab/runs/task-0613-shell-poses-beamtech/20261228-094401/builder-report.md`. Its part OPEN names four things with no effect and no sound: the spark of a bolt, the column of light, the fire at the feet in a flight, and the end of a flight.
- The column of light (Beacon pillar) is a strike with a hit box far from the body, and it is not a projectile. The picture shows nothing at the place of that box: `/home/pc/MEGA/code/furry-beatemup-lab/runs/20261228-100241-shots-323905/beacon-pillar-m.png`. Give such a strike an effect at its box. Use a table by move id, in the manner of the looks of the shots.
- The flight pose changes in one tick when the stick changes, as the walk does. A blend is not in this task.
- The core task of the rules 8 and 9 passed: `/home/pc/MEGA/code/furry-beatemup-lab/runs/task-0611-core-rules-c/20261228-090253/builder-report.md`. Its part OPEN, point 2, is for this task: the shell has no cue for `buff_started` and `buff_ended`, and no display for the time of a buff.
- `buff_ended` has a reason: `time`, `replaced`, `hit`, `landing` or `input`. After `replaced`, a `buff_started` follows on the same tick: do not play the end cue and the start cue together.
- The ticks left of a buff are in the state (`buff.ticksLeft` of the fighter). `flightOf` in `src/core/buff.ts` says if the buff is a flight.
- The poses task of the style `shadow` passed: `/home/pc/MEGA/code/furry-beatemup-lab/runs/task-0610-shell-poses-shadow/20261228-084230/builder-report.md`. Its clips for the air dash and the warp exist now (`src/shell/anim/shadow-moves.ts`). The warp has a pose that sinks into the floor and a pose that comes up: time each end effect of the warp to these poses.
- The core task of the rules 3 to 7 left a point for this task: `/home/pc/MEGA/code/furry-beatemup-lab/runs/task-0608-core-rules-b/20261228-080842/builder-report.md`, part OPEN, point 3.
- The shell has no cue for the events `warped` and `air_dash_ended`. It shows an air dash with the dust of a ground dash (`src/shell/feel.ts`), and the display calls it "Dash" (`src/shell/hud.ts`). Give each one its own effect, sound and display name here.
- A hit that the armor of a move takes has `armor: 'move'` in its `hit` event, with `armorLeft`. The armor of a large body has `armor: true`. The shell reads only `armor === true` now (`src/shell/feel.ts`). Give the move armor its effect and its sound in this task.
- Task 0622 changed two things in `src/shell/anim/`: `/home/pc/MEGA/code/furry-beatemup-lab/runs/task-0622-content-hold-places/20261228-113751/builder-report.md`. The shared pose of a held biped is near upright now (`statuses.ts`), and the clip of the hyper of the style `shadow` has 7 hits (`shadow-moves.ts`). Keep both.
- Since that task, each grab moves its target to a hold place in front of the attacker. An effect at a held target reads the place of the target from the state, as the view does.
- The lead checked the left side with real keys (`/home/pc/MEGA/code/furry-beatemup-lab/runs/20261228-115951-shots-387649`): when a fighter looks to the left, each old effect shows on its left side, where the hit is. Each new effect must do the same. Take one shot of a new effect with a fighter that looks to the left.
- The bots task passed: `/home/pc/MEGA/code/furry-beatemup-lab/runs/task-0618-driver-styles/20261228-115700/builder-report.md`. Each new fighter has a key scenario now: `training-keys-dragon`, `training-keys-bear`, `training-keys-sergal`, `training-keys-protogen` and `training-keys-wolf`.
- With `bot=1`, the page plays that scenario for the fighter of `p1`. For the dragon, the sergal and the wolf, the bot also plays the dummy, so the armor takes a hit, the warp goes through a shot and the drain gives health.
- The table "Pictures" of that report gives a tick with seed 1 for each of these: the armor hit (4454), the warp (815 and 819), the air dash (275), the shot from flight (6633), the beam special (1045), the drain (1046), the sheepskin hold (170) and the borrowed shot (323). Your work can move no tick, because the shell decides no outcome.
- The pictures of that builder are in `/home/pc/MEGA/code/furry-beatemup-lab/runs/task-0618-driver-styles/builder-shots/20261228-123838-shots-401444`. They show each of these moments with no new effect.
- `src/shell/main.ts` calls `withOpponent` of the drivers for `bot=1` since that task. Do not change that call.
- Shell effects start from core events (CLAUDE.md, rule 4). The shell never writes core state.
- `src/shell/sound-cues.ts` and `src/shell/feel.ts` are pure modules: no DOM, no clock, no random source.
- This task has no merge marker. Its branch waits for Bruno in review.
- The roster work is a stack: this branch holds the work of the roster tasks before it and its own work. Make two commits.
- The stack also holds the cabinet of the arcade tasks 0501 to 0506 (`arcade.html`, `src/arcade/`, `src/shell/arcade/`) and the faster state copy of the lead. Their files are in `owns` for the commit `stack base`.
- If your work breaks a test of the cabinet, repair the cause. Change a file of the cabinet only for that, and say each such change in the report.
- First apply each patch of the part "Start" and commit the result at once, with the subject `stack base`. Change no file before that commit.
- Then do the task, and commit your own work in a second commit.
- For the critic: the diff against main holds the whole stack, and the runner cuts it at 80,000 characters. The work of this task is the last commit. Read it with `git show --stat HEAD` and `git show HEAD -- <path>`.
- The `owns` list is the list of the whole stack. In this task, change only: `src/shell/effects.ts`, `src/shell/sound.ts`, `src/shell/sound-cues.ts`, `src/shell/feel.ts`, `src/shell/hud.ts`, `src/shell/view.ts`, `src/shell/anim/**`, and the test files of these modules that `owns` has: `tests/shell-anim*.test.ts`, `tests/shell-hud.test.ts`, `tests/shell-sound.test.ts` and `tests/shell-feel.test.ts`. The report names each file that this task changed.
- An old test in a file outside that list can fail because of your change. If the file is in `owns`, repair that test so that it still tests its own rule. Change nothing more in that file, and say the change in the report.
- The designs in `docs/styles/` are proposals that Bruno did not confirm. Write "Proposal, not confirmed by Bruno" at the top of each new GDD section.
- The game is original (CLAUDE.md, "Originality"). Copy no name, pose, effect or sound of another game.
- A move is data, and each rule is general (CLAUDE.md, rule 8): no move id, style id or fighter id in the code.
- Never weaken an old test. When a new rule changes what an old test sees, set up the old test so that it still tests its own rule, and say each change in the report.
- Keep the tests fast: no new test runs longer than 5 seconds on a PC with a load of 5. A test that runs many seeds or many fighters is one test for each.
- If a test fails only with "Test timed out" and the load of the PC is high (`cat /proc/loadavg`), it is not a fault of the code. Run verify one more time. Never change a time limit.
- Commit on the task branch only with a CLEAN `pnpm verify`.

## Open questions

## Runner report (2026-12-28T16:30:07.084Z)

- Result: REVIEW (not merged)
- Reason: reviewed. The trial merge with main ba72ce7 is CLEAN (CLEAN runs/20261228-132721-verify-432211 (164.8 s)). Not merged: the branch task/0619-shell-cues-styles waits for Bruno (pnpm runner merge 0619-shell-cues-styles).
- Run folder: runs/task-0619-shell-cues-styles/20261228-131253
- Time: 17.2 min. Tokens: 2.02 M.

## Lead note (2026-12-28)

- Result: DONE. The work is in `main` since 2026-12-28. The lead merged the stack of task 0619-shell-cues-styles on Bruno's word (`docs/RULINGS.md`, round 9).
- Verify of the merged tree: CLEAN, `runs/20261228-132721-verify-432211`. It is the trial merge of task 0619 with `main` ba72ce7, and `main` did not change before the merge.
