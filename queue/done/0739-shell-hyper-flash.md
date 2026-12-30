---
id: 0739-shell-hyper-flash
title: Hypers - the whole picture obeys the flash limit with the real camera
owns:
  - src/shell/feel.ts
  - src/shell/effects.ts
  - src/shell/view.ts
  - src/shell/look/beam.ts
  - src/shell/look/fx-shapes.ts
  - src/shell/look/hyper-back.ts
  - src/shell/anim/shot-looks.ts
  - tests/helpers/flash-limit.ts
  - tests/*.test.ts
depends: [0732-shell-hyper-looks, 0733-shell-hyper-cues, 0734-driver-hyper-proof]
merge: authorized
timeout_min: 120
proof:
  - pnpm verify
  - pnpm exec vitest run tests/shell-hyper-looks.test.ts tests/shell-effects.test.ts tests/shell-feel.test.ts
  - pnpm fb shots --shot stand 'p1=protogen&p2=dummy&seed=1&skip=30&pause=1'
---

## Goal

Each hyper is loud and safe. No large part of the picture changes between light and dark more than 3 times in one second (rule L17). This rule protects a player who is sensitive to light.

## Acceptance

Start:

- Start from `main`. Apply no patch.
- For this task only, the lead gives you this lead-only path: `tests/helpers/flash-limit.ts`.
- Read rule L17 and the line after it: `/home/pc/MEGA/code/furry-beatemup-lab/runs/design/look/LOOK.md`.
- Read the newest builder report and critic report of the task `0732-shell-hyper-looks`: `/home/pc/MEGA/code/furry-beatemup-lab/runs/task-0732-shell-hyper-looks/`.

The faults, from those reports. The limit is 2.8 percent of the picture:

- With the real camera, the hypers of the task 0732 gave 6 to 36 percent. The builder measured this before the last small changes. The follow and the shake of the camera are in `src/shell/feel.ts`.
- With a still camera, twelve other hypers were also above the limit: Cordwood stack 11.8, Mooring knot 10.2, Heartwood crush 9.7, Fang ladder 7.7, Wildfire chase 7.3, Bramble frenzy 7.2, Longest night 6.7, Lean season 6.3, Sinkhole feast 6.1, Undergrowth maul 5.0, Midwinter marrow 4.7, Sawmill spin 2.9.
- The critic read this in the code and did not run it: the start burst of a beam lives for the full active time of the move. When a hit on the owner ends the beam early, the burst can stay for almost 60 ticks.

The acceptance items:

1. Measure first. The report has a table with each hyper of the nine styles: the number with a still camera and with the real camera, before and after your change.
2. A test: with the real `feel` and the real camera, the whole picture of each hyper stays below 2.8 percent. The list comes from the content, so a later hyper is in the test too.
3. The limit, the grid and the step of the measure stay as they are. If a hyper cannot reach the limit, stop, keep its true number in the report and write `STATUS: partial`. Never leave a hyper out of the test in silence.
4. Prove the fault of the start burst with a test that fails on `main`. Then repair it: the burst ends when its beam ends. If the fault is not real, say so and keep the test.
5. The hypers stay loud. The tones of the pattern, the size of the freeze and the open ring of Flashover ring stay. The screen shake of a normal hit outside a hyper does not change.
6. Pictures of Cordwood stack, Mooring knot, Fang ladder, Longest night and Flashover ring on a hit. Both bodies are clear in each one.
7. `pnpm fb perf` with Flashover ring: p95 stays below 16.7 ms.

Ways that keep the energy without the flicker (you choose, and the report says why):

- The camera moves slowly to one place at the start of a hyper and stays there, with one short shake at the last hit.
- The pattern behind the fighters stays fixed to the screen.
- The marks of a series keep one angle, and only their size changes.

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
- The three planes are in `main`: `KeyQ` and `KeyE` change the plane, Up is the jump and Down is the crouch.
- The task `0733-shell-hyper-cues` is in `main` since 2026-12-30. It gives the slams and crashes of the hypers a shake of the floor in `src/shell/feel.ts`. Measure the picture with these shakes too, and make them calmer if they are the cause.

## Open questions

## Runner report (2026-12-30T15:40:16.807Z)

- Result: DONE
- Reason: merged, verify of the merge CLEAN (CLEAN runs/20261230-123707-verify-618251 (188.5 s, 428.9 CPU s))
- Run folder: runs/task-0739-shell-hyper-flash/20261230-115956
- Time: 40.3 min. Tokens: 13.02 M.
