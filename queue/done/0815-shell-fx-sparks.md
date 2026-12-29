---
id: 0815-shell-fx-sparks
title: Look - the hit spark, the guard mark and the dust as large flat shapes
owns:
  - src/shell/effects.ts
  - src/shell/look/fx-shapes.ts
  - tests/shell-effects.test.ts
depends: []
timeout_min: 120
proof:
  - pnpm verify
  - pnpm exec vitest run tests/shell-effects.test.ts
  - pnpm fb shots --shot light 'p1=fox&p2=dummy&seed=1&skip=40' --play 'down:ArrowRight wait:40 up:ArrowRight tap:KeyA wait:4'
  - pnpm fb shots --shot bot 'p1=fox&p2=dummy&seed=1&bot=1&skip=3029&pause=1'
merge: authorized
requeued: 1
---

## Goal

The spark of a hit, the mark of a guard and the dust are large flat shapes in three tones (L14 to L16). They change on each second tick, and they end small with no fade.

## Acceptance

Start:

- This is the second run of the task. The first run made the complete work, and its verify is CLEAN. It failed only because a proof line of the lead was wrong: `pause=1` stops the clock, so a `wait` step never ends. The line is correct now.
- Start from `main`, and bring back the three files of the first run. They are in the commit `083ae1d` of this repo: `git show 083ae1d:src/shell/look/fx-shapes.ts`, `git show 083ae1d:src/shell/effects.ts` and `git show 083ae1d:tests/shell-effects.test.ts`. Write each file with the same text. Do not design the work again.
- Its report is `/home/pc/MEGA/code/furry-beatemup-lab/runs/task-0815-shell-fx-sparks/20261229-022935/builder-report.md`, and its pictures are in `/home/pc/MEGA/code/furry-beatemup-lab/runs/task-0815-shell-fx-sparks/shots/`. They show the same code, so name them in the report. Check that `git diff 083ae1d -- src/shell/effects.ts src/shell/look tests/shell-effects.test.ts` is empty, and then run the proofs again.
- No good picture shows the sparks of a beam yet: the picture `beam` of the first run is 2 times too large. Take that one again.
- Read the design text first: `/home/pc/MEGA/code/furry-beatemup-lab/runs/design/look/LOOK.md`. Its part "Tasks" has this task as `6`, and the sections before it give each rule and each table.

The files of this task: `src/shell/effects.ts`, `src/shell/look/fx-shapes.ts` (new), `tests/shell-effects.test.ts` (new).

The acceptance items, from the design text:

1. A pure function gives the parts of an effect at an age. A test: no part is transparent.
2. A test: the parts at tick 2k and at tick 2k + 1 are equal.
3. A test: the first drawing of a hit is white, and it lasts 2 ticks.
4. One table gives the two tones for each strength. The spark of a guard has cold tones.
5. Pictures with `bot=1`: a light hit, a heavy hit (fox, 3029), a guard, a landing with dust.
6. One picture with an attacker that looks to the left: the spark opens away from it.
7. The heavy spark is 25 to 40 percent of the screen height.

## Notes

- This task has the merge marker of Bruno (2026-12-28): its branch goes to `main` when the builder, the critic and verify pass.
- Each rule and each value of the design text is a proposal that Bruno did not confirm. Write "Proposal, not confirmed by Bruno" at the top of each new section of a doc.
- Change only the files of the list `owns`. If the task needs one more file, write it under LEAD-REQUESTS and do not change it.
- An old test in a file of `owns` can fail because of your change. Repair that test so that it still tests its own rule, and say the change in the report.
- Never weaken an old test, and never change a golden hash that the task does not name.
- The game is original (CLAUDE.md, "Originality"). Copy no name, pose, effect or sound of another game.
- A move is data, and each rule of the core is general (CLAUDE.md, rule 8): no move id, style id or fighter id in a rule. A table of the shell (poses, looks, sounds) can have such an id as its key.
- Keep the tests fast: no new test runs longer than 5 seconds on a PC with a load of 5.
- This PC always has other jobs. If verify is DIRTY only for its time or its CPU budget, write each number and the load (`cat /proc/loadavg`) in the report, wait 2 minutes and run verify one more time. Never change a limit, a budget or a time.
- If a test fails only with "Test timed out" at a high load, run it one more time. It is not a fault of the code.
- The folder `runs/` of your worktree is empty at the start. Each run folder that you make is in your worktree, and the lead keeps a copy of each picture folder.
- `pnpm fb shots` takes the browser lock: wait for it. The waits of `--play` are in ticks and are not exact. The tool stops the clock for the picture, so do not send the pause key.
- All shots of one `pnpm fb shots` run share the stored settings of the page. A tap of `0`, `7` or `8` in one shot changes the start of each later shot of that run. Put such a shot last, or give it a run of its own.
- The graphics card of this PC has 2 GB, and other programs use it. A run of pictures can fail with `A WebGL context could not be created`. A CLEAN run can also have an empty picture of one color, or a scene that is cut or 2 times too large. This is not a fault of your code. Wait 2 minutes, make the picture again, and say so in the report. Never accept such a picture as a proof.
- While other programs use the graphics card, the page draws on the processor. Then one picture run takes up to 2 minutes, and one frame can have 10 ticks. So the steps of `--play` are less exact. For an exact tick, use `bot=1` with `skip=N` and `pause=1`.
- Look at each picture before you describe it. Name the run folder of each picture in the report.
- `main` moves while you work, because other tasks merge. Do not merge and do not rebase: the runner makes the trial merge.
- Make one commit with your work, only with a CLEAN `pnpm verify`. Change no file outside your worktree.
- The task `0701-shell-key-layouts` changes the keys of a new browser page to the layout `arrows`: the four arrow keys, `KeyA KeyS KeyD` for the punches, `KeyZ KeyX KeyC` for the kicks, `Space` and `ShiftLeft`. Read `LAYOUTS` in `src/shell/input.ts` of your `main`. If it is there, each `--play` step of yours uses those codes. If it is not there, use the codes of `KEYMAP`.
- Bruno asked for three fixed planes in place of the free depth, after the other tasks (2026-12-28). So put two fighters at the same `z` in a test when the depth is not its subject. Write no new test that expects a `depth` number, if the task does not ask for one.
- Bruno wrote on 2026-12-28 about the look: "it is too sauceless", and he asked for "bold colors, shadows" and high energy, as the sprite art of the arcade tag fighters has. The design text has the measured rules for this.
- The operating word of Bruno for the whole game is "high-energy" (round 15). When two ways obey the rules of the design text, take the louder one: larger shapes, stronger poses, harder contrast.
- Read the notes at the start of the part "Tasks" of the design text: they are for each task. The test pictures in `/home/pc/MEGA/code/furry-beatemup-lab/runs/design/look/sheets/` and `/home/pc/MEGA/code/furry-beatemup-lab/runs/design/look/proto/` show the aim.
- Do not open the folder `/home/pc/MEGA/code/furry-beatemup-lab/runs/design/look/refs/`. Its pictures are for the study only, and a builder does not need them. The rules of the sections 2 and 6 of the design text have each fact.
- This task changes only how the shell draws. The core, the content and the drivers stay the same, and no golden hash changes.
- A tick number of the design text is from the `main` of 2026-12-28 at 17:00. Other tasks change the bot, so the same moment can have another tick in your `main`. Find it in the `events.jsonl` of `pnpm fb run training --seed 1`, and give each new number in the report.
- Each new file of the shell needs a row in `docs/CONTRACT.md`, section 7. That file is lead-only: write the request under LEAD-REQUESTS.
- Rule L17 of the design text is a safety rule for a player who is sensitive to light: a large part of the screen changes between light and dark at most 3 times in one second. Obey it in each effect of this task, and prove it with a test where the task draws a large flash.
- Bruno chose a dot of 2 pixels on 2026-12-28 (`docs/RULINGS.md`, round 15). The lead reads this as option (b) of question 2: fighters at 40 percent of the picture height. He did not answer the other questions yet. For those, build with the recommended option: stages of flat shapes in code, black fire for the power of Blackfire, and no blood. Keep each of these values in one table, so one line changes it later.
- The shape of each spark is our own drawing. Copy no spark shape of another game.
- The first proof line is an example with the keys of the layout `arrows`. Change its steps if the jab does not hit in your `main`, and say so in the report.

## Open questions

## Runner report (2026-12-29T08:28:09.854Z)

- Result: DONE
- Reason: merged, verify of the merge CLEAN (CLEAN runs/20261229-052437-verify-931658 (211.2 s, 364.7 CPU s))
- Run folder: runs/task-0815-shell-fx-sparks/20261229-050841
- Time: 19.5 min. Tokens: 3.19 M.
