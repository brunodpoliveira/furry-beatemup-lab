---
id: 0740-core-mass-data
title: Slime growth - the mass data in the content, the state and the contract
owns:
  - src/content/schema.ts
  - src/content/check.ts
  - src/core/contracts/types.ts
  - src/core/contracts/events.ts
  - src/core/context.ts
  - src/core/game.ts
  - docs/CONTRACT.md
  - tests/helpers/bundle.ts
  - src/core/mass.ts
  - src/core/training.ts
  - tests/core-mass-data.test.ts
  - tests/content.test.ts
  - tests/golden/hashes.json
  - docs/GDD.md
  - tests/*.test.ts
depends: [0700-tests-speed]
merge: authorized
timeout_min: 120
proof:
  - pnpm verify
  - pnpm exec vitest run tests/core-mass-data.test.ts tests/content.test.ts
  - pnpm fb content-check
  - pnpm exec vitest run tests/determinism.test.ts
---

## Goal

The content, the state and the contract get the mass data. A training command sets the points, and nothing in a fight uses them.

## Acceptance

Start:

- Start from `main`. Apply no patch.
- Read the design text first: `/home/pc/MEGA/code/furry-beatemup-lab/runs/design/styles2/slime-mass.md`. Its part "Tasks" has this task as `1`, and the sections before it give each rule and each table.
- For this task only, the lead gives you these lead-only paths: `src/content/schema.ts`, `src/content/check.ts`, `src/core/contracts/types.ts`, `src/core/contracts/events.ts`, `src/core/context.ts`, `src/core/game.ts`, `docs/CONTRACT.md`, `tests/helpers/bundle.ts`.
- The task `0700-tests-speed` is in `main`. Read its newest report: `/home/pc/MEGA/code/furry-beatemup-lab/runs/task-0700-tests-speed/` (the newest folder, `builder-report.md`).

The files of this task: `src/content/schema.ts`, `src/content/check.ts`, `src/core/contracts/types.ts`, `src/core/contracts/events.ts`, `src/core/context.ts`, `src/core/game.ts`, `docs/CONTRACT.md`, `tests/helpers/bundle.ts`, `src/core/mass.ts` (new), `src/core/training.ts`, `tests/core-mass-data.test.ts` (new), `tests/content.test.ts`, `tests/golden/hashes.json`, `docs/GDD.md`, `tests/*.test.ts`.

The acceptance items, from the design text:

- `pnpm fb content-check` passes with no change in `content/`.
- For each line of the content check of section 5.3, one test shows that the check refuses wrong data.
- The tests 1, 2 and 16 of section 5.3 pass. `set-mass` for a fighter with no mass data gives `command_rejected`.
- The helpers for the step, the scale and the speed part give the values of the test data.
- The version of the game state goes up by one. `pnpm fb hashes --write` writes the hashes, with the reason in the commit message.
- `docs/CONTRACT.md`, section 3, has the row `mass_changed`. `docs/GDD.md`, section 7, has the rule with the word PROPOSED.
- `pnpm verify` is clean. `stepMsP99` of `pnpm fb run training --seed 1` stays under the budget.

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
- Bruno wrote on 2026-12-28: "i don't see any devour for the slimes so they can grow larger". This design is the answer: a devour feeds the slime, and the slime grows in three steps.
- The version of the game state goes up by one. Other tasks raise it too. Read the number in `src/core/contracts/types.ts` and add one. Say the number in the report.
- This task changes each golden hash, and it must change no event of a golden run. Before the change, keep the `events.jsonl` of each golden run. After it, compare each event but `run_finished`. Put the result in the report.
- An old test can break because of a count, a seed or the state version: `owns` has `tests/*.test.ts` for that. Repair such a test so that it still tests its rule, and name it in the report.

## Open questions

## Runner report (2026-12-30T15:58:56.507Z)

- Result: DONE
- Reason: merged, verify of the merge CLEAN (CLEAN runs/20261230-125547-verify-622791 (188.9 s, 428.1 CPU s))
- Run folder: runs/task-0740-core-mass-data/20261230-124231
- Time: 16.4 min. Tokens: 4.29 M.
