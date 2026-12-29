---
id: 0799-shell-creator-page
title: Build mode - the page shows the draft fighter, the help lines and the saved screen
owns:
  - src/shell/arcade/*.ts
  - src/arcade/*.ts
  - content/creator.json
  - tests/shell-arcade-build.test.ts
  - tests/shell-arcade*.test.ts
  - tests/arcade*.test.ts
  - docs/ARCADE.md
depends: [0798-arcade-creator-phase]
merge: authorized
timeout_min: 120
proof:
  - pnpm verify
  - pnpm exec vitest run tests/shell-arcade-build.test.ts
  - pnpm fb arcade --seeds 1..5
  - pnpm fb shots --page arcade.html --shot build-mode 'seed=1&skip=700&sound=0&store=0&coin=free' --play 'tap:Enter wait:40 tap:Space wait:30' --shot build-large 'seed=1&skip=700&sound=0&store=0&coin=free' --play 'tap:Enter wait:40 tap:Space wait:30 tap:ArrowDown wait:10 tap:ArrowDown wait:10 tap:ArrowRight wait:30' --shot build-saved 'seed=1&skip=700&sound=0&store=0&coin=free' --play 'tap:Enter wait:40 tap:Space wait:30 tap:Enter wait:10 tap:Enter wait:200'
---

## Goal

The cabinet page shows the build mode with the draft fighter in 3D and with help lines. After a save, it shows the screen FIGHTER SAVED. From this task, Bruno can make a fighter on the cabinet page and play it.

## Acceptance

Start:

- Start from `main`. Apply no patch.
- Read the design text first: `/home/pc/MEGA/code/furry-beatemup-lab/runs/design/creator/CREATOR-UPDATE.md`. Its part "Tasks" has this task as `10`, and the sections before it give each rule and each table.
- The task `0798-arcade-creator-phase` is in `main`. Read its newest report: `/home/pc/MEGA/code/furry-beatemup-lab/runs/task-0798-arcade-creator-phase/` (the newest folder, `builder-report.md`).

The files of this task: `src/shell/arcade/*.ts`, `src/arcade/*.ts`, `content/creator.json`, `tests/shell-arcade-build.test.ts` (new), `tests/shell-arcade*.test.ts`, `tests/arcade*.test.ts`, `docs/ARCADE.md`.

The acceptance items, from the design text:

- The page draws the draft fighter of the build mode in 3D. A change of the species or the body type shows in the next frame.
- The 3D picture uses the dot of the look settings, if the look task 0812 is in `main`.
- A help line of the select screen names the build mode, with the key name of the layout of now.
- The build mode has one help line for its buttons, with the key names of the layout of now. No line has a fixed key name.
- After a save, the screen FIGHTER SAVED shows for 120 ticks, with the name of the fighter. An attack button ends it sooner.
- Then the select screen has the cursor on the new fighter. START starts a game with it.
- The time of the saved screen comes from `content/creator.json`.
- If the shape of the cabinet state changes, its version in `src/arcade/types.ts` goes up by one.
- With a store, the page keeps the new fighter. The test hook lists it after a save.
- The layout test of the cabinet screens passes on the build mode and on the saved screen.
- Picture `build-mode`: the build mode with its rows and the draft fighter.
- Picture `build-large`: the same screen with the value LARGE in the row BODY. The fighter is larger than in the first picture.
- Picture `build-saved`: the select screen after a save, with the cursor on the new fighter.
- The builder looks at each picture. The report says what each one shows.
- `docs/ARCADE.md`, section 3, has the build mode in the order of the loop.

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
- The words of Bruno that this task serves (rulings ledger, round 10): Bruno listed what the hand test did not show, and the list ends with "nor the build mode". The build mode is the character creator.
- This design text is an update. The old text has the full design: `/home/pc/MEGA/code/furry-beatemup-lab/runs/design/creator/CREATOR.md`. Read its sections 10.3 and 10.4. Where the two texts disagree, the update wins. The old text says `cub` for the body type `small`.
- The hands design: no screen has a fixed key name. Read how the page HOW TO PLAY gets its key names, and use the same function.
- Bruno chose a dot of 2 pixels for the 3D picture (rulings ledger, round 15). If the look settings exist in your `main`, the 3D picture of the build mode uses their dot. Add no second setting.
- The camera task of the look study can change the size of a fighter on the screen. Say in the report if the large body leaves its half of the picture.
- If the shape of the cabinet state changes, read its version number in `src/arcade/types.ts` and add one. Other tasks changed that number before you.
- A row or a key of your `main` can differ from the `--play` steps of the proof. Then change the steps and say so in the report.

## Open questions
