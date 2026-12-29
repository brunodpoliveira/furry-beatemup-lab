---
id: 0805-arcade-score-names
title: Build mode - the score table keeps the name of a custom fighter
owns:
  - src/arcade/*.ts
  - src/shell/arcade/*.ts
  - tests/arcade-scores.test.ts
  - tests/arcade*.test.ts
  - tests/shell-arcade*.test.ts
  - docs/ARCADE.md
depends: [0804-driver-custom-scenario]
merge: authorized
timeout_min: 120
proof:
  - pnpm verify
  - pnpm exec vitest run tests/arcade-scores.test.ts
  - pnpm fb arcade --seeds 1..5
  - pnpm fb arcade --seeds 1..5 --custom biped.wolf.large.brawler --fighter custom-1
---

## Goal

A score row keeps the name of a custom fighter. So the score table shows the right name after the slot changes. The service menu offers only stock fighters as the opponent.

## Acceptance

Start:

- Start from `main`. Apply no patch.
- Read the design text first: `/home/pc/MEGA/code/furry-beatemup-lab/runs/design/creator/CREATOR-UPDATE.md`. Its part "Tasks" has this task as `16`, and the sections before it give each rule and each table.
- The task `0804-driver-custom-scenario` is in `main`. Read its newest report: `/home/pc/MEGA/code/furry-beatemup-lab/runs/task-0804-driver-custom-scenario/` (the newest folder, `builder-report.md`).

The files of this task: `src/arcade/*.ts`, `src/shell/arcade/*.ts`, `tests/arcade-scores.test.ts` (new), `tests/arcade*.test.ts`, `tests/shell-arcade*.test.ts`, `docs/ARCADE.md`.

The acceptance items, from the design text:

- A score row of a custom fighter has the name of the fighter as an optional field. A row of a stock fighter does not have it.
- A stored record with no such field loads with no change. A test holds one sample record of the day before the task.
- The version of the stored score record stays 1.
- The score table shows the stored name for a row of a custom fighter.
- It shows that name also after the slot gets a new fighter, and after the slot gets free.
- The check of a run compares the name too.
- The row OPPONENT of the page GAME SETTINGS lists stock fighters only.
- A stored setting with a custom id for the opponent counts as no value.
- CLEAR DATA and FACTORY SETTINGS change no slot. A test proves it.
- `pnpm fb arcade --seeds 1..5 --custom biped.wolf.large.brawler --fighter custom-1` is CLEAN, and the score row of the run has the name.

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
- This design text is an update. The old text has the full design: `/home/pc/MEGA/code/furry-beatemup-lab/runs/design/creator/CREATOR.md`. Read its section 6.5. Where the two texts disagree, the update wins. The old text says `cub` for the body type `small`.
- The hands design has the row OPPONENT, CLEAR DATA and FACTORY SETTINGS. Keep each rule of it. This task only takes the custom fighters out of the opponent list.
- The new field of a score row is optional. So the version of the stored record stays, and each old record loads.
- If the shape of the cabinet state changes, read its version number in `src/arcade/types.ts` and add one. Other tasks changed that number before you.

## Open questions
