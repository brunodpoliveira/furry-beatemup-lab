---
id: 0800-arcade-creator-name
title: Build mode - the name of a fighter, with a letter grid
owns:
  - src/arcade/creator-name.ts
  - src/arcade/*.ts
  - src/shell/arcade/*.ts
  - content/creator.json
  - tests/arcade-creator-name.test.ts
  - tests/arcade*.test.ts
  - tests/shell-arcade*.test.ts
  - docs/ARCADE.md
depends: [0799-shell-creator-page]
merge: authorized
timeout_min: 120
proof:
  - pnpm verify
  - pnpm exec vitest run tests/arcade-creator-name.test.ts
  - pnpm fb arcade --seeds 1..5
  - pnpm fb shots --page arcade.html --shot build-name 'seed=1&skip=700&sound=0&store=0&coin=free' --play 'tap:Enter wait:40 tap:Space wait:30 tap:Enter wait:10 tap:ArrowUp wait:10 tap:KeyA wait:20 tap:KeyA wait:10 tap:KeyA wait:10'
---

## Goal

The player gives a name to the fighter with a letter grid. The name shows on the select screen.

## Acceptance

Start:

- Start from `main`. Apply no patch.
- Read the design text first: `/home/pc/MEGA/code/furry-beatemup-lab/runs/design/creator/CREATOR-UPDATE.md`. Its part "Tasks" has this task as `11`, and the sections before it give each rule and each table.
- The task `0799-shell-creator-page` is in `main`. Read its newest report: `/home/pc/MEGA/code/furry-beatemup-lab/runs/task-0799-shell-creator-page/` (the newest folder, `builder-report.md`).

The files of this task: `src/arcade/creator-name.ts` (new), `src/arcade/*.ts`, `src/shell/arcade/*.ts`, `content/creator.json`, `tests/arcade-creator-name.test.ts` (new), `tests/arcade*.test.ts`, `tests/shell-arcade*.test.ts`, `docs/ARCADE.md`.

The acceptance items, from the design text:

- The build mode has the row NAME before DONE. An attack button on it opens the letter grid.
- The grid has 40 cells: 26 letters, 10 digits, the hyphen, the space, DEL and END.
- The symbols of the grid come from the name rule of `content/creator.json`.
- A name has 1 to 8 symbols. The ninth symbol does not go in. An empty name keeps the word of the species.
- In the grid, the stick moves the cursor, and the cursor goes round at each edge. An attack button takes the cell.
- GRD deletes one symbol, and START ends the grid. The cell END ends it too.
- The idle count works in the letter grid.
- A test runs one list of presses two times. The states are equal.
- The cell of a custom fighter on the select screen shows its name.
- The screen model draws the grid, the name and the cursor in plain text. The layout test passes on it.
- If the shape of the cabinet state changes, its version in `src/arcade/types.ts` goes up by one.
- Picture `build-name`: the letter grid with a name.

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
- This design text is an update. The old text has the full design: `/home/pc/MEGA/code/furry-beatemup-lab/runs/design/creator/CREATOR.md`. Read its section 10.4. Where the two texts disagree, the update wins. The old text says `cub` for the body type `small`.
- A name is free text of 8 symbols. No rule checks its meaning.
- The hands design has a remap of the keys. So the letter grid stays: each key of the keyboard can be a game button.
- The hands design: no screen has a fixed key name. Read how the page HOW TO PLAY gets its key names, and use the same function.
- If the shape of the cabinet state changes, read its version number in `src/arcade/types.ts` and add one. Other tasks changed that number before you.
- A row or a key of your `main` can differ from the `--play` steps of the proof. Then change the steps and say so in the report.

## Open questions
