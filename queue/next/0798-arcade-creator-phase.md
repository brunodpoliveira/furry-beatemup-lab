---
id: 0798-arcade-creator-phase
title: Build mode - the select screen opens the build mode, and a save gives a fighter
owns:
  - src/arcade/*.ts
  - src/shell/arcade/*.ts
  - content/creator.json
  - tests/arcade-creator-phase.test.ts
  - tests/*.test.ts
  - docs/ARCADE.md
depends: [0797-arcade-creator-steps]
merge: authorized
timeout_min: 120
proof:
  - pnpm verify
  - pnpm exec vitest run tests/arcade-creator-phase.test.ts
  - pnpm fb content-check
  - pnpm fb arcade --seeds 1..20
  - pnpm fb shots --page arcade.html --shot build-plain 'seed=1&skip=700&sound=0&store=0&coin=free' --play 'tap:Enter wait:40 tap:Space wait:30'
---

## Goal

The cabinet has the phase of the build mode. The select screen opens it, the rows work, and a save gives a new fighter on the select screen. The page shows it as a plain screen.

## Acceptance

Start:

- Start from `main`. Apply no patch.
- Read the design text first: `/home/pc/MEGA/code/furry-beatemup-lab/runs/design/creator/CREATOR-UPDATE.md`. Its part "Tasks" has this task as `9`, and the sections before it give each rule and each table.
- The task `0797-arcade-creator-steps` is in `main`. Read its newest report: `/home/pc/MEGA/code/furry-beatemup-lab/runs/task-0797-arcade-creator-steps/` (the newest folder, `builder-report.md`).

The files of this task: `src/arcade/*.ts`, `src/shell/arcade/*.ts`, `content/creator.json`, `tests/arcade-creator-phase.test.ts` (new), `tests/*.test.ts`, `docs/ARCADE.md`.

The acceptance items, from the design text:

- The cabinet has the phase `creator`. The legal ways are from `select` to `creator` and back.
- The version of the cabinet state in `src/arcade/types.ts` goes up by one.
- While a slot is free, the select screen has one more cell after the last fighter. It is the cell of the build mode.
- An attack button or START on that cell opens the build mode. The JMP button opens it from each cell.
- With no free slot, the cell does not show, and JMP opens no build mode.
- The build mode costs no credit. The count of the select screen stops while it is open, and then it starts again at its full value.
- Each tick of the phase goes through the steps module of task 8.
- The live context has the draft as the fighter `custom-draft`. The select screen never lists it.
- The screen of the build mode holds a game state with the draft fighter. The select screen does the same for its cursor.
- A change of the species, the body type or the style gives a new game state in the same tick.
- The result "save" writes the recipe to the first free slot. Then the select screen shows, with the cursor on the new fighter.
- The result "leave" goes back to the select screen with no save. The draft stays in the cabinet state.
- A game with the new fighter gives a score row with its id.
- The cabinet gives the events `creator_opened`, `creator_closed` and `fighter_saved`. `docs/ARCADE.md`, section 11, lists them.
- The count of the select screen can end on the cell of the build mode. Then the cabinet takes the first stock fighter.
- The bot player goes past the cell, and it still takes each stock fighter. `pnpm fb arcade --seeds 1..20` is CLEAN.
- The phase check of a run knows the phase `creator` and its time limit.
- The screen model has a case for the phase. It shows the title BUILD MODE, each row with its value, and a mark on the cursor row.
- The select screen shows the new cell with the word `+ BUILD`. The font has each glyph of each new word.
- Each word comes from `content/creator.json`.
- A test gives one list of inputs with a save two times. The two cabinet states are equal.
- Picture `build-plain`: the page shows the plain screen of the build mode after one press of JMP on the select screen.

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
- The words of Bruno that this task serves (rulings ledger, round 10): Bruno listed what the hand test did not show, and the list ends with "nor the build mode". The build mode is the character creator. Bruno must find it at once. So the JMP button opens it from each cell of the select screen.
- This design text is an update. The old text has the full design: `/home/pc/MEGA/code/furry-beatemup-lab/runs/design/creator/CREATOR.md`. Read its sections 10.1 and 10.4. Where the two texts disagree, the update wins. The old text says `cub` for the body type `small`.
- Read the version number of the cabinet state in `src/arcade/types.ts` and add one. Other tasks changed that number before you.
- The hands design wins over section 10.1 of the old text: the loop is select, then setup, then playing. The build mode opens from the select screen and goes back there. Do not change the setup step.
- The screen model has one case for each phase. Add the case for the new phase in the same commit, or the type check fails.
- The plain screen is enough here. A later task gives the full layout, and the look study restyles the cabinet screens.
- The select screen shows a fighter in 3D for its cursor. Use the same way for the draft.
- Teach the bot player only to go past the new cell. A later task teaches it the build mode.
- A row or a key of your `main` can differ from the `--play` steps of the proof. Then change the steps and say so in the report.

## Open questions
