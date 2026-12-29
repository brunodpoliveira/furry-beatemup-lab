---
id: 0721-core-hyper-contact
title: Hypers - a guard stops a beatdown, a grab can run, one damage scale
owns:
  - src/core/hits.ts
  - src/core/objects.ts
  - src/core/moves.ts
  - content/rules.json
  - src/content/schema.ts
  - src/content/check.ts
  - tests/helpers/bundle.ts
  - docs/CONTRACT.md
  - docs/GDD.md
  - tests/*.test.ts
  - tests/golden/hashes.json
depends: [0720-core-hyper-input]
merge: authorized
timeout_min: 120
proof:
  - pnpm verify
  - pnpm exec vitest run tests/core-hyper-contact.test.ts tests/determinism.test.ts
  - pnpm fb content-check
  - pnpm fb run roster --seeds 1..5
---

## Goal

A guard stops a beatdown, a grab can run to its target, and all hits of a hyper use one damage scale. A beam continues when armor takes a hit on its fighter.

## Acceptance

Start:

- Start from `main`. Apply no patch.
- Read the design text first: `/home/pc/MEGA/code/furry-beatemup-lab/runs/design/hypers/HYPERS.md`. Its part "Tasks" has this task as `2`, and the sections before it give each rule and each table.
- For this task only, the lead gives you these lead-only paths: `src/content/schema.ts`, `src/content/check.ts`, `tests/helpers/bundle.ts`, `docs/CONTRACT.md`.
- The task `0720-core-hyper-input` is in `main`. Read its newest report: `/home/pc/MEGA/code/furry-beatemup-lab/runs/task-0720-core-hyper-input/` (the newest folder, `builder-report.md`).

The files of this task: `src/core/hits.ts`, `src/core/objects.ts`, `src/core/moves.ts`, `content/rules.json`, `src/content/schema.ts`, `src/content/check.ts`, `tests/helpers/bundle.ts`, `docs/CONTRACT.md`, `docs/GDD.md`, `tests/*.test.ts`, `tests/golden/hashes.json`.

The acceptance items, from the design text:

- The new test file has the tests of the rules 2, 3, 6 and 8, and they pass.
- For rule 8, a first test shows the fault of now. The report gives its result before the change.
- A grab with one active frame gives the same events as before the task.
- `rules.hit.hyperScaleMinPermille` is 500. The check refuses `hyper` in `armor.strengths`, and it has the kind rule of section 5.
- The golden hashes change only by rule 6. The report lists the scenarios that changed.
- The three scenario commands of task 1 are clean.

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
- Other tasks change `tests/golden/hashes.json` too. Write only the hashes of the runs that your change alters, and name each one in the commit message.
- The list `owns` has `tests/*.test.ts`, because old tests can name a move id or build a state by hand. Change an old test only where your change breaks it, and keep the rule that it tests. Name each such file in the report.
- Change `src/core/moves.ts` only if a rule of this task needs it, and say why in the report.
- For this task only, the lead gives you these lead-only paths: `src/content/schema.ts`, `src/content/check.ts`, `tests/helpers/bundle.ts`, `docs/CONTRACT.md`.

## Open questions

## Runner report (2026-12-29T15:09:26.798Z)

- Result: DONE
- Reason: merged, verify of the merge CLEAN (CLEAN runs/20261229-120537-verify-1169053 (229.2 s, 377.0 CPU s))
- Run folder: runs/task-0721-core-hyper-contact/20261229-113849
- Time: 30.6 min. Tokens: 6.41 M.
