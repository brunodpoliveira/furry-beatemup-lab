---
id: 0818-shell-fx-hyper
title: Look - a flat pattern replaces the stage in a hyper
owns:
  - src/shell/view.ts
  - src/shell/feel.ts
  - src/shell/effects.ts
  - src/shell/look/hyper-back.ts
  - tests/shell-feel.test.ts
  - tests/shell-effects.test.ts
  - src/shell/look/fx-shapes.ts
depends: [0817-shell-fx-beam]
merge: authorized
timeout_min: 120
proof:
  - pnpm verify
  - pnpm exec vitest run tests/shell-feel.test.ts tests/shell-effects.test.ts
  - pnpm fb shots --shot freeze 'p1=fox&p2=dummy&seed=1&bot=1&skip=1175&pause=1'
  - pnpm fb shots --shot beam 'p1=fox&p2=dummy&seed=1&bot=1&skip=1215&pause=1'
  - pnpm fb perf --seconds 10 --query 'p1=protogen&p2=protogen&seed=1'
---

## Goal

In the freeze of a hyper, rays from the fighter replace the stage. While the hyper acts, lines of speed replace it (L19, L20).

## Acceptance

Start:

- Start from `main`. Apply no patch.
- Read the design text first: `/home/pc/MEGA/code/furry-beatemup-lab/runs/design/look/LOOK.md`. Its part "Tasks" has this task as `9`, and the sections before it give each rule and each table.
- The task `0817-shell-fx-beam` is in `main`. Read its newest report: `/home/pc/MEGA/code/furry-beatemup-lab/runs/task-0817-shell-fx-beam/` (the newest folder, `builder-report.md`).

The files of this task: `src/shell/view.ts`, `src/shell/feel.ts`, `src/shell/effects.ts`, `src/shell/look/hyper-back.ts` (new), `tests/shell-feel.test.ts`, `tests/shell-effects.test.ts`, `src/shell/look/fx-shapes.ts`.

The acceptance items, from the design text:

1. A pure function gives the pattern from the state: none, rays or lines. A test checks a beam hyper, a grab hyper and a rush hyper.
2. A pure function gives the tone at a point and a tick. A test: one point changes its tone at most 3 times in 60 ticks (L17).
3. One table of numbers feeds that function and the shader text.
4. The hue of the pattern is opposite to the main hue of the fighter. One table holds the main hue of each fighter.
5. Pictures with `bot=1`: the fox (1175, 1215), the protogen (130, 175), the bear (seed 1, 1320), the wolf (1975).
6. The HUD still shows over the pattern.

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
- Rule L17 of the design text is a safety rule for a player who is sensitive to light: a large part of the screen changes between light and dark at most 3 times in one second. Obey it in each effect of this task, and prove it with a test where the task draws a large flash.
- Bruno chose a dot of 2 pixels on 2026-12-28 (`docs/RULINGS.md`, round 15). The lead reads this as option (b) of question 2: fighters at 40 percent of the picture height. He did not answer the other questions yet. For those, build with the recommended option: stages of flat shapes in code, black fire for the power of Blackfire, and no blood. Keep each of these values in one table, so one line changes it later.
- If the field `hyperKind` of the hypers design is in the content of your `main`, the pattern function reads the kind of a hyper from that field. If it is not, read the move type and the grab flag, as the design text says.
- The table of main hues has a fighter id as its key. That is allowed in a table of the shell. A fighter that the table does not have gets a default hue.
- Task `0816` moved the drawings of all effects into `src/shell/look/fx-shapes.ts`. The lead added that file to `owns`. Change it only if the flash of the freeze (`freezeDrawing`) must agree with the rays.
- Task `0814` gave each model a palette and a second color set for a mirror match. The hue of the pattern is opposite to the hue that the fighter shows. So the second fox (blue) gets an orange pattern.

## Open questions

## Runner report (2026-12-29T10:54:15.955Z)

- Result: DONE
- Reason: merged, verify of the merge CLEAN (CLEAN runs/20261229-075216-verify-1000086 (119.2 s, 305.1 CPU s))
- Run folder: runs/task-0818-shell-fx-hyper/20261229-073118
- Time: 23.0 min. Tokens: 7.18 M.
