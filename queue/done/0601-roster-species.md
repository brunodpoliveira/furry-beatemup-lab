---
id: 0601-roster-species
title: Roster 1 - a fighter for each species model, and a roster scenario that plays each kind of fighter one time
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
depends: [0413-core-large-armor]
timeout_min: 120
proof:
  - pnpm verify
  - pnpm fb content-check
  - pnpm fb run roster --seeds 1..10
  - pnpm fb run species --seeds 1..10
  - pnpm fb arcade --seeds 1..5
---

## Goal

Bruno, 2026-12-28: "for teh graphics: add the most popular animals/furries for each category, like sergals, protogens, etc." The models of twelve new species are ready outside the repo. This task puts a fighter for each one in the content, with a style that exists. The next task gives each fighter its model. The five new styles come after that.

## Acceptance

Start:

- Apply the stack: `pnpm exec git apply /home/pc/MEGA/code/furry-beatemup-lab/runs/task-0506-arcade-sound-test/stack-0506-arcade-sound-test.patch`. It holds the work of the tasks of this stack before this one.
- Then apply the patch of the lead: `pnpm exec git apply /home/pc/MEGA/code/furry-beatemup-lab/runs/design/styles/lead-patch-a.patch`. It adds the seven design files of `docs/styles/`. If that command is not permitted, stop and report `blocked`.
- Read `docs/styles/ROSTER.md`, sections 1 to 3.

The new fighters, in `content/fighters.json`, in this order after the fighters of now:

| Id | Name | Species | Body plan | Body type | Style |
|---|---|---|---|---|---|
| `protogen` | Diode | `protogen` | biped | normal | `brawler` |
| `wolf` | Tithe | `wolf` | biped | normal | `brawler` |
| `dragon` | Scoria | `dragon` | biped | large | `brawler` |
| `sergal` | Gloam | `sergal` | biped | normal | `brawler` |
| `bear` | Burl | `bear` | biped | large | `brawler` |
| `tiger` | Saffron | `tiger` | biped | normal | `brawler` |
| `rabbit` | Clover | `rabbit` | biped | normal | `brawler` |
| `quad-wolf` | Tundra | `wolf` | quad | normal | `feral` |
| `quad-panther` | Soot | `panther` | quad | normal | `feral` |
| `slime-cat` | Gumdrop | `cat` | slime | normal | `ooze` |
| `slime-dragon` | Tarn | `dragon` | slime | normal | `ooze` |
| `tent-kraken` | Brine | `kraken` | tentacle | normal | `tendril` |

- Each new fighter has the health, the boxes and the movement of the first fighter of its body plan (`fox`, `quad`, `slime`, `tentacle`).
- The five first bipeds get their own style, health and movement in later tasks. Until then they fight as the fox does.
- The dragon and the bear are large now. So they have the body scale and the armor of the large body (task 0413).
- Task 0413 added a test fighter with the body type `large` (its id is `large`). Remove that fighter in this task: the dragon and the bear are the large fighters now. A test that names the id `large` uses the first large fighter of the content in its place. The report says each such change.

The roster scenario stays fast:

- Task 0413 made the scenario `roster` play kinds of fighters, with a pure function for the kinds. If that code is there, keep it and make sure that it follows the rules below. If it is not there, write it.
- With each fighter against each fighter, 17 fighters are 289 pairs. That is too slow.
- A player kind is the style, the body plan, the body type, the boxes and the movement of a fighter. A dummy kind is the body plan, the body type and the boxes.
- The first fighter of the content with a kind stands for that kind. The scenario plays each player kind against each dummy kind one time. Its check reads the kinds from the content, and it asks for each such pair one time.
- A pure function gives the kinds of a content. It has tests: two fighters with the same data are one kind, and a change of each part of a kind makes a new kind.
- Set the ticks of `roster` to what its script needs now. Its time for one seed does not go above the time of now.

A new scenario `species` proves each fighter record in play:

- Each fighter of the content is the player one time, against the fighter `dummy`: it walks to the dummy and hits it with its first ground normal.
- Each fighter of the content is the dummy one time, against the fighter `fox`: it takes one hit of the first ground normal of the fox.
- The check asks for these two `hit` events for each fighter, and for no stuck state.
- The scenario has golden hashes for the seeds 1 to 3.

Tests and documents:

- `tests/content-roster.test.ts`: each new fighter exists with the data of the table, and its boxes and movement are equal to those of its base fighter.
- `tests/drivers-roster.test.ts`: the kinds, and the `species` scenario. Each scenario run is a test of its own.
- The golden hashes of `roster` change, and `species` is new. Run `pnpm fb hashes --write`, and give the reason in the commit message.
- `docs/GDD.md`: a new section "The first roster" with the table of all 17 fighters and the names, each marked PROPOSED.
- The keys 5 and 6 of the page go through all 17 fighters. A fighter of a new species shows the model of its body plan for now.

## Notes

This is run 2. Run 1 built the 12 fighters, the scenario `species`, the tests and the GDD section. It stopped with one failing old test in a file that the notes did not let it change. You may change that file now. Do these steps in order, after the commit `stack base`:

1. Apply the work of run 1: `pnpm exec git apply /home/pc/MEGA/code/furry-beatemup-lab/runs/task-0601-roster-species/uncommitted-2026-12-28T09-03-17-124Z.patch`. If that command is not permitted, read the patch and write its files again.
2. `tests/shell-anim-quad.test.ts`, the test "a pin puts the target flat on the floor under the body, on each body plan": it selects the settle time by the fighter ids `slime` and `tentacle`. Select it by the body plan of the fighter: 12 ticks for the body plans `slime` and `tentacle`, 4 ticks for each other body plan. Change nothing more in that file.
3. Run each proof command of this task. Commit only when each one is CLEAN.
4. Read the report of run 1: `/home/pc/MEGA/code/furry-beatemup-lab/runs/task-0601-roster-species/20261228-055400/builder-report.md`. Your report repeats its metrics and its list of changed old tests, and it adds the test of step 2.
5. Do not run the STE lint of `docs/GDD.md`. The lead does that.

- The seven names Saffron, Clover, Tundra, Soot, Gumdrop, Tarn and Brine are proposals of the lead. The five other names come from `docs/styles/ROSTER.md`.
- `src/drivers/roster.ts` has the script and the check of `roster`. `src/drivers/scenarios.ts` has the list of scenarios.
- This task has no merge marker. Its branch waits for Bruno in review.
- With the faster state copy of the stack, a scenario run takes one sixth of the time or less, and each golden hash stays the same.
- `snapshot` has a line for each object and each array of the state. If `tests/core-snapshot.test.ts` fails after the patch because the state has a new object or a new array, add its line in `snapshot`, and give it a value in `fullState` of that test. Do that in your own commit and say so in the report. Change nothing else in `snapshot`.
- The roster work is a stack: this branch holds the work of the roster tasks before it and its own work. Make two commits.
- The stack also holds the cabinet of the arcade tasks 0501 to 0506 (`arcade.html`, `src/arcade/`, `src/shell/arcade/`) and the faster state copy of the lead. Their files are in `owns` for the commit `stack base`.
- If your work breaks a test of the cabinet, repair the cause. Change a file of the cabinet only for that, and say each such change in the report.
- First apply each patch of the part "Start" and commit the result at once, with the subject `stack base`. Change no file before that commit.
- Then do the task, and commit your own work in a second commit.
- For the critic: the diff against main holds the whole stack, and the runner cuts it at 80,000 characters. The work of this task is the last commit. Read it with `git show --stat HEAD` and `git show HEAD -- <path>`.
- The `owns` list is the list of the whole stack. In this task, change only: `content/fighters.json`, `src/drivers/**`, `tests/content*.test.ts`, `tests/drivers-*.test.ts`, `tests/golden/hashes.json`, `docs/GDD.md`, and the new files of `docs/styles/`, and `tests/shell-anim-quad.test.ts` for step 2 of run 2. The report names each file that this task changed.
- The designs in `docs/styles/` are proposals that Bruno did not confirm. Write "Proposal, not confirmed by Bruno" at the top of each new GDD section.
- The game is original (CLAUDE.md, "Originality"). Copy no name, pose, effect or sound of another game.
- A move is data, and each rule is general (CLAUDE.md, rule 8): no move id, style id or fighter id in the code.
- Never weaken an old test. When a new rule changes what an old test sees, set up the old test so that it still tests its own rule, and say each change in the report.
- Keep the tests fast: no new test runs longer than 5 seconds on a PC with a load of 5. A test that runs many seeds or many fighters is one test for each.
- If a test fails only with "Test timed out" and the load of the PC is high (`cat /proc/loadavg`), it is not a fault of the code. Run verify one more time. Never change a time limit.
- Commit on the task branch only with a CLEAN `pnpm verify`.

## Open questions

## Runner report (2026-12-28T09:12:40.501Z)

- Result: REVIEW (not merged)
- Reason: reviewed. The trial merge with main ba72ce7 is CLEAN (CLEAN runs/20261228-061134-verify-221547 (66.3 s)). Not merged: the branch task/0601-roster-species waits for Bruno (pnpm runner merge 0601-roster-species).
- Run folder: runs/task-0601-roster-species/20261228-060555
- Time: 6.7 min. Tokens: 1.34 M.

## Lead note (2026-12-28)

- Result: DONE. The work is in `main` since 2026-12-28. The lead merged the stack of task 0619-shell-cues-styles on Bruno's word (`docs/RULINGS.md`, round 9).
- Verify of the merged tree: CLEAN, `runs/20261228-132721-verify-432211`. It is the trial merge of task 0619 with `main` ba72ce7, and `main` did not change before the merge.
