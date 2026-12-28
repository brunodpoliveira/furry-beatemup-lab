---
id: 0618-driver-styles
title: Roster - the bots play each of the five new styles, and each move of each style does its work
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
  - pnpm fb run training-keys-dragon --seeds 1..20
  - pnpm fb run training-keys-bear --seeds 1..20
  - pnpm fb run training-keys-sergal --seeds 1..20
  - pnpm fb run training-keys-protogen --seeds 1..20
  - pnpm fb run training-keys-wolf --seeds 1..20
  - pnpm fb shots
  - pnpm fb arcade --seeds 1..5
---

## Goal

A bot proves that a person can do each move of each new style. The real-input driver plays the training script for the dragon, the bear, the sergal, the protogen and the wolf, as it does for the other fighters.

## Acceptance

Start:

- Apply the stack: `pnpm exec git apply /home/pc/MEGA/code/furry-beatemup-lab/runs/task-0622-content-hold-places/stack-0622-content-hold-places.patch`. It holds the work of the tasks of this stack before this one.
- Read section 6 (the combos) of each file `docs/styles/<style>.md`, and section 17 of `docs/styles/CORE-RULES.md`.

The driver:

- The real-input driver builds its script from the data of the style of the player. It has no list of move ids.
- The driver has a plan for the charge motion (task 0604) and for the circle motion (task 0617). Tests of the stack play the whole script of the fighter with the air dash, with the flight and with the borrow on seeds 1 to 3 (`tests/drivers-roster.test.ts`).
- Give the driver a plan for each input that it still does not have. The checks of the scenarios below show which ones.
- It plays through the key map of the page, with the limits of a person that the driver has now.

The scenarios:

- One scenario for each new fighter: `training-keys-dragon`, `training-keys-bear`, `training-keys-sergal`, `training-keys-protogen` and `training-keys-wolf`.
- The check of each is the check of `training-keys`: no stuck state on 20 seeds, and each measured startup, active and recovery count is equal to its data.
- Each move of the style does its work at least one time: a strike hits, a grab holds, a shot flies, and a move with no hit gives its event (a warp, a buff, a flight).
- Each scenario also asks for the signature of its style:
  - `bruiser`: a move with armor takes a hit and lands its own hit.
  - `grappler`: each of its grabs connects, on the ground and in the air.
  - `shadow`: the warp goes through a shot, and an air dash goes into an air normal.
  - `beamtech`: a shot from flight, and the beam special.
  - `leech`: a drain gives health, and a borrowed special hits.
- Each scenario asks for one ground chain into a special into the hyper, and one air combo, when the data of the style makes them possible. If the data does not, report the move, the frame numbers and the cause as an open point. Do not weaken the check.
- `bot=1` in the page plays the script of the fighter of `p1`.
- If a move is not possible with human limits, do not change the content. Report the move, the frame numbers and the cause for the designer.

Proof:

- Shots with the bot at exact ticks: 4 for each new fighter, at ticks where its signature and its hyper show. Find the ticks from the events of a run. Look at each PNG file. The report lists each shot and what it shows.
- The golden hashes of the new scenarios are in `tests/golden/hashes.json`, with the reason in the commit message.
- Each scenario and seed is a test of its own in `tests/drivers-*.test.ts` and in `tests/determinism.test.ts`.

## Notes

- The task of the circle motion passed: `/home/pc/MEGA/code/furry-beatemup-lab/runs/task-0617-core-rules-e/20261228-105219/builder-report.md`. Each driver has a plan for the circle, with GRD held (`src/drivers/keys.ts`, `src/drivers/training.ts`). This task needs no new plan for it.
- The lead ran the cabinet loop on 300 seeds after that task. The mean score of Burl went from 25,064 to 23,032, and the lead did not look for the cause. Find the cause before you change the plan of the grappler.
- Since task 0624, a press in a hit stop or in a freeze starts its move on the first free tick. The report: `/home/pc/MEGA/code/furry-beatemup-lab/runs/task-0624-core-input-stop/20261228-111945/builder-report.md`. The drivers press after the hit stop, so the cabinet loop gave the same 300 results before that task and after it. A plan can now press at the hit, if that makes it simpler.
- Since task 0623, the first direction of a motion can be held for any time. A plan does not need a release of the stick before a motion.
- The content task of the leech passed: `/home/pc/MEGA/code/furry-beatemup-lab/runs/task-0615-content-leech/20261228-101811/builder-report.md`. Its part OPEN says: the key driver does no ground combo with Tithe. The driver looks for a shot or a special with the quarter circle back, and this style has neither.
- The lead ran the cabinet loop on 300 seeds with the leech moves and the old bots: Tithe has a mean score of 23,174 in 33 games, and 17,328 in its worst game. With the style of the fox, its mean was 25,960.
- The leech has a borrow: after its grab special connects, the input of that grab gives a special of the style of the target. A general plan for it reads `buff.style` of the fighter state and `lends` of the styles. It names no move, no style and no fighter.
- The content task of the beamtech style left open points for this task: `/home/pc/MEGA/code/furry-beatemup-lab/runs/task-0612-content-beamtech/20261228-092655/builder-report.md`, part OPEN. In a probe on 6 seeds, Beacon pillar M and H never hit, and Slant bolt hit on one seed only. The driver does not pick the right distance for them.
- The cabinet loop on 300 seeds with the moves of the beamtech style and the old bots: no run failed. The protogen had a mean score of 18,029 in 38 games, and 10,463 in its worst game. With the style of the fox, its mean was 26,195.
- The lead ran the cabinet loop on 300 seeds with the moves of the shadow style and the old bots: no run failed, and the sergal had a mean score of 17,398 in 37 games. With the style of the fox, its mean was 25,496. Give the mean score of each fighter with a new style in the report, from `pnpm fb arcade --seeds 1..300`.
- The content task of the shadow style left open points for this task too: `/home/pc/MEGA/code/furry-beatemup-lab/runs/task-0609-content-shadow/20261228-082446/builder-report.md`, part OPEN.
- `checkTrainingKeys` does not fit that style: the teleport has no hit, the falling needle often misses, and an air recovery counts as a landing recovery. The drivers can also pick the air shot for a ground combo. Repair each point in a general way.
- No arcade seed of 1 to 5 picks the sergal. Add a test that plays a cabinet game with each fighter that has a new style.
- Never change `STATUS_CAP`, `QUIET_CAP` or `WAIT_CAP` in `src/drivers/keys.ts`. They are rules of the judge, and only Bruno changes them. Task 0622 made the hyper of the shadow style shorter for that reason.
- The report of task 0622: `/home/pc/MEGA/code/furry-beatemup-lab/runs/task-0622-content-hold-places/20261228-113751/builder-report.md`. The hyper of the style `shadow` takes 208 ticks now, and no single move of that fighter is longer than 240 ticks.
- One point stays open from that task. A ground chain into a special into that hyper keeps the status `move` for 262 to 268 ticks, with no break. `checkStuck` counts from one `status_changed` event to the next, so it reads that combo as a stuck state.
- Do not change how `checkStuck` counts. It is a rule of the judge too, and the lead asks Bruno about it.
- For a style with such a long combo, the scenario asks for the longest form that stays below the cap: for example the chain into the special, and the hyper after a short chain. Report the ticks of each form, and list the full combo as an open point.
- For the same cause, the fighter with the air dash has no row in the test "has no stuck state" of `tests/drivers-roster.test.ts`. Add the row only if it passes with no change of the judge.
- Since task 0622, each grab moves its target to a hold place: 0.60 m from a normal attacker, 0.75 m from a large one. Four throws now land their target farther: Quarry toss 1.8 m, Windthrow 2.1 m, Nightfall toss 2.15 m, Static hurl 3.0 m. A plan that walks to the target after a throw needs the new distance.
- The content task of the grappler left an open point for this task too: `/home/pc/MEGA/code/furry-beatemup-lab/runs/task-0606-content-grappler/20261228-073235/builder-report.md`, part OPEN.
- With `bear` as the player, the scenario `training` waits about 400 ticks at two places, and `training-keys` does not end in 7,500 ticks. The bots do not know the style. Repair this for each new style, and add a test for it.
- The content task of the bruiser left open points for this task. Read the part OPEN of its report: `/home/pc/MEGA/code/furry-beatemup-lab/runs/task-0604-content-bruiser/20261228-070006/builder-report.md`.
- That task gave the key driver a general charge plan (`src/drivers/keys.ts`). The drivers charge only before a single move, and no bot plays a combo of the bruiser yet. This task adds that.
- The air combo of the key bot has 8 or 9 hits. Check it for each new style. A style with no such route gets the air route of its own design.
- `docs/styles/CORE-RULES.md` and `docs/styles/ROSTER.md` still say that the key driver needs a charge plan, and `ROSTER.md` says "Design" for each fighter. Correct these lines to the state of the code.
- Task 0412 made the driver read the style data for the quadruped, the slime and the tentacle creature. Build on that code.
- This task has no merge marker. Its branch waits for Bruno in review.
- The roster work is a stack: this branch holds the work of the roster tasks before it and its own work. Make two commits.
- The stack also holds the cabinet of the arcade tasks 0501 to 0506 (`arcade.html`, `src/arcade/`, `src/shell/arcade/`) and the faster state copy of the lead. Their files are in `owns` for the commit `stack base`.
- If your work breaks a test of the cabinet, repair the cause. Change a file of the cabinet only for that, and say each such change in the report.
- First apply each patch of the part "Start" and commit the result at once, with the subject `stack base`. Change no file before that commit.
- Then do the task, and commit your own work in a second commit.
- For the critic: the diff against main holds the whole stack, and the runner cuts it at 80,000 characters. The work of this task is the last commit. Read it with `git show --stat HEAD` and `git show HEAD -- <path>`.
- The `owns` list is the list of the whole stack. In this task, change only: `src/drivers/**`, `src/shell/main.ts`, `tests/drivers-*.test.ts`, `tests/determinism.test.ts`, `tests/golden/hashes.json`, `docs/GDD.md`, `docs/styles/CORE-RULES.md` and `docs/styles/ROSTER.md`. The report names each file that this task changed.
- An old test in a file outside that list can fail because of your change. If the file is in `owns`, repair that test so that it still tests its own rule. Change nothing more in that file, and say the change in the report.
- The designs in `docs/styles/` are proposals that Bruno did not confirm. Write "Proposal, not confirmed by Bruno" at the top of each new GDD section.
- The game is original (CLAUDE.md, "Originality"). Copy no name, pose, effect or sound of another game.
- A move is data, and each rule is general (CLAUDE.md, rule 8): no move id, style id or fighter id in the code.
- Never weaken an old test. When a new rule changes what an old test sees, set up the old test so that it still tests its own rule, and say each change in the report.
- Keep the tests fast: no new test runs longer than 5 seconds on a PC with a load of 5. A test that runs many seeds or many fighters is one test for each.
- If a test fails only with "Test timed out" and the load of the PC is high (`cat /proc/loadavg`), it is not a fault of the code. Run verify one more time. Never change a time limit.
- Commit on the task branch only with a CLEAN `pnpm verify`.

## Open questions

## Runner report (2026-12-28T15:46:02.216Z)

- Result: REVIEW (not merged)
- Reason: reviewed. The trial merge with main ba72ce7 is CLEAN (CLEAN runs/20261228-124430-verify-404015 (91.9 s)). Not merged: the branch task/0618-driver-styles waits for Bruno (pnpm runner merge 0618-driver-styles).
- Run folder: runs/task-0618-driver-styles/20261228-115700
- Time: 49.0 min. Tokens: 19.55 M.

## Lead note (2026-12-28)

- Result: DONE. The work is in `main` since 2026-12-28. The lead merged the stack of task 0619-shell-cues-styles on Bruno's word (`docs/RULINGS.md`, round 9).
- Verify of the merged tree: CLEAN, `runs/20261228-132721-verify-432211`. It is the trial merge of task 0619 with `main` ba72ce7, and `main` did not change before the merge.
