---
id: 0609-content-shadow
title: Roster - the move data of the style `shadow` for the fighter `sergal`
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
  - pnpm exec vitest run tests/content-shadow.test.ts
  - pnpm fb run roster --seeds 1..10
  - pnpm fb run species --seeds 1..10
  - pnpm fb arcade --seeds 1..5
---

## Goal

The fighter `sergal` (Gloam) gets its own style: `shadow`, a fast fighter with a teleport. The design is `docs/styles/shadow.md`. This task writes its data and proves its combos in the core.

## Acceptance

Start:

- Apply the stack: `pnpm exec git apply /home/pc/MEGA/code/furry-beatemup-lab/runs/task-0608-core-rules-b/stack-0608-core-rules-b.patch`. It holds the work of the tasks of this stack before this one.
- Read `docs/styles/shadow.md` in full. It is the contract of this task: the fighter, the move list, the data sketch, the signature mechanics and the combos.

The data:

- `content/moves.json` gets each move record of the design, with the ids, the frames, the boxes, the damage, the stun, the cancels and the new rule fields of the data sketch.
- `content/styles.json` gets the style `shadow` with its moves in the order of the design.
- The fighter `sergal` in `content/fighters.json` gets this style, and the health, the body type and the movement of section 2 of the design.
- `pnpm fb content-check` is CLEAN.
- `docs/GDD.md` gets a new section for this style: the move list in the format of section 8 (the brawler), and the strong points and the weak points.

The proof in the core, in the new file `tests/content-shadow.test.ts`, in the manner of `tests/content-brawler.test.ts`:

- The counts of the list, the chain order, and each input free of a conflict.
- Each signature mechanic of section 5 of the design, with real inputs in the core.
- Each combo of section 6 of the design: the number of hits and the damage. The signature test of the design too.
- Each ground normal touches each kind of body of the roster in both facings.
- The balance facts of the design against the brawler: the chain damage and the frame advantage of each ground normal.

When the design and the core do not agree:

- A number of the design can fail in the core: a combo does not connect, or a box misses a body. Then change the number in the data and in `docs/styles/shadow.md`. Keep the idea of the move.
- List each such change in the report, with the old value, the new value and the cause.
- Never make a check weaker to get a combo through.

The scenarios:

- The new style is a new player kind of the scenario `roster`. Set its ticks to what the script needs now.
- Run `pnpm fb hashes --write` if a golden hash changes, and give the reason in the commit message.

## Notes

- The core task of the rules 3 to 7 passed. Read its report before the data: `/home/pc/MEGA/code/furry-beatemup-lab/runs/task-0608-core-rules-b/20261228-080842/builder-report.md`. It gives the field names, the new move type `self`, and four choices where the design was silent.
- Two taps back with no GRD do nothing in the air now. That is an open question for Bruno. Use no such input in this style.
- The content task of the bruiser passed. Read its report first: `/home/pc/MEGA/code/furry-beatemup-lab/runs/task-0604-content-bruiser/20261228-070006/builder-report.md`. Its test `tests/content-bruiser.test.ts` shows the manner for the test of this task.
- The cabinet can pick each fighter, and its demo plays with the key driver. A new kind of input of this style can stop a demo. Run `pnpm fb arcade --seeds 1..5` early.
- If a seed fails because the key driver has no plan for a new input, add a general plan to `src/drivers/keys.ts`. The plan reads the rules and the move data. It names no move, no style and no fighter. Say it in the report.
- The design can leave out a value that the schema needs, such as the push of a move. Take the value of a like move, and list each such value in the report.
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
- The `owns` list is the list of the whole stack. In this task, change only: `content/moves.json`, `content/styles.json`, `content/fighters.json`, `content/rules.json`, `docs/GDD.md`, `docs/styles/shadow.md`, `src/drivers/scenarios.ts`, `src/drivers/keys.ts`, `tests/content*.test.ts`, `tests/drivers-roster.test.ts`, `tests/golden/hashes.json`. The report names each file that this task changed.
- An old test in a file outside that list can fail because of your change. If the file is in `owns`, repair that test so that it still tests its own rule. Change nothing more in that file, and say the change in the report.
- The designs in `docs/styles/` are proposals that Bruno did not confirm. Write "Proposal, not confirmed by Bruno" at the top of each new GDD section.
- The game is original (CLAUDE.md, "Originality"). Copy no name, pose, effect or sound of another game.
- A move is data, and each rule is general (CLAUDE.md, rule 8): no move id, style id or fighter id in the code.
- Never weaken an old test. When a new rule changes what an old test sees, set up the old test so that it still tests its own rule, and say each change in the report.
- Keep the tests fast: no new test runs longer than 5 seconds on a PC with a load of 5. A test that runs many seeds or many fighters is one test for each.
- If a test fails only with "Test timed out" and the load of the PC is high (`cat /proc/loadavg`), it is not a fault of the code. Run verify one more time. Never change a time limit.
- Commit on the task branch only with a CLEAN `pnpm verify`.

## Open questions

## Runner report (2026-12-28T11:41:04.008Z)

- Result: REVIEW (not merged)
- Reason: reviewed. The trial merge with main ba72ce7 is CLEAN (CLEAN runs/20261228-084002-verify-281772 (61.2 s)). Not merged: the branch task/0609-content-shadow waits for Bruno (pnpm runner merge 0609-content-shadow).
- Run folder: runs/task-0609-content-shadow/20261228-082446
- Time: 16.3 min. Tokens: 5.12 M.

## Lead note (2026-12-28)

- Result: DONE. The work is in `main` since 2026-12-28. The lead merged the stack of task 0619-shell-cues-styles on Bruno's word (`docs/RULINGS.md`, round 9).
- Verify of the merged tree: CLEAN, `runs/20261228-132721-verify-432211`. It is the trial merge of task 0619 with `main` ba72ce7, and `main` did not change before the merge.
