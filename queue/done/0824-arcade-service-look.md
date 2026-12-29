---
id: 0824-arcade-service-look
title: Look - the look settings in the service menu
owns:
  - src/shell/arcade/service-model.ts
  - src/shell/arcade/storage.ts
  - src/shell/arcade/options.ts
  - src/shell/arcade/main.ts
  - src/shell/look/settings.ts
  - tests/shell-arcade-service.test.ts
  - tests/shell-look.test.ts
  - src/arcade/settings.ts
  - src/arcade/types.ts
  - src/arcade/cabinet.ts
  - src/arcade/data.ts
  - src/arcade/check.ts
  - content/arcade.json
  - src/shell/arcade/screen-model.ts
  - src/shell/arcade/screens.ts
  - src/shell/settings-store.ts
  - src/shell/training-settings.ts
  - src/shell/main.ts
  - src/shell/hook.ts
  - src/shell/view.ts
  - src/shell/effects.ts
  - src/shell/feel.ts
  - tests/shell-feel.test.ts
  - src/shell/look/fx-shapes.ts
  - src/shell/look/hyper-back.ts
  - tests/arcade*.test.ts
  - tests/shell-arcade*.test.ts
  - tests/shell-input.test.ts
  - tests/shell-effects.test.ts
  - docs/ARCADE.md
depends: [0818-shell-fx-hyper, 0823-shell-anim-twos, 0715-arcade-game-settings]
merge: authorized
timeout_min: 120
proof:
  - pnpm verify
  - pnpm exec vitest run tests/shell-arcade-service.test.ts tests/shell-look.test.ts
  - pnpm fb arcade --seeds 1..5
  - pnpm fb shots --page arcade.html --shot service 'skip=700&store=0&sound=0' --play 'tap:F2 wait:20'
---

## Goal

The service menu of the cabinet gets the settings of the look: the dot, the poses on twos and the large flashes. Bruno changes them with no new build.

## Acceptance

Start:

- Start from `main`. Apply no patch.
- Read the design text first: `/home/pc/MEGA/code/furry-beatemup-lab/runs/design/look/LOOK.md`. Its part "Tasks" has this task as `15`, and the sections before it give each rule and each table.
- For this task only, the lead gives you this lead-only path: `src/shell/hook.ts`.
- The task `0818-shell-fx-hyper` is in `main`. Read its newest report: `/home/pc/MEGA/code/furry-beatemup-lab/runs/task-0818-shell-fx-hyper/` (the newest folder, `builder-report.md`).
- The task `0823-shell-anim-twos` is in `main`. Read its newest report: `/home/pc/MEGA/code/furry-beatemup-lab/runs/task-0823-shell-anim-twos/` (the newest folder, `builder-report.md`).
- The task `0715-arcade-game-settings` is in `main`. Read its newest report: `/home/pc/MEGA/code/furry-beatemup-lab/runs/task-0715-arcade-game-settings/` (the newest folder, `builder-report.md`).

The files of this task: `src/shell/arcade/service-model.ts`, `src/shell/arcade/storage.ts`, `src/shell/arcade/options.ts`, `src/shell/arcade/main.ts`, `src/shell/look/settings.ts`, `tests/shell-arcade-service.test.ts`, `tests/shell-look.test.ts`, `src/arcade/settings.ts`, `src/arcade/types.ts`, `src/arcade/cabinet.ts`, `src/arcade/data.ts`, `src/arcade/check.ts`, `content/arcade.json`, `src/shell/arcade/screen-model.ts`, `src/shell/arcade/screens.ts`, `src/shell/settings-store.ts`, `src/shell/training-settings.ts`, `src/shell/main.ts`, `src/shell/hook.ts`, `src/shell/view.ts`, `src/shell/effects.ts`, `src/shell/look/fx-shapes.ts`, `src/shell/look/hyper-back.ts`, `tests/arcade*.test.ts`, `tests/shell-arcade*.test.ts`, `tests/shell-input.test.ts`, `tests/shell-effects.test.ts`, `docs/ARCADE.md`.

The acceptance items, from the design text:

1. A test: each setting has its values and its default. The storage gives the same values back.
2. With the large flashes off, a hyper keeps the stage, and a spark has no white first drawing.
3. Pictures of the cabinet: the service page, and one fight with a dot of 1 and of 3.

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
- Bruno wrote on 2026-12-28: "add a service menu if you haven't done so so i may alter configurations without needing a rebuild". The look settings go into that menu.
- The hands design has the page GAME SETTINGS and the settings record `fb.settings.v1`. Read how the task `0715-arcade-game-settings` stores a value, and store the look settings the same way. Add no second record.
- The training room reads the same settings, if its settings task of the hands design (`0713-shell-training-settings`) is in your `main`. If that needs a file outside `owns`, write the request and do not change the file.
- The design text wrote its file list before the hands tasks. The settings record `fb.settings.v1` is now in `src/arcade/settings.ts`, with its schema, its choices and `effectiveData`. The page GAME SETTINGS is in `src/shell/arcade/service-model.ts`. So the lead added the files that a new setting needs. Change only those that you need.
- The record has the parts `play`, `game` and `keys`. Add one part for the look: the dot (1, 2 or 3), the poses on twos (on or off) and the large flashes (on or off). An old record with no look part gives the default values, and it loses nothing.
- An option in the address (`dot=`, `twos=`) wins over the stored value, as the other options do.
- Write the new rows in `docs/ARCADE.md`, in the section of GAME SETTINGS.
- The task `0821` left the word `HITS` as a constant in `src/shell/arcade/screen-model.ts`. All words of the cabinet come from `content/arcade.json`. Move it to `words.playing` there, with its check in `src/arcade/data.ts`, and read it from the data.
- The decision about a full flash is in `getsFlash` of `src/shell/feel.ts` since the task `0786`: a white body with a full white star. So the setting for large flashes acts there. With the setting off, no blow gets a white body or a white first drawing, and each hit keeps its small star.
- A small repair of the flash limit comes with this task. Three hypers have 4 large flashes in one second on the real page (measured by the lead on 2026-12-29). The lead tried the repair, and each case then has 3. The patch is `/home/pc/MEGA/code/furry-beatemup-lab/runs/design/look/hold-flash.patch`. Read it with `cat`, and make the same changes by hand in `feel.ts`, `effects.ts` and `look/fx-shapes.ts`:
  - The window of the limit is 64 ticks, not 60.
  - The hits inside a hold (`hold: true` in the event) get at most 2 flashes. The third one stays free for the slam at the end, because its launch mark and its dust are one large light change.
  - The dust of a floor contact is the small one when its body had 3 flashes in the window. It reads `cue.small`, as the dust of a fall does.
  - Tests: 4 strong hits with 20 ticks between them give 3 flashes, 6 hits in a hold give 2, and a slam after 3 flashes has the small dust.
  - Proof on the page, 3 or fewer in each case: `pnpm exec tsx /home/pc/MEGA/code/furry-beatemup-lab/runs/design/look/tools/flash-page.ts 'p1=wolf&p2=dummy&seed=1&bot=1&from=1997&ticks=100' 'p1=bear&p2=dummy&seed=1&bot=1&from=1347&ticks=80' 'p1=quad&p2=dummy&seed=1&bot=1&from=715&ticks=80'`.
- A note of the critic of `0822`: `src/shell/arcade/screens.ts` paints the ray dots of the title again on each new tick, but their tones change only on each second tick. Paint them only when they change. Write the frame time of the title screen before and after in the report, measured with `performance.now()` round the paint call.

## Open questions

## Runner report (2026-12-29T14:05:33.184Z)

- Result: DONE
- Reason: merged, verify of the merge CLEAN (CLEAN runs/20261229-110242-verify-1136562 (169.8 s, 342.4 CPU s))
- Run folder: runs/task-0824-arcade-service-look/20261229-103536
- Time: 29.9 min. Tokens: 7.95 M.
