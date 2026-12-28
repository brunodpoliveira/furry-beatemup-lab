---
id: 0606-content-grappler
title: Roster - the move data of the style `grappler` for the fighter `bear`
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
  - pnpm exec vitest run tests/content-grappler.test.ts
  - pnpm fb run roster --seeds 1..10
  - pnpm fb run species --seeds 1..10
  - pnpm fb arcade --seeds 1..5
---

## Goal

The fighter `bear` (Burl) gets its own style: `grappler`, a grappler on a large body. The design is `docs/styles/grappler.md`. This task writes its data and proves its combos in the core.

## Acceptance

Start:

- Apply the stack: `pnpm exec git apply /home/pc/MEGA/code/furry-beatemup-lab/runs/task-0605-shell-poses-bruiser/stack-0605-shell-poses-bruiser.patch`. It holds the work of the tasks of this stack before this one.
- Read `docs/styles/grappler.md` in full. It is the contract of this task: the fighter, the move list, the data sketch, the signature mechanics and the combos.

The data:

- `content/moves.json` gets each move record of the design, with the ids, the frames, the boxes, the damage, the stun, the cancels and the new rule fields of the data sketch.
- `content/styles.json` gets the style `grappler` with its moves in the order of the design.
- The fighter `bear` in `content/fighters.json` gets this style, and the health, the body type and the movement of section 2 of the design.
- `pnpm fb content-check` is CLEAN.
- `docs/GDD.md` gets a new section for this style: the move list in the format of section 8 (the brawler), and the strong points and the weak points.

The proof in the core, in the new file `tests/content-grappler.test.ts`, in the manner of `tests/content-brawler.test.ts`:

- The counts of the list, the chain order, and each input free of a conflict.
- Each signature mechanic of section 5 of the design, with real inputs in the core.
- Each combo of section 6 of the design: the number of hits and the damage. The signature test of the design too.
- Each ground normal touches each kind of body of the roster in both facings.
- The balance facts of the design against the brawler: the chain damage and the frame advantage of each ground normal.

When the design and the core do not agree:

- A number of the design can fail in the core: a combo does not connect, or a box misses a body. Then change the number in the data and in `docs/styles/grappler.md`. Keep the idea of the move.
- List each such change in the report, with the old value, the new value and the cause.
- Never make a check weaker to get a combo through.

The scenarios:

- The new style is a new player kind of the scenario `roster`. Set its ticks to what the script needs now.
- Run `pnpm fb hashes --write` if a golden hash changes, and give the reason in the commit message.

## Notes

- The core task of the move armor passed. Read its report before the data: `/home/pc/MEGA/code/furry-beatemup-lab/runs/task-0603-core-rules-a/20261228-064756/builder-report.md`. Its part OPEN has two points for this style.
- Point 1: the hyper of the design has armor on the frames 1 to 4, and the move stands on frame 4 for its hold. So the armor also covers the hold of 60 ticks. Set `toFrame` to 3, so the armor ends before the hold. Mark this PROPOSED in the GDD and say it in the report.
- Point 2: the design gives a meter gain of 80 for a grab. The core gives no meter when a grab connects, only for the hits of a hold. Do not change the core for this. Put the meter gain on the hold hits, and list the difference in the report.
- The move ids of the design are new. `docs/styles/ROSTER.md` has the numbers of all fighters side by side.
- The pose clips of this style come in the next task. `tests/shell-anim.test.ts` asks for a clip only for the styles in its list `STYLES_WITH_CLIPS`. Do not add this style to that list.
- The bots for this style come in a later task. The combos of this task run in tests with exact inputs.
- This task has no merge marker. Its branch waits for Bruno in review.
- The roster work is a stack: this branch holds the work of the roster tasks before it and its own work. Make two commits.
- The stack also holds the cabinet of the arcade tasks 0501 to 0506 (`arcade.html`, `src/arcade/`, `src/shell/arcade/`) and the faster state copy of the lead. Their files are in `owns` for the commit `stack base`.
- If your work breaks a test of the cabinet, repair the cause. Change a file of the cabinet only for that, and say each such change in the report.
- First apply each patch of the part "Start" and commit the result at once, with the subject `stack base`. Change no file before that commit.
- Then do the task, and commit your own work in a second commit.
- For the critic: the diff against main holds the whole stack, and the runner cuts it at 80,000 characters. The work of this task is the last commit. Read it with `git show --stat HEAD` and `git show HEAD -- <path>`.
- The `owns` list is the list of the whole stack. In this task, change only: `content/moves.json`, `content/styles.json`, `content/fighters.json`, `content/rules.json`, `docs/GDD.md`, `docs/styles/grappler.md`, `src/drivers/scenarios.ts`, `tests/content*.test.ts`, `tests/drivers-roster.test.ts`, `tests/golden/hashes.json`. The report names each file that this task changed.
- An old test in a file outside that list can fail because of your change. If the file is in `owns`, repair that test so that it still tests its own rule. Change nothing more in that file, and say the change in the report.
- The designs in `docs/styles/` are proposals that Bruno did not confirm. Write "Proposal, not confirmed by Bruno" at the top of each new GDD section.
- The game is original (CLAUDE.md, "Originality"). Copy no name, pose, effect or sound of another game.
- A move is data, and each rule is general (CLAUDE.md, rule 8): no move id, style id or fighter id in the code.
- Never weaken an old test. When a new rule changes what an old test sees, set up the old test so that it still tests its own rule, and say each change in the report.
- Keep the tests fast: no new test runs longer than 5 seconds on a PC with a load of 5. A test that runs many seeds or many fighters is one test for each.
- If a test fails only with "Test timed out" and the load of the PC is high (`cat /proc/loadavg`), it is not a fault of the code. Run verify one more time. Never change a time limit.
- Commit on the task branch only with a CLEAN `pnpm verify`.

## Open questions

## Runner report (2026-12-28T10:47:38.784Z)

- Result: REVIEW (not merged)
- Reason: reviewed. The trial merge with main ba72ce7 is CLEAN (CLEAN runs/20261228-074641-verify-262234 (57.1 s)). Not merged: the branch task/0606-content-grappler waits for Bruno (pnpm runner merge 0606-content-grappler).
- Run folder: runs/task-0606-content-grappler/20261228-073235
- Time: 15.0 min. Tokens: 5.08 M.

## Lead note (2026-12-28)

- Result: DONE. The work is in `main` since 2026-12-28. The lead merged the stack of task 0619-shell-cues-styles on Bruno's word (`docs/RULINGS.md`, round 9).
- Verify of the merged tree: CLEAN, `runs/20261228-132721-verify-432211`. It is the trial merge of task 0619 with `main` ba72ce7, and `main` did not change before the merge.
