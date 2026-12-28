---
id: 0622-content-hold-places
title: Roster - a hold place for each grab that has none, and a shorter hyper of the shadow style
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
  - pnpm fb content-check
  - pnpm exec vitest run tests/content-hold-places.test.ts tests/content-shadow.test.ts tests/drivers-roster.test.ts
  - pnpm fb shots --shot stand 'p1=bear&p2=dummy&seed=1&skip=30&pause=1&boxes=1'
  - pnpm fb run roster --seeds 1..10
  - pnpm fb arcade --seeds 1..5
---

## Goal

This task repairs two faults in the move data, and it corrects old lines of the docs.

- Part 1: in nine grabs, the body of the attacker goes into the body of the target during the hold. These grabs have no hold place. Each of them gets the field `pull`, so the core puts the target at a hold place in front of the attacker.
- Part 2: the hyper of the style `shadow` takes 248 ticks, and the key script check permits 240 ticks in one status. The hyper gets shorter in the data.
- Part 3: two lines of the docs and one test line give old values. They get the true values.

## Acceptance

Start:

- Apply the stack: `pnpm exec git apply /home/pc/MEGA/code/furry-beatemup-lab/runs/task-0624-core-input-stop/stack-0624-core-input-stop.patch`. It holds the work of the tasks of this stack before this one.
- Read `GrabSchema` in `src/content/schema.ts`, the function `holdPoint` in `src/core/hits.ts`, and `src/shell/anim/held-target.ts`.

Part 1, the data:

- These grabs of `content/moves.json` have no `pull` now: `scruff-toss`, `quarry-toss`, `windthrow`, the three forms of `deadfall-drop` and the three forms of `salmon-scoop`.
- Each one gets a `pull`. The hold place is in front of the attacker, where its paws are in the hold pose.
- Start from the values of like grabs: `coil-heave`, `jaw-fling`, `long-haul-l` and `heartwood-crush-l`.
- The deadfall drop lifts the target. Its hold place can be above the floor, if the lift pose agrees with it.
- The style `shadow` added one more such grab after the lead made that list: `nightfall-toss`. The style `beamtech` added `static-hurl`: the two bodies are at the same place in its hold (`/home/pc/MEGA/code/furry-beatemup-lab/runs/20261228-094819-shots-314916/hurl-hold.png`). A later style can add more. The rule is general: each grab of the content that has no `pull` and does not hide its target gets a hold place.
- `pnpm fb content-check` is CLEAN.
- The core needs no change: the rule of the pull is in `src/core/hits.ts`. If the pull does not work for one of these grabs, stop and write the cause in the report.

Part 1, the proof in the core, in the new file `tests/content-hold-places.test.ts`:

- Each grab of the content has a `pull`, or it hides its target.
- For each grab that gets a `pull` in this task, with each fighter of its style as the attacker and a normal biped as the target: after the pull, the two body boxes do not go into each other.
- The same check with a large biped as the target. If a hold place cannot give this for a large target, the test says which gap it accepts, and the report gives the cause.
- Each combo test and each throw test of the styles `brawler`, `bruiser` and `grappler` passes. A test that has the place of a body after a throw can need the new number. Change only that number, and list it in the report.

Part 1, the poses:

- In the hold of each of the nine grabs, the paws of the attacker are at the held target. The tests of the paws in `tests/shell-anim*.test.ts` pass.
- Change a clip only when its hold pose does not agree with the new hold place.

Part 1, the shots, with `boxes=1` and real keys. Look at each PNG file. The report lists each shot and what it shows:

- One shot of the hold of each grab: `scruff-toss` with `p1=fox`, `quarry-toss` with `p1=dragon`, `nightfall-toss` with `p1=sergal`, and `windthrow`, `deadfall-drop` and `salmon-scoop` with `p1=bear`. Add one shot for each other grab that gets a `pull`.
- One shot of `windthrow` and one of `salmon-scoop` against a large target: `p1=bear&p2=dragon`.
- In each shot, the body of the attacker does not go into the body of the target.

Part 2, the hyper of the style `shadow`:

- Read the part OPEN of the report of the content task of that style: `/home/pc/MEGA/code/furry-beatemup-lab/runs/task-0609-content-shadow/20261228-082446/builder-report.md`.
- The three forms of `longest-night` have 74 frames, a freeze of 30 ticks and 9 hits with a hit stop of 16 ticks each. That is 248 ticks. `STATUS_CAP` in `src/drivers/keys.ts` is 240.
- Do not change `STATUS_CAP`, `QUIET_CAP` or `WAIT_CAP`. They are rules of the judge, and only Bruno changes them. Do not change `src/drivers/keys.ts` in this task.
- Make the hyper shorter in `content/moves.json`. From its start to the end of its recovery, against a target that takes each hit, it takes 220 ticks or less.
- PROPOSED: seven hits in place of nine, with a shorter active part. The damage before the scale stays 330. Keep the idea of the move: many fast hits, then one strong last hit.
- `tests/content-shadow.test.ts` gets the new numbers of the hyper and of each combo that ends in it. The report lists each number that changed, with the old value and the new value.
- `tests/drivers-roster.test.ts` has a test for the fighter with the air dash that accepts a long hyper. Change it so that no move of that fighter is longer than 240 ticks. Then add that fighter to the rows of the test "has no stuck state", if that test passes for it. If another cause fails that row, do not add the row, and write the cause in the report.
- The clip of the hyper in `src/shell/anim/` must still fit: each hit has a pose. The tests of `tests/shell-anim*.test.ts` pass.
- `docs/styles/shadow.md` and the section of the style in `docs/GDD.md` get the new numbers, with the word PROPOSED.

Part 3, the old lines:

- `docs/styles/ROSTER.md`: the column "State" says "Design" for the five fighters with a new style. Set the state of each fighter whose moves and poses are in the stack. Keep the words "not confirmed by Bruno" for each of them.
- `docs/GDD.md`, section 8, the row "Nine-tail flare": it says "15 hits of 22". The beam is active for 50 ticks and hits each 3 ticks. The builder of the beamtech data measured 17 hits: 374 damage before the scale, and 181 with it.
- Add a test with real inputs to a content test file. It counts the `hit` events of that hyper against a standing target that takes each hit. Then correct the row to the measured number.
- Do not change the move data of the brawler. The damage of its hyper is Bruno's choice (decision E20).
- `tests/content-shadow.test.ts` has the line `beam!.hit.damage * 15`, and a test name with the words "as the beam of the brawler". Correct both to the measured number. The 330 of the hyper of the shadow stays.
- If a style doc in `docs/styles/` compares a hyper with the 330 of the brawler, correct that sentence to the measured number. The report lists each such sentence.

The scenarios and the docs:

- Run `pnpm fb hashes --write` when a golden hash changes, and give the reason in the commit message.
- `docs/styles/bruiser.md`, `docs/styles/grappler.md` and the grab part of `docs/GDD.md` get the hold place of each grab, with the word PROPOSED.
- Make one commit for the three parts. The report has one part for each.

## Notes

- The three forms of `deadfall-drop` need the circle motion since task 0617 (`/home/pc/MEGA/code/furry-beatemup-lab/runs/task-0617-core-rules-e/20261228-105219/builder-report.md`). `tests/content-grappler.test.ts` shows how a test enters the turn. The light form reaches 1.1 m, and the heavy form reaches 0.9 m.
- The two grabs of the style `leech`, `rag-shake` and the three forms of `sheepskin`, have a `pull` of 0.60 m already (task 0615). They need no change.
- Task 0624 added tests to `tests/content-shadow.test.ts`: combo 1, combo 3, the air route and the full chain, each with the presses in a hit stop. Keep each of them. If one of them reaches the hyper, give it the new numbers too.
- Since task 0624, a press in a hit stop or in a freeze starts its move on the first free tick. Its report is `/home/pc/MEGA/code/furry-beatemup-lab/runs/task-0624-core-input-stop/20261228-111945/builder-report.md`. A test that presses a button in a hit stop can have a new result.
- A picture of the lead for the check with a large target: `/home/pc/MEGA/code/furry-beatemup-lab/runs/20261228-103555-shots-340356/borrow-haul.png`. Tithe holds Burl with a lent `long-haul-l`, which has a `pull` of 0.60 m. The large body of Burl covers a part of Tithe.
- The clip of the hyper of the style `shadow` is in `src/shell/anim/shadow-moves.ts`. It has one pose for each of the 9 hits (the `more` poses). Read the report of its task: `/home/pc/MEGA/code/furry-beatemup-lab/runs/task-0610-shell-poses-shadow/20261228-084230/builder-report.md`. Part 2 changes that clip for the new number of hits.
- In a cut from behind, that clip shows the body about 0.9 m from its hurt box, and the body can go into a wall. In the new clip, keep each pose within 0.4 m of the place of the fighter in the core, if the idea of the move stays clear. Say the largest distance in the report.
- The lead saw the fault in pictures of the try worktree: `/home/pc/MEGA/code/furry-beatemup-lab/runs/20261228-080929-shots-270797/salmon-grip.png` and `windthrow.png` in the same folder. Look at them first.
- The key steps of the lead for these two shots, after the query `p1=bear&p2=dummy&seed=1&skip=30&boxes=1&sound=0`:
- Windthrow: `down:KeyD wait:46 up:KeyD wait:4 down:KeyU down:KeyJ wait:3 up:KeyU up:KeyJ wait:8`.
- Salmon scoop: `down:KeyS wait:2 down:KeyD wait:2 up:KeyS wait:2 tap:KeyK wait:28 up:KeyD`.
- The same throw keys work for `p1=fox` and `p1=dragon`. The walk time before the throw depends on the walk speed of the fighter.
- The input of the deadfall drop can be the circle motion at that time. Read its input in `content/moves.json` and find the key steps for it.
- Each number of this task is a proposal that Bruno did not confirm.
- This task has no merge marker. Its branch waits for Bruno in review.
- The roster work is a stack: this branch holds the work of the roster tasks before it and its own work. Make two commits.
- The stack also holds the cabinet of the arcade tasks 0501 to 0506 (`arcade.html`, `src/arcade/`, `src/shell/arcade/`) and the faster state copy of the lead. Their files are in `owns` for the commit `stack base`.
- If your work breaks a test of the cabinet, repair the cause. Change a file of the cabinet only for that, and say each such change in the report.
- First apply each patch of the part "Start" and commit the result at once, with the subject `stack base`. Change no file before that commit.
- Then do the task, and commit your own work in a second commit.
- For the critic: the diff against main holds the whole stack, and the runner cuts it at 80,000 characters. The work of this task is the last commit. Read it with `git show --stat HEAD` and `git show HEAD -- <path>`.
- The `owns` list is the list of the whole stack. In this task, change only: `content/moves.json`, `docs/GDD.md`, `docs/styles/bruiser.md`, `docs/styles/grappler.md`, `docs/styles/shadow.md`, `docs/styles/beamtech.md`, `docs/styles/leech.md`, `docs/styles/ROSTER.md`, `src/shell/anim/**`, `src/drivers/scenarios.ts`, `tests/content*.test.ts`, `tests/shell-anim*.test.ts`, `tests/drivers-roster.test.ts`, `tests/golden/hashes.json`. The report names each file that this task changed.
- An old test in a file outside that list can fail because of your change. If the file is in `owns`, repair that test so that it still tests its own rule. Change nothing more in that file, and say the change in the report.
- The game is original (CLAUDE.md, "Originality"). Copy no name, pose, effect or sound of another game.
- A move is data, and each rule is general (CLAUDE.md, rule 8): no move id, style id or fighter id in the code.
- Never weaken an old test. When a new rule changes what an old test sees, set up the old test so that it still tests its own rule, and say each change in the report.
- Keep the tests fast: no new test runs longer than 5 seconds on a PC with a load of 5. A test that runs many seeds or many fighters is one test for each.
- If a test fails only with "Test timed out" and the load of the PC is high (`cat /proc/loadavg`), it is not a fault of the code. Run verify one more time. Never change a time limit.
- Commit on the task branch only with a CLEAN `pnpm verify`.

## Open questions

## Runner report (2026-12-28T14:55:43.579Z)

- Result: REVIEW (not merged)
- Reason: reviewed. The trial merge with main ba72ce7 is CLEAN (CLEAN runs/20261228-115418-verify-384395 (85.2 s)). Not merged: the branch task/0622-content-hold-places waits for Bruno (pnpm runner merge 0622-content-hold-places).
- Run folder: runs/task-0622-content-hold-places/20261228-113751
- Time: 17.9 min. Tokens: 6.51 M.

## Lead note (2026-12-28)

- Result: DONE. The work is in `main` since 2026-12-28. The lead merged the stack of task 0619-shell-cues-styles on Bruno's word (`docs/RULINGS.md`, round 9).
- Verify of the merged tree: CLEAN, `runs/20261228-132721-verify-432211`. It is the trial merge of task 0619 with `main` ba72ce7, and `main` did not change before the merge.
