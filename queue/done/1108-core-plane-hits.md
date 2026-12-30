---
id: 1108-core-plane-hits
title: Lanes - a hit and a grab on a fighter in a plane change
owns:
  - src/core/hits.ts
  - src/core/movement.ts
  - tests/core-plane-hits.test.ts
  - tests/core-plane-change.test.ts
  - tests/*.test.ts
depends: [1104-content-drop-depth]
merge: authorized
timeout_min: 120
proof:
  - pnpm verify
  - pnpm exec vitest run tests/core-plane-hits.test.ts tests/core-plane-change.test.ts
  - pnpm fb run training --seed 1
  - pnpm fb run training-keys --seed 1
---

## Goal

A hit and a grab work on a fighter in a plane change, by the tick table of section 3.3.

## Acceptance

Start:

- Start from `main`. Apply no patch.
- Read the design text first: `/home/pc/MEGA/code/furry-beatemup-lab/runs/design/lanes/LANES.md`. Its part "Tasks" has this task as `9`, and the sections before it give each rule and each table.
- The task `1104-content-drop-depth` is in `main`. Read its newest report: `/home/pc/MEGA/code/furry-beatemup-lab/runs/task-1104-content-drop-depth/` (the newest folder, `builder-report.md`).

The files of this task: `src/core/hits.ts`, `src/core/movement.ts`, `tests/core-plane-hits.test.ts` (new), `tests/core-plane-change.test.ts`, `tests/*.test.ts`.

The acceptance items, from the design text:

1. This task builds the rules P17 to P20 of section 3.3.
2. A hit of reach 0 from the old plane touches the fighter on each of the ticks 1 to 6. It misses on each of the ticks 7 to 17.
3. A hit of reach 0 from the new plane misses on each of the ticks 1 to 7. It touches on each of the ticks 8 to 17.
4. A hit of reach 1 from one of the two planes touches on each of the 17 ticks.
5. A hit with the guard button held gives `hit`, not `guarded`.
6. A hit ends the change. On that tick the fighter has the z of the nearer plane, and `planeTo` is -1.
7. A hit of reach 1 on tick 7 puts the fighter on the plane of `planeTo`.
8. The event `plane_change_ended` has the reason `hit`.
9. A grab with no `reach` from the old plane takes the fighter on tick 5. The reason is `grab`, and the hold puts it on the plane of the attacker.
10. The same grab on tick 9 gives `grab_missed`. A grab with a `reach` of 2 takes the fighter on tick 9.
11. A projectile keeps the z of its start when its owner changes the plane.
12. An attack that starts on tick 12 hits a target on the new plane.
13. No golden hash changes.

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
- Most items of this task are results of the bands of task 1103 and of the travel of task 1106. Write the tests first. Add code only for the items that fail.
- This task changes no golden hash. If a hash changes, do not write it: find the cause, and name it in the report.
- **The lead changed the order of the pack on 2026-12-29**, because Bruno wants the controls first. The order now: `1100`, `1101`, `1105`, `1106` (with 1107 and 1109), `1126`, `1110`, `1111`, `1112`, `1117` (with 1118), `1158`, `1115`, `1116`, `1127`, `1128`, `1113`, `1114`, `1102`, `1103`, `1104`, `1108`, then `1119` and up. So a sentence of the design text or of this task such as "still works after this task", "comes later" or "is in your `main`" can be wrong. Look at `queue/done/` and at your `main`, and say each difference in the report.
- The other packs (the second and the third hyper of each style, the slime growth, the gunslinger, the tech and tentacle moves, the build mode, the themes) come after the planes. Their moves and files are not in your `main`. An item about them has nothing to do then: say so in the report.
- The list `owns` has `tests/*.test.ts`, because an old test can break where your rule changes the base of the game: a time, a status, a place or a new row of a table. Change an old test only where your change breaks it, and keep the rule that it tests. Never make a test weaker. Name each such file in the report, with the reason in one sentence.
- Line 1 of `tests/core-jump-startup.test.ts` says that the rules of the content keep 0 ticks. The value is 4 since the task `1114-driver-jump-startup`. Correct the comment if the file is in your list.

## Open questions

## Runner report (2026-12-30T07:03:30.317Z)

- Result: DONE
- Reason: merged, verify of the merge CLEAN (CLEAN runs/20261230-035648-verify-473543 (401.2 s, 492.0 CPU s))
- Run folder: runs/task-1108-core-plane-hits/20261230-033031
- Time: 33.0 min. Tokens: 2.41 M.
