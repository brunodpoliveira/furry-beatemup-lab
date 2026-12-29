---
id: 0822-arcade-screens-bold
title: Look - the title, select and end screens in the bold look
owns:
  - src/shell/arcade/screens.ts
  - src/shell/arcade/screen-model.ts
  - src/shell/arcade/screen-parts.ts
  - arcade.html
  - content/arcade.json
  - src/arcade/data.ts
  - tests/shell-arcade*.test.ts
  - tests/arcade-data.test.ts
depends: [0820-arcade-font-bold, 0821-arcade-hud-bars, 0717-arcade-setup-step, 0718-arcade-move-list]
merge: authorized
timeout_min: 120
proof:
  - pnpm verify
  - pnpm exec vitest run tests/arcade-data.test.ts
  - pnpm fb arcade --seeds 1..5
  - pnpm fb content-check
  - pnpm fb shots --page arcade.html --shot title 'skip=700&store=0&sound=0'
---

## Goal

The title screen, the select screen and the end screen use the bold font, panels of color and slow rays (R30, section 5.5). Each word is data, so Bruno's title goes in with no change of code.

## Acceptance

Start:

- Start from `main`. Apply no patch.
- Read the design text first: `/home/pc/MEGA/code/furry-beatemup-lab/runs/design/look/LOOK.md`. Its part "Tasks" has this task as `13`, and the sections before it give each rule and each table.
- The task `0820-arcade-font-bold` is in `main`. Read its newest report: `/home/pc/MEGA/code/furry-beatemup-lab/runs/task-0820-arcade-font-bold/` (the newest folder, `builder-report.md`).
- The task `0821-arcade-hud-bars` is in `main`. Read its newest report: `/home/pc/MEGA/code/furry-beatemup-lab/runs/task-0821-arcade-hud-bars/` (the newest folder, `builder-report.md`).
- The task `0717-arcade-setup-step` is in `main`. Read its newest report: `/home/pc/MEGA/code/furry-beatemup-lab/runs/task-0717-arcade-setup-step/` (the newest folder, `builder-report.md`).
- The task `0718-arcade-move-list` is in `main`. Read its newest report: `/home/pc/MEGA/code/furry-beatemup-lab/runs/task-0718-arcade-move-list/` (the newest folder, `builder-report.md`).

The files of this task: `src/shell/arcade/screens.ts`, `src/shell/arcade/screen-model.ts`, `src/shell/arcade/screen-parts.ts`, `arcade.html`, `content/arcade.json`, `src/arcade/data.ts`, `tests/shell-arcade*.test.ts`, `tests/arcade-data.test.ts`.

The acceptance items, from the design text:

1. The title has 1 to 3 lines and one subtitle line. A test: titles of 1, 2 and 3 words fit, with 4 to 14 letters in a line.
2. The words come from `content/arcade.json`. The title is `FUR & IRON` with the subtitle `REPRISAL` (in `main` since task `0719`).
3. The title picture has the four dark shapes, the earth and the city of section 5.5, as flat shapes.
4. The rays obey L17. A test checks one point for 60 ticks.
5. Pictures of the cabinet: the title (tick 700), the select screen, the end screen.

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
- The plot of Bruno (`docs/RULINGS.md`, rounds 13 and 14): four mercenaries, Bishop Blackfire, a city, a grave. Section 5.5 of the design text has the title picture: four dark shapes, the earth and the city, as flat shapes.
- `content/arcade.json` is content: run `pnpm fb content-check` after a change. Change only the words and the fields that this task needs.
- Other tasks change the same cabinet files. Keep each screen and each test of them.
- The title of the game is `FUR & IRON: REPRISAL` (the ledger, rounds 19 and 20). `FUR & IRON` is the title and `REPRISAL` is the subtitle. The game has no tagline: draw no line of that kind. Read the logo note in `/home/pc/MEGA/code/furry-beatemup-lab/runs/design/story/TITLE.md`, part 5. The name leads, so the subtitle is smaller than the name. One picture of the proof shows this title.

## Open questions

## Runner report (2026-12-29T13:05:29.459Z)

- Result: DONE
- Reason: merged, verify of the merge CLEAN (CLEAN runs/20261229-100027-verify-1078923 (302.1 s, 374.8 CPU s))
- Run folder: runs/task-0822-arcade-screens-bold/20261229-093420
- Time: 31.2 min. Tokens: 4.62 M.
