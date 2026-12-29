---
id: 1155-driver-level-proof
title: Lanes - the proof scenario gets the levels, the hypers and the shove
owns:
  - src/drivers/planes.ts
  - src/drivers/scenarios.ts
  - tests/drivers-planes.test.ts
  - tests/golden/hashes.json
depends: [1132-driver-plane-proof, 1134-shell-hyper-planes, 1152-shell-shove-cues]
merge: authorized
timeout_min: 120
proof:
  - pnpm verify
  - pnpm exec vitest run tests/drivers-planes.test.ts
  - pnpm fb run planes --seeds 1..20
  - pnpm fb run training-keys --seeds 1..3
---

## Goal

The scenario `planes` proves the levels, the two guards, a crouch normal, a hyper on another plane and the shove with real inputs, for each kind of fighter.

## Acceptance

Start:

- Start from `main`. Apply no patch.
- Read the design text first: `/home/pc/MEGA/code/furry-beatemup-lab/runs/design/lanes/LANES.md`. Its part "Tasks" has this task as `56`, and the sections before it give each rule and each table.
- The task `1132-driver-plane-proof` is in `main`. Read its newest report: `/home/pc/MEGA/code/furry-beatemup-lab/runs/task-1132-driver-plane-proof/` (the newest folder, `builder-report.md`).
- The task `1134-shell-hyper-planes` is in `main`. Read its newest report: `/home/pc/MEGA/code/furry-beatemup-lab/runs/task-1134-shell-hyper-planes/` (the newest folder, `builder-report.md`).
- The task `1152-shell-shove-cues` is in `main`. Read its newest report: `/home/pc/MEGA/code/furry-beatemup-lab/runs/task-1152-shell-shove-cues/` (the newest folder, `builder-report.md`).

The files of this task: `src/drivers/planes.ts`, `src/drivers/scenarios.ts`, `tests/drivers-planes.test.ts`, `tests/golden/hashes.json`.

The acceptance items, from the design text:

1. The six parts of task 33 stay. This task adds five parts for each kind of player.
2. Part 7: the dummy guards with the height `stand`. A `low` move of the style gives `guard_failed` with `low`, and then `hit`. With the height `crouch`, the same move gives `guarded`.
3. Part 8: the dummy guards with the height `crouch`. An air normal gives `guard_failed` with `over`. With the height `stand`, it gives `guarded`.
4. Part 9: each crouch normal of the style starts and hits the dummy. Down + HK gives a knockdown.
5. Part 10: with a full meter, one hyper of the style hits the dummy on the next plane.
6. Part 11: the shove moves the dummy to the back plane. The player follows with the same plane key, and its fastest ground normal hits before the dummy is free.
7. The check of part 11 wants `shoved` with the word `moved`, one `plane_changed` for each of the two fighters, and a combo count of 2 or more.
8. A style with no move for a part skips it, and the check names it.
9. The scenario is CLEAN for the seeds 1 to 20.
10. The three golden hashes of `planes` change. Write them with `pnpm fb hashes --write`. No other hash changes.
11. One run of one seed takes less than 3 seconds.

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
- The scenario plays with real keys through the key layout. Use the parts of the key bot: do not write a second key player.
- Only the three hashes of the scenario `planes` change. No other hash changes.
- The gunslinger has its pack in task 1153, and no task waits for that one. If the style or its pack is not in your `main`, the scenario skips it, and the check names it.
- This task changes golden hashes on purpose. Write them with `pnpm fb hashes --write` as the last step before the commit, and give the reason in the commit message (CLAUDE.md, rule 6). The report names each scenario whose hash changed.
- The item about the time of one run is about CPU time, as in `pnpm verify`. This PC always has other jobs, so the wall time is longer. Put the CPU time, the wall time and the load in the report.
- **The lead changed the order of the pack on 2026-12-29**, because Bruno wants the controls first. The order now: `1100`, `1101`, `1105`, `1106` (with 1107 and 1109), `1126`, `1110`, `1111`, `1112`, `1117` (with 1118), `1158`, `1115`, `1116`, `1127`, `1128`, `1113`, `1114`, `1102`, `1103`, `1104`, `1108`, then `1119` and up. So a sentence of the design text or of this task such as "still works after this task", "comes later" or "is in your `main`" can be wrong. Look at `queue/done/` and at your `main`, and say each difference in the report.
- The other packs (the second and the third hyper of each style, the slime growth, the gunslinger, the tech and tentacle moves, the build mode, the themes) come after the planes. Their moves and files are not in your `main`. An item about them has nothing to do then: say so in the report.

## Open questions
