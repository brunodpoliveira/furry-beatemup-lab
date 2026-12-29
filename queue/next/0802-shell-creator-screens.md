---
id: 0802-shell-creator-screens
title: Build mode - the full screens
owns:
  - src/shell/arcade/creator-model.ts
  - src/shell/arcade/*.ts
  - src/arcade/*.ts
  - arcade.html
  - content/creator.json
  - tests/shell-arcade-creator.test.ts
  - tests/shell-arcade*.test.ts
  - tests/arcade*.test.ts
  - tests/lint-pure-modules.test.ts
  - docs/ARCADE.md
depends: [0801-arcade-creator-edit]
merge: authorized
timeout_min: 120
proof:
  - pnpm verify
  - pnpm exec vitest run tests/shell-arcade-creator.test.ts tests/lint-pure-modules.test.ts
  - pnpm fb arcade --seeds 1..5
  - pnpm fb shots --page arcade.html --shot build-mode 'seed=1&skip=700&sound=0&store=0&coin=free' --play 'tap:Enter wait:40 tap:Space wait:30' --shot build-name 'seed=1&skip=700&sound=0&store=0&coin=free' --play 'tap:Enter wait:40 tap:Space wait:30 tap:Enter wait:10 tap:ArrowUp wait:10 tap:KeyA wait:20 tap:KeyA wait:10 tap:KeyA wait:10' --shot build-leave 'seed=1&skip=700&sound=0&store=0&coin=free' --play 'tap:Enter wait:40 tap:Space wait:30 tap:ShiftLeft wait:20'
  - pnpm fb shots --page arcade.html --shot build-saved 'seed=1&skip=700&sound=0&store=0&coin=free' --play 'tap:Enter wait:40 tap:Space wait:30 tap:Enter wait:10 tap:Enter wait:40' --shot build-select 'seed=1&skip=700&sound=0&store=0&coin=free' --play 'tap:Enter wait:40 tap:Space wait:30 tap:Enter wait:10 tap:Enter wait:200' --shot build-delete 'seed=1&skip=700&sound=0&store=0&coin=free' --play 'tap:Enter wait:40 tap:Space wait:30 tap:Enter wait:10 tap:Enter wait:200 tap:ShiftLeft wait:30 tap:Enter wait:10 tap:ArrowDown wait:10 tap:KeyA wait:20'
---

## Goal

Each screen of the build mode gets its full layout on the 320 by 240 dots. The rows get arrows and counts. The numbers of the fighter show under the rows, and the fighter stands in the right half.

## Acceptance

Start:

- Start from `main`. Apply no patch.
- Read the design text first: `/home/pc/MEGA/code/furry-beatemup-lab/runs/design/creator/CREATOR-UPDATE.md`. Its part "Tasks" has this task as `13`, and the sections before it give each rule and each table.
- The task `0801-arcade-creator-edit` is in `main`. Read its newest report: `/home/pc/MEGA/code/furry-beatemup-lab/runs/task-0801-arcade-creator-edit/` (the newest folder, `builder-report.md`).

The files of this task: `src/shell/arcade/creator-model.ts` (new), `src/shell/arcade/*.ts`, `src/arcade/*.ts`, `arcade.html`, `content/creator.json`, `tests/shell-arcade-creator.test.ts` (new), `tests/shell-arcade*.test.ts`, `tests/arcade*.test.ts`, `tests/lint-pure-modules.test.ts`, `docs/ARCADE.md`.

The acceptance items, from the design text:

- The pixel font has the glyphs `<` and `%`.
- Each row shows its label, its value between two arrows, and its place in the list, for example 5/8.
- The columns start at the dots 8, 62, 70, 134 and 146, as in section 10.3 of the old text.
- A list with one value shows 1/1, and the help line says ONLY ONE YET.
- Two lines show the numbers of the draft. They are the reach and the body in percent, the health, the ground speed in percent and the armor.
- These numbers come from the fighter record of the draft and from the rules.
- The fighter stands in the right half of the picture, between the dots 180 and 312.
- Each help line names its buttons with the key names of the layout of now.
- The rows of a repair show in red until the player changes them.
- The screen FIGHTER SAVED shows the name in double size and the slot. With no store, it says NOT STORED in place of the slot.
- The layout test of the cabinet screens passes on each screen of the build mode. It uses the longest words of the data.
- That test proves: no text is nearer than 8 dots to the edge, and no two texts overlap.
- Each word comes from `content/creator.json`, and the font has each glyph of each word.
- `src/shell/arcade/creator-model.ts` is pure. A lint scan in `tests/lint-pure-modules.test.ts` proves it.
- The builder makes six pictures: the build mode, the letter grid and the box LEAVE. The three others are the saved screen, the select screen with a custom fighter, and the box DELETE.
- The builder looks at each picture. A person who does not know the game can make a fighter with the help lines only.
- `docs/ARCADE.md` has the layout of each screen of the build mode.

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
- This design text is an update. The old text has the full design: `/home/pc/MEGA/code/furry-beatemup-lab/runs/design/creator/CREATOR.md`. Read its sections 10.3, 10.4 and 10.5. Where the two texts disagree, the update wins. The old text says `cub` for the body type `small`.
- The hands design: no screen has a fixed key name. Read how the page HOW TO PLAY gets its key names, and use the same function.
- The look study gives the cabinet a bold font and new screen parts (its tasks 0820 to 0822). Use the font and the parts of your `main`. If it has two fonts, each one gets the new glyphs.
- Bruno chose a dot of 2 pixels for the 3D picture (rulings ledger, round 15). If the look settings exist in your `main`, the 3D picture of the build mode uses their dot. Add no second setting.
- No task changes the lint config file. Prove that the new module is pure with a scan in `tests/lint-pure-modules.test.ts`, and ask for the lint row under LEAD-REQUESTS.
- A row or a key of your `main` can differ from the `--play` steps of the proof. Then change the steps and say so in the report.

## Open questions
