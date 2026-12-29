---
id: 0801-arcade-creator-edit
title: Build mode - change, delete and repair a stored fighter, and the random button
owns:
  - src/arcade/*.ts
  - src/shell/arcade/*.ts
  - content/creator.json
  - tests/arcade-creator-edit.test.ts
  - tests/arcade*.test.ts
  - tests/shell-arcade*.test.ts
  - docs/ARCADE.md
depends: [0800-arcade-creator-name]
merge: authorized
timeout_min: 120
proof:
  - pnpm verify
  - pnpm exec vitest run tests/arcade-creator-edit.test.ts
  - pnpm fb arcade --seeds 1..5
  - pnpm fb shots --page arcade.html --shot build-delete 'seed=1&skip=700&sound=0&store=0&coin=free' --play 'tap:Enter wait:40 tap:Space wait:30 tap:Enter wait:10 tap:Enter wait:200 tap:ShiftLeft wait:30 tap:Enter wait:10 tap:ArrowDown wait:10 tap:KeyA wait:20'
---

## Goal

The player changes a stored fighter, deletes it and repairs a slot with a bad recipe. One button gives a random fighter.

## Acceptance

Start:

- Start from `main`. Apply no patch.
- Read the design text first: `/home/pc/MEGA/code/furry-beatemup-lab/runs/design/creator/CREATOR-UPDATE.md`. Its part "Tasks" has this task as `12`, and the sections before it give each rule and each table.
- The task `0800-arcade-creator-name` is in `main`. Read its newest report: `/home/pc/MEGA/code/furry-beatemup-lab/runs/task-0800-arcade-creator-name/` (the newest folder, `builder-report.md`).

The files of this task: `src/arcade/*.ts`, `src/shell/arcade/*.ts`, `content/creator.json`, `tests/arcade-creator-edit.test.ts` (new), `tests/arcade*.test.ts`, `tests/shell-arcade*.test.ts`, `docs/ARCADE.md`.

The acceptance items, from the design text:

- GRD on a custom fighter of the select screen opens the build mode with its recipe. A save writes the same slot.
- In that case, the row DELETE shows under DONE. It asks with a box, and NO is the first choice. YES makes the slot free.
- The cabinet gives the event `fighter_deleted`. The event `fighter_saved` has the number of the slot.
- A press on a cell with REPAIR opens the build mode with a legal value in each bad row. The screen model marks each such row.
- A save of a repair writes the same slot. A leave changes no slot.
- In the build mode, the JMP button gives a random species, body type and style of the chosen body plan.
- The seed of that choice is the tick count of the cabinet. A replay with the same inputs gives the same fighter.
- The cabinet never deletes a slot and never changes one without a press of the player.
- A test for that rule loads a record with a bad slot and steps 10,000 ticks with no press.
- The help line of a custom fighter on the select screen names two actions: the fight and the change.
- The screen model draws the two boxes and the marks of the bad rows in plain text.
- If the shape of the cabinet state changes, its version in `src/arcade/types.ts` goes up by one.
- Picture `build-delete`: the box DELETE over the build mode of a stored fighter.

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
- This design text is an update. The old text has the full design: `/home/pc/MEGA/code/furry-beatemup-lab/runs/design/creator/CREATOR.md`. Read its sections 6.3 and 10.4. Where the two texts disagree, the update wins. The old text says `cub` for the body type `small`.
- The cabinet layer has no random source of its own. Use the seeded generator of the core, with the tick count of the cabinet as its seed.
- The cabinet never deletes a fighter by itself. Only the player deletes one, with the row DELETE.
- The hands design: no screen has a fixed key name. Read how the page HOW TO PLAY gets its key names, and use the same function.
- If the shape of the cabinet state changes, read its version number in `src/arcade/types.ts` and add one. Other tasks changed that number before you.
- A row or a key of your `main` can differ from the `--play` steps of the proof. Then change the steps and say so in the report.

## Open questions
