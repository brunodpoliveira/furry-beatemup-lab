---
id: 0785-shell-beam-flash
title: Look - the picture of a beam obeys the flash limit
owns:
  - src/shell/look/beam.ts
  - src/shell/look/fx-shapes.ts
  - src/shell/effects.ts
  - src/shell/feel.ts
  - tests/helpers/flash-limit.ts
  - tests/shell-anim-shots.test.ts
  - tests/shell-effects.test.ts
  - tests/shell-feel.test.ts
depends: [0817-shell-fx-beam]
merge: authorized
timeout_min: 120
proof:
  - pnpm verify
  - pnpm exec vitest run tests/shell-anim-shots.test.ts tests/shell-effects.test.ts tests/shell-feel.test.ts
  - pnpm fb shots --shot protogen-beam 'p1=protogen&p2=dummy&seed=1&bot=1&skip=175&pause=1&boxes=1'
  - pnpm fb shots --shot fox-first 'p1=fox&p2=dummy&seed=1&bot=1&skip=1202&pause=1'
---

## Goal

A beam is loud and safe. No large part of the picture changes between light and dark more than 3 times in one second (rule L17). This rule protects a player who is sensitive to light.

## Acceptance

Start:

- Start from `main`. Apply no patch.
- For this task only, the lead gives you this lead-only path: `tests/helpers/flash-limit.ts` (new).
- Read rule L17 and the line after it in the design text: `/home/pc/MEGA/code/furry-beatemup-lab/runs/design/look/LOOK.md`. Then read the test "the flash limit (rule L17)" in `tests/shell-effects.test.ts`.
- The task `0817-shell-fx-beam` is in `main`. Read its newest report: `/home/pc/MEGA/code/furry-beatemup-lab/runs/task-0817-shell-fx-beam/` (the newest folder, `builder-report.md`).

The fault, measured by the lead on 2026-12-29 with the measure of that test (the limit is 2.8 percent of the picture):

| Move, length 4 m | The beam alone | The start burst | The sparks of the hits | All together |
|---|---|---|---|---|
| `nine-tail-flare-l` | 4.2 | 1.0 | 2.5 | 7.5 |
| `lumen-lance-h` | 2.6 | 0.8 | 1.5 | 5.1 |
| `prism-flood-l` | 17.4 | 2.3 | 2.4 | 21.1 |

The causes in `src/shell/look/beam.ts`: the burst at the far end turns 0.4 radians for each drawing, and it changes its size on each second drawing. The teeth of a tall beam are deep, and they go forward by one tooth for each drawing. The sparks of the hits get a new star each 3 or 4 ticks. In `src/shell/feel.ts`, `REPEAT_TICKS` is 12, so the body that takes the beam becomes white 5 times in one second.

The acceptance items:

1. `tests/helpers/flash-limit.ts` has one function that measures the part of a 4:3 picture that changes more than 3 times in a list of drawings. The old test of the effects uses it, with the same grid, the same step of 0.1 and the same limit.
2. A test: the whole picture of a beam stays below 2.8 percent. It has the beam for its active ticks, the start burst, and the sparks of its hits on a target 1 m in front, with the hit rate of the move. The test covers each beam move that the view draws, and the lengths 2.4, 4 and 8 m.
3. A test with the real `feel`: the body that takes a beam becomes white at most 3 times in each 60 ticks.
4. The beam stays loud: its three bands, its teeth, its round start and its two bursts are all there. The largest height of the bands, the largest radius of the far burst and all tones stay as they are.
5. Pictures: `protogen-beam`, `fox-first`, one beam that ends at a wall, and one moment of the fox beam with 5 hits or more. The report compares them with the pictures of task `0817`.
6. `pnpm exec tsx /home/pc/MEGA/code/furry-beatemup-lab/runs/design/look/tools/flash.ts` prints the numbers of the table for three lengths. The report has its output. This tool is not a test.

Ways that keep the energy without the flicker (you choose, and the report says why):

- A burst grows or turns slowly, for example 0.02 radians for each drawing, in place of a new size on each drawing.
- A tall beam has teeth that are not deeper than those of a low beam, or its teeth flow more slowly.
- The sparks of one beam keep the angle of the first star, and only their size changes.
- The color, the size and the form give the force. A fast change between light and dark does not.

## Notes

- The lead made this task on 2026-12-29. It has a merge marker by the word of Bruno for that night (`docs/RULINGS.md`, round 28).
- Never make the limit weaker, and never make the grid of the measure coarser.
- The drawings still change on each second tick (rules L14 and L15). Only the size of a change is smaller.
- Each number of the look is a proposal that Bruno did not confirm.
- Change only the files of the list `owns`. If the task needs one more file, write it under LEAD-REQUESTS and do not change it.
- An old test in a file of `owns` can fail because of your change. Repair that test so that it still tests its own rule, and say the change in the report.
- Never weaken an old test, and never change a golden hash that the task does not name.
- The game is original (CLAUDE.md, "Originality"). Copy no name, pose, effect or sound of another game.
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
- A tick number of the design text is from the `main` of 2026-12-28 at 17:00. Other tasks change the bot, so the same moment can have another tick in your `main`. Find it in the `events.jsonl` of `pnpm fb run training --seed 1`, and give each new number in the report.

## Open questions

## Runner report (2026-12-29T11:15:21.433Z)

- Result: DONE
- Reason: merged, verify of the merge CLEAN (CLEAN runs/20261229-081320-verify-1007873 (120.3 s, 307.7 CPU s))
- Run folder: runs/task-0785-shell-beam-flash/20261229-075417
- Time: 21.1 min. Tokens: 10.20 M.
