---
id: 1100-core-plane-table
title: Lanes - the table of the three planes and the plane module
owns:
  - src/content/schema.ts
  - src/content/check.ts
  - content/rules.json
  - src/core/planes.ts
  - src/core/index.ts
  - tests/helpers/bundle.ts
  - tests/core-planes.test.ts
  - tests/content.test.ts
depends: []
merge: authorized
timeout_min: 120
proof:
  - pnpm verify
  - pnpm exec vitest run tests/core-planes.test.ts tests/content.test.ts
  - pnpm fb content-check
  - pnpm fb run training --seed 1
---

## Goal

The rules get the table of the three planes, and a pure module gives the plane of a z value. No rule of the game changes.

## Acceptance

Start:

- Start from `main`. Apply no patch.
- Read the design text first: `/home/pc/MEGA/code/furry-beatemup-lab/runs/design/lanes/LANES.md`. Its part "Tasks" has this task as `1`, and the sections before it give each rule and each table.
- For this task only, the lead gives you these lead-only paths: `src/content/schema.ts`, `src/content/check.ts`, `src/core/index.ts`, `tests/helpers/bundle.ts`.

The files of this task: `src/content/schema.ts`, `src/content/check.ts`, `content/rules.json`, `src/core/planes.ts` (new), `src/core/index.ts`, `tests/helpers/bundle.ts`, `tests/core-planes.test.ts` (new), `tests/content.test.ts`.

The acceptance items, from the design text:

1. The rules have the block `planes` of section 3.2: `zTmm` is 5000, 15000 and 25000, `startPlane` is 1, and each band is 2500.
2. The block has `change` with `startupTicks` 3, `travelTicks` 8 and `recoveryTicks` 6.
3. The content check refuses each of these: 2 values, 4 values, two different gaps, a value under the body band, and a `startPlane` of 3.
4. It also refuses a sum of the two bands above half the gap, and a plane whose body band leaves the room.
5. `src/core/planes.ts` gives `planeZ`, `planeOf`, `planeGap`, `reachHalf` and `samePlane`. Each one is pure and reads the rules.
6. `planeOf` gives 0, 1 and 2 for 5000, 15000 and 25000. It gives 0 for 9999 and for 10000, and 1 for 10001.
7. `reachHalf` gives 2500, 12500 and 22500 for a reach of 0, 1 and 2.
8. `samePlane` is true for a z distance of 4999, and false for 5000.
9. A test proves that the start place of the training room has the z of `planeZ` of the start plane.
10. No golden hash changes. The state version stays.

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
- Bruno asked for this change on 2026-12-28 (rulings ledger, round 18), and he answered five questions about it on the same day (round 24). Section 1.2 of the design text has his words and each canon point.
- Bruno answered the two questions of the design text with the first way, (a) (round 26 of the ledger). An attack from the air beats the crouch guard. The launcher stays on forward + HP, and the sweep stays on forward + HK. Each other rule and each number of the design text is a proposal that Bruno did not confirm. The part "Questions for Bruno" also has a list of open points. This task builds the choice that each open point names.
- Read the notes at the start of the part "Tasks" of the design text: they are for each task. The table "The facts that can be stale" names each fact that you must take from your `main`.
- The design text is from 2026-12-28, and about 200 tasks merge before the first task of its list. When a fact of the text is not true in your `main`, use the fact of your `main`, and say the difference in the report.
- Use our own terms: plane, plane change, band, reach, wide move, level, high hit, overhead, stand guard, crouch guard, low body, crouch normal, shove. Known games have rules of this kind. Take no term, no name, no pose and no effect of another game.
- This task adds data and pure functions only. No rule of the game reads them yet, so each scenario plays as before.
- Other tasks import the new functions from the index of the core. Keep each function pure: it reads the rules of the content and no state.
- This task changes no golden hash. If a hash changes, do not write it: find the cause, and name it in the report.

## Open questions

## Runner report (2026-12-29T16:50:24.439Z)

- Result: DONE
- Reason: merged, verify of the merge CLEAN (CLEAN runs/20261229-134659-verify-1281250 (204.9 s, 383.4 CPU s))
- Run folder: runs/task-1100-core-plane-table/20261229-133440
- Time: 15.7 min. Tokens: 1.37 M.
