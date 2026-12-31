---
id: 0745-content-ooze-mass
title: Slime growth - the three slimes get their mass data
owns:
  - content/fighters.json
  - content/moves.json
  - tests/content-ooze.test.ts
  - tests/golden/hashes.json
  - docs/GDD.md
  - tests/*.test.ts
  - src/drivers/scenarios.ts
  - src/drivers/signature.ts
  - src/shell/anim/shot-looks.ts
  - content/arcade.json
  - tools/planes-data.ts
depends: [0742-core-mass-grab, 0744-driver-mass-reach]
merge: authorized
timeout_min: 120
proof:
  - pnpm verify
  - pnpm exec vitest run tests/content-ooze.test.ts
  - pnpm fb content-check
  - pnpm fb run training-keys-slime --seeds 1..20
  - pnpm fb run roster --seeds 1..10
  - pnpm fb run species --seeds 1..10
  - pnpm fb arcade --seeds 1..5
---

## Goal

The three slimes get their mass data, and each devour feeds one point. The slime of the start stays the slime of today.

## Acceptance

Start:

- Start from `main`. Apply no patch.
- Read the design text first: `/home/pc/MEGA/code/furry-beatemup-lab/runs/design/styles2/slime-mass.md`. Its part "Tasks" has this task as `6`, and the sections before it give each rule and each table.
- The task `0742-core-mass-grab` is in `main`. Read its newest report: `/home/pc/MEGA/code/furry-beatemup-lab/runs/task-0742-core-mass-grab/` (the newest folder, `builder-report.md`).
- The task `0744-driver-mass-reach` is in `main`. Read its newest report: `/home/pc/MEGA/code/furry-beatemup-lab/runs/task-0744-driver-mass-reach/` (the newest folder, `builder-report.md`).

The files of this task: `content/fighters.json`, `content/moves.json`, `tests/content-ooze.test.ts`, `tests/golden/hashes.json`, `docs/GDD.md`, `tests/*.test.ts`, `src/drivers/scenarios.ts`, `src/shell/anim/shot-looks.ts`, `content/arcade.json`, `tools/planes-data.ts`.

The acceptance items, from the design text:

- `pnpm fb content-check` passes. The three fighters have the mass data of section 4. Four records have `feed: 1`.
- The tests 1 and 4 of section 6 pass with real inputs.
- Each combo test of the style from before this task passes with no change of its numbers.
- `pnpm fb run training-keys-slime --seeds 1..20`, `pnpm fb run roster --seeds 1..10` and `pnpm fb run species --seeds 1..10` are clean.
- `pnpm fb arcade --seeds 1..5` is clean.
- `docs/GDD.md`, section 18, has the mass data with the word PROPOSED. Section 14 says that the game has this idea now.
- `pnpm fb hashes --write` writes the hashes of the runs that change, with the reason.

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
- The three planes read your data. Give each new hit box its true height from the floor, because the height gives the level of the hit. Give each new grab and each new hold its `pull` data, as each grab of the content has it.
- Bruno wrote on 2026-12-28: "i don't see any devour for the slimes so they can grow larger". This design is the answer: a devour feeds the slime, and the slime grows in three steps.
- Other tasks change `tests/golden/hashes.json` too. Write only the hashes of the runs that your change alters, and name each one in the commit message.
- An old test can break because of a count, a seed or the state version: `owns` has `tests/*.test.ts` for that. Repair such a test so that it still tests its rule, and name it in the report.
- Each hit in the content has `reach` and `level`. A new strike or projectile needs both: read the rules in `tools/planes-data.ts` and in `src/content/check.ts` of your `main`. A scaled box does not change its level.
- From the report of `0744-driver-mass-reach`: `startData` in `src/drivers/scenarios.ts` does not give `grabScalePermille` and `walkSpeedX` at the start points of the mass, and `dummyWalkX` in `signatureData` of `src/drivers/signature.ts` ignores the speed part of the step. Your task adds the first real mass data. When a run of yours needs one of the two, repair it. When no run needs them, change nothing and say so in the report.

## Open questions

## Runner report (2026-12-31T01:26:05.826Z)

- Result: DONE
- Reason: merged, verify of the merge CLEAN (CLEAN runs/20261230-221721-verify-126663 (523.7 s, 463.6 CPU s))
- Run folder: runs/task-0745-content-ooze-mass/20261230-220030
- Time: 25.6 min. Tokens: 3.05 M.
