---
id: 0814-shell-look-palette
title: Look - at most 8 base colors for each model, and a second color set
owns:
  - src/shell/rig/palette.ts
  - src/shell/rig/toon.ts
  - src/shell/rig/mesh-file.ts
  - src/shell/rig/model.ts
  - src/shell/view.ts
  - tests/shell-rig-palette.test.ts
  - tests/shell-rig-outline.test.ts
depends: [0811-shell-look-outline, 0812-shell-look-pixels]
merge: authorized
timeout_min: 120
proof:
  - pnpm verify
  - pnpm exec vitest run tests/shell-rig-palette.test.ts tests/shell-rig-outline.test.ts
  - pnpm fb shots --shot fox 'p1=fox&p2=dummy&seed=1&skip=30&pause=1'
  - pnpm fb shots --shot mirror 'p1=fox&p2=fox&seed=1&skip=30&pause=1'
  - pnpm fb perf --seconds 10 --query 'p1=fox&p2=fox&seed=1'
---

## Goal

A pure module finds at most 8 base colors in the texture of a model, and the material moves each texture color to the nearest one. A table of hue turns gives a second color set for two equal fighters (L13).

## Acceptance

Start:

- This is the second run of the task. The first run made the complete work, its verify is CLEAN, and five of the six items pass. Item 6 was open, because the load of the PC made some samples longer than 50 ms.
- Start from `main`, and bring back the seven files of the first run. They are in the commit `6b60050` of this repo: `git show 6b60050:<path>` gives the text of a file. Write each file with the same text. Do not design the work again.
- Then check that `git diff 6b60050 -- src/shell/rig/palette.ts src/shell/rig/toon.ts src/shell/rig/mesh-file.ts src/shell/rig/model.ts src/shell/view.ts tests/shell-rig-palette.test.ts tests/shell-rig-outline.test.ts` is empty. If `main` has a newer change in one of these files, keep that change too, and say so in the report.
- Item 6 is about the work of the main thread, not about the wait for the processor. The lead wrote a tool for it, and the limit stays 50 ms. Run it in the folder of your worktree: `pnpm exec tsx /home/pc/MEGA/code/furry-beatemup-lab/runs/design/look/tools/palette-time.ts`. It takes about 20 s, and it reads the 18 model files. On the code of the first run it gave `PASS: the longest of 54 first calls is 39.7 ms (dragon), the limit is 50 ms`. Put your result in the report.
- The report of the first run is `/home/pc/MEGA/code/furry-beatemup-lab/runs/task-0814-shell-look-palette/20261229-042822/builder-report.md`, and its pictures are in `/home/pc/MEGA/code/furry-beatemup-lab/runs/task-0814-shell-look-palette/shots/`. The lead looked at the 16 models with both color sets, and they are good. They show the same code, so name them in the report, and make only the pictures of the proof lines again.
- Read the design text first: `/home/pc/MEGA/code/furry-beatemup-lab/runs/design/look/LOOK.md`. Its part "Tasks" has this task as `5`, and the sections before it give each rule and each table.
- The task `0811-shell-look-outline` is in `main`. Read its newest report: `/home/pc/MEGA/code/furry-beatemup-lab/runs/task-0811-shell-look-outline/` (the newest folder, `builder-report.md`).
- The task `0812-shell-look-pixels` is in `main`. Read its newest report: `/home/pc/MEGA/code/furry-beatemup-lab/runs/task-0812-shell-look-pixels/` (the newest folder, `builder-report.md`).

The files of this task: `src/shell/rig/palette.ts` (new), `src/shell/rig/toon.ts`, `src/shell/rig/mesh-file.ts`, `src/shell/rig/model.ts`, `src/shell/view.ts`, `tests/shell-rig-palette.test.ts` (new), `tests/shell-rig-outline.test.ts`.

The acceptance items, from the design text:

1. A test: a made-up texture with 3 color areas and soft shade gives 3 base colors.
2. A test: the same texture always gives the same base colors. The module uses no random source.
3. `fighter_stats.py` on the fox in idle: 60 colors or fewer (now 3853, the test 206, the reference fighter 57).
4. Pictures of the 16 models, each next to its picture of task 1. No area changes its hue family.
5. `p1=fox&p2=fox`: the second fox has another main hue.
6. The work for one model takes less than 50 ms. The report gives the time.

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
- `src/shell/rig/palette.ts` is in a pure folder of the shell: no `three`, no DOM, no clock, no random source.
- The build mode (the character creator) comes later with color zones for each model. Keep the base colors of a model as data that a later task can replace: one table for each model, and no color in the shader text.
- One more item for this task, from the report of `0811-shell-look-outline`: `OUTLINE.lines` in `src/shell/rig/toon.ts` is fixed at 240 lines, so the outline is 1.5 dots wide with the dot of 2 pixels that Bruno chose. Make the outline follow the dot setting of `src/shell/look/settings.ts` (task 0812): it is 1 dot wide with each value of that setting. The outline tests of `tests/shell-rig-outline.test.ts` can read the lines as a parameter. Add a test for the dots of 1, 2, 3 and 4 pixels, or for the values that the setting has.

## Open questions

## Runner report (2026-12-29T08:08:39.348Z)

- Result: FAILED
- Reason: the builder reported STATUS: partial
- Run folder: runs/task-0814-shell-look-palette/20261229-042822
- Time: 40.3 min. Tokens: 8.68 M.
- The branch task/0814-shell-look-palette stays for review.

## Runner report (2026-12-29T09:02:09.914Z)

- Result: DONE
- Reason: merged, verify of the merge CLEAN (CLEAN runs/20261229-055856-verify-947083 (193.2 s, 362.7 CPU s))
- Run folder: runs/task-0814-shell-look-palette/20261229-054724
- Time: 14.8 min. Tokens: 3.31 M.
