---
id: 0764-shell-flash
title: Gunslinger - the flash of a shot and its sounds
owns:
  - src/shell/effects.ts
  - src/shell/anim/shot-looks.ts
  - src/shell/sound-cues.ts
  - src/shell/sound.ts
  - src/shell/feel.ts
  - tests/shell-feel.test.ts
  - tests/shell-sound.test.ts
  - src/shell/look/fx-shapes.ts
  - tests/shell-effects.test.ts
  - tests/*.test.ts
  - src/shell/look/hyper-back.ts
  - src/shell/look/beam.ts
  - src/shell/view.ts
depends: [0762-content-gunslinger, 0739-shell-hyper-flash]
merge: authorized
timeout_min: 120
proof:
  - pnpm verify
  - pnpm exec vitest run tests/shell-feel.test.ts tests/shell-sound.test.ts tests/shell-effects.test.ts
  - pnpm fb shots --shot stand 'p1=hare&p2=dummy&seed=1&skip=30&pause=1&boxes=1'
  - pnpm fb perf --seconds 10 --query 'p1=hare&p2=hare&seed=1&boxes=1'
---

## Goal

The page shows a flash for each `shot_fired` with the length of its box, and it plays a shot sound. The start of a form has a small effect and a click.

## Acceptance

Start:

- Start from `main`. Apply no patch.
- Read the design text first: `/home/pc/MEGA/code/furry-beatemup-lab/runs/design/gunslinger/gunslinger.md`. Its part "Tasks" has this task as `5`, and the sections before it give each rule and each table.
- The task `0762-content-gunslinger` is in `main`. Read its newest report: `/home/pc/MEGA/code/furry-beatemup-lab/runs/task-0762-content-gunslinger/` (the newest folder, `builder-report.md`).

The files of this task: `src/shell/effects.ts`, `src/shell/anim/shot-looks.ts`, `src/shell/sound-cues.ts`, `src/shell/sound.ts`, `src/shell/feel.ts`, `tests/shell-feel.test.ts`, `tests/shell-sound.test.ts`, `src/shell/look/fx-shapes.ts`, `tests/shell-effects.test.ts`, `tests/*.test.ts`, `src/shell/look/hyper-back.ts`, `src/shell/look/beam.ts`, `src/shell/view.ts`.

The acceptance items, from the design text:

1. For a `shot_fired` event, the far tip of the flash is at the far edge of the box of the event. A test compares the two numbers for each of the four directions.
2. A box of 1.4 m and a box of 3.4 m give flashes of two different lengths.
3. Each of the four sound names has a recipe, and an event of its kind gives one cue. Two `shot_fired` events on one tick give one cue.
4. A style with no shot gives no new effect and no new sound.
5. `pnpm fb shots` gives a picture of `both-barrels` on its first active frame. The builder looks at it, and the report says what it shows.
6. `pnpm fb perf --seconds 10` with two fighters of the style stays inside the frame budget.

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
- Bruno asked for this style on 2026-12-28: "a gunslinger archetype, gunkatas? the pistols don't use projectiles, but a large muzzle flash indicates the range instead" and "flowy".
- The flash is the range of the shot for the eye of the player. In your picture, the flash must end where the hit box ends (`boxes=1` shows the box). Look at the picture and say what it shows.
- The look pack (tasks `0810` to `0824`) is in `main`, and it changed the effects. `src/shell/look/fx-shapes.ts` holds the drawing of each effect as pure flat parts at an age: opaque tones with a white core. `src/shell/effects.ts` holds only the records and the painter. Draw a new effect in `fx-shapes.ts` in that style. The test of `tests/shell-effects.test.ts` covers each kind of effect.
- The task `0739-shell-hyper-flash` puts each hyper of the content in one flash test with the real camera (rule L17, limit 2.8 percent of the picture). A muzzle flash is a bright shape that comes many times in one combo, so measure the longest combo of the hare with the same helper `tests/helpers/flash-limit.ts`. Large and few flashes are better than many fast ones. Write the numbers in the report.
- Lead note after `0760-core-shot` (2026-12-31): `shot_fired` has the box from the place of the fighter in the move tick. The push of two bodies comes after it on the same tick. So the box can differ a little from the hit box when two bodies touch. `docs/CONTRACT.md` says this. Draw the flash from the box of the event, and do not calculate a second box.
- The hypers `powder-reel`, `brass-hail` and `full-broadside` use the default sounds after `0762`. Give each one its row in `src/shell/sound-cues.ts`, as the hypers of the other styles have it.

## Open questions

## Runner report (2026-12-31T14:35:45.013Z)

- Result: DONE
- Reason: merged, verify of the merge CLEAN (CLEAN runs/20261231-113313-verify-385446 (151.5 s, 389.9 CPU s))
- Run folder: runs/task-0764-shell-flash/20261231-110846
- Time: 27.0 min. Tokens: 7.86 M.
