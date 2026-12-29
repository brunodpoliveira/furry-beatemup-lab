---
id: 0812-shell-look-pixels
title: Look - the view draws large dots with hard edges
owns:
  - src/shell/view.ts
  - src/shell/main.ts
  - src/shell/arcade/main.ts
  - src/shell/look/settings.ts
  - src/shell/hook.ts
  - tests/shell-look.test.ts
  - tests/shell-input.test.ts
depends: [0810-shell-look-tones]
merge: authorized
timeout_min: 120
proof:
  - pnpm verify
  - pnpm exec vitest run tests/shell-look.test.ts tests/shell-input.test.ts
  - pnpm fb shots --shot dots 'p1=fox&p2=dummy&seed=1&skip=30&pause=1'
  - pnpm fb shots --shot boxes 'p1=fox&p2=dummy&seed=1&skip=30&pause=1&boxes=1'
  - pnpm fb shots --page arcade.html --shot cab 'skip=700&store=0&sound=0'
  - pnpm fb perf --seconds 10 --query 'p1=fox&p2=wolf&seed=1'
---

## Goal

The view draws the scene into a small picture and shows it with hard edges (L10). One setting gives the size of the dot.

## Acceptance

Start:

- Start from `main`. Apply no patch.
- Read the design text first: `/home/pc/MEGA/code/furry-beatemup-lab/runs/design/look/LOOK.md`. Its part "Tasks" has this task as `3`, and the sections before it give each rule and each table.
- For this task only, the lead gives you these lead-only paths: `src/shell/hook.ts`.
- The task `0810-shell-look-tones` is in `main`. Read its newest report: `/home/pc/MEGA/code/furry-beatemup-lab/runs/task-0810-shell-look-tones/` (the newest folder, `builder-report.md`).

The files of this task: `src/shell/view.ts`, `src/shell/main.ts`, `src/shell/arcade/main.ts`, `src/shell/look/settings.ts` (new), `src/shell/hook.ts`, `tests/shell-look.test.ts` (new), `tests/shell-input.test.ts`.

The acceptance items, from the design text:

1. A test: 1280 x 720 with a dot of 3 gives 427 x 240 dots. 960 x 720 gives 320 x 240 dots.
2. In a shot, each of 200 sample blocks of 3 x 3 pixels has one color.
3. On the cabinet page, the 3D picture and the texts use the same grid of 320 x 240 dots.
4. The boxes of `boxes=1` still show.
5. `pnpm fb perf`: the p95 is not above the p95 before the task. The report gives both.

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
- For this task only, the lead gives you the lead-only path `src/shell/hook.ts`. Add one URL option there: `dot=1`, `dot=2` or `dot=3`. With no option, the page uses the default of the settings module. Add no other option.
- Test the new option in `tests/shell-look.test.ts`. The old tests of the URL options are in `tests/shell-input.test.ts`: change that file only where the new field breaks an exact comparison.
- `src/shell/look/` is a new folder, and the lint rules do not treat it as pure. A module there with numbers only (`settings.ts`) still uses no `three`, no DOM and no clock, so a test reads it.
- If the settings record of the hands design (`fb.settings.v1`) is in your `main`, do not change it in this task. Task 15 of the design text puts the look settings into the service menu.
- The default dot is 2 pixels, not 3. So acceptance item 1 becomes: 1280 x 720 with a dot of 2 gives 640 x 360 dots, and 960 x 720 gives 480 x 360 dots. Keep a test for the dot of 3 too (427 x 240 and 320 x 240).
- Acceptance item 2 becomes: in a shot, each of 200 sample blocks of 2 x 2 pixels has one color.
- Acceptance item 3 becomes: on the cabinet page, the 3D picture has the dot of the setting, and the texts keep their grid of 320 x 240 dots. With a dot of 2, the 3D dots are smaller than the text dots. Bruno accepted that with his choice. The edges of the 3D picture and of the text grid must agree: no gap and no double line.

## Open questions

## Runner report (2026-12-29T07:28:20.966Z)

- Result: DONE
- Reason: merged, verify of the merge CLEAN (CLEAN runs/20261229-042509-verify-891524 (191.1 s, 355.4 CPU s))
- Run folder: runs/task-0812-shell-look-pixels/20261229-040753
- Time: 20.5 min. Tokens: 3.39 M.
