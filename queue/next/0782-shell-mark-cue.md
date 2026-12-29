---
id: 0782-shell-mark-cue
title: Tentacle - the mark and its burst on the screen
owns:
  - src/shell/view.ts
  - src/shell/effects.ts
  - src/shell/feel.ts
  - src/shell/hud.ts
  - src/shell/sound-cues.ts
  - tests/shell-feel.test.ts
  - tests/shell-hud.test.ts
  - tests/shell-sound.test.ts
  - src/shell/look/fx-shapes.ts
  - tests/shell-effects.test.ts
depends: [0781-content-tendril-mark]
merge: authorized
timeout_min: 120
proof:
  - pnpm verify
  - pnpm exec vitest run tests/shell-feel.test.ts tests/shell-hud.test.ts tests/shell-sound.test.ts tests/shell-effects.test.ts
  - pnpm fb shots --shot stand 'p1=tentacle&p2=dummy&seed=1&skip=30&pause=1&boxes=1'
---

## Goal

The player sees the mark on the body and its time. The burst has its effect and its sound.

## Acceptance

Start:

- Start from `main`. Apply no patch.
- Read the design text first: `/home/pc/MEGA/code/furry-beatemup-lab/runs/design/styles2/tendril-2.md`. Its part "Tasks" has this task as `8`, and the sections before it give each rule and each table.
- The task `0781-content-tendril-mark` is in `main`. Read its newest report: `/home/pc/MEGA/code/furry-beatemup-lab/runs/task-0781-content-tendril-mark/` (the newest folder, `builder-report.md`).

The files of this task: `src/shell/view.ts`, `src/shell/effects.ts`, `src/shell/feel.ts`, `src/shell/hud.ts`, `src/shell/sound-cues.ts`, `tests/shell-feel.test.ts`, `tests/shell-hud.test.ts`, `tests/shell-sound.test.ts`, `src/shell/look/fx-shapes.ts`, `tests/shell-effects.test.ts`.

The acceptance items, from the design text:

- The HUD model has the ticks of the mark for a fighter with a mark. It has null for each other fighter.
- A test of the cues: `mark_started` starts the picture, and `mark_ended` with `burst` starts the burst effect.
- `mark_ended` with `replaced` or `miss` starts no burst effect.
- A test of the sound cues shows the three ticks before the burst and the burst sound.
- One shot of `pnpm fb shots` shows the shell and its ring on the dummy. The builder looks at it.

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
- The look pack (tasks `0810` to `0824`) is in `main`, and it changed the effects. `src/shell/look/fx-shapes.ts` holds the drawing of each effect as pure flat parts at an age: opaque tones with a white core. `src/shell/effects.ts` holds only the records and the painter. Draw a new effect in `fx-shapes.ts` in that style. The test of `tests/shell-effects.test.ts` covers each kind of effect.

## Open questions
