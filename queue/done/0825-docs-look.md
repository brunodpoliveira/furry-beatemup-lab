---
id: 0825-docs-look
title: Look - the docs, the lint lists and small repairs that the look builders asked for
owns:
  - docs/CONTRACT.md
  - docs/ARCADE.md
  - eslint.config.js
  - tools/browser.ts
  - src/shell/arcade/cabinet-sounds.ts
  - src/shell/arcade/main.ts
  - src/shell/arcade/loop-speed.ts
  - tests/lint-pure-modules.test.ts
  - tests/shell-skins.test.ts
  - tests/arcade-move-list.test.ts
depends: [0824-arcade-service-look]
merge: authorized
timeout_min: 120
proof:
  - pnpm verify
  - pnpm exec vitest run tests/lint-pure-modules.test.ts tests/shell-skins.test.ts tests/arcade-move-list.test.ts
  - python3 ~/.claude/skills/ste-writing/ste-lint.py --fail-over 2.5 docs/CONTRACT.md
  - python3 ~/.claude/skills/ste-writing/ste-lint.py --fail-over 2.5 docs/ARCADE.md
  - pnpm fb shots --page arcade.html --shot title 'skip=700&store=0&sound=0'
---

## Goal

The docs and the lint lists agree with the code after the look pack. The game plays as before.

## Acceptance

Start:

- Start from `main`. Apply no patch.
- For this task only, the lead gives you these lead-only paths: `docs/CONTRACT.md`, `eslint.config.js`, `tools/browser.ts`.
- The tasks `0810` to `0824` are in `main`. Read the code of each file before you write its row: the code wins over the text below.

The acceptance items:

1. `docs/CONTRACT.md`, section 7, table "Modules": one row for each new file of `src/shell/look/`, and a text for `rig/tones.ts` and `rig/palette.ts` in the row of `rig/` or in rows of their own. Texts to start from:
   - `rig/tones.ts`: "The table of the four tones, the pure function and the shader text. Pure."
   - `rig/palette.ts`: "The base colors of a texture, at most 8, and the second color set. Pure."
   - `look/settings.ts`: "The settings of the look and the grid of the dots. Pure."
   - `look/fx-shapes.ts`: "All effects, shots and flight flames as flat parts at an age, with the tables of their tones and sizes. Pure."
   - `look/beam.ts`: "The flat parts of a beam at a tick: bands, start and burst. Pure."
   - `look/stage-table.ts`: "The colors and the layout of the city stage, its light and shade for the tones of the fighters, the bands of the floor, and the shadow. Pure."
   - `look/stage.ts`: "The flat shapes of the stage (`cityParts`), and the one mesh that draws them."
   - In the row of the option `greybox=1`, add: "The grey room replaces the stage, and the tones have no stage color."
   - `look/hyper-back.ts`: "Which flat pattern replaces the stage in a hyper, its tone at a point and a tick, the main hue of each fighter, and the shader text from the same table. Pure."
   - `anim/pose-clock.ts`: "The poses on twos: which state gives the pose of each body. The page notes each tick. Pure."
   - `effects.ts`: "The records of the effects, their parts at a tick, and the painter that the view uses too."
2. The rows of the files that the look pack changed (`effects.ts`, `view.ts`, `feel.ts`, `rig/`) say what each file does now.
3. `docs/CONTRACT.md`, section 7, table "URL options": a row for `dot=1`, `dot=2` and `dot=3` ("The size of a dot of the 3D picture, in pixels at 720 lines. Default 2. The cabinet page reads it too."), a row for `twos=0` ("A body shows a new pose on each tick. Default: on each second tick, `LOOK.twos`. It works on the two pages."), and a row for each other new option of the look pack. `docs/ARCADE.md`, section 16, names the option `twos` too.
4. `docs/CONTRACT.md`, section 7: a short part "The look" with the rules of the picture: four flat tones, an outline of one dot, large dots with hard edges, at most 8 base colors, the second color set of a mirror match, the size of a standing fighter, and the flat effects. Mark it "Proposal, not confirmed by Bruno". Only the dot of 2 pixels has his word (`docs/RULINGS.md`, round 15).
5. `eslint.config.js`: `src/shell/look/` is a pure folder like `rig` and `anim`, with an exception for each file of it that imports three or uses the DOM. No rule becomes weaker.
6. `tests/lint-pure-modules.test.ts`: `tones` and `palette` are in the scan of the pure rig modules, and the pure files of `src/shell/look/` have a scan.
7. `tests/shell-skins.test.ts`: the test "gives the dummy place one flat color on each model" has a title that is true now. An equal fighter shows the second color set. The test itself stays as strong as it is.
8. The clock rule `clockStood` moves into `src/shell/arcade/cabinet-sounds.ts`. `src/shell/arcade/main.ts`, `src/shell/arcade/loop-speed.ts` and `tests/arcade-move-list.test.ts` use it from there. No sound changes.
9. `docs/ARCADE.md`, section 26: the page MOVE LIST has the sound of a take when it opens and when it closes. Section 16, row `pixel-font.ts`: add "and the bold font of 9 x 11 dots, with its outline and its block shade".
   - `docs/ARCADE.md`, section 16, under "Proposal, not confirmed by Bruno": the life bar of 166 dots, the enemy bar one row lower at the right, the meter of three segments, the hit counter from 2 hits, the line `START - MOVE LIST`, and the dark outline of each text. SCORE, BEST and TIME have new places and a gold color. TIME UP is on the floor under the feet. Section 25: the fighter name is at the top left, and not before the two words at the bottom right. Read the newest report of the task `0821-arcade-hud-bars` for the numbers.
   - `docs/ARCADE.md`, sections 10 and 16, under the same heading: the backdrop of the title, the select screen and the end screen. It has rays that turn 12 degrees in one second, panels and the title picture with four dark shapes, the earth, the city and the cathedral. Write the bold texts of the three screens, and the limit of the title (3 lines of 14 letters). Read the newest report of the task `0822-arcade-screens-bold`.
10. `tools/browser.ts`: the comment of `play` names codes of the layout `arrows`, for example `ArrowRight` and `KeyA`. Change only that comment.

## Notes

- This task came from the requests of the builders of 0735 and 0810 to 0824 (`runs/design/lead/LEAD-REQUESTS.md` in the main folder, part "The look pack").
- This task has a merge marker by the word of Bruno for the night of 2026-12-29 (`docs/RULINGS.md`, round 28): its branch goes to `main` when the builder, the critic and verify pass.
- Each rule and each value of the design text is a proposal that Bruno did not confirm. Write "Proposal, not confirmed by Bruno" at the top of each new section of a doc.
- Change only the files of the list `owns`. If the task needs one more file, write it under LEAD-REQUESTS and do not change it.
- An old test in a file of `owns` can fail because of your change. Repair that test so that it still tests its own rule, and say the change in the report.
- Never weaken an old test, and never change a golden hash that the task does not name.
- The game is original (CLAUDE.md, "Originality"). Copy no name, pose, effect or sound of another game.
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
- This task changes texts, lint lists, one test title and the place of one function. The core, the content and the drivers stay the same, and no golden hash changes.
- A tick number of the design text is from the `main` of 2026-12-28 at 17:00. Other tasks change the bot, so the same moment can have another tick in your `main`. Find it in the `events.jsonl` of `pnpm fb run training --seed 1`, and give each new number in the report.

## Open questions

## Runner report (2026-12-29T14:17:00.462Z)

- Result: DONE
- Reason: merged, verify of the merge CLEAN (CLEAN runs/20261229-111453-verify-1142466 (126.6 s, 321.9 CPU s))
- Run folder: runs/task-0825-docs-look/20261229-110535
- Time: 11.4 min. Tokens: 4.72 M.
