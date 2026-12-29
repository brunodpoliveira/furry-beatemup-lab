---
id: 0819-shell-stage-flat
title: Look - a stage of flat shapes in place of the grey room
owns:
  - src/shell/view.ts
  - src/shell/look/stage.ts
  - src/shell/look/stage-table.ts
  - tests/shell-stage.test.ts
  - src/shell/rig/tones.ts
  - src/shell/rig/toon.ts
  - tests/shell-rig-tones.test.ts
  - tests/shell-rig-outline.test.ts
  - tests/shell-rig-palette.test.ts
depends: [0818-shell-fx-hyper]
merge: authorized
timeout_min: 120
proof:
  - pnpm verify
  - pnpm exec vitest run tests/shell-stage.test.ts
  - pnpm fb shots --shot idle 'p1=fox&p2=dummy&seed=1&skip=30&pause=1'
  - pnpm fb shots --shot grey 'p1=fox&p2=dummy&seed=1&skip=30&pause=1&greybox=1'
  - pnpm fb perf --seconds 10 --query 'p1=fox&p2=wolf&seed=1'
---

## Goal

A stage of flat shapes replaces the grey room: a sky in bands, far shapes, a wall, a floor (R15, W3). The shadow of each fighter is one flat ellipse (L12).

## Acceptance

Start:

- Start from `main`. Apply no patch.
- Read the design text first: `/home/pc/MEGA/code/furry-beatemup-lab/runs/design/look/LOOK.md`. Its part "Tasks" has this task as `10`, and the sections before it give each rule and each table.
- The task `0818-shell-fx-hyper` is in `main`. Read its newest report: `/home/pc/MEGA/code/furry-beatemup-lab/runs/task-0818-shell-fx-hyper/` (the newest folder, `builder-report.md`).

The files of this task: `src/shell/view.ts`, `src/shell/look/stage.ts` (new), `src/shell/look/stage-table.ts` (new), `tests/shell-stage.test.ts` (new), `src/shell/rig/tones.ts`, `src/shell/rig/toon.ts`, `tests/shell-rig-tones.test.ts`, `tests/shell-rig-outline.test.ts`, `tests/shell-rig-palette.test.ts`.

The acceptance items, from the design text:

1. The stage is the city of section 5.4, drawn in code. It uses no picture file.
2. One pure table holds each color, with the light color and the shade color of the stage.
3. The tones of a fighter go toward these two colors (W3). A test checks one color.
4. The floor shows the near edge and the far edge of the belt.
5. `greybox=1` still shows the grey room.
6. `stats.py` on the idle picture: bold dots 15 to 30 percent, dark dots 3 to 15 percent.
7. Pictures: idle, and one fighter at each end of the room.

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
- Your shell refuses `python3`, so use the same measurements in TypeScript: `pnpm exec tsx /home/pc/MEGA/code/furry-beatemup-lab/runs/design/look/tools/measure.ts`, with no other command before it on the line. `stats full FILES...` is `stats.py` (a whole frame). `fighter FILE x0,y0,x1,y1 0.27` is `fighter_stats.py` (one body, the box in dots). `edge FILE row INDEX FROM TO` or `edge FILE col INDEX FROM TO` is `edge.py` (a line). The lead compared them with the Python scripts on real pictures: the numbers are the same. If your shell refuses this command too, write the path of the picture and the box in the report: the lead measures it, and the task is not `partial` for that reason.
- The frame budget does not change: `pnpm fb perf` must be CLEAN.
- Bruno chose a dot of 2 pixels on 2026-12-28 (`docs/RULINGS.md`, round 15). The lead reads this as option (b) of question 2: fighters at 40 percent of the picture height. He did not answer the other questions yet. For those, build with the recommended option: stages of flat shapes in code, black fire for the power of Blackfire, and no blood. Keep each of these values in one table, so one line changes it later.
- The plot of Bruno (`docs/RULINGS.md`, rounds 13 and 14): Bishop Blackfire hires four mercenaries to take his city back. The world is medieval with science fiction. The first stage is that city. Section 5 of the design text has the palette and the stage types.
- Each name of a place in the design text is a proposal. Put no name of a place on the screen in this task.
- The option `greybox=1` is in `src/shell/hook.ts` already. Do not change that file.
- Draw the floor from a table of bands, with one band today. Bruno asked for three fixed planes in place of the free depth, after the other tasks (the ledger, round 18). Then each plane gets its own band.
- Item 3 changes the tones of a fighter, so the lead added `tones.ts`, `toon.ts` and their tests to `owns`. The pure function and the shader text must stay equal: the tests compare them. The change toward the two stage colors is small, so the fighter stays the boldest thing in the picture (rule R15).
- With `greybox=1`, the tones have no stage color.

## Open questions

## Runner report (2026-12-29T11:46:27.666Z)

- Result: DONE
- Reason: merged, verify of the merge CLEAN (CLEAN runs/20261229-084359-verify-1034904 (148.3 s, 329.8 CPU s))
- Run folder: runs/task-0819-shell-stage-flat/20261229-081522
- Time: 31.1 min. Tokens: 6.65 M.
