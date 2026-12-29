---
id: 0796-shell-arcade-custom
title: Build mode - the cabinet page stores and shows the custom fighters
owns:
  - src/shell/arcade/*.ts
  - src/shell/view.ts
  - src/shell/custom-store.ts
  - src/shell/rig/figure-key.ts
  - tests/shell-arcade-store.test.ts
  - tests/shell-*.test.ts
  - docs/ARCADE.md
  - src/shell/look/hyper-back.ts
depends: [0795-arcade-custom-context]
merge: authorized
timeout_min: 120
proof:
  - pnpm verify
  - pnpm exec vitest run tests/shell-arcade-store.test.ts
  - pnpm fb arcade --seeds 1..5
  - pnpm fb shots --page arcade.html --shot custom-page 'seed=1&skip=700&sound=0&store=0&coin=free&custom=biped.wolf.large.brawler' --play 'tap:Enter wait:40 tap:ArrowLeft wait:20'
  - pnpm fb perf --page arcade.html --seconds 10 --query 'skip=700&store=0&sound=0&custom=biped.wolf.large.brawler'
---

## Goal

The cabinet page keeps the custom fighters in the store of the browser. It shows each one with the model of its species. A URL option gives custom fighters to a picture run.

## Acceptance

Start:

- Start from `main`. Apply no patch.
- Read the design text first: `/home/pc/MEGA/code/furry-beatemup-lab/runs/design/creator/CREATOR-UPDATE.md`. Its part "Tasks" has this task as `7`, and the sections before it give each rule and each table.
- The task `0795-arcade-custom-context` is in `main`. Read its newest report: `/home/pc/MEGA/code/furry-beatemup-lab/runs/task-0795-arcade-custom-context/` (the newest folder, `builder-report.md`).

The files of this task: `src/shell/arcade/*.ts`, `src/shell/view.ts`, `src/shell/custom-store.ts`, `src/shell/rig/figure-key.ts` (new), `tests/shell-arcade-store.test.ts` (new), `tests/shell-*.test.ts`, `docs/ARCADE.md`, `src/shell/look/hyper-back.ts`.

The acceptance items, from the design text:

- With no URL fighter, the page reads the key `fb.fighters.v1` at its start and gives the slots to the cabinet.
- When the slots of the cabinet state change, the page writes the key. It writes at no other time.
- With `store=0`, or with a higher version in the store, the page writes no key. A test with a made store proves it.
- The URL option `custom=` with a recipe text fills the slots from slot 1, in memory. Then the page reads no store and writes none.
- The view takes the live context of each frame. A custom fighter shows with the model of its species.
- `src/shell/rig/figure-key.ts` gives one text for a figure: the fighter id, the model, the body type and the colors.
- The view makes a new figure when that text changes.
- A test: the text changes with the species, the body type or a color. It does not change with the name, the health or the place.
- CLEAR DATA of the service menu changes no slot. A test proves it.
- The test hook of the page lists the ids of the custom fighters and the numbers of the bad slots.
- Picture `custom-page`: the last page of the select screen has the cell of the URL fighter, with its name.
- A second picture has the cursor on that cell: the name, the style and the model of the species show. The report gives its `--play` steps.
- `pnpm fb perf --page arcade.html --seconds 10` is CLEAN with a URL fighter.
- `docs/ARCADE.md` has the URL option in section 16 and the key in section 9.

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
- This design text is an update. The old text has the full design: `/home/pc/MEGA/code/furry-beatemup-lab/runs/design/creator/CREATOR.md`. Read its sections 6 and 11.2. Where the two texts disagree, the update wins. The old text says `cub` for the body type `small`.
- Tasks of the look study and of other designs change `src/shell/view.ts` too. Keep your change small: the context of each frame, and the figure key.
- The hands design: CLEAR DATA does not touch the settings. It does not touch the fighters either.
- The page draws each fighter of the roster one time at its start, and the model store holds 4 models. Say in the report how long the start takes with 8 URL fighters.
- A file in the rig folder is pure by the lint rules. Keep `src/shell/rig/figure-key.ts` free of three and of the DOM.
- On the select screen, one press to the left goes from the first cell to the last page.
- If the look settings exist in your `main`, do not change them.
- The pattern behind a hyper has the hue opposite to the color of its fighter (rule L20). `shownHue` in `src/shell/look/hyper-back.ts` reads the main hue by fighter id from `MAIN_HUES`. A custom fighter has no row there, so each one gets the default hue. Give it the row of the stock fighter with the same model (body plan and species). A test proves it for one custom fighter of each body plan.

## Open questions
