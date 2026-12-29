---
id: 0795-arcade-custom-context
title: Build mode - the cabinet holds the custom fighters
owns:
  - src/arcade/context.ts
  - src/arcade/*.ts
  - src/shell/arcade/*.ts
  - tools/arcade.ts
  - tools/fb.ts
  - tests/arcade-custom.test.ts
  - tests/*.test.ts
  - docs/ARCADE.md
depends: [0794-shell-custom-training, 0718-arcade-move-list]
merge: authorized
timeout_min: 120
proof:
  - pnpm verify
  - pnpm exec vitest run tests/arcade-custom.test.ts
  - pnpm fb arcade --seeds 1..5
  - pnpm fb arcade --seeds 1..5 --custom biped.wolf.large.brawler --fighter custom-1
---

## Goal

The cabinet keeps the slots of the custom fighters in its state. Each part of it reads one live core context. The select screen shows each custom fighter after the stock fighters.

## Acceptance

Start:

- Start from `main`. Apply no patch.
- Read the design text first: `/home/pc/MEGA/code/furry-beatemup-lab/runs/design/creator/CREATOR-UPDATE.md`. Its part "Tasks" has this task as `6`, and the sections before it give each rule and each table.
- For this task only, the lead gives you these lead-only paths: `tools/arcade.ts`, `tools/fb.ts`.
- The task `0794-shell-custom-training` is in `main`. Read its newest report: `/home/pc/MEGA/code/furry-beatemup-lab/runs/task-0794-shell-custom-training/` (the newest folder, `builder-report.md`).
- The task `0718-arcade-move-list` is in `main`. Read its newest report: `/home/pc/MEGA/code/furry-beatemup-lab/runs/task-0718-arcade-move-list/` (the newest folder, `builder-report.md`).

The files of this task: `src/arcade/context.ts` (new), `src/arcade/*.ts`, `src/shell/arcade/*.ts`, `tools/arcade.ts`, `tools/fb.ts`, `tests/arcade-custom.test.ts` (new), `tests/*.test.ts`, `docs/ARCADE.md`.

The acceptance items, from the design text:

- The cabinet state has the slots: one recipe or one free place for each slot of the creator data.
- The version of the cabinet state in `src/arcade/types.ts` goes up by one.
- `createCabinet` takes the slots. With no slots, each place is free.
- One function in `src/arcade/context.ts` gives the live context from the stock context and the slots.
- With no custom fighter, it gives the stock context itself. For the same slots, it gives the same object.
- A slot with a good recipe gives the fighter `custom-N`, where N is the number of the slot. `buildFighter` makes its record.
- A slot with a bad recipe gives no fighter. Its cell on the select screen shows the name with the word REPAIR.
- A press on a cell with REPAIR starts no game.
- The select screen lists the stock fighters first, then one cell for each slot in use.
- A game with a custom fighter gives a score row with its id. In a bot run, its score is above 0.
- The setup step and the move list work for a custom fighter. A test steps the cabinet from the select screen into a game.
- The demo of the attract mode plays stock fighters only.
- If the count of the select screen ends on a cell with REPAIR, the cabinet takes the first stock fighter.
- `pnpm fb arcade` takes the option `--custom` with a recipe text, one or more times. Each one fills the next slot.
- `pnpm fb arcade --seeds 1..5` is CLEAN, and its scores are the scores of before the task.
- `pnpm fb arcade --seeds 1..5 --custom biped.wolf.large.brawler --fighter custom-1` is CLEAN. The bot plays the custom fighter.
- The replay check of a run passes with slots: the same inputs give the same cabinet state.
- The layout test of the select screen passes with 8 custom fighters whose names have 8 symbols.
- `docs/ARCADE.md` has the slots in its part about the state, with the mark "Proposal, not confirmed by Bruno".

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
- Bruno did not answer the five questions of the design text. The lead builds with option A in each one. This task follows question 1.
- This design text is an update. The old text has the full design: `/home/pc/MEGA/code/furry-beatemup-lab/runs/design/creator/CREATOR.md`. Read its sections 5.4, 5.5 and 6.2. Where the two texts disagree, the update wins. The old text says `cub` for the body type `small`.
- Read the version number of the cabinet state in `src/arcade/types.ts` and add one. The hands tasks changed that number before you.
- The hands design changed `createCabinet` and added the settings, the setup step and the move list. Keep each rule of it.
- No file of the core changes. The core cannot tell a custom fighter from a stock fighter.
- A headless cabinet run has no golden hash. Run `pnpm fb arcade --seeds 1..5` before your change and after it, and give the two score lists in the report.
- The live context does not run the full content check. A test of the creator data proves that each legal recipe gives a good record.
- For this task only, the lead gives you these lead-only paths: `tools/arcade.ts`, `tools/fb.ts`.

## Open questions
