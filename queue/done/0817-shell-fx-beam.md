---
id: 0817-shell-fx-beam
title: Look - a beam as three flat bands with teeth
owns:
  - src/shell/view.ts
  - src/shell/look/beam.ts
  - src/shell/anim/shot-looks.ts
  - src/shell/effects.ts
  - src/shell/look/fx-shapes.ts
  - tests/shell-anim-shots.test.ts
  - tests/shell-effects.test.ts
  - tests/shell-hud.test.ts
depends: [0812-shell-look-pixels, 0816-shell-fx-styles]
merge: authorized
timeout_min: 120
proof:
  - pnpm verify
  - pnpm exec vitest run tests/shell-anim-shots.test.ts tests/shell-effects.test.ts tests/shell-hud.test.ts
  - pnpm fb shots --shot fox-beam 'p1=fox&p2=dummy&seed=1&bot=1&skip=1215&pause=1'
  - pnpm fb shots --shot protogen-beam 'p1=protogen&p2=dummy&seed=1&bot=1&skip=175&pause=1&boxes=1'
  - pnpm fb shots --shot fox-first 'p1=fox&p2=dummy&seed=1&bot=1&skip=1202&pause=1'
  - pnpm fb perf --seconds 10 --query 'p1=protogen&p2=protogen&seed=1'
---

## Goal

A beam shows as three flat bands with teeth, with a round start and a burst at its end (L18). One table gives the three tones of each beam move.

## Acceptance

Start:

- This is the second run of the task. The first run made the bands, the round start and the burst at the far end. Its verify is CLEAN, and the lead likes its pictures. Only item 6 was open.
- Start from `main`, and bring back the four files of the first run. They are in the commit `08467ff` of this repo: `git show 08467ff:<path>` gives the text of a file. Write each file with the same text. Do not design that work again. Then check that `git diff 08467ff -- src/shell/look/beam.ts src/shell/view.ts src/shell/anim/shot-looks.ts tests/shell-anim-shots.test.ts` is empty. If `main` has a newer change in one of these files, keep that change too, and say so in the report.
- Then repair item 6. The old burst of the event `beam_started` is in `src/shell/effects.ts` and `src/shell/look/fx-shapes.ts`. It lies on the chest of the attacker for 16 ticks, and it is orange on each beam. Move it in front of the attacker: its center is in front of the near side of the hit box, and no part of it goes behind that side. Give it the tones of `beamLook(moveId)`. Keep it loud: it is the flash of the start. A body that is its own beam (`Figure.drawsBeam`) gets no burst.
- A test: for each beam move, each part of this burst at each age is in front of the near side of the hit box, for the two facings. A test: its tones are those of the beam.
- Pictures after the repair: the first ticks of the fox beam (`bot=1`, tick 1202), the first ticks of the lance of the protogen, and one beam to the left with its burst at the far end. The face and the chest of the attacker are free in each one.
- The report of the first run is `/home/pc/MEGA/code/furry-beatemup-lab/runs/task-0817-shell-fx-beam/20261229-063638/builder-report.md`, and its pictures are in `/home/pc/MEGA/code/furry-beatemup-lab/runs/task-0817-shell-fx-beam/shots/`.
- Read the design text first: `/home/pc/MEGA/code/furry-beatemup-lab/runs/design/look/LOOK.md`. Its part "Tasks" has this task as `8`, and the sections before it give each rule and each table.
- The task `0812-shell-look-pixels` is in `main`. Read its newest report: `/home/pc/MEGA/code/furry-beatemup-lab/runs/task-0812-shell-look-pixels/` (the newest folder, `builder-report.md`).
- The task `0816-shell-fx-styles` is in `main`. Read its newest report: `/home/pc/MEGA/code/furry-beatemup-lab/runs/task-0816-shell-fx-styles/` (the newest folder, `builder-report.md`).

The files of this task: `src/shell/view.ts`, `src/shell/look/beam.ts` (new), `src/shell/anim/shot-looks.ts`, `src/shell/effects.ts`, `src/shell/look/fx-shapes.ts`, `tests/shell-anim-shots.test.ts`, `tests/shell-effects.test.ts`, `tests/shell-hud.test.ts`.

The acceptance items, from the design text:

1. A test: each move with a beam has a row, or it uses the default row.
2. A test: the core is the lightest tone of each row.
3. The bands are at most 1.32 times as tall as the hit box. One picture with `boxes=1` shows it.
4. A body that is its own beam (`Figure.drawsBeam`) still gets no beam.
5. Pictures with `bot=1`: the fox (1215), the protogen (175).
6. The start does not hide the body of the attacker.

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
- The frame budget does not change: `pnpm fb perf` must be CLEAN.
- Bruno chose a dot of 2 pixels on 2026-12-28 (`docs/RULINGS.md`, round 15). The lead reads this as option (b) of question 2: fighters at 40 percent of the picture height. He did not answer the other questions yet. For those, build with the recommended option: stages of flat shapes in code, black fire for the power of Blackfire, and no blood. Keep each of these values in one table, so one line changes it later.
- The hypers design gives each beam hyper its own look (`/home/pc/MEGA/code/furry-beatemup-lab/runs/design/hypers/HYPERS.md`, the task `shell-hyper-looks`). If a look table for the hypers is in your `main`, keep each row of it and draw it with the new bands. If it is not, make your table so that a later task adds a row for each hyper.
- The table has a move id as its key. That is allowed in a table of the shell.

## Open questions

## Runner report (2026-12-29T09:53:33.082Z)

- Result: FAILED
- Reason: the builder reported STATUS: partial
- Run folder: runs/task-0817-shell-fx-beam/20261229-063638
- Time: 16.9 min. Tokens: 3.51 M.
- The branch task/0817-shell-fx-beam stays for review.

## Runner report (2026-12-29T10:31:16.295Z)

- Result: DONE
- Reason: merged, verify of the merge CLEAN (CLEAN runs/20261229-072749-verify-988784 (205.4 s, 369.0 CPU s))
- Run folder: runs/task-0817-shell-fx-beam/20261229-070949
- Time: 21.4 min. Tokens: 4.29 M.
