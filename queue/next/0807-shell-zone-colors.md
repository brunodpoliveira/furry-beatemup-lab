---
id: 0807-shell-zone-colors
title: Build mode - color zones in the material (after the look study)
owns:
  - src/shell/rig/zones.ts
  - src/shell/rig/**
  - src/shell/view.ts
  - src/arcade/*.ts
  - content/creator.json
  - tests/shell-zones.test.ts
  - tests/shell-*.test.ts
  - tests/arcade*.test.ts
  - src/shell/look/hyper-back.ts
depends: [0806-arcade-creator-bot, 0810-shell-look-tones, 0814-shell-look-palette]
merge: authorized
timeout_min: 120
proof:
  - pnpm verify
  - pnpm exec vitest run tests/shell-zones.test.ts
  - pnpm fb content-check
  - pnpm fb shots --shot fox-colors 'p1=custom-1&custom=biped.fox.normal.brawler.9.6.3&p2=fox&seed=1&skip=30&pause=1' --shot wolf-colors 'p1=custom-1&custom=biped.wolf.normal.brawler.9.6.3&p2=wolf&seed=1&skip=30&pause=1' --shot panther-colors 'p1=custom-1&custom=quad.panther.normal.feral.9.6.3&p2=quad-panther&seed=1&skip=30&pause=1'
  - pnpm fb perf --seconds 10 --query 'p1=custom-1&custom=biped.fox.normal.brawler.9.6.3&p2=fox&seed=1'
---

## Goal

A fighter shows up to three colors of the player. Each color zone of its model takes one swatch, with the tones of the look. This task waits for the look tasks 0810 and 0814.

## Acceptance

Start:

- Start from `main`. Apply no patch.
- Read the design text first: `/home/pc/MEGA/code/furry-beatemup-lab/runs/design/creator/CREATOR-UPDATE.md`. Its part "Tasks" has this task as `18`, and the sections before it give each rule and each table.
- The task `0806-arcade-creator-bot` is in `main`. Read its newest report: `/home/pc/MEGA/code/furry-beatemup-lab/runs/task-0806-arcade-creator-bot/` (the newest folder, `builder-report.md`).
- The task `0810-shell-look-tones` is in `main`. Read its newest report: `/home/pc/MEGA/code/furry-beatemup-lab/runs/task-0810-shell-look-tones/` (the newest folder, `builder-report.md`).
- The task `0814-shell-look-palette` is in `main`. Read its newest report: `/home/pc/MEGA/code/furry-beatemup-lab/runs/task-0814-shell-look-palette/` (the newest folder, `builder-report.md`).

The files of this task: `src/shell/rig/zones.ts` (new), `src/shell/rig/**`, `src/shell/view.ts`, `src/arcade/*.ts`, `content/creator.json`, `tests/shell-zones.test.ts` (new), `tests/shell-*.test.ts`, `tests/arcade*.test.ts`, `src/shell/look/hyper-back.ts`.

The acceptance items, from the design text:

- A color zone of a model is a list of its base colors. The base colors come from the palette module of the look task 0814.
- The table `SKINS` gives the zones of a model: up to three lists. A model with no zones takes no color.
- This task gives the zones of three models: the biped fox, the biped wolf and the quadruped panther.
- They are the colored case, the grey case and the black case.
- `content/creator.json` gets its palette: 24 swatches with the code numbers 1 to 24. Each one has a word of at most 8 letters and a color.
- A pure function in `src/shell/rig/zones.ts` gives the new base color of a zone for a swatch. A test checks three colors.
- The four tones of the look then come from that base color.
- A fighter with the colors 0, 0, 0 shows as before the task. Two pictures of the stock fox, before and after, are equal.
- The flash of a hit still covers the whole body in one flat color. A picture of the flash frame shows it.
- The material with zones has its own program key. So the renderer does not give it the program of another material.
- The view reads `look.colors` of the fighter record and gives the colors to the figure. A change of a color shows in the next frame.
- Pictures: each of the three models in its colors, from `custom=` options with colors.
- `pnpm fb perf` with a colored custom fighter: the p95 frame time stays below 16.7 ms. The report gives the p95 before and after.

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
- **The three planes come before this task** (Bruno, 2026-12-29). The design text of this task is older, so use the rules of your `main`: `docs/GDD.md`, `docs/CONTRACT.md` and `src/core/planes.ts`. Up on the stick is the jump, and Down is the crouch. `KeyQ` and `KeyE` change the plane, and no fighter walks in depth. The data has no `depth`, no `depthTmm` and no `walkSpeedZ`. Each box has `reach`: 2 in a hyper, 1 where the design text gives a depth of 0.50 m or more, and 0 for each other box. The grab of a hyper has `reach` 2. Each hit has a `level` by the rule of `tools/planes-data.ts`. In a test, put two fighters on the same plane when the plane is not its subject.
- This task waits for the look study. The look tasks 0810 and 0814 must be in your `main`. If they are not, stop: the task has a wrong start.
- Bruno did not answer the five questions of the design text. The lead builds with option A in each one. This task follows question 4. Bruno asked for a look with more energy (rulings ledger, rounds 12 and 15).
- Read the palette module of the look task 0814 first. The file names of this design text can differ in your `main`.
- This design text is an update. The old text has the full design: `/home/pc/MEGA/code/furry-beatemup-lab/runs/design/creator/CREATOR.md`. Read its sections 4.5 and 4.6. Where the two texts disagree, the update wins. The old text says `cub` for the body type `small`. The other parts of its section 4 are the plan only if Bruno refuses the new look.
- The dummy and the second color set keep the rule of the look.
- Tasks of the look study change `src/shell/view.ts` and the material too. Keep your change small.
- No tool makes a zone map, and no picture file is new. Start no job of the paid art service. A fault of a model is a note for the lead.
- The pattern behind a hyper has the hue opposite to the color of its fighter (rule L20, `shownHue` in `src/shell/look/hyper-back.ts`). When the player gives the first zone a color, the main hue is the hue of that color. For a grey or a black color, take the hue of the next zone with a hue, as the rows with `grey` do. A test proves the two cases.

## Open questions
