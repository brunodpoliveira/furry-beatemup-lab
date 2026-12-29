---
id: 0720-core-hyper-input
title: Hypers - one quarter circle and two buttons start a hyper
owns:
  - src/core/moves.ts
  - src/core/training.ts
  - src/core/game.ts
  - src/core/contracts/**
  - src/content/schema.ts
  - src/content/check.ts
  - tests/helpers/bundle.ts
  - docs/CONTRACT.md
  - docs/GDD.md
  - tests/*.test.ts
  - tests/golden/hashes.json
depends: [0700-tests-speed, 0825-docs-look]
merge: authorized
timeout_min: 120
proof:
  - pnpm verify
  - pnpm exec vitest run tests/core-hyper-input.test.ts tests/determinism.test.ts
  - pnpm fb run training --seeds 1..10
  - pnpm fb run roster --seeds 1..5
  - pnpm fb arcade --seeds 1..5
---

## Goal

The player starts a hyper with one quarter circle and two buttons, also when the buttons come up to 3 ticks apart. The core tells when the meter is too low for a hyper.

## Acceptance

Start:

- Start from `main`. Apply no patch.
- Read the design text first: `/home/pc/MEGA/code/furry-beatemup-lab/runs/design/hypers/HYPERS.md`. Its part "Tasks" has this task as `1`, and the sections before it give each rule and each table.
- For this task only, the lead gives you these lead-only paths: `src/core/game.ts`, `src/core/contracts/**`, `src/content/schema.ts`, `src/content/check.ts`, `tests/helpers/bundle.ts`, `docs/CONTRACT.md`.
- The task `0700-tests-speed` is in `main`. Read its newest report: `/home/pc/MEGA/code/furry-beatemup-lab/runs/task-0700-tests-speed/` (the newest folder, `builder-report.md`).

The files of this task: `src/core/moves.ts`, `src/core/training.ts`, `src/core/game.ts`, `src/core/contracts/**`, `src/content/schema.ts`, `src/content/check.ts`, `tests/helpers/bundle.ts`, `docs/CONTRACT.md`, `docs/GDD.md`, `tests/*.test.ts`, `tests/golden/hashes.json`.

The acceptance items, from the design text:

- `tests/core-hyper-input.test.ts` has the tests 1 to 8 of rule 1 and the tests 1 to 4 of rule 7, and they pass.
- The schema takes `hyperKind` in a move. No content uses the field.
- The check has the window rule of rule 1 and the cost rule of section 6.
- `docs/CONTRACT.md`, section 3, has the row `meter_short`.
- The state version is one more than before. `pnpm fb hashes --write` ran, and the report gives the reason.
- `pnpm fb run training --seeds 1..10`, `pnpm fb run roster --seeds 1..5` and `pnpm fb arcade --seeds 1..5` are clean.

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
- Bruno asked for three fixed planes in place of the free depth, after the other tasks (2026-12-28). So put two fighters at the same `z` in a test when the depth is not its subject. Write no new test that expects a `depth` number, if the task does not ask for one.
- Bruno wrote on 2026-12-28: each fighter has access to three hypers. Some are beatdowns (a rush that stops when it does not connect or when the enemy guards, and a flurry after a hit), some are grabs, some are large beams, and some are martial hypers. He also wrote that he cannot start a hyper by hand.
- The version of the game state goes up by one in this task. Other tasks raise it too. Read the number in `src/core/contracts/types.ts` and add one. Say the number in the report.
- If the task changes each golden hash, it must change no event of a golden run that has no hyper. Before the change, keep the `events.jsonl` of each golden run. After it, compare the events. Put the result in the report.
- The list `owns` has `tests/*.test.ts`, because old tests can name a move id or build a state by hand. Change an old test only where your change breaks it, and keep the rule that it tests. Name each such file in the report.
- The hands task `0708-core-easy-inputs` changes the same function, `canReplace` (its rule E2). If it is in your `main`, keep each case of it, and say so in the report.
- For this task only, the lead gives you these lead-only paths: `src/core/game.ts`, `src/core/contracts/`, `src/content/schema.ts`, `src/content/check.ts`, `tests/helpers/bundle.ts`, `docs/CONTRACT.md`.

## Open questions

## Runner report (2026-12-29T14:38:44.569Z)

- Result: DONE
- Reason: merged, verify of the merge CLEAN (CLEAN runs/20261229-113427-verify-1151120 (256.3 s, 373.5 CPU s))
- Run folder: runs/task-0720-core-hyper-input/20261229-111701
- Time: 21.7 min. Tokens: 5.63 M.
